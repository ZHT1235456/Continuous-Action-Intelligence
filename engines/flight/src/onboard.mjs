import {sensorW as W,sensorH as H} from '../models/canopy-camera.mjs'
import {woodlandFlight} from '../sim/woodland-flight.mjs'
import {GroveScore} from '../sim/grove.mjs'
export class Onboard{
 constructor(canvas,world,worker,treeSeed=null){
  this.viewer=canvas.getContext('2d')
  this.world=world;this.worker=worker
  this.flight=woodlandFlight(treeSeed)
  this.score=new GroveScore(treeSeed)
  this.silence=0;this.pending=false;this.delay=0;this.sent=0
 }
 advance(id){
  const f=this.flight,t=f.time
  if(f.sample&&t>=this.silence&&!this.pending){
   const stamp=performance.now(),input=f.input
   const image=this.world.capture(f.s.p,input.yaw,t)
   const rgb=new Uint8ClampedArray(image)
   for(let i=3;i<rgb.length;i+=4)rgb[i]=255
   this.viewer.putImageData(new ImageData(rgb,W,H),0,0)
   this.worker.postMessage({id,input,buf:image.buffer,stamp},[image.buffer])
   this.pending=true;this.sent=t;f.frames++
  }
  this.score.update(f.s,!!f.motion.last?.avoid)
  f.tick()
 }
 accept(a,stamp){
  this.pending=false
  this.delay=performance.now()-stamp
  this.flight.receive(a)
 }
 telemetry(fpv,paused){
  const f=this.flight,m=f.motion,a=m.last
  return {t:f.time,mission:f.mission,p:f.s.p,v:f.s.v,distance:f.distance,tiles:this.world.count(),paused,fpv,
   frames:f.frames,used:f.used,age:f.age,processed:a?.t??-1,lagMs:this.delay,order:f.order,
   yaw:f.heading,command:[m.bearing.x,m.level.x,m.pace.x],prediction:a?[a.direction,a.level,a.pace]:null,
   avoid:!!a?.avoid,...this.score.report(f.s)}
 }
}
