import {DT} from './physics.mjs'

export const BLOCK=256, JUNCTION=154
export const depot=n=>n*BLOCK+[56,68,48,59][n%4]
export const crossing=n=>n*BLOCK+JUNCTION-1.775

// In road coordinates x increases down the avenue and y increases to the
// driver's left. Keep each oncoming lane ordered from its leader to its tail.
const LANES=[{y:12.44,v:10.7,spacing:140,count:4},{y:8.84,v:12.1,spacing:84,count:7}]
const BRAKE=3.6,ACCEL=2.15,REST=3.25,HALF=2.4,WIDTH=1.12
const body=(kind,id,x,y,psi,hl,hw,vx=0,vy=0)=>({kind,id,x,y,psi,hl,hw,vx,vy})
export const FLEET_SIZE=LANES.reduce((s,l)=>s+l.count,0)

export class AvenueTraffic{
  constructor(seed=0,{cross=true,truck=true}={}){
    this.seed=seed
    this.cross=cross
    this.truck=truck
    this.arrival=new Map()
    this.time=0
    let slot=0
    this.lanes=LANES.map(({y,v,count,spacing},lane)=>Array.from({length:count},(_,i)=>({
      ...body('opposing',10+slot,lane?69+i*spacing:22+i*spacing,y,Math.PI,HALF,WIDTH,-v),
      slot:slot++,serial:0
    })))
  }
  reserve(i,t){
    const variant=(i+this.seed)%4
    if(variant===2||!this.cross)return null
    const dir=variant===1?-1:1,vy=dir*(variant===3?4.8:5.7)
    const x=i*BLOCK+JUNCTION+dir*1.775
    // Stop with the front bumper behind the painted line. Vehicles that
    // cannot stop comfortably keep priority until their rear bumper clears.
    const stop=i*BLOCK+JUNCTION+6.57+HALF+.7
    const committed=new Set()
    let start=t
    for(const lane of this.lanes)for(const car of lane){
      const speed=-car.vx
      if(car.x>=stop+speed*speed/(2*BRAKE)+.25)continue
      committed.add(car)
      const remaining=car.x-x+HALF+WIDTH+1
      if(remaining<=0)continue
      const enter=5.25+(car.y-1.45)/vy-(WIDTH+HALF+1)/Math.abs(vy)
      start=Math.max(start,t+remaining/Math.max(.1,speed)+.2-enter)
    }
    return {start,stop,committed,actor:body('cross',2,x,0,dir*Math.PI/2,HALF,WIDTH,0,vy)}
  }
  schedule(x,t){
    const i=Math.max(0,Math.floor((x+73-crossing(0))/BLOCK))
    if(crossing(i)-x<=73&&!this.arrival.has(i))this.arrival.set(i,this.reserve(i,t))
    for(const key of this.arrival.keys())if(crossing(key)<x-96)this.arrival.delete(key)
    for(const event of this.arrival.values())if(event){
      const a=event.actor
      a.y=a.vy*(t-event.start-5.25)+1.45
    }
  }
  move(x,dt){
    for(const [index,lane] of this.lanes.entries()){
      const {v,spacing}=LANES[index]
      let lead
      for(const car of lane){
        let limit=v
        const safe=(room,speed)=>Math.sqrt(speed*speed+2*BRAKE*Math.max(0,room)+(BRAKE*dt)**2)-BRAKE*dt
        if(lead){
          const room=car.x-lead.x-2*HALF-REST
          limit=Math.min(limit,safe(room,-lead.vx))
        }
        for(const event of this.arrival.values()){
          if(!event||event.committed.has(car))continue
          const a=event.actor
          const cleared=(a.y-car.y)*Math.sign(a.vy)>HALF+WIDTH+1.6
          if(!cleared)limit=Math.min(limit,safe(car.x-event.stop,0))
        }
        const speed=-car.vx
        const next=Math.max(0,speed-4.5*dt,Math.min(speed+ACCEL*dt,limit))
        car.x-=(speed+next)*.5*dt
        car.vx=-next
        lead=car
      }
      // Reuse a model only beyond the rear camera range. A recycled car has
      // a new identity and cannot inherit a previous junction reservation.
      while(lane[0].x<x-100){
        const car=lane.shift()
        car.x=Math.max(lane.at(-1).x+spacing,x+310)
        car.vx=-v
        car.serial++
        for(const event of this.arrival.values())event?.committed.delete(car)
        lane.push(car)
      }
    }
  }
  at(x,t){
    // Multiple renders and sensor reads of one physics tick are idempotent.
    while(this.time<t-1e-8){
      const dt=Math.min(DT,t-this.time)
      this.time+=dt
      this.schedule(x,this.time)
      this.move(x,dt)
    }
    const actors=[]
    const n=Math.max(0,Math.floor((x-16)/BLOCK))
    for(let i=n;i<=n+1;i++){
      const s=depot(i)
      if(this.truck&&(i+this.seed)%5!==4&&s>x-62&&s<x+168)
        actors.push(body('truck',1,s,0,0,2.9,1.13))
    }
    for(const event of this.arrival.values()){
      if(event&&Math.abs(event.actor.y)<78)actors.push({...event.actor})
    }
    for(const lane of this.lanes)for(const a of lane)if(a.x<x+270)actors.push({...a})
    return actors
  }
}
