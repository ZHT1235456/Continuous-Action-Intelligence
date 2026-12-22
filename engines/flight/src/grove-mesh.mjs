import * as T from 'three'
import {soil,key,cell,radial,DX,DY,ROWS,COLS} from '../sim/grove.mjs'
import {rng,unit,cross,add,sub,mul,norm} from '../sim/quad.mjs'
const pi=Math.PI*2,around=(a,r,z)=>[Math.cos(a)*r,Math.sin(a)*r,z]
const greens=[[.25,.52,.18],[.40,.62,.17],[.37,.68,.24],[.18,.55,.31],[.64,.78,.19],[.16,.42,.175]]
const bark=[1.04,.97,.96],beige=[.69,.49,.28]
export function groveMesh(I,J,seed,material){
 const pos=[],uv=[],tint=[],indices=[]
 const r=rng(key(I,J,seed)^111893),pick=()=>greens[Math.floor(r()*greens.length)]
 function vertex(p,col,s,t,kind,shade=1){
  pos.push(-p[1],p[2],-p[0]);tint.push(col[0]*shade,col[1]*shade,col[2]*shade);uv.push(s,t,kind)
 }
 function join(n){const i=pos.length/3-1;indices.push(i-n-1,i-n,i,i-n-1,i,i-1)}
 function limb(a,b,ra,rb,col=bark,N=7,k=1){
  const dir=sub(b,a),axis=unit(dir),u=unit(cross(axis,Math.abs(axis[2])>.8?[1,0,0]:[0,0,1])),v=cross(axis,u)
  for(let j=0;j<=1;j++){
   const rad=j?rb:ra,p=j?b:a
   for(let i=0;i<=N;i++){
    const f=i/N*pi,pt=add(p,add(mul(u,rad*Math.cos(f)),mul(v,rad*Math.sin(f))))
    vertex(pt,col,i/N*Math.max(.42,ra*2.4),j*norm(dir)*.43,k,.81+.16*Math.cos(5*f))
    if(i&&j)join(N+1)
   }
  }
 }
 // Curved blades and feathered sprays. Parameter t goes from the stem to the tip.
 function blade(o,a,len,h,w,bow,col,kind=0,n=4){
  const dx=Math.cos(a),dy=Math.sin(a),tip=r()*.34-.17
  for(let j=0;j<=n;j++){
   const t=j/n,bend=bow*4*t*(1-t),v=h*t+bend
   for(let k=0;k<2;k++){
    const side=(k-.5)*w*(kind===0?1.48:1)
    vertex([o[0]+dx*len*t-dy*side,o[1]+dy*len*t+dx*side,o[2]+v+side*tip],col,k,t,3+kind,.61+.54*t)
    if(j&&k)join(2)
   }
  }
 }
 function rosette(o,size,count,base){
  const leaf=base===1
  const tone=pick(),start=r()*pi
  for(let k=0;k<count;k++){
   const z=size*(.84+r()*.3),a=start+k*2.39996
   const f=(k+.2)/count
   blade(o,a,z*(1.05-.63*f),z*(.12+1.0*f),z*(leaf?.44:.58),z*(leaf?.29:.26),mul(tone,.74+r()*.56),base)
  }
 }
 function vine(start,h){
  let p=start
  const rot=r()*pi
  const count=Math.max(2,Math.ceil(h/.8))
  for(let j=1;j<=count;j++){
   const phase=rot+j*.91
   const q=add(start,[.11*Math.cos(phase),.13*Math.sin(phase),-h*j/count])
   limb(p,q,.022,.018,[.20,.29,.09],4,2)
   if(r()>.36)blade(p,phase,.17,-.72,.46,.07,pick(),3,2)
   p=q
  }
 }
 const trees=[]
 for(let i=I*ROWS;i<(I+1)*ROWS;i++)for(let j=J*COLS;j<(J+1)*COLS;j++)trees.push(cell(i,j,seed))
 for(const tr of trees){
  const {x,y,base,h,sx,sy}=tr
  const levels=[-.47,.16,1.25,2.3,4.6,7.7,h*.77,h],N=13
  const color=mul(bark,.69+r()*.48)
  const at=t=>[x+t*sx,y+t*sy,base+t]
  for(const [k,z] of levels.entries()){
   for(let j=0;j<=N;j++){
    const a=j*pi/N
    const radius=radial(tr,base+z)*(1+.064*Math.cos(5*a+.4*z)+.038*Math.cos(3*a+tr.y))
    const p=add(at(z),around(a,radius,0))
    vertex(p,color,j*2.25/N,z*.4,1,(.81+.14*Math.sin(a*7))*(k<2?.63:1))
    if(j&&k)join(N+1)
   }
  }
  for(let j=0;j<6;j++){
   const a=j*pi/6+r()*.6
   const b=add(at(.38),around(a,tr.r*1.32,0)),c=add(at(0),around(a+.25,tr.r*(1.95+r()),-.3))
   limb(at(1.22+r()),b,tr.r*.32,tr.r*.46,color,5)
   limb(b,c,tr.r*.46,.07,color,5)
  }
  for(let j=0;j<4;j++){
   const a=j*2.4+r(),top=6.6+j*(h-8)/4+r()*1.6
   const p=at(top),knee=add(p,around(a,1.45,.65)),tip=add(knee,around(a+.35,2.1+r()*1.8,.48+1.8*r()))
   limb(p,knee,tr.r*.55,.24,color)
   limb(knee,tip,.27,.08,color)
   for(let i=0;i<6;i++){
    const q=add(tip,around(r()*pi,r()*1.64,r()*.7))
    blade(q,r()*pi,2.2+2*r(),2*r()-.75,2.7+r(),r()*.91,pick(),2,3)
   }
   if(j===0){
    vine(knee,2+r()*3.67)
    if(r()<.56)vine(add(knee,[.25,.25,0]),2.8+r()*2.55)
    rosette(knee,1.3,8,0)
   }
  }
  for(let j=0;j<9;j++){
   const a=r()*pi,d=r()*6.5+.7
   const p=add(at(d),around(a,tr.r*.98,0))
   if(j%3===0)rosette(p,.35+r()*.59,6,0)
   else blade(p,a,.3+r()*.35,-1.1*r(),.55,.18,pick(),3,3)
  }
  const twine=rng(key(tr.i,tr.j,seed)^891233)
  if(twine()<.62){
   let p
   for(let j=0;j<24;j++){
    const z=.9+j*.29,theta=.41*j+.25*Math.cos(j*.86)+tr.x
    const q=add(at(z),around(theta,radial(tr,z+base)*1.01,0))
    if(p)limb(p,q,.049,.046,[.26,.32,.12],5,2)
    if(j%2===0)blade(q,theta,.3,-.4,.57,.12,pick(),3,2)
    p=q
   }
  }
  for(const {kind,a,b,r:radius,tip} of tr.wood){
   const axis=unit(sub(b,a))
   limb(add(a,mul(axis,-.045)),add(b,mul(axis,.06)),radius,tip?.039:kind==='limb'?radius-.024:radius*.91,bark,10)
   if(tip){
    for(let k=0;k<6;k++)blade(b,k*1.32,1.13,.17+.56*r(),.78,.24,pick(),2,3)
    for(let j=0;j<3;j++){
     const q=add(b,around(j*2.41,.8+r()*.43,.38+r()*.42))
     limb(b,q,.059,.006,bark,6)
     blade(q,j*2.41,1.2,-.16,.89,.3,pick(),2,3)
    }
   }
   const L=norm(sub(a,b)),top=kind==='limb'
   for(let j=0;j<Math.round(L*2.3);j++){
    const q=add(add(a,mul(sub(b,a),r())),[0,0,radius*.81])
    blade(q,r()*pi,.42,.13,.35,.18,pick(),0)
    if(top&&r()<.43)blade(q,r()*pi,.22,-.76,.40,.08,pick(),3,3)
   }
  }
  for(let k=0;k<6;k++)rosette(add(at(.10),around(r()*pi,tr.r+.49+r()*.73,0)),.75+1.32*r(),9,k%2)
 }
 const xa=I*ROWS*DX+5.2,ya=(J*COLS-.5)*DY,wx=ROWS*DX,wy=COLS*DY
 const n=31
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=xa+i/n*wx,y=ya+j/n*wy
  let ao=.95
  for(const t of trees)ao=Math.min(ao,.40+.19*Math.hypot(x-t.x,y-t.y))
  vertex([x,y,soil(x,y)],[1.12,1.06,.99],x*.24,y*.24,0,ao)
  if(j&&i)join(n+1)
 }
 for(let i=0;i<530;i++){
  const x=xa+wx*r(),y=ya+wy*r(),p=[x,y,soil(x,y)-.06]
  if(i<114){
   const size=.38+r()*.94
   rosette(p,size,7,r()<.72?0:1)
   if(r()<.17){
    for(let j=0;j<4;j++){
     const q=add(p,[.18*r(),.24*r(),.74+.56*r()])
     limb(p,q,.012,.007,[.4,.55,.125],4,2)
     for(let f=0;f<5;f++){
      const a=add(q,[0,0,.047*f]),b=add(a,around(j+f*3.14,.12-.017*f,.06))
      limb(a,b,.043,.006,[1,.16+.085*f,.026],5,2)
     }
    }
   }
  }else if(i<148){
   const radius=r()*.47+.1
   limb(p,add(p,[.06,-.09,radius*.81]),radius,.28*radius,[.25,.315,.19],6,2)
  }else{
   const tone=pick(),size=.36+r()*.62
   for(let j=0;j<3;j++)blade(p,r()*pi,size*.75,size*.67,size,.06,tone,2,2)
  }
 }
 const geo=new T.BufferGeometry()
 for(const [name,a] of [['position',pos],['tint',tint],['patchUV',uv]])geo.setAttribute(name,new T.Float32BufferAttribute(a,3))
 geo.setIndex(indices);geo.computeBoundingSphere()
 return new T.Mesh(geo,material)
}
