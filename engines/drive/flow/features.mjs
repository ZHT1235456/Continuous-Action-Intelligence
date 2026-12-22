// Frozen RGB/GRU detector outputs. No scene identifiers or world state.
export function videoFeatures(v){
  const p=[]
  for(const o of v.objects){
    p.push(o.p,o.p*20/(5+o.d),o.p*o.lateral/4)
  }
  return p.concat(v.brake,v.speed/16,v.velocity?.threat?.weight??0,
    +(!!v.crossing?.held),+(!!v.crossing?.urgent),v.commit,+(!!v.locked))
}
// Compare two proposals at the same absolute time, 100 ms past capture.
function point(z,t){
  const u=Math.min(11,t/20),i=2*Math.min(10,Math.floor(u))
  return z[i]+(u-i/2)*(z[i+2]-z[i])
}
export function features(row,prior){
  const dt=prior?row.k-prior.k:100
  const valid=dt>0&&dt<=30
  const x=row.v,prev=valid?prior.v:x
  const a=point(row.z,10),b=valid?point(prior.z,10+dt):a
  const d=valid?point(prior.z,30+dt):point(row.z,30)
  return [a,point(row.z,30),point(row.z,60),point(row.z,110),b,
    a-b,Math.abs(a-b),point(row.z,30)-d,Math.min(dt,40)/20,+valid,
    ...x,...x.map((u,i)=>u-prev[i])]
}
// All three estimates refer to a single absolute point: middle stamp +300 ms.
// The label becomes available only when the third packet is accepted.
export function target(left,mid,right){
  const l=mid.k-left.k,r=right.k-mid.k
  if(l<=0||r<=0||l>30||r>30)return null
  const a=7*point(left.z,30+l),b=7*point(mid.z,30),c=7*point(right.z,30-r)
  const delta=b-a
  if(Math.abs(delta)<.015)return null
  const y=Math.max(0,Math.min(1,(c-a)/delta))
  const w=Math.min(1,Math.abs(delta)/.6)
  const urgency=delta<0?y*Math.min(1,Math.max(0,-b)/5)*Math.min(1,-delta/2):0
  return {head:+(delta>0),y,w,urgency}
}
