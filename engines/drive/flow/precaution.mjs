import model from '../models/precaution.json' with {type:'json'}
import {smooth} from '../sim/math.mjs'

export const fixed=['ease','holdJ','gentle','firm']
export const adaptive=['averageFuture','tailFuture','globalFuture']
export const futureModes=[...fixed,...adaptive]
// Staleness is measured at execution time, never at an offset into the plan.
export const staleGate=ageTicks=>smooth((ageTicks-19)/26)
export function aim(b,p,g){
  return b+g*(p[0]*.45*Math.max(0,-b)+p[2]*Math.min(0,-2-b)+p[3]*Math.min(0,-5.5-b))
}
// A single distribution over the four controls must cover three futures.
// Optimize the smooth dual over the 3-simplex. The gap also bounds the
// regularized primal suboptimality of the returned feasible weights.
const simplex=v=>{
  const s=[...v].sort((a,b)=>b-a)
  let t=s[0]-1
  for(let i=1;i<s.length;i++)if(s[i]>t)t+=(s[i]-t)/(i+1)
  return v.map(z=>Math.max(0,z-t))
}
export const prior=[.60,.25,.15],radius=.55,temperature=.075
export function optimize(R,rho=radius){
  if(R.length!==12||R.some(v=>!Number.isFinite(v)))throw Error('Invalid loss matrix')
  const U=R.map(v=>Math.min(1,Math.max(0,v))),T=temperature
  let z=prior,prev=z,best=null
  const L=Math.max(.01,rho*rho*U.reduce((a,b)=>a+b*b,0)/T)
  for(let i=0;i<=96;i++){
    const q=z.map((w,j)=>(1-rho)*prior[j]+rho*w)
    const w=fixed.map((_,k)=>Math.exp(-(q[0]*U[k]+q[1]*U[4+k]+q[2]*U[8+k])/T))
    const s=w.reduce((a,b)=>a+b),p=w.map(x=>x/s)
    const g=[0,4,8].map(k=>p.reduce((a,b,j)=>a+b*U[k+j],0))
    const gap=rho*Math.max(0,Math.max(...g)-g.reduce((a,b,j)=>a+b*z[j],0))
    if(!best||gap<best.gap)best={prepare:p,gap,worst:q,iterations:i+1}
    if(gap<1e-7)break
    const v=simplex(z.map((x,j)=>x+rho*g[j]/L))
    z=simplex(v.map((x,j)=>x+i/(i+3)*(x-prev[j])))
    prev=v
  }
  return best
}
export function forecast(x,mode){
  if(fixed.includes(mode))return {prepare:fixed.map(n=>+(n===mode)),mode}
  if(!model.ready||!adaptive.includes(mode))throw Error('Missing future loss head')
  const h=model.indices.map((n,i)=>Math.max(-4,Math.min(4,(x[n]-model.mu[i])/model.sd[i])))
  const affine=(w,b,u)=>w.map((r,i)=>b[i]+r.reduce((v,a,j)=>v+a*u[j],0))
  const z=affine(model.W,model.b,h).map(Math.tanh)
  const risk=mode==='globalFuture'?model.global:affine(model.V,model.c,z)
  return {...optimize(risk,mode==='averageFuture'?0:radius),mode,futureCost:risk}
}
