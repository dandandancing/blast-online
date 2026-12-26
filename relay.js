// Hosted room transport. The host publishes snapshots, guests submit controls.
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/')return new Response(PAGE,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})
 const reply=data=>Response.json(data, {headers:{'Cache-Control':'no-store'}})
 if(url.pathname!='/room'||req.method!=='POST'||req.headers.get('content-type')!=='application/json')return new Response('',{status:404})
 const raw=await req.text()
 if(raw.length>95000)return reply({error:'資料過大'})
 const {code,token,create,body,leave}=JSON.parse(raw)
 const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
 const now=Date.now(),cut=now-18000
 if(!token){
   await sql('DELETE FROM seats WHERE touched<?',cut).run()
   const key=crypto.randomUUID()
   if(create){
     const room=crypto.randomUUID().slice(0,6).toUpperCase()
     const row=await sql('INSERT OR IGNORE INTO seats VALUES(?,1,?,?,?,0) RETURNING id',room,key,now,'{}').first()
     return reply(row?{id:1,code:room,token:key}:{error:'請重新建房'})
   }
   const row=await sql(`INSERT OR IGNORE INTO seats
    SELECT ?,slot,?,?,?,0 FROM (SELECT 2 slot UNION ALL SELECT 3 UNION ALL SELECT 4)
    WHERE EXISTS(SELECT 1 FROM seats WHERE room=? AND id=1 AND busy=0)
    AND slot NOT IN (SELECT id FROM seats WHERE room=?) ORDER BY slot LIMIT 1 RETURNING id`,code,key,now,'{}',code,code).first()
   return reply(row?{id:row.id,code,token:key}:{error:'房間不存在、已滿或已開戰'})
 }
 if(leave){
   await sql('DELETE FROM seats WHERE room=? AND token=?',code,token).run()
   return reply({})
 }
 const who=await sql('SELECT id FROM seats WHERE room=? AND token=? AND touched>?',code,token,cut).first()
 if(!who)return reply({error:'連線已逾時'})
 const host=who.id===1
 if(!host && raw.length>12000)return reply({error:'操作資料過大'})
 const update=body?sql('UPDATE seats SET touched=?,payload=?,busy=? WHERE room=? AND token=?',now,JSON.stringify(body),host&&body.frame?1:0,code,token):
 sql('UPDATE seats SET touched=? WHERE room=? AND token=?',now,code,token)
 const [,list]=await env.DB.batch([update,sql('SELECT id,CASE WHEN id=? THEN NULL ELSE payload END data FROM seats WHERE room=? AND touched>? AND (id=1 OR ?=1 OR id=?) ORDER BY id',who.id,code,cut,who.id,who.id)])
 if(list.results[0]?.id!==1)return reply({error:'房主已離線'})
 if(host)return reply({ids:list.results.map(q=>q.id),inputs:list.results.slice(1).map(q=>({...JSON.parse(q.data),from:q.id}))})
 const m=JSON.parse(list.results[0].data)
 return reply({frame:m.frame,result:m.result,ids:m.ids,seq:m.seq,signal:m.signal?.[who.id]})
}}
