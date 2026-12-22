import {weights,gru,dense,sigmoid} from './network.mjs'
import {KINDS} from './eye.mjs'
const clip=(v,a=-2,b=2)=>Math.max(a,Math.min(b,v))

export function visionToken(raw,{v,vy,lateral}){
  const t=new Float32Array(25)
  for(let i=0;i<22;i++)t[i]=clip(raw[i]/(i<7||i===21?5:1))
  t[22]=v/16;t[23]=vy/2;t[24]=lateral/3.6
  return t
}
export function historyNet(model){
  if(model.kind!=='clip-gru-v1')throw Error('Invalid clip model')
  const r=weights(model.data)
  const memory=gru(r,model.inDim,model.hidden)
  const h=dense(r,model.inDim+model.hidden,model.width)
  const head=dense(r,model.width,model.outDim,false)
  r.end()
  const temp=new Float32Array(model.inDim+model.hidden)
  return tokens=>{
    if(tokens.length!==model.frames)throw Error('Clip length')
    temp.set(tokens.at(-1));temp.set(memory(tokens),model.inDim)
    const raw=head(h(temp)).slice()
    return {raw,objects:KINDS.map((kind,i)=>({kind,p:sigmoid(raw[i]),d:clip(22*Math.exp(raw[7+i]),2,120),
        lateral:3.6*raw[14+i]})),speed:clip(raw[21]*16,0,27)}
  }
}

export function windowed(model,ablate=false){
  const predict=historyNet(model)
  let history=[],last=-Infinity
  return {
    reset(){last=-Infinity;history=[]},
    step(raw,ego,stamp){
      if(stamp<=last)throw Error('Out-of-order image')
      const x=visionToken(raw,ego)
      if(stamp-last>28||ablate)history=[]
      last=stamp
      history.push(x)
      if(history.length>model.frames)history.shift()
      const padded=Array(model.frames-history.length).fill(history[0]).concat(history)
      return {...predict(padded),count:history.length}
    }
  }
}
