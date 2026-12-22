import {preload} from '../engines/drive/src/assets.mjs'
import {setupView} from '../engines/drive/src/view.mjs'
import {createBrain} from '../engines/drive/vla/brain.mjs'
import {pixelReader} from '../engines/drive/vla/pixels.mjs'
import {UrbanDrive} from '../engines/drive/sim/urban.mjs'

export async function cityCamera(){
  await preload()
  const reader=pixelReader()
  const lens=setupView(null,null,null,{canvas:new OffscreenCanvas(512,288),street:{scene:'network',continuous:true}})
  return function test({duration=84,delay=4,period=10,pace=13.4,mirror=1,truck=true,ped=true,cross=true,queue=false,gap=-1}={}){
    if(!Number.isInteger(period)||!Number.isInteger(delay)||delay<0||delay>=period)throw Error('Require 0 <= delay < period in ticks')
    const sim=new UrbanDrive(pace,0,{truck,ped,cross,mirror,queue})
    const brain=createBrain(),series=[],n=sim.navigator
    let pending,stopped=0,brakedForPed=0,brakedForCar=0
    while(sim.k<duration*100&&!sim.hit&&!sim.road){
      const {k,e}=sim,t=k/100
      if(k%period===0&&!(gap>=0&&k>=Math.round(100*gap)&&k<Math.round(100*gap)+80)){
        const canvas=lens(sim.capture(),false,false)
        pending=brain.process({stamp:k,rgb:reader.read(canvas),sky:reader.sky(canvas),lower:reader.lower(canvas),
          command:sim.command,ego:sim.instruments()})
      }
      // Prime at rest just like the app. Delivery delay applies after startup.
      if(pending&&(!k||k-pending.stamp>=delay)){sim.accept(pending);pending=null}
      if(!k&&!sim.driver.count)throw Error('No usable initial observation')
      if(k%10===0){
        const {l,s,d,error}=sim.loc,vis=sim.driver.plan?.visual
        series.push({t,i:l.i,s,d,error,v:e.v,a:e.a,delta:e.delta,mode:n.mode,
          estimate:n.offset,fit:n.fit?.y,bar:n.junction,color:n.light.color,intent:n.intent,
          turn:n.turn?.dir,progress:n.turn?.progress,person:n.walk,cross:n.cross,truck:n.range,
          sign:vis?.street?.sign,seen:vis?.street?.person,car:vis?.street?.red,board:vis?.board,
          panel:vis?.street?.panel,adj:vis?.objects[2]?.p,p:vis?.objects[0]?.p,dist:vis?.objects[0]?.d,raw:vis?.light?.d})
      }
      if(e.v<.12)stopped++
      if(n.walk&&n.light.color==='green'&&e.v<.12)brakedForPed++
      if(n.cross&&n.light.color==='green'&&e.v<.12)brakedForCar++
      sim.step()
    }
    return {duration,pace,delay,period,mirror,truck,ped,cross,gap,t:sim.k/100,distance:sim.path,
      contact:sim.hit,offroad:sim.road,minGap:sim.minGap,trafficGap:sim.trafficGap,pedGap:sim.pedGap,
      stops:n.light.stops,releases:n.light.releases,redEntries:sim.redEntries,stopped:stopped/100,
      people:n.people,cars:n.cars,greenPedWait:brakedForPed/100,greenCarWait:brakedForCar/100,queue,paintUpdates:n.paintUpdates,passes:n.passes,returns:n.returned,
      bend:sim.bend,offset:sim.maxOffset,entries:sim.entries,turns:n.turns,completed:sim.completed,used:sim.driver.count,series}
  }
}
