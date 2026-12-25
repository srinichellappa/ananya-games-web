/* Puffin Port Fishing — from Ananya's puffin_port_fishing.py.
   Blacky fishes in the pond at Puffin Port, between the Puffin Gem Tree and the Aurora Adventure board,
   while friends watch from the bank, the benches and the sky bases. Cast, steer the hook down through
   the pond, and reel in a fish. When a fish comes up, everyone cheers silently: no sounds, no movement,
   eyes stay open, no mouths, and the message just says "Blacky reeled in a fish". A round lasts 90 seconds. */
(function () {
  'use strict';
  var S = App.Store;
  var VW = 440, VH = 560, ROUND = 90 * 60;
  var POND = { x: 110, y: 256, w: 220, h: 290 }, WATER = POND.y;
  var cv = document.getElementById('pf-canvas'), ctx = cv.getContext('2d');

  var KINDS = [
    { name: 'Puffin Minnow',    tint: '#78e1ff', size: 11, speed: 1.3, points: 10,  weight: 45 },
    { name: 'Harbor Perch',     tint: '#ffa55f', size: 15, speed: 1.0, points: 25,  weight: 30 },
    { name: 'Royal Aurora Koi', tint: '#ff69af', size: 18, speed: 0.85, points: 50, weight: 17 },
    { name: 'Golden Wish Carp', tint: '#ffdc46', size: 20, speed: 1.7, points: 100, weight: 8 }
  ];
  // Team Puffin Star watching from the bank: [name, body, outline, ability, x]
  var PUFFINS = [
    ['Sunny', '#ffe141', '#be910a', 'Sword', 150], ['Sunny', '#ffe141', '#be910a', 'Beam', 192],
    ['Frosty', '#87d7ff', '#2878b4', 'Doctor', 234], ['Minty', '#91e1a5', '#2d874b', 'Hammer', 276]
  ];
  // the other friends: [name, x, y, body, outline, facing, extra]
  var FRIENDS = [
    ['Rosy', 72, 438, '#ffb3cf', '#d77aa2', 1, 'bow'],
    ['Toasty', 364, 488, '#ff9a3c', '#c0601a', -1], ['Snowy', 410, 488, '#f2faff', '#a6cce6', -1],
    ['Hamsty', 352, 200, '#e8b878', '#b07a40', -1], ['Swimy', 406, 200, '#5fd0c0', '#2a8a7e', -1],
    ['Plumy', 300, 90, '#c9a0ec', '#8a5ab8', -1]
  ];

  var save = S.get('fishing.save', { best: 0, log: {}, mute: false, total: 0 });
  var G = null, running = false, raf = 0, last = 0, acc = 0;
  var input = { left: false, right: false, castQ: false };

  function pickKind() {
    var r = Math.random() * 100;
    for (var i = 0; i < KINDS.length; i++) { r -= KINDS[i].weight; if (r <= 0) return KINDS[i]; }
    return KINDS[0];
  }
  function newFish() {
    var k = pickKind(), dir = Math.random() < 0.5 ? -1 : 1;
    return { k: k, dir: dir, x: POND.x + 40 + Math.random() * (POND.w - 80), y: WATER + 40 + Math.random() * (POND.h - 70), wig: Math.random() * 6 };
  }
  function start() {
    G = { t: 0, left: ROUND, bx: 200, hook: { x: 0, y: 0, state: 'idle' }, fish: [], caught: null, score: 0, catches: 0, party: 0, msg: '', over: false, bubbles: [] };
    for (var i = 0; i < 8; i++) G.fish.push(newFish());
    restHook();
  }
  function restHook() { G.hook.x = G.bx + 34; G.hook.y = WATER + 4; G.hook.state = 'idle'; }

  // ---------------- sound ----------------
  var actx = null;
  function beep(f, d, type, vol, slide) {
    if (save.mute) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d);
    } catch (e) {}
  }

  // ---------------- update ----------------
  function update() {
    G.t++;
    var hk = G.hook;
    if (input.castQ) {
      input.castQ = false;
      if (G.over) return;
      if (hk.state === 'idle' && G.left > 0) { hk.state = 'drop'; beep(500, 0.15, 'sine', 0.05, 200); }
      else if (hk.state === 'drop') hk.state = 'reel';
    }
    if (hk.state === 'idle') {
      if (input.left) G.bx = Math.max(150, G.bx - 2.2);
      if (input.right) G.bx = Math.min(292, G.bx + 2.2);
      restHook();
    } else if (hk.state === 'drop') {
      if (input.left) hk.x = Math.max(POND.x + 14, hk.x - 2.4);
      if (input.right) hk.x = Math.min(POND.x + POND.w - 14, hk.x + 2.4);
      hk.y += 2.6;
      if (hk.y >= POND.y + POND.h - 16) hk.state = 'reel';
      for (var i = 0; i < G.fish.length; i++) {
        var f = G.fish[i];
        if (Math.hypot(f.x - hk.x, f.y - hk.y) < f.k.size + 7) { G.caught = f; hk.state = 'reel'; break; }
      }
    } else if (hk.state === 'reel') {
      hk.y -= G.caught ? 4 : 5.5;
      hk.x += (G.bx + 34 - hk.x) * 0.05;
      if (G.caught) { G.caught.x = hk.x; G.caught.y = hk.y + 8; }
      if (hk.y <= WATER - 6) {
        if (G.caught) landFish(G.caught);
        G.caught = null; restHook();
      }
    }
    // fish swim back and forth inside the pond
    G.fish.forEach(function (f) {
      if (f === G.caught) return;
      f.x += f.dir * f.k.speed; f.wig += 0.15;
      f.y += Math.sin(f.wig * 0.3) * 0.25;
      var lo = POND.x + 16 + f.k.size, hi = POND.x + POND.w - 16 - f.k.size;
      if (f.x < lo) { f.x = lo; f.dir = 1; } else if (f.x > hi) { f.x = hi; f.dir = -1; }
    });
    if (G.t % 30 === 0) G.bubbles.push({ x: POND.x + 20 + Math.random() * (POND.w - 40), y: POND.y + POND.h - 10, r: 1 + Math.random() * 2.5 });
    G.bubbles.forEach(function (b) { b.y -= 0.7; b.x += Math.sin(b.y * 0.05) * 0.3; });
    G.bubbles = G.bubbles.filter(function (b) { return b.y > WATER + 6; });
    if (G.party > 0) G.party--;
    if (G.left > 0) G.left--;
    if (G.left === 0 && hk.state === 'idle' && !G.over) finish();
  }
  // a fish comes up: points, and a silent cheer (no sound, no movement)
  function landFish(f) {
    G.score += f.k.points; G.catches++; G.party = 150;
    G.msg = 'Blacky reeled in a fish';
    save.log[f.k.name] = (save.log[f.k.name] || 0) + 1; save.total = (save.total || 0) + 1;
    S.set('fishing.save', save);
    var n = newFish(); f.k = n.k; f.dir = n.dir; f.x = n.x; f.y = n.y;
  }
  function finish() {
    G.over = true;
    var best = G.score > save.best;
    if (best) { save.best = G.score; S.set('fishing.save', save); }
    setTimeout(function () {
      running = false;
      var b = App.modal('<div class="big-emoji">🎣</div><h2>Time\'s up!</h2>' +
        '<p style="text-align:center;font-size:18px">Blacky caught <b>' + G.catches + '</b> fish for <b>' + G.score + '</b> points' + (best && G.score > 0 ? ' — a new best! 🏆' : '') + '</p>' +
        '<p style="text-align:center;color:var(--muted)">Best score: ' + save.best + '</p>' + logHtml() +
        '<div class="btn-row"><button class="btn" id="pf-again">Fish again</button><button class="btn alt" id="pf-home">Home</button></div>');
      b.querySelector('#pf-again').onclick = function () { start(); App.closeModal(); resume(); };
      b.querySelector('#pf-home').onclick = function () { App.closeModal(); App.show('home'); };
    }, 600);
  }
  function logHtml() {
    return '<div class="pf-log">' + KINDS.map(function (k) {
      var n = save.log[k.name] || 0;
      return '<div class="pf-logrow"><span class="pf-dot" style="background:' + k.tint + '"></span><b>' + k.name + '</b><small>' + k.points + ' pts</small><i>' + (n ? '×' + n : '—') + '</i></div>';
    }).join('') + '</div>';
  }

  // ---------------- drawing helpers ----------------
  function circle(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function ring(x, y, r, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }
  function oval(x, y, rx, ry, c, rot) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); ctx.fill(); }
  function line(x1, y1, x2, y2, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function poly(pts, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function label(txt, x, y) {
    ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,40,30,.75)'; ctx.strokeText(txt, x, y);
    ctx.fillStyle = '#fff'; ctx.fillText(txt, x, y);
  }
  // eyes look exactly the same all the time; a cheer only adds a small star above each friend
  function eyes(x1, x2, y) { circle(x1, y, 2.3, '#1b1b2a'); circle(x2, y, 2.3, '#1b1b2a'); circle(x1 + 0.7, y - 0.8, 0.8, '#fff'); circle(x2 + 0.7, y - 0.8, 0.8, '#fff'); }
  function star(x, y, r) { ctx.fillStyle = '#ffe66b'; ctx.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.closePath(); ctx.fill(); }

  // ---------------- characters (all original) ----------------
  function puffin(x, y, body, outline, f) {
    circle(x - 6, y + 14, 3.5, '#ff8a1f'); circle(x + 6, y + 14, 3.5, '#ff8a1f');
    circle(x, y, 14, body); ring(x, y, 14, outline, 1.5);
    oval(x + 2 * f, y + 2, 9, 10, '#fff');
    circle(x + 4 * f, y - 4, 2.3, '#1b1b2a'); circle(x + 4.7 * f, y - 4.8, 0.8, '#fff');
    poly([[x + 8 * f, y - 2], [x + 16 * f, y + 1], [x + 8 * f, y + 4]], '#ff8a1f');
  }
  function gear(kind, x, y) {
    if (kind === 'Sword') { poly([[x - 12, y - 10], [x + 12, y - 10], [x - 5, y - 26]], '#3cc864'); circle(x - 5, y - 26, 3, '#ffdc46'); }
    else if (kind === 'Beam') { poly([[x - 12, y - 10], [x, y - 12], [x - 11, y - 25]], '#ff8c28'); poly([[x, y - 12], [x + 12, y - 10], [x + 11, y - 25]], '#ffc832'); }
    else if (kind === 'Doctor') { ctx.fillStyle = '#f5f5ff'; rr(x - 11, y - 17, 22, 7, 3); ctx.fill(); circle(x, y - 17, 5, '#bee6ff'); ring(x, y - 17, 5, '#648cb4', 1.5); }
    else if (kind === 'Hammer') { ctx.fillStyle = '#f0f0f0'; ctx.fillRect(x - 13, y - 13, 26, 5); line(x + 15, y + 8, x + 19, y - 12, '#965f2d', 3); ctx.fillStyle = '#b9783c'; rr(x + 13, y - 18, 13, 8, 2); ctx.fill(); }
  }








  // ---------------- scenery ----------------
  // Pip and Nightwing Nova drawn the same way as in Aurora Rescue (centred on x, y; f = facing)
  function hedgehog(cx, cy, f) {
    for (var i = 0; i < 6; i++) { var a = Math.PI + 0.3 + i * 0.45; poly([[cx + Math.cos(a) * 8, cy + Math.sin(a) * 8], [cx + Math.cos(a + 0.2) * 17, cy + Math.sin(a + 0.2) * 17], [cx + Math.cos(a + 0.4) * 8, cy + Math.sin(a + 0.4) * 8]], '#6b4a2e'); }
    circle(cx, cy, 11, '#8a6440');
    oval(cx + 5 * f, cy + 2, 7, 8, '#e8cfa8');
    circle(cx + 6 * f, cy - 2, 1.8, '#111'); circle(cx + 12 * f, cy + 2, 2, '#3a2a1a');
    ctx.fillStyle = '#e5484d'; ctx.fillRect(cx - 9, cy + 6, 18, 4);
  }
  function owl(cx, cy, f) {
    poly([[cx - 12, cy - 8], [cx - 8, cy - 20], [cx - 3, cy - 10]], '#3b2a6b'); poly([[cx + 12, cy - 8], [cx + 8, cy - 20], [cx + 3, cy - 10]], '#3b2a6b');
    circle(cx, cy, 14, '#4a3a86');
    circle(cx - 5, cy - 2, 5, '#ffd23f'); circle(cx + 5, cy - 2, 5, '#ffd23f'); circle(cx - 5 + f, cy - 2, 2.4, '#111'); circle(cx + 5 + f, cy - 2, 2.4, '#111');
    poly([[cx - 2, cy + 3], [cx + 2, cy + 3], [cx, cy + 7]], '#ff9a2a');
    ctx.fillStyle = '#c9d2e3'; ctx.fillRect(cx - 12, cy - 10, 24, 3);
    line(cx + 13 * f, cy + 12, cx + 22 * f, cy - 10, '#c9d2e3', 2.5);
  }

  function bench(x, y, w, seat, legs) {
    ctx.fillStyle = legs; ctx.fillRect(x + 4, y + 6, 4, 12); ctx.fillRect(x + w - 8, y + 6, 4, 12);
    ctx.fillStyle = seat; rr(x, y, w, 7, 3); ctx.fill(); rr(x, y - 14, w, 6, 3); ctx.fill();
    ctx.fillStyle = legs; ctx.fillRect(x + 5, y - 9, 3, 10); ctx.fillRect(x + w - 8, y - 9, 3, 10);
  }
  function skyBase(x, y) {
    ctx.save(); ctx.globalAlpha = 0.25; oval(x, y + 14, 34, 6, '#5a8ab0'); ctx.restore();
    circle(x - 20, y + 4, 11, '#fff'); circle(x, y, 14, '#fff'); circle(x + 20, y + 4, 11, '#fff'); oval(x, y + 9, 34, 7, '#fff');
    oval(x, y + 12, 28, 3, '#e3f0fa');
  }
  function gemTree() {
    var tx = 52;
    ctx.fillStyle = '#7a4f2a'; ctx.fillRect(tx - 9, 190, 18, 250); ctx.fillStyle = '#5f3c1f'; ctx.fillRect(tx + 2, 200, 4, 230);
    circle(tx, 170, 48, '#3f9a52'); circle(tx - 28, 196, 30, '#47a85b'); circle(tx + 30, 194, 30, '#47a85b'); circle(tx, 140, 32, '#52b866');
    var gems = [[tx - 26, 160, '#ff6fae'], [tx + 18, 150, '#6fd6ff'], [tx - 6, 186, '#ffd84a'], [tx + 30, 196, '#b98bff'], [tx - 36, 200, '#6fe0a0'], [tx + 4, 132, '#ff9a4a'], [tx - 14, 120, '#7fb2ff']];
    gems.forEach(function (g) {
      poly([[g[0], g[1] - 7], [g[0] + 5, g[1] - 2], [g[0], g[1] + 7], [g[0] - 5, g[1] - 2]], g[2]);
      poly([[g[0], g[1] - 7], [g[0] + 2, g[1] - 2], [g[0], g[1]], [g[0] - 2, g[1] - 2]], 'rgba(255,255,255,.65)');
    });
    star(tx, 102, 9);
    label('Puffin Gem Tree', tx, 236);
  }
  function auroraBoard() {
    var x = 344, y = 290, w = 88, h = 86;
    ctx.fillStyle = '#7a4f2a'; ctx.fillRect(x + 12, y + h - 6, 7, 120); ctx.fillRect(x + w - 19, y + h - 6, 7, 120);
    ctx.fillStyle = '#5f3c1f'; rr(x - 4, y - 4, w + 8, h + 8, 8); ctx.fill();
    var g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#1d1a4a'); g.addColorStop(1, '#2e2a6e');
    ctx.fillStyle = g; rr(x, y, w, h, 6); ctx.fill();
    ctx.save(); rr(x, y, w, h, 6); ctx.clip();
    [['rgba(80,255,190,.55)', 26], ['rgba(130,170,255,.5)', 40], ['rgba(210,120,255,.45)', 54]].forEach(function (b, i) {
      ctx.strokeStyle = b[0]; ctx.lineWidth = 7; ctx.beginPath();
      for (var k = 0; k <= w; k += 6) { var yy = y + b[1] + Math.sin(k * 0.09 + i) * 5; if (k) ctx.lineTo(x + k, yy); else ctx.moveTo(x, yy); }
      ctx.stroke();
    });
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 13px system-ui'; ctx.fillText('AURORA', x + w / 2, y + 20);
    ctx.font = 'bold 10px system-ui'; ctx.fillText('ADVENTURE', x + w / 2, y + 78);
    star(x + 12, y + 12, 4); star(x + w - 12, y + 12, 4);
  }

  function drawScene() {
    var t = G.t;
    // daytime sky
    var g = ctx.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#4aa6f0'); g.addColorStop(1, '#a9dcff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, 150);
    circle(40, 44, 20, '#fff3a6'); ctx.save(); ctx.globalAlpha = 0.25; circle(40, 44, 30, '#fff3a6'); ctx.restore();
    [[110, 34], [230, 58]].forEach(function (c, i) { var cx = (c[0] + t * 0.08 * (i + 1)) % (VW + 80) - 40; circle(cx, c[1], 11, '#fff'); circle(cx + 13, c[1] - 4, 13, '#fff'); circle(cx + 26, c[1], 10, '#fff'); });
    // grass
    var gg = ctx.createLinearGradient(0, 140, 0, VH); gg.addColorStop(0, '#8fd47a'); gg.addColorStop(1, '#6fbf62');
    ctx.fillStyle = gg; ctx.fillRect(0, 140, VW, VH - 140);
    oval(VW / 2, 142, VW * 0.7, 14, '#8fd47a');
    // the pond, between the tree and the board
    ctx.fillStyle = '#c9b48a'; rr(POND.x - 6, POND.y - 6, POND.w + 12, POND.h + 12, 44); ctx.fill();
    var wg = ctx.createLinearGradient(0, POND.y, 0, POND.y + POND.h); wg.addColorStop(0, '#2b8fd2'); wg.addColorStop(0.6, '#1f74bb'); wg.addColorStop(1, '#155892');
    ctx.fillStyle = wg; rr(POND.x, POND.y, POND.w, POND.h, 40); ctx.fill();
    ctx.save(); rr(POND.x, POND.y, POND.w, POND.h, 40); ctx.clip();
    for (var wx = POND.x; wx < POND.x + POND.w; wx += 40) { var wy = WATER + 14 + Math.sin(t * 0.08 + wx * 0.05) * 2.5; line(wx, wy, wx + 22, wy, 'rgba(170,225,255,.7)', 2.5); }
    for (var k = 0; k < 6; k++) { var sx = POND.x + 22 + k * 36, sw = Math.sin(t * 0.04 + k) * 5; ctx.strokeStyle = '#2e8a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, POND.y + POND.h); ctx.quadraticCurveTo(sx + sw, POND.y + POND.h - 25, sx + sw * 1.5, POND.y + POND.h - 40 - (k % 3) * 10); ctx.stroke(); }
    G.bubbles.forEach(function (b) { ring(b.x, b.y, b.r, 'rgba(220,245,255,.6)', 1); });
    ctx.restore();
    // boardwalk along the top of the pond
    ctx.fillStyle = '#a0703f'; ctx.fillRect(POND.x + 20, WATER - 10, POND.w - 40, 12);
    for (var px = POND.x + 22; px < POND.x + POND.w - 20; px += 16) { ctx.fillStyle = '#86592f'; ctx.fillRect(px, WATER - 10, 2, 12); }
    gemTree(); auroraBoard();
    // sky bases and benches
    skyBase(300, 104); skyBase(392, 84);
    bench(330, 214, 44, '#f6f6f6', '#c9c9c9'); bench(384, 214, 44, '#f6f6f6', '#c9c9c9');
    bench(4, 452, 96, '#b07a44', '#7a4f2a');
  }
  function drawFish(f) {
    var s = f.k.size, d = f === G.caught ? 0 : f.dir;
    ctx.save(); ctx.translate(f.x, f.y); if (f === G.caught) ctx.rotate(Math.PI / 2);
    var dd = d || 1, tail = -dd * s, wag = Math.sin(f.wig) * 3;
    poly([[tail, 0], [tail - dd * 11, -8 + wag], [tail - dd * 11, 8 + wag]], f.k.tint);
    oval(0, 0, s, s / 2 + 1, f.k.tint);
    oval(dd * 2, -s / 5, s * 0.6, s / 6, 'rgba(255,255,255,.35)');
    circle(dd * s / 2, -2, 2.6, '#14192a'); circle(dd * s / 2 + dd * 0.8, -2.8, 0.9, '#fff');
    ctx.restore();
  }
  // everyone stays perfectly still; a catch adds only a small star above each friend (a silent cheer)
  function drawAudience() {
    var party = G.party > 0;
    // Team Puffin Star on the bank
    PUFFINS.forEach(function (a) {
      var x = a[4], y = 176;
      var f = x < VW / 2 ? 1 : -1;
      puffin(x, y, a[1], a[2], f); gear(a[3], x, y);
      if (party) { star(x - 13 * f, y - 24, 4); }
      label(a[0], x, y + 30);
    });
    // the friends are puffins (only Pip is a hedgehog); each one faces the middle
    FRIENDS.forEach(function (a) {
      var x = a[1], y = a[2], f = x < VW / 2 ? 1 : -1;
      puffin(x, y, a[3], a[4], f);
      if (a[6] === 'bow') { poly([[x - 6, y - 17], [x, y - 12], [x - 6, y - 7]], '#ff4f9a'); poly([[x + 6, y - 17], [x, y - 12], [x + 6, y - 7]], '#ff4f9a'); circle(x, y - 12, 2.2, '#ff4f9a'); }
      if (a[6] === 'moon') { ctx.fillStyle = '#ffe66b'; ctx.beginPath(); ctx.arc(x - 3 * f, y + 6, 4, -1.2, 1.9); ctx.arc(x - 1.5 * f, y + 5.5, 3, 1.9, -1.2, true); ctx.fill(); }
      if (party) { star(x - 13 * f, y - 22, 4); }
      label(a[0], x, y + 30);
    });
    // Pip on the Puffin Gem Tree bench, with Rosy beside him
    hedgehog(32, 442, 1);
    if (party) { star(18, 420, 4); }
    // Nightwing Nova, the owl, on a sky base
    owl(392, 70, -1);
    if (party) { star(408, 48, 4); }
    label('Nightwing Nova', 392, 100);
    label('Pip', 34, 468);
  }
  function drawBlacky() {
    var x = G.bx, y = WATER - 26, hk = G.hook;
    puffin(x, y, '#1d2340', '#3a4470', 1);
    star(x + 2, y + 8, 4.5);
    var tip = [x + 34, y - 22];
    line(x + 10, y + 2, tip[0], tip[1], '#7a4a22', 3.5);
    line(tip[0], tip[1], hk.x, hk.y, 'rgba(245,250,255,.9)', 1.3);
    circle(hk.x, hk.y - 7, 4, '#ff5050'); circle(hk.x, hk.y - 9, 1.5, '#fff');
    ctx.strokeStyle = '#dcdce6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hk.x, hk.y, 5, 0, Math.PI); ctx.stroke();
    label('Blacky (you)', x, WATER + 20);
  }
  function drawHud() {
    ctx.fillStyle = 'rgba(16,26,46,.78)'; rr(8, 8, VW - 16, 30, 10); ctx.fill();
    ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.fillText('🐟 ' + G.catches + '   ⭐ ' + G.score, 18, 28);
    ctx.textAlign = 'right'; var s = Math.ceil(G.left / 60);
    ctx.fillStyle = s <= 10 && G.left > 0 && G.t % 30 < 15 ? '#ff8080' : '#bfe6ff';
    ctx.fillText('⏱ ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '   Best ' + save.best, VW - 18, 28);
    if (G.party > 0 && G.msg) {
      ctx.save(); ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
      var w = ctx.measureText(G.msg).width + 26; ctx.fillStyle = 'rgba(20,30,60,.72)'; rr(VW / 2 - w / 2, 46, w, 26, 13); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(G.msg, VW / 2, 64); ctx.restore();
    }
    if (G.hook.state === 'idle' && G.catches === 0 && G.t < 600) { ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.5)'; var tip = 'Tap Cast, steer with ◀ ▶, tap Reel to pull up'; ctx.strokeText(tip, VW / 2, VH - 4); ctx.fillStyle = '#fff'; ctx.fillText(tip, VW / 2, VH - 4); }
  }
  function draw() {
    ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawScene(); G.fish.forEach(function (f) { if (f !== G.caught) drawFish(f); }); drawAudience(); drawBlacky(); if (G.caught) drawFish(G.caught); drawHud();
    ctx.restore();
    var b = document.getElementById('pf-cast');
    var lbl = G.hook.state === 'idle' ? 'Cast' : G.hook.state === 'drop' ? 'Reel' : '…';
    if (b.dataset.l !== lbl) { b.dataset.l = lbl; b.innerHTML = (lbl === 'Cast' ? '🎣' : lbl === 'Reel' ? '⤴' : '⏳') + '<small>' + lbl + '</small>'; }
  }

  // ---------------- loop ----------------
  var scale = 1;
  function resize() {
    var w = Math.min(window.innerWidth - 16, 520, (window.innerHeight - 250) * VW / VH);
    var dpr = window.devicePixelRatio || 1;
    cv.style.width = w + 'px'; cv.style.height = (w * VH / VW) + 'px';
    cv.width = Math.round(w * dpr); cv.height = Math.round(w * VH / VW * dpr); scale = cv.width / VW;
  }
  function loop(ts) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!document.getElementById('modal').classList.contains('hidden')) { last = ts; return; }
    if (!last) last = ts;
    acc += Math.min(100, ts - last); last = ts;
    while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; }
    draw();
  }
  function resume() { if (running || !G) return; running = true; last = 0; acc = 0; raf = requestAnimationFrame(loop); }
  function pause() { running = false; cancelAnimationFrame(raf); }

  function intro() {
    pause();
    var mid = G && !G.over;
    var b = App.modal('<div class="big-emoji">🎣</div><h2>Puffin Port Fishing</h2><p style="text-align:center">Blacky is fishing in the pond at Puffin Port while friends watch from the bank, the benches and the sky bases. Catch as many fish as you can in 90 seconds!</p>' +
      '<p style="text-align:center"><b>Cast</b> to drop the hook, steer it with <b>◀ ▶</b>, and touch a fish to hook it. Tap <b>Reel</b> to pull the hook back up early.</p>' + logHtml() +
      '<p style="text-align:center;color:var(--muted)">Best score: ' + save.best + '</p>' +
      '<div class="btn-row"><button class="btn" id="pf-go">' + (mid ? 'Keep fishing' : 'Start fishing') + '</button>' + (mid ? '<button class="btn alt" id="pf-new">New round</button>' : '') + '<button class="btn alt" id="pf-snd">Sound: ' + (save.mute ? 'off' : 'on') + '</button></div>',
      function () { if (!G || G.over) App.show('home'); else resume(); });
    b.querySelector('#pf-go').onclick = function () { if (!mid) start(); App.closeModal(); resume(); };
    if (mid) b.querySelector('#pf-new').onclick = function () { start(); App.closeModal(); resume(); };
    b.querySelector('#pf-snd').onclick = function () { save.mute = !save.mute; S.set('fishing.save', save); this.textContent = 'Sound: ' + (save.mute ? 'off' : 'on'); };
  }

  document.querySelectorAll('#screen-fishing [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} if (k === 'cast') input.castQ = true; else input[k] = true; });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('on'); if (k !== 'cast') input[k] = false; }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); input.castQ = true; });
  document.addEventListener('keydown', function (e) {
    if (!document.getElementById('screen-fishing').classList.contains('active')) return;
    if (e.key === 'ArrowLeft') input.left = true; else if (e.key === 'ArrowRight') input.right = true; else if (e.key === ' ' && !e.repeat) input.castQ = true; else return;
    e.preventDefault();
  });
  document.addEventListener('keyup', function (e) { if (e.key === 'ArrowLeft') input.left = false; if (e.key === 'ArrowRight') input.right = false; });
  document.getElementById('pf-pause-btn').onclick = intro;
  window.addEventListener('resize', function () { if (document.getElementById('screen-fishing').classList.contains('active')) resize(); });

  App.screens.fishing = {
    onShow: function () { resize(); intro(); },
    onHide: function () { pause(); input.left = input.right = false; },
    homeSub: function () { return save.best ? 'Best score ' + save.best : 'Blacky goes fishing'; }
  };
  App.fishing = { state: function () { return G; }, input: input, start: function () { start(); resume(); } };
})();
