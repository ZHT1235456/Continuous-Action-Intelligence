import {streetFeatures,ROWS} from './street-eye.mjs'
import {ROI,serviceBoard,signalFromPixels} from './lamps.mjs'
import {roadFrames} from './road-image.mjs'
import {eyeNet} from './eye.mjs'
import {walkNet,crossingEvidence,approach} from './walk.mjs'
import pedestrian from './walk.json' with {type:'json'}
import {windowed} from './history.mjs'
import {bounded,actionNet,actorInput,COMMANDS} from './action.mjs'
import {pixelStamp,RGB} from './pixels.mjs'
import {motionFilter,projectMotion} from './motion.mjs'
import encoder from './eye.json' with {type:'json'}
import temporal from './history.json' with {type:'json'}
import actor from './pilot.json' with {type:'json'}

// All learned components execute on this side of a narrow worker
// boundary. No road object, seed, episode, scenario name or truth API.
export const NETWORK_SIZE=encoder.parameters+temporal.parameters+actor.parameters+pedestrian.parameters
export const makeEngines=()=>({vision:eyeNet(encoder),drive:actionNet(actor),walk:walkNet(pedestrian)})
const names=['truck','lead','left','ped','cross','walk','junction']
const confidence=u=>1/(1+Math.exp(-u))
export function combine(eye,clip){
  return names.map((kind,i)=>{
    const e=eye.raw,t=clip.raw
    return {kind,p:.43*confidence(e[i])+.57*confidence(t[i]),
      d:22*Math.exp(bounded(.42*e[7+i]+.58*t[7+i],-2.2,1.65)),
      lateral:bounded(3.6*(.42*e[14+i]+.58*t[14+i]),-7,7)}
  })
}
function cameraHealth(rgb){
  let s=0,ss=0
  for(let i=0;i<rgb.length;i+=9){
    const y=rgb[i]+2*rgb[i+1]+rgb[i+2];s+=y;ss+=y*y
  }
  const n=rgb.length/9
  return ss/n-(s/n)**2>16*6**2
}
export const sensorKeys=['command','ego','rgb','stamp']
export const instrumentKeys=['a','cruise','lateral','v','vy']
export function checkPacket(packet){
  const keys=packet?.lower!==undefined?['command','ego','lower','rgb','sky','stamp']:packet?.sky===undefined?sensorKeys:['command','ego','rgb','sky','stamp']
  if(!packet||Object.keys(packet).sort().join()!==keys.join())throw Error('Invalid camera interface')
  if(packet.lower!==undefined&&(!(packet.lower instanceof Uint8ClampedArray)||packet.lower.length!==512*ROWS*4||!packet.sky))
    throw Error('Invalid road camera crop')
  if(packet.sky!==undefined&&(!(packet.sky instanceof Uint8ClampedArray)||packet.sky.length!==ROI.w*ROI.h*4))
    throw Error('Invalid upper camera crop')
  const {ego,rgb,command,stamp}=packet
  if(!ego||Object.keys(ego).sort().join()!==instrumentKeys.join()||!instrumentKeys.every(k=>Number.isFinite(ego[k])))
    throw Error('Invalid odometry')
  if(!Number.isInteger(stamp)||stamp<0||!(rgb instanceof Uint8Array)||rgb.length!==RGB||typeof command!=='string')
    throw Error('Invalid RGB packet')
}
export function createBrain(engines=makeEngines(),{repeatFrame=false,motion=true,refine=motion}={}){
  const road=roadFrames()
  const {vision,drive}=engines
  const memory=windowed(temporal,repeatFrame)
  const filter=motionFilter()
  const curb=crossingEvidence(engines.walk)
  let previousLower,lang,prev=-1,lastTag='',sameSince=0,locked=false,count=0,votes=0
  return {
    process(packet){
      checkPacket(packet)
      const {stamp,ego,rgb,command}=packet
      if(stamp<=prev)throw Error('Old frame')
      const tag=pixelStamp(rgb)
      if(lastTag!==tag||ego.v<1)sameSince=stamp
      lastTag=tag
      const frozen=stamp-sameSince>=38
      if(!cameraHealth(rgb)||frozen){
        memory.reset();filter.reset();curb.reset();votes=0;prev=stamp
        return {stamp,tag,fault:frozen?'frozen':'blank',command}
      }
      const first=prev<0
      if(lang?.text!==command){
        lang=drive.encode(command)
        votes=0
      }
      if(locked&&ego.lateral>2.9){locked=false;votes=0}
      const image=vision(rgb)
      const clip=memory.step(image.raw,ego,stamp)
      const objects=combine(image,clip)
      if(repeatFrame)curb.reset()
      const crossing=refine?curb.update(rgb,objects,ego,stamp):null
      const velocity=motion&&!repeatFrame?filter.step(stamp,objects,ego,clip.speed,locked):{speed:clip.speed}
      const x=actorInput(objects,velocity.speed,image.brake,ego,locked)
      const {z,commit}=drive.predict(x,lang)
      const p=objects[0].p
      // A lane change is latched only after two successive positive
      // decisions. A momentary loss of the truck must not reverse steering.
      if(!locked){
        if(commit>.60&&p>.62&&ego.lateral<1.6)votes++
        else votes=0
        if(votes>=2)locked=true
      }
      const rawZ=z.slice()
      approach(z,crossing,velocity,objects,image,ego,lang,drive)
      projectMotion(z,velocity,objects,ego,lang,drive,actorInput)
      for(let i=0;i<24;i+=2){
        z[i]=bounded(z[i],-8.6/7,2.55/7)
        if(Math.abs(z[i])<.014)z[i]=0
        z[i+1]=bounded(z[i+1],-1,1)
        if(!locked||Math.abs(z[i+1])<.035)z[i+1]=0
      }
      const id=lang.index
      const light=signalFromPixels(packet.sky,!!packet.lower)
      const street=packet.lower?streetFeatures(packet.lower,packet.sky,light,previousLower):null
      previousLower=packet.lower
      const visual={light,street,board:serviceBoard(packet.sky),road:road(rgb,stamp,ego,objects),stamp,tag,frames:clip.count,objects,crossing,velocity,speed:clip.speed,brake:image.brake,
        lang:COMMANDS[id].id,confidence:lang.p[id],commit,locked,command,call:++count,
        rawA:rawZ[0]*7,rawVy:rawZ[1]*2,first}
      prev=stamp
      return {stamp,tag,visual,z,rawZ,command}
    }
  }
}
