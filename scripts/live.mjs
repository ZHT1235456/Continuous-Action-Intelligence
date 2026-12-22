import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL('dist/index.html').href)
 await page.waitForFunction(()=>Array.from(document.images).every(el=>el.complete))
 await page.screenshot({path:'.cache/home.png'})
 await page.locator('#drive').click()
 await page.locator('body.live iframe').waitFor({timeout:30000})
 const f=page.frames().find(x=>x.url().includes('drive.html'))
 const traces=[]
 let last=-1,show=new Set()
 const duration=Number(process.env.SECONDS_DRIVE||64)
 const end=Date.now()+duration*3000+10000
 while(last<duration&&Date.now()<end){
   await page.waitForTimeout(220)
   const s=await f.evaluate(()=>window.telemetry())
   assert.ok(s.t>=last&&s.session===1&&!s.swapping&&s.distance>=(traces.at(-1)?.distance||0))
   assert.equal(s.contact||s.offroad,false)
   assert.ok(s.trafficGap>0,'other vehicles overlap')
   traces.push(s)
   if(s.phase[0]!==traces.at(-2)?.phase[0])console.log(s.t.toFixed(1),Math.round(s.distance),s.phase[0],s.used)
   last=s.t
   const image=s.t>1.2&&s.t<2.3?'bend':s.t>7.4&&s.t<8.3?'pass':
     s.t>14.7&&s.t<15.55&&s.light==='red'?'yield':s.light==='red'&&s.speed<.2?'stop':
     s.t>23.9&&s.t<24.7&&s.phase[0]==='礼让行人'?'pedestrian':
     s.turn===1&&s.yaw>.47&&s.yaw<.78?'left':
     s.turn===-1&&s.yaw<1.13&&s.yaw>.69?'right':
     s.t>38&&s.t<39?'water':s.t>53&&s.t<53.8?'approach':null
   if(image&&!show.has(image)){show.add(image);await page.screenshot({path:'.cache/'+image+'.png'})}
 }
 const final=traces.at(-1)
 fs.writeFileSync('.cache/live.json',JSON.stringify(traces))
 console.log(final)
 assert.ok(final.t>=duration&&final.distance>260&&final.returns>=1&&final.stops>=1&&final.releases>=1&&final.redEntries===0)
 assert.ok(traces.some(s=>s.light==='red'&&s.speed<.2&&s.stopLine>0))
 assert.ok(traces.some(s=>s.phase[0]==='礼让行人'&&s.light==='green'))
 if(duration>=64){
   assert.ok(final.left>=1&&final.right>=1)
   assert.ok(traces.some(s=>s.navigation.inside&&s.navigation.dir===1&&s.turn===1))
   assert.ok(traces.some(s=>s.navigation.inside&&s.navigation.dir===-1&&s.turn===-1))
   assert.equal(final.navigation.dir,0)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
