import {LightTrack} from './light-track.mjs'
import {LANE} from '../sim/physics.mjs'
import {clamp} from '../sim/math.mjs'

// Stateful proposal filter. Its complete inputs are VLA output, the
// instrument bus and the observation age. No world references or waypoints.
export class Navigator {
  constructor(){
    this.mode='keep'
    this.range=null
    this.approach=0
    this.junction=null
    this.clear=0
    this.lastCandidate=false
    this.laneBusy=0
    this.truck=0
    this.recheck=null
    this.nearSeen=false
    this.yielding=false
    this.passes=0
    this.yields=0
    this.light=new LightTrack()
    this.returned=0
  }
  advance(ds){
    this.light.advance(ds)
    if(this.range!==null)this.range-=ds
    if(this.recheck!==null)this.recheck-=ds
    if(this.junction!==null)this.junction-=ds
  }
  update(plan,ego,age){
    const {objects,lang,road}=plan.visual
    const [truck,lead,left,ped,cross,,junction]=objects
    const {v,vy,lateral:y,cruise}=ego
    const latency=v*age
    const pair=plan.visual.light
    // A visible service vehicle carries a flashing arrow at roof height.
    // Mask ambiguous new amber observations during the close pass.
    const arrow=pair?.color==='amber'&&truck.p>.72&&truck.d<35&&this.light.distance===null
    this.light.observe(arrow?null:pair,v,latency)
    const board=plan.visual.board&&this.mode==='keep'&&truck.p>.54&&truck.d<36&&Math.abs(truck.lateral)<1.6
    const obstacle=truck.p>.83&&truck.d<63||board
    if(obstacle&&this.mode==='keep'){
      this.truck=Math.min(5,this.truck+1)
      this.range=truck.d-latency
    }else this.truck=Math.max(0,this.truck-1)
    if(left.p>.76&&left.d<26&&Math.abs(left.lateral-LANE)<2.1)this.laneBusy=4
    else this.laneBusy=Math.max(0,this.laneBusy-1)
    if(this.mode==='keep'&&this.truck>=3&&this.range<49&&!this.laneBusy&&lang==='pass'){
      this.mode='pass'
      this.nearSeen=false
      this.recheck=null
      this.passes++
    }
    if(this.mode==='pass'){
      // Far monocular estimates can put a truck behind us while it is
      // still in the camera. Reacquire it from consistent near-field frames
      // in the original lane. A single sighting also vetoes an early merge.
      const d=truck.d-latency
      const ahead=obstacle&&y>2.5&&d>0&&d<40&&Math.abs(truck.lateral+y)<1.75
      if(ahead&&this.recheck!==null&&Math.abs(d-this.recheck)<5){
        // A negative extrapolated range alone cannot certify clearance.
        // Anchor the blind interval to a confirmed close pass first.
        if(d<24)this.nearSeen=true
        this.range=Math.max(this.range,(d+this.recheck)/2)
      }
      this.recheck=ahead?d:null
      if(obstacle&&this.range>4&&Math.abs(d-this.range)<11){
        this.range+=.35*(d-this.range)
      }
      if(this.nearSeen&&!ahead&&this.range < -15&&y>2.9){
        this.mode='return'
        this.returned++
      }
    }else if(this.mode==='return'&&y<.16&&Math.abs(vy)<.4){
      this.mode='keep'
      this.truck=0;this.range=null
    }
    const marked=road.stripes>=3
    if(junction.p>.73&&junction.d<64&&this.mode==='keep'&&(marked||this.junction!==null)){
      this.approach=Math.min(5,this.approach+1)
      const d=junction.d-latency
      if(this.junction===null&&this.approach>=2)this.junction=d
      else if(this.junction!==null&&this.junction>8&&Math.abs(d-this.junction)<13)
        this.junction+=.25*(d-this.junction)
    }else this.approach=Math.max(0,this.approach-1)
    if(this.junction!==null&&this.junction<-9)this.junction=null
    // Bridge cables and shadows may resemble zebra stripes. Check the
    // estimated junction against the independent height of the lamp pair.
    const bar=this.light.distance??plan.visual.light?.d
    const nearby=this.junction!==null&&this.junction<41&&this.junction>2.2&&
      (bar===undefined||bar<32&&Math.abs(this.junction-bar-8.88)<9)
    // The classifier often sees distant oncoming traffic through a junction.
    // Confirm the crossing at high confidence, then retain weaker detections.
    const entering=road.motion>=7&&road.occupancy>=26&&cross.p>.78
    const occupied=road.occupancy>=29&&cross.p>.84&&
      (bar===undefined||Math.abs(cross.lateral)<3.6||road.motion>=6)
    // Very close to the crosswalk, a bar leaving the field of view can
    // mimic a dark moving edge. Confirm a weak first hit there across
    // two frames. Strong occupancy and an active yield bypass this check.
    const aligned=nearby&&Math.abs(cross.d-this.junction)<13
    const candidate=aligned&&(entering||occupied)
    const watch=(candidate&&(this.junction>=9||occupied||this.lastCandidate))||
      (aligned&&this.yielding&&cross.p>.84&&road.occupancy>=22)
    this.lastCandidate=candidate
    this.clear=watch?0:this.clear+1
    if(watch&&!this.yielding){
      this.yielding=true
      this.yields++
    }
    if(!nearby||this.clear>=5)this.yielding=false

    // Publish 12 forward velocity and acceleration targets to the learned
    // relaxation dynamics. Use a bounded residual from the action decoder.
    const target=this.mode==='pass'?LANE:0
    const steering=clamp(1.42*(target-y)-.14*vy,-2.0,2.0)
    let speed=cruise
    if(this.mode==='pass')speed=Math.min(speed,10.8)
    if(this.mode==='return')speed=Math.min(speed,11.5)
    if(nearby)speed=Math.min(speed,9.6)
    const block=this.mode==='keep'&&this.truck>0&&this.range<42
    if(this.yielding||block)speed=0
    const leadThreat=lead.p>.83&&Math.abs(lead.lateral)<1.9&&lead.d<34
    const pedestrian=ped.p>.9&&ped.d<25
    for(let j=0;j<12;j++){
      const a=plan.z[j*2]*7,side=plan.z[j*2+1]*2
      const accel=clamp(1.25*(speed-v),-3.1,2.34)
      let demand=accel+.26*clamp(a-accel,-1.25,1.1)
      if(this.light.hold)demand=this.light.limit(v)
      if(leadThreat||pedestrian)demand=Math.min(demand,a)
      if(this.yielding||block){
        const room=Math.max(.8,(block?this.range:this.junction)-8.8-.24*v)
        demand=Math.min(demand,-v*v/(2*room),.6*a)
      }
      if(this.mode==='pass'&&y<2.54&&this.range<15){
        // A car at rest cannot move sideways. Once the two body widths
        // clear, allow a walking-speed finish to the lateral manoeuvre.
        const free=y>2.23&&!this.laneBusy&&!leadThreat&&!pedestrian&&!this.yielding&&!this.light.hold
        const floor=free?1.25:0
        demand=Math.min(demand,(floor*floor-v*v)/(2*Math.max(.5,this.range-6)))
      }
      plan.z[j*2]=clamp(demand,-8.45,2.52)/7
      plan.z[j*2+1]=(steering+.1*clamp(side-steering,-1,1))/2
    }
  }
}
