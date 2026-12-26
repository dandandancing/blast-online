import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './relay.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
const DB={prepare(sql){return {bind(...args){
 const stmt=db.prepare(sql)
 return {first:()=>stmt.get(...args),run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})}
}}},batch:items=>items.map(i=>i.all())}
const send=async data=>(await worker.fetch(new Request('https://example.org/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),{DB})).json()
const host=await send({create:true}), join=()=>send({code:host.code})
const group=[host,await join(),await join(),await join()]
assert.deepEqual(group.map(p=>p.id),[1,2,3,4])
assert.ok((await join()).error)
assert.equal((await send({...host,body:{frame:{stage:3},seq:1}})).ids.length,4)
for(const guest of group.slice(1)){
 const reply=await send({...guest,body:{seq:1,actions:['b']}})
 assert.equal(reply.frame.stage,3)
}
assert.deepEqual((await send(host)).inputs.map(p=>p.from),[2,3,4])
await send({...group[2],leave:true})
assert.deepEqual((await send(host)).ids,[1,2,4])
assert.ok((await join()).error)
await send({...host,body:{result:'平手',seq:2}})
assert.equal((await send(group[1])).result,'平手')
assert.equal((await join()).id,3)
await send({...host,leave:true})
assert.ok((await send(group[3])).error)
console.log('room tests passed')
