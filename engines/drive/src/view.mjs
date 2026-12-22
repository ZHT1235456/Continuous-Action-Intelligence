import {hasWalkway,pavementHeight,oppositeStation} from './crosswalk.mjs'
import {streetProbes} from './probes.mjs'
import {horizon} from './horizon.mjs'
import {lensPass} from './optics.mjs'
import {renderStats} from './render-stats.mjs'
import {displayScale} from './timing.mjs'
import {replayPose} from './replay-pose.mjs'
import * as T from 'three'
import {atmosphere,grade} from './atmosphere.mjs'
import {wetReflection} from './reflection.mjs'
import {maps} from './maps.mjs'
import {city,skyline,streetDetail} from './city.mjs'
import {network} from './network.mjs'
import {avenue} from './avenue.mjs'
import {FLEET_SIZE} from '../sim/avenue.mjs'
import {lighting} from './lights.mjs'
import {vehicle,character,pose,trafficModel} from './vehicles.mjs'
import {clamp} from '../sim/math.mjs'
import {CAMERA,forwardPose,filmPose,filmFraming,chaseHeading} from './camera.mjs'

function dispose(g) {
  if(!g)return
  g.removeFromParent()
  const materials=new Set(),geos=new Set()
  g.traverse(m=>{if(m.material)materials.add(m.material);if(m.geometry)geos.add(m.geometry);if(m.isInstancedMesh)m.dispose()})
  for(const geo of geos)if(!geo.userData.shared)geo.dispose()
  for(const m of materials){
    if(m.userData.shared)continue
    for(const map of new Set([m.map,m.normalMap,m.roughnessMap,m.emissiveMap])){
      if(map&&!Object.values(maps).includes(map))map.dispose()
    }
    m.dispose()
  }
}
const presets={
  film:{angle:0,pitch:0,distance:10},
  follow:{angle:-.285,pitch:.282,distance:10.18,ahead:8.55,fov:49},
  detail:{angle:-.515,pitch:.123,distance:6.87,ahead:1.95,fov:41},
  orbit:{angle:-.61,pitch:.82,distance:23.6,ahead:7.1,fov:47},
  top:{angle:0,pitch:1.565,distance:49,ahead:9.2,fov:49}
}
export function setupView(container,marker,video,lens=null) {
  const scene=new T.Scene()
  const renderer=new T.WebGLRenderer({...(lens?{canvas:lens.canvas}:{}),antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
  let resolution=new URLSearchParams(location.search).get('resolution')==='smooth'?'smooth':'full'
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06
  const canvas=renderer.domElement
  if(!lens){
    canvas.className='city-view'
    canvas.setAttribute('aria-label','三维驾驶场景。拖动可旋转，滚轮可缩放。')
    container.prepend(canvas)
  }
  const stats=lens?null:renderStats(container,renderer)
  const camera=new T.PerspectiveCamera(47,1,0.12,565)
  const front=new T.PerspectiveCamera(CAMERA.fov,16/9,CAMERA.near,CAMERA.far)
  const film=new T.PerspectiveCamera(44,16/9,.119,CAMERA.far)
  const overlays=new T.Group()
  scene.add(overlays)
  const skyMesh=atmosphere()
  const quality=lens?lens.quality:new URLSearchParams(location.search).get('quality')
  const drawWorld=lensPass(renderer,wetReflection(renderer,scene,skyMesh,overlays),quality)
  scene.fog=new T.FogExp2(0xcbdfe6,0.0084)
  const hemi=new T.HemisphereLight(0xd0e9ff,0xf5dfc5,1.71)
  const sun=new T.DirectionalLight(0xfff0d1,2.47)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:1,far:171})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-0.00023;sun.shadow.normalBias=.028;sun.shadow.radius=2.15
  grade(scene,renderer,skyMesh,hemi,sun,false)
  const distant=new T.Group()
  distant.add(skyline(),horizon());scene.add(hemi,sun,sun.target,skyMesh,distant)
  const ego=vehicle({hero:true}),van=vehicle({paint:0xff9529,truck:true}),person=character()
  const cars=[0x3972a2,0xc92f32,0x7a8f9a,0x225e75].map((paint,i)=>vehicle({paint,variant:i%3}))
  scene.add(ego,van,person,...cars)
  const all=[...cars,van,person]
  const paints=[0xc0c6cd,0x384658,0x237885,0xb84e38,0x356cb1,0x412e35,0x90a7b1,0xeae9db,0x267573]
  const opposing=Array.from({length:FLEET_SIZE},(_,i)=>trafficModel(paints[i%paints.length],i))
  scene.add(...opposing)
  const lightRig=lighting(scene,ego,van,cars,opposing)
  const reflect=quality!=='lite'?streetProbes(renderer,scene,skyMesh,overlays,sun,ego,[ego,...all,...opposing]):null
  let config=null,street=null,sceneKey=null,last=null,dusk=false,sensor=null
  const optic=lens?new OffscreenCanvas(512,288):document.createElement('canvas')
  optic.width=512;optic.height=288
  const sensorCtx=optic.getContext('2d',{alpha:false,willReadFrequently:true})
  let cam={...presets.follow}
  let selected='follow',w=1,h=1,inset=0,exporting=false
  function size() {
    if(exporting||!container.clientWidth||!container.clientHeight)return
    const cw=container.clientWidth,ch=container.clientHeight
    const dpr=displayScale(cw,ch,window.devicePixelRatio,resolution)
    if(renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr)
    if(w===cw&&h===ch&&canvas.width===Math.floor(w*dpr)&&canvas.height===Math.floor(h*dpr))return
    w=cw;h=ch
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)
  }
  function load(c) {
    const key=(c.scene==='cross'||c.scene==='ped'||c.scene==='empty')?c.scene+c.marker:'urban'
    if(key!==sceneKey) {
      dispose(street)
      street=c.scene==='network'?network():c.continuous?avenue():city(c);scene.add(street);sceneKey=key
      lightRig.adjust(street,dusk)
    }
    config=c
  }
  function world(f) {
    const {e,k}=f
    const t=k/100
    if(f.segments){
      street.userData.place(f,t)
      distant.position.set(-e.y,0,-e.x)
    }else if(config.continuous){street.userData.place(e.x,t);distant.position.z=-e.x}
    pose(ego,e,t)
    lightRig.update(f)
    const walk=hasWalkway(config.scene)
    for(let i=0;i<opposing.length;i++) {
      const car=opposing[i]
      if(config.continuous||i>=9){car.visible=false;continue}
      const s=oppositeStation(i,t,walk?config.marker:null)
      car.visible=s>e.x-34&&s-e.x<170&&config.scene!=='cross'
      car.position.set(i%3===0?-12.43:-8.83,0,-s)
    }
    for(const m of all)m.visible=false
    for(const a of f.actors) {
      // Static trucks and crossing cars exist in truth before sensor reveal.
      // The occluded pedestrian only exits the shelter at reveal.
      if(a.visible===false&&a.kind==='ped')continue
      const m=a.kind==='opposing'?opposing[a.slot]:a.kind==='ped'?person:a.kind==='truck'?van:cars[a.id-1]
      if(!m)continue
      m.visible=true;pose(m,a,t)
      if(a.kind==='ped')m.position.y=f.segments?(a.base??0):pavementHeight(m.position.x)
    }
    streetDetail(street,f.station??e.x)
    const z=-Math.round((e.x+13)*16)/16
    if(dusk)sun.position.set(-4.65,12.7,z-78)
    else sun.position.set(-27,72,z-59)
    sun.target.position.set(0,0,z)
    if(f.segments){sun.position.x-=e.y;sun.target.position.x=-e.y}
    reflect?.(street,f.station??e.x,dusk)
  }
  // Render a second optical view of this exact world. No plan, projected
  // occupancy, labels or third-person camera transforms enter the RGB frame.
  function forward(f,ctx) {
    const {eye,target}=forwardPose(f.e)
    front.position.set(...eye)
    front.lookAt(...target)
    skyMesh.position.copy(front.position)
    for(const gate of street.userData.gantries)gate.visible=true
    overlays.visible=false
    const scale=renderer.getPixelRatio()
    const units=Math.floor(Math.min(canvas.width/16,canvas.height/9,ctx.canvas.width/16))
    const sw=16*units,sh=9*units
    try {
      if(!units)return
      renderer.setViewport(0,0,sw/scale,sh/scale)
      renderer.setScissor(0,0,sw/scale,sh/scale)
      renderer.setScissorTest(true)
      drawWorld(front,street,sw,sh,dusk,quality!=='lite')
      ctx.drawImage(canvas,0,canvas.height-sh,sw,sh,0,0,ctx.canvas.width,ctx.canvas.height)
    } finally {
      overlays.visible=true
      renderer.setScissorTest(false)
      renderer.setViewport(0,0,canvas.width/scale,canvas.height/scale)
    }
  }
  if(lens){
    // Same world, materials, geometry and lens as the spectator view.
    // The camera worker has no DOM, transport UI or replay interpolation.
    renderer.setSize(512,288,false)
    load(lens.street)
    return (f,light,blind)=>{
      if(blind){sensorCtx.fillStyle='#000';sensorCtx.fillRect(0,0,512,288)}
      else{
        if(dusk!==light){dusk=light;grade(scene,renderer,skyMesh,hemi,sun,dusk);lightRig.adjust(street,dusk)}
        world(f)
        forward(f,sensorCtx)
      }
      return optic
    }
  }
  function render(sample,ref,trail,opts,duration,tick=sample.k) {
    last=[sample,ref,trail,opts,duration,tick]
    if(exporting)return
    const f=replayPose(sample,tick)
    const e=f.e
    stats.begin()
    world(f)
    const capture=!!sensor&&sample.vision&&sensor.wants(f.k)
    const blind=!!sensor&&sensor.blind(f.k)
    const remote=sensor?.optical
    const preview=remote?null:video.begin(f,dusk,capture)
    if(capture){
      const t0=performance.now()
      if(blind){sensorCtx.fillStyle='#000';sensorCtx.fillRect(0,0,512,288)}
      else forward(f,sensorCtx)
      sensor.capture(f.k,optic,t0,dusk)
      if(preview)preview.drawImage(optic,0,0,preview.canvas.width,preview.canvas.height)
    }else if(preview){
      if(blind){preview.fillStyle='#000';preview.fillRect(0,0,preview.canvas.width,preview.canvas.height)}
      else forward(f,preview)
    }
    if(preview)video.present(f)
    for(const gate of street.userData.gantries)gate.visible=(gate.userData.station??-gate.position.z)-e.x>9&&selected!=='top'
    const aspect=(w-inset)/h,portrait=aspect<1.02
    if(selected==='film'){
      const {eye,target,fov}=filmFraming(e,f.k,duration,aspect,cam.angle,cam.pitch,cam.distance/10)
      camera.up.set(0,1,0)
      camera.position.set(...eye)
      camera.lookAt(...target);camera.fov=fov
      maskSigns(eye,e)
    }else{
      const detail=selected==='detail'
      // Move only the spectator camera, after the forward image has been captured.
      const intro=selected==='follow'?(opts?.intro??0):0
      const slim=clamp((1.17-aspect)/.75,0,1)
      const correction=selected==='follow'?.164*clamp((.98-aspect)/.62,0,1):detail?.176*slim:0
      const zoom=clamp((cam.distance-4.7)/(presets[selected].distance-4.7),.05,1)
      const rawHeading=selected==='top'?0:cam.angle+(f.segments?0:e.psi*.42)+correction-.31*intro
      const sideView=clamp((.83-Math.cos(rawHeading))/.53,0,1)
      const shallow=detail?Math.max(slim,clamp((795-w+inset)/300,0,1)):0
      const ahead=selected==='top'?cam.ahead:cam.ahead*zoom*(1-.78*shallow)*(1-.79*sideView)*(1-.72*intro)
      const fit=detail?Math.max(1+.17*shallow+.76*slim,.916/Math.max(.215,aspect)):portrait?1.13:selected==='follow'&&h<560?1.115:1
      const distance=cam.distance*fit*(1-.43*intro)
      const pitch=cam.pitch-.19*intro
      const scale=distance*Math.cos(pitch)
      const angle=detail||selected==='follow'
        ?chaseHeading(rawHeading,f.segments?1.3:e.y,scale,cam.angle-presets[selected].angle)
        :rawHeading
      const axis=f.segments?e.psi:0
      const dx=Math.sin(angle+axis),dz=Math.cos(angle+axis)
      // A pivot around the road tangent keeps the car stable while orbiting.
      const shift=selected==='top'?0:0.85
      camera.position.set(-e.y+scale*dx,distance*Math.sin(pitch)+shift,-e.x+scale*dz-(selected==='top'?ahead:0))
      camera.up.set(0,1,0)
      if(selected==='top') {
        camera.position.set(-e.y,distance,-e.x-ahead)
        camera.up.set(0,0,-1)
      }
      camera.fov=cam.fov-9*intro
      const up=detail?.778-.19*sideView:.508+(1-zoom)*.24+.24*intro
      const aim=axis+angle*.38
      if(f.segments&&selected!=='top')camera.lookAt(-e.y-ahead*Math.sin(aim),up,-e.x-ahead*Math.cos(aim))
      else camera.lookAt(-e.y-ahead*dx*.38,up,-e.x-ahead*dz)
    }
    // Move the optical centre into the open part of the HUD, keeping the whole
    // canvas rendered behind the glass. The target label uses this same camera.
    camera.setViewOffset(w,h,Math.min(inset,w*.58)*.505,Math.min(28,Math.max(0,(440-h)*.22)),w,h)
    skyMesh.position.copy(camera.position)
    // A single directional shadow map serves both cameras for this instant.
    renderer.shadowMap.autoUpdate=blind||!(preview||capture)
    try{drawWorld(camera,street,canvas.width,canvas.height,dusk,quality!=='lite')}finally{renderer.shadowMap.autoUpdate=true}
    stats.end()
  }
  const redraw=()=>last&&render(...last)
  const resize=new ResizeObserver(()=>{if(w!==container.clientWidth||h!==container.clientHeight){size();redraw()}})
  resize.observe(container);size()
  let drag
  canvas.addEventListener('pointerdown',ev=>{
    canvas.setPointerCapture(ev.pointerId);drag={x:ev.clientX,y:ev.clientY,angle:cam.angle,pitch:cam.pitch}
  })
  canvas.addEventListener('pointermove',ev=>{
    if(!drag)return
    if(selected==='top')return
    cam.angle=drag.angle-(ev.clientX-drag.x)*.0063
    const pitch=drag.pitch+(ev.clientY-drag.y)*.004
    cam.pitch=selected==='film'?clamp(pitch,-.57,1.12):clamp(pitch,.14,1.566)
    redraw()
  })
  canvas.addEventListener('lostpointercapture',()=>drag=null)
  canvas.addEventListener('wheel',ev=>{
    ev.preventDefault()
    cam.distance=clamp(cam.distance*Math.exp(ev.deltaY*.001),selected==='film'?8:5.2,selected==='film'?28:64)
    redraw()
  },{passive:false})
  function evening(enabled){
    dusk=enabled
    grade(scene,renderer,skyMesh,hemi,sun,dusk)
    lightRig.adjust(street,dusk)
    redraw()
  }
  function setInset(next){
    if(inset===next)return
    inset=next
    if(container.clientWidth)redraw()
  }
  function maskSigns(eye,e){
    for(const gate of street.userData.gantries){
      // Keep the sign, except if the line of sight intersects the signboard.
      const t=(gate.position.z-eye[2])/(-e.x-eye[2]||.001)
      const y=eye[1]+(.85-eye[1])*t
      gate.visible=!(t>=0&&t<=1&&y>5.21&&y<8.58)
    }
  }
  function directed(f,ctx,tick,duration,paired){
    const {eye,target,fov}=paired==='vision'?
      {eye:[-2.62-.63*f.e.y,4.1+.85*Math.sin(Math.PI*tick/duration),-f.e.x+10.5],
        target:[-.18-.85*f.e.y,.42,-f.e.x-6.5],fov:47}:paired
      ?{eye:[-4.79,5.31,-f.e.x+11.43],target:[-1.83,.46,-f.e.x-5.74],fov:47}
      :filmPose(f.e,tick,duration)
    film.position.set(...eye)
    film.lookAt(...target);film.fov=fov;film.updateProjectionMatrix()
    skyMesh.position.copy(film.position)
    maskSigns(eye,f.e)
    overlays.visible=false
    try{
      drawWorld(film,street,canvas.width,canvas.height,dusk,quality!=='lite')
      ctx.drawImage(canvas,0,0,ctx.canvas.width,ctx.canvas.height)
    } finally {overlays.visible=true}
  }
  async function withFrontRenderer(ctx,write,duration=0,paired=false) {
    if(exporting)throw Error('导出正在进行')
    exporting=true
    const dpr=renderer.getPixelRatio()
    try {
      renderer.setPixelRatio(1)
      renderer.setSize(ctx.canvas.width,ctx.canvas.height,false)
      await write((frame,tick)=>{
        world(frame)
        if(duration||paired)directed(frame,ctx,tick,duration,paired)
        else forward(frame,ctx)
      })
    } finally {
      exporting=false
      renderer.setPixelRatio(dpr)
      size();redraw()
    }
  }
  function setResolution(mode){
    resolution=mode==='smooth'?'smooth':'full'
    size();redraw()
  }
  return {stats,load,render,evening,setInset,withFrontRenderer,setResolution,
    sensor(next){sensor=next},
    get resolution(){return resolution},camera(value){selected=value;cam={...presets[value]};redraw()},screenshot:()=>canvas.toDataURL('image/png')}
}
