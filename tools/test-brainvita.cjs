const assert=require('node:assert/strict');
const {initial,destinations,jump,result}=require('../js/brainvita.js');
const b=initial();
assert.equal(b.filter(v=>v>=0).length,33);
assert.equal(result(b).count,32);
assert.equal(b[24],0);
assert.deepEqual(b.flatMap((_,i)=>destinations(b,i).map(t=>[i,t])).sort((a,b)=>a[0]-b[0]),[[10,24],[22,24],[26,24],[38,24]]);
assert.equal(jump(b,10,25),null);
assert.equal(jump(b,20,21),null);
const after=jump(b,10,24);
assert.equal(result(after).count,31);
assert.equal(b[10],1); // immutable snapshot for undo
assert.equal(after[10],0);
assert.equal(after[17],0);
assert.equal(after[24],1);
const end=b.map(v=>v<0?-1:0);end[24]=1;
assert.deepEqual(result(end),{count:1,won:true,done:true});
end[24]=0;end[10]=1;
assert.deepEqual(result(end),{count:1,won:false,done:true});
end[38]=1;
assert.deepEqual(result(end),{count:2,won:false,done:true});
assert.deepEqual(initial(),b);
console.log('Brainvita: initial board, legal/illegal jumps, immutable undo, victory and stuck detection passed');
// Exercise actual UI click handling without a browser.
const fs=require('node:fs'),vm=require('node:vm');
const nodes={};
function element(){return {children:[],style:{},dataset:{},handlers:{},textContent:'',disabled:false,
 set innerHTML(v){this.children=[]},appendChild(x){this.children.push(x)},setAttribute(){},
 addEventListener(k,f){this.handlers[k]=f},focus(){},querySelector(){return null}}}
const document={getElementById(id){return nodes[id]||=element()},createElement(){return element()}};
const ctx={document,App:{screens:{}}};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require.resolve('../js/brainvita.js'),'utf8'),ctx);
ctx.App.screens.brainvita.onShow();
const click=i=>nodes['bv-board'].children.find(e=>e.dataset.hole===i).handlers.click();
click(10);assert.equal(nodes['bv-count'].textContent,31);
nodes['bv-undo'].handlers.click();assert.equal(nodes['bv-count'].textContent,32);
click(10);nodes['bv-restart'].handlers.click();assert.equal(nodes['bv-count'].textContent,32);
console.log('Single-click automatic move, undo and restart passed');
// Find a reachable position offering a choice, then check that selection waits.
let queue=[{board:initial(),moves:[]}], seen=new Set(), choice;
while(queue.length&&!choice){
 const q=queue.shift(), key=q.board.join(',');if(seen.has(key))continue;seen.add(key);
 for(let i=0;i<49;i++){
  const ds=destinations(q.board,i);
  if(ds.length>1){choice={...q,from:i,to:ds[0]};break}
  for(const to of ds)queue.push({board:jump(q.board,i,to),moves:q.moves.concat([[i,to]])});
 }
}
assert.ok(choice);
choice.moves.forEach(([from,to])=>{click(from)});
let count=nodes['bv-count'].textContent;click(choice.from);assert.equal(nodes['bv-count'].textContent,count);
click(choice.to);assert.equal(nodes['bv-count'].textContent,count-1);
console.log('Multiple legal destinations require a choice');
