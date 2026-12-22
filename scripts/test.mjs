import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const target=process.env.CAI_URL||pathToFileURL('dist/index.html').href
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,120))})
const wait=ms=>page.waitForTimeout(ms)
const shot=file=>page.screenshot({path:'.cache/'+file+'.png'})
const check=async(f,pred)=>f.waitForFunction(pred,null,{timeout:30000})
async function enter(id){
 await page.locator('#'+id).evaluate(a=>{
   a.addEventListener('click',()=>{
     const tile=a.getBoundingClientRect()
     const style=getComputedStyle(document.getElementById('poster'))
     const inset=style.clipPath.match(/-?[\d.]+(?=px)/g)?.map(Number)
     const [top,right=top,bottom=top,left=right]=inset??[]
     const areas=[tile.top,innerWidth-tile.right,innerHeight-tile.bottom,tile.left]
     window.openingAligned=[top,right,bottom,left].every((p,i)=>Math.abs(p-areas[i])<3)
   },{once:true})
 })
 await page.locator('#'+id).click()
 assert.ok(await page.evaluate(()=>window.openingAligned),'opening crop must match '+id)
 await page.locator('body.live iframe').waitFor({timeout:30000})
 const f=page.frames().find(x=>x.url().includes(id+'.html'))
 assert.ok(f)
 await check(f,()=>window.telemetry?.().used>=5)
 assert.equal(page.frames().length,2)
 return f
}
async function home(f,keyboard=false){
 await page.mouse.move(90,70)
 if(keyboard)await page.keyboard.press('Escape')
 else await f.locator('#home').click()
 await page.locator('#menu:not([inert])').waitFor({timeout:8000})
 assert.equal(page.frames().length,1)
 assert.equal(page.url(),target)
}
async function interaction(f,name){
 const info=()=>f.evaluate(()=>window.telemetry())
 await check(f,()=>window.telemetry().t>3.7)
 await wait(180)
 await page.mouse.move(480,380)
 await page.keyboard.press('Space')
 await wait(200)
 const a=await info()
 assert.equal(a.paused,true)
 await wait(280)
 assert.equal((await info()).t,a.t)
 assert.ok(a.distance>2)
 if(name==='drive'){
   assert.ok(a.learned&&!a.offroad&&!a.contact)
   assert.equal(a.navigation.dir,1)
   assert.ok(a.navigation.metres>60&&a.navigation.metres<165)
   assert.equal(await f.locator('#navigation b').textContent(),'路口左转')
   assert.deepEqual((await info()).navigation,a.navigation)
 }else assert.equal(await f.locator('#navigation').count(),0)
 console.log(name,a.t,a.used,a.distance,a.phase)
 assert.equal(await f.locator('#eye').count(),0)
 await f.locator('#monitor').click()
 await check(f,()=>window.telemetry().fpv)
 await page.keyboard.press('v')
 await check(f,()=>!window.telemetry().fpv)
 if(name==='drive'){
   await f.locator('#full').click()
   await check(page,()=>!!document.fullscreenElement)
   await f.locator('#full').click()
   await check(page,()=>!document.fullscreenElement)
 }
 await page.keyboard.press('h')
 assert.ok(await f.evaluate(()=>document.body.classList.contains('clean')))
 await page.keyboard.press('h')
 await page.keyboard.press('Space')
 await page.keyboard.press('b')
 await check(f,()=>window.telemetry().interrupted)
 await check(f,()=>!window.telemetry().interrupted)
 await check(f,()=>window.telemetry().age<.18)
 assert.ok((await info()).used>a.used)
 await page.mouse.move(930,100)
 await f.locator('#choose').click()
 await f.locator('#choices button').nth(1).click()
 await check(f,()=>window.telemetry().index===1&&!window.telemetry().swapping&&window.telemetry().used>3)
 const after=await info()
 console.log('selected',after.scene??after.order,after.used)
 if(name==='flight'){
   assert.equal(after.order,'林下慢行')
   await page.keyboard.press('Shift+r')
   await check(f,()=>window.telemetry().t<2&&window.telemetry().used>=3)
 }else {assert.ok(!after.offroad&&!after.contact);assert.equal(after.scene,'network');assert.equal(after.cruise,11);assert.equal(a.session,after.session);assert.ok(after.t>a.t)}
}
fs.mkdirSync('.cache',{recursive:true})
try{
 await page.goto(target)
 await page.waitForFunction(()=>[...document.images].every(im=>im.complete&&im.naturalWidth>0))
 await shot('首页')
 assert.equal(await page.locator('main a').count(),2)
 await page.locator('#expand').click()
 await check(page,()=>!!document.fullscreenElement)
 await page.locator('#expand').click()
 await check(page,()=>!document.fullscreenElement)
 await page.mouse.move(700,420)
 let f=await enter('drive')
 await check(f,()=>window.telemetry().t>3.38)
 await shot('自动驾驶')
 await interaction(f,'drive')
 await home(f)
 f=await enter('flight')
 await check(f,()=>window.telemetry().t>3.38)
 await shot('丛林穿越')
 await interaction(f,'flight')
 await home(f,true)
 await page.setViewportSize({width:390,height:844})
 await shot('小屏首页')
 f=await enter('drive')
 await check(f,()=>window.telemetry().t>1.25)
 const bounds=await f.locator('#navigation').boundingBox()
 const controls=await f.locator('#controls').boundingBox()
 assert.ok(bounds.y>=controls.y+controls.height&&bounds.x>=0&&bounds.x+bounds.width<=390)
 await shot('小屏驾驶')
 await home(f)
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.evaluate(()=>{document.querySelector('#flight').click();document.querySelector('#cancel').click()})
 await page.waitForFunction(()=>!location.hash&&!document.querySelector('iframe')&&!document.querySelector('#menu').inert)
 assert.deepEqual(errors,[])
 console.log('PASS',target.split('/').at(-1))
}catch(e){
 console.log('failure',page.frames().map(frame=>frame.url().split('/').at(-1)))
 await shot('failure')
 throw e
}finally{await browser.close()}
