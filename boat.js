import * as THREE from './three.module.js';

// Rounded fittings and painted surfaces are batched by finish.
const V=THREE.Vector3, pi=Math.PI;
const white=0xfff9e9, snow=0xfffefd, sky=0x8bb9b9, aqua=0x3a858c, pond=0x186575,
      navy=0x122942, trim=0x1f455a, dark=0x091e37, coral=0xe1593d, red=0xa32b23,
      gold=0xdba65c, lemon=0xffed85, chrome=0xc6e6e9, silver=0x829eaa;
const enamel=new THREE.MeshPhongMaterial({vertexColors:true,shininess:30,specular:0x15191e});
const glass=new THREE.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.58,
    side:THREE.DoubleSide,depthWrite:false,shininess:60,specular:0x9fe5ee});
function triangles(pos,idx) {
  const b=new THREE.BufferGeometry();
  b.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  b.setIndex(idx);b.computeVertexNormals();return b;
}
function batch(){
  const p=[],n=[],c=[],i=[],tint=new THREE.Color();
  function add(col,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const base=p.length/3, a=g.attributes.position.array,b=g.attributes.normal.array;
    if(rx||ry||rz)g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'ZYX')));
    tint.set(col);
    for(let k=0;k<a.length;k+=3){
      p.push(x+a[k],y+a[k+1],z+a[k+2]);
      n.push(b[k],b[k+1],b[k+2]);c.push(tint.r,tint.g,tint.b);
    }
    if(g.index){for(const k of g.index.array)i.push(k+base);}
    else for(let k=0;k<a.length/3;k++)i.push(k+base);
  }
  function box(col,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
    const s=r>0?5:1,g=new THREE.BoxGeometry(2,2,2,s,s,s);
    const xyz=g.attributes.position, nn=g.attributes.normal;
    if(!r)g.scale(w/2,h/2,d/2);
    else{
      r=Math.min(w/2,h/2,d/2,r);
      const inner=new V(w/2-r,h/2-r,d/2-r),base=new V(),v=new V();
      for(let j=0;j<xyz.count;j++){
        v.fromBufferAttribute(xyz,j);base.copy(v).clampScalar(-.2,.2).multiplyScalar(5);
        v.sub(base.clone().multiplyScalar(.2)).normalize();
        base.multiply(inner).addScaledVector(v,r);
        nn.setXYZ(j,v.x,v.y,v.z);xyz.setXYZ(j,base.x,base.y,base.z);
      }
    }
    add(col,g,x,y,z,rx,ry,rz);
  }
  function pipe(col,pts,r=.017,steps=0,closed=false){
    const path=new THREE.CatmullRomCurve3(pts.map(a=>new V(...a)),closed);
    add(col,new THREE.TubeGeometry(path,steps||Math.max(3,3*pts.length),r,8,closed));
  }
  function drum(col,x,y,z,r,h,rx=0,rz=0,r2=r,s=16){
    add(col,new THREE.CylinderGeometry(r,r2,h,s),x,y,z,rx,0,rz);
  }
  function ring(col,x,y,z,r,t,rx=0,ry=0,a=0,len=pi*2){
    add(col,new THREE.TorusGeometry(r,t,10,Math.max(6,Math.ceil(len*6)),len),x,y,z,rx,ry,a);
  }
  function ball(col,x,y,z,w,h=w,d=w){
    add(col,new THREE.SphereGeometry(1,14,9).scale(w,h,d),x,y,z);
  }
  function done(parent,mat=enamel){
    const geo=new THREE.BufferGeometry();
    for(const [a,values] of [['position',p],['normal',n],['color',c]])
      geo.setAttribute(a,new THREE.Float32BufferAttribute(values,3));
    geo.setIndex(i);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.castShadow=mesh.receiveShadow=mat===enamel;
    parent.add(mesh);
  }
  return {add,box,pipe,drum,ring,ball,done};
}
// A closed outline in x,z, ordered from the stern round the far side.
function outline(side,steps){
  const vertices=[...side,...side.slice(1,-1).reverse().map(([x,z])=>[x,-z])];
  const curve=new THREE.CatmullRomCurve3(vertices.map(([x,z])=>new V(x,0,z)),true);
  return curve.getSpacedPoints(steps).slice(0,-1);
}
function surface(add,perimeter){
  const n=perimeter.length;
  return function(col,rings){
    const p=[],idx=[];
    for(let j=0;j<rings.length;j++){
      const [y,sx,sz=sx,dx=0,dz=0]=rings[j];
      for(let k=0;k<n;k++){
        const point=perimeter[k];p.push(point.x*sx+dx,y,point.z*sz+dz);
        if(!j)continue;
        const a=(j-1)*n+k,b=(j-1)*n+(k+1)%n;
        idx.push(a,b,a+n,b,b+n,a+n);
      }
    }
    add(col,triangles(p,idx));
  }
}
function star(add,x,y,z,r){
  const shape=new THREE.Shape();
  for(let j=0;j<10;j++){
    const a=pi*.2*j,rad=r*(j%2?.54:1),u=Math.sin(a)*rad,v=Math.cos(a)*rad;
    if(j)shape.lineTo(u,v);else shape.moveTo(u,v);
  }
  shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:r*.11,bevelThickness:r*.088,bevelSize:r*.072,bevelSegments:2});
  add(gold,g,x,y,z);
  const pts=[],idx=[];
  for(let j=0;j<10;j++){
    const a=pi*.2*j,b=a+pi*.2,ra=r*(j%2?.54:1),rb=r*(j%2?1:.54),k=j*3;
    pts.push(0,0,r*.42,Math.sin(b)*rb,Math.cos(b)*rb,r*.19,Math.sin(a)*ra,Math.cos(a)*ra,r*.19);
    idx.push(k,k+1,k+2);
  }
  add(0xffd549,triangles(pts,idx),x,y,z);
}

export function makeBoat(){
  const boat=new THREE.Group();boat.name='La Stella';
  const {add,box,pipe,drum,ring,ball,done}=batch();
  const pane=batch();
  const edge=outline([[-3.23,0],[-3.23,-.88],[-3.16,-1.13],[-2.92,-1.28],[-2.44,-1.31],
    [-1.4,-1.33],[0,-1.33],[1.04,-1.24],[1.94,-1.03],[2.67,-.72],[3.25,-.31],[3.44,0]],96);
  const band=surface(add,edge);
  const immersed=batch(),keel=surface(immersed.add,edge)
  // Keel and gently flared topsides.
  keel(navy,[[.016,.972,.923],[-.27,.911,.79,-.105],[-.52,.782,.553,-.254],[-.73,.616,.18,-.286],[-.785,.52,0,-.303]]);
  keel(pond,[[.024,0,0],[.019,.992,.95],[.007,.972,.923]]);
  // The foam at the waterline breaks up the silhouette.
  band(0x9bffff,[[.013,.968,.915],[.008,1.005,1.025],[-.008,1.012,1.064]]);
  band(0x217f94,[[-.008,1.012,1.064],[-.015,1.02,1.096]]);
  for(let i=0;i<edge.length;i+=2){
    let h=edge[i],k=.45+.45*Math.sin(i*37.2)
    ball(0xddffff,h.x*.989,.014,h.z*.978,.052+.08*k,.012+.019*k,.029+k*.06)
    if(i%4===0)ball(0xecffff,h.x*1.015,.008,h.z*1.086,.072+.09*k,.012,.022+k*.03)
  }
  band(pond,[[.16,.986,.96],[.088,.98,.951],[.011,.972,.923],[-.05,.963,.9,-.016]]);
  band(aqua,[[.53,1,1],[.37,.996,.996],[.137,.986,.96]]);
  band(sky,[[.19,.989,.974],[.136,.986,.966]]);
  band(white,[[.677,1,1],[.53,1,1],[.435,.999,1]]);
  band(red,[[.655,1.005,1.015],[.591,1.005,1.016]]);
  band(coral,[[.669,1.002,1.006],[.661,1.006,1.016],[.619,1.006,1.016],[.61,1.002,1.012]]);
  band(white,[[.548,.959,.912],[.723,.959,.912],[.753,.967,.921],[.757,.991,.985],[.74,1.002,1.003],[.649,1.002,1.003]]);
  // Varnished deck with ply seams.
  band(0xb1855c,[[.55,0],[.55,.978,.942]]);
  for(let j=-6;j<=6;j++){
    const z=j*.18,intersections=[];
    for(let k=0;k<edge.length;k++){
      const a=edge[k],b=edge[(k+1)%edge.length],az=a.z*.912,bz=b.z*.912;
      if((az<=z)===(bz<=z))continue;
      intersections.push(.959*(a.x+(b.x-a.x)*(z-az)/(bz-az)));
    }
    if(intersections.length<2)continue;
    const min=Math.min(...intersections),max=Math.max(...intersections);
    box(0x81563a,(min+max)/2,.55,z,max-min,.003,.012);
  }
  for(const s of [-1,1]){
    // Stainless mooring cleats.
    for(const [x,z] of [[-2.85,1.18],[1.37,1.12]]){
      drum(silver,x,.771,s*z,.041,.046);
      box(chrome,x,.803,s*z,.223,.034,.057,.015);
    }
    // Portlights set in the rounded blue side.
    for(const [x,z,rot] of [[-1.026,1.32,0],[-.443,1.32,0],[.14,1.314,.059]]){
      drum(navy,x,.29,s*z,.111,.045,pi/2);
      ring(white,x,.29,s*(z+.024),.108,.019,0,s*rot);
      ball(0x51b9cf,x-.031,.316,s*(z+.026),.043,.038,.007);
    }
    // Round life buoy with four stitched red sectors and grab-line.
    const bx=-1.945,y=.381,z=1.425*s;
    ring(white,bx,y,z,.265,.074);
    for(let j=0;j<4;j++)ring(coral,bx,y,z,.265,.0765,0,0,j*pi/2-.229,.458);
    ring(0xffda81,bx,y,z,.36,.011);
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const a=bx+.253*dx,b=y+.253*dy;
      pipe(0xffda81,[[a,b,z],[a-.02*dx,b-.02*dy,z+.032*s],[a-.043*dx,b-.043*dy,z+.07*s]],.01,5);
    }
    // Hanger at the stern.
    const fz=s*1.387;
    pipe(white,[[-2.77,.524,s*1.09],[-2.77,.79,s*1.212],[-2.77,.754,s*1.324],[-2.77,.63,fz]],.014);
    ball(white,-2.77,.398,fz,.087,.234,.087);
    drum(navy,-2.77,.602,fz,.057,.08);
    drum(aqua,-2.77,.446,fz,.088,.05);
  }
  // Motor, shaft, skeg and propeller below the transom.
  box(trim,-3.251,.273,0,.196,.59,.486,.057);
  box(dark,-3.5,.132,0,.274,.829,.28,.085);
  box(navy,-3.512,.566,0,.51,.671,.539,.119);
  box(snow,-3.512,.719,0,.511,.373,.542,.111);
  box(coral,-3.512,.533,0,.517,.077,.549,.036);
  box(navy,-3.5,-.33,0,.239,.55,.172,.07);
  box(navy,-3.49,-.29,0,.487,.05,.444,.023);
  drum(trim,-3.5,-.53,0,.097,.475,0,pi/2,.055);
  drum(chrome,-3.737,-.53,0,.059,.11,0,pi/2);
  for(let j=0;j<3;j++){
    const a=j*2*pi/3;
    box(silver,-3.739,-.53+.107*Math.cos(a),.107*Math.sin(a),.037,.169,.069,.018,a,.31);
  }

  // Open helm with wraparound sea-green windshield and padded captain's chair.
  box(white,-2.022,.903,-.162,.668,.711,1.229,.089);
  box(aqua,-2.029,.891,-.161,.68,.26,1.245,.065);
  box(snow,-2.027,1.232,-.162,.727,.124,1.292,.055);
  box(navy,-2.201,1.309,-.16,.356,.151,.952,.064,0,0,-.18);
  for(let j=0;j<4;j++){
    drum(chrome,-2.379,1.331,-.373+j*.163,.054,.03,0,pi/2);
    drum(j===2?coral:dark,-2.39,1.331,-.373+j*.163,.04,.031,0,pi/2);
  }
  drum(silver,-2.443,1.233,-.06,.039,.275,0,pi/2-.38);
  ring(navy,-2.552,1.297,-.06,.179,.023,0,pi/2);
  for(let i=0;i<3;i++){
    const a=i*2*pi/3;
    pipe(chrome,[[-2.552,1.297,-.06],[-2.552,1.297+.173*Math.cos(a),-.06+.173*Math.sin(a)]],.013,3);
  }
  drum(coral,-2.552,1.297,-.06,.05,.059,0,pi/2);
  drum(chrome,-2.887,.74,-.092,.047,.383);
  box(aqua,-2.889,.961,-.092,.401,.14,.551,.066);
  box(white,-3.06,1.131,-.092,.134,.45,.552,.065,0,0,.117);
  box(aqua,-3.07,1.259,-.092,.143,.126,.555,.057,0,0,.117);
  const wind=[[-2.159,1.266,.449],[-1.693,1.266,.449],[-1.693,1.266,-.769],[-2.159,1.266,-.769]];
  const windTop=wind.map(([x,y,z],i)=>[x-(i===1||i===2?.212:.053),1.745,z+(z>0?-.042:.042)]);
  const glassPoints=[...wind,...windTop].flat();
  pane.add(0x6a9ca9,triangles(glassPoints,[0,1,4,1,5,4,1,2,5,2,6,5,2,3,6,3,7,6]));
  for(let j=0;j<4;j++)pipe(white,[wind[j],windTop[j]],.022,3);
  for(let j=0;j<3;j++)pipe(chrome,[windTop[j],windTop[j+1]],.021,3);
  // Painted canvas shade.
  for(const sz of [-1,1]){
    const z=-.1+.77*sz;
    pipe(chrome,[[-2.945,.55,z],[-2.918,1.661,z],[-2.83,2.095,z]],.032);
    pipe(chrome,[[-1.564,.55,z],[-1.64,1.28,z],[-1.848,2.095,z]],.033);
    pipe(white,[[-2.813,2.067,z],[-2.293,2.129,z],[-1.866,2.063,z]],.041);
  }
  box(pond,-2.272,2.134,-.102,1.781,.137,1.96,.064);
  box(aqua,-2.272,2.183,-.102,1.733,.105,1.924,.047);
  for(let j=-2;j<=2;j++)box(white,-2.272+.326*j,2.227,-.102,.141,.029,1.874,.013);
  box(white,-2.272,2.133,.878,1.656,.046,.017,.007);
  box(white,-2.272,2.133,-1.082,1.656,.046,.017,.007);
  drum(navy,-1.9,2.288,-.126,.091,.149);
  ball(lemon,-1.9,2.36,-.126,.088,.117,.088);
  // Diver-down flag, slightly rippled in the wind.
  drum(chrome,-2.67,2.74,-.187,.023,1.08);
  ball(gold,-2.67,3.291,-.187,.047);
  function pennant(col,lo,hi){
    const p=[],idx=[];
    for(let j=0;j<=18;j++){
      const t=j/18,x=-2.67-.776*t,y=3.225-.095*t+.044*Math.sin(t*5.2),z=-.187+.083*Math.sin(t*8);
      p.push(x,y-lo(t),z,x,y-hi(t),z);
      if(j){const k=(j-1)*2;idx.push(k,k+2,k+1,k+1,k+2,k+3,k+1,k+2,k,k+3,k+2,k+1)}
    }
    // Opposite faces use independent normals.
    const geo=triangles(p,idx).toNonIndexed();geo.computeVertexNormals();add(col,geo);
  }
  pennant(coral,()=>0,t=>t*.411);
  pennant(white,t=>t*.411,t=>.105+t*.411);
  pennant(coral,t=>.105+t*.411,()=>.516);
  done(boat);pane.done(boat,glass);
  const bottom=new THREE.Group()
  immersed.done(bottom)
  boat.add(bottom)
  boat.userData.under=on=>{for(const part of boat.children)part.visible=part===bottom?on:!on}
  return boat;
}

export function makeBag(){
  const bag=new THREE.Group();bag.name='Zaino';
  const {add,box,pipe,ball,ring,done}=batch();
  const pink=0xb24541, rose=0xc16f4e, plum=0x54252f, berry=0x7d3036, midnight=0x261437;
  const edge=outline([[-.327,0],[-.314,-.113],[-.259,-.165],[-.159,-.183],[0,-.186],
    [.159,-.183],[.259,-.165],[.314,-.113],[.327,0]],48);
  const band=surface(add,edge);
  // Rounded fabric shell. The opening is a recessed dark pocket.
  band(pink,[[.324,.883,.89],[.285,.961,.973],[.151,1,1],[-.305,.999,1],
    [-.362,.96,.976],[-.397,.879,.928],[-.423,.74,.686],[-.425,0,0]]);
  band(berry,[[-.331,.994,1.01],[-.371,.957,.985],[-.402,.868,.929],[-.421,.759,.771],[-.425,.698,.668]]);
  band(rose,[[.315,.792,.766],[.329,.844,.827],[.329,.881,.866],[.319,.898,.92]]);
  band(midnight,[[.182,0,0],[.182,.823,.736],[.311,.805,.759],[.326,.803,.794]]);
  pipe(gold,edge.map(v=>[v.x*.914,.311,v.z*.935]),.006,62,true);
  pipe(rose,edge.map(v=>[v.x*.961,-.374,v.z*.972]),.007,62,true);
  pipe(berry,[[-.092,.291,-.154],[-.085,.364,-.155],[-.054,.398,-.155],[0,.406,-.155],
    [.054,.398,-.155],[.085,.364,-.155],[.092,.291,-.154]],.022,20);
  for(const s of [-1,1]){
    const strap=[[s*.124,.267,-.188],[s*.14,.206,-.256],[s*.166,-.044,-.277],[s*.197,-.282,-.189],[s*.23,-.31,-.118]];
    pipe(berry,strap,.046,21);
    pipe(pink,strap.map(([x,y,z])=>[x,y,z-.024]),.035,21);
    box(gold,s*.179,-.166,-.251,.091,.046,.077,.012,.33);
    box(rose,s*.322,-.175,0,.067,.25,.226,.03);
    box(berry,s*.322,-.084,0,.073,.046,.229,.018);
  }
  box(berry,0,-.175,.178,.525,.341,.13,.064);
  box(aqua,0,-.176,.199,.501,.315,.14,.069);
  box(sky,0,-.158,.23,.473,.229,.087,.043);
  pipe(pond,[[-.237,-.13,.228],[-.199,-.105,.271],[0,-.099,.275],[.2,-.105,.271],[.237,-.13,.228]],.009,22);
  ring(gold,.12,-.123,.281,.021,.006);
  box(gold,.121,-.158,.285,.027,.059,.013,.006);
  star(add,0,.128,.187,.117);
  for(const s of [-1,1]){
    ball(rose,s*.217,.075,.166,.017);
    ball(white,s*.182,.17,.176,.01);
    ball(gold,s*.169,.089,.179,.012);
  }
  ring(gold,.205,.28,.158,.024,.006);
  box(gold,.205,.243,.159,.024,.059,.015,.006);
  done(bag);return bag;
}
