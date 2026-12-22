import * as T from 'three'
import {texture,lam,flat,aoTex} from './art.mjs'
import {maps} from './maps.mjs'
import {rng} from '../sim/math.mjs'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const polar=(a,r,h=0)=>V(Math.cos(a)*r,h,Math.sin(a)*r)
const shades=[0xeef7bc,0xc5dcb8,0xb0cda1,0xf2df93,0xc2d8b4,0xffd283]

// Four different sprays. Each leaf is a cropped sample from the botanic
// atlas with its own size, angle and petiole attachment.
function sprayAtlas(){
  const random=rng(3451)
  const leaves=[
    [719,168,134,133,1,.90,.68],[558,151,146,103,-1,.74,-.48],
    [580,294,124,91,-1,.74,-.39],[719,355,152,94,1,.78,.26],
    [573,432,135,92,-1,.55,-.08],[728,491,127,90,1,.7,.14]
  ]
  return texture(1024,1024,(g,w,h)=>{
    const leaf=(x,y,a,len,small)=>{
      g.save();g.translate(x,y);g.rotate(a)
      if(small){
        const k=Math.floor(random()*3)
        const src=[[226,649,119,286],[378,715,120,217],[546,688,115,220]][k]
        g.rotate(Math.PI/2)
        g.drawImage(maps.shrub.image,...src,-len*.28,-len,len*.56,len)
      }else{
        const [u,v,du,dv,dir,pivot,correction]=leaves[Math.floor(random()*6)]
        const width=len*(.63+random()*.26)
        g.rotate(correction);g.scale(dir,1)
        g.drawImage(maps.foliage.image,u,v,du,dv,0,-width*pivot,len,width)
      }
      g.restore()
    }
    function twig(x,y,d,l,n,small){
      const x1=x+Math.cos(d)*l,y1=y+Math.sin(d)*l
      g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=small?'#807543':'#594e29';g.lineWidth=2.7;g.stroke()
      const size=small?45:54
      for(let j=0;j<n;j++){
        const t=.08+.88*(j+random()*.4)/n
        const angle=d+(j%2===0?1:-1)*(.63+.83*random())
        leaf(x*(1-t)+x1*t,y*(1-t)+y1*t,angle,size*(.67+.58*random()),small)
      }
      leaf(x1,y1,d+.5*random()-.25,size*.9,small)
    }
    for(let k=0;k<4;k++){
      const small=k>=2
      g.save();g.translate(k%2*512,Math.floor(k/2)*512)
      g.beginPath();g.rect(4,5,504,502);g.clip()
      g.translate(256,501)
      g.lineCap='round'
      const angle=random()*.18-.09
      g.rotate(angle)
      for(let j=0;j<6;j++){
        g.beginPath();g.moveTo(0,-j*65);g.lineTo(0,-(j+1)*65)
        g.strokeStyle='#675935';g.lineWidth=7-j;g.stroke()
        const side=j%2?1:-1
        const l=(j>=4?134:170)+random()*23
        twig(0,-j*57-52,-Math.PI*.5+side*(.64+random()*.63),l,10,small)
        twig(0,-j*50-33,-Math.PI*.5-side*(.75+random()*.53),l*.89,8,small)
      }
      twig(0,-285,-Math.PI/2,145,9,small)
      g.restore()
    }
  })
}

function buffers(){
  const p=[],n=[],uv=[],colors=[],idx=[]
  function vertex(v,normal,u,t,c){
    p.push(v.x,v.y,v.z);n.push(normal.x,normal.y,normal.z);uv.push(u,t)
    colors.push(c.r,c.g,c.b)
    return p.length/3-1
  }
  function quad(a,b,c,d){idx.push(a,b,d,b,c,d)}
  function geometry(){
    const geo=new T.BufferGeometry()
    for(const [name,array,size] of [['position',p,3],['normal',n,3],['uv',uv,2],['color',colors,3]])
      geo.setAttribute(name,new T.Float32BufferAttribute(array,size))
    geo.setIndex(idx)
    return geo
  }
  return {vertex,quad,geometry}
}

// Tapered, bent, textured bark. Parallel transport a radial axis at bends
// to keep longitudinal grain and surface normals continuous.
function limb(buf,points,radii,sides){
  let axis=V(1,0,0),height=0
  for(let k=0;k<points.length;k++){
    const p=points[k]
    if(k>0)height+=p.distanceTo(points[k-1])
    const tangent=points[Math.min(k+1,points.length-1)].clone().sub(points[Math.max(0,k-1)]).normalize()
    const b=tangent.clone().cross(axis).normalize()
    axis=b.clone().cross(tangent).normalize()
    for(let j=0;j<=sides;j++){
      const a=j*Math.PI*2/sides
      const dir=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a))
      const v=p.clone().addScaledVector(dir,radii[k]*(1+.06*Math.cos(a*5)))
      const col=new T.Color().setScalar(k===0?.61:1.23)
      const q=buf.vertex(v,dir,j/sides,height*.46,col)
      if(k&&j)buf.quad(q-sides-2,q-sides-1,q,q-1)
    }
  }
}

// A bent, non-billboard leaf spray with a normal field interpolated from
// the volume of the crown. Clumps are fixed in 3D in both camera views.
function spray(buf,base,axis,side,length,width,tint,cell,far=false){
  const normal=side.clone().cross(axis).normalize()
  const up=axis.clone().normalize()
  side=up.clone().cross(normal).normalize()
  const steps=far?1:2
  for(let v=0;v<=steps;v++)for(let u=0;u<=steps;u++){
    const a=u/steps-.5,t=v/steps
    const p=base.clone().addScaledVector(up,t*length).addScaledVector(side,a*width)
    p.addScaledVector(normal,(.1-.5*a*a)*width)
    p.y-=.13*t*t*length
    const light=up.clone().addScaledVector(side,a).add(V(0,.71,0)).normalize()
    const col=tint.clone().multiplyScalar(.54+.7*t)
    const q=buf.vertex(p,light,.5*(cell%2+.007+u/steps*.986),.5*(1-Math.floor(cell/2)+.007+.986*t),col)
    if(v&&u)buf.quad(q-steps-2,q-steps-1,q,q-1)
  }
}
function treeModel(species,far){
  const r=rng(137+species*9137)
  const bark=buffers(),leaves=buffers()
  const joint=V(.015,2.47,.04)
  limb(bark,[V(),V(.03,.28),V(.045,1.74,.05),joint,V(-.02,3.45,.1)],[.238,.164,.143,.142,.085],far?5:11)
  for(let i=0;i<8;i++){
    const a=i*2.4+r()*.48
    const center=joint.clone().add(V(0,.125*i,0))
    const span=(i<5?1.8:1.06)*(.75+.51*r())
    const elbow=center.clone().add(polar(a,span*.41,.66+.52*r()))
    const fork=elbow.clone().add(polar(a-.26,span*.44,.38+.45*r()+.15*i))
    limb(bark,[center,elbow,fork],[.104-i*.005,.067,.038],far?4:7)
    for(let j=0;j<4;j++){
      const yaw=a+(j-1.5)*.89+r()*.34
      const bend=fork.clone().add(polar(yaw,.36+.36*r(),.18+.53*r()))
      const end=bend.clone().add(polar(yaw+.3,.26,.14+.44*r()))
      if(!far)limb(bark,[fork,bend,end],[.042,.029,.011],5)
      const n=9
      for(let k=0;k<n;k++){
        const angle=yaw+2.39996*k+r()*.35
        const base=end.clone().lerp(fork,r()*.72)
        const height=.08+r()*1.33-(k%3===2?.68:0)
        const axis=polar(angle,.46+.65*r(),height).normalize()
        const side=polar(angle+1.57,.91,(r()-.5)*1.61)
        const lit=.65+.28*(base.y-3.3)+.7*r()
        const col=new T.Color(shades[Math.floor(r()*shades.length)]).multiplyScalar(lit)
        const len=(far?1.43:1.12)*(.66+.56*r())
        if(far&&k%2===1)continue
        spray(leaves,base,axis,side,len,len*(.91+.27*r()),col,species*2+k%2,far)
      }
    }
  }
  return [bark.geometry(),leaves.geometry()]
}
function bushModel(far){
  const r=rng(1784)
  const leaves=buffers()
  for(let j=0;j<(far?9:31);j++){
    const angle=2.399963*j
    const base=polar(angle,.23*r(),.006)
    const axis=polar(angle,.71*r(),.24+.83*r())
    const side=polar(angle+1.57,1,r()-.5)
    const len=(far?.88:.73)*(.8+.28*r())
    const tint=new T.Color(0xc2dc95).multiplyScalar(.63+.9*r())
    spray(leaves,base,axis,side,len,len*(.62+.58*r()),tint,r()<.5?2:3,far)
  }
  return leaves.geometry()
}
function tuftModel(){
  const grass=buffers(),r=rng(785)
  for(let j=0;j<61;j++){
    const angle=j*2.399961
    const base=polar(angle,r()*.15,0),out=polar(angle,.12+r()*.19)
    const side=polar(angle+1.57,.012+r()*.012)
    const h=.24+.29*r(),normal=polar(angle,.42,.82).normalize()
    for(let i=0;i<3;i++)for(const sign of [-1,1]){
      const p=base.clone().addScaledVector(out,i*i*.25).addScaledVector(side,sign*(1-i*.48))
      p.y=h*i*(.72-.12*i)
      const q=grass.vertex(p,normal,0,0,new T.Color([0x233121,0x576031,0xa2ae55][i]))
      if(i&&sign===1)grass.quad(q-3,q-2,q,q-1)
    }
  }
  return grass.geometry()
}

let templates
function makeTemplates(){
  const sprays=sprayAtlas()
  const bark=lam(0xffefdd,{map:maps.bark,vertexColors:true})
  const leaf=lam(0xffffff,{map:sprays,side:T.DoubleSide,vertexColors:true,alphaTest:.27,alphaToCoverage:true})
  leaf.onBeforeCompile=shader=>{
    // The leaf's two faces share an outward canopy normal. Diffuse back
    // lighting is a low-cost approximation to thin-sheet transmission.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=gl_FrontFacing?normal:-normal;
    `).replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.15,.119,.078);
      #include <opaque_fragment>
    `)
  }
  const grass=lam(0xffffff,{side:T.DoubleSide,vertexColors:true})
  const shadow=flat(0x160f09,{map:aoTex,transparent:true,depthWrite:false,opacity:.77})
  const defs=[]
  for(const f of [0,1]){
    const range=f?{cell:32,min:53,max:175}:{cell:32,max:53}
    const [trunk,crown]=treeModel(0,f)
    const [trunk2,crown2]=treeModel(1,f)
    for(const [id,geo,mat] of [['oak',trunk,bark],['canopy',crown,leaf],['ash',trunk2,bark],
      ['sprays',crown2,leaf],['bush',bushModel(f),leaf]])defs.push([id+f,geo,mat,range])
  }
  defs.push(['tuft',tuftModel(),grass,{cell:30,max:45}],['occlusion',new T.PlaneGeometry(),shadow,{cell:65,max:110,receive:false}])
  for(const [,geometry,mat] of defs){
    geometry.userData.shared=true
    mat.userData.shared=true
  }
  return defs
}
export function plantings(b,profile){
  if(!templates)templates=makeTemplates()
  for(const def of templates)b.define(...def)
  const r=rng(470330+(profile?.seed??0))
  function tree(x,s,y,h,scale=1,species=r()<.72?0:1){
    const yaw=6.28*r()
    const size=h/7.83,wide=size*scale
    const color=new T.Color(profile?.old?(species?0xffac3c:0xf87629):profile?.park?0x90ce84:species?0x9eb6a1:0xb1b894).multiplyScalar(species?.82+r()*.42:.817+r()*.65)
    for(const f of [0,1]){
      b.add((species?'ash':'oak')+f,0xffffff,x,y,-s,wide,size,wide,yaw)
      b.add((species?'sprays':'canopy')+f,color,x,y,-s,wide,size,wide,yaw)
    }
    b.add('occlusion',0xffffff,x,y+.008,-s,wide*3,wide*3,1,0,0,-Math.PI/2,false)
  }
  function bush(x,s,y,h,stretch=1,warm=false){
    const angle=stretch===1?r()*6.28:0
    const col=new T.Color(warm?0xf79957:r()>.56?0x93a657:0x779260).multiplyScalar(.79+.42*r())
    for(const f of [0,1])b.add('bush'+f,col,x,y,-s,h,h,h*stretch,angle)
    b.add('occlusion',0xffffff,x,y+.007,-s,1.65*h,1.69*h*stretch,1,0,0,-Math.PI/2,false)
  }
  function tuft(x,s,y,h){
    b.add('tuft',r()>.35?0xf7e7ba:0xd9fba2,x,y,-s,h,h,h,r()*6,0,0,false)
  }
  return {tree,bush,tuft}
}
