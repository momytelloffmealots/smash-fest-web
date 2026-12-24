import * as T from 'three'

const trailLifetime=.5
const trailSegments=32
const ground=-.42
const flashColor=new T.Color(0xffdc7c)
const tipColor=new T.Color(0xfff4cf)
const random=(min,max)=>min+(max-min)*Math.random()

function softTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const ctx=canvas.getContext('2d')
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'rgba(255,255,255,1)')
  gradient.addColorStop(.24,'rgba(255,255,255,.78)')
  gradient.addColorStop(.55,'rgba(255,255,255,.3)')
  gradient.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}

function trailGeometry(){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(trailSegments*9),3))
  geo.setAttribute('color',new T.BufferAttribute(new Float32Array(trailSegments*12),4))
  const indices=[]
  for(let i=0;i<trailSegments-1;i++){
    const a=i*3
    indices.push(a,a+1,a+3,a+1,a+4,a+3,a+1,a+2,a+4,a+2,a+5,a+4)
  }
  geo.setIndex(indices)
  return geo
}

export function createEffects(){
  const root=new T.Group()
  const spriteSlots=[]
  const trails=[]
  const crushed=[]
  const fragmentGroup=[]
  const map=softTexture()
  const basis=new T.Object3D()
  const edge=new T.Vector3()
  const direction=new T.Vector3()
  const eye=new T.Vector3()
  const trailMaterial=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false
  })

  function fragmentBatch(geometry,material,capacity){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
    root.add(mesh)
    const batch={mesh,capacity,items:[]}
    fragmentGroup.push(batch)
    return batch
  }
  const glass=fragmentBatch(new T.TetrahedronGeometry(1),new T.MeshPhongMaterial({
    shininess:95,specular:0xeeeeee,flatShading:true
  }),120)
  const wood=fragmentBatch(new T.BoxGeometry(1,1,1),new T.MeshPhongMaterial({
    shininess:12,flatShading:true
  }),72)

  function sprite(position,color,size,life,velocity,additive=false){
    let slot=spriteSlots.find(s=>!s.mesh.visible)
    if(!slot){
      if(spriteSlots.length>=36)return
      const material=new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
      slot={mesh:new T.Sprite(material),velocity:new T.Vector3()}
      spriteSlots.push(slot)
      root.add(slot.mesh)
    }
    const {mesh}=slot
    mesh.material.color.setHex(color)
    mesh.material.blending=additive?T.AdditiveBlending:T.NormalBlending
    mesh.material.opacity=additive ? .95 : .55
    mesh.position.copy(position)
    mesh.scale.set(size,size,1)
    mesh.visible=true
    slot.velocity.copy(velocity)
    Object.assign(slot,{age:0,life,size,additive})
  }

  function fragment(batch,position,velocity,color,size,life){
    if(batch.items.length>=batch.capacity)return
    batch.items.push({
      position:new T.Vector3().copy(position),
      velocity, color:new T.Color(color), size, age:0, life,
      rotation:new T.Euler(random(0,6),random(0,6),random(0,6)),
      spin:random(-12,12)
    })
  }

  function muzzle(position,forward){
    sprite(position,0xffb836,.53,.09,new T.Vector3(),true)
    sprite(position,0xfff8cd,.24,.065,new T.Vector3(),true)
    for(let i=0;i<5;i++){
      const velocity=forward.clone().multiplyScalar(random(.6,2.5))
      velocity.add(new T.Vector3(random(-.5,.5),random(0,.8),random(-.5,.5)))
      sprite(position,i<2?0xffb953:0xc5b6a0,random(.13,.25),random(.23,.48),velocity)
    }
  }

  function impact(position,onBlock){
    sprite(position,0xffe17c,onBlock ? .45 : .24,.12,new T.Vector3(),true)
    for(let i=0;i<(onBlock?6:3);i++){
      sprite(position,i%2?0xffda66:0xfff3aa,random(.07,.11),random(.13,.26),
        new T.Vector3(random(-2,2),random(.3,2.7),random(-2,2)),true)
    }
  }

  function shatter(position,velocity,kind){
    const jar=kind==='jar'
    const batch=jar?glass:wood
    for(let i=0;i<(jar?11:9);i++){
      const speed=new T.Vector3(random(-2.9,2.9),random(.7,3.5),random(-2.9,2.9))
      speed.addScaledVector(velocity,.16)
      const color=jar?[0xb9e9ea,0xffe7ab,0xef9852,0x97bf53][i%4]:[0xc86828,0xf6bc43,0xf3d194][i%3]
      fragment(batch,position,speed,color,random(.033,.077),random(.65,1.34))
    }
    sprite(position,jar ? 0xff9c36 : 0xd6ac73,jar ? .37 : .26,.25,new T.Vector3(0,.6,0))
  }

  function crush(mesh){
    if(crushed.length>=24)return
    const group=new T.Group()
    group.position.set(mesh.position.x,ground,mesh.position.z)
    mesh.position.sub(group.position)
    const copies=new Map()
    mesh.traverse(child=>{
      if(!child.isMesh)return
      const copy=original=>{
        if(!copies.has(original))copies.set(original,original.clone())
        return copies.get(original)
      }
      child.material=Array.isArray(child.material)?child.material.map(copy):copy(child.material)
    })
    group.add(mesh)
    root.add(group)
    crushed.push({group,copies,age:0})
  }

  function newTrail(){
    let trail=trails.find(t=>!t.active&&!t.points.length)
    if(!trail){
      if(trails.length>=14)return null
      const mesh=new T.Mesh(trailGeometry(),trailMaterial)
      mesh.frustumCulled=false
      mesh.visible=false
      root.add(mesh)
      trail={mesh,points:[],age:0,active:false}
      trails.push(trail)
    }
    trail.active=true
    trail.age=0
    return trail
  }

  function sampleTrail(trail,position,dt){
    if(!trail)return
    trail.age+=dt
    const previous=trail.points.at(-1)
    if(previous&&trail.age-previous.age<1/60)return
    if(previous&&previous.position.distanceToSquared(position)<.0081)return
    if(trail.points.length===trailSegments)trail.points.shift()
    trail.points.push({position:new T.Vector3().copy(position),age:trail.age})
  }

  function drawTrail(trail,dt){
    if(!trail.active)trail.age+=dt
    const {points,mesh}=trail
    while(points.length&&trail.age-points[0].age>=trailLifetime)points.shift()
    mesh.visible=points.length>1
    if(!mesh.visible)return
    const geo=mesh.geometry
    const positions=geo.attributes.position
    const colors=geo.attributes.color
    for(let i=0;i<points.length;i++){
      const {position,age}=points[i]
      const strength=1-(trail.age-age)/trailLifetime
      direction.subVectors(points[Math.min(i+1,points.length-1)].position,points[Math.max(0,i-1)].position)
      edge.subVectors(eye,position).cross(direction).normalize().multiplyScalar(.1*strength)
      const row=i*3
      positions.setXYZ(row,position.x-edge.x,position.y-edge.y,position.z-edge.z)
      positions.setXYZ(row+1,position.x,position.y,position.z)
      positions.setXYZ(row+2,position.x+edge.x,position.y+edge.y,position.z+edge.z)
      const r=T.MathUtils.lerp(flashColor.r,tipColor.r,strength)
      const g=T.MathUtils.lerp(flashColor.g,tipColor.g,strength)
      const b=T.MathUtils.lerp(flashColor.b,tipColor.b,strength)
      colors.setXYZW(row,r,g,b,0)
      colors.setXYZW(row+1,r,g,b,.68*strength*strength)
      colors.setXYZW(row+2,r,g,b,0)
    }
    positions.needsUpdate=colors.needsUpdate=true
    geo.setDrawRange(0,(points.length-1)*12)
  }

  function updateFragments(batch,dt){
    const {items,mesh}=batch
    for(let i=items.length-1;i>=0;i--){
      const item=items[i]
      item.age+=dt
      if(item.age>=item.life){items.splice(i,1);continue}
      item.velocity.y-=9.81*dt
      item.position.addScaledVector(item.velocity,dt)
      if(item.position.y<ground+item.size){
        item.position.y=ground+item.size
        item.velocity.y*=-.28
        item.velocity.x*=.78
        item.velocity.z*=.78
      }
      item.rotation.x+=item.spin*dt
      item.rotation.z+=item.spin*.7*dt
      const size=item.size*Math.min(1,(1-item.age/item.life)*3)
      basis.position.copy(item.position)
      basis.rotation.copy(item.rotation)
      basis.scale.set(size*1.5,size,size*.43)
      basis.updateMatrix()
      mesh.setMatrixAt(i,basis.matrix)
      mesh.setColorAt(i,item.color)
    }
    mesh.count=items.length
    mesh.instanceMatrix.needsUpdate=items.length>0
    if(items.length)mesh.instanceColor.needsUpdate=true
  }

  function discardCrush(index){
    const {group,copies}=crushed[index]
    root.remove(group)
    for(const copy of copies.values())copy.dispose()
    crushed.splice(index,1)
  }

  function update(dt,camera){
    eye.copy(camera.position).sub(root.position)
    for(const trail of trails)drawTrail(trail,dt)
    for(const slot of spriteSlots){
      const {mesh}=slot
      if(!mesh.visible)continue
      slot.age+=dt
      const t=slot.age/slot.life
      if(t>=1){mesh.visible=false;continue}
      mesh.position.addScaledVector(slot.velocity,dt)
      const size=slot.size*(slot.additive?1+t*.7:1+t*2)
      mesh.scale.set(size,size,1)
      mesh.material.opacity=(slot.additive ? .95 : .55)*(1-t)**2
    }
    for(const batch of fragmentGroup)updateFragments(batch,dt)
    for(let i=crushed.length-1;i>=0;i--){
      const effect=crushed[i]
      effect.age+=dt
      if(effect.age>=1.4){discardCrush(i);continue}
      const deformation=T.MathUtils.smoothstep(effect.age,0,.2)
      effect.group.scale.set(1+.11*deformation,1-.8*deformation,1+.11*deformation)
      if(effect.age>.4){
        if(effect.age-dt<=.4){
          effect.group.traverse(child=>{child.castShadow=false})
        }
        for(const copy of effect.copies.values()){
          if(!copy.transparent){
            copy.transparent=true
            copy.depthWrite=false
            copy.needsUpdate=true
          }
          copy.opacity=1-(effect.age-.4)
        }
      }
    }
  }

  function reset(){
    for(const trail of trails){
      trail.active=false
      trail.points.length=0
      trail.mesh.visible=false
    }
    for(const slot of spriteSlots)slot.mesh.visible=false
    for(const batch of fragmentGroup){
      batch.items.length=0
      batch.mesh.count=0
    }
    while(crushed.length)discardCrush(crushed.length-1)
  }
  return {root, muzzle, impact, shatter, crush, newTrail, sampleTrail, update, reset}
}
