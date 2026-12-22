import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const color=v=>new T.Color(v)
export function texture(w,h,paint) {
  const c=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas')
  c.width=w;c.height=h
  const g=c.getContext('2d')
  paint(g,w,h)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  return tex
}
export function tile(t,u,v) {
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.set(u,v)
  return t
}
export const lam=(color,options)=>new T.MeshLambertMaterial({color,...options})
export const flat=(color,options)=>new T.MeshBasicMaterial({color,...options})
export const metal=(color,roughness=0.33,metalness=0.25)=>new T.MeshStandardMaterial({color,roughness,metalness})
export function mesh(group,geo,mat,x=0,y=0,z=0,shadow=true) {
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true
  group.add(m);return m
}
export function block(group,mat,x,y,z,w,h,d,round=0,shadow=true) {
  return mesh(group,round?new RoundedBoxGeometry(w,h,d,2,round):new T.BoxGeometry(w,h,d),mat,x,y,z,shadow)
}
export function sticker(parent,mat,x,y,z,w,h,rx=0,ry=0) {
  const m=mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z,false)
  m.rotation.set(rx,ry,0)
  return m
}
export function post(g,mat,a,b,rad=0.025,r2=rad,sides=7) {
  const v=new T.Vector3(...b).sub(new T.Vector3(...a))
  const m=mesh(g,new T.CylinderGeometry(r2,rad,v.length(),sides),mat,...a)
  m.position.addScaledVector(v,0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  return m
}
export const aoTex=texture(128,128,(g,w,h)=>{
  const grad=g.createRadialGradient(64,64,2,64,64,64)
  for(const [t,v] of [[0,0.92],[0.5,0.74],[0.79,0.32],[1,0]])grad.addColorStop(t,'rgba(5,18,36,'+v+')')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
})
export function contact(parent,x,z,w,d,opacity=0.6) {
  const mat=flat(0xffffff,{transparent:true,map:aoTex,depthWrite:false,opacity})
  return sticker(parent,mat,x,0.018,z,w,d,-Math.PI/2)
}
export function labelMap(msg,bg,fg,{size=115,width=512,height=170,bold=800}={}) {
  return texture(width,height,(g,w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h)
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
    g.font=bold+' '+size+'px "Segoe UI", "Microsoft Yahei UI",sans-serif'
    g.fillText(msg,w/2,h*0.46,w*0.88)
  })
}

// Batch in longitudinal cells so near-field details needn't be sent to
// the GPU for an entire 400 m block. Geometry may also have a far proxy.
export class Batch {
  constructor(parent) {
    this.parent=parent;this.pools=new Map();this.types={}
    parent.userData.ranges??=[]
    const opaque=lam(0xffffff)
    this.define('box',new T.BoxGeometry(),opaque)
    this.define('pole',new T.CylinderGeometry(.425,.5,1,12),opaque)
    this.define('detail',this.types.box.geo,opaque,{cell:32,max:70})
    this.define('metal',this.types.box.geo,metal(0xffffff,.41,.44),{cell:64,max:149})
    this.define('light',this.types.box.geo,flat(0xffffff),{cell:90,max:166,receive:false})
  }
  define(name,geo,mat,opts={}){
    this.types[name]={geo,mat,cell:0,max:Infinity,min:0,receive:true,...opts}
  }
  add(shape,col,x,y,z,w,h,d,ry=0,rz=0,rx=0,shadow=true) {
    const type=this.types[shape]
    const cell=type.cell?Math.floor((-z+type.cell*.5)/type.cell):0
    const key=shape+':'+Number(shadow)+':'+cell
    if(!this.pools.has(key))this.pools.set(key,{type,cell,shadow,items:[]})
    this.pools.get(key).items.push([col,x,y,z,w,h,d,ry,rz,rx])
  }
  box(...p){this.add('box',...p)}
  trim(...p){this.add('detail',...p)}
  paint(col,x,y,s,w,d,rot=0){this.add('paint',col,x,y,-s,w,d,1,rot,0,-Math.PI/2,false)}
  flush(){
    const obj=new T.Object3D(),tint=new T.Color()
    for(const {type,cell,shadow,items} of this.pools.values()){
      const m=new T.InstancedMesh(type.geo,type.mat,items.length)
      let i=0
      for(const [col,x,y,z,w,h,d,ry,rz,rx] of items){
        obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz,'YXZ')
        obj.updateMatrix();m.setMatrixAt(i,obj.matrix);m.setColorAt(i,tint.set(col));i++
      }
      m.castShadow=shadow;m.receiveShadow=type.receive;m.computeBoundingSphere()
      m.matrixAutoUpdate=false
      this.parent.add(m)
      if(type.cell)this.parent.userData.ranges.push([m,cell*type.cell,type.min,type.max])
    }
    this.pools.clear()
  }
}

// Collapse a static subassembly (e.g. a wheel or a light housing) by finish.
// Dynamic steering, wheel spin, lights and soft contact shadow stay separate.
export function consolidate(g){
  const bins=new Map()
  for(const it of [...g.children]){
    if(!it.isMesh||it.material.transparent||it.isInstancedMesh)continue
    const mat=it.material
    if(!bins.has(mat))bins.set(mat,[])
    bins.get(mat).push(it)
  }
  for(const [mat,parts] of bins){
    if(parts.length<2)continue
    const pieces=parts.map(it=>{
      it.updateMatrix()
      const geo=it.geometry.index?it.geometry.toNonIndexed():it.geometry.clone()
      if(!geo.attributes.uv)geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2))
      geo.applyMatrix4(it.matrix)
      it.removeFromParent()
      return geo
    })
    const merged=mergeGeometries(pieces)
    mesh(g,merged,mat,0,0,0,parts.some(it=>it.castShadow))
    for(const part of pieces)part.dispose()
  }
  return g
}
