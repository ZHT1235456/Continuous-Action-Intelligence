// SI units, right-handed road coordinates. x is down-road, y is left,
// psi is body yaw, delta is the steering angle of the front wheel.
import { clamp, sq } from './math.mjs'
export const DT=0.01, LANE=3.6, WB=2.75, HALF_L=2.31, HALF_W=0.93
export const LIMITS={jerk:13,hardJerk:32,steerRate:0.57,steer:0.47,brake:8.6,drive:2.8}
export const car = (v,mu=0.92) => ({ x:0,y:0,v,a:0,psi:0,delta:0,vy:0,ay:0,mu,hl:HALF_L,hw:HALF_W })

// Kinematic bicycle at centre of mass. Enforce an approximate combined
// acceleration budget. This does not model slip or tyre transients.
export function integrate(e, demand, dt=DT) {
  const g=9.81*e.mu
  const {jerk,hardJerk,steerRate,steer,drive,brake}=LIMITS
  const j=(demand.hard?hardJerk:jerk)*dt
  let a=clamp(e.a+clamp((demand.a-e.a)*dt/0.105,-j,j),-Math.min(brake,g),drive)
  if(e.v<1e-7 && a<0) a=0
  const delta=clamp(e.delta+clamp((demand.delta-e.delta)*dt/0.105,-steerRate*dt,steerRate*dt),-steer,steer)
  const v1=Math.max(0,e.v+a*dt), v=0.5*(v1+e.v)
  const tan=Math.tan(delta), beta=Math.atan(0.5*tan)
  const cap=Math.sqrt(Math.max(0,g*g-a*a))
  const yawRate=clamp(v*Math.cos(beta)*tan/WB,-cap/Math.max(v,0.1),cap/Math.max(v,0.1))
  const yawMid=e.psi+0.5*yawRate*dt
  const vy=v*Math.sin(yawMid+beta)
  e.x+=v*Math.cos(yawMid+beta)*dt
  e.y+=vy*dt
  e.psi+=yawRate*dt; e.v=v1; e.vy=vy; e.a=a; e.ay=v*yawRate; e.delta=delta
  return e
}

export function track(e, a, vy, hard=false) {
  const v=Math.max(3,e.v)
  const desiredHeading=Math.asin(clamp(vy/v,-0.32,0.32))
  const lateral=clamp(3.15*v*(desiredHeading-e.psi),-3.25,3.25)
  return {a:clamp(a,-8.6,2.8), delta:Math.atan(WB*lateral/sq(v)), hard}
}

// Signed separation along the best separating axis. Positive is separated,
// non-positive is an OBB contact. It is NOT Euclidean clearance.
export function separation(a,b) {
  const dx=b.x-a.x,dy=b.y-a.y
  const c=Math.cos(a.psi), s=Math.sin(a.psi)
  const u=c*dx+s*dy, v=-s*dx+c*dy
  if(b.kind==='ped') {
    const x=Math.abs(u)-a.hl, y=Math.abs(v)-a.hw
    return Math.hypot(Math.max(x,0),Math.max(y,0))+Math.min(0,Math.max(x,y))-b.hw
  }
  const r=b.psi-a.psi, cr=Math.cos(r), sr=Math.sin(r), C=Math.abs(cr), S=Math.abs(sr)
  return Math.max(Math.abs(u)-a.hl-b.hl*C-b.hw*S, Math.abs(v)-a.hw-b.hl*S-b.hw*C,
    Math.abs(u*cr+v*sr)-b.hl-a.hl*C-a.hw*S, Math.abs(v*cr-u*sr)-b.hw-a.hw*C-a.hl*S)
}
export function outside(e) {
  const radius=e.hw*Math.abs(Math.cos(e.psi))+e.hl*Math.abs(Math.sin(e.psi))
  return e.y-radius < -LANE/2 || e.y+radius > 1.5*LANE
}
