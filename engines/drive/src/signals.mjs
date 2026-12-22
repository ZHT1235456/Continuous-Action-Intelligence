import * as T from 'three'
import {block,consolidate,flat,lam,mesh,metal,post,sticker,texture} from './art.mjs'
import {ARM,lights} from '../sim/route.mjs'

const corona=texture(96,96,g=>{
  const fade=g.createRadialGradient(48,48,1,48,48,48)
  for(const [r,a] of [[0,1],[.28,.6],[.56,.12],[1,0]])fade.addColorStop(r,'rgba(255,255,255,'+a+')')
  g.fillStyle=fade;g.fillRect(0,0,96,96)
})
const colors={red:[3,.003,.001],amber:[2.4,.51,.002],green:[.002,2.1,.35]}

export function installLights(tile,c,index,urban=null){
  const frame=metal(0x667177,.42,.47),dark=lam(0x101922),edge=lam(0xdadcd4)
  function circuit(){
    const bulbs=Object.keys(colors).map(name=>{
      const lens=flat(0x132127,{toneMapped:false})
      const halo=flat(0xffffff,{map:corona,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
      halo.color.setRGB(...colors[name])
      return {name,lens,halo}
    })
    let last
    return {bulbs,set(color){
      if(last===color)return
      for(const {name,lens,halo} of bulbs){
        if(name===color)lens.color.setRGB(...colors[name])
        else lens.color.setHex(0x15232a)
        halo.visible=name===color
        halo.opacity=.38
      }
      last=color
    }}
  }
  const main=circuit(),side=circuit(),opposed=urban?circuit():main
  function mast(circuit,x,s,yaw,offset,heads){
    const g=new T.Group()
    tile.add(g);g.position.set(x,0,-s);g.rotation.y=yaw
    const a=offset,z=0
    post(g,frame,[a,.14,z],[a,6.48,z],.142,.083,14)
    block(g,dark,a,.51,z,.4,.74,.4,.035)
    post(g,frame,[a,6.18,z],[heads.at(-1)-.85,6.18,z],.096,.062,14)
    post(g,frame,[a,5.14,z],[a-1.29,6.18,z],.046)
    for(const cx of heads){
      for(const dx of [-.55,.55])block(g,frame,cx+dx,6.02,z,.068,.4,.086)
      block(g,edge,cx,5.6,.027,1.93,.79,.17,.075)
      block(g,dark,cx,5.6,-.061,1.79,.674,.15,.055)
      for(const dx of [-.53,.53])block(g,frame,cx+dx,5.64,-.162,.06,.82,.062)
      block(g,dark,cx,5.6,.082,1.845,.708,.224,.066)
      circuit.bulbs.forEach(({lens,halo},i)=>{
        const bx=cx+.589*(i-1)
        const hood=new T.CylinderGeometry(.253,.269,.19,22,true,-Math.PI*.61,Math.PI*1.22)
        mesh(g,hood,dark,bx,5.6,.275).rotation.x=-Math.PI/2
        mesh(g,new T.CircleGeometry(.229,28),lens,bx,5.6,.205,false)
        sticker(g,halo,bx,5.6,.218,1.16,1.16)
      })
    }
    consolidate(g)
  }
  if(urban){
    mast(main,0,c+15.5,0,3.53,[0,-3.6])
    mast(opposed,-10.8,c-15.5,Math.PI,3.53,[0,-3.6])
    mast(side,-20.9,c+5.4,Math.PI/2,3.53,[0,-3.6])
    mast(side,10.1,c-5.4,-Math.PI/2,3.53,[0,-3.6])
    tile.userData.tick=t=>{
      const {main:through,side:across}=urban(index,t)
      main.set(through);opposed.set(tile.userData.protectedLeft?'red':through);side.set(across)
    }
    return
  }
  mast(main,0,c+ARM,0,2.93,[0,-3.6])
  mast(main,-12.44,c-ARM,Math.PI,2.93,[0,-3.6])
  mast(side,-15.56,c+1.775,Math.PI/2,5.52,[0])
  mast(side,3.12,c-1.775,-Math.PI/2,5.52,[0])
  tile.userData.tick=t=>{
    const phase=lights(index,t)
    main.set(phase.main)
    side.set(phase.side)
  }
}
