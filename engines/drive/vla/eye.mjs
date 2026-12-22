import {W,H} from './pixels.mjs'
import {weights,conv3,dense,sigmoid} from './network.mjs'
export const KINDS=['truck','lead','left','ped','cross','walk','junction']
export function imageNetwork(model){
  const reader=weights(model.data)
  let w=model.w,h=model.h,c=3
  const layers=model.channels.map((n,i)=>{
    const step=model.strides[i]
    const op=conv3(reader,w,h,c,n,step)
    w=Math.ceil(w/step);h=Math.ceil(h/step);c=n
    return op
  })
  const features=dense(reader,w*h*c,model.hidden)
  const predict=dense(reader,model.hidden,model.outputs,false)
  reader.end()
  const size=model.w*model.h*3
  const input=new Float32Array(size)
  return rgb=>{
    if(!(rgb instanceof Uint8Array)||rgb.length!==size)throw Error('Invalid camera data')
    for(let i=0;i<size;i++)input[i]=(rgb[i]-112)/64
    let x=input
    for(const layer of layers)x=layer(x)
    const pooled=features(x)
    const raw=predict(pooled)
    if(!raw.every(Number.isFinite))throw Error('Invalid RGB activations')
    return {raw:raw.slice(),embedding:pooled.slice()}
  }
}
export function eyeNet(model){
  if(model.kind!=='rgb-v1'||model.w!==W||model.h!==H||KINDS.join()!==model.classes.join())throw Error('Invalid camera model')
  const vision=imageNetwork(model)
  return rgb=>{
    const {raw,embedding}=vision(rgb)
    return {raw,embedding,objects:KINDS.map((kind,i)=>({
      kind,p:sigmoid(raw[i]),d:Math.min(120,Math.max(2,22*Math.exp(raw[i+7]))),
      lateral:3.6*raw[i+14]
    })),brake:sigmoid(raw[21]),lane:3.6*raw[22],yaw:raw[23]/6,evening:sigmoid(raw[24])}
  }
}
