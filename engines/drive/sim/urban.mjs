import {Drive} from './stream.mjs'
import {Grid,phase,BAR} from './boulevard.mjs'
import {cruiseRoute} from './itinerary.mjs'
import {cityActors} from './city-traffic.mjs'
import {StreetPilot} from '../flow/street-pilot.mjs'
import {DT,integrate,separation} from './physics.mjs'

export class UrbanDrive extends Drive{
  constructor(speed=13.4,seed=0,options={}){
    super(speed,seed,options)
    this.options=options
    const route=cruiseRoute(options.mirror)
    this.navigator=new StreetPilot(route)
    this.grid=new Grid(options.mirror,route)
    this.loc=this.grid.locate(0,this.e)
    this.completed=[]
    this.maxOffset=this.bend=0
    this.pedGap=Infinity
    this.traffic={at:(_,t)=>cityActors(this.loc,t,options)}
  }
  instruments(){
    return {a:this.e.a,v:this.e.v,vy:this.e.v*Math.sin(this.navigator.heading),
      lateral:this.navigator.offset,cruise:this.cruise}
  }
  capture(){
    const frame=super.capture()
    const {l,s}=this.loc,n=this.navigator
    frame.e.travel=this.path
    frame.station=l.station+s
    frame.segments=[this.grid.get(l.i-1),l,this.grid.get(l.i+1)].filter(Boolean)
    frame.signal=n.turn?.dir??(n.mode==='pass'?1:n.mode==='return'?-1:n.intent??0)
    return frame
  }
  step(){
    // Match the live sampler. The simulation clock starts with the first
    // accepted prediction so an unobserved car cannot coast into a bend.
    if(this.hit||this.road||!this.driver.count)return
    const {driver,e,k,navigator:n}=this,prev=this.loc
    const speed=e.v,yaw=e.psi
    integrate(e,n.control(driver.sample(e,k),speed))
    const ds=(speed+e.v)*.5*DT
    n.advance(ds,e.psi-yaw,Math.atan(.5*Math.tan(e.delta)))
    this.path+=ds
    this.k++
    driver.flow.advance(driver.plan,k,driver.life)
    // Independent ground truth evaluation starts here, downstream of control.
    const {l,s,d,error,inBox}=this.loc=this.grid.locate(prev.l.i,e)
    if(l.i!==prev.l.i)this.completed.push({index:prev.l.i,dir:prev.l.turn,t:this.k*DT})
    if(prev.s+e.hl<l.end-BAR&&s+e.hl>=l.end-BAR&&prev.l===l){
      const main=phase(l.i,this.k*DT).main
      this.entries.push({i:l.i,t:this.k*DT,main})
      if(main==='red')this.redEntries++
    }
    const half=e.hw*Math.abs(Math.cos(error))+e.hl*Math.abs(Math.sin(error))
    this.road=d-half< -1.8||d+half>5.4
    if(!inBox&&s>l.from&&s<l.from+l.run){
      this.bend=Math.max(this.bend,Math.abs(e.psi-l.psi))
      if(n.mode==='keep')this.maxOffset=Math.max(this.maxOffset,Math.abs(d))
    }
    const actors=cityActors(this.loc,this.k*DT,this.options)
    for(const [i,a] of actors.entries()){
      for(let j=0;j<i;j++)this.trafficGap=Math.min(this.trafficGap,separation(a,actors[j]))
      const gap=separation(e,a)
      this.minGap=Math.min(gap,this.minGap)
      if(a.kind==='ped')this.pedGap=Math.min(gap,this.pedGap)
      if(gap<=0)this.hit=true
    }
  }
}
