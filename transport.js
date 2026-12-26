function cloudRoom(room){
 let closed=false, auth, pending, number=0, last=0, roster='', failure=0
 const received={}
 const post=(data,keepalive=false)=>fetch('/room',{method:'POST',keepalive,headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(8000)}).then(r=>r.json())
 function close(){
   if(closed)return
   closed=true
   window.removeEventListener('pagehide',close)
   if(auth)post({...auth,leave:true},true).catch(()=>{})
 }
 window.addEventListener('pagehide',close)
 const pipe={close,submit(m){
   if(m.actions)m.actions=[...(pending?.actions||[]),...m.actions].slice(-8)
   if(m.frame)m.frame.sounds=[...(pending?.frame?.sounds||[]),...m.frame.sounds].slice(-32)
   pending={...m,seq:++number,ids}
   return Promise.resolve()
 }}
 const emit=m=>pipe.onmessage({data:JSON.stringify(m)})
 async function poll(){
   const body=pending
   pending=null
   try{
     const m=await post(auth?{...auth,body}:{create:!room,code:room})
     if(closed)return
     failure=0
     if(m.error)return emit(m)
     if(!auth){
       auth={token:m.token,code:m.code}
       emit(m)
       if(m.id===1)emit({ids:[1]})
     }
     if(m.ids&&roster!==m.ids.join()){
       roster=m.ids.join();emit({ids:m.ids})
       for(const i in received)if(!m.ids.includes(+i))delete received[i]
     }
     if(m.inputs)for(const input of m.inputs){
       if(input.seq&&received[input.from]!==input.seq){
         received[input.from]=input.seq; emit(input)
       }
     }
     if(m.seq&&last!==m.seq){last=m.seq;emit({frame:m.frame,result:m.result})}
   }catch(e){
     if(closed)return
     if(!auth||++failure>=3)return pipe.onerror()
     pending??=body
   }
   if(!closed)setTimeout(poll,players.length?12:450)
 }
 setTimeout(poll,0)
 return pipe
}
