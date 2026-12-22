import test from 'node:test'
import assert from 'node:assert/strict'
import {AvenueTraffic,FLEET_SIZE,BLOCK} from '../engines/drive/sim/avenue.mjs'
import {localJ} from '../engines/drive/sim/route.mjs'
import {DT,separation} from '../engines/drive/sim/physics.mjs'

test('two projections at the same instant do not advance, clone or replace traffic',()=>{
  const road=new AvenueTraffic(1)
  const frame=road.at(92,6.9)
  assert.ok(frame.some(a=>a.kind==='cross'))
  const saved=structuredClone(frame)
  assert.deepEqual(road.at(92,6.9),saved)
  road.at(93,7)
  assert.deepEqual(frame,saved)
})

test('a red light stops oncoming traffic even when cross traffic is disabled',()=>{
  const road=new AvenueTraffic(0,{cross:false})
  let stopped=false
  for(let k=0;k<2400;k++){
    const actors=road.at(11*k*DT,k*DT)
    assert.ok(actors.every(a=>a.kind!=='cross'))
    for(const a of actors)if(a.kind==='opposing'&&Math.abs(a.vx)<.1)stopped=true
  }
  assert.ok(stopped)
})

test('oncoming traffic follows, queues and clears both cross directions without interpenetration',()=>{
  let stopped=0,resumed=0,reused=0
  let minFollowing=Infinity,minCross=Infinity
  const directions=new Set()
  for(const speed of [11,13.4,14.8])for(let seed=0;seed<4;seed++){
    const road=new AvenueTraffic(seed),previous=new Map(),waiting=new Set()
    for(let tick=0;tick<24000;tick++){
      const t=tick*DT
      // Include idle periods so the world must keep moving if the ego stops.
      const x=speed*(t-Math.min(13,Math.max(0,t-25)))
      const actors=road.at(x,t)
      assert.ok(actors.length<=FLEET_SIZE+2)
      for(let i=0;i<actors.length;i++){
        const car=actors[i]
        if(car.kind==='cross'){
          directions.add(Math.sign(car.vy))
          assert.ok(Math.abs(car.x%BLOCK-localJ(Math.floor(car.x/BLOCK)))+car.hw<6.1)
          assert.equal(Math.sign(car.x%BLOCK-localJ(Math.floor(car.x/BLOCK))),Math.sign(car.vy))
        }
        for(let j=0;j<i;j++){
          const other=actors[j]
          const gap=separation(car,other)
          if(!(gap>0))assert.fail(JSON.stringify({t,seed,speed,car,other,gap}))
          if(car.kind==='opposing'&&other.kind==='cross')minCross=Math.min(minCross,gap)
          if(car.kind==='opposing'&&other.kind==='opposing'&&car.y===other.y)
            minFollowing=Math.min(minFollowing,gap)
        }
        if(car.kind!=='opposing')continue
        const old=previous.get(car.slot)
        if(old&&old.serial===car.serial){
          assert.ok(car.x<=old.x&&old.x-car.x<=13*DT)
          assert.ok(Math.abs(car.vx-old.vx)<=4.51*DT)
        }else if(old){
          assert.ok(car.x-x>260)
          reused++
        }
        if(car.vx>-.05&&!waiting.has(car.slot)){waiting.add(car.slot);stopped++}
        if(car.vx<-3&&waiting.delete(car.slot))resumed++
        previous.set(car.slot,car)
      }
    }
  }
  assert.equal(directions.size,2)
  assert.ok(stopped>0&&resumed>0&&reused>0)
  assert.ok(minFollowing>2.9&&minFollowing<10)
  assert.ok(minCross>1&&minCross<6)
})
