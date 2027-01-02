/* Family Wi-Fi: prefer a reliable, ordered WebRTC data channel. Firebase exchanges
   encrypted discovery / signaling; if a router or browser blocks direct peers,
   an encrypted, ordered per-peer mailbox provides a code-free Internet fallback.
   Direct connections need no Internet for moves once the game starts. */
(function () {
  'use strict';
  if (window.AndroidNet || !App.FamilyWifi) return;
  var DB = window.__TEST_DB || 'https://ananya-games-default-rtdb.asia-southeast1.firebasedatabase.app';
  var CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', KIND = 'direct-v2';
  var READY = '__ag_direct_ready__', DIRECT_WAIT = 3500, RELAY_WAIT = 20000;
  var recentDirectFailures=new Map();
  var S = App.Store, L = null, max = 3;
  function random(n, chars) { return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => chars[b % chars.length]).join(''); }
  function id() { return S.get('net.id', ''); }
  function emit(s, e) { queueMicrotask(function () { if (L === s && window.__netEvent) window.__netEvent(JSON.stringify(e)); }); }
  function request(method, path, body, priority) {
    var controller = new AbortController(), timer = setTimeout(() => controller.abort(), 7000);
    var opts = { method, signal: controller.signal, cache: 'no-store', priority:priority||'auto' };
    if (body !== undefined) { opts.headers = { 'Content-Type': 'application/json' }; opts.body = JSON.stringify(body); }
    return fetch(DB + '/rooms/' + path + '.json', opts).then(r => {
      if (!r.ok) throw Error('Signal HTTP ' + r.status); return r.json();
    }).finally(() => clearTimeout(timer));
  }
  function valid(s, p) { return L === s && s.peers.get(p.key) === p; }
  function signalPath(s,p) { return s.code+'/signals/'+p.key; }
  function closeRtc(p) {
    // Detach first: closing an abandoned candidate must not close its replacement.
    try { if(p.dc){p.dc.onopen=p.dc.onmessage=p.dc.onclose=p.dc.onerror=null;p.dc.close();} if(p.pc){p.pc.onconnectionstatechange=p.pc.ondatachannel=null;p.pc.close();} } catch(_){}
    p.dc=null;p.pc=null;
  }
  function clearPeer(p) {
    clearTimeout(p.timeout);clearTimeout(p.disconnected);clearTimeout(p.directTimer);
    clearInterval(p.relayPoll);clearInterval(p.beat);clearTimeout(p.cleanupTimer);
    if(p.stream){p.stream.close();p.stream=null;}closeRtc(p);
  }
  function forget(s,p,reason,notify) {
    if (!valid(s,p)) return;
    s.peers.delete(p.key);
    if(s.role==='guest')clearInterval(s.poll);
    clearPeer(p);
    if (notify && p.open) emit(s, { e:'closed', c:p.c, reason:reason || 'lost' });
    else if (notify && s.role === 'guest') emit(s, { e:'joinfail', why:p.supportsRelay?'relay':'direct' });
    request('DELETE',signalPath(s,p)).catch(()=>{});
    if(p.transport==='relay')request('DELETE',inbox(s,p)).catch(()=>{});
  }
  function peer(s,key,c,supportsRelay) {
    var p = {key,c,pc:null,dc:null,open:false,transport:'direct',supportsRelay,timeout:null,disconnected:null};
    s.peers.set(key,p);
    p.timeout=setTimeout(()=>forget(s,p,'lost',true),45000);
    return p;
  }
  function initRtc(s,p) {
    var pc=p.pc=new RTCPeerConnection({iceServers:[]});
    pc.onconnectionstatechange=function(){
      if(!valid(s,p)||p.transport!=='direct')return;
      var state=pc.connectionState;clearTimeout(p.disconnected);
      if(state==='failed'||state==='closed')directFailed(s,p);
      else if(state==='disconnected')p.disconnected=setTimeout(()=>directFailed(s,p),12000);
    };
    return pc;
  }
  function directFailed(s,p){
    if(!valid(s,p)||p.transport!=='direct')return;
    if(p.open||!p.supportsRelay){forget(s,p,'lost',true);return;}
    if(s.role==='guest')switchToRelay(s,p);
    else closeRtc(p); // Hold the slot for the guest's fallback request.
  }
  function opened(s,p){
    if(!valid(s,p)||p.open)return;
    clearTimeout(p.timeout);clearTimeout(p.directTimer);p.open=true;
    if(s.role==='guest'&&p.transport==='direct'&&s.hostId)recentDirectFailures.delete(s.hostId);
    if(s.role==='guest'){clearInterval(s.poll);request('DELETE',signalPath(s,p)).catch(()=>{});}
    emit(s,{e:'connected',c:p.c,ip:s.code,incoming:s.role==='host',transport:p.transport});
  }
  function bind(s,p,dc){
    p.dc=dc;
    dc.onopen=function(){
      if(!valid(s,p)||p.transport!=='direct'||p.open)return;
      if(p.supportsRelay){
        // The guest commits to direct before the host announces a connection.
        // This prevents a late RTC connection and a relay connection both joining.
        if(s.role==='host')return;
        try{dc.send(READY);}catch(_){directFailed(s,p);return;}
      }
      opened(s,p);
    };
    dc.onmessage=function(e){
      if(!valid(s,p)||p.transport!=='direct'||typeof e.data!=='string')return;
      if(e.data===READY&&p.supportsRelay&&s.role==='host'){opened(s,p);return;}
      if(p.open)emit(s,{e:'msg',c:p.c,data:e.data});
    };
    dc.onclose=()=>directFailed(s,p);dc.onerror=()=>directFailed(s,p);
    if(dc.readyState==='open')dc.onopen();
  }
  // Relay is scoped to this encrypted family and one random peer attempt. The
  // sequence number is authenticated and writes are serialized/idempotent so
  // a retry or a burst of game messages cannot reorder or duplicate moves.
  function inbox(s,p){return s.code+'/relay/'+p.key+'/to-'+s.role;}
  function outbox(s,p){return s.code+'/relay/'+p.key+'/to-'+(s.role==='host'?'guest':'host');}
  function enqueueRelay(s,p,value){
    var box=outbox(s,p),key=String(++p.tx).padStart(10,'0'),path=box+'/'+key;
    p.lastTx=Date.now();
    // Write to a stable mailbox URL, rather than a new URL for every move.
    // This also allows the browser to reuse its CORS preflight where supported.
    p.chain=p.chain.catch(()=>{}).then(async()=>{
      var sealed=await s.family.seal(value,path),batch={};batch[key]=sealed;
      for(var i=0;i<3;i++)try{await request('PATCH',box,batch,value.ping?'low':'high');return;}catch(e){if(i===2)throw e;}
    });
    p.chain.catch(()=>{if(valid(s,p))forget(s,p,'lost',true);});
    return p.chain;
  }
  function relayStart(s,p){
    if(!valid(s,p))return;
    p.transport='relay';p.tx=0;p.rx=0;p.chain=Promise.resolve();p.lastRx=Date.now();p.lastTx=0;
    var box=inbox(s,p),buffer=new Map(),cleanup={},draining=false,polling=false,streamReady=false,lastPoll=0;
    function ack(key){
      cleanup[key]=null;
      if(p.cleanupTimer)return;
      p.cleanupTimer=setTimeout(()=>{
        p.cleanupTimer=null;var batch=cleanup;cleanup={};
        if(valid(s,p))request('PATCH',box,batch,'low').catch(()=>{});
      },250);
    }
    async function drain(){
      if(draining)return;draining=true;
      try{
        while(valid(s,p)){
          var seq=p.rx+1,key=String(seq).padStart(10,'0'),value=buffer.get(seq);
          if(!value)break;
          buffer.delete(seq);
          var m;
          try{m=await s.family.open(value,box+'/'+key);}catch(_){break;}
          if(!valid(s,p))return;
          p.rx=seq;buffer.delete(seq);p.lastRx=Date.now();ack(key);
          if(!p.open&&!m.close)opened(s,p);
          if(m.close){forget(s,p,'peer-left',true);return;}
          if(typeof m.data==='string')emit(s,{e:'msg',c:p.c,data:m.data});
        }
      }finally{draining=false;}
    }
    function take(obj){
      if(!valid(s,p)||!obj||typeof obj!=='object')return;
      Object.keys(obj).forEach(key=>{
        if(!/^\d{10}$/.test(key)||!obj[key])return;
        var seq=Number(key);if(seq<=p.rx){ack(key);return;}
        buffer.set(seq,obj[key]);
      });
      drain();
    }
    async function poll(){
      if(!valid(s,p)||polling)return;
      polling=true;lastPoll=Date.now();
      try{take(await request('GET',box));}catch(_){}finally{polling=false;}
    }
    // A Firebase REST stream pushes each new encrypted envelope immediately.
    // Sequence buffering handles snapshots, child puts, patches, retries and
    // reconnects in exactly the same order. Poll only if SSE is unavailable,
    // interrupted or stale (backgrounded mobile browsers can suspend streams).
    if(typeof EventSource!=='undefined')try{
      var es=p.stream=new EventSource(DB+'/rooms/'+box+'.json');
      function onData(ev){
        if(!valid(s,p)||p.stream!==es)return;
        var d;try{d=JSON.parse(ev.data);}catch(_){return;}
        streamReady=true;
        if(d.path==='/')take(d.data);
        else if(/^\/\d{10}$/.test(d.path)){var entry={};entry[d.path.slice(1)]=d.data;take(entry);}
        else if(d.data)poll();
      }
      es.addEventListener('put',onData);es.addEventListener('patch',onData);
      es.onerror=()=>{streamReady=false;poll();};
      var cancel=()=>{es.close();if(p.stream===es)p.stream=null;streamReady=false;poll();};
      es.addEventListener('cancel',cancel);es.addEventListener('auth_revoked',cancel);
    }catch(_){streamReady=false;}
    if(s.role==='guest'){opened(s,p);enqueueRelay(s,p,{ping:true});}
    p.relayPoll=setInterval(()=>{
      if(!valid(s,p))return;
      var now=Date.now();if(now-p.lastRx>65000){forget(s,p,'lost',true);return;}
      // Periodic safety snapshot closes gaps if a stream silently missed an event.
      if(!streamReady||now-p.lastRx>20000||now-lastPoll>15000||(buffer.size&&!draining&&!buffer.has(p.rx+1)))poll();
    },350);
    poll();
    p.beat=setInterval(()=>{if(valid(s,p)&&p.open&&Date.now()-p.lastTx>=12000)enqueueRelay(s,p,{ping:true});},15000);
  }
  function switchToRelay(s,p){
    if(!valid(s,p)||p.open||p.transport!=='direct')return;
    if(p.attemptedDirect&&s.hostId)recentDirectFailures.set(s.hostId,Date.now()+600000);
    p.transport='switching';clearTimeout(p.directTimer);clearTimeout(p.disconnected);closeRtc(p);
    clearTimeout(p.timeout);p.timeout=setTimeout(()=>forget(s,p,'lost',true),RELAY_WAIT);
    emit(s,{e:'progress',msg:s.relayOnly?'Connecting through the private family internet relay…':'Direct Wi-Fi is unavailable. Connecting through the private family internet relay…'});
    var path=signalPath(s,p)+'/fallback';
    s.family.seal({game:s.game,relay:true},path).then(data=>{
      if(valid(s,p))return request('PUT',path,data);
    }).catch(()=>{if(valid(s,p))forget(s,p,'lost',true);});
    guestPoll(s,p);
  }
  function gather(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
      var done = () => { clearTimeout(timer); pc.removeEventListener('icegatheringstatechange', changed); resolve(); };
      var changed = () => { if (pc.iceGatheringState === 'complete') done(); };
      var timer = setTimeout(done, 1200);
      pc.addEventListener('icegatheringstatechange',changed); changed();
    });
  }
  async function answer(s,key,signal) {
    if(s.locked||s.peers.size>=max||signal.game!==s.game){
      await request('PUT',s.code+'/signals/'+key+'/answer',await s.family.seal({rejected:true},s.code+'/'+key+'/answer'));return;
    }
    // A relay-only host never creates an RTC connection, even if an older
    // guest starts ICE before noticing that the host prefers the relay.
    if(s.relayOnly){
      if(signal.relay!==true)await request('PUT',s.code+'/signals/'+key+'/answer',await s.family.seal({rejected:true},s.code+'/'+key+'/answer'));
      return;
    }
    var p=peer(s,key,s.next++,signal.relay===true);
    try{
      var pc=initRtc(s,p);pc.ondatachannel=e=>{if(valid(s,p)&&p.transport==='direct')bind(s,p,e.channel);};
      await pc.setRemoteDescription(signal.offer);await pc.setLocalDescription(await pc.createAnswer());await gather(pc);
      if(valid(s,p)&&p.transport==='direct'&&p.pc===pc)await request('PUT',signalPath(s,p)+'/answer',await s.family.seal(pc.localDescription.toJSON(),s.code+'/'+key+'/answer'));
    }catch(_){if(valid(s,p)&&p.transport==='direct')directFailed(s,p);}
  }
  async function acceptRelay(s,key,encrypted){
    var data=await s.family.open(encrypted,s.code+'/signals/'+key+'/fallback');
    if(L!==s||s.locked||data.game!==s.game||data.relay!==true)return;
    var p=s.peers.get(key), path=s.code+'/signals/'+key+'/relayAnswer';
    if((p&&p.open)||(!p&&s.peers.size>=max)){
      await request('PUT',path,await s.family.seal({rejected:true},path));return;
    }
    if(!p)p=peer(s,key,s.next++,true);
    p.transport='switching';closeRtc(p);clearTimeout(p.timeout);
    p.timeout=setTimeout(()=>forget(s,p,'lost',true),RELAY_WAIT);
    try{
      await request('PUT',path,await s.family.seal({accepted:true},path));
      if(valid(s,p))relayStart(s,p);
    }catch(_){if(valid(s,p))forget(s,p,'lost',false);}
  }
  function hostPoll(s){
    if(L!==s||s.pending||s.locked)return;
    s.pending=true;
    request('GET',s.code+'/signals').then(signals=>{
      if(L!==s||s.locked)return;
      s.peers.forEach(p=>{
        // A successful guest deletes signaling just after sending READY. Give that
        // packet time to arrive before releasing a cancelled pending connection.
        if(p.open||p.transport!=='direct'||(signals||{})[p.key]){p.missingSince=0;return;}
        if(!p.missingSince)p.missingSince=Date.now();
        else if(Date.now()-p.missingSince>3000)forget(s,p,'lost',false);
      });
      Object.keys(signals||{}).forEach(key=>{
        var v=signals[key];if(!/^[a-z0-9]{16}$/.test(key)||!v)return;
        if(v.fallback&&!v.relayAnswer&&!s.handled.has(key+'/relay')){
          s.handled.add(key+'/relay');s.handled.add(key);
          acceptRelay(s,key,v.fallback).catch(()=>{});return;
        }
        if(!v.offer||v.answer||s.handled.has(key))return;
        s.handled.add(key);s.family.open(v.offer,s.code+'/'+key+'/offer').then(signal=>{
          if(L===s&&!s.locked&&!s.handled.has(key+'/relay'))return answer(s,key,signal);
        }).catch(()=>{});
      });
    }).catch(()=>{}).finally(()=>{s.pending=false;});
  }
  function guestPoll(s,p){
    if(s.poll)return;
    var busy=false;
    async function poll(){
      if(!valid(s,p)||busy||p.open)return;busy=true;
      try{
        var signal=await request('GET',signalPath(s,p));if(!valid(s,p)||!signal)return;
        if(p.transport==='switching'&&signal.relayAnswer){
          var a=await s.family.open(signal.relayAnswer,signalPath(s,p)+'/relayAnswer');
          if(!valid(s,p)||p.transport!=='switching')return;
          if(a.accepted)relayStart(s,p);else forget(s,p,'dropped',true);
        }else if(p.transport==='direct'&&!p.answerApplied&&signal.answer){
          var answer=await s.family.open(signal.answer,s.code+'/'+p.key+'/answer');
          if(!valid(s,p)||p.transport!=='direct')return;
          if(answer.rejected){forget(s,p,'dropped',true);return;}
          p.answerApplied=true;
          try{await p.pc.setRemoteDescription(answer);}catch(_){directFailed(s,p);}
        }
      }catch(_){}finally{busy=false;}
    }
    s.poll=setInterval(poll,300);poll();
  }
  async function guest(s,code){
    var p;
    try{
      s.family=await App.FamilyWifi.context();
      var info=await request('GET',code+'/info');
      if(L!==s)return;
      if(!info||info.transport!==KIND||info.group!==s.family.hash||info.ts<Date.now()-7200000)return emit(s,{e:'joinfail',why:'nocode'});
      if(info.host===id())return emit(s,{e:'joinfail',why:'self'});
      s.game=info.game;s.hostId=info.host;
      p=peer(s,random(16,'abcdefghijklmnopqrstuvwxyz0123456789'),1,info.relay===true);
      // Either device may request the relay immediately. The same encrypted
      // family directory supports mixed Wi-Fi and online selection.
      s.relayOnly=s.relayOnly||info.relayOnly===true;
      if(p.supportsRelay&&(s.relayOnly||!window.RTCPeerConnection)){switchToRelay(s,p);return;}
      // WebRTC is the direct route, not a second attempt after Wi-Fi Direct.
      // If this host's direct route just failed, use the relay immediately.
      if(p.supportsRelay&&(recentDirectFailures.get(s.hostId)||0)>Date.now()){switchToRelay(s,p);return;}
      recentDirectFailures.delete(s.hostId);p.attemptedDirect=true;
      if(p.supportsRelay)p.directTimer=setTimeout(()=>switchToRelay(s,p),DIRECT_WAIT);
      var pc=initRtc(s,p);bind(s,p,pc.createDataChannel('ananya-games',{ordered:true}));
      await pc.setLocalDescription(await pc.createOffer());await gather(pc);
      if(!valid(s,p)||p.transport!=='direct')return;
      // Write only the offer child; never overwrite an in-flight fallback.
      await request('PUT',signalPath(s,p)+'/offer',await s.family.seal({offer:pc.localDescription.toJSON(),game:s.game,relay:p.supportsRelay},s.code+'/'+p.key+'/offer'));
      if(!valid(s,p)||p.transport!=='direct')return;
      guestPoll(s,p);
    }catch(_){
      if(L===s){if(p&&valid(s,p)){if(p.supportsRelay)switchToRelay(s,p);else forget(s,p,'lost',true);}else emit(s,{e:'joinfail',why:'direct'});}
    }
  }
  function leavePeer(s,p){
    if(p.open&&p.transport==='relay')enqueueRelay(s,p,{close:true}).catch(()=>{});
    clearPeer(p);
    if(s.role==='guest')request('DELETE',signalPath(s,p)).catch(()=>{});
  }
  function stop(){
    var s=L;if(!s)return;
    L=null;clearInterval(s.poll);unpublish(s);stopDiscovery(s);
    var relayed=Array.from(s.peers.values()).filter(p=>p.open&&p.transport==='relay');
    s.peers.forEach(p=>leavePeer(s,p));
    if(s.role==='host'&&s.created){
      if(relayed.length)Promise.allSettled(relayed.map(p=>p.chain)).then(()=>setTimeout(()=>request('DELETE',s.code).catch(()=>{}),2000));
      else request('DELETE',s.code).catch(()=>{});
    }
  }
  function session(role,code,game) { return {role,code,game,relayOnly:(App.netMode&&App.netMode()==='family-online')||!window.RTCPeerConnection,peers:new Map(),handled:new Set(),next:2,locked:false,pending:false,created:false,poll:null,found:new Map(),listing:random(16,'abcdefghijklmnopqrstuvwxyz0123456789')}; }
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
      await request('PUT', s.code+'/info', {transport:KIND,game:s.game,host:id(),group:s.family.hash,ts:Date.now(),relay:true,relayOnly:s.relayOnly});
      s.created=true;
      if (L!==s) {request('DELETE',s.code).catch(()=>{});return;}
      emit(s,{e:'hosting',ip:s.code});
      advertise(s);s.adTimer=setInterval(()=>advertise(s),10000);
      s.poll=setInterval(()=>hostPoll(s),350);hostPoll(s);
    } catch (_) { if(L===s)emit(s,{e:'error',msg:'Could not open the family game. Check internet and try again.'}); }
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
  function join(name){var room=L&&L.found.get(name);if(room){App.WifiDirectNet.joinIp(room);return true;}return false;}
  function send(s,p,msg){if(!p||!p.open)return false;if(p.transport==='relay'){enqueueRelay(s,p,{data:msg});return true;}if(!p.dc||p.dc.readyState!=='open')return false;try{p.dc.send(msg);return true;}catch(_){return false;}}
  App.WifiDirectNet = {
    myIp:()=> L && L.created ? L.code : '',
    host:svc => { stop(); var s=L=session('host','',String(svc).split('~')[1]||'');s.svc=String(svc);host(s); },
    joinIp:code => { stop(); var s=L=session('guest',String(code).toUpperCase(),'');guest(s,s.code); },
    discover,stopDiscover:()=>{if(L)stopDiscovery(L);},join,
    send:msg => {if(!L)return false;var ok=false;L.peers.forEach(p=>{if(send(L,p,msg))ok=true;});return ok;},
    sendTo:(c,msg)=>{if(!L)return false;return send(L,Array.from(L.peers.values()).find(p=>p.c===c),msg);},
    setMaxPeers:n=>{max=n;},
    drop:c=>{if(L){var p=Array.from(L.peers.values()).find(p=>p.c===c);if(p){if(p.open&&p.transport==='relay')enqueueRelay(L,p,{close:true});forget(L,p,'dropped',true);}}},
    lock:()=>{if(L){L.locked=true;clearInterval(L.poll);unpublish(L);stopDiscovery(L);}},
    settle:()=>{if(L){L.locked=true;clearInterval(L.poll);unpublish(L);stopDiscovery(L);}},
    close:stop
  };
})();
