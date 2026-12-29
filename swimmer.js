import * as THREE from './three.module.js';

// All joints are posed in a standing coordinate system. The trunk rotates into
// the swimming position, with a separate counter-rotation at the neck.
const pi=Math.PI, sin=Math.sin, cos=Math.cos, V=THREE.Vector3;
const enamel = new THREE.MeshPhongMaterial({vertexColors:true,shininess:42,specular:0x0d1318});
const glass = new THREE.MeshPhongMaterial({color:0x92fbff,transparent:true,opacity:.106,
    depthWrite:false,specular:0xbaffff,shininess:75,side:THREE.DoubleSide});
const tint = new Map();
function color(c){ if(!tint.has(c))tint.set(c,new THREE.Color(c));return tint.get(c) }
function joint(parent,x=0,y=0,z=0){
  const g=new THREE.Group(); g.position.set(x,y,z); parent.add(g);return g;
}
// Bake all opaque pieces of each rigid moving part into one indexed mesh.
function add(g,c,geo){
  const a=g.bake||(g.bake={p:[],n:[],i:[],c:[]}), h=color(c);
  const k=a.p.length/3, p=geo.attributes.position.array,n=geo.attributes.normal.array;
  for(let i=0;i<p.length;i+=3){
    a.p.push(p[i],p[i+1],p[i+2]); a.n.push(n[i],n[i+1],n[i+2]);a.c.push(h.r,h.g,h.b);
  }
  for(const i of geo.index.array)a.i.push(k+i);
}
function freeze(g) {
  for(const ch of g.children)if(ch.isGroup)freeze(ch);
  if(!g.bake)return;
  const {p,n,i,c}=g.bake; delete g.bake;
  const mesh=new THREE.Mesh(buffer(p,i,n,c),enamel);
  mesh.castShadow=true;g.add(mesh);
}
function buffer(p,i,n,c){
  const geo=new THREE.BufferGeometry();geo.setIndex(i);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  if(n)geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  else geo.computeVertexNormals();
  if(c)geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  return geo;
}
function egg(g,c,x,y,z,w,h,d,r=0,a=0,b=0,s=12){
  const geo=new THREE.SphereGeometry(1,s,Math.max(6,Math.round(s*.64))).scale(w,h,d);
  if(r||a||b)geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a,b,r,'ZXY')));
  geo.translate(x,y,z);add(g,c,geo);
}
function line(g,c,pts,r=.006,n=10,s=6,loop=false){
  const path=new THREE.CatmullRomCurve3(pts.map(p=>new V(...p)),loop);
  add(g,c,new THREE.TubeGeometry(path,n,r,s,loop));
}
// Downward lathe with elliptical rings [height,width,depth,offsetZ].
function form(g,c,R,s=14) {
  const pos=[],idx=[];
  for(let j=0;j<R.length;j++){
    const [y,w,d=w,z=0]=R[j];
    for(let i=0;i<s;i++){
      const a=i*pi*2/s;pos.push(w*sin(a),y,z+d*cos(a));
      if(j){const k=(j-1)*s+i,l=(j-1)*s+(i+1)%s;idx.push(k,k+s,l,l,k+s,l+s)}
    }
  }
  add(g,c,buffer(pos,idx));
}
const navy=0x182b48, dark=0x101b2c, grey=0x738b9b, silver=0xbfd3d8, white=0xfffaeb,
  teal=0x48bfd0, ocean=0x265a78, pink=0xd9385d, rose=0xff806e, darkpink=0x852b4a,
  yellow=0xe6a221, butter=0xffdc83;
const {lerp:m,smoothstep:step}=THREE.MathUtils, sides=[-1,1];
function block(g,c,x,y,z,w,h,d,rot=0){
  add(g,c,new THREE.BoxGeometry(w,h,d).rotateZ(rot).translate(x,y,z));
}
// A tapering swept strand with an oval cross section.
function strand(g,c,points,width,depth,steps=12,sides=6){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new V(...p))),p=[],idx=[];
  const {normals,binormals}=curve.computeFrenetFrames(steps,false);
  for(let j=0;j<=steps;j++){
    const t=j/steps,v=curve.getPointAt(t),k=Math.pow(sin(pi*(.19+.81*t)),.61);
    for(let i=0;i<sides;i++){
      const a=i*pi*2/sides,w=sin(a)*width*k,d=cos(a)*depth*k,
        x=v.clone().addScaledVector(normals[j],w).addScaledVector(binormals[j],d);
      p.push(x.x,x.y,x.z);
      if(j){const l=(j-1)*sides+i,r=(j-1)*sides+(i+1)%sides;idx.push(l,l+sides,r,r,l+sides,r+sides)}
    }
  }
  add(g,c,buffer(p,idx));
}
export function makeSwimmer(adult=false){
  const root=new THREE.Group();
  root.name=adult?'Mamma':'Nuotatrice';
  if(adult)root.scale.setScalar(1.27);
  const skin=adult?0xf6b489:0xf9b184, shadow=adult?0xd88c62:0xd67859,
    hair=adult?0xd3a04d:0x141724, ink=0x151624,
    lock=adult?0xecbe66:0x22273b, silk=adult?0xffdb8b:0x353c52,
    hairShade=adult?0x936030:0x090d1d,
    trim=adult?0xe8a535:pink, bright=adult?0xffce68:rose, deep=adult?0x976138:darkpink,
    stripe=adult?0xe3bc78:0x63c7cc, suit=adult?0x19365c:0x142946;
  const frame=joint(root),body=joint(frame),head=joint(body),mask=joint(head);
  head.name='Testa';mask.name='Maschera';body.name='Muta';
  head.scale.set(...(adult?[.411,.45,.444]:[.478,.53,.52]));
  const eyes=[],brows=[],gazes=[];

  // Separate forehead, cheekbone, jaw and chin profiles. The accessory outlines
  // follow the face surface so that the spectacles remain when the mask is raised.
  const profile=[
    [.334,.003,.001,.038],[.322,.088,.095,.03],[.286,.177,.181,.026],
    [.23,.239,.237,.026],[.162,.272,.261,.025],[.082,.283,.274,.021],
    [.016,.282,.276,.021],[-.051,.28,.282,.017],[-.114,.264,.272,.012],
    [-.172,.237,.249,.001],[-.22,adult?.205:.195,.218,-.024],[-.268,adult?.156:.143,.173,-.053],
    [-.299,.105,.116,-.086],[-.316,.059,.072,-.114],[-.321,.001,.002,-.125]
  ];
  function section(y){
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j];if(y<b[0])continue;
      const t=(a[0]-y)/(a[0]-b[0]);return [m(a[1],b[1],t),m(a[2],b[2],t),m(a[3],b[3],t)];
    }
    return profile.at(-1).slice(1);
  }
  const sq=x=>x*x;
  function facial(x,y){
    const u=Math.abs(x);
    return -.018*Math.exp(-sq((u-.135)/.084)-sq((y+.096)/.06))
      -.022*Math.exp(-sq((u-.106)/.078)-sq((y-.056)/.036))
      -.026*Math.exp(-sq((u-.0)/.096)-sq((y+.18)/.074))
      -.024*Math.exp(-sq(x/.027)-sq((y+.05)/.096));
  }
  function faceZ(x,y){
    const [w,d,z]=section(y);return z-d*Math.sqrt(Math.max(0,1-sq(x/w)))+facial(x,y);
  }
  function faceArc(g,c,x0,x1,y0,y1,dz){
    const p=[],i=[];
    for(let j=0;j<=20;j++){
      const t=j/10-1,x=m(x0,x1,j/20),a=y0(t),b=y1(t);
      p.push(x,a,faceZ(x,a)-dz,x,b,faceZ(x,b)-dz);
      if(j){const k=(j-1)*2;i.push(k,k+2,k+1,k+1,k+2,k+3)}
    }
    add(g,c,buffer(p,i));
  }
  {
    const p=[],i=[],n=40;
    for(let j=0;j<=25;j++){
      const y=m(.334,-.32,j/25),[w,d,z]=section(y);
      for(let k=0;k<n;k++){
        const a=k*2*pi/n,x=w*sin(a);
        p.push(x,y,z+d*cos(a)+(cos(a)<0?facial(x,y):0));
        if(j){const l=(j-1)*n+k,r=(j-1)*n+(k+1)%n;i.push(l,l+n,r,r,l+n,r+n)}
      }
    }
    add(head,skin,buffer(p,i));
    const s=head.bake;
    for(let j=0;j<s.p.length;j+=3){
      const x=Math.abs(s.p[j]),y=s.p[j+1],z=s.p[j+2];
      if(z>0)continue;
      const blush=Math.exp(-sq((x-.152)/.068)-sq((y+.112)/.047));
      const lid=Math.exp(-sq((x-.115)/.076)-sq((y-.025)/.059));
      s.c[j]*=1-.18*lid;s.c[j+1]*=1-.47*blush-.29*lid;s.c[j+2]*=1-.14*blush-.3*lid;
    }
  }

  // Swept hairline and fine combed strands converging at the nape.
  const crown=(a,t)=>{
    const start=-.048-.508*cos(a)+.11*sin(a*2)+.052*sin(a*4);
    const b=m(start,pi/2,t),radius=1+.016*sin(5*a+2*t)*sin(pi*t);
    return [radius*.312*sin(a)*cos(b),.022+.348*sin(b),.046+radius*.332*cos(a)*cos(b)];
  };
  {
    const p=[],i=[],n=44;
    for(let j=0;j<=14;j++)for(let k=0;k<n;k++){
      const a=k*2*pi/n;p.push(...crown(a,1-j/14));
      if(j){const l=(j-1)*n+k,r=(j-1)*n+(k+1)%n;i.push(l,l+n,r,r,l+n,r+n)}
    }
    add(head,hair,buffer(p,i));
    for(let j=0;j<20;j++){
      const a=j*pi/10;
      const pts=[];
      for(let u=0;u<=8;u++)pts.push(crown(a-.21*sin(u*.4),u*.12));
      strand(head,j%3===0?lock:hair,pts,.009,.009,11,5);
    }
    for(const s of sides){
      const shade=adult?0xb87b39:0x191c2c;
      strand(head,hair,[[-.067,.257,-.202],[s*.105,.241,-.224],[s*.206,.158,-.17],[s*.285,.078,-.084],[s*.277,-.016,.12],[s*.152,-.071,.277]],.038,.052,19,8);
      strand(head,lock,[[-.041,.283,-.19],[s*.102,.252,-.236],[s*.21,.169,-.186],[s*.283,.104,-.098],[s*.299,.016,.105]],.013,.018,16);
      strand(head,shade,[[s*.212,.164,-.169],[s*.277,.073,-.112],[s*.273,-.036,-.1],[s*.259,-.116,-.069]],.019,.015,11);
      strand(head,silk,[[s*.021,.294,-.186],[s*.085,.284,-.204],[s*.172,.231,-.202],[s*.232,.18,-.171]],.004,.005,11);
      if(!adult)strand(head,hair,[[-.087,.266,-.198],[-.048,.218,-.246],[s*.047,.178,-.24],[s*.107,.158,-.235]],.033,.021,12);
    }
  }
  for(const s of sides){
    egg(head,skin,s*.269,-.061,.014,.042,.076,.045,s*.173);
    egg(head,shadow,s*.289,-.059,-.015,.016,.043,.012);
    const cx=.109*s;
    if(!adult){
      for(let j=0;j<5;j++){
        const x=s*(.084+j*.022),y=-.12+.011*sin(8*j);
        egg(head,0xc27455,x,y,faceZ(x,y)-.003,.0038,.0038,.0038,0,0,0,8);
      }
    }
    const eye=joint(head,cx,-.008,-.25),gaze=joint(eye),brow=joint(head,cx,.064,-.262);
    eyes.push(eye);gazes.push(gaze);brows.push({brow,s});
    const brown=adult?0x705631:ink;
    // The brow lifts at its inner end when the diver is startled.
    strand(brow,brown,[[-s*.075,-.009,-.018],[-s*.046,.004,-.012],[s*.019,.017,.007],
      [s*.057,.012,.029],[s*.087,-.001,.052]],.012,.011,14);
    egg(eye,0x52302c,0,.005,-.003,.068,.04,.021,s*.085,0,-s*.344,18);
    egg(eye,white,0,0,-.006,.065,.037,.021,s*.085,0,-s*.344,18);
    egg(gaze,0x301f22,0,-.0005,-.027,.032,.035,.007,0,0,-s*.29,16);
    egg(gaze,adult?0x48827f:0x9c5e28,0,-.002,-.029,.028,.03,.008,0,0,-s*.29,16);
    egg(gaze,ink,0,.003,-.032,.019,.024,.008,0,0,-s*.29,14);
    egg(gaze,0xffffff,-.01,.012,-.041,.0078,.0085,.002,0,0,0,10);
    egg(gaze,adult?0x83dfdf:butter,.011,-.014,-.038,.004,.004,.002,0,0,0,8);
    strand(eye,ink,[[-s*.055,.015,-.03],[-s*.032,.035,-.026],[s*.009,.04,-.013],
      [s*.051,.025,.002],[s*.074,.021,.01]],.0054,.0054,11);
    if(!adult){
      const ring=[];
      for(let j=0;j<25;j++){
        const a=j*pi*2/25,x=cx+.091*cos(a);
        ring.push([x,.073*sin(a)-.004,-.313+.72*x*x]);
      }
      line(head,0x242036,ring,.0076,32,7,true);
      line(head,0x242036,[[s*.197,0,-.283],[s*.253,.016,-.195],[s*.31,.018,-.003]],.008,10);
    }
  }
  if(!adult)line(head,0x242036,[[-.024,.008,-.31],[0,.015,-.317],[.024,.008,-.31]],.0072,6);
  // Bridge, softened nose tip and small nostril shadows.
  egg(head,skin,0,-.074,-.276,.03,.066,.029,0,.23,0,16);
  egg(head,skin,0,-.108,-.293,.034,.027,.03,0,0,0,14);
  for(const s of sides){
    egg(head,skin,s*.024,-.115,-.276,.018,.016,.02);
    egg(head,shadow,s*.018,-.126,-.296,.008,.004,.005,0,0,0,8);
  }
  const mouth=joint(head);
  faceArc(mouth,0xa84b4c,-.077,.077,t=>-.173+.013*t*t,t=>-.212+.052*t*t,.004);
  faceArc(mouth,0x5c2d34,-.069,.069,t=>-.178+.011*t*t,t=>-.201+.034*t*t,.007);
  faceArc(mouth,white,-.056,.056,t=>-.179+.007*t*t,t=>-.191+.018*t*t,.009);
  faceArc(mouth,0xda7260,-.046,.046,t=>-.201+.009*t*t,t=>-.211+.019*t*t,.008);

  // The mask has a wraparound tempered shield and separate silicone edge.
  const contour=[[0,.12],[.087,.129],[.17,.126],[.237,.103],[.259,.054],[.255,-.017],
    [.211,-.074],[.167,-.093],[.116,-.097],[.068,-.087],[.034,-.043],[0,-.035]];
  const edge=[...contour,...contour.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
  const rim=(dz,scale=1)=>edge.map(([x,y])=>[x*scale,y*scale,-.345+.68*x*x+dz]);
  line(mask,navy,rim(.055,1.049),.026,49,7,true);
  line(mask,deep,rim(.027,1.024),.023,49,7,true);
  line(mask,trim,rim(.01),.017,53,8,true);
  line(mask,bright,rim(-.004,.985),.005,48,6,true);
  const pos=[],idx=[];
  const surface=new THREE.CatmullRomCurve3(rim(-.006).map(p=>new V(...p)),true);
  for(let i=0;i<5;i++){
    for(let j=0;j<52;j++){
      const q=surface.getPoint(j/52),x=q.x*i/4,y=q.y*i/4;
      pos.push(x,y,-.35+.68*x*x);
      if(i){const k=(i-1)*52+j,l=(i-1)*52+(j+1)%52;idx.push(k,k+52,l,l,k+52,l+52)}
    }
  }
  const lens=new THREE.Mesh(buffer(pos,idx),glass);lens.renderOrder=1;mask.add(lens);
  for(const s of sides){
    line(mask,white,[[s*.194,.08,-.327],[s*.219,.065,-.319],[s*.23,.041,-.317]],.0038,7);
    line(mask,bright,[[s*.059,.139,-.349],[s*.11,.14,-.342],[s*.152,.139,-.333]],.0034,8);
    const strap=[[s*.246,.012,-.262],[s*.301,.019,-.129],[s*.319,.032,.042],
      [s*.29,.034,.192],[s*.198,.037,.309],[0,.041,.378]];
    line(mask,dark,strap,.025,23,7);
    line(mask,trim,strap.map(([x,y,z])=>[x*1.04,y+.012,z*1.035]),.015,21,6);
    // The rear strap splits so that it sits above and below the hair tie.
    line(mask,deep,[[s*.303,.039,.159],[s*.263,.079,.253],[s*.159,.112,.341],
      [0,.121,.378]],.017,13);
    line(mask,bright,[[s*.265,.081,.26],[s*.159,.117,.349],[0,.126,.385]],.005,10,5);
    block(mask,navy,s*.309,.017,-.119,.042,.089,.092);
    block(mask,grey,s*.327,.017,-.119,.018,.068,.067);
    block(mask,trim,s*.337,.017,-.119,.012,.045,.045);
  }
  line(mask,trim,[[-.264,-.116,-.192],[-.329,-.089,-.171],[-.354,.093,-.064],
    [-.344,.307,.017],[-.34,.476,.061]],.024,22,10);
  egg(mask,navy,-.349,.05,-.094,.035,.023,.032);
  egg(mask,silver,-.349,.086,-.073,.028,.012,.03);
  egg(mask,bright,-.341,.446,.054,.03,.021,.028);
  egg(mask,deep,-.34,.483,.06,.03,.031,.031);
  egg(mask,0xffac4d,-.34,.491,.062,.032,.011,.033);
  egg(mask,ink,-.34,.505,.068,.021,.011,.021);

  const regulator=joint(body);
  egg(regulator,dark,0,0,.029,.054,.021,.031);
  egg(regulator,ink,0,0,0,.044,.042,.03,0,0,0,15);
  egg(regulator,silver,0,0,-.014,.036,.035,.019,0,0,0,14);
  egg(regulator,navy,0,0,-.021,.03,.029,.02);
  egg(regulator,stripe,0,0,-.036,.022,.021,.009);
  for(let i=-1;i<=1;i++)egg(regulator,navy,i*.008,0,-.044,.002,i?.007:.011,.003,0,0,0,8);
  const breath=joint(regulator,0,0,-.066);breath.name='Bolle';root.userData.bubbles=breath;

  // Neoprene with inset shoulder panels and compression seams, plus a separate
  // buoyancy vest, cinch straps, sternum buckle and secondary breathing line.
  form(body,skin,[[.556,.056,.053,-.017],[.488,.066,.059,-.014],[.411,.063,.065],[.362,.079,.077]],17);
  form(body,suit,[[.403,.064,.062],[.387,.095,.075],[.353,.164,.094],[.318,.181,.099],
    [.253,.156,.114],[.18,.144,.111],[.099,.129,.097],[.018,.131,.102],
    [-.067,.151,.117],[-.127,.158,.104],[-.173,.137,.072],[-.191,.096,.051],[-.2,0,0]],24);
  form(body,trim,[[.413,.068,.071],[.399,.082,.081],[.385,.106,.085]],24);
  form(body,dark,[[.402,.08,.08],[.393,.099,.085],[.386,.105,.087]],24);
  line(body,grey,[[0,.392,-.081],[0,.246,-.115],[0,.076,-.102],[0,-.066,-.118]],.004,13);
  for(const s of sides){
    line(body,trim,[[s*.113,.363,-.059],[s*.158,.319,-.041],[s*.14,.25,-.038],
      [s*.12,.147,-.058],[s*.123,.065,-.026]],.017,12,7);
    egg(body,0x243b52,s*.13,.105,0,.048,.161,.112,s*.07,.04,-s*.2);
    egg(body,dark,s*.12,.09,-.039,.044,.14,.088,s*.04,0,-s*.28);
    const strap=[[s*.096,.029,-.115],[s*.11,.173,-.111],[s*.097,.276,-.1],[s*.107,.362,-.072],
      [s*.105,.376,.036],[s*.095,.311,.094],[s*.097,.161,.114],[s*.077,.039,.12]];
    line(body,dark,strap,.029,22,8);
    line(body,0x324760,strap.map(([x,y,z])=>[x,y+.01,z*1.16]),.014,22,8);
    for(const y of [.123,.307]){
      block(body,silver,s*.107,y,-.132,.06,.044,.017);
      block(body,dark,s*.107,y,-.144,.047,.03,.014);
      block(body,trim,s*.107,y,-.151,.03,.009,.006);
    }
    block(body,navy,s*.068,.24,-.117,.106,.029,.021);
    block(body,grey,s*.019,.238,-.134,.036,.034,.016);
  }
  form(body,dark,[[.052,.152,.117],[.043,.161,.126],[-.011,.165,.128],[-.017,.152,.123]]);
  block(body,grey,0,.019,-.13,.089,.055,.012);
  block(body,silver,0,.018,-.141,.076,.044,.015);
  block(body,navy,0,.018,-.152,.046,.017,.007);
  line(body,0x30374a,[[-.038,.37,.199],[-.151,.34,.15],[-.182,.13,.115],[-.178,.015,.087],
    [-.189,-.129,.043],[-.181,-.178,-.015],[-.158,-.172,-.127],[-.138,.013,-.118]],.011,23,7);
  line(body,0xe6a13a,[[-.052,.414,.2],[-.151,.412,.092],[-.162,.342,-.068],[-.144,.25,-.135],
    [-.173,.218,-.141],[-.191,.067,-.12],[-.148,-.027,-.121],[-.101,.062,-.134]],.011,26,7);
  egg(body,yellow,-.097,.061,-.144,.041,.039,.019);
  egg(body,dark,-.097,.061,-.158,.032,.032,.012);
  if(adult){
    line(body,0xeab239,[[.084,.376,.129],[.134,.292,.11],[.163,.226,.035],[.157,.195,-.074],
      [.137,.169,-.133],[.13,.149,-.147]],.01,17,7);
    block(body,dark,.13,.149,-.141,.053,.044,.022);
    egg(body,grey,.13,.149,-.151,.022,.021,.015);
    egg(body,yellow,.13,.149,-.162,.014,.014,.007);
    root.userData.spare=joint(body,.13,.149,-.164);
    root.userData.spare.name='Attacco di riserva';
  }
  // Scuffed gold cylinder with rubber boot, metal tap and woven carry bands.
  const tank=joint(body,0,.091,.197);
  tank.name='Bombola';tank.scale.set(.977,1.327,.977);
  form(tank,yellow,[[.204,.001],[.202,.037],[.19,.065],[.168,.087],[.148,.096],[.119,.101],
    [-.139,.101],[-.166,.095],[-.19,.069],[-.2,.04],[-.201,0]],22);
  form(tank,navy,[[-.145,.102],[-.16,.104],[-.19,.097],[-.205,.07],[-.206,0]],18);
  for(const h of [.097,-.083]){
    form(tank,dark,[[h+.021,.102],[h+.018,.107],[h-.018,.107],[h-.021,.102]],20);
    form(tank,grey,[[h+.003,.108],[h-.003,.108]],20);
    block(tank,silver,.002,h,.107,.041,.03,.011);
    block(tank,navy,.002,h,.113,.029,.021,.005);
  }
  form(tank,grey,[[.247,.032],[.236,.042],[.202,.042],[.19,.039]]);
  egg(tank,navy,0,.244,0,.048,.022,.044);
  egg(tank,silver,0,.253,.002,.037,.018,.036);
  egg(tank,grey,.045,.225,0,.039,.014,.017);
  egg(tank,dark,-.042,.239,0,.037,.017,.018);
  // Knurled handwheel, hose ferrules and neck ring.
  form(tank,silver,[[.207,.044],[.2,.047],[.196,.047]],18);
  form(tank,dark,[[.219,.043],[.214,.045],[.211,.045]],18);
  add(tank,navy,new THREE.TorusGeometry(.025,.007,6,16).rotateY(pi/2).translate(-.077,.238,0));
  for(let i=0;i<6;i++){
    const a=pi*i/3;
    egg(tank,navy,-.074,.238+.021*sin(a),.024*cos(a),.016,.01,.011,0,0,0,8);
  }
  for(const s of sides){
    block(tank,silver,s*.055,.224,.002,.013,.024,.03);
    line(body,0x243546,[[s*.075,.361,.165],[s*.097,.329,.12],[s*.122,.253,.099],
      [s*.144,.144,.101]],.016,10,7);
    line(body,silver,[[s*.083,.351,.149],[s*.096,.331,.13],[s*.105,.301,.116]],.004,6,5);
  }
  for(let j=0;j<20;j++){
    const a=3.14*sin(j*27),r=.101;
    egg(tank,j%3?0xffd883:0x996c49,r*sin(a),-.125+((j*71)%57)*.0046,r*cos(a),.002,
      j%3?.006:.012,.0017,.42*cos(j*3),0,a,7);
  }
  form(tank,0xe7dcb1,[[.142,.1],[.125,.102]],20);
  block(tank,0xf5ebca,0,.005,.101,.066,.069,.004);
  block(tank,0xd94732,0,.005,.104,.051,.056,.003);
  block(tank,white,0,.005,.106,.069,.012,.002,-.78);

  // The flexible hose follows both the mouthpiece and tank valve.
  const hoseMat=new THREE.MeshPhongMaterial({color:0x17223b,specular:0x28354c});
  const outlet=new V(.047,0,.006);
  const curve = new THREE.CatmullRomCurve3([
    new V(.058,.388,.197),new V(.196,.405,.16),new V(.255,.391,.064),
    new V(.243,.28,-.122),new V(),new V()
  ]);
  const tube=new THREE.TubeGeometry(curve,22,.012,7,false);
  const hose=new THREE.Mesh(tube,hoseMat);hose.frustumCulled=false;body.add(hose);
  const center=new V(),dir=new V(),normal=new V(),binormal=new V();
  function poseHose(swim){
    const p=curve.points, xyz=tube.attributes.position, nn=tube.attributes.normal;
    p[5].copy(outlet).applyQuaternion(regulator.quaternion).add(regulator.position);
    p[2].set(.25+.022*swim,.409-.032*swim,.013+.051*swim);
    p[4].copy(p[5]);p[4].x+=.102+.014*swim;p[4].y-=.035*swim;p[4].z-=.03;
    p[3].set(.286-.047*swim,.29+.191*swim,-.126-.045*swim);
    normal.set(0,1,0);
    for(let j=0;j<=22;j++){
      const t=j/22;curve.getPoint(t,center);curve.getTangent(t,dir);
      binormal.crossVectors(dir,normal).normalize();
      normal.crossVectors(binormal,dir).normalize();
      for(let i=0;i<=7;i++){
        const a=i*pi*2/7,c=-cos(a),s=sin(a),h=j*8+i;
        const x=normal.x*c+binormal.x*s,y=normal.y*c+binormal.y*s,z=normal.z*c+binormal.z*s;
        xyz.setXYZ(h,center.x+.012*x,center.y+.012*y,center.z+.012*z);nn.setXYZ(h,x,y,z);
      }
    }
    xyz.needsUpdate=nn.needsUpdate=true;
  }

  const limbs=[];
  for(const s of sides){
    const arm=joint(body,s*(adult?.166:.156),.315,0), fore=joint(arm,0,-.291,0),hand=joint(fore,0,-.248,0);
    const fingers=joint(hand,0,-.082,-.003),tips=joint(fingers,0,-.042,0);
    const leg=joint(frame,s*.08,-.127,0), calf=joint(leg,0,-.397,0),foot=joint(calf,0,-.39,0);
    hand.name=s===-1?'Mano sinistra':'Mano destra';foot.name='Pinna';
    limbs.push({s,arm,fore,hand,fingers,tips,leg,calf,foot});
    // Long sleeves with a curved stripe and a contrasting cuff.
    egg(arm,suit,0,0,0,.064,.064,.072);
    form(arm,suit,[[.033,.048,.056],[-.009,.063,.071],[-.072,.061,.066],[-.149,.056,.059],
      [-.231,.047,.05],[-.277,.044,.045],[-.292,.043,.045]]);
    form(arm,trim,[[-.037,.064,.072],[-.061,.063,.07],[-.079,.062,.069],[-.087,.06,.067]]);
    line(arm,trim,[[s*.054,.008,.031],[s*.059,-.071,.024],[s*.051,-.142,.021],[s*.039,-.24,.024]],.008,11,7);
    line(arm,stripe,[[s*.042,.014,.047],[s*.048,-.074,.042],[s*.038,-.152,.043],[s*.032,-.241,.032]],.0033,10,5);
    egg(fore,suit,0,0,0,.044,.046,.046);
    form(fore,suit,[[0,.044,.045],[-.052,.049,.054,.003],[-.114,.042,.044],[-.189,.034,.036],[-.241,.03,.031]]);
    form(fore,trim,[[-.19,.036,.038],[-.216,.034,.036]]);
    form(fore,dark,[[-.216,.036,.038],[-.245,.033,.036],[-.255,.03,.03]]);
    if(s===-1){
      form(fore,navy,[[-.161,.043,.044],[-.194,.042,.04]]);
      egg(fore,grey,0,-.177,.043,.028,.03,.011);
      egg(fore,0x174157,0,-.177,.051,.024,.026,.008);
      block(fore,teal,0,-.174,.06,.026,.004,.002);
    }
    // A palm with opposed thumb and two moving knuckle rows.
    form(hand,skin,[[.017,.027,.023],[0,.03,.019],[-.027,.037,.022],[-.067,.041,.019],
      [-.082,.04,.016],[-.091,.033,.008],[-.092,0,0]],12);
    egg(hand,skin,-s*.026,-.036,-.006,.017,.036,.017,-s*.49,.14,0,10);
    egg(hand,skin,-s*.046,-.06,-.015,.014,.029,.014,-s*.59,.42,0,10);
    egg(hand,skin,-s*.057,-.081,-.027,.011,.021,.011,-s*.18,.44,0,9);
    for(let i=0;i<4;i++){
      const d=(i-1.5)*s,x=d*.019,len=[.024,.028,.026,.02][i];
      egg(fingers,skin,x,-.018,0,.0105,.029,.011,d*.06,.035,0,9);
      egg(tips,skin,x+d*.002,-.015,0,.0096,len,.01,d*.066,.104,0,9);
      egg(tips,0xf2bc9e,x+d*.003,-.017-len*.41,.0056,.0051,.007,.002,d*.066,.1,0,8);
    }
    // Sculpted legs and kneepads.
    egg(leg,suit,0,0,0,.084,.085,.097);
    form(leg,suit,[[.013,.079,.094],[-.034,.083,.097],[-.101,.081,.09],[-.194,.073,.082],[-.266,.061,.072],
      [-.36,.052,.059],[-.396,.053,.057]]);
    line(leg,trim,[[s*.079,.012,.016],[s*.081,-.051,.023],[s*.069,-.188,.033],[s*.052,-.323,.023]],.009,10);
    line(leg,0x42617e,[[s*.05,-.016,.075],[s*.062,-.067,.064],[s*.054,-.187,.054],[s*.042,-.303,.042]],.004,11);
    egg(calf,suit,0,0,0,.054,.057,.058);
    form(calf,suit,[[.006,.053,.056],[-.068,.052,.058,.004],[-.134,.057,.067,.012],[-.19,.054,.061,.011],
      [-.261,.045,.052,.005],[-.329,.033,.04],[-.39,.035,.038]]);
    egg(calf,0x253c53,0,-.019,-.042,.05,.083,.02);
    for(let j=-1;j<3;j++)line(calf,0x334a60,[[-.022,-.015*j,-.059],[0,-.015*j,-.063],[.022,-.015*j,-.059]],.0022,4,5);
    form(calf,trim,[[-.308,.038,.045],[-.321,.037,.044]]);
    form(calf,suit,[[-.322,.037,.043],[-.359,.036,.042]]);
    form(calf,stripe,[[-.344,.037,.044],[-.354,.037,.044]]);
    egg(foot,dark,0,-.049,0,.057,.113,.065);
    egg(foot,trim,0,-.126,.008,.061,.102,.049);
    egg(foot,navy,0,-.091,-.019,.046,.092,.044);
    egg(foot,deep,0,-.132,.027,.048,.084,.025);
    // Moulded fins with tapered raised rails.
    form(foot,trim,[[-.109,.054,.032,.029],[-.146,.063,.026,.028],[-.196,.069,.024,.026],[-.265,.08,.019,.019],
      [-.357,.096,.015,.009],[-.392,.099,.011,.006],[-.404,.091,.009,.004],[-.409,.069,.004,.003],[-.41,0,.001,.003]],16);
    for(const side of sides){
      line(foot,bright,[[side*.044,-.127,.038],[side*.066,-.203,.031],[side*.094,-.364,.013],[side*.091,-.398,.007]],.006,11);
      line(foot,deep,[[side*.022,-.18,.049],[side*.031,-.283,.034],[side*.048,-.384,.016]],.0045,9);
      line(foot,bright,[[side*.029,-.184,.001],[side*.047,-.266,.002],[side*.058,-.394,.001]],.004,8);
    }
  }

  // Single plait tied above the tank, or a short swept-back ponytail.
  const braid=[],anchor=new V(-.136,.055,.34),rootBand=joint(body),N=adult?1:10;
  egg(rootBand,hair,0,.002,0,.06,.053,.055);
  egg(rootBand,adult?navy:trim,0,-.024,0,.064,.026,.064);
  egg(rootBand,bright,0,-.021,0,.065,.007,.065);
  if(adult){
    // A continuous low ponytail, combed into a side-swept fan at the tips.
    const tail=joint(body);braid.push(tail);
    const sweep=[[0,-.014,0],[-.037,-.079,.047],[-.067,-.157,.084],[-.056,-.243,.104],
      [-.042,-.303,.128],[-.058,-.379,.15]];
    strand(tail,hairShade,sweep,.056,.055,21,10);
    for(let i=0;i<13;i++){
      const a=i/13*2*pi;
      const path=sweep.map(([x,y,z],j)=>{
        const r=.038*(1+.34*sin(j*.8));
        return [x+r*cos(a+.17*j),y+.034*sin(a)*j/6,z+r*sin(a+.17*j)];
      });
      strand(tail,[hair,lock,hair,0xbe813e][i%4],path,.023,.02,14,6);
      if(i%3===0)strand(tail,silk,path.map(([x,y,z])=>[x-.014,y,z+.016]),.005,.007,14,5);
    }
  }else{
    for(let j=0;j<N;j++){
      const knot=joint(body),k=.853-.029*j;
      knot.scale.setScalar(k);braid.push(knot);
      egg(knot,ink,0,-.043,0,.06,.069,.054);
      for(const s of sides){
        const y=s===-1?-.033:-.062,r=-s*.76;
        egg(knot,hair,s*.022,y,.006,.046,.078,.051,r,0,0,12);
        egg(knot,lock,s*.031,y+.011,.047,.024,.054,.017,r);
        strand(knot,silk,[[s*.059,y+.033,.036],[s*.044,y+.026,.059],
          [s*.022,y,.062],[-s*.003,y-.019,.051]],.005,.006,6,5);
      }
    }
    const tip=braid.at(-1);
    strand(tip,hair,[[0,-.092,0],[.008,-.18,.012],[-.006,-.257,.003],[-.029,-.32,-.017]],.054,.058,11);
    strand(tip,lock,[[.029,-.127,.027],[.045,-.21,.039],[.04,-.26,.034],[.008,-.348,.029]],.016,.021,9);
    egg(tip,trim,0,-.133,0,.066,.029,.064);
    egg(tip,bright,0,-.143,0,.068,.011,.068);
    egg(tip,yellow,0,-.133,.06,.019,.019,.016);
    strand(tip,trim,[[-.033,-.131,.014],[-.079,-.149,.014],[-.112,-.191,0],
      [-.133,-.218,-.004]],.018,.012,8);
  }
  freeze(root);
  // Two-bone reach for the outstretched hand and regulator signal. The target
  // is the palm centre, not the wrist, and the pole sets the elbow's direction.
  const down=new V(0,-1,0),aim=new V(),pole=new V(),elbow=new V(),qArm=new THREE.Quaternion(),
    qFore=new THREE.Quaternion(),identity=new THREE.Quaternion(),target=new V(),gripAngle=new THREE.Euler();
  function reachFor(arm,fore,goal,weight,s){
    if(weight<=0)return;
    const a=.291,b=.309;
    aim.copy(goal).sub(arm.position);
    const length=THREE.MathUtils.clamp(aim.length(),.082,a+b-.002);
    aim.normalize();
    const d=(length*length+a*a-b*b)/(2*length);
    pole.set(s*.65,-.73,-.36);pole.addScaledVector(aim,-aim.dot(pole)).normalize();
    elbow.copy(aim).multiplyScalar(d).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-d*d)));
    qArm.setFromUnitVectors(down,dir.copy(elbow).normalize());
    qFore.setFromUnitVectors(down,dir.copy(aim).multiplyScalar(length).sub(elbow).normalize());
    arm.quaternion.slerp(qArm,weight);
    fore.quaternion.slerp(qFore.premultiply(qArm.invert()),weight);
  }
  // Surface strokes are posed relative to the waterline. The shoulders roll
  // under the head while the hands scull across the surface on bent elbows.
  const across=new V(),up=new V(),along=new V(),palmBasis=new THREE.Matrix4();
  const levelToBody=new THREE.Quaternion(),levelX=new V(1,0,0),waterUp=new V();
  function paddle(s,arm,fore,hand,fingers,tips,angle,travel,height,amount){
    const sweep=sin(angle),recovery=cos(angle);
    const x=m(.461+.108*sweep,.384+.116*recovery,travel);
    const z=m(-.512-.068*recovery,-.596-.172*sweep,travel);
    const y=m(-.022+.051*recovery,-.044+.086*recovery,travel);
    target.set(s*x,y-height,z).applyQuaternion(levelToBody);
    aim.copy(target).sub(arm.position);
    const length=THREE.MathUtils.clamp(aim.length(),.14,.587);
    aim.normalize();
    const d=(.291*.291+length*length-.309*.309)/(2*length);
    pole.set(s*.78,-.29+(.325+.251*travel)*recovery,.621).applyQuaternion(levelToBody);
    pole.addScaledVector(aim,-aim.dot(pole)).normalize();
    elbow.copy(aim).multiplyScalar(d).addScaledVector(pole,Math.sqrt(Math.max(0,.291*.291-d*d)));
    qArm.setFromUnitVectors(down,dir.copy(elbow).normalize());
    // Keep the wrist in line with the forearm. The palm rolls into the
    // water on the pull and flattens on recovery.
    along.copy(elbow).addScaledVector(aim,-length).normalize();
    up.set(s*.17*recovery,1,.22*sweep).applyQuaternion(levelToBody);
    across.crossVectors(along,up).normalize();up.crossVectors(across,along);
    qFore.setFromRotationMatrix(palmBasis.makeBasis(across,along,up));
    arm.quaternion.slerp(qArm,amount);
    fore.quaternion.slerp(qFore.premultiply(qArm.invert()),amount);
    hand.rotation.set(m(hand.rotation.x,.104-.138*sweep,amount),
      m(hand.rotation.y,s*(.225*recovery-.162*sweep),amount),
      m(hand.rotation.z,s*(.092+.127*recovery),amount));
    fingers.rotation.x=m(fingers.rotation.x,.121-.104*recovery,amount);
    tips.rotation.x=m(tips.rotation.x,.147-.094*recovery,amount);
  }
  let lastTime=null,stroke=0,kick=0;
  root.userData.animate=function(t,speed=0,stand=0,reach=0,fear=0,lean=0,afloat=0){
    const swim=1-stand,dt=lastTime===null?0:Math.min(.1,Math.max(0,t-lastTime));lastTime=t;
    const panic=adult?0:swim*fear,alert=lean*stand,grip=swim*reach;
    const floating=THREE.MathUtils.clamp(afloat,0,1)*swim*(1-grip)*(1-panic);
    const travel=step(speed,.01,.56),pitchAtSurface=.94-.38*speed;
    const height=THREE.MathUtils.clamp(root.position.y,-.367+.105*speed,-.263+.105*speed);
    stroke+=dt*m(1.9+2.32*speed+3*panic,2.38+1.83*travel,floating);
    kick+=dt*m(3.28+4.4*speed+5.52*panic,3.01+3.26*travel,floating);
    const pulse=sin(t*2.7),gaze=sin(t*1.35+(adult?1.8:0)),shake=sin(16*t)*panic;
    frame.rotation.set(swim*(-1.512+.023*pulse)+panic*(.478+.104*sin(t*8.13)),
      swim*(.036+.064*speed)*sin(kick*.5)+.095*panic*sin(9*t),swim*.024*gaze+.061*shake,'XYZ');
    const tilt=(adult?-.197:-.424)*alert;
    body.rotation.set(tilt-.032*stand,stand*(.07*gaze+.176*alert)+swim*.078*sin(stroke),stand*(.031*pulse+.088*alert));
    body.position.set(-.088*alert,0,tilt*.119);
    head.position.set(0,(adult?.582:.579)+swim*.019+.003*pulse,-.023+.063*swim);
    head.rotation.set(1.151*swim+.038*pulse+.15*panic+.047*shake-.22*alert-.034*stand,
      .088*gaze+.18*stand*gaze+.21*alert-.2*panic,.056*sin(t*1.67)+.087*panic*sin(t*10));
    if(floating>0){
      body.rotation.y=m(body.rotation.y,(.034+.079*travel)*cos(stroke),floating);
      body.rotation.z=m(body.rotation.z,-(.027+.079*travel)*sin(stroke),floating);
      const pitch=1.512-pitchAtSurface;
      head.rotation.x=m(head.rotation.x,pitch-.025+.021*sin(t*1.73)-.014*pulse,floating);
      head.rotation.y=m(head.rotation.y,(.172-.083*travel)*sin(t*.93)-.61*body.rotation.y,floating);
      head.rotation.z=m(head.rotation.z,.027*gaze-.68*body.rotation.z,floating);
      head.position.z+=.011*floating;
      levelToBody.setFromAxisAngle(levelX,pitchAtSurface).multiply(frame.quaternion).multiply(body.quaternion).invert();
      waterUp.set(0,1,0).applyQuaternion(levelToBody);
    }
    const blink=((t+(adult?.62:1.04))%3.73)-.09;
    const lid=1-.98*Math.pow(Math.max(0,1-Math.abs(blink)/.101),1.2);
    for(const eye of eyes)eye.scale.y=lid*(1+.47*panic+.24*alert);
    for(const eye of gazes){
      eye.position.set(.006*gaze-.008*panic,-.006*alert+.003*panic,0);
      eye.scale.y=1/(1+.345*panic+.17*alert);
    }
    for(const {brow,s} of brows){
      brow.position.y=.064+.018*panic+.009*alert;
      brow.rotation.z=-s*(panic*.334+alert*.131+.031*pulse);
    }
    const lower=step(stand,.08,.92);
    mask.rotation.x=lower*.774; mask.position.y=lower*.027;
    mouth.scale.y=1+.184*alert;
    mouth.position.y=.028*alert;
    regulator.position.set(0,-.19,-.337).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
    regulator.position.lerp(target.set(.089,.178,-.161),lower);
    regulator.quaternion.copy(head.quaternion).slerp(identity,lower);
    poseHose(swim);
    for(const {s,arm,fore,hand,fingers,tips,leg,calf,foot} of limbs){
      const push=sin(stroke+s*.39), phase=kick+(s===-1?pi:0);
      const sweep=(.67+.286*speed)+(.258+.573*speed)*push;
      const lift=stand*(.164+.031*pulse)+swim*sweep;
      arm.rotation.set(stand*(.056+.07*gaze)+swim*(.25+.223*cos(stroke+s*.43)),0,s*lift,'ZXY');
      fore.rotation.set(.19+swim*(.27-.164*push),0,
        s*(stand*-.065+swim*(.536+.381*cos(stroke+s*.43))),'ZXY');
      hand.rotation.set(.089+.154*cos(stroke)+.15*shake,s*(stand*1.19+.167*swim),-s*swim*.121);
      fingers.rotation.set(.084+stand*.217+.107*cos(stroke+.72)+grip*.32,.055*s,.086*shake);
      tips.rotation.x=.153+.21*stand+.45*grip+.097*push;
      if(s===-1){
        reachFor(arm,fore,target.set(-.511,.045,-.492),alert,s);
        reachFor(arm,fore,target.set(-.29+.126*sin(t*8),.605+.145*sin(9*t),.41+.101*cos(t*7.31)),panic,s);
      }else{
        reachFor(arm,fore,target.set(.46,.131,.207),alert,s);
        target.copy(regulator.position);
        const flap=.5+.5*sin(t*6.46);
        target.x+=.057+.173*flap;target.y-=.151*flap;target.z-=.101*flap;
        reachFor(arm,fore,target,panic,s);
      }
      // Preserve the adult's right and child's left palm anchors during rescue.
      if ((adult && s===1) || (!adult && s===-1)) {
        const roll=adult?.39:-.27;
        arm.quaternion.slerp(qArm.setFromEuler(gripAngle.set(roll,0,s*1.41,'ZXY')),grip);
        fore.quaternion.slerp(qFore.setFromEuler(gripAngle.set(0,0,s*.32,'ZXY')),grip);
        hand.rotation.z=m(hand.rotation.z,s*.1,grip);
      }
      const flex=.05+.036*(1+s)*stand;
      leg.rotation.set(flex+swim*(.101+(.111+.222*speed)*sin(phase)+.188*panic*sin(phase*1.18)),0,s*(.064+.025*swim+.175*panic));
      const bend=.42+.42*cos(phase-.71);
      calf.rotation.x=-flex-.028-swim*(.081+(.122+.438*speed+.19*panic)*bend);
      foot.rotation.set(stand*(pi/2+.028)+swim*(.186+.224*sin(phase-1.09)),s*stand*-.18,s*swim*.041);
      if(floating>0){
        paddle(s,arm,fore,hand,fingers,tips,stroke+s*(.17+1.4*travel),travel,height,floating);
        const thigh=m(.405+.164*sin(phase),.142+.231*sin(phase),travel);
        const knee=m(-.768-.185*sin(phase-.54),-.283-.142*cos(phase-.66),travel);
        leg.rotation.x=m(leg.rotation.x,thigh,floating);
        leg.rotation.z=m(leg.rotation.z,s*(.086+(1-travel)*(.174+.079*cos(phase))),floating);
        leg.rotation.y=s*floating*(1-travel)*(.16+.14*sin(phase+.58));
        calf.rotation.x=m(calf.rotation.x,knee,floating);
        foot.rotation.x=m(foot.rotation.x,m(.43,.18,travel)+.184*sin(phase-1.1),floating);
        foot.rotation.y=m(foot.rotation.y,s*(1-travel)*.147*sin(phase),floating);
      }
    }
    let point=rootBand.position.copy(anchor).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
    rootBand.rotation.set(-.38,0,-.16);
    for(let j=0;j<N;j++){
      const knot=braid[j],phase=stroke*.79-.49*j;
      let yaw=swim*(.39*sin(phase)-.183)+stand*(.066*gaze-.129)-.56*Math.exp(-.63*j);
      let pitch=-.817*Math.exp(-.46*j)+swim*(-.104+.238*cos(phase))+.035*stand;
      if(floating>0&&!adult){
        // The wet plait drops from the nape, clears the valve and then
        // follows the surface, with a delayed ripple towards the ribbon.
        const altitude=height+waterUp.dot(point);
        const sweep=-.174-.736*Math.exp(-.595*j)+.218*sin(phase);
        const a=waterUp.y*cos(sweep)-waterUp.x*sin(sweep),b=waterUp.z;
        const drop=THREE.MathUtils.clamp((altitude-.006-.013*sin(phase))*6.4,-.23,.77);
        const arc=Math.atan2(b,a)-Math.acos(Math.min(1,drop/Math.hypot(a,b)));
        yaw=m(yaw,sweep,floating);
        pitch=m(pitch,Math.min(-.16-.427*Math.exp(-j),arc),floating);
      }
      knot.position.copy(point);
      if(adult)knot.rotation.set(-.178+swim*.198*cos(phase),.096*sin(phase),-.105+.163*swim*sin(phase),'ZXY');
      else knot.rotation.set(pitch,.15*sin(phase),yaw,'ZXY');
      point=dir.set(0,-(j===0?.12:.103)*knot.scale.x,0).applyQuaternion(knot.quaternion).add(knot.position);
    }
  };
  root.userData.animate(0,0);
  return root;
}
