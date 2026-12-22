import {preload} from '../engines/drive/src/assets.mjs'
import {setupView} from '../engines/drive/src/view.mjs'
import {createBrain} from '../engines/drive/vla/brain.mjs'
import {pixelReader} from '../engines/drive/vla/pixels.mjs'
import {Drive} from '../engines/drive/sim/stream.mjs'
import {crossing,center,STOP,depot,hasDepot} from '../engines/drive/sim/route.mjs'
import {separation} from '../engines/drive/sim/physics.mjs'

export async function camera(){
  await preload()
  const reader=pixelReader()
  const lens=setupView(null,null,null,{canvas:new OffscreenCanvas(512,288),street:{scene:'avenue',continuous:true}})
  return function test({duration=80,delay=4,pace=13.4,seed=0,gap=-1,caseName='normal'}={}){
    const sim=new Drive(pace,seed,{cross:caseName!=='no-cross',truck:caseName!=='no-truck'})
    const brain=createBrain(),series=[]
    if(caseName==='clear')sim.traffic.at=()=>[]
    const n=sim.navigator
    let pending,passed=0,intersections=0,maxY=0,minY=0,stopped=0
    const holds=[]
    let nearest=null,closest=Infinity,sites=0
    for(let i=0;i<duration*100&&!sim.hit&&!sim.road;i++){
      const {k,e}=sim,t=k/100
      if(k%10===0&&!(t>=gap&&t<gap+.8)){
        const frame=sim.capture()
        const canvas=lens(frame,false,false),rgb=reader.read(canvas),sky=reader.sky(canvas)
        if(caseName==='blind'&&k>=180){rgb.fill(0);sky.fill(0)}
        pending=brain.process({stamp:k,rgb,sky,command:sim.command,ego:sim.instruments()})
      }
      if(pending&&k-pending.stamp>=delay){sim.accept(pending);pending=null}
      if(k%20===0){
        const obs=sim.driver.plan?.visual?.objects??[]
        series.push([t,e.x,e.y,e.v,e.a,n.mode,n.range,n.junction,n.yielding,sim.driver.count,
          ...obs.map(o=>[o.p,o.d,o.lateral]),sim.minGap,sim.driver.plan?.visual.road,n.light.distance,n.light.color,n.light.hold,sim.driver.plan?.visual.light])
      }
      if(e.v<.12){
        stopped++
        if(n.light.hold&&holds.at(-1)?.i!==intersections)
          holds.push({i:intersections,t,clearance:center(intersections)-STOP-e.x-e.hl})
      }
      minY=Math.min(minY,e.y);maxY=Math.max(maxY,e.y)
      if(e.x>crossing(intersections)+11)intersections++
      if(e.x>depot(sites)+6){
        if(sim.traffic.truck&&hasDepot(sites,seed))passed++
        sites++
      }
      for(const a of sim.traffic.at(e.x,t)){
        const d=separation(e,a)
        if(d<closest){closest=d;nearest=[t,e.x,e.y,a.kind,a.y]}
      }
      sim.step()
    }
    return {caseName,duration,delay,pace,seed,gap,t:sim.k/100,distance:sim.path,contact:sim.hit,offroad:sim.road,
      minGap:sim.minGap,trafficGap:sim.trafficGap,nearest,minY,maxY,stopped:stopped/100,depotSites:passed,intersections,
      holds,stops:n.light.stops,releases:n.light.releases,redEntries:sim.redEntries,entries:sim.entries,
      passes:n.passes,returns:n.returned,yields:n.yields,used:sim.driver.count,series}
  }
}
