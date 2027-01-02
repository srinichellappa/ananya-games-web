/* PWA installation and user-controlled updates. No localStorage/IndexedDB is
   cleared; only the app's static asset cache is replaced by its service worker. */
(function () {
  'use strict';
  if (window.AndroidNet || !('serviceWorker' in navigator)) return;
  var button=document.getElementById('pwa-install'), update=document.getElementById('pwa-update'),
      status=document.getElementById('pwa-status'), version=document.getElementById('pwa-version'), promptEvent=null;
  if(!button||!update||!status||!version)return;
  var build=document.querySelector('meta[name="ananya-version"]')?.content;
  version.textContent=build&&!build.startsWith('__')?'Version '+build:'Development build';
  var standalone=()=>window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  function visible() { button.hidden=!!standalone() || !(promptEvent || ios); }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;visible();});
  window.addEventListener('appinstalled',()=>{promptEvent=null;button.hidden=true;});
  button.addEventListener('click',async()=>{
    if(promptEvent){var p=promptEvent;promptEvent=null;visible();try{await p.prompt();await p.userChoice;}catch(_){}}
    else if(ios) alert('In Safari, tap Share, then Add to Home Screen.');
  });
  visible();update.hidden=false;
  var reg=null,checking=false,applying=false,timer=null,observed=new WeakSet();
  function report(message){
    if(applying)return;
    update.textContent=reg?.waiting?'Apply update':'Check for updates';
    update.disabled=checking||!!reg?.installing;
    if(message)status.textContent=message;
    else if(reg?.waiting)status.textContent='Update ready. Tap Apply update to restart.';
    else if(reg?.installing)status.textContent=reg.active?'Downloading update…':'Preparing offline play…';
    else if(reg?.active)status.textContent='Ready for offline play';
    else status.textContent='Preparing offline play…';
  }
  function watch(w){
    if(!w||observed.has(w))return;observed.add(w);
    w.addEventListener('statechange',()=>{
      if(w.state==='redundant'&&!reg?.waiting&&!reg?.installing)
        report(reg?.active?'Update download failed. Try again while online.':'Offline setup incomplete. Check for updates to retry.');
      else report();
    });
  }
  function attach(r){
    reg=r;watch(reg.installing);report();
    reg.addEventListener('updatefound',()=>{watch(reg.installing);report();});
    navigator.serviceWorker.ready.then(()=>report());
  }
  function endApply(message){clearTimeout(timer);applying=false;report(message);}
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type==='AG_CACHE_PROGRESS'&&reg?.installing&&!applying){
      var p=event.data;if(Number.isFinite(p.done)&&Number.isFinite(p.total))report((reg.active?'Preparing update':'Preparing offline play')+' · '+p.done+'/'+p.total+' files · '+p.downloaded+' downloaded');return;
    }
    if(!applying)return;
    if(event.data?.type==='AG_UPDATE_BLOCKED')endApply('Close other Ananya Games tabs or windows, then tap Apply update again.');
    else if(event.data?.type==='AG_UPDATE_FAILED')endApply('Update could not be applied. Try again.');
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(applying){clearTimeout(timer);window.location.reload();}
    else report();
  });
  function apply(){
    if(!reg?.waiting)return;
    applying=true;update.disabled=true;update.textContent='Applying update…';status.textContent='Restarting Ananya Games…';
    timer=setTimeout(()=>endApply('Update still waiting. Close other Ananya Games windows and try again.'),15000);
    try{reg.waiting.postMessage({type:'AG_APPLY_UPDATE'});}catch(_){endApply('Update could not be applied. Try again.');}
  }
  update.addEventListener('click',async()=>{
    if(checking||applying)return;
    if(reg?.waiting){apply();return;}
    if(reg?.installing){report();return;}
    checking=true;report('Checking for updates…');
    try{
      if(navigator.onLine===false)throw Error('Offline');
      if(!reg)attach(await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}));
      await reg.update();watch(reg.installing);
      checking=false;
      if(reg.waiting||reg.installing)report();
      else report('You are up to date · ready for offline play');
    }catch(_){checking=false;report('Could not check for updates. Connect to the internet and try again.');}
  });
  status.textContent='Preparing offline play…';
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(attach).catch(()=>{
    report('Offline setup unavailable. Tap Check for updates to retry.');
  });
})();
