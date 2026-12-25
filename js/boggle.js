/* Boggle: find words in a 4×4 grid of letter dice before the timer runs out. Slide your finger across
   touching letters (sideways and diagonally too), or tap them one by one, using each die once per word.
   Play alone, or with 2 to 4 phones on the same Wi-Fi: one phone shakes the dice and everyone gets the
   same grid. When time is up, words that more than one player found are crossed out, so think of
   unusual ones! Words are checked against the same word list as Word Tiles. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;
  var body = document.getElementById('bg-body'), tag = document.getElementById('bg-tag');
  body.innerHTML = '<div id="bg-top"></div><div id="bg-net"></div><div id="bg-play" style="display:none"></div>';
  var topEl = document.getElementById('bg-top'), netEl = document.getElementById('bg-net'), playEl = document.getElementById('bg-play');

  var DICE = ['AAEEGN', 'ABBJOO', 'ACHOPS', 'AFFKPS', 'AOOTTW', 'CIMOTU', 'DEILRX', 'DELRVY',
    'DISTTY', 'EEGHNW', 'EEINSU', 'EHRTVW', 'EIOSST', 'ELRTTY', 'HIMNUQ', 'HLNNRZ'];
  var N = 4, MIN = 3;
  function pointsFor(w) { var n = w.length; return n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : n === 7 ? 5 : 11; }

  function shake() {
    var dice = App.shuffle(DICE.slice());
    return dice.map(function (d) { var f = d[Math.floor(Math.random() * 6)]; return f === 'Q' ? 'QU' : f; });
  }
  function adj(a, b) { var ax = a % N, ay = Math.floor(a / N), bx = b % N, by = Math.floor(b / N); return a !== b && Math.abs(ax - bx) <= 1 && Math.abs(ay - by) <= 1; }
  /* Can `word` be traced in `grid`? (each die once, touching dice) */
  function traceable(grid, word) {
    function go(pos, i, used) {
      if (i === word.length) return true;
      for (var k = 0; k < grid.length; k++) {
        if (used[k] || (pos >= 0 && !adj(pos, k))) continue;
        var f = grid[k];
        if (word.substr(i, f.length) !== f) continue;
        used[k] = 1;
        if (go(k, i + f.length, used)) return true;
        used[k] = 0;
      }
      return false;
    }
    return go(-1, 0, {});
  }
  // Every word in the grid (used for the "words you could have found" list).
  var COMMON = null;
  function common() {
    if (COMMON) return COMMON;
    COMMON = new Set();
    (window.BEE_PUZZLES || []).forEach(function (p) { (p.w || []).forEach(function (w) { COMMON.add(w.toUpperCase()); }); });
    (window.WORDLE_ANSWERS || []).forEach(function (w) { COMMON.add(w.toUpperCase()); });
    (window.JUMBLE_CATS || []).forEach(function (c) { (c.words || []).forEach(function (w) { COMMON.add(String(w[0]).toUpperCase()); }); });
    return COMMON;
  }
  function solve(grid) {
    var out = [], letters = {};
    grid.forEach(function (f) { letters[f[0]] = 1; });
    common().forEach(function (w) {
      if (w.length < MIN || w.length > 16 || !/^[A-Z]+$/.test(w) || !App.words.has(w)) return;
      for (var i = 0; i < w.length; i++) if (!letters[w[i]] && w[i] !== 'U') return;
      if (traceable(grid, w)) out.push(w);
    });
    return out.sort(function (a, b) { return b.length - a.length || (a < b ? -1 : 1); });
  }

  // ---------------------------------------------------------------- state
  var mode = null;      // 'solo' | 'room'
  var game = null;      // { grid, secs, end, words:[], timer, over, results }
  var room = null;      // { players:[{id,name}], totals:{id:pts}, counts:{id:n}, lists:{id:[words]}, waitT }
  var path = [], dragging = false, dragMoved = false, flash = '';

  function home() {
    mode = null; game = null; room = null; clearGameTimers();
    tag.textContent = 'Find the words';
    playEl.style.display = 'none'; topEl.style.display = ''; netEl.style.display = '';
    var rec = S.get('boggle.record', { best: 0, games: 0, bestWord: '' });
    topEl.innerHTML = '<div class="q-card bg-solo"><div class="bg-mini">' + 'BOGGLEPLAYWORDSX'.split('').slice(0, 16).map(function (l) { return '<i>' + l + '</i>'; }).join('') + '</div>' +
      '<div><h3>&#x1F9E9; Play alone</h3><p class="q-intro dq-small">Find as many words as you can.' +
      (rec.games ? ' Best score: <b>' + rec.best + '</b>' + (rec.bestWord ? ' · longest word <b>' + esc(rec.bestWord) + '</b>' : '') : '') + '</p>' +
      '<div class="btn-row"><button class="btn bg-solo1" data-secs="60">1 min</button><button class="btn bg-solo1" data-secs="120">2 min</button><button class="btn bg-solo1" data-secs="180">3 min</button></div></div></div>';
    App.words.load(function () { });
    App.Net.room(netEl, 'boggle', 'Boggle with friends',
      'Everyone gets the same dice. When the time is up, words that two people both found don\'t count, so look for unusual ones!',
      { onStart: roomStart, onMessage: roomMsg, onLeft: roomLeft, onClosed: roomClosed }, { max: 4 });
  }

  function clearGameTimers() { if (game) { clearInterval(game.timer); clearTimeout(game.cd); } if (room) clearTimeout(room.waitT); }

  // ---------------------------------------------------------------- a round
  function begin(grid, secs) {
    clearGameTimers();
    game = { grid: grid, secs: secs, end: 0, words: [], over: false, results: null };
    path = []; flash = '';
    topEl.style.display = 'none'; netEl.style.display = 'none'; playEl.style.display = '';
    if (room) { room.counts = {}; room.lists = {}; }
    var n = 3;
    (function tick() {
      if (!game) return;
      playEl.innerHTML = '<div class="q-card dq-count"><div class="dq-cnum">' + n + '</div><p class="q-intro">Get ready to find words!</p></div>';
      if (n-- > 1) game.cd = setTimeout(tick, 800);
      else game.cd = setTimeout(go, 800);
    })();
  }
  function go() {
    game.end = Date.now() + game.secs * 1000;
    tag.textContent = 'Go!';
    render();
    game.timer = setInterval(function () {
      var left = Math.max(0, game.end - Date.now());
      var t = playEl.querySelector('.bg-time');
      if (t) { t.textContent = App.fmtTime(Math.ceil(left / 1000)); t.classList.toggle('low', left < 10000); }
      if (left <= 0) timeUp();
    }, 250);
  }
  function word() { return path.map(function (k) { return game.grid[k]; }).join(''); }
  function submit() {
    if (!game || game.over || !path.length) return;
    var w = word(); path = [];
    if (w.length < MIN) flash = '<span class="bg-no">Words need ' + MIN + ' or more letters</span>';
    else if (game.words.indexOf(w) >= 0) flash = '<span class="bg-no">You already have ' + esc(w) + '</span>';
    else if (!App.words.has(w)) { flash = '<span class="bg-no">' + esc(w) + ' isn\'t in the word list</span>'; App.vibrate(40); }
    else {
      game.words.unshift(w); flash = '<span class="bg-ok">' + esc(w) + ' +' + pointsFor(w) + '</span>'; App.vibrate(20);
      if (room) App.Net.send({ t: 'bcount', n: game.words.length });
    }
    render();
  }
  function timeUp() {
    if (!game || game.over) return;
    game.over = true; clearInterval(game.timer); path = [];
    App.vibrate([80, 60, 80]);
    if (mode === 'solo') return results();
    room.lists[App.Net.me.id] = game.words.slice();
    App.Net.send({ t: 'bdone', words: game.words });
    playEl.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x23F0;</div><h2>Time\'s up!</h2><p class="q-intro">Comparing words&hellip;</p></div>';
    tag.textContent = 'Time\'s up';
    room.waitT = setTimeout(results, 6000);   // don't wait forever for a phone that's gone quiet
    maybeResults();
  }
  function maybeResults() {
    if (!room || !game || !game.over || game.results) return;
    if (room.players.every(function (p) { return room.lists[p.id]; })) { clearTimeout(room.waitT); results(); }
  }

  function results() {
    if (!game || game.results) return;
    var me = App.Net.me.id, lists = {}, players;
    if (mode === 'solo') { players = [{ id: me, name: App.Net.me.name || 'You' }]; lists[me] = game.words; }
    else { players = room.players; players.forEach(function (p) { lists[p.id] = room.lists[p.id] || []; }); }
    var count = {};
    players.forEach(function (p) { lists[p.id].forEach(function (w) { count[w] = (count[w] || 0) + 1; }); });
    var res = players.map(function (p) {
      var pts = 0;
      lists[p.id].forEach(function (w) { if (players.length === 1 || count[w] === 1) pts += pointsFor(w); });
      return { id: p.id, name: p.id === me ? (App.Net.me.name || 'You') : p.name, words: lists[p.id], pts: pts };
    });
    game.results = res;
    if (room) res.forEach(function (r) { room.totals[r.id] = (room.totals[r.id] || 0) + r.pts; });
    var mine = res.filter(function (r) { return r.id === me; })[0];
    var rec = S.get('boggle.record', { best: 0, games: 0, bestWord: '' });
    rec.games++; rec.best = Math.max(rec.best, mine ? mine.pts : 0);
    game.words.forEach(function (w) { if (w.length > (rec.bestWord || '').length) rec.bestWord = w; });
    S.set('boggle.record', rec);

    var sorted = res.slice().sort(function (a, b) { return b.pts - a.pts; }), top = sorted[0].pts, winners = sorted.filter(function (r) { return r.pts === top; });
    var all = solve(game.grid), found = {};
    players.forEach(function (p) { lists[p.id].forEach(function (w) { found[w] = 1; }); });
    var missed = all.filter(function (w) { return !found[w]; }).slice(0, 14);

    var h = '<div class="q-card">';
    if (players.length === 1) {
      h += '<div class="big-emoji">' + (mine.pts >= 20 ? '&#x1F3C6;' : '&#x1F389;') + '</div><h2>You scored ' + mine.pts + '!</h2>' +
        '<p class="q-intro">' + mine.words.length + ' word' + (mine.words.length === 1 ? '' : 's') + ' found.</p>';
    } else {
      var iWon = winners.some(function (r) { return r.id === me; });
      h += '<div class="big-emoji">' + (iWon ? '&#x1F3C6;' : '&#x1F389;') + '</div><h2>' +
        (winners.length > 1 ? 'A tie between ' + winners.map(function (r) { return esc(r.name); }).join(' and ') + '!' : iWon ? 'You win this round!' : esc(winners[0].name) + ' wins this round!') + '</h2>' +
        '<div class="pq-podium">' + sorted.map(function (r) {
          return '<div class="' + (r.id === me ? 'me' : '') + (r.pts === top ? ' win' : '') + '"><b>' + r.pts + '</b><small>' + esc(r.name) + '</small>' +
            '<small>total ' + (room.totals[r.id] || 0) + '</small></div>'; }).join('') + '</div>' +
        '<p class="net-tip">Crossed-out words were found by more than one player, so they don\'t score.</p>';
    }
    h += '<div class="bg-results">' + sorted.map(function (r) {
      return '<div class="bg-col"><h3>' + esc(r.name) + ' <small>' + r.pts + '</small></h3>' + (r.words.length ? r.words.slice().sort(function (a, b) { return b.length - a.length; }).map(function (w) {
        var dup = players.length > 1 && count[w] > 1;
        return '<span class="bg-w' + (dup ? ' dup' : '') + '">' + esc(w.toLowerCase()) + (dup ? '' : ' <i>' + pointsFor(w) + '</i>') + '</span>'; }).join('') : '<span class="bg-w dup">no words</span>') + '</div>';
    }).join('') + '</div>';
    if (missed.length) h += '<h3>Words hiding in the grid</h3><div class="bg-missed">' + missed.map(function (w) { return '<span class="bg-w">' + esc(w.toLowerCase()) + '</span>'; }).join('') + '</div>';
    h += '<div class="bg-grid small">' + game.grid.map(function (f) { return '<div class="bg-die"><span>' + (f === 'QU' ? 'Qu' : f) + '</span></div>'; }).join('') + '</div>';
    h += '<div class="btn-row">';
    if (mode === 'solo') h += '<button class="btn bg-solo1" data-secs="' + game.secs + '">Play again</button><button class="btn alt bg-home">Done</button>';
    else if (App.Net.isHost()) h += '<button class="btn bg-shake">&#x1F3B2; Shake again</button><button class="btn alt bg-leave">Leave</button>';
    else h += '<p class="net-tip">Waiting for ' + esc(room.players[0].name) + ' to shake the dice again&hellip;</p><button class="btn alt bg-leave">Leave</button>';
    h += '</div></div>';
    playEl.innerHTML = h;
    playEl.scrollTop = 0;
    tag.textContent = 'Results';
  }

  // ---------------------------------------------------------------- drawing the board
  function render() {
    if (!game || game.over) return;
    var w = word(), score = game.words.reduce(function (a, x) { return a + pointsFor(x); }, 0);
    var others = room ? othersLine() : '';
    playEl.innerHTML =
      '<div class="bg-bar"><span class="bg-time">' + App.fmtTime(Math.ceil(Math.max(0, game.end - Date.now()) / 1000)) + '</span>' +
      '<span class="bg-score">&#x2B50; ' + score + ' · ' + game.words.length + ' word' + (game.words.length === 1 ? '' : 's') + '</span></div>' +
      (others ? '<div class="bg-others">' + others + '</div>' : '') +
      '<div class="bg-cur">' + (w ? esc(w) : flash || '<span class="bg-hint">Slide across touching letters</span>') + '</div>' +
      '<div class="bg-grid" id="bg-grid">' + game.grid.map(function (f, k) {
        var i = path.indexOf(k);
        return '<div class="bg-die' + (i >= 0 ? ' on' : '') + (i === path.length - 1 && i >= 0 ? ' last' : '') + '" data-k="' + k + '"><span>' + (f === 'QU' ? 'Qu' : f) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="btn-row bg-keys"><button class="btn alt bg-clear"' + (path.length ? '' : ' disabled') + '>&#x2715; Clear</button>' +
      '<button class="btn bg-enter"' + (path.length >= MIN ? '' : ' disabled') + '>&#x2714; Enter</button></div>' +
      '<div class="bg-found">' + game.words.map(function (x) { return '<span class="bg-w">' + esc(x.toLowerCase()) + ' <i>' + pointsFor(x) + '</i></span>'; }).join('') + '</div>' +
      (mode === 'solo' ? '<div class="btn-row"><button class="btn alt bg-stop">Finish now</button></div>' : '');
  }
  function othersLine() {
    return 'Words found: ' + room.players.filter(function (p) { return p.id !== App.Net.me.id; }).map(function (p) {
      return '<span>' + esc(p.name) + ' <b>' + (room.counts[p.id] || 0) + '</b></span>'; }).join('');
  }
  function refreshPath() {   // quick update while dragging, without rebuilding the page
    var g = document.getElementById('bg-grid'); if (!g) return;
    g.querySelectorAll('.bg-die').forEach(function (d) {
      var k = +d.getAttribute('data-k'), i = path.indexOf(k);
      d.classList.toggle('on', i >= 0); d.classList.toggle('last', i >= 0 && i === path.length - 1);
    });
    var c = playEl.querySelector('.bg-cur'); if (c) c.innerHTML = path.length ? esc(word()) : '<span class="bg-hint">Slide across touching letters</span>';
  }
  function dieAt(x, y) {
    var el = document.elementFromPoint(x, y), d = el && el.closest ? el.closest('.bg-die') : null;
    if (!d || !d.hasAttribute('data-k')) return -1;
    // only count the middle of a die, so diagonal slides don't catch the neighbours
    var r = d.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return Math.abs(x - cx) < r.width * 0.38 && Math.abs(y - cy) < r.height * 0.38 ? +d.getAttribute('data-k') : -1;
  }
  function addDie(k) {
    if (k < 0) return false;
    var i = path.indexOf(k);
    if (i >= 0) { if (i === path.length - 2) { path.pop(); return true; } return false; }   // slide back to undo
    if (path.length && !adj(path[path.length - 1], k)) return false;
    path.push(k); return true;
  }
  playEl.addEventListener('pointerdown', function (e) {
    if (!game || game.over || !game.end) return;
    var d = e.target.closest('.bg-die'); if (!d || !d.hasAttribute('data-k')) return;
    var k = +d.getAttribute('data-k');
    e.preventDefault();
    dragging = true; dragMoved = false; flash = '';
    if (path.length && path[path.length - 1] === k) { dragging = false; return submit(); }   // tap the last letter again to enter
    if (path.length && !adj(path[path.length - 1], k) || path.indexOf(k) >= 0) path = [];
    addDie(k); refreshPath();
    try { d.releasePointerCapture(e.pointerId); } catch (x) { }
  });
  playEl.addEventListener('pointermove', function (e) {
    if (!dragging || !game || game.over) return;
    if (addDie(dieAt(e.clientX, e.clientY))) { dragMoved = true; refreshPath(); }
  });
  function up() {
    if (!dragging) return;
    dragging = false;
    if (dragMoved && path.length >= MIN) submit(); else render();   // a slide enters the word; taps keep building
  }
  playEl.addEventListener('pointerup', up);
  playEl.addEventListener('pointercancel', up);

  // ---------------------------------------------------------------- playing together
  function roomStart(players) {
    mode = 'room';
    room = { players: players, totals: {}, counts: {}, lists: {}, waitT: null };
    topEl.style.display = 'none'; netEl.style.display = 'none'; playEl.style.display = '';
    if (App.Net.isHost()) hostSetup();
    else waitShake();
  }
  function waitShake() {
    playEl.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x1F3B2;</div><h2>' + esc(room.players[0].name) + ' is shaking the dice&hellip;</h2>' +
      '<p class="q-intro">Playing: ' + room.players.map(function (p) { return esc(p.name); }).join(', ') + '</p></div>';
  }
  function hostSetup() {
    var secs = S.get('boggle.secs', 120);
    playEl.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x1F3B2;</div><h2>Ready to play</h2>' +
      '<p class="q-intro">' + room.players.map(function (p) { return esc(p.name); }).join(', ') + '</p><h3>Timer</h3><div class="choice-grid">' +
      [[60, '1 min'], [120, '2 min'], [180, '3 min']].map(function (x) { return '<button class="choice bg-secs' + (x[0] === secs ? ' on' : '') + '" data-s="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
      '</div><div class="btn-row"><button class="btn bg-shake">&#x1F3B2; Shake the dice!</button><button class="btn alt bg-leave">Leave</button></div></div>';
  }
  function hostShake() {
    if (!room || !App.Net.isHost()) return;
    App.words.load(function () {
      var secs = S.get('boggle.secs', 120), grid = shake();
      App.Net.send({ t: 'bgo', grid: grid, secs: secs });
      begin(grid, secs);
    });
  }
  function roomMsg(m, from) {
    if (!room) return;
    if (m.t === 'bgo') { App.words.load(function () { begin(m.grid, m.secs | 0 || 120); }); return; }
    if (m.t === 'bcount') {
      room.counts[from] = m.n | 0;
      var o = playEl.querySelector('.bg-others');   // update just this line, so a slide in progress isn't interrupted
      if (o && game && !game.over) o.innerHTML = othersLine();
      return;
    }
    if (m.t === 'bdone') { room.lists[from] = (m.words || []).map(function (w) { return String(w).toUpperCase(); }); maybeResults(); return; }
  }
  function roomLeft(p) {
    if (!room) return;
    room.players = room.players.filter(function (x) { return x.id !== p.id; });
    maybeResults();
    var b = document.createElement('div'); b.className = 'dq-banner'; b.textContent = p.name + ' left the game.';
    playEl.insertBefore(b, playEl.firstChild);
  }
  function roomClosed(why) {
    clearGameTimers(); game = null; room = null;
    home();
    netEl.insertAdjacentHTML('afterbegin', '<div class="dq-banner">' + (why === 'host-left' ? 'The game was closed.' : why === 'alone' ? 'Everyone else left.' : 'Lost the connection.') + '</div>');
  }

  // ---------------------------------------------------------------- taps
  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('bg-solo1')) {
      var secs = +b.getAttribute('data-secs');
      App.Net.leaveRoom(); mode = 'solo'; room = null;
      return App.words.load(function () { begin(shake(), secs); });
    }
    if (b.classList.contains('bg-home')) return home();
    if (b.classList.contains('bg-enter')) return submit();
    if (b.classList.contains('bg-clear')) { path = []; flash = ''; return render(); }
    if (b.classList.contains('bg-stop')) return timeUp();
    if (b.classList.contains('bg-secs')) { S.set('boggle.secs', +b.getAttribute('data-s')); return hostSetup(); }
    if (b.classList.contains('bg-shake')) return hostShake();
    if (b.classList.contains('bg-leave')) { App.Net.leaveRoom(); return home(); }
  });
  document.getElementById('bg-help-btn').addEventListener('click', function () {
    App.modal('<h2>Boggle</h2><p>Find words in the grid before the timer runs out. <b>Slide your finger</b> across letters that touch, sideways, up and down or diagonally. Or tap the letters one by one and tap <b>Enter</b>.</p>' +
      '<p>Each die can only be used once in a word. Words need at least 3 letters. <b>Qu</b> counts as two letters.</p>' +
      '<p><b>Points:</b> 3 or 4 letters = 1, 5 = 2, 6 = 3, 7 = 5, 8 or more = 11.</p>' +
      '<p><b>With friends:</b> one phone taps <b>Start a game</b>, the others tap <b>Join a game</b> (2 to 4 players, same Wi-Fi). Everyone gets the same dice. Words that more than one player found are crossed out and don\'t score!</p>');
  });

  App.screens.boggle = {
    onShow: function () { if (!game && !App.Net.inRoom()) home(); },
    onHide: function () { clearGameTimers(); App.Net.leaveRoom(); game = null; room = null; mode = null; },
    homeSub: function () { var r = S.get('boggle.record', null); return r && r.games ? 'Best score ' + r.best : ''; }
  };
  App.boggleTest = { traceable: traceable, solve: solve, shake: shake, pointsFor: pointsFor };
})();
