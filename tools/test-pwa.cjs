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
    assert.match(version1,/^v(?:dev|[0-9]+) · [a-f0-9]{8}$/);
    assert.equal(build(),source);
    fs.writeFileSync(path.join(tmp,'img','sample photo.jpg'),'changed');assert.notEqual(build(),source);
    assert.notEqual(fs.readFileSync(path.join(tmp,'index.html'),'utf8').match(/<meta name="ananya-version" content="([^"]+)"/)[1],version1);
    const manifest=JSON.parse(fs.readFileSync(path.join(tmp,'manifest.webmanifest')));assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
    for(const icon of manifest.icons){const data=fs.readFileSync(path.join(tmp,icon.src));assert.equal(data.readUInt32BE(16),Number(icon.sizes.split('x')[0]));assert.equal(data.readUInt32BE(20),Number(icon.sizes.split('x')[1]));}
    const base='https://example.test/ananya-games-web/', events={}, store=new Map(), requests=[];
    let online=true,skipped=0,windows=[],messages=[];
    const cache={put:async(k,v)=>store.set(k,v),match:async k=>store.get(k)};
    const caches={open:async()=>cache,keys:async()=>[],delete:async()=>true};
    const ctx={self:{registration:{scope:base},location:{origin:'https://example.test'},clients:{claim:async()=>{},matchAll:async()=>windows},skipWaiting:async()=>{skipped++;},addEventListener:(n,f)=>events[n]=f},caches,URL,Set,fetch:async url=>{requests.push(url);if(!online)throw Error('offline');return {ok:true,url};}};
    vm.createContext(ctx);vm.runInContext(source,ctx);
    let task;events.install({waitUntil:p=>task=p});await task;
    assert(store.has(base+'img/sample%20photo.jpg'));assert(store.has(base+'index.html'));assert(store.has(base+'friend-games.html'));
    online=false;
    function get(url,method='GET'){let response;events.fetch({request:{url,method},respondWith:p=>response=p});return response;}
    assert.equal((await get(base)).url,base+'index.html');
    assert.equal((await get(base+'friend-games.html?game=ket&online=1')).url,base+'friend-games.html');
    assert.equal((await get(base+'js/pwa.js?v=1')).url,base+'js/pwa.js');
    assert.equal(get('https://firebase.example/rooms/ABCDEF.json'),undefined);
    assert.equal(get(base+'index.html','POST'),undefined);
    assert.equal(skipped,0,'Install must not activate on its own');
    const client={id:'current',url:base,frameType:'top-level',postMessage:m=>messages.push(m.type)};
    const apply=async()=>{let pending;events.message({data:{type:'AG_APPLY_UPDATE'},source:client,waitUntil:p=>pending=p});await pending;};
    windows=[client,{id:'other',url:base,frameType:'top-level'}];await apply();assert.deepEqual(messages,['AG_UPDATE_BLOCKED']);assert.equal(skipped,0);
    windows=[client,{id:'iframe',url:base+'friend-games.html',frameType:'nested'},{id:'unrelated',url:'https://example.test/other/',frameType:'top-level'}];
    await apply();assert.equal(skipped,1);
    console.log('PWA: version label, deterministic cache, offline launch, network bypass and safe user-triggered activation passed.');
  } finally {fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
