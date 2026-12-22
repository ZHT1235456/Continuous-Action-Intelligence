import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

// Embedded by Vite. Decoding all inputs before the initial render also makes
// an immediate first-frame export identical to a shot taken after playback.
const images=import.meta.glob('./assets/*.webp',{eager:true,query:'?url',import:'default'})
const panoramas=import.meta.glob('./assets/*.hdr',{eager:true,query:'?url',import:'default'})
import {maps} from './maps.mjs'
const basename=key=>key.split('/').pop().split('.')[0]

export async function preload(){
  const hdr=new HDRLoader()
  await Promise.all([
    ...Object.entries(images).map(async ([key,url])=>{
      const id=basename(key),im=new Image()
      im.src=url
      await im.decode()
      const t=new T.Texture(im)
      if(!/[RN]$/.test(id))t.colorSpace=T.SRGBColorSpace
      t.name=id;t.anisotropy=8
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.needsUpdate=true
      maps[id]=t
    }),
    ...Object.entries(panoramas).map(async ([key,url])=>{
      const id=basename(key)
      const t=await hdr.loadAsync(url)
      t.name=id
      t.wrapS=T.RepeatWrapping
      t.mapping=id==='street'?T.EquirectangularReflectionMapping:T.UVMapping
      maps[id]=t
    })
  ])
}
