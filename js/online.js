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

   App.netMode() is 'wifi' or 'online' (the website is always online). App.netLink is what net.js talks to. */
(function () {
  'use strict';
  var DB = window.__TEST_DB || 'https://ananya-games-default-rtdb.asia-southeast1.firebasedatabase.app';
  var CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var S = App.Store;
  var myId = S.get('net.id', '');
  if (!myId) { myId = Math.random().toString(16).slice(2, 10); S.set('net.id', myId); }

  var L = null;   // { code, role: 'host'|'guest', peers: {id: c}, ids: {c: id}, nextC, hostId, es, seen, beat, check, max, locked }
  var maxPeers = 3;

  // Keep all relay events FIFO, including connection events before the first move.
  // Microtasks run before the next paint, without a timer per event.
  function emit(e) {
    Promise.resolve().then(function () {
      if (window.__netEvent) window.__netEvent(JSON.stringify(e));
    });
  }
  function url(path) { return DB + '/' + path + '.json'; }
  // A string POST uses the browser's default text/plain content type. The body
  // is still JSON. Avoid an OPTIONS round trip on a cold mailbox URL.
  var jsonOnly = false;
  function req(method, path, body) {
    var simple = method === 'POST' && !jsonOnly;
    // Request priority is a hint. Older WebViews ignore it.
    var opts = { method: method, priority: method === 'POST' ? 'high' :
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
    if (!L) return;
    var o = L; L = null;
    if (o.es) o.es.close();
    if (o.flush) o.flush();
    clearInterval(o.beat); clearInterval(o.check);
    if (!quiet) {
      if (o.role === 'host') {
        Object.keys(o.peers).forEach(function (id) { req('POST', 'rooms/' + o.code + '/box/' + id, { f: myId, ctl: 'bye' }).catch(function () { }); });
        setTimeout(function () { req('DELETE', 'rooms/' + o.code).catch(function () { }); }, 4000);   // let the goodbyes arrive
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
    myIp: function () { return L && L.role === 'host' ? L.code : ''; },
    host: function (svc) {
      stop(false);
      var game = String(svc).split('~')[1] || '';
      var code = newCode();
      L = { code: code, role: 'host', peers: {}, ids: {}, nextC: 2, hostId: myId, locked: false };
      awake(true);
      req('PUT', 'rooms/' + code + '/info', { game: game, host: myId, ts: { '.sv': 'timestamp' } }).then(function () {
        if (!L || L.code !== code) return;
        listen(); heartbeats();
        emit({ e: 'hosting', ip: code });
      }).catch(function () { if (L && L.code === code) { L = null; awake(false); } fail('No internet connection'); });
    },
    discover: function () { }, stopDiscover: function () { },
    join: function () { },
    joinIp: function (code) {
      code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      stop(false);
      req('GET', 'rooms/' + code + '/info').then(function (info) {
        if (!info || !info.host || info.transport) { emit({ e: 'joinfail', why: 'nocode' }); return; }
        if (info.host === myId) { emit({ e: 'joinfail', why: 'self' }); return; }
        L = { code: code, role: 'guest', peers: {}, ids: { 1: info.host }, nextC: 2, hostId: info.host };
        L.peers[info.host] = 1;
        awake(true);
        listen(); heartbeats();
        var joining = L;
        post(info.host, { f: myId, ctl: 'join' }).then(function () {
          if (L === joining) emit({ e: 'connected', c: 1, ip: code, incoming: false });
        });
      }).catch(function () { emit({ e: 'joinfail', why: 'net' }); fail('No internet connection'); });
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
    return hasDirect && S.get('net.mode', 'online') === 'direct' ? 'direct' : 'online';
  };
  App.netCanChoose = hasWifi || hasDirect;
  App.setNetMode = function (m) {
    if (m !== 'online' && !(m === 'wifi' && hasWifi) && !(m === 'direct' && hasDirect)) return;
    if (m !== App.netMode()) { App.netLink.close(); S.set('net.mode', m); }
  };
  function cur() { var m = App.netMode(); return m === 'direct' ? App.WifiDirectNet : m === 'wifi' ? window.AndroidNet : Online; }
  var link = {};
  ['myIp', 'host', 'discover', 'stopDiscover', 'join', 'joinIp', 'send', 'sendTo', 'setMaxPeers', 'drop', 'lock', 'close', 'settle'].forEach(function (k) {
    link[k] = function () { var t = cur(); return t && t[k] ? t[k].apply(t, arguments) : undefined; };
  });
  App.netLink = link;
})();

