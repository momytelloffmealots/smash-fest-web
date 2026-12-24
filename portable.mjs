import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {extname} from 'node:path'

// Package the Vite output for file:// playback, including the mesh buffer and audio.
const types={'.bin':'application/octet-stream','.ttf':'font/ttf','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg'}
const files={}
for(const name of readdirSync('dist/fest')){
  const bytes=readFileSync('dist/fest/'+name)
  files[name]='data:'+types[extname(name)]+';base64,'+bytes.toString('base64')
}
const html=readFileSync('dist/index.html','utf8')
  .replace(/<link rel="stylesheet"[^>]+href="\/([^"]+)"[^>]*>/,(_,path)=>{
    const css=readFileSync('dist/'+path,'utf8').replace(/\/fest\/([\w.-]+)/g,(_,file)=>{
      if(!Object.hasOwn(files,file))throw new Error(`Missing playable stylesheet asset: ${file}`)
      return files[file]
    })
    return '<style>'+css+'</style>'
  })
  .replace(/<script type="module"[^>]+src="\/([^"]+)"[^>]*><\/script>/,(_,path)=>{
    const js=readFileSync('dist/'+path,'utf8').replaceAll('</script','<\\/script')
    return '<script type="module">globalThis.festFiles='+JSON.stringify(files)+';\n'+js+'</script>'
  })
if(html.includes('/assets/index-'))throw new Error('Unexpected Vite output structure')
// A local HTML file has no HTTP charset header. Keep the declaration before
// inlined assets so the entire tag fits inside the first 1024 bytes.
const charset=/<meta\s+charset=["']utf-8["']\s*\/?\s*>/i.exec(html)
if(!charset||Buffer.byteLength(html.slice(0,charset.index+charset[0].length))>1024){
  throw new Error('Declare UTF-8 in the first 1024 bytes of the playable HTML.')
}
const playable='\uFEFF'+html
const size=Buffer.byteLength(playable)
const sizeLimit=5_000_000
if(size>=sizeLimit){
  throw new Error(`Playable HTML is ${size.toLocaleString()} bytes. The limit is under ${sizeLimit.toLocaleString()} bytes.`)
}
writeFileSync('Smash Fest.html',playable)
console.log(`Smash Fest.html: ${size.toLocaleString()} bytes of ${sizeLimit.toLocaleString()} allowed`)
