import {clip,dt} from '../sim/quad.mjs'
import {filter} from './flow.mjs'
export const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x))
// Commands evolve in physical time, with the same state carried through each packet boundary.
export class Axis{
 constructor(value){this.x=value;this.v=0}
 update(target,k,rate){
  const [x,v]=filter(this.x,this.v,target,k,dt)
  this.x+=clip(x-this.x,-rate*dt,rate*dt)
  this.v=clip(v,-rate,rate)
 }
}
export class ValleyMotion{
 constructor(yaw,z){
  this.bearing=new Axis(yaw);this.level=new Axis(z);this.pace=new Axis(0)
  this.last=null;this.latest=-Infinity;this.remaining=0;this.ceiling=Infinity
 }
 receive(msg,t){
  if(msg.t<=this.latest||msg.t>t+1e-6)return false
  this.latest=msg.t
  if(!msg.valid||t-msg.t>.45)return false
  this.last=msg
  if(msg.threat){
   const {range,ceiling}=msg.threat
   this.ceiling=Math.min(this.ceiling,ceiling)
   this.remaining=Math.max(this.remaining,range+9-(t-msg.t)*this.pace.x)
  }
  return true
 }
 step(t,s){
  const a=this.last,age=a?t-a.t:Infinity
  const k=clip((age-.25)/.62,0,1)
  this.remaining=Math.max(0,this.remaining-Math.hypot(s.v[0],s.v[1])*dt)
  if(!this.remaining)this.ceiling=Infinity
  const active=this.remaining>0
  const v=a?Math.min(a.pace,active?7.6:12)*(1-k*k*(3-2*k)):0
  const goal=a&&age<.65?Math.min(this.ceiling,a.level):this.level.x
  const turn=a&&age<.55?wrap(a.direction-this.bearing.x):0
  this.bearing.update(this.bearing.x+turn,this.underCanopy?8.1:6,this.underCanopy?1.02:.66)
  this.level.update(goal,this.underCanopy?4.35:active?2.95:1.8,active?4.3:2.9)
  // Increase deceleration authority progressively as the frame gets stale.
  this.pace.update(v,3.6+1.8*k,4.3+2.7*k)
  const yaw=this.bearing.x,c=Math.cos(yaw),d=Math.sin(yaw),w=this.pace.x*this.bearing.v
  return {p:[s.p[0],s.p[1],this.level.x],v:[this.pace.x*c,this.pace.x*d,.39*this.level.v],
    a:[.35*(this.pace.v*c-w*d),.35*(this.pace.v*d+w*c),0],yaw}
 }
}
