import {DT} from './physics.mjs'

import {BLOCK,STOP,center,hasDepot,depot,lights,CYCLE} from './route.mjs'
export {BLOCK,depot,crossing} from './route.mjs'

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
  schedule(x,t){
    const n=Math.floor(x/BLOCK)
    for(const key of this.arrival.keys())if(center(key)<x-86)this.arrival.delete(key)
    for(let i=Math.max(0,n);i<=n+1;i++){
      const distance=center(i)-x
      if(distance>160||distance< -86)continue
      if(!this.arrival.has(i)){
        const variant=(i+this.seed)%4,dir=variant%2?-1:1
        const actor=body('cross',[2,4,3][i%3],center(i)+dir*1.775,0,dir*Math.PI/2,HALF,WIDTH,0,dir*(variant>=2?6.9:6.4))
        this.arrival.set(i,{actor})
      }
    }
    for(const [i,{actor}] of this.arrival){
      const {phase}=lights(i,t)
      // The car reaches the middle of the avenue 2.6 s into cross green.
      // Wrap only beyond the visible end of the transverse street.
      const elapsed=(phase-22.2+1.5*CYCLE)%CYCLE-CYCLE*.5
      actor.y=6.22+actor.vy*elapsed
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
        const speed=-car.vx
        const i=Math.floor(car.x/BLOCK)
        const room=car.x-center(i)-STOP-HALF-.7
        if(i>=0&&room>=-.1&&room<70&&car.committed!==i){
          const {main}=lights(i,this.time)
          if(main==='amber'&&room<speed*speed/(2*BRAKE)+.35&&!car.braking){
            car.committed=i
          }else{
            car.braking=main!=='green'
            if(car.braking)limit=Math.min(limit,safe(room,0))
          }
        }else car.braking=false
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
        car.committed=null;car.braking=false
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
      if(this.truck&&hasDepot(i,this.seed)&&s>x-62&&s<x+168)
        actors.push(body('truck',1,s,0,0,2.9,1.13))
    }
    for(const event of this.arrival.values()){
      if(this.cross&&Math.abs(event.actor.y-6.22)<71&&Math.abs(event.actor.x-x)<113)actors.push({...event.actor})
    }
    for(const lane of this.lanes)for(const a of lane)if(a.x<x+270)actors.push({...a})
    return actors
  }
}
