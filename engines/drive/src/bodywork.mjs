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

// The hero car and the surrounding traffic keep separate sections. The
// same splines define sheet metal, glazing edges and flush lamp lenses.
function surfaces(fastback){
  const width=spline(fastback?
    [[-2.1,.775],[-1.88,.862],[-1.39,.924],[-.83,.898],[-.19,.885],[.6,.9],[1.37,.93],[1.71,.919],[1.97,.88],[2.1,.824]]:[[-2.1,.816],[-1.91,.887],[-1.41,.926],[-.96,.922],[-.2,.91],[.61,.916],[1.39,.928],[1.84,.916],[2.1,.859]])
  const sill=spline(fastback?
    [[-2.1,.187],[-1.73,.173],[-.47,.169],[.9,.17],[1.69,.205],[2.1,.293]]:[[-2.1,.234],[-1.73,.207],[-.47,.194],[.9,.194],[1.69,.213],[2.1,.287]])
  const shoulder=spline(fastback?
    [[-2.1,.642],[-1.93,.744],[-1.43,.858],[-1.01,.875],[-.3,.87],[.48,.892],[1.18,.963],[1.57,.989],[1.96,.964],[2.1,.94]]:[[-2.1,.725],[-1.88,.824],[-1.47,.919],[-.92,.943],[.18,.961],[1.22,1.017],[1.73,1.053],[2.1,.991]])
  const camber=spline(fastback?
    [[-2.1,.038],[-1.7,.012],[-1.34,.035],[-.58,.067],[.85,.06],[1.58,.023],[2.1,.035]]:[[-2.1,.033],[-1.68,.009],[-1.26,.056],[-.66,.073],[.91,.077],[1.61,.049],[2.1,.033]])
  const inset=spline(fastback?
    [[0,-.078],[.1,-.029],[.23,-.024],[.437,-.038],[.67,-.015],[.832,0],[.91,-.003],[.965,-.016],[.989,-.037],[1,-.069]]:[[0,-.087],[.13,-.046],[.29,-.016],[.42,-.024],[.65,-.014],[.81,0],[.92,-.006],[1,-.049]])
  const nose=spline(fastback?
    [[0,.133],[.19,.184],[.55,.193],[.79,.172],[1,.104]]:[[0,.08],[.18,.159],[.39,.184],[.57,.19],[.74,.193],[.89,.171],[1,.105]])
  const aft=spline(fastback?
    [[0,.038],[.16,.152],[.29,.199],[.43,.177],[.59,.148],[.77,.158],[.91,.174],[1,.151]]:[[0,.045],[.11,.161],[.29,.196],[.45,.191],[.57,.138],[.66,.151],[.815,.188],[.9,.181],[1,.134]])
  const roofY=spline(fastback?
    [[-1.47,.798],[-1.16,.955],[-.8,1.138],[-.44,1.303],[-.11,1.392],[.21,1.411],[.56,1.387],[.92,1.302],[1.31,1.179],[1.7,1.042],[1.976,.923]]:[[-1.47,.88],[-1.13,1.108],[-.655,1.391],[-.36,1.51],[-.08,1.547],
  [.635,1.551],[.936,1.521],[1.196,1.454],[1.624,1.209],[1.976,.994]])
  const roofX=spline(fastback?
    [[-1.47,.782],[-1.09,.739],[-.58,.701],[-.1,.678],[.65,.673],[1.1,.661],[1.6,.673],[1.976,.706]]:[[-1.47,.795],[-1.1,.756],[-.64,.706],[-.36,.691],[.15,.688],[.77,.69],[1.21,.706],[1.654,.768],[1.976,.812]])
  function skin(z,t){
    const flared=Math.exp(-sq((Math.abs(z)-1.375)/.49))
    const sweep=fastback?.007*Math.exp(-sq((t-.744-.038*z)/.054)):0
    return width(z)+inset(t)*(1-.47*flared)+.009*Math.sin(t*PI)*flared+sweep
  }
  function top(z,q){
    const outer=Math.abs(q)
    const crease=.019*Math.exp(-sq((outer-.786)/.084))-.011*Math.exp(-sq((outer-.63)/.069))
    return shoulder(z)+camber(z)*(1-q*q)+crease*(fastback?.46:1)*(1-bound((z+1.2)*1.8))+(fastback?.007:.016)*Math.sin(outer*PI)
  }
  function sidePoint(dir,z,t,d=0){
    return [dir*(skin(z,t)+d),blend(sill(z),shoulder(z),t),z]
  }
  // Roll the lamp corners into the fenders, sharing the deck edge.
  const roll=(q,p)=>p*(1-Math.abs(q)**5)+(fastback?.083*Math.abs(q)**5*(1-q**18):0)
  function endPoint(dir,q,t,d=0){
    const z=dir*2.1
    const y=blend(sill(z),shoulder(z),t)+(top(z,q)-shoulder(z))*t**5
    const pocket=fastback&&dir>0?.019*Math.exp(-((q/.417)**6)-((t-.45)/.137)**4):0
    return [skin(z,t)*q,y,z+dir*(roll(q,(dir>0?aft:nose)(t))-pocket+d)]
  }
  function bonnet(z,q,d=0){
    const extra=(z<0?-roll(q,nose(1)):roll(q,aft(1)))*bound((Math.abs(z)-1.58)/.52)**2
    return [q*skin(z,1),top(z,q)+d,z+extra]
  }
  const arch=z=>{
    const dx=Math.abs(Math.abs(z)-WB/2)
    return dx<.405?(.746-sill(z))*Math.pow(1-(dx/.405)**2,.45)/(shoulder(z)-sill(z)):0
  }
  function screen(z,q,d=0){
    return [q*roofX(z),roofY(z)+.049*(1-q*q)-.019*q**6+d,
      z-(fastback?.082:.138)*q*q*Math.sin(z*1.04)]
  }
  function doorGlass(s,z,t,d=0){
    const [x,y,zz]=screen(z,1)
    const edge=skin(zz,1)*.94
    return [s*(blend(edge,x,t)+.019*Math.sin(t*PI)+d),blend(top(zz,.94)-.008,y,t),zz]
  }
  return {bonnet,sidePoint,endPoint,arch,doorGlass,screen}
}
const touring=surfaces(false),aero=surfaces(true)

function shell(g,body,hero,variant,glazing){
  const profile=hero?aero:touring
  const {bonnet,endPoint,screen,arch,sidePoint,doorGlass}=profile
  const n=hero?80:36
  patch(g,body,hero?36:16,n,(u,v)=>bonnet(v*4.2-2.1,u*2-1),true)
  patch(g,glazing,hero?32:12,hero?46:20,(u,v)=>screen(blend(-1.47,1.976,v),u*2-1),true)
  block(g,under,0,hero?.25:.225,0,hero?1.39:1.56,.129,hero?3.56:4.135,.046)
  block(g,liner,0,.459,0,1.498,.47,4.06,.053)
  for(const s of [-1,1]){
    patch(g,body,hero?78:22,hero?30:13,(u,v)=>endPoint(s,u*2-1,hero?1-(1-v)**1.75:v),s===-1)
    // Deliberately cut the outer skin at each wheel arch. A darker recessed
    // inner surface closes the gap without a body panel crossing the tyre.
    const bounds=[-2.1,-WB/2-.405,-WB/2+.405,WB/2-.405,WB/2+.405,2.1]
    for(let j=0;j<bounds.length-1;j++){
      const a=bounds[j],b=bounds[j+1]
      const zFor=u=>blend(a,b,j%2?.5-.5*Math.cos(u*PI):u)
      patch(g,body,j%2?(hero?39:19):Math.ceil((b-a)*(hero?24:9)),hero?28:8,(u,v)=>{
        const z=zFor(u)
        return sidePoint(s,z,blend(arch(z),1,hero?1-(1-v)**1.64:v))
      },s>0)
      if(j%2){
        patch(g,liner,hero?34:20,2,(u,v)=>{
          const z=zFor(u)
          return sidePoint(s,z,arch(z),.003-.217*v)
        },s>0)
        patch(g,hero||variant===1?body:dash,hero?36:20,3,(u,v)=>{
          const z=zFor(u)
          return sidePoint(s,z,arch(z)+v*.047,.005+.005*Math.sin(PI*v))
        },s>0)
      }
    }
    if(hero){flank(g,s,body,profile);continue}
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
    for(const h of [-.068,.94]){
      const [x,y,z]=sidePoint(s,h,.819,.003)
      block(g,piano,x,y,z,.018,.034,.18,.008)
      block(g,body,x+s*.008,y+.002,z,.012,.022,.151,.005)
    }
  }
  if(hero)return
  for(const z of [-.406,1.1])bead(g,black,24,t=>screen(z,t*2-1,.003),.016)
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
}

// Ribbon surfaces conform to the curved front and rear fascias.
function ribbon(g,mat,dir,x0,x1,low,high,offset,n=24,m=3){
  patch(g,mat,n,m,(u,v)=>{
    const q=blend(x0,x1,u)
    return touring.endPoint(dir,q,blend(low(q),high(q),v),offset)
  },dir<0,false)
}
const emblem=flat(0xf7fcff,{map:texture(384,76,(g,w,h)=>{
  g.fillStyle='#f2f6f8';g.font='700 57px "Segoe UI",sans-serif'
  g.textAlign='center';g.textBaseline='middle';g.fillText('C    A    I',w/2,h*.43)
}),alphaTest:.29})
function fascia(g,lights,variant){
  const {screen,endPoint,sidePoint}=touring
  const n=24
  // Lower valance, diffuser blades, rear camera and number-plate recess.
  ribbon(g,under,1,-1,1,x=>.002,x=>.18+.062*Math.abs(x)**3,.007,n,6)
  ribbon(g,black,1,-.8,.8,x=>.005,x=>.098-.03*x*x,.013,n,3)
  ribbon(g,alloy,1,-.92,.92,q=>.151+.036*q*q,q=>.168+.036*q*q,.013,n)
  block(g,black,0,.605,2.279,.513,.171,.046,.012)
  sticker(g,plateFace(false),0,.605,2.305,.475,.142)
  const rise=x=>.832+.027*x*x+.028*Math.exp(-sq((Math.abs(x)-.876)/.19))
  ribbon(g,black,1,-.991,.991,x=>rise(x)-.145-.03*x*x,x=>rise(x)+.068,.006,n,6)
  ribbon(g,lens,1,-.983,.983,x=>rise(x)-.039-.055*x*x,x=>rise(x)+.049,.012,n)
  ribbon(g,lights,1,-.969,.969,x=>rise(x)+.005,x=>rise(x)+.038,.016,n,2)
  sticker(g,emblem,0,.811,2.307,.303,.072)
  bead(g,lights,15,u=>{
    const p=screen(1.02,u*.876-.438,.056)
    return [p[0]*1.048,p[1]-.086,p[2]+.409]
  },.008,4)
  // Closed nose with two-level lamps and a separate intake.
  ribbon(g,black,-1,-.96,.96,x=>.004,x=>.17+.063*x*x,.007,n,4)
  ribbon(g,dash,-1,-.588,.588,x=>.103,x=>.41-.106*Math.abs(x)**3,.016,n,5)
  ribbon(g,alloy,-1,-.943,.943,x=>.063,x=>.088,.011,n)
  for(let i=0;i<2;i++)
    ribbon(g,under,-1,-.519,.519,x=>.144+.051*i,x=>.162+.051*i,.019,16,1)
  block(g,black,0,.476,-2.302,.508,.17,.026,.011)
  sticker(g,plateFace(false),0,.476,-2.319,.471,.137,0,PI)
  for(const s of [-1,1]){
    const range=(a,b)=>s>0?[a,b]:[-b,-a]
    ribbon(g,lights,1,...range(.645,.969),x=>rise(x)-.085,x=>rise(x)-.049,.022,13,1)
    ribbon(g,tail,1,...range(.954,.981),x=>rise(x)-.089,x=>rise(x)+.039,.025,4,2)
    ribbon(g,lens,1,...range(.759,.941),q=>.213+.054*q*q,q=>.264+.057*q*q,.016,9,2)
    ribbon(g,tail,1,...range(.766,.931),q=>.231+.054*q*q,q=>.248+.056*q*q,.02,9,1)
    const led=q=>.827+.115*q*q
    ribbon(g,piano,-1,...range(.358,.988),q=>led(q)-.127,q=>led(q)+.046,.008,19,4)
    ribbon(g,driving,-1,...range(.373,.977),q=>led(q)-.016,q=>led(q)+.023,.016,19,1)
    ribbon(g,piano,-1,...range(.69,.942),q=>.259,q=>.686-.033*q*q,.014,11,6)
    ribbon(g,driving,-1,...range(.723,.914),q=>.558,q=>.606,.021,9,2)
    ribbon(g,chrome,-1,...range(.738,.923),q=>.361,q=>.397,.021,9,1)
    for(const d of [-1,1])bead(g,d===1?lights:driving,9,t=>sidePoint(s,d*(2.101-.231*t),.857+.033*t,.008),.011)
    if(variant===2)bead(g,alloy,8,t=>sidePoint(s,-1.918+.18*t,.72-.03*t,.007),.008)
  }
}

// Thin body-coloured arches blend into the doors. The glazing is cut
// from the same swept surface as the sail panel and the A-pillar.
function flank(g,s,body,profile){
  const {doorGlass,screen,bonnet,sidePoint,arch}=profile
  patch(g,body,78,14,(u,v)=>doorGlass(s,blend(-1.325,1.89,u),v),s>0)
  function windowEdge(u,v,d){
    const z=blend(-1.178,1.48,u)
    const taper=bound(u/.084)*bound((1-u)/.154)
    const span=Math.sqrt(Math.max(0,1-(1-taper)**2))
    const base=.057+.192*u**5,top=.923-.052*u**5
    const mid=blend(base,top,.43)
    return doorGlass(s,z,blend(mid,blend(base,top,v),span),d)
  }
  const tinted=glass.clone()
  tinted.color.setHex(0x263441)
  patch(g,tinted,74,14,(u,v)=>windowEdge(u,v,.011),s>0,false)
  for(const t of [0,1]){
    bead(g,piano,75,u=>windowEdge(u,t,.015),.012,7)
    if(t===0)bead(g,alloy,74,u=>windowEdge(u,t,.024),.0045,6)
  }
  patch(g,piano,8,16,(u,v)=>windowEdge(.512+.035*u-.023*v,v,.016),s>0)
  // A sweeping polished rail from the windscreen into the rear haunch.
  patch(g,body,12,74,(u,v)=>{
    const z=blend(-1.29,1.795,v)
    return screen(z,s*(1-u*(.081+.09*v**5)),.007)
  },s<0)
  bead(g,body,75,u=>screen(blend(-1.293,1.809,u),s,.003),.017,8)
  bead(g,shadowline,32,u=>bonnet(blend(-2.04,-1.33,u),s*(.686+.132*u),.003),.0028)
  patch(g,under,40,4,(u,v)=>sidePoint(s,blend(-.991,.991,u),v*(.049+.039*u*u),.009),s>0)
  bead(g,alloy,28,u=>sidePoint(s,blend(-.983,.983,u),.044+.039*u*u,.015),.004)
  for(let k=0;k<3;k++)bead(g,shadowline,42,t=>{
    const z=[-.896-.051*t,.05-.059*t,.933+.397*t**2][k]
    return sidePoint(s,z,blend(arch(z)+.052,.987,t),.0022)
  },.003)
  for(const z of [-.101,.863]){
    const p=sidePoint(s,z,.792,.003)
    block(g,piano,...p,.011,.026,.152,.005)
    block(g,body,p[0]+s*.004,p[1],p[2],.01,.019,.138,.004)
  }
  // Sculpted mirror cap and a narrow turn repeater.
  const z=-.873
  post(g,piano,[s*.8,.939,z+.04],[s*.951,.985,z],.028,.024)
  const mirror=mesh(g,new T.SphereGeometry(1,24,12),piano,s*.973,1.012,z)
  mirror.scale.set(.138,.052,.095)
  const cap=mesh(g,new T.SphereGeometry(1,24,10,0,PI*2,0,PI*.531),body,s*.973,1.015,z)
  cap.scale.set(.14,.052,.097)
  const pane=mesh(g,new T.CircleGeometry(1,24),chrome,s*.978,1.013,z+.08,false)
  pane.scale.set(.113,.038,1);pane.rotation.y=-s*.273
  bead(g,diode,14,u=>[s*(.971+.119*u),1.01,z-.092+.045*u*u],.003)
}

function fastbackGlass(g,body,lights,{screen,bonnet}){
  const panel=(mat,a,b,d)=>patch(g,mat,48,12,(u,v)=>screen(blend(a,b,v),u*2-1,d),true)
  for(const z of [-.405,.82])bead(g,piano,40,u=>screen(z,u*2-1,.002),.007)
  panel(body,1.791,1.953,.005)
  bead(g,shadowline,42,t=>bonnet(1.949,t*1.83-.915,.003),.003)
  for(let n=0;n<9;n++)bead(g,dash,26,t=>screen(1.03+n*.081,t*1.599-.799,.001),.001,3)
  bead(g,lights,24,u=>screen(.842,u*.862-.431,.006),.007,5)
}

function fastbackEnds(g,lights,profile){
  const {sidePoint,endPoint}=profile
  const strip=(dir,mat,a,b,low,high,d)=>patch(g,mat,64,4,(u,v)=>{
    const x=blend(a,b,u)
    return endPoint(dir,x,blend(low(x),high(x),v),d)
  },dir<0,false)
  const rear=(mat,a,b,low,high,d)=>strip(1,mat,a,b,low,high,d)
  const front=(mat,a,b,low,high,d)=>strip(-1,mat,a,b,low,high,d)
  // A shallow floating light bar and a recessed, body-colour bumper.
  const arc=q=>.818+.075*q*q-.027*q**6
  rear(piano,-1,1,q=>arc(q)-.057-.040*q*q,q=>arc(q)+.057,.007)
  rear(lens,-1,1,q=>arc(q)-.036-.041*q*q,q=>arc(q)+.034,.012)
  rear(lights,-1,1,q=>arc(q)-.005,q=>arc(q)+.017+.008*q*q,.017)
  rear(under,-.981,.981,q=>.001,q=>.121+.188*q**4,.01)
  rear(alloy,-.907,.907,q=>.089+.135*q**4,q=>.103+.141*q**4,.015)
  block(g,black,0,.565,2.263,.507,.166,.047,.014)
  sticker(g,plateFace(true),0,.565,2.288,.472,.135)
  const name=flat(0x20252b,{map:emblem.map,transparent:true,depthWrite:false})
  sticker(g,name,0,.718,2.262,.378,.076)
  mesh(g,new T.CircleGeometry(.014,14),piano,0,.667,2.265,false)
  // Closed nose, tapered headlamps, low intake.
  front(under,-.946,.946,q=>0,q=>.115+.049*q*q,.01)
  front(dash,-.64,.64,q=>.097,q=>.37-.49*q*q,.016)
  for(let i=0;i<3;i++)
    front(black,-.542,.542,q=>.133+i*.049,q=>.149+i*.049,.02)
  block(g,black,0,.411,-2.294,.508,.163,.027,.011)
  sticker(g,plateFace(true),0,.411,-2.309,.475,.136,0,PI)
  sticker(g,name,0,.575,-2.284,.192,.048,0,PI)
  for(const s of [-1,1]){
    const r=(a,b)=>s>0?[a,b]:[-b,-a]
    rear(lights,...r(.48,.982),q=>arc(q)-.042-.015*q*q,q=>arc(q)-.043+.012*q*q,.022)
    rear(lens,...r(.691,.94),q=>.162+.168*q**4,q=>.197+.168*q**4,.02)
    rear(tail,...r(.714,.91),q=>.173+.168*q**4,q=>.187+.168*q**4,.024)
    patch(g,lens,28,3,(u,v)=>sidePoint(s,2.114-.354*u,.795+.125*u+v*.118*(1-u),.004),s<0)
    bead(g,lights,24,u=>sidePoint(s,2.117-.356*u,.873+.047*u,.009),.006)
    const beam=q=>.804+.092*q*q
    front(piano,...r(.361,.989),q=>beam(q)-.093,q=>beam(q)+.051,.011)
    front(driving,...r(.376,.98),q=>beam(q)+.001,q=>beam(q)+.028,.017)
    front(black,...r(.762,.942),q=>.174,q=>.484-(Math.abs(q)-.76)*1.16,.01)
    for(let i=0;i<3;i++){
      const x=.643+.08*i
      front(diode,...r(x,x+.061),q=>beam(q)-.062,q=>beam(q)-.031,.021)
    }
    bead(g,driving,18,u=>sidePoint(s,-2.099+.238*u,.907+.051*u,.005),.008)
  }
}

function sensor(car,coach,body){
  // The fairing is tangent to the crown. Its lower rim is buried in the glass.
  const pod=new T.Group()
  coach.add(pod)
  const ring=(mat,base,height,width,length,taper)=>{
    patch(pod,mat,64,7,(u,v)=>{
      const a=2*PI*u,r=1-taper*v*v
      const shape=x=>Math.sign(x)*Math.abs(x)**.72
      const z=length*shape(Math.sin(a))*r
      return [width*shape(Math.cos(a))*r,base+height*v+.155*z,z-.305]
    },true)
  }
  ring(piano,1.324,.091,.242,.219,.27)
  ring(glass,1.411,.032,.176,.163,.12)
  ring(body,1.44,.023,.156,.144,1)
  car.userData.lidarRing=flat(0xbcdeec)
  bead(pod,car.userData.lidarRing,23,u=>[.239*(u-.5),1.461-.006*(u-.5)**2,-.151-.14*(u-.5)**4],.0024)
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
  const count=big?8:hero?7:5
  for(let i=0;i<count;i++){
    const a=i*2*PI/count
    for(const dir of big?[1]:[-1,1]){
      const angle=a+dir*.194
      const span=hero?.022:.038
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
  const {screen,bonnet}=aero
  glazing.transparent=true
  glazing.opacity=.847
  const leather=metal(0x282930,.679,.076),edge=lam(0x343538)
  patch(g,black,15,32,(u,v)=>bonnet(blend(-1.16,1.579,v),(u*2-1)*.77,.009),true,false)
  block(g,dash,0,.947,-.884,1.453,.08,.332,.038,false)
  block(g,piano,0,1.022,-.698,.382,.157,.032,.013,false).rotation.x=-.26
  block(g,black,0,1.263,-.372,.227,.063,.049,.021,false)
  post(g,black,[0,1.373,-.315],[0,1.267,-.38],.014)
  for(const z of [.059,.856])for(const s of [-1,1]){
    const x=s*.357
    const a=block(g,leather,x,1.017,z,.475,.366,.143,.063,false)
    a.rotation.x=-.153
    for(const d of [-1,1]){
      block(g,edge,x+d*.187,1.014,z-.053,.092,.298,.116,.044,false).rotation.x=-.13
      post(g,dash,[x+d*.077,1.153,z+.016],[x+d*.077,1.211,z+.031],.006)
    }
    block(g,leather,x,1.218,z+.029,.242,.149,.122,.046,false).rotation.x=-.108
  }
  const wheel=mesh(g,new T.TorusGeometry(.152,.0163,8,32),black,-.359,.97,-.562,false)
  wheel.rotation.x=-.426
  block(g,leather,-.359,.96,-.564,.172,.111,.064,.026,false)
  for(const s of [-1,1]){
    bead(g,liner,24,t=>screen(-1.262+t*.045,t*.79+s*.429-.34,.008),.008,5)
    bead(g,liner,10,t=>screen(-1.271+.069*t,s*.246+(1-t)*.22,.01),.011,4)
  }
}

export function coupe({paint=0xf8f8f6,hero=false,variant=0}={}){
  const car=new T.Group(),coach=new T.Group()
  car.add(coach)
  const body=new T.MeshPhysicalMaterial({color:paint,roughness:hero?.241:.29,metalness:hero?.224:.40,
    clearcoat:.93,clearcoatRoughness:.087,envMapIntensity:.77})
  const lights=flat(0xdf1323,{toneMapped:false})
  const glazing=hero?glass.clone():glass
  shell(coach,body,hero,variant,glazing)
  if(hero){
    cabin(coach,glazing)
    fastbackGlass(coach,body,lights,aero)
    fastbackEnds(coach,lights,aero)
  }else fascia(coach,lights,variant)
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
