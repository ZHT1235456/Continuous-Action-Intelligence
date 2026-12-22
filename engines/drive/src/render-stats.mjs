import {summarizeIntervals} from './timing.mjs'
// Optional, DOM-visible rendering telemetry. It never enters the policy input,
// the simulation clock, the raw camera export or the experiment results.
export function renderStats(container,renderer){
  if(new URLSearchParams(location.search).get('stats')!=='1')return {begin(){},end(){},tick(){},start(){}}
  const output=document.createElement('output')
  output.setAttribute('aria-label','渲染性能')
  output.style.cssText='position:absolute;left:16px;top:38%;z-index:12;color:white;background:rgba(13,19,25,.84);border:1px solid #fff3;padding:8px 12px;border-radius:10px;pointer-events:none;font:12px/1.5 Consolas,monospace;white-space:pre;letter-spacing:0'
  container.append(output)
  renderer.info.autoReset=false
  let previous=0,last=0,samples=[],record=null
  const save=document.createElement('button')
  save.style.cssText='pointer-events:auto;display:block;margin:5px 0 0;color:#bcdffb;font-size:11px'
  save.textContent='保存本轮渲染计时'
  save.onclick=()=>{
    const link=document.createElement('a')
    link.download='CAI-render-'+record.profile+'-'+record.width+'x'+record.height+'.json'
    link.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  let locked=false,start=0,requested=0
  return {
    start(info){
      locked=false
      const {width,height}=renderer.domElement
      requested=performance.now()
      record={...info,width,height,profile:info.quality+(info.video?'-dual':'-single'),
        playRequestedMs:Math.round(requested),firstCallbackMs:null,
        intervalsMs:[],atTick:[],calls:[],triangles:[]}
      save.remove()
      start=0
    },
    tick(now,k,end){
      if(locked||!record)return
      // Startup is measured separately, relative to navigation and play.
      if(!start)record.firstCallbackMs=Math.round((performance.now()-requested)*10)/10
      if(start>0&&now>start){
        record.intervalsMs.push(Math.round((now-start)*1000)/1000)
        record.atTick.push(Math.min(end,Math.floor(k)))
        record.calls.push(renderer.info.render.calls)
        record.triangles.push(renderer.info.render.triangles)
      }
      start=now
      if(k>=end&&record.intervalsMs.length){
        locked=true
        const s=summarizeIntervals(record.intervalsMs)
        record.summary=s
        output.textContent='本轮 '+s.fps.toFixed(1)+' fps   P95 '+s.p95Ms.toFixed(1)+' ms\n'+
          '最长 '+s.maxMs.toFixed(1)+' ms   超过 50 ms 共 '+s.over50ms+' 帧'
        output.append(save)
      }
    },
    begin(){renderer.info.reset()},
    end(){
      if(locked)return
      const now=performance.now(),d=now-previous
      previous=now
      if(d>500||!last){samples=[];last=now}
      else samples.push(d)
      if(samples.length>0&&now-last<1220)return
      const avg=samples.reduce((a,b)=>a+b,0)/samples.length
      const p95=samples.toSorted((a,b)=>a-b)[Math.ceil(samples.length*.95)-1]
      const {calls,triangles}=renderer.info.render
      const {width,height}=renderer.domElement
      output.textContent=(avg?(1000/avg).toFixed(1)+' fps   P95 '+p95.toFixed(1)+' ms':'静帧')+
        '  '+width+' × '+height+'\n'+calls+' calls   '+(triangles/1e6).toFixed(2)+' M triangles'
      samples=[];last=now
    }
  }
}
