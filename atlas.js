import {floorY,caves,caveDarkness} from './reef.js';
import {R} from './routes.js';

// Chart coordinates match the world, north at negative Z and east at positive X.
// All dive destinations sit three metres above the same floor used by physics.
const marks=[
 ['Barca',0,28,12],
 ['Arco di pietra',0,-9,12],
 ['Giardino di gorgonie',-25,3,15],
 ['Spugne viola',54,29,17],
 ['Foresta di alghe',-66,59,19],
 ['La Cattedrale',caves[0].x,caves[0].z,29],
 ['Grotta Azzurra',caves[1].x,caves[1].z,27],
 ['Grotta del Vento',caves[2].x,caves[2].z,26],
 ['Fossa del Nord',27,-113,23],
 ['Fossa di Levante',102,2,20],
 ['Fossa di Ponente',-125,21,20],
 ['Secca di Maestrale',-39,-96,20]
];
export const locations=marks.map(([name,x,z])=>({name,x,y:floorY(x,z)+3,z}));
export function zone(p){
 let best=Infinity,index=-1;
 for(let i=0;i<marks.length;i++){
  const [,x,z,r]=marks[i],d=(x-p.x)**2+(z-p.z)**2;
  if(d>=r*r||d>=best)continue;
  if(i>=5&&i<=7&&caveDarkness(p.x,p.y,p.z)<.025)continue;
  best=d;index=i;
 }
 return index<0?'':marks[index][0];
}

const SIDE=480,C=SIDE/2,RIM=212,K=RIM/R,TAU=Math.PI*2;
const {abs,min,max,sqrt,sin,cos,hypot}=Math;
const ivory='#fffaf0',gold='#f5d399',ink='#052737',red='#ff7450';
const ramp=[[0,113,196,169],[10,77,164,151],[20,42,123,136],[30,25,87,111],[40,14,57,84],[52,6,30,55]];
let relief=null;
function bathymetry(g){
 // Hillshade and contour strength are calculated in chart pixels so steep
 // escarpments and gently sloping shelves have the same crisp line weight.
 const w=SIDE*2,n=w*w,heights=new Float32Array(n),out=g.createImageData(w,w);
 const buf=out.data;
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  heights[j*w+i]=-floorY(((i+.5)/2-C)/K,((j+.5)/2-C)/K);
 }
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  const k=j*w+i,u=i-2*C+.5,v=j-2*C+.5,a=k*4;
  buf[a+3]=255;
  if(u*u+v*v>(RIM*2+1)**2){
   buf[a]=6;buf[a+1]=34;buf[a+2]=48;continue;
  }
  const depth=heights[k];
  const dx=(heights[k+1]-heights[k-1])*.5,dz=(heights[k+w]-heights[k-w])*.5;
  const slope=sqrt(dx*dx+dz*dz);
  const relief=.21*(-dx-dz)/(.15+slope);
  const level=Math.round(depth*.2),edge=abs(depth-level*5)/max(.002,slope);
  const contour=max(0,1-edge/(level%2?1.32:1.88))*(level%2?.21:.365);
  const tint=1+relief-.035*(level%2);
  const q=min(4,Math.floor(depth*.1)),from=ramp[q],to=ramp[q+1];
  const s=min(1,max(0,(depth-from[0])/(to[0]-from[0])));
  for(let m=0;m<3;m++){
   const val=(from[m+1]+(to[m+1]-from[m+1])*s)*tint;
   buf[a+m]=val+(m===0?153-val:233-val)*contour;
  }
 }
 return out;
}
const anchors=locations.map(({x,z})=>({x:C+x*K,y:C+z*K}));
function dot(g,x,y,r,fill,stroke,width=1){
 g.beginPath();g.arc(x,y,r,0,TAU);
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
}
function line(g,points,color,width=1){
 g.beginPath();g.moveTo(points[0][0],points[0][1]);
 for(let i=1;i<points.length;i++)g.lineTo(points[i][0],points[i][1]);
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function text(g,s,x,y,size,color,weight=600){
 g.font=weight+' '+size+'px Text, sans-serif';
 g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(s,x,y);
}
function bearings(g){
 g.save();g.beginPath();g.arc(C,C,RIM,0,TAU);g.clip();
 for(let n=-6;n<=6;n++){
  const t=C+n*25*K,c=n===0?'#abebef45':'#b0e1e328';
  line(g,[[0,t],[SIDE,t]],c,.82);line(g,[[t,0],[t,SIDE]],c,.82);
 }
 g.restore();
 dot(g,C,C,RIM,null,'#80c0bf',1.45);
 for(let j=0;j<72;j++){
  const a=j*TAU/72,major=j%6===0,l=major?7:3;
  line(g,[[C+(RIM+3)*sin(a),C-(RIM+3)*cos(a)],[C+(RIM+3+l)*sin(a),C-(RIM+3+l)*cos(a)]],
    major?'#add3d0':'#669a9f',major?1.45:1);
 }
 // Compass rose and a true metric scale.
 g.save();g.translate(41,54);
 dot(g,0,0,16,null,'#83b1b8',1);
 line(g,[[-21,0],[21,0]],'#83b1b8');
 for(let s of [1,-1]){
  g.fillStyle=s===1?ivory:'#67a2a3';g.beginPath();g.moveTo(-5,0);g.lineTo(0,-s*23);
  g.lineTo(5,0);g.lineTo(0,-s*3);g.closePath();g.fill();
 }
 text(g,'N',0,-35,17,ivory);g.restore();
 const x=21,y=456,d=50*K;
 line(g,[[x,y-6],[x,y],[x+d,y],[x+d,y-6]],'#d5e8e4',2);
 line(g,[[x+d*.5,y-4],[x+d*.5,y]],'#d5e8e4',1.7);
 text(g,'50 m',x+d/2,y-18,15,'#d5e8e4',500);
 const rampBar=g.createLinearGradient(380,0,459,0);
 for(let j=1;j<ramp.length;j++){
  const [,r,h,b]=ramp[j];
  rampBar.addColorStop((j-1)/4,'rgb('+r+','+h+','+b+')');
 }
 g.fillStyle=rampBar;g.fillRect(380,449,79,8);
 g.strokeStyle='#92babc';g.lineWidth=.85;g.strokeRect(380,449,79,8);
 text(g,'10 m',391,437,14,'#d5e8e4',500);
 text(g,'50 m',447,437,14,'#d5e8e4',500);
}
function drawPassages(g,targets){
 for(let j=0;j<caves.length;j++){
  const c=caves[j];
  const points=c.sections.map(s=>[C+K*(c.x+c.dx*s.u-c.dz*s.o),C+K*(c.z+c.dz*s.u+c.dx*s.o)]);
  line(g,points,'#0017296e',10);
  g.setLineDash([3.4,4.1]);line(g,points,'#dcfff6cf',1.8);g.setLineDash([]);
  for(let [x,y] of [points[0],points[points.length-1]]){
   dot(g,x,y,5.1,ink,ivory,2.1);
   targets.push({x,y,index:5+j});
  }
 }
}
function markPositions(px,py,r){
 // When the diver is on the mark, use a short leader so both remain visible.
 const placed=anchors.map(p=>({...p}));
 for(let i=0;i<placed.length;i++){
  const p=placed[i],a=anchors[i];
  for(let pass=0;pass<6;pass++){
   const d=hypot(p.x-px,p.y-py);
   if(d<r*2.18){
    const ang=d<.1?Math.PI*.25:Math.atan2(p.y-py,p.x-px);
    p.x=px+r*2.22*cos(ang);p.y=py+r*2.22*sin(ang);
   }
   for(let j=0;j<placed.length;j++){
    if(i===j)continue;
    const q=placed[j],m=hypot(q.x-p.x,q.y-p.y);
    if(m<2.17*r){
     const ang=m<.1?Math.atan2(a.y-q.y,a.x-q.x):Math.atan2(p.y-q.y,p.x-q.x);
     p.x=q.x+2.17*r*cos(ang);p.y=q.y+2.17*r*sin(ang);
    }
   }
  }
 }
 return placed;
}
export function chart(canvas,dive,selectedIndex=-1){
 const width=canvas.getBoundingClientRect().width||350;
 const px=C+K*dive.pos.x,py=C+K*dive.pos.z;
 const r=min(18,max(13.45,11*SIDE/width));
 const g=canvas.getContext('2d'),size=SIDE*2;
 if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size}
 if(!relief)relief=bathymetry(g);
 g.save();g.setTransform(2,0,0,2,0,0);g.putImageData(relief,0,0);
 g.lineCap='round';g.lineJoin='round';
 bearings(g);
 const targets=[];
 drawPassages(g,targets);
 const positions=markPositions(px,py,r);
 for(let i=0;i<positions.length;i++){
  const {x,y}=positions[i],a=anchors[i],selected=Number(selectedIndex)===i;
  if(hypot(a.x-x,a.y-y)>r*.7){
   line(g,[[x,y],[a.x,a.y]],ink,3.8);
   line(g,[[x,y],[a.x,a.y]],selected?gold:ivory,1.56);
   dot(g,a.x,a.y,2.3,selected?gold:ivory);
  }
  if(selected)dot(g,x,y,r+3.9,'#001d2b88',gold,1.6);
  dot(g,x,y,r+1.35,'#03192585');
  dot(g,x,y,r,selected?gold:'#052c3a',selected?'#ffe9b7':'#d6f1e7',1.55);
  text(g,String(i+1),x,y+.6,i<9?r*1.14:r*.99,selected?ink:ivory,700);
  targets.push({x,y,index:i},{x:a.x,y:a.y,index:i});
 }
 g.save();g.translate(px,py);g.rotate(dive.yaw||0);
 const m=r*.87;
 g.beginPath();g.moveTo(0,-1.34*m);g.lineTo(m*.84,m);
 g.lineTo(0,m*.6);g.lineTo(-m*.84,m);g.closePath();
 g.lineWidth=5;g.strokeStyle='#091e28c0';g.stroke();
 g.fillStyle=red;g.fill();g.lineWidth=1.84;g.strokeStyle=ivory;g.stroke();
 g.restore();g.restore();
 return event=>{
  const box=canvas.getBoundingClientRect();
  const x=(event.clientX-box.left)*SIDE/box.width,y=(event.clientY-box.top)*SIDE/box.height;
  let index=-1,dist=Infinity;
  for(const a of targets){
   const ds=(a.x-x)**2+(a.y-y)**2;
   if(ds<dist){dist=ds;index=a.index}
  }
  return index;
 };
}

