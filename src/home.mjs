import './home.css'
import {icon} from './icons.mjs'

const $=id=>document.getElementById(id)
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
const entries={drive:'无人车自动驾驶',flight:'无人机丛林穿越'}
let frame,which,timer
const invoke=window.__TAURI__?.core?.invoke
let desktopFull=!!invoke
async function expand(){
  if(invoke){
    desktopFull=await invoke('set_presentation',{enabled:!desktopFull})
    update()
    return
  }
  const action=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  action.catch(()=>{ $('expand').title='当前窗口不支持全屏' })
}
function update(){
  const on=invoke?desktopFull:!!document.fullscreenElement
  $('expand').innerHTML=icon(on?'shrink':'expand')
  $('expand').title=(on?'退出全屏':'全屏')+' · F'
  $('expand').setAttribute('aria-label',$('expand').title)
  frame?.contentWindow?.postMessage({app:'cai',type:'expanded',on,native:!!invoke},'*')
}
function route(){
  const page=location.hash.slice(1)
  if(frame&&page===which)return
  clearTimeout(timer)
  frame?.remove()
  frame=null
  document.body.classList.remove('live')
  $('launch').hidden=true
  $('menu').inert=false
  if(!Object.hasOwn(entries,page)){
    document.title='连续动作智能 · CAI'
    if(which)$(which).focus({preventScroll:true})
    which=null
    return
  }
  which=page
  document.title=entries[which]+' · 连续动作智能'
  $('menu').inert=true
  $('launch').hidden=false
  $('launch').querySelector('span').textContent=which==='flight'?'进入丛林':'驶入城市'
  $('cancel').focus({preventScroll:true})
  frame=document.createElement('iframe')
  frame.title=entries[which]
  frame.allowFullscreen=true
  frame.src='./'+which+'.html'
  frame.tabIndex=-1
  document.body.append(frame)
  timer=setTimeout(()=>{
    $('launch').querySelector('span').textContent='场景未能加载，请返回首页重试'
  },30000)
}
function back(){
  if(history.state?.fromHome)history.back()
  else{history.replaceState(null,'',location.pathname+location.search);route()}
}
for(const el of document.querySelectorAll('#menu a')){
  el.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return
    e.preventDefault()
    history.pushState({fromHome:true},'',el.getAttribute('href'))
    route()
  }
}
$('expand').onclick=expand
$('cancel').onclick=back
addEventListener('popstate',route)
addEventListener('hashchange',route)
addEventListener('fullscreenchange',update)
addEventListener('message',e=>{
  if(!frame||frame.contentWindow!==e.source||e.data?.app!=='cai')return
  switch(e.data.type){
    case 'ready':
      clearTimeout(timer)
      document.body.classList.add('live')
      $('launch').hidden=true
      frame.focus()
      update()
      break
    case 'home':back();break
    case 'fullscreen':expand();break
  }
})
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  if(e.code==='Escape'&&desktopFull)expand()
  else if(e.code==='Escape'&&frame)back()
  if(e.code==='KeyF')expand()
  if(frame)return
  if(e.code==='ArrowRight'||e.code==='ArrowDown')$('flight').focus()
  if(e.code==='ArrowLeft'||e.code==='ArrowUp')$('drive').focus()
  if(e.code==='Digit1')$('drive').click()
  if(e.code==='Digit2')$('flight').click()
})
update()
route()
