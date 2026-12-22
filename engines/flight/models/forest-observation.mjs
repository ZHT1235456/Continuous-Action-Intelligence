import {clip} from '../sim/quad.mjs'
import {sensorW as W,sensorH as H,focus,maxRange} from './canopy-camera.mjs'
export const intents=['穿越丛林','林下慢行','高位穿行']
export const language=order=>['穿','慢','高'].map(ch=>Number(order.includes(ch)))
// In camera coordinates the fourth byte contains quantized axial distance.
// The real-time display always receives a separate, opaque copy.
export function points(frame,input,step=4){
 const {z,yaw}=input,c=Math.cos(yaw),s=Math.sin(yaw)
 const data=[]
 let lo=255,hi=0
 for(let j=1;j<H;j+=step)for(let i=1;i<W;i+=step){
  const k=(j*W+i)*4,d=frame[k+3]*maxRange/255
  lo=Math.min(lo,frame[k+1]);hi=Math.max(hi,frame[k+1])
  if(d<=.12||d>=maxRange-.05)continue
  const side=(W/2-i-.5)*d/focus,up=z-.053+(j+.5-H/2)*d/focus
  const x=c*(d+.114)-s*side,y=s*(d+.114)+c*side
  if(x<.16||x>13.8||up<.36||up>5.85||Math.abs(y)>x*.83+2.5)continue
  data.push(x,y,up,(frame[k+1]-frame[k+2])/80,(frame[k+1]-frame[k])/80,frame[k+1]/180)
 }
 return hi-lo>15?data:null
}
// A short sweep accounts for lateral velocity and the response lag of the flight controller.
export function prepare(raw,{z,v}){
 const out=[],vx=clip(v[0],2.65,6)
 for(let i=0;i<raw.length;i+=6){
  const x=raw[i],t=x/vx
  const lag=.40*(1-Math.exp(-t/.40))
  const lift=1-(1+3.6*t)*Math.exp(-3.6*t)
  out.push(x,x-vx*lag,raw[i+1]-v[1]*lag,raw[i+2]-z-v[2]*Math.min(.34,t)*Math.exp(-1.3*t),lift,raw[i+3],raw[i+4],raw[i+5])
 }
 return out
}
export function features(cloud,state,angle,level,order){
 const slope=Math.tan(angle),rise=level-state.z,scale=1/(1+slope*slope)
 let a=5,b=5,c=5,ix=-1,min=5,green=0,pixel=0,density=0
 for(let i=0;i<cloud.length;i+=8){
  const x=cloud[i],y=cloud[i+2]-slope*cloud[i+1]
  if(Math.abs(y)>2.9)continue
  const z=cloud[i+3]-rise*cloud[i+4],r=y*y*scale+z*z
  if(r>5)continue
  // Nearest visible surface in three overlapping distance bands.
  if(x<5.6)a=Math.min(a,r)
  if(x>3.6&&x<9.2)b=Math.min(b,r)
  if(x>7.2)c=Math.min(c,r+.08*Math.max(0,x-10))
  if(r<min){ix=i;min=r}
  if(r<1.7){green+=cloud[i+5];pixel+=cloud[i+7];density++}
 }
 return [Math.sqrt(a)*.6,Math.sqrt(b)*.6,Math.sqrt(c)*.6,
  ix<0?1:cloud[ix]/14,ix<0?0:cloud[ix+5],ix<0?0:cloud[ix+6],ix<0?0:cloud[ix+7],
  green/Math.max(1,density),pixel/Math.max(1,density),Math.min(1,density/48),
  Math.abs(angle),Math.abs(angle-state.yaw),level-3,rise,state.v[0]/6,...language(order)]
}
