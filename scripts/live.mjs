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
 const duration=Number(process.env.SECONDS_DRIVE||40)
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
   const image=s.t>3.2&&s.x<48?'pass':s.x>115&&s.x<145&&s.yields>0?'yield':s.x>147&&s.x<157?'cross':s.x>253&&s.x<259?'boundary':s.x>211&&s.x<220?'straight':null
   if(image&&!show.has(image)){show.add(image);await page.screenshot({path:'.cache/'+image+'.png'})}
 }
 const final=traces.at(-1)
 fs.writeFileSync('.cache/live.json',JSON.stringify(traces))
 console.log(final)
 assert.ok(final.t>=duration&&final.distance>260&&final.returns>=1&&final.yields>=1)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
