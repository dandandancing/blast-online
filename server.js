import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const page=readFileSync(new URL('./index.html',import.meta.url))
const rooms=new Map(), clients=new Map()
function emit(p,msg){
  if(p.res.writableLength>256000) return p.res.destroy()
  p.res.write('data: '+JSON.stringify(msg)+'\n\n')
}
function roster(room){
  for(const p of room.values()) emit(p,{ids:[...room.keys()]})
}
createServer(async(req,res)=>{
  const fail=(code=400)=>res.writeHead(code).end()
  const url=new URL('http://localhost'+req.url)
  if(url.pathname==='/') return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(page)
  if(url.pathname==='/events' && req.method==='GET'){
    let code=url.searchParams.get('room')
    if(!code){
      do code=randomBytes(3).toString('hex').toUpperCase()
      while(rooms.has(code))
      rooms.set(code,new Map())
    }
    const room=rooms.get(code)
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
    if(!room||room.size>=4||room.busy) return res.end('data: {"error":"房間不存在、已滿或已開戰"}\n\n')
    const id=[1,2,3,4].find(n=>!room.has(n))
    const token=randomBytes(24).toString('hex')
    const p={id,res,room}
    room.set(id,p)
    clients.set(token,p)
    res.on('close',()=>{
      clients.delete(token)
      room.delete(id)
      if(id===1){
        rooms.delete(code)
        for(const q of room.values()) q.res.end()
      }else if(room.has(1)) roster(room)
    })
    emit(p,{code,id,token})
    return roster(room)
  }
  if(req.method!=='POST'||url.pathname!=='/send') return fail(404)
  const p=clients.get(req.headers['x-session'])
  if(!p) return fail(403)
  try{
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){
      raw+=chunk
      if(raw.length>(p.id===1?65536:512)) return fail(413)
    }
    const m=JSON.parse(raw), room=p.room
    if(p.id===1){
      room.busy=!!m.frame
      for(const q of room.values()) if(q!==p) emit(q,{frame:m.frame,result:m.result})
    }else if(room.busy && room.has(1)){
      emit(room.get(1),{from:p.id,keys:m.keys,actions:m.actions})
    }
    res.writeHead(204).end()
  }catch{fail()}
}).listen(process.env.PORT||3000)
setInterval(()=>{for(const p of clients.values()) emit(p,{ping:1})},12000)
