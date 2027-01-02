/* Two-phone play on the same Wi-Fi. Wraps window.AndroidNet (NetBridge.java) and draws the
   shared "Find my friend" screen used by Sea Battle, Word Tiles and Quiz Duel.

   Both phones announce themselves and look for each other at the same time. The phone with the
   smaller id connects straight away; the other waits a few seconds first, so they don't both dial
   at once. If the router blocks the announcements, a short game code (the end of the phone's Wi-Fi
   address) can be typed in instead. Messages are JSON objects. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;
  var AN = App.netLink;   // the home Wi-Fi (AndroidNet) or online (online.js), whichever this phone has chosen
  function online() { return App.netMode() !== 'wifi'; }
  // Both family modes use the same private, code-free lobby.
  function direct() { return App.netMode() === 'direct' || App.netMode() === 'family-online'; }
  function modeHtml() {
    if (!App.netCanChoose) return '<p class="net-tip">&#x1F30D; Playing online: your friends can be anywhere, on the app or the website.</p>';
    var m = App.netMode();
    if (App.WifiDirectNet && !window.AndroidNet) {
      return '<div class="net-mode"><button class="seg net-mode-b' + (m === 'direct' ? ' on' : '') + '" data-m="direct">&#x1F4F6; Same Wi-Fi</button>' +
        '<button class="seg net-mode-b' + (m === 'family-online' ? ' on' : '') + '" data-m="family-online">&#x1F30D; Online</button>' +
        '<button class="seg net-mode-b' + (m === 'online' ? ' on' : '') + '" data-m="online">Use code</button></div>' +
        (direct() ? '<p class="net-tip">' + (m === 'direct' ? 'Find family games automatically. Direct Wi-Fi is preferred; if blocked, the private family internet relay connects you without a code.' : 'Play with your family from anywhere. Internet required; no game code.') + '</p><button class="seg net-family">' + (App.FamilyWifi.ready() ? 'Family settings · Invite family' : 'Set up family') + '</button>' : '<p class="net-tip">Use a game code for unpaired guests or the older Android app.</p>');
    }
    return '<div class="net-mode"><button class="seg net-mode-b' + (m === 'wifi' ? ' on' : '') + '" data-m="wifi">&#x1F4F6; Same Wi-Fi</button>' +
      '<button class="seg net-mode-b' + (m === 'online' ? ' on' : '') + '" data-m="online">&#x1F30D; Online</button></div>';
  }
  App.netModeHtml = modeHtml;
  App.ensureFamilyWifi = function (render) {
    if (!direct() || App.FamilyWifi.ready()) return true;
    App.FamilyWifi.manage(render);return false;
  };
  App.legacyOnlineCode = function () {
    var code = App.OnlineNet && App.OnlineNet.legacyCode && App.OnlineNet.legacyCode();
    return code ? '<details class="net-code"><summary>Playing with the older Android app?</summary><p>Temporary compatibility code: <b>' + esc(code) + '</b></p></details>' : '';
  };
  var me = { id: S.get('net.id', ''), name: App.playerNames()[0] || 'Player' };
  if (!me.id) { me.id = Math.random().toString(16).slice(2, 10); S.set('net.id', me.id); }

  var cur = null;   // { game, title, el, h, state: idle|search|link|paired, peer, found, ip, timers, note }

  function clearTimers() { if (cur) { cur.timers.forEach(clearTimeout); cur.timers = []; } }
  function later(fn, ms) { if (cur) cur.timers.push(setTimeout(fn, ms)); }
  function svcName(game) { return me.name.replace(/[~\s]+/g, ' ').trim().slice(0, 20) + '~' + game + '~' + me.id; }
  function parseSvc(n) {
    var p = String(n).split('~');
    return p.length < 3 ? null : { name: p[0], game: p[1], id: p[2].slice(0, 8), svc: n };
  }

  window.__netEvent = function (json) {
    var e; try { e = JSON.parse(json); } catch (x) { return; }
    if (App.Net.roomEvent && App.Net.roomEvent(e)) return;   // a game room (up to 4 phones) is open
    if (!cur) return;
    switch (e.e) {
      case 'hosting': cur.ip = e.ip || cur.ip; render(); break;
      case 'found': {
        var f = parseSvc(e.name);
        if (!f || f.game !== cur.game || f.id === me.id) return;
        cur.found[f.id] = f; render();
        if (cur.state === 'search') {
          if (direct()) { if(me.id<f.id&&!cur.joining){cur.joining=true;AN.join(f.svc);} }
          else if (me.id < f.id) AN.join(f.svc);
          else later(function () { if (cur && cur.state === 'search' && cur.found[f.id]) AN.join(f.svc); }, 4500);
        }
        break;
      }
      case 'lost': { var g = parseSvc(e.name); if (g && cur.found[g.id]) { delete cur.found[g.id]; render(); } break; }
      case 'progress': if(cur.state==='search'){cur.note=esc(e.msg||'Connecting…');render();} break;
      case 'connected':
        if(e.transport==='relay')cur.note='Connected via the private family internet relay.';
        else if(e.transport==='direct')cur.note='Connected directly over Wi-Fi.';
        if (cur.state === 'paired') return;
        cur.state = 'link'; clearTimers(); render();
        send({ t: 'hello', v: 1, game: cur.game, id: me.id, name: me.name });
        later(function () { if (cur && cur.state === 'link') { AN.close(); retry('That phone didn\'t answer. Trying again…'); } }, 7000);
        break;
      case 'msg': {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.t === 'hello') {
          if (m.game !== cur.game) {
            send({ t: 'bye', why: 'game' }); AN.close();
            retry(esc(m.name || 'Your friend') + ' opened a different game. Ask them to open <b>' + esc(cur.title) + '</b>.');
            return;
          }
          if (cur.state === 'paired') return;
          cur.state = 'paired'; clearTimers();
          cur.peer = { id: String(m.id), name: String(m.name || 'Friend').slice(0, 20) };
          AN.settle();
          var fr = S.get('net.friends', {}); fr[cur.peer.id] = cur.peer.name; S.set('net.friends', fr);
          App.vibrate(40);
          cur.h.onPeer(cur.peer);
        } else if (m.t === 'bye') {
          if (cur.state === 'paired') { var p = cur.peer; cur.state = 'idle'; AN.close(); cur.h.onClosed('left', p); }
        } else if (cur.state === 'paired') {
          cur.h.onMessage(m);
        }
        break;
      }
      case 'joinfail':
        if (cur.state === 'search') {
          cur.note = online() ? (e.why === 'self' ? 'That\'s this phone\'s own code!' : e.why === 'nocode' ? (direct() ? 'That family game is no longer open. Looking again…' : 'No game is open with that code. Check that your friend has started the game.') : e.why === 'relay' ? 'Could not connect to the family relay. Check internet and try again.' : e.why === 'direct' ? 'Could not connect. Update both devices and check internet.' : 'Couldn\'t reach the internet.') : 'Couldn\'t reach that phone yet — still looking…';
          if (online() && e.why !== 'self') search(cur.note); else render();
        }
        break;
      case 'closed':
        if (cur.state === 'paired') { var pp = cur.peer; cur.state = 'idle'; AN.close(); cur.h.onClosed(e.reason, pp); }
        else if (cur.state === 'link') retry('Lost the connection. Trying again…');
        break;
      case 'error':
        if (cur.state === 'search') { cur.note = (online() ? 'Connection problem: ' : 'Wi-Fi problem: ') + esc(e.msg || ''); render(); }
        break;
    }
  };

  function send(obj) { return AN ? AN.send(JSON.stringify(obj)) : false; }

  function search(keepNote) {
    clearTimers();
    cur.state = 'search'; cur.found = {}; cur.peer = null;cur.joining=false;
    if (keepNote) cur.note = keepNote;
    AN.close();
    cur.ip = AN.myIp() || '';
    if (AN.setMaxPeers) AN.setMaxPeers(1);
    AN.host(svcName(cur.game));
    if(direct())AN.discover(cur.game);else AN.discover();
    render();
  }
  function retry(note) { if (!cur) return; cur.note = note; search(); }

  function codeOf(ip) { var p = String(ip).split('.'); return p.length === 4 ? p[3] : String(ip || ''); }
  function joinCode(code) {
    code = String(code).trim();
    if (online()) {
      code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 6) { cur.note = 'Type the 6-letter code your friend\'s screen shows.'; render(); return; }
      if (code === cur.ip) { cur.note = 'That\'s this phone\'s own code!'; render(); return; }
      cur.note = 'Connecting to ' + esc(code) + '…'; render();
      AN.joinIp(code); return;
    }
    var ip = code;
    if (/^\d{1,3}$/.test(code)) {
      var mine = String(cur.ip || AN.myIp() || '').split('.');
      if (mine.length !== 4) { cur.note = 'This phone isn\'t on Wi-Fi.'; render(); return; }
      ip = mine.slice(0, 3).join('.') + '.' + code;
    } else if (!/^\d+\.\d+\.\d+\.\d+$/.test(code)) { cur.note = 'Type the number your friend\'s phone shows.'; render(); return; }
    if (codeOf(ip) === codeOf(cur.ip) && ip === cur.ip) { cur.note = 'That\'s this phone\'s own code!'; render(); return; }
    cur.note = 'Connecting to code ' + esc(code) + '…'; render();
    AN.joinIp(ip);
  }

  // ---------- the "Find my friend" screen ----------
  function render() {
    if (!cur || cur.state === 'paired') return;
    var el = cur.el, h = '<div class="q-card net-card">';
    if (cur.state === 'idle') {
      h += '<div class="big-emoji">&#x1F4F1;&#x1F91D;&#x1F4F1;</div><h2>' + esc(cur.title) + '</h2>' +
        '<p class="q-intro">' + cur.intro + '</p>' +
        '<p class="ag-playing-as">Playing as <b>' + esc(App.playerNames()[0] || 'Player') + '</b></p>' +
        modeHtml() +
        '<div class="btn-row"><button class="btn net-go">&#x1F50D; Find my friend</button></div>' +
        (online() && !direct() ? '<p class="net-tip">Your online host code is remembered on this device, or you can join using your friend\'s code.</p>' : '<p class="net-tip">Both phones should open ' + esc(cur.title) + (App.netMode() === 'family-online' ? ' and choose Online.' : ' on the same Wi-Fi.') + '</p>');
    } else if (online() && !direct()) {
      h += '<div class="net-radar"><i></i><i></i><span>&#x1F30D;</span></div>' +
        (cur.state === 'link' ? '<h2>Connecting…</h2>' :
          '<h2>Playing online</h2><p class="q-intro">Your saved online code is</p><div class="net-bigcode">' + esc(cur.ip || '…') + '</div>' +
          '<p class="q-intro">Send it to your friend: they open <b>' + esc(cur.title) + '</b>, choose <b>' + (App.WifiDirectNet && !window.AndroidNet ? 'Use code' : 'Online') + '</b> and type it in. Or type your friend\'s code:</p>' +
          '<div class="net-coderow"><input class="net-codein" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABC234"><button class="btn net-codego">Join</button></div>' + App.legacyOnlineCode()) +
        (cur.note ? '<p class="net-note">' + cur.note + '</p>' : '') +
        '<div class="btn-row"><button class="btn alt net-cancel">Cancel</button></div>';
    } else {
      var names = Object.keys(cur.found).map(function (k) { return cur.found[k]; });
      h += '<div class="net-radar"><i></i><i></i><span>&#x1F4F1;</span></div>' +
        (cur.state === 'link' ? '<h2>Connecting…</h2>' :
          '<h2>Looking for your friend…</h2><p class="q-intro">Ask them to open <b>' + esc(cur.title) + '</b> and tap <b>Find my friend</b> too.</p>') +
        (names.length ? '<div class="net-found">' + names.map(function (f) {
          if(direct())return '<p>Found '+esc(f.name)+' · connecting automatically…</p>';
          return '<button class="seg net-join" data-svc="' + esc(f.svc) + '">Play with ' + esc(f.name) + '</button>'; }).join('') + '</div>' : '') +
        (cur.note ? '<p class="net-note">' + cur.note + '</p>' : '') +
        (direct()?'':'<details class="net-code"><summary>Can\'t find each other?</summary>' +
        '<p>Your game code is <b class="net-mycode">' + esc(codeOf(cur.ip) || '?') + '</b>. Or type your friend\'s code:</p>' +
        '<div class="net-coderow"><input class="net-codein" inputmode="numeric" maxlength="15" placeholder="Code"><button class="btn net-codego">Join</button></div></details>') +
        '<div class="btn-row"><button class="btn alt net-cancel">Cancel</button></div>';
    }
    var open = el.querySelector('details.net-code') && el.querySelector('details.net-code').open;
    var typed = el.querySelector('.net-codein') ? el.querySelector('.net-codein').value : '';
    el.innerHTML = h + '</div>';
    if (open && el.querySelector('details.net-code')) el.querySelector('details.net-code').open = true;
    if (typed && el.querySelector('.net-codein')) el.querySelector('.net-codein').value = typed;
  }

  function onClick(e) {
    if (!cur || cur.state === 'paired') return;
    var b = e.target.closest('button'); if (!b) return;
    if(b.classList.contains('net-family')){App.FamilyWifi.manage(render);return;}
    if (b.classList.contains('net-mode-b')) { App.setNetMode(b.getAttribute('data-m')); cur.note = ''; render(); return; }
    if (b.classList.contains('net-go')) {
      if(!App.ensureFamilyWifi(render))return;
      me.name = App.playerNames()[0] || 'Player'; cur.note = '';
      search();
    } else if (b.classList.contains('net-cancel')) {
      clearTimers(); AN.close(); cur.state = 'idle'; cur.note = ''; render();
    } else if (b.classList.contains('net-join')) {
      cur.note = ''; AN.join(b.getAttribute('data-svc'));
    } else if (b.classList.contains('net-codego')) {
      joinCode(cur.el.querySelector('.net-codein').value);
    }
  }

  App.Net = {
    available: true,
    me: me,
    /* Show the Find-my-friend screen in el. h = { onPeer(peer), onMessage(msg), onClosed(reason, peer) } */
    lobby: function (el, game, title, intro, h, autostart) {
      if (App.Net.leaveRoom) App.Net.leaveRoom();
      if (cur && cur.el !== el) App.Net.leave();
      if (!cur) {
        cur = { game: game, title: title, intro: intro, el: el, h: h, state: 'idle', peer: null, found: {}, ip: '', timers: [], note: '' };
        el.addEventListener('click', onClick);
      } else { cur.h = h; if (cur.state === 'paired' && AN) AN.close(); }
      if (autostart && AN && App.playerNames()[0] && !online()) { cur.note = ''; search(); } else { cur.state = 'idle'; render(); }
    },
    send: send,
    peer: function () { return cur && cur.state === 'paired' ? cur.peer : null; },
    /* The phone with the smaller id leads when a game needs one phone to decide something. */
    leader: function () { return !!(cur && cur.peer && me.id < cur.peer.id); },
    leave: function () {
      if (!cur) return;
      clearTimers();
      if (cur.state === 'paired') send({ t: 'bye' });
      if (AN) AN.close();
      cur.el.removeEventListener('click', onClick);
      cur = null;
    }
  };
})();


/* Game rooms: 2 to 4 phones on the same Wi-Fi (Word Tiles, Quiz Duel party, Boggle).
   One phone taps "Start a game" and hosts; the others tap "Join a game" and pick it. Everyone talks
   to the host, and the host passes each message on to the others, so every phone hears everything.
   The host taps Start when everyone is in.

   App.Net.room(el, game, title, intro, h, opts)
     opts = { max: 3 }   most players, counting the host
     h.onStart(players)            the game begins; players = [{id, name}] in join order, host first
     h.onMessage(msg, fromId)      a game message from another phone
     h.onLeft(player)              someone left during the game (the game goes on if 2+ remain)
     h.onClosed(why)               this phone is no longer in the room (host left, connection lost)
   App.Net.send(obj) sends to everyone else; App.Net.sendTo(id, obj) to one phone (host only).
   App.Net.isHost(), App.Net.players(). */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc, AN = App.netLink, me = App.Net.me;
  function online() { return App.netMode() !== 'wifi'; }
  // Both family modes use the same private, code-free lobby.
  function direct() { return App.netMode() === 'direct' || App.netMode() === 'family-online'; }
  var R = null;  // { el, game, title, intro, h, max, mode: idle|host|join|room|play, players:[{id,name,c}], hostId, found:{}, ip, note, conn, timers }

  function svc(game) { return me.name.replace(/[~\s]+/g, ' ').trim().slice(0, 20) + '~' + game + '~' + me.id; }
  function parse(n) { var p = String(n).split('~'); return p.length < 3 ? null : { name: p[0], game: p[1], id: p[2].slice(0, 8), svc: n }; }
  function raw(obj) { return AN ? AN.send(JSON.stringify(obj)) : false; }
  function rawTo(c, obj) { return AN && AN.sendTo ? AN.sendTo(c, JSON.stringify(obj)) : false; }
  function roster() { return R.players.map(function (p) { return { id: p.id, name: p.name }; }); }
  function codeOf(ip) { var p = String(ip).split('.'); return p.length === 4 ? p[3] : String(ip || ''); }
  function clearT() { if (R) { R.timers.forEach(clearTimeout); R.timers = []; } }

  function hostRoom() {
    clearT();
    AN.close();
    R.mode = 'host'; R.hostId = me.id; R.note = ''; R.relayPeers = new Set();
    R.players = [{ id: me.id, name: me.name, c: 0 }];
    R.ip = AN.myIp() || '';
    AN.setMaxPeers(R.max - 1);
    AN.host(svc(R.game + '-room'));
    render();
  }
  function joinRooms(note) {
    clearT();
    AN.close();
    R.mode = 'join'; R.found = {}; R.note = note || ''; R.players = []; R.hostId = null; R.conn = null; R.joining = false; R.relayPeers = new Set();
    R.ip = AN.myIp() || '';
    AN.setMaxPeers(1);
    if(direct())AN.discover(R.game+'-room');else AN.discover();
    render();
  }
  function startGame() {
    if (R.mode !== 'host' || R.players.length < 2) return;
    R.mode = 'play';
    if (AN.lock) AN.lock(); else AN.settle();
    raw({ t: 'n:start', players: roster() });
    R.h.onStart(roster());
  }

  function handle(e) {
    switch (e.e) {
      case 'hosting': if (R.mode === 'host') { R.ip = e.ip || R.ip; render(); } return;
      case 'found': {
        var f = parse(e.name);
        if (!f || f.game !== R.game + '-room' || f.id === me.id) return;
        R.found[f.id] = f; render(); return;
      }
      case 'lost': { var g = parse(e.name); if (g && R.found[g.id]) { delete R.found[g.id]; render(); } return; }
      case 'progress': if(R.mode==='join'){R.note=esc(e.msg||'Connecting…');render();} return;
      case 'connected':
        if(e.transport==='relay'){R.relayPeers.add(e.c);if(R.mode==='host')render();}
        if (R.mode === 'join') {
          R.conn = e.c; R.note = e.transport==='relay'?'Connected through the private family internet relay. Saying hello&hellip;':'Saying hello&hellip;'; render();
          raw({ t: 'n:hello', game: R.game, id: me.id, name: me.name });
          R.timers.push(setTimeout(function () { if (R && R.mode === 'join' && R.conn === e.c) { joinRooms('That phone didn\'t answer. Try joining again.'); } }, 7000));
        }
        // the host waits for the newcomer's hello
        return;
      case 'joinfail':
        if (R.mode === 'join') { if(direct())joinRooms(); R.note = online() ? (e.why === 'self' ? 'That\'s your own game\'s code!' : e.why === 'nocode' ? (direct() ? 'That family game is no longer open. Looking again…' : 'No game is open with that code. Check that your friend has started the game.') : e.why === 'relay' ? 'Could not connect to the family relay. Check internet and try again.' : e.why === 'direct' ? 'Could not connect. Update both devices and check internet.' : 'Couldn\'t reach the internet. Try again?') : 'Couldn\'t reach that phone. Try again?'; render(); }
        return;
      case 'msg': {
        var m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (R.mode === 'host' || (R.mode === 'play' && R.hostId === me.id)) return hostMsg(e.c, m);
        return guestMsg(m);
      }
      case 'closed':
        R.relayPeers.delete(e.c);
        if (R.hostId === me.id) {
          var gone = null;
          R.players = R.players.filter(function (p) { if (p.c === e.c && p.id !== me.id) { gone = p; return false; } return true; });
          if (!gone) return;
          raw({ t: 'n:left', id: gone.id, players: roster() });
          if (R.mode === 'play') { R.h.onLeft(gone); if (R.players.length < 2) end('alone'); }
          else render();
        } else if (R.mode === 'room' || R.mode === 'play') {
          end(e.reason === 'peer-left' ? 'host-left' : 'lost');
        } else if (R.mode === 'join') { joinRooms('That game closed.'); }
        return;
      case 'error':
        R.note = (online() ? 'Connection problem: ' : 'Wi-Fi problem: ') + esc(e.msg || ''); render(); return;
    }
  }

  function hostMsg(c, m) {
    if (m.t === 'n:hello') {
      if (m.game !== R.game || R.mode !== 'host' || R.players.length >= R.max) {
        rawTo(c, { t: 'n:full' }); setTimeout(function () { if (AN.drop) AN.drop(c); }, 300); return;
      }
      R.players = R.players.filter(function (p) { return p.id !== String(m.id); });
      R.players.push({ id: String(m.id).slice(0, 8), name: String(m.name || 'Friend').slice(0, 20), c: c });
      App.vibrate(40);
      raw({ t: 'n:roster', host: me.id, players: roster() });
      render();
      return;
    }
    if (m.t === 'n:bye') return;  // the 'closed' event follows
    var from = null; R.players.forEach(function (p) { if (p.c === c && p.id !== me.id) from = p; });
    if (!from || R.mode !== 'play') return;
    m._f = from.id;
    // Only the host applies these actions. Other players receive the resulting
    // board, never needing the original command ahead of the confirmed state.
    var hostAction = m.t === 'tg-sync' || (online() && (m.t === 'tg-act' ||
      (R.game === 'wordtiles' && m.t === 'move')));
    if (!hostAction) {
      R.players.forEach(function (p) {
        if (p.id !== me.id && p.c !== c && (!m._to || p.id === m._to || !online())) rawTo(p.c, m);
      });
    }
    if (m._to && m._to !== me.id) return;
    R.h.onMessage(m, from.id);
  }

  function guestMsg(m) {
    if (m.t === 'n:full') { joinRooms('That game is full or has already started.'); return; }
    if (m.t === 'n:roster') {
      clearT();
      if (R.mode === 'join') { R.mode = 'room'; AN.stopDiscover(); App.vibrate(40); }
      R.hostId = String(m.host); R.players = m.players || []; render(); return;
    }
    if (m.t === 'n:start') { R.mode = 'play'; R.players = m.players || R.players; R.h.onStart(R.players.slice()); return; }
    if (m.t === 'n:left') {
      var gone = null; R.players.forEach(function (p) { if (p.id === m.id) gone = p; });
      R.players = m.players || R.players;
      if (R.mode === 'play' && gone) R.h.onLeft(gone); else render();
      return;
    }
    if (R.mode !== 'play') return;
    if (m._to && m._to !== me.id) return;
    R.h.onMessage(m, m._f || R.hostId);
  }

  function end(why) {
    if (!R) return;
    clearT();
    var h = R.h;
    AN.close();
    R.mode = 'idle'; R.players = []; R.hostId = null; R.conn = null;
    h.onClosed(why);
  }

  // ---------- screens ----------
  function render() {
    if (!R || R.mode === 'play') return;
    var el = R.el, h = '<div class="q-card net-card">';
    var list = function () {
      return '<div class="rm-players">' + R.players.map(function (p, i) {
        return '<span class="rm-p' + (p.id === me.id ? ' me' : '') + '">' + (i === 0 ? '&#x1F451; ' : '') + esc(p.name) + (p.id === me.id ? ' (you)' : '') + '</span>';
      }).join('') + '</div>';
    };
    if (R.mode === 'idle') {
      h += '<div class="big-emoji">&#x1F4F1;&#x1F91D;&#x1F4F1;</div><h2>' + esc(R.title) + '</h2><p class="q-intro">' + R.intro + '</p>' +
        '<p class="ag-playing-as">Playing as <b>' + esc(App.playerNames()[0] || 'Player') + '</b></p>' +
        App.netModeHtml() +
        '<div class="btn-row"><button class="btn rm-host">&#x1F3E0; Start a game</button><button class="btn alt rm-join">&#x1F50D; Join a game</button></div>' +
        '<p class="net-tip">One phone starts the game, the others join it. Up to ' + R.max + ' players' + (App.netMode() === 'family-online' ? ', from anywhere.' : online() && !direct() ? ', anywhere: on the app or the website.' : ', all on the same Wi-Fi.') + '</p>';
    } else if (R.mode === 'host') {
      var n = R.players.length;
      h += '<div class="net-radar"><i></i><i></i><span>&#x1F3E0;</span></div><h2>Your game is open!</h2>' +
        (online() && !direct() ? '<p class="q-intro">Your saved online code is</p><div class="net-bigcode">' + esc(R.ip || '…') + '</div><p class="q-intro">Send it to your friends: they open <b>' + esc(R.title) + '</b>' + (App.netCanChoose ? ', choose <b>' + (App.WifiDirectNet && !window.AndroidNet ? 'Use code' : 'Online') + '</b>' : '') + ', tap <b>Join a game</b> and type it in.</p>' + App.legacyOnlineCode()
          : '<p class="q-intro">Ask your friends to open <b>' + esc(R.title) + '</b> and tap <b>Join a game</b>.</p>') + list() +
        (R.relayPeers.size ? '<p class="net-tip">Connected using the private family internet relay for one or more players. Keep internet on.</p>' : direct()&&n>1 ? '<p class="net-tip">Connected directly over Wi-Fi.</p>' : '') +
        '<div class="btn-row"><button class="btn rm-start"' + (n < 2 ? ' disabled' : '') + '>&#x25B6; Start with ' + n + ' player' + (n > 1 ? 's' : '') + '</button>' +
        '<button class="btn alt rm-cancel">Cancel</button></div>' +
        (n < R.max ? '<p class="net-tip">Room for ' + (R.max - n) + ' more.' + (online() ? '' : ' Your game code is <b>' + esc(codeOf(R.ip) || '?') + '</b>.') + '</p>' : '<p class="net-tip">The game is full.</p>');
    } else if (R.mode === 'join' && online() && !direct()) {
      h += '<div class="big-emoji">' + (direct() ? '&#x1F4F6;' : '&#x1F30D;') + '</div><h2>' + (direct() ? 'Join a Wi-Fi game' : 'Join an online game') + '</h2>' +
        '<p class="q-intro">Type the 6-letter code from the phone that started the game:</p>' +
        '<div class="net-coderow"><input class="net-codein" maxlength="6" autocapitalize="characters" autocomplete="off" placeholder="ABC234"><button class="btn rm-codego">Join</button></div>' +
        (R.note ? '<p class="net-note">' + R.note + '</p>' : '') +
        '<div class="btn-row"><button class="btn alt rm-cancel">Cancel</button></div>';
    } else if (R.mode === 'join') {
      var rooms = Object.keys(R.found).map(function (k) { return R.found[k]; });
      h += '<div class="net-radar"><i></i><i></i><span>&#x1F4F1;</span></div><h2>' + (R.joining?'Joining game&hellip;':'Looking for games&hellip;') + '</h2>' +
        '<p class="q-intro">Ask one friend to open <b>' + esc(R.title) + '</b> and tap <b>Start a game</b>.</p>' +
        (rooms.length && !R.joining ? '<div class="net-found">' + rooms.map(function (f) {
          return '<button class="seg rm-pick" data-svc="' + esc(f.svc) + '">Join ' + esc(f.name) + '\'s game</button>'; }).join('') + '</div>' : '') +
        (R.note ? '<p class="net-note">' + R.note + '</p>' : '') +
        (direct()?'':'<details class="net-code"><summary>Can\'t see the game?</summary><p>Type the game code shown on the phone that started it:</p>' +
        '<div class="net-coderow"><input class="net-codein" inputmode="numeric" maxlength="15" placeholder="Code"><button class="btn rm-codego">Join</button></div></details>') +
        '<div class="btn-row"><button class="btn alt rm-cancel">Cancel</button></div>';
    } else if (R.mode === 'room') {
      var host = R.players[0];
      h += '<div class="big-emoji">&#x1F389;</div><h2>You\'re in!</h2>' + list() +
        (R.relayPeers.size ? '<p class="net-tip">Connected through the private family internet relay. Keep internet on.</p>' : direct() ? '<p class="net-tip">Connected directly over Wi-Fi.</p>' : '') +
        '<p class="q-intro">Waiting for <b>' + esc(host ? host.name : 'the host') + '</b> to start the game&hellip;</p>' +
        '<div class="btn-row"><button class="btn alt rm-cancel">Leave</button></div>';
    }
    var det = el.querySelector('details.net-code'), open = det && det.open, typed = el.querySelector('.net-codein') ? el.querySelector('.net-codein').value : '';
    el.innerHTML = h + '</div>';
    if (open && el.querySelector('details.net-code')) el.querySelector('details.net-code').open = true;
    if (typed && el.querySelector('.net-codein')) el.querySelector('.net-codein').value = typed;
  }

  function onClick(e) {
    if (!R || R.mode === 'play') return;
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if(b.classList.contains('net-family')){App.FamilyWifi.manage(render);return;}
    if (b.classList.contains('net-mode-b')) { App.setNetMode(b.getAttribute('data-m')); R.note = ''; return render(); }
    if (b.classList.contains('rm-host') || b.classList.contains('rm-join')) {
      if(!App.ensureFamilyWifi(render))return;
      me.name = App.playerNames()[0] || 'Player';
      return b.classList.contains('rm-host') ? hostRoom() : joinRooms();
    }
    if (b.classList.contains('rm-start')) return startGame();
    if (b.classList.contains('rm-cancel')) {
      if (R.mode === 'room') raw({ t: 'n:bye' });
      clearT(); AN.close(); R.mode = 'idle'; R.players = []; R.note = ''; return render();
    }
    if (b.classList.contains('rm-pick')) {
      if(direct()){if(R.joining)return;R.joining=true;R.note=App.netMode()==='family-online'?'Connecting online&hellip;':'Connecting directly over Wi-Fi&hellip;';render();if(AN.join(b.getAttribute('data-svc'))===false)joinRooms('That family game is no longer open. Looking again…');}
      else{R.note='Joining&hellip;';render();AN.join(b.getAttribute('data-svc'));}return;
    }
    if (b.classList.contains('rm-codego')) {
      var code = R.el.querySelector('.net-codein').value.trim(), ip = code;
      if (online()) {
        code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code.length !== 6) { R.note = 'Type the 6-letter code the other screen shows.'; return render(); }
        R.note = 'Joining ' + esc(code) + '&hellip;'; render();
        AN.joinIp(code); return;
      }
      if (/^\d{1,3}$/.test(code)) {
        var mine = String(R.ip || AN.myIp() || '').split('.');
        if (mine.length !== 4) { R.note = 'This phone isn\'t on Wi-Fi.'; return render(); }
        ip = mine.slice(0, 3).join('.') + '.' + code;
      } else if (!/^\d+\.\d+\.\d+\.\d+$/.test(code)) { R.note = 'Type the number the other phone shows.'; return render(); }
      R.note = 'Connecting to code ' + esc(code) + '&hellip;'; render();
      AN.joinIp(ip);
    }
  }

  App.Net.room = function (el, game, title, intro, h, opts) {
    App.Net.leave();
    App.Net.leaveRoom();
    R = { el: el, game: game, title: title, intro: intro, h: h, max: (opts && opts.max) || 3, mode: 'idle', players: [], hostId: null, found: {}, ip: '', note: '', conn: null, timers: [],joining:false,relayPeers:new Set() };
    el.addEventListener('click', onClick);
    render();
  };
  App.Net.roomEvent = function (e) { if (!R) return false; handle(e); return true; };
  App.Net.leaveRoom = function () {
    if (!R) return;
    clearT();
    if (R.mode === 'room' || (R.mode === 'play' && R.hostId !== me.id)) raw({ t: 'n:bye' });
    if (AN) AN.close();
    R.el.removeEventListener('click', onClick);
    R = null;
  };
  App.Net.inRoom = function () { return !!(R && R.mode === 'play'); };
  App.Net.isHost = function () { return !!(R && R.hostId === me.id); };
  App.Net.players = function () { return R ? roster() : []; };
  var send1 = App.Net.send;
  App.Net.send = function (obj) {
    if (!R) return send1(obj);
    if (R.mode !== 'play') return false;
    if (R.hostId === me.id) { obj._f = me.id; return raw(obj); }
    return raw(obj);   // the host passes it on
  };
  /* To one player. The host sends straight to them; a guest's message goes through the host. */
  App.Net.sendTo = function (id, obj) {
    if (!R || R.mode !== 'play') return false;
    obj._to = id;
    if (R.hostId === me.id) {
      obj._f = me.id;
      var p = null; R.players.forEach(function (x) { if (x.id === id) p = x; });
      return p ? rawTo(p.c, obj) : false;
    }
    return raw(obj);
  };
})();



