import * as T from 'three'
import {Batch,mesh,lam} from './art.mjs'
import {rng} from '../sim/math.mjs'

// Continue the avenue beyond the drivable episode. Distant bridges and
// ridges are static silhouettes and are never returned as tracked objects.
function viaduct(b,z){
  const blue=0x627782
  b.box(0x969896,-6,5.97,z,161,1.31,10.1,0,0,0,false)
  b.box(blue,-6,6.76,z,163,.46,10.53,0,0,0,false)
  for(const x of [-73,-42,-16,4,32,67]){
    b.box(0x95949a,x,2.69,z,1.68,5.77,7.15,0,0,0,false)
    b.box(0x7c8991,x,5.16,z,3.91,1.12,8.1,0,0,0,false)
  }
  for(const dir of [1,-1]){
    b.box(0x9ca6ad,-6,7.45,z+dir*5.1,165,.167,.17,0,0,0,false)
    for(let i=0;i<=55;i++)b.box(blue,-87+i*3,7.12,z+dir*5.1,.115,.924,.114,0,0,0,false)
    for(const side of [-1,1]){
      const x=side*36-6
      b.box(0x819098,x,20.1,z+dir*4.8,1.78,31.7,1.73,0,0,0,false)
      b.box(0xa39e94,x,33.27,z,2.1,1.81,11.28,0,0,0,false)
      for(let j=0;j<8;j++){
        const h=26.2-1.07*j,d=34.2-3.68*j
        b.box(0xbec4c8,x-side*d*.5,6.9+h*.5,z+dir*4.8,.113,Math.hypot(h,d),.116,0,-side*Math.atan(d/h),0,false)
      }
    }
  }
}
function ridge(g,z,h,phase,shade){
  const p=[],tris=[]
  for(let i=0;i<=167;i++){
    const x=(i-83)*4,d=x*.025+phase
    const valley=.219+.781*T.MathUtils.smoothstep(Math.abs(x+18),6,68)
    const top=valley*h*(.86+.42*Math.cos(d)+.088*Math.sin(d*6.73)+.049*Math.cos(d*14.5)+.23*Math.sin(2.74*d))
    p.push(x,-2,z,x,top,z)
    if(i>0)tris.push(i*2-2,i*2,i*2-1,i*2-1,i*2,i*2+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(tris);geo.computeVertexNormals()
  mesh(g,geo,lam(shade,{side:T.DoubleSide}),0,0,0,false)
}
export function horizon(){
  const g=new T.Group(),b=new Batch(g),r=rng(3845)
  for(const [z,distance] of [[-296,-1],[77,1]]){
    viaduct(b,z)
    b.box(0x525353,-6.22,-.096,z+distance*46,39,.163,139,0,0,0,false)
    for(let i=0;i<44;i++){
      const x=-151+298*r(),h=9.3+r()**1.71*51,d=z+distance*(29+r()*55)
      if(Math.abs(x+18)<25&&distance<0)continue
      b.box(i%3?0x49636e:0x79878a,x,h*.5,d,6.4+r()*19,h,8.6+r()*12,0,0,0,false)
      b.box(0x65767d,x,h,d,6.12,2.94,6.16,0,0,0,false)
    }
    ridge(g,z+distance*86,41,2.71,0x52656c)
    ridge(g,z+distance*96,48,1.32,0x658489)
  }
  b.flush()
  return g
}
