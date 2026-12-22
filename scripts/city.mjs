import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {verifyCity} from './verify-city.mjs'
import suite from '../test/city.json' with {type:'json'}
const vite=await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:5227},logLevel:'error'})
await vite.listen()
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
try{
 fs.mkdirSync('.cache',{recursive:true})
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',err=>console.log(err.message))
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 await page.goto(vite.resolvedUrls.local[0])
 await page.evaluate(async()=>window.testDrive=await (await import('/scripts/city-trial.mjs')).cityCamera())
 const verify=process.argv.includes('--suite')
 const stress=process.argv.includes('--stress')
 const gaps=[.1,.6,1.2,1.8,2.5,3.1,3.7,4.3,4.9,5.5,6.6,7.4,8.3,9.4,11.1]
 const lags=[[12,11],[16,11],[16,13],[20,16],[12,8],[12,0],[16,6],[22,4],[25,0]]
 const short=[
  ...gaps.map(gap=>({file:'drop-'+Math.round(10*gap),duration:14,gap})),
  ...lags.map(([period,delay])=>({file:'lag-'+period+'-'+delay,duration:14,period,delay}))
 ]
 const trials=stress?short:verify?suite:JSON.parse(process.env.TRIALS||'[{"duration":100}]')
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
 if(stress){
  fs.writeFileSync('.cache/city-stress.json',JSON.stringify(JSON.parse(tidy(results)),null,2)+'\n')
  for(const [name,r] of Object.entries(results)){
   assert.equal(r.t,14,name+' truncated')
   assert.ok(!r.contact&&!r.offroad&&r.minGap>0&&r.bend>.3,name+' bend safety')
   if(r.gap>=0)assert.equal(r.used,132,name+' missing eight frames')
  }
  console.log('Verified',trials.length,'short stress drives')
 }
 if(verify){
  fs.writeFileSync('.cache/city-summary.json',JSON.stringify(JSON.parse(tidy(results)),null,2)+'\n')
  verifyCity(results)
  console.log('Verified',trials.length,'city drives')
 }
}finally{await browser.close();await vite.close()}
