import {G,M,arm,dragArm,kf,mx,my,spin,maxRPMrad,add,sub,mul,mat,dot,body,norm,unit,cross,clip,aero,mulJ} from '../sim/quad.mjs'
export function allocate(T,[x,y,z]){
 return mx.map((a,i)=>Math.sqrt(clip((T+(my[i]*x-a*y)/arm**2+spin[i]*z/dragArm)/(4*kf),0,maxRPMrad**2)))
}
// Position feedback and nominal drag feedforward. Fixed-heading lab tasks and the heading supplied by the valley action dynamics share this controller.
export function pilot(s,r){
 const R=mat(s.q)
 const a=add(r.a,add(mul(sub(r.p,s.p),6.1),mul(sub(r.v,s.v),4.35)))
 let F=sub(mul(add(a,[0,0,G]),M),aero(R,s.v,[0,0,0]))
 F[2]=clip(F[2],.45*M*G,1.85*M*G)
 const u=Math.min(1,F[2]*Math.tan(.62)/Math.max(1e-8,Math.hypot(F[0],F[1])))
 F[0]*=u; F[1]*=u
 const yaw=r.yaw??0
 const z=unit(F),y=unit(cross(z,[Math.cos(yaw),Math.sin(yaw),0])),x=cross(y,z)
 const e=mul(body(R,add(add(cross(R[0],x),cross(R[1],y)),cross(R[2],z))),.5)
 const moment=add(mulJ(e.map((d,i)=>d*(i===2?85:330)-(i===2?15:27)*s.w[i])),cross(s.w,mulJ(s.w)))
 return allocate(Math.max(0,dot(F,R[2])),moment)
}
