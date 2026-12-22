import * as T from 'three'
import {Batch,texture,lam,metal,flat} from './art.mjs'
import {maps,repeat} from './maps.mjs'
import {rng} from '../sim/math.mjs'

const PI=Math.PI
const stone=[0xd2c6af,0xafb7ba,0xded2bf,0xa79880,0xb7c3c5,0xc8c5b6]
const accents=[0x434b4e,0x375059,0x57493a,0x41444b,0x716a59,0x574942]
const glass=[0x566368,0x507080,0x545958,0x5a7079,0x5a686e,0x826958]
const shops=[
  ['深 巷 咖 啡','L A N E   C O F F E E','#36322d'],['拾 光 书 店','S H I G U A N G','#142f37'],
  ['行 川 设 计','F O R M   S T U D I O','#45352d'],['淮 扬 小 馆','R I V E R   K I T C H E N','#712f1d'],
  ['晨 间 烘 焙','P A N E    /    0 7','#464a35'],['有 间 书 局','P A P E R   &   I N K','#573b2f'],
  ['素 居','S U J U    H O M E','#213835'],['晴 日 食 堂','H I Y O R I','#452e27']
]
const shopAtlas=texture(1024,2048,(g,w,h)=>{
  for(let i=0;i<shops.length;i++){
    const [cn,en,c]=shops[i]
    g.save();g.translate(0,i*256)
    g.fillStyle=c;g.fillRect(0,0,w,256)
    g.textAlign='center';g.textBaseline='middle'
    g.font='600 112px "Microsoft YaHei",sans-serif'
    g.shadowColor='#ffab4b';g.shadowBlur=14
    g.fillStyle='#fff6d7';g.fillText(cn,515,98)
    g.font='600 39px "Segoe UI",sans-serif'
    g.fillStyle='#ffdba5';g.fillText(en,512,196)
    g.restore()
  }
})
const logotype=texture(960,216,(g,w,h)=>{
  g.fillStyle='#1f3136';g.fillRect(0,0,w,h)
  g.textAlign='center';g.textBaseline='middle'
  g.font='bold 110px "Microsoft YaHei",sans-serif'
  g.fillStyle='#fff5cb';g.fillText('滨 江 中 心',480,108)
})

// Texture scale is in metres even when a building part is instanced.
export function masonry(id,scale){
  const m=new T.MeshStandardMaterial({map:maps[id],roughness:.84,
    normalMap:maps[id+'N']||null,normalScale:new T.Vector2(.72,.72)})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 planeN=abs(normalize(mat3(instanceMatrix)*normal));
      vec2 surf=planeN.y>.5?p.xz:planeN.x>.5?p.zy:p.xy;
      vMapUv=surf/${scale.toFixed(3)};
      #ifdef USE_NORMALMAP
        vNormalMapUv=vMapUv;
      #endif
    `)
  }
  m.customProgramCacheKey=()=>id+scale
  return m
}

// Glass is part of a 3D envelope. Inset mullions and ledges are geometric
// at street level, with procedural blind positions and lit rooms at all LODs.
function curtain(){
  const mat=new T.MeshStandardMaterial({roughness:.235,metalness:.62,
    envMapIntensity:.84,emissive:0xfff5e8,emissiveIntensity:0})
  mat.userData.day=.014
  mat.userData.dusk=.84
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 cells;varying float blockId;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec2 extent=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      cells=uv*max(vec2(1.),floor(extent/vec2(1.64,3.46)+.5));
      blockId=dot(instanceMatrix[3].xyz,vec3(.13,.001,.52));
    `)
    shader.fragmentShader=`
      varying vec2 cells;
      varying float blockId;
      float roomHash(vec2 id){
        vec3 v=fract(vec3(id.xyx)*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=floor(cells);
      vec2 p=fract(cells);
      vec2 fw=clamp(fwidth(cells)*.5,.002,.08);
      float r=roomHash(vec2(floor((cell.x+blockId)/2.),cell.y+blockId));
      float u=roomHash(cell+vec2(blockId,314.));
      float seam=smoothstep(.008-fw.x,.032+fw.x,min(p.x,1.-p.x));
      float span=smoothstep(.045-fw.y,.065+fw.y,p.y)*(1.-smoothstep(.86-fw.y,.91+fw.y,p.y));
      float sill=seam*span;
      float blind=smoothstep(.94-.55*r-fw.y,.95-.55*r+fw.y,p.y)*step(.34,u);
      float transom=1.-.27*(1.-smoothstep(.008,.021+fw.y,abs(p.y-.68)));
      float shade=.63+.47*r+.21*u+.24*p.y;
      diffuseColor.rgb=mix(vec3(.031,.042,.051),diffuseColor.rgb*shade*transom,sill);
      diffuseColor.rgb+=vec3(.115,.104,.083)*blind*sill;
      diffuseColor.rgb+=vec3(.043,.051,.045)*step(.96,p.y);
      diffuseColor.rgb*=.69+.31*smoothstep(.03,.38,p.y);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 tint=mix(vec3(1.,.54,.23),vec3(.64,.83,1.),step(.77,u));
      float ceiling=smoothstep(.5,.87,p.y);
      float emit=sill*step(.618,r)*step(.16,u)*(.24+.84*ceiling)*(.35+.52*u);
      totalEmissiveRadiance*=tint*emit*transom*(1.-blind*.42);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor+=.11*u+.32*(1.-sill);
    `)
  }
  return mat
}
export function batches(group,b){
  const {walls}=group.userData
  const plane=new T.PlaneGeometry(),box=new T.BoxGeometry()
  const wall=curtain();walls.push(wall)
  b.define('curtain',plane,wall,{cell:65,max:240})
  b.define('stone',box,masonry('stone',3.24),{cell:65,max:158})
  b.define('brick',box,masonry('brick',3.1),{cell:65,max:168})
  const tinted=new T.MeshStandardMaterial({color:0x334f57,transparent:true,opacity:.26,metalness:.66,
    roughness:.135,depthWrite:false,envMapIntensity:1.6})
  b.define('display',plane,tinted,{cell:46,max:75,receive:false})
  const glassRail=new T.MeshStandardMaterial({color:0x355261,roughness:.22,metalness:.51})
  b.define('rail',box,glassRail,{cell:65,max:146})
  for(let k=0;k<4;k++){
    const back=repeat('retail',.489,.48,.005+.5*(k%2),.01+(k<2?.5:0))
    const room=lam(0x372926,{map:back,emissiveMap:back,emissive:0xfff4eb,emissiveIntensity:.37})
    Object.assign(room.userData,{day:.39,dusk:1.62})
    walls.push(room)
    b.define('retail'+k,plane,room,{receive:false})
  }
  for(let j=0;j<8;j++){
    const sign=shopAtlas.clone()
    sign.userData.local=true
    sign.offset.set(.001,1-(j+1)/8+.002);sign.repeat.set(.998,.121)
    const face=lam(0xbac1be,{map:sign,emissiveMap:sign,emissive:0xffecd9})
    Object.assign(face.userData,{day:.32,dusk:1.55})
    walls.push(face)
    b.define('sign'+j,plane,face,{receive:false})
  }
  b.define('logo',plane,flat(0xffffff,{map:logotype}),{receive:false})
}

function shop(b,x,z,side,w,k,support,accent){
  const angle=-side*PI/2
  // A recessed window wall and a separate interior surface, so the shop
  // changes with the viewpoint. Columns and freestanding counters occlude it.
  b.add('retail'+(k%4),0xffffff,x+side*1.85,1.84,z,w-.03,3.41,1,angle,0,0,false)
  b.add('display',0xffffff,x+side*.11,1.76,z,w-.17,3.13,1,angle,0,0,false)
  b.box(0x4a4035,x+side*.93,.19,z,1.84,.18,w)
  b.box(0x958574,x+side*1.01,3.4,z,2.09,.14,w)
  b.box(accent,x,3.785,z,.43,.86,w)
  b.box(0x1b1c1b,x-side*.12,.255,z,.33,.21,w)
  const count=Math.max(3,Math.round(w/1.27))
  for(let j=0;j<=count;j++){
    const u=z+(j/count-.5)*w
    b.add('metal',0x342f2c,x,1.78,u,.13,3.04,.063)
    if(j===0){
      b.box(support,x+side*.82,2.04,u,2.54,4.08,.34)
      b.trim(0x332d29,x-side*.48,.455,u,.1,.66,.45)
    }
    if(j>0&&j<count){
      const dz=j===2?.11:j===3?-.11:0
      if(dz!==0)b.trim(0xe6c489,x-side*.12,1.29,u+dz,.04,.64,.035)
    }
  }
  b.trim(0x262b2a,x,2.56,z,.123,.055,w)
  for(let j=0;j<2;j++){
    const p=z+(j===0?1:-1)*w*.319
    b.trim(0x564736,x+side*.85,.618,p,.84,.74,w*.275)
    b.trim(0xbda080,x+side*.84,1.02,p,.9,.076,w*.30)
    b.trim(0x2d2624,x+side*.74,3.09,p,.029,.54,.023)
    b.add('light',0xffce86,x+side*.74,2.79,p,.28,.115,.29,0,0,0,false)
  }
  const canopy=k%3!==1,projection=canopy?1.29:.46
  b.box(0x392e29,x-side*(projection*.5),3.28,z,projection,.08,w-.08)
  if(canopy){
    b.add('metal',accent,x-side*.82,3.12,z,1.41,.095,w-.18,0,side*.215)
    b.box(accent,x-side*1.48,2.896,z,.113,.185,w-.18)
    for(let j=-1;j<=1;j++){
      b.trim(0x392c27,x-side*.77,3.24,z+j*w*.4,1.44,.042,.042,0,side*.51)
    }
  }
  b.add('light',0xffcf80,x-side*(projection*.68),canopy?3.016:3.19,z,.08,.044,w-.39,0,0,0,false)
  b.add('sign'+k,0xffffff,x-side*.243,3.777,z,Math.min(w-.16,4.24),.825,1,angle,0,0,false)
  if(k%2){
    const h=z-w*.5+.138
    b.trim(0x292929,x-side*.92,3.9,h,1.61,.067,.08)
    b.trim(0x342a20,x-side*1.32,3.35,h,.776,.834,.14)
    for(let j=0;j<3;j++)b.add('light',0xffdfa4,x-side*1.32,3.52-j*.19,h+.078,.41-j*.055,.057,.02,0,0,0,false)
  }
}

export function building(b,x,s,side,kind,fl,w,d,index,r){
  const accent=accents[kind],finish=stone[kind],glazing=glass[kind]
  const X=x+side*d*.5,z=-s,base=4.41,level=3.46,h=base+level*fl,H=base+level*fl*.5
  const brick=kind===0||kind===3,terraces=kind===4||kind===0
  const shell=brick?'brick':'stone'
  const slab=brick?0xbcb2a1:0xdfd9ce
  const wing=brick?0xfffaee:finish
  const front=x-side*.028
  b.box(0x655f57,X+side*.97,2.08,z,d-1.91,4.16,w)
  b.box(finish,X,H,z,d,level*fl,w)
  const bays=Math.round(w/7.6)
  for(let j=0;j<bays;j++){
    const zz=z+((j+.5)/bays-.5)*w
    shop(b,x,zz,side,w/bays,(index*3+j+(side>0?0:4))%8,finish,accent)
  }
  b.box(accent,X,4.23,z,d+.28,.25,w+.42)
  b.box(slab,X,4.46,z,d+.77,.22,w+.72)
  b.add('curtain',glazing,front,H,z,w-.14,h-base,1,-side*PI/2,0,0,false)
  for(const dir of [-1,1]){
    b.add('curtain',glazing,X,H,z+dir*(w*.5+.035),d-.08,h-base,1,dir===1?0:PI,0,0,false)
    b.add('curtain',0x35424c,X,2.17,z+dir*(w*.5+.036),d-.11,3.99,1,dir===1?0:PI,0,0,false)
    b.add(shell,wing,x+side*.08,H,z+dir*(w/2-.245),.74,h-base,.58)
    for(let j=0;j<=Math.round(d/4);j++){
      const u=x+side*j*d/Math.round(d/4)
      b.add(shell,wing,u,2.06,z+dir*(w/2+.125),.37,4.12,.37)
      if(brick||kind===1||kind===5)b.add(shell,wing,u,H,z+dir*(w/2+.065),brick?.74:.22,h-base,.36)
    }
    b.box(accent,X,3.64,z+dir*(w/2+.29),d+.52,.13,.88)
    b.box(0xa7a193,X,h+.48,z+dir*(w/2-.16),d,.67,.18)
  }
  const steps=Math.max(3,Math.round(w/(brick?3.44:kind===1?1.73:4.89)))
  for(let j=0;j<=steps;j++){
    const zz=z+(j/steps-.5)*(w-.53)
    b.add(shell,wing,x-side*.161,H,zz,brick?.49:.42,h-base,brick?.72:kind===1?.105:.25)
    if(kind===5||kind===1)b.box(accent,x-side*.38,H,zz,.115,h-base,.07)
  }
  for(let i=0;i<=fl;i++){
    const y=base+i*level
    b.box(i%3===0?slab:finish,X,y,z,d+.44,brick?.39:.156,w+.47)
    if(i===fl)continue
    if(terraces){
      for(let j=0;j<steps;j++){
        if((j+2*i)%3===0)continue
        const zz=z+((j+.5)/steps-.5)*(w-.55),len=(w-.55)/steps-.46
        b.add('stone',0xfff8ec,x-side*.812,y+.053,zz,1.615,.24,len)
        b.add('rail',0x374951,x-side*1.593,y+.562,zz,.083,.85,len-.06)
        b.add('metal',accent,x-side*1.59,y+1.04,zz,.08,.064,len)
        for(const dir of [-1,1]){
          b.trim(accent,x-side*.92,y+1.04,zz+dir*(len*.5-.043),1.34,.042,.079)
          b.trim(accent,x-side*1.59,y+.58,zz+dir*(len*.5-.047),.05,.96,.07)
        }
        if(r()<.29){
          b.trim(0x675343,x-side*1.29,y+1.08,zz,.42,.28,.91)
          for(let n=0;n<3;n++)b.add('bush0',0x9bb06d,x-side*1.30,y+1.22,zz+n*.28-.28,.39,.41,.36,r()*3)
        }
      }
    }else if(kind===2||kind===5){
      b.box(accent,X,y+.39,z,d+.34,.45,w+.23)
      b.box(slab,X,y+.68,z,d+.54,.18,w+.68)
      if(i%3===2)b.box(slab,X,y-.38,z,d+.61,.16,w+.62)
    }else if(brick)b.add('brick',0xf7ead7,x-side*.164,y+.413,z,.42,.72,w-.24)
  }
  // Parapets, maintenance core and rooftop chiller housings are visible
  // from the orbit and overhead cameras.
  b.box(finish,X,h+.14,z,d+.68,.46,w+.75)
  b.box(0x8a8a83,X,h+.39,z,d-.36,.16,w-.37)
  b.box(0xbbbab4,x,h+.65,z,.18,.54,w)
  b.box(0x9c9d99,X+side*2,h+1.61,z-w*.16,d*.33,2.49,w*.34)
  b.box(slab,X+side*2,h+2.87,z-w*.16,d*.34,.15,w*.35)
  for(let j=0;j<3;j++){
    const q=X-2.17+j*2.13
    b.box(0xacaeac,q,h+1.14,z+w*.221,1.89,1.39,2.48)
    b.add('pole',0x454444,q,h+1.871,z+w*.221,1.35,.09,1.35)
    for(let i=0;i<7;i++)b.trim(0x727577,q-.6+i*.2,h+1.934,z+w*.221,.062,.05,1.21)
  }
  if(kind===2&&side>0)b.add('logo',0xffffff,front-side*.64,h-.52,z+w*.21,6.93,1.56,1,-PI/2,0,0,false)
}

function arcade(b,plants,s,edge){
  // The far sidewalk continues into a pedestrian cut-through. There is real
  // clearance below the canopy for the entire length of a recorded crossing.
  b.box(0x99928a,edge-12.4,.046,-s,13.2,.172,23.7)
  for(const side of [-1,1]){
    const z=-s+side*6.88
    b.box(0x434243,edge-12.6,1.95,z,13.2,3.82,8.69)
    b.add('curtain',0x7c9b9b,edge-5.98,2.28,z,8.69,3.07,1,Math.PI/2,0,0,false)
    b.add('curtain',0x628189,edge-12.6,2.28,z-side*4.36,13.16,3.07,1,side>0?Math.PI:0,0,0,false)
    for(let i=0;i<6;i++){
      b.add('stone',0xe8e0d5,edge-5.92,2.11,z+side*(i-2.5)*1.70,.442,4.14,.139)
      b.add('stone',0xd4ccbe,edge-6.47-i*2.43,2.11,z-side*4.43,.197,4.14,.329)
      b.add('light',0xffe0a2,edge-6.47-i*2.43,3.845,-s+side*1.97,1.595,.085,.119)
    }
    for(let j=0;j<2;j++){
      const u=s+side*(3.36+6.16*j)
      b.add('stone',0xb8ad9a,edge-4.93,.412,-u,1.012,.62,2.633)
      for(let k=-1;k<=1;k++)plants.bush(edge-4.93,u+k*.766,.704,.947)
    }
  }
  b.box(0x525056,edge-12.6,3.997,-s,14.88,.289,22.89)
  b.box(0xb5a391,edge-12.6,10.29,-s,13.2,12.44,22.46)
  b.add('curtain',0x56747f,edge-5.961,10.29,-s,22.31,12.4,1,Math.PI/2,0,0,false)
  for(let j=0;j<5;j++)b.box(0xc1bdb1,edge-12.6,4.24+j*3.066,-s,14.66,.298,22.8)
  for(let j=-5;j<=5;j++)b.add('stone',0xb6aea4,edge-5.83,10.29,-s+j*2.153,.38,12.18,.165)
}
export function boulevard(group,b,plants,open,c,walk=null,variant=0,profile=null){
  batches(group,b)
  const r=rng(9352+variant)
  for(const side of [1,-1]){
    const edge=side>0?1.89:-14.33
    if(side<0&&walk!==null)arcade(b,plants,walk,edge)
    for(let i=0;i<10;i++){
      const s=i*25.6+12.8
      if(open(s,13.1)||(side<0&&walk!==null&&Math.abs(s-walk)<23.73))continue
      if(profile?.shore(side,s)||(profile?.old&&side>0&&Math.abs(s-c+35)<18))continue
      const grove=profile?.openLand(side,s)
      if(grove||(profile?!profile.tech&&r()<.11:i%6===5)){
        if(grove){
          b.box(0x637846,edge+side*34,.03,-s,49,.2,25.6)
          for(let j=0;j<13;j++)plants.tree(edge+side*(12+32*r()),s+(r()-.5)*20,.13,7+10*r())
        }
        const x=edge+side*13
        b.box(0x475234,x,.139,-s,14,.203,23.83)
        for(let j=0;j<9;j++)plants.tree(x+(r()-.5)*10.3,s+(r()-.5)*19.9,.236,6.94+r()*4.8)
        for(let j=0;j<39;j++)plants.bush(edge+side*(6.1+r()*1.16),s+r()*22-11,.241,.74+r()*.82)
      }else{
        const kind=profile?profile.old?(r()<.58?0:3):profile.tech?(r()<.52?1:5):Math.floor(6*r()):[0,4,1,3,2,5,4,0,5,2,3,1,2,0,3,1][side>0?i:15-i]
        const fl=profile?profile.height+Math.floor((r()-.28)*(profile.old?4:9)):[4,6,9,4,11,7][kind]+Math.floor(r()*3)
        const w=20.4+r()*4.22
        const x=edge+side*(5.92+r()*1.88)
        building(b,x,s,side,kind,fl,w,12.29+r()*5.47,profile?i+Math.floor(r()*8):i,r)
      }
    }
    for(let i=0;i<13;i++){
      const x=side*(32+31*r())-5,s=i*19.68+9.84
      if(c!==null&&Math.abs(s-c)<19.1)continue
      if(profile?.openLand(side,s)||profile?.old&&i%4!==0)continue
      tower(b,x,-s,(profile?.tech?45:26)+r()*55,13.1+r()*14,14+r()*8,i)
    }
  }
  if(c!==null)for(const side of [-1,1])for(const dir of [-1,1]){
    if(profile?.openLand(side,c-dir*24)||profile?.old)continue
    for(let j=0;j<3;j++){
      const x=-6.22+side*(26+24*j)
      tower(b,x,-c+dir*(22+j*4),14+23*r(),19.7,18,j+2)
      b.add('curtain',0x514b43,x,2.11,-c+dir*(12.93+j*4),19.56,4,1,dir>0?PI:0,0,0,false)
      b.box(0xa8a29b,x,4.21,-c+dir*(12.65+j*4),20,.21,1.08)
    }
  }
}

export function tower(b,x,z,h,w,d,index){
  const c=glass[index%6],rim=stone[index%6]
  b.box(c,x,h*.5,z,w,h,d)
  for(const dir of [-1,1]){
    b.add('curtain',c,x,h/2,z+dir*(d*.5+.05),w,h,1,dir===1?0:PI,0,0,false)
    b.add('curtain',c,x+dir*(w*.5+.05),h/2,z,d,h,1,dir*PI/2,0,0,false)
    b.box(rim,x+dir*(w/2-.24),h/2,z,.52,h,d+.34)
  }
  for(let i=0;i<h;i+=index%2===0?7.1:14.1)b.box(rim,x,i,z,w+.48,.48,d+.48)
  b.box(rim,x,h,z,w+.84,.79,d+.84)
  b.box(c,x,h+1.4,z,w*.78,2.8,d*.84)
  if(index%3===2){
    b.box(rim,x+w*.19,h+2.82,z,w*.39,5.98,d*.36)
    b.add('pole',0x707578,x+w*.21,h+6.39,z,.47,8,.47)
  }
}
export function skyline(){
  const g=new T.Group(),b=new Batch(g),r=rng(7712)
  const wall=curtain()
  wall.emissiveIntensity=.27
  b.define('curtain',new T.PlaneGeometry(),wall)
  for(let i=0;i<27;i++){
    const dir=i%2?1:-1
    const x=dir*(18+r()*168)-3,z=-277-r()*117
    tower(b,x<0?x-21:x,z,34+r()*85,11+r()*18,16+r()*16,i)
  }
  // A setback crown creates an identifiable skyline down the road.
  for(const side of [1,-1]){
    const x=side===1?27:-47,H=side===1?87:123
    tower(b,x,-261,H,23,21,1)
    for(let k=0;k<5;k++)b.box(0x69808a,x,H+2.8+k*2,-261,19-2.2*k,2.5,18-1.95*k)
    b.add('pole',0xc7c7bb,x,H+17,-261,.55,12,.55)
  }
  b.flush()
  return g
}
