// The only visual measurement used by the driving policy is RGB read back
// from the forward optical canvas, after lens processing and before any HUD.
import {BELOW,ROWS} from './street-eye.mjs'
import {ROI} from './lamps.mjs'
export const W=224,H=72,TOP=32,HEIGHT=126,RGB=W*H*3
export function pixelReader(){
  const c=typeof document==='undefined'?new OffscreenCanvas(W,HEIGHT):document.createElement('canvas')
  c.width=W;c.height=HEIGHT
  const g=c.getContext('2d',{willReadFrequently:true,alpha:false})
  g.imageSmoothingEnabled=true
  g.imageSmoothingQuality='high'
  return {canvas:c,lower(source){
    return source.getContext('2d').getImageData(0,BELOW,512,ROWS).data
  },sky(source){
    const {x,y,w,h}=ROI
    return source.getContext('2d').getImageData(x,y,w,h).data
  },read(source){
    g.drawImage(source,0,0,W,HEIGHT)
    const u=g.getImageData(0,TOP,W,H).data,rgb=new Uint8Array(RGB)
    for(let i=0,j=0;i<u.length;i+=4){
      rgb[j++]=u[i];rgb[j++]=u[i+1];rgb[j++]=u[i+2]
    }
    return rgb
  }}
}
export function pixelStamp(u){
  // A quick reproducibility tag, not a security primitive.
  let x=2166136261
  for(let i=0;i<u.length;i++)x=Math.imul(x^u[i],16777619)
  return (x>>>0).toString(16).padStart(8,'0')
}
