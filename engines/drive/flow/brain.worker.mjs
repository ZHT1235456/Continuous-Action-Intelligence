import {createBrain} from '../vla/brain.mjs'

// A dedicated output channel lets physics receive the prediction even
// during a long WebGL frame. The only incoming data after bootstrap are
// camera packets checked by checkPacket.
self.onmessage=({data:{port,incoming,diffusion}})=>{
  const brain=createBrain(undefined,{diffusion})
  const run=({data})=>{
    try{
      const t=performance.now()
      const out=brain.process(data)
      out.kernel=performance.now()-t
      const buffers=out.z?[out.z.buffer,out.rawZ.buffer]:[]
      port.postMessage(out,buffers)
      if(incoming)incoming.postMessage({done:data.stamp})
      else self.postMessage({done:data.stamp})
    }catch(e){self.postMessage({error:e.message})}
  }
  if(incoming)incoming.onmessage=run
  self.onmessage=run
  self.postMessage({ready:true})
}
