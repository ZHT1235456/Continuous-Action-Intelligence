import * as T from 'three'
import {streetDetail} from './city.mjs'

// Cache the two nearest local cubemaps. They contain static scenery only.
// Box projection moves the reflected facade continuously across the body;
// interpolation between anchors avoids a visible jump on a cell boundary.
export function streetProbes(renderer,scene,globe,overlays,sun,ego,traffic){
  const spacing=14
  const make=()=>{
    const rt=new T.WebGLCubeRenderTarget(144,{
      type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
    return {rt,lens:new T.CubeCamera(.19,526,rt),anchor:-Infinity}
  }
  const cells=[make(),make()]
  const uniforms={
    localA:{value:null},localB:{value:null},anchorA:{value:new T.Vector3()},
    anchorB:{value:new T.Vector3()},weightB:{value:0}
  }
  for(const [mat,isGlass] of [[ego.userData.glazing,true],[ego.userData.body,false]]){
    mat.onBeforeCompile=program=>{
      Object.assign(program.uniforms,uniforms)
      program.vertexShader='varying vec3 pointWS;\n'+program.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        pointWS=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
      program.fragmentShader=`
        varying vec3 pointWS;
        uniform samplerCube localA;
        uniform samplerCube localB;
        uniform vec3 anchorA;
        uniform vec3 anchorB;
        uniform float weightB;
        vec3 proxy(vec3 origin,vec3 ray){
          vec3 boundary=mix(vec3(-19.,.01,-55.),vec3(7.55,23.,55.),step(vec3(.0),ray));
          boundary.xz+=origin.xz;
          boundary.x=origin.x+mix(-15.,15.,step(0.,ray.x));
          vec3 t=(boundary-origin)/(ray+vec3(.00001));
          return origin+ray*min(min(t.x,t.y),min(t.z,54.));
        }
      `+program.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 direction=reflect(-normalize(vViewPosition),normal);
        vec3 worldRay=transformDirectionByInverseViewMatrix(direction,viewMatrix);
        vec3 hit=proxy(pointWS,worldRay);
        float lod=${isGlass?'0.55':'1.15'};
        vec3 localLight=mix(textureLod(localA,hit-anchorA,lod).rgb,
          textureLod(localB,hit-anchorB,lod).rgb,weightB);
        float grazing=1.-max(0.,dot(normal,normalize(vViewPosition)));
        float fresnel=pow(grazing,4.);
        localLight=min(localLight,vec3(3.5));
        ${isGlass?`
          float side=1.-abs(transformNormalByInverseViewMatrix(normal,viewMatrix).y);
          vec3 inner=vec3(.005,.009,.012)*(.58+.42*side);
          outgoingLight=inner+.31*outgoingLight+localLight*vec3(.164,.218,.244)*(.83+fresnel*1.67);
        `:`
          float highlight=smoothstep(.18,.78,pointWS.y);
          outgoingLight*=.917;
          outgoingLight+=localLight*(.091+.31*fresnel)*(.66+.34*highlight);
        `}
        #include <opaque_fragment>
      `)
    }
    mat.customProgramCacheKey=()=>isGlass?'local-glass':'local-paint'
  }
  let streetID=-1,previousLight
  function capture(cell,anchor,street){
    const {lens}=cell
    const p=street.userData.anchor?.(anchor)
    lens.position.set(-(p?.y??1.77),1.43,-(p?.x??anchor))
    const visible=traffic.map(m=>m.visible),hud=overlays.visible
    const s=renderer.shadowMap,oldUpdate=s.autoUpdate
    const road=street.userData.surface
    const wet=road.intensity.value
    const oldSun=sun.position.z,oldTarget=sun.target.position.z
    try{
      sun.position.z=oldSun-oldTarget-anchor
      sun.target.position.z=-anchor
      road.intensity.value=0
      streetDetail(street,anchor)
      for(const gate of street.userData.gantries)gate.visible=true
      for(const m of traffic)m.visible=false
      overlays.visible=false
      globe.position.copy(lens.position)
      s.autoUpdate=false;s.needsUpdate=true
      lens.update(renderer,scene)
      cell.anchor=anchor
    }finally{
      s.autoUpdate=oldUpdate;s.needsUpdate=true
      sun.position.z=oldSun;sun.target.position.z=oldTarget
      road.intensity.value=wet
      traffic.forEach((m,i)=>{m.visible=visible[i]})
      overlays.visible=hud
    }
  }
  return (street,x,dusk)=>{
    if(street.id!==streetID||previousLight!==dusk){
      streetID=street.id;previousLight=dusk
      for(const c of cells)c.anchor=-Infinity
    }
    const i=Math.floor(x/spacing),a=i*spacing,b=a+spacing
    const A=cells[i&1],B=cells[1-(i&1)]
    if(A.anchor!==a)capture(A,a,street)
    if(B.anchor!==b)capture(B,b,street)
    uniforms.localA.value=A.rt.texture
    uniforms.localB.value=B.rt.texture
    uniforms.anchorA.value.copy(A.lens.position)
    uniforms.anchorB.value.copy(B.lens.position)
    uniforms.weightB.value=T.MathUtils.smoothstep(x,a,b)
    streetDetail(street,x)
  }
}
