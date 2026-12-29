import {line} from './routes.js'
import {Vector3,MathUtils} from './three.module.js'
const $=s=>document.getElementById(s)
export function makeInput(can,act){
 const held=new Set(),pulse=new Set(),contacts=new Map()
 const nub=$('nub'),pad=$('pad'),cv=$('ocean')
 let joy=null,pointer=null,pan=0,tilt=0,swivel=0,mx=0,my=0,riseTap=false,sinkTap=false
 function resetStick(){
   joy=null;mx=my=0;nub.style.transform='none'
 }
 function clearPointers(){
   const active=[...contacts.values()]
   contacts.clear();pointer=null;resetStick()
   swivel=pan=tilt=0;riseTap=sinkTap=false
   for(const {el,id} of active){
     try{if(el.hasPointerCapture?.(id))el.releasePointerCapture(id)}catch{}
   }
 }
 function release(){
   held.clear();pulse.clear();clearPointers()
 }
 const touch=()=>document.body.classList.add('touch')
 if(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0)touch()
 addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch')touch()
   if(pointer&&e.pointerId!==pointer.id&&!pointer.mouseDevice)pointer.mayTap=false
 },{capture:true,passive:true})
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
  if(e.code!=='Escape'&&['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return
  let k=e.code
  if(k==='Escape'||k==='KeyP'){if(!e.repeat)act('pause');e.preventDefault();return}
  if(!can()){
   if(k==='KeyM'&&!e.repeat&&act('map'))e.preventDefault()
   if(k==='Space'&&act('skip'))e.preventDefault()
   if(k==='Enter'&&document.activeElement?.tagName!=='BUTTON'&&act('enter'))e.preventDefault()
   return
  }
  if(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','ShiftLeft','ShiftRight','KeyZ','KeyE','KeyQ','KeyM'].includes(k)){
   e.preventDefault();held.add(k);pulse.add(k)
   if(e.repeat)return
   if(k==='KeyZ')act('bag')
   if(k==='KeyM')act('map')
  }
 })
 addEventListener('keyup',e=>held.delete(e.code))
 addEventListener('blur',release)
 addEventListener('pagehide',release)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
 function reposition(){
   if(contacts.size||riseTap||sinkTap||swivel)clearPointers()
 }
 addEventListener('orientationchange',reposition)
 addEventListener('resize',reposition)
 window.screen?.orientation?.addEventListener?.('change',reposition)

 // Keep a separate owner for every finger. Window-level listeners still receive
 // events if an embedded browser fails to transfer capture to a control.
 function stick(e){
   const u=e.clientX-joy.x,v=e.clientY-joy.y,n=Math.max(joy.r,Math.hypot(u,v))
   mx=u/n;my=-v/n;nub.style.transform='translate('+mx*joy.r+'px,'+(-my*joy.r)+'px)'
 }
 function cameraMove(p,e){
   if(!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return
   if(!p.drag){
     const x=e.clientX-p.x,y=e.clientY-p.y
     if(x*x+y*y<p.threshold*p.threshold)return
     p.drag=true;p.mayTap=false
   }
   const dx=e.clientX-p.x,dy=e.clientY-p.y
   if(dx||dy){
     const scale=3.67/Math.max(540,innerWidth)
     pan+=dx*scale;tilt-=dy*scale*.72;swivel=.12
     p.x=e.clientX;p.y=e.clientY
   }
 }
 function start(el,e,axis=0){
   if(!can()||contacts.has(e.pointerId))return
   e.preventDefault()
   if((el===pad&&joy)||(el===cv&&pointer))return
   const p={id:e.pointerId,el,axis,read:false}
   if(el===pad){
     const r=pad.getBoundingClientRect()
     p.x=r.left+r.width*.5;p.y=r.top+r.height*.5;p.r=Math.max(1,Math.min(r.width,r.height)*.33)
     joy=p;stick(e)
   }else if(el===cv){
     const mouse=e.pointerType==='mouse'
     Object.assign(p,{x:e.clientX,y:e.clientY,at:performance.now(),
       mayTap:mouse||(!contacts.size&&e.isPrimary!==false),
       mouseDevice:mouse,mouse:mouse&&e.button===0,threshold:mouse?5:7,drag:false})
     pointer=p
     if(mouse)cv.focus({preventScroll:true})
   }
   contacts.set(e.pointerId,p)
   try{el.setPointerCapture?.(e.pointerId)}catch{}
 }
 function end(e,ok=false){
   const p=contacts.get(e.pointerId)
   if(!p)return
   if(e.type==='lostpointercapture'&&e.target!==p.el)return
   contacts.delete(e.pointerId)
   if(p===joy){resetStick();return}
   if(p===pointer){
     pointer=null
     if(!ok||!can()){pan=tilt=swivel=0;return}
     // A short flick can contain only a down and an up in a busy frame.
     cameraMove(p,e)
     if(p.mayTap&&performance.now()-p.at<380){
       // A previous drag's short camera hold must not cancel the next goal.
       swivel=0;act('tap',e)
     }
   }else if(ok&&!p.read&&can()){
     if(p.axis===1)riseTap=true
     if(p.axis===-1)sinkTap=true
   }
 }
 for(const [el,v] of [[pad,0],[cv,0],[$('rise'),1],[$('sink'),-1]]){
   el.oncontextmenu=e=>e.preventDefault()
   el.onpointerdown=e=>start(el,e,v)
 }
 addEventListener('pointermove',e=>{
   const p=contacts.get(e.pointerId)
   if(!p)return
   if(!can()||(e.pointerType==='mouse'&&e.buttons===0)){end(e);return}
   if(p===joy)stick(e)
   if(p===pointer){
     if(!p.drag&&e.getCoalescedEvents){
       for(const sample of e.getCoalescedEvents())cameraMove(p,sample)
     }
     cameraMove(p,e)
   }
 },{capture:true,passive:true})
 addEventListener('pointerup',e=>end(e,true),true)
 addEventListener('pointercancel',e=>end(e),true)
 addEventListener('lostpointercapture',e=>end(e),true)

 const k=(...s)=>s.some(t=>held.has(t)||pulse.has(t))?1:0
 function read(dt){
   const push=pointer?.mouse&&performance.now()-pointer.at>265
   const turn=k('ArrowRight','KeyD')-k('ArrowLeft','KeyA')+(Math.abs(mx)<.13?0:mx)
   const f=k('ArrowUp','KeyW')-k('ArrowDown','KeyS')+(Math.abs(my)<.11?0:my)+(push?1:0)
   let up=riseTap||k('Space','KeyE'),down=sinkTap||k('KeyC','KeyQ')
   for(const p of contacts.values()){
     if(p.axis===1)up=true
     if(p.axis===-1)down=true
     p.read=true
   }
   const input={forward:MathUtils.clamp(f,-1,1),turn,vertical:Number(up)-Number(down),fast:!!k('ShiftLeft','ShiftRight'),pan,tilt,swivel:swivel>0}
   pulse.clear();riseTap=sinkTap=false;pan=tilt=0;swivel=Math.max(0,swivel-dt)
   return input
 }
 return {read,release}
}

// In surface mode a tap chooses a horizontal heading. Steer along the nearer
// tangent if the course would run through the hull's collision ellipse.
function surfaceCourse(d,dir){
 dir.y=0
 if(dir.lengthSq()<1e-8)dir.set(Math.sin(d.yaw),0,-Math.cos(d.yaw))
 dir.normalize()
 const rx=4.15,rz=2.24,u=d.pos.x/rx,v=(d.pos.z-28)/rz,r=Math.hypot(u,v)
 const dx=dir.x/rx,dz=dir.z/rz,approach=u*dx+v*dz
 if(r>0&&approach<0){
   const close=Math.min(10.2,-approach/(dx*dx+dz*dz))
   if(Math.hypot(u+dx*close,v+dz*close)<1.07){
     const side=u*dz-v*dx<0?-1:1,across=side*Math.min(1,1.07/r)
     const forward=-Math.sqrt(Math.max(0,1-across*across))
     dir.set(rx*(u*forward-v*across),0,rz*(v*forward+u*across)).normalize()
   }
 }
 d.free();d.goal=dir.multiplyScalar(10.2).add(d.pos);d.goal.y=0
}
export function tapToSwim(bay,e){
 const d=bay.dive,c=bay.camera,r=$('ocean').getBoundingClientRect()
 const w=r.width||innerWidth,h=r.height||innerHeight,px=e.clientX-r.left,py=e.clientY-r.top
 const ray=()=>new Vector3(px*2/w-1,1-py*2/h,.5).unproject(c).sub(c.position).normalize()
 if(d.surface){surfaceCourse(d,ray());return}
 let close=null,best=Math.max(50,h*.085)
 for(const i of bay.hunt.items){
   if(i.found||i.obj.position.distanceTo(c.position)>(i.hidden?21:30)||!line(c.position,i.obj.position,.06,.42))continue
   const pt=i.obj.position.clone().project(c)
   if(pt.z>1||pt.z<0)continue
   const ds=Math.hypot(px-(1+pt.x)*w/2,py-(1-pt.y)*h/2)
   if(ds<best){best=ds;close=i}
 }
 if(close){d.track(close,true);return}
 const dest=ray().multiplyScalar(10.2).add(c.position)
 d.free();d.goal=dest
}
