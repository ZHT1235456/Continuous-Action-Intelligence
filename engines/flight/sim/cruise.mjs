import {dt,init,gust,step,mat,norm,sub,clip} from './quad.mjs'
import {pilot} from '../control/pilot.mjs'
import {ValleyMotion} from '../control/valley-motion.mjs'
export class Cruise{
 constructor({p,yaw,order,seed}){
  this.mission='jungle';this.i=0;this.order=order;this.seed=seed
  this.s=init(p)
  this.s.q=[Math.cos(yaw/2),0,0,Math.sin(yaw/2)]
  this.motion=new ValleyMotion(yaw,p[2]);this.tilt=0
  this.distance=0;this.frames=0;this.used=0;this.skipped=0
 }
 get time(){return this.i*dt}
 get heading(){const x=mat(this.s.q)[0];return Math.atan2(x[1],x[0])}
 get input(){return {t:this.time,z:this.s.p[2],v:this.s.v.slice(),yaw:this.heading,order:this.order}}
 get age(){return this.motion.last?this.time-this.motion.last.t:this.time}
 get sample(){return this.i%25===0}
 receive(msg){if(this.motion.receive(msg,this.time))this.used++;else this.skipped++}
 tick(){
  const t=this.time,r=this.motion.step(t,this.s)
  const s=step(this.s,pilot(this.s,r),gust(t,this.seed))
  this.distance+=norm(sub(s.p,this.s.p))
  this.s=s;this.i++
  this.tilt=Math.acos(clip(mat(s.q)[2][2],-1,1))
 }
}
