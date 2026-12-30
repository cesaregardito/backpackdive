import * as THREE from './three.module.js';

// Software fallback for browsers without WebGL. It consumes the same animated
// scene graph. Project each shared vertex once, clip at the near plane, then
// draw horizontal spans with interpolated light, fog and reciprocal depth.
export function makeCPU(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});
  const sheet=document.createElement('canvas'),out=sheet.getContext('2d');
  let W=0,H=0,frame,pixel,Z;
  function setSize(w,h){
    w=Math.max(w|0,1);h=Math.max(h|0,1);
    if(w===W&&h===H)return;
    W=canvas.width=sheet.width=w;H=canvas.height=sheet.height=h;
    frame=out.createImageData(W,H);
    pixel=new Uint32Array(frame.data.buffer);Z=new Float32Array(W*H);
  }
  const P=new THREE.Matrix4(),M=new THREE.Matrix4(),inst=new THREE.Matrix4(),world=new THREE.Matrix4();
  const nm=new THREE.Matrix3(),frustum=new THREE.Frustum(),ball=new THREE.Sphere();
  let F=new Float32Array(65536*8),C=new Uint8Array(65536),N=0;
  let near,far,fr,fg,fb,density;
  let tex=null,tw=0,th=0,panorama=false;
  // At a few pixels across, many fish details collapse into the same sample.
  // Cache a small remapped index buffer for distant rigid coloured meshes.
  const coarse=new WeakMap();
  function distant(g){
    if(coarse.has(g))return coarse.get(g);
    const a=g.attributes,v=a.position.array,c=a.color.array,n=a.normal.array;
    const remap=new Uint32Array(a.position.count),occupied=new Int32Array(14*14*14);
    const points=[],normals=[],colors=[],count=[],ix=[];
    const center=g.boundingSphere.center,scale=6/g.boundingSphere.radius;
    let size=0;
    for(let i=0,k=0;i<remap.length;i++,k+=3){
      const x=(6.1+(v[k]-center.x)*scale)|0,y=(6.1+(v[k+1]-center.y)*scale)|0,z=(6.1+(v[k+2]-center.z)*scale)|0;
      const key=x+14*(y+14*z);
      if(!occupied[key]){
        occupied[key]=++size;points.push(0,0,0);normals.push(0,0,0);colors.push(0,0,0);count.push(0);
      }
      const j=remap[i]=occupied[key]-1;count[j]++;
      for(let d=0;d<3;d++){points[j*3+d]+=v[k+d];colors[j*3+d]+=c[k+d];normals[j*3+d]+=n[k+d]}
    }
    for(let j=0;j<size;j++)for(let d=0;d<3;d++){
      points[j*3+d]/=count[j];colors[j*3+d]/=count[j];
    }
    const idx=g.index?.array,total=idx?idx.length:remap.length;
    for(let i=0;i<total;i+=3){
      const r=remap[idx?idx[i]:i],s=remap[idx?idx[i+1]:i+1],t=remap[idx?idx[i+2]:i+2];
      if(r!==s&&s!==t&&r!==t)ix.push(r,s,t);
    }
    const result={attributes:{position:{array:new Float32Array(points),count:size},
      color:{array:new Float32Array(colors)},normal:{array:new Float32Array(normals)}},index:{array:new Uint16Array(ix)}};
    coarse.set(g,result);return result;
  }
  const fixedLight=new WeakMap();
  // The reef and grass keep the same normals; only the camera and current move.
  function bakedLight(g,co,n){
    let out=fixedLight.get(g);
    if(out)return out;
    out=new Float32Array(co.length);
    for(let i=0;i<co.length;i+=3){
      const h=n[i+1],sun=Math.max(0,n[i]*.39+h*.86+n[i+2]*.33);
      out[i]=co[i]*(.43+.2*h+.68*sun);
      out[i+1]=co[i+1]*(.55+.18*h+.61*sun);
      out[i+2]=co[i+2]*(.69+.14*h+.45*sun);
    }
    fixedLight.set(g,out);
    return out;
  }
  const gamma=new Float32Array(8192);
  for(let i=0;i<gamma.length;i++){
    const c=Math.min(1,i/4096);
    gamma[i]=Math.min(255,255*(c<.0031308?c*12.92:1.055*Math.pow(c,1/2.4)-.055)+.47);
  }
  const fog=new Float32Array(4096);
  for(let i=0;i<fog.length;i++)fog[i]=Math.exp(-((i/1024)**2));

  // Vertices are [x,y,1/z,R,G,B,u/z,v/z]. The edge deltas are shared by all
  // scanlines, keeping the opaque colour path very small for mobile browsers.
  function fill(a,b,c,side){
    const f=F;
    let ax=f[a],ay=f[a+1],bx=f[b],by=f[b+1],cx=f[c],cy=f[c+1];
    if((Math.ceil(ax)===Math.ceil(bx)&&Math.ceil(ax)===Math.ceil(cx))||
       (Math.ceil(ay)===Math.ceil(by)&&Math.ceil(ay)===Math.ceil(cy)))return;
    let det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(side===0?det>=-.035:side===1?det<=.035:Math.abs(det)<.035)return;
    if(ay>by){let t=a;a=b;b=t;t=ax;ax=bx;bx=t;t=ay;ay=by;by=t;det=-det}
    if(by>cy){let t=b;b=c;c=t;t=bx;bx=cx;cx=t;t=by;by=cy;cy=t;det=-det}
    if(ay>by){let t=a;a=b;b=t;t=ax;ax=bx;bx=t;t=ay;ay=by;by=t;det=-det}
    const low=ay<0?0:Math.ceil(ay),high=cy>H?H:Math.ceil(cy);
    if(low>=high)return;
    const dy=1/(cy-ay),inv=1/det,long=(cx-ax)*dy;
    const v=(cy-ay)*inv,u=(ay-by)*inv;
    const az=f[a+2],ar=f[a+3],ag=f[a+4],ab=f[a+5];
    const dz=(f[b+2]-az)*v+(f[c+2]-az)*u,
          dr=(f[b+3]-ar)*v+(f[c+3]-ar)*u,
          dg=(f[b+4]-ag)*v+(f[c+4]-ag)*u,
          db=(f[b+5]-ab)*v+(f[c+5]-ab)*u;
    const tz=(f[c+2]-az)*dy,tr=(f[c+3]-ar)*dy,tg=(f[c+4]-ag)*dy,tb=(f[c+5]-ab)*dy;
    const au=f[a+6],av=f[a+7];
    const du=(f[b+6]-au)*v+(f[c+6]-au)*u,dv=(f[b+7]-av)*v+(f[c+7]-av)*u;
    const tu=(f[c+6]-au)*dy,tv=(f[c+7]-av)*dy;
    const k1=by===ay?0:(bx-ax)/(by-ay),k2=cy===by?0:(cx-bx)/(cy-by);
    const depth=Z,dst=pixel,t=tex;
    for(let y=low;y<high;y++){
      const s=y-ay,edge=ax+s*long,other=y<by?ax+s*k1:bx+(y-by)*k2;
      let l=Math.ceil(Math.min(edge,other)),r=Math.ceil(Math.max(edge,other));
      if(l<0)l=0;
      if(r>W)r=W;
      if(l>=r)continue;
      const shift=l-edge;
      let z=az+s*tz+shift*dz,red=ar+s*tr+shift*dr,green=ag+s*tg+shift*dg,blue=ab+s*tb+shift*db;
      let p=y*W+l,end=y*W+r;
      if(t){
        let iw=au+s*tu+shift*du,jw=av+s*tv+shift*dv;
        const weight=panorama?1/255:fog[Math.min(4095,(density/(z+dz*(end-p)*.5))|0)]/255;
        for(;p<end;p++,z+=dz,red+=dr,green+=dg,blue+=db,iw+=du,jw+=dv){
          if(panorama?depth[p]>0:z<=depth[p])continue;
          if(!panorama)depth[p]=z;
          const d=1/z, x=iw*d, y=jw*d, i=x|0, j=y|0;
          const idx=(j*tw+i)*4;
          let rr=t[idx],gg=t[idx+1],bb=t[idx+2];
          if((panorama||(W*H>300000&&z>.114))&&i<tw-1&&j<th-1){
            const dx=x-i,dy=y-j,idx2=idx+tw*4;
            rr+=dx*(t[idx+4]-rr);gg+=dx*(t[idx+5]-gg);bb+=dx*(t[idx+6]-bb);
            rr+=dy*(t[idx2]+dx*(t[idx2+4]-t[idx2])-rr);
            gg+=dy*(t[idx2+1]+dx*(t[idx2+5]-t[idx2+1])-gg);
            bb+=dy*(t[idx2+2]+dx*(t[idx2+6]-t[idx2+2])-bb);
          }
          dst[p]=0xff000000|(red*(1+(rr-255)*weight))|((green*(1+(gg-255)*weight))<<8)|((blue*(1+(bb-255)*weight))<<16);
        }
      } else {
        for(;p<end;p++,z+=dz,red+=dr,green+=dg,blue+=db){
          if(z<=depth[p])continue;
          depth[p]=z;dst[p]=0xff000000|red|(green<<8)|(blue<<16);
        }
      }
    }
  }

  // Clip before dividing by depth to avoid holes when a rock crosses the lens.
  function cut(dst,a,b){
    const za=1/F[a+2],zb=1/F[b+2],k=(near-za)/(zb-za),j=1-k;
    const sa=za*j/near,sb=zb*k/near;
    F[dst]=F[a]*sa+F[b]*sb;F[dst+1]=F[a+1]*sa+F[b+1]*sb;
    F[dst+2]=1/near;
    for(let i=3;i<=5;i++)F[dst+i]=F[a+i]*j+F[b+i]*k;
    F[dst+6]=F[a+6]*sa+F[b+6]*sb;F[dst+7]=F[a+7]*sa+F[b+7]*sb;
  }
  function clipped(a,b,c,side){
    // Put the lone inside or outside vertex at a.
    const ma=C[a]&16,mb=C[b]&16,mc=C[c]&16;
    if(ma===mb){let q=a;a=c;c=b;b=q;}
    else if(ma===mc){let q=a;a=b;b=c;c=q;}
    const outside=C[a]&16;
    a*=8;b*=8;c*=8;
    let s=N*8;
    cut(s,a,b);cut(s+8,a,c);
    if(outside){fill(s,b,c,side);fill(s,c,s+8,side)}
    else fill(a,s,s+8,side);
  }

  function draw(g,mat,matrix,ic,ii){
    if(!g.boundingSphere)g.computeBoundingSphere();
    ball.copy(g.boundingSphere).applyMatrix4(matrix);
    if(!frustum.intersectsSphere(ball))return;
    const e=P.elements,bc=ball.center;
    const depth=e[3]*bc.x+e[7]*bc.y+e[11]*bc.z+e[15];
    if(depth-ball.radius>far||depth>H*ball.radius*1.31)return;
    if(depth>0&&H*ball.radius<depth*16&&g.attributes.position?.count>450&&g.attributes.color&&
       g.attributes.normal&&(mat.isMeshStandardMaterial||mat.isMeshPhongMaterial)&&g.attributes.position.usage===THREE.StaticDrawUsage)g=distant(g);
    const pos=g.attributes.position;
    if(!pos||pos.isInterleavedBufferAttribute)return;
    N=pos.count;
    if(N+2>C.length){C=new Uint8Array(N*2);F=new Float32Array(N*16)}
    const q=M.multiplyMatrices(P,matrix).elements;
    const n=nm.getNormalMatrix(matrix).elements;
    const rgb=mat.color,er=mat.emissive?.r||0,eg=mat.emissive?.g||0,eb=mat.emissive?.b||0;
    const r=(rgb?.r??1)*(ic?ic[ii]:1),g0=(rgb?.g??1)*(ic?ic[ii+1]:1),b=(rgb?.b??1)*(ic?ic[ii+2]:1);
    const a=pos.array,no=mat.isMeshBasicMaterial?null:g.attributes.normal?.array;
    const co=mat.vertexColors?g.attributes.color?.array:null;
    panorama=!!mat.userData?.panorama;
    const uv=g.attributes.uv?.array,img=mat.map?.image;
    tex=img?.data&&uv&&img.data.length===img.width*img.height*4?img.data:null;
    if(tex){tw=img.width;th=img.height}
    const f=F,mask=C,w=W*.5,h=H*.5;
    const fogK=mat.fog===false?0:density;
    const shade=gamma;
    const baked=mat.isMeshLambertMaterial&&co&&no&&n[0]===1&&n[4]===1&&n[8]===1?bakedLight(g,co,no):null;
    // The light and view are smooth across each triangle.
    for(let i=0,j=0,k=0;i<N;i++,j+=3,k+=8){
      const x=a[j],y=a[j+1],z=a[j+2];
      const px=q[0]*x+q[4]*y+q[8]*z+q[12],py=q[1]*x+q[5]*y+q[9]*z+q[13];
      let d=q[3]*x+q[7]*y+q[11]*z+q[15];
      if(Math.abs(d)<.00001)d=.00001;
      const inv=1/d;
      mask[i]=(px< -d?1:0)|(px>d?2:0)|(py< -d?4:0)|(py>d?8:0)|(d<near?16:0)|(d>far?32:0);
      f[k]=w*(px*inv+1)-.5;f[k+1]=h*(1-py*inv)-.5;f[k+2]=inv;
      if(baked){
        const visibility=fog[Math.min(4095,Math.max(0,(d*fogK)|0))],aerial=1-visibility;
        f[k+3]=shade[Math.min(8191,((baked[j]*visibility+fr*aerial)*4096)|0)];
        f[k+4]=shade[Math.min(8191,((baked[j+1]*visibility+fg*aerial)*4096)|0)];
        f[k+5]=shade[Math.min(8191,((baked[j+2]*visibility+fb*aerial)*4096)|0)];
        if(tex){f[k+6]=uv[i*2]*(tw-1)*inv;f[k+7]=uv[i*2+1]*(th-1)*inv}
        continue;
      }
      let R=r,G=g0,B=b;
      if(co){R*=co[j];G*=co[j+1];B*=co[j+2]}
      if(no){
        const nx=no[j],ny=no[j+1],nz=no[j+2];
        const u=n[0]*nx+n[3]*ny+n[6]*nz,v=n[1]*nx+n[4]*ny+n[7]*nz,t=n[2]*nx+n[5]*ny+n[8]*nz;
        const s=1/Math.sqrt(u*u+v*v+t*t+1e-14);
        const hemi=v*s,sun=Math.max(0,(u*.39+v*.86+t*.33)*s);
        R*=.43+.2*hemi+.68*sun;
        G*=.55+.18*hemi+.61*sun;
        B*=.69+.14*hemi+.45*sun;
      }
      const visibility=fog[Math.min(4095,Math.max(0,(d*fogK)|0))],aerial=1-visibility;
      f[k+3]=shade[Math.min(8191,((R+er)*visibility+fr*aerial)*4096|0)];
      f[k+4]=shade[Math.min(8191,((G+eg)*visibility+fg*aerial)*4096|0)];
      f[k+5]=shade[Math.min(8191,((B+eb)*visibility+fb*aerial)*4096|0)];
      if(tex){f[k+6]=uv[i*2]*(tw-1)*inv;f[k+7]=uv[i*2+1]*(th-1)*inv}
    }
    const idx=g.index?.array,limit=idx?idx.length:N;
    let side=mat.side;
    if(side!==2&&matrix.determinant()<0)side=1-side;
    for(let i=0;i<limit;i+=3){
      const a=idx?idx[i]:i,b=idx?idx[i+1]:i+1,c=idx?idx[i+2]:i+2;
      const m=mask[a],j=mask[b],k=mask[c];
      if(m&j&k)continue;
      if((m|j|k)&16)clipped(a,b,c,side);
      else fill(a*8,b*8,c*8,side);
    }
  }
  function processMesh(o){
    if(!o.isMesh||o.userData.skipCPU)return;
    const g=o.geometry,mat=o.material;
    if(!g||!mat||!mat.visible||mat.isShaderMaterial||mat.opacity<.49)return;
    if(o.isInstancedMesh){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,inst);
        world.multiplyMatrices(o.matrixWorld,inst);
        draw(g,mat,world,o.instanceColor?.array,i*3);
      }
    }else draw(g,mat,o.matrixWorld,null,0);
  }
  function render(scene,camera,time,backgroundFn,overlayFn){
    if(!W)setSize(canvas.width,canvas.height);
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    P.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(P);
    near=Math.max(.04,camera.near);
    const mist=scene.fog;
    fr=mist?.color.r||0;fg=mist?.color.g||0;fb=mist?.color.b||0;
    density=(mist?.density??(mist?1.63/mist.far:0))*1024;
    far=Math.min(camera.far,density>0?1740/density:1e6);
    pixel.fill(0);Z.fill(0);
    scene.traverseVisible(processMesh);
    ctx.save();
    if(backgroundFn)backgroundFn(ctx,W,H);
    else {ctx.fillStyle=scene.background?.isColor?scene.background.getStyle():'#046f95';ctx.fillRect(0,0,W,H)}
    ctx.restore();
    out.putImageData(frame,0,0);ctx.drawImage(sheet,0,0);
    if(overlayFn){ctx.save();overlayFn(ctx,W,H);ctx.restore()}
  }
  return {setSize,render};
}
