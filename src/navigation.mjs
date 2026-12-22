import {at,toWorld,HALF,OFFSET} from '../engines/drive/sim/boulevard.mjs'

// The map is a display-only projection. Never send these coordinates or
// the remaining distance to the visual policy or to the steering loop.
const streets=new WeakMap()
function chart(l){
  if(streets.has(l))return streets.get(l)
  const points=[],metres=[0]
  for(let i=0;i<=l.end;i++){
    const p=at(l,i)
    if(i)metres.push(metres[i-1]+Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y))
    points.push(p)
  }
  for(let j=1;j<=32;j++)points.push(at(l,l.end+l.arc*j/32))
  const cross=(x,y)=>toWorld(l,l.end+HALF+x,l.shift+OFFSET+y)
  const arms=[-1,0,1].filter(t=>t!==l.turn).map(t=>
    [cross(0,0),cross(t?0:160,t*160)])
  const data={points,arms,metres}
  streets.set(l,data)
  return data
}

export function guidance({l,s},front){
  const {metres}=chart(l)
  const u=Math.max(0,Math.min(l.end,s)),i=Math.min(Math.floor(u),l.end-1)
  const travelled=metres[i]+(metres[i+1]-metres[i])*(u-i)
  const remaining=Math.max(0,metres[l.end]-travelled-front)
  return {index:l.i,dir:l.turn,metres:Math.ceil(remaining),inside:remaining===0}
}

const title=dir=>dir===1?'左转':dir===-1?'右转':'直行'
const paths=['M4 20v-7a5 5 0 0 1 5-5h11m-5-5 5 5-5 5',
  'M12 21V3m-6 6 6-6 6 6','M20 20v-7a5 5 0 0 0-5-5H4m5-5-5 5 5 5']
export function navigation(){
  const panel=document.createElement('div')
  panel.id='navigation'
  panel.setAttribute('role','group')
  panel.setAttribute('aria-label','行车导航')
  panel.innerHTML='<canvas width="360" height="288" aria-hidden="true"></canvas>'+
    '<div><strong></strong><span><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><b></b></span></div>'
  document.getElementById('hud').append(panel)
  const primary=panel.querySelector('strong'),label=panel.querySelector('b')
  const arrow=panel.querySelector('path'),g=panel.querySelector('canvas').getContext('2d')
  g.scale(3,3)
  g.lineCap=g.lineJoin='round'
  const pointer=new Path2D('M0 -12 L8 8 Q8 9 7 9 L0 6 L-7 9 Q-8 9 -8 8 Z')
  let last='',previous=-Infinity,segment=null
  return (frame,loc,nav)=>{
    const {l,s}=loc,{e,k,segments}=frame
    if(l===segment&&k-previous>=0&&k-previous<4)return
    previous=k;segment=l
    const next=segments.at(-1)
    const hint=nav.inside?next.turn:nav.dir
    const text=nav.inside?title(nav.dir)+'中':String(nav.metres)
    const caption=(nav.inside?'随后':'路口')+title(hint)
    if(text+caption!==last){
      last=text+caption
      primary.textContent=text
      panel.classList.toggle('turning',nav.inside)
      label.textContent=caption
      arrow.setAttribute('d',paths[hint+1])
    }

    // Heading-up around the actual bend. Increase the scale as the vehicle
    // approaches the intersection so that the turn remains readable.
    const yaw=at(l,s).psi
    const scale=Math.min(1.5,55/(nav.metres+20))
    const cos=Math.cos(yaw)*scale,sin=Math.sin(yaw)*scale
    const project=p=>[56+(p.x-e.x)*sin-(p.y-e.y)*cos,72-(p.x-e.x)*cos-(p.y-e.y)*sin]
    const line=(points,path)=>{
      path.moveTo(...project(points[0]))
      for(let i=1;i<points.length;i++)path.lineTo(...project(points[i]))
    }
    g.clearRect(0,0,120,96)
    const route=new Path2D(),roads=new Path2D()
    for(const leg of segments){
      const {points,arms}=chart(leg)
      for(const arm of arms)line(arm,roads)
      line(points,route)
      // The straight and crossing arms meet at the centre of the junction.
      const centre=toWorld(leg,leg.end+HALF,leg.shift+OFFSET)
      line([points[leg.end],centre,points.at(-1)],roads)
    }
    const stroke=(path,width,color)=>{
      g.strokeStyle=color;g.lineWidth=width;g.stroke(path)
    }
    stroke(roads,12,'#98afbb38');stroke(route,12,'#98afbb38')
    stroke(route,7,'#1c2b34')
    stroke(route,4.7,'#ffcd7e')
    g.save()
    g.translate(56,72);g.rotate(yaw-e.psi)
    g.fillStyle='#ffcf8530'
    g.beginPath();g.arc(0,0,15,0,2*Math.PI);g.fill()
    stroke(pointer,3.8,'#17242c')
    g.fillStyle='#fffef9';g.fill(pointer)
    g.restore()
  }
}
