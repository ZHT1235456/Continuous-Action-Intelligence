import * as T from 'three'
import {hash,rng} from '../sim/math.mjs'
import {localJ} from '../sim/route.mjs'
import {river} from './road.mjs'
import {flat,texture} from './art.mjs'

// A few authored sight lines introduce the city. Beyond them, independently
// seeded architecture, waterfronts and landmarks replace a repeating tile set.
const names=[
  ['金融中心','FINANCIAL DIST.'],['帆船码头','MARINA'],['钟楼广场','CLOCK SQUARE'],
  ['云港大桥','CLOUD BAY BRIDGE'],['科技新城','SCIENCE PARK'],['森林公园','FOREST PARK']
]
export function district(index){
  const seed=hash(index*877+71),c=localJ(index)
  // Alternate between built and open areas after the first six cells.
  const kind=index>=0&&index<6?index:2*(seed%3)+(index&1)
  const harbor=kind===1,bridge=kind===3,park=kind===5,old=kind===2,tech=kind===4
  const wheel=kind===0&&c<166
  const quay=(side,s)=>side>0&&((wheel&&s>c+10)||(harbor&&s<c-12))
  const span=s=>bridge&&s<c-14
  return {index,kind,seed,c,name:names[kind],harbor,bridge,park,old,tech,wheel,quay,span,
    shore:(side,s)=>quay(side,s)||span(s),
    openLand:(side,s)=>quay(side,s)||span(s)||(park&&s<c-8)||(harbor&&side<0&&s<c-15),
    height:old?3:tech?11:park?5:7}
}

// Slender members in the longitudinal or transverse plane, batched with
// street furniture. All stations below are local to a 256 m cell.
function girder(b,color,x,s,y,X,S,Y,w,d=w){
  const dx=X-x,ds=S-s,dy=Y-y,len=Math.hypot(dx,ds,dy)
  b.box(color,(x+X)/2,(y+Y)/2,-(s+S)/2,len,w,d,Math.atan2(ds,dx),Math.asin(dy/len))
}

export function observationWheel(b,s,radius){
  const x=radius+11,h=radius+5,ivory=0xf4ebd5,blue=0x126a80
  const z=-s
  b.box(0x536066,x,.39,z,2*radius+6,.91,15)
  b.box(0xbd9563,x,.9,z,2*radius+5,.14,14.6)
  for(const k of [-1,1]){
    for(const j of [-1,1])girder(b,ivory,x+radius*.53*j,s+k*5,.8,x,s+k*1.62,h,1.02)
    for(let j=0;j<48;j++){
      const a=Math.PI*j/24,u=a+Math.PI/24
      const X=x+radius*Math.cos(a),Y=h+radius*Math.sin(a),S=s+k*1.16
      for(const ratio of [1,.941]){
        const r=radius*ratio
        girder(b,ivory,x+r*Math.cos(a),S,h+r*Math.sin(a),x+r*Math.cos(u),S,h+r*Math.sin(u),.205)
      }
      girder(b,ivory,X,S,Y,x+radius*.941*Math.cos(u),S,h+radius*.941*Math.sin(u),.115)
      girder(b,ivory,x,s+k*1.3,h,X,S,Y,.072)
      if(k===1&&j%2===0){
        const accent=j%6===0?0xb3492c:blue
        b.box(ivory,X,Y,-s,.22,.22,3.8)
        for(const side of [-1,1])b.box(0x434949,X+side*.71,Y-.55,-s,.084,1.22,.15)
        b.box(accent,X,Y-.88,-s,2.16,.28,2.08)
        b.box(0x243c49,X,Y-1.59,-s,1.93,1.42,1.93)
        b.box(accent,X,Y-2.23,-s,2.06,.59,2.1)
        for(const off of [-.85,0,.85])b.box(ivory,X+off,Y-1.5,-s,.076,1.22,2)
      }
    }
  }
  b.box(blue,x,h,z,3.66,3.66,4.02)
  b.box(ivory,x,h,z,2.96,2.96,4.16)
  b.box(blue,x,h,z,1.96,1.96,4.28)
  for(let j=-4;j<=4;j++)b.add('pole',0x666a67,x+j*radius/4,.22,z+6.85,.53,1.6,.53)
}

function waterfront(b,side,start,end){
  const edge=side>0?6.25:-18.69,len=end-start,s=(start+end)/2
  river(b.parent,edge+side*87,s,174,len)
  b.box(0xa39177,edge,.05,-s,.46,.4,len)
  for(const y of [.31,.58,.82,1.17])b.box(y>1?0x604630:0x869596,edge,y,-s,.114,.065,len)
  for(let a=start+.5;a<end;a+=2.31)b.add('pole',0x31474c,edge, .69,-a,.102,1.12,.102)
}
function marina(b,end,r){
  for(let i=0;i<5;i++){
    const s=11+(end-28)*i/5,x=14+r()*18
    const h=8+r()*7
    b.box(0x9e7857,19,.28,-s-6,25,.59,1.5)
    b.box(0x17394e,x,.25,-s,3.2,.69,9.8)
    b.box(0xfffaf2,x,.75,-s,3.5,.64,10)
    b.box(0x728692,x,1.5,-s-1,2.7,.92,4.64)
    b.box(0xffedcf,x,2,-s-1,2.83,.21,4.79)
    b.add('pole',0xd6d4c3,x,h*.5,-s,.102,h,.102)
    for(const j of [-1,1])girder(b,0xb7bbc1,x,s,h,x,s+4.51*j,1.1,.048)
    for(let j=-2;j<=2;j++)b.box(0x314450,x,.81,-s+j*1.31,3.525,.27,.6)
  }
}

function viaduct(b,end){
  const s=end*.5,ivory=0xe9e5d7
  for(const side of [-1,1]){
    const x=-6.22+side*10.06
    b.box(0x5c686d,x,.57,-s,1.21,1.22,end)
    girder(b,ivory,x,s,.2,x-side*3.36,s,37,1.52,2.08)
    girder(b,ivory,x-side*3.36,s,37,x-side*4.08,s,44,1.52,2.08)
    b.box(0x404e58,x,.95,-s,2.6,2.3,6.4)
    for(const d of [-1,1])for(let j=1;j<=10;j++){
      const y=14+j*2.7,anchor=x-side*y*.091
      girder(b,0xced5d5,anchor,s,y,x,s+d*(j+1)*end/24,1.32,.131)
      b.box(0xd4914b,x,1.24,-s-d*(j+1)*end/24,.64,.63,.89)
    }
  }
  for(const y of [12.2,34.3])b.box(ivory,-6.22,y,-s,20.12-.182*y,1.37,1.61)
}
const dial=texture(384,384,g=>{
  g.fillStyle='#233840';g.fillRect(0,0,384,384)
  g.fillStyle='#fff1c4';g.beginPath();g.arc(192,192,178,0,Math.PI*2);g.fill()
  g.translate(192,192);g.fillStyle='#263138'
  for(let i=0;i<12;i++){g.fillRect(-7,-165,14,31);g.rotate(Math.PI/6)}
  g.rotate(.97);g.fillRect(-6,-130,12,136);g.rotate(-2.02);g.fillRect(-9,-104,18,112)
})
export function clockTower(b,x,s){
  b.define('dial',new T.PlaneGeometry(),flat(0xffffff,{map:dial}))
  b.add('brick',0xc88967,x,13,-s,8.6,26,8.6)
  for(const y of [4.4,14,21,26.4,33.9,35.1])b.box(0xe5d0ae,x,y,-s,9.31,.61,9.31)
  b.box(0xba7955,x,30,-s,8.47,7.4,8.47)
  for(const j of [-1,1]){
    for(const k of [-1,1])b.box(0xefdcc1,x+4*j,17,-s+4*k,.9,34,.9)
    b.add('dial',0xffffff,x,30.2,-s+4.26*j,5.65,5.65,1,j>0?0:Math.PI)
    b.add('dial',0xffffff,x+j*4.26,30.2,-s,5.65,5.65,1,j*Math.PI/2)
    for(let k=-1;k<=1;k++)b.box(0x384e56,x+1.91*k,19,-s+4.31*j,1.28,10,.14)
  }
  for(let j=0;j<14;j++)b.box(0x366261,x,35.61+j*.61,-s,9-.59*j,.64,9-.59*j)
  b.add('pole',0xdab975,x,45,-s,.16,5,.16)
}
export function skywalk(b,s,h){
  b.box(0x264653,-6.22,h,-s,33,3.7,5)
  for(const j of [-1,1]){
    b.add('curtain',0x42697f,-6.22,h,-s+2.51*j,32.5,3.3,1,j>0?0:Math.PI)
    b.box(0xc2c9c8,-6.22,h+j*1.84,-s,33,.28,5.58)
    for(let k=-8;k<=8;k++){
      b.box(0x8da2a9,-6.22+k*1.86,h,-s+2.59*j,.1,3.52,.17)
      if(k<8)girder(b,0xdde5de,-6.22+k*1.86,s+j*2.61,h+(k%2?-1.73:1.73),-4.36+k*1.86,s+j*2.61,h+(k%2?1.73:-1.73),.18)
    }
  }
}
export function landmarks(b,p){
  const r=rng(p.seed),c=p.c
  if(p.wheel){
    waterfront(b,1,c+12,256)
    observationWheel(b,c+60+r()*11,22+4*r())
  }
  if(p.harbor){
    waterfront(b,1,0,c-12)
    marina(b,c-12,r)
  }
  if(p.bridge){
    for(const side of [-1,1])waterfront(b,side,0,c-14)
    viaduct(b,c-14)
  }
  if(p.old)clockTower(b,13.4,c-35)
  if(p.tech||p.kind===0)skywalk(b,35+27*r(),p.tech?15:12)
  if(p.tech)skywalk(b,212+r()*21,20)
}
