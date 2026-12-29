import * as T from './three.module.js';

// Surface waves move in world space. A finer grid follows the swimmer, with
// only twenty more rows beyond the swimmer to cover the horizon.
const {sin,cos,sqrt,max,min,abs,PI}=Math;
const half=49,N=half*2+1;
function ramp(a,b,x){
  const u=min(1,max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}
function texture(data,w,h,repeat=false){
  const map=new T.DataTexture(data,w,h);
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// Sample a small, blurred band of the actual coast and sky. The fallback is
// used by the standalone renderer if a canvas cannot sample the photograph.
function coastLight(){
  const w=96,h=24,data=new Uint8Array(4*w*h);
  for(let i=0;i<w*h;i++){
    const u=i%w/w,v=(i/w|0)/h,land=Math.max(0,abs(2*u-1)*.86+v-1);
    data[4*i]=112+v*75-land*75;
    data[4*i+1]=163+v*53-land*129;
    data[4*i+2]=218+v*13-land*153;
    data[4*i+3]=255;
  }
  const map=texture(data,w,h);
  const source=globalThis.document?.getElementById?.('coast');
  function sample(){
    if(!source?.naturalWidth)return;
    try{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(source,0,0,source.naturalWidth,source.naturalHeight*.403,0,0,w,h);
      data.set(ctx.getImageData(0,0,w,h).data);map.needsUpdate=true;
    }catch{ /* The procedural palette remains available offline. */ }
  }
  if(source?.complete)sample();
  else source?.addEventListener?.('load',sample,{once:true});
  return map;
}

// One periodic wave field supplies fine surface slopes to WebGL and a
// luminance map for software rendering. No external texture is required.
function ripples(){
  const n=128,bytes=new Uint8Array(n*n*4),size=5*n,grey=new Uint8Array(size*size*4);
  // Multiple wave directions at each frequency prevent a visible lattice.
  const table=new Float32Array(n),modes=[];
  for(let i=0;i<n;i++)table[i]=sin(i*2*PI/n);
  for(let b=0;b<94;b++){
    const angle=1.57+1.05*sin(137.4*b+1.25),r=4+47*((b+.5)/94)**1.43;
    const x=Math.round(cos(angle)*r),z=Math.round(sin(angle)*r);
    const amp=.41/sqrt((x*x+z*z)*(1+.087*r));
    modes.push({x,z,phase:(3751*sin(b*45.4))|0,amp});
  }
  for(let i=0,k=0;i<n;i++)for(let j=0;j<n;j++,k+=4){
    let u=0,v=0,q=0;
    for(let b=0;b<modes.length;b++){
      const m=modes[b],a=table[(j*m.x+i*m.z+m.phase)&127]*m.amp;
      u+=m.x*a;v+=m.z*a;q+=a*9;
    }
    bytes[k]=min(255,max(0,128+u*44));bytes[k+1]=min(255,max(0,128+v*44));
    bytes[k+2]=min(255,max(0,128+31*q));bytes[k+3]=255;
  }
  for(let i=0,k=0;i<size;i++)for(let j=0;j<size;j++,k+=4){
    const p=4*((i%n)*n+j%n),a=bytes[p]-128,b=bytes[p+1]-128;
    const crest=ramp(139,215,bytes[p+2]+b*.34);
    const fade=min(1,min(i,j,size-1-i,size-1-j)/161);
    const l=222+fade*(a*.12+b*.29+crest*23-5);
    grey[k]=min(255,l);grey[k+1]=min(255,l+3);grey[k+2]=min(255,l+6);grey[k+3]=255;
  }
  return {slope:texture(bytes,n,n,true),shade:texture(grey,size,size)};
}

// Bright flecks on wave crests and on the two arms of the wake. Each fleck
// follows an interpolated point on the moving grid, even in software mode.
function makeSpray(mesh,offset,coord){
  const count=438,glints=176;
  let seed=3849;
  const noise=Float32Array.from({length:3*count},()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296));
  const g=new T.BufferGeometry(),pos=new Float32Array(count*12),col=new Float32Array(count*12),idx=[];
  for(let i=0;i<count*4;i+=4)idx.push(i,i+1,i+2,i+2,i+3,i);
  g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('color',new T.BufferAttribute(col,3).setUsage(T.DynamicDrawUsage));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false});
  mat.userData.sky=true;
  const specks=new T.Mesh(g,mat);
  g.boundingSphere=new T.Sphere(new T.Vector3(),22);
  mesh.add(specks);
  function cell(x){
    if(abs(x)<4.2)return Math.floor(x/.145+half);
    let i=half+29;
    while(offset[i+1]<abs(x))i++;
    return x<0?2*half-i-1:i;
  }
  function height(x,z){
    const i=cell(x),j=cell(z),k=3*(j*N+i)+1;
    const a=(x-offset[i])/(offset[i+1]-offset[i]),b=(z-offset[j])/(offset[j+1]-offset[j]);
    const r=coord[k+3],l=coord[k+N*3];
    return a+b<1?coord[k]*(1-a-b)+a*r+b*l:coord[k+N*3+3]*(a+b-1)+(1-a)*l+(1-b)*r;
  }
  return (t,eye,center,sun,ux,uz,tx,tz,churn)=>{
    let n=0;
    for(let i=0;i<count;i++){
      const a=noise[i*3],b=noise[i*3+1],c=noise[i*3+2];
      let x,z,size,lum,stretch;
      if(i<glints){
        const time=t*(2.5+3*c)+137*i;
        const pulse=sin(time);
        if(pulse<.14)continue;
        const dist=1.36+13.2*a*a,across=(b-.5)*(.41*dist+.57)+.12*sin(time*.45);
        x=eye.x+sun.x*dist-uz*across;
        z=eye.z+sun.z*dist+ux*across;
        size=pulse*pulse*(.005+.0041*dist)*(.61+c);
        lum=.58+.6*pulse;
        stretch=.16+.55*a;
      }else{
        if(churn<.025)break;
        const age=(.81*t+c*17)%1;
        const aft=age*(1.9+.85*a)-.19;
        const offset=(i%2?1:-1)*(.287+.222*aft+.22*(b-.5)+.086*sin(t*4.2+123*i));
        x=center.x-tx*aft+tz*offset;z=center.z-tz*aft-tx*offset;
        const burst=churn*sin(age*PI);
        size=(.004+.014*a)*burst;
        lum=.29+burst*(.35+.31*b);
        stretch=.47+.61*b;
      }
      if(size<.002)continue;
      x-=mesh.position.x;z-=mesh.position.z;
      const y=height(x,z)+.003;
      const dx=-uz*size,dz=ux*size,up=size*stretch*.43;
      const k=n*12;
      pos[k]=x-dx;pos[k+1]=y;pos[k+2]=z-dz;
      pos[k+3]=x+dz*stretch;pos[k+4]=y+up;pos[k+5]=z-dx*stretch;
      pos[k+6]=x+dx;pos[k+7]=y;pos[k+8]=z+dz;
      pos[k+9]=x-dz*stretch;pos[k+10]=y-up;pos[k+11]=z+dx*stretch;
      for(let j=k;j<k+12;j+=3){
        col[j]=i<glints?lum:lum*.78;col[j+1]=lum;col[j+2]=i<glints?lum*.92:lum;
      }
      n++;
    }
    // Both renderers read the index attribute's full range.
    pos.fill(0,n*12);
    g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
    g.setDrawRange(0,n*6);
  };
}

export function makeSurface(scene){
  const g=new T.BufferGeometry(),offset=new Float32Array(N);
  const coord=new Float32Array(N*N*3),rgb=new Float32Array(coord.length);
  const slope=new Float32Array(N*N*2),uv=new Float32Array(N*N*2),wake=new Float32Array(N*N),idx=[];
  for(let i=0;i<N;i++){
    const d=abs(i-half);
    const dist=d<=29?d*.145:4.205+.145*1.28*(1.28**(d-29)-1)/.28;
    offset[i]=(i<half?-1:1)*(d===half?116:dist);
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=j*N+i;
    coord[3*a]=offset[i];coord[3*a+2]=offset[j];
    if(i<2*half&&j<2*half)idx.push(a,a+N,a+1,a+1,a+N,a+N+1);
  }
  const dynamic=(name,array,size)=>{
    const attr=new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage);
    g.setAttribute(name,attr);return attr;
  };
  const pos=dynamic('position',coord,3),color=dynamic('color',rgb,3),slopes=dynamic('seaSlope',slope,2);
  const texcoords=dynamic('uv',uv,2),froth=dynamic('froth',wake,1);
  g.setIndex(idx);g.computeBoundingSphere();g.boundingSphere.radius+=.2;
  const fine=ripples(),coast=coastLight(),light=coast.image.data;
  const mat=new T.MeshBasicMaterial({map:fine.shade,vertexColors:true,fog:false,depthWrite:true,toneMapped:false});
  mat.userData.sky=true;
  const sun=new T.Vector3(),phase=new T.Vector2(),course=new T.Vector2();
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uChop={value:fine.slope};
    shader.uniforms.uShore={value:coast};
    shader.uniforms.uCourse={value:course};
    shader.uniforms.uDrift={value:phase};
    shader.uniforms.uGlint={value:sun};
    shader.vertexShader='attribute vec2 seaSlope; attribute float froth; varying vec3 vSwell; varying vec3 vSurface;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      #include <project_vertex>
      vSwell=vec3(seaSlope,froth);
      vSurface=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 vSwell; varying vec3 vSurface; uniform sampler2D uChop; uniform sampler2D uShore; uniform vec2 uDrift; uniform vec2 uCourse; uniform vec3 uGlint;\n'+shader.fragmentShader.replace('#include <map_fragment>', '').replace(
      '#include <opaque_fragment>',`
      vec2 p=vSurface.xz;
      vec3 cap=texture2D(uChop,p*.132+uDrift).rgb-.5;
      vec3 smallWave=texture2D(uChop,p.yx*.249-uDrift.yx+.033*cap.xy).grb-.5;
      vec2 chop=cap.xy+.64*smallWave.xy;
      vec3 toView=cameraPosition-vSurface;
      float attenuation=1.-smoothstep(8.,61.,length(toView));
      vec3 viewRay=normalize(toView);
      vec3 surfN=normalize(vec3(vSwell.x-chop.x*.235,1.,vSwell.y-chop.y*.235));
      vec3 skyRay=reflect(-viewRay,surfN);
      vec2 lookup=vec2(.5+dot(skyRay.xz,vec2(-uCourse.y,uCourse.x))*.68,1.-skyRay.y*1.31);
      vec3 shore=texture2D(uShore,clamp(lookup,.003,.997)).rgb;
      float surfCos=max(.0,dot(viewRay,surfN));
      float fresnel=1.-clamp(surfCos,.0,1.);
      float reflectionWeight=(.035+.42*fresnel*fresnel*fresnel)*smoothstep(-.05,.17,skyRay.y);
      float capillary=dot(viewRay.xz,chop);
      float sunDot=dot(skyRay,uGlint);
      float reflection=smoothstep(.967,.999,sunDot);
      float sparkle=smoothstep(.9976,.99998,sunDot);
      float frothPattern=smoothstep(-.12,.4,cap.z+smallWave.z*.85);
      outgoingLight*=.885+attenuation*(capillary*.61+cap.z*.056);
      outgoingLight=mix(outgoingLight,shore*shore*vec3(.74,.84,.93),reflectionWeight*attenuation);
      outgoingLight+=attenuation*vec3(.31,.53,.63)*max(.0,capillary)*.23;
      outgoingLight+=attenuation*vec3(1.,.845,.66)*(reflection*.15+sparkle*.85);
      outgoingLight=mix(outgoingLight,vec3(.85,.96,.96),min(.9,vSwell.z*frothPattern*.79));
      #include <opaque_fragment>
    `);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.name='Superficie';mesh.visible=false;
  scene.add(mesh);
  const spray=makeSpray(mesh,offset,coord);

  // The travelling phases are separable. Precompute one row and column for
  // each wave instead of calling sin and cos at every vertex of the grid.
  const waves=[[.77,1.66,.0151],[-1.42,2.77,.0094],[3.77,-2.62,.0078],
    [1.71,7.23,.0047],[-7.73,6.83,.0032],[-6.6,14.21,.0021],[9.4,17.2,.0017]].map(([x,z,h])=>({
      x,z,h,rate:sqrt(9.81*sqrt(x*x+z*z)),sx:new Float32Array(N),cx:new Float32Array(N),sz:0,cz:0
    }));
  const detail=new Float32Array(N*N),perspective=new Float32Array(N*N);
  for(let j=0,a=0;j<N;j++)for(let i=0;i<N;i++,a++){
    const d=sqrt(offset[i]*offset[i]+offset[j]*offset[j]);
    detail[a]=1-ramp(3.9,10.4,d);
    perspective[a]=1/(1+.073*max(0,d-3.6));
  }
  let previous=-Infinity,prevX=0,prevZ=0,trailX=0,trailZ=-1,churn=0;
  function update(t,center,eye,speed=0){
    const mx=.48*center.x+.52*eye.x,mz=.48*center.z+.52*eye.z;
    mesh.position.set(mx,0,mz);
    const dx=center.x-eye.x,dz=center.z-eye.z,d=sqrt(dx*dx+dz*dz);
    const ux=d>.02?dx/d:0,uz=d>.02?dz/d:-1;
    course.set(ux,uz);
    const tilt=min(.49,.273*(globalThis.innerWidth||16)/(globalThis.innerHeight||9)),aim=sqrt(1-tilt*tilt);
    sun.set(aim*ux+tilt*uz,.289,aim*uz-tilt*ux).normalize();
    phase.set(-.018*t,.036*t);
    const dt=t-previous,ddx=center.x-prevX,ddz=center.z-prevZ,travel=sqrt(ddx*ddx+ddz*ddz);
    if(dt>.43||dt<0||travel>3){
      trailX=ux;trailZ=uz;churn=speed;
    }else{
      const amount=1-Math.exp(-dt*7);
      if(travel>.002){
        trailX+=(ddx/travel-trailX)*amount;
        trailZ+=(ddz/travel-trailZ)*amount;
      }
      churn+=(speed-churn)*(1-Math.exp(-dt*(speed<churn?3:7)));
    }
    previous=t;prevX=center.x;prevZ=center.z;
    const norm=1/max(.13,sqrt(trailX*trailX+trailZ*trailZ)),tx=trailX*norm,tz=trailZ*norm;
    const startFoam=min(1,max(0,churn))*(.54+.46*ramp(-.42,-.22,center.y));
    for(let m=0;m<waves.length;m++){
      const w=waves[m];
      for(let i=0;i<N;i++){
        const a=(mx+offset[i])*w.x-t*w.rate+1.71*m;
        w.sx[i]=w.h*sin(a);w.cx[i]=w.h*cos(a);
      }
    }
    const eyeHeight=max(.04,eye.y),low=1-ramp(.06,.18,eyeHeight);
    // Keep near UVs on the same patch of water as the camera travels by
    // shifting the origin by whole texture periods, never by fractional cells.
    const u0=.081*t-4.8*Math.round((mx+.081*t)/4.8),v0=-.142*t-4.8*Math.round((mz-.142*t)/4.8);
    const texScale=128/(4.8*(fine.shade.image.width-1));
    for(let j=0,k=0;j<N;j++){
      const z=mz+offset[j],vz=eye.z-z,rz=z-center.z;
      for(let m=0;m<waves.length;m++){
        const w=waves[m];w.sz=sin(z*w.z);w.cz=cos(z*w.z);
      }
      for(let i=0;i<N;i++,k++){
        const x=mx+offset[i],vx=eye.x-x,rx=x-center.x;
        const quality=detail[k],q2=quality*quality;
        let y=0,nx=0,nz=0;
        for(let m=0;m<waves.length;m++){
          const w=waves[m],strength=m<2?.37+.63*quality:m===2?quality:q2;
          const s=(w.sx[i]*w.cz+w.cx[i]*w.sz)*strength;
          const c=(w.cx[i]*w.cz-w.sx[i]*w.sz)*strength;
          y+=s;nx-=w.x*c;nz-=w.z*c;
        }
        let foam=0,shadow=0;
        const r2=rx*rx+rz*rz;
        if(r2<13){
          const r=sqrt(r2),fade=ramp(.12,.43,r)*(1-ramp(.37,2.08,r));
          const angle=12.8*r-5.31*t+.57*sin(3.3*rx-1.42*rz+.51*t);
          const crest=sin(angle),force=.088*fade*cos(angle)/max(.01,r);
          y+=.0069*fade*crest;nx-=rx*force;nz-=rz*force;
          foam=fade*ramp(.53,1,crest)*(.12+.085*sin(9.4*rx+4.7*rz-1.1*t));
          shadow=(1-ramp(.07,.88,r2))*.41;
          if(startFoam>.002){
            const aft=-rx*tx-rz*tz,side=rx*tz-rz*tx;
            const envelope=startFoam*ramp(-.5,.15,aft)*(1-ramp(.69,3.34,aft));
            const turbulent=sin(9.18*aft+7.13*side-7.82*t)+.64*sin(11.62*side+5.88*t-2.14*aft);
            const path=abs(side)-(.285+.216*aft+.046*turbulent);
            const streak=envelope*(1-ramp(.025,.25+.048*aft,abs(path)));
            const core=envelope*(1-ramp(.025,.41,abs(side)))*ramp(.25,.78,aft);
            const frothy=.51+.29*turbulent;
            foam+=max(0,frothy)*(streak*.97+core*.43);
            const lift=sin(14.1*path-1.15*t);
            y+=.011*streak+.0062*core*lift;
            const surge=streak*lift*(side<0?-1:1)*.093;
            nx+=surge*tz;nz-=surge*tx;
          }
        }
        // At the instant the lens emerges, keep the near clipping plane clear
        // of a crest without flattening the swell beyond the lens.
        if(low>0){
          const smooth=low*(1-ramp(.115,1.16,vx*vx+vz*vz));
          y=y*(1-.98*smooth)-.021*smooth;
          nx*=1-.81*smooth;nz*=1-.81*smooth;
        }
        const p=3*k;
        coord[p+1]=y;slope[2*k]=nx;slope[2*k+1]=nz;wake[k]=foam;
        uv[2*k]=rampUV(.5+(mx+u0+(offset[i]+nx*.48+nz*.19+y*5.4)*perspective[k])*texScale);
        uv[2*k+1]=rampUV(.5+(mz+v0+(offset[j]+nz*.39-nx*.24+y*4.5)*perspective[k])*texScale);
        const dy=eyeHeight-y,d2=vx*vx+vz*vz+dy*dy;
        const inv=1/sqrt(d2),up=dy*inv;
        const n2=1+nx*nx+nz*nz;
        const incidence=(vx*nx+vz*nz+dy)*inv/n2;
        const sy=2*incidence-up,sx=2*incidence*nx-vx*inv,sz=2*incidence*nz-vz*inv;
        const sunDot=sx*sun.x+sy*sun.y+sz*sun.z;
        const distance=ramp(11,70,d2*inv);
        const sheen=1-ramp(.025,.85,sy);
        const band=ramp(.036,.26,sy)*(1-ramp(.26,.65,sy));
        const sparkle=ramp(.967,.9999,sunDot);
        const glint=(.132*sparkle*sparkle+.39*ramp(.9971,1,sunDot))*(1-distance);
        const shade=(1-shadow)*(1+.094*quality+y*3+quality*(sy-up)*.87);
        const edge=quality*ramp(.052,.37,sy-up),swash=edge*edge*edge;
        const fx=95*rampUV(.5+.68*(sz*ux-sx*uz)),fy=23*rampUV(1-1.31*sy);
        const li=((fy|0)*96+(fx|0))*4;
        const graze=1-rampUV(incidence);
        const shine=(.023+.298*graze*graze*graze)*ramp(-.04,.18,sy)*(1-shadow);
        const water=1-shine,sky=shine/65025;
        const rr=water*(swash*.163+shade*(.0012+.016*sheen+.01*band))+glint+foam*.36+light[li]**2*sky*.77;
        const gg=water*(swash*.207+shade*(.067+.202*up+.027*sheen+.042*band))+glint*.84+foam*.415+light[li+1]**2*sky*.85;
        const bb=water*(swash*.237+shade*(.099+.126*up+.076*sheen+.078*band))+glint*.65+foam*.39+light[li+2]**2*sky;
        rgb[p]=1.25*(rr+(.069-rr)*distance);
        rgb[p+1]=1.23*(gg+(.195-gg)*distance);
        rgb[p+2]=1.21*(bb+(.345-bb)*distance);
      }
    }
    spray(t,eye,center,sun,ux,uz,tx,tz,startFoam);
    pos.needsUpdate=color.needsUpdate=slopes.needsUpdate=texcoords.needsUpdate=froth.needsUpdate=true;
  }
  return {mesh,update};
}
function rampUV(u){return min(1,max(0,u))}
