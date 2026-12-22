// Build-only product portraits. Aperture samples are fresh perspective
// projections of the same assets as the live views. No UI or sensor data.
import * as T from 'three'
import {preload} from '../engines/drive/src/assets.mjs'
import {skyline,city,streetDetail} from '../engines/drive/src/city.mjs'
import {atmosphere,grade} from '../engines/drive/src/atmosphere.mjs'
import {horizon} from '../engines/drive/src/horizon.mjs'
import {vehicle} from '../engines/drive/src/vehicles.mjs'
import {lighting} from '../engines/drive/src/lights.mjs'
import {wetReflection} from '../engines/drive/src/reflection.mjs'
import {lensPass} from '../engines/drive/src/optics.mjs'
import {streetProbes} from '../engines/drive/src/probes.mjs'
import {quad} from '../engines/flight/src/craft.mjs'
import {landscape} from '../engines/flight/sim/camera.mjs'
import {groveMesh} from '../engines/flight/src/grove-mesh.mjs'
import {rainforestMaterial} from '../engines/flight/src/rainforest-light.mjs'

async function street(renderer,scene){
  await preload()
  const sky=atmosphere(),lights=new T.HemisphereLight(),sun=new T.DirectionalLight()
  const model=vehicle({hero:true}),roads=city({scene:'clear'}),helpers=new T.Group()
  sun.castShadow=true;sun.shadow.mapSize.setScalar(2048)
  Object.assign(sun.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:171})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00022;sun.shadow.normalBias=.02
  scene.add(model,helpers,sky,lights,sun,sun.target,roads,skyline(),horizon())
  scene.fog=new T.FogExp2(0xcc8874,.0064)
  const streetLights=lighting(scene,model,new T.Group(),[],[])
  streetLights.update({})
  const draw=lensPass(renderer,wetReflection(renderer,scene,sky,helpers))
  const reflection=streetProbes(renderer,scene,sky,helpers,sun,model,[model])
  const side=new T.DirectionalLight(0xc6d6ff,1.1)
  const rim=new T.DirectionalLight(0xffbb7b,2)
  scene.add(side,rim)
  side.position.set(-.9,.45,.4);rim.position.set(.2,.3,-1)
  return (cam,{x=31,y=-8.82,h=1.14,yaw=-2.77,dusk=true,view=-2.2,d=8.8,fov=31,tilt=.66},px)=>{
    model.position.set(y,0,-x);model.rotation.y=yaw
    grade(scene,renderer,sky,lights,sun,dusk)
    streetLights.adjust(roads,dusk)
    streetDetail(roads,x)
    sun.position.set(-4.65,12.7,-x-78);sun.target.position.set(0,0,-x)
    reflection(roads,x,dusk)
    cam.position.set(y+view,h,-x+d);cam.lookAt(y+.24,tilt,-x)
    cam.fov=fov
    return {focus:cam.position.distanceTo(new T.Vector3(y,tilt,-x))-1.22,
      render(){sky.position.copy(cam.position);draw(cam,roads,px,px,dusk)}}
  }
}
async function grove(renderer,scene){
  const skin=rainforestMaterial(),ship=quad()
  scene.environment=await landscape()
  scene.background=new T.Color(0x8fb9ac)
  scene.environmentIntensity=.76
  scene.environmentRotation.y=2.88
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)scene.add(groveMesh(i,j,702,skin))
  const sun=new T.DirectionalLight(0xffeed6,3.65),rim=new T.DirectionalLight(0xffe1a4,2.2)
  sun.position.set(-.54,.96,.63);rim.position.set(.32,.45,-.67)
  scene.add(ship.root,sun,rim,new T.HemisphereLight(0xe9ffed,0x697341,1.55))
  return (cam,{x=2,y=.4,h=2.3,yaw=2.57,pitch=.04,bank=-.12,d=1.12,el=.18,fov=42,tilt=-.06,view=0})=>{
    ship.root.position.set(y,h,-x)
    ship.root.rotation.set(pitch,yaw,bank,'YXZ')
    cam.position.set(y+view,h+el,-x+d);cam.lookAt(y,h+tilt,-x);cam.fov=fov
    return {focus:cam.position.distanceTo(ship.root.position)-.12,render:i=>{
      ship.root.children.filter(l=>l.userData.blade).forEach((l,j)=>l.userData.blade.rotation.y=1.9*j+i*.67)
      renderer.render(scene,cam)
    }}
  }
}
export async function shoot(which,size){
  const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  gl.setSize(size,size,false)
  gl.shadowMap.enabled=which==='drive';gl.shadowMap.type=T.PCFShadowMap
  gl.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene()
  const build=await (which==='drive'?street:grove)(gl,scene)
  return async (settings,samples=1)=>{
    const cam=new T.PerspectiveCamera(45,1,.025,565)
    const {focus,render}=build(cam,settings,size)
    const {aperture=which==='drive'?.1:.025}=settings
    cam.fov=Math.atan(Math.tan(cam.fov*Math.PI/360)*1.6)*360/Math.PI
    cam.updateProjectionMatrix()
    const origin=cam.position.clone()
    const output=document.createElement('canvas')
    output.width=output.height=size
    const brush=output.getContext('2d',{willReadFrequently:true})
    const sum=new Float32Array(size*size*4)
    // Sample a disk parallel to the film plane. The focal plane stays fixed.
    for(let i=0;i<samples;i++){
      const r=samples===1?0:Math.sqrt((i+.5)/samples)*aperture
      const a=i*2.3999632297,dx=Math.cos(a)*r,dy=Math.sin(a)*r
      cam.position.copy(origin)
      cam.translateX(dx);cam.translateY(dy)
      cam.updateProjectionMatrix()
      cam.projectionMatrix.elements[8]-=dx*cam.projectionMatrix.elements[0]/focus
      cam.projectionMatrix.elements[9]-=dy*cam.projectionMatrix.elements[5]/focus
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
      render(i)
      brush.drawImage(gl.domElement,0,0)
      const data=brush.getImageData(0,0,size,size).data
      for(let j=0;j<data.length;j++)sum[j]+=data[j]*data[j]
      if(i%4===0)await new Promise(done=>setTimeout(done,0))
    }
    const pixels=brush.createImageData(size,size)
    for(let i=0;i<sum.length;i++)pixels.data[i]=Math.sqrt(sum[i]/samples)
    brush.putImageData(pixels,0,0)
    return output.toDataURL('image/webp',.954).split(',')[1]
  }
}
