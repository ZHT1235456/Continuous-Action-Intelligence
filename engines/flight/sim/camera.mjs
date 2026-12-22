import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import hdrURL from '../assets/alps4.hdr?url'
export const vec=([x,y,z])=>new T.Vector3(-y,z,-x)
export async function landscape(){
 const tex=await new HDRLoader().loadAsync(hdrURL)
 tex.mapping=T.EquirectangularReflectionMapping
 return tex
}
