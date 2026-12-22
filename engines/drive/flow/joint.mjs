import model from '../models/joint.json' with {type:'json'}
import {smooth} from '../sim/math.mjs'

// Wait is the age of the latest valid picture, in 10 ms ticks.
// Reserve is the target braking magnitude in m/s^2, not a velocity change.
export const library={stayJ:[55,0],lateSoft:[37,3],earlySoft:[19,3],lateMax:[34,8.6],earlyMax:[19,8.6]}
export const jointDrivers=['joint','fixedProb','fixedState','fixedWait','fixedBrake']
export const isJoint=mode=>Object.hasOwn(library,mode)||jointDrivers.includes(mode)
export const schedule=(age,wait)=>smooth((age-wait)/10)
export function jointAction(x,mode){
  if(Object.hasOwn(library,mode)){
    const [wait,reserve]=library[mode]
    return {wait,reserve,mode}
  }
  if(!model.ready)throw Error('Joint model is not trained')
  return predict(x,mode)
}

// Short-baseline changes in optical inverse range. The nominal speed is
// read from the same instrument bus used by the base video policy.
export function context(rows,cruise){
  const top=rows.at(-1)
  const past=rows.find(r=>top.k-r.k<=55&&top.k-r.k>=30)
  return [cruise/16,...[4,7,16].map(j=>past?50*(top.v[j]-past.v[j])/(top.k-past.k):0)]
}
const affine=([W,b],x)=>W.map((r,i)=>r.reduce((s,a,j)=>s+a*x[j],b[i]))
const softmax=z=>{
  const peak=Math.max(...z),e=z.map(v=>Math.exp(v-peak)),s=e.reduce((a,b)=>a+b)
  return e.map(v=>v/s)
}
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
export function predict(x,mode='joint',m=model){
  if(!jointDrivers.includes(mode)||x.length!==80||!x.every(Number.isFinite))throw Error('Invalid joint input')
  const u=m.indices.map((j,i)=>clamp((x[j]-m.mu[i])/m.sd[i],-4,4))
  const hidden=affine(m.shared,u).map(Math.tanh)
  const trafficProb=mode==='fixedProb'?m.prior:softmax(affine(m.logit,hidden))
  const y=affine(m.state,hidden)
  const states=mode==='fixedState'?m.average:[0,10,20].map(k=>{
    const p=1/(1+Math.exp(-y[k]))
    return [p,...y.slice(k+1,k+10).map(v=>p*v)]
  })
  const features=states.flat().concat(m.direct.map(j=>x[j]))
  const h=affine(m.effect,features).map(Math.tanh)
  const cost=affine(m.value,h).map(v=>clamp(v,0,1))
  const score=Object.keys(library).map((_,j)=>trafficProb.reduce((s,p,i)=>
    s+p*cost[5*i+j]*(i?m.hazardWeight:1),0))
  const choiceWeights=softmax(score.map(v=>-v/m.temperature))
  const wait=mode==='fixedWait'?m.fixedWait:choiceWeights.reduce((s,p,j)=>s+p*Object.values(library)[j][0],0)
  const w=mode==='fixedBrake'?m.fixedWeights:choiceWeights
  const brakeWeights=[w[1]+w[2],w[3]+w[4]]
  const reserve=3*brakeWeights[0]+8.6*brakeWeights[1]
  return {mode,trafficProb,states,cost,choiceWeights,wait,brakeWeights,reserve}
}
export function remaining(net,age){
  return Math.max(0,(net.wait-age)*10)
}
