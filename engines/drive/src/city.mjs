import {district,landmarks} from './districts.mjs'
import {installLights} from './signals.mjs'
import {hasWalkway,PEDESTRIAN_HALF,RAMP,LEVEL} from './crosswalk.mjs'
import {streetFurniture} from './streetscape.mjs'
import * as T from 'three'
import {Batch,block,mesh,lam,flat,metal,post,sticker,texture,consolidate} from './art.mjs'
import {boulevard,masonry} from './architecture.mjs'
import {plantings} from './vegetation.mjs'
import {roadway,pathPaving} from './road.mjs'
import {rng} from '../sim/math.mjs'
export {skyline} from './architecture.mjs'

const signs=new Map()
function signMap([cn,en]=['滨河大道','RIVERSIDE AVE']){
  if(!signs.has(cn))signs.set(cn,texture(1280,412,(g,w,h)=>{
  g.fillStyle='#0c5c67';g.fillRect(0,0,w,h)
  g.strokeStyle='#e8fffc';g.lineWidth=9;g.strokeRect(14,14,w-28,h-28)
  g.fillStyle='#f7fff7';g.textAlign='center';g.textBaseline='middle'
  g.font='600 139px "Microsoft YaHei",sans-serif';g.fillText([...cn].join(' '),506,147,880)
  g.font='bold 76px "Segoe UI",sans-serif';g.fillText(en,506,301,875)
  g.lineWidth=34;g.beginPath();g.moveTo(1041,328);g.lineTo(1041,87);g.lineTo(948,183);g.moveTo(1041,87);g.lineTo(1134,183);g.stroke()
}))
  return signs.get(cn)
}
const pedestrian=texture(512,512,(g,w,h)=>{
  g.fillStyle='#f7f5eb';g.fillRect(0,0,w,h);g.fillStyle='#155e96';g.fillRect(9,9,w-18,h-18)
  g.beginPath();g.moveTo(256,23);g.lineTo(486,459);g.lineTo(26,459);g.fillStyle='#f7f5eb';g.fill()
  g.fillStyle='#24303a';g.beginPath();g.arc(287,192,26,0,Math.PI*2);g.fill()
  g.strokeStyle='#24303a';g.lineWidth=25;g.lineCap='round'
  g.beginPath();g.moveTo(276,237);g.lineTo(233,320);g.lineTo(176,393)
  g.moveTo(241,303);g.lineTo(291,334);g.lineTo(302,393)
  g.moveTo(213,280);g.lineTo(236,233);g.lineTo(274,234);g.lineTo(293,275);g.lineTo(332,288);g.stroke()
  for(let j=0;j<6;j++)g.fillRect(97+54*j,410,35,17)
})

function gantry(group,s,name){
  const gate=new T.Group(),frame=metal(0x646c6b,.45,.67),back=lam(0x324842)
  gate.position.z=-s
  post(gate,frame,[2.55,.14,0],[2.55,7.12,0],.124,.084,16)
  block(gate,frame,2.55,.45,0,.4,.56,.43,.022)
  for(const y of [6.41,7.02]){
    post(gate,frame,[2.57,y,0],[-3.24,y,0],.069,.045,14)
    block(gate,frame,-1.19,y,-.077,4.61,.076,.088)
  }
  for(let i=0;i<8;i++)post(gate,frame,[2.53-i*.70,i%2?7.02:6.41,0],[1.83-i*.70,i%2?6.41:7.02,0],.027)
  post(gate,frame,[2.51,5.73,0],[1.15,6.4,0],.052)
  block(gate,back,-1.19,6.70,.052,4.15,1.35,.113,.028)
  sticker(gate,lam(0xffffff,{map:signMap(name),emissive:0x39635c,emissiveIntensity:.18}),-1.19,6.70,.113,4.1,1.31)
  for(let j=0;j<4;j++)block(gate,frame,-2.88+1.1*j,6.7,-.096,.064,1.29,.112)
  consolidate(gate)
  group.add(gate);group.userData.gantries.push(gate)
}

export function lamp(group,b,edge,s,side){
  const x=edge+side*.69,dark=0x343b40
  b.add('pole',dark,x,3.54,-s,.145,6.82,.145)
  b.add('pole',0x2b3135,x,.74,-s,.249,1.2,.249)
  b.add('pole',0x595953,x,.235,-s,.36,.207,.36)
  b.add('pole',0x5c6364,x,1.32,-s,.265,.105,.265)
  b.add('metal',dark,x-side*.879,6.899,-s,1.875,.094,.108,0,-side*.238)
  b.add('metal',dark,x-side*.561,6.635,-s,1.36,.053,.052,0,-side*.577)
  b.add('metal',dark,x-side*1.94,7.13,-s,.876,.125,.31)
  b.add('light',0xfff5d9,x-side*1.94,7.06,-s,.654,.041,.23,0,0,0,false)
  group.userData.lamps.push([x-side*1.94,s])
}

export function furniture(b,x,s,side){
  const iron=0x353b39
  for(let i=0;i<5;i++){
    b.trim(0x8d5b37,x+side*(i-2)*.114,.61,-s,.104,.065,1.93)
    if(i<3)b.trim(0x9a6540,x+side*(.29+i*.022),.755+i*.121,-s,.061,.102,1.93,0,-side*.18)
  }
  for(const dir of [-1,1]){
    const z=-s+dir*.711
    for(const j of [-1,1]){
      b.trim(iron,x+j*.19,.361,z,.063,.442,.094)
      b.trim(iron,x+j*.19,.153,z,.13,.039,.141)
    }
    b.trim(iron,x,.542,z,.59,.073,.11)
    b.trim(iron,x+side*.367,.769,z,.054,.544,.055,0,-side*.18)
  }
  b.add('occlusion',0xffffff,x,.145,-s,1.38,2.83,1,0,0,-Math.PI/2,false)
  b.trim(iron,x,.612,-s-1.62,.49,.95,.461)
  for(let i=0;i<8;i++)b.trim(0x835939,x-side*.252,.546,-s-1.41-i*.058,.039,.74,.045)
  b.trim(0x141c1c,x-side*.25,.998,-s-1.62,.051,.11,.34)
  b.trim(0x394044,x,1.109,-s-1.62,.56,.071,.527)
}

function bollard(b,x,s){
  b.add('pole',0x44464a,x,.503,-s,.132,.765,.132)
  b.add('pole',0x363738,x,.208,-s,.188,.109,.188)
  for(let j=0;j<2;j++)b.add('pole',0xefd98f,x,.714+j*.094,-s,.14,.053,.14)
}
function drains(b,edge,s,side){
  const x=edge-side*.254
  b.trim(0x1d2022,x,.013,-s,.318,.019,.747,0,0,0,false)
  for(let j=0;j<12;j++)b.trim(0x54524c,x,.025,-s-.347+j*.063,.292,.01,.031,0,0,0,false)
}
function curb(group,b,x,side,a,end,narrow=false){
  const len=end-a,s=(a+end)*.5
  const width=narrow?4.35:10.84
  pathPaving(group,x+side*(width*.5+.07),s,width,len)
  b.box(0x777775,x+side*(width*.5+.08),.031,-s,width-.15,.19,len,0,0,0,false)
  b.add('stone',0xf5f7f9,x+side*.051,.068,-s,.233,.196,len)
  b.box(0x48494a,x-side*.076,.013,-s,.052,.015,len,0,0,0,false)
  b.box(0xbda36b,x+side*3.33,.137,-s,.34,.012,len,0,0,0,false)
  for(let j=0;j<5;j++)b.box(0xd2b676,x+side*(3.2+j*.065),.148,-s,.026,.014,len,0,0,0,false)
  for(let p=a+1.22;p<end;p+=1.21){
    b.trim(0x535557,x+side*.043,.092,-p,.229,.154,.016,0,0,0,false)
    b.trim(0x8e7e58,x+side*3.33,.158,-p,.345,.007,.02,0,0,0,false)
  }
}
function curbCut(group,b,edge,side,c){
  // Flush curb ramps on both sides of the zebra, including tactile paving.
  const extent=PEDESTRIAN_HALF*2
  const run=Math.hypot(RAMP,LEVEL),angle=side*Math.atan2(LEVEL,RAMP)
  const x=edge+side*RAMP/2
  b.box(0x999793,x,.5*LEVEL-.051,-c,run,.106,extent,0,angle,0,false)
  b.box(0xc4b277,edge+side*.453,.045,-c,.36,.015,extent,0,angle,0,false)
  for(let i=-13;i<=13;i++)for(let j=-1;j<=1;j++)
    b.trim(0xe3bd61,edge+side*(.45+.099*j),.056+.008*j,-c+.108*i,.054,.012,.054,0,angle,0,false)
  pathPaving(group,edge+side*(RAMP+10.91)/2,c,10.91-RAMP,extent)
  b.box(0x777775,edge+side*(RAMP+10.91)/2,.031,-c,10.91-RAMP,.19,extent,0,0,0,false)
  for(const dir of [-1,1]){
    b.add('stone',0x908f89,edge+side*.846,.061,-c+dir*(PEDESTRIAN_HALF-.015),1.733,.142,.067)
    bollard(b,edge+side*.464,c+dir*(PEDESTRIAN_HALF+.266))
    for(let j=0;j<3;j++)b.trim(0xe5c877,edge+side*(1.91+j*.163),.142,-c+dir*.852,.088,.018,1.474,0,0,0,false)
  }
  if(side<0){
    b.add('pole',0x565958,edge-.49,1.87,-c-2.69,.086,3.54,.086)
    b.add('walk',0xffffff,edge-.49,3.152,-c-2.739,.82,.82,1,Math.PI,0,0,false)
  }
}
export function flowerbed(b,plants,x,s,r,i){
  b.add('stone',0xffffff,x,.236,-s,1.37,.211,4.77)
  b.box(0x423728,x,.35,-s,1.20,.041,4.605)
  for(const d of [-1,1])b.trim(0x9b9891,x+d*.62,.373,-s,.142,.087,4.812)
  b.add('occlusion',0xffffff,x,.147,-s,2.46,6.43,1,0,0,-Math.PI/2,false)
  plants.tree(x,s,.37,6.01+2.74*r(),.91)
  for(let j=0;j<7;j++){
    const sign=j%2===0?1:-1
    plants.bush(x+sign*.184,s-1.887+j*.625,.368,.64+.284*r(),1,i%6===4&&j>4)
    plants.tuft(x-sign*.46,s-2.1+j*.667,.351,.61+r()*.265)
  }
}

function median(b,plants,a,end,r){
  const x=-6.22,len=end-a,s=(a+end)*.5
  b.add('stone',0xcdd3ce,x,.085,-s,1.535,.194,len)
  b.box(0x3f3826,x,.187,-s,1.239,.06,len-.35)
  for(let k=0;k<2;k++){
    const side=k*2-1
    b.box(0x8d8679,x+side*.713,.191,-s,.145,.077,len)
    for(let p=a+1;p<end;p+=2){
      b.trim(0x4e4b43,x+side*.711,.111,-p,.155,.236,.016,0,0,0,false)
      if(Math.floor(p)%6===1)b.trim(0xd59a42,x+side*.778,.116,-p,.023,.076,.182,0,0,0,false)
    }
  }
  for(let p=a+.82;p<end-.41;p+=.88){
    plants.bush(x+(r()-.5)*.19,p,.213,.738+r()*.22,1.37,Math.sin(p*.47)>.88)
    plants.tuft(x+.468,p+.132,.21,.57+r()*.33)
  }
  for(let p=a+7.77;p<end-6;p+=23.06)plants.tree(x,p,.205,2.21+.89*r(),.802)
}

function crossing(group,b,plants,c,r){
  for(const side of [-1,1]){
    const x=side>0?28.46:-40.91,edge=side>0?1.89:-14.33
    for(const dir of [-1,1]){
      const s=c+dir*8.24
      pathPaving(group,x,s,52.96,4.14)
      b.add('stone',0xe0daca,x,.066,-c-dir*6.186,52.98,.19,.19)
      for(let j=0;j<8;j++)bollard(b,edge+side*(.46+j*2.127),s-dir*1.45)
      for(let j=0;j<4;j++){
        const q=edge+side*(9.2+j*6.81)
        b.box(0x564c39,q,.158,-s-dir*3.06,4.12,.135,1.85)
        plants.tree(q,s+dir*3.06,.224,5.5+r()*2.7)
        for(let k=0;k<5;k++)plants.bush(q+k*.72-1.4,s+dir*3.06,.221,.87)
      }
      const yaw=dir===1?Math.PI:0
      b.add('pole',0x535958,edge+side*.42,1.87,-s,.088,3.61,.088)
      b.box(0x485054,edge+side*.42,3.301,-s,.846,.846,.054)
      b.add('walk',0xffffff,edge+side*.42,3.301,-s-dir*.032,.829,.829,1,yaw,0,0,false)
    }
  }
}
function screen(b,s){
  // Occluder and crossing are identical for the positive and negative pair.
  b.box(0x264944,2.178,1.32,-s+3.396,.325,2.417,6.01)
  b.box(0x475047,2.151,.315,-s+3.396,.481,.416,6.08)
  for(let j=0;j<34;j++){
    b.box(j%5===0?0x494943:0x887561,1.999,1.455,-s+.494+.176*j,.108,1.984,.063)
    if(j%11===0)b.box(0x383c3f,2.135,1.32,-s+.49+.176*j,.442,2.44,.118)
  }
  b.box(0xc1b9a6,2.144,2.556,-s+3.396,.53,.144,6.14)
  for(let j=0;j<21;j++)b.paint(0xedeadd,1.39-.76*j,.024,s,.425,2.44)
  b.paint(0xeceadc,-10.64,.022,s+2.03,6.97,.298)
  b.paint(0xeceadc,-1.81,.022,s-2.03,6.86,.298)
  b.add('pole',0x535958,2.497,1.87,-s+6.8,.089,3.54,.089)
  b.add('walk',0xffffff,2.497,3.152,-s+6.85,.82,.82,1,0,0,0,false)
}
export function city(config){
  const group=new T.Group(),b=new Batch(group),r=rng(932471+(config.variant??0))
  Object.assign(group.userData,{walls:[],lamps:[],gantries:[]})
  b.define('walk',new T.PlaneGeometry(),lam(0xffffff,{map:pedestrian}))
  b.define('stone',new T.BoxGeometry(),masonry('stone',3.24),{cell:65,max:212})
  const profile=config.index===undefined?null:district(config.index)
  const plants=plantings(b,profile),props=streetFurniture(group,b)
  const c=config.scene==='cross'?config.marker+1.775:null
  const occluded=hasWalkway(config.scene)
  const open=(s,span=0)=>c!==null&&Math.abs(s-c)<6.4+span
  const free=(s,span=0)=>open(s,span)||(occluded&&s>config.marker-7-span&&s<config.marker+2.3+span)
  const intervals=c===null?[[0,256]]:[[0,c-6.1],[c+6.1,256]]
  b.box(0x636b5a,-3,-.39,-128,420,.5,256,0,0,0,false)
  roadway(group,b,c,open,intervals)
  const walk=occluded?config.marker:null
  const curbs=occluded?[[0,walk-PEDESTRIAN_HALF],[walk+PEDESTRIAN_HALF,256]]:intervals
  for(const [a,end] of curbs){
    median(b,plants,a,end,r)
    for(const side of [1,-1])curb(group,b,side>0?1.89:-14.33,side,a,end,profile?.shore(side,(a+end)/2))
  }
  for(const side of [1,-1]){
    const edge=side>0?1.89:-14.33
    for(let i=0;i<27;i++){
      const s=i*9.35+3.1+side*1.65
      if(profile?.shore(side,s)){
        if(i%4===2)lamp(group,b,edge,s,side)
        if(i%5===3)furniture(b,edge+side*1.6,s,side)
        continue
      }
      if(!free(s,3.3)&&(!profile?.old||i%2===1))flowerbed(b,plants,edge+side*1.253,s,r,i)
      if(free(s+3.82,1.75))continue
      if(i%3===0)lamp(group,b,edge,s+3.82,side)
      if((i%12===4||i%12===11)&&!free(s+3.93,2.34))props.bikes(edge,side,s+4.633,i)
      if(i%4===2)furniture(b,edge+side*1.565,s+3.99,side)
      if(i%2===1)drains(b,edge,s+3.73,side)
      if(i%6===1)for(let j=0;j<3;j++)bollard(b,edge+side*.362,s+3.1+j*1.44)
    }
  }
  boulevard(group,b,plants,open,c,walk,config.variant??0,profile)
  if(c!==null)crossing(group,b,plants,c,r)
  if(occluded){
    for(const side of [-1,1])curbCut(group,b,side>0?1.89:-14.33,side,walk)
    screen(b,walk);props.busShelter(walk)
  }
  if(profile){
    landmarks(b,profile)
    if(!profile.bridge&&!profile.park&&!profile.harbor)gantry(group,65+profile.seed%22,profile.name)
    if(profile.wheel||profile.park)gantry(group,233,district(profile.index+1).name)
  }else for(const s of [84,216])if(!free(s,14))gantry(group,s)
  if(config.index!==undefined)installLights(group,c,config.index)
  b.flush()
  // All geometry in this group is stationary throughout a trace.
  group.traverse(m=>{m.updateMatrix();m.matrixAutoUpdate=false})
  return group
}

export function streetDetail(street,position){
  if(street.userData.detail)return street.userData.detail(position)
  if(street.userData.tiles){
    for(const {tile,road} of street.userData.tiles){
      const offset=-tile.position.z
      tile.visible=road.visible=offset<position+330 && offset+256>position-88
      if(tile.visible)streetDetail(tile,position-offset)
    }
    return
  }
  for(const [m,s,min,max] of street.userData.ranges){
    const distance=Math.abs(s-position)
    m.visible=distance>=min&&distance<max
  }
}
