// Coordinates in the simulator: x forward, y left. In the Three.js world
// these are -Z and -X. The optical axis follows actual yaw, not the plan.
export const CAMERA={width:1280,height:720,fps:25,fov:52,near:.12,far:565}
export function forwardPose(e) {
  const dx=-Math.sin(e.psi),dz=-Math.cos(e.psi)
  const x=-e.y+.65*dx,z=-e.x+.65*dz
  const y=1.56
  return {eye:[x,y,z],target:[x+20*dx,y-1.65,z+20*dz]}
}

// Never look ahead while scrubbing, including irregular event samples.
export function frameAt(frames,t) {
  if(!frames.length)throw new Error('Empty camera trace')
  let lo=0,hi=frames.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(frames[mid].k<=t)lo=mid+1
    else hi=mid
  }
  return frames[Math.max(0,lo-1)]
}

// 100 Hz physics clock. Timestamps come from the trace, never rendering time.
export function cameraSamples(end) {
  if(!Number.isInteger(end)||end<=0)throw new RangeError('Invalid episode length')
  const step=100/CAMERA.fps
  const samples=[]
  for(let tick=0;tick<end;tick+=step){
    const length=Math.min(end-tick,step)
    samples.push({tick,time:tick/100,seconds:length/100})
  }
  return samples
}
export function timecode(k){
  const n=Math.max(0,Math.round(k))
  const pad=v=>String(v).padStart(2,'0')
  return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+'.'+pad(n%100)
}

// The user points to the instant in the video that corresponds to sim t=0.
// Holding the first or last frame is explicitly labelled in the player.
export function mapClipTime(tick,offset,duration){
  const seconds=(Math.round(tick)+Math.round(offset*100))/100
  return {time:Math.max(0,Math.min(duration,seconds)),
    status:seconds<0?'录像尚未开始':seconds>=duration?'录像已结束':''}
}
// A deterministic multi-shot edit of one continuous trace. Cuts do not
// change the replay rate or borrow a future vehicle pose.
export function filmPose(e,tick,end){
  const p=Math.max(0,Math.min(1,tick/end))
  const x=-e.y,z=-e.x
  const mix=(a,b,t)=>a+(b-a)*t
  const ease=t=>t*t*(3-2*t)
  if(p<.214){
    const t=p/.214
    return {shot:'lead',eye:[Math.max(-5.02,x-4.59+2.13*t),1.47+.75*t,z-4.46-2.65*t],
      target:[x+.32,.812,z-.16],fov:39+.88*t}
  }
  if(p<.555){
    const t=ease((p-.214)/.341)
    return {shot:'chase',eye:[Math.max(-5.14,x-2.34+.86*t),3.48+2.99*t,z+9.06+3.34*t],
      target:[x+.53,.57,z-5.88-1.53*t],fov:50-2.2*t}
  }
  if(p<.745){
    const t=(p-.555)/.19
    return {shot:'sweep',eye:[Math.max(-10.76,x-8.27+t),9.8+1.45*t,z-4.28+10.13*t],
      target:[x-.07,.36,z-1.6],fov:44+1.17*t}
  }
  const t=(p-.745)/.255
  return {shot:'detail',eye:[Math.max(-5.16,x-2.85+1.86*t),1.61+.73*t,z+5.93+1.44*t],
    target:[x+mix(.514,.231,t),.847,z-1.23-.43*t],fov:43-.63*t}
}
// A short, trailing shutter for the edited film only. Each sub-exposure
// is a complete new 3-D projection, including steering, spokes and gait.
// Bracketing samples never come from after the timestamp on the output.
function poseBetween(a,b,t){
  if(!a)return b
  const p={...a}
  for(const key of ['x','y','v','delta','a','ay','vy','vx','ax']){
    if(Number.isFinite(a[key])&&Number.isFinite(b[key]))p[key]=a[key]+t*(b[key]-a[key])
  }
  if(Number.isFinite(a.psi)&&Number.isFinite(b.psi)){
    const d=b.psi-a.psi
    p.psi=a.psi+t*Math.atan2(Math.sin(d),Math.cos(d))
  }
  return p
}
export function filmExposure(frames,tick,end){
  const latest=frameAt(frames,tick)
  const previous=frameAt(frames,latest.k-.001)
  const span=Math.min(1.45,latest.k-previous.k)
  const now=filmPose(latest.e,tick,end).shot
  if(span<=0||latest.k!==tick||latest.k-previous.k>3||filmPose(previous.e,tick-span,end).shot!==now)
    return [{frame:latest,tick,alpha:1}]
  const layers=[]
  const links=latest.actors.map(item=>previous.actors.find(old=>old.id===item.id))
  // Births and deaths are discrete events, even when a cut happens mid-turn.
  if(links.some((a,i)=>!a||a.visible!==latest.actors[i].visible)||previous.actors.length!==links.length)
    return [{frame:latest,tick,alpha:1}]
  for(let j=0;j<5;j++){
    const k=tick-span*(4-j)/4
    const t=(k-previous.k)/(latest.k-previous.k)
    const frame=j===4?latest:{...previous,k,e:poseBetween(previous.e,latest.e,t),
      actors:latest.actors.map((a,i)=>poseBetween(links[i],a,t))}
    layers.push({frame,tick:k,alpha:1/(j+1)})
  }
  return layers
}
// Adapt the four film shots to the unobscured portion of a live viewport.
// Retain their angle on desktop. In portrait step back along the street,
// keeping low cameras inside the carriageway and above the curb planting.
export function filmFraming(e,tick,end,aspect,orbit=0,pitch=0,zoom=1){
  const {eye,target,fov,shot}=filmPose(e,tick,end)
  const fit=Math.max(1,(shot==='sweep'?1.18:shot==='lead'?1.28:shot==='detail'?1.04:.88)/Math.max(.22,aspect))
  const [x,y,z]=eye.map((v,i)=>v-target[i])
  const elevation=Math.max(.09,Math.min(1.49,Math.atan2(y,Math.hypot(x,z))+pitch))
  const d=Math.hypot(x,y,z)*fit*zoom
  const bearing=Math.atan2(x,z)+orbit
  const ground=Math.cos(elevation)*d
  let side=ground*Math.sin(bearing),back=ground*Math.cos(bearing)
  if(!orbit&&fit>1){
    if(shot==='sweep'){
      // Pull the overhead camera upward instead of behind a building.
      const height=Math.sqrt(Math.max(.1,d*d-x*x-z*z))
      return {shot,eye:[eye[0],target[1]+height,eye[2]],target,fov}
    }
    side=x
    back=Math.sign(z)*Math.sqrt(Math.max(.1,ground*ground-side*side))
  }
  return {shot,eye:[target[0]+side,target[1]+d*Math.sin(elevation),target[2]+back],target,fov}
}
// Round the corner where a low chase boom would enter the median. Move it
// along its circular arc, rather than changing its length, so the apparent
// size of the car is continuous. Manual orbiting smoothly leaves this rail.
export function chaseHeading(angle,lateral,radius,manual=0){
  if(radius<.05||Math.cos(angle)<=0)return angle
  const free=Math.min(1,Math.abs(manual)/.55)
  if(free===1)return angle
  const boundary=-5.045,band=.475
  const raw=-lateral+Math.sin(angle)*radius
  if(raw>=boundary+band)return angle
  const x=boundary+Math.max(0,raw-boundary+band)**2/(4*band)
  const protectedAngle=Math.asin(Math.max(-1,Math.min(1,(x+lateral)/radius)))
  return protectedAngle+(angle-protectedAngle)*free*free*(3-2*free)
}
