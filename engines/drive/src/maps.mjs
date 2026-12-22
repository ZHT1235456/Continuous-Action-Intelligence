import * as T from 'three'
export const maps={}

// One shared texture source, independent material transforms.
export function repeat(id,u,v,ox=0,oy=0){
  const t=maps[id].clone()
  t.userData.local=true
  t.repeat.set(u,v)
  t.offset.set(ox,oy)
  return t
}

// The view and optical worker share the same decoded source pixels. Transfer
// copies so that neither canvas can detach a texture used by the other.
export async function copyMaps(){
  const keys=['colorSpace','wrapS','wrapT','anisotropy','mapping','minFilter','magFilter',
    'type','format','generateMipmaps','unpackAlignment','flipY']
  const items=await Promise.all(Object.entries(maps).map(async([id,t])=>{
    const options=Object.fromEntries(keys.map(key=>[key,t[key]]))
    const {data,width,height}=t.image
    if(t.isDataTexture)return {id,options,width,height,data:data.slice()}
    const image=await createImageBitmap(t.image,{imageOrientation:t.flipY?'flipY':'none',
      premultiplyAlpha:'none',colorSpaceConversion:'none'})
    options.flipY=false
    return {id,options,image}
  }))
  return {items,transfers:items.map(i=>i.image||i.data.buffer)}
}
export function restoreMaps(items){
  for(const {id,options,data,width,height,image} of items){
    const t=data?new T.DataTexture(data,width,height,options.format,options.type):new T.Texture(image)
    Object.assign(t,options)
    t.name=id
    t.needsUpdate=true
    maps[id]=t
  }
}
