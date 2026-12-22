import './home.css'
import {icon} from './icons.mjs'

const $=id=>document.getElementById(id)
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
const entries={drive:'无人车自动驾驶',flight:'无人机丛林穿越'}
let frame,which,timer,deadline,opening
let phase='home'
const launch=$('launch'),menu=$('menu')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const duration=ms=>motion.matches?0:ms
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
// Match the live menu tile exactly, including hover zoom and portrait layout.
// Both transitions use the same artwork and never stretch its aspect ratio.
function matchTile(){
  const tile=$(which)
  const box=tile.getBoundingClientRect()
  const pic=tile.querySelector('img').getBoundingClientRect()
  const w=innerWidth,h=innerHeight
  const vars={
    crop:[box.top,w-box.right,h-box.bottom,box.left].map(n=>n+'px').join(' '),
    zoom:pic.width/Math.max(w,h)||1,
    dx:pic.left+pic.width/2-w/2+'px',
    dy:pic.top+pic.height/2-h/2+'px',
    tx:box.left+'px',ty:box.bottom-h+'px'
  }
  for(const [key,value] of Object.entries(vars))launch.style.setProperty('--'+key,value)
}
function route(){
  const page=location.hash.slice(1)
  if(phase==='leaving')return
  if(frame){
    if(page!==which)leave()
    return
  }
  if(!Object.hasOwn(entries,page))return
  phase='loading'
  which=page
  document.title=entries[page]+' · 连续动作智能'
  const tile=$(page)
  const title=tile.querySelector('.caption').cloneNode(true)
  title.querySelector('.enter').remove()
  $('titlecard').replaceChildren(title)
  $('still').replaceChildren(tile.querySelector('img').cloneNode())
  $('notice').textContent=''
  launch.dataset.scene=page
  // Resolve the next tile while the overlay is still detached from layout.
  // Otherwise the second launch animates from the previous tile's crop.
  matchTile()
  launch.hidden=false
  menu.inert=true
  $('cancel').focus({preventScroll:true})
  // Commit the initial geometry before starting compositor transitions.
  void launch.offsetWidth
  launch.classList.add('wide')
  if(!motion.matches)launch.animate([{opacity:0},{opacity:1}],{duration:130,easing:'ease-out'})
  opening=performance.now()
  frame=document.createElement('iframe')
  frame.title=entries[page]
  frame.allowFullscreen=true
  frame.src='./'+page+'.html'
  frame.tabIndex=-1
  document.body.append(frame)
  deadline=setTimeout(()=>{
    $('notice').textContent='场景未能加载，请返回首页重试'
  },30000)
}
function reveal(){
  if(phase!=='loading')return
  clearTimeout(deadline)
  phase='ready'
  timer=setTimeout(()=>{
    phase='live'
    document.body.classList.add('live')
    frame.contentWindow.postMessage({app:'cai',type:'present'},'*')
    frame.focus()
    update()
    launch.classList.add('dissolve')
    timer=setTimeout(()=>{launch.hidden=true},duration(850))
  },Math.max(0,duration(830)-(performance.now()-opening)))
}
function leave(){
  const visible=phase==='live'
  phase='leaving'
  clearTimeout(deadline)
  clearTimeout(timer)
  $('notice').textContent=''
  launch.classList.add('returning')
  matchTile()
  launch.hidden=false
  void launch.offsetWidth
  launch.classList.remove('dissolve')
  timer=setTimeout(()=>{
    // Keep the rendered scene underneath until the cover is opaque.
    document.body.classList.remove('live')
    frame.remove()
    frame=null
    launch.classList.remove('wide')
    document.title='连续动作智能 · CAI'
    timer=setTimeout(()=>{
      launch.hidden=true
      launch.classList.remove('returning')
      menu.inert=false
      $(which).focus({preventScroll:true})
      which=null
      phase='home'
      route()
    },duration(630))
  },visible?duration(385):0)
}
addEventListener('resize',()=>{if(which&&phase!=='live')matchTile()})
function back(){
  if(phase==='leaving')return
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
      reveal()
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
  if(phase!=='home')return
  if(e.code==='ArrowRight'||e.code==='ArrowDown')$('flight').focus()
  if(e.code==='ArrowLeft'||e.code==='ArrowUp')$('drive').focus()
  if(e.code==='Digit1')$('drive').click()
  if(e.code==='Digit2')$('flight').click()
})
update()
route()
