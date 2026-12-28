/* Aggravation, for 2 to 6 players (Ananya's rules).
   A six-sided board: 60 holes round the edge (10 on each side), a star hole at each of the 6 corners and one
   hole in the middle. Each player has a base of 4 marbles outside their side, a start hole in the middle of
   their side and 4 home holes going in towards the middle, entered from the hole just before their start.

   - Highest roll goes first, then play goes clockwise. A 6 gives you another turn.
   - Roll a 1 or a 6 to move a marble out of your base onto your start hole.
   - Every hole counts as one move. You may jump over other players' marbles but never your own, and you
     may not land on your own. Land on another player's marble and it is aggravated: sent back to its base.
   - Land on a star by exact count and on your next turn that marble can hop from star to star clockwise
     (each hop is one move) towards your home, then leave the stars and use any moves left on the track.
   - From a star, the last move of a roll can take you into the middle by exact count. From the middle you
     need a 1 to come out, onto any star.
   - Marbles in a base or home are safe. Get all 4 home by exact count to finish.
   - When the first player finishes, the others play on for 2nd, 3rd... (the host can end the game). */
(function () {
  'use strict';
  var esc = App.esc;
  var SIDE = 10, N = 60, MID = 100, HOME = 200;
  var COLORS = [{ name: 'Red', hex: '#e5484d' }, { name: 'Pink', hex: '#ff7ac0' }, { name: 'Blue', hex: '#2f7fd8' },
    { name: 'White', hex: '#ffffff' }, { name: 'Green', hex: '#2bb673' }, { name: 'Yellow', hex: '#ffd21f' }];
  var SIDES = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  var PLACE = ['1st', '2nd', '3rd', '4th', '5th', '6th'], MEDAL = ['&#x1F947;', '&#x1F948;', '&#x1F949;', '&#x1F3C5;', '&#x1F3C5;', '&#x1F40C;'];

  function start(side) { return side * SIDE + 5; }
  function rel(side, a) { return (a - start(side) + N) % N; }        // how far round the track from your start
  function isStar(a) { return a >= 0 && a < N && a % SIDE === 0; }
  var LAST_STAR = N - 5;                                              // the star just before your home
  // the next hole along this player's way (track, then their home), or -1 at the end
  function stepFrom(side, a) {
    if (a >= HOME) return a < HOME + 3 ? a + 1 : -1;
    return rel(side, a) === N - 1 ? HOME : (a + 1) % N;
  }

  // every place marble mi of player pi can get to with roll d: [{to, path}]
  function options(st, pi, mi, d) {
    var p = st.ps[pi], side = p.side, from = p.m[mi], out = {}, list = [];
    function own(a) { return p.m.some(function (x, j) { return j !== mi && x === a; }); }
    function add(to, path) { if (!own(to) && (!out[to] || out[to].path.length > path.length)) out[to] = { to: to, path: path }; }
    if (from === -1) { if (d === 1 || d === 6) add(start(side), [start(side)]); }
    else if (from === MID) {
      if (d === 1) for (var k = 0; k < 6; k++) add(k * SIDE, [k * SIDE]);
    } else {
      (function go(a, left, path, hopping) {
        if (left === 0) { add(a, path); return; }
        if (left === 1 && isStar(a)) add(MID, path.concat(MID));       // into the middle by exact count
        if (hopping && isStar(a)) {                                    // star to star, towards home
          var h = (a + SIDE) % N;
          if (rel(side, h) > rel(side, a) && rel(side, h) <= LAST_STAR && !own(h)) go(h, left - 1, path.concat(h), true);
        }
        var n = stepFrom(side, a);
        if (n >= 0 && !own(n)) go(n, left - 1, path.concat(n), false);
      })(from, d, [], isStar(from));
    }
    for (var t in out) list.push(out[t]);
    return list;
  }
  function who(st, a) {   // which marble (of anyone) is on track hole or the middle a
    for (var i = 0; i < st.ps.length; i++) for (var j = 0; j < 4; j++) if (st.ps[i].m[j] === a && !st.ps[i].gone) return [i, j];
    return null;
  }
  function nextTurn(st, from) {
    for (var k = 1; k <= st.ps.length; k++) { var i = (from + k) % st.ps.length; if (!st.ps[i].gone && st.done.indexOf(i) < 0) return i; }
    return from;
  }
  function settle(st) {
    var left = st.ps.map(function (p, i) { return i; }).filter(function (i) { return !st.ps[i].gone && st.done.indexOf(i) < 0; });
    if (left.length > 1) return;
    st.over = true; st.phase = 'roll'; st.movable = [];
    if (left.length) { st.done.push(left[0]); if (st.winner < 0) st.winner = left[0]; }
  }
  function movable(st, pi, d) {
    return [0, 1, 2, 3].filter(function (i) { return options(st, pi, i, d).length > 0; });
  }
  function progress(side, a) { return a === -1 ? -10 : a >= HOME ? N + 10 + (a - HOME) : a === MID ? 30 : rel(side, a); }

  var game = App.TurnGame({
    id: 'aggravation', title: 'Aggravation', body: document.getElementById('ag-body'), tag: document.getElementById('ag-tag'), tagText: '2–6 players',
    intro: 'Get all 4 marbles from your base to your home. Land on someone to aggravate them!',
    max: 6, roomBots: true, colors: COLORS, pickTitle: 'Choose your marbles',
    pickIcon: function (c, x, y, r, col) {
      var gr = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, col === '#ffffff' ? '#b9c0cc' : shade(col));
      c.fillStyle = gr; c.beginPath(); c.arc(x + 6, y - 2, r * 0.85, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; c.stroke();
    },
    init: function (players) {
      var sides = SIDES[players.length] || SIDES[6];
      var ps = players.map(function (p, i) { return { id: p.id, name: p.name, bot: !!p.bot, c: p.color, side: sides[i], m: [-1, -1, -1, -1], gone: false }; });
      // everyone rolls: the highest goes first (roll again if it's a tie)
      var rolls = ps.map(function () { return 0; }), alive = ps.map(function (p, i) { return i; });
      while (alive.length > 1) {
        alive.forEach(function (i) { rolls[i] = 1 + Math.floor(Math.random() * 6); });
        var hi = Math.max.apply(null, alive.map(function (i) { return rolls[i]; }));
        alive = alive.filter(function (i) { return rolls[i] === hi; });
      }
      return { ps: ps, turn: alive[0], first: { p: alive[0], roll: rolls[alive[0]] }, dice: 0, phase: 'roll', movable: [], last: null, winner: -1, done: [], over: false };
    },
    act: function (st, pi, a) {
      st = JSON.parse(JSON.stringify(st));
      if (a.type === 'gone') {
        st.ps.forEach(function (p, i) { if (p.id === a.id) { p.gone = true; if (st.done.indexOf(i) < 0) p.m = [-1, -1, -1, -1]; } });
        if (!st.over) settle(st);
        if (!st.over && st.ps[st.turn].gone) { st.turn = nextTurn(st, st.turn); st.phase = 'roll'; st.movable = []; }
        return st;
      }
      if (a.type === 'end') { if (st.done.length) { st.over = true; st.phase = 'roll'; st.movable = []; } return st; }
      if (st.over || pi !== st.turn) return st;
      var p = st.ps[pi];
      if (a.type === 'roll' && st.phase === 'roll') {
        st.dice = 1 + Math.floor(Math.random() * 6); st.last = null; st.first = null;
        st.movable = movable(st, pi, st.dice);
        st.phase = st.movable.length ? 'pick' : 'none';
        return st;
      }
      if (a.type === 'pass' && st.phase === 'none') {
        st.phase = 'roll'; st.movable = [];
        if (st.dice !== 6) st.turn = nextTurn(st, pi);
        return st;
      }
      if (a.type === 'move' && st.phase === 'pick') {
        var mi = a.m, opt = options(st, pi, mi, st.dice).filter(function (o) { return o.to === a.to; })[0];
        if (!opt) return st;
        var from = p.m[mi], hit = opt.to < HOME ? who(st, opt.to) : null, cap = null;
        if (hit && hit[0] !== pi) { st.ps[hit[0]].m[hit[1]] = -1; cap = hit; }
        p.m[mi] = opt.to;
        st.last = { p: pi, m: mi, from: from, path: opt.path, cap: cap };
        st.phase = 'roll'; st.movable = [];
        if (p.m.every(function (x) { return x >= HOME; })) {
          st.done.push(pi); if (st.winner < 0) st.winner = pi; st.last.fin = true;
          settle(st); if (!st.over) st.turn = nextTurn(st, pi);
          return st;
        }
        if (st.dice !== 6) st.turn = nextTurn(st, pi);
        return st;
      }
      return st;
    },
    auto: function (st) {
      if (st.over) return null;
      if (st.phase === 'none') return { action: { type: 'pass' }, ms: 1400 };
      if (st.phase === 'pick' && !st.ps[st.turn].bot && st.movable.length === 1) {
        var o = options(st, st.turn, st.movable[0], st.dice);
        if (o.length === 1) return { action: { type: 'move', m: st.movable[0], to: o[0].to }, ms: 750 };
      }
      return null;
    },
    bot: function (st, pi) {
      if (st.phase === 'roll') return { type: 'roll' };
      var p = st.ps[pi], best = null, bs = -1e9;
      st.movable.forEach(function (mi) {
        options(st, pi, mi, st.dice).forEach(function (o) {
          var sc = progress(p.side, o.to) - progress(p.side, p.m[mi]), h = o.to < HOME ? who(st, o.to) : null;
          if (h && h[0] !== pi) sc += 300;
          if (o.to >= HOME) sc += 200;
          if (p.m[mi] === -1) sc += 120;
          if (isStar(o.to)) sc += 25;
          if (o.to === MID) sc += 15;
          sc += Math.random() * 4;
          if (sc > bs) { bs = sc; best = { type: 'move', m: mi, to: o.to }; }
        });
      });
      return best || { type: 'pass' };
    },
    botMs: function (st) { return 850 + (st.last && st.last.path ? 150 * st.last.path.length : 0); },
    mount: mount, draw: draw
  });

  // ---------------------------------------------------------------- the screen
  var cv, ctx, api, el, cur = null, meI = 0, flags = {}, shown = null, anim = null, lastSeq = 0, raf = 0, pickM = -1;
  function copyM(st) { return st.ps.map(function (p) { return p.m.slice(); }); }
  function mount(root, a) {
    api = a; el = root;
    root.innerHTML = '<div class="tg-players"></div><div class="tg-board"><canvas class="ag-canvas" width="450" height="450"></canvas></div>' +
      '<div class="tg-bar"><div class="tg-dicebox"></div><div class="tg-status"></div><button class="btn tg-roll">&#x1F3B2; Roll</button></div><div class="tg-end"></div>';
    cv = root.querySelector('canvas'); ctx = cv.getContext('2d');
    root.querySelector('.tg-roll').addEventListener('click', function () { api.act({ type: 'roll' }); });
    root.querySelector('.tg-end').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b.classList.contains('tg-again')) api.act({ type: 'again' }); if (b && b.classList.contains('tg-finish')) api.act({ type: 'end' }); });
    cv.addEventListener('click', tap);
    size();
  }
  function size() {
    if (!cv) return;
    var w = Math.min(window.innerWidth - 24, 460, window.innerHeight - 290), dpr = window.devicePixelRatio || 1;
    cv.style.width = w + 'px'; cv.style.height = w + 'px'; cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr);
  }
  function draw(st, me, f) {
    cur = st; meI = me; flags = f;
    if (!shown || st.seq < lastSeq || shown.length !== st.ps.length) shown = copyM(st);
    if (st.last && st.seq !== lastSeq && shown[st.last.p][st.last.m] !== st.last.path[st.last.path.length - 1]) {
      if (anim) shown = copyM(st);
      var L = st.last;
      anim = { p: L.p, m: L.m, steps: L.path, cap: L.cap, t0: performance.now() };
      shown[L.p][L.m] = L.from;
      if (L.cap) shown[L.cap[0]][L.cap[1]] = L.path[L.path.length - 1];   // the aggravated marble waits until it is hit
      App.vibrate(15);
    } else if (!anim) shown = copyM(st);
    if (st.phase !== 'pick' || st.turn !== meI) pickM = -1;
    lastSeq = st.seq;
    ui(); loop();
  }
  function name(i) { return i === meI ? 'You' : esc(cur.ps[i].name); }
  function ui() {
    var st = cur, myTurn = st.turn === meI && !st.over && !anim;
    el.querySelector('.tg-players').innerHTML = st.ps.map(function (p, i) {
      var home = p.m.filter(function (x) { return x >= HOME; }).length, pl = st.done.indexOf(i);
      return '<span class="tg-p' + (i === st.turn && !st.over ? ' on' : '') + (p.gone ? ' gone' : '') + '"><i style="background:' + COLORS[p.c].hex + '"></i>' + esc(p.name) + (i === meI && p.name !== 'You' ? ' (you)' : '') + '<b>' + (pl >= 0 && !anim ? MEDAL[pl] : home + '/4 home') + '</b></span>';
    }).join('');
    el.querySelector('.tg-dicebox').innerHTML = App.diceHtml(st.dice || 0, false);
    var msg = '', w = name(st.turn);
    if (st.over && !anim) msg = 'Game over!';
    else if (anim) msg = esc(st.ps[anim.p].name) + ' is moving&hellip;';
    else if (st.first) msg = '&#x1F3B2; ' + w + ' rolled the highest (' + st.first.roll + ') and go' + (st.turn === meI ? '' : 'es') + ' first! ' + (st.turn === meI ? '<b>Roll!</b>' : '');
    else if (st.phase === 'pick') msg = st.turn === meI ? '<b>You rolled ' + st.dice + ' — ' + (pickM >= 0 ? 'tap where it should go.' : 'tap a marble to move.') + '</b>' : w + ' rolled ' + st.dice + '&hellip;';
    else if (st.phase === 'none') msg = w + ' rolled ' + st.dice + ' — no marble can move.' + (st.dice === 6 ? ' Roll again!' : '');
    else {
      var L = st.last;
      if (L && L.fin) msg = '&#x1F389; ' + name(L.p) + ' finished ' + PLACE[st.done.indexOf(L.p)] + '! ';
      else if (L && L.cap) msg = '&#x1F4A5; ' + name(L.p) + ' aggravated ' + (L.cap[0] === meI ? 'you' : esc(st.ps[L.cap[0]].name)) + '! ';
      else if (L && L.path[L.path.length - 1] === MID) msg = '&#x2B50; ' + name(L.p) + ' went into the middle! ';
      if (L && !L.fin && L.p === st.turn && st.dice === 6) msg += 'A six — roll again! ';
      msg += st.turn === meI ? '<b>' + esc(st.ps[st.turn].name) + ' · Your turn — roll!</b>' : esc(st.ps[st.turn].name) + '\'s turn';
    }
    el.querySelector('.tg-status').innerHTML = msg;
    var canRoll = myTurn && st.phase === 'roll', rb = el.querySelector('.tg-roll');
    rb.disabled = !canRoll; rb.classList.toggle('pulse', canRoll);
    var end = '';
    if (!anim && st.over) {
      var place = st.done.indexOf(meI);
      end = '<div class="q-card tg-win"><div class="big-emoji">' + (place === 0 ? '&#x1F3C6;' : '&#x1F389;') + '</div><h2>' +
        (place === 0 ? 'You won!' : esc(st.ps[st.winner].name) + ' won!') + '</h2><ul class="tg-ranks">' +
        st.done.map(function (pi, k) { return '<li>' + MEDAL[k] + ' ' + PLACE[k] + ': ' + name(pi) + '</li>'; }).join('') + '</ul>' +
        '<div class="btn-row">' + (flags.host ? '<button class="btn tg-again">Play again</button>' : '<p class="q-intro">Waiting for the host to start again&hellip;</p>') + '<button class="btn alt tg-home">Leave</button></div></div>';
    } else if (!anim && st.done.length) {
      end = '<div class="q-card tg-place"><p>' + st.done.map(function (pi, k) { return MEDAL[k] + ' ' + name(pi); }).join(' &nbsp; ') +
        '<br>Now playing for ' + PLACE[st.done.length] + ' place!</p>' + (flags.host ? '<button class="btn alt tg-finish">End the game here</button>' : '') + '</div>';
    }
    el.querySelector('.tg-end').innerHTML = end;
  }
  function loop() {
    cancelAnimationFrame(raf);
    (function frame() {
      if (!cur || !document.getElementById('screen-aggravation').classList.contains('active')) return;
      var pulse = cur.phase === 'pick' && cur.turn === meI;
      if (anim) {
        var k = Math.floor((performance.now() - anim.t0) / 150);
        if (k < anim.steps.length) shown[anim.p][anim.m] = anim.steps[k];
        else { shown = copyM(cur); anim = null; ui(); }
      }
      paint();
      if (anim || pulse) raf = requestAnimationFrame(frame);
    })();
  }

  // ---- board geometry: my side is always at the bottom
  function geo() {
    var W = cv.width, R = W * 0.37, sp = R / SIDE, rot = -(cur ? cur.ps[meI].side : 0) * Math.PI / 3;
    return { W: W, c: W / 2, R: R, sp: sp, rot: rot };
  }
  function dirOf(g, side) { var a = Math.PI / 2 + side * Math.PI / 3 + g.rot; return [Math.cos(a), Math.sin(a)]; }
  function corner(g, k) { var a = Math.PI / 2 + k * Math.PI / 3 - Math.PI / 6 + g.rot; return [g.c + g.R * Math.cos(a), g.c + g.R * Math.sin(a)]; }
  function hole(g, a) {
    var s = Math.floor(a / SIDE), j = a % SIDE, A = corner(g, s), B = corner(g, s + 1);
    return [A[0] + (B[0] - A[0]) * j / SIDE, A[1] + (B[1] - A[1]) * j / SIDE];
  }
  function homeXY(g, side, k) {
    var P = hole(g, side * SIDE + 4), Q = hole(g, side * SIDE + 5), d = dirOf(g, side);
    return [(P[0] + Q[0]) / 2 - d[0] * g.sp * (1.25 + k * 1.1), (P[1] + Q[1]) / 2 - d[1] * g.sp * (1.25 + k * 1.1)];
  }
  function baseXY(g, side, k) {
    var P = hole(g, side * SIDE + 7), d = dirOf(g, side), t = [-d[1], d[0]];
    var off = [[-0.55, 1.5], [0.55, 1.5], [-0.55, 2.6], [0.55, 2.6]][k];
    return [P[0] + t[0] * off[0] * g.sp * 1.1 + d[0] * off[1] * g.sp, P[1] + t[1] * off[0] * g.sp * 1.1 + d[1] * off[1] * g.sp];
  }
  function spot(g, side, a, k) {
    if (a === -1) return baseXY(g, side, k);
    if (a === MID) return [g.c, g.c];
    if (a >= HOME) return homeXY(g, side, a - HOME);
    return hole(g, a);
  }
  function holeDot(x, y, r, fill, ring) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = ring || 'rgba(60,40,20,.35)'; ctx.lineWidth = r * 0.25; ctx.stroke();
  }
  function starShape(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.closePath(); ctx.fill(); }
  function marble(x, y, r, col, glow) {
    if (glow) { var gl = 0.5 + 0.5 * Math.sin(performance.now() / 160); ctx.fillStyle = 'rgba(255,215,0,' + (0.4 + 0.35 * gl) + ')'; ctx.beginPath(); ctx.arc(x, y, r * 1.75, 0, 7); ctx.fill(); }
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, col); gr.addColorStop(1, col === '#ffffff' ? '#b9c0cc' : shade(col));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = r * 0.14; ctx.stroke();
  }
  function shade(hex) { var n = parseInt(hex.slice(1), 16), f = 0.6; return 'rgb(' + Math.round((n >> 16) * f) + ',' + Math.round((n >> 8 & 255) * f) + ',' + Math.round((n & 255) * f) + ')'; }
  function sideColour(side) { for (var i = 0; i < cur.ps.length; i++) if (cur.ps[i].side === side && !cur.ps[i].gone) return COLORS[cur.ps[i].c].hex; return null; }

  function paint() {
    var g = geo(), W = g.W, hr = g.sp * 0.32;
    ctx.clearRect(0, 0, W, W);
    // wooden board
    ctx.fillStyle = '#d9a35f'; ctx.beginPath();
    for (var k = 0; k < 6; k++) { var a = Math.PI / 2 + k * Math.PI / 3 - Math.PI / 6 + g.rot; ctx.lineTo(g.c + g.R * 1.3 * Math.cos(a), g.c + g.R * 1.3 * Math.sin(a)); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#9c6a2f'; ctx.lineWidth = g.sp * 0.3; ctx.stroke();
    // coloured triangles for each player's side
    for (var s = 0; s < 6; s++) {
      var col = sideColour(s); if (!col) continue;
      var A = corner(g, s), B = corner(g, s + 1);
      ctx.globalAlpha = 0.22; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(g.c, g.c); ctx.lineTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
    }
    // the star paths and the middle
    ctx.strokeStyle = 'rgba(120,70,20,.35)'; ctx.lineWidth = g.sp * 0.12;
    for (s = 0; s < 6; s++) { var C = corner(g, s); ctx.beginPath(); ctx.moveTo(C[0], C[1]); ctx.lineTo(g.c, g.c); ctx.stroke(); }
    holeDot(g.c, g.c, hr * 1.9, '#5b3a17', '#f2c46d'); starShape(g.c, g.c, hr * 1.4, '#f2c46d');
    // track holes
    for (var i = 0; i < N; i++) {
      var P = hole(g, i), side = Math.floor(i / SIDE), sc = sideColour(side);
      if (isStar(i)) { holeDot(P[0], P[1], hr * 1.45, '#5b3a17', '#f2c46d'); starShape(P[0], P[1], hr * 1.15, '#ffd23f'); }
      else holeDot(P[0], P[1], hr, '#5b3a17', i % SIDE === 5 && sc ? sc : null);
    }
    // homes and bases
    for (s = 0; s < 6; s++) {
      sc = sideColour(s); if (!sc) continue;
      for (k = 0; k < 4; k++) { var H = homeXY(g, s, k), Bs = baseXY(g, s, k); holeDot(H[0], H[1], hr, '#5b3a17', sc); holeDot(Bs[0], Bs[1], hr, '#5b3a17', sc); }
    }
    // marbles
    var mine = cur.phase === 'pick' && cur.turn === meI && !anim;
    cur.ps.forEach(function (p, pi) {
      if (p.gone) return;
      shown[pi].forEach(function (a, mi) {
        var xy = spot(g, p.side, a, mi);
        marble(xy[0], xy[1], g.sp * 0.42, COLORS[p.c].hex, mine && pi === meI && (pickM < 0 ? cur.movable.indexOf(mi) >= 0 : pickM === mi));
      });
    });
    // where the chosen marble can go
    if (mine && pickM >= 0) {
      var t = performance.now() / 200;
      options(cur, meI, pickM, cur.dice).forEach(function (o) {
        var xy = spot(g, cur.ps[meI].side, o.to, pickM);
        ctx.strokeStyle = 'rgba(255,215,0,' + (0.65 + 0.35 * Math.sin(t)) + ')'; ctx.lineWidth = g.sp * 0.18;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], g.sp * 0.62, 0, 7); ctx.stroke();
      });
    }
  }

  // tap a marble, then (if it can go to more than one place) tap where it should go
  function tap(e) {
    if (!cur || cur.phase !== 'pick' || cur.turn !== meI || anim) return;
    var r = cv.getBoundingClientRect(), sc = cv.width / r.width, x = (e.clientX - r.left) * sc, y = (e.clientY - r.top) * sc, g = geo(), p = cur.ps[meI];
    function near(list, xyOf, lim) { var best = null, bd = lim; list.forEach(function (it) { var q = xyOf(it), d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = it; } }); return best; }
    if (pickM >= 0) {
      var opts = options(cur, meI, pickM, cur.dice);
      var o = near(opts, function (o) { return spot(g, p.side, o.to, pickM); }, g.sp * 1.1);
      if (o) { var m = pickM; pickM = -1; api.act({ type: 'move', m: m, to: o.to }); return; }
    }
    var mi = near(cur.movable, function (i) { return spot(g, p.side, p.m[i], i); }, g.sp * 1.3);
    if (mi === null) { if (pickM >= 0) { pickM = -1; ui(); paint(); } return; }
    var list = options(cur, meI, mi, cur.dice);
    if (list.length === 1) { pickM = -1; api.act({ type: 'move', m: mi, to: list[0].to }); return; }
    pickM = mi; ui(); loop();
  }

  window.addEventListener('resize', function () { if (document.getElementById('screen-aggravation').classList.contains('active')) { size(); if (cur) paint(); } });
  document.getElementById('ag-help-btn').addEventListener('click', function () {
    App.modal('<h2>Aggravation</h2><p><b>Goal:</b> move all four of your marbles from your <b>base</b> round the board and into your <b>home</b>. 2 to 6 players: red, pink, blue, white, green and yellow.</p>' +
      '<p>Everyone rolls first and the <b>highest number</b> goes first, then play goes clockwise. Roll a <b>6</b> and you get another turn.</p>' +
      '<p>Roll a <b>1</b> or a <b>6</b> to move a marble out of your base onto your start hole. After that, every hole counts as one move, empty or not.</p>' +
      '<p>You can jump over other players\' marbles, but <b>not your own</b>. End your move on someone else\'s marble and it is <b>aggravated</b>: it goes back to its base. Marbles in a base or home are safe.</p>' +
      '<p><b>Stars:</b> land on a star by exact count, and on your next turn you can hop from star to star towards your home (each hop is one move), then leave the stars with any moves left.</p>' +
      '<p><b>The middle:</b> from a star, you can go into the middle by exact count. To come out you need a <b>1</b>, and then you choose any star. You can still be aggravated on a star or in the middle.</p>' +
      '<p>Get every marble into your home by <b>exact count</b>, and remember you can\'t jump your own marbles. If no marble can make its whole move, your turn ends.</p>' +
      '<p>First to get all four home wins, and the others play on for the next places.</p>' +
      '<p><b>Moving:</b> tap a glowing marble. If it can go to more than one place, the places light up: tap the one you want.</p>' +
      '<p><b>With friends:</b> one phone taps <b>Start a game</b>, the others tap <b>Join a game</b> (2 to 6 players, same Wi-Fi). The phone that started the game can add computers. Or play against 1 to 5 computers.</p>');
  });
  App.screens.aggravation = {
    onShow: function () { game.show(); size(); if (cur) paint(); },
    onHide: function () { game.hide(); cur = null; shown = null; anim = null; lastSeq = 0; pickM = -1; },
    homeSub: function () { return 'Marbles, stars and shortcuts'; }
  };
  App.aggravation = { game: game, options: options, rel: rel, start: start, N: N, MID: MID, HOME: HOME };
})();

