// Coordinates are physical (s, m/s², m/s). B(t+tau) is the last
// time-stamped VLA proposal. Each characteristic keeps t+tau fixed.
// Integrate e' = -rate*e - strength*max(e,0)^2, e=A-B, exactly.
// Optional learned branch uses two held, strictly positive coefficients.
import {DT} from '../sim/physics.mjs'
import {aim,staleGate} from './precaution.mjs'
import {schedule} from './joint.mjs'
export const HORIZON=220
export const rates=Object.freeze({a:10,brake:22,vy:16})
const xa=Math.exp(-rates.a*DT),xy=Math.exp(-rates.vy*DT)
const nonlinear=rates.brake*(1-xa)/rates.a

export function relax(error,seconds,rate=rates.a,strength=rates.brake){
  const x=Math.exp(-rate*seconds)
  return error*x/(1+strength*Math.max(0,error)*(1-x)/rate)
}

// Half-line with constant continuation beyond the final knot. On the
// 10 ms grid the one-cell characteristic shift incurs no interpolation.
export class ActionFlow {
  constructor(){
    this.a=new Float64Array(HORIZON+1)
    this.vy=new Float64Array(HORIZON+1)
    this.tick=null
  }
  start(plan,k){
    if(this.tick!==null)return
    this.tick=k
    this.update(plan,k,true)
  }
  advance(plan,k,life){
    if(this.tick===null)return
    if(this.tick!==k)throw Error('Flow clock mismatch')
    this.update(k-plan.stamp<life?plan:null,k+1,false)
    this.tick=k+1
  }
  update(plan,next,boot){
    const {a,vy}=this
    const z=plan?.z
    const net=plan?.learned
    const gate=net?.prepare&&!boot?staleGate(next-1-plan.stamp):0
    const fraction=net?.reserve>0&&!boot?schedule(next-1-plan.stamp,net.wait):0
    const tighter=net?Math.exp(-DT*net.down):0
    const release=net?Math.exp(-DT*net.up):0
    const q=net?.quad?net.quad*(1-tighter)/net.down:0
    for(let j=0;j<=HORIZON;j++){
      let target=-5.5,side=0
      if(z){
        const t=Math.min(HORIZON,next+j-plan.stamp)
        const i=Math.min(10,Math.floor(t/20)),f=t/20-i,b=2*i
        target=7*((1-f)*z[b]+f*z[b+2])
        if(gate>0)target=aim(target,net.prepare,gate)
        if(fraction>0)target+=fraction*(net.brakeWeights?
          net.brakeWeights[0]*Math.min(0,-3-target)+net.brakeWeights[1]*Math.min(0,-8.6-target):
          Math.min(0,-net.reserve-target))
        side=2*((1-f)*z[b+1]+f*z[b+3])
      }
      if(boot){a[j]=target;vy[j]=side;continue}
      // Left-to-right traversal reads untouched state from the old grid.
      const from=Math.min(j+1,HORIZON)
      const e=a[from]-target
      a[j]=target+(net?(e>0?e*tighter/(1+q*e):e*release):e*xa/(1+nonlinear*Math.max(e,0)))
      vy[j]=side+(vy[from]-side)*xy
    }
  }
  get current(){return {a:this.a[0],vy:this.vy[0]}}
  // Only a display snapshot. Physics keeps 221 samples per channel.
  preview(){
    const z=new Float32Array(24)
    for(let j=0;j<12;j++){z[2*j]=this.a[j*20]/7;z[2*j+1]=this.vy[j*20]/2}
    return z
  }
}
