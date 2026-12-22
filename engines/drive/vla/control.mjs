import {track} from '../sim/physics.mjs'

// Low-level actuator interface is limited to ego instruments and network
// output. Absolute road position, actors and event schedules do not enter.
export const TTL=38
export const PERIOD=10
export function instruments(e,cruise,lateral){
  return {v:e.v,vy:e.vy,a:e.a,lateral,cruise}
}
export function readAction(plan,k){
  const n=Math.max(0,Math.min(11,(k-plan.start)/20))
  const i=Math.floor(n),j=Math.min(11,i+1),f=n-i
  return {a:7*(plan.z[2*i]*(1-f)+plan.z[2*j]*f),
    vy:2*(plan.z[2*i+1]*(1-f)+plan.z[2*j+1]*f)}
}
export class Receiver {
  constructor(life=TTL){
    if(!Number.isInteger(life)||life<1||life>220)throw Error('Invalid action lifetime')
    this.life=life
    this.plan=null;this.last=-1;this.lastFault='';this.lastImage=null
    this.errors=0;this.rejected=0;this.count=0
  }
  accept(packet,k){
    const {stamp,z,visual,tag}=packet
    if(!Number.isInteger(stamp)||stamp<=this.last||stamp>k||k-stamp>=this.life){
      this.rejected++;return false
    }
    this.last=stamp
    this.lastImage={stamp,tag,wall:packet.wall,kernel:packet.kernel}
    if(packet.fault||!visual||!(z instanceof Float32Array)||z.length!==24||!z.every(Number.isFinite)){
      this.errors++
      this.lastFault=packet.fault||'invalid'
      return false
    }
    this.lastFault=''
    this.plan={stamp,start:stamp,published:k,z:Float32Array.from(z),target:visual.locked?3.6:0,
      n:0,visual,engine:'rgb',reuse:false}
    this.count++
    return true
  }
  sample(ego,k){
    const p=this.plan,age=p?k-p.stamp:null
    const valid=!!p&&age>=0&&age<this.life
    const {a,vy}=valid?readAction(p,k):{a:-5.5,vy:0}
    const hard=valid&&!!p.visual.crossing?.urgent&&a<-4.6
    const u=track({v:ego.v,psi:ego.psi},a,vy,hard)
    return {...u,vy,valid,override:false,hard,cautious:!valid,
      source:valid?'rgb':'timeout',reason:valid?'':this.lastFault||'late'}
  }
}
