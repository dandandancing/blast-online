function cloudRoom(room){
 let closed=false, auth, pending, number=0, last=0, roster='', failure=0
 const received={}
 const direct=el('direct').checked && typeof RTCPeerConnection==='function'
 const peers=new Map(),signals={}
 let mine=0,latest={},lastDirect=0
 const nonce=crypto.randomUUID()
 function drop(id){
   peers.get(id)?.pc.close()
   peers.delete(id)
   delete signals[id]
 }
 function receive(id,m){
   if(!Number.isSafeInteger(m.seq)||m.seq<=0)return
   if(id===1){
     if(m.seq<=last)return
     last=m.seq
     if(m.frame||m.result)emit({frame:m.frame,result:m.result})
   }else if(m.seq>(received[id]||0)){
     received[id]=m.seq;emit({from:id,steps:m.steps,round:m.round})
   }
 }
 function attach(id,peer,ch){
   peer.channel=ch
   ch.onmessage=e=>{
     if(peers.get(id)!==peer||typeof e.data!=='string'||e.data.length>(id===1?95000:12000))return
     try{
       const data=JSON.parse(e.data)
       if(id===1&&data.frame&&!Array.isArray(data.frame.players))return
       receive(id,data)
     }catch{}
   }
 }
 async function negotiate(id,remote){
   if(!direct||!remote?.nonce)return
   let peer=peers.get(id)
   if(peer&&peer.nonce!==remote.nonce){drop(id);peer=null;delete received[id]}
   if(peer){
     if(mine===1&&remote.sdp&&remote.to===nonce&&!peer.answered){
       peer.answered=true
       await peer.pc.setRemoteDescription({type:'answer',sdp:remote.sdp})
     }
     return
   }
   if(mine!==1&&(!remote.sdp||remote.to!==nonce))return
   const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
   peer={pc,nonce:remote.nonce}
   peers.set(id,peer)
   const publish=()=>{
     if(peers.get(id)===peer&&pc.localDescription)
       signals[id]={nonce,to:remote.nonce,sdp:pc.localDescription.sdp}
   }
   pc.onicecandidate=e=>{if(!e.candidate)publish()}
   if(mine===1){
     attach(id,peer,pc.createDataChannel('arena'))
     await pc.setLocalDescription(await pc.createOffer())
   }else{
     pc.ondatachannel=e=>attach(id,peer,e.channel)
     await pc.setRemoteDescription({type:'offer',sdp:remote.sdp})
     await pc.setLocalDescription(await pc.createAnswer())
   }
   setTimeout(publish,1800)
 }
 function link(id){
   const ch=peers.get(id)?.channel
   return ch?.readyState==='open'?ch:null
 }

 const post=(data,keepalive=false)=>fetch('/room',{method:'POST',keepalive,headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(8000)}).then(r=>r.json())
 function close(){
   if(closed)return
   closed=true;for(const id of peers.keys())drop(id)
   window.removeEventListener('pagehide',close)
   if(auth)post({...auth,leave:true},true).catch(()=>{})
 }
 window.addEventListener('pagehide',close)
 const pipe={close,mode:()=>mine===1?('直連 '+ids.filter(id=>link(id)).length+'/'+(ids.length-1)):link(1)?'直連':'雲端',submit(m){
   const packet={...m,seq:++number,ids}
   for(const id of peers.keys()){
     const ch=link(id)
     if(ch&&ch.bufferedAmount<32000)try{ch.send(JSON.stringify(packet))}catch{}
   }
   if(m.actions)m.actions=[...(pending?.actions||[]),...m.actions].slice(-8)
   if(m.frame)m.frame.sounds=[...(pending?.frame?.sounds||[]),...m.frame.sounds].slice(-32)
   pending={...m,seq:number,ids}
   return Promise.resolve()
 }}
 const emit=m=>pipe.onmessage({data:JSON.stringify(m)})
 async function poll(){
   if(pending)latest=pending
   const body={...latest,ids,signal:direct?(mine===1?signals:(signals[1]||{nonce})):null}
   pending=null
   try{
     const m=await post(auth?{...auth,body}:{create:!room,code:room})
     if(closed)return
     failure=0
     if(m.error)return emit(m)
     if(!auth){
       mine=m.id
       auth={token:m.token,code:m.code}
       emit(m)
       if(m.id===1)emit({ids:[1]})
     }
     if(m.ids&&roster!==m.ids.join()){
       roster=m.ids.join();emit({ids:m.ids})
       for(const i in received)if(!m.ids.includes(+i))delete received[i]
       if(mine===1)for(const id of peers.keys())if(!m.ids.includes(id))drop(id)
     }
     if(m.inputs)for(const input of m.inputs){
       negotiate(input.from,input.signal).catch(()=>drop(input.from))
       receive(input.from,input)
     }
     if(mine!==1){
       negotiate(1,m.signal).catch(()=>drop(1))
       receive(1,m)
     }
   }catch(e){
     if(closed)return
     if(!auth||++failure>=3)return pipe.onerror()
     pending??=body
   }
   if(!closed)setTimeout(poll,players.length?(mine===1?ids.every(id=>id===1||link(id)):link(1))?650:10:350)
 }
 setTimeout(poll,0)
 return pipe
}
