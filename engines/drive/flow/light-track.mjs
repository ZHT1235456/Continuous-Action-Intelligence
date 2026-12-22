// Distance is from front bumper to stop bar. Update it at physics rate
// using odometry, correct at observation rate using the paired lamps.
export class LightTrack{
  constructor(){
    this.proposal=null
    this.distance=null
    this.color=null
    this.goVotes=0
    this.hold=false
    this.committed=false
    this.stops=0
    this.releases=0
    this.stationary=false
  }
  advance(ds){
    if(this.proposal)this.proposal.d-=ds
    if(this.distance===null)return
    this.distance-=ds
    if(this.distance< -7){
      this.distance=this.color=null
      this.goVotes=0
      this.committed=this.hold=this.stationary=false
    }
  }
  observe(light,v,latency){
    if(!light){this.goVotes=0;this.proposal=null;return}
    const measured=light.d-latency
    if(this.distance===null){
      if(measured<0||measured>57){this.proposal=null;return}
      // The amber chevrons on a maintenance truck can align in one frame.
      // Require repeated, odometrically consistent pairs before acquisition.
      const last=this.proposal
      this.proposal={d:measured,color:light.color}
      if(!last||last.color!==light.color||Math.abs(last.d-measured)>Math.max(1.6,.085*measured))return
      this.proposal=null
      this.distance=measured
    }else{
      if(Math.abs(measured-this.distance)>Math.max(4,.23*Math.abs(this.distance)))return
      this.distance+=.32*(measured-this.distance)
    }
    if(light.color==='green'){
      if(++this.goVotes>=2){
        if(this.stationary)this.releases++
        this.color='green'
        this.hold=this.stationary=this.committed=false
      }
    }else{
      this.goVotes=0
      this.color=light.color
      // Once too close to stop on amber, finish clearing the junction.
      if(!this.hold&&this.color==='amber'&&this.distance<.33*v+v*v/8+.85)this.committed=true
      if(this.committed&&v<.5&&this.distance>0)this.committed=false
      if(!this.committed&&this.distance>0)this.hold=true
    }
    if(this.hold&&!this.stationary&&v<.12){
      this.stationary=true
      this.stops++
    }
  }
  limit(v){
    // Allow for actuator lag. Maintain a brake command at rest instead
    // of creeping through the bar under a positive decoder residual.
    const room=this.distance-2.1-.29*v
    if(room<.28||this.stationary||v<.12)return -Math.max(1.6,v*v/.56)
    if(v<.25)return -.36
    return -v*v/(2*room)
  }
}
