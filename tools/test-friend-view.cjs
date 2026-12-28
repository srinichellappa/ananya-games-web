const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=fs.existsSync(path.join(__dirname,'../app/src/main/assets/friend-games.html'))?path.join(__dirname,'../app/src/main/assets'):path.join(__dirname,'..');
const rules=require(path.join(base,'js/friendrules.js'));
const script=fs.readFileSync(path.join(base,'friend-games.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function view(game,online){
  const nodes={},events={},sent=[];
  function el(q){return nodes[q]??={innerHTML:'',textContent:'',style:{},classList:{add(){}},getBoundingClientRect:()=>({left:0,top:0,width:100})}}
  const parent={postMessage(m){sent.push(structuredClone(m))}};
  const ctx={parent,location:{search:'?game='+game+(online?'&online=1':'')},URLSearchParams,document:{body:el('body'),querySelector:el,querySelectorAll:()=>[]},setTimeout:(fn,ms)=>ms<2000?setTimeout(fn,0):0,clearTimeout,addEventListener:(k,f)=>(events[k]??=[]).push(f)};
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(script,ctx);
  return {ctx,sent,markup:()=>el('#app').innerHTML,receive:(s,me)=>events.message.forEach(f=>f({source:parent,data:{type:'ag-online-state',state:s,me,host:me===0}})),run:s=>vm.runInContext(s,ctx)};
}
(async()=>{
 const ps=[{id:'a',name:'Fox & Co'},{id:'b',name:'<Owl>'}];
 for(const game of ['ker','ket']){
  const s=rules.init(game,ps),a=view(game,true),b=view(game,true);
  a.receive(s,0);b.receive(s,1);
  assert.match(a.markup(),/Fox &amp; Co/);assert.match(b.markup(),/&lt;Owl&gt;/);
  b.run(game==='ker'?'pull(0)':'roll()');assert(!b.sent.some(m=>m.type==='ag-online-action'));
  a.run(game==='ker'?'pull(0)':'roll()');
  assert.equal(a.sent.at(-1).action.seq,s.seq);
  const next=rules.apply(s,0,a.sent.at(-1).action);
  a.receive(next,0);b.receive(next,1);
  await new Promise(r=>setTimeout(r,30));
  if(game==='ker'){assert.equal((b.markup().match(/class="stick"/g)||[]).length,23);assert.match(b.markup(),/Your turn/)}
  else {assert.match(a.markup(),/Use [1-6]/);assert.match(b.markup(),/Waiting for Fox &amp; Co/)}
  const local=view(game,false);local.run('start(3)');assert.match(local.markup(),/3 players/);assert.match(local.markup(),/Player 3/);
 }
 console.log('Embedded game view: both remote names escaped, active player can act, guest cannot act early, synchronized updates and local play preserved');
})().catch(e=>{console.error(e);process.exitCode=1});
