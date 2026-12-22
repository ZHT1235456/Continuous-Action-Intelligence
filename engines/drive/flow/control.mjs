import {Receiver as Base} from '../vla/control.mjs'
import {ActionFlow} from './action-flow.mjs'
import {Dynamics,learnedModes} from './dynamics.mjs'
import {Outcome,outcomeModes} from './outcome.mjs'
import {videoFeatures} from './features.mjs'
import {track} from '../sim/physics.mjs'
export {readAction} from '../vla/control.mjs'

// Only the flow branch owns an evolving action state. The standard
// receiver continues to enforce packet order, health, and expiration.
export class Receiver extends Base {
  constructor(life,enable=false,chunk=false,mode=null){
    super(life)
    this.net=outcomeModes.includes(mode)?new Outcome(mode):learnedModes.includes(mode)?new Dynamics(mode):null
    this.flow=enable||this.net?new ActionFlow():null
    this.chunk=chunk
    this.nextBlock=0
  }
  accept(packet,k,filter){
    if(this.chunk){
      if(packet.stamp<this.nextBlock)return false
      this.nextBlock=50*(1+Math.floor(packet.stamp/50))
    }
    let v
    if(this.net&&!packet.fault){
      const objects=packet.visual?.objects
      if(Array.isArray(objects)&&objects.length===7&&objects.every(Boolean))v=videoFeatures(packet.visual)
      if(!v||!v.every(Number.isFinite))packet={...packet,fault:'invalid'}
    }
    const errors=this.errors
    const ok=super.accept(packet,k)
    if(this.net&&this.errors!==errors)this.net.reset()
    if(ok&&this.net){
      const {stamp,z}=this.plan
      this.plan.learned=this.net.step({k:stamp,z,v},packet.command,k,this.feedback,this.flow)
    }
    if(ok)filter?.(this.plan)
    if(ok)this.flow?.start(this.plan,k)
    return ok
  }
  sample(ego,k){
    if(!this.flow||!this.plan||k-this.plan.stamp>=this.life||k<this.plan.stamp)return super.sample(ego,k)
    const {a,vy}=this.flow.current
    const hard=!!this.plan.visual.crossing?.urgent&&a<-4.6
    return {...track({v:ego.v,psi:ego.psi},a,vy,hard),vy,valid:true,override:false,hard,cautious:false,
      source:'rgb',reason:''}
  }
}
