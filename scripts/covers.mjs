import fs from 'node:fs'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',hmr:false,watch:null},logLevel:'error'})
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
const tests={}
const finals={
 drive:{x:56,y:-9.41,yaw:-2.55,view:-.7,d:9.6,h:1.44,tilt:.59,fov:33.6,aperture:.05},
 flight:{x:21,h:2.1,y:-1.4,el:.172,yaw:2.79,pitch:-.04,bank:-.16,d:1.12,tilt:-.035,fov:33,aperture:.010}
}
tests.drive=[finals.drive,{...finals.drive,x:31,view:-1.63,yaw:-2.73},{...finals.drive,x:76}]
tests.flight=[finals.flight,{...finals.flight,x:14,y:1.47,yaw:2.76,pitch:-.08},{...finals.flight,x:18,y:-2.4,bank:.1},{...finals.flight,x:6,y:-2.4},{...finals.flight,x:38,y:2.43,el:.02},{...finals.flight,x:28,y:1.7,el:.05}]
const draft=process.argv.includes('--draft')
try{
 await server.listen()
 for(const name of ['drive','flight']){
   if(process.argv.includes(name==='drive'?'flight':'drive'))continue
   const page=await browser.newPage()
   page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,290))})
   await page.goto(server.resolvedUrls.local[0])
   await page.evaluate(async([n,s])=>{window.shoot=await (await import('/scripts/photography.mjs')).shoot(n,s)},[name,draft?480:2048])
   await page.waitForTimeout(500)
   for(const [idx,settings] of (draft?tests[name]:[finals[name]]).entries()){
     const data=await page.evaluate(async([o,n])=>window.shoot(o,n),[settings,draft?8:80])
     const target=draft?'.cache/'+name+idx+'.webp':'assets/'+name+'.webp'
     fs.writeFileSync(target,Buffer.from(data,'base64'));console.log(target)
   }
   await page.close()
 }
}finally{await browser.close();await server.close()}
