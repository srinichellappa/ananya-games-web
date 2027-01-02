/* Snakes & Ladders for 2 to 4 phones on the same Wi-Fi, or against the computer.
   Squares 1 to 100 wind up the board. Roll the dice and move your puffin: climb the ladders, slide down
   the snakes. You need the exact number to land on 100 (too many and you stay put). A 6 rolls again.
   When someone reaches 100 the others play on for 2nd and 3rd place (the host can end the game there). */
(function () {
  'use strict';
  var esc = App.esc;
  var JUMPS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100,          // ladders
    16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };         // snakes
  var COLORS = [{ name: 'Red', hex: '#e5484d' }, { name: 'Blue', hex: '#2f7fd8' }, { name: 'Green', hex: '#2bb673' }, { name: 'Yellow', hex: '#ffd21f' }, { name: 'Purple', hex: '#8a4fd8' },
    { name: 'Orange', hex: '#ff7a1a' }, { name: 'White', hex: '#ffffff' }, { name: 'Pink', hex: '#ff7ac0' }, { name: 'Black', hex: '#26262e' }];
  var COLS = COLORS.map(function (c) { return c.hex; });
  var SN = { 16: '#7ed957', 47: '#ff8a3d', 49: '#b07cff', 56: '#4fc3ff', 62: '#ff4f9a', 64: '#ffd23f', 87: '#2bb673', 93: '#e5484d', 95: '#8a5ac8', 98: '#2f7fd8' };

  function cell(n) { // square number -> board column/row (row 0 at the top)
    var i = n - 1, r = Math.floor(i / 10), c = i % 10;
    if (r % 2) c = 9 - c;
    return { c: c, r: 9 - r };
  }

  // two dhaya kattai: add the dots (0 to 3 on each); two blank sides make 12, which throws again.
  function isKattai(st) { return !!(st && st.opts && st.opts.dice === 'kattai'); }
  function kattai() { var a = Math.floor(Math.random() * 4), b = Math.floor(Math.random() * 4); return { k: [a, b], d: a + b || 12 }; }
  function again(st, d) { return isKattai(st) ? d === 12 : d === 6; }
  function nextTurn(st, from) {
    for (var k = 1; k <= st.ps.length; k++) { var i = (from + k) % st.ps.length; if (!st.ps[i].gone && st.done.indexOf(i) < 0) return i; }
    return from;
  }
  // the game is over when only one puffin is still on the way: it gets the last place
  function settle(st) {
    var left = st.ps.map(function (p, i) { return i; }).filter(function (i) { return !st.ps[i].gone && st.done.indexOf(i) < 0; });
    if (left.length > 1) return;
    st.over = true;
    if (left.length) { st.done.push(left[0]); if (st.winner < 0) st.winner = left[0]; }
  }
  function prepared(st){
    var r=st.nextRoll;if(!r||r.seq!==st.seq)return null;
    if(isKattai(st))return Array.isArray(r.k)&&r.k.length===2&&r.k.every(k=>Number.isInteger(k)&&k>=0&&k<=3)&&r.d===(r.k[0]+r.k[1]||12)?r:null;
    return Number.isInteger(r.d)&&r.d>=1&&r.d<=6?r:null;
  }
  function applyAction(st,pi,a){
      st = JSON.parse(JSON.stringify(st));
      if (a.type === 'gone') {
        st.ps.forEach(function (p) { if (p.id === a.id) p.gone = true; });
        if (!st.over) settle(st);
        if (!st.over && st.ps[st.turn].gone) st.turn = nextTurn(st, st.turn);
        return st;
      }
      if (a.type === 'end') { if (st.done.length) st.over = true; return st; }
      if (a.type !== 'roll' || pi !== st.turn || st.over) return st;
      var d, p = st.ps[pi], from = p.pos;
      var roll=prepared(st);delete st.nextRoll;
      if (isKattai(st)) { var kt=roll||kattai();d=kt.d;st.k=kt.k; } else d=roll?roll.d:1+Math.floor(Math.random()*6);
      var mid = from + d, to = mid;
      if (mid > 100) { mid = from; to = from; }
      else if (JUMPS[mid]) to = JUMPS[mid];
      p.pos = to; st.dice = d;
      st.last = { p: pi, from: from, mid: mid, to: to, d: d, kind: to > mid ? 'ladder' : to < mid ? 'snake' : (mid === from && d ? 'stay' : '') };
      if (to === 100) {
        st.done.push(pi); if (st.winner < 0) st.winner = pi;
        settle(st); if (!st.over) st.turn = nextTurn(st, pi);
      } else if (!again(st, d)) st.turn = nextTurn(st, pi);
      return st;
  }
  var PLACE = ['1st', '2nd', '3rd', '4th'], MEDAL = ['&#x1F947;', '&#x1F948;', '&#x1F949;', '&#x1F40C;'];
  var game = App.TurnGame({
    id: 'snakes', title: 'Snakes & Ladders', body: document.getElementById('sl-body'), tag: document.getElementById('sl-tag'), tagText: 'Roll the dice',
    intro: 'Race your puffin to square 100. Climb the ladders, dodge the snakes!',
    colors: COLORS,
    roomBots: true,
    syncAnimation: true,
    options: [{ key: 'dice', label: 'Roll with', def: 'dice', choices: [['dice', '&#x1F3B2; Dice'], ['kattai', 'Dhaya kattai']] }],
    init: function (players) {
      return { ps: players.map(function (p) { return { id: p.id, name: p.name, bot: !!p.bot, c: p.color, pos: 0, gone: false }; }), turn: 0, dice: 0, last: null, winner: -1, done: [], over: false };
    },
    prepareRoll:function(st){
      delete st.nextRoll;if(st.over)return;
      var result=isKattai(st)?kattai():{d:1+Math.floor(Math.random()*6)};
      st.nextRoll=Object.assign({seq:st.seq},result);
    },
    previewRoll:function(st,pi,a){return a.type==='roll'&&pi===st.turn&&!st.over&&prepared(st)?applyAction(st,pi,a):null;},
    act:applyAction,
    bot: function () { return { type: 'roll' }; },
    // the computer waits until the last puffin has finished moving and sliding
    botMs: function (st) { var L = st.last; return 850 + (L ? 170 * Math.max(0, L.mid - L.from) + (L.to !== L.mid ? 700 : 0) : 0); },
    mount: mount, draw: draw
  });

  // ---------------------------------------------------------------- the screen
  var cv, ctx, api, el, shown = null, anim = null, lastSeq = 0, boardCache = null;
  function mount(root, a) {
    api = a; el = root;
    root.innerHTML = '<div class="tg-players"></div><div class="tg-board"><canvas class="sl-canvas" width="400" height="400"></canvas></div>' +
      '<div class="tg-bar"><div class="tg-dicebox"></div><div class="tg-status"></div><button class="btn tg-roll">&#x1F3B2; Roll</button></div><div class="tg-end"></div>';
    cv = root.querySelector('canvas'); ctx = cv.getContext('2d');boardCache=null;
    holdToRoll(root);
    root.querySelector('.tg-end').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('tg-again')) api.act({ type: 'again' });
      if (b.classList.contains('tg-finish')) api.act({ type: 'end' });
    });
    size();
  }
  function size() {
    if (!cv) return;
    var w = Math.max(1,Math.min(window.innerWidth - 24, 460, window.innerHeight - 290)), dpr = window.devicePixelRatio || 1;
    cv.style.width = w + 'px'; cv.style.height = w + 'px';
    var px=Math.round(w*dpr);if(cv.width!==px||cv.height!==px){cv.width=px;cv.height=px;boardCache=null;}
  }
  var cur = null, meI = 0, flags = {};
  function draw(st, me, f) {
    cur = st; meI = me; flags = f;
    if (!shown) shown = st.ps.map(function (p) { return p.pos; });
    if (f.correctPrediction || st.seq < lastSeq || st.ps.length !== shown.length) {anim=null;shown=st.ps.map(function(p){return p.pos;});}
    // animate the move that just happened: step square by square, then slide along the ladder or snake
    if (st.last && st.seq !== lastSeq && shown[st.last.p] !== st.last.to) {
      // The latest authoritative state always corrects all other puffins, even
      // if a slower client skipped a frame or received the next move early.
      shown=st.ps.map(function(p){return p.pos;});
      var L = st.last, steps = [];
      for (var s = L.from + 1; s <= L.mid && L.mid !== L.from; s++) steps.push(s);
      anim = { p: L.p, to: L.to, steps: steps, slide: L.to !== L.mid ? [L.mid, L.to] : null, t0: performance.now() - Math.max(0,f.animationAgeMs||0) };
      shown[L.p] = L.from;
      App.vibrate(15);
    } else if (!anim) shown = st.ps.map(function (p) { return p.pos; });
    lastSeq = st.seq;
    ui(); loop();
  }
  function ui() {
    var st = cur, myTurn = canRoll();
    el.querySelector('.tg-players').innerHTML = st.ps.map(function (p, i) {
      return '<span class="tg-p' + (i === st.turn && !st.over ? ' on' : '') + (p.gone ? ' gone' : '') + '"><i style="background:' + COLS[p.c] + '"></i>' + esc(p.name) + (i === meI && p.name !== 'You' ? ' (you)' : '') + '<b>' + (st.done.indexOf(i) >= 0 && shown[i] === p.pos ? MEDAL[st.done.indexOf(i)] : p.pos || 'start') + '</b></span>';
    }).join('');
    if (!spin) el.querySelector('.tg-dicebox').innerHTML = isKattai(st) ? App.kattaiHtml(st.k, st.dice, false) : App.diceHtml(st.dice || 0, false);
    var L = st.last, msg = '';
    if (spin) msg = '<b>Let go to throw!</b>';
    else if (st.over && !anim) msg = 'Game over!';
    else if (anim) msg = esc(st.ps[anim.p].name) + (isKattai(st) ? ' threw ' : ' rolled ') + st.dice + '&hellip;';
    else if(flags.predictionPending)msg='Roll sent · waiting for confirmation…';
    else {
      if (L && L.to === 100) msg = '&#x1F389; ' + esc(st.ps[L.p].name) + ' finished ' + PLACE[st.done.indexOf(L.p)] + '! ';
      else if (L) msg = (L.kind === 'ladder' ? '&#x1FA9C; ' + esc(st.ps[L.p].name) + ' climbed a ladder! ' : L.kind === 'snake' ? '&#x1F40D; ' + esc(st.ps[L.p].name) + ' slid down a snake! ' : L.kind === 'stay' ? 'Too many — ' + esc(st.ps[L.p].name) + ' stays put. ' : '') +
        (again(st, L.d) && st.turn === L.p ? (isKattai(st) ? 'A ' + L.d + ' — throw again! ' : 'A six — roll again! ') : '');
      msg += st.turn === meI ? '<b>' + esc(st.ps[st.turn].name) + ' · Your turn — hold the button to spin!</b>' : esc(st.ps[st.turn].name) + '\'s turn';
    }
    el.querySelector('.tg-status').innerHTML = msg;
    var rb = el.querySelector('.tg-roll'); rb.disabled = !myTurn; rb.classList.toggle('pulse', myTurn && !spin);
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

  // Hold the Roll button (or the dice) and the dice spins; let go and it lands on a random number.
  // A quick tap spins it for half a second.
  var spin = null;
  function canRoll() { return !!cur && cur.turn === meI && !cur.over && !anim && !api.rolling(); }
  function stopSpin() { if (spin) { clearInterval(spin.tick); clearTimeout(spin.end); spin = null; } }
  function startSpin() {
    if (spin || api.rolling() || !canRoll()) return;
    var face = 0, box = el.querySelector('.tg-dicebox');
    function turn() {
      if (!canRoll()) { stopSpin(); if (cur) ui(); return; }
      if (isKattai(cur)) { var kt = kattai(); box.innerHTML = App.kattaiHtml(kt.k, '', true); return; }
      var f; do { f = 1 + Math.floor(Math.random() * 6); } while (f === face);
      face = f;
      if (!box.firstChild || !box.firstChild.classList.contains('spin')) { box.innerHTML = App.diceHtml(f, false); box.firstChild.classList.add('spin'); return; }
      var t = document.createElement('div'); t.innerHTML = App.diceHtml(f, false); box.firstChild.innerHTML = t.firstChild.innerHTML;
    }
    spin = { t0: Date.now(), tick: setInterval(turn, 75), end: null };
    turn(); if (spin) { App.vibrate(10); ui(); }
  }
  function letGo() {
    if (!spin || spin.end) return;
    if (!api.isHost()) {
      stopSpin();
      if (cur) ui();
      if (canRoll()) api.act({ type: 'roll' });
      return;
    }
    spin.end = setTimeout(function () { stopSpin(); if (canRoll()) api.act({ type: 'roll' }); else if (cur) ui(); }, Math.max(0, 220 - (Date.now() - spin.t0)));
  }
  function holdToRoll(root) {
    [root.querySelector('.tg-roll'), root.querySelector('.tg-dicebox')].forEach(function (b) {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); startSpin(); });
      b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
    window.addEventListener('pointerup', letGo); window.addEventListener('pointercancel', letGo); window.addEventListener('blur', letGo);
    // a click without a finger or mouse (keyboard, screen reader)
    root.querySelector('.tg-roll').addEventListener('click', function (e) { if (e.detail === 0 && !spin) { startSpin(); letGo(); } });
  }

  var raf = 0;
  function loop() {
    cancelAnimationFrame(raf);
    var first=true;
    (function frame() {
      if (!cur || !document.getElementById('screen-snakes').classList.contains('active')) return;
      var dirty=first;first=false;
      if(anim){
        var t=(performance.now()-anim.t0)/170,k=Math.floor(t);
        if(k<anim.steps.length){var pos=anim.steps[Math.max(0,k)];if(shown[anim.p]!==pos){shown[anim.p]=pos;dirty=true;}}
        else if(anim.slide&&t<anim.steps.length+4){anim.slideT=(t-anim.steps.length)/4;shown[anim.p]=anim.slide[0];dirty=true;}
        else{shown[anim.p]=cur.ps[anim.p].pos;anim=null;dirty=true;ui();}
      }
      if(dirty)paint();
      if(anim)raf=requestAnimationFrame(frame);
    })();
  }

  function center(n,s){var p=cell(n);return [p.c*s+s/2,p.r*s+s/2];}
  function paintStatic() {
    boardCache=document.createElement('canvas');boardCache.width=boardCache.height=cv.width;
    var ctx=boardCache.getContext('2d'),W=cv.width,s=W/10;
    ctx.save(); ctx.clearRect(0, 0, W, W);
    var tint = ['#fff4d6', '#ffe0e6', '#dff3ff', '#e2f7d8', '#efe4ff'];
    for (var n = 1; n <= 100; n++) {
      var p = cell(n), x = p.c * s, y = p.r * s;
      ctx.fillStyle = tint[(p.c + p.r) % 2 ? 4 - (n % 3) : (n % 4)];
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      ctx.fillStyle = n === 100 ? '#c0392b' : 'rgba(40,40,70,.55)'; ctx.font = 'bold ' + Math.round(s * 0.24) + 'px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(n === 100 ? '100 ★' : n, x + s * 0.07, y + s * 0.27);
    }
    function ctr(n){return center(n,s);}
    // ladders
    Object.keys(JUMPS).forEach(function (a) {
      a = +a; var b = JUMPS[a]; if (b < a) return;
      var A = ctr(a), B = ctr(b), dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy), nx = -dy / len * s * 0.17, ny = dx / len * s * 0.17;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = s * 0.08;
      [1, -1].forEach(function (k) { ctx.beginPath(); ctx.moveTo(A[0] + nx * k, A[1] + ny * k); ctx.lineTo(B[0] + nx * k, B[1] + ny * k); ctx.stroke(); });
      ctx.strokeStyle = '#c8904a'; ctx.lineWidth = s * 0.06;
      var rungs = Math.max(2, Math.round(len / (s * 0.42)));
      for (var r = 1; r < rungs; r++) { var t = r / rungs; ctx.beginPath(); ctx.moveTo(A[0] + dx * t + nx, A[1] + dy * t + ny); ctx.lineTo(A[0] + dx * t - nx, A[1] + dy * t - ny); ctx.stroke(); }
    });
    // snakes: a wiggly body from the head (top) to the tail (bottom)
    Object.keys(JUMPS).forEach(function (a) {
      a = +a; var b = JUMPS[a]; if (b > a) return;
      var H = ctr(a), Tl = ctr(b), dx = Tl[0] - H[0], dy = Tl[1] - H[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len, col = SN[a] || '#2bb673';
      var pts = [];
      for (var i = 0; i <= 30; i++) { var t = i / 30, w = Math.sin(t * Math.PI * 3) * s * 0.28 * (1 - t * 0.3); pts.push([H[0] + dx * t + nx * w, H[1] + dy * t + ny * w]); }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (var j = 0; j < pts.length - 1; j++) {
        ctx.strokeStyle = col; ctx.lineWidth = s * (0.26 - 0.16 * j / pts.length);
        ctx.beginPath(); ctx.moveTo(pts[j][0], pts[j][1]); ctx.lineTo(pts[j + 1][0], pts[j + 1][1]); ctx.stroke();
      }
      for (j = 2; j < pts.length - 2; j += 3) { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(pts[j][0], pts[j][1], s * 0.035, 0, 7); ctx.fill(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(H[0], H[1], s * 0.2, s * 0.16, Math.atan2(dy, dx), 0, 7); ctx.fill();
      [-1, 1].forEach(function (k) { var ex = H[0] + nx * k * s * 0.07, ey = H[1] + ny * k * s * 0.07; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, s * 0.05, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(ex, ey, s * 0.025, 0, 7); ctx.fill(); });
      ctx.strokeStyle = '#e5303a'; ctx.lineWidth = s * 0.025; ctx.beginPath(); ctx.moveTo(H[0] - dx / len * s * 0.18, H[1] - dy / len * s * 0.18); ctx.lineTo(H[0] - dx / len * s * 0.3, H[1] - dy / len * s * 0.3); ctx.stroke();
    });
    ctx.restore();
  }
  function paint(){
    var W=cv.width,s=W/10;
    if(!boardCache||boardCache.width!==W)paintStatic();
    ctx.save();ctx.clearRect(0,0,W,W);ctx.drawImage(boardCache,0,0);
    function ctr(n){return center(n,s);}
    // the puffins
    var placed = {};
    cur.ps.forEach(function (p, i) {
      if (p.gone) return;
      var n = shown[i] || 0, xy;
      if (anim && anim.p === i && anim.slideT != null && anim.slide) {
        var A = ctr(anim.slide[0]), B = ctr(anim.slide[1]), t = Math.min(1, anim.slideT), e = t * t * (3 - 2 * t);
        xy = [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e];
      } else if (n === 0) xy = [s * 0.3 + i * s * 0.42, W - s * 0.28];
      else { xy = ctr(n); var k = placed[n] = (placed[n] || 0) + 1; xy = [xy[0] + ((k - 1) % 2 ? s * 0.18 : -s * 0.12), xy[1] + (k > 2 ? s * 0.16 : -s * 0.02)]; }
      puffin(xy[0], xy[1], s * (n === 0 ? 0.2 : 0.26), COLS[p.c], i === cur.turn && !cur.over);
    });
    ctx.restore();
  }
  function puffin(x, y, r, col, glow) {
    if (glow) { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, 7); ctx.fill(); }
    App.tgPuffin(ctx, x, y, r, col);
  }

  window.addEventListener('resize', function () { if (document.getElementById('screen-snakes').classList.contains('active')) { size(); if (cur) paint(); } });
  document.getElementById('sl-help-btn').addEventListener('click', function () {
    App.modal('<h2>Snakes &amp; Ladders</h2><p>Take turns rolling the dice and moving your puffin up the board from square 1 to <b>100</b>.</p>' +
      '<p>Land at the bottom of a <b>ladder</b> and you climb up it. Land on a <b>snake\'s head</b> and you slide down to its tail.</p>' +
      '<p>Roll a <b>6</b> and you get another turn. You need the exact number to land on 100 — if you roll too many, you stay where you are.</p>' +
      '<p><b>Hold</b> the Roll button to spin the dice, and <b>let go</b> to stop it.</p><p><b>Dhaya kattai:</b> on the start screen you can choose two dhaya kattai instead of the dice. Each long dice has sides with 0, 1, 2 and 3 dots: add them up, and two blank sides make <b>12</b>. Throw a 12 and you go again.</p><p>When someone reaches 100, everyone else keeps playing for <b>2nd</b> and <b>3rd</b> place.</p><p><b>With friends:</b> one phone taps <b>Start a game</b>, the others tap <b>Join a game</b> (2 to 4 players, same Wi-Fi). While choosing colours, the phone that started the game can tap <b>Add a computer</b> to fill the empty places. Or play against 1 to 3 computers.</p><p><b>Colours:</b> every player chooses a puffin colour before the game starts.</p>');
  });
  App.screens.snakes = {
    onShow: function () { game.show(); size(); if (cur) paint(); },
    onHide: function () { stopSpin(); game.hide(); cur = null; shown = null; anim = null; lastSeq = 0; },
    homeSub: function () { return 'Climb up, slide down'; }
  };
  App.snakes = { game: game, JUMPS: JUMPS, cell: cell };
})();

