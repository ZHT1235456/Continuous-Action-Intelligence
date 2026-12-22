// Calibrated pinhole detector for the simulator's paired signal heads.
// The upper crop is taken before the road network's 224 px resize.
// No map, world clock or controller phase is available in this module.
export const ROI={x:136,y:20,w:240,h:96}
const focal=144/Math.tan(26*Math.PI/180),pitch=.0825
const deltaHeight=5.6-1.56,spacing=3.6
const setback=8.2+6.57+2.31-.65-.205

// A dark direction board with dense amber arrows is an independent visual
// cue when the truck classifier is uncertain against a steel bridge.
export function serviceBoard(rgba){
  if(!rgba)return false
  let lit=0,columns=0,dark=0
  for(let x=242;x<270;x++){
    let column=false
    for(let y=101;y<116;y++){
      const j=4*((y-ROI.y)*ROI.w+x-ROI.x)
      const r=rgba[j],g=rgba[j+1],b=rgba[j+2]
      if(r>166&&g>112&&r-b>77&&g-b>23){lit++;column=true}
      if(r+g+b<231)dark++
    }
    if(column)columns++
  }
  return lit>=10&&columns>=6&&dark>=55
}

export function signalFromPixels(rgba,urban=false){
  if(!rgba)return null
  const {w,h}=ROI
  const mask=new Uint8Array(w*h)
  for(let p=0;p<mask.length;p++){
    const j=4*p,r=rgba[j],g=rgba[j+1],b=rgba[j+2]
    if(r>204&&r-g>22&&r-b>65)mask[p]=1
    else if(g>181&&g-r>21&&g-b>17)mask[p]=2
  }
  const blobs=[],stack=[]
  for(let p=0;p<mask.length;p++){
    const kind=mask[p]
    if(!kind)continue
    let ax=0,ay=0,count=0,peak=0
    stack.push(p);mask[p]=0
    while(stack.length){
      const j=stack.pop()
      count++;ax+=j%w;ay+=Math.floor(j/w)
      peak=Math.max(peak,rgba[4*j+1])
      for(const k of [j-1,j+1,j-w,j+w]){
        if(mask[k]!==kind||Math.abs(k%w-j%w)>1)continue
        mask[k]=0;stack.push(k)
      }
    }
    if(count<2||count>210)continue
    const color=kind===2?'green':peak>=181?'amber':'red'
    const x=ROI.x+ax/count+.5,y=ROI.y+ay/count+.5
    const slope=(144-y)/focal
    const depth=deltaHeight*(1+pitch*slope)/(slope-pitch)
    if(depth>12&&depth<96)blobs.push({x,y,count,color,depth})
  }
  let best=null
  for(const a of blobs)for(const b of blobs){
    if(a.color!==b.color||b.x<=a.x||Math.abs(a.y-b.y)>2.4)continue
    const depth=(a.depth+b.depth)/2
    const expected=focal*spacing*Math.sqrt(1+pitch*pitch)/(depth-deltaHeight*pitch)
    if(Math.abs(b.x-a.x-expected)>1.75+.08*expected)continue
    if(Math.max(a.count,b.count)>.037*expected*expected+2||Math.min(a.count,b.count)<.004*expected*expected)continue
    if(Math.max(a.count,b.count)>4*Math.min(a.count,b.count))continue
    // Reject unrelated illuminated windows, brake lights and side approaches.
    if(Math.abs((a.x+b.x)/2-256)>expected*.96+45)continue
    // A truck arrow is a dense panel of emitters. The two lamps over the
    // through lanes have quiet image space above and between them.
    if(a.color==='amber'&&blobs.some(p=>p!==a&&p!==b&&p.color==='amber'&&
      p.x>a.x-.4*expected&&p.x<b.x+.4*expected&&Math.abs(p.y-a.y)<.42*expected))continue
    // The unlit lenses must lie inside dark housings on both sides.
    const backplate=blob=>{
      const dx=blob.color==='red'?.255:blob.color==='green'?-.255:.17
      const x=Math.floor(blob.x-ROI.x+dx*expected),y=Math.floor(blob.y-ROI.y)
      const j=4*(x+w*y)
      return x>=0&&x<w&&rgba[j]+rgba[j+1]+rgba[j+2]<545
    }
    if(!backplate(a)||!backplate(b))continue
    const d=depth-setback-(urban?17.38:0)
    if(!best||d<best.d)best={color:a.color,d,...(urban?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:b.x-a.x}:{})}
  }
  return best
}
