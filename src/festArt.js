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
  const textureNames=new Set([
    ...'can tin tin-accent double triple triple-accent quad jar barrel wheels ball'.split(' '),
    ...parts.flatMap(part=>part.materials??[])
  ])
  await Promise.all([...textureNames].map(async name=>{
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

export function blockArt(kind,n){
  let mesh
  const group=new T.Group()
  if(kind==='star'){
    const part=parts.find(part=>part.file==='Star'+n)
    mesh=model(part.file+'/'+part.name,...part.materials)
    if(n>1)mesh.rotation.z=Math.PI/2
    group.add(mesh)
    return group
  }
  if(kind==='can') mesh=model('CarnivalTinCanTheoYCacBofbx/Cylinder003','can')
  if(kind==='jar') mesh=model('LuPheCoMat/HopXuatGoc001','jar')
  if(kind==='tin'){
    const suffix = n===1?'/Cube':`1x${n}/1x${n}`
    const textures={1:['tin','tin-accent'],2:['double','double'],3:['triple','triple-accent'],4:['quad','quad']}
    mesh=model('CarnivalTinBox'+suffix,...textures[n])
  }
  const bounds=new T.Box3().setFromObject(mesh)
  const size=bounds.getSize(new T.Vector3())
  mesh.scale.set(.5/size.x,.5*n/size.y,.5/size.z)
  mesh.position.copy(bounds.getCenter(new T.Vector3())).multiply(mesh.scale).negate()
  if(n>1){
    mesh.position.applyAxisAngle(new T.Vector3(0,0,1),Math.PI/2)
    mesh.rotation.z=Math.PI/2
  }
  group.add(mesh)
  return group
}

export function stand(prefab){
  const group=new T.Group()
  for(const part of parts.filter(part=>part.file===prefab)){
    const mesh=model(part.file+'/'+part.name,...part.materials)
    mesh.name=part.name
    if(part.pivot)mesh.position.fromArray(part.pivot)
    group.add(mesh)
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

export function dial(scale,[min,max],total){
  const needle=scale.getObjectByName('SingleSting')
  const angle=value=>Math.PI*(1-T.MathUtils.clamp(value/total,0,1))
  const targetZone=new T.Mesh(
    new T.RingGeometry(.19,.63,32,1,angle(max),angle(min)-angle(max)),
    new T.MeshBasicMaterial({color:0x78f800,transparent:true,opacity:.58,depthWrite:false,toneMapped:false})
  )
  targetZone.position.set(needle.position.x,needle.position.y,.892)
  scale.add(targetZone)
  const canvas=document.createElement('canvas')
  canvas.width=256
  canvas.height=64
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(.84,.21),new T.MeshBasicMaterial({map,transparent:true}))
  mesh.position.set(0,-.096,.922)
  scale.add(mesh)
  let last
  function draw(value){
    needle.rotation.z=angle(value)
    const label=value.toFixed(1)+' kg'
    if(last===label)return
    last=label
    ctx.clearRect(0,0,256,64)
    ctx.font='52px Fest, sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.strokeStyle='#211520'
    ctx.lineWidth=6
    ctx.strokeText(label,128,33,242)
    ctx.fillStyle='#fff'
    ctx.fillText(label,128,33,242)
    map.needsUpdate=true
  }
  draw(total)
  return {draw,dispose(){
    map.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
    targetZone.geometry.dispose()
    targetZone.material.dispose()
  }}
}
