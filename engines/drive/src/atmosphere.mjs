import * as T from 'three'
import {maps} from './maps.mjs'

// The HDR textures are sampled in linear light. Reorient the measured solar
// peak with respect to -Z, the direction of travel, independently of yaw.
export function atmosphere(){
  const mat=new T.ShaderMaterial({
    uniforms:{evening:{value:false},panorama:{value:maps.day}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 sight;
      void main(){
        sight=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D panorama;
      uniform bool evening;
      varying vec3 sight;
      void main(){
        vec3 v=normalize(sight);
        float h=asin(clamp(v.y,0.,1.));
        float az=atan(v.z,v.x)*0.1591549431;
        float orient=evening ? .8590 : .9128;
        vec2 uv=vec2(az+orient,.5+h*.31830989+(evening?.009:0.));
        vec3 sky=texture2D(panorama,uv).rgb;
        float low=exp(-max(h,0.)*9.);
        vec3 sunDir=evening ? normalize(vec3(-.059,.0795,-1.)) : normalize(vec3(-.415,1.12,-.91));
        float a=clamp(1.-dot(sunDir,v),0.,2.);
        if(evening){
          vec3 haze=mix(vec3(.22,.245,.56),vec3(1.4,.52,.23),low);
          sky=min(sky,vec3(6.))*mix(vec3(.36,.60,1.18),vec3(1.31,.64,.275),low)*.565;
          sky+=haze*.09+vec3(7.4,3.8,1.57)*(1.-smoothstep(.000121,.000143,a));
          sky+=vec3(.84,.245,.057)*exp(-a*210.)+vec3(1.8,.55,.13)*exp(-a*2400.);
        }else{
          sky=sky*vec3(1.23,1.36,1.53)+vec3(.11,.12,.13)*low;
          sky+=vec3(.9,.71,.45)*exp(-a*52.);
        }
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const globe=new T.Mesh(new T.SphereGeometry(420,48,28),mat)
  globe.renderOrder=-10;globe.frustumCulled=false
  return globe
}

export function grade(scene,renderer,globe,hemi,sun,dusk){
  globe.material.uniforms.evening.value=dusk
  globe.material.uniforms.panorama.value=dusk?maps.dusk:maps.day
  scene.environment=maps.street
  scene.environmentRotation.y=.79
  scene.environmentIntensity=dusk?.255:.56
  scene.fog.color.set(dusk?0xcc8874:0xa8bbc9)
  scene.fog.density=dusk?.0064:.0055
  hemi.color.set(dusk?0xa3baf7:0xc1daf7)
  hemi.groundColor.set(dusk?0x9a6d66:0xb5a38a)
  hemi.intensity=dusk?1.04:1.49
  sun.color.set(dusk?0xffad60:0xffebc7)
  sun.intensity=dusk?1.97:3.07
  renderer.toneMappingExposure=dusk?.973:.972
}
