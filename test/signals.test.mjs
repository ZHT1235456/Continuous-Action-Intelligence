import assert from 'node:assert/strict'
import test from 'node:test'
import {LightTrack} from '../engines/drive/flow/light-track.mjs'
import {Navigator} from '../engines/drive/flow/navigate.mjs'
import {Drive} from '../engines/drive/sim/stream.mjs'
import {center,STOP,lights,CYCLE,hasDepot} from '../engines/drive/sim/route.mjs'
import {signalFromPixels,serviceBoard,ROI} from '../engines/drive/vla/lamps.mjs'
import {checkPacket} from '../engines/drive/vla/brain.mjs'
import {RGB} from '../engines/drive/vla/pixels.mjs'

test('adjacent junctions vary and their right of way never overlaps',()=>{
  const spacing=new Set(),offsets=new Set(),depots=new Set()
  for(let i=0;i<120;i++){
    const d=center(i+1)-center(i)
    assert.ok(d>=194&&d<=318)
    spacing.add(d);offsets.add(lights(i,0).phase);depots.add(hasDepot(i,0))
    for(let k=0;k<10*CYCLE;k++){
      const {main,side}=lights(i,k/10)
      assert.ok(main==='red'||side==='red')
    }
  }
  assert.ok(spacing.size>30&&offsets.size>30&&depots.size===2)
  assert.equal(lights(0,8.5).main,'amber')
  assert.equal(lights(0,11.5).main,'red')
  assert.equal(lights(0,13.4).side,'green')
  assert.equal(lights(0,22.5).main,'green')
})

test('upper crop is camera data, with no auxiliary light state or map in the packet',()=>{
  const sim=new Drive()
  const sky=new Uint8ClampedArray(ROI.w*ROI.h*4)
  const input={stamp:0,ego:sim.instruments(),command:sim.command,rgb:new Uint8Array(RGB),sky}
  assert.doesNotThrow(()=>checkPacket(input))
  assert.throws(()=>checkPacket({...input,sky:sky.subarray(1)}),/crop/)
  assert.throws(()=>checkPacket({...input,phase:'red'}),/interface/)
  assert.throws(()=>checkPacket({...input,stopLine:145}),/interface/)
  assert.equal(signalFromPixels(sky),null)
  // Synthetic lamps at the same projection as the 512 x 288 forward lens.
  for(const [name,rgb] of [['red',[255,148,105]],['amber',[255,205,111]],['green',[178,244,192]]]){
    sky.fill(0)
    for(const x of [223,256]){
      for(let dx=-2;dx<2;dx++)for(let dy=-2;dy<2;dy++)
        sky.set(rgb,4*((83+dy-ROI.y)*ROI.w+x+dx-ROI.x))
      const reading=signalFromPixels(sky)
      if(x===223)assert.equal(reading,null)
      else{
        assert.equal(reading.color,name)
        assert.ok(Math.abs(reading.d-17)<1)
      }
    }
  }
})

test('a transient amber pair cannot lock a stop, and a last red survives a video gap',()=>{
  const l=new LightTrack()
  l.observe({color:'amber',d:54},10,0)
  l.advance(1)
  l.observe(null,10,0)
  assert.equal(l.hold,false)
  const red={color:'red',d:31}
  l.observe(red,10,0)
  l.advance(1)
  l.observe({...red,d:30},10,.6)
  assert.ok(l.hold&&l.limit(10)<0)
  l.advance(27)
  l.observe(null,0,0)
  assert.ok(l.hold&&l.limit(0)<0)
  l.observe({color:'red',d:2.4},0,0)
  assert.equal(l.stops,1)
  const green={color:'green',d:2.4}
  l.observe(green,0,0)
  assert.ok(l.hold)
  l.observe(null,0,0)
  l.observe(green,0,0)
  assert.ok(l.hold)
  l.observe(green,0,0)
  assert.ok(!l.hold&&l.releases===1)
})

test('maintenance arrows and bridge shadows do not latch a red-light stop or a yield',()=>{
  const nav=new Navigator()
  const ego={v:10,vy:0,lateral:0,cruise:13.4}
  const objects=Array.from({length:7},()=>({p:0,d:22,lateral:0}))
  objects[0].p=.97
  const road={stripes:3,motion:0,occupancy:32}
  for(let i=0;i<4;i++)nav.update({visual:{objects,road,light:{color:'amber',d:35}},z:new Float32Array(24)},ego,0)
  assert.equal(nav.light.hold,false)
  objects[0].p=0
  objects[4].p=objects[6].p=.97
  for(let i=0;i<4;i++)nav.update({visual:{objects,road,light:{color:'red',d:54}},z:new Float32Array(24)},ego,0)
  assert.equal(nav.light.hold,true)
  assert.equal(nav.yielding,false)
})

test('an amber arrow board corroborates a weak truck sighting before the close pass',()=>{
  const sky=new Uint8ClampedArray(ROI.w*ROI.h*4)
  for(let j=0;j<3;j++)for(let dy=-3;dy<=3;dy++)
    sky.set([244,174,35,255],4*((111+dy-ROI.y)*ROI.w+247+6*j+Math.abs(dy)-ROI.x))
  const board=serviceBoard(sky)
  assert.ok(board)
  assert.equal(signalFromPixels(sky),null)
  const objects=Array.from({length:7},()=>({p:0,d:25,lateral:0}))
  objects[0].p=.68
  const ego={v:13,vy:0,lateral:0,cruise:13.4}
  const nav=new Navigator()
  for(let i=0;i<3;i++)nav.update({visual:{objects,road:{},lang:'pass',board},z:new Float32Array(24)},ego,0)
  assert.equal(nav.mode,'pass')
  nav.range=6.5
  const plan={visual:{objects,road:{},lang:'pass'},z:new Float32Array(24)}
  nav.update(plan,{...ego,v:0,lateral:2.37},0)
  assert.ok(plan.z[0]>0&&plan.z[1]>0)
  nav.light.hold=true
  nav.light.distance=2
  nav.update(plan,{...ego,v:0,lateral:2.37},0)
  assert.ok(plan.z[0]<0)
})

test('amber braking depends on the remaining distance and vehicle speed',()=>{
  for(const d of [3,32]){
    const track=new LightTrack()
    for(let i=0;i<2;i++)track.observe({color:'amber',d},10,0)
    assert.equal(track.committed,d===3)
    assert.equal(track.hold,d===32)
  }
})

test('a green light does not override an occupied crossing',()=>{
  const nav=new Navigator()
  const ego={v:3,vy:0,lateral:0,cruise:13.4}
  const objects=Array.from({length:7},()=>({p:0,d:12,lateral:0}))
  objects[6].p=objects[4].p=.99
  function observe(color,occupied){
    const road={stripes:5,motion:occupied?11:0,occupancy:occupied?34:0}
    const plan={visual:{light:{color,d:3},objects,road},z:new Float32Array(24)}
    nav.update(plan,ego,0)
    return plan.z[0]
  }
  observe('red',true);observe('red',true)
  assert.ok(nav.light.hold&&nav.yielding)
  observe('green',true)
  assert.ok(observe('green',true)<0&&nav.yielding&&!nav.light.hold)
  for(let i=0;i<4;i++)assert.ok(observe('green',false)<0)
  assert.ok(observe('green',false)>0)
})

test('the scorer records red entries even if the driver ignores the lamp',()=>{
  const sim=new Drive(10,0,{cross:false,truck:false})
  sim.e.x=center(0)-STOP-sim.e.hl-.02
  sim.k=1400
  sim.driver.sample=()=>({a:0,delta:0})
  sim.step()
  assert.equal(sim.redEntries,1)
  assert.ok(sim.e.v===10&&!sim.navigator.light.hold)
})
