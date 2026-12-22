import * as T from 'three'
import parts from './parts.json'

const geometry = new Map(), materials = new Map()
export const asset=name=>globalThis.festFiles?.[name]??('/fest/'+name)

function unpackAttribute(data,offset,count,size,{min,scale}){
  const packed=new Uint16Array(data,offset,count*size)
  const values=new Float32Array(packed.length)
  for(let i=0;i<packed.length;i++){
    const axis=i%size
    values[i]=min[axis]+packed[i]*scale[axis]
  }
  return new T.BufferAttribute(values,size)
}

export async function loadArt(){
  const response=await fetch(asset('parts.bin'))
  if(!response.ok)throw new Error('Unable to load model data')
  const data=await response.arrayBuffer()
  let offset = 0
  for(const part of parts){
    const geo = new T.BufferGeometry()
    // Positions and UVs are quantized to 16 bits per component. Three.js can
    // use the normalized 8-bit normals directly.
    geo.setAttribute('position',unpackAttribute(data,offset,part.vertices,3,part.position))
    offset+=part.vertices*6
    geo.setAttribute('uv',unpackAttribute(data,offset,part.vertices,2,part.uv))
    offset+=part.vertices*4
    const normals=new Int8Array(data,offset,part.vertices*3)
    geo.setAttribute('normal',new T.BufferAttribute(normals,3,true))
    offset+=normals.byteLength+(normals.byteLength%2)
    const indices = new Uint16Array(data,offset,part.count)
    geo.setIndex(new T.BufferAttribute(indices,1))
    offset += indices.byteLength
    geo.groups = part.groups
    geometry.set(part.file+'/'+part.name,geo)
  }
  if(offset!==data.byteLength)throw new Error('Unexpected model data size')
  const loader = new T.TextureLoader()
  await Promise.all('can tin double triple quad jar star barrel wheels ball wood stripe'.split(' ').map(async name=>{
    const map = await loader.loadAsync(asset(name+'.webp'))
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.anisotropy = 4
    materials.set(name,new T.MeshPhongMaterial({map,shininess:35,specular:0x272727}))
  }))
}

export function material(key){
  if(!materials.has(key)) materials.set(key,new T.MeshPhongMaterial({color:key}))
  return materials.get(key)
}
function model(key,...keys){
  const geo = geometry.get(key)
  const mesh = new T.Mesh(geo,keys.length===1 ? material(keys[0]) : keys.map(material))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

const starShape=new T.Shape()
for(let i=0;i<10;i++){
  const angle=i*Math.PI/5, r=i%2?.077:.15
  starShape[i?'lineTo':'moveTo'](Math.sin(angle)*r,Math.cos(angle)*r)
}
const emblem=new T.ShapeGeometry(starShape)

export function blockArt(kind,n){
  let mesh
  if(kind==='can') mesh=model('CarnivalTinCanTheoYCacBofbx/Cylinder003','can')
  if(kind==='star') mesh=n===1?model('WoodStar(new)/Cube','star'):
    model(n===2?'WoodStar1x2/1x2Nhe':'WoodStar1x4/1x4',0xd3440c,0xffb421)
  if(kind==='jar') mesh=model('LuPheCoMat/HopXuatGoc001','jar')
  if(kind==='tin'){
    const suffix = n===1?'/Cube':`1x${n}/1x${n}`
    mesh=model('CarnivalTinBox'+suffix,{1:'tin',2:'double',3:'triple',4:'quad'}[n],0xb8c5dc)
  }
  const group=new T.Group()
  const bounds=new T.Box3().setFromObject(mesh)
  const size=bounds.getSize(new T.Vector3())
  mesh.scale.set(.5/size.x,.5*n/size.y,.5/size.z)
  mesh.position.copy(bounds.getCenter(new T.Vector3())).multiply(mesh.scale).negate()
  if(n>1){
    mesh.position.applyAxisAngle(new T.Vector3(0,0,1),Math.PI/2)
    mesh.rotation.z=Math.PI/2
  }
  group.add(mesh)
  if(kind==='star'&&n>1){
    const badge=new T.Mesh(emblem,material(0xffe649))
    badge.position.z=.251
    group.add(badge)
  }
  return group
}

export function stand(width,depth,digital){
  const group=new T.Group()
  if(!digital){
    group.rotation.y=Math.PI/2
    const base=new T.Group()
    for(const [name,color] of Object.entries({Cylinder:0xde213b,Cylinder001:0xffb813,Cylinder002:'stripe',Cylinder003:0xffba00})){
      base.add(model('Pedestal/'+name,color))
    }
    const top=model('Pedestal/Cube','wood',0xf31739)
    top.scale.set(depth/2.32,.5,width/6)
    base.scale.setScalar(.5)
    group.add(top,base)
    top.position.y=base.position.y=-.75
  }else{
    group.rotation.y=Math.PI
    const tray=model('WeighScales(NoP)/BeDo',0xf81d34,0xffb914)
    tray.scale.set(width/6,.65,depth/2.56)
    tray.position.y=-1.42*.65
    const body=model('WeighScales(NoP)/Can',0xd80e24,0xffc316)
    body.scale.setScalar(.72)
    body.position.y=-.87
    group.add(tray,body)
  }
  return group
}

export function cannon(){
  const group=new T.Group()
  const artwork=new T.Group()
  const tube=model('PhaoThu/Vert','barrel','wheels','barrel')
  artwork.add(model('PhaoThu/Cylinder001','wheels'),model('PhaoThu/Cylinder002','wheels'),tube)
  // The exported meshes use FBX units and have the barrel along -X.
  artwork.scale.setScalar(.0012)
  artwork.rotation.y=Math.PI/2
  const muzzle=new T.Object3D()
  muzzle.position.set(0,.45*.4,.85*.4)
  group.add(artwork,muzzle)
  return {group,tube,muzzle}
}

export function dial([min,max],total){
  const canvas=document.createElement('canvas')
  canvas.width=512
  canvas.height=320
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(1.45,.906),new T.MeshBasicMaterial({map,transparent:true}))
  mesh.position.set(0,-.85,.82)
  const angle=v=>Math.PI*(1+v/total)
  let last
  function draw(value){
    const label=value.toFixed(1)+' kg'
    if(last===label)return
    last=label
    ctx.clearRect(0,0,512,320)
    function sector(color,r,from=0,to=total){
      ctx.fillStyle=color
      ctx.beginPath()
      ctx.moveTo(256,248)
      ctx.arc(256,248,r,angle(from),angle(to))
      ctx.fill()
    }
    sector('#92212a',248)
    sector('#fff7dc',234)
    sector('#ffbc28',211)
    sector('#72df16',211,min,max)
    for(let i=0;i<=20;i++){
      ctx.save()
      ctx.translate(256,248)
      ctx.rotate(Math.PI*i/20)
      ctx.fillStyle='#9b3030'
      ctx.fillRect(-220,-3,i%5?19:35,6)
      ctx.restore()
    }
    ctx.save()
    ctx.translate(256,248)
    ctx.rotate(angle(value))
    ctx.fillStyle='#cb122b'
    ctx.beginPath()
    ctx.moveTo(197,0)
    ctx.lineTo(0,-16)
    ctx.lineTo(0,16)
    ctx.fill()
    ctx.restore()
    ctx.fillStyle='#28195b'
    ctx.beginPath()
    ctx.roundRect(106,220,300,94,28)
    ctx.fill()
    ctx.fillStyle='#fff'
    ctx.font='74px Fest, sans-serif'
    ctx.textAlign='center'
    ctx.fillText(label,256,292)
    map.needsUpdate=true
  }
  draw(total)
  return {mesh,draw,dispose(){map.dispose();mesh.geometry.dispose();mesh.material.dispose()}}
}
