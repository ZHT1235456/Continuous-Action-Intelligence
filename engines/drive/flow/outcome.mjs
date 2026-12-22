import model from '../models/outcome.json' with {type:'json'}
import {blend,branchInput} from './branch-input.mjs'
import {forecast,futureModes} from './precaution.mjs'
import {isJoint,jointAction,library,jointDrivers,context} from './joint.mjs'

export const outcomeModes=['globalReturn','outcome','noSafety',...futureModes,...Object.keys(library),...jointDrivers]
const dot=(w,x)=>w.reduce((t,a,j)=>t+a*x[j],0)

export function choose(x,mode='outcome'){
  if(x.length!==76||!x.every(Number.isFinite))throw Error('Invalid dynamics input')
  let score=model.globalScore
  if(mode!=='globalReturn'){
    const m=model[mode]
    if(!m?.W)throw Error('Unknown outcome model')
    const u=x.map((v,j)=>Math.max(-5,Math.min(5,(v-model.mu[j])/model.sd[j])))
    const h=m.W.map((r,i)=>Math.tanh(m.b[i]+dot(r,u)))
    const y=m.V.map((r,i)=>m.c[i]+dot(r,h))
    const avg=y.reduce((a,b)=>a+b,0)/y.length
    score=y.map(s=>s-avg)
  }
  const best=Math.min(...score)
  const z=score.map(c=>Math.exp((best-c)/model.temperature)),sum=z.reduce((a,b)=>a+b,0)
  const prob=z.map(v=>v/sum)
  return {...blend(prob),score:[...score],prob,choice:score.indexOf(best)}
}

export class Outcome {
  constructor(mode){
    if(!outcomeModes.includes(mode))throw Error('Unknown outcome mode')
    this.mode=mode
    this.reset()
  }
  reset(){this.prev=null;this.count=0;this.history=[]}
  step(row,command,k,ego,flow){
    if(this.command!==command){this.reset();this.command=command}
    const x=branchInput(row,this.prev,k,ego,flow)
    const active=futureModes.includes(this.mode)
    const result=choose(x,active||isJoint(this.mode)?'outcome':this.mode)
    if(active)Object.assign(result,forecast(x,this.mode))
    if(isJoint(this.mode)){
      this.history.push(row)
      if(this.history.length>6)this.history.shift()
      Object.assign(result,jointAction(x.concat(context(this.history,ego.cruise)),this.mode))
    }
    this.prev=row
    return {...result,decision:++this.count,outcomeMode:this.mode}
  }
}
