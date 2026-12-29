import * as THREE from './three.module.js';

// Bathymetry of the bay, in metres. Terrain and collision sample the same
// triangles, including the narrow ledges along the continental shelf.
const {sin,cos,hypot,sqrt,PI,max,min,abs,floor,imul}=Math,TAU=2*PI;
const clamp=t=>max(0,min(1,t));
function smooth(a,b,n){const t=clamp((n-a)/(b-a));return t*t*(3-2*t)}
function hash(x,z){
  let h=imul(x,374761393)+imul(z,668265263)|0;
  h=imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/2147483648-1;
}
function noise(x,z,period=0){
  let u=floor(x),v=floor(z),a=x-u,b=z-v;
  a=a*a*(3-2*a);b=b*b*(3-2*b);
  if(period){u=(u+period*8)%period;v=(v+period*8)%period}
  const i=period&&(u+1===period)?0:u+1, j=period&&(v+1===period)?0:v+1;
  return (1-b)*((1-a)*hash(u,v)+a*hash(i,v))+b*((1-a)*hash(u,j)+a*hash(i,j));
}
function random(seed){
  return ()=>((seed=imul(1664525,seed)+1013904223>>>0)/4294967296);
}

// u runs down each passage. The tabulated profiles drive both the solid shell
// and its contact surface. The two longer galleries have open roof windows.
function passage(x,z,half,dx,dz,bottom,bend,width,height,thickness,hole){
  const c={x,z,half,dx,dz,bottom,center:bottom+(half<8?1.4:2.55),bend,hole,sections:[]};
  const steps=half<8?14:2*half;
  c.rate=steps/(2*half);c.steps=steps;
  for(let i=0;i<=steps;i++){
    const u=i/c.rate-half,f=u/half, a=sin(f*PI),h=1-f*f;
    const o=bend*a*(1+.29*cos(f*PI*2));
    const k=half<8?.18:1;
    const swell=k*h*(.8+.38*cos(f*TAU+.6)+.22*sin(f*PI*4));
    let ri=width+2.55*swell+k*.42*sin(u*.79+.4);
    let hi=height+3.46*swell+k*.58*sin(u*.48);
    let ro=ri+thickness*(.89+.13*sin(.59*u)+.1*cos(u*.92));
    let ho=hi+thickness*(.73+.16*cos(.78*u));
    ho=min(ho,-c.center-1.42);
    c.sections.push({u,o,ri,hi,ro,ho});
  }
  return c;
}
export const caves=[
  passage(-88,-46,26,1,0,-31,3.8,5.75,7.4,8.35,[8,15]),
  passage(91,-61,24,0,1,-29.4,-3.3,5.6,7.8,7.8,[-14,-7]),
  passage(38,95,23,.8,.6,-28,4.7,5.46,7.13,7.3,null)
];
const gate=passage(0,-9,3.6,0,1,-11.8,.26,5.61,5.15,4.65,null);
const tunnels=[gate,...caves];

function bath(x,z){
  const n=noise(x*.056+3,z*.056+4),m=noise(x*.114,z*.114);
  const r=sqrt(x*x+(z-3)*(z-3)),d=r+4.8*n+1.6*m;
  const outer=smooth(16,54,r);
  let y=-10.89-10.7*smooth(34,40,d)-9.8*smooth(76,84,d)-8.8*smooth(124,130,d);
  y+=.35*sin(.26*x+.14*z)+.27*cos(.34*z-.17*x)+.24*m;
  y+=outer*(2.1*n+1.65*m+1.21*sin(.069*x+.078*z)+.56*noise(.37*x,.37*z));
  // Terraces form a deep winding ravine with two side gullies.
  const ravine=abs(x-27-6*sin((z+113)*.087)-3.4*n);
  y-=smooth(-44,-84,z)*((1-smooth(5.5,12,ravine))*14.8+(1-smooth(0,20,ravine))*3.8);
  const cut=abs(z-2-8*sin((x-102)*.079)-3.27*n);
  y-=smooth(61,98,x)*(1-smooth(4,11,cut))*13.5;
  y-=smooth(-71,-115,x)*(1-smooth(7,12,abs(z-19+9*sin((x+123)*.07)+2*m)))*12.6;
  // Uplifted reefs. A little softness on the rim leaves a distinct cliff face.
  const mesa=(cx,cz,w,l,h,s=0)=>{
    const a=(x-cx+s*(z-cz))/w,b=(z-cz)/l;
    return h*(1-smooth(.71,1.04,sqrt(a*a+b*b)+.14*n+.09*m));
  };
  y+=mesa(-39,-96,25,32,14.6,.33)+mesa(-94,62,18,24,10.2,-.26)+mesa(73,35,25,22,10.3,-.24)
    +mesa(112,60,14,24,13.3,.51)+mesa(-41,111,12,34,11.3,.42)+mesa(89,-129,24,12,10.6);
  y+=mesa(-45,-21,8.6,31,9.3,.38)+mesa(41,-27,10,26,8.1,-.38);
  // A sandy lane down to the first stone window.
  y+=mesa(-16,9,10,19,3.8,.16)+mesa(15,9,9,17,3.38,-.15);
  const channel=abs(x+1.23*sin(.35*z));
  y+=smooth(2.1,7.8,channel)*(1-smooth(8,15,channel))*(1-smooth(7,15,abs(z-10)))*(.66+1.26*m);
  for(const c of tunnels){
    const a=x-c.x,b=z-c.z,u=a*c.dx+b*c.dz,v=b*c.dx-a*c.dz;
    const outside=max(abs(u)-c.half,abs(v)-(c===gate?7:15));
    const f=1-smooth(.2,c===gate?6:9.1,outside);
    if(f>0)y+=f*(c.bottom+.24*sin(u*.49)+.17*cos(v*.91)+.26*m-.7*(1-smooth(1,7,abs(u)))-y);
  }
  y+=smooth(154,174,d)*17;
  return min(-5.3,y);
}
const TILE=20, EXTENT=180, STRIDE=EXTENT*2+1;
const heights=new Float32Array(STRIDE*STRIDE);
for(let z=-EXTENT,j=0;z<=EXTENT;z++)for(let x=-EXTENT;x<=EXTENT;x++)heights[j++]=bath(x,z);
export function floorY(x,z){
  x=min(EXTENT*2-.0001,max(0,x+EXTENT));
  z=min(EXTENT*2-.0001,max(0,z+EXTENT));
  const i=x|0,j=z|0,k=i+j*STRIDE,a=x-i,b=z-j;
  if(a+b<1)return (1-a-b)*heights[k]+a*heights[k+1]+b*heights[k+STRIDE];
  return (a+b-1)*heights[k+STRIDE+1]+(1-a)*heights[k+STRIDE]+(1-b)*heights[k+1];
}

// All cave coordinates are horizontal. c.center is the height at the spring
// line of the vault; the two lower sides continue below the seabed.
const section={};
function profile(c,u){
  const k=min(c.steps-.00001,max(0,(u+c.half)*c.rate)),i=k|0,d=k-i,
    s=c.sections[i],t=c.sections[i+1];
  section.o=s.o+(t.o-s.o)*d;
  section.ri=s.ri+(t.ri-s.ri)*d;
  section.hi=s.hi+(t.hi-s.hi)*d;
  section.ro=s.ro+(t.ro-s.ro)*d;
  section.ho=s.ho+(t.ho-s.ho)*d;
  return section;
}
export function caveDarkness(x,y,z){
  for(const c of caves){
    const a=x-c.x,b=z-c.z,u=a*c.dx+b*c.dz;
    if(abs(u)>c.half+2||y>c.center+14)continue;
    const s=profile(c,u),v=abs(b*c.dx-a*c.dz-s.o);
    if(v>s.ri+1.2)continue;
    const ceiling=c.center+s.hi*sqrt(max(0,1-(v/s.ri)**2));
    let f=smooth(-2,9,c.half-abs(u))*(1-smooth(ceiling,ceiling+1.6,y));
    if(c.hole){
      const h=max(c.hole[0]-u,u-c.hole[1],v-2.9);
      f*=.41+.59*smooth(-.2,6,h);
    }
    return f;
  }
  return 0;
}

const rocks=Array.from({length:40*40},()=>[]);
function addRock(x,y,z,a,h,b){
  const r={x,y,z,a,h,b};
  for(let i=floor((x-a-6)/10)+20;i<=floor((x+a+6)/10)+20;i++){
    for(let j=floor((z-b-6)/10)+20;j<=floor((z+b+6)/10)+20;j++)rocks[j*40+i]?.push(r);
  }
}
function pushWall(p,c,radius){
  const x=p.x-c.x,z=p.z-c.z,u=x*c.dx+z*c.dz;
  if(abs(u)>=c.half+radius)return false;
  const s=profile(c,u),v=z*c.dx-x*c.dz-s.o,h=max(0,p.y-c.center);
  if(abs(v)>=s.ro+radius||h>=s.ho+radius)return false;
  const ri=s.ri,hi=s.hi,ro=s.ro,ho=s.ho;
  const a=v/ri,b=h/hi;
  const inner=sqrt(a*a+b*b),outer=sqrt(v*v/(ro*ro)+h*h/(ho*ho));
  const toInside=(inner-1)*min(ri,hi)+radius,toOutside=(1-outer)*min(ro,ho)+radius;
  let amount=min(toInside,toOutside,c.half-abs(u)+radius);
  if(amount<=0)return false;
  // An open skylight has two axial jambs and two sloping stone edges.
  if(c.hole){
    const lo=c.hole[0]+radius-u,up=u-c.hole[1]+radius,side=abs(v)-h*.36+radius;
    const cut=max(lo,up,side);
    if(cut<=0)return false;
    if(cut<amount){
      if(cut===lo||cut===up){
        const d=cut===lo?cut:-cut;p.x+=c.dx*d;p.z+=c.dz*d;
      }else{
        const d=side*(v<0?1:-1);p.x-=c.dz*d;p.z+=c.dx*d;
      }
      return true;
    }
  }
  if(amount===toInside||amount===toOutside){
    const k=amount===toInside?min(1,(1-radius/min(ri,hi))/max(.00001,inner))
      :(1+radius/min(ro,ho))/max(.00001,outer);
    const dv=v*(k-1);
    p.x-=c.dz*dv;p.z+=c.dx*dv;
    if(h>0)p.y=c.center+h*k;
  }else{
    const du=u<0?-amount:amount;p.x+=c.dx*du;p.z+=c.dz*du;
  }
  return true;
}
export function pushOut(p,radius=.45){
  for(let n=0;n<3;n++){
    let hit=false;
    for(const c of tunnels){
      if(abs(p.x-c.x)>c.half+27||abs(p.z-c.z)>c.half+27)continue;
      if(pushWall(p,c,radius+.18))hit=true;
    }
    const group=rocks[(floor(p.z*.1)+20)*40+floor(p.x*.1)+20];
    if(group)for(const r of group){
      const dx=p.x-r.x,dz=p.z-r.z,dy=max(0,p.y-r.y);
      const a=r.a+radius,b=r.b+radius,h=r.h+radius;
      if(abs(dx)>=a||abs(dz)>=b||dy>=h)continue;
      const u=dx/a,v=dz/b,t=dy/h,side=u*u+v*v;
      if(side+t*t*t*t>=.999999)continue;
      if(t>.55||side<.0000001)p.y=r.y+h*sqrt(sqrt(1-side));
      else{
        const k=sqrt((1-t*t*t*t)/side);
        p.x=r.x+dx*k;p.z=r.z+dz*k;
      }
      hit=true;
    }
    if(!hit)break;
  }
  return p;
}

// Periodic multiscale textures. The light edge on each ripple and the relief in
// the eroded rock are baked in, so they survive the canvas renderer as well.
function mineralMap(stone){
  const n=512,pixels=new Uint8ClampedArray(n*n*4),relief=new Float32Array(n*n),rand=random(stone?670029:11034);
  for(let j=0,k=0;j<n;j++){
    const z=j/n;
    for(let i=0;i<n;i++,k++){
      const x=i/n;
      const a=noise(5*x,5*z,5),b=noise(11*x+2.3,11*z-a*.44,11),c=noise(23*x,23*z,23);
      if(stone){
        const d=noise(41*x+1.4*b,41*z+.46*a,41),e=noise(99*x,99*z,99),f=noise(213*x,213*z,213);
        const ridge=abs(sin(TAU*(11*z+.46*b+.23*a+.06*c+.04*d)));
        const seam=max(0,1-ridge*4.28);
        const pits=max(0,.29-abs(d*.6+e*.4))*max(0,f);
        relief[k]=.8*a+.61*b+.43*c+.27*d+.19*e+.14*f-.24*seam-.86*pits;
      }else{
        // Interfering wave fronts split into runs of alternating long and
        // short ripples. Suppress the small crests on the sheltered patches.
        const phase=TAU*(31*z+4*x)+4.5*a+1.65*b+.38*c;
        const cross=TAU*(35*z+3*x)+3*a+1.47*b+.22*c;
        const ripple=sin(phase)+.29*sin(2*phase)+.53*sin(cross);
        relief[k]=ripple*clamp(.71+.47*a+.32*b)+.63*a+.36*b+.23*c;
      }
    }
  }
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const h=relief[k],gx=relief[j*n+((i+1)%n)]-h,gz=relief[((j+1)%n)*n+i]-h;
    const grit=rand()-.5;
    const d=stone?206+42*h+102*gx+128*gz+36*grit+(rand()<.026?-47:0)
      :234+11*h+31*gz+9*gx+16*grit+(rand()<.014?-53:0);
    const p=k*4;
    pixels[p]=d+(stone?7*h:3);pixels[p+1]=d;pixels[p+2]=d-(stone?14*h:9);pixels[p+3]=255;
  }
  const tex=new THREE.DataTexture(new Uint8Array(pixels.buffer),n,n);
  tex.colorSpace=THREE.SRGBColorSpace;tex.generateMipmaps=true;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipmapLinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
const colors=new Map();
function shade(c){
  if(typeof c!=='number')return c;
  if(!colors.has(c))colors.set(c,new THREE.Color(c).toArray());
  return colors.get(c);
}
function mix(x,y,k){
  const a=shade(x),b=shade(y);
  return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
}
class Batch {
  pos=[];col=[];uv=[];normal=[];idx=[];bend=[];
  v(x,y,z,c,f=1,u,v){
    const a=shade(c);
    this.col.push(a[0]*f,a[1]*f,a[2]*f);
    if(u!==undefined)this.uv.push(u,v);
    return this.pos.push(x,y,z)/3-1;
  }
  tri(a,b,c){this.idx.push(a,b,c)}
  quad(a,b,c,d,reverse=false){
    if(reverse)this.idx.push(a,c,b,a,d,c);else this.idx.push(a,b,c,a,c,d);
  }
  join(a,b,n,open=false){
    for(let i=0;i<n;i++){
      const j=open?i+1:(i+1)%n;
      this.quad(a+i,b+i,b+j,a+j);
    }
  }
  mount(scene,mat,name,draws,range=1){
    if(!this.idx.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.col,3));g.setIndex(this.idx);
    if(this.uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    if(this.normal.length)g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));else g.computeVertexNormals();
    g.computeBoundingSphere();g.computeBoundingBox();
    const mesh=new THREE.Mesh(g,mat);mesh.name=name;scene.add(mesh);
    const box=g.boundingBox;
    let bend=null;
    if(this.bend.length){
      bend=new Float32Array(this.bend);g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    }
    draws.push({mesh,box,range,bend});
  }
}

function terrain(scene,materials,draws,ambient,tx,tz){
  const sand=new Batch(),n=TILE+1;
  const surface=new Int32Array(n*n);
  function add(batch,link,i,j){
    const s=i+n*j;
    if(link[s])return link[s]-1;
    const x=tx+i,z=tz+j,k=x+EXTENT+(z+EXTENT)*STRIDE,y=heights[k];
    const l=heights[k-1],r=heights[k+1],b=heights[k+STRIDE],a=heights[k-STRIDE];
    let u=l-r,v=a-b;
    if(abs(x)>=EXTENT)u=0;
    if(abs(z)>=EXTENT)v=0;
    const d=1/sqrt(4+u*u+v*v);
    const slope=1-2*d,deep=smooth(9,54,-y);
    const pocket=clamp(.25*((l||y)+(r||y)+(b||y)+(a||y))-y);
    const grain=.52+.35*noise(x*.16,z*.16)+.13*noise(x*.42,z*.42);
    const sandColor=mix(0xffdfaf,0xb9d3c8,grain);
    const tint=mix(0x485f62,0xb99d73,grain);
    let c=mix(sandColor,tint,smooth(.006,.228,slope)*.95);
    const shade=ambient[k]*(1-.29*pocket)*(1-.24*deep)*(1-.58*caveDarkness(x,y,z));
    const idx=batch.v(x,y,z,c,shade,i/TILE,j/TILE);
    batch.normal.push(d*u,2*d,d*v);
    link[s]=idx+1;return idx;
  }
  for(let j=0;j<TILE;j++)for(let i=0;i<TILE;i++){
    const batch=sand,link=surface;
    const v0=add(batch,link,i,j),v1=add(batch,link,i,j+1),v2=add(batch,link,i+1,j),v3=add(batch,link,i+1,j+1);
    batch.idx.push(v0,v1,v2,v2,v1,v3);
  }
  sand.mount(scene,materials.sand,'Fondale',draws,1.2);

}

// Sculpt an uninterrupted rock envelope around a navigable vaulted passage.
// The front and rear annuli, the light wells, and the outer dome are solid.
function vault(scene,materials,draws,c,rand){
  const stone=new Batch(),n=c===gate?28:32,m=n+3,rows=[];
  const strata=[0xae9d80,0x86867a,0x847465,0x9c9886],tone=strata[tunnels.indexOf(c)];
  const minU=c.hole?Math.round((c.hole[0]+c.half)*c.rate):-1,maxU=c.hole?Math.round((c.hole[1]+c.half)*c.rate):-1;
  for(let i=0;i<=c.steps;i++){
    const s=c.sections[i],u=s.u,rim=i===0||i===c.steps;
    const rings=[];
    for(const inner of [true,false]){
      const r=inner?s.ri:s.ro,h=inner?s.hi:s.ho;
      const ids=[];
      for(let j=0;j<m;j++){
        const a=PI*(clamp((j-1)/n)-.5),sa=sin(a),ca=cos(a);
        const seam=.39*sin(u*.56)+.6*noise(u*.28,sa*2.7+ca);
        const rough=(inner?.48:.93)*(seam+.5*noise(u*.87,j*.63)+.36*(rand()-.5));
        const dd=u+(rim?.62:.17)*(noise(s.u,j*.61)+.45*sin(j*1.6));
        let v=s.o+(r+rough)*sa+.16*sin(a*7+u*.3);
        let y=c.center+(h+rough)*ca-(j===0||j===m-1?6.2:0);
        const x=c.x+c.dx*dd-c.dz*v,z=c.z+c.dz*dd+c.dx*v;
        const grain=noise(.32*x+.14*z,.33*y)+.35*hash(i+44,j+8);
        const green=smooth(-29,-4,y)*clamp(.18+.58*grain+.59*ca);
        const color=inner?mix(tone,0x779197,.38):mix(tone,0x739174,.83*green);
        const falloff=inner?.73-.36*caveDarkness(x,max(c.bottom,y-1),z):1;
        const f=(.86+.25*grain+.12*seam)*falloff*(j===0||j===m-1?.34:1);
        ids.push(stone.v(x,y,z,color,f,i/c.steps,j/(m-1)));
      }
      rings.push(ids);
    }
    rows.push(rings);
  }
  const L=n/2-3,R=n/2+5;
  function wall(i0,j0,i1,j1,flip){
    const a=rows[i0],b=rows[i1];
    const list=[a[0][j0],a[1][j0],b[1][j1],b[0][j1]];
    const s0=(i0===i1?j0/(m-1):i0/c.steps),s1=(i0===i1?j1/(m-1):i1/c.steps);
    const start=stone.pos.length/3;
    for(let k=0;k<4;k++){
      const p=3*list[k],x=stone.pos[p],y=stone.pos[p+1],z=stone.pos[p+2];
      const dark=k===1||k===2?1:.6;
      stone.v(x,y,z,mix(tone,0x8c9786,rand()*.45),dark*(.72+rand()*.35),k<2?s0:s1,k===1||k===2?.82:.13);
    }
    stone.quad(start,start+1,start+2,start+3,flip);
  }
  for(let i=0;i<c.steps;i++)for(let j=0;j<m-1;j++){
    if(i>=minU&&i<maxU&&j>=L&&j<R)continue;
    for(let side=0;side<2;side++){
      const a=rows[i][side],b=rows[i+1][side];
      stone.quad(a[j],b[j],b[j+1],a[j+1],!!side);
    }
  }
  for(let j=0;j<m-1;j++){wall(0,j,0,j+1,true);wall(c.steps,j,c.steps,j+1,false)}
  if(c.hole){
    for(let i=minU;i<maxU;i++){
      wall(i,L,i+1,L,true);wall(i,R,i+1,R,false);
    }
    for(let j=L;j<R;j++){
      wall(minU,j,minU,j+1,false);wall(maxU,j,maxU,j+1,true);
    }
  }
  stone.mount(scene,materials.rock,'Galleria sommersa',draws,1.16);
}

const limestone=[0xb2a58a,0x899490,0x9ca497,0x8e8477,0x758588,0x797f76];
const fanColors=[[0x6a2a27,0xd86039,0xf2bc82],[0x742537,0xc64761,0xe68c8e],
 [0x6f3022,0xce7d38,0xf4be72],[0x642433,0xb6383a,0xef8753],[0x745455,0xc09a8b,0xf4d1ad]];
const tubeColors=[[0x412d4e,0x805586,0xb895b5],[0x662d24,0xc36432,0xda9c64],
 [0x4c3b35,0xaa8760,0xdec99d],[0x502e36,0xb5493b,0xd0896f]];
const shelves=[[0x833e28,0xe37535,0xffdb94],[0x6a2a3d,0xda535a,0xffbf9d],
 [0x624155,0xae6ca2,0xf2ccc7],[0x6c4a26,0xdb973e,0xffe6ad]];
const weeds=[[0x133b32,0x44784a,0x94a553],[0x193e39,0x39755e,0x7ab080],
 [0x353622,0x79703c,0xbb9a56],[0x21403d,0x4f7754,0xa0ad6b]];
class Habitat {
  stone=new Batch();flora=new Batch(); grass=new Batch(); details=new Batch();
  constructor(seed,ambient){this.rand=random(seed);this.ambient=ambient}
  rng(l,h){return l+(h-l)*this.rand()}
  choice(a){return a[floor(a.length*this.rand())]}
  stain(x,z,w,l,amount){
    for(let i=max(-EXTENT,Math.ceil(x-w));i<=min(EXTENT,x+w);i++)
      for(let j=max(-EXTENT,Math.ceil(z-l));j<=min(EXTENT,z+l);j++){
        let f=1-((x-i)/w)**2-((z-j)/l)**2;
        if(f>0){
          const k=(j+EXTENT)*STRIDE+i+EXTENT;
          this.ambient[k]=max(.22,this.ambient[k]*(1-amount*f*f));
        }
      }
  }
  // Bedding planes, a broken rim and an irregular cap give the outcrops
  // a weathered silhouette. Only substantial outcrops block a swimmer.
  rock(x,z,w,l,h,solid=true,base=floorY(x,z),tone=this.choice(limestone)){
    h=min(h,-base-.86);
    if(h<.2)return base;
    const m=this.stone,large=w+l>4,n=large?13:8;
    const a=this.rng(0,TAU),lean=this.rng(-.11,.11),slope=this.rng(-.12,.12);
    const part=this.rng(.27,.64),cut=this.rng(.63,.9);
    const shape=large?[[-.85,.86],[-.05,1],[part-.11,1],[part,cut],[part+.047,.975],[.86,.79],[.958,.5]]:
      [[-.87,.8],[.13,1],[.73,.79],[.94,.5]];
    const radial=[],offset=[];
    for(let i=0;i<n;i++){radial[i]=this.rng(.85,1.13);offset[i]=this.rng(-.12,.12)}
    const shade=clamp(.24+.27*noise(.19*x,.19*z)+.27*this.rand());
    const sun=smooth(-34,-8,base+h),crest=mix(tone,0x749440,shade*sun);
    let last=-1;
    for(const [v,r] of shape){
      const start=m.pos.length/3,twist=this.rng(-.064,.064);
      const c=mix(0x283c48,crest,clamp(.27+v*.79));
      for(let i=0;i<=n;i++){
        const j=i%n;
        if(i===n){
          const k=3*start;
          m.v(m.pos[k],m.pos[k+1],m.pos[k+2],m.col.slice(k,k+3),1,1,clamp(.3+v*.68));continue;
        }
        const t=a+TAU*j/n+offset[j]+twist,u=cos(t),b=sin(t),q=r*radial[j]*this.rng(.92,1.07);
        const yy=base+h*(v+slope*u*r+this.rng(-.062,.062));
        const xx=x+w*(q*u+v*lean),zz=z+l*(q*b-v*lean*.63);
        // Patches of pink coralline algae on the shaded sides, and olive
        // encrustation where the upper ledges receive direct sunlight.
        const stain=noise(xx*.63-yy*.42,zz*.63+yy*.3);
        const pigment=mix(c,stain<0?0xab535b:0x779148,
          smooth(.21,.81,abs(stain))*(.21+.53*sun)*clamp(v+.4));
        const light=this.rng(.77,1.16)*(r===cut?.49:1);
        m.v(xx,v<-.7?min(floorY(xx,zz)-.15,yy):min(-.33,yy),zz,pigment,light,i/n,clamp(.3+.68*v));
      }
      if(last>=0)m.join(last,start,n,true);
      last=start;
    }
    const top=m.v(x+w*lean,base+h,z-l*.63*lean,crest,1.05,.51,.73);
    for(let j=0;j<n;j++)m.tri(last+j,top,last+j+1);
    if(solid&&h>.65)addRock(x,base,z,w*1.04,h*1.01,l*1.045);
    this.stain(x,z,w*1.83+.5,l*1.83+.5,.71);
    return base+h;
  }

  // Branching sea fans. Daughter branches stay mostly in one plane; their
  // small forward and backward bends give them parallax at close range.
  fan(x,y,z,H,color=this.choice(fanColors),theta=this.rng(0,PI),hero=false){
    H=min(H,-y-.18);if(H<.23)return;
    const m=this.flora,ax=cos(theta),az=sin(theta),rand=this.rand;
    const depth=hero?3:2;
    const branch=(px,py,pz,len,r,t,level)=>{
      const rx=sin(t),ry=cos(t),q=(rand()-.5)*.51;
      const ux=rx*ax-q*az,uz=rx*az+q*ax;
        const n=level>1?5:3,steps=level?2:1,curve=(rand()-.5)*.29*len;
      let prev=-1;
      for(let j=0;j<=steps;j++){
        const f=j/steps,rr=r*(1-(level?.44:.89)*f),drift=j===1&&steps===2?curve:0;
        const tint=level===0?mix(color[1],color[2],f*.78):mix(color[0],color[1],clamp(.23+(depth-level+f)*.35));
        const s=m.pos.length/3;
        for(let i=0;i<n;i++){
          const a=i*TAU/n,w=cos(a)*rr,d=sin(a)*rr;
          m.v(px+len*f*ux+(ry*w+drift)*ax-az*d,py+len*f*ry-rx*w,pz+len*f*uz+(ry*w+drift)*az+ax*d,tint,.91+rand()*.2);
        }
        if(prev>=0)m.join(prev,s,n);
        prev=s;
      }
      if(!level)return;
      const count=level===depth?5:level===1?3:4;
      for(let j=0;j<count;j++){
        const dir=j%2===0?-1:1,at=j===count-1?.993:.38+.49*j/(count-1);
        const bend=curve*(1-2*abs(.5-at));
        const angle=j===count-1?t*.67+(rand()-.5)*.51:t*.52+dir*(1.08-.54*at+rand()*.32);
        branch(px+len*at*ux+bend*ax,py+len*at*ry,pz+len*at*uz+bend*az,len*(.68+rand()*.22),r*(.58+rand()*.16),angle,level-1);
      }
    };
    branch(x,y-.07,z,H*(hero?.37:.47),H*.037,(rand()-.5)*.35,depth);
    this.stain(x,z,.8*H,.75*H,.35);
  }
  sponge(x,y,z,H,colors=this.choice(tubeColors),count=5){
    const m=this.flora,n=11,rooted=abs(y-floorY(x,z))<.17;
    H=min(H,-y-.2);if(H<.24)return;
    for(let i=0;i<count;i++){
      const a=i*2.39,d=i===0?0:H*this.rng(.12,.37),h=H*(i===0?1:this.rng(.38,.93));
      const xx=x+d*cos(a),zz=z+d*sin(a),r=H*this.rng(.083,.153);
      const bend=h*this.rng(.12,.3),sx=bend*cos(a),sz=bend*sin(a);
      let prev=-1;
      for(const [v,w,clr,b] of [[-.19,.49,0,.8],[.36,.87,1,.65],[.84,1,1,1],[1,.91,2,.97],[.99,.64,1,.92],[.61,.36,0,.28]]){
        let s=m.pos.length/3;
        for(let j=0;j<n;j++){
          const t=j*TAU/n,dx=cos(t),dz=sin(t),k=w*r*this.rng(.89,1.09);
          const vx=xx+v*sx+k*dx,vz=zz+v*sz+k*dz,vy=y+v*h-(sx*dx+sz*dz)*w*.12+r*.12*sin(3*t);
          const rib=1+.22*cos(t*5+i+v);
          m.v(vx,rooted&&v<0?min(vy,floorY(vx,vz)-.055):vy,vz,colors[clr],b*rib*this.rng(.77,1.13));
        }
        if(prev>=0)m.join(prev,s,n);
        prev=s;
      }
      const top=m.v(xx+sx*.51,y+.52*h,zz+sz*.51,0x172125);
      for(let j=0;j<n;j++)m.tri(prev+j,top,prev+(j+1)%n);
    }
    this.stain(x,z,H,H,.43);
  }
  kelp(x,y,z,H,count=12,palette=this.choice(weeds)){
    const m=this.grass,rooted=abs(y-floorY(x,z))<.17;
    H=min(H,-y-.16);if(H<.15)return;
    const n=H>2?10:H>1?7:4;
    for(let i=0;i<count;i++){
      const theta=i*2.39,phi=this.rng(0,TAU),twist=this.rng(-2.2,2.2);
      const h=H*this.rng(.51,1.1),w=min(.14,h*this.rng(.029,.069));
      const spread=h*this.rng(.08,.27),ax=cos(theta),az=sin(theta);
      const width=this.rng(.79,1.1);
      for(let j=0;j<=n;j++){
        const f=j/n,a=theta+twist*f+.43*sin(phi+f*7),u=sin(a),v=-cos(a);
        const k=w*(.12+sqrt(max(0,sin(f*PI))))*(.85+.22*sin(phi+f*19));
        const r=spread*(.29+f*f),drift=(sin(phi+f*8)-sin(phi))*.064*h;
        const xx=x+ax*r+drift+f*f*h*.12,yy=y-.105+f*h,zz=z+az*r+drift*.36;
        const c=f<.72?mix(palette[0],palette[1],f/.72):mix(palette[1],palette[2],(f-.72)/.28);
        const vY=rooted&&!j?min(yy,floorY(xx,zz)-.08):yy;
        const id=m.v(xx-u*k,vY,zz-v*k,c,width*.76);
        m.v(xx+u*k,vY,zz+v*k,c,width);
        if(j>0){
          m.quad(id-2,id-1,id+1,id);
          m.bend.push(id*3,xx-u*k,xx+u*k,h*f*.069,.17*x+.15*z-2*f+phi*.32);
        }
      }
    }
    this.stain(x,z,H*.52+.32,H*.52+.32,.42);
  }
  // Corkscrew kelp stipe and undulating blades. Each blade inherits its
  // attachment point's phase before lagging behind the current at its tip.
  canopy(x,z,H,phi){
    const y=floorY(x,z),m=this.grass,n=14;
    const c=cos(phi),s=sin(phi),stem=0x5e5723;
    const leaf=sin(phi*3)>0?0x96bf42:0xc2a14c;
    const root=0x245635,phase=.17*x+.15*z;
    const pair=(xx,yy,zz,ux,uz,color,wave,bend,scale)=>{
      const p=m.v(xx-ux,yy,zz-uz,color,.64*scale);
      m.v(xx+ux,yy,zz+uz,color,scale);
      m.bend.push(p*3,xx-ux,xx+ux,wave,bend);
      return p;
    };
    let last=-1;
    for(let i=0;i<=n;i++){
      const v=i/n,d=H*v,A=H*v*.067,b=phase-v*2.7;
      const xx=x+d*(.129*c+.054*sin(v*8+phi)+.097*v),zz=z+d*(.124*s+.042*cos(v*9-phi));
      const yy=y-.2+d,w=.049-.025*v;
      const p=pair(xx,yy,zz,w,w*.36,stem,A,b,1+v);
      if(i)m.quad(last,last+1,p+1,p);
      last=p;
      if(i<2)continue;
      for(let j=0;j<2;j++){
        const a=i*2.4+phi+j*2.96,ax=cos(a),az=sin(a);
        const len=(.93+.42*sin(i*9.3+phi+2*j))*(.81+.57*v);
        const color=mix(root,leaf,.13+.65*v+.16*sin(a));
        let base=p;
        for(let l=1;l<=5;l++){
          const f=l/5,k=len*f,theta=a+.79*sin(3*f-phi+i);
          const width=(l===5?.008:.139*sqrt(sin(f*PI)))*(1+.21*cos(i-l*3));
          const u=xx+k*(ax*(1-.33*f)+.24*f),r=zz+k*(az*(1-.33*f)+.129*sin(f*4+i));
          const h=yy+k*(.42+.51*f+.19*cos(a+4*f))+.028*sin(i*l);
          const q=pair(u,h,r,width*sin(theta),-width*cos(theta),color,A+.174*f,b-.68*f,.8+.68*f);
          m.quad(base,base+1,q+1,q);
          base=q;
        }
      }
    }
    this.stain(x,z,1.7,1.7,.58);
  }
  // Stacked, scalloped plates with shaded cups and a pale living rim.
  plates(x,y,z,r){
    const m=this.flora,n=13,[dark,color,edge]=this.choice(shelves);
    for(let j=0;j<4;j++){
      const a=j*2.39,w=r*this.rng(.49,1.04),xx=x+r*.34*cos(a),zz=z+r*.34*sin(a),yy=y+r*j*.172;
      const base=m.v(xx,yy-w*.61,zz,dark,.52);
      let prev=-1;
      const rim=Array.from({length:n},()=>this.rng(.82,1.1));
      for(const [k,v,clr] of [[.84,-.121,dark],[1,0,edge],[.904,.013,color]]){
        const q=m.pos.length/3;
        for(let i=0;i<n;i++){
          const t=i*TAU/n;
          const dist=k*w*rim[i],dy=.19*cos(t-a)+.102*sin(t*5+a)+.041*sin(t*3);
          m.v(xx+dist*cos(t),yy+w*(v+dy),zz+dist*sin(t),clr,k<.9?.64:this.rng(.73,1.17));
        }
        if(prev>=0)m.join(prev,q,n);else for(let i=0;i<n;i++)m.tri(base,q+i,q+(i+1)%n);
        prev=q;
      }
      const top=m.v(xx,yy-w*.27,zz,dark,.62);
      for(let i=0;i<n;i++)m.tri(prev+i,top,prev+(i+1)%n);
    }
  }
  // Dense little stands of staghorn coral with irregular white growth tips.
  antlers(x,y,z,H,palette){
    const m=this.flora,phase=x+z;
    function fork(xx,yy,zz,dx,dy,dz,r){
      let last=-1;
      for(let l=0;l<=2;l++){
        const f=l===1?.83:l*.5,w=r*(l===2?.33:1-.23*l),q=m.pos.length/3;
        for(let j=0;j<3;j++){
          const a=j*TAU/3+phase;
          m.v(xx+f*dx+w*cos(a),yy+dy*f,zz+f*dz+w*sin(a),palette[l]);
        }
        if(l)m.join(last,q,3);
        last=q;
      }
      m.tri(last,last+2,last+1);
    }
    for(let i=0;i<9;i++){
      const a=phase+i*2.4,r=H*sqrt(i/9),dx=r*cos(a),dz=r*sin(a);
      const h=H*(1.07-.047*i+.18*sin(a*8));
      const xx=x+dx*.33,yy=y-.16*H,zz=z+dz*.33;
      fork(xx,yy,zz,dx*.68,h,dz*.68,H*.076);
      for(let j=0;j<2;j++){
        const b=a+j*2.71+1.15,f=.36+.23*j;
        fork(xx+dx*.68*f,yy+h*f,zz+dz*.68*f,.37*H*cos(b),h*(.53-.13*j),.37*H*sin(b),H*.055);
      }
    }
    this.stain(x,z,H*1.3,H*1.3,.47);
  }
  star(x,z,r){
    const m=this.details,a=this.rng(0,TAU),c=this.choice([0xb65438,0xd0773b,0xb54b42]);
    const v=(i,s,h,color)=>{
      const t=a+i*PI*.2,xx=x+cos(t)*s*r,zz=z+sin(t)*s*r;
      return m.v(xx,floorY(xx,zz)+.028+h*r,zz,color);
    }
    const center=v(0,0,.32,0xdf9460),edge=m.pos.length/3;
    for(let i=0;i<10;i++)v(i,i%2?.31:this.rng(.81,1.14),0,c);
    for(let i=0;i<5;i++){
      const j=2*i,s=v(j,.58,.21,0xd88c56),l=edge+(j+9)%10,b=edge+j+1;
      m.idx.push(center,s,l,s,edge+j,l,center,b,s,s,b,edge+j);
    }
    this.stain(x,z,r*1.54,r*1.54,.48);
  }
  scallop(x,z,r){
    const m=this.details,y=floorY(x,z)+.043,a=this.rng(0,TAU);
    const b=m.v(x,y,z,0xb5a182);
    let p=-1;
    for(let i=0;i<=22;i++){
      const t=a+1.15*(i/11-1),k=i%2?.94:1,xx=x+k*r*cos(t),zz=z+k*r*sin(t),yy=floorY(xx,zz)+.042;
      const id=m.v((x+xx)*.5,(y+yy)*.5+(i%2?.23:.35)*sin(i*PI/22)*r,(z+zz)*.5,i%2?0xa78a76:0xefdfca);
      m.v(xx,yy,zz,0xe6d4bb);
      if(i)m.idx.push(b,id,p,id,id+1,p,id+1,p+1,p);
      p=id;
    }
    this.stain(x,z,r*1.44,r*1.44,.37);
  }
  // Small gravel is a separate, short-range draw with no navigation cost.
  gravel(x,z,r,n){
    const m=this.details;
    for(let j=0;j<n;j++){
      const a=this.rng(0,TAU),k=this.rand()*r;
      const xx=x+k*cos(a),zz=z+k*sin(a),y=floorY(xx,zz),w=this.rng(.042,.25);
      const c=this.choice([0x8c9284,0xb0a588,0x898e83,0x858477,0xcabda6]);
      const top=m.v(xx+w*.24,y+.53*w,zz,c,1.18),base=m.pos.length/3;
      for(let i=0;i<6;i++){
        const px=xx+w*cos(i*TAU/6),pz=zz+w*sin(i*TAU/6)*.77;
        m.v(px,min(y-w*.22,floorY(px,pz)-.024),pz,c,.52);
      }
      for(let i=0;i<6;i++)m.tri(base+i,top,base+(i+1)%6);
    }
  }
  finish(scene,materials,draws){
    this.stone.mount(scene,materials.rock,'Calcari',draws,1);
    this.flora.mount(scene,materials.coral,'Gorgonie e spugne',draws,.69);
    this.grass.mount(scene,materials.leaf,'Prateria',draws,.57);
    this.details.mount(scene,materials.coral,'Conchiglie e ciottoli',draws,.4);
  }
}

const items=[[.83,15],[-25,3],[54,29],[-66,59],[27,-113],[-88,-46],[91,-61]];
function reserved(x,z,r){
  if(abs(x)<19+r&&z> -18-r&&z<31+r)return true;
  for(const [a,b] of items)if((x-a)**2+(z-b)**2<(3.25+r)**2)return true;
  for(const c of caves){
    const a=x-c.x,b=z-c.z,u=a*c.dx+b*c.dz,v=b*c.dx-a*c.dz;
    if(abs(u)<c.half+7+r&&abs(v)<18+r)return true;
  }
  return false;
}
function wild(h,tx,tz){
  const count=3+floor(3*h.rand());
  for(let i=0;i<count;i++){
    const x=tx+h.rand()*TILE,z=tz+h.rand()*TILE;
    const r=h.rng(.74,3.54),s=h.rng(.68,1.43)*r;
    if(reserved(x,z,max(r,s))||x*x+z*z>171**2)continue;
    const y=floorY(x,z),deep=smooth(18,47,-y);
    const slope=abs(floorY(x+1,z)-y)+abs(floorY(x,z+1)-y);
    const high=h.rand()<.23&&r>2.12;
    const height=r*(high?h.rng(1.38,2.6):h.rng(.43,1.03));
    const top=h.rock(x,z,r,s,height);
    const t=h.rng(0,TAU),dx=cos(t)*r,dz=sin(t)*s;
    if(h.rand()<.67)h.rock(x+dx*.74,z+dz*.74,r*.61,s*.54,height*.53);
    if(slope<.9&&h.rand()<.63){
      const size=h.rng(.62,1.62);
      if(h.rand()<.49)h.fan(x,top-.12,z,size);
      else if(deep<.41)h.plates(x,top-.05,z,h.rng(.5,1.27));
      else h.sponge(x,top-.12,z,size*.74,tubeColors[2],4);
    }
    const bx=x-1.11*dx,bz=z-1.11*dz,by=floorY(bx,bz);
    if(by> -34&&h.rand()<.86)h.kelp(bx,by,bz,h.rng(.48,2.87),10);
    if(slope<.83&&h.rand()<.49)h.sponge(x+dz,y,z-dx,.76+h.rand()*.43,h.choice(tubeColors),4);
    if(slope<.68){
      h.gravel(bx,bz,2.35,12);
      if(h.rand()<.33)h.star(bx-.67,bz+.6,h.rng(.19,.42));
      else if(h.rand()<.37)h.scallop(bx-.7,bz+.24,.29);
    }
  }
  for(let j=0;j<4;j++){
    const x=tx+TILE*h.rand(),z=tz+TILE*h.rand();
    if(reserved(x,z,.1))continue;
    const y=floorY(x,z);
    if(y> -24&&noise(x*.095,z*.095)>.01){
      for(let i=0;i<4;i++){
        const a=x+h.rng(-1.26,1.26),b=z+h.rng(-1.26,1.26);
        h.kelp(a,floorY(a,b),b,h.rng(.33,.86),7,weeds[1]);
      }
    }else h.gravel(x,z,1.33,9);
  }
}
function garden(h,i){
  const [x,z]=items[i],size=i===3?4.7:2.69;
  const count=i===3?27:i===4?6:11;
  for(let j=0;j<count;j++){
    const t=j*2.399963, r=1.28+size*(.15+.85*j/count);
    const xx=x+r*cos(t),zz=z+r*sin(t),yy=floorY(xx,zz);
    if(j%3===0)h.rock(xx,zz,h.rng(.4,.83),h.rng(.53,.97),h.rng(.25,.61),false);
    if(i===1){
      h.fan(xx,yy,zz,h.rng(1.42,2.36),fanColors[j%4?1:0],t+PI/2,j%2===0);
      if(j%2)h.kelp(xx+.3,yy,zz,.92,9);
    }else if(i===2){
      h.sponge(xx,yy,zz,h.rng(.92,1.74),tubeColors[j%5?0:1],6);
      if(j%2)h.kelp(xx,yy,zz+.48,h.rng(.51,1.26),10,weeds[0]);
    }else if(i===3){
      h.kelp(xx,yy,zz,h.rng(1.6,3.54),9,weeds[j%3?0:2]);
    }else if(i===4){
      if(j%2)h.fan(xx,yy,zz,h.rng(1.05,1.93),fanColors[4],t+1.6,true);
      h.scallop(xx-.44,zz,.37);
    }
  }
  h.gravel(x,z,4,43);
  if(i===3){
    for(let j=0;j<16;j++){
      const a=j*2.4,r=4.2+4.4*h.rand(),u=x+r*cos(a),v=z+r*sin(a);
      // The centre stays open for the swimmer and the bear.
      h.canopy(u,v,h.rng(6.6,12.4),a);
      if(j%2)h.canopy(u+.46,v-.35,h.rng(4.6,8.7),a+.54);
    }
  }
}
function channel(h,side){
  const key=side<0?
    [[-11.7,23,4.8,5.3,4],[-8.1,18.3,3.35,3.52,2.4],[-13.7,12.6,4.35,6.6,5.1],
     [-7.8,10.6,2.7,3.8,2],[-16.4,2.2,5.16,6.5,4.8],[-11.2,-2.2,3.65,4.3,4.42],
     [-8.65,-7.3,3.2,3.6,8.7],[-13.45,-11,4.46,4.9,5.3],[-8.4,-12.1,2.2,4,4.4]]:
    [[12.6,23,4.2,5.4,4.8],[8.95,19.1,2.73,3.9,1.68],[13.2,15.2,4.5,5.13,3.82],
     [7.6,13.4,2.63,2.9,2.39],[11.3,6.4,4.5,5.24,2.46],[16.4,-1.3,5.9,7.44,4.65],
     [9.44,-5.7,3.54,4.82,6.6],[13,-10,5.2,6.2,8.16],[7.82,-12.16,2.5,3.7,5.92]];
  let k=0;
  const crests=[];
  for(const [x,z,w,l,rise] of key){
    const y=h.rock(x,z,w,l,rise);
    const anchor=x-side*w*.31;
    if(k<6)crests.push([anchor,y,z,w,l]);
    if(k%3===1)h.fan(anchor,y-.37,z,1.9,fanColors[side<0?0:1],side*.49,true);
    else if(k%3===2)h.sponge(anchor,y-.26,z,1.31,tubeColors[2],5);
    else h.kelp(anchor,y-.35,z,2.17,13,weeds[1]);
    for(let i=0;i<4;i++){
      const u=x-side*w*h.rng(.84,1.23),v=z+l*h.rng(-.85,.85);
      if(abs(u)<4.2)continue;
      const a=h.rng(.57,1.46),b=floorY(u,v);
      const top=h.rock(u,v,a,a*h.rng(.64,1.38),a*h.rng(.46,1.27));
      if(i===0)h.plates(u,top-.06,v,.92);
      if(i===1)h.sponge(u,top-.15,v,.87,tubeColors[1],5);
      if(i===2)h.fan(u,top-.15,v,1.21,fanColors[2],.54);
      if(i===3)h.kelp(u-.34*side,b,v,1.7,9);
      h.gravel(u-side*.63,v,1.56,13);
    }
    k++;
  }
  for(let j=0;j<19;j++){
    const x=side*h.rng(3.84,5.34),z=h.rng(-2.2,24.7);
    h.kelp(x,floorY(x,z),z,h.rng(.37,1.06),11,weeds[1]);
  }
  const p=side<0?-4.3:4.63,q=side<0?16.32:13.9;
  h.fan(p,floorY(p,q),q,2.21,fanColors[side<0?3:2],.25,true);
  h.sponge(p-.31*side,floorY(p,q),q+.55,1.05,tubeColors[side<0?0:1]);
  h.gravel(side*2.67,16.3,2.75,41);
  if(side<0){
    h.star(-2.87,18.43,.34);h.scallop(-.68,15.24,.49);h.scallop(-1.45,17.1,.29);
    h.star(-3.67,19.2,.31);
  }else{
    h.star(1.68,16.13,.37);h.scallop(2.3,14.66,.35);
  }
  // Only decorative growth after the last solid outcrop. Keep the sandy
  // central lane clear and frame the route with taller colonies at the sides.
  for(const [i,[x,y,z,w,l]] of crests.entries()){
    const s=i%2?1:-1,u=x+side*w*.17,v=z+s*l*.27;
    h.antlers(u,y-.26,v,min(1.69,w*.44,-y-.18),fanColors[(i+(side>0?1:3))%5]);
    h.plates(x-side*.16,y-.36,z-s*l*.19,min(1.21,.34*w));
    h.kelp(x+side*.9,y-.42,z-s*l*.16,1.53,7,weeds[i%3]);
    if(i===0||i===2)h.fan(x+side*.55,y-.21,z-.47,2.7,fanColors[side<0?3:1],.17*side);
  }
  const banks=side<0?[[4.8,22.58,1.33],[3.52,20.72,.87],[3.6,15.2,.89],[4.4,11.8,1.26],[3.8,6.6,.7]]:
    [[5.47,23.1,1.15],[4.47,19.43,1.13],[4.8,18.62,.65],[4.32,11.86,.97],[4.5,8,1.04]];
  for(const [i,[u,z,r]] of banks.entries()){
    const x=u*side,top=h.rock(x,z,r,.87*r,.51*r,false);
    if(i%2===0)h.plates(x,top-.08,z,r*1.04);
    else h.antlers(x,top-.08,z,1.16*r,fanColors[side<0?0:1]);
    h.kelp(x-side*r*.41,floorY(x,z),z+r,.85*r,9,weeds[i%2]);
    h.gravel(x-side*.81,z,1.35*r,12);
  }
  const u=side*3.88,v=side<0?4.6:2.1;
  h.fan(u,floorY(u,v),v,2.48,fanColors[side<0?1:0],side*.72,true);
  h.kelp(u,floorY(u,v),v,1.8,12,weeds[1]);
}
function rim(h,c,side){
  for(let j=0;j<=10;j++){
    const u=c.half*(j/5-1)+(j>0&&j<10?h.rng(-1.25,1.25):0),s=profile(c,u),v=s.o+side*(s.ro-1.68);
    const x=c.x+u*c.dx-v*c.dz,z=c.z+u*c.dz+v*c.dx;
    const w=h.rng(3.64,5.56),top=h.rock(x,z,w,w*h.rng(.83,1.18),h.rng(6.6,13.7));
    if(j%2===0){
      h.fan(x,top-.22,z,1.73,fanColors[3],.38,true);
      h.kelp(x-.36,top-.29,z,1.88);
    }
    if(j<2||j>8){
      const xx=x+side*c.dz*3.4,zz=z-side*c.dx*3.4;
      h.sponge(xx,floorY(xx,zz),zz,1.81,tubeColors[2],6);
    }
    // Colonies of filter feeders follow the wall into the half-light.
    const a=s.o+side*(s.ri-h.rng(.05,1.22)),bx=c.x+u*c.dx-a*c.dz,bz=c.z+u*c.dz+a*c.dx;
    const ground=floorY(bx,bz),cap=h.rock(bx,bz,h.rng(.71,1.37),h.rng(.85,1.44),h.rng(.39,1.73));
    if(j<2||j>8)h.fan(bx,cap-.12,bz,1.6,fanColors[0],.3,true);
    else if(j%2&&side>0)h.sponge(bx,cap-.14,bz,.94,tubeColors[2],4);
    else if(j%3===0)h.plates(bx,cap-.06,bz,.81);
    for(let i=0;i<5;i++){
      const ux=bx+h.rng(-1.08,1.08),uz=bz+h.rng(-1.27,1.27);
      h.rock(ux,uz,h.rng(.26,.76),h.rng(.3,.83),h.rng(.22,.62),false);
    }
    h.gravel(bx,bz,2.38,29);
    h.stain(bx,bz,3.1,3.1,.41);
    const m=h.stone;
    // Weathered ribs grow down from the spring line of the inner vault.
    for(let n=0;n<6;n++){
      const q=u+h.rng(-.73,.73),f=h.rng(.59,.87),v=side*s.ri*f+s.o;
      const cx=c.x+q*c.dx-v*c.dz,cz=c.z+q*c.dz+v*c.dx;
      const y=c.center+s.hi*sqrt(1-f*f)+.57,height=h.rng(.87,2.75),r=h.rng(.26,.65);
      const tip=m.v(cx-.06,y-height,cz+.14,0x59716a,.57,.45,.05);
      const k=m.pos.length/3;
      for(let i=0;i<=6;i++){
        const a=i*TAU/6;
        m.v(cx+r*cos(a),y+h.rng(0,.68),cz+r*sin(a),0x6a6d60,.62,i/6,.93);
      }
      for(let i=0;i<6;i++)m.tri(tip,k+i,k+i+1);
    }
  }
}

export function makeReef(scene){
  const itr=buildReef(scene);let step
  do{step=itr.next()}while(!step.done)
  return step.value
}
export function* buildReef(scene){
  for(const bucket of rocks)bucket.length=0;
  const materials={
    sand:new THREE.MeshLambertMaterial({vertexColors:true,map:mineralMap(false)}),
    rock:new THREE.MeshLambertMaterial({vertexColors:true,map:mineralMap(true)}),
    coral:new THREE.MeshLambertMaterial({vertexColors:true}),
    leaf:new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})
  };
  materials.rock.userData.rock=true;
  materials.sand.userData.sand=true;
  const ambient=new Float32Array(heights.length).fill(1),draws=[];
  const hq=(seed,fn)=>{
    const h=new Habitat(seed,ambient);fn(h);h.finish(scene,materials,draws);
  };
  for(let tz=-EXTENT;tz<EXTENT;tz+=TILE){
    yield Math.floor(7+30*(tz+EXTENT)/EXTENT)
    for(let tx=-EXTENT;tx<EXTENT;tx+=TILE){
      if(hypot(tx+10,tz+10)>174)continue;
      hq(imul(tx+431,13043)+tz+511,h=>wild(h,tx,tz));
    }
  }
  yield 66
  for(let k=1;k<5;k++)hq(1513+k*1321,h=>garden(h,k));
  for(const side of [-1,1])hq(9345+338*side,h=>channel(h,side));
  yield 69
  for(const [i,c] of tunnels.entries()){
    vault(scene,materials,draws,c,random(67984+i));
    if(!i)continue;
    for(const side of [-1,1])hq(46938+side*1687*i,h=>rim(h,c,side));
  }
  for(let i=0;i<4;i++)hq(28021+i*764,h=>erosion(h,tunnels[i]));
  yield 71
  // Sand comes last so the landscape can receive the accumulated contact shade
  // and opaque foreground meshes reject much of the textured floor by depth.
  for(let tz=-EXTENT;tz<EXTENT;tz+=TILE)for(let tx=-EXTENT;tx<EXTENT;tx+=TILE){
    if(tx===-EXTENT)yield Math.floor(72+3*(tz+EXTENT)/EXTENT)
    if(hypot(tx+10,tz+10)>192)continue;
    terrain(scene,materials,draws,ambient,tx,tz);
  }
  const eye=new THREE.Vector3(0,-3.65,25),frustum=new THREE.Frustum(),vp=new THREE.Matrix4();
  let tick=-Infinity;
  function update(t,camera){
    const sway=t<tick||t-tick>.029;
    if(sway)tick=t;
    if(camera&&camera.isCamera){
      eye.copy(camera.position);camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const range=min(87,2.24/(scene.parent?.fog?.density||.034));
    for(const entry of draws){
      const {mesh,box,bend}=entry;
      if(box.distanceToPoint(eye)>entry.range*range||(camera?.isCamera&&!frustum.intersectsBox(box))){
        mesh.visible=false;continue;
      }
      mesh.visible=true;
      if(!bend||!sway)continue;
      const pos=mesh.geometry.attributes.position,a=pos.array;
      for(let i=0;i<bend.length;i+=5){
        const j=bend[i],dx=bend[i+3]*sin(t*1.04+bend[i+4]);
        a[j]=bend[i+1]+dx;a[j+3]=bend[i+2]+dx;
      }
      pos.needsUpdate=true;
    }
  }
  update(0);
  return {update};
}

// Seaward faces split along nearly horizontal joints. Weathered ledges are
// embedded into the portals instead of forming a regular circular rim.
function erosion(h,c){
  const gateOnly=c===gate,m=h.stone;
  function ledge(x,y,z,a,b,r,tone){
    const n=10,rot=h.rng(0,TAU),tilt=h.rng(-.19,.19);
    const base=m.v(x,y-b*.78,z,tone,.38,.48,.015);
    let last=-1;
    for(const [w,f] of [[.62,-.52],[1,-.28],[.96,.21],[.66,.47]]){
      const k=m.pos.length/3;
      for(let j=0;j<=n;j++){
        const angle=j*TAU/n+rot,dx=cos(angle),dz=sin(angle);
        const scale=w*(1+.18*sin(angle*3.1)+.09*cos(angle*4))+h.rng(-.07,.08);
        const yy=y+b*(f+tilt*dx+h.rng(-.1,.1));
        m.v(x+a*scale*dx,min(-.27,yy),z+r*scale*dz,tone,h.rng(.74,1.16)*(.7+f*.42),j/n,.5+f*.82);
      }
      if(last>=0)m.join(last,k,n,true);else for(let j=0;j<n;j++)m.tri(base,k+j,k+j+1);
      last=k;
    }
    const crown=m.v(x,min(-.24,y+.59*b),z,tone,1,.5,.98);
    for(let j=0;j<n;j++)m.tri(last+j,crown,last+j+1);
  }
  for(const sign of [-1,1]){
    const s=c.sections[sign<0?0:c.steps];
    const slots=gateOnly?12:19;
    for(let i=0;i<slots;i++){
      const a=PI*((i+h.rng(.14,.91))/slots-.5);
      const q=h.rng(.34,.74);
      const v=s.o+sin(a)*(s.ri+(s.ro-s.ri)*q),y=c.center+cos(a)*(s.hi+(s.ho-s.hi)*q);
      const u=sign*(c.half+h.rng(-.29,.21));
      const x=c.x+c.dx*u-c.dz*v,z=c.z+c.dz*u+c.dx*v;
      const w=gateOnly?h.rng(1.03,1.93):h.rng(1.53,2.56),b=gateOnly?h.rng(.93,2.18):h.rng(1.4,2.74);
      const tone=h.choice(limestone);
      ledge(x,y,z,w,b,w*h.rng(.58,.93),tone);
      if(i%3===0){
        const vx=x+c.dx*sign*w*.56,vz=z+c.dz*sign*w*.56;
        if(i%2===0)h.fan(vx,y+.12*b,vz,gateOnly?.89:1.26,fanColors[sign>0?0:4],h.rng(-.43,.43));
        else h.sponge(vx,y+.16*b,vz,.74,tubeColors[1],3);
      }
    }
  }
  for(const side of [-1,1]){
    const count=gateOnly?9:40;
    for(let j=0;j<count;j++){
      const u=h.rng(-c.half,c.half),s=profile(c,u);
      const a=h.rng(.73,1.7),v=s.o+side*(s.ri+.69)*sin(a);
      const y=c.center+(s.hi+.81)*cos(a);
      const x=c.x+c.dx*u-c.dz*v,z=c.z+c.dz*u+c.dx*v,w=h.rng(.72,1.32);
      ledge(x,y,z,w,h.rng(.98,2.17),w,h.choice(limestone));
    }
  }
  if(gateOnly){
    for(let j=0;j<20;j++){
      const x=h.rng(-6.31,6.31),u=h.rng(-2.66,2.66),s=profile(c,u);
      const y=c.center+s.ho*sqrt(max(.02,1-((x+s.o)/s.ro)**2));
      if(j%3===0)h.kelp(x,y-.51,c.z+u,h.rng(.72,1.48),9,weeds[1]);
      else ledge(x,y-.36,c.z+u,h.rng(.97,2.7),h.rng(.65,1.89),1.39,h.choice(limestone));
    }
    for(let i=0;i<8;i++){
      const x=i<4?-h.rng(3.21,4.55):h.rng(3.41,4.43),z=h.rng(5,20);
      for(let j=0;j<5;j++){
        const xx=x+h.rng(-.61,.61),zz=z+h.rng(-.94,.97);
        h.kelp(xx,floorY(xx,zz),zz,h.rng(.45,1.42),9,weeds[j%2]);
      }
    }
    h.kelp(3.86,floorY(3.86,17.22),17.22,2.27,15,weeds[0]);
    h.fan(-4.42,floorY(-4.42,19.1),19.1,1.88,fanColors[0],.18,true);
  }else{
    for(let j=0;j<6;j++){
      const t=j*2.39,x=c.x+h.rng(1.58,2.85)*cos(t),z=c.z+h.rng(1.43,2.42)*sin(t);
      const base=floorY(x,z);
      if(c===caves[0])h.fan(x,base,z,h.rng(.55,.93),fanColors[4],t+.7);
      else if(c===caves[1])h.sponge(x,base,z,h.rng(.52,.9),tubeColors[1],3);
      h.gravel(x,z,1.6,17);
    }
  }
}
