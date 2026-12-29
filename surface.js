import * as T from './three.module.js';

// The grid follows the camera. All wave phases are evaluated in world metres,
// so the water keeps moving independently of the swimmer and the camera.
const {sin,cos,sqrt,max,min,abs,PI}=Math;
const half=49,N=half*2+1;
function ramp(a,b,x){
  const u=min(1,max(0,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

// A repeatable, two-channel capillary slope field for the fine reflections.
// The geometry and its broad reflections work without a shader as well.
function ripples(){
  const n=128,bytes=new Uint8Array(n*n*4);
  const modes=[[6,9,1],[-3,14,.86],[7,-14,.76],[13,17,.74],[-16,22,.58],
    [23,13,.44],[27,-24,.49],[5,33,.52],[29,34,.39],[31,-19,.33],[-37,9,.31],[15,45,.28]];
  for(let i=0,k=0;i<n;i++)for(let j=0;j<n;j++,k+=4){
    let u=0,v=0;
    for(let b=0;b<modes.length;b++){
      const m=modes[b],x=m[0],z=m[1],a=sin((i*x+j*z)*(2*PI/n)+2.23*b)*m[2]/sqrt(x*x+z*z);
      u+=x*a;v+=z*a;
    }
    bytes[k]=min(255,max(0,128+u*44));bytes[k+1]=min(255,max(0,128+v*44));bytes[k+3]=255;
  }
  const texture=new T.DataTexture(bytes,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function makeSurface(scene){
  const g=new T.BufferGeometry(),offset=new Float32Array(N);
  const coord=new Float32Array(N*N*3),rgb=new Float32Array(coord.length);
  const slope=new Float32Array(N*N*2),idx=[];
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
  g.setIndex(idx);g.computeBoundingSphere();g.boundingSphere.radius+=.2;
  const mat=new T.MeshBasicMaterial({vertexColors:true,fog:false,depthWrite:true,toneMapped:false});
  mat.userData.sky=true;
  const sun=new T.Vector3(),phase=new T.Vector2();
  let fine;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uChop={value:fine??(fine=ripples())};
    shader.uniforms.uDrift={value:phase};
    shader.uniforms.uGlint={value:sun};
    shader.vertexShader='attribute vec2 seaSlope; varying vec2 vSlope; varying vec3 vSurface;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      #include <project_vertex>
      vSlope=seaSlope;
      vSurface=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    shader.fragmentShader='varying vec2 vSlope; varying vec3 vSurface; uniform sampler2D uChop; uniform vec2 uDrift; uniform vec3 uGlint;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      vec2 chop=texture2D(uChop,vSurface.xz*.147+uDrift).rg-.5;
      chop+=(texture2D(uChop,vSurface.zx*.223-uDrift.yx).gr-.5)*.62;
      vec3 toView=cameraPosition-vSurface;
      float attenuation=1.-smoothstep(8.,53.,length(toView));
      vec3 viewRay=normalize(toView);
      vec3 surfN=normalize(vec3(vSlope.x-chop.x*.215,1.,vSlope.y-chop.y*.215));
      vec3 skyRay=reflect(-viewRay,surfN);
      float capillary=dot(viewRay.xz,chop);
      float sunDot=dot(skyRay,uGlint);
      float reflection=smoothstep(.979,.999,sunDot);
      float sparkle=smoothstep(.9986,.99996,sunDot);
      outgoingLight*=1.+attenuation*capillary*.6;
      outgoingLight+=attenuation*vec3(.30,.46,.56)*max(.0,capillary)*.3;
      outgoingLight+=attenuation*vec3(1.,.84,.61)*(reflection*.075+sparkle*1.28);
      #include <opaque_fragment>
    `);
  };
  const mesh=new T.Mesh(g,mat);
  mesh.name='Superficie';mesh.visible=false;
  scene.add(mesh);

  // The travelling phases are separable. Precompute one row and column for
  // each wave instead of calling sin and cos at every vertex of the grid.
  const waves=[[.77,1.66,.0151],[-1.42,2.77,.0094],[3.77,-2.62,.0078],
    [1.71,7.23,.0047],[-7.73,6.83,.0032],[-6.6,14.21,.0021],[9.4,17.2,.0017]].map(([x,z,h])=>({
      x,z,h,rate:sqrt(9.81*sqrt(x*x+z*z)),sx:new Float32Array(N),cx:new Float32Array(N),sz:0,cz:0
    }));
  const detail=new Float32Array(N*N);
  for(let j=0,a=0;j<N;j++)for(let i=0;i<N;i++,a++){
    detail[a]=1-ramp(3.9,10.4,sqrt(offset[i]*offset[i]+offset[j]*offset[j]));
  }
  function update(t,center,eye){
    const mx=.48*center.x+.52*eye.x,mz=.48*center.z+.52*eye.z;
    mesh.position.set(mx,0,mz);
    const dx=center.x-eye.x,dz=center.z-eye.z,d=sqrt(dx*dx+dz*dz);
    const ux=d>.02?dx/d:0,uz=d>.02?dz/d:-1;
    const tilt=min(.49,.273*(globalThis.innerWidth||16)/(globalThis.innerHeight||9)),aim=sqrt(1-tilt*tilt);
    sun.set(aim*ux+tilt*uz,.307,aim*uz-tilt*ux).normalize();
    phase.set(-.018*t,.036*t);
    for(let m=0;m<waves.length;m++){
      const w=waves[m];
      for(let i=0;i<N;i++){
        const a=(mx+offset[i])*w.x-t*w.rate+1.71*m;
        w.sx[i]=w.h*sin(a);w.cx[i]=w.h*cos(a);
      }
    }
    const eyeHeight=max(.08,eye.y);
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
        let wake=0,shadow=0;
        const r2=rx*rx+rz*rz;
        if(r2<5.29){
          const r=sqrt(r2),fade=ramp(.12,.45,r)*(1-ramp(.36,2.3,r));
          const angle=12.8*r-5.31*t+.57*sin(3.3*rx-1.42*rz+.51*t);
          const crest=sin(angle),force=.122*fade*cos(angle)/max(.01,r);
          y+=.0095*fade*crest;nx-=rx*force;nz-=rz*force;
          wake=fade*ramp(.45,1,crest)*(.55+.44*sin(9.4*rx+4.7*rz-1.1*t));
          shadow=(1-ramp(.06,.97,r2))*.54;
        }
        const p=3*k;
        coord[p+1]=y;slope[2*k]=nx;slope[2*k+1]=nz;
        const dy=eyeHeight-y,d2=vx*vx+vz*vz+dy*dy;
        const inv=1/sqrt(d2),up=dy*inv;
        const n2=1+nx*nx+nz*nz;
        const incidence=(vx*nx+vz*nz+dy)*inv/n2;
        const reflectedY=2*incidence-up;
        const sunDot=2*incidence*(sun.x*nx+sun.y+sun.z*nz)-(sun.x*vx+sun.y*dy+sun.z*vz)*inv;
        const distance=ramp(13,73,d2*inv);
        const sheen=(1-ramp(.04,.77,reflectedY))*(1-ramp(.73,.97,up));
        const reflection=quality*(reflectedY-up)*1.12;
        const band=ramp(.04,.26,reflectedY)*(1-ramp(.27,.58,reflectedY));
        const glitter=ramp(.968,.99999,sunDot),flash=glitter*glitter*glitter;
        const glint=(.13*flash+.57*ramp(.9983,1,sunDot))*(1-distance);
        const shade=(1-shadow)*(1+.12*quality+y*3.1+reflection);
        const light=quality*ramp(.067,.37,reflectedY-up);
        const swash=light*light*light;
        const rr=swash*.163+shade*(.0017+.034*sheen+.026*band)+glint+wake*.15;
        const gg=swash*.229+shade*(.088+.117*up+.052*sheen+.056*band)+glint*.81+wake*.24;
        const bb=swash*.242+shade*(.14+.055*up+.115*sheen+.101*band)+glint*.58+wake*.21;
        rgb[p]=rr+(.061-rr)*distance;
        rgb[p+1]=gg+(.181-gg)*distance;
        rgb[p+2]=bb+(.305-bb)*distance;
      }
    }
    pos.needsUpdate=color.needsUpdate=slopes.needsUpdate=true;
  }
  return {mesh,update};
}
