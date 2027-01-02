const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const familyCode=fs.readFileSync(require('node:path').join(__dirname,'../js/family-wifi.js'),'utf8');
const code=fs.readFileSync(require('node:path').join(__dirname,'../js/wifi-direct.js'),'utf8');
let db={},online=true,requests=0,ids=0,denyRelayReads=false;const rtc=new Map(),writes=[],streams=new Set();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=7000){const end=Date.now()+ms;while(!fn()){if(Date.now()>end)throw Error('Timed out');await wait(20);}}
function pathOf(url){return new URL(url).pathname.replace(/^\/rooms\//,'').replace(/\.json$/,'').split('/');}
function valueAt(url){return pathOf(url).reduce((v,k)=>v?.[k],db)??null;}
class FakeEventSource{
  constructor(url){this.url=url;this.handlers={};this.paused=false;streams.add(this);queueMicrotask(()=>this.dispatch('put',{path:'/',data:valueAt(url)}));}
  addEventListener(k,fn){this.handlers[k]=fn;}
  dispatch(k,data){if(streams.has(this)&&!this.paused)this.handlers[k]?.({data:JSON.stringify(data)});}
  close(){streams.delete(this);}
  fail(){this.paused=true;this.onerror?.();}
  resume(){this.paused=false;this.dispatch('put',{path:'/',data:valueAt(this.url)});}
}
function fakeFetch(url,opts){
  requests++;if(!online||(denyRelayReads&&opts.method==='GET'&&url.includes('/relay/')))return Promise.reject(Error('offline'));
  let path=pathOf(url),full=path.join('/');
  let node=db;while(path.length>1){const k=path.shift();if(!node[k]){if(opts.method==='GET'||opts.method==='DELETE')return Promise.resolve({ok:true,json:async()=>null});node[k]={};}node=node[k];}
  let k=path[0],body=opts.body?JSON.parse(opts.body):null;
  if(opts.method==='PUT'){node[k]=body;writes.push({url,value:body});}
  else if(opts.method==='PATCH'){
    node[k]=node[k]||{};for(const [key,value] of Object.entries(body)){if(value===null)delete node[k][key];else{node[k][key]=value;writes.push({url:url.replace(/\.json$/,'/'+key+'.json'),value});}}
  }else if(opts.method==='DELETE')delete node[k];
  if(opts.method!=='GET')for(const es of streams){
    const at=pathOf(es.url).join('/');
    if(at===full||full.startsWith(at+'/')){const rel=full===at?'/':'/'+full.slice(at.length+1);queueMicrotask(()=>es.dispatch(opts.method==='PATCH'?'patch':'put',{path:rel,data:body}));}
    else if(at.startsWith(full+'/'))queueMicrotask(()=>es.dispatch('put',{path:'/',data:valueAt(es.url)}));
  }
  return Promise.resolve({ok:true,json:async()=>structuredClone(node[k]??null)});
}
class Channel{
  constructor(){this.readyState='connecting';}
  send(data){assert.equal(this.readyState,'open');queueMicrotask(()=>{if(this.other.readyState==='open')this.other.onmessage?.({data})});}
  close(){if(this.readyState==='closed')return;this.readyState='closed';queueMicrotask(()=>this.onclose?.());if(this.other&&this.other.readyState!=='closed')this.other.close();}
}
class PC{
  constructor(o){assert.deepEqual(Array.from(o.iceServers),[]);this.id=String(++ids);rtc.set(this.id,this);this.iceGatheringState='complete';this.connectionState='new';}
  createDataChannel(){this.dc=new Channel();return this.dc;}
  createOffer(){return {type:'offer',sdp:this.id};}
  createAnswer(){return {type:'answer',sdp:this.id};}
  async setLocalDescription(d){this.localDescription={toJSON:()=>d};}
  async setRemoteDescription(d){
    if(d.type==='offer'){this.other=rtc.get(d.sdp);this.dc=new Channel();this.other.dc.other=this.dc;this.dc.other=this.other.dc;this.ondatachannel({channel:this.dc});}
    else {this.other=rtc.get(d.sdp);for(const p of [this,this.other]){p.connectionState='connected';p.dc.readyState='open';queueMicrotask(()=>p.dc.onopen?.());}}
  }
  close(){this.dc?.close();this.connectionState='closed';rtc.delete(this.id);}
}
const family='a'.repeat(64);
function device(id,secret=family,RTC=PC,timer=setTimeout,useStream=true){let events=[];const App={Store:{get:k=>k==='net.id'?id:k==='wifi.family'?secret:''}};let ctx={App,RTCPeerConnection:RTC,crypto:crypto.webcrypto,fetch:fakeFetch,AbortController,setTimeout:timer,clearTimeout,setInterval,clearInterval,queueMicrotask,URL,Map,Set,TextEncoder,TextDecoder};if(useStream)ctx.EventSource=FakeEventSource;ctx.window=ctx;ctx.__netEvent=s=>events.push(JSON.parse(s));vm.createContext(ctx);vm.runInContext(familyCode,ctx);vm.runInContext(code,ctx);return {net:App.WifiDirectNet,events,ctx,App};}
(async()=>{
  let devices=[device('host0001'),device('guest001'),device('guest002'),device('guest003'),device('stranger','b'.repeat(64))], [host,...others]=devices,guests=others.slice(0,3),stranger=others[3];
  try{
    host.net.setMaxPeers(3);host.net.host('Host~kettii-room~host0001');await until(()=>host.events.some(e=>e.e==='hosting'));
    let room=host.net.myIp();assert.match(room,/^[A-Z0-9]{6}$/);
    stranger.net.discover('kettii-room');
    for(const guest of guests)guest.net.discover('kettii-room');
    await until(()=>guests.every(g=>g.events.some(e=>e.e==='found')));
    assert(!stranger.events.some(e=>e.e==='found'));
    assert(!JSON.stringify(db).includes('Host~kettii-room~host0001'),'Discovery names are encrypted');
    for(const guest of guests)guest.net.join(guest.events.find(e=>e.e==='found').name);
    stranger.net.close();
    await until(()=>host.events.filter(e=>e.e==='connected').length===3&&guests.every(g=>g.events.some(e=>e.e==='connected')));
    host.net.lock();await wait(120);online=false;let before=requests;
    assert(host.net.send(JSON.stringify({t:'state',roll:6})));
    for(let i=0;i<guests.length;i++)assert(guests[i].net.send(JSON.stringify({t:'move',i})));
    await until(()=>host.events.filter(e=>e.e==='msg').length===3&&guests.every(g=>g.events.some(e=>e.e==='msg')));
    assert.equal(requests,before,'Moves must not use Firebase');
    const target=host.events.find(e=>e.e==='connected').c;
    host.net.sendTo(target,'private state');await wait(30);assert.equal(guests.filter(g=>g.events.some(e=>e.data==='private state')).length,1);
    guests[0].net.close();await until(()=>host.events.some(e=>e.e==='closed'));
    console.log('Direct Wi-Fi: encrypted family discovery, outsider exclusion, code-free 4-player connection, targeted messages, offline moves and peer disconnection passed.');
  } finally {online=true;devices.forEach(d=>d.net.close());}
  // A browser that receives the answer but cannot establish the direct channel.
  class BlockedPC extends PC {
    async setRemoteDescription(d){if(d.type==='answer'){this.connectionState='failed';this.onconnectionstatechange?.();return;}await super.setRemoteDescription(d);}
  }
  // A browser where ICE hangs indefinitely instead of returning an error.
  class SilentPC extends PC {
    async setRemoteDescription(d){if(d.type==='answer')return;await super.setRemoteDescription(d);}
  }
  let directDeadline=null;const relayHost=device('relay001'),blocked=device('block001',family,BlockedPC),silent=device('silent01',family,SilentPC,(fn,ms)=>{if(ms===3500)directDeadline=ms;return setTimeout(fn,ms===3500?1800:ms);},false);
  try{
    relayHost.net.setMaxPeers(2);relayHost.net.host('Host~ludo-room~relay001');await until(()=>relayHost.events.some(e=>e.e==='hosting'));
    blocked.net.discover('ludo-room');silent.net.discover('ludo-room');
    await until(()=>[blocked,silent].every(g=>g.events.some(e=>e.e==='found')));
    for(const g of [blocked,silent])assert.equal(g.net.join(g.events.find(e=>e.e==='found').name),true);
    await until(()=>relayHost.events.filter(e=>e.e==='connected').length===2&&[blocked,silent].every(g=>g.events.some(e=>e.e==='connected')),10000);
    assert.equal(directDeadline,3500,'stalled ICE should switch after 3.5 seconds');assert(relayHost.events.filter(e=>e.e==='connected').every(e=>e.transport==='relay'));
    for(const g of [blocked,silent]){assert(g.events.some(e=>e.e==='progress'));assert.equal(g.events.filter(e=>e.e==='connected').length,1);assert.equal(g.events.find(e=>e.e==='connected').transport,'relay');}
    relayHost.net.lock();
    assert(relayHost.net.send('private-move-1'));assert(relayHost.net.send('private-move-2'));assert(relayHost.net.send('private-move-3'));
    blocked.net.send('guest-move-1');blocked.net.send('guest-move-2');
    await until(()=>[blocked,silent].every(g=>g.events.filter(e=>e.e==='msg').length===3)&&relayHost.events.filter(e=>e.e==='msg').length===2);
    for(const g of [blocked,silent])assert.deepEqual(g.events.filter(e=>e.e==='msg').map(e=>e.data),['private-move-1','private-move-2','private-move-3']);
    assert.deepEqual(relayHost.events.filter(e=>e.e==='msg').map(e=>e.data),['guest-move-1','guest-move-2']);
    const relayWrites=writes.filter(w=>w.url.includes('/relay/'));assert(relayWrites.length>5);assert(relayWrites.every(w=>Object.keys(w.value).sort().join(',')==='data,iv'&&/^[a-f0-9]+$/.test(w.value.data)));assert(!JSON.stringify(relayWrites).includes('private-move-'),'Relay payloads must be encrypted');
    blocked.net.close();await until(()=>relayHost.events.some(e=>e.e==='closed'));
    relayHost.net.close();await until(()=>silent.events.some(e=>e.e==='closed'));
    console.log('Family relay: failed and stalled direct ICE both fall back without a code; ordered and encrypted moves, one connection per guest, and graceful close passed.');
  }finally{relayHost.net.close();blocked.net.close();silent.net.close();}
  // A subsequent game with the same host should go straight to the working
  // relay, not spend another ICE timeout on a recently failed direct path.
  try{
    relayHost.events.length=blocked.events.length=0;relayHost.net.setMaxPeers(1);relayHost.net.host('Host~ludo-room~relay001');await until(()=>relayHost.events.some(e=>e.e==='hosting'));
    blocked.net.discover('ludo-room');await until(()=>blocked.events.some(e=>e.e==='found'));
    const beforeRtc=ids;blocked.net.join(blocked.events.find(e=>e.e==='found').name);
    await until(()=>blocked.events.some(e=>e.e==='connected')&&relayHost.events.some(e=>e.e==='connected'));assert.equal(ids,beforeRtc,'recently blocked direct route must not create another WebRTC connection');
    console.log('Family join: bounded first ICE attempt, subsequent join uses the working relay immediately.');
  }finally{blocked.net.close();relayHost.net.close();}
  // Code-free Internet mode: either side may choose Online. No WebRTC
  // construction or ICE timeout, even on the first meeting between devices.
  for(const [hostMode,guestMode,guestRtc] of [['family-online','family-online',PC],['direct','family-online',PC],['family-online','direct',PC],['direct','direct',null]]){
    const h=device('online01'),g=device('online02',family,guestRtc),outsider=device('outside1','b'.repeat(64));
    h.App.netMode=()=>hostMode;g.App.netMode=()=>guestMode;
    try{
      const beforeRtc=ids;
      h.net.host('Online Host~ludo-room~online01');await until(()=>h.events.some(e=>e.e==='hosting'));
      g.net.discover('ludo-room');outsider.net.discover('ludo-room');await until(()=>g.events.some(e=>e.e==='found'));
      assert(!outsider.events.some(e=>e.e==='found'));
      g.net.join(g.events.find(e=>e.e==='found').name);
      await until(()=>h.events.some(e=>e.e==='connected')&&g.events.some(e=>e.e==='connected'));
      assert.equal(ids,beforeRtc,'Online mode must skip WebRTC');
      assert.equal(h.events.find(e=>e.e==='connected').transport,'relay');
      assert.equal(g.events.find(e=>e.e==='connected').transport,'relay');
      assert(!g.events.some(e=>e.e==='progress'&&e.msg.includes('unavailable')));
      h.net.lock();h.net.send('online-host-move');g.net.send('online-guest-move');
      await until(()=>h.events.some(e=>e.data==='online-guest-move')&&g.events.some(e=>e.data==='online-host-move'));
    }finally{h.net.close();g.net.close();outsider.net.close();}
  }
  console.log('Family Online: encrypted code-free discovery, outsider exclusion, mixed modes, relay moves and zero RTC attempts passed.');
  // User-facing end to end: find a family game, tap its Join button, exchange
  // the actual lobby hello/roster, start, and send a game move over the relay.
  function lobby(id,name,RTC){
    const d=device(id,family,RTC),callbacks={},starts=[],moves=[];
    const el={innerHTML:'',querySelector(){return null;},addEventListener(k,fn){callbacks[k]=fn},removeEventListener(k){delete callbacks[k]}};
    const {App,ctx,net}=d;Object.assign(App,{esc:String,playerNames:()=>[name],vibrate(){},netMode:()=> 'direct',netCanChoose:true,netLink:net});
    vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../js/net.js'),'utf8'),ctx);
    const handler=ctx.__netEvent;ctx.__netEvent=s=>{d.events.push(JSON.parse(s));handler(s);};
    App.Net.room(el,'ludo','Ludo','Play',{onStart:p=>starts.push(p),onMessage:m=>moves.push(m),onClosed(){},onLeft(){}},{max:4});
    return {...d,el,starts,moves,click:(cls,svc)=>callbacks.click({target:{closest:()=>({classList:{contains:x=>x===cls},getAttribute:()=>svc})}})};
  }
  const h=lobby('host0002','Host',PC),g=lobby('guest004','Guest',BlockedPC),directGuest=lobby('guest005','Direct Guest',PC);
  try{
    h.click('rm-host');await until(()=>h.events.some(e=>e.e==='hosting'));
    for(const guest of [g,directGuest]){guest.click('rm-join');await until(()=>guest.el.innerHTML.includes("Join Host's game"));guest.click('rm-pick',guest.events.find(e=>e.e==='found').name);}
    await until(()=>[g,directGuest].every(d=>d.el.innerHTML.includes("You're in!")));
    assert.equal(h.App.Net.players().length,3);assert.match(h.el.innerHTML,/private family internet relay/);assert.match(g.el.innerHTML,/private family internet relay/);assert.doesNotMatch(directGuest.el.innerHTML,/private family internet relay/);
    h.click('rm-start');await until(()=>[h,g,directGuest].every(d=>d.starts.length===1));
    denyRelayReads=true; // prove the move arrives by push, not the snapshot poll
    g.App.Net.send({t:'tg-act',roll:6});await until(()=>h.moves.length===1);assert.equal(h.moves[0].roll,6);
    h.App.Net.send({t:'tg-state',roll:6});await until(()=>[g,directGuest].every(d=>d.moves.length===1));
    assert.equal(g.moves[0].roll,6);assert.equal(directGuest.moves[0].roll,6);
    denyRelayReads=false;for(const es of streams)es.fail();
    g.App.Net.send({t:'tg-act',roll:4});await until(()=>h.moves.length===2);assert.equal(h.moves[1].roll,4);
    for(const es of streams)es.resume();await wait(100);assert.equal(h.moves.length,2,'stream reconnect must not replay a move');
    console.log('Push relay: live moves arrive without GET polling; stream failure falls back to polling and reconnect deduplicates.');
    console.log('Actual lobby controller: code-free join, roster, start and synchronized game moves work in a mixed direct/relay room.');
  }finally{denyRelayReads=false;for(const d of [h,g,directGuest])d.App.Net.leaveRoom();}
})().catch(e=>{console.error(e);process.exitCode=1;});
