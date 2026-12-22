// SI units. World and body right-handed, +x forward, +y left, +z up at rest.
// q = [w,x,y,z], R maps body -> world. Motor order is FL, BL, BR, FR.
export const dt=1/250, G=9.81, M=1.18, J=[.013,.014,.024], arm=.215/Math.SQRT2
export const kf=8.6e-6, dragArm=.016, maxRPMrad=960, tau=.027, hull=.36
export const mx=[arm,-arm,-arm,arm],my=[arm,arm,-arm,-arm],spin=[1,-1,1,-1]
export const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,s)=>a.map(x=>x*s)
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0), norm=a=>Math.hypot(...a), unit=a=>mul(a,1/Math.max(norm(a),1e-12))
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const clip=(x,l,h)=>Math.max(l,Math.min(h,x))
export const mat=([w,x,y,z])=>[
 [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
 [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
 [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]]
export const body=(R,x)=>R.map(v=>dot(v,x)), world=(R,[x,y,z])=>R[0].map((v,i)=>v*x+R[1][i]*y+R[2][i]*z)
export const hoverW=Math.sqrt(M*G/(4*kf))
export function init(p=[0,0,4.4]){
 return {p:p.slice(),v:[0,0,0],q:[1,0,0,0],w:[0,0,0],rot:Array(4).fill(hoverW),acc:[0,0,0]}
}
export function wrench(rot) {
 const f=rot.map(r=>kf*r*r)
 return [f.reduce((a,b)=>a+b,0),dot(my,f),-dot(mx,f),dragArm*dot(spin,f)]
}
export function aero(R,v,wind) {
 const u=body(R,sub(v,wind))
 return world(R,u.map((x,i)=>-x*([.128,.155,.215][i]+.018*Math.abs(x))))
}
export function rate(s,ref,wind){
 const R=mat(s.q),[T,...moment]=wrench(s.rot)
 const a=mul(add(aero(R,s.v,wind),mul(R[2],T)),1/M)
 a[2]-=G
 const gyro=cross(s.w,mulJ(s.w))
 const [q0,...qv]=s.q
 return {p:s.v,v:a,q:mul([-dot(qv,s.w),...add(mul(s.w,q0),cross(qv,s.w))],.5),
  w:sub(moment,gyro).map((x,i)=>x/J[i]),rot:s.rot.map((x,i)=>(clip(ref[i],0,maxRPMrad)-x)/tau)}
}
export const mulJ=w=>w.map((x,i)=>x*J[i])
function plus(s,k,h){
 return {p:add(s.p,mul(k.p,h)),v:add(s.v,mul(k.v,h)),w:add(s.w,mul(k.w,h)),rot:add(s.rot,mul(k.rot,h)),q:unit(add(s.q,mul(k.q,h)))}
}
// Explicit midpoint with intermediate attitude normalization and midpoint acceleration.
export function step(s,ref,wind=[0,0,0],h=dt) {
 const k=rate(plus(s,rate(s,ref,wind),h/2),ref,wind)
 return {...plus(s,k,h),acc:k.v}
}
export function gust(t,seed=1){
 const b=seed*.83
 return [.78*Math.sin(1.9*t+b), .74*Math.cos(1.4*t+b)+1.8*Math.exp(-((t-3.6)**2)/.28)*(seed%2?1:-1),.42*Math.sin(2.27*t-b)]
}
export function rng(seed){let n=seed>>>0;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)}
