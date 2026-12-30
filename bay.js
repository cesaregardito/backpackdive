import * as T from './three.module.js'
import {makeSwimmer} from './swimmer.js'
import {makeHorizon} from './horizon.js'
import {makeSurface} from './surface.js'
import {makeCrabs} from './crabs.js'
import {makeOctopuses} from './octopus.js'
import {makeSeahorses} from './seahorses.js'
import {buildReef,floorY,pushOut,caveDarkness} from './reef.js'
import {makeFauna,makeItem,makeFish} from './treasures.js'
import {makeBoat,makeBag} from './boat.js'
import {makeView} from './sea.js'
import {makeHunt,makeDive} from './dive.js'
import {ascent,sampleRoute,fit} from './routes.js'
const V=T.Vector3, PI=Math.PI, {sin,cos,hypot}=Math,{clamp,smoothstep:blend,lerp}=T.MathUtils
const v=new V(),w=new V(),tmp=new V(),turn=new T.Quaternion(),r=new T.Euler(0,0,0,'YXZ')
const boatZ=28
export function makeBay(canvas,sound,report){
 const build=buildBay(canvas,sound)
 if(!report){
   let step
   do{step=build.next()}while(!step.done)
   return step.value
 }
 return (async()=>{
   let last=0
   for(;;){
     const step=build.next()
     if(step.done)return step.value
     if(performance.now()-last<28)continue
     report(step.value);await new Promise(ready=>requestAnimationFrame(ready));last=performance.now()
   }
 })()
}
function* buildBay(canvas,sound){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.065,122)
 const sun=new T.DirectionalLight(0xfff1d0,2.1),fill=new T.DirectionalLight(0x9fe5ff,.62)
 sun.position.set(6,10,5);fill.position.set(-4,1,-7)
 const hemi=new T.HemisphereLight(0xd0ffff,0x679acc,2.26)
 scene.add(hemi,sun,fill)
 const fog=new T.FogExp2(0x058db6,.037),clear=new T.FogExp2(0xa6edff,.009)
 const water=new T.Group(),reef=yield* buildReef(water)
 yield 79
 const fauna=makeFauna(water)
 const crabs=makeCrabs(water),seahorses=makeSeahorses(water),octopuses=makeOctopuses(water)
 yield 83
 const hunt=makeHunt(water),dive=makeDive(hunt)
 yield 88
 const boat=makeBoat(),bag=makeBag()
 yield 91
 const lia=makeSwimmer(),mom=makeSwimmer(true)
 yield 95
 const spill=Array.from({length:10},(_,i)=>makeItem(i)),thief=makeFish(0)
 scene.add(water,lia,mom,boat,bag,thief,...spill)
 const zone=new T.Group()
 for(let n=0;n<24;n++){
  let a=n*PI/12
  const buoy=new T.Mesh(new T.SphereGeometry(.28,10,7),new T.MeshLambertMaterial({color:n%2?0xff7930:0xffe235}))
  buoy.position.set(sin(a)*151,-.1,cos(a)*151);zone.add(buoy)
 }
 water.add(zone)
 const torch=new T.SpotLight(0xffefd7,0,26,.59,.79,1.58)
 scene.add(torch,torch.target)
 const hose=new T.Group(),tube=new T.CylinderGeometry(.013,.013,1,7),rubber=new T.MeshLambertMaterial({color:0xe9ad31,emissive:0x523513})
 for(let i=0;i<14;i++)hose.add(new T.Mesh(tube,rubber))
 scene.add(hose);hose.visible=false
 const upAxis=new V(0,1,0),tubeA=new V(),tubeB=new V(),tubeP=new V(),tubeQ=new V()
 function link(){
   hose.visible=true
   mom.userData.spare.getWorldPosition(tubeA);lia.userData.bubbles.getWorldPosition(tubeB)
   tubeP.copy(tubeA)
   hose.children.forEach((g,i)=>{
    const f=(i+1)/14
    tubeQ.lerpVectors(tubeA,tubeB,f);tubeQ.y-=.23*sin(PI*f)
    g.position.lerpVectors(tubeP,tubeQ,.5)
    v.subVectors(tubeQ,tubeP);g.scale.y=v.length()+.003;g.quaternion.setFromUnitVectors(upAxis,v.normalize())
    tubeP.copy(tubeQ)
   })
 }
 for(const [x,z,r] of [[.18,-.01,.31],[-1.04,-.26,.4],[1.12,.72,.37]]){
  const shade=new T.Mesh(new T.CircleGeometry(r,28),new T.MeshBasicMaterial({color:0x281914,transparent:true,opacity:.32,depthWrite:false}))
  shade.position.set(x,.554,z);shade.rotation.x=-PI/2;shade.scale.y=.74;boat.add(shade)
 }
 const skyline=makeHorizon(scene),surface=makeSurface(scene,skyline.reflection)
 yield 98
 const view=makeView(canvas,scene,camera,skyline)
 const left=lia.getObjectByName('Mano sinistra'),right=mom.getObjectByName('Mano destra')
 let t=0,lastAir=0,lastStage='',filmStart=false,isWet=false,phase='',carry=new V(),pickup=null
 let follow=new V(),focus=new V(),frontal=false
 const setLens=f=>{if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix()}}
 function wet(on){
   surface.mesh.visible=false;scene.userData.afloat=false;scene.userData.waterline=0;hose.visible=false;water.visible=on;isWet=on;scene.fog=on?fog:clear;boat.visible=!on||camera.position.distanceTo(boat.position)<34;
   boat.userData.under(on);bag.visible=!on;hemi.intensity=on?2.26:2.48
   sound.depth(on)
 }
 function rolling(amplitude=0){
  boat.position.set(0,.1*sin(t*1.83),boatZ);boat.rotation.set(.025*cos(t*1.4)+amplitude,.001*sin(t*.71),.022*sin(t*1.6)+.36*amplitude)
 }
 function pose(g,x,y,z,yaw,pitch,roll,speed,stand,reach=0,fear=0,lean=0){
  g.visible=true;g.position.set(x,y,z);g.rotation.set(pitch,yaw,roll,'YXZ');g.userData.animate(t,speed,stand,reach,fear,lean)
 }
 function deck(u,tip=false){
   wet(false)
   let wave=tip?Math.pow(sin(PI*clamp((u-1.6)/1.32,0,1)),2):0
   rolling(.11*wave)
   const lean=tip?blend(u,1.86,2.52):0
   const toWorld=(x,y,z)=>v.set(x,y,z).applyQuaternion(boat.quaternion).add(boat.position)
   toWorld(.18,1.53,-.01)
   pose(lia,v.x,v.y,v.z,PI+.25+.51*lean+.1*cos(t*1.4),-.10*lean,.034*sin(t*1.8),0,1,0,0,lean)
   lia.quaternion.premultiply(boat.quaternion)
   toWorld(-1.04,1.79,-.26)
   pose(mom,v.x,v.y,v.z,PI+.68+.15*lean+.13*sin(t),-.08*lean,.017*cos(t*2),0,1,0,0,.4*lean)
   mom.quaternion.premultiply(boat.quaternion)
   const fall=tip?blend(u,1.85,2.84):0
   toWorld(1.12-.12*fall,.978+.135*fall,.72+.58*fall)
   bag.position.copy(v);bag.rotation.set(2.13*fall,.11,-.03-.09*wave);bag.quaternion.premultiply(boat.quaternion)
   let portrait=clamp(1.1-camera.aspect,0,.68)
   setLens(40+portrait*14)
   let approach=tip?blend(u,.1,3.54):0
   camera.position.set(2.26-.74*approach,2.72-.43*approach,boatZ+5.52-2.12*approach+portrait*3.7)
   camera.lookAt(.12+.54*approach,1.41-.34*approach,boatZ+.21+.8*approach)
   if(tip){
    for(let i=0;i<10;i++){
     let f=(u-2.45-.095*i);const m=spill[i]
     m.visible=f>=0&&f<.65
     if(!m.visible)continue
     const size=.31+blend(f,0,.5)*.19
     m.scale.setScalar(size)
     m.position.set(1.02+sin(i*4.52)*1.25*f,1.01+f*(.46+.47*sin(i)) -4.4*f*f,boatZ+1.74+f*(1.41+.6*cos(i*27)))
     m.rotation.set(1.1*f+sin(i),f*cos(i),i*1.15-f*3)
    }
   }else spill.forEach(a=>a.visible=false)
   thief.visible=false
 }
 function intro(u){
   const cut=u>=4.21
   if(!cut){
    deck(u,true)
    if(u>2.91&&!filmStart){sound.splash();filmStart=true}
    return u<2.1?dive.player+' ha otto anni. È in barca con la mamma.':'«Mamma, lo zaino!»'
   }
   if(u<8.65){
    wet(true);rolling();lia.visible=mom.visible=false
    hunt.items.forEach(a=>{a.obj.visible=false;if(a.fish)a.fish.visible=false})
    const f=u-4.21,q=blend(f,0,4)
    if(lastStage!=='spill'){sound.splash();view.emit(new V(.4,-2,30),20);lastStage='spill'}
    let portrait=clamp(1-camera.aspect,0,.68)
    setLens(54+portrait*18)
    camera.position.set(1.42-.6*q,-2.43-2.31*q,36.3-1.9*q+portrait*3.5)
    camera.lookAt(.4,-1.7-2.91*q,30)
    for(let i=0;i<10;i++){
     const a=spill[i],k=(f+.34-i*.054)
     a.visible=true;a.scale.setScalar(i===0?.83:.63)
     a.position.set(.56+(i===0?-.92:2.52*sin(i*3.78))*(.53+.25*f),-.56-k*(1.02+.31*cos(i))-.86*sin(i*8),30+1.35*sin(i*2.7+.61))
     a.rotation.set(.3*sin(t+i),.64*cos(t*.81+i),.42*sin(i+t)+i*.12)
    }
    const pen=spill[2],caught=blend(f,1.42,1.85)
    const fx=lerp(5.5,pen.position.x+1,blend(f,0,1.74))-Math.max(0,f-1.75)*2.1
    const fy=lerp(pen.position.y,-3.84,caught)+.14*sin(4*f)
    thief.visible=true;thief.position.set(fx,fy,pen.position.z);thief.rotation.y=PI;thief.userData.animate(t)
    if(f>1.36)pen.position.lerp(tmp.set(fx-.88,fy-.21,pen.position.z),caught)
    return u<6.45?'La corrente trascina via dieci oggetti.':'«Ma… quel pesce ha la mia penna!»'
   }
   if(lastStage!=='jump'){lastStage='jump';sound.splash();view.emit(new V(.1,-2,25.9),22,1.4)}
   wet(true);rolling()
   spill.forEach(a=>a.visible=false);thief.visible=false
   hunt.update(t,camera.position)
   hunt.items.forEach(a=>{if(a.fish)a.fish.visible=true})
   const diveIn=blend(u,8.65,11.38)
   pose(lia,0,-.39-3.26*diveIn,26.6-1.6*diveIn,0,-.72+.48*diveIn,.065*sin(t*2),.9,0)
   const az=1.81*(1-diveIn)+.28
   camera.position.set(4.14*sin(az),-2.25+.81*diveIn,lia.position.z+4.14*cos(az))
   camera.lookAt(.95*diveIn,lia.position.y-.25*diveIn,lia.position.z-1.45*diveIn)
   setLens(camera.aspect<.82?69:60)
   return '«Ti tengo d’occhio, '+dive.player+'. Resta in vista.»'
 }
 // Both halves of a split-level frame use one animated rig and one camera.
 // Maintain the orbit as the lens clears the surface, even on a quick reversal.
 let hullHidden=false,breach=0,waterline=0,smoothY=-3.65,smoothPitch=0
 const swimmer=new V(),camTarget=new V(),airTarget=new V(),lookTarget=new V()
 function aim(jump,dt,q){
  const s=dive,p=swimmer,yaw=s.yaw
  const px=sin(yaw),pz=-cos(yaw),high=blend(p.y,-3.15,-.54)
  const pitch=lerp(s.pitch,clamp(s.pitch,-.3,.16),high)
  const zoom=camera.aspect<.82?4.6:4.08,span=zoom*cos(pitch)
  const shoulder=clamp(camera.aspect*1.82,.54,1.22),offset=shoulder+clamp(s.turn,-2,2)*.10
  camTarget.set(p.x-px*span-pz*offset,Math.min(-.46,p.y+1.16-zoom*sin(pitch)),p.z-pz*span+px*offset)
  pushOut(camTarget,.42)
  camTarget.y=clamp(camTarget.y,floorY(camTarget.x,camTarget.z)+.49,-.46)
  lookTarget.set(p.x+px*1.55-pz*shoulder*.78,p.y+.54-.35*high+sin(pitch)*1.55,p.z+pz*1.55+px*shoulder*.78)
  const side=Math.min(.76,camera.aspect*.64),zs=camera.aspect<.82?3.72:3.37
  const h=clamp(1.10-s.pitch*.76,.94,2.07)+.018*sin(t*2.7)
  airTarget.set(p.x-px*zs-pz*side,h,p.z-pz*zs+px*side)
  camTarget.lerp(airTarget,q)
  lookTarget.lerp(v.set(p.x+px*2.72-pz*side*.66,.72+s.pitch*.63,p.z+pz*2.72+px*side*.66),q)
  follow.lerp(camTarget,jump?1:1-Math.exp(-dt*12.6))
  focus.lerp(lookTarget,jump?1:1-Math.exp(-dt*15.3))
  camera.position.copy(follow)
  if(q<.8)for(let n=.25;n<=1;n+=.125){
    tmp.copy(p).lerp(follow,n);v.copy(tmp);pushOut(tmp,.26)
    if(tmp.distanceToSquared(v)>.001||tmp.y<floorY(tmp.x,tmp.z)+.24){
     camera.position.copy(p).lerp(follow,clamp(n-.13,.44,1));camera.position.y=Math.min(-.15,camera.position.y+.38)
     pushOut(camera.position,.26);break
    }
  }
  const lens=lerp(camera.aspect<.82?69:60,camera.aspect<.82?68:64,q)
  setLens(lens)
  camera.position.y=Math.max(camera.position.y,floorY(camera.position.x,camera.position.z)+.48)
  camera.lookAt(focus);camera.updateMatrixWorld()
  // Keep the lens on its orbit. Cull the boat only when the hull would cover
  // the swimmer (including the frames where the lens is inside its stern).
  hullHidden=false
  if(camera.position.y>-1.55 && hypot(p.x,p.z-boatZ)<9){
   for(let i=1;i<=24;i++){
    tmp.lerpVectors(p,camera.position,i/24)
    if(hypot(tmp.x/3.49,(tmp.z-boatZ)/1.77)<1){hullHidden=true;break}
   }
  }
  waterline=blend(camera.position.y,-.35,.49)
 }
 function airPass(){
  const p=swimmer
  water.visible=false;surface.mesh.visible=true;scene.userData.afloat=true
  scene.fog=clear;boat.userData.under(false)
  const dist=hypot(p.x,p.z-boatZ)
  boat.visible=!hullHidden&&dist<109
  if(!hullHidden&&dist<66){
    v.set(-.42,1.79,-.16).applyQuaternion(boat.quaternion).add(boat.position)
    pose(mom,v.x,v.y,v.z,Math.atan2(v.x-p.x,v.z-p.z),0,.017*cos(t*2),0,1)
    mom.quaternion.premultiply(boat.quaternion)
    bag.visible=true
    bag.position.set(1.12,.978,.72).applyQuaternion(boat.quaternion).add(boat.position)
    bag.quaternion.copy(boat.quaternion)
  }else bag.visible=mom.visible=false
  sun.intensity=2.22;hemi.intensity=2.05;fill.intensity=.49;torch.intensity=0
  surface.update(t,p,camera.position,dive.stroke)
 }
 function swim(dt,jump=false){
  const p=dive.pos,s=dive.stroke
  if(jump&&dt>0){breach=dive.surface?1:0;smoothY=p.y;smoothPitch=0}
  const up=dive.surface
  const near=blend(p.y,-1.85,-.44)
  const target=up?1:.10*near
  const step=Math.min(.099,dt)*(up?1.06:1.32)
  breach+=clamp(target-breach,-step,step)
  const q=blend(breach,0,1)
  smoothY=lerp(smoothY,p.y,1-Math.exp(-dt*7.9))
  if(p.y< -3.4&&q===0)smoothY=p.y
  swimmer.copy(p);swimmer.y=lerp(p.y,smoothY,Math.max(q,blend(p.y,-3.4,-1.85)))
  // Keep the swimmer at the interface until the camera follows her down.
  if(!up&&q>0)swimmer.y=lerp(swimmer.y,-.04,blend(q,.01,.43))
  aim(jump&&dt>0,dt,q)
  wet(waterline<1);rolling()
  if(hullHidden)boat.visible=false
  scene.userData.waterline=waterline
  mom.visible=thief.visible=false
  if(jump){spill.forEach(a=>a.visible=false);hunt.items.forEach(a=>{if(a.fish)a.fish.visible=true})}
  lia.visible=true
  hunt.update(t,camera.position)
  const surfacePose=Math.max(q,near*.48,.84*waterline)
  const inclination=lerp(clamp(dive.velocity.y*.17,-.89,.9)-.04,.94-.38*s,surfacePose)
  smoothPitch=lerp(smoothPitch,inclination,jump&&dt>0?1:1-Math.exp(-dt*9))
  frontal=dive.velocity.x*sin(dive.yaw)-dive.velocity.z*cos(dive.yaw)<-1
  turn.setFromEuler(r.set(smoothPitch,-dive.yaw+(frontal?PI:0),-.27*clamp(dive.turn,-1,1)+surfacePose*.052*sin(t*2.48),'YXZ'))
  lia.quaternion.slerp(turn,jump&&dt>0?1:1-Math.exp(-10*dt))
  lia.position.copy(swimmer)
  const bob=.033*sin(t*2.7)+.018*cos(t*1.29)
  lia.position.y+=lerp(.063*sin(t*2.9),-.315+.105*s+bob,surfacePose)
  lia.userData.animate(t,s,0,0,0,0,surfacePose)
  if(waterline===1)airPass()
  if(t>lastAir&&p.y<-.6&&waterline===0){
   lastAir=t+1.65+Math.random()*.42
   v.copy(lia.userData.bubbles.getWorldPosition(tmp));v.x+=.34*cos(dive.yaw);v.z+=.34*sin(dive.yaw)
   view.emit(v,3+Math.floor(Math.random()*4))
  }
 }
 let duringRescue=false,approachLift=0
 const lensFrom=new V(),lensTo=new V(),tow=new V(),helper=new V()
 function beginRescue(){
   duringRescue=true
   carry.copy(dive.pos)
   const steps=ascent(carry,.95)
   pickup=sampleRoute([carry,...steps])
   const e=pickup.at(Math.min(5,pickup.length))
   const drift=Math.hypot(e.x-carry.x,e.z-carry.z)
   const a=drift>.5?Math.atan2(e.x-carry.x,e.z-carry.z)-PI/2:Math.atan2(-carry.x,boatZ-carry.z)
   approachLift=drift>.5?5.4:.4
   phase='down';lastAir=t;view.emit(carry,8);return a
 }
 function rescue(u,a){
   if(u>=13.3){duringRescue=false;sound.stress?.(0);deck(0);return '«È finita, '+dive.player+'. Sei qui con me.»'}
   wet(true);rolling()
   const home=u>=10.8,back=blend(u,10.8,13.3)
   const rise=blend(u,5.6,10.8),down=blend(u,1.06,4.52),hold=blend(u,3.54,4.53),reach=blend(u,3.24,4.45)
   const fear=(.68+.26*blend(u,0,.72)+.06*sin(t*9))*(1-blend(u,4.12,5.86))
   sound.stress?.(fear)
   if(home)a=0
   let side=cos(a),fwd=sin(a)
   // Cut from the first pull away from the seabed to the last few metres.
   // Preserve the speed of the swimmers regardless of the initial depth.
   const cross=pickup.length>21,closeToSurface=cross&&u>=8.56
   const leg1=clamp((u-5.6)/2.96,0,1),leg2=clamp((u-8.56)/2.24,0,1)
   const dist=cross?(closeToSurface?pickup.length-6.3*(1-leg2)*(1-.3*leg2):9*leg1*leg1*(2-leg1)):pickup.length*rise
   pickup.at(dist,tow)
   if(home)tow.set(-.6,-1.3+.74*back,19.5+6.6*back)
   const {x,y,z}=tow
   const gap=1.03+.47*(1-down)
   pickup.at(Math.min(approachLift>1?4.6:11,pickup.length)*(1-down),helper)
   if(down===1)helper.copy(tow)
   helper.x+=side*gap;helper.z-=fwd*gap
   helper.y+=.16+approachLift*(1-down)+Math.min(1.45,Math.max(0,4-pickup.length))*(1-down)
   fit(helper,.5)
   const kick=.1*fear*sin(t*6.7)
   pose(lia,x+kick*side,y+.055*fear*sin(t*9),z-kick*fwd,a+PI,.16*rise-.38*back-.22*fear,.12*fear*cos(t*5),.24+.32*rise,0,reach,fear)
   pose(mom,helper.x,helper.y,helper.z,PI+a-.69*(1-reach),-.93*(1-down)+.16*rise-.38*back,.045,.58+.21*rise,0,reach)
   if(u<1.04)mom.visible=false
   if(hold>0){
     left.localToWorld(v.set(0,-.061,0));right.localToWorld(w.set(0,-.058,0))
     mom.position.addScaledVector(v.sub(w),hold)
     tmp.copy(mom.position);fit(tmp,.4)
     v.subVectors(tmp,mom.position)
     if(v.lengthSq()>.00001){
      mom.position.add(v);lia.position.add(v)
     }
     if(u>=4.37)link()
   }
   if(down===1&&phase==='down'){phase='together';view.emit(lia.position,12);sound.exhale()}
   if(t>lastAir){
    if(mom.visible)view.emit(mom.userData.bubbles.getWorldPosition(tmp),3)
    view.emit(lia.userData.bubbles.getWorldPosition(tmp),fear>.3?4:2);lastAir=t+.78-.6*fear
   }
   const wide=blend(u,1.25,3.64),narrow=clamp(1.13-camera.aspect,0,.76)
   const az=a+.21+(closeToSurface?-.6:.58*blend(u,6,9.9))
   const d=(1.68+2.06*wide+Math.min(3,Math.max(0,helper.y-y)*.51)*wide+back*.9)*(1+narrow*.92)
   lensFrom.set(x,y+.22,z)
   lensTo.set(x+side*.65*wide,y+.2+Math.min(2.5,helper.y-y)*.41*wide,z-fwd*.65*wide)
   camera.position.set(lensTo.x+d*sin(az),Math.min(-.22,lensTo.y+.06-.29*rise),lensTo.z+d*cos(az))
   for(let q=.15;q<=1.001;q+=.05){
    tmp.copy(lensFrom).lerp(camera.position,q);v.copy(tmp);pushOut(tmp,.22)
    if(v.distanceToSquared(tmp)>.001||v.y<floorY(v.x,v.z)+.23){
     camera.position.lerpVectors(lensFrom,camera.position,Math.max(.22,q-.07));break
    }
   }
   camera.position.y=Math.max(camera.position.y,floorY(camera.position.x,camera.position.z)+.32)
   camera.lookAt(lensTo);setLens(44+11*wide+7*narrow);hunt.update(t,camera.position)
   return u<2.8?'«Mamma…!»':u<5.7?'«Sono qui, '+dive.player+'. Prendi il mio respiratore.»':u<10.8?'«Stringimi la mano. Risaliamo insieme.»':'La mamma la riporta alla barca.'
 }
 const shallow=new T.Color(0x136684),deep=new T.Color(0x03283f),cave=new T.Color(0x06222e)
 function render(dt){
  const b=camera.position
  const depth=isWet?blend(-b.y,4,50):0,grotto=isWet?caveDarkness(b.x,b.y,b.z):0
  const dim=Math.max(depth,grotto)
  scene.userData.shade=dim;scene.userData.grotto=grotto
  fog.color.copy(shallow).lerp(deep,depth).lerp(cave,grotto)
  fog.density=.033+.010*depth+.016*grotto
  sun.intensity=isWet?2.16-1.6*dim:2.22
  hemi.intensity=isWet?2.09-1.25*dim:2.05
  fill.intensity=isWet?.58-.38*dim:.49
  torch.intensity=isWet?(duringRescue?24:92)*blend(dim,.125,.64):0
  if(torch.intensity){
   camera.getWorldDirection(v)
   torch.position.copy(duringRescue?camera.position:lia.position).addScaledVector(v,duringRescue?-.4:.8);torch.position.y+=.31
   torch.target.position.copy(camera.position).addScaledVector(v,15)
  }
  if(isWet){
    reef.update(t,camera);fauna(t,camera);crabs(t,camera);seahorses(t,camera);octopuses(t,camera)
    if(b.y> -1.35&&Math.abs(b.x)<3.6&&Math.abs(b.z-boatZ)<2)boat.visible=false
  }
  const blendLine=scene.userData.waterline
  view.draw(t,isWet,isWet&&lia.visible&&!duringRescue?hunt.items:[],dt,blendLine,airPass)
 }
 return {scene,view,camera,dive,hunt,render,deck,swim,beginRescue,rescue,intro,
   tick(dt){t+=dt},start(){duringRescue=false;sound.stress?.(0);filmStart=false;lastStage='';dive.reset()}}
}
