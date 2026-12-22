import * as T from 'three'
import {gait,L1,L2} from './gait.mjs'
import {mesh,block,post,contact,lam,metal,consolidate} from './art.mjs'

const PI=Math.PI
const denim=lam(0x273345),denimShade=lam(0x212b37)
const jacket=lam(0xcb741a),cuffs=lam(0x994918),cord=lam(0xd3aa64)
const leather=lam(0x262e35),pack=lam(0x2c3e46),webbing=lam(0x192327)
const buckle=metal(0xb8ae92,.44,.14),sole=lam(0xb2aaa0)
const skin=lam(0xc38867),ear=lam(0xa86850),hair=lam(0x201812),navy=lam(0x283a4c)
const eyes=lam(0x32231e)

// Surface of a garment defined by horizontal elliptical cross sections.
// Optional small angular offsets keep clothing folds out of perfect cylinders.
function fabric(g,mat,rows,N=15,fold=.009){
  const pos=[],index=[]
  for(let j=0;j<rows.length;j++){
    const [y,rx,rz,z=0,x=0]=rows[j]
    for(let i=0;i<N;i++){
      const a=2*PI*i/N,v=1+fold*(Math.sin(5*a+.41*j)+.64*Math.cos(8*a-j*.622))
      pos.push(x+rx*Math.cos(a)*v,y,z+rz*Math.sin(a)*v)
      if(j){
        const b=(j-1)*N+i,c=(j-1)*N+(i+1)%N
        index.push(b,b+N,c,c,b+N,c+N)
      }
    }
  }
  for(let i=1;i<N-1;i++){
    const p=(rows.length-1)*N
    index.push(0,i,i+1,p,p+i+1,p+i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(index);geo.computeVertexNormals()
  return mesh(g,geo,mat)
}
function joint(g,x,y,z){
  const m=new T.Group()
  m.position.set(x,y,z);g.add(m)
  return m
}
function oval(g,mat,x,y,z,a,b,c){
  const m=mesh(g,new T.SphereGeometry(1,14,10),mat,x,y,z)
  m.scale.set(a,b,c)
  return m
}

function head(parent){
  const g=joint(parent,0,.58,-.067)
  fabric(g,skin,[[-.102,.052,.052,.007],[.048,.053,.048], [.065,.059,.055]])
  fabric(g,skin,[[.001,.025,.046,-.041],[.022,.053,.065,-.027],[.073,.071,.084,-.018],
    [.135,.082,.093,-.013],[.185,.082,.087,-.002],[.226,.061,.071],[.246,.033,.033]],21,0)
  oval(g,skin,0,.095,-.107,.017,.026,.015).rotation.x=.21
  oval(g,ear,0,.061,-.097,.021,.003,.006)
  for(const s of [-1,1]){
    oval(g,ear,s*.079,.109,-.003,.012,.023,.013)
    oval(g,eyes,s*.032,.121,-.099,.012,.0042,.005)
    post(g,hair,[s*.015,.141,-.104],[s*.052,.137,-.086],.0045)
  }
  oval(g,hair,0,.156,.028,.089,.102,.078)
  fabric(g,navy,[[.164,.09,.11,-.004],[.179,.095,.112,-.006],
    [.225,.083,.098,-.003],[.254,.061,.07],[.271,.018,.026]],22)
  oval(g,navy,0,.16,-.097,.09,.011,.093).rotation.x=-.093
  oval(g,cord,0,.27,0,.009,.005,.009)
  return consolidate(g)
}
function torso(parent){
  const g=joint(parent,0,.004,0)
  fabric(g,jacket,[[.003,.169,.121],[.029,.179,.132,-.006],
    [.054,.171,.125,.005],[.087,.18,.134,.006],[.17,.168,.128,-.001],
    [.218,.169,.135,-.011],[.36,.188,.146,-.031],[.431,.204,.14,-.041],
    [.48,.194,.122,-.049],[.537,.117,.091,-.048],[.545,.079,.068,-.041]],23,.021)
  fabric(g,cuffs,[[.001,.172,.125],[.029,.181,.135]],23)
  fabric(g,jacket,[[.466,.108,.102,.048],[.501,.143,.115,.022],
    [.563,.142,.136,-.004],[.59,.108,.112,-.014]],18,.05)
  fabric(g,cuffs,[[.554,.086,.086,-.046],[.575,.083,.088,-.048]],18)
  post(g,leather,[0,.05,-.133],[0,.408,-.188],.004)
  post(g,leather,[0,.408,-.188],[0,.554,-.141],.004)
  for(const s of [-1,1]){
    post(g,cuffs,[s*.158,.204,-.089],[s*.081,.116,-.122],.006)
    post(g,cord,[s*.044,.531,-.144],[s*.041,.399,-.189],.004)
    post(g,webbing,[s*.127,.477,.108],[s*.133,.525,-.068],.023)
    post(g,webbing,[s*.133,.525,-.068],[s*.127,.383,-.14],.022)
    post(g,webbing,[s*.127,.383,-.14],[s*.161,.195,-.046],.021)
    post(g,webbing,[s*.161,.195,-.046],[s*.133,.167,.125],.017)
    block(g,buckle,s*.147,.292,-.104,.041,.043,.029,.006)
  }
  const bag=joint(g,0,.285,.146)
  bag.rotation.x=-.097
  block(bag,webbing,0,0,0,.306,.421,.155,.069)
  block(bag,pack,0,.005,.017,.3,.421,.154,.059)
  block(bag,webbing,0,-.053,.085,.267,.189,.084,.035)
  block(bag,pack,0,-.061,.107,.25,.158,.068,.026)
  block(bag,cord,0,.105,.096,.052,.033,.011,.004)
  for(const s of [-1,1])post(bag,webbing,[0,.24,.009],[s*.058,.172,.022],.011)
  consolidate(bag);consolidate(g)
  const face=head(g)
  return {body:g,face}
}

function arm(g,s){
  const upper=joint(g,s*.191,.438,-.046)
  const fore=joint(upper,s*.033,-.279,.023)
  fabric(upper,jacket,[[-.313,.067,.063,.023,s*.033],[-.26,.073,.077,.013,s*.033],
    [-.248,.066,.068,.01,s*.032],[-.14,.074,.084,0,s*.025],
    [-.012,.078,.091,0,s*.012],[.042,.06,.068,0,-s*.014],[.067,.036,.044,0,-s*.042]],17,.028)
  fabric(fore,jacket,[[-.249,.053,.053],[-.217,.063,.059,.006],[-.203,.054,.058],
    [-.105,.065,.069],[-.062,.071,.073],[-.038,.068,.079],[.031,.063,.071]],16,.032)
  fabric(fore,cuffs,[[-.275,.044,.042],[-.247,.046,.05],[-.232,.052,.052]])
  oval(fore,skin,0,-.315,.004,.038,.069,.039)
  oval(fore,skin,-s*.024,-.311,-.029,.017,.032,.018)
  consolidate(upper);consolidate(fore)
  return {upper,fore}
}
function leg(parent,s){
  const thigh=joint(parent,s*.091,0,0)
  const shin=joint(thigh,0,-L1,0)
  const foot=joint(shin,0,-L2,0)
  fabric(thigh,denim,[[-.479,.061,.063],[-.443,.071,.083,-.008],[-.406,.069,.073],
    [-.367,.076,.076,-.007],[-.233,.079,.089],[-.148,.085,.111],[.034,.094,.109]],17,.018)
  fabric(shin,denimShade,[[-.41,.063,.062],[-.381,.072,.064,.003],[-.356,.059,.058,-.009],
    [-.284,.056,.058],[-.151,.066,.079,.019],[-.116,.068,.077,.019],[-.052,.071,.068],
    [-.014,.063,.074,-.001],[.019,.068,.079]],16,.026)
  block(foot,sole,0,-.077,-.044,.128,.036,.267,.016)
  block(foot,leather,0,-.044,-.047,.128,.068,.262,.032)
  block(foot,leather,0,-.003,.001,.121,.102,.144,.028)
  for(let j=0;j<3;j++)post(foot,sole,[-.04,-.006+j*.012,-.12+j*.013],[.04,-.005+j*.012,-.122+j*.013],.003)
  consolidate(foot)
  return {thigh,shin,foot}
}

export function character(){
  const root=new T.Group(),pelvis=joint(root,0,.857,0)
  contact(root,0,0,1.08,1.16,.64)
  oval(pelvis,denim,0,-.016,0,.168,.121,.112)
  const {body,face}=torso(pelvis)
  const legs=[leg(pelvis,-1),leg(pelvis,1)],arms=[arm(body,-1),arm(body,1)]
  const shadows=[-1,1].map(s=>contact(root,s*.093,0,.36,.553,.72))
  root.userData.animate=a=>{
    const {legs:ik,height,swing,sway}=gait(a.stride??a.y,a.walkSpeed??a.vy)
    pelvis.position.y=height
    pelvis.position.x=sway*.022
    body.rotation.set(-.035-.027*Math.abs(a.walkSpeed??a.vy),-.122*swing,.035*sway)
    face.rotation.y=-.219+.123*swing
    face.rotation.x=.046+.016*sway
    for(let j=0;j<2;j++){
      const sign=j===0?1:-1
      const {hip,knee,ankle,forward,rise}=ik[j]
      const {thigh,shin,foot}=legs[j]
      thigh.position.x=-sign*.091-pelvis.position.x
      thigh.rotation.x=hip;shin.rotation.x=knee;foot.rotation.x=ankle
      const {upper,fore}=arms[j]
      upper.rotation.set(-.175-.35*sign*swing,sign*.021,-sign*.064)
      fore.rotation.x=.376-.156*sign*swing
      shadows[j].position.z=-forward
      shadows[j].material.opacity=Math.max(.12,.82-3.26*rise)
    }
  }
  return root
}
