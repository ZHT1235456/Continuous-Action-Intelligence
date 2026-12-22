// Absolute coordinates in the physics frame. Only the renderer and offline scorer use this file.
import {rng,clip,hull} from './quad.mjs'
export const DX=9,DY=6.8,ROWS=3,COLS=4,forestSeed=702
export const soil=(x,y)=>.21*Math.sin(.33*x+.16*y)+.23*Math.sin(.21*y-.13*x)+.095*Math.cos(.74*y-.19*x)
export const key=(i,j,seed)=>Math.imul(i+21113,73856093)^Math.imul(j+374,19349663)^Math.imul(seed,83492791)
export function trunk(i,j,seed=forestSeed){
 const off=rng(key(i,0,seed)^981234)()
 const r=rng(key(i,j,seed))
 const x=9.7+i*DX+(r()-.5)*3.15
 let y=DY*(j+off-.5)+(r()-.5)*1.65
 if(i===0&&j===0)y=(r()-.5)*.92
 if(i===-1&&Math.abs(y)<3.2)y=y<0?-3.2:3.2
 const radius=.36+.52*r()
 return {i,j,x,y,r:radius,base:soil(x,y),h:12+9*r(),sx:(r()-.5)*.09,sy:(r()-.5)*.09}
}
export function cell(i,j,seed=forestSeed){
 const tree=trunk(i,j,seed),other=trunk(i,j+1,seed),r=rng(key(i,j,seed)^247223)
 const x=tree.x,y=tree.y,d=other.y-y,wood=[]
 // A lodged windfall or a cantilever branch grows from this tree towards its neighbour.
 const kind=i===1&&(j===0||j===-1)?'log':i===3&&(j===0||j===-1)?'limb':
  i<4?null:r()<.19?'log':r()<.26?'limb':null
 if(kind==='log'){
  const s=r()<.5?-1:1,h=1.32+.56*r(),z=tree.base+.21
  wood.push({kind,a:[x,y-.05*d,h+s*.54],b:[other.x,other.y+.04*d,h-s*.54],r:.26+.13*r()})
  wood.push({kind:'root',a:[x,y,h],b:[x-.76,y-.17,z],r:.22})
 }else if(kind==='limb'){
  const z=3.28+.58*r()
  const start=4.38+r()*1.06,span=.73+r()*.18,sweep=1.9*r()-1,phase=r()*5
  let a=[x,y,start]
  for(let k=1;k<=10;k++){
   const t=k*.1
   const b=[x+(other.x-x)*t*.66+Math.sin(t*2.65)*sweep+.20*Math.sin(t*8),
    y+d*span*t,z+(start-z)*(1-t)**4+.135*Math.sin(9*t+phase)+.95*t**5]
   const radius=.37-.027*(k-1)
   wood.push({kind,a,b,r:radius,tip:k===10})
   a=b
  }
  for(const k of [3,7]){
   const stem=wood[k].a,direction=k===3?-1:1
   const fork=[stem[0]+direction*(.68+.58*r()),stem[1]+.53,stem[2]+.47+r()*.65]
   wood.push({kind,a:stem,b:fork,r:.136,tip:true})
  }
 }
 return {...tree,wood}
}
export function radial(tree,z){
 const h=z-tree.base
 return tree.r*(1+.62*Math.max(0,1-h/1.8)-.016*Math.max(0,h))
}
function segment(p,a,b){
 const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
 const t=clip(((p[0]-a[0])*x+(p[1]-a[1])*y+(p[2]-a[2])*z)/(x*x+y*y+z*z),0,1)
 return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t,p[2]-a[2]-z*t)
}
export class GroveScore{
 constructor(seed=forestSeed){
  this.seed=seed;this.min={trunk:Infinity,log:Infinity,limb:Infinity,ground:Infinity}
  this.low=Infinity;this.high=-Infinity;this.left=-Infinity;this.right=Infinity
  this.maneuvers=0;this.crossings=0;this.lastRow=-1;this.lastBank=false
 }
 update(s,active){
  const p=s.p,[x,y,z]=p,h=z-soil(x,y)
  const i=Math.round((x-9.7)/DX),j=Math.round(y/DY),id=i+'|'+j
  if(id!==this.id){
   this.id=id;this.trees=[]
   for(let a=i-1;a<=i+1;a++)for(let b=j-2;b<=j+1;b++)this.trees.push(cell(a,b,this.seed))
  }
  this.min.ground=Math.min(this.min.ground,h-hull)
  this.low=Math.min(this.low,h);this.high=Math.max(this.high,h)
  this.left=Math.max(this.left,y);this.right=Math.min(this.right,y)
  if(active&&!this.lastBank)this.maneuvers++
  this.lastBank=active
  if(x>9.7+(this.lastRow+1)*DX+1.6){this.lastRow++;this.crossings++}
  for(const tr of this.trees){
   const up=z-tr.base
   const gap=Math.hypot(x-tr.x-up*tr.sx,y-tr.y-up*tr.sy)-1.09*radial(tr,z)-hull
   this.min.trunk=Math.min(this.min.trunk,gap)
   for(const b of tr.wood){
    const label=b.kind==='limb'?'limb':'log'
    this.min[label]=Math.min(this.min[label],segment(p,b.a,b.b)-1.08*b.r-hull)
   }
  }
 }
 report(s){
  const gap=Math.min(...Object.values(this.min))
  return {gap,contact:gap<=0,min:{...this.min},agl:s.p[2]-soil(...s.p),crossings:this.crossings,maneuvers:this.maneuvers,
   low:this.low,high:this.high,lateral:this.left-this.right}
 }
}
