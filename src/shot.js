import {Vec3} from 'cannon-es'

export const radius=.15
const local=new Vec3(), delta=new Vec3(), relative=new Vec3()

// Advance to the supporting plane of the rounded box. Unlike an expanded
// AABB, this also leaves room for genuine misses around edges and corners.
function contactTime(body,position,velocity,limit){
  const half=body.shapes[0].halfExtents
  body.pointToLocalFrame(position,local)
  velocity.vsub(body.velocity,relative)
  body.vectorToLocalFrame(relative,delta)
  let t=0
  for(let i=0;i<20;i++){
    const x=local.x+delta.x*t,y=local.y+delta.y*t,z=local.z+delta.z*t
    const dx=x-Math.max(-half.x,Math.min(x,half.x))
    const dy=y-Math.max(-half.y,Math.min(y,half.y))
    const dz=z-Math.max(-half.z,Math.min(z,half.z))
    const dist=Math.hypot(dx,dy,dz)
    if(dist<=radius+1e-6)return t
    const closing=-(dx*delta.x+dy*delta.y+dz*delta.z)/dist
    if(closing<=0)break
    t+=(dist-radius)/closing
    if(t>limit)break
  }
  return Infinity
}

// Sweep up to the first hit. Spent balls are simulated by the physics solver.
export function advanceShot(shot,bodies,dt){
  const {position,velocity}=shot
  let first=null,time=dt
  for(const body of bodies){
    if(!body.shapes[0].halfExtents)continue
    const t=contactTime(body,position,velocity,time)
    if(t<=time){
      first=body
      time=t
    }
  }
  position.addScaledVector(time,velocity,position)
  return first
}
