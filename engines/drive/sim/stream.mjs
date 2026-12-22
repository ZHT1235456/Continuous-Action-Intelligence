import {car,integrate,separation,outside,DT} from './physics.mjs'
import {center,STOP,lights,BLOCK} from './route.mjs'
import {AvenueTraffic} from './avenue.mjs'
import {Receiver} from '../flow/control.mjs'
import {Navigator} from '../flow/navigate.mjs'
import {instruments} from '../vla/control.mjs'
import {commandFor} from '../vla/action.mjs'

export class Drive {
  constructor(cruise=13.4,seed=0,trafficOptions){
    this.command=commandFor('pass')
    this.traffic=new AvenueTraffic(seed,trafficOptions)
    this.driver=new Receiver(64,false,false,'joint')
    this.navigator=new Navigator()
    this.cruise=cruise
    this.e=car(cruise)
    this.path=this.k=this.lateral=0
    this.redEntries=0
    this.entries=[]
    this.minGap=Infinity
    this.trafficGap=Infinity
    this.hit=this.road=false
  }
  instruments(){return instruments(this.e,this.cruise,this.lateral)}
  accept(packet){
    const feedback=this.instruments()
    this.driver.feedback=feedback
    return this.driver.accept(packet,this.k,plan=>{
      this.navigator.update(plan,feedback,DT*(this.k-plan.stamp))
    })
  }
  capture(){
    const {e,k,driver,hit}=this
    const actors=this.traffic.at(e.x,k*DT)
    return {e:{...e},k,actors,hit,tracks:[],action:driver.sample(e,k),plan:driver.plan,
      visual:driver.plan?.visual,vision:true,signal:Math.abs(e.vy)>.18}
  }
  step(){
    const {driver,e,k}=this
    if(this.hit||this.road)return
    const v=e.v,front=e.x+e.hl
    integrate(e,driver.sample(e,k))
    this.lateral+=e.vy*DT
    const ds=(v+e.v)*.5*DT
    this.path+=ds
    this.navigator.advance(ds*Math.cos(e.psi))
    driver.flow.advance(driver.plan,k,driver.life)
    this.k++
    // Evaluation only. Never pass these truth-derived measurements to control.
    const i=Math.floor(front/BLOCK),bar=center(i)-STOP
    if(front<bar&&e.x+e.hl>=bar){
      const main=lights(i,this.k*DT).main
      if(main==='red')this.redEntries++
      this.entries.push({i,t:this.k*DT,main})
    }
    const actors=this.traffic.at(e.x,this.k*DT)
    for(const [i,actor] of actors.entries()){
      for(let j=0;j<i;j++){
        this.trafficGap=Math.min(this.trafficGap,separation(actor,actors[j]))
      }
      const gap=separation(e,actor)
      this.minGap=Math.min(gap,this.minGap)
      if(gap<=0)this.hit=true
    }
    this.road=outside(e)
  }
}
