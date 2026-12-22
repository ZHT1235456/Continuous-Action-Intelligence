// The world is the only owner of depot positions and intersection schedules.
// Traffic is drawn into both camera views and tested for contact after integration.
export const BLOCK=256, JUNCTION=154
export const depot=n=>n*BLOCK+[56,68,48,59][n%4]
export const crossing=n=>n*BLOCK+JUNCTION-1.775

export class AvenueTraffic{
  constructor(seed=0){
    this.seed=seed
    this.arrival=new Map()
  }
  at(x,t){
    const n=Math.max(0,Math.floor((x-16)/BLOCK))
    const actors=[]
    for(let i=n;i<=n+1;i++){
      const s=depot(i)
      if((i+this.seed)%5!==4&&s>x-30&&s<x+168)actors.push({id:1,kind:'truck',x:s,y:0,psi:0,hl:2.84,hw:1.1,vx:0,vy:0})
      const a=crossing(i)
      const variant=(this.seed+i)%4
      if(a-x<73&&!this.arrival.has(i))this.arrival.set(i,t)
      if(variant!==2&&this.arrival.has(i)){
        const dir=variant===1?-1:1,vy=dir*(variant===3?4.8:5.7)
        const y=vy*(t-this.arrival.get(i)-5.25)+1.45
        if(Math.abs(y)<42)actors.push({id:2,kind:'cross',x:a+(dir<0?3.55:0),y,psi:dir*Math.PI/2,
          hl:2.33,hw:.98,vx:0,vy})
      }
    }
    for(const q of this.arrival.keys())if(q<n)this.arrival.delete(q)
    return actors
  }
}
