import {build} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const out=resolve('dist')
mkdirSync(out,{recursive:true})
const notices={drive:'drive',flight:'flight'}
for(const name of process.argv.length>2?process.argv.slice(2):['drive','flight','index']){
  if(!['drive','flight','index'].includes(name))throw Error('Unknown page')
  const input=name+'.html'
  await build({plugins:[viteSingleFile()],build:{rollupOptions:{input:resolve(input)}}})
  const file=resolve(out,input)
  let html=readFileSync(file,'utf8')
  if(/<script[^>]+\bsrc=|<link[^>]+rel=["']stylesheet/i.test(html))throw Error(input+' needs external dependencies')
  if(notices[name]){
    const credits=readFileSync('licenses/'+notices[name]+'.txt','utf8')
    html+='\n<!--\n'+credits.replaceAll('--','—')+'\n-->\n'
    writeFileSync(file,html)
  }
  console.log(input, (html.length/1048576).toFixed(1),'MiB')
}
