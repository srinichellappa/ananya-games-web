/* Install support without affecting the games or local profile. */
(function () {
  'use strict';
  if (window.AndroidNet || !('serviceWorker' in navigator)) return;
  var button=document.getElementById('pwa-install'), status=document.getElementById('pwa-status'), promptEvent=null;
  var standalone=()=>window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var ios=/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
  function visible() { button.hidden=!!standalone() || !(promptEvent || ios); }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;visible();});
  window.addEventListener('appinstalled',()=>{promptEvent=null;button.hidden=true;});
  button.addEventListener('click',async()=>{
    if(promptEvent){var p=promptEvent;promptEvent=null;visible();try{await p.prompt();await p.userChoice;}catch(_){}}
    else if(ios) alert('In Safari, tap Share, then Add to Home Screen.');
  });
  visible();
  status.textContent='Preparing offline play…';
  navigator.serviceWorker.register('./sw.js').then(reg=>{
    function report(){
      if(reg.waiting) status.textContent='Update ready · close all Ananya Games windows and reopen';
      else if(reg.active) status.textContent='Ready for offline play';
      else status.textContent='Preparing offline play…';
    }
    report();
    navigator.serviceWorker.ready.then(report);
    function watch(w){if(w)w.addEventListener('statechange',()=>{if(w.state==='redundant'&&!reg.active)status.textContent='Offline setup incomplete. Reopen while connected to retry.';else report();});}
    watch(reg.installing);
    reg.addEventListener('updatefound',()=>watch(reg.installing));
  }).catch(()=>{status.textContent='Offline setup unavailable; games still work online.';});
})();
