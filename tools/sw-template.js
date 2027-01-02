/* Generated per deployment by tools/build-pwa.cjs. Only static game assets are
   cached; Firebase signaling, moves and all cross-origin traffic bypass this worker. */
const VERSION = '__PWA_VERSION__';
const PATHS = __PWA_PATHS__;
const PREFIX = 'ananya-games-' + self.registration.scope + '-';
const CACHE = PREFIX + VERSION;
const URLS = new Set(PATHS.map(p => new URL(p,self.registration.scope).href));
const HOME = new URL('index.html',self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    try {
      // Small bounded batches avoid overloading the first mobile visit.
      for(let i=0;i<PATHS.length;i+=12) {
        await Promise.all(PATHS.slice(i,i+12).map(async p=>{
          const url=new URL(p,self.registration.scope).href;
          const response=await fetch(url,{cache:'reload'});
          if(!response.ok)throw Error('Offline asset missing: '+p);
          await cache.put(url,response);
        }));
      }
    } catch(e) { await caches.delete(CACHE);throw e; }
    // Wait until safe activation, unless the user explicitly applies the update.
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
