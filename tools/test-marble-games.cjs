// Run with Node 18+ from either repository. No network or real Firebase data.
const path=require('node:path')
const base= require('fs').existsSync(path.join(__dirname,'../app/src/main/assets/js/marbles.js'))?
  path.join(__dirname,'../app/src/main/assets/js'):path.join(__dirname,'../js')
const assert=require('node:assert/strict')
const {opening,move,legal,hexBot,webStart,webAct,webBot,support,cells,near}=require(path.join(base,'marbles.js'))
const ps=Array.from({length:4},(_,i)=>({id:'p'+i,color:i,name:'Player '+i}))
let s=opening(ps.slice(0,2));assert.equal(s.board.length,61)
for(let i of [0,1])assert.equal(s.board.filter(x=>x===i).length,14)
s.board.fill(-1)
const mid=cells.findIndex(p=>p.q===0&&p.r===0)
s.board.fill(0,mid,mid+3);s.board.fill(1,mid+3,mid+5)
assert(!legal(s,[mid+1,mid+2],0))
assert(!legal(s,[mid,mid,mid],0))
assert(!legal(s,[mid,mid+2],0))
assert(legal(s,[mid,mid+1,mid+2],1))
s.board[near[mid][1]]=1
assert(!legal(s,[mid,mid+1,mid+2],1))
s.score[0]=5;move(s,0,{g:[mid,mid+1,mid+2],d:0});assert.equal(s.winner,0)
for(let skill of ['easy','medium','hard']){
s=opening(ps.slice(0,2));s.opts={skill}
for(let i=0;i<150&&!s.over;i++){
let a=hexBot(s);assert(legal(s,a.g,a.d));move(s,s.turn,a)
for(let j=0;j<2;j++)assert.equal(s.board.filter(x=>x===j).length,14-s.score[1-j])
}}
for(let n=2;n<=4;n++)for(let r=0;r<20;r++){
s=webStart(ps.slice(0,n));assert.equal(s.pegs.length,n*(9-n))
webAct(s,0,{type:'auto'});assert.equal(s.bands.length,n*(7-n))
let t=structuredClone(s)
for(let j=0;j<n;j++)webAct(t,j,{type:'pass'})
assert.equal(t.winners.length,n)
for(let k=0;k<120&&!s.over;k++)webAct(s,s.turn,webBot(s))
assert(s.over);assert.equal(s.cups.flat().concat(s.balls.map(b=>b.c)).filter(c=>c<4).length,n*6)
}
s=webStart(ps.slice(0,2));s.phase='play';s.cups=[[4],[5]]
webAct(s,0,{type:'place',x:18,y:18,slot:0});assert(!s.over)
webAct(s,1,{type:'place',x:18,y:18,slot:0});assert.deepEqual(s.winners,[0,1])
console.log('Board rules and 60 full Tightrope simulations passed')
// Client smoke tests
const fs=require('fs'),vm=require('vm')
function client(host){
const elements={},listeners={},rooms={},sent=[],apis={}
function elem(id){
if(elements[id])return elements[id]
return elements[id]={dataset:{},style:{},innerHTML:'',classList:{add(){},toggle(){}},firstChild:{classList:{add(){}}},querySelector:q=>elem(id+q),querySelectorAll:()=>[],addEventListener:(k,h)=>listeners[id+k]=h,getContext:()=>new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},{get:(a,k)=>a[k]||(()=>{})}),getBoundingClientRect:()=>({width:360,height:360,left:0,top:0}),setPointerCapture(){}}
}
const App={esc:x=>x,screens:{},Store:{get:(k,d)=>d},Net:{me:{id:host?'h':'g',name:host?'Host':'Guest'},isHost:()=>host,inRoom:()=>false,room:(el,id,t,d,r)=>rooms[id]=r,leaveRoom(){},send:m=>sent.push(structuredClone(m)),sendTo:(id,m)=>sent.push(structuredClone(m))}}
const ctx={App,document:{getElementById:elem,createElement:elem,head:{appendChild(){}}},clearTimeout,setTimeout,cancelAnimationFrame(){},window:{matchMedia:()=>({matches:true})}}
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(base,'turnroom.js'),'utf8'),ctx)
vm.runInContext(fs.readFileSync(path.join(base,'marbles.js'),'utf8'),ctx)
function click(id,cls,c){listeners[id+'-bodyclick']({target:{closest:()=>({classList:{contains:x=>x===cls},getAttribute:()=>c})}})}
let dice=App.TurnGame({id:'dice',body:elem('dice-body'),tag:elem('dice-tag'),init:ps=>({ps,turn:1,winner:-1}),mount:(e,api)=>apis.dice=api,act:s=>{s.count=(s.count||0)+1;return s},draw(){}})
dice.show()
return {elem,App,rooms,sent,click,apis,dice}
}
const players=[{id:'h',name:'Host'},{id:'g',name:'Guest'}]
for(const id of ['dice','abalone','tightrope']){
const a=client(true),b=client(false)
for(const c of [a,b]){if(id!=='dice')c.App.screens[id].onShow();c.rooms[id].onStart(players)}
function sync(){while(a.sent.length)b.rooms[id].onMessage(a.sent.shift(),'h')}
sync()
if(id==='dice'){
b.apis.dice.act({type:'roll'});b.apis.dice.act({type:'roll'});assert.equal(b.sent.length,1)
assert(b.apis.dice.rolling());a.rooms.dice.onMessage(b.sent[0],'g');a.rooms.dice.onMessage(b.sent[0],'g');sync();assert.equal(a.dice.state().count,1);assert(!b.apis.dice.rolling());console.log('roll lock, stale replay, response passed');continue
}
a.click(id,'tg-color',0);sync();b.click(id,'tg-color',1);a.rooms[id].onMessage(b.sent.shift(),'g');sync();a.click(id,'tg-begin');sync()
let target=c=>c.elem(id+'-body.tg-play'),cmd=(c,v)=>target(c).onclick({target:{closest:()=>({dataset:{cmd:v}})}})
let tap=(c,x,y)=>{const canvas=target(c).querySelector('.m-board');let e={clientX:x,clientY:y};canvas.onpointerdown(e);canvas.onpointerup(e)}
if(id==='abalone'){tap(a,180,226);cmd(a,'d4');assert.equal(a.sent.at(-1).st.turn,1);sync();tap(b,180,102);cmd(b,'d1')}
else{cmd(a,'auto');sync();tap(a,80,80);cmd(a,'place');sync();cmd(b,'pass')}
assert.equal(b.sent.length,1);a.rooms[id].onMessage(b.sent[0],'g');assert.equal(a.sent.at(-1).st.turn,0);sync();console.log(id,'two clients played')
}
