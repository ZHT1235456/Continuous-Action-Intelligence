import * as T from 'three'

// Screen-aligned planar reflections. The oblique near-plane construction
// follows Lengyel and the Three.js Reflector example (MIT). The per-camera
// projection includes the lateral HUD offset of the chase view.
export function wetReflection(renderer,scene,globe,overlays){
  const mirror=new T.PerspectiveCamera()
  const up=new T.Vector3(0,1,0),look=new T.Vector3()
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
  const buffers=new WeakMap()
  const half=!!renderer.extensions.has('EXT_color_buffer_float')
  const mvp=new T.Matrix4()

  function draw(camera,street,width,height,dusk,allow=true){
    const {road,surface}=street.userData
    surface.evening.value=Number(dusk)
    // A bird's-eye view has almost no specular return at this incidence.
    camera.getWorldDirection(look)
    if(!allow||look.y<-.86){
      surface.intensity.value=0
      renderer.render(scene,camera)
      return
    }
    let target=buffers.get(camera)
    if(!target){
      target=new T.WebGLRenderTarget(1,1,{type:half?T.HalfFloatType:T.UnsignedByteType})
      buffers.set(camera,target)
    }
    const resolution=Math.min(.5,698/width)
    target.setSize(Math.max(16,Math.floor(width*resolution)),Math.max(16,Math.floor(height*resolution)))
    mirror.position.copy(camera.position).reflect(up)
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(up)
    mirror.lookAt(look.reflect(up).add(mirror.position))
    mirror.updateMatrixWorld()
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    const p=mirror.projectionMatrix.elements
    p[8]*=-1;p[12]*=-1
    mvp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    surface.mirrorMatrix.value.copy(mvp)
    plane.set(up,-.056).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(...plane.normal,plane.constant)
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14])
    clip.multiplyScalar(2/clip.dot(q))
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()

    const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate
    const hud=overlays.visible
    try{
      road.visible=false;overlays.visible=false
      globe.position.copy(mirror.position)
      renderer.setRenderTarget(target)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(previous)
      road.visible=true;overlays.visible=hud
      globe.position.copy(camera.position)
    }
    surface.reflection.value=target.texture
    surface.intensity.value=1
    // A single directional shadow serves both normal views and both mirrors.
    renderer.shadowMap.autoUpdate=false
    try{renderer.render(scene,camera)}finally{renderer.shadowMap.autoUpdate=shadow}
  }
  return draw
}
