/* Word Tiles: a crossword tile game for 2 or 3 phones on the same Wi-Fi (like the classic board game).
   One phone starts the game (the host) and keeps the real game: board, tile bag and every rack.
   Each phone only sees its own 7 letters. Moves are checked against a 168,000-word list. An unfinished
   game is saved on the host phone and carries on the next time the same players get together. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc, N = 15, RACK = 7;
  var body = document.getElementById('wt-body'), tag = document.getElementById('wt-tag');

  var LAYOUT = ['T..d...T...d..T', '.D...t...t...D.', '..D...d.d...D..', 'd..D...d...D..d', '....D.....D....', '.t...t...t...t.', '..d...d.d...d..',
    'T..d...*...d..T'];
  for (var r = 6; r >= 0; r--) LAYOUT.push(LAYOUT[r]);
  var PREM = { T: ['TW', 'Triple word'], D: ['DW', 'Double word'], '*': ['&#x2605;', 'Double word'], t: ['TL', 'Triple letter'], d: ['DL', 'Double letter'] };
  var DIST = { A: [9, 1], B: [2, 3], C: [2, 3], D: [4, 2], E: [12, 1], F: [2, 4], G: [3, 2], H: [2, 4], I: [9, 1], J: [1, 8], K: [1, 5], L: [4, 1], M: [2, 3],
    N: [6, 1], O: [8, 1], P: [2, 3], Q: [1, 10], R: [6, 1], S: [4, 1], T: [6, 1], U: [4, 1], V: [2, 4], W: [2, 4], X: [1, 8], Y: [2, 4], Z: [1, 10], '?': [2, 0] };
  function val(l) { return DIST[l] ? DIST[l][1] : 0; }

  // ---------------------------------------------------------------- dictionary (shared, loaded when the game opens)
  function loadWords(cb) { App.words.load(cb); }

  // ---------------------------------------------------------------- rules (used by both phones)
  function emptyBoard() { var b = []; for (var y = 0; y < N; y++) { b.push([]); for (var x = 0; x < N; x++) b[y].push(null); } return b; }
  function boardEmpty(b) { for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (b[y][x]) return false; return true; }

  /* tiles: [{x, y, l, b}] (b = blank, l = the letter it stands for). Returns {ok, why, words:[{w, s}], pts, bingo}. */
  function check(board, tiles) {
    if (!tiles.length) return { ok: false, why: 'Put some tiles on the board.' };
    var pos = {}, xs = {}, ys = {};
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (t.x < 0 || t.y < 0 || t.x >= N || t.y >= N || board[t.y][t.x] || pos[t.x + ',' + t.y]) return { ok: false, why: 'Those squares are taken.' };
      if (!/^[A-Z]$/.test(t.l)) return { ok: false, why: 'Pick a letter for the blank tile.' };
      pos[t.x + ',' + t.y] = t; xs[t.x] = 1; ys[t.y] = 1;
    }
    var horiz = Object.keys(ys).length === 1, vert = Object.keys(xs).length === 1;
    if (!horiz && !vert) return { ok: false, why: 'Tiles must be in one line (across or down).' };
    function at(x, y) { if (x < 0 || y < 0 || x >= N || y >= N) return null; return pos[x + ',' + y] || board[y][x]; }
    // no gaps along the line
    var line = tiles.map(function (t) { return horiz ? t.x : t.y; }), lo = Math.min.apply(null, line), hi = Math.max.apply(null, line);
    for (var k = lo; k <= hi; k++) if (!(horiz ? at(k, tiles[0].y) : at(tiles[0].x, k))) return { ok: false, why: 'There\'s a gap in your word.' };
    var first = boardEmpty(board);
    if (first) {
      if (!pos['7,7']) return { ok: false, why: 'The first word must cover the &#x2605; in the middle.' };
      if (tiles.length < 2) return { ok: false, why: 'The first word needs at least 2 letters.' };
    } else {
      var touches = tiles.some(function (t) {
        return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var y = t.y + d[1], x = t.x + d[0]; return x >= 0 && y >= 0 && x < N && y < N && board[y][x]; });
      });
      if (!touches) return { ok: false, why: 'Your word must join on to the words already on the board.' };
    }
    // every word made: through each new tile, across and down
    var words = [], seen = {};
    tiles.forEach(function (t) {
      [[1, 0], [0, 1]].forEach(function (d) {
        var sx = t.x, sy = t.y;
        while (at(sx - d[0], sy - d[1])) { sx -= d[0]; sy -= d[1]; }
        var key = sx + ',' + sy + ',' + d[0];
        if (seen[key]) return;
        var w = '', sc = 0, mult = 1, x = sx, y = sy, len = 0;
        while (at(x, y)) {
          var c = at(x, y), isNew = !!pos[x + ',' + y], lv = c.b ? 0 : val(c.l), p = LAYOUT[y][x];
          if (isNew) { if (p === 'd') lv *= 2; if (p === 't') lv *= 3; if (p === 'D' || p === '*') mult *= 2; if (p === 'T') mult *= 3; }
          w += c.l; sc += lv; len++; x += d[0]; y += d[1];
        }
        if (len < 2) return;
        seen[key] = 1;
        words.push({ w: w, s: sc * mult });
      });
    });
    if (!words.length) return { ok: false, why: 'Make a word of at least 2 letters.' };
    var bad = words.filter(function (o) { return !App.words.has(o.w); });
    if (bad.length) return { ok: false, why: 'Not in the word list: <b>' + bad.map(function (o) { return o.w; }).join(', ') + '</b>', words: words, notWord: true };
    var pts = words.reduce(function (a, o) { return a + o.s; }, 0), bingo = tiles.length === RACK;
    if (bingo) pts += 50;
    return { ok: true, words: words, pts: pts, bingo: bingo };
  }

  // ---------------------------------------------------------------- the real game (leader phone only)
  var G = null;    // { board, bag, racks:{id:[]}, score:{}, names:{}, order:[ids in turn order], turn, scoreless, log:[], last:[], over, end, seq }
  function newGame(ids, names) {
    var bag = [];
    Object.keys(DIST).forEach(function (l) { for (var i = 0; i < DIST[l][0]; i++) bag.push(l); });
    bag = App.shuffle(bag);
    var g = { board: emptyBoard(), bag: bag, racks: {}, score: {}, names: names, order: ids, turn: ids[Math.floor(Math.random() * ids.length)],
      scoreless: 0, log: [], last: [], over: false, end: '', seq: 0, started: Date.now() };
    ids.forEach(function (id) { g.racks[id] = bag.splice(0, RACK); g.score[id] = 0; });
    return g;
  }
  function nextOf(id) { var i = G.order.indexOf(id); return G.order[(i + 1) % G.order.length]; }
  function othersOf(id) { return G.order.filter(function (x) { return x !== id; }); }
  function rackValue(r) { return r.reduce(function (a, l) { return a + val(l); }, 0); }
  function apply(by, mv) {
    // Returns '' if OK, otherwise why the move was refused.
    if (!G || G.over) return 'The game is over.';
    if (G.turn !== by) return 'It\'s not your turn.';
    var rack = G.racks[by].slice(), name = G.names[by];
    if (mv.kind === 'play') {
      var tiles = (mv.tiles || []).map(function (t) { return { x: t.x | 0, y: t.y | 0, l: String(t.l || '').toUpperCase(), b: !!t.b }; });
      for (var i = 0; i < tiles.length; i++) {
        var j = rack.indexOf(tiles[i].b ? '?' : tiles[i].l);
        if (j < 0) return 'Those letters aren\'t on your rack.';
        rack.splice(j, 1);
      }
      var res = check(G.board, tiles);
      if (!res.ok) return res.why;
      tiles.forEach(function (t) { G.board[t.y][t.x] = { l: t.l, b: t.b }; });
      G.racks[by] = rack.concat(G.bag.splice(0, RACK - rack.length));
      G.score[by] += res.pts;
      G.scoreless = 0;
      G.last = tiles.map(function (t) { return [t.x, t.y]; });
      G.log.unshift({ by: by, kind: 'play', words: res.words, pts: res.pts, bingo: res.bingo });
      if (!G.racks[by].length && !G.bag.length) {
        othersOf(by).forEach(function (o) { var left = rackValue(G.racks[o]); G.score[by] += left; G.score[o] -= left; });
        return endGame(name + ' used every tile!');
      }
    } else if (mv.kind === 'swap') {
      var ls = (mv.letters || []).map(function (l) { return String(l).toUpperCase(); });
      if (!ls.length) return 'Pick some tiles to swap.';
      if (G.bag.length < RACK) return 'You can only swap when the bag has at least 7 tiles.';
      for (var k = 0; k < ls.length; k++) { var m = rack.indexOf(ls[k]); if (m < 0) return 'Those letters aren\'t on your rack.'; rack.splice(m, 1); }
      var fresh = G.bag.splice(0, ls.length);
      G.bag = App.shuffle(G.bag.concat(ls));
      G.racks[by] = rack.concat(fresh);
      G.scoreless++; G.last = [];
      G.log.unshift({ by: by, kind: 'swap', n: ls.length });
    } else {
      G.scoreless++; G.last = [];
      G.log.unshift({ by: by, kind: 'pass' });
    }
    G.log = G.log.slice(0, 30);
    if (G.scoreless >= G.order.length * 3) {
      G.order.forEach(function (id) { G.score[id] -= rackValue(G.racks[id]); });
      return endGame(G.scoreless + ' turns in a row with no words.');
    }
    G.turn = nextOf(by);
    return '';
  }
  function endGame(why) {
    G.over = true; G.turn = null; G.end = why;
    var best = Math.max.apply(null, G.order.map(function (id) { return G.score[id]; }));
    var top = G.order.filter(function (id) { return G.score[id] === best; });
    G.winner = top.length === 1 ? top[0] : 'draw';
    return '';
  }
  // A player left a 3-player game: their tiles go back in the bag and the others carry on.
  function dropPlayer(id) {
    if (!G || G.order.indexOf(id) < 0) return;
    var wasTurn = G.turn === id, nxt = nextOf(id);
    G.bag = App.shuffle(G.bag.concat(G.racks[id] || []));
    G.order = othersOf(id);
    delete G.racks[id];
    if (wasTurn && !G.over) G.turn = nxt;
    G.log.unshift({ by: id, kind: 'left' });
  }
  function viewFor(id) {
    var counts = {}; G.order.forEach(function (x) { counts[x] = G.racks[x].length; });
    var left = null;
    if (G.over) { left = {}; othersOf(id).forEach(function (x) { left[x] = G.racks[x]; }); }
    return { board: G.board, bagN: G.bag.length, rack: G.racks[id], counts: counts, order: G.order, score: G.score, names: G.names, me: id,
      turn: G.turn, log: G.log.slice(0, 12), last: G.last, over: G.over, end: G.end, winner: G.winner || null, seq: ++G.seq, left: left };
  }
  function saveG() {
    var saves = S.get('wordtiles.saves', {});
    var key = G.order.slice().sort().join('-');
    if (G.over) delete saves[key]; else saves[key] = G;
    S.set('wordtiles.saves', saves);
  }
  function broadcast() {
    saveG();
    othersOf(App.Net.me.id).forEach(function (id) { App.Net.sendTo(id, { t: 'state', v: viewFor(id) }); });
    show(viewFor(App.Net.me.id));
  }

  // ---------------------------------------------------------------- this phone's screen
  var peer = null, V = null;        // peer: true while in a game; V = latest view of the game for this phone
  var rackOrder = [], pending = [], sel = -1, flash = '', waitingMove = false, again = {};
  var tally = false;

  function lobby() {
    peer = null; V = null; G = null; tag.textContent = '2 or 3 phones';
    loadWords(function () { });
    App.Net.room(body, 'wordtiles', 'Word Tiles',
      'Take turns making words on the board with your 7 letter tiles. Long words and coloured squares score big! Play with 2 or 3 people.',
      { onStart: onStart, onMessage: onMessage, onLeft: onLeft, onClosed: onClosed }, { max: 3 });
  }
  function names(players) { var n = {}; players.forEach(function (p) { n[p.id] = p.name; }); return n; }
  function onStart(players) {
    peer = true; again = {};
    body.innerHTML = '<div class="q-card"><div class="big-emoji">&#x1F4D6;</div><h2>Getting the tiles ready&hellip;</h2></div>';
    loadWords(function () {
      if (!App.Net.isHost()) return;   // the host sets up the game and sends it over
      var ids = players.map(function (p) { return p.id; });
      var saves = S.get('wordtiles.saves', {}), key = ids.slice().sort().join('-');
      if (saves[key] && !saves[key].over) {
        G = saves[key]; G.names = names(players);
        flash = 'Carrying on your saved game!';
      } else {
        G = newGame(App.shuffle(ids), names(players));
      }
      broadcast();
    });
  }
  function onLeft(p) {
    bubble(esc(p.name) + ' left the game');
    if (!G || !App.Net.isHost()) return;
    delete again[p.id];
    if (G.order.length > 2) { dropPlayer(p.id); broadcast(); }
  }
  function onClosed(why) {
    peer = null; V = null; tag.textContent = 'Disconnected';
    body.innerHTML = '<div class="q-card"><div class="big-emoji">&#x1F50C;</div><h2>' +
      (why === 'host-left' ? 'The game was closed' : why === 'alone' ? 'Everyone else left' : 'Lost the connection') + '</h2>' +
      '<p class="q-intro">' + (G && !G.over ? 'The game is saved on this phone. Start a game with the same players to carry on.' : 'The game is saved on the phone that started it. Get together again to carry on.') + '</p>' +
      '<div class="btn-row"><button class="btn wt-relobby">OK</button></div></div>';
    if (G) saveG();
    G = null;
  }
  function onMessage(m, from) {
    if (m.t === 'state') { waitingMove = false; show(m.v); }
    else if (m.t === 'move') {
      if (!G || !App.Net.isHost()) return;
      var why = apply(from, m);
      if (why) App.Net.sendTo(from, { t: 'bad', why: why }); else broadcast();
    } else if (m.t === 'bad') { waitingMove = false; flash = '&#x26A0;&#xFE0F; ' + m.why; render(); }
    else if (m.t === 'again') { again[from] = true; maybeAgain(); render(); }
    else if (m.t === 'emoji') { bubble(esc((V && V.names[from]) || 'Friend') + ' ' + esc(String(m.e).slice(0, 8))); }
  }
  function maybeAgain() {
    var ids = App.Net.players().map(function (p) { return p.id; });
    if (!ids.every(function (id) { return again[id]; })) return;
    again = {};
    if (App.Net.isHost()) { G = newGame(App.shuffle(ids), names(App.Net.players())); broadcast(); }
  }

  function show(v) {
    var newTurn = !V || V.turn !== v.turn || V.seq > v.seq;
    var rackChanged = !V || V.rack.join('') !== v.rack.join('');
    V = v;
    if (rackChanged) { rackOrder = v.rack.map(function (l, i) { return i; }); pending = []; sel = -1; }
    if (v.over && !tally) {
      tally = true;
      var rec = S.get('wordtiles.record', { wins: 0, losses: 0, draws: 0, best: 0 });
      if (v.winner === v.me) rec.wins++; else if (v.winner === 'draw') rec.draws++; else rec.losses++;
      rec.best = Math.max(rec.best, v.score[v.me]); S.set('wordtiles.record', rec);
    }
    if (!v.over) tally = false;
    if (newTurn && v.turn === v.me && !v.over) App.vibrate(50);
    render();
  }

  function inRack() { // rack slots not on the board, in the player's chosen order
    var used = {}; pending.forEach(function (p) { used[p.r] = 1; });
    return rackOrder.filter(function (i) { return !used[i]; });
  }
  function tilesOut() { return pending.map(function (p) { return { x: p.x, y: p.y, l: p.l, b: V.rack[p.r] === '?' }; }); }

  function render() {
    if (!V || !peer) return;
    var me = V.me, mine = V.turn === me && !V.over, turnName = esc(V.names[V.turn] || '');
    tag.textContent = V.over ? 'Game over' : mine ? (V.names[V.turn] || 'Player') + ' · Your turn' : (V.names[V.turn] || '') + '\'s turn';
    var seats = [me].concat(V.order.filter(function (id) { return id !== me; }));
    var pend = {}; pending.forEach(function (p) { pend[p.x + ',' + p.y] = p; });
    var last = {}; (V.last || []).forEach(function (c) { last[c[0] + ',' + c[1]] = 1; });
    var seat = function (id) { return '<div class="wt-p' + (V.turn === id ? ' on' : '') + '"><small>' + esc(V.names[id] || '') + (id === me ? ' (you)' : '') + '</small><b>' + V.score[id] + '</b></div>'; };
    var h = '<div class="wt-top' + (seats.length > 2 ? ' three' : '') + '">' + seat(seats[0]) +
      '<div class="wt-bag">&#x1F45C; ' + V.bagN + '<small>in bag</small></div>' + seats.slice(1).map(seat).join('') + '</div>';
    h += '<div class="wt-board">';
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var c = V.board[y][x], p = pend[x + ',' + y], pr = PREM[LAYOUT[y][x]], cls = 'wt-c', inner = '';
      if (c) { cls += ' tile' + (last[x + ',' + y] ? ' last' : ''); inner = c.l + (c.b ? '' : '<sub>' + val(c.l) + '</sub>'); }
      else if (p) { cls += ' tile pend'; inner = p.l + (V.rack[p.r] === '?' ? '' : '<sub>' + val(p.l) + '</sub>'); }
      else if (pr) { cls += ' p' + LAYOUT[y][x].replace('*', 's'); inner = '<em>' + pr[0] + '</em>'; }
      h += '<button class="' + cls + '" data-x="' + x + '" data-y="' + y + '">' + inner + '</button>';
    }
    h += '</div>';
    // move preview
    var info = flash;
    if (!info && pending.length) {
      var r = check(V.board, tilesOut());
      info = r.ok ? r.words.map(function (w) { return '<b>' + w.w + '</b> ' + w.s; }).join(' + ') + (r.bingo ? ' + 50 bonus' : '') + ' = <b>' + r.pts + ' points</b>'
        : '<span class="wt-bad">' + r.why + '</span>';
    }
    if (!info && !V.over) info = mine ? 'Tap a letter, then tap a square to place it.' : 'Waiting for ' + turnName + ' to play&hellip;';
    if (V.over) {
      var won = V.winner === me, draw = V.winner === 'draw';
      info = '<b>' + (draw ? 'It\'s a tie!' : won ? 'You win! &#x1F3C6;' : esc(V.names[V.winner] || '') + ' wins!') + '</b> ' + esc(V.end || '');
    }
    h += '<div class="wt-info">' + info + '</div>';
    // rack
    h += '<div class="wt-rack">' + inRack().map(function (i) {
      var l = V.rack[i];
      return '<button class="wt-t' + (sel === i ? ' sel' : '') + '" data-r="' + i + '">' + (l === '?' ? '&nbsp;' : l) + '<sub>' + (l === '?' ? '' : val(l)) + '</sub></button>';
    }).join('') + '</div>';
    if (V.over) {
      var meAgain = again[me], wants = Object.keys(again).filter(function (id) { return id !== me && again[id]; });
      h += '<div class="btn-row"><button class="btn wt-again"' + (meAgain ? ' disabled' : '') + '>' +
        (meAgain ? 'Waiting for the others&hellip;' : wants.length ? wants.map(function (id) { return esc(V.names[id] || ''); }).join(' and ') + ' want' + (wants.length > 1 ? '' : 's') + ' to play again!' : 'Play again') + '</button>' +
        '<button class="btn alt wt-leave">Stop</button></div>';
      Object.keys(V.left || {}).forEach(function (id) {
        if (V.left[id] && V.left[id].length) h += '<p class="net-tip">' + esc(V.names[id] || '') + ' had ' + V.left[id].join(' ').replace(/\?/g, '(blank)') + ' left.</p>';
      });
    } else {
      h += '<div class="wt-tools">' +
        '<button class="btn wt-play"' + (mine && pending.length && !waitingMove ? '' : ' disabled') + '>' + (waitingMove ? 'Checking&hellip;' : 'Play word') + '</button>' +
        '<button class="btn alt wt-recall"' + (pending.length ? '' : ' disabled') + '>Back</button>' +
        '<button class="btn alt wt-mix">Mix</button>' +
        '<button class="btn alt wt-more"' + (mine ? '' : ' disabled') + '>&middot;&middot;&middot;</button></div>';
    }
    h += '<div class="wt-log">' + (V.log || []).slice(0, 4).map(function (e) {
      var who = esc(V.names[e.by] || '');
      if (e.kind === 'play') return '<div><b>' + who + '</b> played ' + e.words.map(function (w) { return w.w; }).join(', ') + ' for <b>' + e.pts + '</b>' + (e.bingo ? ' &#x1F389; all 7 tiles!' : '') + '</div>';
      if (e.kind === 'left') return '<div><b>' + who + '</b> left the game</div>';
      if (e.kind === 'swap') return '<div><b>' + who + '</b> swapped ' + e.n + ' tile' + (e.n > 1 ? 's' : '') + '</div>';
      return '<div><b>' + who + '</b> passed</div>';
    }).join('') + '</div>';
    h += '<div class="sb-emoji wt-emoji">' + ['&#x1F44D;', '&#x1F602;', '&#x1F62E;', '&#x1F914;', '&#x1F525;'].map(function (e) {
      return '<button class="sb-em" data-e="' + e + '">' + e + '</button>'; }).join('') + '</div>';
    body.innerHTML = h;
  }

  function placeAt(x, y) {
    var pi = -1; pending.forEach(function (p, i) { if (p.x === x && p.y === y) pi = i; });
    if (pi >= 0) { pending.splice(pi, 1); flash = ''; return render(); }     // tap your own new tile to take it back
    if (V.board[y][x] || sel < 0 || V.turn !== V.me || V.over) return;
    var r = sel, l = V.rack[r];
    if (l === '?') return chooseBlank(function (ch) { pending.push({ x: x, y: y, r: r, l: ch }); sel = nextSel(); flash = ''; render(); });
    pending.push({ x: x, y: y, r: r, l: l });
    sel = nextSel(); flash = ''; render();
  }
  function nextSel() { var left = inRack(); return left.length ? left[0] : -1; }
  function chooseBlank(cb) {
    var m = App.modal('<h2>Blank tile</h2><p class="q-intro">Which letter should it be?</p><div class="wt-abc">' +
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (c) { return '<button class="wt-t" data-l="' + c + '">' + c + '</button>'; }).join('') + '</div>');
    m.querySelectorAll('[data-l]').forEach(function (b) { b.addEventListener('click', function () { App.closeModal(); cb(b.getAttribute('data-l')); }); });
  }
  function submit(mv) {
    if (App.Net.isHost()) {
      var why = apply(App.Net.me.id, mv);
      if (why) { flash = '&#x26A0;&#xFE0F; ' + why; render(); return; }
      pending = []; broadcast();
    } else {
      waitingMove = true; App.Net.send(Object.assign({ t: 'move' }, mv)); render();
    }
  }
  function moreMenu() {
    var swapOk = V.bagN >= RACK;
    var m = App.modal('<h2>Other moves</h2>' +
      '<p class="q-intro">Swap some tiles for new ones from the bag, or pass. Either way it\'s the next player\'s turn.</p>' +
      (swapOk ? '<h3>Tap the tiles to swap</h3><div class="wt-rack wt-swap">' + V.rack.map(function (l, i) {
        return '<button class="wt-t" data-s="' + i + '">' + (l === '?' ? '&nbsp;' : l) + '</button>'; }).join('') + '</div>' +
        '<div class="btn-row"><button class="btn wt-doswap" disabled>Swap</button></div>'
        : '<p class="net-tip">Swapping needs at least 7 tiles in the bag.</p>') +
      '<div class="btn-row"><button class="btn alt wt-pass">Pass my turn</button></div>');
    var picked = {};
    m.querySelectorAll('[data-s]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.getAttribute('data-s'); picked[i] = !picked[i]; b.classList.toggle('sel', picked[i]);
        m.querySelector('.wt-doswap').disabled = !Object.keys(picked).some(function (k) { return picked[k]; });
      });
    });
    var ds = m.querySelector('.wt-doswap');
    if (ds) ds.addEventListener('click', function () {
      var ls = Object.keys(picked).filter(function (k) { return picked[k]; }).map(function (k) { return V.rack[+k]; });
      App.closeModal(); pending = []; submit({ kind: 'swap', letters: ls });
    });
    m.querySelector('.wt-pass').addEventListener('click', function () { App.closeModal(); pending = []; submit({ kind: 'pass' }); });
  }

  var bubbleT = null;
  function bubble(text) {
    var b = document.getElementById('wt-bubble');
    b.innerHTML = text; b.classList.add('show');
    clearTimeout(bubbleT); bubbleT = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }

  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('wt-relobby')) return lobby();
    if (!V || !peer) return;
    if (b.hasAttribute('data-x')) return placeAt(+b.getAttribute('data-x'), +b.getAttribute('data-y'));
    if (b.hasAttribute('data-r')) { sel = +b.getAttribute('data-r'); return render(); }
    if (b.classList.contains('wt-play')) { var t = tilesOut(); var c = check(V.board, t); if (!c.ok) { flash = '<span class="wt-bad">' + c.why + '</span>'; return render(); } return submit({ kind: 'play', tiles: t }); }
    if (b.classList.contains('wt-recall')) { pending = []; flash = ''; sel = nextSel(); return render(); }
    if (b.classList.contains('wt-mix')) { pending = []; flash = ''; rackOrder = App.shuffle(rackOrder); sel = -1; return render(); }
    if (b.classList.contains('wt-more')) return moreMenu();
    if (b.classList.contains('wt-again')) { again[App.Net.me.id] = true; App.Net.send({ t: 'again' }); maybeAgain(); return render(); }
    if (b.classList.contains('wt-leave')) { if (G) saveG(); App.Net.leaveRoom(); return lobby(); }
    if (b.hasAttribute('data-e')) {
      var tmp = document.createElement('span'); tmp.innerHTML = b.getAttribute('data-e');
      App.Net.send({ t: 'emoji', e: tmp.textContent }); bubble('You ' + b.getAttribute('data-e'));
    }
  });
  document.getElementById('wt-help-btn').addEventListener('click', function () {
    App.modal('<h2>Word Tiles</h2><p>Play with 2 or 3 phones on the same Wi-Fi. One player opens Word Tiles and taps <b>Start a game</b>; the others tap <b>Join a game</b>. When everyone is in, tap <b>Start</b>. You take turns in order.</p>' +
      '<p>Tap one of your letters, then tap a square to put it there. Tap it again to take it back. Words go across or down and must join on to the words already on the board. The first word covers the &#x2605;.</p>' +
      '<p><b>Scoring:</b> each letter shows its points. <b>DL</b>/<b>TL</b> double or triple a letter; <b>DW</b>/<b>TW</b> double or triple the whole word. Use all 7 tiles in one go for 50 bonus points!</p>' +
      '<p>A blank tile can be any letter (worth 0). Tap <b>&middot;&middot;&middot;</b> to swap tiles or pass. The game ends when the bag is empty and someone uses their last tile.</p>' +
      '<p>If you get disconnected, the game is saved on the phone that started it. Start a game with the same players to carry on.</p>');
  });

  App.screens.wordtiles = {
    onShow: function () { if (!App.Net.inRoom() || !V) lobby(); },
    onHide: function () { if (G) saveG(); App.Net.leaveRoom(); peer = null; V = null; G = null; },
    homeSub: function () { var r = S.get('wordtiles.record', null); return r ? r.wins + ' wins · best ' + r.best : ''; }
  };
  App.wtTest = { check: check, view: function () { return V; }, words: function () { return { has: App.words.has }; }, LAYOUT: LAYOUT };
})();

