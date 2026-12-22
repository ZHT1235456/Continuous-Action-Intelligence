import test from 'node:test'
import assert from 'node:assert/strict'
import {Drive} from '../engines/drive/sim/stream.mjs'
import {Navigator} from '../engines/drive/flow/navigate.mjs'
import {AvenueTraffic,BLOCK} from '../engines/drive/sim/avenue.mjs'
import {checkPacket} from '../engines/drive/vla/brain.mjs'
import {RGB} from '../engines/drive/vla/pixels.mjs'
import {DT} from '../engines/drive/sim/physics.mjs'

const ego={v:13.4,vy:0,lateral:0,a:0,cruise:13.4}
const observe=(n,objects={},road={},lateral=0)=>{
  const visual={lang:'pass',road,objects:Array.from({length:7},(_,i)=>({p:0,d:80,lateral:0,...objects[i]}))}
  const plan={z:new Float32Array(24),visual}
  n.update(plan,{...ego,lateral},0)
  assert.ok(plan.z.every(Number.isFinite))
  return plan
}
const truck={0:{p:.98,d:40}}

test('instrument bus excludes absolute pose and traffic',()=>{
  const sim=new Drive()
  assert.deepEqual(sim.instruments(),ego)
  const observation={stamp:10,rgb:new Uint8Array(RGB),ego:sim.instruments(),command:sim.command}
  assert.doesNotThrow(()=>checkPacket(observation))
  assert.throws(()=>checkPacket({...observation,actors:[]}),/camera interface/)
  assert.throws(()=>checkPacket({...observation,ego:{...ego,x:1}}),/odometry/)
})
test('one session crosses three former episode boundaries without resetting the clock or odometer',()=>{
  const sim=new Drive()
  const policy=sim.driver,nav=sim.navigator
  sim.traffic.at=()=>[]
  policy.sample=()=>({a:0,delta:0})
  for(let k=0;k<3800;k++)sim.step()
  assert.equal(sim.k*DT,38)
  assert.ok(Math.abs(sim.path-38*ego.cruise)<1e-6)
  assert.equal(sim.driver,policy)
  assert.equal(sim.navigator,nav)
})
test('crossing schedule expires behind the car',()=>{
  const traffic=new AvenueTraffic()
  for(let i=0;i<1000;i++){
    traffic.at(i*BLOCK+137,i*20)
    assert.ok(traffic.arrival.size<=2)
  }
})
test('adjacent traffic inhibits a pass and induces braking',()=>{
  const nav=new Navigator()
  const blocked={...truck,2:{p:.97,d:14,lateral:3.6}}
  for(let i=0;i<7;i++)assert.ok(observe(nav,blocked).z[0]<0)
  assert.equal(nav.mode,'keep')
  for(let i=0;i<4;i++)observe(nav,truck)
  assert.equal(nav.mode,'pass')
})
test('new video evidence can veto an early merge after a bad far-range estimate',()=>{
  const nav=new Navigator()
  for(let i=0;i<3;i++)observe(nav,truck)
  assert.equal(nav.mode,'pass')
  nav.advance(57)
  // The far detector drops out before the truck reappears in close view.
  for(let i=0;i<6;i++){
    observe(nav,{0:{p:.46,d:35-i,lateral:-3.5}},{},3.6)
    nav.advance(1)
    assert.equal(nav.mode,'pass')
  }
  const near=d=>observe(nav,{0:{p:.98,d,lateral:-3.5}},{},3.6)
  near(20)
  nav.advance(1)
  near(19)
  assert.equal(nav.mode,'pass')
  assert.ok(nav.range>=18)
  nav.advance(18)
  observe(nav,{},{},3.6)
  assert.equal(nav.mode,'pass')
  nav.advance(20)
  observe(nav,{},{},3.6)
  assert.equal(nav.mode,'return')
  observe(nav)
  assert.equal(nav.mode,'keep')
  assert.equal(nav.returned,1)
})
test('only a visually occupied junction triggers a yield and clear frames release it',()=>{
  const n=new Navigator()
  const junction={6:{p:.92,d:20}}
  const road={stripes:5,occupancy:0,motion:0}
  for(let i=0;i<8;i++)observe(n,junction,road)
  assert.equal(n.yields,0)
  const occupied={...junction,4:{p:.95,d:20}}
  const command=observe(n,occupied,{...road,motion:11,occupancy:28})
  assert.ok(n.yielding&&command.z[0]<0)
  for(let i=0;i<4;i++)observe(n,junction,road)
  assert.ok(n.yielding)
  observe(n,junction,road)
  assert.equal(n.yielding,false)
  assert.equal(n.yields,1)
})
test('loss of camera input leads to a sustained stop without a restart',()=>{
  const sim=new Drive()
  for(let i=0;i<1250;i++)sim.step()
  assert.equal(sim.e.v,0)
  assert.equal(sim.hit,false)
  assert.equal(sim.k,1250)
})

test('a weak close motion edge needs confirmation but a strongly occupied lane gets an immediate yield',()=>{
  for(const strong of [false,true]){
    const n=new Navigator()
    const objects={6:{p:.97,d:7}}
    const road={stripes:6,motion:9,occupancy:strong?32:27}
    for(let i=0;i<3;i++)observe(n,objects,road)
    objects[4]={p:.95,d:7}
    observe(n,objects,road)
    assert.equal(n.yielding,strong)
    observe(n,objects,road)
    assert.equal(n.yielding,true)
  }
})
