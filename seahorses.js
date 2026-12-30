import * as T from './three.module.js'
import {floorY,pushOut} from './reef.js'

const {sin,cos,hypot,PI}=Math
const paints=[
  [0xffae22,0xae431b,0xffe98a,0xff6725,0xfff5c2],
  [0xff7055,0x9a1f42,0xffcf9d,0xc83552,0xffedd2],
  [0x58dec2,0x105682,0xffdf74,0x187b93,0xd3ffe4],
  [0xce7ee8,0x652673,0xffc575,0xa2429c,0xffe6d4]
]

// Build the plated trunk and prehensile tail as one tapering sweep.
// A close-up also gets cheek fins, pearl markings and a ridged coronet.
function hippocampus(palette,close){
 const [body,shadow,crest,mark,bib]=palette
 const xyz=[],rgb=[],idx=[],rays=[],cache=new Map()
 function point(x,y,z,tone,k=1){
  if(!cache.has(tone))cache.set(tone,new T.Color(tone))
  const c=cache.get(tone)
  xyz.push(x,y,z);rgb.push(c.r*k,c.g*k,c.b*k)
  return xyz.length/3-1
 }
 function tube(rings,sides,tone,plated=false){
  for(let i=0;i<rings.length;i++){
   const [x,y,a,b=a,z=0]=rings[i]
   const [x0,y0]=rings[Math.max(i-1,0)],[x1,y1]=rings[Math.min(i+1,rings.length-1)]
   const spacing=hypot(x1-x0,y1-y0),dx=(x1-x0)/spacing,dy=(y1-y0)/spacing
   const first=xyz.length/3
   for(let j=0;j<sides;j++){
    const angle=j*(2*PI/sides),ca=cos(angle),sa=sin(angle)
    let color=tone,k=1
    if(plated){
     const shade=close&&i%2===0
     color=ca>.66&&i<11?bib:ca<-.7?(shade?crest:mark):shade?crest:body
     if(close&&i>8&&i%4===0)color=mark
     k=j%2?.91:1
    }else if(Array.isArray(tone))color=tone[i]
    point(x-a*dy*ca,y+a*dx*ca,z+b*sa,color,k)
    if(i>0){
     const m=first+j,n=first+(j+1)%sides
     idx.push(m-sides,n-sides,m,n-sides,n,m)
    }
   }
  }
 }
 // The upper neck arches back behind the jaw, then forward into the brood pouch.
 const trunk=[
  [-.063,.39,.01],[-.078,.355,.072,.062],[-.1,.305,.078,.062],
  [-.105,.255,.068,.058],[-.084,.2,.068,.057],[-.05,.165,.075,.062],
  [-.017,.124,.092,.073],[.014,.077,.113,.083],[.028,.018,.13,.089],
  [.028,-.047,.128,.088],[.011,-.103,.111,.084],[-.024,-.158,.089,.073],
  [-.068,-.198,.071,.058],[-.111,-.248,.053,.046],[-.136,-.305,.044,.042]
 ]
 const steps=close?38:15
 for(let j=0;j<=steps;j++){
  const t=j/steps,a=PI+2.75*PI*t,r=.156-.142*t
  trunk.push([.014+r*cos(a),-.365+r*sin(a),.038-.031*t])
 }
 const [tx,ty]=trunk[trunk.length-1]
 trunk.push([tx-.006,ty+.004,0])
 if(close)tube(trunk,12,body,true)
 else tube(trunk.filter((_,j)=>j>14||j%2===0||j===3||j===7),5,body,true)
 // With the root fixed, the last turn of the tail quietly tightens and releases.
 const tailStart=16*12*3,tailEnd=xyz.length
 // Each cheek tapers into the tubular snout, with a flared lip.
 const face=[[-.129,.355,0],[-.106,.371,.055],[-.072,.38,.081,.072],[-.018,.375,.104,.085],
  [.04,.357,.101,.082],[.092,.328,.081,.065],[.136,.302,.048,.045],
  [.19,.276,.03,.032],[.258,.246,.027],[.279,.236,.037],[.29,.231,.033],[.286,.233,0]]
 if(close)tube(face,14,[mark,mark,body,body,body,body,crest,body,body,mark,crest,shadow])
 else tube([face[0],face[2],face[4],face[6],face[7],face[9],face[11]],6,body)
 function spike(x,y,bx,by,w){
  if(close)tube([[x,y,w],[x*.45+bx*.55,y*.45+by*.55,w*.65],[bx,by,0]],6,[mark,body,crest])
  else tube([[x,y,w],[bx,by,0]],4,[mark,crest])
 }
 spike(-.013,.44,-.055,.565,.046)
 spike(-.058,.434,-.138,.524,.033)
 spike(.018,.445,.024,.52,.025)
 spike(-.112,.384,-.184,.433,.026)
 if(close){
  for(const i of [2,3,4,5,11,12,13,14,15]){
   const [x,y,a]=trunk[i],neck=i<6,tail=i>11
   const sx=x-a*.71,sy=y+(neck?.022:tail?.019:.028)
   spike(sx,sy,sx-(neck?.067:.053),sy+.034,.017)
  }
 }
 function disc(x,y,s,r,z1,z2,c,segments){
  const center=point(x,y,s*z2,c)
  for(let i=0;i<segments;i++){
   const a=s*i*2*PI/segments
   point(x+r*cos(a),y+r*sin(a),s*z1,c,.9+.14*sin(a))
   idx.push(center,center+i+1,center+1+(i+1)%segments)
  }
 }
 for(const s of [-1,1]){
  if(!close){
   disc(.066,.367,s,.032,.082,.107,0x11152a,7)
   continue
  }
  // Wrap the projecting eye from the cheek through the iris to the pupil.
  const rings=[[.043,.05,shadow],[.04,.082,shadow],[.033,.096,crest],
    [.026,.101,crest],[.025,.102,0x11152a],[.013,.11,0x11152a],[0,.112,0x11152a]]
  for(let k=0;k<rings.length;k++){
   const [r,z,c]=rings[k],first=xyz.length/3
   for(let j=0;j<12;j++){
    const a=PI*s*j/6
    const m=point(.064+r*cos(a),.366+r*sin(a),s*z,c)
    if(k>0){
     const n=first+(j+1)%12
     idx.push(m-12,n-12,m,n-12,n,m)
    }
   }
  }
  disc(.074,.375,s,.007,.111,.114,0xfffaf0,7)
  for(const [x,y,z] of [[-.028,.382,.086],[-.048,.362,.084],[-.011,.347,.086],[.023,.318,.08],
    [-.005,.31,.069],[-.1,.275,.064],[-.083,.22,.061],[.055,.053,.086],[.071,.018,.086],
    [.047,-.021,.091],[.062,-.064,.087],[-.005,-.108,.088],[-.051,-.163,.071]]){
   disc(x,y,s,.009,z,z+.003,bib,6)
  }
 }
 // Fin rays flutter in phase down the back, in a thin, two-sided fan.
 function fan(side){
  const n=close?12:4
  for(const f of [-1,1])for(let i=0;i<=n;i++){
   const u=i/n,bow=sin(u*PI)**.63
   const x=side?-.048-.039*u:-.106+.043*u,y=side?.333-.04*u:.148-.28*u
   const a=point(x,y,.039*side,shadow)
   const tip=point(x-bow*(side?.115:.143)-.025,y-.042*bow,
    side*(.064+.062*bow),i%2?bib:crest)
   if(close)rays.push([tip*3+2,xyz[tip*3+2],bow,i*.59+side*2])
   if(i&&f>0)idx.push(a-2,a-1,a,a,a-1,a+1)
   if(i&&f<0)idx.push(a,a-1,a-2,a+1,a-1,a)
  }
 }
 fan(0)
 if(close){fan(1);fan(-1)}
 const g=new T.BufferGeometry()
 const positions=new T.Float32BufferAttribute(xyz,3)
 if(close)positions.setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',positions)
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere()
 g.boundingSphere.radius+=.03
 return {geometry:g,flutter(t){
  if(!rays.length)return
  const curl=.5*sin(t*1.72)+.15*cos(t*2.7)
  const data=positions.array
  for(let i=tailStart;i<tailEnd;i+=36){
   const f=(i-tailStart)/(tailEnd-tailStart)
   const bend=f*f*curl,c=cos(bend),s=sin(bend)
   for(let j=i;j<i+36;j+=3){
    const x=xyz[j]-.014,y=xyz[j+1]+.365
    data[j]=.014+x*c-y*s
    data[j+1]=-.365+x*s+y*c
   }
  }
  for(const [j,z,w,a] of rays)data[j]=z+.026*w*sin(t*24-a)
  positions.clearUpdateRanges()
  positions.addUpdateRange(tailStart,tailEnd-tailStart)
  positions.addUpdateRange(rays[0][0],positions.count*3-rays[0][0])
  positions.needsUpdate=true
 }}
}

export function makeSeahorses(scene){
 const colonies=[],v=new T.Vector3(),probe=new T.Vector3()
 // Height is measured from the sand. Move up over solid outcrops, keeping
 // space for the full curling tail and the small loop each animal swims.
 function pair(x,z,h,yaw,color,size=.7){
  for(let j=0;j<2;j++){
   const k=colonies.length+1,side=j-.5
   const px=x+side*.88*cos(yaw),pz=z-side*.88*sin(yaw)
   let y=floorY(px,pz)+h+j*.56
   while(y<-.9){
    v.set(px,y,pz);pushOut(probe.copy(v),.77)
    if(probe.distanceToSquared(v)<1e-8)break
    y+=.28
   }
   if(y<-.9)colonies.push({x:px,y,z:pz,yaw:yaw+j*PI,phase:k*2.39,color:(color+j)%4,size:size*(j?.84:1)})
  }
 }
 pair(3.09,17.74,2.14,-.38,0,.79)
 pair(-3.28,19.36,1.94,.37,1,.71)
 pair(-5.84,18.18,4.52,.04,0)
 pair(4.62,13.47,2.35,.86,2)
 pair(-3.43,5.25,1.69,-.88,2)
 pair(3.9,1.96,2.31,.45,1)
 pair(9.14,15.2,3.8,1.21,0)
 pair(-8.57,12.38,3.8,.74,2)
 pair(-23.69,4.43,1.66,1.02,0)
 pair(-26.53,1.76,1.34,.38,3)
 pair(52.38,30.42,1.53,.81,1)
 pair(54.29,27.39,1.85,.35,3)
 pair(-63.42,58.05,2.74,.44,0,.84)
 pair(-67.13,61.03,1.72,.24,1)
 pair(-66.91,54.76,3.79,.82,3)
 pair(-69.81,59.15,5.64,1.72,2)
 pair(-88.21,-43.71,1.09,.84,0)
 pair(92.6,-62.12,1.36,1.68,2)
 pair(37.8,96.9,1.28,-.43,3)
 for(let i=0;i<41;i++){
  const r=i<27?28+(i*29%73):103+(i*21%37),u=i*2.39
  pair(cos(u)*r,sin(u)*r,1.35+.46*sin(i),u*.71,i%4)
 }
 const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.045})
 const batches=[]
 for(const close of [false,true])for(const palette of paints){
  const {geometry,flutter}=hippocampus(palette,close)
  const mesh=new T.InstancedMesh(geometry,skin,colonies.length)
  mesh.name='Cavallucci marini';mesh.visible=false;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batches.push({mesh,flutter});scene.add(mesh)
 }
 const pose=new T.Object3D(),frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere()
 return (time,camera)=>{
  for(const {mesh} of batches)mesh.count=0
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  for(const fish of colonies){
   const {x,y,z,phase,yaw,size,color}=fish
   const d2=v.set(x,y,z).distanceToSquared(camera.position)
   if(d2>24*24)continue
   const u=time*(.92+.19*cos(phase))+phase
   pose.position.set(x+.127*sin(u),y+.151*cos(1.59*u)+.046*sin(2.27*u),z+.142*sin(.89*u))
   bounds.center.copy(pose.position);bounds.radius=size*.65
   if(!frustum.intersectsSphere(bounds))continue
   pose.rotation.set(.098*sin(u),yaw+.56*cos(.75*u)+.11*sin(1.57*u),.147*sin(1.59*u+.37)-.061,'YXZ')
   pose.scale.setScalar(size*Math.min(1,(24-Math.sqrt(d2))*.25))
   pose.updateMatrix()
   const {mesh}=batches[color+(d2<8*8?4:0)]
   mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  for(const [i,{mesh,flutter}] of batches.entries()){
   mesh.visible=mesh.count>0
   if(!mesh.visible)continue
   flutter(time+i*.36)
   mesh.instanceMatrix.clearUpdateRanges()
   mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
   mesh.instanceMatrix.needsUpdate=true
  }
 }
}
