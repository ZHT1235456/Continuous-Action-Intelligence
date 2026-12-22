import {guidance,navigation} from './navigation.mjs'
import {stage} from './stage.mjs'
import {preload} from '../engines/drive/src/assets.mjs'
import {setupView} from '../engines/drive/src/view.mjs'
import {UrbanDrive} from '../engines/drive/sim/urban.mjs'
import Brain from '../engines/drive/flow/brain.worker.mjs?worker&inline'
import {pixelReader} from '../engines/drive/vla/pixels.mjs'
import {PERIOD} from '../engines/drive/vla/control.mjs'
const speeds=[13.4,11,14.8]
const labels=['标准巡航','舒缓巡航','快速巡航']
const start=0
const ui=stage('drive',labels,start)
const paintRoute=navigation()

async function open(){
  await preload()
  const view=setupView(ui.world,{},{begin:()=>null})
  view.load({scene:'network',continuous:true})
  if(innerWidth*innerHeight*devicePixelRatio**2>2400000)view.setResolution('smooth')
  const sensor=ui.sensor.getContext('2d',{alpha:false})
  const reader=pixelReader()
  const optics={path:false,range:false,labels:false,compare:false}
  let sim,worker,channel,episode=0,pending=false,ready=false,freeze=0,next=0,submit=0
  let time=0,previous=0,received=0
  const stop=()=>{worker?.terminate();channel?.close()}
  function begin(index){
    stop()
    sim=new UrbanDrive(speeds[index])
    const current=++episode
    const {port1,port2}=new MessageChannel()
    channel=port1
    ready=pending=false
    time=freeze=next=received=0
    worker=new Brain()
    worker.onerror=()=>ui.fail('驾驶模型加载失败')
    worker.onmessage=({data})=>{
      if(current!==episode)return
      if(data.error)ui.fail('前视推理中断')
      if(data.ready)ready=true
    }
    port1.onmessage=({data})=>{
      if(current!==episode)return
      pending=false
      data.wall=performance.now()-submit
      const accepted=sim.accept(data)
      if(!accepted&&!sim.k)return ui.fail('首帧不可用，请重新载入')
      if(!received++)ui.ready()
    }
    worker.postMessage({port:port2},[port2])
  }
  // setupView renders a clean 512 x 288 optical projection BEFORE the chase view.
  // displayPose or the current vehicle configuration are never forwarded to the worker.
  view.sensor({
    wants:k=>ready&&!pending&&!sim.hit&&!sim.road&&!ui.paused&&k>=Math.max(next,freeze),
    blind:()=>false,
    capture(stamp,canvas,started){
      sensor.drawImage(canvas,0,0)
      const rgb=reader.read(canvas),sky=reader.sky(canvas),lower=reader.lower(canvas)
      pending=true;submit=started
      next=(Math.floor(stamp/PERIOD)+1)*PERIOD
      worker.postMessage({stamp,rgb,sky,lower,ego:sim.instruments(),command:sim.command},[rgb.buffer,sky.buffer,lower.buffer])
    }
  })
  function info(){
    const {k,e,path,driver,hit,road,navigator:n}=sim
    const phase=hit?['发生接触','brake']:road?['驶出车道','brake']:k<freeze?['视频中断','eye']:
      !driver.count?['等待画面','road']:k-driver.plan.stamp>=driver.life?['保护制动','brake']:
      n.light.hold?(n.light.color==='amber'?['黄灯减速','brake']:e.v<.17?['红灯等候','pause']:['红灯减速','brake']):
      n.walk?['礼让行人','brake']:n.cross?['路口让行','brake']:
      n.turn?['路口通行','road']:e.v<.17?['停车等候','pause']:
      n.mode==='pass'?(n.offset<3.15?['向左变道','turnLeft']:['绕过障碍','road']):
      n.mode==='return'?['返回右道','turn']:
      n.light.color==='green'&&n.light.distance<34?['绿灯通行','road']:
      n.junction!==null&&n.junction<30?['路口通行','road']:
      Math.abs(e.delta)>.028&&e.v>2?[e.delta>0?'左弯行驶':'右弯行驶',e.delta>0?'turnLeft':'turn']:
      e.a<-3.6?['紧急制动','brake']:e.a<-.58?['减速让行','brake']:e.a>.52?['加速行驶','road']:['车道保持','road']
    return {t:k/100,phase,distance:path,speed:e.v*3.6,scene:'network',used:driver.count,
      age:driver.plan?(k-driver.plan.stamp)/100:null,contact:hit,interrupted:k<freeze,
      learned:!!driver.plan?.learned?.trafficProb,started:!!received,offroad:road,x:e.x,y:e.y,
      navigation:guidance(sim.loc,e.hl),
      mode:n.mode,passes:n.passes,returns:n.returned,yields:n.yields,cruise:sim.cruise,
      light:n.light.color,stopLine:n.light.distance,stops:n.light.stops,releases:n.light.releases,redEntries:sim.redEntries,
      pedestrians:n.people,vehicles:n.cars,turn:n.turn?.dir,completed:sim.completed.length,
      left:sim.completed.filter(a=>a.dir===1).length,right:sim.completed.filter(a=>a.dir===-1).length,
      yaw:e.psi,steering:e.delta,pedGap:sim.pedGap,
      gap:sim.minGap,trafficGap:sim.trafficGap,session:episode}
  }
  function loop(now){
    if(ui.failed)return
    // Bound catch-up after a stalled GPU frame. At most five physics
    // steps per render keep the sampler responsive on a busy machine.
    const elapsed=Math.max(0,Math.min(50,now-previous))
    previous=now
    if(ui.presented&&!ui.paused&&received&&!sim.hit&&!sim.road){
      time+=elapsed
      while(time>=10&&!sim.hit&&!sim.road){sim.step();time-=10}
    }
    // A user pause freezes both the simulation clock and the video sampler.
    // The spectator can still orbit without issuing an observation.
    if(ready&&(!ui.paused||ui.dirty)){
      const f=sim.capture()
      optics.intro=ui.opening(sim.k/100)
      view.render(f,null,[],optics,0)
      const state=info()
      paintRoute(f,sim.loc,state.navigation)
      ui.paint(state)

    }
    requestAnimationFrame(loop)
  }
  ui.connect({
    info,select:i=>{sim.cruise=speeds[i];ui.toast(labels[i])},dispose:stop,
    restart:()=>begin(ui.index),
    reset:()=>view.camera('follow'),
    interrupt:()=>{freeze=sim.k+80;ui.toast('前视中断 0.8 秒')}
  })
  begin(start)
  requestAnimationFrame(loop)
}
open().catch(ui.fail)
