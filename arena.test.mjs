import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=readFileSync('index.html','utf8')
const source=html.split('<script>')[1].split('</script>')[0]
const noop=()=>{}
const stub=new Proxy(noop,{get:()=>stub,apply:()=>stub})
const sandbox={document:stub,window:stub,localStorage:{getItem:noop,setItem:noop},location:{search:''},URLSearchParams,requestAnimationFrame:noop,console,performance}
vm.runInNewContext(source.slice(0,source.lastIndexOf('      resizeCanvas();'))+`
  for(let i=1;i<=80;i++){
    buildStage(i,true)
    for(const cv of state.caves){
      let exits=0
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        if(state.grid[cv.r+dy][cv.c+dx]===0&&state.grid[cv.r+2*dy]?.[cv.c+2*dx]===0)exits++
      }
      if(!exits)throw Error('no escape '+i+' '+cv.c+','+cv.r)
    }
    if(!connected(state.grid))throw Error('disconnected '+i)
    for(const item of state.revealedItems)if(state.grid[item.row][item.col]||getCaveAt(item.col,item.row))throw Error('item '+i)
    if(state.stageTemplate!==(i-1)%8+1)throw Error('rotation')
    for(const [x,y] of [[13,7],[13,5],[1,9],[1,7],[9,1],[9,3]]){
      if([1,3].includes(state.grid[y][x])||getCaveAt(x,y))throw Error('spawn '+i)
    }
  }
  buildStage(1,true)
  state.mode='playing'
  state.enemies=[]
  audio.playPowerup=()=>{}
  audio.playPlaceBomb=()=>{}
  const p=state.player
  p.x=2.5;placeBomb()
  const b=state.bombs[0]
  p.x=1.65;p.passThroughBombs.clear();state.keys.right=true
  updatePlayer(.03)
  if(b.col!==2)throw Error('pushed without gloves')
  p.x=1.5;p.y=3.5;state.keys={};updatePlayer(.01)
  if(!p.hasPush)throw Error('pickup')
  p.y=1.5;p.x=1.65;state.keys.right=true
  const rival={...createPlayer(),id:2,x:3.5}
  players=[p,rival]
  updatePlayer(.03)
  if(b.col!==2||rival.hasPush)throw Error('player collision')
  players=[]
  state.grid[1][3]=2;updatePlayer(.03)
  if(b.col!==2)throw Error('wall')
  state.grid[1][3]=0
  state.bombs.push({...b,id:50,col:3});updatePlayer(.03)
  if(b.col!==2)throw Error('stack')
  state.bombs.pop();updatePlayer(.03)
  if(b.col!==3||b.timer!==2.5)throw Error('push')
  p.x=11.65;b.col=12;state.grid[1][12]=0
  state.flames=[{col:13,row:1,life:.3}]
  updatePlayer(.03)
  if(b.col!==13||!getCaveAt(13,1)||b.timer!==0||!b.chainScheduled)throw Error('fire')
  globalThis.passed=true
})()`,sandbox)

assert.ok(sandbox.passed)
console.log('80 open maps and glove checks passed')
