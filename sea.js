import * as T from './three.module.js'
import {makeCPU} from './cpu.js'
const V=T.Vector3, sin=Math.sin,cos=Math.cos,PI=Math.PI, clamp=T.MathUtils.clamp
function sheet(w,h=w){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
// A periodic, gently distorted cellular texture projects rippling light onto the bay.
function makeNet(){
 const n=256,data=new Uint8Array(n*n*4),k=7,p=[];
 for(let i=0;i<k*k;i++)p.push([.15+.7*Math.random(),.15+.7*Math.random()])
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const u=i/n,v=j/n;
  let x=u*k+.14*sin(PI*6*v)+.12*sin(2*PI*(u+v)),y=v*k+.21*cos(PI*4*u)+.1*sin(6*PI*(v-u)),a=8,b=9;
  for(let m=Math.floor(y)-1;m<=Math.floor(y)+1;m++)
  for(let r=Math.floor(x)-1;r<=Math.floor(x)+1;r++){
   const h=p[((m+k)%k)*k+(r+k)%k],d=(r+h[0]-x)**2+(m+h[1]-y)**2;
   if(d<a){b=a;a=d}else if(d<b)b=d;
  }
  const f=Math.sqrt(b)-Math.sqrt(a),o=4*(i+n*j)
  data[o]=data[o+1]=data[o+2]=Math.min(255,215*Math.exp(-f*22)+44*Math.exp(-f*6));data[o+3]=255;
 }
 const tex=new T.DataTexture(data,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
function tide(scene,mobile){
 const field=makeNet(),clock={value:0},seen=new Set();
 const source=document.getElementById?.('stone')
 const rock=source?new T.Texture(source):field
 if(source){
  rock.wrapS=rock.wrapT=T.RepeatWrapping
  rock.anisotropy=mobile?1:4
  if(source.complete)rock.needsUpdate=true
  else source.addEventListener('load',()=>rock.needsUpdate=true)
 }
 const shade={get value(){return scene.userData?.grotto||0}}
 scene.traverse(m=>{
  if(!m.isMesh||!m.material||seen.has(m.material)||m.material.transparent||m.material.userData?.sky)return
  const mat=m.material;seen.add(mat);
  const old=mat.onBeforeCompile;
  mat.onBeforeCompile=function(s,r){
    old.call(this,s,r)
    s.uniforms.uGrotto=shade;s.uniforms.uStone={value:rock};s.uniforms.uRock={value:mat.userData?.rock?1:mat.userData?.sand?2:0}
    s.uniforms.uTide=clock;s.uniforms.uRipple={value:field};
    s.vertexShader='varying vec3 vBay;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 bayP = vec4(transformed,1.);
      #ifdef USE_INSTANCING
       bayP = instanceMatrix * bayP;
      #endif
      vBay=(modelMatrix*bayP).xyz;
    `)
    s.fragmentShader='varying vec3 vBay; uniform sampler2D uRipple; uniform sampler2D uStone; uniform float uRock; uniform float uGrotto; uniform float uTide;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(vBay.y<0.){
        if(uRock>.5){
          vec3 n=abs(normalize(cross(dFdx(vBay),dFdy(vBay))));
          float steep=uRock<1.5?.7:.15+.59*(1.-smoothstep(.66,.93,n.y));
          vec3 weights=n*n;vec3 p=vBay*.19;
          vec3 stone=texture2D(uStone,p.xz).rgb*weights.y+texture2D(uStone,p.zy).rgb*weights.x+texture2D(uStone,p.xy).rgb*weights.z;
          outgoingLight*=mix(vec3(1.),clamp(stone*1.93,.36,1.66),steep);
        }
        vec2 st=(vBay.xz+vBay.y*vec2(.21,-.05))*.11;
        vec2 flow=.017*vec2(sin(st.y*13.+uTide*.63),cos(st.x*14.+uTide*.45));
        float a=texture2D(uRipple,st+flow+vec2(.019,.011)*uTide).r;
        float b=texture2D(uRipple,st.yx*1.14-flow-vec2(.022,.007)*uTide).r;
        float shine=(.23*(a+b)+.58*min(a,b))*(1.-.94*uGrotto)*(1.-smoothstep(5.,40.,-vBay.y));
        outgoingLight=outgoingLight*vec3(.89,1.,1.04)+shine*(outgoingLight+.055)*vec3(.84,1.,.85);
      }
      #include <opaque_fragment>
    `)
  }
 })
 return clock
}
function makeWave(){
 let c=sheet(768,320),g=c.getContext('2d')
 for(let j=0;j<1750;j++){
  const x=Math.random()*c.width,y=Math.random()*c.height, w=6+Math.random()**3*90;
  for(let k=-1;k<=1;k++){
   let bx=x+k*c.width
   g.beginPath();g.moveTo(bx,y);g.quadraticCurveTo(bx+w*.43,y+Math.random()*6,bx+w,y-2)
   g.quadraticCurveTo(bx+w*.47,y-1-Math.random()*5,bx,y);g.fillStyle='rgba(212,255,255,'+(.03+Math.random()**3*.62)+')';g.fill()
  }
 }
 return c
}
function bubbleTex(){
 const b=sheet(64),g=b.getContext('2d'),a=g.createRadialGradient(36,29,1,32,32,30)
 a.addColorStop(0,'#83deff05');a.addColorStop(.68,'#85eeff1a');a.addColorStop(.91,'#ceffff96');a.addColorStop(1,'#80e5ff66')
 g.beginPath();g.arc(32,32,30,0,PI*2);g.fillStyle=a;g.fill()
 g.beginPath();g.arc(32,32,23,-2.62,-1.62);g.lineWidth=5;g.strokeStyle='#ffffffed';g.lineCap='round';g.stroke()
 return b
}
export function makeView(canvas,scene,camera) {
 const mobile=!!(globalThis.matchMedia?.('(pointer:coarse)').matches||globalThis.navigator?.maxTouchPoints>0)
 let gl=canvas.getContext('webgl2',{alpha:true,antialias:!mobile,powerPreference:mobile?'default':'high-performance'})
 const cpu=!gl,renderer=cpu?makeCPU(canvas):new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:!mobile});
 let clock=cpu?null:tide(scene,mobile)
 const coast=document.getElementById?.("coast")
 const sky=sheet(32),veil=sheet(32),waves=makeWave(),bubble=bubbleTex()
 let w,h,quality=cpu?.88:1,avg=.02,frames=0;
 const brush=sky.getContext('2d'),fx=veil.getContext('2d')
 if(!cpu){
  canvas.before(sky);canvas.after(veil)
  for(const c of [sky,veil])c.style.cssText='pointer-events:none;position:absolute;inset:0;width:100%;height:100%'
 }
 function resize(){
  if(!(innerWidth>0&&innerHeight>0))return
  const pixels=mobile?(cpu?260000:800000):(cpu?424000:2370000)
  const f=Math.min(devicePixelRatio||1,cpu?1.08:mobile?1.35:1.75,Math.sqrt(pixels/(innerWidth*innerHeight)))*quality
  w=Math.round(innerWidth*f);h=Math.round(innerHeight*f)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  renderer.setSize(w,h,false);canvas.style.width=canvas.style.height='100%'
  if(!cpu){sky.width=veil.width=w;sky.height=veil.height=h}
 }
 resize()
 const vec=new V(),v2=new V(),part=Array.from({length:mobile?350:850},()=>[Math.random()*64-32,Math.random()*10,Math.random()*64-32,Math.random()]),plumes=[],stars=[];
 let t=0,under=false,items=[],submerged=false
 function projected(v){
   v2.copy(v).project(camera)
   return v2.z<1&&v2.z>0&&Math.abs(v2.x)<1.1&&Math.abs(v2.y)<1.1
 }
 function background(g,W,H){
  g.save()
  const e=camera.matrixWorld.elements
  let horizon=H*(.5-.5*camera.projectionMatrix.elements[5]*e[9]/Math.max(.15,e[5]))
  function grad(y0,y1,...arr){const a=g.createLinearGradient(0,y0,0,y1);arr.forEach((v,i)=>a.addColorStop(i/(arr.length-1),v));return a}
  if(!under){
   const b=Math.max(0,horizon)
   if(coast?.naturalWidth){
    const sw=coast.naturalWidth,sh=coast.naturalHeight
    const ratio=Math.max(W/sw,b/(sh*.41),(H-b)/(sh*.59))
    const ox=(W-sw*ratio)*(.5+.18*e[8])
    g.drawImage(coast,ox,b-sh*ratio*.41,sw*ratio,sh*ratio)
    for(let i=0;i<80;i++){
     let u=(cos(i*592)*.499+.5),v=.04+.98*((i*1.473)%1)
     g.fillStyle='rgba(236,251,254,'+(.35*Math.pow(sin(2.2*t+i*1.15),6))+')'
     g.fillRect(u*W,b+v*(H-b),.002*W+v*.011*W,1.1)
    }
    g.restore();return
   }
   g.fillStyle=grad(0,Math.max(1,b),'#39b7fc','#95e8ff','#fff8d9');g.fillRect(0,0,W,H)
   for(let i=0;i<12;i++){
    const x=(i/7*W+t*2)%(W*1.4)-.2*W, y=b*(.68+.21*sin(i*137)),r=.026*W*(1+.6*sin(i*389))
    g.fillStyle='#ffffff83';g.beginPath();for(let j=-2;j<3;j++){g.moveTo(x+r*j,y);g.arc(x+r*j*.8,y,r*(1-.18*Math.abs(j)),0,PI*2)}g.fill()
   }
   for(let i=0;i<2;i++){
    g.fillStyle=i?'#3eaabe':'#7dcfdb';g.beginPath();g.moveTo(0,b)
    for(let j=0;j<=120;j++){
     let x=j/120,y=b-H*Math.max(0,.02+.047*sin(x*11+i*3)+.016*cos(x*38)+.025*cos(x*16+i*2)+.002*sin(j*3))
     g.lineTo(W*x,y)
    }g.lineTo(W,b);g.fill()
   }
   g.fillStyle=grad(b,H,'#168ec6','#17bee3','#16e5de');g.fillRect(0,b,W,H)
   g.globalAlpha=.72;let off=(9*t)%W
   for(let x of [off-W,off])g.drawImage(waves,x,b,W,Math.max(1,H-b))
  }else{
   const r=horizon-H*.13,deep=scene.userData.shade||0
   g.fillStyle=grad(r-H*.67,r+H*.78,'#97e7de','#2699ab','#116888','#0b456a','#072c50');g.fillRect(0,0,W,H)
   let hh=Math.min(H*2,horizon-H*.11)
   if(hh>0){
    g.save()
    g.globalAlpha=.45-.38*deep;let off=(((t*6+e[8]*W*.55)%W)+W)%W
    for(let x of [off-W,off])g.drawImage(waves,x,hh-H*.75,W,H*.75)
    g.restore()
    g.fillStyle=grad(hh-H*.29,hh+H*.25,'#06648700','#126585','#0a617900')
    g.fillRect(0,hh-H*.29,W,H*.54)
   }
   if(deep>0){g.globalAlpha=deep*.96;g.fillStyle=grad(0,H,'#0a3b54','#04233b','#031729');g.fillRect(0,0,W,H)}
  }
  g.restore()
 }
 function glint(g,x,y,r){
  g.beginPath();g.moveTo(x,y-r);g.quadraticCurveTo(x+r*.16,y-r*.12,x+r*.82,y);g.quadraticCurveTo(x+r*.12,y+r*.08,x,y+r);g.quadraticCurveTo(x-r*.16,y+r*.12,x-r*.82,y);g.quadraticCurveTo(x-r*.12,y-r*.08,x,y-r);g.fill()
 }
 function overlay(g,W,H){
  if(!under)return
  g.save()
  const dim=scene.userData.shade||0
  const x=(.45+.32*camera.matrixWorld.elements[8])*W
  const beam=g.createLinearGradient(x,0,x,H)
  beam.addColorStop(0,'#cbfff3');beam.addColorStop(1,'#dffbff00')
  g.fillStyle=beam;g.globalCompositeOperation='screen'
  for(let i=0;i<(mobile?11:21);i++){
   const a=x+W*(.55*sin(i*57)+.017*sin(t*.4+i*8)),b=(.012+.009*sin(73*i+t*.37))*W
   const c=a+H*((a-x)*.43/W-.23)
   g.globalAlpha=(.011+.052*Math.pow(sin(72*i+t*.25),2))*(1-dim)
   g.beginPath();g.moveTo(a-b,0);g.lineTo(a+b,0);g.lineTo(c+2*b,H);g.lineTo(c-2*b,H);g.fill()
  }
  g.globalAlpha=1-dim
  const top=g.createRadialGradient(x,0,0,x,0,.54*H);top.addColorStop(0,'#b4fff432');top.addColorStop(1,'#b4fff400')
  g.fillStyle=top;g.fillRect(0,0,W,H)
  g.globalCompositeOperation='source-over'
  g.fillStyle='#dcffff'
  for(const p of part){
    let u=p[0]+sin(t*.21+p[0]),v=p[2]+.32*cos(t*.13+p[0])
    const eye=camera.position
    vec.set(u+36*Math.round((eye.x-u)/36),p[1]+t*.073,v+36*Math.round((eye.z-v)/36))
    vec.y+=18*Math.round((eye.y-vec.y)/18)
    if(vec.y>0)continue
    let d=camera.position.distanceToSquared(vec)
    if(d>490||!projected(vec))continue;
    g.globalAlpha=(.28+p[3]*.28)*(1-d/500);let s=H*.0022*(.49+p[3])
    g.beginPath();g.arc((v2.x+1)*W*.5,(1-v2.y)*H*.5,s,0,PI*2);g.fill()
  }
  for(const p of plumes){
    let life=t-p.t
    if(life<0||life>4)continue
    vec.copy(p.v);vec.y+=life*p.s;vec.x+=.12*sin(life*6+p.r*900);vec.z+=life*.05
    if(vec.y>0||!projected(vec))continue
    let size=Math.min(.09*H,p.r*H*(1+life*.35)/vec.distanceTo(camera.position))
    g.globalAlpha=.86*clamp((4-life)*.8,0,1)
    g.drawImage(bubble,(v2.x+1)*W*.5-size/2,(1-v2.y)*H*.5-size/2,size,size)
  }
  g.globalAlpha=1
  for(const i of items){
    if(i.found||!i.obj.visible)continue
    vec.copy(i.obj.position);
    const d=camera.position.distanceTo(vec)
    if(d>(i.hidden?14:23)||!projected(vec))continue
    let x=(v2.x+1)*W*.5,y=(1-v2.y)*H*.5,r=Math.min(.14*H,H*.99/d),a=clamp((i.hidden?14:23)-d,0,3)/3;
    g.globalAlpha=a
    const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,'#ffffac00');l.addColorStop(.55,'#ffdc8129');l.addColorStop(1,'#ffe66000');
    g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2)
    for(let n=0;n<2;n++){
     let b=n*2.5+t*.57;g.fillStyle=n%2?'#ffeb57':'#fffde3'
     glint(g,x+cos(b)*r*.57,y+sin(b)*r*.62,r*(.016+.102*Math.pow(sin(t*3+n*5),4))+1.1)
    }
  }
  for(const k of stars){
    const l=(t-k.t)/1.14
    if(l<0||l>=1)continue
    g.fillStyle=k.c;g.globalAlpha=1-l*l
    glint(g,(k.x+Math.cos(k.a)*k.v*l)*W,(k.y+Math.sin(k.a)*k.v*l-.1*l+.1*l*l)*H,(1-l)*H*k.r)
  }
  if(dim>.12){
    g.globalAlpha=clamp((dim-.12)*1.45,0,1)
    let reach=Math.max(.56*H,.27*W)
    let light=g.createRadialGradient(W/2,H*.49,0,W/2,H*.49,reach)
    light.addColorStop(0,cpu?'#f8eab82d':'#fff7dd09');light.addColorStop(.52,'#06162b01');light.addColorStop(1,cpu?'#01122480':'#02112152')
    g.fillStyle=light;g.fillRect(0,0,W,H)
  }
  g.globalAlpha=1
  const shade=g.createRadialGradient(W/2,H*.44,Math.min(W,H)*.34,W/2,H*.44,Math.hypot(W,H)*.57)
  shade.addColorStop(0,'#00246600');shade.addColorStop(1,'#001d5c40');g.fillStyle=shade;g.fillRect(0,0,W,H)
  g.restore()
 }
 return {cpu,resize,emit(pos,amount=3,power=1){
    for(let i=0;i<amount;i++)plumes.push({t:t+i*.064,v:pos.clone().add(new V(Math.random()*.15-.075,0,Math.random()*.1)),s:(.69+Math.random()*.63)*power,r:.022+Math.random()*.07})
   },spark(at){
    let p=at.clone().project(camera)
    for(let i=0;i<11;i++)stars.push({x:p.z<1?.5+.5*p.x:.5,y:p.z<1?.5-.5*p.y:.5,a:i*2.4,v:.04+Math.random()*.16,t:t+Math.random()*.13,c:['#ffce17','#fffbd4','#ffff89'][i%3],r:.009+.017*Math.random()})
   },draw(time,inWater,treasures,dt){
    t=time;under=inWater;items=treasures;camera.updateMatrixWorld()
    if(under!==submerged){submerged=under;plumes.length=0;stars.length=0}
    while(plumes.length&&t-plumes[0].t>4)plumes.shift()
    while(stars.length&&t-stars[0].t>1.3)stars.shift()
    if(cpu)renderer.render(scene,camera,t,background,overlay)
    else{clock.value=t;background(brush,w,h);renderer.render(scene,camera);fx.clearRect(0,0,w,h);overlay(fx,w,h)}
    if(dt>.001)avg+=(dt-avg)*.055
    if(++frames>(cpu||mobile?22:50)){frames=0;let target=avg>.041?Math.max(.63,quality-.13):avg<.021?Math.min(1,quality+.08):quality
     if(target!==quality){quality=target;resize()}}
   }}
}
