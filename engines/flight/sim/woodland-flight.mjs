import {Cruise} from './cruise.mjs'
import {intents} from '../models/forest-observation.mjs'
export function woodlandFlight(seed=702,order=intents[0]){
 const f=new Cruise({p:[0,0,2.68],yaw:0,seed,order})
 f.mission='jungle'
 f.motion.underCanopy=true
 return f
}
