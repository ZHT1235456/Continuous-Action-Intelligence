import {hullSkin,composite,fan,marking,glow} from './airframe.mjs'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {vec} from '../sim/camera.mjs'
import {mx,my,spin} from '../sim/quad.mjs'
const standard=(color,metalness=.12,roughness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness})
export function batch(group){
 const lists=new Map()
 for(const m of [...group.children]){
  if(!m.isMesh||m.userData.keep)continue
  m.updateMatrix()
  const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  g.applyMatrix4(m.matrix)
  if(!lists.has(m.material))lists.set(m.material,[])
  lists.get(m.material).push(g)
  group.remove(m)
 }
 for(const [mat,arr] of lists){
  const m=new T.Mesh(mergeGeometries(arr),mat);m.castShadow=m.receiveShadow=true;group.add(m)
  for(const g of arr)g.dispose()
 }
}
export function parts(group){
 function make(g,m,x,y,z){
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);group.add(mesh);mesh.castShadow=mesh.receiveShadow=true
  return mesh
 }
 const box=(m,x,y,z,w,h,d,r=0)=>make(r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,x,y,z)
 const cyl=(m,x,y,z,r,h,n=24,r2=r)=>make(new T.CylinderGeometry(r,r2,h,n),m,x,y,z)
 const rod=(m,a,b,r,n=10)=>{
   const v=new T.Vector3(...b).sub(new T.Vector3(...a))
   const c=cyl(m,...a.map((x,i)=>(x+b[i])/2),r,v.length(),n)
   c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return c
 }
 return {make,box,cyl,rod}
}
function propellerBlur(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d');ctx.translate(128,128)
 for(let r=8;r<126;r++){
  ctx.strokeStyle='rgba(20,30,35,'+(r>120?.65:.17+Math.sin(r*.72)*.055)+')'
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
 }
 for(let j=0;j<3;j++)for(let i=0;i<56;i++){
  ctx.rotate(Math.PI*2/168)
  ctx.strokeStyle='rgba(19,27,34,'+Math.pow(i/56,7)*.66+')'
  ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(123,0);ctx.stroke()
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map:t,transparent:true,side:T.DoubleSide,depthWrite:false})
}
export function quad({tilt=0}={}){
 const root=new T.Group(),props=[],{box,cyl,make,rod}=parts(root)
 const pearl=new T.MeshPhysicalMaterial({color:0xedeee9,roughness:.26,metalness:.22,clearcoat:.72,clearcoatRoughness:.24})
 const ink=standard(0x1f2b35,.48,.28),rubber=standard(0x0f161c,.15,.51),silver=standard(0xa8b2b9,.85,.24)
 const gold=standard(0xf7ac38,.54,.25),copper=standard(0xd78e4a,.68,.26),carbon=composite()
 const iris=new T.MeshPhysicalMaterial({color:0x091927,roughness:.07,metalness:.76,clearcoat:1})
 const led=new T.MeshBasicMaterial({color:0x26ffdc}),warm=new T.MeshBasicMaterial({color:0xff5935})
 const blur=propellerBlur()
 // Sandwich fuselage with a contoured upper fairing and a gold separation line.
 const ring=[[-.12,.005,.004,0],[-.112,.035,.018,0],[-.091,.054,.03,0],[-.055,.065,.036,0],[.038,.068,.037,0],[.084,.062,.032,0],[.108,.052,.025,0],[.114,.045,.021,0],[.115,.001,.001,0]]
 make(hullSkin(ring.map(([z,x,y])=>[z,x,y,-.007])),ink,0,0,0)
 make(hullSkin(ring.map(([z,x,y])=>[z,x*1.024,y*.33,.009])),gold,0,0,0)
 make(hullSkin(ring.map(([z,x,y])=>[z,x*1.035,y*.59,.019])),pearl,0,0,0)
 box(carbon,0,-.037,.023,.092,.022,.141,.01)
 box(rubber,0,.038,.01,.095,.016,.159,.008)
 box(pearl,0,.047,.012,.086,.012,.15,.006)
 box(ink,0,.053,-.035,.08,.002,.014,.001)
 box(gold,0,.054,-.027,.081,.002,.004)
 box(ink,0,.054,.046,.065,.004,.048,.002)
 for(let j=0;j<8;j++)box(silver,0,.056,.027+j*.005,.059,.0016,.0012)
 cyl(ink,0,.055,-.007,.011,.004)
 cyl(silver,0,.057,-.007,.007,.002)
 cyl(led,0,.058,-.007,.003,.002)
 // Rear status bridge, battery release, lower vents and stereo optical housings.
 box(rubber,0,0,.110,.111,.046,.017,.008)
 box(silver,0,.018,.116,.08,.003,.005,.001)
 box(marking(),0,.007,.119,.061,.012,.001)
 box(ink,0,-.008,.118,.07,.013,.004,.002)
 for(let i=0;i<7;i++)box(i===6?rubber:led,(i-3)*.008,-.007,.1204,.006,.003,.001)
 for(const side of [-1,1]){
  for(const [m,r,z] of [[silver,.0105,.118],[ink,.009,.120],[iris,.0066,.122]])cyl(m,side*.042,0,z,r,.004,24).rotation.x=Math.PI/2
  box(gold,side*.037,-.021,.116,.019,.003,.007,.001)
  box(ink,side*.064,.006,.002,.018,.042,.116,.008)
  box(carbon,side*.071,.004,.005,.007,.024,.082,.003)
  box(gold,side*.073,.019,-.026,.005,.004,.021)
  for(let j=0;j<7;j++)box(rubber,side*.075,.004,.0005+j*.005,.002,.017,.002).rotation.x=.25
  for(const fore of [-1,1]){
   cyl(silver,side*.047,.036,fore*.061,.003,.003,10)
   cyl(rubber,side*.047,.038,fore*.061,.0015,.001,6)
   // Wide stance, paired carbon legs and rubber contact pads.
   rod(carbon,[side*.042,-.018,fore*.046],[side*.075,-.091,fore*.078],.0058)
   rod(silver,[side*.039,-.028,fore*.077],[side*.075,-.09,fore*.078],.0022)
   rod(rubber,[side*.075,-.092,fore*.096],[side*.075,-.092,fore*.052],.0051)
   rod(gold,[side*.071,-.083,fore*.074],[side*.073,-.087,fore*.076],.006)
   box(ink,side*.039,.01,fore*.085,.024,.016,.023,.005)
  }
  for(let j=0;j<6;j++)box(rubber,side*.021,-.048,.014+j*.009,.03,.002,.003)
 }
 // Independently stabilized forward optical pod and concentric lens elements.
 const pod=new T.Group(),lens=parts(pod)
 pod.position.set(0,-.054,-.084)
 cyl(rubber,0,-.032,-.076,.027,.023)
 cyl(silver,0,-.035,-.076,.029,.004)
 const coat=new T.MeshPhysicalMaterial({color:0x1f5a73,roughness:.05,metalness:.52,clearcoat:1})
 lens.box(ink,0,0,0,.057,.047,.047,.011)
 for(const [m,r,z,h] of [[silver,.023,-.021,.007],[rubber,.021,-.026,.009],[gold,.0205,-.031,.0018],[ink,.02,-.033,.003],[iris,.017,-.034,.003],[coat,.013,-.035,.002],[iris,.009,-.036,.001]]){
  lens.cyl(m,0,0,z,r,h,48).rotation.x=Math.PI/2
 }
 for(const side of [-1,1]){
  lens.cyl(silver,side*.028,0,0,.014,.005).rotation.z=Math.PI/2
  lens.cyl(ink,side*.031,0,0,.009,.004).rotation.z=Math.PI/2
  rod(ink,[side*.026,-.027,-.067],[side*.032,-.054,-.084],.005)
  for(const [m,r,z] of [[silver,.01,-.106],[rubber,.009,-.109],[iris,.006,-.112]])cyl(m,side*.031,.007,z,r,.004).rotation.x=Math.PI/2
 }
 batch(pod);root.add(pod)
 for(let j=0;j<4;j++){
  const x=-my[j],z=-mx[j],lamp=z>0?led:warm
  const a=[x*.26,.002,z*.27],b=[x,.018,z]
  rod(carbon,a,b,.0153,20)
  rod(ink,[x*.28,-.007,z*.36],[x,.012,z*1.04],.006)
  rod(silver,[x*.33,.016,z*.34],[x,.031,z],.0025)
  rod(pearl,a,[x*.5,.008,z*.5],.0195,24)
  rod(gold,[x*.5,.008,z*.5],[x*.538,.008,z*.538],.0188,24)
  rod(ink,[x*.54,.008,z*.54],[x*.62,.009,z*.62],.0177,24)
  rod(ink,[x*.86,.016,z*.86],b,.017,24)
  rod(copper,[x*.83,.016,z*.83],[x*.852,.016,z*.852],.0166,24)
  cyl(ink,x,.014,z,.025,.033,36,.019)
  cyl(lamp,x,-.001,z,.021,.006,36,.019)
  cyl(ink,x,-.006,z,.019,.005,36,.014)
  cyl(silver,x,-.01,z,.011,.005)
  cyl(iris,x,-.013,z,.007,.002)
  glow(z>0?0x28ffcc:0xff6944,x,-.004,z+Math.sign(z)*.019,root)
  cyl(rubber,x,.027,z,.026,.004)
  cyl(gold,x,.03,z,.024,.002)
  cyl(copper,x,.038,z,.0185,.017,36)
  cyl(ink,x,.047,z,.023,.009,36)
  cyl(silver,x,.052,z,.02,.002)
  cyl(rubber,x,.055,z,.016,.006,32,.02)
  for(let n=0;n<14;n++){
   const u=n*Math.PI/7
   box(ink,x+.020*Math.cos(u),.037,z+.020*Math.sin(u),.005,.014,.004).rotation.y=-u
   if(n%2===0)cyl(silver,x+.013*Math.cos(u),.058,z+.013*Math.sin(u),.0014,.002,8)
  }
  cyl(ink,x,.061,z,.009,.01)
  cyl(silver,x,.067,z,.006,.005,6)
  cyl(rubber,x,.07,z,.003,.002,6)
  const disk=make(new T.PlaneGeometry(.264,.264),blur,x,.061,z)
  disk.rotation.x=-Math.PI/2;disk.userData.keep=true;disk.castShadow=false;props.push(disk)
  const blade=fan(spin[j]);blade.userData.keep=true;blade.position.set(x,.061,z)
  root.add(blade);disk.userData.blade=blade
 }
 batch(root)
 let last=0
 const orient=new T.Quaternion(),angles=new T.Euler()
 function update(s,t){
  root.position.copy(vec(s.p))
  const [w,x,y,z]=s.q;root.quaternion.set(-y,z,-x,w)
  const yaw=Math.atan2(2*(x*y+w*z),1-2*(y*y+z*z))
  orient.setFromEuler(angles.set(-tilt,yaw,0,'YXZ'))
  pod.quaternion.copy(root.quaternion).invert().multiply(orient)
  props.forEach((r,i)=>{
   r.rotation.z+=spin[i]*s.rot[i]*(t-last)*.024
   r.userData.blade.rotation.y=r.rotation.z
  })
  last=t
 }
 return {root,update}
}
