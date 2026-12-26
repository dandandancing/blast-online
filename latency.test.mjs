import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=readFileSync('index.html','utf8')
const source=html.split('<script>')[1].split('</script>')[0]
const noop=()=>{}
const stub=new Proxy(noop,{get:()=>stub,apply:()=>stub})
const sandbox={document:stub,window:stub,localStorage:{getItem:noop},location:{search:''},URLSearchParams,requestAnimationFrame:noop,console,performance}
vm.runInNewContext(source.slice(0,source.lastIndexOf('      resizeCanvas();'))+`
  me=2
  buildStage(1,true)
  state.mode='playing'
  state.player.id=2
  players=[state.player]
  const original={...state.player,pass:[]}
  state.keys.right=true
  advanceGuest(1/60)
  const first=state.player.x
  for(let i=0;i<5;i++)advanceGuest(1/60)
  state.keys.right=false
  for(let i=0;i<24;i++)advanceGuest(1/60)
  const before=state.player.x
  players=[state.player={...original}]
  reconcile([])
  const after=state.player.x
  players=[state.player={...original,x:before,ack:30}]
  reconcile([])
  globalThis.check={first,before,after,remaining:history.length}
  me=1;round=123
  audio.playPlaceBomb=()=>{}
  const other={...createPlayer(),id:2,maxBombs:3}
  players=[{...createPlayer(),id:1},other]
  const msg={round,from:2,steps:[[1,16.667,4,'b'],[2,16.667,0,'']]}
  acceptSteps(msg);battle(.04)
  other.x=2.5
  acceptSteps(msg);battle(.04)
  globalThis.bombs=state.bombs.length
  globalThis.ack=other.ack
})()`,sandbox)
const {first,before,after,remaining}=sandbox.check
assert.ok(first>1.5)
assert.ok(Math.abs(before-1.86)<.001)
assert.ok(Math.abs(after-before)<.001)
assert.equal(remaining,0)
console.log('first frame, tap, stale snapshot replay, acknowledgement passed',sandbox.check)

assert.equal(sandbox.bombs,1)
assert.equal(sandbox.ack,2)
