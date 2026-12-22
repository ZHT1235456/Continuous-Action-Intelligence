import * as T from 'three'
import {lam,texture} from './art.mjs'

const PI=Math.PI
const steel=0x36454c,saddle=0x232626
const transitBoard=texture(1536,576,(g,w,h)=>{
  g.fillStyle='#dddac9';g.fillRect(0,0,w,h)
  g.fillStyle='#123e3c';g.fillRect(0,0,w,159)
  g.fillStyle='#fffae2';g.font='bold 90px "Microsoft YaHei",sans-serif'
  g.fillText('滨河大道   ·   文化中心',54,108)
  g.font='600 36px "Segoe UI",sans-serif'
  g.fillText('RIVERSIDE AVE',1139,75);g.fillText('CULTURAL CENTRE',1139,119)
  const stations=['西苑','金陵路','体育馆','文化中心','东站','江南公园','科技园','新城']
  for(let i=0;i<2;i++){
    const y=232+196*i
    g.fillStyle=i?'#235479':'#b6542e'
    g.fillRect(52,y-17,174,92)
    g.fillRect(219,y+31,w-335,8)
    g.fillStyle='#fffef0';g.font='bold 64px "Segoe UI",sans-serif'
    g.fillText(i?'208':' 17',81,y+48)
    for(let j=0;j<stations.length;j++){
      const x=282+j*167
      g.fillStyle=j===3?'#b65225':'#314544'
      g.beginPath();g.arc(x,y+35,j===3?22:16,0,PI*2);g.fill()
      g.font='bold 31px "Microsoft YaHei",sans-serif';g.textAlign='center'
      g.fillText(stations[j],x,y+104)
      g.textAlign='left'
    }
  }
})
const busStop=texture(1024,128,(g,w,h)=>{
  g.fillStyle='#183c38';g.fillRect(0,0,w,h)
  g.fillStyle='#fffbe2';g.font='bold 61px "Microsoft YaHei",sans-serif'
  g.fillText('滨河大道站',33,85)
  g.font='500 39px "Segoe UI",sans-serif';g.fillText('RIVERSIDE AVE',394,82)
  g.fillStyle='#efb64f';g.font='bold 48px "Segoe UI",sans-serif';g.fillText('17   208',787,85)
})

export function streetFurniture(group,b){
  const near={cell:30,max:64}
  const material=lam(0xffffff)
  b.define('tube',new T.CylinderGeometry(.5,.5,1,7),material,near)
  b.define('tire',new T.TorusGeometry(.31,.024,7,23),material,near)
  b.define('rim',new T.TorusGeometry(.279,.012,4,20),material,near)
  b.define('crate',new T.BoxGeometry(),material,near)
  const card=lam(0xede7de,{map:transitBoard,emissiveMap:transitBoard,emissive:0xffffff})
  const heading=lam(0xede7de,{map:busStop,emissiveMap:busStop,emissive:0xfff4d6})
  for(const mat of [card,heading]){
    mat.userData.day=.064;mat.userData.dusk=.525
    group.userData.walls.push(mat)
  }
  b.define('timetables',new T.PlaneGeometry(),card)
  b.define('busHeading',new T.PlaneGeometry(),heading)
  function link(c,x,y,z,x2,y2,z2,width=.026){
    const v=new T.Vector3(x2-x,y2-y,z2-z),len=v.length()
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
    const e=new T.Euler().setFromQuaternion(q,'YXZ')
    b.add('tube',c,(x+x2)/2,(y+y2)/2,(z+z2)/2,width,len,width,e.y,e.z,e.x)
  }
  function cycle(x,s,tint){
    const z=-s
    for(const d of [-1,1]){
      const center=z+d*.545
      b.add('tire',0x242629,x,.471,center,1,1,1,PI/2)
      b.add('rim',0xabaaa5,x,.471,center,1,1,1,PI/2)
      for(let j=0;j<6;j++){
        const a=j*PI/6
        b.add('tube',0x90918b,x,.471,center,.006,.558,.006,0,0,a,false)
      }
      b.add('tube',steel,x,.471,center,.078,.097,.078,0,PI/2,0,false)
      b.add('occlusion',0xffffff,x,.143,center,.456,.684,1,0,0,-PI/2,false)
    }
    const pipe=(y,z1,y2,z2,w,c=tint)=>link(c,x,y,z+z1,x,y2,z+z2,w)
    pipe(.47,-.546,1.209,-.339,.047)
    pipe(.87,-.435,.405,.026,.066)
    pipe(.409,.029,1.061,.145,.049)
    pipe(.46,.023,.47,.545,.044)
    pipe(.47,.545,.94,.126,.031)
    pipe(.9,.111,.954,-.377,.032)
    pipe(.47,.023,.744,-.237,.039,saddle)
    b.add('tube',steel,x,.475,z+.02,.204,.042,.204,0,PI/2)
    b.add('crate',saddle,x,1.081,z+.156,.168,.06,.237)
    b.add('crate',steel,x,1.009,z-.565,.265,.154,.243)
    b.add('crate',0x1a2424,x,1.089,z-.565,.239,.02,.214)
    link(steel,x-.233,1.21,z-.339,x+.233,1.21,z-.339,.028)
    for(const k of [-1,1]){
      link(saddle,x+k*.21,1.212,z-.339,x+k*.237,1.241,z-.229,.04)
      b.add('crate',saddle,x+k*.105,.449+.12*k,z+.018,.101,.024,.055)
      link(steel,x+k*.069,.446,z+.018,x+k*.069,.449+.12*k,z+.018,.024)
    }
  }
  function bikes(edge,side,s,i){
    for(let j=0;j<2;j++){
      const x=edge+side*(.86+.713*j)
      cycle(x,s+(j-.5)*.49,[0x167b87,0xd19f25,0x2b87c0][(j+i)%3])
      for(const d of [-1,1])link(steel,x+side*.274,.145,-s+d*.327,x+side*.274,.87,-s+d*.327,.061)
      link(steel,x+side*.274,.864,-s-.327,x+side*.274,.864,-s+.327,.063)
    }
  }
  function busShelter(s){
    const z=-s+3.39
    b.box(0x1c2e32,1.932,1.473,z,.112,1.81,4.34)
    b.add('timetables',0xffffff,1.866,1.472,z,4.178,1.683,1,-PI/2,0,0,false)
    b.box(0x324442,3.052,2.757,z,2.522,.263,6.29)
    b.box(0x617068,3.06,2.903,z,2.56,.049,6.34)
    b.add('busHeading',0xffffff,1.782,2.755,z,3.14,.239,1,-PI/2,0,0,false)
    b.add('light',0xffeca9,3.12,2.598,z,.11,.036,5.871,0,0,0,false)
    for(const j of [-1,1]){
      b.add('metal',steel,4.062,1.42,z+j*2.824,.103,2.573,.105)
      link(steel,4.06,2.26,z+j*2.824,3.44,2.676,z+j*2.824,.071)
      b.add('metal',steel,2.655,.395,z+j*1.024,.191,.497,.142)
    }
    for(let i=0;i<5;i++)b.trim(0x966948,2.48+i*.111,.615,z,.103,.066,3.123)
  }
  return {bikes,busShelter}
}
