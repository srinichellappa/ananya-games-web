const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const familyCode=fs.readFileSync(require('node:path').join(__dirname,'../js/family-wifi.js'),'utf8');
const code=fs.readFileSync(require('node:path').join(__dirname,'../js/wifi-direct.js'),'utf8');
let db={},online=true,requests=0,ids=0;const rtc=new Map();
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=7000){const end=Date.now()+ms;while(!fn()){if(Date.now()>end)throw Error('Timed out');await wait(20);}}
function fakeFetch(url,opts){
  requests++;if(!online)return Promise.reject(Error('offline'));
  let path=new URL(url).pathname.replace(/^\/rooms\//,'').replace(/\.json$/,'').split('/');
  let node=db;while(path.length>1){const k=path.shift();if(!node[k]){if(opts.method==='GET'||opts.method==='DELETE')return Promise.resolve({ok:true,json:async()=>null});node[k]={};}node=node[k];}
  let k=path[0];if(opts.method==='PUT')node[k]=JSON.parse(opts.body);else if(opts.method==='DELETE')delete node[k];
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
function device(id,secret=family){let events=[];const App={Store:{get:k=>k==='net.id'?id:k==='wifi.family'?secret:''}};let ctx={App,RTCPeerConnection:PC,crypto:crypto.webcrypto,fetch:fakeFetch,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,URL,Map,Set,TextEncoder,TextDecoder};ctx.window=ctx;ctx.__netEvent=s=>events.push(JSON.parse(s));vm.createContext(ctx);vm.runInContext(familyCode,ctx);vm.runInContext(code,ctx);return {net:App.WifiDirectNet,events};}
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
})().catch(e=>{console.error(e);process.exitCode=1;});
