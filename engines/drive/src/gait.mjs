const PI=Math.PI
export const L1=.442,L2=.433

// Analytic two-link IK. During stance the ankle moves backwards at the
// speed of the pelvis so the planted foot remains stationary in world space.
// Everything is a function of trace position, including reverse seeks.
export function gait(distance,speed){
  const stride=Math.min(1.62,Math.max(1.12,.856*Math.abs(speed)))
  const u=((distance/stride)%1+1)%1
  const height=.902-.041*Math.cos(u*4*PI)
  const legs=[u,(u+.5)%1].map(phase=>{
    const step=phase*2,fly=step>=1,alpha=step-1
    const travel=fly?.5*(1-Math.cos(alpha*PI)):1-step
    const forward=(travel-.5)*stride*.5
    const rise=fly?.169*Math.sin(alpha*PI)**1.62:0
    const ankle=.095+rise
    const dy=height-ankle
    const reach=Math.min(L1+L2-.0001,Math.hypot(dy,forward))
    const angle=Math.atan2(forward,dy)
    const hip=angle+Math.acos((L1**2+reach**2-L2**2)/(2*reach*L1))
    const knee=-Math.acos((reach**2-L1**2-L2**2)/(2*L1*L2))
    // Ease off rotation at toe-off and heel strike so the half-length
    // of the shoe never pushes the sole through the road.
    const sole=fly?-.27*Math.sin(alpha*2*PI)*Math.sin(alpha*PI):0
    return {hip,knee,ankle:sole-hip-knee,forward,rise}
  })
  return {legs,height,swing:Math.cos(2*PI*u),sway:Math.sin(2*PI*u)}
}
