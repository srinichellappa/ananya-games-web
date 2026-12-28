/* Ludo for 2 to 4 phones on the same Wi-Fi, or against the computer.
   Each player has 4 tokens in their yard. Roll a 6 to bring a token out, then race it once round the
   board and up your own coloured path to the middle. Land on someone else's token to send it home
   (not on the star squares or the start squares — those are safe). A 6, a capture or getting a token
   home gives you another turn. First to get all 4 tokens home wins; the others play on for 2nd and 3rd. */
(function () {
  'use strict';
  var esc = App.esc;
  var COL = ['#e5484d', '#2bb673', '#f5b800', '#2f7fd8'], CNAME = ['Red', 'Green', 'Yellow', 'Blue'];
  var LIGHT = ['#ffd6d8', '#d2f3e2', '#fff0b8', '#d6e6fb'];
  // the 52 squares round the board (column, row on a 15×15 grid), starting at Red's start square
  var TRACK = [];
  (function () {
    var seg = function (c, r, dc, dr, n) { for (var i = 0; i < n; i++) TRACK.push([c + dc * i, r + dr * i]); };
    seg(1, 6, 1, 0, 5); seg(6, 5, 0, -1, 6); TRACK.push([7, 0]);
    seg(8, 0, 0, 1, 6); seg(9, 6, 1, 0, 6); TRACK.push([14, 7]);
    seg(14, 8, -1, 0, 6); seg(8, 9, 0, 1, 6); TRACK.push([7, 14]);
    seg(6, 14, 0, -1, 6); seg(5, 8, -1, 0, 6); TRACK.push([0, 7]); TRACK.push([0, 6]);
  })();
  // the list above starts at (1,6); Red starts there, then Green, Yellow and Blue a quarter of the way round each
  var START = [0, 13, 26, 39], SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
  var HOMECOL = [[[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]], [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]], [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]], [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]];
  var YARD = [[0, 0], [9, 0], [9, 9], [0, 9]], CENTRE = [[6, 7], [7, 6], [8, 7], [7, 8]];

  function absOf(col, s) { return s >= 0 && s <= 50 ? (START[col] + s) % 52 : -1; }
  function canMove(t, d) { return t === -1 ? d === 6 : t >= 0 && t + d <= 56; }
  function nextTurn(st, from) {
    for (var k = 1; k <= st.ps.length; k++) { var i = (from + k) % st.ps.length; if (!st.ps[i].gone && st.done.indexOf(i) < 0) return i; }
    return from;
  }
  // after the first player gets all 4 home the others play on; the game is over when one is left
  function settle(st) {
    var left = st.ps.map(function (p, i) { return i; }).filter(function (i) { return !st.ps[i].gone && st.done.indexOf(i) < 0; });
    if (left.length > 1) return;
    st.over = true; st.phase = 'roll'; st.movable = [];
    if (left.length) { st.done.push(left[0]); if (st.winner < 0) st.winner = left[0]; }
  }
  var PLACE = ['1st', '2nd', '3rd', '4th'], MEDAL = ['&#x1F947;', '&#x1F948;', '&#x1F949;', '&#x1F40C;'];

  var game = App.TurnGame({
    id: 'ludo', title: 'Ludo', body: document.getElementById('ld-body'), tag: document.getElementById('ld-tag'), tagText: '2–4 players',
    intro: 'Roll a 6 to come out, race round the board and get all 4 puffins home first!',
    roomBots: true,
    colors: CNAME.map(function (n, i) { return { name: n, hex: COL[i] }; }),
    botOrder: function (c) { return [(c + 2) % 4, (c + 1) % 4, (c + 3) % 4]; },   // the first computer sits opposite
    // turns go clockwise round the board, starting with the player who set up the game
    seat: function (ps) { var c0 = ps[0].color; return ps.slice().sort(function (a, b) { return (a.color - c0 + 4) % 4 - (b.color - c0 + 4) % 4; }); },
    init: function (players) {
      return { ps: players.map(function (p) { return { id: p.id, name: p.name, bot: !!p.bot, col: p.color, tok: [-1, -1, -1, -1], gone: false }; }),
        turn: 0, dice: 0, phase: 'roll', movable: [], last: null, winner: -1, done: [], over: false };
    },
    act: function (st, pi, a) {
      st = JSON.parse(JSON.stringify(st));
      if (a.type === 'gone') {
        st.ps.forEach(function (p, i) { if (p.id === a.id) { p.gone = true; if (st.done.indexOf(i) < 0) p.tok = [-1, -1, -1, -1]; } });
        if (!st.over) settle(st);
        if (!st.over && st.ps[st.turn].gone) { st.turn = nextTurn(st, st.turn); st.phase = 'roll'; st.movable = []; }
        return st;
      }
      if (a.type === 'end') { if (st.done.length) { st.over = true; st.phase = 'roll'; st.movable = []; } return st; }
      if (st.over || pi !== st.turn) return st;
      var p = st.ps[pi];
      if (a.type === 'roll' && st.phase === 'roll') {
        var d = 1 + Math.floor(Math.random() * 6);
        st.dice = d; st.last = null;
        st.movable = [0, 1, 2, 3].filter(function (i) { return canMove(p.tok[i], d); });
        st.phase = st.movable.length ? 'pick' : 'none';
        return st;
      }
      if (a.type === 'pass' && st.phase === 'none') {
        st.phase = 'roll'; st.movable = []; st.turn = nextTurn(st, pi);
        return st;
      }
      if (a.type === 'pick' && st.phase === 'pick' && st.movable.indexOf(a.i) >= 0) {
        var i = a.i, from = p.tok[i], to = from === -1 ? 0 : from + st.dice, caps = [];
        p.tok[i] = to;
        var ab = absOf(p.col, to);
        if (ab >= 0 && SAFE.indexOf(ab) < 0) {
          st.ps.forEach(function (q, qi) {
            if (qi === pi || q.gone) return;
            q.tok.forEach(function (t, ti) { if (absOf(q.col, t) === ab) { q.tok[ti] = -1; caps.push([qi, ti]); } });
          });
        }
        st.last = { p: pi, t: i, from: from, to: to, caps: caps };
        if (p.tok.every(function (t) { return t === 56; })) {
          st.done.push(pi); if (st.winner < 0) st.winner = pi; st.last.fin = true; st.phase = 'roll'; st.movable = [];
          settle(st); if (!st.over) st.turn = nextTurn(st, pi);
          return st;
        }
        var again = st.dice === 6 || caps.length || to === 56;
        st.phase = 'roll'; st.movable = [];
        if (!again) st.turn = nextTurn(st, pi);
        return st;
      }
      return st;
    },
    // nothing can move: the host passes the turn after a moment. One token can move: it goes by itself.
    auto: function (st) {
      if (st.phase === 'none') return { action: { type: 'pass' }, ms: 1300 };
      if (st.phase === 'pick' && st.movable.length === 1 && !st.ps[st.turn].bot) return { action: { type: 'pick', i: st.movable[0] }, ms: 700 };
      return null;
    },
    bot: function (st, pi) {
      if (st.phase === 'roll') return { type: 'roll' };
      var p = st.ps[pi], d = st.dice, best = st.movable[0], bs = -1e9;
      st.movable.forEach(function (i) {
        var from = p.tok[i], to = from === -1 ? 0 : from + d, ab = absOf(p.col, to), sc = to;
        if (to === 56) sc += 200;
        if (from === -1) sc += 120;
        if (ab >= 0 && SAFE.indexOf(ab) < 0) st.ps.forEach(function (q, qi) { if (qi !== pi) q.tok.forEach(function (t) { if (absOf(q.col, t) === ab) sc += 300; }); });
        if (ab >= 0 && SAFE.indexOf(ab) >= 0) sc += 40;
        if (sc > bs) { bs = sc; best = i; }
      });
      return { type: 'pick', i: best };
    },
    mount: mount, draw: draw
  });

  // ---------------------------------------------------------------- the screen
  var cv, ctx, api, el, cur = null, meI = 0, flags = {}, shown = null, anim = null, lastSeq = 0, raf = 0;
  function mount(root, a) {
    api = a; el = root;
    root.innerHTML = '<div class="tg-players"></div><div class="tg-board"><canvas class="ld-canvas" width="450" height="450"></canvas></div>' +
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
  function copyToks(st) { return st.ps.map(function (p) { return p.tok.slice(); }); }
  function draw(st, me, f) {
    cur = st; meI = me; flags = f;
    if (!shown || st.seq < lastSeq || shown.length !== st.ps.length) shown = copyToks(st);
    if (st.last && st.seq !== lastSeq && shown[st.last.p][st.last.t] !== st.last.to) {
      var L = st.last, steps = [];
      if (L.from === -1) steps.push(0); else for (var s = L.from + 1; s <= L.to; s++) steps.push(s);
      anim = { p: L.p, t: L.t, steps: steps, caps: L.caps, t0: performance.now() };
      shown[L.p][L.t] = L.from;
      App.vibrate(15);
    } else if (!anim) shown = copyToks(st);
    lastSeq = st.seq;
    ui(); loop();
  }
  function ui() {
    var st = cur, myTurn = st.turn === meI && !st.over && !anim;
    el.querySelector('.tg-players').innerHTML = st.ps.map(function (p, i) {
      var home = p.tok.filter(function (t) { return t === 56; }).length;
      var pl = st.done.indexOf(i);
      return '<span class="tg-p' + (i === st.turn && !st.over ? ' on' : '') + (p.gone ? ' gone' : '') + '"><i style="background:' + COL[p.col] + '"></i>' + esc(p.name) + (i === meI && p.name !== 'You' ? ' (you)' : '') + '<b>' + (pl >= 0 && !anim ? MEDAL[pl] : home + '/4 home') + '</b></span>';
    }).join('');
    el.querySelector('.tg-dicebox').innerHTML = App.diceHtml(st.dice || 0, false);
    var msg = '', who = esc(st.ps[st.turn].name);
    if (st.over && !anim) msg = 'Game over!';
    else if (anim) msg = esc(st.ps[anim.p].name) + ' is moving&hellip;';
    else if (st.phase === 'pick') msg = st.turn === meI ? '<b>You rolled ' + st.dice + ' — tap a puffin to move.</b>' : who + ' rolled ' + st.dice + '&hellip;';
    else if (st.phase === 'none') msg = (st.turn === meI ? 'You' : who) + ' rolled ' + st.dice + ' — no puffin can move.';
    else {
      var L = st.last;
      if (L && L.fin) msg = '&#x1F389; ' + (L.p === meI ? 'You' : esc(st.ps[L.p].name)) + ' finished ' + PLACE[st.done.indexOf(L.p)] + '! ';
      else if (L && L.caps.length) msg = '&#x1F4A5; ' + esc(st.ps[L.p].name) + ' sent a puffin home! ';
      else if (L && L.to === 56) msg = '&#x1F3E0; ' + esc(st.ps[L.p].name) + ' got a puffin home! ';
      if (L && !L.fin && L.p === st.turn && (st.dice === 6 || L.caps.length || L.to === 56)) msg += 'Roll again! ';
      msg += st.turn === meI ? '<b>' + who + ' · Your turn — roll!</b>' : who + '\'s turn';
    }
    el.querySelector('.tg-status').innerHTML = msg;
    var canRoll = myTurn && st.phase === 'roll', rb = el.querySelector('.tg-roll');
    rb.disabled = !canRoll; rb.classList.toggle('pulse', canRoll);
    var end = '';
    if (!anim && st.over) {
      var place = st.done.indexOf(meI);
      end = '<div class="q-card tg-win"><div class="big-emoji">' + (place === 0 ? '&#x1F3C6;' : '&#x1F389;') + '</div><h2>' +
        (place === 0 ? 'You won!' : esc(st.ps[st.winner].name) + ' won!') + '</h2><ul class="tg-ranks">' +
        st.done.map(function (pi, k) { return '<li>' + MEDAL[k] + ' ' + PLACE[k] + ': ' + (pi === meI ? 'You' : esc(st.ps[pi].name)) + '</li>'; }).join('') + '</ul>' +
        '<div class="btn-row">' + (flags.host ? '<button class="btn tg-again">Play again</button>' : '<p class="q-intro">Waiting for the host to start again&hellip;</p>') + '<button class="btn alt tg-home">Leave</button></div></div>';
    } else if (!anim && st.done.length) {
      end = '<div class="q-card tg-place"><p>' + st.done.map(function (pi, k) { return MEDAL[k] + ' ' + (pi === meI ? 'You' : esc(st.ps[pi].name)); }).join(' &nbsp; ') +
        '<br>Now playing for ' + PLACE[st.done.length] + ' place!</p>' + (flags.host ? '<button class="btn alt tg-finish">End the game here</button>' : '') + '</div>';
    }
    el.querySelector('.tg-end').innerHTML = end;
  }
  function loop() {
    cancelAnimationFrame(raf);
    (function frame() {
      if (!cur || !document.getElementById('screen-ludo').classList.contains('active')) return;
      var pulse = cur.phase === 'pick' && cur.turn === meI;
      if (anim) {
        var k = Math.floor((performance.now() - anim.t0) / 160);
        if (k < anim.steps.length) shown[anim.p][anim.t] = anim.steps[k];
        else { shown = copyToks(cur); anim = null; ui(); }
      }
      paint();
      if (anim || pulse) raf = requestAnimationFrame(frame);
    })();
  }
  // where a token is drawn, in grid units
  function spot(col, s, t) {
    if (s === -1) { var y = YARD[col]; return [y[0] + 1.75 + (t % 2) * 2.5, y[1] + 1.75 + Math.floor(t / 2) * 2.5]; }
    if (s <= 50) { var c = TRACK[absOf(col, s)]; return [c[0] + 0.5, c[1] + 0.5]; }
    if (s <= 55) { var h = HOMECOL[col][s - 51]; return [h[0] + 0.5, h[1] + 0.5]; }
    var ce = CENTRE[col]; return [ce[0] + 0.5 + ((t % 2) - 0.5) * 0.45, ce[1] + 0.5 + (Math.floor(t / 2) - 0.5) * 0.45];
  }
  function paint() {
    var W = cv.width, u = W / 15;
    ctx.clearRect(0, 0, W, W);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, W);
    // yards
    YARD.forEach(function (y, c) {
      ctx.fillStyle = COL[c]; ctx.fillRect(y[0] * u, y[1] * u, 6 * u, 6 * u);
      ctx.fillStyle = '#fff'; rr(y[0] * u + u * 0.8, y[1] * u + u * 0.8, 4.4 * u, 4.4 * u, u * 0.6); ctx.fill();
      for (var t = 0; t < 4; t++) { var p = spot(c, -1, t); ctx.fillStyle = LIGHT[c]; ctx.beginPath(); ctx.arc(p[0] * u, p[1] * u, u * 0.62, 0, 7); ctx.fill(); ctx.strokeStyle = COL[c]; ctx.lineWidth = u * 0.08; ctx.stroke(); }
    });
    // track
    TRACK.forEach(function (c, i) {
      var st = START.indexOf(i);
      ctx.fillStyle = st >= 0 ? COL[st] : '#ffffff'; ctx.fillRect(c[0] * u, c[1] * u, u, u);
      ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 1; ctx.strokeRect(c[0] * u + 0.5, c[1] * u + 0.5, u - 1, u - 1);
      if (SAFE.indexOf(i) >= 0) star(c[0] * u + u / 2, c[1] * u + u / 2, u * 0.3, st >= 0 ? '#ffffff' : '#c9ccd6');
    });
    HOMECOL.forEach(function (hc, c) { hc.forEach(function (h) { ctx.fillStyle = COL[c]; ctx.fillRect(h[0] * u, h[1] * u, u, u); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.strokeRect(h[0] * u + 0.5, h[1] * u + 0.5, u - 1, u - 1); }); });
    // the middle: four triangles
    var m = [[6, 6], [9, 6], [9, 9], [6, 9]], cx = 7.5 * u, cy = 7.5 * u;
    [[m[3], m[0]], [m[0], m[1]], [m[1], m[2]], [m[2], m[3]]].forEach(function (e, c) {
      ctx.fillStyle = COL[c]; ctx.beginPath(); ctx.moveTo(e[0][0] * u, e[0][1] * u); ctx.lineTo(e[1][0] * u, e[1][1] * u); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
    });
    // tokens
    var pulse = cur.phase === 'pick' && cur.turn === meI && !anim, at = {};
    cur.ps.forEach(function (p, pi) {
      if (p.gone) return;
      shown[pi].forEach(function (s, t) {
        var xy = spot(p.col, s, t), key = s >= 0 && s <= 50 ? 'a' + absOf(p.col, s) : s > 50 && s < 56 ? 'h' + p.col + s : null;
        if (key) { var k = at[key] = (at[key] || 0) + 1; if (k > 1) { xy = [xy[0] + (k % 2 ? 0.18 : -0.18), xy[1] - 0.15 * (k - 1)]; } }
        var mv = pulse && pi === meI && cur.movable.indexOf(t) >= 0;
        token(xy[0] * u, xy[1] * u, u * (s === 56 ? 0.26 : 0.42), COL[p.col], mv);
      });
    });
  }
  function token(x, y, r, col, mv) {
    if (mv) { var g = 0.5 + 0.5 * Math.sin(performance.now() / 160); ctx.fillStyle = 'rgba(255,215,0,' + (0.35 + 0.35 * g) + ')'; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, 7); ctx.fill(); }
    App.tgPuffin(ctx, x, y, r, col);
  }
  function star(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.closePath(); ctx.fill(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // tap a puffin to move it
  function tap(e) {
    if (!cur || cur.phase !== 'pick' || cur.turn !== meI || anim) return;
    var r = cv.getBoundingClientRect(), u = r.width / 15, x = (e.clientX - r.left) / u, y = (e.clientY - r.top) / u;
    var p = cur.ps[meI], best = -1, bd = 1.1;
    cur.movable.forEach(function (t) { var s = spot(p.col, p.tok[t], t), d = Math.hypot(s[0] - x, s[1] - y); if (d < bd) { bd = d; best = t; } });
    if (best >= 0) api.act({ type: 'pick', i: best });
  }

  window.addEventListener('resize', function () { if (document.getElementById('screen-ludo').classList.contains('active')) { size(); if (cur) paint(); } });
  document.getElementById('ld-help-btn').addEventListener('click', function () {
    App.modal('<h2>Ludo</h2><p>Everyone has <b>4 puffins</b> in their corner. Roll a <b>6</b> to bring a puffin out onto your start square.</p>' +
      '<p>Move your puffins all the way round the board, then up your own coloured path into the middle. You need the exact number to get home.</p>' +
      '<p>Land on another player\'s puffin to <b>send it back</b> to their corner — but puffins on a <b>star</b> or a coloured start square are safe.</p>' +
      '<p>Rolling a <b>6</b>, sending a puffin back, or getting a puffin home gives you <b>another turn</b>. First to get all 4 puffins home wins, and the others <b>play on</b> for 2nd and 3rd place.</p>' +
      '<p><b>With friends:</b> one phone taps <b>Start a game</b>, the others tap <b>Join a game</b> (2 to 4 players, same Wi-Fi). While choosing colours, the phone that started the game can tap <b>Add a computer</b> to fill the empty places. Or play against 1 to 3 computers.</p><p><b>Colours:</b> every player chooses red, green, yellow or blue before the game starts.</p>');
  });
  App.screens.ludo = {
    onShow: function () { game.show(); size(); if (cur) paint(); },
    onHide: function () { game.hide(); cur = null; shown = null; anim = null; lastSeq = 0; },
    homeSub: function () { return 'Race your 4 puffins home'; }
  };
  App.ludo = { game: game, TRACK: TRACK, START: START, absOf: absOf };
})();

