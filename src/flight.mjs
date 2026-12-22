import * as T from 'three'
import {stage} from './stage.mjs'
import {landscape} from '../engines/flight/sim/camera.mjs'
import {dt} from '../engines/flight/sim/quad.mjs'
import {jungle} from '../engines/flight/src/jungle.mjs'
import {Onboard} from '../engines/flight/src/onboard.mjs'
import Infer from '../engines/flight/src/inference.worker.mjs?worker&inline'
import {forestSeed} from '../engines/flight/sim/grove.mjs'
import {intents} from '../engines/flight/models/forest-observation.mjs'

const ui=stage('flight',intents,0)
async function open(){
  const canvas=document.createElement('canvas')
  canvas.setAttribute('aria-label','三维丛林，拖动可旋转，滚轮可缩放')
  ui.world.append(canvas)
  const gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  gl.toneMapping=T.ACESFilmicToneMapping
  const size=()=>{
    gl.setPixelRatio(Math.min(devicePixelRatio,1.35,1800/innerWidth))
    gl.setSize(innerWidth,innerHeight,false)
  }
  size()
  addEventListener('resize',size)
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  const env=await landscape()
  const seed=Number(new URLSearchParams(location.search).get('trees'))||forestSeed
  const world=jungle(gl,env,seed)
  let worker=new Infer(),epoch=1
  let pilot=new Onboard(ui.sensor,world,worker,seed),clock=0,acc=0,loaded=false
  worker.onmessage=({data})=>{
    if(data.id===epoch)pilot.accept(data.a,data.stamp)
  }
  worker.onerror=()=>ui.fail('飞行模型加载失败')
  function order(i){
    epoch++;pilot.pending=false
    pilot.flight.order=intents[i]
    ui.toast(intents[i])
  }
  function info(){
    const f=pilot.telemetry(ui.fpv,ui.paused)
    const [heading,height]=f.command
    const phase=f.age>.5?['减速悬停','pause']:height>3.14?['爬升越障','up']:height<2.30?['低空穿行','under']:
      Math.abs(heading)>.225?['林间绕行','weave']:['丛林穿越','leaf']
    return {...f,phase,speed:Math.hypot(...f.v),interrupted:pilot.silence>f.t}
  }
  function loop(now){
    if(ui.failed)return
    const elapsed=Math.min(.12,Math.max(0,(now-clock)/1000))
    clock=now
    if(!ui.paused&&(!loaded||ui.presented)){
      acc+=elapsed
      while(acc>=dt){pilot.advance(epoch);acc-=dt}
    }
    if(!ui.fpv)world.draw(pilot.flight,ui.opening(pilot.flight.time))
    const f=info()
    ui.paint(f)
    if(!loaded&&f.used){loaded=true;ui.ready()}
    requestAnimationFrame(loop)
  }
  ui.connect({
    info,select:order,reset:()=>world.reset(),
    interrupt:()=>{pilot.silence=pilot.flight.time+3;ui.toast('前视中断 3 秒')},
    restart:()=>{
      epoch++;acc=0
      pilot=new Onboard(ui.sensor,world,worker,seed)
      pilot.flight.order=intents[ui.index]
      world.reset()
    },
    dispose:()=>{worker.terminate();gl.dispose()}
  })
  requestAnimationFrame(loop)
}
open().catch(ui.fail)
