import {Vector3 as V} from './three.module.js'
import {floorY,pushOut,caves,caveDarkness} from './reef.js'
export const R=152
const tmp=new V(),probe=new V(),v=new V()
export function freeAt(p,r=.54){
 if(p.y>-.11||p.y<floorY(p.x,p.z)+r||p.x*p.x+p.z*p.z>(R+.01)**2)return false
 return pushOut(tmp.copy(p),r).distanceToSquared(p)<.00001
}
export function line(a,b,r=.55,step=.56){
 const n=Math.max(1,Math.ceil(a.distanceTo(b)/step))
 for(let i=1;i<=n;i++){
  probe.lerpVectors(a,b,i/n)
  if(!freeAt(probe,Math.min(r,.46+.38*Math.min(i,n-i))))return false
 }
 return true
}
export function fit(p,r=.5){
 for(let i=0;i<3;i++){
  const h=Math.hypot(p.x,p.z)
  if(h>R){p.x*=R/h;p.z*=R/h}
  p.y=Math.max(floorY(p.x,p.z)+r+.2,Math.min(p.y,-.34))
  pushOut(p,r)
 }
 return p
}
class Heap{
 a=[]
 add(node){
  const a=this.a;let i=a.length
  while(i>0){const j=(i-1)>>1;if(a[j].f<=node.f)break;a[i]=a[j];i=j}
  a[i]=node
 }
 pop(){
  const a=this.a,z=a[0],x=a.pop()
  if(a.length){let i=0,j=1
   while(j<a.length){
    if(j+1<a.length&&a[j+1].f<a[j].f)j++
    if(x.f<=a[j].f)break
    a[i]=a[j];i=j;j=i*2+1
   }
   a[i]=x
  }
  return z
 }
}
const offsets=[]
for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)for(let x=-1;x<2;x++)if(x||y||z)offsets.push([x,y,z,Math.hypot(x,y,z)])
function simplify(path,r){
 const out=[]
 for(let i=0;i<path.length-1;){
  let j=path.length-1
  while(j>i+1&&!line(path[i],path[j],r))j--
  out.push(path[j]);i=j
 }
 return out
}
// Lazily expand a 3D grid anchored at the swimmer. Only complete traversable
// segments become edges. A direct line to the destination ends the search.
function search(a,b,step,r,limit){
 const open=new Heap(),visited=new Map()
 const start={x:0,y:0,z:0,p:a,g:0,f:0,key:0,prev:null}
 open.add(start);visited.set(0,start)
 while(open.a.length&&limit-->0){
  const cur=open.pop()
  if(visited.get(cur.key)!==cur)continue
  const p=cur.p,d=p.distanceTo(b)
  if((d<step*3.1||limit%6===0)&&line(p,b,r)){
   const path=[b];for(let k=cur;k;k=k.prev)path.push(k.p)
   return simplify(path.reverse(),r)
  }
  for(const [dx,dy,dz,dist] of offsets){
   const x=cur.x+dx,y=cur.y+dy,z=cur.z+dz,key=x+512*(y+128*z)
   const g=cur.g+dist*step,old=visited.get(key)
   if(old&&old.g<=g+.001)continue
   v.set(a.x+x*step,a.y+y*step,a.z+z*step)
   if(v.y>-.48||!freeAt(v,r)||!line(p,v,r,.66))continue
   const h=v.distanceTo(b),node={x,y,z,key,p:v.clone(),f:g+1.6*h,g,prev:cur}
   visited.set(key,node);open.add(node)
  }
 }
 return null
}
function tunnel(p){
 for(const c of caves){
  const x=p.x-c.x,z=p.z-c.z,u=x*c.dx+z*c.dz,v=z*c.dx-x*c.dz
  if(Math.abs(u)<c.half+1&&Math.abs(v)<12&&p.y<c.center+13&&caveDarkness(p.x,p.y,p.z)>.03)return c
 }
 return null
}
function aperture(c,p){
 const dot=(p.x-c.x)*c.dx+(p.z-c.z)*c.dz
 const sign=dot>=0?1:-1
 return fit(new V(c.x+sign*(c.half+4)*c.dx,c.bottom+5.25,c.z+sign*(c.half+4)*c.dz),.85)
}
function local(a,b,r){
 if(line(a,b,r))return [b]
 const d=a.distanceTo(b)
 for(const step of d>28?[3,1.9]:[1.9,1.15]){
  const p=search(a,b,step,r,1900)
  if(p)return p
 }
 if(r>.64)return local(a,b,.58)
 return search(a,b,1.12,.47,4200)
}
export function pathTo(start,end,r=.8){
 const a=start.clone(),b=fit(end.clone(),.49)
 if(line(a,b,r))return [b]
 const c=tunnel(a),k=tunnel(b)
 let stops=[a]
 if(c&&c!==k)stops.push(aperture(c,b))
 if(k&&k!==c)stops.push(aperture(k,a))
 stops.push(b)
 const route=[]
 for(let i=1;i<stops.length;i++){
  const from=stops[i-1],dest=stops[i]
  let path=local(from,dest,r)
  if(!path){
   let lift=from.clone(),drop=dest.clone();lift.y=drop.y=-1.42
   const rise=local(from,lift,.54),across=local(lift,drop,.54),sink=local(drop,dest,.54)
   if(!(rise&&across&&sink))return []
   path=rise.concat(across,sink)
  }
  route.push(...path)
 }
 return route
}
export function ascent(p,r=.86){
 const c=tunnel(p),exit=c?aperture(c,p):p.clone()
 exit.y=-1.25
 if(!c&&line(p,exit,r))return [exit]
 if(c){
  const entrance=aperture(c,p)
  const out=pathTo(p,entrance,r),up=pathTo(entrance,exit,r)
  if(out.length&&up.length)return out.concat(up)
 }
 return pathTo(p,exit,r)
}
export function sampleRoute(points){
 let len=0
 const ds=points.map((p,i)=>{if(i)len+=points[i-1].distanceTo(p);return len})
 return {length:len,at(s,p=new V()){
   if(s<=0)return p.copy(points[0])
   if(s>=len)return p.copy(points[points.length-1])
   let i=1;while(ds[i]<s)i++
   return p.lerpVectors(points[i-1],points[i],(s-ds[i-1])/(ds[i]-ds[i-1]))
 }}
}
