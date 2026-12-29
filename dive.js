import {Vector3 as Vector, MathUtils} from './three.module.js'
import {floorY,pushOut} from './reef.js'
import {fit,pathTo,line,ascent} from './routes.js'
import {makeItem,makeFish} from './treasures.js'
const {sin,cos,hypot,atan2,exp}=Math, {clamp}=MathUtils
export const names=['Diario','Fermaglio','Penna','Occhiali','Borsetta','Orsetto','Fiocco','Fotocamera','Bracciale','Portachiavi']
export const hints=[
 'Sulla sabbia chiara davanti alla barca, vicino a una stella marina.',
 'Tra i rami delle gorgonie, sul lato ovest della secca.',
 'Segui il pesce pagliaccio che nuota a est della barca.',
 'Un pesce azzurro li porta avanti e indietro oltre l’arco di pietra.',
 'Nel giardino di spugne viola, sul pianoro a est.',
 'Nella foresta di alghe a sudovest, ai piedi della parete.',
 'Lo ha preso il pesce giallo che nuota accanto alla Grotta del Vento.',
 'È dentro la Cattedrale, la grotta a nordovest.',
 'Nella Fossa del Nord. Guarda ai piedi delle due pareti più profonde.',
 'Cerca il ciondolo a forma di balena nella Grotta Azzurra.'
]
const spots=[[.83,15,.55],[-25,3,1.05],[8.5,18,-2.5,0],[-8,-24,-5.35,2],[54,29,.92],[-66,59,1.1],[12,81,-16,1],[-88,-46,.92],[27,-113,.72],[91,-61,.95]]
export const angleDiff=(a,b)=>atan2(sin(a-b),cos(a-b))
export function makeHunt(root){
 const items=spots.map(([x,z,y,k],i)=>{
  let obj=makeItem(i),fish=k===undefined?null:makeFish(k)
  let hidden=[1,4,5,7,8,9].includes(i)
  if(fish){root.add(fish);fish.scale.setScalar(1.13)}
  root.add(obj);obj.scale.setScalar(fish?.68:i===0?1.07:.95)
  return {i,obj,fish,x,z,y:fish?y:floorY(x,z)+y,found:false,hidden}
 })
 function update(t,eye){
  for(const a of items){
   const {i,x,y,z,fish,obj}=a
   obj.visible=!a.found
   if(fish){
    let u=t*(i===2?.35:.41)+i,b=3.45,c=1.84;
    fish.position.set(x+b*sin(u),y+.52*cos(2*u),z+c*cos(u))
    fish.position.y=Math.max(fish.position.y,floorY(fish.position.x,fish.position.z)+1.2)
    pushOut(fish.position,.83)
    let turn=atan2(c*sin(u),b*cos(u))
    fish.rotation.set(0,turn,-.2*sin(2*u),'YXZ');fish.userData.animate(t)
    obj.position.copy(fish.position).add(new Vector(.91,-.22,0).applyQuaternion(fish.quaternion))
   }else obj.position.set(x,y+.093*sin(i+1.9*t),z)
   if(a.found)continue
   obj.lookAt(eye)
   obj.rotateY(.37*sin(i+.97*t));obj.rotateZ(.18*sin(1.56*t+i)+(fish?-.55:.14))
  }
 }
 return {items,update}
}
export function makeDive(hunt){
 const items=hunt.items
 let path=[],recheck=0,stalled=0,wasDistance=Infinity
 const pos=new Vector(0,-3.65,25),velocity=new Vector()
 const state={pos,velocity,yaw:0,pitch:-.29,air:100,guide:null,goal:null,steering:false,started:false,surface:false,stuck:0,turn:0,stroke:0}
 const v=new Vector(),want=new Vector(),old=new Vector(),probe=new Vector()
 function reset(){
  path=[];stalled=recheck=0;wasDistance=Infinity;state.waypoint=null
  pos.set(0,-3.65,25);velocity.set(0,0,0)
  Object.assign(state,{arrived:null,yaw:0,pitch:-.28,air:100,guide:null,goal:null,steering:false,started:false,surface:false,stuck:0,turn:0,stroke:0})
 }
 function nearest(autofocus=false){
  let best=null,dist=1000
  for(const a of items){
   if(a.found)continue
   v.subVectors(a.obj.position,pos)
   const d=v.length()
   if(autofocus&&(d>13.6||Math.abs(angleDiff(atan2(v.x,-v.z),state.yaw))>.28||Math.abs(v.y)>.85*(d+1)))continue
   if(d<dist){best=a;dist=d}
  }return best
 }
 function chart(){
   stalled=0;recheck=1.1;wasDistance=Infinity
   const dest=state.guide?.obj.position
   path=dest?(state.guide.escape?ascent(pos):pathTo(pos,dest)):[]
   if(state.guide?.escape&&path.length){dest.copy(path[path.length-1]);dest.y=-.34;path[path.length-1]=dest.clone()}
   state.waypoint=path.length>1?path[0]:null
 }
 function track(item,move=false){
  state.guide=item;state.steering=!!item;state.goal=move?item:null;state.stuck=0;chart()
 }
 function free(){
  state.steering=false;state.guide=null;state.goal=null;state.stuck=0;state.waypoint=null
 }
 function step(dt,input){
   const s=state
   if(dt<=0)return null
   if(Math.abs(input.turn)>(s.steering&&input.forward>.45?.34:.001)||(input.vertical&&!(input.vertical>0&&s.guide?.escape&&s.goal))||input.forward<0||input.swivel)free()
   else if(input.forward>0)s.goal=null
   let fwd=s.goal?1:input.forward,vert=input.vertical
   if(fwd||vert||input.turn||input.swivel)s.started=true
   let target=s.goal||(s.steering?s.guide:null)
   const previous=s.yaw
   s.yaw+=(s.steering?0:input.turn)*dt*1.75+input.pan
   s.pitch=clamp(s.pitch+input.tilt,-.96,.68)
   if(target){
    const dest=target.obj?target.obj.position:target
    let goal=dest
    if(target.obj){
     recheck-=dt
     while(path.length>1){
       const next=path.length>2?path[1]:dest
       if(pos.distanceTo(path[0])<.9||(recheck<=0&&line(pos,next,.83))) {
        path.shift();wasDistance=Infinity;stalled=0
       }else break
     }
     if(stalled>.78||(recheck<=0&&pos.distanceTo(dest)<12&&path.length<2&&!line(pos,dest,.48)))chart()
     if(recheck<=0)recheck=.55
     s.waypoint=path.length>1?path[0]:null
     goal=s.waypoint||dest
     let now=pos.distanceTo(goal)
     if(fwd>.12&&now>=wasDistance-.002)stalled+=dt;else stalled=0
     wasDistance=now
    }
    v.subVectors(goal,pos)
    const flat=hypot(v.x,v.z),a=atan2(v.x,-v.z),delta=angleDiff(a,s.yaw)
    if(flat>.38)s.yaw+=delta*(1-exp(-5.3*dt))
    if(flat>2&&Math.abs(delta)>.82)fwd=0
    if(!target.obj&&v.length()<.75){free();fwd=0}
    const p=clamp(atan2(v.y,flat),-1.57,1.57)
    s.pitch+=(clamp(p,-.88,.5)-s.pitch)*(1-exp(-4.3*dt))
    if(fwd){
     if(s.waypoint)fwd*=clamp(v.length()*.38,.44,1)
     vert=fwd*sin(p);fwd*=cos(p)
    }
   }else if(!s.surface&&!vert&&fwd>0){
    const n=nearest(true)
    let slope=s.pitch
    if(n&&!input.swivel){
      v.subVectors(n.obj.position,pos)
      let a=atan2(v.x,-v.z)
      if(!input.turn)s.yaw+=angleDiff(a,s.yaw)*(1-exp(-2.8*dt))
      slope=clamp(atan2(v.y,hypot(v.x,v.z)),-1.23,1.23)
    }
    vert=fwd*sin(slope);fwd*=cos(slope)
   }
   if((input.vertical||input.turn)&&!input.swivel)s.pitch+=(-.13-s.pitch)*(1-exp(-2.7*dt))
   s.turn+=((s.yaw-previous)/dt-s.turn)*(1-exp(-6*dt))
   want.set(sin(s.yaw)*fwd,vert,-cos(s.yaw)*fwd)
   const guided=target&&target.obj&&s.steering
   if(guided&&fwd+Math.abs(vert)>0)want.copy(v).normalize().multiplyScalar(hypot(fwd,vert))
   const descend=s.surface&&(input.vertical<0||!!(target?.obj&&fwd>0&&!target.escape))
   if(s.surface&&!descend)want.y=0
   want.clampLength(0,1).multiplyScalar(s.surface&&!descend?(input.fast?4:2.65):(input.fast?8.5:5.35))
   velocity.lerp(want,1-exp(-dt*(guided?7.7:want.lengthSq()>0?5.8:8.8)))
   s.stroke=clamp(velocity.length()/5.15,0,1)
   // Ease through the last metre, including a deliberate dive from the surface.
   if(pos.y>-2.25&&velocity.y>0)velocity.y=Math.min(velocity.y,1.38+1.95*(-pos.y))
   if(pos.y>-2.25&&velocity.y<0)velocity.y=Math.max(velocity.y,-.65-1.65*(-pos.y))
   old.copy(pos)
   pos.addScaledVector(velocity,dt)
   if(descend){pos.y=-.51;velocity.y=Math.min(velocity.y,-.92);s.pitch=Math.min(s.pitch,-.2)}
   fit(pos,.49)
   if(s.guide?.poi&&(s.guide.escape?pos.y>=-.48:pos.distanceTo(s.guide.obj.position)<1.55)){
     s.arrived=s.guide.name;track(null);s.pitch=-.13
   }
   if(s.goal&&!s.goal.obj&&pos.distanceTo(old)<dt*.7){s.stuck+=dt;if(s.stuck>.54)free()}
   else s.stuck=0
   if(pos.y>-2.5){
     // Route a rising swimmer around the keel over the final two metres.
     const edge=clamp((pos.y+2.5)/2.02,0,1)
     const radius=edge*edge*(3-2*edge)
     const x=pos.x/4.15,z=(pos.z-28)/2.24,rad=hypot(x,z)
     if(rad<radius){
       if(s.surface&&!target&&fwd>0&&Math.abs(input.turn)<.16){
         // Turn the outgoing stroke into a glide along the hull.
         const sign=(x*want.z/2.24-z*want.x/4.15)<-.025?-1:1
         const angle=atan2(-sign*z*4.15,-sign*x*2.24)
         s.yaw+=angleDiff(angle,s.yaw)*(1-exp(-dt*5.2))
       }
       if(rad<.001)pos.z=28-2.24*radius
       else{pos.x=4.15*x*radius/rad;pos.z=28+2.24*z*radius/rad}
     }
   }
   if(pos.y>=-.48){
     if(!s.surface)s.pitch=-.15
     pos.y=0;velocity.y=0;s.surface=true
   }else s.surface=false
   if(s.started)s.air=clamp(s.air+dt*(s.surface?30:-(.54+Math.min(1,-pos.y/50)*.29+(input.fast&&s.stroke>.7?.22:0))),0,100)
   for(const a of items)if(!a.found&&pos.distanceTo(a.obj.position)<(a.fish?1.85:1.62)){
    a.found=true;a.obj.visible=false
    if(!s.guide||s.guide===a){track(null);s.pitch=-.12}
    velocity.multiplyScalar(.52);return a
   }
   return null
 }
 return Object.assign(state,{reset,step,track,free,nearest})
}
