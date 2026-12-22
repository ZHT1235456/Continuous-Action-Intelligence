import {at,lane,toWorld,phase,QUARTER,cycle} from './boulevard.mjs'
const body=(kind,id,pose,hl,hw,extra)=>({kind,id,...pose,hl,hw,vx:0,vy:0,...extra})
export function cityActors(loc,t,options={}){
  const {l,s}=loc
  const actors=[],p=phase(l.i,t).p
  const place=(x,y,yaw=0)=>toWorld(l,x,l.shift+y,yaw)
  if(options.truck!==false&&l.truck&&l.truck-s> -36)
    actors.push(body('truck',1,at(l,l.truck),2.9,1.13))
  // Opposing vehicles approach on the straight arm. A protected left
  // keeps them behind their stop line. Elsewhere they clear on green.
  for(let k=0;k<4;k++){
    const arrival=3+3.6*k
    const age=(p-arrival+cycle+10)%cycle-10
    let x=l.end+34-age*9.5
    if(l.turn>0){
      if(l.i===0&&k<2)x=l.end-54-24*k-t*8.1
      else x=l.end+35+8*Math.floor(k/2)
    }
    if(x<0||x<s-28||x>l.end+130)continue
    const d=k%2?7.2:10.8,a=lane(l,x,d)
    actors.push(body('opposing',10+k,toWorld(l,a.x,a.y,a.psi+Math.PI),2.4,1.1,{slot:k}))
  }
  if(options.cross!==false&&s>l.end-112){
    const sign=l.i%2?-1:1,dt=(p-24.9+cycle*1.5)%cycle-cycle*.5
    const queued=(l.i===0&&options.queue)||(l.i%6===4)
    let y=5.4+sign*dt*7.8
    if(queued){
      const u=(p-21.8+cycle+10)%cycle-10
      const braking=Math.max(0,Math.min(1.4,u-1.4)),exit=Math.max(0,u-11.6)
      y=-16+7.8*Math.min(1.4,u)+7.8*braking*(1-braking/2.8)+
        (exit<2?1.95*exit**2:7.8*(exit-1))
    }
    if(Math.abs(y-5.4)<81)
      actors.push(body('cross',queued?2:l.i%3+2,place(l.end+15+5.4*sign,y,sign*QUARTER),2.4,1.12))
  }
  if(options.ped!==false&&s>l.end-85){
    // Pedestrian finishes the second half of a two-stage crossing as the
    // vehicle signal changes. Walking continues independently of ego speed.
    const elapsed=(p+cycle-30.4)%cycle
    if(elapsed<7.7){
      const speed=1.44,y=5.65-speed*elapsed
      actors.push(body('ped',30,place(l.end+2.8,y,-QUARTER),.28,.35,
        {stride:-y,walkSpeed:speed,base:0}))
    }
  }
  return actors
}
