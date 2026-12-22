export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
export const sat = x => clamp(x, 0, 1)
export const mix = (a, b, t) => a + (b - a) * t
export const sq = x => x * x
export const smooth = x => (x = sat(x), x * x * (3 - 2 * x))
export const dSmooth = x => (x = sat(x), 6 * x * (1 - x))
export const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN
export const quantile = (a, p) => {
  if (!a.length) return NaN
  const sorted = a.slice().sort((a,b) => a-b)
  const u = sat(p)*(sorted.length-1)
  return mix(sorted[Math.floor(u)], sorted[Math.ceil(u)], u-Math.floor(u))
}
// Each source gets an independent integer stream. Calls made by one policy
// cannot move traffic, sensor or scheduler noise forward for another policy.
export function hash(x) {
  x |= 0
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d)
  x ^= x >>> 15; x = Math.imul(x, 0x846ca68b)
  return (x ^ (x >>> 16)) >>> 0
}
export function rng(seed) {
  let state = seed | 0
  return () => hash(state = (state + 0x9e3779b9) | 0) / 4294967296
}
export const normal = r => Math.sqrt(-2*Math.log(1-r())) * Math.cos(2*Math.PI*r())
export const counter = (seed, step, stream=0) => hash(seed ^ Math.imul(step+1,0x9e3779b9) ^ Math.imul(1+stream,0x6c8e9cf5))/4294967296
