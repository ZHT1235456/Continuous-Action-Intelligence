import * as T from 'three'
import {vec} from '../sim/camera.mjs'
import {clip} from '../sim/quad.mjs'
import {forestSeed,DX,DY,ROWS,COLS} from '../sim/grove.mjs'
import {groveMesh} from './grove-mesh.mjs'
import {rainforestMaterial} from './rainforest-light.mjs'
import {quad} from './craft.mjs'
import {sensorW as W,sensorH as H,fov} from '../models/canopy-camera.mjs'

export function jungle(gl,env,seed=forestSeed){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.029,58)
 const eye=new T.PerspectiveCamera(fov,W/H,.05,38)
 const target=new T.WebGLRenderTarget(W,H,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const craft=quad(),mat=rainforestMaterial(),tiles=new Map()
 scene.background=new T.Color(0xa9c7b2)
 scene.environment=env;scene.environmentIntensity=.62;scene.environmentRotation.y=2.88
 const sun=new T.DirectionalLight(0xffefd1,2.21)
 sun.position.set(-.66,.88,-.72)
 scene.add(craft.root,sun,new T.HemisphereLight(0xe9ffed,0x697341,1.68))
 let at=''
 function sync([x,y],t){
  mat.uniforms.time.value=t
  const i=Math.floor((x-5.2)/(ROWS*DX)),j=Math.floor((y+DY*.5)/(COLS*DY))
  if(at===i+'/'+j)return
  at=i+'/'+j
  const keep=new Set()
  for(let a=i-1;a<=i+2;a++)for(let b=j-1;b<=j+1;b++){
   const k=a+'|'+b
   keep.add(k)
   if(tiles.has(k))continue
   const m=groveMesh(a,b,seed,mat);scene.add(m);tiles.set(k,m)
  }
  for(const [k,m] of tiles)if(!keep.has(k)){
   scene.remove(m);m.geometry.dispose();tiles.delete(k)
  }
 }
 const direction=yaw=>new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw))
 function capture(p,yaw,t){
  sync(p,t)
  const previous=gl.getRenderTarget(),front=direction(yaw)
  eye.position.copy(vec(p)).addScaledVector(front,.114);eye.position.y-=.053
  eye.lookAt(eye.position.clone().add(front))
  const rgbd=new Uint8Array(W*H*4)
  try{
   craft.root.visible=false;mat.uniforms.sensor.value=true
   gl.setRenderTarget(target);gl.render(scene,eye)
   gl.readRenderTargetPixels(target,0,0,W,H,rgbd)
  }finally{
   mat.uniforms.sensor.value=false;craft.root.visible=true;gl.setRenderTarget(previous)
  }
  return rgbd
 }
 let az=0,el=.25,dist=1.53
 const c=gl.domElement
 c.addEventListener('pointermove',e=>{
  if(!c.hasPointerCapture(e.pointerId))return
  az-=e.movementX*.005;el=clip(el+e.movementY*.004,-.26,1.4)
 })
 c.addEventListener('wheel',e=>{dist=clip(dist*Math.exp(e.deltaY*.001),.68,3.4)},{passive:true})
 function draw(f,intro=0){
  sync(f.s.p,f.time)
  craft.update(f.s,f.time)
  const p=vec(f.s.p),heading=f.heading+az-.85*intro,pitch=el-.14*intro-.22*Math.atan(f.s.v[2]/5)
  camera.aspect=c.clientWidth/c.clientHeight
  camera.fov=62-10*intro
  const d=dist*(1-.32*intro)*Math.max(1,1.1/camera.aspect)
  camera.position.copy(p).addScaledVector(direction(heading),-d*Math.cos(pitch))
  camera.position.y+=d*Math.sin(pitch)
  camera.lookAt(p.x,p.y+(.171-.12*intro)*d,p.z)
  camera.rotateZ(-.018*clip(f.s.acc[1],-3,3))
  camera.updateProjectionMatrix()
  gl.render(scene,camera)
 }
 return {draw,capture,count:()=>tiles.size,reset(){az=0;el=.25;dist=1.53}}
}
