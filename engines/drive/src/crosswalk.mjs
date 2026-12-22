// Visual geometry shared by ped and empty. The queue and median never
// supply training, sensing, control or collision data.
export const PEDESTRIAN_HALF=1.57
export const RAMP=1.72
export const LEVEL=.135
export const hasWalkway=scene=>scene==='ped'||scene==='empty'
export function pavementHeight(x){
  return LEVEL*Math.min(1,Math.max(0,Math.max(x-1.89,-14.33-x)/RAMP))
}
// Cruise first, then brake into the opposite lane's waiting position.
// A vehicle initially within the braking zone already has reduced speed.
export function queuePosition(initial,speed,seconds,stop){
  const decel=3.1,d=Math.max(0,initial-stop)
  const cruise=Math.max(0,(d-speed*speed/(2*decel))/speed)
  if(seconds<cruise)return initial-speed*seconds
  const remaining=Math.min(speed/decel,Math.sqrt(2*d/decel))
  const motion=Math.max(0,remaining-(seconds-cruise))
  return stop+.5*decel*motion*motion
}
export function oppositeStation(index,t,marker=null){
  const start=22+47*index,v=10.7+(index%3)*1.25
  if(marker===null||start<marker-4.2)return start-v*t
  let rank=0
  for(let j=0;j<index;j++)
    if((j%3===0)===(index%3===0)&&22+47*j>=marker-4.2)rank++
  return queuePosition(start,v,t,marker+4.72+7.65*rank)
}
