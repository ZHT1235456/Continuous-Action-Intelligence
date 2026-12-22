// Rectified crops of the same 512 x 288 photograph. Values here are
// camera intrinsics and physical dimensions, never positions on the map.
import {ROI} from './lamps.mjs'
export const BELOW=116,ROWS=130
const f=144/Math.tan(26*Math.PI/180),pitch=.0825
const median=a=>a.sort((x,y)=>x-y)[a.length>>1]

export function direction(sky,pair){
  if(!pair)return null
  const {x,y,span,color}=pair
  const scale=span/3.6
  const cx=x+(color==='red'?.589:color==='green'?-.589:0)*scale
  const cy=y-2.25*scale
  const radius=1.22*scale
  let white=0,blue=0,weight=0,n=0
  for(let j=Math.floor(cy-radius);j<=cy+radius;j++)
    for(let i=Math.floor(cx-radius);i<=cx+radius;i++){
      const u=(i+.5-cx)/radius,v=(j+.5-cy)/radius
      if(Math.abs(u)>.85||Math.abs(v)>.84)continue
      const k=((j-ROI.y)*ROI.w+i-ROI.x)*4
      const r=sky[k],g=sky[k+1],b=sky[k+2]
      if(b>r+46&&b>g+27)blue++
      if(r>158&&g>171&&b>165&&b-r<60&&v<.09&&v>-.61){
        white++;weight+=u
      }
      n++
    }
  if(blue<n*.23||white<3||radius<5)return null
  const centroid=weight/white
  return Math.abs(centroid)<.132?0:centroid<0?1:-1
}

function markings(lower){
  const rows=[],guides=[]
  for(let j=148;j<=244;j+=3){
    const slope=(j+.5-144)/f
    const d=1.546*(1-pitch*slope)/(pitch+slope)
    const scale=(d+1.546*pitch)/(f*Math.sqrt(1+pitch*pitch))
    const edges=[]
    let start=-1,white=-1
    for(let i=0;i<=512;i++){
      const k=((j-BELOW)*512+i)*4
      const r=lower[k],g=lower[k+1],b=lower[k+2]
      const dash=i<512&&r>159&&g>157&&b>142&&Math.max(r,g,b)-Math.min(r,g,b)<54
      if(dash&&white<0)white=i
      if(!dash&&white>=0){
        const w=scale*(i-white),y=(256-(white+i)/2)*scale
        if(w>.055&&w<.22&&Math.abs(y)<6)guides.push([d+.65,y])
        white=-1
      }
      const paint=i<512&&r>178&&g>117&&b<140&&r-b>89&&g-b>29
      if(paint&&start<0)start=i
      if(!paint&&start>=0){
        const width=(i-start)*scale
        if(width>.067&&width<.38)edges.push((256-(start+i)/2)*scale)
        start=-1
      }
    }
    for(let i=0;i<edges.length-1;i++){
      if(edges[i]-edges[i+1]<.48){
        edges.splice(i,2,(edges[i]+edges[i+1])/2)
      }
    }
    if(edges.length)rows.push([d+.65,...edges])
  }
  return {rows,guides}
}

function pedestrians(lower){
  // Upright warm fabric above dark moving legs. Use a vertical extent
  // test and reject horizontal panels, tail lamps and road paint.
  const bands=[],width=512
  for(let x=8;x<504;x++){
    let count=0,top=200,bottom=0
    for(let y=0;y<46;y++){
      const k=4*(width*y+x),r=lower[k],g=lower[k+1],b=lower[k+2]
      if(r>78&&r-g>35&&g>32&&g-b>24&&g<.75*r&&b<.42*r){
        count++;top=Math.min(top,y);bottom=y
      }
    }
    if(count<3)continue
    let a=bands.at(-1)
    if(!a||x-a.right>3){
      a={left:x,right:x,top,bottom,count:0};bands.push(a)
    }
    a.count+=count;a.right=x;a.top=Math.min(a.top,top);a.bottom=Math.max(a.bottom,bottom)
  }
  let person=null
  for(const a of bands){
    const w=a.right-a.left+1,h=a.bottom-a.top+1
    if(h<5||w<3||w>1.6*h||w>44||h>38||a.count<.19*w*h)continue
    const x=(a.left+a.right)/2
    let dark=0
    for(let y=a.bottom+1;y<a.bottom+h*.65;y++)for(let i=a.left;i<=a.right;i++){
      const k=4*(512*y+i)
      if(lower[k]+lower[k+1]+lower[k+2]<230)dark++
    }
    if(dark<w*h*.083)continue
    if(!person||a.count>person.count)person={x,w,h,count:a.count}
  }
  return person
}

// Check the continuous orange tailgate rail below the arrow board and
// the striped apron below it. Shop windows can match any single colour.
function chevrons(sky,lower){
  const warm=(x,y)=>{
    const j=4*((y-BELOW)*512+x)
    const r=lower[j],g=lower[j+1],b=lower[j+2]
    return r>120&&r-b>45&&g<.82*r
  }
  let best=null
  for(let y=117;y<=120;y++){
    let a=-1
    for(let i=169;i<344;i++){
      if(warm(i,y)){if(a<0)a=i;continue}
      if(a<0)continue
      const w=i-a,x=(a+i)*.5
      a=-1
      if(w<10||w>51)continue
      let dark=0,lit=0,apron=0,columns=0
      for(let u=Math.floor(x-w*.48);u<x+w*.48;u++){
        let hit=false
        for(let v=Math.max(98,Math.floor(118-.59*w));v<116;v++){
          const j=4*((v-ROI.y)*ROI.w+u-ROI.x)
          const r=sky[j],g=sky[j+1],b=sky[j+2]
          if(r+g+b<272)dark++
          if(r>164&&g>108&&r-b>73&&g-b>24){lit++;hit=true}
        }
        if(hit)columns++
        for(let v=121;v<122+w*.34;v++)if(warm(u,v))apron++
      }
      if(lit<5||columns<4||dark<w*1.15||apron<w*.62)continue
      const d=518/w+3.55
      if(!best||d<best.d)best={d,x}
    }
  }
  return best
}

export function streetFeatures(lower,sky,pair,previous){
  const {rows,guides}=markings(lower)
  let moving=0,red=0
  for(let j=122;j<151;j+=2)for(let i=175;i<337;i+=2){
    const k=4*((j-BELOW)*512+i),r=lower[k],g=lower[k+1],b=lower[k+2]
    if(r>75&&r>g*1.65&&r>b*1.5&&g<77)red++
    if(previous&&Math.abs(g-previous[k+1])>43&&g<68)moving++
  }
  return {rows,guides,panel:chevrons(sky,lower),sign:direction(sky,pair),person:pedestrians(lower),red,moving}
}

// Assign the two yellow boundaries to the ego carriageway. Linearise in
// the local camera frame, then use a robust near/far fit to reject outliers.
export function laneFit(rows,offset,heading,margin=0){
  const samples=[]
  for(const [d,...edges] of rows){
    const prediction=-offset-heading*d
    let best=null
    for(const edge of edges)for(const stripe of [-1.6375,5.4]){
      const y=edge-stripe*Math.sqrt(1+heading*heading)
      const err=Math.abs(y-prediction)
      if(err<.88+margin+.019*d*d&&(!best||err<best.err))best={d,y,err}
    }
    if(best)samples.push(best)
  }
  if(samples.length<5)return null
  const group=(a,b)=>{
    const pts=samples.filter(p=>p.d>=a&&p.d<b)
    if(pts.length<2)return null
    return {x:median(pts.map(p=>p.d)),y:median(pts.map(p=>p.y))}
  }
  const near=group(4,5.8),mid=group(5.8,8.6),far=group(8.6,13)
  if(!near||!mid)return null
  const m=(mid.y-near.y)/(mid.x-near.x)
  const k=far?Math.max(-.04,Math.min(.04,2*((far.y-mid.y)/(far.x-mid.x)-m)/(far.x-near.x))):0
  const slope=m-k*(mid.x+near.x)/2
  return {offset:-(near.y-slope*near.x-.5*k*near.x*near.x),heading:-Math.atan(slope),
    x:mid.x,y:mid.y,k,count:samples.length}
}
