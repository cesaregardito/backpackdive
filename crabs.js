import * as T from './three.module.js'
import {floorY,pushOut,caves} from './reef.js'

const {sin,cos,hypot,min,max,abs,PI}=Math, TAU=2*PI
const palettes=[
 // Dorsal shell, leg shadows, joints, pale ridges, claw, claw tips.
 [0xe4491d,0x861e2c,0xff8421,0xffda73,0xde2621,0xfff0c4],
 [0x1672aa,0x212965,0x26bde4,0x87efea,0x166cb9,0xff8b46],
 [0xca3328,0x6a1431,0xeb642e,0xffb330,0xc41c38,0xffc971]
]

// Bake a complete crab into one indexed mesh, keeping the moving spans of
// each leg, arm and finger so their joints can be posed without draw calls.
function shell(palette,near){
 const [back,dark,joint,ridge,red,tip]=palette
 const xyz=[],rgb=[],indices=[],legs=[],arms=[],c=new T.Color()
 const put=(x,y,z,tint,k=1)=>{
  xyz.push(x,y,z);c.setHex(tint);rgb.push(c.r*k,c.g*k,c.b*k)
 }
 function dome(x,y,z,w,h,d,color,carapace=false){
  const n=carapace?(near?24:12):(near?8:5),m=carapace?(near?11:6):(near?5:3)
  const base=xyz.length/3
  for(let i=0;i<=m;i++){
   const a=PI*i/m,b=cos(a),r=sin(a)
   for(let j=0;j<n;j++){
    const u=j*TAU/n,dx=r*cos(u),dz=r*sin(u)
    let col=color,light=.8+.23*b
    if(carapace){
     // The shell flares out beneath the eyes, with a toothed pale margin.
     col=b<-.28?dark:b<-.09?joint:b<.02?ridge:color
     if(b>.05)light=.91+.19*cos(u*6+b*4)+.09*sin(11*u+7*b)
     const tooth=b>-.15&&b<.35&&abs(dx)>.55&&j%2?.098:0
     put(x+w*dx*(1+.16*dz+tooth),y+h*b,z+d*dz,col,light)
    }else put(x+w*dx,y+h*b,z+d*dz,col,light)
    if(i>0){
     const q=base+i*n+j,v=base+i*n+(j+1)%n
     if(i>1)indices.push(q-n,v-n,q)
     if(i<m)indices.push(q,v-n,v)
    }
   }
  }
 }
 // Tapered cross sections through the carpus and the two curved fingers.
 function limb(side,points,n=near?6:4){
  const u=new T.Vector3(),v=new T.Vector3(),t=new T.Vector3(),axis=new T.Vector3(0,0,1)
  for(let i=0;i<points.length;i++){
   const [x,y,z,r,col]=points[i],a=points[max(i-1,0)],b=points[min(i+1,points.length-1)]
   t.set(side*(b[0]-a[0]),b[1]-a[1],b[2]-a[2]).normalize()
   if(!i){if(abs(t.z)>.95)axis.set(0,1,0);u.crossVectors(t,axis).normalize()}
   v.crossVectors(t,u).normalize();u.crossVectors(v,t).normalize()
   const off=xyz.length/3
   for(let j=0;j<n;j++){
    const r1=r*cos(TAU*j/n),r2=r*sin(TAU*j/n)
    put(side*x+r1*u.x+r2*v.x,y+r1*u.y+r2*v.y,z+r1*u.z+r2*v.z,col)
    if(i){
     const q=off+j,w=off+(j+1)%n
     indices.push(q-n,w-n,q,q,w-n,w)
    }
   }
  }
 }
 dome(0,.202,-.022,.298,.137,.216,back,true)
 for(const s of [-1,1]){
  // Eyestalks, small dark compound eyes and markings on the top of the shell.
  if(near){
   limb(s,[[.104,.23,.123,.036,red],[.135,.3,.169,.029,joint],[.134,.334,.176,.025,ridge]])
   dome(s*.134,.344,.181,.036,.034,.033,0x12122b)
   dome(s*.129,.359,.206,.009,.009,.008,0xb7e8f4)
   for(const [x,z,r] of [[.055,.065,.018],[.121,.021,.014],[.162,-.069,.023],[.183,-.029,.011],[.21,.045,.009]]){
    const y=.202+.137*Math.sqrt(1-(x/.298)**2-((z+.022)/.216)**2)
    dome(s*x,y,z,r,.007,r*.76,ridge)
   }
  }else dome(s*.135,.297,.157,.037,.045,.034,0x20172e)
  // Four walking legs per side. The toes fan out toward the rear.
  for(let i=0;i<4;i++){
   const begin=xyz.length,z=.098-.085*i,f=.12-.186*i,x=.537-.021*(i-1)**2
   const toe=x-.029
   limb(s,near?[
    [.169,.144,z,.035,dark],[.298,.13,z*1.35,.043,red],
    [x-.055,.225,f*.71,.029,back],[x-.034,.236,f*.77,.034,joint],
    [x-.013,.203,f*.84,.034,dark],[x,.108,f*.97,.022,joint],
    [x-.001,.099,f,.021,ridge],[toe,0,f,.001,dark]
   ]:[[.18,.15,z,.042,red],[x-.029,.233,f*.75,.04,back],[x,.1,f,.026,joint],[toe,0,f,.001,dark]])
   legs.push({begin,end:xyz.length,toe:s*toe,z:f,phase:(i+(s>0?1:0))*PI})
  }
  const begin=xyz.length
  limb(s,[[.171,.145,.07,.054,dark],[.339,.113,.154,.059,red],[.404,.174,.26,.045,joint],
   [.392,.22,.306,.054,dark],[.354,.264,.353,.096,red],[.306,.296,.387,.105,back],
   [.262,.302,.401,.079,red],[.204,.273,.427,.039,red],[.149,.27,.457,.024,tip],[.112,.299,.462,.001,tip]],near?9:5)
  const finger=xyz.length
  limb(s,[[.294,.346,.379,.043,dark],[.242,.39,.395,.044,red],[.196,.407,.408,.028,back],
   [.154,.408,.42,.019,tip],[.119,.384,.441,.001,tip]])
  arms.push({begin,finger,end:xyz.length,s})
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(indices);g.computeVertexNormals()
 g.boundingSphere=new T.Sphere(new T.Vector3(0,.22,0),.82)
 return {g,legs,arms}
}

// A short run, pause to forage, then scuttle back the other way.
function pose(mesh,model,t,amplitude,scale){
 const attr=mesh.geometry.attributes.position,p=attr.array,v=model.g.attributes.position.array
 const phase=t*1.43, gait=sin(phase),stride=gait*(1.5-.5*gait*gait)
 const effort=1-gait*gait
 const e=mesh.matrix.elements
 for(const {begin,end,toe,z,phase:offset} of model.legs){
  const step=stride*amplitude*12.7/scale+offset,dx=-.078*sin(step)*effort
  const lift=.085*max(0,-cos(step))*effort
  // Adapt each foot to the actual sand triangle below it.
  const floor=floorY(e[12]+e[0]*(toe+dx)+e[8]*z,e[14]+e[2]*(toe+dx)+e[10]*z)
  const dy=lift+(floor-e[13]-e[1]*(toe+dx)-e[9]*z)/e[5]
  for(let i=begin;i<end;i+=3){
   const f=max(0,1-v[i+1]*4.65)*min(1,abs(v[i])*3)
   p[i]=v[i]+f*dx;p[i+1]=v[i+1]+f*dy
  }
 }
 for(const {begin,finger,end,s} of model.arms){
  const lift=.043*sin(t*4+s)+.064*(1-effort)*(.5+.5*cos(t*6+2*s))
  const pinch=.071*(.5+.5*sin(t*5.7+s*1.83))
  for(let i=begin;i<end;i+=3){
   const f=min(1,(v[i+2]-.07)*3.2)
   p[i+1]=v[i+1]+f*lift-(i>=finger?pinch*max(0,(.294-abs(v[i]))*5.4):0)
  }
 }
 attr.needsUpdate=true
}

// All contact shadows share a single draw. Sample the sand below each
// perimeter point to keep the penumbra attached as crabs cross a slope.
function shadows(scene){
 const g=new T.BufferGeometry(),n=12,cap=24,points=new Float32Array(cap*3*(n+1)*3)
 const rgba=[],index=[],cx=[],cz=[]
 for(let i=0;i<n;i++){cx.push(cos(i*TAU/n));cz.push(sin(i*TAU/n))}
 for(let i=0;i<cap*3;i++){
  const k=i*(n+1)
  rgba.push(.015,.05,.058,i%3?.26:.48)
  for(let j=0;j<n;j++){
   rgba.push(.015,.05,.058,0)
   index.push(k,k+1+(j+1)%n,k+1+j)
  }
 }
 const pos=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage)
 g.setIndex(index);g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}))
 mesh.name='Ombre dei granchi';mesh.frustumCulled=false;mesh.visible=false
 mesh.userData.skipCPU=true
 scene.add(mesh)
 let cursor=0
 function spot(x,z,w,d){
  points[cursor++]=x;points[cursor++]=floorY(x,z)+.011;points[cursor++]=z
  for(let j=0;j<n;j++){
   const a=x+w*cx[j],b=z+d*cz[j]
   points[cursor++]=a;points[cursor++]=floorY(a,b)+.011;points[cursor++]=b
  }
 }
 return {
  add(x,z,yaw,s){
   if(cursor>=points.length)return
   const u=cos(yaw)*s,v=sin(yaw)*s
   spot(x,z,.43*s,.38*s)
   for(const side of [-1,1])spot(x+.29*side*u+.34*v,z+.34*u-.29*side*v,.21*s,.17*s)
  },
  submit(){
   mesh.visible=cursor>0
   if(mesh.visible){g.setDrawRange(0,cursor*n/(n+1));pos.needsUpdate=true}
   cursor=0
  }
 }
}

export function makeCrabs(scene){
 const paths=[]
 let seed=38127
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const probe=new T.Vector3()
 const finds=[[.83,15],[-25,3],[54,29],[-66,59],[-88,-46],[27,-113],[91,-61]]
 function place(x,z,yaw,kind,scale,span){
  if(hypot(x,z)>148)return false
  const dx=cos(yaw),dz=-sin(yaw)
  for(const [u,v] of finds)if(hypot(x-u,z-v)<1.17+span)return false
  for(const path of paths)if(abs(path.x-x)<4&&hypot(path.x-x,path.z-z)<path.span+span+1.23)return false
  // Check the whole traverse, including the claw clearance, against the
  // same outcrops and cave walls used for the swimmer's collision tests.
  for(let i=-4;i<=4;i++){
   const a=x+span*dx*i/4,b=z+span*dz*i/4,h=floorY(a,b)
   if(abs(floorY(a+.38,b)-floorY(a-.38,b))>.32||abs(floorY(a,b+.38)-floorY(a,b-.38))>.32)return false
   probe.set(a,h+.19*scale,b);pushOut(probe,.68*scale)
   if(probe.x!==a||probe.z!==b||probe.y!==h+.19*scale)return false
  }
  paths.push({x,y:floorY(x,z),z,yaw,dx,dz,kind,scale,span,phase:rand()*8,speed:.46+rand()*.32})
  return true
 }
 // Leave the central approach and the diary clear.
 place(-1.72,16,.21,0,1.08,.72)
 place(2.33,18.55,-.56,1,.91,.73)
 place(1.41,11.31,-.42,2,.81,1.17)
 place(-1.8,5.4,.15,1,.92,.79)
 place(.61,-7,.41,0,1,.87)
 for(const [x,z] of finds.slice(1)){
  for(let i=0,n=0;i<42&&n<3;i++){
   const a=rand()*TAU,r=2.5+rand()*2.5
   if(place(x+r*sin(a),z+r*cos(a),a+PI,n,.84+.15*rand(),.69))n++
  }
 }
 for(const c of caves)for(let k=-18;k<=18;k+=6){
  const u=c.sections.find(s=>s.u===k)
  const d=u.o+1.6*cos(k)
  place(c.x+c.dx*k-c.dz*d,c.z+c.dz*k+c.dx*d,rand()*TAU,k%4===0?0:1,.94,.9)
 }
 for(let z=-145;z<=145;z+=13)for(let x=-145;x<=145;x+=13){
  for(let i=0;i<6;i++){
   const a=x+13*rand(),b=z+13*rand()
   if(abs(a)<5&&b>0&&b<22)continue
   if(place(a,b,rand()*TAU,rand()*3|0,.62+rand()*.41,.6+rand()*.58))break
  }
 }
 const shade=shadows(scene)
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.43})
 const models=[false,true].flatMap(near=>palettes.map(p=>({...shell(p,near),pool:[],used:0})))
 const frustum=new T.Frustum(),vp=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1)
 // The meshes share indices, colours and normals. Only posed positions vary.
 function newCrab(model){
  const g=new T.BufferGeometry(),base=model.g
  g.setIndex(base.index)
  g.setAttribute('normal',base.attributes.normal)
  g.setAttribute('color',base.attributes.color)
  g.setAttribute('position',base.attributes.position.clone().setUsage(T.DynamicDrawUsage))
  g.boundingSphere=base.boundingSphere
  const mesh=new T.Mesh(g,material)
  mesh.name='Granchio';mesh.visible=false
  model.pool.push(mesh);scene.add(mesh)
  return mesh
 }
 // Register the material before the caustic shader pass.
 newCrab(models[0])
 return (time,camera)=>{
  const eye=camera.position||camera
  if(camera.isCamera){
   camera.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  }
  for(const model of models)model.used=0
  for(const path of paths){
   const {x,y,z,span,dx,dz,kind,yaw}=path
   if((eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2>27**2)continue
   const t=time*path.speed+path.phase,f=sin(t*1.43),travel=span*f*(1.5-.5*f*f)
   const a=x+travel*dx,b=z+travel*dz,h=floorY(a,b)
   const distance=hypot(a-eye.x,h-eye.y,b-eye.z)
   if(distance>=25)continue
   if(camera.isCamera){
    bounds.center.set(a,h+.2,b)
    if(!frustum.intersectsSphere(bounds))continue
   }
   const model=models[kind+(distance<10?3:0)]
   const mesh=model.pool[model.used]||newCrab(model)
   model.used++;mesh.visible=true
   const scale=path.scale*min(1,(25-distance)*.25)
   const u=dx*.37,v=dz*.37
   const pitch=(floorY(a+v,b-u)-floorY(a-v,b+u))/.74
   const roll=(floorY(a+u,b+v)-floorY(a-u,b-v))/.74
   mesh.position.set(a,h+.007*scale*sin(13*t),b)
   mesh.rotation.set(Math.atan(pitch),yaw+.103*sin(t*2.86),Math.atan(roll),'YXZ')
   mesh.scale.setScalar(scale)
   mesh.updateMatrix()
   pose(mesh,model,t,span,path.scale)
   shade.add(a,b,mesh.rotation.y,scale)
  }
  shade.submit()
  for(const model of models)for(let i=model.used;i<model.pool.length;i++)model.pool[i].visible=false
 }
}
