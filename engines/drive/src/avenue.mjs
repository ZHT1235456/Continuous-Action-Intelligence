import * as T from 'three'
import {city} from './city.mjs'
import {BLOCK,localJ} from '../sim/route.mjs'
import {hash} from '../sim/math.mjs'

// Keep three cells around the camera. Reclaim GPU instance buffers as
// well as cell-local geometry and materials. Texture atlases are shared.
export function retire({tile,road}){
  const geometry=new Set(),materials=new Set()
  for(const group of [tile,road]){
    group.removeFromParent()
    group.traverse(m=>{
      if(m.isInstancedMesh)m.dispose()
      if(m.geometry&&!m.geometry.userData.shared)geometry.add(m.geometry)
      if(m.material&&!m.material.userData.shared)materials.add(m.material)
    })
  }
  for(const g of geometry)g.dispose()
  for(const m of materials){
    for(const map of [m.map,m.normalMap])if(map?.userData.local)map.dispose()
    m.dispose()
  }
}

export function avenue(){
  const group=new T.Group(),road=new T.Group(),tiles=[],walls=[],gantries=[]
  group.add(road)
  function generate(index){
    const tile=city({scene:'cross',marker:localJ(index)-1.775,index,variant:hash(index)})
    const meta=tile.userData
    for(const m of meta.walls)m.emissiveIntensity=m.userData.day??0
    group.add(tile);road.add(meta.road)
    // Reflection and lighting uniforms are global. Paint and gutter wear
    // reference the actual station of this cell's junction.
    const shared=group.userData.surface??={...meta.surface}
    for(const key of Object.keys(shared))if(key!=='crossing')meta.surface[key]=shared[key]
    meta.surface.crossing.value+=index*BLOCK
    for(const obj of [tile,meta.road]){
      obj.position.z=-BLOCK*index
      obj.updateMatrix()
    }
    for(const gate of meta.gantries)gate.userData.station=index*BLOCK-gate.position.z
    return {tile,index,road:meta.road}
  }
  let anchor
  group.userData={road,tiles,walls,gantries,lamps:[],place(x,t){
    const start=Math.floor((x-94)/BLOCK)
    if(anchor!==start){
      for(let n=start;n<start+3;n++){
        const slot=(n%3+3)%3
        if(tiles[slot]?.index===n)continue
        if(tiles[slot])retire(tiles[slot])
        tiles[slot]=generate(n)
      }
      walls.length=gantries.length=0
      for(const {tile} of tiles){
        walls.push(...tile.userData.walls)
        gantries.push(...tile.userData.gantries)
      }
      anchor=start
    }
    group.userData.surface.seconds.value=t
    for(const {tile} of tiles)tile.userData.tick(t)
  }}
  group.userData.place(0,0)
  return group
}
