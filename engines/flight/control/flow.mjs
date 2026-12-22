export function filter(x,v,b,k,h){
 const e=x-b,d=v+k*e,g=Math.exp(-k*h)
 return [b+(e+d*h)*g,(v-k*d*h)*g]
}
