import * as T from './three.module.js'
import {floorY,pushOut,caves} from './reef.js'

const {sin,cos,PI,max,min}=Math,TAU=2*PI
const segments=23,sides=10

// Two sets of chromatophores share the same pattern. A slow travelling
// colour change goes from the mantle down to the tips of the eight arms.
function model(){
 const coords=[],tri=[],warm=[],cool=[],phase=[]
 const c=new T.Color(),d=new T.Color()
 function tint(u,v,dark,a=null){
  const mottling=.48+.23*sin(21*u+sin(7*v))+.14*cos(34*v+10*u)+.13*sin(45*u-9*v)
  if(a){
   c.setHex(a);d.setHex(a)
  }else{
   const highlight=mottling>.735
   c.setHex(highlight?0xffbc66:0xf25920)
   d.setHex(highlight?0xf4859c:0x9b2b73)
   const light=(.65+.46*mottling)*dark
   c.multiplyScalar(light);d.multiplyScalar(light)
  }
  warm.push(c.r,c.g,c.b);cool.push(d.r,d.g,d.b)
  phase.push(3*v+u*.36)
 }
 function oval(x,y,z,w,h,depth,n,m,tone,tilt=0,turn=0){
  const base=coords.length/3
  for(let i=0;i<=m;i++){
   const v=PI*i/m,b=cos(v),r=sin(v)
   for(let j=0;j<n;j++){
    const u=j*TAU/n,dx=w*r*cos(u),dy=h*b,dz=depth*r*sin(u)
    coords.push(x+dx*cos(turn)+dz*sin(turn),y+dy,z+dz*cos(turn)-dx*sin(turn)+tilt*dy)
    tint(r*cos(u)+r*sin(u)*.6,y+dy,.95+.19*b,tone)
    if(i){
     const q=base+n*i+j,k=base+n*i+(j+1)%n
     if(i>1)tri.push(q-n,k-n,q)
     if(i<m)tri.push(q,k-n,k)
    }
   }
  }
 }
 oval(0,.388,-.105,.298,.42,.297,26,17,null,-.34)
 oval(0,.11,.016,.308,.231,.267,20,10,null)
 for(const s of [-1,1]){
  oval(.202*s,.207,.158,.138,.139,.114,14,9,null)
  oval(.222*s,.213,.222,.098,.089,.073,14,8,0x541934,0,s*.45)
  oval(.238*s,.217,.254,.086,.073,.052,14,8,0xffcb58,0,s*.45)
  oval(.257*s,.218,.288,.069,.023,.023,12,6,0x190f20,0,s*.45)
  oval(.242*s,.24,.303,.014,.014,.01,7,5,0xfff1b1)
 }
 const base=coords.length
 for(let arm=0;arm<8;arm++){
  for(let i=0;i<=segments;i++){
   const begin=coords.length/3
   for(let j=0;j<sides;j++){
    coords.push(0,0,0)
    // Paired suckers line the inside of the arm.
    const soft=j===4||j===6
    tint(arm+.1*j,-i/segments,1,soft?(i%2?0xffcc9a:0xb43436):j===5?0xff8a66:null)
    if(i){
     const q=begin+j,k=begin+(j+1)%sides
     tri.push(q-sides,q,k-sides,q,k,k-sides)
    }
   }
  }
 }
 const geo=new T.BufferGeometry()
 const pos=new T.Float32BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage)
 const rgb=new T.Float32BufferAttribute(warm,3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('color',rgb);geo.setIndex(tri)
 geo.boundingSphere=new T.Sphere(new T.Vector3(),1.42)
 const out=pos.array,col=rgb.array
 const px=[],py=[]
 for(let j=0;j<sides;j++){
  px.push(cos(TAU*j/sides));py.push(sin(TAU*j/sides))
 }
 function pulse(t){
  let k=base
  for(let arm=0;arm<8;arm++){
   const a=arm*TAU/8+.31,beat=t*2.7+arm*2.39
   const x=sin(a),z=cos(a),length=1.18+.1*cos(arm*8.2)
   let r=.158,y=.058
   for(let i=0;i<=segments;i++){
    const f=i/segments,curl=max(0,(f-.46)/.54)
    const theta=1.15-1.08*sin(f*PI*.91)+.39*sin(beat-6*f)-curl*curl*(3.52+1.6*cos(beat*.37))
    const dx=cos(theta),dy=-sin(theta)
    if(i){r+=length*dx/segments;y+=length*dy/segments}
    const wave=.116*f*sin(.63*beat+6*f),radius=.127*(1-f)**1.17+.003
    for(let j=0;j<sides;j++){
     const rad=radius*((j===4||j===6)&&i%2?1.115:1)
     const u=r-dy*px[j]*rad,v=wave+py[j]*rad
     out[k++]=x*u+z*v;out[k++]=y+dx*px[j]*rad;out[k++]=z*u-x*v
    }
   }
  }
  for(let i=0,j=0;i<phase.length;i++){
   const weight=.48+.47*sin(.77*t+phase[i])
   for(let h=0;h<3;h++,j++)col[j]=warm[j]+weight*(cool[j]-warm[j])
  }
  pos.needsUpdate=rgb.needsUpdate=true
  geo.computeVertexNormals()
 }
 return {geo,pulse}
}

export function makeOctopuses(scene){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.48})
 const animals=[],v=new T.Vector3(),vp=new T.Matrix4(),frustum=new T.Frustum(),bounds=new T.Sphere(v,1.71)
 function add(x,z,yaw,scale){
  // Choose a clear pocket big enough for a fully stretched arm.
  for(let n=0;n<21;n++){
   const a=x+.18*n*sin(n*2.4),b=z+.18*n*cos(n*2.4),h=floorY(a,b)
   let safe=true
   for(let i=0;i<12;i++){
    const u=a+cos(i*TAU/12)*.63,w=b+sin(i*TAU/12)*.63,y=floorY(u,w)
    if(Math.abs(y-h)>.35){safe=false;break}
    v.set(u,h+1.54,w);pushOut(v,1.35*scale)
    if(v.x!==u||v.z!==w||v.y!==h+1.54){safe=false;break}
   }
   if(!safe)continue
   const {geo,pulse}=model()
   const mesh=new T.Mesh(geo,mat)
   mesh.visible=false;mesh.name='Polpo'
   scene.add(mesh);animals.push({mesh,pulse,a,b,h,yaw,scale,phase:animals.length*2.39})
   break
  }
 }
 add(2.94,-8.2,-.63,.93)
 for(const c of caves){
  const s=c.sections.find(q=>q.u===9)
  add(c.x+9*c.dx-c.dz*(s.o+1.2),c.z+9*c.dz+c.dx*(s.o+1.2),Math.atan2(-c.dx,-c.dz),1.04)
 }
 add(-22,8,.95,.81)
 add(48,34,-1.7,.76)
 add(-67,66,2.4,.85)
 add(28,-105,-.2,1.08)
 return (time,camera)=>{
  const eye=camera.position||camera
  if(camera.isCamera){
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  for(const {a,b,h,yaw,scale,phase,mesh,pulse} of animals){
   mesh.visible=false
   const t=time+phase,jet=.5+.5*sin(t*1.53)
   const x=a+.55*sin(.73*t),z=b+.27*sin(t*.94+1)
   const y=h+1.44+.23*jet+.17*cos(.64*t)
   v.set(x,y,z)
   const dist=eye.distanceTo(v)
   if(dist>34||(camera.isCamera&&!frustum.intersectsSphere(bounds)))continue
   mesh.visible=true;mesh.position.copy(v)
   mesh.rotation.set(.16*sin(1.53*t-.61),yaw+.52*cos(.57*t),.1*sin(t*.67),'YXZ')
   const s=scale*min(1,(34-dist)/5)
   mesh.scale.set(s*(1-.042*jet),s*(1+.064*jet),s)
   const last=mesh.userData.lastPose
   if(dist<12||last===undefined||Math.abs(time-last)>.08){pulse(t);mesh.userData.lastPose=time}
  }
 }
}
