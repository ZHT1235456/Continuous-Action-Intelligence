import {integrate, DT} from '../sim/physics.mjs'

// The trace is normally 50 Hz. A 60/120 Hz display would repeat a held
// pose even on a perfectly punctual animation callback. Use only the last
// recorded command and observed physical state for the <20 ms remainder.
// No future frame, predicted plan, event, sensor, or trajectory is read.
// This function returns a disposable *drawing* state, never a simulation input.
export function replayPose(frame,tick) {
  const span=tick-frame.k
  if(!(span>0&&span<2)||frame.hit)return frame
  const e={...frame.e},dt=span*DT
  // Preserve the integrator's physical step. After it we cannot know a
  // different command at the hidden tick, so keep applying the first one.
  if(span>=1)integrate(e,frame.action)
  if(span%1)integrate(e,frame.action,(span%1)*DT)
  const actors=frame.actors.map(a=>{
    // All scene traffic moves forward or across the road. Stop at zero
    // longitudinal speed rather than reversing a stopped braking car.
    const vx=a.vx??0,vy=a.vy??0,ax=a.ax??0
    if(!vx&&!vy&&!ax)return a
    const d=ax<0&&vx>=0?Math.min(dt,-vx/ax):dt
    return {...a,x:a.x+(vx+.5*ax*d)*d,y:a.y+vy*dt}
  })
  return {...frame,k:tick,e,actors}
}
