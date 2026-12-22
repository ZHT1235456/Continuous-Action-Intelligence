// Counterfactual car-following evaluated by the same learned action head.
// The filter sees only time-stamped monocular ranges and ego odometry.
// "Left" and "lead" are camera hypotheses; neither has a simulator ID.
const clip=(x,l,h)=>Math.max(l,Math.min(h,x))
function median(x){
  x.sort((a,b)=>a-b)
  const n=x.length
  return .5*(x[(n-1)>>1]+x[n>>1])
}
function closingRate(points){
  const slopes=[]
  for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
    const a=points[i],b=points[j],dt=(a.t-b.t)*.01
    if(dt>=.29)slopes.push((a.d-b.d)/dt)
  }
  if(slopes.length<3)return null
  const slope=median(slopes),spread=median(slopes.map(x=>Math.abs(x-slope)))
  return {approach:-slope,spread}
}

export function motionFilter(){
  let last=-Infinity,history=[[],[]]
  function reset(){last=-Infinity;history=[[],[]]}
  function step(stamp,objects,ego,velocity,locked){
    if(stamp-last>28)reset()
    last=stamp
    for(let i=0;i<2;i++){
      const p=objects[i+1]
      const points=history[i]
      if(p.p<.53||locked||objects[0].p>.55){points.length=0;continue}
      if(points.length&&Math.abs(p.d-points.at(-1).d)>6)points.length=0
      points.push({t:stamp,d:p.d})
      while(points[0].t<stamp-85)points.shift()
    }
    const [,lead,side]=objects
    const front=closingRate(history[0]),left=closingRate(history[1])
    let speed=velocity,threat=null
    if(front&&lead.d<24&&front.spread<5){
      const estimate=clip(ego.v-front.approach,0,23)
      // Prefer conservative motion evidence as the stopping distance shrinks.
      speed=Math.min(speed,estimate+.45)
    }
    if(history[0].length&&lead.d<13.5){
      speed=Math.min(speed,Math.max(0,(lead.d-9)*1.35))
    }
    if(left&&ego.v>7.5&&side.d<22&&left.spread<4.3&&lead.p<.45){
      const loss=left.approach
      // A quickly closing adjacent vehicle may enter our lane before it
      // is recognised as a leader. Do one risk-weighted alternative rollout.
      const drifting=side.lateral<3.25
      const weight=clip((loss-(drifting?2.8:5.05))/2.25,0,1)*clip((13+loss*1.23-side.d)/6,0,1)
      if(weight>.08)threat={weight,speed:clip(ego.v-loss,0,23),d:side.d}
    }
    const settle=!!front&&ego.v<1.55&&lead.d<14.5&&speed<1.65&&lead.p>.78
    return {front,left,speed,threat,settle}
  }
  return {step,reset}
}
export function projectMotion(z,velocity,objects,ego,lang,drive,actorInput){
  // Stop creeping in a queue when a near-stationary leader stays in view.
  // The cap lifts on visual evidence of increasing clearance.
  if(velocity.settle)for(let i=0;i<24;i+=2)z[i]=Math.min(z[i],-Math.min(1.7,.17+2*ego.v)/7)
  if(!velocity.threat)return
  const {weight,speed,d}=velocity.threat
  const possible=objects.slice()
  possible[1]={kind:'lead',p:1,d,lateral:1.7}
  possible[2]={...possible[2],p:0}
  const alt=drive.predict(actorInput(possible,speed,0,ego,false),lang).z
  for(let i=0;i<24;i+=2)z[i]+=weight*Math.min(0,alt[i]-z[i])
}
