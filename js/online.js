/* Online play over the internet, through the family's Firebase Realtime Database (project "ananya-games").
   It copies what AndroidNet (NetBridge.java) does on the home Wi-Fi, so net.js and every game work the same way:
   host(), joinIp(code), send(), sendTo(), close() ... and events go back through window.__netEvent(json).

   How it works
   - A phone that hosts makes a room with a 6-letter code: rooms/CODE/info = { game, host, ts }.
   - Every phone has a mailbox: rooms/CODE/box/<phone id>. To send, a phone adds a message to the other phone's
     mailbox; each phone listens to its own mailbox (a live stream), handles new messages in order and deletes them.
     So if a phone locks for a moment, its messages wait in the mailbox and arrive when it wakes up.
   - Joining, leaving and being turned away are small control messages in the same mailboxes.
   - Each phone writes a heartbeat (rooms/CODE/alive/<id>) every 10 s; a phone that has been silent for 75 s is
     treated as gone. The host deletes the room when it closes it.
   Only names, colours and moves are stored, and only while a game is open.

   App.netMode() supports native Wi-Fi, browser family Wi-Fi/online, or legacy code-based online. Persistent online aliases resolve to fresh legacy-compatible rooms. App.netLink is what net.js talks to. */
(function () {
  'use strict';
  var DB = window.__TEST_DB || 'https://ananya-games-default-rtdb.asia-southeast1.firebasedatabase.app';
  var CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var S = App.Store;
  var myId = S.get('net.id', '');
  if (!myId) { myId = Math.random().toString(16).slice(2, 10); S.set('net.id', myId); }

  var L = null;   // { code, role: 'host'|'guest', peers: {id: c}, ids: {c: id}, nextC, hostId, es, seen, beat, check, max, locked }
  var maxPeers = 3, generation = 0;

  // Keep all relay events FIFO, including connection events before the first move.
  // Microtasks run before the next paint, without a timer per event.
  function emit(e) {
    var v = generation;
    Promise.resolve().then(function () {
      if (v === generation && window.__netEvent) window.__netEvent(JSON.stringify(e));
    });
  }
  function url(path) { return DB + '/' + path + '.json'; }
  // A string POST uses the browser's default text/plain content type. The body
  // is still JSON. Avoid an OPTIONS round trip on a cold mailbox URL.
  var jsonOnly = false;
  function req(method, path, body) {
    var simple = method === 'POST' && !jsonOnly;
    // Request priority is a hint. Older WebViews ignore it.
    var opts = { method: method, cache:'no-store', priority: method === 'POST' ? 'high' :
      (method === 'PATCH' || method === 'DELETE' || path.indexOf('/alive') >= 0 ? 'low' : 'auto') };
    if (body !== undefined) {
      opts.body = JSON.stringify(body);
      if (!simple) opts.headers = { 'Content-Type': 'application/json' };
    }
    return fetch(url(path), opts).then(function (r) {
      // Retry only an explicit rejection, never an ambiguous network failure.
      if (simple && (r.status === 415 || r.status === 400)) {
        jsonOnly = true;
        return req(method, path, body);
      }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function fail(why) { emit({ e: 'error', msg: why || 'No internet connection' }); }
  function awake(on) { try { if (window.AndroidNet && window.AndroidNet.awake) window.AndroidNet.awake(on); } catch (x) { } }
  function newCode() { var s = ''; for (var i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

  // A permanent browser code is an alias for a fresh, isolated room each time.
  // Prefix 0 cannot collide with the legacy APK's random room alphabet.
  // Conditional Firebase writes ensure different devices never claim the same alias.
  function aliasCode() { return '0'+newCode().slice(0,5); }
  function aliasRead(code) {
    return fetch(url('rooms/'+code+'/alias'), {cache:'no-store',headers:{'X-Firebase-ETag':'true'}}).then(async r=>{
      if(!r.ok||!r.headers.get('ETag'))throw Error('Could not read code reservation');
      return {value:await r.json(),etag:r.headers.get('ETag')};
    });
  }
  function aliasWrite(code,etag,value) {
    return fetch(url('rooms/'+code+'/alias'),{method:'PUT',cache:'no-store',headers:{'Content-Type':'application/json','If-Match':etag},body:JSON.stringify(value)}).then(r=>{
      if(r.status===412)return false;if(!r.ok)throw Error('Could not save code reservation');return true;
    });
  }
  async function reserveAlias(s) {
    var code=S.get('net.onlineCode','');if(!/^0[A-Z0-9]{5}$/.test(code))code=aliasCode();
    for(var i=0;i<10&&L===s;i++){
      var r=await aliasRead(code);if(L!==s)return;
      if(r.value&&r.value.owner!==myId){code=aliasCode();continue;}
      var entry={owner:myId,room:s.code,game:s.game,ts:Date.now()};
      if(await aliasWrite(code,r.etag,entry)){
        s.alias=code;
        if(L!==s){closeAlias(s);return;}
        S.set('net.onlineCode',code);return code;
      }
    }
    if(L===s)throw Error('Could not reserve online code');
  }
  async function closeAlias(s) {
    if(!s.alias)return;
    try{
      var r=await aliasRead(s.alias);
      if(r.value&&r.value.owner===myId&&r.value.room===s.code)
        await aliasWrite(s.alias,r.etag,{owner:myId,room:null,ts:Date.now()});
    }catch(_){}
  }
  async function resolveCode(code) {
    if(!/^0[A-Z0-9]{5}$/.test(code))return {room:code};
    var a=await req('GET','rooms/'+code+'/alias');
    return a&&/^[A-Z0-9]{6}$/.test(a.room||'')&&a.room[0]!=='0' ? {room:a.room,owner:a.owner} : null;
  }

  function post(toId, msg) { if (L) return req('POST', 'rooms/' + L.code + '/box/' + toId, msg).catch(function () { }); }

  // ---- listening to my own mailbox
  function listen() {
    if (!L || typeof EventSource === 'undefined') return;
    var es = new EventSource(url('rooms/' + L.code + '/box/' + myId));
    L.es = es; L.seen = {};
    // Deliver immediately. Only cleanup waits, so a burst of moves costs
    // one PATCH. Capture this room's path even if another game opens.
    var box = 'rooms/' + L.code + '/box/' + myId;
    var pending = Object.create(null), timer;
    function flush() {
      clearTimeout(timer);
      timer = null;
      var batch = pending;
      pending = Object.create(null);
      if (Object.keys(batch).length) req('PATCH', box, batch).catch(function () {});
    }
    L.flush = flush;
    function take(obj) {
      if (!obj) return;
      Object.keys(obj).sort().forEach(function (k) {
        if (!L || L.es !== es || L.seen[k] || !obj[k]) return;
        L.seen[k] = 1;
        pending[k] = null;
        if (!timer) timer = setTimeout(flush, 350);
        handle(obj[k]);
      });
    }
    function onData(ev) {
      var d; try { d = JSON.parse(ev.data); } catch (x) { return; }
      if (!d) return;
      if (d.path === '/') take(d.data);
      else { var k = d.path.replace(/^\//, '').split('/')[0], o = {}; if (d.data) { o[k] = d.data; take(o); } }
    }
    es.addEventListener('put', onData);
    es.addEventListener('patch', onData);
    es.addEventListener('cancel', function () { fail('The online game was closed'); });
    es.onerror = function () { /* EventSource reconnects by itself (for example after the phone wakes up) */ };
  }
  function handle(m) {
    if (!L) return;
    var from = String(m.f || '');
    if (m.ctl === 'join') {
      if (L.role !== 'host') return;
      if (L.locked || Object.keys(L.peers).length >= maxPeers) { post(from, { f: myId, ctl: 'drop' }); return; }
      if (L.peers[from] == null) { var c = L.nextC++; L.peers[from] = c; L.ids[c] = from; }
      emit({ e: 'connected', c: L.peers[from], ip: L.code, incoming: true });
      return;
    }
    if (m.ctl === 'bye' || m.ctl === 'drop') {
      if (L.role === 'host') gone(from, 'peer-left');
      else if (from === L.hostId) { var c0 = 1; stop(true); emit({ e: 'closed', c: c0, reason: m.ctl === 'bye' ? 'peer-left' : 'dropped' }); }
      return;
    }
    if (m.d == null) return;
    var cc = L.role === 'host' ? L.peers[from] : 1;
    if (cc == null) return;
    emit({ e: 'msg', c: cc, data: String(m.d) });
  }
  function gone(id, reason) {
    if (!L || L.peers[id] == null) return;
    var c = L.peers[id]; delete L.peers[id]; delete L.ids[c];
    req('DELETE', 'rooms/' + L.code + '/alive/' + id).catch(function () { });
    emit({ e: 'closed', c: c, reason: reason });
  }

  // ---- heartbeats: notice phones that disappeared without saying goodbye
  function heartbeats() {
    var beat = function () { if (L) req('PUT', 'rooms/' + L.code + '/alive/' + myId, { '.sv': 'timestamp' }).catch(function () { }); };
    beat();
    L.beat = setInterval(beat, 10000);
    L.check = setInterval(function () {
      if (!L) return;
      req('GET', 'rooms/' + L.code + '/alive').then(function (a) {
        if (!L || !a) return;
        var now = 0; Object.keys(a).forEach(function (k) { now = Math.max(now, +a[k] || 0); });
        if (L.role === 'host') Object.keys(L.peers).forEach(function (id) { if (!a[id] || a[id] < now - 75000) gone(id, 'lost'); });
        else if (!a[L.hostId] || a[L.hostId] < now - 75000) { stop(true); emit({ e: 'closed', c: 1, reason: 'lost' }); }
      }).catch(function () { });
    }, 15000);
  }

  function stop(quiet) {
    generation++;
    if (!L) return;
    var o = L; L = null;
    if (o.es) o.es.close();
    if (o.flush) o.flush();
    clearInterval(o.beat); clearInterval(o.check);
    if (!quiet) {
      if (o.role === 'host') {
        closeAlias(o);
        Object.keys(o.peers).forEach(function (id) { req('POST', 'rooms/' + o.code + '/box/' + id, { f: myId, ctl: 'bye' }).catch(function () { }); });
        if(o.created)setTimeout(function () { req('DELETE', 'rooms/' + o.code).catch(function () { }); }, 4000);   // let the goodbyes arrive
      } else {
        req('POST', 'rooms/' + o.code + '/box/' + o.hostId, { f: myId, ctl: 'bye' }).catch(function () { });
        req('DELETE', 'rooms/' + o.code + '/alive/' + myId).catch(function () { });
        req('DELETE', 'rooms/' + o.code + '/box/' + myId).catch(function () { });
      }
    } else if (o.role === 'guest') req('DELETE', 'rooms/' + o.code + '/box/' + myId).catch(function () { });
    awake(false);
  }

  var Online = {
    online: true,
    myIp: function () { return L && L.role === 'host' && L.created ? (L.alias || L.code) : ''; },
    legacyCode: function () {return L&&L.role==='host'&&L.alias ? L.code : '';},
    host: function (svc) {
      stop(false);
      var game = String(svc).split('~')[1] || '';
      var s = L = { code:'',game:game,role:'host',peers:{},ids:{},nextC:2,hostId:myId,locked:false,created:false };
      awake(true);
      (async()=>{
        // Keep the actual transport session compatible with existing APKs.
        for(var i=0;i<8;i++){
          if(L!==s)return;
          s.code=newCode();
          var existing=await req('GET','rooms/'+s.code+'/info');
          if(L!==s)return;
          if(!existing)break;
          if(i===7)throw Error('No free room');
        }
        await req('PUT','rooms/'+s.code+'/info',{game,host:myId,ts:{'.sv':'timestamp'}});
        s.created=true;
        if(L!==s){req('DELETE','rooms/'+s.code).catch(()=>{});return;}
        // Native app remains on its legacy room; new browser clients use a saved alias.
        await reserveAlias(s);
        if(L!==s)return;
        listen();heartbeats();
        emit({e:'hosting',ip:s.alias,legacyCode:s.code});
      })().catch(()=>{if(L===s){stop(false);fail('Could not open an online game. Check the internet and try again.');}});
    },
    discover: function () { }, stopDiscover: function () { },
    join: function () { },
    joinIp: function (code) {
      code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      stop(false);var v=generation;
      (async()=>{
        var resolved=await resolveCode(code);
        if(v!==generation)return;
        if(!resolved){emit({e:'joinfail',why:'nocode'});return;}
        var room=resolved.room,info=await req('GET','rooms/'+room+'/info');
        if(v!==generation)return;
        if(!info||!info.host||info.transport||(resolved.owner&&resolved.owner!==info.host)){emit({e:'joinfail',why:'nocode'});return;}
        if(info.host===myId){emit({e:'joinfail',why:'self'});return;}
        // A crashed/closed host may leave an alias behind. Reject abandoned
        // browser rooms instead of making friends wait for a ghost host.
        if(resolved.owner){
          var last=await req('GET','rooms/'+room+'/alive/'+info.host);
          if(v!==generation)return;
          var latest=typeof last==='number'?last:info.ts;
          if(typeof latest==='number'&&Date.now()-latest>120000){emit({e:'joinfail',why:'nocode'});return;}
        }
        L={code:room,role:'guest',peers:{},ids:{1:info.host},nextC:2,hostId:info.host};
        L.peers[info.host]=1;awake(true);listen();heartbeats();
        var joining=L;
        await post(info.host,{f:myId,ctl:'join'});
        if(L===joining)emit({e:'connected',c:1,ip:code,incoming:false});
      })().catch(()=>{if(v===generation){emit({e:'joinfail',why:'net'});fail('No internet connection');}});
    },
    send: function (msg) {
      if (!L) return false;
      Object.keys(L.peers).forEach(function (id) { post(id, { f: myId, d: msg }); });
      return true;
    },
    sendTo: function (c, msg) { if (!L || !L.ids[c]) return false; post(L.ids[c], { f: myId, d: msg }); return true; },
    setMaxPeers: function (n) { maxPeers = n; },
    drop: function (c) { if (L && L.ids[c]) { var id = L.ids[c]; post(id, { f: myId, ctl: 'drop' }); gone(id, 'dropped'); } },
    lock: function () { if (L) L.locked = true; },
    settle: function () { if (L) L.locked = true; },
    close: function () { stop(false); }
  };
  App.OnlineNet = Online;

  // ---- which way this phone plays with friends
  var hasWifi = !!window.AndroidNet, hasDirect = !!App.WifiDirectNet;
  App.netMode = function () {
    if (hasWifi) return S.get('net.mode', 'wifi') === 'online' ? 'online' : 'wifi';
    if (!hasDirect) return 'online';
    var saved = S.get('net.mode', 'family-online');
    // Migrate the old Online selection to code-free family play. Explicitly
    // selecting Use code stores a distinct preference; the native APK is unchanged.
    return saved === 'direct' ? 'direct' : saved === 'code' ? 'online' : 'family-online';
  };
  App.netCanChoose = hasWifi || hasDirect;
  App.setNetMode = function (m) {
    if (m !== 'online' && !(m === 'wifi' && hasWifi) && !((m === 'direct' || m === 'family-online') && hasDirect)) return;
    if (m !== App.netMode()) { App.netLink.close(); S.set('net.mode', m === 'online' && hasDirect && !hasWifi ? 'code' : m); }
  };
  function cur() { var m = App.netMode(); return (m === 'direct' || m === 'family-online') ? App.WifiDirectNet : m === 'wifi' ? window.AndroidNet : Online; }
  var link = {};
  ['myIp', 'host', 'discover', 'stopDiscover', 'join', 'joinIp', 'send', 'sendTo', 'setMaxPeers', 'drop', 'lock', 'close', 'settle'].forEach(function (k) {
    link[k] = function () { var t = cur(); return t && t[k] ? t[k].apply(t, arguments) : undefined; };
  });
  App.netLink = link;
})();

