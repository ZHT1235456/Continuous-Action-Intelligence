// Positive, video-conditioned coefficients of the longitudinal action ODE.
// Each receiver owns its online parameters. Frozen models are never mutated.
import weights from '../models/dynamics.json' with {type:'json'}
import {features,target} from './features.mjs'

export const learnedModes=['constant','proposal','trained','learn']
const {lo,span,smooth,priority,lr,radius}=weights.params
const sigmoid=x=>1/(1+Math.exp(-x))
const dot=(w,h)=>w.reduce((z,u,i)=>z+u*h[i],0)

export function hidden(x,m=weights.full){
  if(x.length!==66||!x.every(Number.isFinite))throw Error('Invalid video features')
  const norm=x.slice(0,m.width).map((v,j)=>Math.max(-5,Math.min(5,(v-weights.mu[j])/weights.sd[j])))
  return m.W.map((row,i)=>Math.tanh(m.b[i]+dot(row,norm))).concat(1)
}
export function objective(logit,{y,w,urgency}){
  const s=sigmoid(logit),rate=lo+span*s
  const p=Math.exp(-.01*rate),q=Math.exp(-.03*rate)
  const residual=1-q-y
  const loss=w*(residual**2+smooth*(1-p)**2+priority*urgency*p*p)
  const grad=2*w*(.03*q*residual+.01*smooth*p*(1-p)-.01*priority*urgency*p*p)*span*s*(1-s)
  return {loss,grad,rate}
}
export class Dynamics{
  constructor(mode){
    if(!learnedModes.includes(mode))throw Error('Unknown dynamics mode')
    this.mode=mode
    this.model=mode==='proposal'?weights.proposal:weights.full
    this.reset()
  }
  reset(){
    this.offset=[new Float64Array(17),new Float64Array(17)]
    this.prev=this.left=null
    this.count=0
  }
  step(row,command){
    if(this.mode==='constant'){
      const [down,up]=weights.constant.rates
      return {down,up,count:0}
    }
    if(command!==this.command){this.reset();this.command=command}
    const prev=this.prev,m=this.model
    const label=this.left&&prev&&target(this.left,prev,row)
    let loss=null
    if(this.mode==='learn'&&label){
      const j=label.head,h=prev.hidden,b=this.offset[j]
      const obj=objective(prev.logits[j],label)
      loss=obj.loss
      // Normalized last-layer SGD, Euclidean projection about the offline head.
      const step=lr*obj.grad/dot(h,h)
      for(let i=0;i<b.length;i++)b[i]-=step*h[i]
      const scale=Math.max(1,Math.sqrt(dot(b,b))/radius)
      for(let i=0;i<b.length;i++)b[i]/=scale
      this.count++
    }
    const h=hidden(features(row,prev),m)
    const logits=m.V.map((v,i)=>m.c[i]+dot(v,h)+dot(this.offset[i],h))
    const [down,up]=logits.map(z=>lo+span*sigmoid(z))
    this.left=prev
    this.prev={...row,hidden:h,logits}
    return {down,up,count:this.count,loss,norm:Math.max(...this.offset.map(v=>Math.sqrt(dot(v,v))))}
  }
}
