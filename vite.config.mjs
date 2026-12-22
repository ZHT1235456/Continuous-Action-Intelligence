import {defineConfig} from 'vite'
import {fileURLToPath} from 'node:url'
const at=rel=>fileURLToPath(new URL(rel,import.meta.url))
export default defineConfig({
  base:'./',
  resolve:{dedupe:['three']},
  server:{watch:{ignored:['**/src-tauri/**','**/.cache/**']}},
  worker:{format:'iife'},
  build:{outDir:at('dist'),target:'es2022',emptyOutDir:false,assetsInlineLimit:50000000}
})
