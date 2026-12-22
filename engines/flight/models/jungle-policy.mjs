import {points,prepare,features} from './forest-observation.mjs'
import {clip} from '../sim/quad.mjs'
import weights from './grove-weights.json' with {type:'json'}
const layers=weights.layers.map(l=>({w:Float32Array.from(l.w),bias:Float32Array.from(l.b),out:new Float32Array(l.b.length)}))
export function value(x){
 for(let k=0;k<layers.length;k++){
  const {w,bias,out}=layers[k]
  let idx=0
  for(let i=0;i<out.length;i++){
   let s=bias[i]
   for(let j=0;j<x.length;j++)s+=w[idx++]*x[j]
   out[i]=k<2?Math.max(0,s):s
  }
  x=out
 }
 return x
}
export class JunglePolicy{
 constructor(){this.last=null;this.memory=null;this.old=null}
 read(frame,input){
  const {t,yaw,z,v,order}=input
  if(this.old&&this.old.every((p,i)=>frame[i]===p))return {valid:false,t}
  const raw=points(frame,input)
  if(!raw||raw.length<36)return {valid:false,t}
  this.old=frame
  // Retain near surfaces while they move out of the field of view.
  const prev=this.memory,dt=t-(prev?.t??-10)
  this.memory={raw,t}
  const cloud=prepare(raw,input)
  if(dt>0&&dt<.36&&prev){
   const tail=[]
   for(let i=0;i<prev.raw.length;i+=6){
    const dx=prev.raw[i]-v[0]*dt
    if(dx>.12&&dx<4.6)tail.push(dx,prev.raw[i+1]-v[1]*dt,...prev.raw.slice(i+2,i+6))
   }
   cloud.push(...prepare(tail,input))
  }
  let best=Infinity,choice
  const last=dt<.36?this.last:null
  for(let i=-10;i<=10;i++){
   const angle=i*.072
   if(Math.abs(angle-yaw)>.85)continue
   for(let j=0;j<9;j++){
    const level=1.77+j*.30
    const obs=features(cloud,input,angle,level,order)
    const [price,pace,clearance]=value(obs)
    const a=obs[0]/.6,b=obs[1]/.6,c=obs[2]/.6
    const danger=3.8*Math.max(0,1.05-a)**2+2.7*Math.max(0,1.13-b)**2+.52*Math.max(0,1.04-c)**2
    const change=(angle-(last?.direction??yaw))**2+.065*(level-(last?.level??z))**2
    const loss=price+danger+.68*change+.24*angle*angle+.026*(level-z)**2
    if(loss<best){
     best=loss
     choice={t,valid:true,direction:angle,level,pace:clip(4+2*pace,2.25,5.25),
      estimatedGap:clearance/.56,near:a,mid:b,avoid:Math.abs(angle)>.19||level>3.18||level<2.22}
    }
   }
  }
  if(!choice)return {valid:false,t}
  this.last=choice
  return choice
 }
}
