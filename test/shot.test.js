import test from 'node:test'
import assert from 'node:assert/strict'
import {Body,Box,Vec3} from 'cannon-es'
import {advanceShot,radius} from '../src/shot.js'

const box=()=>new Body({shape:new Box(new Vec3(.25,.25,.25))})
const shot=(x=0,y=0)=>({position:new Vec3(x,y,2),velocity:new Vec3(0,0,-100)})

test('a fast ball stops at the frontmost block, regardless of array order',()=>{
  const front=box(),back=box()
  back.position.z=-.5
  for(const bodies of [[front,back],[back,front]]){
    const ball=shot()
    assert.equal(advanceShot(ball,bodies,.05),front)
    assert.ok(Math.abs(ball.position.z-.25-radius)<1e-6)
  }
})

test('grazing contacts hit but paths outside a rounded corner miss',()=>{
  const block=box()
  assert.equal(advanceShot(shot(.3999),[block],.05),block)
  assert.equal(advanceShot(shot(.35,.35),[block],.05),block)
  assert.equal(advanceShot(shot(.36,.36),[block],.05),null)
})

test('sweep accounts for a rotated block and relative motion',()=>{
  const block=box()
  block.quaternion.setFromEuler(0,Math.PI/4,0)
  assert.equal(advanceShot(shot(.47),[block],.05),block)
  block.position.x=1
  block.velocity.x=-50
  assert.equal(advanceShot(shot(),[block],.05),block)
})

test('a series of game ticks finds the same first contact as a long step',()=>{
  const ball=shot(),block=box()
  ball.velocity.z=-31.5
  let hit
  for(let i=0;i<12&&!hit;i++)hit=advanceShot(ball,[block],1/120)
  assert.equal(hit,block)
  assert.ok(Math.abs(ball.position.z-.25-radius)<1e-6)
})
