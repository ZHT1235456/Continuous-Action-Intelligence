import './stage.css'
import {icon} from './icons.mjs'
const $=id=>document.getElementById(id)
const isEmbed=window.parent!==window
const notify=type=>{if(isEmbed)parent.postMessage({app:'cai',type},'*')}
const button=(id,path,label)=>'<button id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(path)+'</button>'
const number=t=>String(Math.floor(t)).padStart(2,'0')
export function stage(name,labels,start=0){
  const air=name==='flight'
  const state={world:$('world'),index:start,paused:false,failed:false,fpv:false,dirty:true}
  document.body.classList.add(name,'loading')
  state.presented=!isEmbed
  if(isEmbed)document.body.classList.add('cued')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  // A purely optical move. Simulation time freezes it when the user pauses.
  state.opening=t=>{
    if(reduced.matches||t>=2.75)return 0
    const s=Math.max(0,(t-.32)/2.43)
    return 1-s*s*s*(10+s*(-15+6*s))
  }
  document.body.insertAdjacentHTML('beforeend',`
    <div id="controls">
      ${button('home','back','返回首页 · Esc')}
      <div id="actions">
        <button id="choose" aria-expanded="false" aria-controls="choices" aria-label="${air?'飞行指令':'巡航速度'}"><span></span>${icon('down')}</button>
        <nav id="choices" aria-label="${air?'飞行指令':'驾驶场景'}" hidden></nav>
        ${button('retry','retry','重新开始 · Shift + R')}
        ${button('eye','eye','切换视角 · V')}
        ${button('pause','pause','暂停 · 空格')}
        ${button('full','expand','全屏 · F')}
      </div>
    </div>
    <div id="hud">
      <div id="reading">
        <div id="phase"></div>
        <div id="values">
         ${air?'<div class="metric">'+icon('altitude')+'<b id="metres"></b><small>m</small></div>':''}
         <div class="metric gauge">${icon('speed')}<b id="speed"></b><small>${air?'m/s':'km/h'}</small></div>
         ${air?'':'<div class="metric">'+icon('distance')+'<b id="metres"></b><small>m</small></div>'}
        </div>
      </div>
      <button id="monitor" title="切换视角 · V" aria-label="切换前视相机">
        <canvas id="sensor" width="${air?256:512}" height="${air?160:288}"></canvas>
        <span>${icon('eye')}<span id="caption">前视相机</span><time>00:00</time></span>
      </button>
    </div>
    <output id="toast" role="status"></output>
    <div id="curtain"><div class="wait"><span>${air?'进入丛林':'驶入城市'}</span><i></i></div></div>
  `)
  state.sensor=$('sensor')
  const gauge=document.querySelector('.gauge svg')
  gauge.insertAdjacentHTML('beforeend','<path stroke="#ffd18b" d="M12 13h6" id="hand"/><circle cx="12" cy="13" r="1.6" fill="#ffd18b" stroke="none"/>')
  const menu=$('choices'),choose=$('choose'),body=document.body
  let api,idle,notice,swapping=false,hidden=false,phase='',changed=-Infinity
  const go=()=>{if(isEmbed)notify('home');else location.replace('./index.html')}
  const openMenu=open=>{
    menu.hidden=!open
    choose.setAttribute('aria-expanded',String(open))
    if(!open)wake()
  }
  function wake(){
    clearTimeout(idle)
    body.classList.remove('quiet')
    if(!state.paused&&menu.hidden&&!state.failed)idle=setTimeout(()=>body.classList.add('quiet'),2700)
  }
  function showControls(){
    hidden=false;body.classList.remove('clean');wake()
  }
  function pause(active){
    state.paused=active
    state.dirty=true
    $('pause').innerHTML=icon(active?'play':'pause')
    $('pause').title=(active?'继续':'暂停')+' · 空格'
    $('pause').setAttribute('aria-label',$('pause').title)
    body.classList.toggle('paused',active)
    if(active)showControls()
    wake()
  }
  function displayLabel(index){
    state.index=index
    choose.firstElementChild.textContent=labels[index]
    ;[...menu.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===index)))
  }
  function change(index,restart=false){
    if(!api||swapping||state.failed)return
    openMenu(false)
    if(!restart){displayLabel(index);api.select(index);return}
    swapping=true;phase='';changed=-Infinity
    body.classList.add('switching')
    document.querySelector('.wait span').textContent=labels[index]
    setTimeout(()=>{
      displayLabel(index)
      pause(false)
      try{
        api.restart()
        if(air)state.ready()
      }catch(e){state.fail(e)}
    },280)
  }
  labels.forEach((label,i)=>{
    const b=document.createElement('button')
    b.textContent=label;b.insertAdjacentHTML('beforeend',icon('check'))
    b.onclick=()=>change(i)
    menu.append(b)
  })
  displayLabel(start)
  $('home').onclick=go
  $('retry').onclick=()=>change(state.index,true)
  choose.onclick=()=>openMenu(menu.hidden)
  $('pause').onclick=()=>{if(api&&!body.classList.contains('loading'))pause(!state.paused)}
  $('eye').onclick=$('monitor').onclick=()=>{
    state.fpv=!state.fpv;state.dirty=true
    body.classList.toggle('fpv',state.fpv)
    $('eye').setAttribute('aria-pressed',String(state.fpv))
    $('eye').title=state.fpv?'返回跟拍 · V':'切换视角 · V'
    $('eye').setAttribute('aria-label',$('eye').title)
    wake()
  }
  $('full').onclick=()=>{
    if(isEmbed)notify('fullscreen')
    else (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>state.toast('当前窗口不支持全屏'))
  }
  let full=false,native=false
  function expanded(on){
    full=on
    $('full').innerHTML=icon(on?'shrink':'expand')
    $('full').title=(on?'退出全屏':'全屏')+' · F'
    $('full').setAttribute('aria-label',$('full').title)
  }
  addEventListener('fullscreenchange',()=>expanded(!!document.fullscreenElement))
  addEventListener('message',e=>{
    if(e.source!==parent||e.data?.app!=='cai')return
    if(e.data.type==='present'){
      state.presented=true
      body.classList.remove('cued')
      wake()
    }
    if(e.data.type==='expanded'){
      native=!!e.data.native;expanded(!!e.data.on)
    }
  })
  addEventListener('pointerdown',e=>{
    if(!choose.contains(e.target)&&!menu.contains(e.target))openMenu(false)
    if(hidden)showControls()
  })
  for(const type of ['pointerdown','pointermove','wheel','focusin','keydown'])addEventListener(type,wake,{passive:true})
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
    if(e.code==='Escape'){
      if(full&&isEmbed&&native){notify('fullscreen')}
      else if(!menu.hidden){openMenu(false);choose.focus()}
      else if(state.fpv)$('eye').click()
      else go()
      return
    }
    if(e.code==='Space'){e.preventDefault();$('pause').click()}
    if(e.code==='KeyV')$('eye').click()
    if(e.code==='KeyF')$('full').click()
    if(e.code==='KeyR'){if(e.shiftKey)$('retry').click();else api?.reset()}
    if(e.code==='KeyL')change((state.index+1)%labels.length)
    if(e.code==='KeyB'&&!swapping&&!state.paused)api?.interrupt()
    if(e.code==='KeyH'){openMenu(false);hidden=!hidden;body.classList.toggle('clean',hidden)}
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&api&&!body.classList.contains('loading')&&!swapping)pause(true)
  })
  addEventListener('pagehide',()=>api?.dispose())
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  state.connect=callbacks=>{
    api=callbacks
    window.telemetry=()=>({...api.info(),index:state.index,paused:state.paused,fpv:state.fpv,swapping})
  }
  state.toast=text=>{
    clearTimeout(notice)
    $('toast').textContent=text;$('toast').classList.add('open')
    notice=setTimeout(()=>$('toast').classList.remove('open'),1800)
  }
  state.ready=()=>{
    if(state.failed)return
    body.classList.remove('loading','switching')
    swapping=false
    notify('ready')
    wake()
  }
  state.fail=err=>{
    console.error(err)
    state.failed=true
    api?.dispose()
    body.classList.remove('loading','switching','quiet','clean')
    body.classList.add('failed')
    document.querySelector('.wait span').textContent=typeof err==='string'?err:'三维场景加载失败，请检查图形加速'
    $('retry').onclick=()=>location.reload()
    notify('ready')
  }
  state.paint=s=>{
    state.dirty=false
    if(!s.phase)return
    const [text,mark]=s.phase
    if(text!==phase&&(!phase||s.t-changed>(air?1.35:.48)||s.contact||s.interrupted||mark==='brake'||text==='减速悬停')){
      $('phase').innerHTML=icon(mark)+'<span>'+text+'</span>'
      phase=text;changed=s.t
    }
    $('speed').textContent=s.speed.toFixed(1)
    const km=!air&&s.distance>=1000
    $('metres').textContent=km?(s.distance/1000).toFixed(2):(air?s.agl:s.distance).toFixed(1)
    $('metres').nextElementSibling.textContent=km?'km':'m'
    $('hand').setAttribute('transform','rotate('+(150+Math.min(s.speed/(air?15:100),1)*240)+' 12 13)')
    $('caption').textContent=s.interrupted?'信号中断':'前视相机'
    document.querySelector('time').textContent=number(s.t/60)+':'+number(s.t%60)
  }
  return state
}
