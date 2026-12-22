import {hash} from './math.mjs'

// The streaming grid is a memory boundary. Neither junctions nor building
// footprints need to be periodic at its edges.
export const BLOCK=256, STOP=6.57, ARM=8.2
export const localJ=i=>i===0?154:132+hash(i*349+37)%63
export const center=i=>i*BLOCK+localJ(i)
export const depot=i=>i*BLOCK+(i===0?56:43+hash(i*607+81)%23)
export const hasDepot=(i,seed)=>i===0||(localJ(i)>154&&hash(i*937+seed*3)%100<55)
export const crossing=i=>center(i)-1.775

// Seconds in a common simulation clock. Both directions have a protected
// clearance interval. Offsets vary by junction, regardless of ego progress.
export const CYCLE=29
export function lights(i,t){
  const offset=i===0?6.5:i===1?18:(hash(i*757+349)%290)/10
  const phase=(t+offset)%CYCLE
  return {
    phase,
    main:phase<15?'green':phase<18?'amber':'red',
    side:phase<19.6?'red':phase<25.2?'green':phase<27.4?'amber':'red'
  }
}
