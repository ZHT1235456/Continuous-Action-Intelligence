import {imageNetwork} from './eye.mjs'
import {walkPixels,WALK_W,WALK_H} from './walk-input.mjs'
import {actorInput,bounded} from './action.mjs'
import {sigmoid} from './network.mjs'

// This network is trained on pairs with a matching road and camera pose.
// At inference the only input is a single crop of the actual RGB sample.
export function walkNet(model){
  if(model.kind!=='walk-rgb-v1'||model.w!==WALK_W||model.h!==WALK_H)throw Error('Invalid crossing encoder')
  const infer=imageNetwork(model)
  return rgb=>{
    const {raw}=infer(walkPixels(rgb))
    return {p:sigmoid(raw[0]),d:16*Math.exp(bounded(raw[1],-1.55,1.55)),
      lateral:bounded(raw[2]*3.6,-4,3),raw}
  }
}
export function crossingEvidence(estimate){
  let last=-Infinity,occupied=-Infinity,free=0,weak=0,range=null,speed=0
  function reset(){last=occupied=-Infinity;free=0;weak=0;range=null;speed=0}
  function update(rgb,objects,ego,stamp){
    if(stamp-last>28)reset()
    const [truck,lead,,ped,cross,walk]=objects
    if(walk.p<.46||walk.d>37||ego.lateral>.7||truck.p>.54||lead.p>.5||cross.p>.6)return null
    const reading=estimate(rgb)
    if(reading.d>41)return null
    const vote=.88*reading.p+.12*ped.p
    const measured=.35*walk.d+.65*reading.d
    // A static zebra crossing cannot recede when the car is moving
    // towards it. Clip large innovations near the edge of the field of view.
    const prior=range===null?measured:Math.max(3,range-(stamp-last)*.005*(speed+ego.v))
    const distance=range===null?measured:prior+bounded(measured-prior,-3.5,prior<12?1.2:3.5)*.54
    range=distance;speed=ego.v
    weak=vote>=.49?weak+1:0
    if(vote>=.67||weak>=2)occupied=stamp
    const held=stamp-occupied<=32
    free=!held?free+1:0
    last=stamp
    const p=held?Math.max(vote,.7):Math.min(vote,.375)
    objects[3]={kind:'ped',p,d:distance,lateral:.78*reading.lateral+.22*ped.lateral}
    objects[5]={...walk,d:distance}
    return {p:reading.p,range:reading.d,lateral:reading.lateral,original:ped.p,
      held,free,measured,uncertain:weak===1,clear:free>=2&&walk.p>.66}
  }
  return {update,reset}
}

// Bound the speed retained on a visually empty approach using the same
// language-conditioned policy with the crosswalk hypothesis removed.
// Even with a "clear" estimate this cannot demand more acceleration than
// the model would command on a normal road under the same instruction.
export function approach(z,evidence,velocity,objects,image,ego,lang,drive){
  if(!evidence)return
  const distance=objects[5].d
  // If an occupied crossing is already within the braking margin,
  // shorten the jerk ramp. This flag depends only on pixel estimates.
  if(evidence.held){
    const buffer=distance-3.95-.26*ego.v
    const required=ego.v**2/(2*Math.max(.45,buffer))
    evidence.urgent=ego.v>3&&required>4.6&&evidence.p>.68
    if(ego.v<2.8&&distance<7.3){
      for(let i=0;i<24;i+=2)z[i]=Math.min(z[i],-Math.min(4.6,.12+ego.v*2)/7)
    }
    if(evidence.urgent){
      for(let i=0;i<8;i+=2)z[i]=Math.min(z[i],-required/7)
    }
    return
  }
  if(!evidence.clear)return
  const bare=objects.map(o=>o.kind==='walk'||o.kind==='ped'?{...o,p:0}:o)
  const x=actorInput(bare,velocity.speed,image.brake,ego,false)
  const free=drive.predict(x,lang).z
  let v=ego.v
  // Anticipate a hidden curb before the person is discernible. Ease
  // off the cap only after repeated clear observations at close range.
  const release=evidence.free>=3&&evidence.p<.46&&!evidence.uncertain ? 1.48*Math.max(0,11.75-distance):0
  // Weak isolated votes trigger a speed reduction, while repeated votes
  // or strong evidence immediately retain the occupied-crossing prediction.
  const limit=Math.min(11.7,.82*ego.cruise,7.1+.33*Math.max(0,distance-15.5)+release)
    -(evidence.uncertain?1.15:0)
  for(let i=0;i<24;i+=2){
    const cap=1.64*(limit-v)/7
    z[i]=Math.max(z[i],Math.min(free[i],cap))
    v=Math.max(0,v+1.4*z[i])
  }
}
