import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import suite from '../test/drives.json' with {type:'json'}
const vite=await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:5220},logLevel:'error'})
await vite.listen()
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 fs.mkdirSync('.cache',{recursive:true})
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',err=>console.log(err.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 await page.goto(vite.resolvedUrls.local[0])
 await page.evaluate(async()=>window.testDrive=await (await import('/scripts/stream-trial.mjs')).camera())
 const verify=process.argv.includes('--suite')
 const trials=verify?suite:JSON.parse(process.env.TRIALS||'[{"duration":100}]')
 const tidy=v=>JSON.stringify(v,(_,v)=>typeof v==='number'?+v.toFixed(3):v)
 const results={}
 for(const config of trials){
  assert.match(config.file||'route',/^[a-z0-9_-]+$/i)
  const result=await page.evaluate(options=>window.testDrive(options),config)
  const {series,...summary}=result
  console.log(tidy(summary))
  fs.writeFileSync('.cache/'+(config.file||'route')+'.json',tidy(result))
  results[config.file||'route']=summary
 }
 if(verify){
  fs.writeFileSync('.cache/trials.json',JSON.stringify(JSON.parse(tidy(results)),null,2)+'\n')
  for(const [id,r] of Object.entries(results)){
   assert.equal(r.contact||r.offroad,false,id+' contact or off road')
   assert.equal(r.t,r.duration,id+' incomplete')
   assert.ok(r.trafficGap>0,id+' traffic overlap')
  }
  assert.ok(results.cruise.distance>2000&&results.cruise.intersections>=8&&results.cruise.returns>=7)
  assert.ok(results.baseline.passes>0&&results.baseline.yields>0)
  assert.equal(results['no-truck'].passes,0)
  assert.equal(results['no-cross'].yields,0)
  const open=results['empty-junctions']
  assert.ok(open.yields===0&&open.intersections>=4&&open.returns>=4,'empty junction rollout')
  assert.ok(results.blackout.stopped>1)
 }
}finally{await browser.close();await vite.close()}
