/* Sea Battle: two phones on the same Wi-Fi. Each player hides 5 ships on their own phone, then you
   take turns firing at each other's sea. Each phone only ever knows its own fleet: it answers
   "hit" or "miss" for shots at it, so nobody can peek. First to sink the whole fleet wins. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc, N = 10;
  var SHIPS = [
    { id: 'c', name: 'Carrier', len: 5 }, { id: 'b', name: 'Battleship', len: 4 }, { id: 'r', name: 'Cruiser', len: 3 },
    { id: 's', name: 'Submarine', len: 3 }, { id: 'd', name: 'Destroyer', len: 2 }
  ];
  var body = document.getElementById('sb-body'), tag = document.getElementById('sb-tag');
  var g = null;         // the current game (see fresh())
  var peer = null;      // { id, name } once connected
  var lastFirst = null; // who started the last game, so starts alternate
  var series = { me: 0, them: 0 };

  function grid(v) { var a = []; for (var y = 0; y < N; y++) { a.push([]); for (var x = 0; x < N; x++) a[y].push(v); } return a; }
  function cells(sh) { var c = []; for (var i = 0; i < sh.len; i++) c.push(sh.dir === 'h' ? [sh.x + i, sh.y] : [sh.x, sh.y + i]); return c; }
  function fits(sh, fleet, spaced) {
    var cs = cells(sh);
    for (var i = 0; i < cs.length; i++) if (cs[i][0] >= N || cs[i][1] >= N) return false;
    for (var j = 0; j < fleet.length; j++) {
      var o = fleet[j]; if (o.id === sh.id || o.x < 0) continue;
      var oc = cells(o);
      for (var a = 0; a < cs.length; a++) for (var b = 0; b < oc.length; b++) {
        var dx = Math.abs(cs[a][0] - oc[b][0]), dy = Math.abs(cs[a][1] - oc[b][1]);
        if (spaced ? (dx <= 1 && dy <= 1) : (dx === 0 && dy === 0)) return false;
      }
    }
    return true;
  }
  function shuffleFleet() {
    for (var attempt = 0; attempt < 50; attempt++) {
      var fleet = SHIPS.map(function (s) { return { id: s.id, name: s.name, len: s.len, x: -1, y: -1, dir: 'h', hits: 0 }; });
      var ok = fleet.every(function (sh) {
        for (var t = 0; t < 300; t++) {
          sh.dir = Math.random() < 0.5 ? 'h' : 'v';
          sh.x = Math.floor(Math.random() * N); sh.y = Math.floor(Math.random() * N);
          if (fits(sh, fleet, true)) return true;
        }
        sh.x = -1; return false;
      });
      if (ok) return fleet;
    }
    return fleet;
  }
  function shipAt(fleet, x, y) {
    for (var i = 0; i < fleet.length; i++) {
      if (fleet[i].x < 0) continue;
      var cs = cells(fleet[i]);
      for (var j = 0; j < cs.length; j++) if (cs[j][0] === x && cs[j][1] === y) return fleet[i];
    }
    return null;
  }

  function fresh() {
    return {
      phase: 'place',            // place | wait | battle | over
      fleet: SHIPS.map(function (s) { return { id: s.id, name: s.name, len: s.len, x: -1, y: -1, dir: 'h', hits: 0 }; }),
      sel: 'c', dir: 'h',
      incoming: grid(null),      // their shots at my sea: 'hit' | 'miss'
      view: grid(null),          // my shots at their sea: 'hit' | 'miss' | 'sunk'
      theirSunk: [], mySunk: [],
      meReady: false, peerReady: false,
      turn: null, busy: false,   // turn: my id or peer id; busy: waiting for the answer to my shot
      msg: '', last: null, lastIn: null, reveal: null,
      again: { me: false, peer: false }, won: null
    };
  }

  // ---------------------------------------------------------------- connecting
  function lobby(auto) {
    tag.textContent = 'Two phones';
    peer = null; g = null;
    App.Net.lobby(body, 'seabattle', 'Sea Battle',
      'Hide your ships, then take turns firing at your friend\'s sea. Sink all 5 ships to win!',
      { onPeer: onPeer, onMessage: onMessage, onClosed: onClosed }, auto);
  }
  function onPeer(p) {
    peer = p; series = { me: 0, them: 0 }; lastFirst = null;
    g = fresh(); render();
  }
  function onClosed(reason, p) {
    var who = esc((p && p.name) || 'Your friend');
    g = null; peer = null; tag.textContent = 'Disconnected';
    body.innerHTML = '<div class="q-card"><div class="big-emoji">&#x1F50C;</div><h2>' +
      (reason === 'left' ? who + ' left the game' : 'Lost the connection to ' + who) + '</h2>' +
      '<p class="q-intro">' + (reason === 'left' ? '' : 'Check both phones are still on the same Wi-Fi.') + '</p>' +
      '<div class="btn-row"><button class="btn sb-relobby">Find my friend again</button></div></div>';
  }

  // ---------------------------------------------------------------- messages from the other phone
  function onMessage(m) {
    if (!g) return;
    if (m.t === 'ready') { g.peerReady = true; maybeStart(); render(); }
    else if (m.t === 'start') { begin(m.first); }
    else if (m.t === 'fire') { incomingShot(m.x | 0, m.y | 0); }
    else if (m.t === 'result') { shotResult(m); }
    else if (m.t === 'reveal') { g.reveal = m.fleet; render(); }
    else if (m.t === 'again') { g.again.peer = true; maybeAgain(); render(); }
    else if (m.t === 'emoji') { bubble(esc(peer.name) + ' ' + esc(String(m.e).slice(0, 8))); }
  }

  function maybeStart() {
    // The leader phone decides who fires first (taking turns from game to game) and tells the other phone.
    if (!(g.meReady && g.peerReady) || g.phase === 'battle' || !App.Net.leader()) return;
    var first = lastFirst === null ? (Math.random() < 0.5 ? App.Net.me.id : peer.id) : (lastFirst === App.Net.me.id ? peer.id : App.Net.me.id);
    App.Net.send({ t: 'start', first: first });
    begin(first);
  }
  function begin(first) {
    lastFirst = first;
    g.phase = 'battle'; g.turn = first;
    g.msg = first === App.Net.me.id ? 'You go first! Tap a square on ' + esc(peer.name) + '\'s sea.' : esc(peer.name) + ' goes first…';
    render();
  }

  function fire(x, y) {
    if (g.phase !== 'battle' || g.turn !== App.Net.me.id || g.busy || g.view[y][x]) return;
    g.busy = true; g.last = [x, y];
    App.Net.send({ t: 'fire', x: x, y: y });
    render();
  }
  function incomingShot(x, y) {
    if (g.phase !== 'battle' || g.turn !== peer.id || x < 0 || y < 0 || x >= N || y >= N) return;
    var sh = shipAt(g.fleet, x, y), res = { t: 'result', x: x, y: y, hit: !!sh, sunk: null, over: false };
    if (!g.incoming[y][x]) {
      g.incoming[y][x] = sh ? 'hit' : 'miss';
      if (sh) {
        sh.hits++;
        if (sh.hits === sh.len) { res.sunk = { name: sh.name, cells: cells(sh) }; g.mySunk.push(sh.id); }
      }
    }
    res.over = g.fleet.every(function (s) { return s.hits >= s.len; });
    App.Net.send(res);
    g.lastIn = [x, y];
    g.msg = res.sunk ? esc(peer.name) + ' sank your ' + res.sunk.name + '! &#x1F622;' :
      sh ? esc(peer.name) + ' hit one of your ships!' : esc(peer.name) + ' missed. Your turn!';
    if (sh) App.vibrate(res.sunk ? [80, 60, 80] : 60);
    if (res.over) finish(false); else { g.turn = App.Net.me.id; render(); }
  }
  function shotResult(m) {
    if (!g.busy) return;
    g.busy = false;
    var x = m.x | 0, y = m.y | 0;
    g.view[y][x] = m.hit ? 'hit' : 'miss';
    if (m.sunk) {
      (m.sunk.cells || []).forEach(function (c) { if (g.view[c[1]] && g.view[c[1]][c[0]] !== undefined) g.view[c[1]][c[0]] = 'sunk'; });
      g.theirSunk.push(m.sunk.name);
    }
    g.msg = m.sunk ? 'You sank ' + esc(peer.name) + '\'s ' + esc(m.sunk.name) + '! &#x1F4A5;' : m.hit ? 'Hit! &#x1F525;' : 'Splash — a miss.';
    if (m.hit) App.vibrate(40);
    if (m.over) finish(true); else { g.turn = peer.id; render(); }
  }
  function finish(won) {
    g.phase = 'over'; g.won = won; g.turn = null;
    if (won) series.me++; else series.them++;
    var rec = S.get('seabattle.record', { wins: 0, losses: 0 });
    if (won) rec.wins++; else rec.losses++;
    S.set('seabattle.record', rec);
    App.Net.send({ t: 'reveal', fleet: g.fleet.map(function (s) { return { x: s.x, y: s.y, dir: s.dir, len: s.len, hits: s.hits }; }) });
    App.vibrate(won ? [60, 40, 60, 40, 120] : 200);
    render();
  }
  function maybeAgain() {
    if (g.again.me && g.again.peer) { g = fresh(); render(); }
  }

  // ---------------------------------------------------------------- placing ships
  function selShip() { for (var i = 0; i < g.fleet.length; i++) if (g.fleet[i].id === g.sel) return g.fleet[i]; return null; }
  function placeAt(x, y) {
    var hit = shipAt(g.fleet, x, y), sh = selShip();
    if (hit && (!sh || hit.id !== sh.id)) { g.sel = hit.id; g.dir = hit.dir; g.msg = 'Tap a square to move your ' + hit.name + ', or turn it.'; render(); return; }
    if (!sh) return;
    var cand = { id: sh.id, len: sh.len, dir: g.dir, x: x, y: y };
    // nudge it back onto the board if it hangs off the edge
    if (cand.dir === 'h') cand.x = Math.min(x, N - sh.len); else cand.y = Math.min(y, N - sh.len);
    if (!fits(cand, g.fleet, false)) { g.msg = 'That overlaps another ship. Try somewhere else.'; App.vibrate(40); render(); return; }
    sh.x = cand.x; sh.y = cand.y; sh.dir = cand.dir;
    var next = g.fleet.filter(function (s) { return s.x < 0; })[0];
    if (next) { g.sel = next.id; g.msg = 'Now place your ' + next.name + ' (' + next.len + ' squares).'; }
    else g.msg = 'All ships placed! Tap a ship to move it, or tap Ready.';
    render();
  }
  function turnShip() {
    g.dir = g.dir === 'h' ? 'v' : 'h';
    var sh = selShip();
    if (sh && sh.x >= 0) {
      var cand = { id: sh.id, len: sh.len, dir: g.dir, x: sh.x, y: sh.y };
      if (cand.dir === 'h') cand.x = Math.min(cand.x, N - sh.len); else cand.y = Math.min(cand.y, N - sh.len);
      if (fits(cand, g.fleet, false)) { sh.x = cand.x; sh.y = cand.y; sh.dir = cand.dir; }
      else { g.msg = 'No room to turn it there.'; g.dir = sh.dir; }
    }
    render();
  }
  function ready() {
    if (g.fleet.some(function (s) { return s.x < 0; })) return;
    g.meReady = true; g.phase = 'wait';
    App.Net.send({ t: 'ready' });
    maybeStart();
    render();
  }

  // ---------------------------------------------------------------- drawing
  function seaHtml(kind) {
    // kind: 'place' (my fleet, tappable), 'mine' (my fleet with their shots), 'target' (their sea)
    var h = '<div class="sb-grid sb-' + kind + '">';
    var occ = {};
    if (kind !== 'target') g.fleet.forEach(function (s) { if (s.x >= 0) cells(s).forEach(function (c, i) {
      occ[c[0] + ',' + c[1]] = { s: s, end: i === 0 ? 'a' : i === s.len - 1 ? 'z' : '', dir: s.dir }; }); });
    var rev = {};
    if (kind === 'target' && g.reveal) g.reveal.forEach(function (s) { cells(s).forEach(function (c) { rev[c[0] + ',' + c[1]] = 1; }); });
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var cls = 'sb-c', k = x + ',' + y, o = occ[k];
      if (o) cls += ' ship ' + o.dir + o.end + (kind === 'place' && o.s.id === g.sel ? ' sel' : '') + (g.mySunk.indexOf(o.s.id) >= 0 ? ' gone' : '');
      if (kind === 'target') {
        var v = g.view[y][x];
        if (v) cls += ' ' + v; else if (rev[k]) cls += ' ship reveal';
        if (g.last && g.last[0] === x && g.last[1] === y) cls += ' last';
      } else if (kind === 'mine') {
        var w = g.incoming[y][x]; if (w) cls += ' ' + w;
        if (g.lastIn && g.lastIn[0] === x && g.lastIn[1] === y) cls += ' last';
      }
      var tap = kind === 'place' || (kind === 'target' && !g.view[y][x]);
      h += '<button class="' + cls + '" data-x="' + x + '" data-y="' + y + '" data-k="' + kind + '"' + (tap ? '' : ' tabindex="-1"') + '></button>';
    }
    return h + '</div>';
  }
  function fleetChips(sunk, byName) {
    return '<div class="sb-chips">' + SHIPS.map(function (s) {
      var gone = byName ? sunk.indexOf(s.name) >= 0 : sunk.indexOf(s.id) >= 0;
      return '<span class="sb-chip' + (gone ? ' gone' : '') + '">' + s.name + '<i>' + new Array(s.len + 1).join('&#x25A0;') + '</i></span>';
    }).join('') + '</div>';
  }
  var EMOJI = ['&#x1F44D;', '&#x1F602;', '&#x1F62E;', '&#x1F62D;', '&#x1F525;'];
  function emojiRow() {
    return '<div class="sb-emoji">' + EMOJI.map(function (e) { return '<button class="sb-em" data-e="' + e + '">' + e + '</button>'; }).join('') + '</div>';
  }

  function render() {
    if (!g || !peer) return;
    var me = App.Net.me, h = '';
    var score = '<span class="sb-series">' + esc(me.name) + ' ' + series.me + ' &ndash; ' + series.them + ' ' + esc(peer.name) + '</span>';
    if (g.phase === 'place' || g.phase === 'wait') {
      tag.textContent = 'Hide your ships';
      var placed = g.fleet.filter(function (s) { return s.x >= 0; }).length;
      h += '<div class="sb-status">' + (g.phase === 'wait'
        ? (g.peerReady ? 'Starting…' : 'Ready! Waiting for ' + esc(peer.name) + ' to hide their ships&hellip;')
        : (g.msg || 'Playing with ' + esc(peer.name) + '. Pick a ship, then tap the sea to place it.')) + '</div>';
      h += seaHtml('place');
      if (g.phase === 'place') {
        h += '<div class="sb-dock">' + g.fleet.map(function (s) {
          return '<button class="sb-ship' + (s.id === g.sel ? ' on' : '') + (s.x >= 0 ? ' done' : '') + '" data-ship="' + s.id + '">' +
            s.name + '<i>' + new Array(s.len + 1).join('&#x25A0;') + '</i></button>';
        }).join('') + '</div>' +
          '<div class="btn-row sb-tools"><button class="btn alt sb-turn">&#x21BB; Turn</button><button class="btn alt sb-shuffle">&#x1F500; Shuffle</button>' +
          '<button class="btn sb-ready"' + (placed < 5 ? ' disabled' : '') + '>Ready!</button></div>' +
          (g.peerReady ? '<p class="net-tip">' + esc(peer.name) + ' is ready and waiting for you.</p>' : '');
      } else h += emojiRow();
      h += '<p class="net-tip">' + score + '</p>';
    } else {
      var mine = g.turn === me.id;
      tag.textContent = g.phase === 'over' ? (g.won ? 'You won!' : peer.name + ' won') : mine ? 'Your turn' : peer.name + '\'s turn';
      if (g.phase === 'over') {
        h += '<div class="sb-over ' + (g.won ? 'win' : 'lose') + '"><div class="big-emoji">' + (g.won ? '&#x1F3C6;' : '&#x1F6A2;') + '</div><h2>' +
          (g.won ? 'You sank the whole fleet!' : esc(peer.name) + ' sank your fleet!') + '</h2><p>' + score + '</p>' +
          '<div class="btn-row"><button class="btn sb-again"' + (g.again.me ? ' disabled' : '') + '>' +
          (g.again.me ? 'Waiting for ' + esc(peer.name) + '…' : g.again.peer ? esc(peer.name) + ' wants a rematch!' : 'Play again') + '</button>' +
          '<button class="btn alt sb-leave">Stop</button></div></div>';
      } else {
        h += '<div class="sb-status ' + (mine ? 'go' : '') + '">' + (g.busy ? 'Firing&hellip;' : g.msg && !mine ? g.msg : mine ? (g.msg ? g.msg + '<br>' : '') + '<b>' + esc(me.name) + ' · Your turn — tap a square to fire!</b>' : esc(peer.name) + ' is aiming&hellip;') + '</div>';
      }
      h += '<div class="sb-label">' + esc(peer.name) + '\'s sea</div>' + seaHtml('target') + fleetChips(g.theirSunk, true);
      h += '<div class="sb-lower"><div><div class="sb-label">Your fleet</div>' + seaHtml('mine') + '</div>' +
        '<div class="sb-side">' + fleetChips(g.mySunk, false) + emojiRow() + '</div></div>';
    }
    body.innerHTML = h;
  }

  var bubbleT = null;
  function bubble(text) {
    var b = document.getElementById('sb-bubble');
    b.innerHTML = text; b.classList.add('show');
    clearTimeout(bubbleT); bubbleT = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }

  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('sb-relobby')) return lobby(true);
    if (!g || !peer) return;
    if (b.hasAttribute('data-x')) {
      var x = +b.getAttribute('data-x'), y = +b.getAttribute('data-y'), k = b.getAttribute('data-k');
      if (k === 'place' && g.phase === 'place') placeAt(x, y);
      else if (k === 'target') fire(x, y);
      return;
    }
    if (b.hasAttribute('data-ship')) { g.sel = b.getAttribute('data-ship'); var s = selShip(); if (s.x >= 0) g.dir = s.dir; g.msg = 'Tap the sea to place your ' + s.name + '.'; return render(); }
    if (b.classList.contains('sb-turn')) return turnShip();
    if (b.classList.contains('sb-shuffle')) { g.fleet = shuffleFleet(); g.msg = 'Ships shuffled! Tap Ready when you like it.'; return render(); }
    if (b.classList.contains('sb-ready')) return ready();
    if (b.classList.contains('sb-again')) { g.again.me = true; App.Net.send({ t: 'again' }); maybeAgain(); return render(); }
    if (b.classList.contains('sb-leave')) { App.Net.leave(); return lobby(false); }
    if (b.hasAttribute('data-e')) {
      var em = b.getAttribute('data-e'), tmp = document.createElement('span'); tmp.innerHTML = em;
      App.Net.send({ t: 'emoji', e: tmp.textContent }); bubble('You ' + em);
    }
  });
  document.getElementById('sb-help-btn').addEventListener('click', function () {
    App.modal('<h2>Sea Battle</h2><p>Play on two phones on the same Wi-Fi. Both open Sea Battle and tap <b>Find my friend</b>.</p>' +
      '<p><b>Hide your ships:</b> pick a ship, tap the sea to place it, and use <b>Turn</b> to point it down. <b>Shuffle</b> places them all for you.</p>' +
      '<p><b>Battle:</b> take turns tapping a square on your friend\'s sea. &#x1F525; is a hit, a white dot is a miss. Hit every square of a ship to sink it.</p>' +
      '<p>Sink all 5 ships first to win! Your friend\'s phone never sees where your ships are.</p>');
  });

  App.screens.seabattle = {
    onShow: function () { if (!App.Net.peer() || !g) lobby(false); },
    onHide: function () { App.Net.leave(); g = null; peer = null; },
    homeSub: function () { var r = S.get('seabattle.record', null); return r ? r.wins + ' wins · ' + r.losses + ' losses' : ''; }
  };
})();

