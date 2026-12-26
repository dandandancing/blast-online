import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const page=read('index.html').replace("el('direct').parentElement.hidden=true","el('direct').parentElement.hidden=!window.RTCPeerConnection").replace("stream=new EventSource('/events?room='+encodeURIComponent(room))","stream=cloudRoom(room)").replace('const send=m=>fetch',read('transport.js')+'\nconst send=m=>stream.submit?stream.submit(m):fetch')
mkdirSync('dist/server',{recursive:true})
writeFileSync('dist/server/index.js','const PAGE='+JSON.stringify(page)+';\n'+read('relay.js'))
