import * as T from 'three'

// Linear HDR render pass shared by the two real camera projections. No
// motion history is used, so a scrubbed frame never ghosts an earlier one.
export function lensPass(renderer,drawWorld,quality){
  if(quality==='lite'||!renderer.extensions.has('EXT_color_buffer_float'))return drawWorld
  const display=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const views=new WeakMap()
  const uniforms={
    frame:{value:null},depth:{value:null},texel:{value:new T.Vector2()},
    invProjection:{value:new T.Matrix4()},evening:{value:0},darkening:{value:1},aspect:{value:1}
  }
  const mat=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D frame;
      uniform sampler2D depth;
      uniform vec2 texel;
      uniform mat4 invProjection;
      uniform float evening;
      uniform float darkening;
      uniform float aspect;
      vec3 viewAt(vec2 uv){
        float z=textureLod(depth,uv,0.).r;
        vec4 pos=invProjection*vec4(uv*2.-1.,z*2.-1.,1.);
        return pos.xyz/pos.w;
      }
      // Hemisphere obscurance with a metric cutoff. Depth is reconstructed
      // using the true off-axis lens, including the movable data panel.
      float shelter(vec2 uv,vec3 p){
        vec3 crossNormal=cross(dFdx(p),dFdy(p));
        vec3 n=crossNormal*inversesqrt(max(dot(crossNormal,crossNormal),1.e-19));
        float z=-p.z;
        if(z>=62.||z<.16)return 0.;
        vec2 pixel=gl_FragCoord.xy;
        float phi=6.2831853*fract(52.982*fract(dot(pixel,vec2(.06711056,.00583715))));
        vec2 dir=vec2(cos(phi),sin(phi));
        float sum=0.;
        float scale=clamp(.49/z,.0045,.101);
        for(int j=0;j<12;j++){
          float cycle=(float(j)+.64)/12.;
          float radius=scale*(.065+.935*cycle*cycle);
          vec2 d=dir*vec2(radius/aspect,radius);
          vec3 delta=viewAt(uv+d)-p;
          float dist=dot(delta,delta);
          float dotD=dot(delta,n)-.0025;
          float facing=clamp(dotD*inversesqrt(dist+.000041)-.125,.0,1.);
          sum+=facing*max(0.,1.-dist*1.78);
          dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        }
        return min(.59,sum*.127)*(1.-smoothstep(21.,62.,z));
      }
      vec3 highlights(vec2 uv,float level){
        vec3 c=min(textureLod(frame,uv,level).rgb,vec3(4.));
        float l=max(c.r,max(c.g,c.b));
        return c*smoothstep(.44,1.45,l);
      }
      void main(){
        vec3 p=viewAt(vUv);
        vec3 color=texture2D(frame,vUv).rgb;
        vec3 local=textureLod(frame,vUv,1.).rgb;
        // Tame single-pixel foliage and thin-wire sparkle before tone mapping.
        float edge=length(local-color);
        color=mix(color,local,clamp(.052+edge*.17,.0,.26));
        float occ=shelter(vUv,p)*darkening;
        color*=1.-occ;
        vec3 bright=highlights(vUv,2.45)*.19+highlights(vUv,3.65)*.29+highlights(vUv,5.1)*.22;
        for(int i=0;i<4;i++){
          vec2 d=vec2(i<2?1.:-1.,i%2==0?-1.:1.)*texel*vec2(14.,11.);
          bright+=highlights(vUv+d,4.62)*.075;
        }
        color+=bright*mix(.093,.211,evening);
        float value=dot(color,vec3(.2126,.7152,.0722));
        vec3 shadow=mix(vec3(.966,.991,1.03),vec3(.916,.988,1.09),evening);
        vec3 lit=mix(vec3(1.033,1.011,.98),vec3(1.072,1.02,.985),evening);
        color*=mix(shadow,lit,smoothstep(.0,.52,value));
        vec2 lens=(vUv-.5)*vec2(1.05,1.);
        color*=1.-.34*dot(lens,lens);
        gl_FragColor=vec4(max(color,vec3(.0)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=vec3((grain-.5)/328.);
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  quad.frustumCulled=false
  display.add(quad)
  return (camera,street,width,height,dusk,allow=true)=>{
    let target=views.get(camera)
    if(!target){
      target=new T.WebGLRenderTarget(width,height,{
        samples:Math.min(4,renderer.capabilities.maxSamples),type:T.HalfFloatType,
        depthTexture:new T.DepthTexture(width,height),generateMipmaps:true,
        minFilter:T.LinearMipmapLinearFilter
      })
      views.set(camera,target)
    }
    target.setSize(width,height)
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      drawWorld(camera,street,width,height,dusk,allow)
    }finally{renderer.setRenderTarget(previous)}
    uniforms.invProjection.value.copy(camera.projectionMatrixInverse)
    uniforms.depth.value=target.depthTexture;uniforms.frame.value=target.texture
    uniforms.texel.value.set(1/width,1/height)
    uniforms.aspect.value=width/height
    uniforms.evening.value=dusk?1:0
    renderer.render(display,ortho)
  }
}
