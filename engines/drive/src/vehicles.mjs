import * as T from 'three'
import {block,mesh,post,contact,flat,lam,metal,labelMap,sticker,texture,consolidate} from './art.mjs'
import {coupe,wheel} from './bodywork.mjs'
const rubber=lam(0x12171a),trim=metal(0x15202a),silver=metal(0xb9c1c8,.34,.72),gun=metal(0x364047)
const lamp=flat(0xe2f8ff),red=flat(0xfe3645,{toneMapped:false}),glass=metal(0x162634,.15,.58)
const amber=flat(0xffb125,{toneMapped:false}),orange=lam(0xe55013)
const fleet=lam(0xffffff,{map:labelMap('CAI · 158','#25569a','#f2ffff',{size:91})})
const beacon=flat(0xffc332,{toneMapped:false})
const warning=lam(0xffffff,{map:texture(1024,168,(g,w,h)=>{
  g.fillStyle='#f5f2e5';g.fillRect(0,0,w,h)
  g.fillStyle='#c82e1e'
  for(const side of [-1,1]){
    g.save();g.translate(w/2,0);g.scale(side,1)
    for(let x=-16;x<538;x+=143){
      g.beginPath();g.moveTo(x,0);g.lineTo(x+72,0);g.lineTo(x+189,h);g.lineTo(x+117,h);g.fill()
    }
    g.restore()
  }
})})
const tape=flat(0xffffff,{map:texture(1024,48,(g,w,h)=>{
  for(let j=0;j<12;j++){
    g.fillStyle=j%2?'#e9e3d6':'#d73521';g.fillRect(j*86,0,87,h)
    g.fillStyle='#332d2555';g.fillRect(j*86,0,5,h)
  }
})})
const slow=lam(0xffffff,{map:labelMap('道路养护  ·  注意避让','#bc610a','#fff8de',{size:62,width:768,height:102})})
const arrowPanel=texture(1024,512,(g,w,h)=>{
  g.fillStyle='#181e20';g.fillRect(0,0,w,h)
  for(let i=0;i<51;i++)for(let j=0;j<25;j++){
    g.beginPath();g.arc(i*20+12,j*20+12,6.9,0,Math.PI*2)
    g.fillStyle='#272e30';g.fill()
  }
})
const matrix=flat(0xffffff,{map:arrowPanel})

// Wedge-shaped cab windows. Longitudinal sections are in metres.
function cab(parent,material,sections) {
  const vertices=[],faces=[]
  for(const [z,w,b,t,r=.09] of sections) {
    const curve=[[-w+r,b],[w-r,b],[w,b+r],[w,t-r],[w-r,t],[0,t+.024],[-w+r,t],[-w,t-r],[-w,b+r]]
    for(const [x,y] of curve)vertices.push(x,y,z)
  }
  const n=9
  for(let k=0;k<sections.length-1;k++)for(let j=0;j<n;j++){
    const a=k*n+j,b=k*n+(j+1)%n
    faces.push(a,b,b+n,a,b+n,a+n)
  }
  for(let i=1;i<n-1;i++){
    const a=(sections.length-1)*n
    faces.push(0,i+1,i,a,a+i,a+i+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(faces);geo.computeVertexNormals()
  return mesh(parent,geo,material)
}
function serviceTruck(){
  const car=new T.Group(),frame=new T.Group()
  car.add(frame)
  const body=metal(0xf39824,.325,.28),seal=metal(0x805427,.52,.36)
  const wheels=[],lights=flat(0xdc2820,{toneMapped:false})
  contact(car,0,0,3.64,7.43,.81);contact(car,0,.27,2.96,6.08,.76)
  block(frame,rubber,0,.501,.05,1.64,.41,5.224,.054)
  block(frame,body,0,1.026,-1.764,2.01,1.166,1.98,.133)
  cab(frame,glass,[[-2.676,.931,1.28,1.44],[-2.341,.944,1.25,2.177],[-2.151,.937,1.21,2.275],[-.896,.91,1.226,2.28]])
  block(frame,body,0,2.317,-1.558,1.945,.161,1.492,.073)
  block(frame,trim,0,2.45,-1.665,1.465,.081,.285,.031)
  block(frame,body,0,1.87,-.889,1.91,.878,.139,.047)
  block(frame,glass,0,1.876,-.81,1.334,.436,.045,.021)
  block(frame,gun,0,.713,-2.77,1.96,.296,.135,.055)
  block(frame,trim,0,.985,-2.749,.957,.318,.089,.036)
  for(let j=0;j<5;j++)block(frame,silver,0,.867+j*.057,-2.8,.887,.022,.018)
  sticker(frame,fleet,0,.688,-2.843,.464,.143,0,Math.PI)
  for(const side of [-1,1]){
    const x=side*.927
    post(frame,body,[x,1.25,-2.65],[x*.976,2.273,-2.263],.061)
    post(frame,body,[x,1.25,-1.16],[x*.976,2.29,-1.16],.084)
    post(frame,trim,[x,1.45,-2.399],[1.143*side,1.49,-2.422],.026)
    post(frame,trim,[x,1.97,-2.217],[1.143*side,1.906,-2.422],.026)
    block(frame,trim,1.154*side,1.699,-2.38,.17,.412,.186,.053)
    block(frame,glass,1.154*side,1.706,-2.28,.144,.365,.034,.012)
    block(frame,amber,.555*side,2.556,-1.661,.311,.143,.218,.059)
    block(frame,trim,side*1.001,1.254,-1.159,.048,.058,.19,.014)
    block(frame,lamp,side*.716,.739,-2.844,.387,.147,.019,.009)
    block(frame,amber,side*.929,.747,-2.842,.058,.125,.021,.009)
    for(const z of [-1.756,1.802]){
      wheels.push(wheel(car,side,z,false,true))
      contact(car,.913*side,z,.65,1.09,.86)
      const fender=mesh(frame,new T.TorusGeometry(.457,.06,6,22,Math.PI),trim,side*.966,.355,z)
      fender.rotation.y=Math.PI/2
    }
    block(frame,trim,side*.926,.442,2.305,.273,.532,.074,.021)
    block(frame,silver,side*.996,.518,.251,.079,.116,1.87)
    block(frame,silver,side*.996,.744,.251,.079,.097,1.87)
    block(frame,body,side*.973,1.277,1.059,.105,.889,3.382,.023)
    for(let j=0;j<4;j++){
      const z=-.588+1.086*j
      block(frame,seal,side*1.027,1.272,z,.058,.823,.13,.016)
      block(frame,body,side*1.05,1.287,z,.032,.775,.107)
      block(frame,silver,side*1.058,1.549,z,.038,.143,.135)
      block(frame,amber,side*1.041,.845,z,.045,.045,.087)
    }
    for(let j=0;j<3;j++)block(frame,body,side*1.024,1.022+.216*j,1.037,.021,.041,3.268)
    block(frame,seal,side*.98,1.743,1.08,.166,.087,3.462,.026)
    sticker(frame,tape,side*1.036,.95,1.03,3.222,.057,0,side*Math.PI/2)
  }
  block(frame,gun,0,.842,1.04,1.968,.118,3.362)
  block(frame,body,0,1.291,-.616,1.991,.902,.112)
  for(let j=-1;j<=1;j++){
    block(frame,rubber,j*.567,.986,.141,.509,.123,.515,.044)
    mesh(frame,new T.CylinderGeometry(.039,.212,.81,20),orange,j*.567,1.432,.141)
    mesh(frame,new T.CylinderGeometry(.096,.126,.158,20),lam(0xf1eee1),j*.567,1.512,.141)
    mesh(frame,new T.CylinderGeometry(.211,.21,.052,20),orange,j*.567,1.05,.141)
  }
  block(frame,body,0,1.302,2.69,2.061,.924,.15,.026)
  block(frame,seal,0,1.751,2.697,2.14,.072,.178,.024)
  block(frame,gun,0,.414,2.641,2.033,.154,.313,.02)
  block(frame,trim,0,.597,2.616,1.993,.265,.262,.012)
  sticker(frame,warning,0,1.346,2.77,1.891,.337)
  sticker(frame,tape,0,.415,2.804,2.012,.078)
  sticker(frame,slow,0,1.042,2.773,1.429,.187)
  sticker(frame,fleet,0,.641,2.766,.472,.158)
  for(const s of [-1,1]){
    block(frame,body,s*.973,1.31,2.776,.105,.802,.065,.011)
    block(frame,gun,s*.926,1.556,2.796,.119,.193,.073,.018)
    block(frame,silver,s*.927,1.597,2.835,.081,.082,.045,.011)
    block(frame,seal,s*.542,.861,2.76,.248,.121,.058,.017)
    block(frame,silver,s*.54,.864,2.801,.129,.146,.031,.014)
    block(frame,red,s*.801,.633,2.754,.197,.141,.047,.015)
    block(frame,amber,s*.937,.633,2.754,.081,.141,.047,.015)
    block(frame,lamp,s*.649,.633,2.754,.078,.141,.047,.015)
    block(frame,silver,s*.642,1.832,1.969,.078,1.816,.092)
    post(frame,silver,[s*.64,.946,1.201],[s*.64,1.884,1.964],.023)
  }
  block(frame,gun,0,2.268,1.945,1.991,1.029,.154,.046)
  sticker(frame,matrix,0,2.268,2.026,1.918,.972)
  for(const s of [-1,1]){
    block(frame,trim,s*.721,2.799,1.961,.238,.044,.147,.015)
    mesh(frame,new T.CylinderGeometry(.085,.094,.128,14),amber,s*.721,2.88,1.961)
    for(const j of [-1,1])mesh(frame,new T.CircleGeometry(.018,9),silver,s*.937,2.268+j*.453,2.036)
  }
  function bulb(x,y,r=.046){
    mesh(frame,new T.CircleGeometry(r,10),beacon,x,2.269+y,2.044,false)
  }
  for(let j=0;j<3;j++){
    const center=-.779+j*.479
    for(let i=-4;i<=4;i++)bulb(center+.099*Math.abs(i),.0878*i)
  }
  consolidate(frame)
  Object.assign(car.userData,{wheels,lights,body})
  return car
}
export function vehicle(options={}){
  return options.truck?serviceTruck():coupe(options)
}

// Distant traffic shares three meshes per body style. Static wheel geometry
// is baked only for the decorative oncoming lane beyond the median.
const prototypes=new Map()
export function trafficModel(paint,variant=0){
  variant%=3
  if(!prototypes.has(variant)){
    const example=coupe({variant}),parts=new T.Group(),windows=new T.Group(),details=new T.Group()
    const panel=metal(0x646869,.34,.67)
    example.updateMatrixWorld(true)
    example.traverse(m=>{
      if(!m.isMesh||m.material.transparent||m.material.map)return
      const body=m.material===example.userData.body
      const geo=m.geometry.clone().applyMatrix4(m.matrixWorld)
      const glow=m.material.isMeshBasicMaterial
      const dest=body?parts:glow?details:windows
      if(!body){
        const tint=m.material.color.clone()
        const color=[]
        for(let i=0;i<geo.attributes.position.count;i++)color.push(tint.r,tint.g,tint.b)
        geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
      }
      mesh(dest,geo,body?panel:glow?lamp:glass,0,0,0,body)
    })
    const light=flat(0xffffff,{vertexColors:true})
    const dark=metal(0xffffff,.282,.35);dark.vertexColors=true
    const compact=(g,mat)=>{consolidate(g);const m=g.children[0];m.material=mat;return m}
    prototypes.set(variant,[compact(parts,panel),compact(windows,dark),compact(details,light)])
  }
  const m=new T.Group()
  for(const item of prototypes.get(variant))m.add(item.clone())
  m.children[0].material=metal(paint,.302,.45)
  contact(m,0,0,3.05,5.96,.83)
  m.rotation.y=Math.PI
  return m
}
export {character} from './walker.mjs'
export function pose(car,a) {
  const {wheels,lights,animate}=car.userData
  car.position.set(-a.y,0,-a.x);car.rotation.y=a.psi
  if(car.userData.coach){
    const coach=car.userData.coach
    // Quasi-static load transfer of the sprung body. Wheel contact patches
    // and the experiment's planar collision/feedback state stay unchanged.
    const pitch=T.MathUtils.clamp((a.a??a.ax??0)*.00221,-.018,.012)
    const roll=T.MathUtils.clamp(-(a.ay??0)*.00373,-.021,.021)
    coach.rotation.set(pitch,0,roll)
    coach.position.set(.59*roll,0,-.59*pitch)
  }
  if(wheels) {
    for(const wheel of wheels) {
      wheel.rotation.order='YXZ'
      wheel.rotation.x=-(Math.abs(a.psi)>1?a.y*Math.sign(a.psi):a.x)/wheel.position.y
      wheel.rotation.y=wheel.position.z<0?(a.delta||0):0
      if(wheel.userData.knuckle)wheel.userData.knuckle.rotation.y=wheel.rotation.y
    }
    lights.color.set((a.a??a.ax)<-.8?0xff3830:0xd9152c)
  }
  animate?.(a)
}
