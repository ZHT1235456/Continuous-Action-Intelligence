import * as T from 'three'
import {maps,repeat} from './maps.mjs'
import {flat,lam,sticker,texture} from './art.mjs'
import {rng} from '../sim/math.mjs'

export const blockNoise=(()=>{
  const pixels=new Uint8Array(256*256),r=rng(7813)
  for(let i=0;i<pixels.length;i++)pixels[i]=Math.floor(255*r())
  const t=new T.DataTexture(pixels,256,256,T.RedFormat)
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.needsUpdate=true
  return t
})()

export function roadShader(material,surface){
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,surface)
    shader.vertexShader='varying vec3 vRoad;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
      #include <worldpos_vertex>
      vRoad=(modelMatrix*vec4(transformed,1.)).xyz;
    `)
    shader.fragmentShader=`
      varying vec3 vRoad;
      uniform float evening;
      uniform float intensity;
      uniform mat4 mirrorMatrix;
      uniform sampler2D reflection;
      uniform sampler2D weather;
      uniform float crossing;
      float grain(vec2 p){return texture2D(weather,p*.00390625).r;}
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 p=vRoad.xz;
        float junction=1.-smoothstep(5.4,6.2,abs(p.y+crossing));
        float lane=p.x+step(p.x,-6.22)*8.84;
        float border=min(abs(abs(p.x+6.22)-.77),abs(abs(p.x+6.22)-8.08));
        float gutter=(1.-smoothstep(.03,.63,border))*(1.-junction);
        float field=grain(p*vec2(.71,.37));
        float patches=grain(p*.22)+.52*field+.23*grain(p*4.)+.10*grain(p*15.);
        float dx=abs(mod(lane+1.80+.077*(field-.5),3.60)-1.8);
        float rut=(1.-smoothstep(.028,.45,abs(dx-.78)))*(1.-junction);
        float grooves=grain(p*vec2(62.,.85));
        float tracks=rut*(.49+.38*grooves+.33*field);
        float drainage=grain(p*vec2(6.,.88));
        float spill=smoothstep(.83,1.31,patches+.31*gutter+.11*drainage);
        float damp=mix(.035,.28,evening)+spill*mix(.21,.52,evening)+.15*gutter;
        damp=clamp(damp*(1.-.48*tracks),.0,.93);
        // Vary albedo, porosity and tyre polish independently. Wide variations
        // run across texture boundaries and are fixed in world coordinates.
        float stain=.69+.25*patches-.115*tracks+.11*(grooves-.5)-.29*gutter;
        float lace=grain(p*vec2(17.,4.));
        stain*=1.-.1*step(.87,lace)*field;
        diffuseColor.rgb*=vec3(.49,.55,.64)*stain*(1.-.57*damp);
        float aggregate=diffuseColor.g;
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.094*tracks-.314*damp,.38,.94);
      `)
      .replace('#include <opaque_fragment>',`
        outgoingLight=totalDiffuse+totalSpecular*mix(.69,.32,evening);
        if(intensity>0.){
          vec4 projected=mirrorMatrix*vec4(vRoad,1.);
          vec2 uv=projected.xy/projected.w*.5+.5;
          vec3 n=texture2D(normalMap,vNormalMapUv).rgb-.5;
          float frost=clamp(.94-damp,.13,1.);
          vec2 ripples=vec2(grain(p*vec2(25.,12.)),grain(p*vec2(3.,33.)))-.5;
          vec2 scatter=(ripples+n.rg*2.6)*vec2(.019,.054)*(.36+frost);
          vec2 ripple=clamp(uv+scatter,0.,1.);
          vec2 v=vec2(.001,.006+.015*frost);
          vec3 image=texture2D(reflection,ripple).rgb*.44+
            (texture2D(reflection,ripple+v).rgb+texture2D(reflection,ripple-v).rgb)*.28;
          float angle=clamp(abs(cameraPosition.y)/length(cameraPosition-vRoad),0.,1.);
          float fresnel=.035+.86*pow(1.-angle,4.);
          float fall=smoothstep(.0,.055,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
          float opacity=(.064+.16*damp+fresnel*(.32+.27*damp))*damp;
          opacity=clamp(opacity*(.86+1.5*aggregate+.18*drainage),.0,.35);
          outgoingLight=mix(outgoingLight,image,opacity*fall);
        }
        #include <opaque_fragment>
      `)
  }
}

const markingProgram=shader=>{
  shader.uniforms.abrasion={value:maps.tarmacR}
  shader.vertexShader='varying vec2 paintCoord;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    vec4 pc=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      pc=instanceMatrix*pc;
    #endif
    paintCoord=(modelMatrix*pc).xz;
    #include <project_vertex>
  `)
  shader.fragmentShader='varying vec2 paintCoord;uniform sampler2D abrasion;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
      #include <color_fragment>
      float grit=texture2D(abrasion,paintCoord*.215).g;
      float wear=texture2D(abrasion,paintCoord*.026).g;
      diffuseColor.rgb*=clamp(.68+2.41*(grit-.76)+1.55*(wear-.77),.08,1.);
    `)
}

const arrow=texture(192,528,(g,w,h)=>{
  g.fillStyle='#fff';g.beginPath()
  for(const [x,y]of [[80,526],[112,526],[112,190],[187,239],[96,4],[5,239],[80,190]])g.lineTo(x,y)
  g.closePath();g.fill()
})
const cover=texture(512,512,(g,w,h)=>{
  g.translate(256,256)
  g.fillStyle='#35383a';g.beginPath();g.arc(0,0,254,0,Math.PI*2);g.fill()
  for(const [r,c,t] of [[246,'#101215',7],[229,'#626360',9],[220,'#201f1e',6],[205,'#686a69',2],
    [198,'#575652',9],[194,'#131516',3],[161,'#282722',2],[136,'#484b4f',13],[114,'#16171b',7],[95,'#666562',4]]){
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle=c;g.lineWidth=t;g.stroke()
  }
  for(let j=0;j<48;j++){
    g.rotate(Math.PI*2/48)
    for(let i=0;i<3;i++){
      g.fillStyle='#65645f';g.fillRect(127+i*24,1,15,7)
      g.fillStyle='#1e1d1e';g.fillRect(127+i*24,8,15,5)
    }
  }
  g.textAlign='center';g.font='bold 52px "Microsoft YaHei",sans-serif'
  g.fillStyle='#949388';g.fillText('市 政',0,18)
})
const paint=0xecebdc, yellow=0xf0b649

export function roadway(group,b,c,open,intervals){
  const road=new T.Group()
  group.add(road)
  const surface={seconds:{value:0},evening:{value:0},intensity:{value:0},crossing:{value:c??-1000},
    weather:{value:blockNoise},reflection:{value:null},mirrorMatrix:{value:new T.Matrix4()}}
  Object.assign(group.userData,{road,surface})
  const tar=new T.MeshStandardMaterial({map:maps.tarmac,normalMap:maps.tarmacN,
    normalScale:new T.Vector2(.62,.62),roughnessMap:maps.tarmacR,roughness:1,envMapIntensity:.39})
  roadShader(tar,surface)
  function pave(x,s,w,d){
    const slab=sticker(road,tar,x,0,-s,w,d,-Math.PI/2)
    const pos=slab.geometry.attributes.position,uv=slab.geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+x)/4.51,(pos.getY(i)+s)/4.7)
  }
  pave(-6.22,128,16.36,256)
  if(c!==null)for(const side of [-1,1])pave(-6.22+side*45.18,c,74,12.36)

  const line=lam(0xffffff),direction=lam(paint,{map:arrow,alphaTest:.34})
  direction.onBeforeCompile=line.onBeforeCompile=markingProgram
  b.define('paint',new T.PlaneGeometry(),line)
  b.define('arrow',new T.PlaneGeometry(),direction)
  b.define('cover',new T.PlaneGeometry(),lam(0xffffff,{map:cover,alphaTest:.4}),{cell:48,max:80})

  for(const x of [0,-8.84]){
    for(let s=4;s<256;s+=8)if(!open(s,2)){
      b.paint(paint,x-1.8,.011,s,.134,3.6)
      b.trim(0xacac9e,x-1.8,.013,-s-2.1,.09,.014,.096,0,0,0,false)
      b.add('light',0xfff8c9,x-1.8,.021,-s-2.06,.074,.008,.022,0,0,0,false)
    }
    for(let s=34;s<250;s+=64)if(!open(s,4))for(const y of [x,x-3.6])
      b.add('arrow',0xffffff,y,.016,-s,1.15,3.98,1,x===0?0:Math.PI,0,-Math.PI/2,false)
  }
  for(let s=9;s<252;s+=32) if(!open(s,2)) {
    b.add('cover',0xffffff,1.04,.009,-s,.76,.76,1,.38,0,-Math.PI/2,false)
    b.add('cover',0xffffff,-11.2,.009,-s-2,.72,.72,1,-.3,0,-Math.PI/2,false)
  }
  for(const [a,end] of intervals){
    const len=end-a,s=(a+end)/2
    for(const x of [1.56,-14.0])b.paint(paint,x,.012,s,.13,len)
    for(const x of [-5.16,-7.28])b.paint(yellow,x,.012,s,.13,len)
  }
  if(c!==null)for(const dir of [-1,1]){
    const s=c+dir*5.09
    for(let x=-13.92;x<=1.76;x+=.9)b.paint(paint,x,.022,s,.48,1.86)
    for(let j=0;j<13;j++)b.paint(paint,dir===1?3.5:-16.0,.022,c-5.45+j*.91,1.96,.49)
    b.paint(paint,dir===1?-1.8:-10.64,.022,c-dir*6.57,6.78,.28)
    for(let j=0;j<2;j++)b.paint(yellow,-6.22+dir*34,.021,c+.17-j*.34,45,.098)
    for(let i=0;i<3;i++)b.paint(paint,dir===1?-1.8:-10.64,.022,c-2.6+i*2.68,.105,.86)
  }
}

// Reuse the street's planar reflection target for the river. Rendering the
// water inside the road group keeps it out of the mirror pass itself.
export function river(group,x,s,w,d){
  const {road,surface}=group.userData
  const mat=flat(0x225c69)
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,surface)
    shader.vertexShader='varying vec3 riverPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      riverPos=(modelMatrix*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader=`
      varying vec3 riverPos;
      uniform float seconds;
      uniform float intensity;
      uniform mat4 mirrorMatrix;
      uniform sampler2D reflection;
      uniform sampler2D weather;
      float wave(vec2 p){return texture2D(weather,p*.00390625).r-.5;}
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=riverPos.xz;
      vec2 drift=seconds*vec2(.37,.61);
      float swell=wave(p*vec2(.71,2.32)-drift);
      float ripple=wave(p*vec2(2.3,9.)+drift*1.57+swell*.6);
      float chop=wave(p*vec2(7.,18.)-drift*2.4);
      float n=.55*swell+.63*ripple+.31*chop;
      float grazing=1.-abs(normalize(cameraPosition-riverPos).y);
      vec3 sky=vec3(.31,.49,.57);
      if(intensity>0.){
        vec4 proj=mirrorMatrix*vec4(riverPos.x,0.,riverPos.z,1.);
        vec2 uv=proj.xy/proj.w*.5+.5+vec2(.014*ripple,.07*n);
        vec3 reflected=texture2D(reflection,clamp(uv,.001,.999)).rgb;
        sky=mix(sky,reflected,smoothstep(0.,.045,min(uv.x,1.-uv.x)));
      }
      outgoingLight=mix(vec3(.022,.123,.157),sky,clamp(.25+.53*pow(grazing,4.)+.26*n,.15,.82));
      outgoingLight+=vec3(.47,.52,.48)*smoothstep(.34,.57,n);
      #include <opaque_fragment>
    `)
  }
  sticker(road,mat,x,-.07,-s,w,d,-Math.PI/2)
}

export function pathPaving(group,x,s,w,d){
  const material=new T.MeshStandardMaterial({
    color:0xdfecff,map:repeat('pavement',w/4.1,d/4.1),
    normalMap:repeat('pavementN',w/4.1,d/4.1),normalScale:new T.Vector2(.85,.85),
    roughness:.82,metalness:.035
  })
  return sticker(group,material,x,.135,-s,w,d,-Math.PI/2)
}
