import {features,videoFeatures} from './features.mjs'
import {readAction} from '../vla/control.mjs'

// Parameters of four positive longitudinal vector fields. First is CTAF.
export const fields=[
  {down:10,up:10,quad:22}, {down:5,up:5,quad:1},
  {down:78,up:7,quad:14}, {down:15,up:42,quad:5}
]
export const vectorRow=p=>({k:p.stamp,z:p.z,v:videoFeatures(p.visual)})
export function branchInput(row,previous,k,ego,flow){
  const base=features(row,previous)
  const command=flow.a[0],plan={start:row.k,z:row.z}
  return base.concat(ego.v/16,ego.a/7,ego.vy/2,(k-row.k)/10,
    command/7,(command-ego.a)/7,...[0,10,30,60].map(j=>(flow.a[j]-readAction(plan,k+j).a)/7))
}
export function blend(prob){
  const net={down:0,up:0,quad:0}
  for(const key of Object.keys(net))net[key]=fields.reduce((x,f,i)=>x+f[key]*prob[i],0)
  return net
}
