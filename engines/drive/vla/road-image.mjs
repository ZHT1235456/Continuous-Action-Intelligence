import {W,TOP,HEIGHT} from './pixels.mjs'

// Camera parameters from the forward optical projection, for the cropped
// 224 x 72 input. Neither depth nor an object mask is read from the renderer.
const F=.5*HEIGHT/Math.tan(26*Math.PI/180)
const axis=(W-1)/2, horizon=(HEIGHT-1)/2-TOP-.0825*F
function at(image,x,y){
  const i=(Math.round(y)*W+Math.round(x))*3
  return (image[i]+2*image[i+1]+image[i+2])*.25
}
function bars(image,d){
  // Look for multiple separate bright bars with the same projected spacing.
  let match=0
  const near=Math.max(5,d*.67-5),far=Math.max(12,d*1.3)
  for(let y=Math.ceil(horizon+F*1.56/far);y<=Math.min(62,horizon+F*1.56/near);y++){
    const px=(y-horizon)/1.56,step=.9*px
    if(step<2.4)continue
    const left=Math.max(1,axis-4.9*px),right=Math.min(W-2,axis+1.55*px)
    for(let base=left;base<left+step;base+=.7){
      let hits=0
      for(let x=base;x<right;x+=step){
        const a=at(image,x,y),b=at(image,x+step*.5,y)
        if(a>143&&a-b>31)hits++
      }
      match=Math.max(match,hits)
    }
  }
  return match
}

export function roadFrames(){
  let previous=null
  return (rgb,stamp,ego,objects)=>{
    const d=objects[6].d,dt=(stamp-(previous?.stamp??stamp))*.01
    const stripes=objects[6].p>.35&&d<65?bars(rgb,d):0
    let motion=0,edge=0,occupancy=0
    if(previous&&dt>.04&&dt<.42&&d>=6&&d<=52){
      // Reproject points at the estimated junction into the prior frame.
      // A transverse target crosses the predicted static background.
      const old=previous.rgb,s=F/d,b=F/(d+ego.v*dt)
      for(let j=-13;j<=13;j++){
        let dark=0,changed=0,significant=0
        for(let u=-3;u<=3;u++)for(let k=1;k<=5;k++){
          const l=j*.31+u*.22,h=k*.204
          const x=axis+l*s,y=horizon+h*s
          if(x<1||x>=W-1)continue
          const a=at(rgb,x,y),ref=at(old,axis+(l-ego.vy*dt)*b,horizon+h*b)
          if(a<80)dark++
          if(Math.abs(ref-a)>29)changed++
          if(ref-a>33&&a<82)significant++
        }
        occupancy=Math.max(occupancy,dark)
        edge=Math.max(edge,changed)
        if(dark>=13)motion=Math.max(motion,significant)
      }
    }
    previous={stamp,rgb}
    return {stripes,motion,edge,occupancy}
  }
}
