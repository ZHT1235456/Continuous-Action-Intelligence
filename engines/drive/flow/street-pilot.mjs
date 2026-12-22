import {LightTrack} from './light-track.mjs'
import {laneFit} from '../vla/street-eye.mjs'
import {clamp,smooth} from '../sim/math.mjs'
import {WB,DT} from '../sim/physics.mjs'

// The pilot has no road builder, global pose, tick schedule or object list.
// Visual registration fixes a temporary frame at the entry to a junction.
// Wheel travel and yaw increments propagate it while lane paint is occluded.
export class StreetPilot{
  constructor(nextExit=()=>null){
    this.nextExit=nextExit
    this.light=new LightTrack()
    this.mode='keep'
    this.motion=[]
    this.odometer=this.offset=this.heading=this.curve=this.delta=this.steer=0
    this.passes=this.returned=this.yields=this.people=this.cars=0
    this.walk=this.cross=this.paintUpdates=this.boardVotes=0
    this.turns=[]
    this.intent=null
    this.turn=null
    this.fit=null
    this.junction=null
    this.range=null
    this.cooldown=0
    this.misses=this.steerSlope=this.unseen=0
  }
  advance(ds,dyaw,beta){
    this.odometer+=ds
    this.unseen+=ds
    this.motion.push([ds,dyaw,beta])
    if(this.motion.length>64)this.motion.shift()
    this.cooldown=Math.max(0,this.cooldown-ds)
    this.light.advance(ds)
    if(this.range!==null)this.range-=ds
    this.offset+=ds*Math.sin(this.heading+beta+.5*dyaw)
    this.heading+=dyaw-ds*this.curve
    const a=this.turn
    if(a){
      a.x+=ds*Math.cos(a.heading+beta+.5*dyaw)
      a.y+=ds*Math.sin(a.heading+beta+.5*dyaw)
      a.heading+=dyaw
      a.progress+=ds
    }
  }
  // Move measured ground points from the camera's capture pose into the
  // current local frame. Wheel travel and yaw act on both coordinates.
  // Subtracting just v * age from the lookahead amplifies stale errors.
  register(street,age){
    if(age<=0)return street
    let x=0,y=0,a=0
    const from=Math.max(0,this.motion.length-Math.round(age/DT))
    for(let i=from;i<this.motion.length;i++){
      const [ds,da,b]=this.motion[i]
      x+=ds*Math.cos(a+b+.5*da)
      y+=ds*Math.sin(a+b+.5*da)
      a+=da
    }
    const c=Math.cos(a),s=Math.sin(a)
    const project=(X,Y)=>[(X-x)*c+(Y-y)*s,(Y-y)*c-(X-x)*s]
    const rows=street.rows.map(([d,...edges])=>{
      const t=project(d,-this.offset)[0]
      return [t,...edges.map(e=>project(d,e)[1])]
    })
    return {...street,rows,guides:street.guides.map(([X,Y])=>project(X,Y))}
  }
  observeLane(street,v){
    // A delayed observation can lie outside the normal association gate.
    // Expand only after the first fit fails, keeping the other kerb distinct.
    const fit=laneFit(street.rows,this.offset,this.heading)??
      (this.misses||this.unseen>v*.18?laneFit(street.rows,this.offset,this.heading,1.45):null)
    this.fit=fit
    if(!fit){this.misses++;return}
    this.misses=0
    // Use the well-conditioned mid-range offset directly for steering.
    // Near and far points separately update odometry and curvature estimates.
    this.offset+=.32*clamp(fit.offset-this.offset,-.46,.46)
    this.heading+=.41*clamp(fit.heading-this.heading,-.13,.13)
    this.curve+=.34*(fit.k-this.curve)
    const target=this.laneTarget(fit.x)
    const x=fit.x+WB*.5
    const y=fit.y+target
    const targetSteer=Math.atan2(2*WB*y,x*x+y*y)
    const slope=(targetSteer-this.steer)/Math.max(.7,this.unseen)
    this.steerSlope=this.mode==='keep'&&this.unseen>0&&this.unseen<v*.18?
      .64*this.steerSlope+.36*clamp(slope,-.005,.005):0
    this.steer=targetSteer
    this.unseen=0
  }
  laneTarget(ahead){
    if(this.mode==='keep')return 0
    const u=smooth((this.odometer-this.merge+ahead)/25)
    return 3.6*(this.mode==='return'?1-u:u)
  }
  overtake(visual,v,age){
    const [truck,,adjacent]=visual.objects
    const d=truck.d-age*v
    const panel=visual.street.panel
    const seen=truck.p>.37&&d<62&&!!panel&&panel.d<50
    const occupied=adjacent.p>.94&&adjacent.d<21&&Math.abs(adjacent.lateral-3.6)<1.45&&visual.street.moving>35
    if(this.mode==='keep'){
      this.boardVotes=seen?this.boardVotes+1:0
      this.blocked=seen&&occupied
      if(this.boardVotes>=2&&!occupied&&visual.lang==='pass'){
        this.mode='pass';this.passes++
        this.merge=this.odometer
        this.range=clamp(.2*d+.8*panel.d,20,53)
        this.boardVotes=0
      }
    }else if(this.mode==='pass'){
      if(panel&&this.range>5&&Math.abs(panel.d-this.range)<9)
        this.range+=.31*(panel.d-this.range)
      if(this.range< -12&&this.offset>2.8){
        this.mode='return';this.returned++;this.merge=this.odometer
      }
    }else if(this.odometer-this.merge>26&&Math.abs(this.offset)<.46){
      this.mode='keep';this.range=null
    }
  }
  intersection(visual,v,age){
    const {light:pair,street}=visual
    const signal=pair&&pair.d>=-1&&pair.d<54&&!(visual.board&&pair.color==='amber')?pair:null
    this.light.observe(signal,v,v*age)
    const bar=this.junction=this.light.distance
    if(bar===null){this.intent=null;return}
    // A navigation instruction supplies intent only. Recognition of the
    // junction, stopping, yielding and turn entry still require the camera.
    if(this.intent===null&&bar<45){
      const dir=this.nextExit(this.turns.length)
      if(dir===0||dir===1||dir===-1)this.intent=dir
    }
    const w=street.person,depth=bar+6.15
    // Project the detected torso back onto the crosswalk at the estimated
    // depth. Watch the approach side as well as the current swept width.
    const y=w?(256-w.x)*depth/295:Infinity
    const walk=bar<16&&w&&w.count>=18&&w.h>=7&&y> -2.05&&y<4.7
    const cross=!walk&&bar<32&&(street.red>35||
      (street.moving>35&&visual.objects[4].p>.83&&Math.abs(visual.objects[4].lateral)<4.6))
    if(walk&&!this.walk)this.people++
    if(cross&&!this.cross)this.cars++
    this.walk=walk?4:Math.max(0,this.walk-1)
    this.cross=cross?4:Math.max(0,this.cross-1)
    if((this.walk||this.cross)&&!this.yielding)this.yields++
    this.yielding=!!(this.walk||this.cross)
    const allowed=this.light.color==='green'||this.light.committed
    if(bar<=4.3&&allowed&&!this.light.hold&&!this.yielding&&this.intent!==null){
      const dir=this.intent,r=15+5.4*dir
      const distance=bar+2.31+1.65
      this.turn={dir,r,x:-distance,y:clamp(this.offset,-.4,.4),
        heading:clamp(this.heading,-.04,.04),progress:-distance,length:dir?r*Math.PI/2:30}
      this.light.distance=this.light.color=this.junction=null
      this.light.hold=this.light.committed=this.light.stationary=false
      this.light.goVotes=0
      this.intent=null
      this.steer=0
    }
  }
  correctTurn(street){
    // Register the painted guide dashes against the local turn estimate.
    // Reject broad zebra stripes and short, isolated foreground edges.
    const a=this.turn,c=Math.cos(a.heading),s=Math.sin(a.heading)
    const errors=[]
    for(const [x,y] of street.guides){
      const X=a.x+x*c-y*s,Y=a.y+x*s+y*c
      const u=a.dir?a.r*Math.atan2(X,a.r-a.dir*Y):X
      if(u<3.8||u>a.length-3)continue
      const lateral=a.dir?a.dir*(a.r-Math.hypot(X,a.r-a.dir*Y)):Y
      for(const edge of [-1.6,1.8,5.15])
        if(Math.abs(edge-lateral)<.48)errors.push(edge-lateral)
    }
    if(errors.length<4)return
    const adjustment=.17*errors.sort((x,y)=>x-y)[errors.length>>1]
    const normal=a.dir*clamp(a.progress/a.r,0,Math.PI/2)
    a.x-=Math.sin(normal)*adjustment
    a.y+=Math.cos(normal)*adjustment
    this.paintUpdates++
  }
  manoeuvre(v){
    const a=this.turn
    const look=clamp(3.4+.23*v,3.6,5.8)
    const u=a.progress+look
    const theta=clamp(u/a.r,0,Math.PI/2)
    const px=u<0||!a.dir?u:a.r*Math.sin(theta)
    const py=a.dir*(a.r*(1-Math.cos(theta))+Math.max(0,u-a.length))
    const c=Math.cos(a.heading),s=Math.sin(a.heading)
    const x=(px-a.x)*c+(py-a.y)*s+WB*.5
    const y=(py-a.y)*c-(px-a.x)*s
    return Math.atan2(2*WB*y,x*x+y*y)
  }
  update(plan,ego,age){
    const {visual}=plan,{v}=ego
    const street=this.register(visual.street,age)
    if(this.turn)this.correctTurn(street)
    if(this.turn&&this.turn.progress>=this.turn.length-.25){
      const a=this.turn
      this.turns.push({dir:a.dir,angle:a.heading,at:this.odometer})
      this.heading=a.heading-a.dir*Math.PI/2
      this.offset=a.dir?a.dir*(a.r-a.x):a.y
      this.turn=null;this.curve=this.steer=0
      this.cooldown=15
    }
    if(!this.turn){
      this.overtake(visual,v,age)
      this.observeLane(street,v)
      if(!this.cooldown)this.intersection(visual,v,age)
    }
    let speed=ego.cruise
    if(Math.abs(this.curve)>.011)speed=Math.min(speed,Math.sqrt(3.1/Math.abs(this.curve)))
    if(this.mode!=='keep')speed=Math.min(speed,10.1)
    const dir=this.turn?.dir??this.intent
    const cornerSpeed=dir===1?6.9:dir===-1?4.75:8.8
    if(this.turn)speed=Math.min(speed,cornerSpeed)
    if(this.junction!==null)speed=Math.min(speed,Math.sqrt(cornerSpeed**2+3.7*Math.max(0,this.junction-4)))
    if(!this.turn&&this.misses>=6&&this.junction===null)speed=Math.min(speed,3)
    const blind=this.junction!==null&&this.junction<9&&this.intent===null
    const wait=this.yielding||this.light.hold||blind
    if(this.blocked)speed=0
    for(let j=0;j<12;j++){
      const decoded=plan.z[2*j]*7
      const accel=clamp((speed-v)*1.43,-3.9,2.34)
      let demand=accel+.21*clamp(decoded-accel,-1.4,1.1)
      if(wait)demand=this.light.limit(v)
      if(this.mode==='pass'&&this.offset<2.3&&this.range<15)
        demand=Math.min(demand,-v*v/(2*Math.max(.55,this.range-5)))
      plan.z[2*j]=clamp(demand,-8.4,2.45)/7
      plan.z[2*j+1]=clamp((this.laneTarget(5)-this.offset)*.54,-1,1)
    }
  }
  control(action,v){
    // During a missed frame, continue the recently observed change in
    // steering over at most eight metres, then decay towards the last
    // estimated curvature instead of holding a large corrective lock.
    const missing=Math.max(0,this.unseen-.16*v)
    const projected=this.steer+Math.min(8,missing)*this.steerSlope
    const blend=smooth((missing-8)/6)
    const wanted=this.turn?this.manoeuvre(v):
      projected*(1-blend)+Math.atan(WB*this.curve)*blend
    const rate=clamp((wanted-this.delta)/.087,-.55,.55)
    this.delta=clamp(this.delta+rate*DT,-.42,.42)
    return {...action,delta:this.delta}
  }
}
