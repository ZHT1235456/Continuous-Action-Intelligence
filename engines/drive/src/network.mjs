import * as T from 'three'
import {flat,lam,block,metal,texture,sticker,Batch} from './art.mjs'
import {maps} from './maps.mjs'
import {blockNoise,roadShader,river} from './road.mjs'
import {batches,building,tower} from './architecture.mjs'
import {plantings} from './vegetation.mjs'
import {streetDetail,lamp,flowerbed,furniture} from './city.mjs'
import {clockTower,observationWheel,skywalk} from './districts.mjs'
import {installLights} from './signals.mjs'
import {retire} from './avenue.mjs'
import {lane,corner,phase,toWorld,QUARTER} from '../sim/boulevard.mjs'
import {rng} from '../sim/math.mjs'

const directions=new Map()
function board(turn){
  if(!directions.has(turn))directions.set(turn,texture(512,512,(g,w,h)=>{
    g.fillStyle='#f4f6ee';g.fillRect(0,0,w,h)
    g.fillStyle='#0654b5';g.fillRect(11,11,490,490)
    g.fillStyle='#fff'
    g.translate(256,256)
    if(turn<0)g.scale(-1,1)
    const arrow=turn?[[68,180],[68,-85],[-52,-85],[-52,-180],[-206,-44],[-52,92],[-52,2],[-17,2],[-17,180]]:
      [[-44,189],[44,189],[44,-32],[134,-32],[0,-198],[-134,-32],[-44,-32]]
    g.beginPath()
    for(const [x,y] of arrow)g.lineTo(x,y)
    g.closePath();g.fill()
  }))
  return directions.get(turn)
}
function indication(group,l){
  const pole=new T.Group()
  group.add(pole)
  pole.position.x=-l.shift
  const z=-l.end-30.5
  pole.userData.protectedLeft=l.turn>0
  installLights(pole,l.end+15,l.i,phase)
  const frame=metal(0x485259)
  for(const x of [-1.16,-2.44])block(pole,frame,x,7.2,z,.087,2.1,.08)
  block(pole,frame,-1.8,7.79,z,2.5,2.5,.14,.058)
  sticker(pole,flat(0xffffff,{map:board(l.turn)}),-1.8,7.79,z+.075,2.44,2.44)
  group.userData.tick=pole.userData.tick
}

// All ribbon vertices, including the backs of the kerbs, are evaluated
// at the same local normal. This keeps both lanes 3.6 m wide on the bends.
function ribbons(parent,road,surface){
  const paths=new Map()
  const tar=new T.MeshStandardMaterial({map:maps.tarmac,normalMap:maps.tarmacN,
    normalScale:new T.Vector2(.55,.55),roughnessMap:maps.tarmacR,roughness:1})
  roadShader(tar,surface)
  const materials={
    road:tar,white:lam(0xf1f2e6),yellow:flat(0xffb125),edge:flat(0xffbd2f),
    pavement:new T.MeshStandardMaterial({map:maps.pavement,normalMap:maps.pavementN,roughness:.86}),
    kerb:lam(0xa4a9ac),stone:lam(0x828483),soil:lam(0x62754a),tactile:lam(0xc29653)}
  function strip(kind,frame,start,end,a,b,h=.014,H=h,step=1.15){
    const buf=paths.get(kind)??{v:[],ix:[],uv:[]}
    paths.set(kind,buf)
    const n=Math.max(1,Math.ceil((end-start)/step))
    for(let k=0;k<=n;k++){
      const s=start+(end-start)*k/n
      const at=buf.v.length/3
      for(const d of [a,b]){
        const p=frame(s,d)
        buf.v.push(-p.y,buf.v.length%6===0?h:H,-p.x)
        buf.uv.push(-p.y/4.51,-p.x/4.51)
      }
      if(k<n)buf.ix.push(at,at+2,at+1,at+1,at+2,at+3)
    }
  }
  function finish(){
    for(const [kind,{v,ix,uv}] of paths){
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setIndex(ix);geo.computeVertexNormals()
      const mat=materials[kind]
      mat.side=T.DoubleSide
      const mesh=new T.Mesh(geo,mat)
      mesh.receiveShadow=kind!=='edge'&&kind!=='yellow'
      ;(kind==='road'?road:parent).add(mesh)
    }
  }
  return {strip,finish}
}

function paint(group,b,l,road,surface,plants){
  const {strip,finish}=ribbons(group,road,surface)
  const line=(x,y)=>({x,y})
  const main=(s,d)=>lane(l,s,d)
  const start=l.i?0:-70
  const end=l.end,c=end+15,cy=l.shift+5.4
  const floor=(f,a,z)=>{
    strip('road',f,a,z,-1.85,12.65,0)
    for(const e of [-1.8,12.6]){
      const sign=e<0?-1:1
      strip('stone',f,a,z,e,e+sign*.025,.004,.161)
      strip('kerb',f,a,z,e,e+sign*.27,.161)
      strip('pavement',f,a,z,e+sign*.27,e+sign*9.4,.149)
      strip('tactile',f,a,z,e+sign*2.84,e+sign*3.12,.155)
      strip('edge',f,a,z,e-sign*.26,e-sign*.065)
    }
    for(const d of [5.17,5.47])strip('yellow',f,a,z,d,d+.16)
    for(let x=a+.72;x<z-2;x+=6.1)for(const d of [1.8,9])
      strip('white',f,x,Math.min(x+3.1,z),d-.078,d+.078)
  }
  floor(main,start,end)
  strip('road',line,end,end+30,cy-15,cy+15,0)
  // The other arms are genuine cross streets. Only the selected continuation
  // is streamed beyond the junction. The remaining exits end outside the view.
  for(const t of [0,1,-1]){
    if(t===l.turn)continue
    const base={x:c+(t?5.4*t:15),y:cy+(t?15*t:-5.4),psi:t*QUARTER}
    const f=(s,d)=>toWorld(base,s,d)
    floor(f,0,154)
    const random=rng(1351+l.i*1531+t*99)
    const add=b.add.bind(b)
    b.add=(shape,col,x,h,z,w,H,d,yaw=0,...rest)=>{
      const p=f(-z,-x)
      add(shape,col,-p.y,h,-p.x,w,H,d,yaw+base.psi,...rest)
    }
    for(const side of [-1,1]){
      const edge=side>0?1.8:-12.6
      for(let k=0;k<10;k++){
        const s=6+12.2*k
        if(k<5)flowerbed(b,plants,edge+side*1.38,s,random,k)
        else plants.tree(edge+side*1.42,s,.16,6+random()*3)
        if(k%2===0)lamp(group,b,edge,s+5.7,side)
      }
      for(let i=0;i<5;i++){
        const s=18+27*i,x=edge+side*(8.5+random()*2)
        if(i<2)building(b,x,s,side,(i+3+side+l.i)%6,4+Math.floor(random()*5),19.8,13.2,i,random)
        else tower(b,x+side*9,-s,16+random()*33,18,20,i+2)
      }
    }
    tower(b,-5.4,-165,26,34,20,1)
    b.add=add
  }
  // Curved concrete corners leave space for the swept path of a right turn.
  for(const a of [-1,1])for(const d of [-1,1]){
    const outside=(s,r)=>({x:c+a*(15-r*Math.cos(s)),y:cy+d*(15-r*Math.sin(s))})
    strip('pavement',outside,0,QUARTER,0,7.55,.149,.149,.053)
    strip('kerb',outside,0,QUARTER,7.55,7.8,.161,.161,.053)
    strip('stone',outside,0,QUARTER,7.8,7.81,.161,.003,.053)
    b.add('pole',0x485259,-cy-d*9.26,.53,-c-a*9.26,.14,.79,.14)
  }
  for(const k of [-1,1]){
    for(let j=0;j<16;j++){
      const d=-7.07+.91*j
      strip('white',line,c+k*12.26-1.13,c+k*12.26+1.13,cy+d,cy+d+.49,.024)
      strip('white',line,c+d,c+d+.49,cy+k*12.26-1.13,cy+k*12.26+1.13,.024)
    }
    const bar=c+16.65*k
    strip('white',line,bar-.16,bar+.16,cy+(k<0?-7:0),cy+(k<0?0:7),.026)
    strip('white',line,c+(k<0?0:-7),c+(k<0?7:0),cy+k*16.65-.16,cy+k*16.65+.16,.026)
  }
  const arc=(s,d)=>corner(l,s/l.arc,d)
  for(let t=4;t<l.arc-4;t+=3.1)for(const offset of [-1.6,1.8,5.15])
    strip('white',arc,t,t+1.52,offset-.068,offset+.068,.018,.018,.45)
  finish()
}

function scenery(group,b,l,plants){
  const r=rng(986+l.i*63),kind=l.i%6
  const quay=kind===1||kind===3,park=kind===5
  // Transform whole plots and their small fittings together, keeping
  // facades straight even along a curved sidewalk.
  const baseAdd=b.add.bind(b)
  function plot(s,place){
    const p=lane(l,s),c=Math.cos(p.psi),v=Math.sin(p.psi)
    b.add=(shape,col,x,h,z,w,H,d,ry=0,...rest)=>{
      const dx=-z-s
      baseAdd(shape,col,x*c-p.y-dx*v,h,-p.x-dx*c-x*v,w,H,d,ry+p.psi,...rest)
    }
    try{place()}finally{b.add=baseAdd}
  }
  b.box(0x708054,-4,-.43,-l.end*.49,172,.48,l.end+22,0,0,0,false)
  if(quay){
    const w=kind===1?1:-1
    river(group,57*w-l.shift,l.end*.5,132,l.end-.4)
    if(kind===1)plot(l.end-43,()=>observationWheel(b,l.end-43,20))
  }
  for(const side of [-1,1]){
    const edge=side>0?1.8:-12.6
    const water=quay&&side===(kind===1?1:-1)
    for(let j=0,s=5;s<l.end-3;j++,s+=9.31){
      plot(s,()=>{
        if(!water||j%4===1)flowerbed(b,plants,edge+side*1.32,s,r,j)
        if(j%3===0)lamp(group,b,edge,s+3.31,side)
        if(j%4===2)furniture(b,edge+side*1.24,s+3.58,side)
        if(water){
          for(let k=0;k<5;k++)b.add('pole',0x394b55,edge+side*4.6,.661,-s+4.4-k*1.87,.112,1.07,.112)
          for(const y of [.42,.79,1.19])b.box(0x586365,edge+side*4.6,y,-s,.109,.083,9.55)
        }
      })
    }
    if(water)continue
    for(let i=0,s=16;s<l.end-12;s+=25.6,i++){
      if(kind===2&&i===3&&side>0){plot(s,()=>clockTower(b,14,s));continue}
      if(park){
        plot(s,()=>{
          for(let k=0;k<14;k++)plants.tree(edge+side*(6+r()*30),s-11+r()*22,.04,7+r()*9)
        })
        continue
      }
      const style=kind===2?(i%2?0:3):Math.floor(6*r())
      const floors=kind===2?3+Math.floor(r()*3):5+Math.floor(r()*9)
      plot(s,()=>building(b,edge+side*(7.8+r()),s,side,style,floors,18.45+r()*2.6,13.3,i+kind,r))
      tower(b,edge+side*(37+r()*15),-s,28+r()*52,17,20,i)
    }
  }
  if(!quay&&kind!==2&&!park)plot(l.end-46,()=>skywalk(b,l.end-46,12.4))
  if(kind===3){
    for(const side of [-1,1]){
      const x=side>0?4.8:-15.6
      const s=l.end-46
      plot(s,()=>{
        b.box(0xe4ded0,x,15,-s,1.45,30,2)
        for(let j=1;j<=6;j++)for(const k of [-1,1]){
          const ds=j*5.1*k,h=j*3.4+8
          b.box(0xc9d1cc,x,h*.5,-s-ds*.5,.15,Math.hypot(h,ds),.15,0,0,Math.atan2(ds,h))
        }
      })
    }
    plot(l.end-46,()=>b.box(0xe2e0d8,-5.4,25,46-l.end,20.5,1.42,1.5))
  }
}

export function network(){
  const group=new T.Group(),road=new T.Group(),live=new Map()
  group.add(road)
  const surface={seconds:{value:0},evening:{value:0},intensity:{value:0},crossing:{value:-1e8},
    weather:{value:blockNoise},reflection:{value:null},mirrorMatrix:{value:new T.Matrix4()}}
  const walls=[],gantries=[]
  function create(l){
    const tile=new T.Group(),paving=new T.Group(),b=new Batch(tile)
    Object.assign(tile.userData,{walls:[],lamps:[],gantries:[],road:paving,surface})
    batches(tile,b)
    const plants=plantings(b,{seed:l.i*983,old:l.i%6===2,park:l.i%6===5})
    paint(tile,b,l,paving,surface,plants)
    scenery(tile,b,l,plants)
    indication(tile,l)
    b.flush()
    for(const m of tile.userData.walls)m.emissiveIntensity=m.userData.day??0
    group.add(tile);road.add(paving)
    for(const child of [tile,paving]){
      child.position.set(-l.y,0,-l.x);child.rotation.y=l.psi
      child.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false})
    }
    return {tile,road:paving,l}
  }
  const detail=position=>{
    for(const {l,tile,road} of live.values()){
      const s=position-l.station
      tile.visible=road.visible=s> -275&&s<l.end+l.arc+82
      if(tile.visible)streetDetail(tile,s)
    }
  }
  group.userData={road,surface,walls,gantries,lamps:[],detail,place(frame,t){
    const {segments,station}=frame
    for(const [i,cell] of live)if(!segments.includes(cell.l)){
      retire(cell);live.delete(i)
    }
    surface.seconds.value=t
    for(const l of segments){
      if(!live.has(l.i))live.set(l.i,create(l))
      live.get(l.i).tile.userData.tick(t)
    }
    group.userData.anchor=s=>{
      const l=segments.find(a=>a.station+a.end+a.arc>s)??segments.at(-1)
      const u=s-l.station
      const p=u<=l.end?lane(l,u,1.5):corner(l,(u-l.end)/l.arc,1.5)
      return toWorld(l,p.x,p.y)
    }
    detail(station)
  }}
  return group
}
