import {advanceShot,radius} from './shot.js'
import {
  makeWorld,platformBody,groundBody,blockBody,collideShot,launchSpeed,
  freeFlightLifetime,gravityDelay,gravity,ballCollisionGroup
} from './physics.js'
import * as T from 'three'
import * as C from 'cannon-es'
import confetti from 'canvas-confetti'
import stages from './stages.json'
import {asset,loadArt,material,blockArt,stand,cannon,dial} from './festArt.js'
import {createEffects} from './vfx.js'

const $=id=>document.getElementById(id)
const canvas=$('game'), dialog=document.querySelector('dialog')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.toneMapping=T.NeutralToneMapping
renderer.toneMappingExposure=2**.4
// core.unity uses a level camera at (0, 1.9, -10.5), looking along Unity +Z.
const camera=new T.PerspectiveCamera(55,1,.3,1000)
camera.position.set(0,1.9,10.5)
const scene=new T.Scene()
// core.unity's white directional light, converted from Unity's forward axis.
// Three's Phong diffuse divides the intensity by pi.
const sun=new T.DirectionalLight(0xffffff,Math.PI)
sun.target.position.set(0,0,2.5)
sun.position.copy(sun.target.position).add(new T.Vector3(.3214,.7660,.5567).multiplyScalar(12))
sun.castShadow=true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-6,right:6,top:7,bottom:-6,far:25})
sun.shadow.bias=-.00015
sun.shadow.normalBias=.009
scene.add(new T.AmbientLight(0xffffff,Math.PI*.38),sun,sun.target)
const shadowGround=new T.Mesh(
  new T.PlaneGeometry(28,28),
  new T.ShadowMaterial({opacity:.27})
)
shadowGround.rotation.x=-Math.PI/2
shadowGround.position.y=-.42
shadowGround.receiveShadow=true
scene.add(shadowGround)
const sounds={}
for(const name of ['shot','hit','boxHit','clack','crush','glass','wood','win','lose']){
  sounds[name]=new Audio(asset(name+(name==='shot'?'.mp3':'.ogg')))
}
function play(name,volume=.5){
  const clip=sounds[name]
  clip.volume=volume
  clip.currentTime=0
  clip.play().catch(()=>{})
}

const ballGeo=new T.SphereGeometry(radius,20,16)
const ray=new T.Raycaster(), target=new T.Vector3()
const aimOrigin=new C.Vec3(), aimEnd=new C.Vec3(), aimHit=new C.RaycastResult()
const cannonPosition=new T.Vector3(0,1,8.62)
const aimRange=13
const game=new T.Group()
const effects=createEffects()
scene.add(game,effects.root)
let gun,world,ground,stage,index,blocks,balls,gauge,total,weight,shown,ammo,quiet,ended,pointer,kick,shake
let clackDelay,hardest
const scaleStart=stages.findIndex(stage=>stage.goal)
const isLastStage=()=>index===(stage.goal?stages.length:scaleStart)-1
const canShoot=()=>!ended&&ammo>0&&blocks.length>0&&(!stage.goal||weight>=stage.goal[0])
const masses={can:[1],jar:[.9],star:[1.5,2,2.5,3],tin:[1,1.25,1.5,2]}
const supports={
  Scale:{width:4.5,depth:2.556,top:1.25},
  Pedestal23:{width:1.5,depth:1.16,top:.75},
  Pedestal16:{width:3,depth:.58,top:.75}
}

function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

function platform(){
  const prefab=stage.goal?'Scale':stage.id===1?'Pedestal23':'Pedestal16'
  const {width,depth,top}=supports[prefab]
  const z=stage.goal?-2:stage.id===2?1.5:0
  const model=stand(prefab)
  model.position.z=z
  game.add(model)
  const body=platformBody(width,depth)
  body.position.set(0,top-.058,z)
  world.addBody(body)
  return model
}
function start(i){
  dialog.close()
  confetti.reset()
  pointer=null
  for(const clip of Object.values(sounds))clip.pause()
  gauge?.dispose()
  gauge=null
  game.clear()
  effects.reset()
  index=i
  stage=stages[i]
  ammo=stage.ammo
  ended=false
  quiet=kick=shake=clackDelay=hardest=0
  blocks=[]
  balls=[]
  world=makeWorld()
  ground=groundBody()
  world.addBody(ground)
  const supportModel=platform()
  for(const [kind,n,x,y,z] of stage.items){
    const body=blockBody(kind,n,masses[kind][n-1])
    body.position.set(x,y,z)
    world.addBody(body)
    body.sleep()
    const mesh=blockArt(kind,n)
    mesh.position.copy(body.position)
    game.add(mesh)
    const item={body,mesh,kind}
    body.item=item
    body.addEventListener('collide',e=>{
      const speed=Math.abs(e.contact.getImpactVelocityAlongNormal())
      if(kind==='jar'&&speed>=3.6)item.broken=true
      if(e.body.item)hardest=Math.max(hardest,speed)
    })
    blocks.push(item)
  }
  total=weight=shown=blocks.reduce((s,b)=>s+b.body.mass,0)
  if(stage.goal){
    gauge=dial(supportModel,stage.goal,total)
  }
  $('normal').setAttribute('aria-pressed',!stage.goal)
  $('scale').setAttribute('aria-pressed',!!stage.goal)
  $('hint').hidden=true
  target.set(0,cannonPosition.y,0)
  resize()
  updateHud()
}

function updateHud(){
  $('balls').textContent=ammo
}
function aim(e){
  const r=canvas.getBoundingClientRect()
  const x=(e.clientX-r.left)/r.width*2-1,y=1-(e.clientY-r.top)/r.height*2
  ray.setFromCamera({x,y},camera)
  const nearDistance=-camera.near/ray.ray.direction.z
  aimOrigin.copy(ray.ray.at(nearDistance,target))
  aimEnd.copy(ray.ray.at(nearDistance+aimRange,target))
  if(world.raycastClosest(aimOrigin,aimEnd,{collisionFilterMask:~ballCollisionGroup},aimHit)){
    target.copy(aimHit.hitPointWorld)
  }
}
function impact(ball,other){
  const p=collideShot(world,ball,other,blocks)
  effects.impact(p,Boolean(other.item))
  if(!other.item){
    play('clack',.35)
    return
  }
  shake=.085
  play(other.item.kind==='star'?'boxHit':'hit',.7)
}
function shoot(){
  if(!canShoot())return
  gun.group.lookAt(target)
  const muzzle=gun.muzzle.getWorldPosition(new T.Vector3())
  const dir=target.clone().sub(muzzle).normalize()
  const position=new C.Vec3().copy(muzzle)
  const velocity=new C.Vec3().copy(dir).scale(launchSpeed)
  const mesh=new T.Mesh(ballGeo,material('ball'))
  const trail=effects.newTrail()
  mesh.castShadow=true
  mesh.position.copy(position)
  game.add(mesh)
  balls.push({position,velocity,mesh,trail,life:freeFlightLifetime})
  effects.sampleTrail(trail,position,0)
  effects.muzzle(muzzle,dir)
  kick=.19
  ammo--
  quiet=0
  play('shot',.6)
  updateHud()
}
function finish(win,reason){
  ended=true
  dialog.dataset.result=win?'win':'lose'
  pointer=null
  play(win?'win':'lose')
  if(win)confetti({particleCount:95,spread:75,origin:{y:.65}})
  $('result-level').textContent='Màn '+stage.id
  dialog.querySelector('h1').textContent=win?'Tuyệt vời!':reason
  $('result-summary').textContent=stage.goal?`Còn ${weight.toFixed(1)} kg\nMục tiêu ${stage.goal.join('–')} kg`:
    'Đã hạ '+(stage.items.length-blocks.length)+'/'+stage.items.length+' khối'
  $('next').hidden=!win
  $('next').textContent=isLastStage()?'Chơi từ đầu':'Màn tiếp'
  dialog.showModal()
}
function remove(item,list,i){
  world.removeBody(item.body)
  game.remove(item.mesh)
  list.splice(i,1)
}
function simulate(dt){
  quiet+=dt
  for(let i=balls.length-1;i>=0;i--){
    const b=balls[i]
    b.life-=dt
    if(b.life<=0){
      if(b.trail)b.trail.active=false
      if(b.body)remove(b,balls,i)
      else{
        game.remove(b.mesh)
        balls.splice(i,1)
      }
      continue
    }
    if(!b.body){
      b.velocity.scale(Math.exp(-dt),b.velocity)
      const fallingTime=Math.min(dt,Math.max(0,freeFlightLifetime-b.life-gravityDelay))
      b.velocity.y+=gravity*fallingTime
      const hit=advanceShot(b,world.bodies,dt)
      if(hit)impact(b,hit)
    }
  }
  hardest=0
  world.step(dt)
  // Ground contacts can share a step with other removals. Read the contacts
  // directly so a shifted body index cannot suppress a block's landing effect.
  for(const {bi,bj} of world.contacts){
    const landed=bi===ground?bj.item:bj===ground?bi.item:null
    if(landed)landed.broken=true
  }
  clackDelay-=dt
  if(hardest>2&&clackDelay<=0){
    play('clack',Math.min(.38,.055*hardest))
    clackDelay=.105
  }
  for(const b of balls){
    b.mesh.position.copy(b.body?.position??b.position)
    if(b.body)b.mesh.quaternion.copy(b.body.quaternion)
    effects.sampleTrail(b.trail,b.mesh.position,dt)
  }
  for(let i=blocks.length-1;i>=0;i--){
    const b=blocks[i],p=b.body.position
    if(!b.broken)continue
    if(b.kind==='jar'||b.kind==='star'){
      remove(b,blocks,i)
      effects.shatter(p,b.body.velocity,b.kind)
      play(b.kind==='jar'?'glass':'wood',.28)
    }else{
      b.mesh.position.copy(p)
      b.mesh.quaternion.copy(b.body.quaternion)
      blocks.splice(i,1)
      game.remove(b.mesh)
      b.body.item=null
      effects.crush(b.mesh,b.kind,b.body)
      if(quiet>.07)play('crush',.18)
    }
    weight=Math.round((weight-b.body.mass)*100)/100
    quiet=0
    updateHud()
  }
  if(ended||ammo===stage.ammo)return
  if(!stage.goal&&!blocks.length){
    if(quiet>=.5)finish(true)
    return
  }
  if(stage.goal&&weight<stage.goal[0]){
    if(quiet>=.5)finish(false,'Quá nhẹ!')
    return
  }
  if(quiet<1.5||balls.length)return
  if(blocks.some(b=>b.body.velocity.lengthSquared()>.1)&&quiet<4)return
  if(stage.goal&&weight<=stage.goal[1])return finish(true)
  if(!ammo)finish(false,'Hết bóng!')
}

const clock=new T.Clock()
let accumulator=0
function frame(){
  const dt=Math.min(.08,clock.getDelta())
  accumulator+=dt
  while(accumulator>=1/120){
    if(ammo<stage.ammo&&(!ended||balls.length||effects.hasDebris()))simulate(1/120)
    accumulator-=1/120
  }
  for(const {body,mesh} of blocks){
    mesh.position.copy(body.position)
    mesh.quaternion.copy(body.quaternion)
  }
  if(gauge){
    shown=T.MathUtils.damp(shown,weight,5,dt)
    gauge.draw(shown)
  }
  kick*=Math.exp(-dt*14)
  shake*=Math.exp(-dt*16)
  game.position.y=shake*Math.sin(clock.elapsedTime*85)
  effects.root.position.y=game.position.y
  effects.update(dt,camera)
  gun.group.lookAt(target)
  gun.tube.position.x=kick*600
  gun.tube.scale.set(1-kick*.8,1+kick*.42,1+kick*.42)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}

async function init(){
  await Promise.all([loadArt(),document.fonts.load('20px Fest')])
  gun=cannon()
  gun.group.position.copy(cannonPosition)
  scene.add(gun.group)
  start(0)
  $('normal').onclick=()=>start(0)
  $('scale').onclick=()=>start(scaleStart)
  $('again').onclick=()=>start(index)
  $('next').onclick=()=>start(isLastStage()?(stage.goal?scaleStart:0):index+1)
  dialog.oncancel=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(!canShoot()||pointer!=null||e.button!==0)return
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
    aim(e)
  }
  canvas.onpointermove=e=>{if(pointer===e.pointerId)aim(e)}
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(pointer===e.pointerId){
      pointer=null
    }
  }
  canvas.onpointerup=e=>{
    if(pointer!==e.pointerId)return
    pointer=null
    if(document.elementFromPoint(e.clientX,e.clientY)!==canvas)return
    aim(e)
    shoot()
  }
  window.addEventListener('resize',resize)
  frame()
}
init().catch(err=>{$('hint').hidden=false;$('hint').textContent='Không tải được trò chơi';console.error(err)})
