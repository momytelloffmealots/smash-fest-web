import * as T from 'three'
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js'

const trailLifetime=.5
const trailSegments=32
const ground=-.42
const splashStreams=11
const splashSteps=6
const splashDuration=.49
const dentDuration=.14
const flashColor=new T.Color(0xffdc7c)
const tipColor=new T.Color(0xfff4cf)
const random=(min,max)=>min+(max-min)*Math.random()

const dentableCans=new WeakMap()

function dentableCan(source){
  if(dentableCans.has(source))return dentableCans.get(source)
  source.computeBoundingBox()
  const height=source.boundingBox.max.y-source.boundingBox.min.y
  // The original can has no rings through the body. Add vertices along
  // the wall so a dent can form between the rim and the base.
  const surface=source.clone()
  surface.deleteAttribute('normal')
  const subdivided=new TessellateModifier(height*.18,6).modify(surface)
  surface.dispose()
  dentableCans.set(source,subdivided)
  return subdivided
}

function softTexture(shape){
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
  if(shape==='ring'){
    ctx.clearRect(0,0,64,64)
    const rim=ctx.createRadialGradient(32,32,0,32,32,32)
    for(const [r,a] of [[0,0],[.62,.04],[.82,.38],[.89,1],[.94,.55],[1,0]])
      rim.addColorStop(r,'rgba(255,255,255,'+a+')')
    ctx.fillStyle=rim
    ctx.fillRect(0,0,64,64)
  }else if(shape==='star'){
    ctx.fillStyle='white'
    ctx.beginPath()
    ctx.moveTo(32,0)
    for(const [x,y] of [[62,32],[32,64],[2,32],[32,0]])ctx.quadraticCurveTo(32,32,x,y)
    ctx.fill()
  }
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
  const splashes=[]
  const fragmentGroup=[]
  const map=softTexture()
  const ring=softTexture('ring')
  const star=softTexture('star')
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

  const jam=fragmentBatch(new T.SphereGeometry(1,6,4),new T.MeshPhongMaterial({
    shininess:72,specular:0xf5bd73
  }),256)

  function sprite(position,color,size,life,velocity,additive=false,texture=map,delay=0){
    let slot=spriteSlots.find(s=>!s.mesh.visible)
    if(!slot){
      if(spriteSlots.length>=64)return
      const material=new T.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
      slot={mesh:new T.Sprite(material),velocity:new T.Vector3()}
      spriteSlots.push(slot)
      root.add(slot.mesh)
    }
    const {mesh}=slot
    mesh.material.map=texture
    mesh.material.color.setHex(color)
    mesh.material.blending=additive?T.AdditiveBlending:T.NormalBlending
    mesh.material.opacity=additive ? .95 : .55
    mesh.position.copy(position)
    mesh.scale.set(size,size,1)
    mesh.visible=true
    slot.velocity.copy(velocity)
    Object.assign(slot,{age:-delay,life,size,additive})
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
    const center=position.clone().addScaledVector(forward,.14)
    sprite(center,0xffcf22,.37,.46,new T.Vector3(),true,ring)
    sprite(center,0xfff3a0,.2,.14,new T.Vector3(),true,ring)
    sprite(center,0xffe98c,.42,.18,new T.Vector3(),true)
    for(let i=0;i<6;i++){
      const drift=forward.clone().multiplyScalar(random(.25,.55))
      drift.add(new T.Vector3(random(-.21,.21),random(.06,.32),0))
      sprite(center,0xffffff,random(.085,.15),.42,drift,false,map,.08+i*.031)
    }
  }

  function impact(position,onBlock){
    sprite(position,0xffdb54,onBlock ? 1.15 : .32,.21,new T.Vector3(),true)
    sprite(position,0xfff9cd,onBlock ? .58 : .19,.13,new T.Vector3(),true,star)
    for(let i=0;i<(onBlock?7:3);i++){
      const theta=i*2.4
      sprite(position,i%2?0xffda66:0xfff3aa,random(.09,.18),random(.18,.34),
        new T.Vector3(Math.cos(theta)*1.8,Math.sin(theta)*1.8,.7),true,star)
    }
  }

  function splash(position,velocity){
    let burst=splashes.find(({mesh})=>!mesh.visible)
    if(!burst){
      if(splashes.length>=24)return
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(
        new Float32Array(splashStreams*(splashSteps+1)*6),3
      ).setUsage(T.DynamicDrawUsage))
      const indices=[]
      for(let stream=0;stream<splashStreams;stream++){
        for(let step=0;step<splashSteps;step++){
          const i=(stream*(splashSteps+1)+step)*2
          indices.push(i,i+1,i+2,i+1,i+3,i+2)
        }
      }
      geometry.setIndex(indices)
      const material=new T.MeshBasicMaterial({
        color:0xf77b19,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false
      })
      const mesh=new T.Mesh(geometry,material)
      mesh.frustumCulled=false
      root.add(mesh)
      burst={mesh,age:0,streams:[]}
      splashes.push(burst)
    }
    burst.mesh.visible=true
    burst.mesh.position.copy(position)
    burst.age=0
    burst.streams.length=0
    for(let i=0;i<splashStreams;i++){
      const angle=i*2.4
      const spread=random(2.4,5.3)
      const speed=new T.Vector3(Math.cos(angle)*spread,random(.65,4.1),Math.sin(angle)*spread)
      speed.addScaledVector(velocity,.12)
      burst.streams.push({speed,width:random(.035,.095),length:random(.76,1.16)})
      const dropSpeed=speed.clone().multiplyScalar(random(1.03,1.38))
      fragment(jam,position,dropSpeed,0xff8b21,random(.023,.047),random(.4,.74))
    }
  }

  function updateSplash(burst,dt){
    const {mesh,streams}=burst
    if(!mesh.visible)return
    burst.age+=dt
    const progress=burst.age/splashDuration
    if(progress>=1){mesh.visible=false;return}
    mesh.material.opacity=Math.min(1,(1-progress)*2.25)
    const positions=mesh.geometry.attributes.position
    const view=direction.subVectors(eye,mesh.position).normalize()
    for(let i=0;i<streams.length;i++){
      const {speed,width,length}=streams[i]
      const head=burst.age*length
      // Pull the base of each stream away from the jar as the liquid breaks up.
      const tail=head*progress**1.65
      for(let step=0;step<=splashSteps;step++){
        const fraction=step/splashSteps
        const time=T.MathUtils.lerp(tail,head,fraction)
        const travel=-Math.expm1(-1.65*time)/1.65
        const x=speed.x*travel
        const y=speed.y*travel-4.905*time*time
        const z=speed.z*travel
        const drag=Math.exp(-1.65*time)
        edge.set(speed.x*drag,speed.y*drag-9.81*time,speed.z*drag).cross(view).normalize()
        const aboveGround=T.MathUtils.smoothstep(mesh.position.y+y,ground,ground+.13)
        edge.multiplyScalar(width*aboveGround*(1-progress*.8)*(1-fraction*.98))
        const index=(i*(splashSteps+1)+step)*2
        const height=Math.max(ground+.012-mesh.position.y,y)
        positions.setXYZ(index,x+edge.x,height+edge.y,z+edge.z)
        positions.setXYZ(index+1,x-edge.x,height-edge.y,z-edge.z)
      }
    }
    positions.needsUpdate=true
  }

  function shatter(position,velocity,kind){
    if(kind==='jar'){
      splash(position,velocity)
      const splashColors=[0xef6413,0xff8419,0xe87520]
      for(let i=0;i<24;i++){
        const angle=i*2.4
        const spread=random(2.1,5.65)
        const speed=new T.Vector3(Math.cos(angle)*spread,random(.35,4.3),Math.sin(angle)*spread)
        speed.addScaledVector(velocity,.13)
        fragment(jam,position,speed,splashColors[i%3],random(.021,.043),random(.37,.74))
      }
      for(let i=0;i<5;i++){
        const speed=new T.Vector3(random(-2,2),random(1,3),random(-2,2))
        fragment(glass,position,speed,i%2?0xfaf2ca:0xf9ac55,random(.026,.06),random(.28,.62))
      }
      for(let i=0;i<3;i++){
        sprite(position,0xfffbe5,random(.15,.27),random(.15,.24),
          new T.Vector3(random(-.7,.7),random(.4,1.2),random(-.25,.25)))
      }
      return
    }
    for(let i=0;i<10;i++){
      const speed=new T.Vector3(random(-2.5,2.5),random(.6,2.9),random(-2.5,2.5))
      speed.addScaledVector(velocity,.22)
      fragment(wood,position,speed,[0xcd702f,0xec9c3d,0xffcf52][i%3],
        random(.06,.15),random(.72,1.25))
    }
    sprite(position,0xe9ba78,.28,.27,new T.Vector3(0,.65,0))
  }

  function crush(mesh,kind,body){
    if(crushed.length>=24)discardCrush(0)
    const group=new T.Group()
    group.position.copy(mesh.position)
    group.quaternion.copy(mesh.quaternion)
    mesh.position.set(0,0,0)
    mesh.quaternion.identity()
    group.add(mesh)
    group.updateMatrixWorld(true)
    const copies=new Map()
    const dents=[]
    mesh.traverse(child=>{
      if(!child.isMesh)return
      const copy=original=>{
        if(!copies.has(original))copies.set(original,original.clone())
        return copies.get(original)
      }
      child.material=Array.isArray(child.material)?child.material.map(copy):copy(child.material)
      const source=kind==='can'?dentableCan(child.geometry):child.geometry
      const geometry=source.clone()
      const original=source.attributes.position
      geometry.computeBoundingBox()
      const bounds=geometry.boundingBox
      const center=bounds.getCenter(new T.Vector3())
      const size=bounds.getSize(new T.Vector3())
      const dented=new Float32Array(original.count*3)
      const point=new T.Vector3()
      // Bias the dent toward the visible side. The local axes follow the
      // tumbling block, including the long axis of the multi-block tins.
      const inward=eye.clone().sub(group.position).normalize()
      inward.x+=.85
      inward.transformDirection(child.matrixWorld.clone().invert())
      const sideways=new T.Vector3(inward.x,0,inward.z).normalize()
      for(let i=0;i<original.count;i++){
        point.fromBufferAttribute(original,i)
        const x=(point.x-center.x)*2/size.x
        const y=(point.y-center.y)*2/size.y
        const z=(point.z-center.z)*2/size.z
        if(kind==='can'){
          const side=Math.max(0,x*sideways.x+z*sideways.z)
          const belt=Math.max(0,1-Math.abs(y-.1)*1.14)
          const crease=Math.max(0,1-Math.abs(y-.22+x*.24)*1.85)
          // Pinch the silhouette and push one side farther in along the crease.
          const pinch=belt*.14+crease*.08
          point.x-=size.x*.5*(x*pinch+sideways.x*.57*crease*side)
          point.z-=size.z*.5*(z*pinch+sideways.z*.57*crease*side)
          point.x-=sideways.x*size.x*.07*y
          point.z-=sideways.z*size.z*.07*y
        }else{
          // Fold a corner inward and bend the length of the metal box.
          const corner=Math.max(0,x*sideways.x+z*sideways.z)
          const fold=corner*(.64+.36*y)
          point.x-=sideways.x*size.x*.29*fold
          point.z-=sideways.z*size.z*.29*fold
          point.y-=size.y*.16*fold
          point.x+=size.x*(.09*y+.14*(1-y*y))
        }
        dented[i*3]=point.x
        dented[i*3+1]=point.y
        dented[i*3+2]=point.z
      }
      geometry.deleteAttribute('normal')
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
      geometry.boundingSphere.radius*=1.35
      child.geometry=geometry
      dents.push({geometry,original,dented})
    })
    root.add(group)
    crushed.push({group,copies,dents,body,age:0})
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
    trail.nextStar=.025
    trail.age=0
    return trail
  }

  function sampleTrail(trail,position,dt){
    if(!trail)return
    trail.age+=dt
    const previous=trail.points.at(-1)
    if(previous&&trail.age-previous.age<1/60)return
    if(previous&&previous.position.distanceToSquared(position)<.0081)return
    if(trail.age>=trail.nextStar && trail.age<.39){
      const pos=new T.Vector3().copy(position)
      pos.x+=random(-.085,.085)
      pos.y+=random(-.07,.07)
      sprite(pos,0xfff6b0,random(.06,.125),random(.24,.46),
        new T.Vector3(random(-.16,.16),random(-.23,.04),0),true,star)
      trail.nextStar=trail.age+random(.021,.043)
    }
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
      edge.subVectors(eye,position).cross(direction).normalize().multiplyScalar(.133*strength**1.65)
      const row=i*3
      positions.setXYZ(row,position.x-edge.x,position.y-edge.y,position.z-edge.z)
      positions.setXYZ(row+1,position.x,position.y,position.z)
      positions.setXYZ(row+2,position.x+edge.x,position.y+edge.y,position.z+edge.z)
      const r=T.MathUtils.lerp(flashColor.r,tipColor.r,strength)
      const g=T.MathUtils.lerp(flashColor.g,tipColor.g,strength)
      const b=T.MathUtils.lerp(flashColor.b,tipColor.b,strength)
      colors.setXYZW(row,r,g,b,.23*strength**3)
      colors.setXYZW(row+1,r,g,b,.51*strength*strength)
      colors.setXYZW(row+2,r,g,b,.23*strength**3)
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
      if(batch===jam)item.velocity.multiplyScalar(Math.exp(-1.65*dt))
      item.velocity.y-=9.81*dt
      item.position.addScaledVector(item.velocity,dt)
      if(item.position.y<ground+item.size){
        item.position.y=ground+item.size
        if(batch===jam){
          item.velocity.set(0,0,0)
          // Absorb the last droplets where they hit the grass.
          item.life=Math.min(item.life,item.age+.075)
        }else{
          item.velocity.y*=-.28
          item.velocity.x*=.78
          item.velocity.z*=.78
        }
      }
      item.rotation.x+=item.spin*dt
      item.rotation.z+=item.spin*.7*dt
      const size=item.size*Math.min(1,(1-item.age/item.life)*3)
      basis.position.copy(item.position)
      basis.rotation.copy(item.rotation)
      if(batch===wood)basis.scale.set(size*1.5,size*.66,size*.37)
      else if(batch===glass)basis.scale.set(size*1.22,size,size*.38)
      else {
        // Stretch the jam drops along their flight path.
        direction.copy(item.velocity).normalize()
        basis.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP,direction)
        basis.scale.set(size,size*(1.15+item.velocity.length()*.27),size)
      }
      basis.updateMatrix()
      mesh.setMatrixAt(i,basis.matrix)
      mesh.setColorAt(i,item.color)
    }
    mesh.count=items.length
    mesh.instanceMatrix.needsUpdate=items.length>0
    if(items.length)mesh.instanceColor.needsUpdate=true
  }

  function discardCrush(index){
    const {group,copies,dents,body}=crushed[index]
    root.remove(group)
    body.world?.removeBody(body)
    for(const copy of copies.values())copy.dispose()
    for(const {geometry} of dents)geometry.dispose()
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
      if(t<0){mesh.material.opacity=0;continue}
      if(t>=1){mesh.visible=false;continue}
      mesh.position.addScaledVector(slot.velocity,dt)
      const texture=mesh.material.map
      const size=slot.size*(texture===ring ? .65+1.1*(1-(1-t)**3)
        : texture===star ? .6+.6*Math.sin(Math.PI*t) : slot.additive?1+t*.7:1+t*2)
      mesh.scale.set(size,size,1)
      mesh.material.opacity=texture===ring ? .92*(1-t**2)
        : texture===star ? Math.min(1,4*(1-t))
        : slot.additive ? .95*(1-t)**2 : .69*Math.sin(Math.PI*t)**2
    }
    for(const burst of splashes)updateSplash(burst,dt)
    for(const batch of fragmentGroup)updateFragments(batch,dt)
    for(let i=crushed.length-1;i>=0;i--){
      const effect=crushed[i]
      effect.age+=dt
      if(effect.age>=1.4){discardCrush(i);continue}
      effect.group.position.copy(effect.body.position)
      effect.group.quaternion.copy(effect.body.quaternion)
      if(effect.age-dt<dentDuration){
        const amount=T.MathUtils.smoothstep(effect.age,0,dentDuration)
        for(const {geometry,original,dented} of effect.dents){
          const position=geometry.attributes.position
          for(let j=0;j<position.array.length;j++){
            position.array[j]=T.MathUtils.lerp(original.array[j],dented[j],amount)
          }
          position.needsUpdate=true
          geometry.computeVertexNormals()
        }
      }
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
    for(const {mesh} of splashes)mesh.visible=false
    for(const batch of fragmentGroup){
      batch.items.length=0
      batch.mesh.count=0
    }
    while(crushed.length)discardCrush(crushed.length-1)
  }
  return {root, muzzle, impact, shatter, crush, newTrail, sampleTrail, update, reset, hasDebris:()=>crushed.length>0}
}
