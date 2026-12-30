import * as THREE from './three.module.js';
import {floorY,pushOut} from './reef.js';

// All decorations are made of coloured geometry. Each rigid part is baked to one draw.
const P=Math.PI, TAU=2*P, H=P/2, {cos,sin}=Math;
const white=0xfff8dd, ink=0x202245, gold=0xe3ab56, lemon=0xf6ce71, blush=0xff7c80;
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.025});
const vec=([x,y,z])=>new THREE.Vector3(x,y,z);
const colorCache=new Map();
function rgb(c){
 if(!colorCache.has(c)) colorCache.set(c,new THREE.Color(c));
 return colorCache.get(c);
}
const batch=()=>({p:[],n:[],c:[],i:[]});
function bake(b){
 const geo=new THREE.BufferGeometry();
 for(const [name,v] of [['position',b.p],['normal',b.n],['color',b.c]])
  geo.setAttribute(name,new THREE.Float32BufferAttribute(v,3));
 geo.setIndex(b.i);
 return geo;
}
function stamp(b,g,c,x=0,y=0,z=0,rot=null){
 if(rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
 let first=b.p.length/3, a=g.attributes, p=a.position.array, n=a.normal.array, colors=a.color?.array, m=rgb(c);
 for(let j=0;j<p.length;j+=3){
  b.p.push(x+p[j],y+p[j+1],z+p[j+2]); b.n.push(n[j],n[j+1],n[j+2]);
  if(colors) b.c.push(colors[j],colors[j+1],colors[j+2]); else b.c.push(m.r,m.g,m.b);
 }
 if(g.index){for(let j of g.index.array) b.i.push(first+j)}
 else {for(let j=0;j<p.length/3;j++) b.i.push(first+j)}
}
function orb(b,c,x,y,z,w,h=w,d=w,r=null,a=12,k=8){
 stamp(b,new THREE.SphereGeometry(1,a,k).scale(w,h,d),c,x,y,z,r);
}
function dot(b,c,x,y,z,r){orb(b,c,x,y,z,r,r,r,null,8,5)}
function cyl(b,c,x,y,z,r,h,rot=null,r2=r,n=18){
 stamp(b,new THREE.CylinderGeometry(r,r2,h,n),c,x,y,z,rot);
}
function ring(b,c,x,y,z,r,t,rot=null,segments=22){
 stamp(b,new THREE.TorusGeometry(r,t,6,segments),c,x,y,z,rot);
}
function cord(b,c,points,width,n=10){
 const closed=points.length>4&&points[0].every((v,i)=>v===points[points.length-1][i]);
 const curve=new THREE.CatmullRomCurve3((closed?points.slice(0,-1):points).map(vec),closed);
 stamp(b,new THREE.TubeGeometry(curve,n,width,6),c);
}
function shape(points,round=.22){
 const result=new THREE.Shape(), N=points.length;
 const lerp=(a,b)=>a.map((v,i)=>v+(b[i]-v)*round);
 result.moveTo(...lerp(points[0],points[N-1]));
 for(let i=0;i<N;i++){
  const p=points[i], q=points[(i+1)%N];
  result.quadraticCurveTo(...p,...lerp(p,q)); result.lineTo(...lerp(q,p));
 }
 return result;
}
function badge(b,c,x,y,z,s,thickness=.05,bevel=.012,rot=null){
 const g=new THREE.ExtrudeGeometry(s,{depth:thickness,bevelEnabled:bevel>0,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel,curveSegments:s.smooth?12:3});
 stamp(b,g.translate(0,0,-thickness/2),c,x,y,z,rot);
}
function plate(b,c,x,y,z,w,h,d,r=.02,rot=null){
 const a=w/2,k=h/2,s=new THREE.Shape();
 s.moveTo(a-r,k); s.quadraticCurveTo(a,k,a,k-r); s.lineTo(a,r-k);
 s.quadraticCurveTo(a,-k,a-r,-k); s.lineTo(r-a,-k); s.quadraticCurveTo(-a,-k,-a,r-k);
 s.lineTo(-a,k-r); s.quadraticCurveTo(-a,k,r-a,k); s.closePath();
 badge(b,c,x,y,z,s,d,Math.min(.012,d*.4,r*.5),rot);
}
function star(b,c,x,y,z,r,d=.018,slope=0){
 const pts=Array.from({length:10},(_,i)=>{
  let a=i*P/5+slope, t=r*(i%2?.50:1);
  return [sin(a)*t,cos(a)*t];
 });
 badge(b,c,x,y,z,shape(pts,.16),d,r*.07);
}
function heart(r){
 const s=new THREE.Shape(); s.moveTo(0,.52*r);
 s.bezierCurveTo(-.55*r,1.31*r,-1.92*r,.36*r,0,-r);
 s.bezierCurveTo(1.92*r,.36*r,.55*r,1.31*r,0,.52*r); s.smooth=true; return s;
}
function sparkleEye(b,x,y,z,r){
 orb(b,ink,x,y,z,r,r*1.17,r*.72,null,12,8);
 dot(b,0xffffff,x+.27*r,y+.42*r,z+.6*r,r*.29);
}
function smile(b,x,y,z,w){
 cord(b,ink,[[x-w,y,z],[x,y-w*.55,z],[x+w,y,z]],w*.19,7);
}
function diary(b){
 // Clothbound notebook, pages, gilt corners, star badge, ribbon and clasp.
 plate(b,0x602128,0,0,-.074,.566,.708,.04,.05);
 plate(b,0xffe6ae,.006,0,.003,.534,.67,.118,.043);
 plate(b,0xa84033,0,0,.081,.566,.708,.04,.048);
 plate(b,0x63232a,-.244,0,0,.09,.696,.218,.037);
 plate(b,0xd4a164,.022,.005,.108,.41,.562,.008,.046);
 plate(b,0xa84033,.022,.005,.113,.383,.539,.008,.046);
 star(b,0x5d201c,.014,.028,.125,.178,.017,-.16);
 star(b,gold,.014,.042,.137,.175,.023,-.16);
 star(b,lemon,.014,.046,.151,.137,.012,-.16);
 for(const [x,y] of [[-.125,.18],[.111,-.125],[-.103,-.168]])
  star(b,white,x,y,.13,.036,.007,.08);
 plate(b,0xffbd30,.252,0,.133,.123,.082,.038,.019);
 dot(b,0xffed96,.236,.001,.155,.018);
 for(let d of [-1,1]){
  plate(b,gold,-.248,.266*d,0,.093,.062,.236,.022);
  const c=shape([[.252,.221*d],[.252,.311*d],[.151,.311*d]],.12);
  badge(b,gold,0,0,.103,c,.013,.012);
  dot(b,lemon,.23,.286*d,.124,.012);
 }
 badge(b,0xf72867,.079,-.364,.026,shape([[-.036,.055],[.036,.055],[.036,-.1],[.002,-.067],[-.036,-.1]],.02),.01,.003);
}
function hairclip(b){
 const outline=[[.342,.105,-.044],[.18,.047,-.044],[-.18,-.147,-.044],[-.34,-.03,-.044],[-.28,.136,-.044],[.22,.205,-.044],[.342,.105,-.044]];
 cord(b,0x7a3844,outline,.053,34);
 cord(b,0xe7786b,outline.map(([x,y,z])=>[x,y,z+.028]),.052,34);
 cord(b,0xf4ae8a,[[-.227,-.038,-.012],[-.096,0,.012],[.237,.139,-.014]],.03);
 star(b,0xb06d2e,-.193,-.06,.02,.319,.08,-.2);
 star(b,lemon,-.193,-.043,.08,.297,.05,-.2);
 orb(b,white,-.139,.11,.13,.017,.041,.006,[0,0,.2]);
}
function pen(b){
 cyl(b,0x238995,0,-.03,0,.064,.599);
 cyl(b,0x1081ac,0,-.23,0,.067,.135);
 for(let y of [-.27,-.23,-.19]) ring(b,0x6db5a8,0,y,0,.064,.005,[H,0,0]);
 cyl(b,gold,0,-.348,0,.063,.1,null,.017);
 cyl(b,ink,0,-.406,0,.016,.027,null,.009);
 cyl(b,0x117dac,0,.242,0,.079,.261);
 cyl(b,0x39a9b5,0,.26,0,.08,.191);
 for(let y of [.113,.36]) cyl(b,gold,0,y,0,.085,.025);
 orb(b,0x973231,0,.381,0,.066,.059,.066);
 cord(b,white,[[-.021,.37,.056],[-.021,.32,.101],[-.021,.128,.092]],.017);
 star(b,gold,-.021,.15,.115,.076,.022,.22);
}
function sunglasses(b){
 for(let side of [-1,1]){
  cord(b,0xb51641,[[.326*side,.038,0],[.302*side,.055,-.087],[-.052*side,.061,-.113],[-.167*side,.004,-.114]],.022,12);
  let x=.198*side;
  badge(b,0xe21834,x,0,0,heart(.18),.054,.02,[0,0,.11*side]);
  badge(b,0xff4541,x,.004,.03,heart(.176),.02,.011,[0,0,.11*side]);
  badge(b,0x202459,x,.008,.048,heart(.139),.013,.007,[0,0,.11*side]);
  orb(b,0x79cfff,x-.056,.046,.064,.022,.05,.006,[0,0,-.61]);
  orb(b,white,x+.002,.005,.063,.011,.04,.006,[0,0,-.61]);
  dot(b,gold,side*.37,.073,.042,.017);
 }
 cord(b,0xe21834,[[-.084,.005,.006],[0,.044,.008],[.084,.005,.006]],.025);
}
function purse(b){
 // Pearl handle and scalloped shell.
 for(let k=0;k<=14;k++){
  const a=P*k/14;
  orb(b,white,.238*cos(a),.068+.308*sin(a),-.023,.036,.036,.036,null,11,7);
 }
 const shell=new THREE.Shape();
 shell.moveTo(0,-.342);
 shell.bezierCurveTo(-.18,-.342,-.419,-.105,-.38,.014);
 shell.quadraticCurveTo(-.36,.1,-.28,.095);
 shell.quadraticCurveTo(-.235,.174,-.14,.161);
 shell.quadraticCurveTo(0,.286,.14,.161);
 shell.quadraticCurveTo(.235,.174,.28,.095);
 shell.quadraticCurveTo(.36,.1,.38,.014);
 shell.bezierCurveTo(.419,-.105,.18,-.342,0,-.342);
 badge(b,0x573675,0,0,0,shell,.117,.034);
 for(let d=-2;d<=2;d++){
  const a=-d*.478;
  orb(b,d%2?0x9461a8:0xbc95bb,.115*d, -.077-Math.abs(d)*.036,.061,.118,.278,.081,[0,0,a],14,9);
 }
 for(let d of [-1,1]) dot(b,gold,d*.041,.233,.061,.044);
 star(b,gold,0,-.224,.156,.101,.027,-.13);
 dot(b,white,0,-.224,.18,.034);
}
function bear(b){
 const fur=0xb46e42, alt=0x885030, cream=0xffdc9d;
 orb(b,fur,0,-.142,0,.193,.22,.134);
 orb(b,cream,0,-.162,.082,.141,.15,.078);
 for(let d of [-1,1]){
  orb(b,alt,d*.175,.304,-.012,.094,.093,.07);
  orb(b,0xffb165,d*.175,.304,.024,.062,.066,.061);
  orb(b,fur,d*.202,-.113,0,.09,.15,.087,[0,0,d*.56]);
  orb(b,fur,d*.137,-.282,.088,.123,.126,.112);
  orb(b,cream,d*.137,-.294,.169,.086,.089,.036);
  orb(b,alt,d*.137,-.313,.201,.043,.039,.014);
  for(let k=-1;k<=1;k++) dot(b,alt,d*.137+k*.039,-.262+.011*(k===0),.196,.014);
 }
 orb(b,fur,0,.142,0,.238,.218,.173,null,20,12);
 for(let d of [-1,1]){
  sparkleEye(b,d*.095,.152,.157,.028);
  orb(b,blush,d*.147,.103,.139,.032,.018,.009,[0,d*.56,0]);
  orb(b,0xe3244d,d*.057,-.072,.152,.056,.049,.028,[0,0,d*.4]);
 }
 dot(b,0xff4c57,0,-.075,.174,.037);
 orb(b,cream,0,.074,.164,.1,.078,.045);
 orb(b,0x622932,0,.102,.21,.038,.025,.014);
 smile(b,0,.063,.21,.032);
}
function bow(b){
 for(let d of [-1,1]){
  const loop=[[0,-.075],[.35,-.197],[.37,.185],[.3,.24],[0,.089]].map(([x,y])=>[d*x,y]);
  const ribbon=[[0,.065],[.107,.046],[.294,-.32],[.175,-.272],[.079,-.381]].map(([x,y])=>[d*x,y]);
  badge(b,0xd9133b,0,0,-.073,shape(ribbon,.042),.061,.014);
  badge(b,white,0,0,-.036,shape([[.051,-.158],[.193,-.09],[.217,-.143],[.063,-.211]].map(([x,y])=>[d*x,y]),.02),.006,.003);
  badge(b,0xf32542,0,0,0,shape(loop,.224),.13,.038);
  for(let f of [.14,.27]){
   const h=.07+f*.42;
   badge(b,white,0,0,.103,shape([[f-.033,-h+.006],[f+.029,-h-.011],[f+.035,h+.048],[f-.031,h+.017]].map(([x,y])=>[d*x,y]),.075),.009,.004);
  }
  cord(b,0xb51743,[[.058*d,0,.108],[.148*d,.01,.111],[.224*d,.04,.112]],.012);
 }
 plate(b,0xbd123f,0,0,.076,.141,.19,.103,.052);
 plate(b,0xff3f56,0,.003,.13,.096,.16,.031,.038);
}
function camera(b){
 plate(b,0xcd6320,0,-.007,-.048,.693,.447,.151,.072);
 plate(b,0xffbb1d,0,0,.015,.71,.462,.137,.074);
 plate(b,0xffd537,0,.032,.073,.689,.292,.047,.063);
 plate(b,ink,-.166,.239,0,.183,.071,.128,.024);
 cyl(b,0xf72634,.212,.242,0,.067,.058);
 plate(b,ink,.218,.13,.117,.146,.069,.026,.016);
 plate(b,white,.218,.13,.137,.115,.048,.015,.012);
 for(let [r,c,z] of [[.196,ink,.118],[.173,0xe4f3fc,.147],[.151,ink,.177],[.116,0x61709a,.197],[.098,0x162758,.215]]){
  cyl(b,c,-.04,-.026,z,r,.038,[H,0,0],r,28);
 }
 orb(b,0x2a88d1,-.024,-.062,.236,.064,.043,.01,[0,0,.16]);
 dot(b,white,-.074,.013,.235,.026);
 dot(b,0xffffff,-.026,.022,.239,.01);
 dot(b,0xe13734,-.286,.106,.114,.025);
 for(let i=0;i<3;i++) plate(b,[0xff4841,0x27e896,0x28b7ee][i],.251,-.049-i*.038,.106,.18,.03,.008,.006);
 ring(b,ink,.36,.065,0,.044,.013);
}
function bracelet(b){
 const colors=[0xf73553,0xf67923,0xffc81c,0x4bdd82,0x18d8f8,0x6974fe,0xc164e4,0xff73bc];
 ring(b,gold,0,0,0,.302,.026);
 for(let j=0;j<20;j++){
  const a=j*TAU/20,x=.301*sin(a),y=.301*cos(a);
  if(j===10) continue;
  orb(b,colors[Math.floor(j*8/20)],x,y,0,.057,.057,.057,null,13,8);
  dot(b,white,x-.019,y+.023,.047,.01);
 }
 badge(b,0xe2306b,0,-.312,.013,heart(.11),.06,.014);
 badge(b,0xff6fa4,0,-.304,.054,heart(.083),.01,.008);
 star(b,lemon,0,-.301,.072,.051,.011);
}
function whale(b){
 ring(b,gold,-.057,.288,0,.166,.032);
 ring(b,0xffd966,-.052,.09,0,.069,.024,[0,.86,0],14);
 const blue=0x289def;
 orb(b,blue,-.092,-.128,0,.29,.232,.196,null,34,22);
 orb(b,0xbdfbff,-.113,-.217,0,.243,.15,.171,null,32,20);
 orb(b,blue,.128,-.133,0,.16,.099,.107,[0,0,.37]);
 for(let d of [-1,1]){
  orb(b,blue,.25+.062*d,.029,0,.07,.131,.047,[0,0,-d*.744]);
  orb(b,0x1880d9,.052,-.188,d*.162,.094,.049,.038,[0,0,-.38]);
  sparkleEye(b,-.166,-.089,d*.182,.027);
  orb(b,blush,-.166,-.148,d*.192,.043,.023,.012);
  cord(b,ink,[[-.355,-.162,d*.077],[-.322,-.178,d*.112],[-.28,-.163,d*.149]],.008,7);
 }
 star(b,lemon,.073,-.044,.149,.063,.015,-.31);
}
const items=[diary,hairclip,pen,sunglasses,purse,bear,bow,camera,bracelet,whale], itemCache=[];
export function makeItem(i){
 if(!itemCache[i]){
  const b=batch(); items[i](b); const geo=bake(b);
  if(i===2) geo.rotateZ(-.32);
  geo.center(); geo.computeBoundingBox();
  const sz=geo.boundingBox.getSize(new THREE.Vector3()), f=.82/Math.max(sz.x,sz.y,sz.z);
  itemCache[i]=geo.scale(f,f,f);
 }
 const group=new THREE.Group();
 group.add(new THREE.Mesh(itemCache[i],material));
 return group;
}


// Profiles have a narrow caudal peduncle and a rounded gill cover. The same
// silhouettes and markings are used on the close and distant shoal meshes.
const fishSkin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.065});
const {max,min,sqrt,abs,pow,exp,atan2,hypot}=Math;
const ivory=0xffefcb, sable=0x141d2a;
const varieties=[
 // height, lateral radius, body, fins, fin edges, colour bands along the spine
 [.228,.111,0xf38b21,0xe68c23,0x1b2532,[[-.865,0xde6615],[-.83,sable],[-.718,ivory],[-.686,sable],[-.32,0xfb7515],[-.279,sable],[-.088,ivory],[-.044,sable],[.258,0xf8801d],[.304,sable],[.488,ivory],[.53,sable],[1,0xf78217]]],
 [.306,.095,0xfce350,0xfac23b,0x3e3022,[[-.67,0xd18c26],[-.58,ivory],[-.44,sable],[-.31,ivory],[.412,0xf8cd28],[.567,0xffeda4],[.699,sable],[.748,ivory],[1,0xefaf11]]],
 [.234,.105,0x186ed7,0xf5c534,0x16243c,[[-.78,0x172b43],[-.64,0x1c7194],[1,0x1767de]]],
 [.15,.083,0xeb6540,0xec6930,0xfdbe4f,[[-.8,0xc85145],[-.28,0xee6444],[.42,0xf47441],[1,0xf6964c]]],
 [.151,.082,0x297ea0,0xf5c52e,0xffe680,[[1,0x2884a5]]],
 [.109,.066,0x8db4bf,0x739598,0x304f68,[[1,0x81b3c2]]],
 [.176,.077,0x21818b,0x487aba,0xed9b45,[[1,0x278889]]],
 // Bannerfish, royal gramma, garfish and copperband butterflyfish.
 [.344,.089,0xfff9df,0xffcd28,0xfff6d7,[[-.62,0xffc620],[-.40,ivory],[-.06,sable],[.31,0xfff6df],[.66,sable],[1,ivory]]],
 [.198,.108,0x993ce9,0xffc518,0xfe962e,[[-.20,0xffc514],[-.09,0xff8a26],[.18,0xd547c6],[.66,0x932ad9],[1,0x8435e6]]],
 [.072,.053,0x68dccc,0x24869e,0x89e2d6,[[1,0x8cddcf]]],
 [.297,.099,0xfff8d2,0xfca137,ivory,[[-.76,0xf1811a],[-.49,ivory],[-.21,0xeb660f],[.06,ivory],[.29,0xf28a13],[.52,ivory],[.72,0xe8780c],[1,ivory]]]
];
const fishCache=[];
const span=u=>pow(max(0,1-u*u),.58)*(1+.26*u)+.118*exp(-((u+.985)**2)/.006);
const ridge=u=>.017*(1-u*u)-.015*max(0,u)**3;
const flanks=(x,y,i)=>{
 const [h,d]=varieties[i],u=(x-.11)/.58;
 return d*sqrt(max(0,span(u)**2-((y-ridge(u))/h)**2));
};
function fishProfile(b,species,simple){
 const [h,d,,,,bands]=varieties[species], N=simple?8:species===2?38:28;
 let lo=-1;
 for(const [hi,col] of bands){
  const n=Math.ceil((Math.asin(hi)-Math.asin(lo))*(simple?2.45:species===2?15:9));
  const first=b.p.length/3;
  for(let i=0;i<=n;i++)for(let j=0;j<N;j++){
   const a=j*TAU/N, v=cos(a), w=sin(a);
   let u=sin(Math.asin(lo)+(Math.asin(hi)-Math.asin(lo))*i/n);
   u+=((species===7?.23:species===1||species===10?-.113:.089)*v+.044*sin(v*4+species)+.038*v*v*cos(u*9))*(1-u*u);
   const r=span(u),deriv=(span(u+.0002)-span(u-.0002))/.0004;
   const dr=(ridge(u+.0002)-ridge(u-.0002))/.0004;
   b.p.push(.11+.58*u,ridge(u)+h*r*v,d*r*w);
   const nx=-(deriv+v*dr/h)/.58,ny=v/h,nz=w/d,m=1/hypot(nx,ny,nz);
   b.n.push(nx*m,ny*m,nz*m);
   let pigment=col;
   if(species===2){
    // Blue tang's palette-shaped line, continuing to the tail.
    if(v>.90||v<-.957||((u<.55&&v>.25-.25*u-.65*u*u&&v<.605-.15*u-.48*u*u)
        ||((u+.158)**2*2+(v+.072)**2<.23))&&((u+.13)**2*2+(v-.012)**2>.06))pigment=0x11223a;
    else if(v<-.5)pigment=0x3e9bdb;
   }
   if(species===1 && u<.44 && u>-.24 && v<.97 && sin(52*u+13*v)>0) pigment=0xeeba26;
   if(species===3) pigment=v>.42?0xc93757:v<-.12?0xffaf55:0xfe6428;
   if(species===4) pigment=v>.48?0x185577:v>.12?0x35a5ba:v>-.06?0xf9cb44:v>-.22?0xbcdddf:0x78bfc9;
   if(species===5) pigment=v>.56?0x1b4e66:v>.04?0x578893:v>-.1?0x425e71:v>-.42?0xe5ebdc:0xbfcfd4;
   if(species===6) pigment=sin(21*v+2*sin(4*u))>.24?(u>.25?0xff9358:0x6ac4a3):v>.52?0x0d6775:0x186087;
   if(species===7&&v>.66&&u<-.39)pigment=0xffc924;
   if(species===8&&u>-.15)pigment=v<-.4?0xf768b9:v>.56?0x5f23cc:pigment;
   if(species===9)pigment=v>.45?0x1e6e75:v>.1?0x37c7b9:v>-.12?0x3f79b1:0xd9fbf4;
   if(species===10&&v<-.84)pigment=0xffcb53;
   const p=rgb(pigment),f=.95-.32*max(0,v)-.12*v*v+.029*sin(i*7.2+j*13);
   const pearl=(species===0?.1:species===1?.13:.49)*max(0,-v)**4;
   b.c.push(p.r*f+pearl*.7,p.g*f+pearl*.81,p.b*f+pearl*.86);
   if(i<n){
    let idx=first+i*N+j,right=first+i*N+(j+1)%N;
    b.i.push(idx,right,idx+N,right,right+N,idx+N);
   }
  }
  lo=hi;
 }
}
// Nearly transparent-looking membranes with fine rays and a pigmented margin.
// A pair of surfaces gives each side its own normals even on the CPU renderer.
function membrane(b,profile,col,trim,simple=false){
 const n=simple?5:18, layers=simple?[0,1]:[0,.62,.86,1];
 for(const sign of [-1,1]){
  const off=b.p.length/3;
  for(let j=0;j<=n;j++){
   const u=j/n,[a,c,x,y]=profile(u);
   for(let k=0;k<layers.length;k++){
    const t=layers[k],z=sign*((1-t)*.011+.002);
    const tone=rgb(!simple&&k===3?trim:col),value=(j%2?.91:1.04)*(.79+.23*t);
    b.p.push(a+(x-a)*t,c+(y-c)*t,z); b.n.push(.02,.07,sign);
    b.c.push(tone.r*value,tone.g*value,tone.b*value);
    if(k&&j){
     const q=off+j*layers.length+k,p=q-layers.length;
     const cross=(b.p[p*3]-b.p[(p-1)*3])*(b.p[q*3+1]-b.p[p*3+1])-(b.p[p*3+1]-b.p[(p-1)*3+1])*(b.p[q*3]-b.p[p*3]);
     if(cross*sign>0)b.i.push(p-1,p,q,p-1,q,q-1);
     else b.i.push(p-1,q,p,p-1,q-1,q);
    }
   }
  }
 }
}
function fishParts(i,simple=false){
 const key=i+varieties.length*Number(simple);
 if(fishCache[key])return fishCache[key];
 const [h,d,base,fin,trim]=varieties[i],b=batch(),tail=batch(),side=batch();
 fishProfile(b,i,simple);
 const fork=[.057,.091,.152,.203,.228,.255,.111,.072,.036,.248,.055][i],depth=i===9?.114:i===1?.192:i===0?.161:i===5?.15:.189;
 membrane(tail,t=>{
  const v=2*t-1;
  return [.019,-v*.033,-.354+fork*(1-v*v)+.048*v**10,-v*depth*(1.12-.12*v**8)];
 },fin,trim,simple);
 const dorsal=i===2?0x215fd0:i===4?0x348b98:i===7?ivory:i===8?0x8624d4:fin;
 // The narrow trailing streamer is rooted in the extended fourth dorsal spine.
 if(i===7){
  membrane(b,t=>[.29-.12*t,.245+.04*t,.246-.817*t*t,.30+.47*t+.095*sin(P*t)],ivory,0xfbffff,simple);
  membrane(b,t=>[-.21+.53*t,.21,-.37+.66*t,.32+.148*t+.052*sin(P*t)],sable,ivory,simple);
 }
 if(i===9||i===10){
  const needle=i===9;
  for(let side of [-1,1]){
   const y=needle?.012*side:-.061+.018*side;
   const x=needle?.843:.68;
   orb(b,needle?(side<0?0xcde3cc:0x288e8b):ivory,x,y,0,needle?.295:.135,needle?.012:.031,needle?.013:.034,null,7,3);
  }
  if(!needle)for(const dir of [-1,1]){
   const x=-.19,y=.14,z=flanks(x,y,i);
   for(const [rad,c,off] of [[.078,ivory,.012],[.057,sable,.016]])
    stamp(b,new THREE.CircleGeometry(rad,9),c,x,y,dir*(z+off),[-.25*dir,dir>0?-.13:P+.13,0]);
  }
 }
 for(let dir of [-1,1]){
  const anal=dir<0;
  membrane(b,t=>{
   const x=-.32+(i===9?.312:anal?.454:i===5?.57:.665)*t,u=(x-.11)/.58;
   const y=ridge(u)+dir*h*span(u);
   const depth=(i===7?(anal?.147:.118):i===9?.062:anal?.071:i===1?.137:i===2?.094:.089)*(i===5?.65:1);
   const bony=sin(P*t)**.54;
   return [x,y-dir*.042,x-(anal?.092:.113)*bony,y+dir*(depth*bony-.016+(!simple&&dir>0?.006*cos(t*16*P):0))];
  },dorsal,trim,simple);
 }
 membrane(side,t=>[0,.019-.079*t,-.178-.104*sin(t*P),-.025-.126*t],i===2?0xddb03e:fin,i===2?0x303646:trim,simple);
 const eyeX=i===1?.491:.493,eyeY=.018+h*.218,eyeZ=flanks(eyeX,eyeY,i);
 for(const dir of [-1,1]){
  if(simple){
   // An inset disc follows each flank. A sphere here would account for
   // almost a quarter of the triangles of a small silvery fish.
   const angle=[0,dir>0?.23:P-.23,0];
   if(i>=7)stamp(b,new THREE.CircleGeometry(i===9?.027:.041,8),0xffcf5a,eyeX,eyeY,
         dir*(eyeZ+.009),angle);
   stamp(b,new THREE.CircleGeometry(i===9?.021:.032,8),0x111f2a,eyeX,eyeY,
         dir*(eyeZ+.012),angle);
   continue;
  }
  const r=i===5?.024:.032;
  const ang=[0,dir*.41,0];
  orb(b,0x182637,eyeX,eyeY,dir*eyeZ,r*1.14,r*1.16,r*.53,ang,12,7);
  orb(b,i===2?0x76958e:0xd5993e,eyeX+.004,eyeY,dir*(eyeZ+.007),r,r,r*.44,ang,12,6);
  orb(b,0x0d1826,eyeX+.006,eyeY,dir*(eyeZ+.012),r*.78,r*.78,r*.475,ang,12,7);
  dot(b,0xfffffb,eyeX+.012,eyeY+.009,dir*(eyeZ+.025),.006);
  const gill=[];
  for(let k=0;k<8;k++){
   const u=k/7, x=.364-.047*sin(u*P), y=h*(.51-1.11*u);
   gill.push([x,y,dir*(flanks(x,y,i)+.001)]);
  }
  cord(b,i===0?0x903f27:i===2?0x123471:0x6a563d,gill,.0041,8);
  const line=[];
  for(let k=0;k<=7;k++){
   let x=.605+.085*k/7,y=ridge((x-.11)/.58)-.014+.014*k/7;
   line.push([x,y,dir*(flanks(x,y,i)+.001)]);
  }
  cord(b,0x5b3931,line,.0045,7);
  if(i===1){
   const x=-.227,y=.156,z=flanks(x,y,i);
   orb(b,ivory,x,y,dir*z,.068,.071,.009,[0,-.21*dir,0]);
   orb(b,sable,x,y,dir*(z+.006),.057,.058,.011,[0,-.21*dir,0]);
  }
 }
 return fishCache[key]=[bake(b),bake(tail),bake(side)];
}
export function makeFish(i){
 i=i%varieties.length;
 const g=new THREE.Group(), [body,tail,side]=fishParts(i);
 const trunk=new THREE.Mesh(body,fishSkin),fins=[new THREE.Mesh(side,fishSkin),new THREE.Mesh(side,fishSkin)];
 const flap=new THREE.Mesh(tail,fishSkin);
 g.add(trunk,flap,...fins);
 const startX=.238,startY=-.017, startZ=flanks(startX,startY,i)*.96;
 g.userData.animate=t=>{
  const v=t*(7.2+i*.29)+i*.8+.42*sin(t*2.7),burst=.62+.34*cos(t*2.31+i);
  const bend=.117*sin(v-.72)*burst;
  trunk.rotation.y=bend;trunk.position.set(.49*(1-cos(bend)),0,.49*sin(bend));
  flap.position.set(.49-.938*cos(bend),0,.938*sin(bend));
  flap.rotation.y=bend+.601*sin(v-1.64)*burst;
  for(let k=0;k<2;k++){
   const dir=k===0?1:-1,z=dir*startZ;
   fins[k].position.set(.49+(startX-.49)*cos(bend)+z*sin(bend),startY,(.49-startX)*sin(bend)+z*cos(bend));
   fins[k].rotation.set(.217*dir*cos(v*.51),bend+dir*(.59+.42*sin(v*.52)),.179*cos(v*.49),'YXZ');
  }
 };
 g.userData.animate(0);
 return g;
}

function carapace(b){
 orb(b,0xb29b60,0,.029,0,.734,.302,.534,null,26,14);
 orb(b,0xd3c58c,.006,-.029,0,.758,.165,.567,null,24,10);
 // Raised scutes whose curved seams follow the domed shell.
 function cap(x,z,gain=1){
  const y=Math.sqrt(Math.max(0,1-x*x-z*z));
  return [.749*x*gain,.029+.318*y*gain,.554*z*gain];
 }
 function tile(verts,c){
  const n=verts.length, x=verts.reduce((s,p)=>s+p[0],0)/n,z=verts.reduce((s,p)=>s+p[1],0)/n;
  const first=b.p.length/3, base=rgb(c);
  function vertex(u,v,k,light){
   const [X,Y,Z]=cap(u,v,k);
   const nx=X/.56,ny=(Y-.029)/.101,nz=Z/.307,m=1/Math.hypot(nx,ny,nz);
   b.p.push(X,Y,Z);b.n.push(nx*m,ny*m,nz*m);b.c.push(base.r*light,base.g*light,base.b*light);
  }
  vertex(x,z,1.043,1.26);
  for(const [u,v] of verts)vertex(.93*u+.07*x,.93*v+.07*z,1.022,.81);
  for(const [u,v] of verts)vertex(.976*u+.024*x,.976*v+.024*z,.959,.41);
  for(let j=0;j<n;j++){
   const a=first+j+1, q=first+(j+1)%n+1;
   b.i.push(first,a,q,a,q+n,q,a,a+n,q+n);
  }
 }
 const palette=[0x697740,0x645d39,0x77793c,0x746834,0x7d7e47];
 for(let j=0;j<20;j++){
  const p=[];
  for(const [r,d] of [[.82,0],[.82,.5],[.82,1],[.994,1],[.994,.5],[.994,0]]){
   const angle=TAU*(j+d)/20;
   p.push([cos(angle)*r,sin(angle)*r]);
  }
  tile(p,palette[j%5]);
 }
 for(let j=0;j<5;j++){
  const x=(j-2)*.32,r=.255-.021*(j-2)**2;
  tile([[x-.181,0],[x-.121,r],[x+.121,r],[x+.181,0],[x+.121,-r],[x-.121,-r]],palette[(j+1)%5]);
 }
 for(const s of [-1,1]){
  for(let j=0;j<6;j++){
   const a=j*P/6,p=[];
   for(let [r,d] of [[.32,0],[.32,1],[.83,1],[.83,.5],[.83,0]]){
    const u=a+d*P/6;
    p.push([cos(u)*(r===.32?.75:r),s*max(.12,sin(u)*r)]);
   }
   tile(s===1?p:p.reverse(),palette[j%5]);
  }
 }
}
let turtleCache;
function turtleParts(){
 if(turtleCache)return turtleCache;
 const body=batch(),flipper=batch(),skin=0x94a976,dark=0x505c39;
 carapace(body);
 orb(body,skin,.699,-.059,0,.248,.111,.108);
 orb(body,skin,.908,.006,0,.193,.145,.143,null,15,9);
 orb(body,0xe4cf94,.956,-.061,0,.158,.096,.117);
 orb(body,dark,.936,.14,0,.062,.015,.05);
 orb(body,skin,-.725,-.066,0,.156,.051,.056,[0,0,.18]);
 for(const d of [-1,1]){
  for(let i=0;i<3;i++)for(let j=0;j<4;j++){
   const x=.784+.052*j,a=.39+.46*i,k=sqrt(max(0,1-((x-.908)/.193)**2));
   orb(body,dark,x,.006+.145*k*cos(a),.143*k*sin(a)*d,.026,.008,.027,[d*a,0,.23],6,4);
  }
  orb(body,0x6a612d,1.004,.04,.109*d,.037,.039,.025);
  orb(body,0x121c1d,1.012,.041,.117*d,.03,.032,.024);
  dot(body,0xd1e7d8,1.02,.051,.137*d,.006);
  dot(body,dark,1.092,.014,.038*d,.009);
  cord(body,0x594a35,[[1.02,-.042,d*.108],[1.095,-.051,d*.052],[1.112,-.071,0]],.004,7);
  orb(body,skin,-.588,-.076,d*.361,.25,.048,.133,[0,d*.678,.19]);
  for(let i=0;i<3;i++)orb(body,dark,-.639-i*.052,-.044-i*.017,d*(.401+i*.04),.026,.012,.021,null,7,5);
 }
 const fin=shape([[.056,-.086],[.17,.169],[.11,.454],[-.23,.857],[-.375,.95],[-.357,.778],[-.202,.411],[-.136,-.036]],.305);
 badge(flipper,skin,0,0,0,fin,.026,.029,[H,0,0]);
 for(let j=0;j<16;j++){
  const z=j*.045+.125,x=.052-.52*z**1.68+.047*cos(j*P);
  orb(flipper,dark,x,.04,z,.044,.008,.049,null,7,4);
 }
 return turtleCache=[bake(body),bake(flipper)];
}
function turtle(){
 const g=new THREE.Group(), [b,f]=turtleParts();
 g.add(new THREE.Mesh(b,fishSkin));
 const port=new THREE.Mesh(f,fishSkin),starboard=new THREE.Mesh(f,fishSkin);
 port.position.set(.428,-.078,.351);starboard.position.set(.428,-.078,-.351);
 starboard.scale.z=-1;
 g.add(port,starboard);
 g.userData.animate=t=>{
  const u=t*2.15+.51*sin(t*.916),glide=.72+.27*sin(t*.75);
  port.rotation.set(-.614*sin(u)*glide-.12,.287*cos(u)-.095,-.275*sin(u+.74));
  starboard.rotation.set(-port.rotation.x,-port.rotation.y+.04*sin(u),port.rotation.z);
 };
 return g;
}

// Flexible spotted eagle ray. Bend the wing surface and its normals along the span.
function eagleRay(){
 const b=batch(), g=new THREE.Group(), upper=0x20435a, low=0xc0e2e4;
 const width=1.64, M=30,N=14;
 for(let j=0;j<=M;j++){
  const v=2*j/M-1, s=Math.abs(v), half=.674*(1-s**1.12);
  for(let i=0;i<=N;i++){
   const theta=i*TAU/N, x=half*cos(theta)-.334*s*s+.081, y=(1-s)*(.146+.058*cos(theta))*sin(theta);
   const c=rgb(i<=N/2?upper:low);
   b.p.push(x,y,v*width);b.c.push(c.r,c.g,c.b);
   if(j<M&&i<N){
    const a=j*(N+1)+i,l=a+N+1;
    b.i.push(a,a+1,l,l,a+1,l+1);
   }
  }
 }
 const wing=new THREE.BufferGeometry();
 wing.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));
 wing.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));wing.setIndex(b.i);wing.computeVertexNormals();
 const marks=batch();
 stamp(marks,wing,upper);
 const core=batch();
 for(let side of [-1,1]){
  orb(core,upper,.508,.095,.266*side,.117,.066,.059);
  orb(core,ink,.551,.123,.307*side,.034,.035,.027);
  dot(core,white,.56,.136,.328*side,.008);
  cord(core,upper,[[.547,.032,.317*side],[.738,.007,.302*side],[.907,.066,.235*side]],.054);
  for(let k=0;k<32;k++){
   const s=.049+.809*((k*.382)%1), a=.51+k%6*.36;
   const x=.674*(1-s**1.12)*cos(a)-.334*s*s+.081,y=(1-s)*(.146+.058*cos(a))*sin(a);
   orb(marks,0xb0d0d0,x,y,s*side*width,.021,.007,.022,null,5,3);
  }
 }
 cord(core,0x24446b,[[-.388,0,0],[-.841,-.041,0],[-1.408,.022,0],[-1.975,.167,0]],.018,22);
 const flexible=bake(marks), p=flexible.attributes.position, n=flexible.attributes.normal;
 p.setUsage(THREE.DynamicDrawUsage);n.setUsage(THREE.DynamicDrawUsage);
 g.add(new THREE.Mesh(flexible,material),new THREE.Mesh(bake(core),material));

 const factors=[];
 for(let j=0;j<p.count;j++){
  const z=marks.p[3*j+2],u=Math.max(0,(Math.abs(z)-.314)/(width-.314));
  const c=u*1.2+marks.p[3*j]*1.7;
  factors.push([u*u*.611,cos(c),sin(c),Math.sign(z)*u*.87]);
 }
 g.userData.animate=t=>{
  const swim=t*1.72+.35*sin(t*.41),cs=cos(swim),sn=sin(swim);
  for(let j=0;j<p.count;j++){
   const [weight,c,s,d]=factors[j], wave=sn*c-cs*s;
   p.array[3*j+1]=marks.p[3*j+1]+wave*weight;
   const y=marks.n[3*j+1], z=marks.n[3*j+2], slope=wave*d, norm=1/Math.sqrt(1+slope*slope);
   n.array[3*j+1]=(y+slope*z)*norm;
   n.array[3*j+2]=(z-slope*y)*norm;
  }
  p.needsUpdate=n.needsUpdate=true;
 };
 return g;
}



// Broad-headed whale sharks patrol the offshore drop-offs. Spots, gill slits,
// caudal peduncle and both lobes of the tail share a travelling body wave.
let sharkCache;
function whaleSkin(){
 if(sharkCache)return sharkCache;
 const b=batch(),N=28,upper=0x345869,belly=0xd4e1d7,spot=0xbdcebf;
 const spine=[
  [-1.97,.03,.02],[-1.85,.108,.073],[-1.51,.123,.119],[-1.24,.177,.161],
  [-.91,.236,.195],[-.61,.251,.248],[-.28,.302,.277],[.1,.358,.322],
  [.43,.393,.365],[.72,.414,.404],[1.1,.398,.446],[1.44,.375,.472],
  [1.73,.326,.474],[1.97,.249,.463],[2.12,.173,.402],[2.197,.109,.307],
  [2.242,.046,.183],[2.25,.006,.003]
 ];
 for(let j=0;j<spine.length;j++){
  const [x,h,d]=spine[j],prev=spine[max(0,j-1)],next=spine[min(j+1,spine.length-1)];
  for(let k=0;k<N;k++){
   const a=k*TAU/N,v=cos(a),w=sin(a),z=w*d,y=h*v;
   b.p.push(x,y,z);
   const p=rgb(v<-.28?belly:v<-.19?0x8db0b4:upper),f=.93+.16*sin(j*3.1)+.138*cos(k*8);
   b.c.push(p.r*f,p.g*f,p.b*f);
   const slope=-((next[1]-prev[1])*v*v+(next[2]-prev[2])*w*w)/(next[0]-prev[0]);
   const nx=slope,ny=v,nz=w*h/d,m=1/hypot(nx,ny,nz);
   b.n.push(nx*m,ny*m,nz*m);
   if(j===0)continue;
   const q=j*N+k,r=j*N+(k+1)%N;
   b.i.push(q-N,r-N,q,r-N,r,q);
  }
 }
 for(const s of [-1,1]){
  for(let j=2;j<15;j++){
   const [x,h,d]=spine[j],n=3+Math.floor(h*12);
   for(let i=0;i<n;i++){
    const a=1.74*(i+.33)/n+.057*sin(i*1.78+j*2.7),v=cos(a),w=sin(a);
    const r=.014+.01*cos(i*27+j*12)**2;
    orb(b,spot,x+.045*cos(3*j+i*1.1),h*v,d*w*s,r,.008,r,[s*a,0,0],5,3);
   }
  }
  const fin=shape([[.92,.17],[.808,.58],[.124,1.35],[-.058,1.46],[.127,1.04],[.124,.51],[-.036,.25]],.22);
  badge(b,upper,0,-.071,0,fin,.038,.024,[H*s,0,0]);
  const pelvic=shape([[-.44,.092],[-.61,.32],[-.93,.464],[-.84,.182]],.26);
  badge(b,upper,0,-.12,0,pelvic,.026,.018,[H*s,0,0]);
  for(let k=0;k<5;k++){
   const x=1.011+.083*k,d=.444+.005*k;
   cord(b,0x172b32,[[x,.125,s*(d-.027)],[x-.027,-.013,s*(d+.009)],[x+.016,-.163,s*(d-.029)]],.008,6);
  }
  orb(b,0x132b33,1.903,.031,.467*s,.036,.032,.018);
  dot(b,0xc0e7e4,1.919,.041,.481*s,.006);
 }
 cord(b,0x18333a,[[1.993,-.061,-.447],[2.165,-.067,-.31],[2.248,-.071,0],[2.165,-.067,.31],[1.993,-.061,.447]],.017,18);
 for(const points of [
  [[-.24,.225],[.397,.292],[.062,.682],[-.216,.80],[-.164,.499]],
  [[-1.42,.09],[-.996,.135],[-1.14,.263],[-1.342,.305]],
  [[-1.677,.036],[-2.093,.611],[-2.439,.883],[-2.183,.173],[-2.22,-.056],[-2.475,-.614],[-2.076,-.407],[-1.7,-.071]]
 ])badge(b,upper,0,0,0,shape(points,.175),.046,.026);
 const g=bake(b);
 return sharkCache=g;
}
function whaleShark(){
 const src=whaleSkin(),g=src.clone(),p=g.attributes.position,n=g.attributes.normal;
 p.setUsage(THREE.DynamicDrawUsage);n.setUsage(THREE.DynamicDrawUsage);
 const fish=new THREE.Mesh(g,fishSkin),rest=src.attributes.position.array,normals=src.attributes.normal.array;
 const factors=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){
  const x=rest[i*3],k=(x>.65?.071:.174)*(x-.65),a=2.06*x;
  factors.set([k*k*1.67,cos(a),sin(a),k*.52],4*i);
 }
 fish.userData.animate=t=>{
  const u=t*2.6+.34*sin(t*.71),s=sin(u),c=cos(u);
  for(let i=0,j=0,k=0;i<p.count;i++,j+=3,k+=4){
   const f=factors[k],wave=s*factors[k+1]+c*factors[k+2],z=rest[j+2];
   const slope=factors[k+3]*wave+2.06*f*(c*factors[k+1]-s*factors[k+2]);
   const d=1/sqrt(1+slope*slope);
   p.array[j]=rest[j]-z*slope*d;p.array[j+2]=z*d+f*wave;
   n.array[j]=d*(normals[j]-normals[j+2]*slope);
   n.array[j+2]=d*(normals[j+2]+normals[j]*slope);
  }
  p.needsUpdate=n.needsUpdate=true;
 };
 return fish;
}

// Pulsing bells, luminous radial canals and ribbon-like oral arms. The bell
// tint remains readable in the fallback renderer even without alpha blending.
const jellyTemplates=[];
const bellMat=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.59,roughness:.27,depthWrite:false,emissive:0x155368});
const glowMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.51,emissive:0x25708c});
function medusaParts(pink){
 if(jellyTemplates[pink])return jellyTemplates[pink];
 const b=batch(),arms=batch(),M=9,N=32,petal=pink?0xff9689:0x8ce8fc,flare=pink?0xffcfad:0xb8f7fd;
 for(let j=0;j<=M;j++){
  const a=j/M*H*1.036,r=.372*sin(a);
  for(let k=0;k<N;k++){
   const u=k*TAU/N,edge=(j/M)**5,rad=r+.017*edge*cos(u*8);
   b.p.push(rad*cos(u),.296*cos(a)+.025*edge*sin(u*8),rad*sin(u));
   b.n.push(cos(u)*sin(a),cos(a),sin(u)*sin(a));
   const c=rgb(k%4===0||j===M?flare:petal),f=.66+.25*sin(2*a)+.17*edge;
   b.c.push(c.r*f,c.g*f,c.b*f);
   if(j){
    const l=j*N+k,v=j*N+(k+1)%N;
    b.i.push(l-N,v-N,l,v-N,v,l);
   }
  }
 }
 for(let i=0;i<8;i++){
  const a=TAU*i/8,r=i%2?.305:.107;
  orb(arms,flare,.1*sin(a),.136,.1*cos(a),.039,.044,.038,null,6,3);
  const pts=[];
  for(let k=0;k<9;k++){
   const u=k/8,v=a+sin(2.35*u+i)*.37,d=r*(1-.38*u)+.014*cos(21*u+i);
   pts.push([d*cos(v)+.149*u*u,.046-u*(.90+sin(a)*.268),d*sin(v)]);
  }
  const line=new THREE.CatmullRomCurve3(pts.map(vec));
  stamp(arms,new THREE.TubeGeometry(line,i%2?10:15,i%2?.006:.026,i%2?3:5),i%2?flare:petal);
 }
 return jellyTemplates[pink]=[bake(b),bake(arms)];
}
function jelly(pink){
 const g=new THREE.Group(),[top,arms]=medusaParts(pink);
 const bell=new THREE.Mesh(top,bellMat),body=arms.clone(),bottom=new THREE.Mesh(body,glowMat);
 g.add(bell,bottom);
 const p=body.attributes.position,rest=arms.attributes.position.array;
 p.setUsage(THREE.DynamicDrawUsage);
 g.userData.animate=t=>{
  const beat=sin(t*3.61),w=1-.13*beat;
  bell.scale.set(w,1+.186*beat,w);
  const wave=sin(t*2.24),cs=cos(t*2.24);
  for(let j=0;j<p.count*3;j+=3){
   const u=max(0,-rest[j+1]),r=1-.131*beat*max(0,1-2*u);
   p.array[j]=rest[j]*r+.104*u*(wave*(1-u)+cs*u);
   p.array[j+2]=rest[j+2]*r+.094*u*(cs*(1-u)-wave*u);
  }
  p.needsUpdate=true;
 };
 return g;
}


// Plan each home range only when the camera first approaches it. Successive
// depth samples rise ahead of steep ledges; a cyclic envelope limits pitch.
// A second pass checks the interpolated track with the actual reef colliders.
const probe=new THREE.Vector3();
function blocked(x,y,z,clearance){
 probe.set(x,y,z);pushOut(probe,clearance);
 return abs(probe.x-x)+abs(probe.y-y)+abs(probe.z-z)>.002;
}
function sample(path,a,out){
 const points=path.track,n=points.length;
 const q=(a/TAU-Math.floor(a/TAU))*n,j=min(n-1,Math.floor(q)),u=q-j;
 const b=points[j],c=points[(j+1)%n],d=points[(j+2)%n],p=points[(j+n-1)%n];
 const w=u*u*(3-2*u),l=.5*(1-u)**2*u,r=-.5*u*u*(1-u);
 out.x=b.x+(c.x-b.x)*w+(c.x-p.x)*l+(d.x-b.x)*r;
 out.y=b.y+(c.y-b.y)*w+(c.y-p.y)*l+(d.y-b.y)*r;
 out.z=b.z+(c.z-b.z)*w+(c.z-p.z)*l+(d.z-b.z)*r;
 const s=6*u*(1-u),v=.5*(3*u*u-4*u+1),f=.5*u*(3*u-2),dir=path.sign;
 const dx=((c.x-b.x)*s+(c.x-p.x)*v+(d.x-b.x)*f)*dir;
 const dy=((c.y-b.y)*s+(c.y-p.y)*v+(d.y-b.y)*f)*dir;
 const dz=((c.z-b.z)*s+(c.z-p.z)*v+(d.z-b.z)*f)*dir;
 out.yaw=atan2(-dz,dx);out.pitch=atan2(dy,hypot(dx,dz));
}
function plan(path){
 const {x,z,depth,aspect,rot,clearance,phase}=path;
 const a=cos(rot),b=sin(rot),edge=clearance+.19;
 const look={};
 for(const extent of [1,.68,.43]){
  const R=path.radius*extent,steps=max(24,Math.ceil(R*6.8)),points=[],delta=R*TAU/steps;
  const ceiling=path.kind===3?-1.57:-1.38;
  let failed=false;
  for(let i=0;i<steps;i++){
   const k=i*TAU/steps,rx=R*(cos(k)+.079*sin(k*2)),rz=R*aspect*(sin(k)+.09*cos(k*3));
   const u=x+rx*a-rz*b,v=z+rx*b+rz*a;
   const bed=floorY(u,v);
   let h=bed;
   for(let j=0;j<8;j++){
    const angle=j*P*.25;
    h=max(h,floorY(u+edge*cos(angle),v+edge*sin(angle)));
   }
   const desired=depth<0?depth:bed*depth;
   let y=max(h+.82*edge+.44,min(ceiling,desired+min(1.02,R*.097)*sin(k*2+phase)));
   while(y<=ceiling&&blocked(u,y,v,edge))y+=.56;
   if(y>ceiling){failed=true;break;}
   points.push({x:u,y,z:v});
  }
  if(failed)continue;
  const grad=delta*aspect*(path.kind===3?.24:.42);
  for(let i=0;i<steps*2;i++){
   const j=i%steps;
   points[j].y=max(points[j].y,points[(j+steps-1)%steps].y-grad);
  }
  for(let i=steps*2-1;i>=0;i--){
   const j=i%steps;
   points[j].y=max(points[j].y,points[(j+1)%steps].y-grad);
  }
  for(let j=0;j<3;j++){
   const smooth=points.map((p,i)=>(points[(i+steps-1)%steps].y+points[(i+1)%steps].y+2*p.y)*.25);
   points.forEach((p,i)=>{p.y=max(p.y,smooth[i])});
  }
  path.track=points;
  for(let i=0;i<steps*2;i++){
   sample(path,i*P/steps,look);
   if(blocked(look.x,look.y,look.z,clearance)){failed=true;break}
  }
  if(!failed){
   path.R=R;path.rate=path.speed*path.sign/R;
   return;
  }
 }
 // If the proposed centre lies inside a cliff, use the neighbouring
 // reef's safe orbit at a different phase and rate.
 if(path.home){
  const home=path.home;
  path.home=null;
  path.x=home.x;path.z=home.z;path.radius=home.radius;
  path.aspect=home.aspect;path.rot=home.rot;path.clearance=home.clearance;
  if(!home.track)plan(home);
  path.track=home.track;
  if(path.track){path.R=home.R;path.rate=path.speed*path.sign/home.R}
  return;
 }
 path.track=false;
}
// Beyond ~15 screen pixels, use a streamlined solid with a forked tail.
// The two narrow sides share rings of four vertices, preserving the species'
// proportions and palette. Caudal motion there is part of the body yaw.
function distantFish(i){
 const [h,d,base,fin,,bands]=varieties[i],b=batch();
 const rings=[[-.468,.16,-.95],[-.176,.74,-.49],[.15,1,.07],[.48,.78,.64],[i===9?1.03:i===10?.8:.69,.01,.98]];
 for(let j=0;j<rings.length;j++){
  const [x,r,u]=rings[j],pigment=bands.find(a=>a[0]>=u)[1];
  for(let k=0;k<4;k++){
   const ny=cos(k*H),nz=sin(k*H);
   const accent=i===4?0x76cec4:i===5?0xc4e2eb:i===9?0xa0e5e3:pigment;
   const c=rgb(k===0?base:accent),f=k===0?.52:k===2?1.24:1;
   b.p.push(x,ny*r*h*(i===9?1.25:1.22),nz*r*d);
   b.n.push(0,ny,nz);b.c.push(c.r*f,c.g*f,c.b*f);
   if(j){
    const l=4*j+k,p=4*j+(k+1)%4;
    b.i.push(l-4,p-4,l,p-4,p,l);
   }
  }
 }
 function triangle(x,y,a,v,c,z,pigment){
  const l=b.p.length/3,ink=rgb(pigment);
  b.p.push(x,y,0,a,v,0,c,z,0);
  for(let k=0;k<3;k++){b.n.push(0,.1,1);b.c.push(ink.r,ink.g,ink.b)}
  b.i.push(l,l+1,l+2,l,l+2,l+1);
 }
 const depth=i===9?.118:.18;
 for(const sign of [-1,1])triangle(-.4,.026*sign,-.77,sign*depth,-.64,0,fin);
 if(i===7)triangle(-.49,.77,.25,.23,-.04,.26,ivory);
 return bake(b);
}
function shoalBatches(scene){
 const pose=new THREE.Object3D(),joint=new THREE.Object3D(),mx=new THREE.Matrix4(),at={};
 const maxFish=512;
 const fishes=varieties.map((_,species)=>{
  const [b,t]=fishParts(species,true);
  function school(geometry){
   const mesh=new THREE.InstancedMesh(geometry,fishSkin,maxFish);
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.frustumCulled=false;mesh.visible=false;
   scene.add(mesh);return mesh;
  }
  const bodies=school(b),tails=school(t),distant=school(distantFish(species));
  bodies.name='Banco '+species;tails.name='Pinne '+species;distant.name='Banco lontano '+species;
  return {count:0,farCount:0,bodies,tails,distant};
 });
 joint.position.x=-.448;
 function draw(path,time,k,fade,eye,frustum){
  const pool=fishes[path.species],size=path.size,phase=path.phase;
  const compact=path.radius<5?.63:1;
  const stretch=path.num>22?1.12:1;
  for(let i=0;i<path.num;i++){
   const u=i*2.399963+phase;
   const f=(i+.5)/path.num-.5,wake=(5.31*f*stretch+.37*sin(2.89*u+time*.65))*compact;
   // A change of direction travels from the leading fish down the shoal.
   // Short bursts of tail beats alternate with a glide through the bend.
   const curve=1.27*time+.69*wake+phase,turn=sin(curve),bank=cos(curve);
   const pulse=sin(time*2.41+u),beat=time*(9.7+.51*cos(u))+.56*pulse+u*2.36;
   const roll=sin(beat),sway=sin(time*.88+u),vertical=cos(.78*time+u*2.32);
   sample(path,k+path.sign*wake/path.R,at);
   const lateral=(.82*sin(u)+.132*sway+.274*turn)*compact;
   const scale=size*(1+.183*cos(2.2*u))*fade;
   let x=at.x+sin(at.yaw)*lateral,z=at.z+cos(at.yaw)*lateral;
   let y=max(floorY(x,z)+.42,at.y+(.49*cos(u+.91)+.157*vertical+.113*bank)*compact);
   // Schools part around the lens. Avoid pushing a fish through a wall
   // when approaching it in a cave or over a narrow ledge.
   let avoid=0;
   const dist=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2;
   if(dist<8.41){
    const dx=x-eye.x,dz=z-eye.z,side=dx*sin(at.yaw)+dz*cos(at.yaw);
    const proximity=1-sqrt(dist)/2.9;
    const escape=(side>0?1:-1)*proximity*proximity;
    const sx=x+1.86*escape*sin(at.yaw),sz=z+1.86*escape*cos(at.yaw);
    const sy=max(floorY(sx,sz)+.42,y);
    if(!blocked(sx,sy,sz,.78*scale)){
     x=sx;z=sz;y=sy;avoid=-.75*escape;
    }else if(dist<.55)continue;
   }
   if(frustum){
    let visible=true;
    for(const plane of frustum.planes){
     const n=plane.normal;
     if(n.x*x+n.y*y+n.z*z+plane.constant< -1.19*scale){visible=false;break}
    }
    if(!visible)continue;
   }
   const far=dist>(size*38)**2;
   pose.position.set(x,y,z);
   const yaw=at.yaw+.067*sway+.057*roll-.15*bank+avoid;
   pose.rotation.set(.091*vertical+.18*turn,yaw,at.pitch+.083*cos(.76*time+u)-.077*turn,'YXZ');
   pose.scale.setScalar(scale);pose.updateMatrix();
   if(far){
    if(pool.farCount<maxFish)pool.distant.setMatrixAt(pool.farCount++,pose.matrix);
    continue;
   }
   if(pool.count>=maxFish)continue;
   const ix=pool.count++;
   pool.bodies.setMatrixAt(ix,pose.matrix);
   joint.rotation.y=(.343+.15*pulse+.088*bank)*sin(beat-1.11);
   joint.updateMatrix();mx.multiplyMatrices(pose.matrix,joint.matrix);
   pool.tails.setMatrixAt(ix,mx);
  }
 }
 function submit(){
  for(const a of fishes){
   for(const mesh of [a.bodies,a.tails,a.distant]){
    mesh.count=mesh===a.distant?a.farCount:a.count;mesh.visible=mesh.count>0;
    if(mesh.visible){
     mesh.instanceMatrix.clearUpdateRanges();
     mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
     mesh.instanceMatrix.needsUpdate=true;
    }
   }
   a.count=a.farCount=0;
  }
 }
 return {draw,submit};
}
export function makeFauna(scene){
 const entries=[],shoals=shoalBatches(scene),at={},start=new THREE.Vector3(0,-3.65,25);
 let state=76411;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 function add(kind,x,z,depth,radius,size,phase=TAU*rnd(),speed=1,rot=TAU*rnd(),aspect=.72,sign=rnd()<.5?1:-1){
  const clearance=kind===0?(radius<5?1.18:1.75):kind===1?1.48*size:kind===2?2.16*size:kind===3?2.73*size:1.32*size;
  const item={kind,x,z,depth,radius,size,phase,speed,rot,aspect,sign,clearance,view:kind===0?41:kind===4?38:kind===3?66:52};
  entries.push(item);
  return item;
 }
 function school(species,count,x,z,depth,radius,size,phase,speed=1.32,rot,aspect,sign){
  const path=add(0,x,z,depth,radius,size,phase,speed,rot,aspect,sign);
  path.species=species;path.num=count;return path;
 }
 // Sheltered first cove. The turtle crosses broadside just beyond the diary.
 school(3,10,-4.75,11.3,-4.55,7.05,.319,1.33,1.16,0,.68,-1);
 school(4,11,6.42,7.42,-3.14,9.72,.358,1.91,1.67,0,.72,1);
 school(1,5,11.2,18.3,-5.24,4.7,.33,2.52,1.03,0,.65,1);
 school(5,17,-2.8,14,-3.3,7,.266,.53,1.47,1.57,.4,-1);
 school(2,7,-18,28,-3.71,8,.377);
 school(6,8,2.6,26.42,-5.78,8.14,.271);
 school(0,5,-27,1,-5,6,.312);
 school(3,8,4.2,20.1,-6.32,2.38,.254,1.71,.78,-.46,.63,1);
 school(4,8,-66,58.4,-26.4,4.6,.33,1.68,1.09,.22,.71,-1);
 school(5,14,-67,58,-20.3,8.3,.334,.68,1.55,1.08,.56,1);
 add(1,-.64,16,-6.09,5.75,.829,1.22,.91,0,.56,1);
 add(2,.4,8,-6.6,8.5,.87,.57,1.31,1.57,.43,1);
 // Additional schools below the arch, along the kelp edge and in the galleries.
 school(4,7,0,-9,-8.32,2.5,.269,.8,.93,.1,.76,1);
 for(const [x,z,y,r] of [[-88,-46,-26.3,.07],[91,-61,-24.95,1.55],[38,95,-23.95,.654]]){
  school(5,12,x,z,y,3.8,.29,1.7,.91,r,.49,1);
  school(6,7,x,z,y-.69,2.53,.243,3.8,.72,r,.6,-1);
  for(let j=0;j<4;j++){
   const d=(j-1.5)*1.32;
   add(4,x+d*cos(r),z+d*sin(r),y+1.7*cos(j*2.17),1.43,.5+.31*rnd(),2*j,.12,r,.52,1);
  }
 }
 // Stagger the reefs, ledges and open-water schools, with shoals at several depths.
 for(let ring=0;ring<7;ring++){
  const radius=26+ring*18.6,n=Math.ceil(radius*TAU/19.2);
  for(let j=0;j<n;j++){
   const a=TAU*(j+rnd()*.54)/n+ring*.5,r=radius+5*(rnd()-.5),x=r*cos(a),z=r*sin(a);
   if(ring===0&&z>7)continue;
   const pick=Math.floor(rnd()*7),s=ring>3&&pick===0?5:pick;
   const size=.225+.188*rnd(),nFish=s===5?13+Math.floor(10*rnd()):5+Math.floor(7*rnd());
   school(s,nFish,x,z,.36+.512*rnd(),6.14+rnd()*5.28,size,undefined,.87+1.14*rnd());
   if(ring>1&&j%3===0)school(5,16,x+4,z+4,-3.38-rnd()*4.55,8.12,.268,undefined,1.98);
  }
 }
 for(const [x,z] of [[-23,-23],[21,-16],[33,23],[-29,36],[-41,-59],[67,-29],[35,-86],[-98,33],[-51,78],[7,84],[77,78],[-114,-7],[101,19],[-5,-125],[-84,102],[65,109],[-108,-64]]){
  add(1,x,z,.38+.34*rnd(),8+8*rnd(),.694+.222*rnd(),undefined,.92+.336*rnd());
 }
 for(const [x,z] of [[17,-27],[-23,38],[42,50],[-38,-54],[19,-67],[-85,1],[83,-13],[28,122],[104,59],[-75,81],[-80,-101],[74,-95],[-118,41]]){
  add(2,x,z,.53+.26*rnd(),11+9*rnd(),.89+.31*rnd(),undefined,1.31+.35*rnd());
 }
 for(const [x,z] of [[-115,14],[97,2],[28,-107],[-35,112]]){
  add(3,x,z,.55,20.61,1.44+.135*rnd(),1.24,1.56,0,.53);
 }
 for(const [x,z] of [[27,-113],[102,2],[-123,19],[-123,-29],[24,131],[-39,-126],[114,52],[-81,101],[78,-104],[53,-60],[-76,-22],[-54,40]]){
  for(let j=0;j<6;j++){
   const u=TAU*j/6,d=1+3.46*rnd();
   add(4,x+cos(u)*d,z+sin(u)*d,.57+.31*rnd(),1.6+.87*rnd(),.44+.58*rnd(),u,.152);
  }
 }
 // Pair each reef shoal with two independently travelling neighbours.
 // Keep the original routes, then distribute the new fish above and below
 // them so the deep channels, kelp and cave entrances remain populated.
 const native=entries.filter(a=>a.kind===0);
 for(const p of native){
  const count=p.num,small=p.radius<5;
  p.num=Math.round(count*1.68);
  const a=TAU*rnd(),spread=small?1.66:3.85+rnd()*3.04;
  for(const layer of [-1,1]){
   const x=p.x+layer*cos(a)*spread,z=p.z+layer*sin(a)*spread;
   const lim=min(1,143/hypot(x,z)),upper=layer>0;
   const types=upper?[2,3,4,5,7,9,9,10]:[0,1,2,3,6,7,8,8,10];
   const s=types[Math.floor(types.length*rnd())];
   const depth=small&&p.depth< -12?p.depth+layer*1.28:upper?.115+.265*rnd():.69+.242*rnd();
   const size=s===9?.332+.12*rnd():s===7||s===10?.33+.11*rnd():.256+.15*rnd();
   const number=Math.round(count*(s===7||s===10?1.22:1.50));
   const neighbour=school(s,number,x*lim,z*lim,depth,p.radius*(.66+.31*rnd()),size,undefined,
          s===9?1.86+rnd():.7+.83*rnd(),p.rot+layer*1.24,.6+.22*rnd(),layer*p.sign);
   neighbour.home=p;
  }
 }
 // The diary remains in a clear lane between two colourful reefs.
 school(7,8,-3.38,20.23,-4.01,2.88,.444,1.31,.84,.29,.66,-1);
 school(8,12,4.7,18.75,-5.34,2.82,.389,1.78,.91,-.37,.64,1);
 school(9,17,1.6,13.7,-2.16,7.39,.428,3.54,1.97,-.12,.6,1);
 school(10,9,-3.62,12.95,-6.49,3.38,.398,.18,.88,.53,.74,1);
 // Fixed pools avoid a scene graph full of distant animals and thousands of
 // redundant matrix updates. All shader materials exist before the first frame.
 const pools=[null,...[turtle,eagleRay,whaleShark,jelly].map((create,j)=>{
  const arr=[];
  for(let i=0;i<[9,7,3,21][j];i++){
   const g=create(i%2);g.visible=false;scene.add(g);arr.push(g);
  }
  return arr;
 })];
 const used=new Int16Array(5);
 const frustum=new THREE.Frustum(),vp=new THREE.Matrix4(),bounds=new THREE.Sphere();
 return (time,camera)=>{
  const eye=camera?.position||camera||start;
  if(camera?.isCamera){
   camera.updateMatrixWorld();
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  used.fill(0);
  for(const path of entries){
   if(path.track===false)continue;
   const dx=eye.x-path.x,dz=eye.z-path.z;
   if(dx*dx+dz*dz>(path.view+path.radius*1.14)**2)continue;
   if(!path.track){plan(path);if(!path.track)continue}
   const {phase,kind,size,view}=path;
   const k=phase+path.rate*(time+.31*sin(.82*time+phase)+.177*cos(.55*time-phase));
   sample(path,k,at);
   const dist=(eye.x-at.x)**2+(eye.y-at.y)**2+(eye.z-at.z)**2;
   if(dist>view*view)continue;
   if(!kind){
    // Bodies and tails are instanced by species, so trim whole offscreen
    // schools before spending time on the per-fish transforms or uploads.
    if(camera?.isCamera){
     bounds.center.set(at.x,at.y,at.z);
     bounds.radius=path.radius<5?4.1:6.14;
     if(!frustum.intersectsSphere(bounds))continue;
    }
    shoals.draw(path,time,k,min(1,(view-sqrt(dist))*.183),eye,camera?.isCamera?frustum:null);continue;
   }
   const g=pools[kind][used[kind]++];
   if(!g)continue;
   const u=time+phase*3.22,pulse=kind===4?.071*sin(u*3.61-.55):.05*sin(u*1.91);
   g.visible=true;g.position.set(at.x,at.y+pulse,at.z);
   if(kind===4)g.rotation.set(.12*sin(u*.59),phase+.11*time,.16*cos(u*.73));
   else g.rotation.set(.086*sin(k*2.35),at.yaw,at.pitch+.027*cos(2.31*u),'YXZ');
   g.scale.setScalar(size);
   g.userData.animate(u);
  }
  shoals.submit();
  for(let j=1;j<=4;j++)for(let n=used[j];n<pools[j].length;n++)pools[j][n].visible=false;
 };
}
