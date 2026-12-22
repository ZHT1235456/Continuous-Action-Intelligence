import * as T from 'three'
import {block,mesh,post,contact,flat,lam,metal,sticker,texture,consolidate} from './art.mjs'
import {WB} from '../sim/physics.mjs'

const PI=Math.PI,sq=x=>x*x,blend=(a,b,t)=>a+(b-a)*t,bound=x=>Math.min(1,Math.max(0,x))
const dash=metal(0x161a1f,.345,.21),black=metal(0x080b0f,.44,.16),liner=lam(0x111315)
const shadowline=lam(0x141a1d)
const chrome=metal(0xbac3c5,.23,.83),alloy=metal(0x828b91,.37,.78)
const piano=metal(0x0c1217,.155,.58)
const glass=new T.MeshPhysicalMaterial({color:0x111c25,roughness:.113,metalness:.44,
  clearcoat:1,clearcoatRoughness:.075,envMapIntensity:.57})
const lens=metal(0x410b13,.19,.35),tail=flat(0xdf1529,{toneMapped:false})
const diode=flat(0xffeedd,{toneMapped:false}),driving=flat(0xe1fbff,{toneMapped:false})
const amber=flat(0xf58a13,{toneMapped:false})
const under=metal(0x212327,.57,.06)
const axles=[-WB/2,WB/2],Y=.348
const plate=new Map()
function plateFace(ego){
  if(!plate.has(ego)){
    const map=texture(640,182,(g,w,h)=>{
      const grad=g.createLinearGradient(0,0,0,h)
      grad.addColorStop(0,ego?'#f0f6ec':'#386597')
      grad.addColorStop(1,ego?'#92ddbd':'#19427c')
      g.fillStyle=grad;g.fillRect(0,0,w,h)
      g.fillStyle=g.strokeStyle=ego?'#1c2927':'#fff'
      g.lineWidth=5;g.strokeRect(10,10,w-20,h-20)
      g.textAlign='center';g.textBaseline='middle'
      g.font='bold 122px "Segoe UI",sans-serif'
      g.fillText(ego?'CAI  ·  001':'CAI  ·  52',320,82,586)
      for(const x of [32,w-32])for(const y of [32,h-32]){
        g.beginPath();g.arc(x,y,6,0,2*PI);g.fill()
      }
    })
    plate.set(ego,lam(0xffffff,{map,emissiveMap:map,emissive:0x655f51,emissiveIntensity:.21}))
  }
  return plate.get(ego)
}

// Cubic interpolation of the longitudinal design stations. The complete
// surface, including inlets, doors and lights, uses these same functions.
function spline(points){
  const slope=points.map((_,i)=>{
    const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
    return (b[1]-a[1])/(b[0]-a[0])
  })
  return x=>{
    let i=0
    while(i<points.length-2&&x>points[i+1][0])i++
    const [x0,y0]=points[i],[x1,y1]=points[i+1],d=x1-x0,t=bound((x-x0)/d)
    return blend(y0,y1,t*t*(3-2*t))+d*t*(1-t)*((1-t)*slope[i]-t*slope[i+1])
  }
}

function patch(g,material,n,m,sample,flip=false,casts=true){
  const pos=[],uv=[],index=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/m
    pos.push(...sample(u,v));uv.push(u,v)
    if(!i||!j)continue
    const q=j*(n+1)+i,a=q-n-2,b=a+1,c=q,d=c-1
    if(flip)index.push(a,d,b,b,d,c)
    else index.push(a,b,d,b,c,d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(index);geo.computeVertexNormals()
  return mesh(g,geo,material,0,0,0,casts)
}

function bead(g,material,n,f,r=.006,sides=5){
  const points=Array.from({length:n+1},(_,j)=>new T.Vector3(...f(j/n)))
  return mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),n,r,sides,false),material,0,0,0,false)
}

const width=spline([[-2.1,.816],[-1.91,.887],[-1.41,.926],[-.96,.922],[-.2,.91],[.61,.916],[1.39,.928],[1.84,.916],[2.1,.859]])
const sill=spline([[-2.1,.234],[-1.73,.207],[-.47,.194],[.9,.194],[1.69,.213],[2.1,.287]])
const shoulder=spline([[-2.1,.725],[-1.88,.824],[-1.47,.919],[-.92,.943],[.18,.961],[1.22,1.017],[1.73,1.053],[2.1,.991]])
const camber=spline([[-2.1,.033],[-1.68,.009],[-1.26,.056],[-.66,.073],[.91,.077],[1.61,.049],[2.1,.033]])
const inset=spline([[0,-.087],[.13,-.046],[.29,-.016],[.42,-.024],[.65,-.014],[.81,0],[.92,-.006],[1,-.049]])
const nose=spline([[0,.08],[.18,.159],[.39,.184],[.57,.19],[.74,.193],[.89,.171],[1,.105]])
const aft=spline([[0,.045],[.11,.161],[.29,.196],[.45,.191],[.57,.138],[.66,.151],[.815,.188],[.9,.181],[1,.134]])
function skin(z,t){
  const flared=Math.exp(-sq((Math.abs(z)-1.375)/.49))
  return width(z)+inset(t)*(1-.47*flared)+.009*Math.sin(t*PI)*flared
}
function top(z,q){
  const outer=Math.abs(q)
  const crease=.019*Math.exp(-sq((outer-.786)/.084))-.011*Math.exp(-sq((outer-.63)/.069))
  return shoulder(z)+camber(z)*(1-q*q)+crease*(1-bound((z+1.2)*1.8))+.016*Math.sin(outer*PI)
}
function sidePoint(dir,z,t,d=0){
  return [dir*(skin(z,t)+d),blend(sill(z),shoulder(z),t),z]
}
function endPoint(dir,q,t,d=0){
  const z=dir*2.1
  const y=blend(sill(z),shoulder(z),t)+(top(z,q)-shoulder(z))*t**5
  return [skin(z,t)*q,y,z+dir*((dir>0?aft:nose)(t)*(1-Math.abs(q)**5)+d)]
}
function bonnet(z,q,d=0){
  const extra=(z<0?-nose(1):aft(1))*(1-Math.abs(q)**5)*bound((Math.abs(z)-1.58)/.52)**2
  return [q*skin(z,1),top(z,q)+d,z+extra]
}
const arch=z=>{
  const dx=Math.abs(Math.abs(z)-WB/2)
  return dx<.405?(.746-sill(z))*Math.pow(1-(dx/.405)**2,.45)/(shoulder(z)-sill(z)):0
}
const roofY=spline([[-1.47,.88],[-1.13,1.108],[-.655,1.391],[-.36,1.51],[-.08,1.547],
  [.635,1.551],[.936,1.521],[1.196,1.454],[1.624,1.209],[1.976,.994]])
const roofX=spline([[-1.47,.795],[-1.1,.756],[-.64,.706],[-.36,.691],[.15,.688],[.77,.69],[1.21,.706],[1.654,.768],[1.976,.812]])
function screen(z,q,d=0){
  return [q*roofX(z),roofY(z)+.049*(1-q*q)-.019*q**6+d,
    z-.138*q*q*Math.sin(z*1.04)]
}
function doorGlass(s,z,t,d=0){
  const [x,y,zz]=screen(z,1)
  const edge=skin(zz,1)*.94
  return [s*(blend(edge,x,t)+.019*Math.sin(t*PI)+d),blend(top(zz,.94)-.008,y,t),zz]
}
function shell(g,body,hero,variant,glazing){
  const n=hero?80:36
  patch(g,body,hero?36:16,n,(u,v)=>bonnet(v*4.2-2.1,u*2-1),true)
  patch(g,glazing,hero?32:12,hero?46:20,(u,v)=>screen(blend(-1.47,1.976,v),u*2-1),true)
  block(g,under,0,.225,0,1.56,.129,4.135,.046)
  block(g,liner,0,.459,0,1.498,.47,4.06,.053)
  for(const s of [-1,1]){
    patch(g,body,hero?44:22,hero?22:13,(u,v)=>endPoint(s,u*2-1,v),s===-1)
    // Deliberately cut the outer skin at each wheel arch. A darker recessed
    // inner surface closes the gap without a body panel crossing the tyre.
    const bounds=[-2.1,-WB/2-.405,-WB/2+.405,WB/2-.405,WB/2+.405,2.1]
    for(let j=0;j<bounds.length-1;j++){
      const a=bounds[j],b=bounds[j+1]
      const zFor=u=>blend(a,b,j%2?.5-.5*Math.cos(u*PI):u)
      patch(g,body,j%2?(hero?39:19):Math.ceil((b-a)*(hero?16:9)),hero?16:8,(u,v)=>{
        const z=zFor(u)
        return sidePoint(s,z,blend(arch(z),1,v))
      },s>0)
      if(j%2){
        patch(g,liner,hero?34:20,2,(u,v)=>{
          const z=zFor(u)
          return sidePoint(s,z,arch(z),.003-.217*v)
        },s>0)
        patch(g,variant===1?body:dash,hero?36:20,3,(u,v)=>{
          const z=zFor(u)
          return sidePoint(s,z,arch(z)+v*.047,.005+.005*Math.sin(PI*v))
        },s>0)
      }
    }
    patch(g,dash,14,3,(u,v)=>sidePoint(s,blend(-.98,.98,u),v*.091,.014),s>0)
    bead(g,alloy,10,t=>sidePoint(s,blend(-.97,.97,t),.091,.017),.009)
    patch(g,glazing,n/2,7,(u,v)=>doorGlass(s,blend(-1.335,1.886,u),v),s>0)
    // Swept pillars and a bright belt moulding.
    for(const [a,b,col] of [[-1.314,-1.235,body],[.041,.149,piano],[.948,1.023,piano],[1.536,1.87,body]]){
      patch(g,col,7,10,(u,v)=>{
        let z=blend(a,b,u)
        if(a<0)z+=.928*Math.pow(v,1.06)
        else if(a>1)z-=v*(.49+.16*u)
        else z-=v*.049
        return doorGlass(s,z,v,.01)
      },s>0)
    }
    bead(g,black,32,t=>doorGlass(s,blend(-1.318,1.853,t),.021,.006),.026)
    bead(g,chrome,32,t=>doorGlass(s,blend(-1.26,1.692,t),.047,.021),.008)
    bead(g,body,34,t=>screen(blend(-1.353,1.846,t),s,.004),.036,8)
    bead(g,variant===2?body:piano,25,t=>screen(blend(-.436,1.294,t),s*.935,.003),.012)
    if(variant!==0)patch(g,body,14,6,(u,v)=>screen(blend(-.29,1.038,v),u*1.96-.98,.007),true)
    const mirrorZ=-.837
    post(g,piano,[s*.832,1.014,mirrorZ],[s*.971,1.073,mirrorZ-.038],.035,.038)
    const cup=mesh(g,new T.SphereGeometry(1,16,9),piano,s*.989,1.093,mirrorZ)
    cup.scale.set(.139,.071,.104)
    const fair=mesh(g,new T.SphereGeometry(1,16,8,0,PI*2,0,PI*.538),body,s*.989,1.103,mirrorZ)
    fair.scale.set(.142,.067,.103)
    const mirror=mesh(g,new T.CircleGeometry(1,20),chrome,s*.995,1.103,mirrorZ+.092,false)
    mirror.scale.set(.112,.05,1);mirror.rotation.y=-s*.269
    if(hero){
      bead(g,diode,12,u=>[s*(1.012+.106*u),1.088,mirrorZ-.103+u*u*.055],.005)
      bead(g,shadowline,27,u=>bonnet(blend(-2.077,-1.228,u),s*(.724-.028*u),.003),.004)
      for(const k of [0,1,2])bead(g,shadowline,25,t=>{
        const z=[-.939-.036*t,.121-.049*t,.954+.353*t][k]
        return sidePoint(s,z,blend(arch(z)+.05,1,t),.002)
      },.0048)
      bead(g,shadowline,31,t=>sidePoint(s,blend(-.935,.934,t),.102,.004),.0048)
      bead(g,shadowline,21,t=>sidePoint(s,blend(1.895,2.097,t),.31+.19*t,.004),.004)
    }
    if(hero){
      // Creased shoulder, lower rocker brightwork and flush charge flap.
      bead(g,alloy,30,t=>sidePoint(s,blend(-.938,.93,t),.07,.02),.005)
      bead(g,shadowline,38,t=>sidePoint(s,blend(-.956,.939,t),.187+.139*(t-.37)**2,.003),.003,4)
      if(s===-1)bead(g,shadowline,40,u=>{
        const a=u*PI*2,sq=x=>Math.sign(x)*Math.sqrt(Math.abs(x))
        return sidePoint(s,1.709+.119*sq(Math.cos(a)),.798+.085*sq(Math.sin(a)),.003)
      },.003)
    }
    for(const h of [-.068,.94]){
      const [x,y,z]=sidePoint(s,h,.819,.003)
      block(g,piano,x,y,z,.018,.034,.18,.008)
      block(g,body,x+s*.008,y+.002,z,.012,.022,.151,.005)
    }
  }
  for(const z of [-.406,1.1])bead(g,black,24,t=>screen(z,t*2-1,.003),.016)
  if(hero)for(let n=0;n<10;n++)bead(g,dash,15,t=>screen(1.26+n*.057,t*1.796-.898,.002),.0018,3)
  // Projecting rear visor with a high-mounted stop lamp.
  patch(g,piano,28,7,(u,v)=>{
    const q=u*2-1
    const p=screen(1.02,q,.047+.009*v)
    return [p[0]*1.048,p[1]-.073*v-.018*q*q,p[2]+.383*v]
  },true)
  bead(g,piano,24,u=>{
    const q=u*2-1,p=screen(1.02,q,.056)
    return [p[0]*1.048,p[1]-.077-.018*q*q,p[2]+.383]
  },.024,8)
  bead(g,piano,24,t=>bonnet(2.081,t*1.925-.962,.017),.014,6)
  if(hero){
    bead(g,shadowline,36,t=>bonnet(1.94,t*1.941-.9705,.003),.004)
    for(const s of [-1,1])bead(g,body,17,t=>screen(blend(-.065,1.02,t),s*.914,.031),.014)
  }
}

// Ribbon surfaces conform to the curved front and rear fascias.
function ribbon(g,mat,dir,x0,x1,low,high,offset,n=24,m=3){
  patch(g,mat,n,m,(u,v)=>{
    const q=blend(x0,x1,u)
    return endPoint(dir,q,blend(low(q),high(q),v),offset)
  },dir<0,false)
}
const emblem=flat(0xf7fcff,{map:texture(384,76,(g,w,h)=>{
  g.fillStyle='#f2f6f8';g.font='700 57px "Segoe UI",sans-serif'
  g.textAlign='center';g.textBaseline='middle';g.fillText('C    A    I',w/2,h*.43)
}),alphaTest:.29})
function fascia(g,hero,lights,variant){
  const n=hero?48:24
  // Lower valance, diffuser blades, rear camera and number-plate recess.
  ribbon(g,under,1,-1,1,x=>.002,x=>.18+.062*Math.abs(x)**3,.007,n,6)
  ribbon(g,black,1,-.8,.8,x=>.005,x=>.098-.03*x*x,.013,n,3)
  ribbon(g,alloy,1,-.92,.92,q=>.151+.036*q*q,q=>.168+.036*q*q,.013,n)
  if(hero)for(let i=-3;i<=3;i++){
    const [x,y,z]=endPoint(1,.183*i,.043)
    block(g,black,x,y,z-.014,.022,.09,.129)
  }
  block(g,black,0,.605,2.279,.513,.171,.046,.012)
  sticker(g,plateFace(hero),0,.605,2.305,.475,.142)
  const p=endPoint(1,0,.592,.016)
  if(hero){
    block(g,piano,0,p[1]+.004,p[2],.194,.03,.043,.012)
    mesh(g,new T.CircleGeometry(.012,12),glass,0,p[1],p[2]+.023,false)
  }
  const rise=x=>.832+.027*x*x+.028*Math.exp(-sq((Math.abs(x)-.876)/.19))
  ribbon(g,black,1,-.991,.991,x=>rise(x)-.145-.03*x*x,x=>rise(x)+.068,.006,n,6)
  ribbon(g,lens,1,-.983,.983,x=>rise(x)-.039-.055*x*x,x=>rise(x)+.049,.012,n)
  ribbon(g,lights,1,-.969,.969,x=>rise(x)+.005,x=>rise(x)+.038,.016,n,2)
  sticker(g,emblem,0,.811,2.307,.303,.072)
  bead(g,lights,15,u=>{
    const p=screen(1.02,u*.876-.438,.056)
    return [p[0]*1.048,p[1]-.086,p[2]+.409]
  },.008,4)
  if(hero)for(const s of [-1,1]){
    bead(g,shadowline,18,t=>endPoint(1,s*(.748+.092*t),.284+t*.39,.004),.004)
    bead(g,shadowline,34,t=>endPoint(1,s*.761*t,.287+.019*t*t,.005),.004)
    for(const x of [.455,.699,.874]){
      const [xx,y,z]=endPoint(1,s*x,.33,.004)
      const port=mesh(g,new T.RingGeometry(.008,.013,10),alloy,xx,y,z,false)
      port.rotation.y=.43*x**4*s
    }
  }
  // Closed nose with two-level lamps and a separate intake.
  ribbon(g,black,-1,-.96,.96,x=>.004,x=>.17+.063*x*x,.007,n,4)
  ribbon(g,dash,-1,-.588,.588,x=>.103,x=>.41-.106*Math.abs(x)**3,.016,n,5)
  ribbon(g,alloy,-1,-.943,.943,x=>.063,x=>.088,.011,n)
  for(let i=0;i<(hero?5:2);i++)
    ribbon(g,under,-1,-.519,.519,x=>.144+.051*i,x=>.162+.051*i,.019,16,1)
  block(g,black,0,.476,-2.302,.508,.17,.026,.011)
  sticker(g,plateFace(hero),0,.476,-2.319,.471,.137,0,PI)
  if(hero){
    // A thin light bridge follows the leading edge instead of a flat strip.
    ribbon(g,piano,-1,-.43,.43,q=>.823-.02*q*q,q=>.875-.02*q*q,.012,27,2)
    ribbon(g,driving,-1,-.39,.39,q=>.84-.019*q*q,q=>.855-.019*q*q,.023,27,1)
    sticker(g,emblem,0,.583,-2.307,.193,.05,0,PI)
    for(let i=-8;i<=8;i++){
      const a=i*.061
      ribbon(g,black,-1,a-.006,a+.006,q=>.118,q=>.397-.12*Math.abs(q)**3,.025,1,3)
    }
    for(const s of [-1,1]){
      bead(g,shadowline,20,t=>endPoint(-1,s*(.638+.254*t),.263-.151*t,.004),.004)
      bead(g,alloy,16,t=>endPoint(-1,s*(.694+.249*t),.264-.033*t,.023),.006)
      for(const q of [.574,.956]){
        const p=endPoint(-1,q*s,.494,.008)
        const port=mesh(g,new T.RingGeometry(.009,.014,15),dash,...p,false)
        port.rotation.y=PI-.71*q**4*s
      }
    }
  }
  for(const s of [-1,1]){
    const range=(a,b)=>s>0?[a,b]:[-b,-a]
    ribbon(g,lights,1,...range(.645,.969),x=>rise(x)-.085,x=>rise(x)-.049,.022,13,1)
    ribbon(g,tail,1,...range(.954,.981),x=>rise(x)-.089,x=>rise(x)+.039,.025,4,2)
    ribbon(g,lens,1,...range(.759,.941),q=>.213+.054*q*q,q=>.264+.057*q*q,.016,9,2)
    ribbon(g,tail,1,...range(.766,.931),q=>.231+.054*q*q,q=>.248+.056*q*q,.02,9,1)
    if(hero)for(let j=0;j<9;j++){
      const x=.67+j*.033
      ribbon(g,lights,1,...range(x,x+.012),x=>rise(x)-.089,x=>rise(x)-.012,.024,1,1)
    }
    const led=q=>.827+.115*q*q
    ribbon(g,piano,-1,...range(.358,.988),q=>led(q)-.127,q=>led(q)+.046,.008,19,4)
    ribbon(g,driving,-1,...range(.373,.977),q=>led(q)-.016,q=>led(q)+.023,.016,19,1)
    ribbon(g,piano,-1,...range(.69,.942),q=>.259,q=>.686-.033*q*q,.014,11,6)
    ribbon(g,driving,-1,...range(.723,.914),q=>.558,q=>.606,.021,9,2)
    ribbon(g,chrome,-1,...range(.738,.923),q=>.361,q=>.397,.021,9,1)
    if(hero)for(let j=0;j<4;j++){
      const x=.648+j*.071
      ribbon(g,diode,-1,...range(x,x+.044),q=>led(q)-.095,q=>led(q)-.045,.021,4,2)
    }
    for(const d of [-1,1])bead(g,d===1?lights:driving,9,t=>sidePoint(s,d*(2.101-.231*t),.857+.033*t,.008),.011)
    if(variant===2)bead(g,alloy,8,t=>sidePoint(s,-1.918+.18*t,.72-.03*t,.007),.008)
  }
}

function sensor(car,coach,body){
  const g=new T.Group()
  coach.add(g)
  block(g,black,0,1.599,.032,.523,.086,.445,.041)
  block(g,body,0,1.635,.032,.499,.089,.425,.044)
  mesh(g,new T.CylinderGeometry(.127,.147,.059,32),chrome,0,1.682,.025)
  mesh(g,new T.CylinderGeometry(.134,.134,.09,40),piano,0,1.735,.025)
  mesh(g,new T.CylinderGeometry(.125,.134,.024,40),body,0,1.79,.025)
  car.userData.lidarRing=flat(0xffffff,{toneMapped:false})
  mesh(g,new T.CylinderGeometry(.135,.135,.011,40),car.userData.lidarRing,0,1.757,.025)
  for(const s of [-1,1])mesh(g,new T.CylinderGeometry(.021,.021,.018,16),black,s*.163,1.686,.102)
  consolidate(g)
}
const tyre=metal(0x141418,.814,.024),groove=lam(0x09090c),brake=metal(0x862820,.43,.25)

export function wheel(parent,s,z,hero=false,big=false){
  const g=new T.Group(),r=big?.394:Y,v=r/Y
  g.position.set(s*(big?.916:.809),r,z)
  parent.add(g)
  const drum=(mat,rad,thick,x,segments=30)=>{
    const m=mesh(g,new T.CylinderGeometry(rad*v,rad*v,thick,segments),mat,s*x,0,0)
    m.rotation.z=PI*.5
    return m
  }
  const ring=(mat,rad,depth,x)=>{
    const m=mesh(g,new T.TorusGeometry(rad*v,depth,hero?7:4,hero?44:20),mat,s*x,0,0,false)
    m.rotation.y=PI*.5
  }
  const profile=hero?[[.22,-.114],[.283,-.118],[.325,-.106],[.344,-.073],[.348,-.055],[.348,.065],[.341,.092],[.319,.114],[.285,.119],[.246,.113],[.225,.108]]:
    [[.193,-.114],[.329,-.114],[.348,-.073],[.348,.087],[.322,.112],[.215,.109]]
  mesh(g,new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r*v,x)),hero?44:20),tyre).rotation.z=-s*PI/2
  drum(dash,.235,.203,.001,hero?44:20)
  drum(alloy,.183,.014,.104,hero?38:16)
  if(hero){
    ring(tyre,.3,.002,.118)
    ring(groove,.259,.004,.115)
    for(let i=-1;i<=1;i++)ring(groove,.347,.003,i*.042)
    for(let j=0;j<18;j++){
      const a=j*2*PI/18
      const vent=mesh(g,new T.CircleGeometry(.008,5),dash,s*.112,.154*Math.sin(a),.154*Math.cos(a),false)
      vent.rotation.y=s*PI/2
    }
    // The brake housing turns with the knuckle, never with the rim.
    const knuckle=new T.Group()
    knuckle.position.copy(g.position);parent.add(knuckle)
    g.userData.knuckle=knuckle
    block(knuckle,brake,s*.108,.025,-.156,.028,.133,.063,.013,false)
    block(knuckle,alloy,s*.123,.025,-.164,.002,.058,.012,.001,false)
  }
  ring(chrome,.233,.011,.113)
  const count=big?8:5
  for(let i=0;i<count;i++){
    const a=i*2*PI/count
    for(const dir of big?[1]:[-1,1]){
      const angle=a+dir*.194
      const span=hero?.028:.038
      const blade=block(g,dir===-1?alloy:chrome,s*.12,Math.cos(angle)*.139*v,Math.sin(angle)*.139*v,.016,.202*v,span)
      blade.rotation.x=a+dir*.31
    }
  }
  drum(dash,.057,.023,.124,hero?18:10)
  if(hero){
    drum(chrome,.026,.014,.137,16)
    for(let j=0;j<5;j++){
      const bolt=drum(chrome,.006,.014,.137,6)
      bolt.position.y=Math.cos(j*PI*.4)*.042;bolt.position.z=Math.sin(j*PI*.4)*.042
    }
  }
  return consolidate(g)
}

// The skylight, side panes and windshield enclose a real cabin, so their
// parallax and reflections remain consistent from the low and orbital views.
function cabin(g,glazing){
  glazing.transparent=true
  glazing.opacity=.758
  const leather=metal(0x282930,.679,.076),edge=lam(0x343538)
  patch(g,black,15,32,(u,v)=>bonnet(blend(-1.296,1.76,v),u*1.81-.905,.012),true,false)
  block(g,dash,0,1.004,-.884,1.453,.08,.332,.038,false)
  block(g,piano,0,1.081,-.698,.382,.157,.032,.013,false).rotation.x=-.26
  block(g,black,0,1.398,-.395,.227,.063,.049,.021,false)
  post(g,black,[0,1.529,-.315],[0,1.402,-.403],.014)
  for(const z of [.087,1.071])for(const s of [-1,1]){
    const x=s*.357
    const a=block(g,leather,x,1.125,z,.475,.366,.143,.063,false)
    a.rotation.x=-.153
    for(const d of [-1,1]){
      block(g,edge,x+d*.187,1.118,z-.053,.092,.298,.116,.044,false).rotation.x=-.13
      post(g,dash,[x+d*.077,1.27,z+.016],[x+d*.077,1.351,z+.031],.006)
    }
    block(g,leather,x,1.368,z+.029,.242,.149,.122,.046,false).rotation.x=-.108
  }
  const wheel=mesh(g,new T.TorusGeometry(.152,.0163,8,32),black,-.359,1.079,-.562,false)
  wheel.rotation.x=-.426
  block(g,leather,-.359,1.071,-.564,.172,.111,.064,.026,false)
  for(const s of [-1,1]){
    bead(g,liner,24,t=>screen(-1.262+t*.045,t*.79+s*.429-.34,.008),.008,5)
    bead(g,liner,10,t=>screen(-1.271+.069*t,s*.246+(1-t)*.22,.01),.011,4)
  }
}

export function coupe({paint=0xe0e4e3,hero=false,variant=0}={}){
  const car=new T.Group(),coach=new T.Group()
  car.add(coach)
  const body=new T.MeshPhysicalMaterial({color:paint,roughness:hero?.227:.29,metalness:hero?.35:.40,
    clearcoat:.93,clearcoatRoughness:.087,envMapIntensity:.77})
  const lights=flat(0xdf1323,{toneMapped:false})
  const glazing=hero?glass.clone():glass
  shell(coach,body,hero,variant,glazing)
  if(hero)cabin(coach,glazing)
  fascia(coach,hero,lights,variant)
  consolidate(coach)
  if(hero)sensor(car,coach,body)
  const wheels=[]
  for(const side of [-1,1])for(const z of axles){
    wheels.push(wheel(car,side,z,hero))
    contact(car,side*.813,z,.606,1.08,.82)
  }
  contact(car,0,0,3.16,6.24,.83)
  contact(car,0,0,2.43,5.7,.87)
  Object.assign(car.userData,{wheels,lights,body,coach,glazing})
  return car
}
