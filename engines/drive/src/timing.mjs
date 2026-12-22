// Presentation intervals of the browser's animation callbacks. None of
// these values are estimates of the controller's delay or the GPU timer.
export function summarizeIntervals(values){
  const sorted=[...values].sort((a,b)=>a-b)
  if(!values.length||sorted.some(x=>!(x>0)||!Number.isFinite(x)))throw Error('Invalid presentation intervals')
  const elapsedMs=sorted.reduce((a,b)=>a+b,0)
  const percentile=p=>sorted[Math.ceil(p*sorted.length)-1]
  return {frames:values.length,elapsedMs,fps:values.length*1000/elapsedMs,medianMs:percentile(.5),
    p95Ms:percentile(.95),p99Ms:percentile(.99),maxMs:sorted.at(-1),
    over50ms:sorted.filter(x=>x>50).length}
}
// Limit only the interactive drawing buffer. A full-resolution film or
// camera export creates its own exact-size target independently of DPR.
export function displayScale(w,h,ratio,mode){
  const pixels=Math.max(1,w*h)
  const ceiling=mode==='smooth'?1280*720:4096*2160
  return Math.min(1.65,ratio||1,Math.sqrt(ceiling/pixels))
}
