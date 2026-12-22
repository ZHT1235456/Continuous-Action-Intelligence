import {hash,clamp} from './math.mjs'

// Road construction and independent scoring. Coordinates are metres east
// and north, yaw is positive to the left. No driver module imports this file.
export const QUARTER=Math.PI/2
export const BAR=1.65,POLE=15.5,HALF=15,OFFSET=5.4
export const toWorld=(a,x,y,psi=0)=>({
  x:a.x+x*Math.cos(a.psi)-y*Math.sin(a.psi),
  y:a.y+x*Math.sin(a.psi)+y*Math.cos(a.psi),psi:a.psi+psi
})
export function relative(a,e){
  const x=e.x-a.x,y=e.y-a.y,c=Math.cos(a.psi),s=Math.sin(a.psi)
  return {x:c*x+s*y,y:c*y-s*x,psi:e.psi-a.psi}
}
export function lane(l,x,y=0){
  const u=clamp((x-l.from)/l.run,0,1)
  const h=l.shift*u*u*u*(10-15*u+6*u*u)
  const psi=Math.atan(l.shift*30*u*u*(1-u)**2/l.run)
  return {x:x-y*Math.sin(psi),y:h+y*Math.cos(psi),psi}
}
export function corner(l,u,d=0){
  if(!l.turn)return {x:l.end+2*HALF*u,y:l.shift+d,psi:0}
  const a=QUARTER*u,r=l.radius-l.turn*d
  return {x:l.end+r*Math.sin(a),y:l.shift+l.turn*(l.radius-r*Math.cos(a)),psi:l.turn*a}
}
export function at(l,s,d=0){
  const p=s<=l.end?lane(l,s,d):corner(l,(s-l.end)/l.arc,d)
  return toWorld(l,p.x,p.y,p.psi)
}
function leg(i,origin,station,mirror){
  // Turn pairs form parallel avenues, separated by a full cross street.
  const pair=[1,-1,0,-1,1,0,1,-1,-1,1]
  const turn=pair[i%pair.length]*mirror
  const radius=HALF+OFFSET*turn,arc=turn?QUARTER*radius:30
  const from=i?17:4,run=i?74+hash(i*887)%20:71
  const shift=(i%2?-1:1)*mirror*(i?18+hash(742+i)%10:21)
  const end=i?170+hash(i*143)%43:160
  return {...origin,i,station,turn,radius,arc,end,from,run,shift,
    truck:i%4===0?from+run+32:i%4===2?from+run+31:null}
}
export class Grid{
  constructor(mirror=1){
    this.mirror=mirror
    this.legs=[leg(0,{x:0,y:0,psi:0},0,mirror)]
  }
  get(i){
    while(this.legs.at(-1).i<i){
      const l=this.legs.at(-1),s=l.end+l.arc
      this.legs.push(leg(l.i+1,at(l,s),l.station+s,this.mirror))
      if(this.legs.length>7)this.legs.shift()
    }
    return this.legs.find(l=>l.i===i)
  }
  locate(i,e){
    let l=this.get(i),q=relative(l,e)
    if(q.x>l.end){
      const next=this.get(i+1),p=relative(next,e)
      if(p.x>=0){l=next;q=p}
      else{
        const a=Math.atan2(q.x-l.end,l.radius-l.turn*(q.y-l.shift))
        const u=l.turn?clamp(a/QUARTER,0,1):(q.x-l.end)/30
        const off=relative(corner(l,u),q)
        return {l,s:l.end+u*l.arc,d:off.y,error:off.psi,inBox:true}
      }
    }
    let s=q.x
    for(let j=0;j<4;j++){
      const ref=lane(l,s)
      s+=relative(ref,q).x*Math.cos(ref.psi)
    }
    const off=relative(lane(l,s),q)
    return {l,s,d:off.y,error:off.psi,inBox:false}
  }
}

export const cycle=32
export function phase(i,t){
  const offset=i===0?9.6:i===1?21.2:(hash(i*593)%320)/10
  const p=(offset+t)%cycle
  return {p,main:p<17?'green':p<20?'amber':'red',
    side:p<21.8?'red':p<27?'green':p<29.4?'amber':'red'}
}
