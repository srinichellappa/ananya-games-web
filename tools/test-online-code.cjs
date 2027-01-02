const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../js/online.js'),'utf8');
const db={},versions=new Map(),wait=ms=>new Promise(r=>setTimeout(r,ms));
const tag=k=>'"'+(versions.get(k)||0)+'"';
async function until(fn){let end=Date.now()+4000;while(!fn()){if(Date.now()>end)throw Error('timed out');await wait(10);}}
function fakeFetch(url,o={}){
 const key=new URL(url).pathname.slice(1,-5), parts=key.split('/'),method=o.method||'GET';let n=db;
 for(const k of parts.slice(0,-1)){if(!n[k]){if(method==='GET'||method==='DELETE')return Promise.resolve(response(null,key));n[k]={};}n=n[k];}
 const k=parts.at(-1);
 if(o.headers?.['If-Match']&&o.headers['If-Match']!==tag(key))return Promise.resolve(response(null,key,412));
 if(method==='PUT'){n[k]=JSON.parse(o.body);versions.set(key,(versions.get(key)||0)+1);}
 if(method==='DELETE')delete n[k];
 if(method==='POST'){n[k]??={};n[k]['m'+Math.random()]=JSON.parse(o.body);}
 return Promise.resolve(response(n[k]??null,key));
}
function response(body,key,status=200){return {ok:status===200,status,headers:{get:h=>h.toLowerCase()==='etag'?tag(key):null},json:async()=>structuredClone(body)};}
function device(id,data={},family=false,native=false){
 data['net.id']=id;const events=[],App={Store:{get:(k,d)=>data[k]??d,set:(k,v)=>data[k]=v}};
 if(family)App.WifiDirectNet={close(){},myIp:()=> 'family'};
 const context={App,fetch:fakeFetch,URL,Math,Date,setTimeout,clearTimeout,setInterval,clearInterval,Promise};if(native)context.AndroidNet={close(){},myIp:()=>'native'};context.window=context;context.__netEvent=e=>events.push(JSON.parse(e));vm.createContext(context);vm.runInContext(source,context);return {net:App.OnlineNet,events,data,App};
}
(async()=>{
 const h=device('host0001'),g=device('guest001'),other=device('other001');let again;
 try {
  const browser=device('browser1',{'net.mode':'online'},true);
  assert.equal(browser.App.netMode(),'family-online','previous Online users migrate to code-free Online');
  assert.equal(browser.App.netLink.myIp(),'family');
  browser.App.setNetMode('direct');assert.equal(browser.App.netMode(),'direct');
  browser.App.setNetMode('online');assert.equal(browser.data['net.mode'],'code');assert.equal(browser.App.netMode(),'online');
  assert.equal(device('browser1',browser.data,true).App.netMode(),'online','explicit code preference persists');
  browser.App.setNetMode('family-online');assert.equal(browser.App.netMode(),'family-online');
  const native=device('native01',{'net.mode':'online'},false,true);assert.equal(native.App.netMode(),'online');
  native.App.setNetMode('wifi');assert.equal(native.App.netLink.myIp(),'native');
  h.net.host('Host~ludo-room~host0001');await until(()=>h.events.some(e=>e.e==='hosting'));
  let fixed=h.net.myIp(), first=h.net.legacyCode();assert.match(fixed,/^0[A-Z0-9]{5}$/);assert.notEqual(fixed,first);
  g.net.joinIp(fixed);await until(()=>g.events.some(e=>e.e==='connected'));g.net.close();
  h.net.close();
  // Close and immediately reopen, plus restart the browser with its saved profile.
  again=device('host0001',h.data);
  again.net.host('Host~kettii-room~host0001');await until(()=>again.events.some(e=>e.e==='hosting'));
  assert.equal(again.net.myIp(),fixed);assert.notEqual(again.net.legacyCode(),first);
  const current=again.net.legacyCode();assert.equal(db.rooms[fixed].alias.room,current);
  // Even if a different device has a conflicting saved code, it must reserve its own.
  other.data['net.onlineCode']=fixed;other.net.host('Other~ludo-room~other001');await until(()=>other.events.some(e=>e.e==='hosting'));
  assert.notEqual(other.net.myIp(),fixed);assert.equal(db.rooms[fixed].alias.room,current);
  g.events.length=0;g.net.joinIp(fixed);await until(()=>g.events.some(e=>e.e==='connected'));g.net.close();
  // Plain old-style room code remains compatible.
  g.events.length=0;g.net.joinIp(current);await until(()=>g.events.some(e=>e.e==='connected'));g.net.close();
  await wait(4100);assert.equal(db.rooms[fixed].alias.room,current);assert(db.rooms[current].info);
  again.net.close();await until(()=>db.rooms[fixed].alias.room===null);
  g.events.length=0;g.net.joinIp(fixed);await until(()=>g.events.some(e=>e.e==='joinfail'&&e.why==='nocode'));
  console.log('Online: persistent per-device code, collision avoidance, restart, stale cleanup isolation, legacy-code join and closed-room rejection passed.');
 }finally{h.net.close();g.net.close();other.net.close();again?.net.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
