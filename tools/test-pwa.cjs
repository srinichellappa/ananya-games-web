const fs=require('node:fs'), os=require('node:os'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict'), cp=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ag-pwa-'));
const root=path.resolve(__dirname,'..');
(async()=>{
  try {
    for(const d of ['tools','css','js','fonts','img','icons'])fs.mkdirSync(path.join(tmp,d));
    for(const f of ['tools/build-pwa.cjs','tools/sw-template.js','index.html','friend-games.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-180.png','js/pwa.js'])fs.copyFileSync(path.join(root,f),path.join(tmp,f));
    fs.writeFileSync(path.join(tmp,'img','sample photo.jpg'),'test');
    const build=()=>{cp.execFileSync(process.execPath,[path.join(tmp,'tools','build-pwa.cjs')]);return fs.readFileSync(path.join(tmp,'sw.js'),'utf8');};
    const source=build(), version1=fs.readFileSync(path.join(tmp,'index.html'),'utf8').match(/<meta name="ananya-version" content="([^"]+)"/)[1];
    assert.match(version1,/^v(?:dev|[0-9]+) · [a-f0-9]{8}$/);assert.equal(build(),source);
    const manifest=JSON.parse(fs.readFileSync(path.join(tmp,'manifest.webmanifest')));assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
    for(const icon of manifest.icons){const data=fs.readFileSync(path.join(tmp,icon.src));assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(data.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}
    const base='https://example.test/ananya-games-web/',stores=new Map(),requests=[];
    let online=true,skipped=0,windows=[],messages=[],bad=false;
    const caches={open:async key=>{
      if(!stores.has(key))stores.set(key,new Map());const store=stores.get(key);
      return {put:async(k,v)=>store.set(k,v.clone()),match:async k=>store.get(k)?.clone()};
    },keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k)};
    function worker(code){
      const events={};const ctx={self:{registration:{scope:base},location:{origin:'https://example.test'},clients:{claim:async()=>{},matchAll:async()=>windows},skipWaiting:async()=>{skipped++;},addEventListener:(n,f)=>events[n]=f},caches,URL,Set,Response,crypto:require('node:crypto').webcrypto,Uint8Array,fetch:async url=>{
        requests.push(url);if(!online)throw Error('offline');const p=new URL(url);
        const name=decodeURIComponent(p.pathname.slice(new URL(base).pathname.length));
        const data=bad&&name==='js/pwa.js'?'incorrect cached bytes':fs.readFileSync(path.join(tmp,name));
        return new Response(data,{headers:{'x-test-url':base+name.split('/').map(encodeURIComponent).join('/')}});
      }};vm.createContext(ctx);vm.runInContext(code,ctx);
      const run=async name=>{let task;events[name]({waitUntil:p=>task=p});await task;};
      return {events,run,get:(url,method='GET')=>{let response;events.fetch({request:{url,method},respondWith:p=>response=p});return response;}};
    }
    const first=worker(source);await first.run('install');const firstCount=requests.length;assert(firstCount>5);
    const oldKey=[...stores.keys()][0],oldStore=stores.get(oldKey);assert(oldStore.has(base+'img/sample%20photo.jpg'));assert(oldStore.has(base+'index.html'));
    // Upgrade from v19: the old worker had no integrity manifest. Verify its
    // cached bytes, reusing everything except the two changed files.
    oldStore.delete(base+'__ag_cache_integrity__');
    fs.writeFileSync(path.join(tmp,'img','sample photo.jpg'),'changed');const source2=build();assert.notEqual(source2,source);
    assert.notEqual(fs.readFileSync(path.join(tmp,'index.html'),'utf8').match(/<meta name="ananya-version" content="([^"]+)"/)[1],version1);
    requests.length=0;const second=worker(source2);await second.run('install');
    assert.deepEqual(requests.map(u=>new URL(u).pathname.split('/').at(-1)).sort(),['index.html','sample%20photo.jpg']);
    assert.equal(stores.size,2,'old release stays available while update waits');
    online=false;
    assert.equal(await (await first.get(base+'img/sample%20photo.jpg')).text(),'test');
    assert.equal(await (await second.get(base+'img/sample%20photo.jpg')).text(),'changed');
    assert.equal((await second.get(base)).headers.get('x-test-url'),base+'index.html');
    assert.equal((await second.get(base+'friend-games.html?game=ket&online=1')).headers.get('x-test-url'),base+'friend-games.html');
    assert.equal((await second.get(base+'js/pwa.js?v=1')).headers.get('x-test-url'),base+'js/pwa.js');
    assert.equal(second.get('https://firebase.example/rooms/ABCDEF.json'),undefined);assert.equal(second.get(base+'index.html','POST'),undefined);
    assert.equal(skipped,0,'Install must not activate on its own');
    const client={id:'current',url:base,frameType:'top-level',postMessage:m=>messages.push(m.type)};
    const apply=async w=>{let pending;w.events.message({data:{type:'AG_APPLY_UPDATE'},source:client,waitUntil:p=>pending=p});await pending;};
    windows=[client,{id:'other',url:base,frameType:'top-level'}];await apply(second);assert.deepEqual(messages,['AG_UPDATE_BLOCKED']);assert.equal(skipped,0);
    windows=[client,{id:'iframe',url:base+'friend-games.html',frameType:'nested'},{id:'unrelated',url:'https://example.test/other/',frameType:'top-level'}];await apply(second);assert.equal(skipped,1);
    await second.run('activate');assert.equal(stores.size,1);assert(!stores.has(oldKey));
    // Subsequent update uses the cached integrity manifest and fetches only
    // the changed JS and version-stamped HTML. A corrupt CDN response must not
    // replace the working release.
    online=true;fs.appendFileSync(path.join(tmp,'js','pwa.js'),'\n// next build');const source3=build();requests.length=0;
    bad=true;const third=worker(source3);await assert.rejects(third.run('install'),/Offline asset mismatch/);assert.equal(stores.size,1);
    bad=false;requests.length=0;await third.run('install');assert.deepEqual(requests.map(u=>new URL(u).pathname.split('/').at(-1)).sort(),['index.html','pwa.js']);
    online=false;assert((await (await third.get(base+'js/pwa.js')).text()).includes('// next build'));
    console.log('PWA: initial install, incremental migration, two-file updates, integrity failure rollback, offline launch, and safe activation passed.');
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
