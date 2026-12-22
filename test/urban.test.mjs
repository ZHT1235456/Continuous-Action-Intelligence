import test from 'node:test'
import assert from 'node:assert/strict'
import {Grid,at,phase,cycle,QUARTER} from '../engines/drive/sim/boulevard.mjs'
import {UrbanDrive} from '../engines/drive/sim/urban.mjs'
import {StreetPilot} from '../engines/drive/flow/street-pilot.mjs'
import {checkPacket} from '../engines/drive/vla/brain.mjs'
import {ROI} from '../engines/drive/vla/lamps.mjs'
import {cruiseRoute} from '../engines/drive/sim/itinerary.mjs'
import {guidance} from '../src/navigation.mjs'
import {ROWS} from '../engines/drive/vla/street-eye.mjs'
import {RGB} from '../engines/drive/vla/pixels.mjs'
import {DT} from '../engines/drive/sim/physics.mjs'

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)

test('curved lanes have constant width and join all three exits with matching poses',()=>{
  for(const mirror of [1,-1]){
    const g=new Grid(mirror)
    for(let i=0;i<100;i++){
      const l=g.get(i),next=g.get(i+1),length=l.end+l.arc
      for(const s of [0,l.from+.32*l.run,l.end,l.end+.64*l.arc,length]){
        const a=at(l,s),b=at(l,s,3.6)
        near(Math.hypot(a.x-b.x,a.y-b.y),3.6)
        near(a.psi,b.psi)
        const pos=g.locate(i,at(l,s,.3))
        near(pos.d,.3,1e-4)
        near(pos.error,0,1e-4)
      }
      const last=at(l,length)
      near(last.x,next.x);near(last.y,next.y)
      near(last.psi,next.psi);near(last.psi-l.psi,QUARTER*l.turn)
      assert.ok(g.legs.length<=7)
    }
  }
})

test('green or amber grants never conflict, even with different junction offsets',()=>{
  for(let i=0;i<30;i++)for(let k=0;k<cycle*100;k++){
    const {main,side}=phase(i,k*DT)
    assert.ok(side==='red'||main==='red')
  }
})

test('only camera crops, command and instruments cross the urban inference boundary',()=>{
  const sim=new UrbanDrive()
  const p={command:sim.command,ego:sim.instruments(),stamp:0,rgb:new Uint8Array(RGB),
    lower:new Uint8ClampedArray(512*ROWS*4),sky:new Uint8ClampedArray(ROI.w*ROI.h*4)}
  checkPacket(p)
  for(const extra of [{turn:1},{segments:[]},{actors:[]},{position:sim.loc},{signal:'green'}])
    assert.throws(()=>checkPacket({...p,...extra}),/interface/)
  assert.throws(()=>checkPacket({...p,lower:p.lower.slice(4)}),/crop/)
  assert.throws(()=>checkPacket({...p,ego:{...p.ego,psi:0}}),/odometry/)
  // A curved road cannot steer a vehicle with no camera feed.
  for(let k=0;k<350;k++)sim.step()
  near(sim.k,0);near(sim.e.x,0);near(sim.e.psi,0);near(sim.e.y,0)
  assert.equal(sim.driver.count,0)
})

test('same odometry, opposite lane paint yields opposite steering with bounded rate',()=>{
  for(const dir of [1,-1]){
    const n=new StreetPilot()
    const rows=[4,4.4,5,5.3,6,7,8,9,10,11].map(d=>[d,-1.6375+dir*.012*d*d])
    n.observeLane({rows},10)
    assert.ok(n.steer*dir>.04)
    let prev=0
    for(let k=0;k<20;k++){
      const {delta}=n.control({},10)
      assert.ok(delta*dir>0&&Math.abs(delta-prev)<=DT*.55+1e-9)
      prev=delta
    }
  }
})

test('delayed guides are rotated and translated only by motion since the shutter',()=>{
  const n=new StreetPilot()
  n.advance(3.2,0,0)
  n.advance(.9,0,0)
  n.advance(0,.1,0)
  const frame={rows:[[8.9,1.8]],guides:[[8.9,1.8]]}
  const {guides}=n.register(frame,2*DT)
  near(guides[0][0],8*Math.cos(.1)+1.8*Math.sin(.1))
  near(guides[0][1],1.8*Math.cos(.1)-8*Math.sin(.1))
  assert.equal(n.register(frame,0),frame)
})

test('navigation counts the curved approach and advances only at the exit',()=>{
  for(const mirror of [-1,1]){
    const grid=new Grid(mirror),leg=grid.get(0)
    const nav=s=>guidance({l:leg,s},2.31)
    assert.ok(nav(0).metres>leg.end-2.31)
    assert.equal(nav(0).dir,mirror)
    let last=nav(0).metres
    for(let i=1;i<=leg.end;i++){
      const distance=nav(i).metres
      assert.ok(distance<=last&&distance>=0)
      last=distance
    }
    assert.ok(nav(leg.end+1).inside)
    assert.equal(guidance({l:grid.get(1),s:0},2.31).dir,-mirror)
    assert.equal(guidance({l:grid.get(2),s:0},2.31).dir,0)
  }
})

test('route intent cannot initiate a turn without visual registration and a permissive signal',()=>{
  const nav=cruiseRoute()
  const n=new StreetPilot(nav)
  const sample=light=>({light,street:{red:0,moving:0,person:null}})
  for(let i=0;i<8;i++)n.intersection(sample(null),8,0)
  assert.equal(n.intent,null);assert.equal(n.turn,null)
  for(let i=0;i<4;i++)n.intersection(sample({color:'red',d:3}),0,0)
  assert.equal(n.intent,1);assert.equal(n.turn,null)
  const missing=new StreetPilot()
  for(let i=0;i<6;i++)missing.intersection(sample({color:'green',d:3}),0,0)
  assert.equal(missing.turn,null)
})

test('red holds, green with a person or vehicle still holds, clearing allows the navigation turn',()=>{
  for(const dir of [1,-1,0])for(const person of [true,false]){
    const n=new StreetPilot(()=>dir)
    const observe=(color,occupied)=>n.intersection({
      light:{color,d:3.1},street:{red:occupied&&!person?55:0,
        person:occupied&&person?{x:256,count:80,h:16}:null,moving:0}
    },0,0)
    for(let j=0;j<4;j++)observe('red',false)
    assert.ok(n.light.hold);assert.equal(n.turn,null)
    for(let j=0;j<4;j++)observe('green',true)
    assert.ok(n.yielding&&!n.light.hold);assert.equal(n.turn,null)
    for(let j=0;j<4;j++)observe('green',false)
    assert.equal(n.turn.dir,dir)
    assert.equal(n.light.stops,1)
    assert.equal(n.light.releases,1)
  }
})

test('guide dashes update the turn estimate while broad or inconsistent strokes are rejected',()=>{
  const n=new StreetPilot()
  n.turn={x:0,y:.22,dir:0,heading:0,progress:0,length:30,r:15}
  n.correctTurn({guides:[[6,0],[7,0],[8,0],[9,0]]})
  assert.equal(n.paintUpdates,0)
  n.correctTurn({guides:[[6,1.8],[7,1.8],[8,1.8],[9,1.8]]})
  assert.ok(n.turn.y>0&&n.turn.y<.22)
  assert.equal(n.paintUpdates,1)
})
