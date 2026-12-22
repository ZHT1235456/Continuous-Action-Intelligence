import * as T from 'three'

// Rounded cross sections lofted from nose to tail. Each section is z, half width,
// half height and keel centre, all measured in the body frame in metres.
export function hullSkin(sections){
 const pos=[],uv=[],idx=[],n=40
 const signpow=x=>Math.sign(x)*Math.pow(Math.abs(x),.66)
 for(const [j,[z,w,h,y]] of sections.entries()){
  for(let i=0;i<=n;i++){
   const a=2*Math.PI*i/n
   pos.push(w*signpow(Math.cos(a)),y+h*signpow(Math.sin(a)),z)
   uv.push(i/n,j/(sections.length-1))
   if(j&&i<n){
    const b=j*(n+1)+i,a=b-n-1
    idx.push(a,a+1,b,b,a+1,b+1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
export function composite(){
 const c=document.createElement('canvas');c.width=c.height=96
 const ctx=c.getContext('2d')
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  const h=(i+j)%2,g=ctx.createLinearGradient(i*16,j*16,i*16+16*h,j*16+16*(1-h))
  g.addColorStop(0,'#182029');g.addColorStop(.6,h?'#48545b':'#303a42');g.addColorStop(1,'#141b22')
  ctx.fillStyle=g;ctx.fillRect(16*i,16*j,16,16)
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping
 t.repeat.set(6,11);t.rotation=.63;t.anisotropy=8
 return new T.MeshStandardMaterial({map:t,metalness:.53,roughness:.33})
}
export function marking(){
 const c=document.createElement('canvas');c.width=512;c.height=96
 const g=c.getContext('2d')
 g.fillStyle='#101a22';g.fillRect(0,0,512,96)
 g.fillStyle='#e9edea';g.font='600 53px Arial';g.fillText('C A I    /   0 7',25,68)
 for(let j=0;j<11;j++){
  g.fillStyle=j<4?'#ffc060':'#4b5961'
  g.fillRect(362+12*j,18,6,60)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,metalness:.22,roughness:.42})
}
export function fan(sign){
 const g=new T.BufferGeometry(),verts=[],idx=[],colors=[]
 const base=new T.Color(0x17242c),edge=new T.Color(0xe4a648)
 for(let j=0;j<3;j++){
  const theta=2*Math.PI*j/3
  for(let i=0;i<=22;i++){
   const f=i/22,r=.007+.125*f,w=.004+.009*Math.sin(Math.PI*f)**.57
   const sweep=sign*(.013*f*f-.003*f)
   for(const side of [-1,1]){
    const u=sweep+side*w
    verts.push(Math.cos(theta)*r-Math.sin(theta)*u,side*w*(.33-.29*f)*sign,Math.sin(theta)*r+Math.cos(theta)*u)
    colors.push(...(i>19?edge:base).toArray())
   }
   const t=j*46+i*2
   if(i)idx.push(t-2,t-1,t,t,t-1,t+1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals()
 return new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.57,depthWrite:false}))
}
export function glow(color,x,y,z,parent){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fffe');g.addColorStop(.18,'#fff6');g.addColorStop(.54,'#fff2');g.addColorStop(1,'#fff0')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const light=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
 light.position.set(x,y,z);light.scale.set(.057,.057,1);parent.add(light)
 return light
}
