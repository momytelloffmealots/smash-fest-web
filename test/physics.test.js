import test from 'node:test'
import assert from 'node:assert/strict'
import {Vec3} from 'cannon-es'
import {advanceShot} from '../src/shot.js'
import {makeWorld,blockBody,collideShot,launchSpeed,platformBody} from '../src/physics.js'

const step=1/120
function shoot(world,blocks,x=0){
  const shot={position:new Vec3(x,0,2),velocity:new Vec3(0,0,-launchSpeed)}
  const hit=advanceShot(shot,world.bodies,.1)
  collideShot(world,shot,hit,blocks)
  world.step(step)
  return shot.body
}

test('a box transfers momentum to the box behind it',()=>{
  const world=makeWorld()
  const blocks=[0,-.5].map(z=>{
    const body=blockBody('can',1,1)
    body.position.z=z
    world.addBody(body)
    body.sleep()
    return body.item={body}
  })
  const ball=shoot(world,blocks)
  assert.ok(blocks[0].body.velocity.z < -10)
  assert.ok(ball.velocity.z > -launchSpeed)
  for(let i=0;i<4;i++)world.step(step)
  assert.ok(blocks[1].body.velocity.z < -5)
})

test('an off-center hit spins a can without runaway rotation',()=>{
  const world=makeWorld()
  const body=blockBody('can',1,1)
  world.addBody(body)
  body.item={body}
  shoot(world,[body.item],.2)
  assert.ok(body.angularVelocity.length()>1)
  assert.ok(body.angularVelocity.length()<=7.001)
})

test('shots rebound from the platform without triggering the blast',()=>{
  const world=makeWorld()
  world.addBody(platformBody(3,1))
  const body=blockBody('can',1,1)
  body.position.set(1,1,0)
  world.addBody(body)
  body.sleep()
  const ball=shoot(world,[{body}])
  assert.ok(ball.velocity.z>0)
  assert.equal(body.velocity.length(),0)
})
