const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.join(__dirname,'../js/pwa.js'),'utf8');
function target(extra={}){
  const handlers={};return Object.assign({addEventListener:(k,fn)=>(handlers[k]??=[]).push(fn),emit:(k,e={})=>{for(const fn of handlers[k]||[])fn(e);},hidden:true,disabled:false,textContent:''},extra);
}
const pause=()=>new Promise(r=>setImmediate(r));
(async()=>{
  const els={};for(const k of ['pwa-install','pwa-update','pwa-status','pwa-version'])els[k]=target();
  let checks=0,reloads=0,posted=[],updater=async()=>{};
  const reg=target({active:{},waiting:null,installing:null,update:async()=>{checks++;await updater();}});
  const sw=target({register:async()=>reg,ready:Promise.resolve(reg)});
  const navigator={serviceWorker:sw,onLine:true,userAgent:'Android'};
  const window=target({matchMedia:()=>({matches:true}),location:{reload:()=>{reloads++;}}});
  const ctx={window,navigator,document:{getElementById:k=>els[k],querySelector:()=>({content:'v17 · abcdef12'})},WeakSet,setTimeout,clearTimeout};
  vm.createContext(ctx);vm.runInContext(code,ctx);await pause();
  const button=els['pwa-update'],status=els['pwa-status'];
  assert.equal(els['pwa-version'].textContent,'Version v17 · abcdef12');assert.equal(button.hidden,false);
  button.emit('click');await pause();assert.equal(checks,1);assert.match(status.textContent,/up to date/);
  navigator.onLine=false;button.emit('click');await pause();assert.match(status.textContent,/Connect to the internet/);assert.equal(reloads,0);navigator.onLine=true;
  const worker=target({state:'installing',postMessage:m=>posted.push(m.type)});
  updater=async()=>{reg.installing=worker;reg.emit('updatefound');};
  button.emit('click');await pause();assert.match(status.textContent,/Downloading update/);assert.equal(button.disabled,true);sw.emit('message',{data:{type:'AG_CACHE_PROGRESS',done:90,total:100,reused:88,downloaded:2}});assert.match(status.textContent,/90\/100 files · 2 downloaded/);
  reg.installing=null;reg.waiting=worker;worker.state='installed';worker.emit('statechange');assert.equal(button.textContent,'Apply update');assert.equal(reloads,0);
  button.emit('click');assert.deepEqual(posted,['AG_APPLY_UPDATE']);assert.equal(reloads,0);
  sw.emit('message',{data:{type:'AG_UPDATE_BLOCKED'}});assert.match(status.textContent,/Close other/);assert.equal(button.disabled,false);
  button.emit('click');assert.deepEqual(posted,['AG_APPLY_UPDATE','AG_APPLY_UPDATE']);sw.emit('controllerchange');assert.equal(reloads,1);
  console.log('Update UI: current version, explicit check, offline error, download, waiting, blocked multi-window, apply and reload passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
