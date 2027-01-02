/* Generated per deployment by tools/build-pwa.cjs. Only static game assets are
   cached; Firebase signaling, moves and all cross-origin traffic bypass this worker. */
const VERSION = '__PWA_VERSION__';
const ASSETS = __PWA_ASSETS__;
const PATHS = Object.keys(ASSETS);
const PREFIX = 'ananya-games-' + self.registration.scope + '-';
const CACHE = PREFIX + VERSION;
const URLS = new Set(PATHS.map(p => new URL(p,self.registration.scope).href));
const HOME = new URL('index.html',self.registration.scope).href;
const META = new URL('__ag_cache_integrity__',self.registration.scope).href;
async function digest(response){
  const hash=await crypto.subtle.digest('SHA-256',await response.clone().arrayBuffer());
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    let reused=0,downloaded=0,done=0;
    async function progress(){
      try{for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true}))
        if(c.url.startsWith(self.registration.scope))c.postMessage({type:'AG_CACHE_PROGRESS',done,total:PATHS.length,reused,downloaded});}catch(_){}
    }
    try{
      // Copy unchanged responses from the previous active cache. The first
      // incremental update hashes old cached bytes; later updates use the
      // previous verified manifest, avoiding both network and rehashing.
      const old=[];
      for(const key of (await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE)){
        const prior=await caches.open(key);let hashes=null;
        try{const meta=await prior.match(META);if(meta)hashes=await meta.json();}catch(_){}
        old.push({prior,hashes});
      }
      for(let i=0;i<PATHS.length;i+=12){
        await Promise.all(PATHS.slice(i,i+12).map(async p=>{
          const url=new URL(p,self.registration.scope).href,want=ASSETS[p];
          for(const {prior,hashes} of old){
            if(hashes&&hashes[p]!==want)continue;
            const saved=await prior.match(url);
            if(saved&&saved.ok&&(hashes||await digest(saved)===want)){
              await cache.put(url,saved);reused++;done++;return;
            }
          }
          // A CDN may briefly serve the previous release during a publish.
          // Verify exact bytes before activating, retry with a versioned URL.
          let response=await fetch(url,{cache:'reload'});
          if(!response.ok||await digest(response)!==want){
            response=await fetch(url+'?ag-build='+VERSION,{cache:'no-store'});
            if(!response.ok||await digest(response)!==want)throw Error('Offline asset mismatch: '+p);
          }
          await cache.put(url,response);downloaded++;done++;
        }));
        if(i%48===0||done===PATHS.length)await progress();
      }
      // Only complete, verified caches advertise the integrity manifest.
      await cache.put(META,new Response(JSON.stringify(ASSETS),{headers:{'Content-Type':'application/json'}}));
    }catch(e){await caches.delete(CACHE);throw e;}
    // Wait for safe user-triggered activation. Existing offline assets remain
    // available from the previous worker throughout download/verification.
  })());
});
// Explicit update activation, only when the requesting app is the sole
// top-level window. Never force a second player's running game to reload.
self.addEventListener('message', event=>{
  if(!event.data || event.data.type!=='AG_APPLY_UPDATE' || !event.source)return;
  event.waitUntil((async()=>{
    try{
      const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>
        c.url.startsWith(self.registration.scope) && c.frameType!=='nested');
      if(windows.some(c=>c.id!==event.source.id)){
        event.source.postMessage({type:'AG_UPDATE_BLOCKED'});return;
      }
      await self.skipWaiting();
    }catch(_){event.source.postMessage({type:'AG_UPDATE_FAILED'});}
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async()=>{
    await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  url.search='';url.hash='';
  const path=url.href===self.registration.scope ? HOME : url.href;
  if(!URLS.has(path))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return (await cache.match(path)) || fetch(event.request);
  })());
});
