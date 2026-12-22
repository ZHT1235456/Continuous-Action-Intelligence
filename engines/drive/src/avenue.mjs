import * as T from 'three'
import {city} from './city.mjs'
import {BLOCK, JUNCTION} from '../sim/avenue.mjs'

// Only three blocks are resident. Relocate a block after it is outside
// both the chase camera and the front frustum. The car never teleports.
export function avenue(){
  const group=new T.Group(),road=new T.Group(),tiles=[],walls=[],gantries=[]
  group.add(road)
  let surface,tar
  for(let i=0;i<3;i++){
    const tile=city({scene:'cross',marker:JUNCTION-1.775,variant:i*19})
    const meta=tile.userData
    tiles.push({tile,road:meta.road})
    group.add(tile);road.add(meta.road)
    surface??=meta.surface
    tar??=meta.road.children[0].material
    for(const slab of meta.road.children)slab.material=tar
    walls.push(...meta.walls)
    gantries.push(...meta.gantries)
  }
  let anchor
  group.userData={road,tiles,surface,walls,gantries,lamps:[],place(x){
    const start=Math.floor((x-94)/BLOCK)
    if(anchor===start)return
    for(let n=start;n<start+3;n++){
      const slot=tiles[(n%3+3)%3]
      for(const obj of [slot.tile,slot.road]){
        obj.position.z=-BLOCK*n
        obj.updateMatrix()
      }
      for(const gate of slot.tile.userData.gantries)gate.userData.station=n*BLOCK-gate.position.z
    }
    anchor=start
  }}
  group.userData.place(0)
  return group
}
