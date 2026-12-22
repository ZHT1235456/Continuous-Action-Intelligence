import {JunglePolicy} from '../models/jungle-policy.mjs'
let epoch,net
self.onmessage=({data:{id,buf,input,stamp}})=>{
  if(epoch!==id){epoch=id;net=new JunglePolicy()}
  const a=net.read(new Uint8Array(buf),input)
  self.postMessage({a,id,stamp})
}
