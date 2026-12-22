import * as C from 'cannon-es'
import {radius} from './shot.js'

const standard=new C.Material('standard')
const ball=new C.Material('ball')
const surface=new C.Material('surface')
export const ballMass=2.1
export const launchSpeed=15*ballMass
export const freeFlightLifetime=2.5
export const gravityDelay=1.5
export const collisionLifetime=1.5
export const gravity=-9.81
export const ballCollisionGroup=2

export function makeWorld(){
  const world=new C.World({gravity:new C.Vec3(0,gravity,0),allowSleep:true})
  world.broadphase=new C.SAPBroadphase(world)
  world.solver.iterations=15
  // A corner hit can otherwise leave a can spinning at over 100 rad/s.
  // Limit residual spin before the next solve, as Unity does for rigidbodies.
  world.addEventListener('postStep',()=>{
    for(const body of world.bodies){
      const spin=body.angularVelocity
      if(body.item&&spin.lengthSquared()>49)spin.scale(7/spin.length(),spin)
    }
  })
  // STANDARD BLOCKS uses Multiply for friction and Maximum for bounce.
  for(const [a,b,friction,restitution] of [
    [standard,standard,.4*.4,.1],
    [standard,surface,.4*.6,.1],
    [surface,surface,.6,0],
    [ball,standard,.1*.4,.6],
    [ball,surface,.35,.3],
    [ball,ball,.1,.6]
  ])world.addContactMaterial(new C.ContactMaterial(a,b,{friction,restitution}))
  return world
}

export function platformBody(w,d){
  return new C.Body({material:surface,shape:new C.Box(new C.Vec3(w/2,.058,d/2))})
}

export function groundBody(){
  // The Unity ground mesh is at y = -0.42. Give it thickness for the sweep.
  return new C.Body({
    material:surface,
    shape:new C.Box(new C.Vec3(500,.5,500)),
    position:new C.Vec3(0,-.92,-25)
  })
}

// Cannon applies (1-damping)^dt, Unity specifies a rate per second.
const damping=rate=>1-Math.exp(-rate)
export function blockBody(kind,n,mass){
  const jar=kind==='jar'
  return new C.Body({
    shape:new C.Box(new C.Vec3(.25*n-.002,.25,.248)),
    mass,material:jar?surface:standard,
    linearDamping:damping(jar ? .5 : kind==='star' ? .05 : 0),
    angularDamping:damping(jar ? .5 : .05),
    sleepSpeedLimit:.14,sleepTimeLimit:.35
  })
}

export function collideShot(world,shot,hit,blocks){
  // Compute the surface contact in the struck box's frame, including edge hits.
  const local=hit.pointToLocalFrame(shot.position)
  const half=hit.shapes[0].halfExtents
  for(const k of ['x','y','z'])local[k]=Math.max(-half[k],Math.min(half[k],local[k]))
  const point=hit.pointToWorldFrame(local)
  const normal=shot.position.vsub(point)
  if(!normal.normalize()){
    shot.velocity.unit(normal)
    normal.negate(normal)
  }
  // Start just inside contact tolerance so Cannon resolves the impact in
  // this tick, including angular momentum and rebound, exactly once.
  shot.body=new C.Body({
    shape:new C.Sphere(radius),mass:ballMass,material:ball,
    collisionFilterGroup:ballCollisionGroup,
    position:point.addScaledVector(radius-.002,normal),velocity:shot.velocity,
    linearDamping:damping(1),angularDamping:damping(1)
  })
  shot.life=collisionLifetime
  world.addBody(shot.body)
  if(hit.item){
    for(const {body} of blocks){
      const d=body.position.vsub(point)
      const strength=3*Math.max(0,1-d.length()/2.5)
      if(!strength)continue
      body.wakeUp()
      d.y+=.75
      d.normalize()
      body.applyImpulse(d.scale(strength))
    }
  }
  return point
}
