import * as T from 'three'
import {texture,sticker,flat,block} from './art.mjs'

// Lighting is a view transform. No solver, prediction or sensor reads the scene.
const glow=texture(128,128,(g,w,h)=>{
  const grad=g.createRadialGradient(64,64,0,64,64,64)
  for(const [t,v] of [[0,1],[.075,.72],[.2,.29],[.44,.11],[.70,.041],[1,0]])
    grad.addColorStop(t,'rgba(255,255,255,'+v+')')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
})
const ellipse=texture(128,128,(g,w,h)=>{
  const film=g.createRadialGradient(64,64,0,64,64,64)
  for(const [t,v] of [[0,1],[.33,.76],[.71,.23],[1,0]])film.addColorStop(t,'rgba(255,255,255,'+v+')')
  g.fillStyle=film;g.fillRect(0,0,w,h)
})
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false}
function halo(parent,col,x,y,z,r,opacity) {
  const sprite=new T.Sprite(new T.SpriteMaterial({...additive,color:col,opacity,map:glow}))
  parent.add(sprite);sprite.scale.setScalar(r);sprite.position.set(x,y,z)
  return sprite
}
function pool(parent,color,x,z,w,d,alpha) {
  const m=sticker(parent,flat(color,{...additive,map:ellipse,opacity:alpha}),x,.034,z,w,d,-Math.PI/2)
  m.renderOrder=-1
  return m
}
export function lighting(scene,ego,van,cars,opposing) {
  const lights=new T.Group()
  scene.add(lights)
  const lamps=Array.from({length:26},()=>{
    const lamp=new T.Group()
    lights.add(lamp)
    block(lamp,flat(0xfff6d5),0,7.044,0,.59,.032,.232,0,false)
    halo(lamp,0xffc67d,0,6.904,0,3.9,.97)
    pool(lamp,0xffc172,0,0,12,17,.23)
    return lamp
  })
  const mobile=[]
  for(const car of [ego,van,...cars,...opposing]){
    const group=new T.Group()
    mobile.push(group);car.add(group)
    const truck=car===van
    for(const d of [-1,1]){
      halo(group,0xbeebff,d*(truck?.69:.60),truck?.75:.679,truck?-2.87:-2.32,1.17,.64)
      if(!opposing.includes(car))halo(group,0xff1c35,d*.712,truck?.63:.887,truck?2.85:2.272,.98,.73)
    }
    pool(group,0xc4edff,0,-6.55,5.2,10.3,car===ego?.20:.135)
    if(!opposing.includes(car))pool(group,0xff254a,0,2.58,2.55,2.22,.086)
  }
  const signal=new T.Group()
  ego.add(signal)
  block(signal,flat(0xffad1c),-.638,.865,2.231,.197,.024,.019,.008,false)
  halo(signal,0xffb52b,-.636,.864,2.274,.98,.74)
  return {
    update(f){signal.visible=!!f.signal&&f.k%76<38;signal.scale.x=f.signal<0?-1:1},
    adjust(street,dusk) {
      lights.visible=dusk
      for(const m of mobile)m.visible=dusk
      if(!street)return
      for(const mat of street.userData.walls)mat.emissiveIntensity=dusk?(mat.userData.dusk??.86):(mat.userData.day??0)
      lamps.forEach((l,i)=>{
        const pos=street.userData.lamps[i]
        l.visible=!!pos
        if(pos)l.position.set(pos[0],0,-pos[1])
      })
    }
  }
}
