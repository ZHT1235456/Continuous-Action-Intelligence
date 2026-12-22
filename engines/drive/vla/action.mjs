import {weights,dense,gru,sigmoid} from './network.mjs'
import commands from './commands.json' with {type:'json'}
export const COMMANDS=commands
export const commandFor=id=>(commands.find(c=>c.id===id)??commands[0]).prompt
export const bounded=(v,a,b)=>Math.min(b,Math.max(a,v))
export function actionNet(model){
  if(model.kind!=='text-action-v1')throw Error('Invalid text/action policy')
  const reader=weights(model.data)
  const {vocab,wordDim,textHidden,classes}=model
  const emb=reader.read((Object.keys(vocab).length+1)*wordDim)
  const runText=gru(reader,wordDim,textHidden)
  const classifier=dense(reader,textHidden,classes,false)
  let size=model.inputs+classes
  const features=new Float32Array(size)
  const layers=model.widths.map((units,i)=>{
    const fn=dense(reader,size,units,i!==model.widths.length-1);size=units;return fn
  })
  reader.end()
  function encode(text){
    const chars=String(text).replace(/[^\u4e00-\u9fff]/g,'')
    if(!chars||chars.length>50)throw Error('无效驾驶指令')
    const tokens=Array.from(chars,c=>{
      const start=(vocab[c]??0)*wordDim
      return emb.subarray(start,start+wordDim)
    })
    const scores=classifier(runText(tokens))
    const top=Math.max(...scores)
    const p=Array.from(scores,x=>Math.exp(x-top)),sum=p.reduce((a,b)=>a+b)
    return {p:p.map(x=>x/sum),index:scores.indexOf(top),text}
  }
  function predict(x,lang){
    if(x.length!==model.inputs)throw Error('Invalid action observation')
    features.set(x)
    features.set(lang.p,model.inputs)
    let z=features
    for(const layer of layers)z=layer(z)
    if(!z.every(Number.isFinite))throw Error('Invalid action response')
    return {z:z.slice(0,24),commit:sigmoid(z[24]),raw:z.slice()}
  }
  // The UI may show how this exact network interprets a phrase.
  // Only the original string crosses into the driving worker.
  function inspect(text){
    const chars=text.replace(/[^\u4e00-\u9fff]/g,'')
    const known=Array.from(chars).filter(c=>Object.hasOwn(vocab,c)).length
    if(chars.length<2||text.length>44||!known||/[^\u4e00-\u9fff ，。！？、,.!?]/u.test(text))return null
    const {index,p}=encode(text)
    return {index,label:commands[index].label,score:p[index],coverage:known/chars.length}
  }
  return {encode,predict,inspect}
}

// Input to the temporal and action models is in the vehicle frame.
// Lateral displacement is integrated from the ego velocity instrument.
export function actorInput(objects,speed,brake,ego,locked){
  const x=new Float32Array(26)
  for(let i=0;i<7;i++){
    const {p,d}=objects[i]
    x[i]=bounded((p-.38)*4,0,1)
    x[7+i]=Math.min(d,90)/40*x[i]
    if(i>0&&i<4)x[13+i]=objects[i].lateral/3.6*x[i]
  }
  x[17]=speed/16*x[1]
  x[18]=brake*x[1]
  x[19]=ego.v/16;x[20]=(ego.cruise-ego.v)/6;x[21]=ego.vy/2
  x[22]=ego.lateral/3.6;x[23]=+locked;x[24]=ego.a/8;x[25]=(speed-ego.v)/12*x[1]
  return x
}
