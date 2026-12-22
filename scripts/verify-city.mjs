import fs from 'node:fs'
import assert from 'node:assert/strict'

export function verifyCity(results){
  for(const [id,r] of Object.entries(results)){
   assert.equal(r.contact||r.offroad,false,id+' contact or off road')
   assert.equal(r.t,r.duration,id+' incomplete')
   assert.ok(r.trafficGap>0,id+' traffic overlap')
   assert.equal(r.redEntries,0,id+' crossed the stop line on red')
   if(r.gap>=0)assert.equal(r.used,r.duration*10-8,id+' missing eight frames')
   assert.ok(r.entries[0]?.main==='green',id+' first green')
   const data=JSON.parse(fs.readFileSync('.cache/'+id+'.json','utf8')).series
   const approach=data.filter(f=>f.i===0&&f.color==='red'&&f.bar!=null)
   assert.ok(approach.length>1&&approach.every(f=>f.bar>0),id+' crosses while observing red')
   // Slow approaches can still be far upstream when the light turns green.
   // Require the full stop/restart at the bar if the car reached it on red.
   const nearBar=approach.at(-1).bar<10
   if(nearBar){
     assert.ok(r.stops>=1&&r.releases>=1&&approach.some(f=>f.v<.12),id+' stop and restart')
   }else{
     assert.ok(approach.at(-1).v<approach[0].v&&approach.at(-1).bar>10,id+' approach on red must decelerate')
   }
   if(id==='cruise')assert.ok(nearBar&&r.stops>=1&&r.releases>=1,'baseline full stop')
   assert.ok(r.bend>.3&&r.paintUpdates>0,id+' visual steering')
   const expected=[r.mirror,-r.mirror,0].slice(0,r.duration>=80?3:r.duration>=60?2:1)
   assert.deepEqual(r.completed.slice(0,expected.length).map(c=>c.dir),expected,id+' exits')
   assert.deepEqual(r.turns.slice(0,expected.length).map(c=>c.dir),expected,id+' pilot choices')
   for(const exit of r.completed)assert.equal(exit.dir,r.turns[exit.index]?.dir,id+' route disagrees with visual decision')
   if(r.ped){
     const waiting=data.filter(f=>f.i===0&&f.person&&f.color==='green')
     assert.ok(waiting.length>3&&r.pedGap>0&&r.entries[0].t>waiting.at(-1).t,id+' yields to pedestrian')
     if(nearBar)assert.ok(r.greenPedWait>1,id+' stay stopped for pedestrian')
     else assert.ok(Math.min(...waiting.map(f=>f.v))<3,id+' slow before crosswalk')
   }
   else assert.equal(r.greenPedWait,0,id+' spurious pedestrian')
   if(r.truck)assert.ok(r.passes>=1&&r.returns>=1,id+' truck bypass')
   else assert.equal(r.passes,0,id+' spurious lane change')
  }
  const {cruise,blocked,empty,'no-ped':clear}=results
  assert.ok(cruise.distance>2000&&cruise.completed.length>=9&&cruise.returns>=4)
  assert.ok(cruise.entries[0].t>clear.entries[0].t+2,'green crosswalk hold')
  assert.ok(blocked.greenCarWait>1&&blocked.entries[0].t>clear.entries[0].t+2,'blocked box hold')
  assert.equal(empty.cars,0,'empty junction')
}
