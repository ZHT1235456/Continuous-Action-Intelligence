import * as T from 'three'
import bark from '../assets/bark_brown_02.jpg'
import loam from '../assets/forest_floor.jpg'
import {rng} from '../sim/quad.mjs'

// A single alpha atlas for fern leaves, split banana leaves, canopy sprays and lianas.
function foliage(){
 const c=document.createElement('canvas');c.width=c.height=1024
 const ctx=c.getContext('2d'),rand=rng(217)
 function stroke(a,b,x,y,r,color){
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);ctx.lineWidth=r;ctx.strokeStyle=color;ctx.stroke()
 }
 function leaf(x,y,w,h,angle,brightness){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle)
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(-w*.76,-h*.22,-w*.51,-h*.56,0,-h)
  ctx.bezierCurveTo(w*.51,-h*.56,w*.76,-h*.22,0,0)
  ctx.fillStyle='hsl(0,0%,'+brightness+'%)';ctx.fill()
  ctx.fillStyle='#ffffff35';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-h);ctx.bezierCurveTo(w*.53,-h*.56,w*.76,-h*.22,0,0);ctx.fill()
  ctx.restore()
 }
 for(let slot=0;slot<4;slot++){
  ctx.save();ctx.translate(512*(slot%2),512*(slot>>1))
  ctx.beginPath();ctx.rect(3,3,506,506);ctx.clip()
  if(slot===0){
   for(const sign of [-1,1])for(let i=0;i<30;i++){
    const f=i/30,w=(.37+.63*Math.sin(Math.PI*Math.pow(f,.64)))*(1-.23*f)
    leaf(256,486-430*f,12*w,217*w*(.91+.17*rand()),sign*(1.23-.48*f),68+20*rand())
   }
   leaf(256,61,16,56,.15,89)
  }else if(slot===1){
   const side=t=>Math.pow(Math.sin(t*Math.PI),.64)*193
   for(const s of [-1,1]){
    for(let i=0;i<112;i++){
     const t=i/112,y=492-466*t,len=side(t)
     const end=256+s*len,dy=45*Math.sin(t*Math.PI)
     ctx.fillStyle='hsl(0,0%,'+((s===1?84:69)+12*rand())+'%)'
     ctx.beginPath();ctx.moveTo(256,y);ctx.lineTo(end,y-dy)
     ctx.lineTo(256+s*side((i+1)/112),y-dy-6);ctx.lineTo(256,y-6);ctx.fill()
    }
    ctx.globalCompositeOperation='destination-out'
    for(let i=0;i<16;i++){
     const t=.09+.83*rand(),y=492-466*t
     ctx.beginPath();ctx.moveTo(256+s*side(t)*(.12+.8*rand()),y-16);ctx.lineTo(256+s*215,y-50)
     ctx.lineTo(256+s*215,y-45+rand()*8);ctx.fill()
    }
    ctx.globalCompositeOperation='source-over'
   }
  }else if(slot===2){
   for(let i=0;i<17;i++){
    const y=476-i*23,s=i%2?1:-1,dx=s*(123+rand()*85)*(1-.42*i/17),dy=63+78*rand()
    stroke(256,y,256+dx,y-dy,5,'#727272')
    for(let k=0;k<11;k++){
     const u=(k+1)/12
     leaf(256+u*dx,y-u*dy,22+34*rand(),45+59*rand(),s*((k%2?1.34:.15)+rand()*.72),51+47*rand())
    }
   }
  }else{
   for(let i=0;i<12;i++)leaf(256,469-i*38,69+64*rand(),91+57*rand(),(i%2?1:-1)*(.48+rand()*1.14),68+26*rand())
  }
  stroke(256,510,256,slot===2?70:34,slot===2?10:5,'#d6d6d6')
  ctx.restore()
 }
 const tx=new T.CanvasTexture(c)
 tx.anisotropy=4;return tx
}

function flecks(){
 const rand=rng(9201),N=256,data=new Uint8Array(N*N),fields=[]
 for(const n of [4,8,16,32,64,128]){
  const a=Float32Array.from({length:n*n},()=>rand())
  fields.push((x,y)=>{
   const j=Math.floor(x*n/N),i=Math.floor(y*n/N),s=x*n/N-j,t=y*n/N-i
   const v=(x,y)=>a[(y%n)*n+x%n]
   return (1-t)*((1-s)*v(j,i)+s*v(j+1,i))+t*((1-s)*v(j,i+1)+s*v(j+1,i+1))
  })
 }
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let m=0,w=0
  fields.forEach((f,k)=>{const a=.705**k;m+=a*f(i,j);w+=a})
  data[j*N+i]=255*m/w
 }
 const tex=new T.DataTexture(data,N,N,T.RedFormat)
 tex.wrapT=tex.wrapS=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
export function rainforestMaterial(){
 const load=src=>{
  const t=new T.TextureLoader().load(src)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
 }
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
  barkMap:{value:load(bark)},floorMap:{value:load(loam)},leaves:{value:foliage()},noiseTex:{value:flecks()},
  time:{value:0},sensor:{value:false}
 },vertexShader:`
 attribute vec3 tint,patchUV;
 varying vec3 uvk,p,col;
 varying float depth;
 uniform float time;
 void main(){
   vec3 world=position;
   if(patchUV.z>=3.){
    float k=sin(1.74*time+position.y*1.49+.8*position.x-.34*position.z);
    world.x+=.037*k*patchUV.y;
    world.z+=.016*k*patchUV.y;
   }
   vec4 v=viewMatrix*vec4(world,1.);
   gl_Position=projectionMatrix*v;
   depth=-v.z;p=world;col=tint;uvk=patchUV;
 }`,fragmentShader:`
 uniform sampler2D barkMap,floorMap,leaves,noiseTex;
 uniform bool sensor;
 varying vec3 uvk,p,col;
 varying float depth;
 float noiseAt(vec2 st){return texture2D(noiseTex,st).r;}
 void main(){
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 sun=normalize(vec3(-.66,.88,-.72));
  vec3 ray=p-cameraPosition;
  float d=length(ray),front=max(0.,dot(normalize(ray),sun));
  vec2 q=p.xz-sun.xz/sun.y*p.y;
  vec2 eye=cameraPosition.xz-sun.xz/sun.y*cameraPosition.y;
  float dap=noiseAt(q*.078)+.34*(noiseAt(q*.53)-.5);
  float lit=smoothstep(.524,.58,dap);
  vec3 c=col;
  float light=max(0.,dot(n,sun));
  if(uvk.z<.5){
    vec3 ground=texture2D(floorMap,uvk.xy).rgb;
    float moss=smoothstep(.39,.59,noiseAt(.122*p.xz)+.13*(ground.r-.5));
    c*=mix(ground*vec3(1.08,.98,.85),vec3(.30,.44,.17)*(.47+1.12*ground.r),moss);
  }else if(uvk.z<1.5){
    vec3 wood=texture2D(barkMap,uvk.xy).rgb;
    float moss=smoothstep(.54,.67,noiseAt((p.xy+p.zy)*.12)+.18*wood.g+max(0.,3.-p.y)*.04+.16*n.y);
    c*=mix(wood*1.09,vec3(.28,.40,.17)*(.3+wood.g*1.8),moss);
  }else if(uvk.z>2.5){
    float s=floor(uvk.z-2.8);
    vec2 uv=.5*(vec2(mod(s,2.),1.-floor(s*.5))+.006+.988*uvk.xy);
    vec4 sampleLeaf=texture2D(leaves,uv);
    if(sampleLeaf.a<.32) discard;
    c*=sampleLeaf.r/max(.5,sampleLeaf.a);
    light=.28+.72*abs(dot(n,sun));
  }
  float ao=.64+.36*smoothstep(-.3,1.8,p.y);
  vec3 daylight=vec3(.37,.52,.55)+.19*light;
  c*=ao*(daylight+vec3(2.05,1.81,1.05)*lit*(.28+.72*light));
  float glow=pow(front,5.);
  float fog=1.-exp(-.012*d-.00142*d*d);
  vec3 air=mix(vec3(.22,.44,.42),vec3(.99,.895,.56),glow);
  air=mix(air,vec3(.47,.63,.63),smoothstep(20.,37.,d));
  c=mix(c,air,fog);
  float shaft=0.;
  for(int i=0;i<5;i++){
    float f=(float(i)+.5)/5.;
    float v=noiseAt(mix(eye,q,f)*.078);
    shaft+=smoothstep(.57,.67,v);
  }
  c+=vec3(1.,.89,.52)*min(d/18.,1.)*(.026+.11*glow)*shaft*(1.-.68*fog);
  // Light filtered by the moving canopy, with narrow shafts disappearing at occluders.
  float column=dot(normalize(ray),normalize(vec3(-.36,.27,-1.)));
  vec2 mid=mix(eye,q,.51);
  float slit=noiseAt(mid*.108)+.21*(noiseAt(mid*.34)-.5);
  float beam=smoothstep(.57,.73,slit)*pow(max(column,0.),5.);
  c+=min(1.,d/12.)*vec3(.38,.29,.115)*beam*(.5+.5*shaft);
  c*=vec3(1.018,.990,1.03);
  c=c/(1.+max(vec3(0.),c-.79)*1.04);
  gl_FragColor=vec4(c,sensor?clamp(depth/18.,.004,1.):1.);
 }`})
}
