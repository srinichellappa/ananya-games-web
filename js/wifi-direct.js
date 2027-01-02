/* Browser-only home-network play. Firebase exchanges connection descriptions,
   never moves. A reliable, ordered WebRTC data channel carries game messages.
   No STUN/TURN servers: if the local network blocks direct peers, use Online.
   Internet is needed for private family discovery, not to keep an open channel alive. */
(function () {
  'use strict';
  if (window.AndroidNet || !window.RTCPeerConnection || !App.FamilyWifi) return;
  var DB = window.__TEST_DB || 'https://ananya-games-default-rtdb.asia-southeast1.firebasedatabase.app';
  var CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KIND = 'direct-v2';
  var S = App.Store, L = null, max = 3;
  function random(n, chars) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => chars[b % chars.length]).join(''); }
  function id() { return S.get('net.id', ''); }
  function emit(s, e) { queueMicrotask(function () { if (L === s && window.__netEvent) window.__netEvent(JSON.stringify(e)); }); }
  function request(method, path, body) {
    var controller = new AbortController(), timer = setTimeout(() => controller.abort(), 7000);
    var opts = { method, signal: controller.signal, cache: 'no-store' };
    if (body !== undefined) { opts.headers = { 'Content-Type': 'application/json' }; opts.body = JSON.stringify(body); }
    return fetch(DB + '/rooms/' + path + '.json', opts).then(r => {
      if (!r.ok) throw Error('Signal HTTP ' + r.status); return r.json();
    }).finally(() => clearTimeout(timer));
  }
  function valid(s, p) { return L === s && s.peers.get(p.key) === p; }
  function forget(s, p, reason, notify) {
    if (!valid(s,p)) return;
    s.peers.delete(p.key);
    if(s.role==='guest')clearInterval(s.poll);
    clearTimeout(p.timeout); clearTimeout(p.disconnected);
    try { if (p.dc) p.dc.close(); p.pc.close(); } catch (_) {}
    if (notify && p.open) emit(s, { e:'closed', c:p.c, reason:reason || 'lost' });
    else if (notify && s.role === 'guest') emit(s, { e:'joinfail', why:'direct' });
    request('DELETE', s.code + '/signals/' + p.key).catch(() => {});
  }
  function peer(s, key, c) {
    var pc = new RTCPeerConnection({ iceServers: [] });
    var p = { key, c, pc, dc:null, open:false, timeout:null, disconnected:null };
    s.peers.set(key,p);
    p.timeout = setTimeout(() => forget(s,p,'lost',true), 25000);
    pc.onconnectionstatechange = function () {
      if (!valid(s,p)) return;
      var state = pc.connectionState;
      clearTimeout(p.disconnected);
      if (state === 'failed' || state === 'closed') forget(s,p,'lost',true);
      else if (state === 'disconnected') p.disconnected = setTimeout(() => forget(s,p,'lost',true), 12000);
    };
    return p;
  }
  function bind(s,p,dc) {
    p.dc = dc;
    dc.onopen = function () {
      if (!valid(s,p) || p.open) return;
      clearTimeout(p.timeout); p.open = true;
      if (s.role === 'guest') { clearInterval(s.poll); request('DELETE',s.code+'/signals/'+p.key).catch(()=>{}); }
      emit(s,{ e:'connected', c:p.c, ip:s.code, incoming:s.role==='host' });
    };
    dc.onmessage = function(e) {
      if (valid(s,p) && p.open && typeof e.data === 'string') emit(s,{ e:'msg', c:p.c, data:e.data });
    };
    dc.onclose = function() { forget(s,p,'peer-left',true); };
    dc.onerror = function() { forget(s,p,'lost',true); };
  }
  function gather(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
      var done = () => { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', changed); resolve(); };
      var changed = () => { if (pc.iceGatheringState === 'complete') done(); };
      var timer = setTimeout(done, 4000);
      pc.addEventListener('icegatheringstatechange',changed); changed();
    });
  }
  async function answer(s,key,signal) {
    if (s.locked || s.peers.size >= max || signal.game !== s.game) {
      await request('PUT',s.code+'/signals/'+key+'/answer',await s.family.seal({rejected:true},s.code+'/'+key+'/answer')); return;
    }
    var p = peer(s,key,s.next++);
    p.pc.ondatachannel = e => { if (valid(s,p)) bind(s,p,e.channel); };
    try {
      await p.pc.setRemoteDescription(signal.offer);
      await p.pc.setLocalDescription(await p.pc.createAnswer()); await gather(p.pc);
      if (valid(s,p)) await request('PUT',s.code+'/signals/'+key+'/answer',await s.family.seal(p.pc.localDescription.toJSON(),s.code+'/'+key+'/answer'));
    } catch (_) { forget(s,p,'lost',false); }
  }
  function hostPoll(s) {
    if (L !== s || s.pending || s.locked) return;
    s.pending = true;
    request('GET',s.code+'/signals').then(signals => {
      if (L !== s || s.locked) return;
      Object.keys(signals || {}).forEach(key => {
        var v = signals[key];
        if (!/^[a-z0-9]{16}$/.test(key) || !v || !v.offer || v.answer || s.handled.has(key)) return;
        s.handled.add(key); s.family.open(v.offer,s.code+'/'+key+'/offer').then(signal=>{if(L===s&&!s.locked) return answer(s,key,signal);}).catch(()=>{});
      });
    }).catch(()=>{}).finally(()=>{s.pending=false;});
  }
  async function guest(s,code) {
    try {
      s.family=await App.FamilyWifi.context();
      var info = await request('GET',code+'/info');
      if (L !== s) return;
      if (!info || info.transport !== KIND || info.group !== s.family.hash || info.ts < Date.now()-7200000) return emit(s,{e:'joinfail',why:'nocode'});
      if (info.host === id()) return emit(s,{e:'joinfail',why:'self'});
      s.game = info.game;
      var key = random(16,'abcdefghijklmnopqrstuvwxyz0123456789'), p = peer(s,key,1);
      bind(s,p,p.pc.createDataChannel('ananya-games',{ordered:true}));
      await p.pc.setLocalDescription(await p.pc.createOffer()); await gather(p.pc);
      if (!valid(s,p)) return;
      await request('PUT',code+'/signals/'+key,{offer:await s.family.seal({offer:p.pc.localDescription.toJSON(),game:s.game},code+'/'+key+'/offer')});
      if (!valid(s,p)) return;
      var busy = false;
      var poll = async () => {
        if (!valid(s,p) || busy || p.open) return;
        busy = true;
        try {
          var a = await request('GET',code+'/signals/'+key+'/answer');
          if (!valid(s,p) || !a) return;
          a=await s.family.open(a,code+'/'+key+'/answer');
          if(!valid(s,p))return;
          clearInterval(s.poll);
          if (a.rejected) { forget(s,p,'dropped',true); return; }
          await p.pc.setRemoteDescription(a);
        } catch (_) { /* timeout or retry if Firebase is temporarily unreachable */ }
        finally { busy=false; }
      };
      s.poll = setInterval(poll,800); poll();
    } catch (_) {
      if(L===s){var p0=s.peers.values().next().value;if(p0)forget(s,p0,'lost',true);else emit(s,{e:'joinfail',why:'direct'});}
    }
  }
  function stop() {
    var s=L; if (!s) return;
    L=null; clearInterval(s.poll); unpublish(s);stopDiscovery(s);
    s.peers.forEach(p => { clearTimeout(p.timeout); clearTimeout(p.disconnected); try { if(p.dc)p.dc.close();p.pc.close(); } catch(_){} if (s.role==='guest') request('DELETE',s.code+'/signals/'+p.key).catch(()=>{}); });
    if (s.role==='host' && s.created) request('DELETE',s.code).catch(()=>{});
  }
  function session(role,code,game) { return {role,code,game,peers:new Map(),handled:new Set(),next:2,locked:false,pending:false,created:false,poll:null,found:new Map(),listing:random(16,'abcdefghijklmnopqrstuvwxyz0123456789')}; }
  async function host(s) {
    try {
      s.family=await App.FamilyWifi.context();
      // Never overwrite an existing online/direct room.
      for (var i=0;i<5;i++) {
        if (L!==s) return;
        s.code=random(6,CHARS);
        var old=await request('GET',s.code+'/info');
        if (L!==s) return;
        if (!old) break; if (i===4) throw Error('No free code');
      }
      await request('PUT', s.code+'/info', {transport:KIND,game:s.game,host:id(),group:s.family.hash,ts:Date.now()});
      s.created=true;
      if (L!==s) {request('DELETE',s.code).catch(()=>{});return;}
      emit(s,{e:'hosting',ip:s.code});
      advertise(s);s.adTimer=setInterval(()=>advertise(s),10000);
      s.poll=setInterval(()=>hostPoll(s),800);hostPoll(s);
    } catch (_) { if(L===s)emit(s,{e:'error',msg:'Could not open the family Wi-Fi game. Check internet or choose Online.'}); }
  }
  async function advertise(s){
    if(L!==s||s.locked||!s.family||s.adBusy)return;
    s.adBusy=true;
    var path=s.family.path+'/'+s.listing;
    try{
      var data=await s.family.seal({svc:s.svc,code:s.code,expires:Date.now()+40000},path);
      if(L!==s||s.locked)return;
      await request('PUT',path,data);
      if(L!==s||s.locked)await request('DELETE',path);
    }catch(_){if(L===s&&!s.locked&&!s.adWarned){s.adWarned=true;emit(s,{e:'error',msg:'Could not advertise the family game. Check internet.'});}}
    finally{s.adBusy=false;}
  }
  function unpublish(s){clearInterval(s.adTimer);if(s.family&&s.role==='host')request('DELETE',s.family.path+'/'+s.listing).catch(()=>{});}
  function stopDiscovery(s){clearInterval(s.findTimer);s.findTimer=null;s.finding=false;}
  async function find(s){
    if(L!==s||!s.finding||s.findBusy)return;s.findBusy=true;
    try{
      var family=s.family||await App.FamilyWifi.context();
      if(L!==s||!s.finding)return;
      var data=await request('GET',family.path), next=new Map();
      for(var k of Object.keys(data||{})){
        if(k===s.listing||!/^[a-z0-9]{16}$/.test(k))continue;
        try{
          var entry=await family.open(data[k],family.path+'/'+k);
          if(typeof entry.svc!=='string'||!(/^[A-Z0-9]{6}$/.test(entry.code))||entry.expires<Date.now()||entry.expires>Date.now()+600000)continue;
          var parts=entry.svc.split('~');
          if(parts.length!==3||parts[2]===id()||(s.filter&&parts[1]!==s.filter))continue;
          next.set(entry.svc,entry.code);
        }catch(_){}
      }
      if(L!==s||!s.finding)return;
      s.found.forEach((code,name)=>{if(!next.has(name)||next.get(name)!==code)emit(s,{e:'lost',name});});
      next.forEach((code,name)=>{if(s.found.get(name)!==code)emit(s,{e:'found',name});});
      s.found=next;s.findWarned=false;
    }catch(_){if(L===s&&s.finding&&!s.findWarned){s.findWarned=true;emit(s,{e:'error',msg:'Could not find family games. Check internet.'});}}
    finally{s.findBusy=false;}
  }
  function discover(game){
    var s=L;
    if(!s)s=L=session('discover','',game||'');
    s.filter=game||''; if(s.finding)return;s.finding=true;
    s.findTimer=setInterval(()=>find(s),1200);find(s);
  }
  function join(name){var room=L&&L.found.get(name);if(room)App.WifiDirectNet.joinIp(room);}
  function send(p,msg) { if (!p || !p.open || p.dc.readyState!=='open') return false; try {p.dc.send(msg);return true;}catch(_){return false;} }
  App.WifiDirectNet = {
    myIp:()=> L && L.created ? L.code : '',
    host:svc => { stop(); var s=L=session('host','',String(svc).split('~')[1]||'');s.svc=String(svc);host(s); },
    joinIp:code => { stop(); var s=L=session('guest',String(code).toUpperCase(),'');guest(s,s.code); },
    discover,stopDiscover:()=>{if(L)stopDiscovery(L);},join,
    send:msg => {if(!L)return false;var ok=false;L.peers.forEach(p=>{if(send(p,msg))ok=true;});return ok;},
    sendTo:(c,msg)=>{if(!L)return false;return send(Array.from(L.peers.values()).find(p=>p.c===c),msg);},
    setMaxPeers:n=>{max=n;},
    drop:c=>{if(L){var p=Array.from(L.peers.values()).find(p=>p.c===c);if(p)forget(L,p,'dropped',true);}},
    lock:()=>{if(L){L.locked=true;clearInterval(L.poll);unpublish(L);stopDiscovery(L);}},
    settle:()=>{if(L){L.locked=true;clearInterval(L.poll);unpublish(L);stopDiscovery(L);}},
    close:stop
  };
})();
