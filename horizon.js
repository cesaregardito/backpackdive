import * as T from './three.module.js'

// Fixed bearings in world space. One texel on the horizon spans
// the same angle in landscape and portrait, including across north.
export const north=.331, shoreRange=1220
const tau=2*Math.PI,width=4096,half=width/2,height=652,waterline=464
const pixelsPerRadian=width/tau
export const lightWidth=256,lightHeight=32,lightSlope=waterline/pixelsPerRadian

function canvas(w,h){
 const result=document.createElement('canvas')
 result.width=w;result.height=h
 return result
}
function skyStrip(reflection,limit){
 const sheet=canvas(width,height),g=sheet.getContext('2d',{willReadFrequently:true})
 const coast=document.getElementById?.('coast'),islands=document.getElementById?.('isles')
 const tw=Math.min(width,limit),th=Math.round(height*tw/width)
 const data=new Uint8Array(tw*th*4),map=new T.DataTexture(data,tw,th)
 map.colorSpace=T.SRGBColorSpace
 map.wrapS=T.RepeatWrapping
 map.generateMipmaps=true
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 function upload(){
  let target=g
  if(tw<width){
   target=canvas(tw,th).getContext('2d',{willReadFrequently:true})
   target.drawImage(sheet,0,0,tw,th)
  }
  const view=target.getImageData(0,0,tw,th)
  if(view?.data?.length===data.length)data.set(view.data)
  map.needsUpdate=true
  const mini=canvas(lightWidth,lightHeight).getContext('2d',{willReadFrequently:true})
  mini.drawImage(sheet,0,0,width,waterline,0,0,lightWidth,lightHeight)
  const blur=mini.getImageData(0,0,lightWidth,lightHeight)
  if(blur?.data?.length===reflection.image.data.length)reflection.image.data.set(blur.data)
  reflection.needsUpdate=true
 }
 function paint(){
  if(sheet.width===1)return
  if(!coast?.naturalWidth||!islands?.naturalWidth){
   const sky=g.createLinearGradient(0,0,0,waterline)
   sky.addColorStop(0,'#2c81c8');sky.addColorStop(1,'#d7f0ff')
   g.fillStyle=sky;g.fillRect(0,0,width,waterline)
   g.fillStyle='#267198';g.fillRect(0,waterline,width,height-waterline)
   for(let j=0;j<16;j++){
    const x=(j+.5)*width/16
    g.fillStyle=j%3?'#688fa3':'#a2b9c9'
    g.beginPath();g.ellipse(x,waterline,102+54*Math.cos(j*2.7),39+30*Math.sin(j*1.6),0,Math.PI,tau);g.fill()
   }
   upload()
   return
  }
  // Both panels have open water at their ends. Feather only this overlap,
  // aligning their different waterlines before projecting onto the cylinder.
  const blend=124,w=half+blend
  const draw=(tex,x,y)=>{
   const scale=w/tex.naturalWidth
   g.drawImage(tex,x,waterline-y*scale,w,scale*tex.naturalHeight)
  }
  draw(coast,-blend/2,513)
  draw(coast,width-blend/2,513)
  const x0=half-blend/2
  g.save()
  g.beginPath();g.rect(x0+blend,0,w-2*blend,height);g.clip()
  draw(islands,x0,484)
  g.restore()
  for(let i=0;i<blend;i++){
   const k=(i+.5)/blend
   g.save();g.globalAlpha=k*k*(3-2*k)
   g.beginPath();g.rect(x0+i,0,1,height);g.rect(blend/2-1-i,0,1,height);g.rect(width+blend/2-1-i,0,1,height);g.clip()
   draw(islands,x0,484);draw(islands,x0-width,484)
   g.restore()
  }
  upload()
  sheet.width=sheet.height=1
 }
 for(const source of [coast,islands])if(source&&!source.naturalWidth)source.addEventListener('load',paint,{once:true})
 paint()
 return map
}

export function makeHorizon(scene){
 const reflection=new T.DataTexture(new Uint8Array(lightWidth*lightHeight*4),lightWidth,lightHeight)
 reflection.wrapS=T.RepeatWrapping
 reflection.minFilter=reflection.magFilter=T.LinearFilter
 // A low-poly cylinder projects the distant scenery with the exact same
 // perspective matrix as the boat, including pitch and changes of FOV.
 // Render a scaled copy around the eye to stay inside the far clip plane.
 const radius=60,segments=256,vertices=[],uv=[],faces=[]
 const bands=[[2,0],[lightSlope,0],[0,waterline],[-.094,waterline+59],[-.23,waterline+105],[-.55,waterline+148],[-1.4,height-1],[-3,height-1]]
 for(let i=0;i<=segments;i++){
  const u=i/segments,angle=(u-north)*tau
  const x=radius*Math.sin(angle),z=-radius*Math.cos(angle)
  for(let j=0;j<bands.length;j++){
   const [s,y]=bands[j],a=vertices.length/3,b=a-bands.length
   vertices.push(x,radius*s,z);uv.push(u,y/height)
   if(i&&j)faces.push(b-1,b,a,a,a-1,b-1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(faces)
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide,depthTest:false,depthWrite:false,fog:false,toneMapped:false})
 mat.userData.sky=true;mat.userData.panorama=true
 const mesh=new T.Mesh(geo,mat)
 mesh.name='Orizzonte';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=-10000
 scene.add(mesh)
 return {reflection,init(limit=width){mat.map=skyStrip(reflection,limit)},orient(camera,submerged){
   mesh.visible=!submerged
   if(mesh.visible)mesh.position.copy(camera.position).multiplyScalar(1-radius/shoreRange)
 }}
}
