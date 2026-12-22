import {W,RGB} from './pixels.mjs'
export const WALK_W=192,WALK_H=64,WALK_SIZE=WALK_W*WALK_H*3
export function walkPixels(rgb){
  if(rgb.length!==RGB)throw Error('Expected a full camera crop')
  const u=new Uint8Array(WALK_SIZE)
  for(let y=0;y<WALK_H;y++){
    const offset=((y+8)*W+16)*3
    u.set(rgb.subarray(offset,offset+WALK_W*3),y*WALK_W*3)
  }
  return u
}
