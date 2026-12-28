// Exercises the real room controller, chess engine and new game controller
// with independent JS contexts and a deterministic transport. No live data.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=fs.existsSync(path.join(__dirname,'../app/src/main/assets/js/net.js'))?path.join(__dirname,'../app/src/main/assets'):path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(base,p),'utf8');
function device(i){
  const elements={},timers=new Map(),out=[],received=[],listeners={};let timer=0;
  function elem(id){
    if(elements[id])return elements[id];
    const el={id,innerHTML:'',style:{},value:'',textContent:'',children:[],events:{},
      append(...a){this.children.push(...a)},prepend(...a){this.children.unshift(...a)},insertBefore(node){this.menu=node},insertAdjacentHTML(pos,value){this.innerHTML=value+this.innerHTML},
      querySelector(q){return elem(id+q)},addEventListener(k,f){(this.events[k]??=[]).push(f)},removeEventListener(k,f){this.events[k]=(this.events[k]||[]).filter(x=>x!==f)},getAttribute(k){return this[k]},
      contentWindow:{postMessage(m){received.push(structuredClone(m))}},classList:{add(){},remove(){}}};
    return elements[id]=el;
  }
  for(const id of ['tricksticks','kettii'])elem('frame-'+id).parentNode=elem('screen-'+id);
  const data={'net.id':'device0'+i,'net.name':'Device '+(i+1)};
  const app={Store:{get:(k,d)=>data[k]??d,set:(k,v)=>data[k]=v},esc:s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),playerNames:()=>[data['net.name']],vibrate(){},closeModal(){},screens:{},netMode:()=> 'online',netCanChoose:false,
    netLink:{myIp:()=>'',host(){},close(){},discover(){},stopDiscover(){},joinIp(){},settle(){},lock(){},setMaxPeers(){},send:m=>{out.push({m:JSON.parse(m)});return true},sendTo:(c,m)=>{out.push({c,m:JSON.parse(m)});return true}}};
  const ctx={App:app,document:{getElementById:elem,createElement:()=>elem('created'+Object.keys(elements).length)},setTimeout:(f,ms)=>{let t=++timer;timers.set(t,{f,ms});return t},clearTimeout:t=>timers.delete(t),addEventListener:(k,f)=>(listeners[k]??=[]).push(f)};
  ctx.window=ctx;vm.createContext(ctx);
  for(const f of ['chess.js','net.js','fchess.js','friendrules.js','creations.js'])vm.runInContext(read('js/'+f),ctx);
  const click=(el,cls)=>{for(const f of [...(el.events.click||[])])f({target:{closest:q=>q==='button'?{classList:{contains:k=>k===cls},disabled:false}:null}})};
  const sq=name=>{for(const f of elem('fc-body').events.click)f({target:{closest:q=>q==='.sq'?{getAttribute:()=>name}:null}})};
  const event=e=>ctx.__netEvent(JSON.stringify(e));
  const frame=id=>elem('frame-'+id);
  const frameMsg=(id,data)=>{for(const f of listeners.message||[])f({source:frame(id).contentWindow,data})};
  return {app,ctx,elem,click,out,event,received,sq,frameMsg,frame,timers,runTimers(ms){for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.f()}}};
}
// Build rooms directly from actual net.js events; simulate message delivery by
// queuing outgoing frames, with the option to drop an initial board packet.
function playRoom(game,n){
  const devices=Array.from({length:n},(_,i)=>device(i));
  for(const d of devices){
    if(game!=='fchess'){const p=d.frame(game).parentNode;p.insertBefore=function(menu){this.menu=menu};}
    d.app.screens[game].onShow();
  }
  const h=devices[0], getLobby=d=>game==='fchess'?d.elem('fc-body'):d.frame(game).parentNode.menu.children[0];
  let drop=null,log=[];
  function flush(){
    for(let count=0;count<200;count++){
      let did=false;
      devices.forEach((d,i)=>{
        while(d.out.length){
          const {m,c}=d.out.shift();did=true;log.push({i,m});
          if(drop&&drop(m,i)){drop=null;continue;}
          const send=(j,conn)=>devices[j].event({e:'msg',c:conn,data:JSON.stringify(m)});
          if(i===0){if(c!=null)send(c,1);else for(let j=1;j<n;j++)send(j,1);}
          else send(0,i);
        }
      });
      if(!did)return;
    }
    throw Error('Message loop');
  }
  h.click(getLobby(h),'rm-host');h.event({e:'hosting',ip:'ABC234'});
  assert.match(getLobby(h).innerHTML,/ABC234/);
  for(let i=1;i<n;i++){
    const g=devices[i];g.click(getLobby(g),'rm-join');
    assert.match(getLobby(g).innerHTML,/Join an online game/);assert.doesNotMatch(getLobby(g).innerHTML,/Your game code is/);
    g.event({e:'connected',c:1});flush();
    assert.match(getLobby(g).innerHTML,/You&#39;re in!|You're in!/);
  }
  assert.equal(h.app.Net.players().length,n);
  return {devices,log,flush,dropNext:(test)=>drop=test,start(){h.click(getLobby(h),'rm-start');flush();}};
}
{
  const r=playRoom('fchess',2),[a,b]=r.devices;
  r.dropNext(m=>m.t==='new');r.start();
  assert.match(b.elem('fc-body').innerHTML,/Setting up the board/);
  a.runTimers(1800);r.flush();
  for(const c of [a,b])assert.match(c.elem('fc-body').innerHTML,/fc-board/);
  const white=a.elem('fc-body').innerHTML.includes('Device 1 (you) · White')?a:b,black=white===a?b:a;
  white.sq('e2');white.sq('e4');r.flush();
  for(const c of [a,b])assert.match(c.elem('fc-body').innerHTML,/data-sq="e4"[\s\S]{0,160}href="#wp"/);
  black.sq('e7');black.sq('e5');r.flush();
  for(const c of [a,b])assert.match(c.elem('fc-body').innerHTML,/data-sq="e5"[\s\S]{0,160}href="#bp"/);
  console.log('Chess two-device host/join, lost initial board recovery, both moves synchronized');
}
for(const game of ['tricksticks','kettii'])for(const n of [2,3,4]){
  const r=playRoom(game,n),d=r.devices;
  r.dropNext(m=>m.t==='ag-state');r.start();
  // state requests after room start recover an early/missing snapshot
  for(const c of d)c.frameMsg(game,{type:'ag-online-ready'});
  r.flush();
  const state=c=>c.received.filter(m=>m.type==='ag-online-state').at(-1)?.state;
  for(const c of d){assert.deepEqual(state(c),state(d[0]));assert.equal(state(c).players.length,n);}
  let snapshot=state(d[0]);
  const action=(c,a)=>{c.frameMsg(game,{type:'ag-online-action',action:{seq:state(c).seq,...a}});r.flush()};
  action(d[1],game==='tricksticks'?{type:'pull',id:0}:{type:'roll'});
  assert.equal(state(d[0]).seq,snapshot.seq);
  if(game==='tricksticks'){
    action(d[0],{type:'pull',id:0});action(d[1],{type:'pull',id:1});
    assert(state(d[0]).sticks[0].out&&state(d[0]).sticks[1].out);assert.equal(state(d[0]).turn,2%n);
  }else{
    action(d[0],{type:'roll'});assert.equal(state(d[0]).dice.length,2);
    const rule=d[0].ctx.FriendRules;
    while(state(d[0]).turn===0){
      const s=state(d[0]);let a={type:'pass'};
      outer:for(let die=0;die<s.dice.length;die++)for(let piece=0;piece<3;piece++)if(rule.legal(s,piece,s.dice[die])){a={type:'move',piece,die};break outer}
      action(d[0],a);
    }
    action(d[1],{type:'roll'});assert.equal(state(d[0]).dice.length,2);
  }
  for(const c of d)assert.deepEqual(state(c),state(d[0]));
  console.log(game+' '+n+' devices: synchronized state and guest turn, unauthorized turn rejected');
}
