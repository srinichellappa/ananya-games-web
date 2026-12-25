/* Volcano World — a platformer on the Aurora Rescue engine.
   Puffin Star and the puffin friends (Sunny, Frosty, Minty) cross 4 volcano stages to reach Aurora.
   Same 19 powers as Aurora Rescue plus Railroad Crossing, Magnet and Cloud. Each stage's enemies are
   weak to some powers (double damage); the Magma Dragon guards the way to Aurora. */
(function () {
  'use strict';
  var S = App.Store;
  var T = 40, ROWS = 10, VW = 400, VH = 400;
  var cv = document.getElementById('vw-canvas'), ctx = cv.getContext('2d');

  // ---------------- powers (Ananya's 19 abilities) ----------------
  var POWERS = [
    { id: 'blade',   name: 'Blade',   kind: 'melee',  range: 50, dmg: 2, cd: 18, color: '#dff2ff', unlock: 0 },
    { id: 'boomer',  name: 'Boomer',  kind: 'bomb',   dmg: 3, cd: 40, color: '#2a2a35', unlock: 0 },
    { id: 'frost',   name: 'Frost',   kind: 'spread', dmg: 1, cd: 20, color: '#96f0ff', freeze: true, unlock: 0 },
    { id: 'parasol', name: 'Parasol', kind: 'melee',  range: 46, dmg: 1, cd: 12, color: '#ff3c3c', shield: true, unlock: 0 },
    { id: 'cloud',   name: 'Cloud',   kind: 'rain',   dmg: 1, cd: 34, color: '#7cc8ff', unlock: 0 },
    { id: 'railroad', name: 'Railroad Crossing', kind: 'gate', range: 56, dmg: 2, cd: 60, color: '#ff3b3b', unlock: 0 },
    { id: 'ranger',  name: 'Ranger',  kind: 'proj',   dmg: 1, cd: 12, color: '#fff06a', unlock: 0 },
    { id: 'spark',   name: 'Spark',   kind: 'area',   range: 58, dmg: 1, cd: 16, color: '#ffef3a', unlock: 1 },
    { id: 'yoyo',    name: 'Yo-yo',   kind: 'melee',  range: 64, dmg: 1, cd: 14, color: '#ff4a4a', unlock: 1 },
    { id: 'axe',     name: 'Axe',     kind: 'melee',  range: 54, dmg: 3, cd: 28, color: '#b4bec8', unlock: 1 },
    { id: 'beetle',  name: 'Beetle',  kind: 'dash',   dmg: 2, cd: 30, color: '#2860c8', unlock: 1 },
    { id: 'magnet',  name: 'Magnet',  kind: 'pull',   range: 96, dmg: 1, cd: 22, color: '#ff4040', unlock: 1 },
    { id: 'leaf',    name: 'Leaf',    kind: 'spread', dmg: 1, cd: 16, color: '#43c943', unlock: 1 },
    { id: 'bell',    name: 'Bell',    kind: 'ring',   dmg: 1, cd: 18, color: '#ffd700', unlock: 2 },
    { id: 'staff',   name: 'Staff',   kind: 'melee',  range: 60, dmg: 2, cd: 20, color: '#d23c3c', unlock: 2 },
    { id: 'beam',    name: 'Beam',    kind: 'beam',   range: 120, dmg: 1, cd: 22, color: '#ffff66', unlock: 2 },
    { id: 'mirror',  name: 'Mirror',  kind: 'spread', dmg: 1, cd: 18, color: '#ffb4ff', unlock: 2 },
    { id: 'spear',   name: 'Spear',   kind: 'melee',  range: 74, dmg: 2, cd: 22, color: '#c8dcff', unlock: 2 },
    { id: 'bat',     name: 'Bat',     kind: 'ring',   dmg: 1, cd: 18, color: '#a050dc', unlock: 2 },
    { id: 'psychic', name: 'Psychic', kind: 'homing', dmg: 2, cd: 36, color: '#c850ff', unlock: 2 },
    { id: 'blaster', name: 'Blaster', kind: 'proj',   dmg: 2, cd: 22, color: '#00ffc8', fast: true, unlock: 3 },
    { id: 'plasma',  name: 'Plasma',  kind: 'area',   range: 78, dmg: 2, cd: 40, color: '#00ff96', unlock: 3 }
  ];

  // ---------------- friends ----------------
  var FRIENDS = {
    sunny:  { name: 'Sunny',          kind: 'puffin', color: '#f2c200' },
    frosty: { name: 'Frosty',         kind: 'puffin', color: '#7cc8e8' },
    minty:  { name: 'Minty',          kind: 'puffin', color: '#5fcf9a' }
  };
  var TEAM = ['sunny', 'frosty', 'minty']; // travel with Puffin Star from the start
  // friends waiting in Aurora at the end
  var AURORA_FRIENDS = [
    ['Captain Mossy', 'Ready for adventure! Glad you made it past the magma flows!'],
    ['Pip', 'I\'ve been collecting volcanic crystals here. Fascinating!'],
    ['Rosy', 'Puffin Star! You made it! Let\'s celebrate with some apple juice!'],
    ['Nightwing Nova', 'The way you used those powers on the mountain was amazing.'],
    ['King Boomba', 'Hmph! Took you long enough! Save some food for me!']
  ];
  var LEVELS = [
    { name: 'Cinder Foothills', len: 9,  enemies: ['walk'],                        sky: 0, weak: ['frost', 'parasol', 'cloud'],
      story: 'Warm ash underfoot. Magma bubbles in the distance!' },
    { name: 'Obsidian Bridges', len: 11, enemies: ['walk', 'spikes', 'spiky'],      sky: 1, weak: ['axe', 'beetle', 'magnet'],
      story: 'Narrow bridges over a roaring lava river!' },
    { name: 'Meteor Crater',    len: 13, enemies: ['walk', 'spikes', 'bat', 'spiky'], sky: 2, weak: ['bat', 'yoyo', 'psychic', 'blade'],
      story: 'Glowing space rocks rain down from the sky!' },
    { name: 'Caldera Summit',   len: 7,  enemies: ['walk', 'bat'], boss: true,     sky: 3, weak: ['plasma', 'spark', 'blaster', 'railroad'],
      story: 'Aurora is just beyond the peak. The Magma Dragon blocks the way!' }
  ];
  LEVELS.forEach(function (L) { L.friends = []; });

  // ---------------- level building blocks (10 rows each, ground on rows 8-9) ----------------
  var BLOCKS = {
    start: ['............', '............', '............', '............', '............', '............', '............', '............', '############', '############'],
    flat: ['............', '............', '............', '............', '............', '...gg..gg...', '............', '............', '############', '############'],
    gap2: ['..........', '..........', '..........', '..........', '....gg....', '..........', '..........', '..........', '####..####', '####..####'],
    island: ['............', '............', '............', '............', '............', '.....gg.....', '.....==.....', '............', '###......###', '###......###'],
    steps: ['............', '............', '..........gg', '.........===', '............', '......===...', '............', '..===.......', '############', '############'],
    walker: ['............', '............', '............', '............', '............', '....ggg.....', '............', '.......e....', '############', '############'],
    walker2: ['..............', '..............', '..............', '..............', '.....ggg......', '....=====.....', '..............', '..e.......e...', '##############', '##############'],
    spikes: ['..........', '..........', '..........', '..........', '....gg....', '..........', '..........', '....^^....', '##########', '##########'],
    spikes2: ['............', '............', '............', '............', '...ggggg....', '............', '...=====....', '.^^.....^^..', '############', '############'],
    bats: ['............', '............', '............', '....b.......', '............', '..........b.', '............', '............', '############', '############'],
    spiky: ['............', '............', '............', '............', '...g...g....', '............', '............', '......x.....', '############', '############'],
    bridge: ['..............', '..............', '..............', '..............', '......gg......', '..............', '...===..===...', '..............', '##..........##', '##..........##'],
    checkpoint: ['..........', '..........', '..........', '..........', '..........', '..........', '..........', '....k.....', '##########', '##########'],
    cage: ['..........', '..........', '..........', '..........', '..........', '..........', '..........', '.....c....', '##########', '##########'],
    goal: ['................', '................', '................', '................', '..........M.....', '.......=========', '................', '....==..........', '################', '################'],
    arena: ['.......................X', '.......................X', '............B..........X', '.......................X', '.......................X', '...====..........====..X', '.......................X', '.......................X', '########################', '########################']
  };
  var POOL = {
    walk: ['walker', 'walker2'], spikes: ['spikes', 'spikes2'], bat: ['bats'], spiky: ['spiky'],
    easy: ['flat', 'gap2', 'island', 'steps', 'bridge']
  };

  function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

  function buildLevel(n) {
    var L = LEVELS[n], r = rng(1000 + n * 77), parts = ['start'];
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    var mid = Math.floor(L.len / 2);
    for (var i = 0; i < L.len; i++) {
      if (i === mid) parts.push('checkpoint');
      var hazard = r() < 0.45 + n * 0.06;
      parts.push(hazard ? pick(POOL[pick(L.enemies)]) : pick(POOL.easy));
      if (L.friends.length && i === Math.floor(L.len * (L.friends.length > 1 ? 0.3 : 0.6))) parts.push('cage');
      if (L.friends.length > 1 && i === Math.floor(L.len * 0.8)) parts.push('cage');
    }
    if (L.boss) { parts.push('checkpoint'); parts.push('arena'); }
    parts.push('goal');
    var rows = []; for (var y = 0; y < ROWS; y++) rows.push('');
    parts.forEach(function (p) { for (var y = 0; y < ROWS; y++) rows[y] += BLOCKS[p][y]; });
    var grid = rows.map(function (s) { return s.split(''); });
    // place 3 big stars on empty spots high up in different thirds of the level
    var W = grid[0].length;
    for (var k = 0; k < 3; k++) {
      for (var tries = 0; tries < 60; tries++) {
        var c = Math.floor(W * (k + 0.15 + r() * 0.7) / 3), row = 3 + Math.floor(r() * 2);
        if (grid[row][c] === '.' && grid[row + 1][c] === '.' && (grid[8][c] === '#' || grid[6][c] === '=' || grid[5][c] === '=')) { grid[row][c] = 's'; break; }
      }
    }
    return grid;
  }

  // ---------------- state ----------------
  var save = S.get('volcano.save', { done: 0, stars: {}, friends: [], power: 'blade', mute: false });
  var G = null; // current level state
  var input = { left: false, right: false, jump: false, attack: false, jumpQ: false, attackQ: false, switchQ: false };
  var running = false, raf = 0, last = 0, acc = 0, frame = 0;

  function unlocked() { return POWERS.filter(function (p) { return save.done >= p.unlock; }); }
  function powerById(id) { for (var i = 0; i < POWERS.length; i++) if (POWERS[i].id === id) return POWERS[i]; return POWERS[0]; }
  function persist() { S.set('volcano.save', save); }

  function startLevel(n) {
    var grid = buildLevel(n), W = grid[0].length;
    G = { n: n, grid: grid, W: W, enemies: [], shots: [], eshots: [], fx: [], items: [], cages: [], hits: [],
      hero: { x: 60, y: 260, w: 24, h: 28, vx: 0, vy: 0, onGround: false, jumps: 0, f: 1, hp: 5, inv: 0, atk: 0, cool: 0, dash: 0, swing: null },
      respawn: { x: 60, y: 260 }, gems: 0, stars: 0, cam: 0, trail: [], barrier: true, boss: null, won: false, lost: false,
      team: TEAM.slice(), freed: [], superT: 0, t: 0, toast: '', toastT: 0, cageIdx: 0 };
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < W; x++) {
      var ch = grid[y][x], px = x * T, py = y * T;
      if (ch === 'g') G.items.push({ type: 'gem', x: px + 20, y: py + 20 });
      else if (ch === 's') G.items.push({ type: 'star', x: px + 20, y: py + 20 });
      else if (ch === 'k') G.items.push({ type: 'flag', x: px + 20, y: py + 40 });
      else if (ch === 'M') G.items.push({ type: 'goal', x: px + 20, y: py + 40 });
      else if (ch === 'c') { var fid = LEVELS[n].friends[G.cageIdx++]; if (fid) G.cages.push({ id: fid, x: px + 20, y: py + 40, open: false, boss: !!LEVELS[n].boss }); }
      else if (ch === 'e') G.enemies.push(enemy('walk', px + 8, py + 16));
      else if (ch === 'x') G.enemies.push(enemy('spiky', px + 8, py + 14));
      else if (ch === 'b') G.enemies.push(enemy('bat', px + 8, py + 8));
      else if (ch === 'B') G.boss = { x: px - 40, y: 60, w: 110, h: 76, hp: 34, max: 34, t: 0, home: px - 40, flash: 0, dead: false, stun: 0 };
      if ('gskMcexbB'.indexOf(ch) >= 0) grid[y][x] = '.';
    }
    document.getElementById('vw-tag').textContent = 'Stage ' + (n + 1);
    toast(LEVELS[n].name);
    setTimeout(function () { if (G && G.n === n && !G.won) toast('Weak to: ' + LEVELS[n].weak.map(function (w) { return w === 'railroad' ? 'Railroad' : powerById(w).name; }).join(', ')); }, 2200);
    updatePowerBtn();
  }

  function enemy(type, x, y) {
    if (type === 'walk') return { type: type, x: x, y: y, w: 26, h: 24, vx: -0.8, vy: 0, hp: 2, flash: 0, frozen: 0 };
    if (type === 'spiky') return { type: type, x: x, y: y, w: 26, h: 26, vx: -0.6, vy: 0, hp: 3, flash: 0, frozen: 0 };
    return { type: 'bat', x: x, y: y, w: 26, h: 18, vx: 0, vy: 0, hp: 1, flash: 0, frozen: 0, ox: x, oy: y, ph: Math.random() * 6 };
  }

  // ---------------- tiles & collision ----------------
  function tileAt(c, r) { if (r < 0 || r >= ROWS || c < 0 || c >= G.W) return '.'; return G.grid[r][c]; }
  function solidAt(px, py) {
    var c = Math.floor(px / T), r = Math.floor(py / T);
    if (c < 0 || c >= G.W) return true;
    if (r < 0 || r >= ROWS) return false;
    var t = G.grid[r][c];
    return t === '#' || t === '=' || (t === 'X' && G.barrier);
  }
  function move(e, dx, dy) {
    var hit = false;
    e.x += dx;
    if (dx > 0 && (solidAt(e.x + e.w, e.y + 2) || solidAt(e.x + e.w, e.y + e.h - 2))) { e.x = Math.floor((e.x + e.w) / T) * T - e.w - 0.01; e.vx = 0; hit = true; }
    else if (dx < 0 && (solidAt(e.x, e.y + 2) || solidAt(e.x, e.y + e.h - 2))) { e.x = (Math.floor(e.x / T) + 1) * T + 0.01; e.vx = 0; hit = true; }
    e.onGround = false;
    e.y += dy;
    if (dy > 0 && (solidAt(e.x + 2, e.y + e.h) || solidAt(e.x + e.w - 2, e.y + e.h))) { e.y = Math.floor((e.y + e.h) / T) * T - e.h; e.vy = 0; e.onGround = true; }
    else if (dy < 0 && (solidAt(e.x + 2, e.y) || solidAt(e.x + e.w - 2, e.y))) { e.y = (Math.floor(e.y / T) + 1) * T; e.vy = 0; }
    return hit;
  }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

  // ---------------- sound ----------------
  var actx = null;
  function beep(f, d, type, vol, slide) {
    if (save.mute) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
      g.gain.setValueAtTime(vol || 0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + d);
    } catch (e) {}
  }
  var SFX = {
    jump: function () { beep(420, 0.12, 'square', 0.04, 760); },
    gem: function () { beep(980, 0.08, 'triangle', 0.06); setTimeout(function () { beep(1320, 0.1, 'triangle', 0.05); }, 60); },
    star: function () { [660, 880, 1100, 1320].forEach(function (f, i) { setTimeout(function () { beep(f, 0.12, 'triangle', 0.06); }, i * 70); }); },
    ding: function () { [0, 1, 2].forEach(function (i) { setTimeout(function () { beep(1250, 0.09, 'square', 0.04); }, i * 160); }); },
    hit: function () { beep(200, 0.1, 'sawtooth', 0.05, 90); },
    hurt: function () { beep(300, 0.25, 'square', 0.06, 80); },
    zap: function () { beep(700, 0.08, 'square', 0.03, 300); },
    boom: function () { beep(120, 0.35, 'sawtooth', 0.08, 40); },
    rescue: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, 0.16, 'triangle', 0.07); }, i * 110); }); },
    win: function () { [523, 523, 659, 784, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, 0.2, 'triangle', 0.07); }, i * 140); }); }
  };

  // ---------------- game update ----------------
  function toast(msg) { G.toast = msg; G.toastT = 120; }

  function attack() {
    var h = G.hero, p = powerById(save.power);
    if (h.cool > 0) return;
    h.cool = p.cd; h.atk = 12;
    var cx = h.x + h.w / 2, cy = h.y + h.h / 2, f = h.f, nShots = G.shots.length;
    SFX.zap();
    if (p.kind === 'melee') h.swing = { t: 10, range: p.range, dmg: p.dmg, hit: [], shield: p.shield };
    else if (p.kind === 'beam') h.swing = { t: 12, range: p.range, dmg: p.dmg, hit: [], beam: true };
    else if (p.kind === 'area') { h.swing = { t: 14, area: p.range, dmg: p.dmg, hit: [] }; }
    else if (p.kind === 'proj') G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: (p.fast ? 11 : 8) * f, vy: 0, r: p.fast ? 5 : 6, dmg: p.dmg, life: 60, color: p.color, style: 'star' });
    else if (p.kind === 'spread') for (var i = -1; i <= 1; i++) G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: 7 * f, vy: i * 1.3, r: 5, dmg: p.dmg, life: 38, color: p.color, style: 'dot', freeze: p.freeze });
    else if (p.kind === 'ring') G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: 6 * f, vy: 0, r: 12, dmg: p.dmg, life: 45, color: p.color, style: 'ring', pierce: true, hit: [] });
    else if (p.kind === 'bomb') G.shots.push({ x: cx + 10 * f, y: cy - 10, vx: 4.5 * f, vy: -7, r: 8, dmg: p.dmg, life: 90, color: p.color, style: 'bomb', grav: true });
    else if (p.kind === 'homing') G.shots.push({ x: cx, y: cy - 20, vx: 3 * f, vy: -1, r: 7, dmg: p.dmg, life: 120, color: p.color, style: 'orb', homing: true });
    else if (p.kind === 'dash') { h.dash = 14; h.swing = { t: 14, dash: true, dmg: p.dmg, hit: [] }; }
    else if (p.kind === 'gate') {
      // Railroad Crossing: gates slam down in front, and every enemy nearby must stop and wait
      h.swing = { t: 26, range: p.range, dmg: p.dmg, hit: [], gate: true };
      SFX.ding();
      targets().forEach(function (e) {
        if (Math.abs(e.x + e.w / 2 - cx) > 320) return;
        if (e === G.boss) e.stun = 120; else e.frozen = 150;
      });
      G.eshots.forEach(function (s) { if (Math.abs(s.x - cx) < 320) { s.life = 0; burst(s.x, s.y, '#ff3b3b', 5); } });
      toast('Ding-ding-ding! Everyone stop!');
    }
    else if (p.kind === 'pull') {
      // Magnet: a pulling wave in front, and crystals nearby fly to Puffin Star
      h.swing = { t: 14, range: p.range, dmg: p.dmg, hit: [], beam: true, pull: true };
      G.items.forEach(function (it) { if (it.type === 'gem' && !it.taken && Math.abs(it.x - cx) < 280) it.pulled = true; });
    }
    else if (p.kind === 'rain') G.shots.push({ x: cx + 10 * f, y: Math.max(46, h.y - 70), vx: 2.6 * f, vy: 0, r: 14, dmg: p.dmg, life: 100, color: p.color, style: 'cloud', cloud: true });
    for (var si = nShots; si < G.shots.length; si++) G.shots[si].pw = p.id;
    if (h.swing) h.swing.pw = p.id;
  }

  function targets() {
    var t = G.enemies.filter(function (e) { return !e.dead; });
    if (G.boss && !G.boss.dead) t.push(G.boss);
    return t;
  }

  function damage(e, dmg, fromX, freeze, pw) {
    if (e.dead) return;
    if (pw && LEVELS[G.n].weak.indexOf(pw) >= 0) {
      dmg *= 2; burst(e.x + e.w / 2, e.y, '#ffd23f', 8);
      if (G.t - G.superT > 180) { G.superT = G.t; toast('Super effective!'); }
    }
    e.hp -= dmg; e.flash = 8; SFX.hit();
    if (freeze && e !== G.boss) e.frozen = 90;
    if (e !== G.boss) { e.x += (e.x > fromX ? 6 : -6); }
    burst(e.x + e.w / 2, e.y + e.h / 2, e === G.boss ? '#ffb02e' : '#fff', 5);
    if (e.hp <= 0) {
      e.dead = true;
      if (e === G.boss) bossDefeated();
      else { burst(e.x + e.w / 2, e.y + e.h / 2, '#ff8a2a', 12); G.items.push({ type: 'gem', x: e.x + e.w / 2, y: e.y, drop: true, vy: -4 }); }
    }
  }

  function bossDefeated() {
    G.barrier = false; SFX.boom(); setTimeout(SFX.win, 400);
    for (var i = 0; i < 6; i++) burst(G.boss.x + Math.random() * G.boss.w, G.boss.y + Math.random() * G.boss.h, ['#ffb02e', '#00ff96', '#7cc8ff'][i % 3], 14);
    toast('The Magma Dragon is beaten! Aurora is ahead!');
    setTimeout(function () { if (G && !G.won) toast('Run to the Aurora Star!'); }, 2400);
  }

  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) G.fx.push({ x: x, y: y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.8) * 4, life: 24 + Math.random() * 14, color: color });
  }

  function hurt(fromX) {
    var h = G.hero;
    if (h.inv > 0 || h.dash > 0 || G.won) return;
    h.hp--; h.inv = 90; h.vy = -5; h.vx = (h.x < fromX ? -4 : 4);
    SFX.hurt(); App.vibrate(80);
    if (h.hp <= 0) lose();
  }
  function lose() {
    G.lost = true; running = false;
    setTimeout(function () {
      var b = menu('<div class="big-emoji">🌋</div><h2>Oh no, Puffin Star!</h2><p style="text-align:center">The volcano got too hot this time. Try again — Aurora is waiting!</p>' +
        '<div class="btn-row"><button class="btn" id="vw-retry">Try again</button><button class="btn alt" id="vw-levels">Levels</button></div>', levelSelect);
      b.querySelector('#vw-retry').onclick = b.pick(function () { startLevel(G.n); resume(); });
      b.querySelector('#vw-levels').onclick = b.pick(levelSelect);
    }, 500);
  }
  function fall() {
    var h = G.hero;
    hurt(h.x);
    if (G.lost) return;
    h.x = G.respawn.x; h.y = G.respawn.y; h.vx = 0; h.vy = 0; h.inv = 90;
    G.trail = [];
  }

  function win() {
    G.won = true; SFX.win();
    var n = G.n, prevDone = save.done;
    save.done = Math.max(save.done, n + 1);
    save.stars[n] = Math.max(save.stars[n] || 0, G.stars);
    persist();
    var newPowers = POWERS.filter(function (p) { return p.unlock > prevDone && p.unlock <= save.done; });
    for (var i = 0; i < 30; i++) G.fx.push({ x: G.hero.x + (Math.random() - 0.5) * 300, y: G.hero.y - 120 - Math.random() * 80, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, life: 90, color: ['#00ff96', '#ffd23f', '#ff7aa8', '#7cc8ff'][i % 4] });
    setTimeout(function () {
      running = false;
      var last = n === LEVELS.length - 1;
      var html = '<div class="big-emoji">' + (last ? '🌌' : '🌋') + '</div><h2>' + (last ? 'You reached Aurora!' : 'Stage complete!') + '</h2>' +
        (last ? '<p style="text-align:center">The volcanic heat fades away as colourful lights dance across the sky. Your friends are waiting:</p>' +
          '<div class="vw-greet">' + AURORA_FRIENDS.map(function (a) { return '<p><b>' + a[0] + ':</b> “' + a[1] + '”</p>'; }).join('') + '</div>' : '') +
        '<div class="au-stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < G.stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
        '<p style="text-align:center">💎 ' + G.gems + ' crystals</p>' +
        (newPowers.length ? '<p style="text-align:center">New powers: <b>' + newPowers.map(function (p) { return p.name; }).join(', ') + '</b> ✨</p>' : '') +
        (last ? '<p style="text-align:center;font-weight:800">Congratulations! You completed Volcano World! 🏆</p>' : '') +
        '<div class="btn-row">' + (!last ? '<button class="btn" id="vw-next">Next stage &#x203A;</button>' : '') + '<button class="btn alt" id="vw-levels">Stages</button></div>';
      var b = menu(html, levelSelect);
      var nx = b.querySelector('#vw-next'); if (nx) nx.onclick = b.pick(function () { startLevel(n + 1); resume(); });
      b.querySelector('#vw-levels').onclick = b.pick(levelSelect);
    }, 1500);
  }

  function update() {
    var h = G.hero; G.t++;
    if (G.toastT > 0) G.toastT--;
    if (input.switchQ) { input.switchQ = false; cyclePower(1); }
    if (G.won) { h.vx *= 0.8; h.vy += 0.55; move(h, h.vx, h.vy); if (h.onGround && G.t % 30 === 0) h.vy = -6; updateFx(); return; }
    // movement
    var dir = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    if (dir) h.f = dir;
    if (h.dash > 0) { h.dash--; h.vx = 9 * h.f; }
    else h.vx += (dir * 3.3 - h.vx) * (h.onGround ? 0.3 : 0.18);
    if (input.jumpQ) {
      input.jumpQ = false;
      if (h.onGround || h.jumps < 2) { h.vy = h.onGround ? -10.8 : -9.8; h.jumps = h.onGround ? 1 : 2; SFX.jump(); if (!h.onGround) burst(h.x + h.w / 2, h.y + h.h, '#e8f6ff', 5); }
    }
    if (!input.jump && h.vy < -4) h.vy += 0.6; // short hop when jump released early
    h.vy = Math.min(h.vy + 0.55, 12);
    move(h, h.vx, h.vy);
    if (h.onGround) h.jumps = 0;
    if (h.x > G.W * T - h.w) h.x = G.W * T - h.w;
    if (h.y > VH + 40) fall();
    if (G.lost) return;
    if (input.attackQ) { input.attackQ = false; attack(); }
    if (h.cool > 0) h.cool--; if (h.atk > 0) h.atk--; if (h.inv > 0) h.inv--;
    // spikes
    var c0 = Math.floor(h.x / T), c1 = Math.floor((h.x + h.w) / T), r0 = Math.floor(h.y / T), r1 = Math.floor((h.y + h.h) / T);
    for (var c = c0; c <= c1; c++) for (var rr = r0; rr <= r1; rr++)
      if (tileAt(c, rr) === '^' && overlap(h, { x: c * T + 4, y: rr * T + 22, w: T - 8, h: T - 22 })) hurt(c * T + 20);
    // melee / area / beam / dash hit boxes
    if (h.swing) {
      var sw = h.swing, box;
      sw.t--;
      if (sw.area) box = { x: h.x + h.w / 2 - sw.area, y: h.y + h.h / 2 - sw.area, w: sw.area * 2, h: sw.area * 2 };
      else if (sw.dash) box = { x: h.x - 6, y: h.y - 4, w: h.w + 12, h: h.h + 8 };
      else if (sw.beam) box = { x: h.f > 0 ? h.x + h.w : h.x - sw.range, y: h.y + (sw.pull ? -4 : 6), w: sw.range, h: sw.pull ? 36 : 16 };
      else box = { x: h.f > 0 ? h.x + h.w / 2 : h.x + h.w / 2 - sw.range, y: h.y - 14, w: sw.range, h: h.h + 22 };
      targets().forEach(function (e) { if (sw.hit.indexOf(e) < 0 && overlap(box, e)) { sw.hit.push(e); damage(e, sw.dmg, h.x, false, sw.pw); } });
      if (sw.shield) G.eshots.forEach(function (s) { if (overlap(box, { x: s.x - 6, y: s.y - 6, w: 12, h: 12 })) { s.life = 0; burst(s.x, s.y, '#ff9b9b', 6); } });
      if (sw.t <= 0) h.swing = null;
    }
    // trail for followers
    var lt = G.trail[G.trail.length - 1];
    if (!lt || Math.abs(lt.x - h.x) + Math.abs(lt.y - h.y) > 1.5) G.trail.push({ x: h.x, y: h.y, f: h.f });
    if (G.trail.length > 200) G.trail.shift();
    updateEnemies(); updateBoss(); updateShots(); updateItems(); updateFollowers(); updateFx();
    // camera
    var target = h.x + h.w / 2 - VW * 0.4;
    G.cam += (Math.max(0, Math.min(G.W * T - VW, target)) - G.cam) * 0.15;
  }

  function updateEnemies() {
    var h = G.hero;
    G.enemies.forEach(function (e) {
      if (e.dead) return;
      if (e.flash > 0) e.flash--;
      if (Math.abs(e.x - h.x) > 520) return; // sleep when far away
      if (e.frozen > 0) { e.frozen--; }
      else if (e.type === 'bat') { e.ph += 0.05; e.x = e.ox + Math.sin(e.ph) * 60; e.y = e.oy + Math.sin(e.ph * 2) * 18; }
      else {
        e.vy = Math.min(e.vy + 0.5, 10);
        // turn around at walls and ledges
        var ahead = e.vx > 0 ? e.x + e.w + 2 : e.x - 2;
        if (e.onGround && !solidAt(ahead, e.y + e.h + 6)) e.vx = -e.vx;
        var vx = e.vx;
        if (move(e, e.vx, e.vy)) e.vx = -vx;
        if (e.y > VH + 60) e.dead = true;
      }
      if (!G.won && overlap(h, e)) {
        var stomp = h.vy > 1 && h.y + h.h - e.y < 16 && e.type !== 'spiky';
        if (stomp) { damage(e, 2, h.x); h.vy = -8; h.jumps = 1; }
        else if (h.dash <= 0) hurt(e.x + e.w / 2);
      }
    });
  }

  function updateBoss() {
    var B = G.boss, h = G.hero;
    if (!B || B.dead) return;
    if (Math.abs(B.x - h.x) > 560) return;
    if (B.flash > 0) B.flash--;
    if (B.stun > 0) { B.stun--; if (overlap(h, B) && h.vy > 1 && h.y + h.h - B.y < 18) { damage(B, 2, h.x); h.vy = -9; } return; }
    B.t++;
    var rage = B.hp < B.max / 2;
    B.x = B.home + Math.sin(B.t * (rage ? 0.022 : 0.015)) * 260;
    B.y = 50 + Math.sin(B.t * 0.04) * 24;
    if (B.t % (rage ? 70 : 100) === 0) {
      var cx = B.x + B.w / 2, cy = B.y + B.h - 10;
      for (var i = -1; i <= 1; i++) {
        var ang = Math.atan2(h.y + h.h / 2 - cy, h.x + h.w / 2 - cx) + i * 0.3;
        G.eshots.push({ x: cx, y: cy, vx: Math.cos(ang) * 3.2, vy: Math.sin(ang) * 3.2, life: 160 });
      }
    }
    if (B.t % 420 === 0 && G.enemies.filter(function (e) { return !e.dead; }).length < 6) G.enemies.push(enemy('walk', B.x + B.w / 2, B.y + B.h));
    if (overlap(h, B)) {
      if (h.vy > 1 && h.y + h.h - B.y < 18) { damage(B, 2, h.x); h.vy = -9; }
      else hurt(B.x + B.w / 2);
    }
  }

  function updateShots() {
    var h = G.hero;
    G.shots.forEach(function (s) {
      s.life--;
      if (s.homing) {
        var best = null, bd = 1e9;
        targets().forEach(function (e) { var d = Math.hypot(e.x + e.w / 2 - s.x, e.y + e.h / 2 - s.y); if (d < bd && d < 320) { bd = d; best = e; } });
        if (best) { var a = Math.atan2(best.y + best.h / 2 - s.y, best.x + best.w / 2 - s.x); s.vx += Math.cos(a) * 0.5; s.vy += Math.sin(a) * 0.5; var sp = Math.hypot(s.vx, s.vy); if (sp > 6) { s.vx *= 6 / sp; s.vy *= 6 / sp; } }
      }
      if (s.grav) s.vy += 0.4;
      s.x += s.vx; s.y += s.vy;
      if (s.cloud) { // rain cloud: floats forward and drops raindrops
        if (s.life % 7 === 0) G.shots.push({ x: s.x + (Math.random() - 0.5) * 22, y: s.y + 10, vx: 0, vy: 6.5, r: 3, dmg: s.dmg, life: 50, color: '#9fd8ff', style: 'drop', pw: s.pw });
        return;
      }
      var hitWall = solidAt(s.x, s.y);
      var box = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
      var hitE = null;
      targets().forEach(function (e) { if (!hitE && overlap(box, e) && !(s.hit && s.hit.indexOf(e) >= 0)) hitE = e; });
      if (s.style === 'bomb' && (hitWall || hitE || s.life <= 0)) {
        SFX.boom(); burst(s.x, s.y, '#ffb43c', 18); burst(s.x, s.y, '#555', 8);
        var ex = { x: s.x - 55, y: s.y - 55, w: 110, h: 110 };
        targets().forEach(function (e) { if (overlap(ex, e)) damage(e, s.dmg, s.x, false, s.pw); });
        s.life = 0; return;
      }
      if (hitE) {
        damage(hitE, s.dmg, s.x, s.freeze, s.pw);
        if (s.pierce) s.hit.push(hitE); else s.life = 0;
      }
      if (hitWall && !s.pierce) { s.life = 0; burst(s.x, s.y, s.color, 4); }
    });
    G.shots = G.shots.filter(function (s) { return s.life > 0; });
    G.eshots.forEach(function (s) {
      s.life--; s.x += s.vx; s.y += s.vy;
      if (overlap({ x: s.x - 7, y: s.y - 7, w: 14, h: 14 }, h)) { s.life = 0; hurt(s.x); }
      if (solidAt(s.x, s.y)) s.life = 0;
    });
    G.eshots = G.eshots.filter(function (s) { return s.life > 0; });
  }

  function updateItems() {
    var h = G.hero, hb = { x: h.x - 4, y: h.y - 4, w: h.w + 8, h: h.h + 8 };
    G.items.forEach(function (it) {
      if (it.taken) return;
      if (it.pulled && it.type === 'gem') { var ga = Math.atan2(h.y + h.h / 2 - it.y, h.x + h.w / 2 - it.x); it.x += Math.cos(ga) * 7; it.y += Math.sin(ga) * 7; }
      if (it.drop) { it.vy += 0.3; it.y += it.vy; if (solidAt(it.x, it.y + 8)) { it.drop = false; it.y = Math.floor((it.y + 8) / T) * T - 10; } }
      var box = it.type === 'goal' ? { x: it.x - 20, y: it.y - 60, w: 40, h: 60 } : it.type === 'flag' ? { x: it.x - 10, y: it.y - 60, w: 20, h: 60 } : { x: it.x - 12, y: it.y - 12, w: 24, h: 24 };
      if (!overlap(hb, box)) return;
      if (it.type === 'gem') { it.taken = true; G.gems++; SFX.gem(); burst(it.x, it.y, '#7cf3ff', 5); }
      else if (it.type === 'star') { it.taken = true; G.stars++; SFX.star(); burst(it.x, it.y, '#ffd23f', 14); toast('Aurora star ' + G.stars + ' of 3!'); }
      else if (it.type === 'flag' && !it.on) { it.on = true; G.respawn = { x: it.x - 12, y: it.y - 40 }; SFX.gem(); toast('Checkpoint!'); if (G.hero.hp < 5) G.hero.hp++; }
      else if (it.type === 'goal' && !G.won) { if (G.boss && !G.boss.dead) return; win(); }
    });
    G.cages.forEach(function (cg) {
      if (cg.open) return;
      if (cg.boss && !cg.unlocked) return;
      if (overlap(hb, { x: cg.x - 22, y: cg.y - 46, w: 44, h: 46 })) {
        cg.open = true; G.freed.push(cg.id); if (G.team.indexOf(cg.id) < 0) G.team.push(cg.id);
        SFX.rescue(); burst(cg.x, cg.y - 20, '#ffe680', 20); toast('You rescued ' + FRIENDS[cg.id].name + '!');
      }
    });
  }

  function updateFollowers() {
    G.team.forEach(function (id, i) {
      var p = G.trail[G.trail.length - 1 - (i + 1) * 12];
      if (!p) return;
      if ((G.t + i * 23) % 110 !== 0) return;
      var best = null, bd = 190;
      targets().forEach(function (e) { var d = Math.hypot(e.x + e.w / 2 - p.x, e.y + e.h / 2 - p.y); if (d < bd) { bd = d; best = e; } });
      if (!best) return;
      var a = Math.atan2(best.y + best.h / 2 - p.y - 10, best.x + best.w / 2 - p.x - 12);
      G.shots.push({ x: p.x + 12, y: p.y + 10, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, r: 4, dmg: 1, life: 50, color: '#ffe680', style: 'star' });
    });
  }
  function updateFx() {
    G.fx.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; });
    G.fx = G.fx.filter(function (p) { return p.life > 0; });
  }

  // ---------------- drawing ----------------
  var SKIES = [['#2a0d10', '#8a3216'], ['#1d0a10', '#6a1f16'], ['#140a1e', '#5a1e2a'], ['#0c0a22', '#4a1a2a']];
  var AURORA_GLOW = [0.05, 0.12, 0.25, 0.5]; // the aurora gets brighter as you climb closer
  var STARS = []; (function () { var r = rng(7); for (var i = 0; i < 70; i++) STARS.push([r() * 1600, r() * 220, r() * 1.6 + 0.4]); })();

  function drawSky() {
    var s = SKIES[LEVELS[G.n].sky], g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, s[0]); g.addColorStop(1, s[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#ffe0b0';
    STARS.forEach(function (st) { var x = ((st[0] - G.cam * 0.1) % 1600 + 1600) % 1600; if (x < VW && st[1] < 150) { ctx.globalAlpha = 0.25 + 0.3 * Math.sin(G.t * 0.05 + st[0]); ctx.fillRect(x, st[1], st[2], st[2]); } });
    ctx.globalAlpha = 1;
    // the aurora far ahead: faint at the start, bright at the summit, full once the dragon is beaten
    var glow = AURORA_GLOW[G.n] * (G.boss && !G.boss.dead ? 0.6 : 1) + (G.boss && G.boss.dead ? 0.5 : 0) + (G.won ? 0.4 : 0);
    [['0,255,150', 40, 0], ['80,200,255', 64, 2], ['200,120,255', 88, 4]].forEach(function (band) {
      ctx.beginPath();
      for (var x = 0; x <= VW; x += 10) {
        var y = band[1] + Math.sin((x + G.cam * 0.2) * 0.012 + G.t * 0.01 + band[2]) * 18 + Math.sin(x * 0.03 + G.t * 0.02) * 5;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (x = VW; x >= 0; x -= 10) ctx.lineTo(x, band[1] + 60 + Math.sin((x + G.cam * 0.2) * 0.01 + band[2]) * 14);
      ctx.closePath();
      var gg = ctx.createLinearGradient(0, band[1] - 30, 0, band[1] + 70), a = Math.min(0.55, (0.3 + 0.1 * Math.sin(G.t * 0.02 + band[2])) * glow);
      gg.addColorStop(0, 'rgba(' + band[0] + ',0)'); gg.addColorStop(0.5, 'rgba(' + band[0] + ',' + a + ')'); gg.addColorStop(1, 'rgba(' + band[0] + ',0)');
      ctx.fillStyle = gg; ctx.fill();
    });
    // far volcanoes with glowing tops
    var off = G.cam * 0.25;
    for (var k = -1; k < 4; k++) {
      var vx = ((k * 220 - off) % 880 + 880) % 880 - 160, top = 190 + (k & 1) * 30;
      poly([[vx, 330], [vx + 70, top], [vx + 100, top], [vx + 170, 330]], 'rgba(40,14,12,0.85)');
      ctx.save(); ctx.globalAlpha = 0.5 + 0.25 * Math.sin(G.t * 0.05 + k); poly([[vx + 70, top], [vx + 100, top], [vx + 92, top + 10], [vx + 78, top + 10]], '#ff6a2a'); ctx.restore();
    }
    // rising embers
    for (var i = 0; i < 18; i++) {
      var ex = ((i * 97 - G.cam * 0.5) % VW + VW) % VW, ey = VH - ((G.t * (0.6 + (i % 4) * 0.2) + i * 53) % VH);
      ctx.globalAlpha = 0.6; ctx.fillStyle = i % 3 ? '#ff8a2a' : '#ffd23f'; ctx.fillRect(ex, ey, 2, 2);
    }
    ctx.globalAlpha = 1;
    // lava sea below the ground — fall in a gap and you land in it
    var lg = ctx.createLinearGradient(0, 360, 0, VH); lg.addColorStop(0, '#ffb02e'); lg.addColorStop(1, '#e0400f');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(0, VH);
    for (var lx = 0; lx <= VW; lx += 10) ctx.lineTo(lx, 364 + Math.sin((lx + G.cam) * 0.05 + G.t * 0.08) * 3);
    ctx.lineTo(VW, VH); ctx.fill();
  }

  function drawTiles() {
    var c0 = Math.floor(G.cam / T), c1 = c0 + Math.ceil(VW / T) + 1;
    for (var r = 0; r < ROWS; r++) for (var c = c0; c <= c1; c++) {
      var t = tileAt(c, r), x = Math.round(c * T - G.cam), y = r * T;
      if (t === '#') { // basalt rock with glowing cracks
        ctx.fillStyle = '#3a2420'; ctx.fillRect(x, y, T, T);
        if (tileAt(c, r - 1) !== '#') { ctx.fillStyle = '#24140f'; ctx.fillRect(x, y, T, 10); ctx.fillStyle = (c + r) % 3 ? '#ff6a2a' : '#ffb02e'; ctx.fillRect(x + 4 + (c % 3) * 6, y + 8, 10, 2); }
        else { ctx.fillStyle = '#4a2c24'; ctx.fillRect(x + 8, y + 14, 6, 4); ctx.fillRect(x + 26, y + 28, 5, 4); if ((c * 7 + r) % 5 === 0) { ctx.fillStyle = '#c43a12'; ctx.fillRect(x + 16, y + 6, 2, 10); } }
      } else if (t === '=') { // obsidian ledge
        ctx.fillStyle = '#1e1428'; roundRect(x, y + 4, T, 24, 5); ctx.fill();
        ctx.fillStyle = '#4a3a6a'; ctx.fillRect(x + 3, y + 6, T - 6, 3);
        ctx.fillStyle = '#ff6a2a'; ctx.fillRect(x + 6, y + 26, T - 12, 2);
      } else if (t === '^') { // little fire jets
        for (var k = 0; k < 3; k++) {
          var fl = 6 + Math.sin(G.t * 0.3 + k + c) * 4;
          poly([[x + k * 13 + 1, y + T], [x + k * 13 + 7, y + 18 - fl], [x + k * 13 + 13, y + T]], '#ff5a1f');
          poly([[x + k * 13 + 4, y + T], [x + k * 13 + 7, y + 26 - fl / 2], [x + k * 13 + 10, y + T]], '#ffd23f');
        }
      } else if (t === 'X' && G.barrier) {
        ctx.fillStyle = 'rgba(255,90,30,' + (0.45 + 0.2 * Math.sin(G.t * 0.1 + r)) + ')'; ctx.fillRect(x + 8, y, 24, T);
      }
    }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function poly(pts, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
  function line(x1, y1, x2, y2, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function starShape(x, y, r1, r2, n, rot, color) {
    var pts = []; for (var i = 0; i < n * 2; i++) { var r = i % 2 ? r2 : r1, a = rot + i * Math.PI / n - Math.PI / 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    poly(pts, color);
  }

  // Puffin Star — and the puffin friends in other colours
  function drawPuffin(x, y, f, back, bob, hero) {
    var cx = x + 12, cy = y + 15 + bob;
    circle(cx - 6, y + 27, 4, '#ff8a1f'); circle(cx + 6, y + 27, 4, '#ff8a1f'); // feet
    circle(cx, cy, 14, back);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx + 3 * f, cy + 2, 10, 11, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx + 4 * f, cy - 4, 2.6, '#1b1b2a'); circle(cx + 5 * f, cy - 5, 0.9, '#fff');
    poly([[cx + 9 * f, cy - 3], [cx + 19 * f, cy + 1], [cx + 9 * f, cy + 4]], '#ff8a1f');
    line(cx + 9 * f, cy + 1, cx + 15 * f, cy + 1, '#d1541a', 1.5);
    if (hero) starShape(cx + 2 * f, cy + 7, 4.5, 2, 5, 0, '#ffd23f');
    ctx.fillStyle = back; ctx.beginPath(); ctx.ellipse(cx - 9 * f, cy + 3, 5, 8, 0.4 * f, 0, Math.PI * 2); ctx.fill(); // wing
  }
  function drawOwl(x, y, f, bob) {
    var cx = x + 12, cy = y + 14 + bob;
    poly([[cx - 12, cy - 8], [cx - 8, cy - 20], [cx - 3, cy - 10]], '#3b2a6b'); poly([[cx + 12, cy - 8], [cx + 8, cy - 20], [cx + 3, cy - 10]], '#3b2a6b');
    circle(cx, cy, 14, '#4a3a86');
    circle(cx - 5, cy - 2, 5, '#ffd23f'); circle(cx + 5, cy - 2, 5, '#ffd23f'); circle(cx - 5 + f, cy - 2, 2.4, '#111'); circle(cx + 5 + f, cy - 2, 2.4, '#111');
    poly([[cx - 2, cy + 3], [cx + 2, cy + 3], [cx, cy + 7]], '#ff9a2a');
    ctx.fillStyle = '#c9d2e3'; ctx.fillRect(cx - 12, cy - 10, 24, 3);
    line(cx + 13 * f, cy + 12, cx + 22 * f, cy - 10, '#c9d2e3', 2.5);
  }
  function drawWalrus(x, y, f, bob) {
    var cx = x + 13, cy = y + 13 + bob;
    ctx.fillStyle = '#8c6d5a'; ctx.beginPath(); ctx.ellipse(cx, cy + 2, 17, 14, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx - 5 + 2 * f, cy - 4, 2.2, '#111'); circle(cx + 5 + 2 * f, cy - 4, 2.2, '#111');
    ctx.fillStyle = '#b89a86'; ctx.beginPath(); ctx.ellipse(cx + 2 * f, cy + 3, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    line(cx - 2 + 2 * f, cy + 6, cx - 3 + 2 * f, cy + 14, '#fffbe8', 3); line(cx + 4 + 2 * f, cy + 6, cx + 5 + 2 * f, cy + 14, '#fffbe8', 3);
    poly([[cx - 9, cy - 10], [cx - 9, cy - 20], [cx - 4, cy - 14], [cx, cy - 22], [cx + 4, cy - 14], [cx + 9, cy - 20], [cx + 9, cy - 10]], '#ffd23f');
  }
  function drawHedgehog(x, y, f, bob) {
    var cx = x + 12, cy = y + 16 + bob;
    for (var i = 0; i < 6; i++) { var a = Math.PI + 0.3 + i * 0.45; poly([[cx + Math.cos(a) * 8, cy + Math.sin(a) * 8], [cx + Math.cos(a + 0.2) * 17, cy + Math.sin(a + 0.2) * 17], [cx + Math.cos(a + 0.4) * 8, cy + Math.sin(a + 0.4) * 8]], '#6b4a2e'); }
    circle(cx, cy, 11, '#8a6440');
    ctx.fillStyle = '#e8cfa8'; ctx.beginPath(); ctx.ellipse(cx + 5 * f, cy + 2, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx + 6 * f, cy - 2, 1.8, '#111'); circle(cx + 12 * f, cy + 2, 2, '#3a2a1a');
    ctx.fillStyle = '#e5484d'; ctx.fillRect(cx - 9, cy + 6, 18, 4);
  }
  function drawTurtle(x, y, f, bob) { // Captain Mossy
    var cx = x + 14, cy = y + 16 + bob;
    circle(cx + 13 * f, cy - 4, 7, '#c9b48a');
    circle(cx + 15 * f, cy - 6, 1.6, '#111');
    ctx.fillStyle = '#3f7f3a'; ctx.beginPath(); ctx.ellipse(cx, cy, 15, 11, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2d5e2a'; ctx.fillRect(cx - 15, cy - 1, 30, 4);
    circle(cx - 5, cy - 6, 3, '#5aa04f'); circle(cx + 4, cy - 8, 3, '#5aa04f');
    ctx.fillStyle = '#e8d9a8'; ctx.beginPath(); ctx.ellipse(cx + 13 * f, cy - 11, 8, 4, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx + 13 * f - 9, cy - 11, 18, 2);
    circle(cx + 19 * f, cy - 13, 2, '#fff7a0');
    circle(cx - 8, cy + 9, 3, '#c9b48a'); circle(cx + 8, cy + 9, 3, '#c9b48a');
  }
  function drawFriend(id, x, y, f, bob) {
    var d = FRIENDS[id];
    if (d.kind === 'puffin') drawPuffin(x, y, f, d.color, bob, false);
    else if (d.kind === 'owl') drawOwl(x, y, f, bob);
    else if (d.kind === 'walrus') drawWalrus(x, y, f, bob);
    else drawHedgehog(x, y, f, bob);
  }

  // Hats & tools — Ananya's designs for each power
  function drawPower(p, x, y, f, atk) {
    var cx = x + 12, top = y + 2, cy = y + 15;
    switch (p.id) {
      case 'blade':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx - 18 * f, top - 10]], '#22b14c'); ctx.fillStyle = '#ffd700'; ctx.fillRect(cx - 12, top + 2, 24, 3);
        line(cx + 12 * f, cy, atk ? cx + 34 * f : cx + 18 * f, atk ? cy + 4 : cy - 16, '#dff2ff', 3.5); break;
      case 'boomer':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx, top - 14]], '#1e64dc'); circle(cx, top - 14, 4, '#ffdc00');
        if (!atk) { circle(cx + 16 * f, cy + 2, 6, '#2a2a35'); circle(cx + 16 * f, cy - 5, 2, '#ff6a00'); } break;
      case 'yoyo':
        ctx.fillStyle = '#dc143c'; ctx.beginPath(); ctx.arc(cx, top + 6, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - 18 * f - (f < 0 ? 0 : 0), top + 3, 10 * f, 3);
        var yd = atk ? 50 : 16; line(cx + 10 * f, cy + 4, cx + yd * f, cy + 8, '#fff', 1.5); circle(cx + yd * f, cy + 8, 5, '#ff3232'); break;
      case 'staff':
        ctx.fillStyle = '#ffd700'; ctx.fillRect(cx - 13, top + 2, 26, 4); circle(cx, top + 4, 3, '#ff0000');
        var sl = atk ? 46 : 26; line(cx - 10 * f, cy + 8, cx + sl * f, cy - 12, '#d23c3c', 3.5); circle(cx + sl * f, cy - 12, 3, '#ffd700'); break;
      case 'ranger':
        ctx.fillStyle = '#a0643c'; ctx.beginPath(); ctx.ellipse(cx, top + 3, 18, 4, 0, 0, Math.PI * 2); ctx.fill(); roundRect(cx - 9, top - 7, 18, 10, 3); ctx.fill();
        ctx.fillStyle = '#ff8c00'; ctx.fillRect(f > 0 ? cx + 10 : cx - 22, cy, 12, 6); break;
      case 'frost':
        poly([[cx - 12, top + 4], [cx - 8, top - 10], [cx - 3, top], [cx, top - 14], [cx + 3, top], [cx + 8, top - 10], [cx + 12, top + 4]], '#64dcff'); break;
      case 'mirror':
        poly([[cx - 12, top + 4], [cx, top + 4], [cx - 16, top - 10]], '#b464f0'); poly([[cx + 12, top + 4], [cx, top + 4], [cx + 16, top - 10]], '#b464f0');
        circle(cx - 16, top - 10, 3.5, '#ffe664'); circle(cx + 16, top - 10, 3.5, '#ffe664'); break;
      case 'beetle':
        ctx.fillStyle = '#2860c8'; ctx.beginPath(); ctx.arc(cx, top + 8, 14, Math.PI, 0); ctx.fill();
        poly([[cx + 4 * f, top - 2], [cx + 2 * f, top - 18], [cx + 12 * f, top - 8]], '#ffc800'); break;
      case 'beam':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx - 10, top - 14]], '#ffb400'); circle(cx - 10, top - 14, 3, '#ff4040');
        line(cx + 10 * f, cy + 8, cx + 18 * f, cy - 10, '#c86432', 2.5); circle(cx + 18 * f, cy - 10, 4, '#ffff64'); break;
      case 'bell':
        circle(cx - 11, top - 2, 6, '#ffd700'); circle(cx + 11, top - 2, 6, '#ffd700'); circle(cx + 16 * f, cy + 4, 5, '#ffd700'); break;
      case 'blaster':
        ctx.fillStyle = '#00ffc8'; ctx.fillRect(cx - 4 + 3 * f, cy - 9, 14, 4); ctx.fillStyle = '#505a6e'; roundRect(f > 0 ? cx + 10 : cx - 26, cy - 2, 16, 8, 2); ctx.fill(); break;
      case 'axe':
        ctx.fillStyle = '#82828c'; ctx.beginPath(); ctx.arc(cx, top + 6, 13, Math.PI, 0); ctx.fill();
        poly([[cx - 12, top + 2], [cx - 19, top - 9], [cx - 8, top - 2]], '#fff'); poly([[cx + 12, top + 2], [cx + 19, top - 9], [cx + 8, top - 2]], '#fff');
        var ax = cx + 22 * f, ay = atk ? cy + 8 : cy - 12; line(cx + 10 * f, cy + 4, ax, ay, '#78461e', 2.5); circle(ax, ay, 6, '#b4bec8'); break;
      case 'bat':
        poly([[cx - 9, top + 2], [cx - 20, top - 10], [cx - 14, top + 6]], '#3c145a'); poly([[cx + 9, top + 2], [cx + 20, top - 10], [cx + 14, top + 6]], '#3c145a'); break;
      case 'parasol':
        var px = cx + 14 * f; line(px, cy + 6, px, top - 12, '#c8a050', 2.5);
        ctx.fillStyle = atk ? '#ff7070' : '#ff3c3c'; ctx.beginPath(); ctx.arc(px, top - 12, 16, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(px, top - 12); ctx.arc(px, top - 12, 16, Math.PI * 1.35, Math.PI * 1.65); ctx.fill(); break;
      case 'spear':
        ctx.fillStyle = '#ff6400'; ctx.fillRect(cx - 13, top + 2, 26, 3); poly([[cx - 10, top + 2], [cx - 15, top - 12], [cx - 6, top - 1]], '#fff');
        var th = atk ? 20 : 0; line(cx - 10 * f, cy + 4, cx + (26 + th) * f, cy + 4, '#a06e32', 2.5);
        poly([[cx + (26 + th) * f, cy], [cx + (36 + th) * f, cy + 4], [cx + (26 + th) * f, cy + 8]], '#c8dcff'); break;
      case 'leaf':
        ctx.fillStyle = '#32cd32'; ctx.beginPath(); ctx.ellipse(cx - 8, top, 7, 3.5, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#228b22'; ctx.beginPath(); ctx.ellipse(cx, top - 4, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#32cd32'; ctx.beginPath(); ctx.ellipse(cx + 8, top, 7, 3.5, 0.4, 0, Math.PI * 2); ctx.fill(); break;
      case 'plasma':
        poly([[cx - 13, top + 4], [cx - 9, top - 12], [cx - 3, top - 2], [cx, top - 16], [cx + 3, top - 2], [cx + 9, top - 12], [cx + 13, top + 4]], '#00ff78'); break;
      case 'spark':
        [-130, -100, -80, -50].forEach(function (a) { var r = a * Math.PI / 180; line(cx + 13 * Math.cos(r), cy + 13 * Math.sin(r), cx + 24 * Math.cos(r), cy + 24 * Math.sin(r), '#ffff00', 2.5); }); break;
      case 'railroad': // crossbuck sign on the head; the gate arm drops down when used
        ctx.save(); ctx.translate(cx, top - 6);
        [0.6, -0.6].forEach(function (a) { ctx.save(); ctx.rotate(a); ctx.fillStyle = '#fff'; ctx.fillRect(-14, -3, 28, 6); ctx.strokeStyle = '#d0202a'; ctx.lineWidth = 1.2; ctx.strokeRect(-14, -3, 28, 6); ctx.restore(); });
        ctx.restore();
        circle(cx - 6, top + 4, 2.6, G.t % 30 < 15 ? '#ff3b3b' : '#5a1010'); circle(cx + 6, top + 4, 2.6, G.t % 30 < 15 ? '#5a1010' : '#ff3b3b');
        break;
      case 'magnet':
        ctx.lineWidth = 6; ctx.lineCap = 'butt'; ctx.strokeStyle = '#e5303a'; ctx.beginPath(); ctx.arc(cx, top - 2, 9, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#e5303a'; ctx.fillRect(cx - 12, top - 2, 6, 6); ctx.fillStyle = '#3a6ae5'; ctx.fillRect(cx + 6, top - 2, 6, 6);
        ctx.fillStyle = '#eee'; ctx.fillRect(cx - 12, top + 3, 6, 3); ctx.fillRect(cx + 6, top + 3, 6, 3); break;
      case 'cloud':
        circle(cx - 7, top, 6, '#e8eef8'); circle(cx + 7, top, 6, '#e8eef8'); circle(cx, top - 5, 8, '#fff');
        line(cx + 2, top + 5, cx - 1, top + 11, '#ffef3a', 2); break;
      case 'psychic':
        ctx.fillStyle = '#dcdcf0'; ctx.beginPath(); ctx.arc(cx, top + 6, 13, Math.PI, 0); ctx.fill();
        var oy = top - 8 + Math.sin(G.t * 0.15) * 3; circle(cx + 16 * f, oy, 5, '#c850ff'); circle(cx + 16 * f, oy, 2.2, '#fff'); break;
    }
  }

  function drawEnemy(e) {
    var x = e.x - G.cam, y = e.y;
    if (x < -60 || x > VW + 60 || e.dead) return;
    ctx.save();
    if (e.flash > 0 && e.flash % 2) ctx.globalAlpha = 0.4;
    if (e.type === 'walk') { // ember blob with a flame on top
      var sq = Math.sin(G.t * 0.2) * 1.5, fl = Math.sin(G.t * 0.35 + e.x) * 3;
      poly([[x + 6, y + 6], [x + 13, y - 8 - fl], [x + 20, y + 6]], '#ffb02e'); poly([[x + 9, y + 6], [x + 13, y - 2 - fl / 2], [x + 17, y + 6]], '#fff1a8');
      ctx.fillStyle = '#e8501a'; ctx.beginPath(); ctx.ellipse(x + 13, y + 14 - sq / 2, 14, 11 + sq / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.ellipse(x + 9, y + 9, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      var d = e.vx > 0 ? 2 : -2;
      circle(x + 9 + d, y + 13, 3.5, '#fff'); circle(x + 17 + d, y + 13, 3.5, '#fff'); circle(x + 9 + d * 1.5, y + 14, 1.6, '#2a0d05'); circle(x + 17 + d * 1.5, y + 14, 1.6, '#2a0d05');
      line(x + 6 + d, y + 8, x + 11 + d, y + 10, '#5a1a05', 2); line(x + 20 + d, y + 8, x + 15 + d, y + 10, '#5a1a05', 2);
    } else if (e.type === 'spiky') { // spiky magma rock
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + G.t * 0.03; poly([[x + 13 + Math.cos(a - 0.3) * 10, y + 13 + Math.sin(a - 0.3) * 10], [x + 13 + Math.cos(a) * 18, y + 13 + Math.sin(a) * 18], [x + 13 + Math.cos(a + 0.3) * 10, y + 13 + Math.sin(a + 0.3) * 10]], '#2a1a18'); }
      circle(x + 13, y + 13, 11, '#4a2a22'); line(x + 7, y + 16, x + 13, y + 10, '#ff6a2a', 2); line(x + 13, y + 10, x + 19, y + 15, '#ff6a2a', 2);
      circle(x + 9, y + 11, 2.5, '#ffd23f'); circle(x + 17, y + 11, 2.5, '#ffd23f');
    } else { // fire bat
      var w = Math.sin(G.t * 0.4) * 8;
      poly([[x + 13, y + 9], [x - 4, y + 2 + w], [x + 2, y + 14]], '#c43a12'); poly([[x + 13, y + 9], [x + 30, y + 2 + w], [x + 24, y + 14]], '#c43a12');
      circle(x + 13, y + 10, 8, '#ff6a2a'); circle(x + 10, y + 9, 2, '#fff1a8'); circle(x + 16, y + 9, 2, '#fff1a8');
    }
    if (e.frozen > 0) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#bff3ff'; roundRect(x - 3, y - 3, e.w + 6, e.h + 6, 5); ctx.fill(); ctx.globalAlpha = 1; if (G.t % 30 < 15) { circle(x + e.w / 2 - 5, y - 8, 3, '#ff3b3b'); } else circle(x + e.w / 2 + 5, y - 8, 3, '#ff3b3b'); }
    ctx.restore();
  }

  function drawBoss() {
    var B = G.boss; if (!B || B.dead) return;
    var x = B.x - G.cam, y = B.y;
    if (x < -150 || x > VW + 150) return;
    ctx.save();
    if (B.flash > 0 && B.flash % 2) ctx.globalAlpha = 0.5;
    var rage = B.hp < B.max / 2, wf = Math.sin(G.t * 0.12) * 10, fx = (G.hero.x > B.x + B.w / 2) ? 1 : -1, mx = x + 55;
    // wings
    poly([[mx - 20, y + 30], [mx - 62, y + 2 + wf], [mx - 50, y + 40], [mx - 30, y + 50]], '#8a1f10');
    poly([[mx + 20, y + 30], [mx + 62, y + 2 + wf], [mx + 50, y + 40], [mx + 30, y + 50]], '#8a1f10');
    // body and belly
    ctx.fillStyle = '#c4300f'; ctx.beginPath(); ctx.ellipse(mx, y + 48, 34, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.ellipse(mx + 2 * fx, y + 54, 18, 16, 0, 0, Math.PI * 2); ctx.fill();
    // head
    ctx.fillStyle = '#d83a12'; ctx.beginPath(); ctx.ellipse(mx + 26 * fx, y + 24, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    poly([[mx + 16 * fx, y + 10], [mx + 10 * fx, y - 8], [mx + 22 * fx, y + 8]], '#3a1a10'); poly([[mx + 30 * fx, y + 9], [mx + 32 * fx, y - 10], [mx + 38 * fx, y + 10]], '#3a1a10');
    circle(mx + 30 * fx, y + 20, 5, rage ? '#ff3b3b' : '#ffd23f'); circle(mx + 31 * fx, y + 20, 2.2, '#2a0a0a');
    circle(mx + 44 * fx, y + 28, 2, '#5a1a05');
    if (G.t % 100 > 80 || B.stun > 0) { ctx.globalAlpha = 0.7; circle(mx + 50 * fx, y + 32, 6, B.stun > 0 ? '#9fd8ff' : '#ffb02e'); ctx.globalAlpha = 1; }
    // spikes on back
    for (var i = 0; i < 4; i++) poly([[mx - 24 + i * 12, y + 26], [mx - 18 + i * 12, y + 12], [mx - 12 + i * 12, y + 26]], '#ffd23f');
    if (B.stun > 0) { ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('STOPPED!', mx, y - 6); }
    ctx.restore();
    // health bar
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(100, 40, 200, 10);
    ctx.fillStyle = '#ff6a2a'; ctx.fillRect(100, 40, 200 * Math.max(0, B.hp) / B.max, 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('MAGMA DRAGON', 200, 36);
  }

  function drawItems() {
    G.items.forEach(function (it) {
      if (it.taken) return;
      var x = it.x - G.cam, y = it.y;
      if (x < -50 || x > VW + 50) return;
      if (it.type === 'gem') {
        var b = Math.sin(G.t * 0.08 + it.x) * 2;
        poly([[x, y - 8 + b], [x + 6, y - 1 + b], [x, y + 8 + b], [x - 6, y - 1 + b]], '#5be7ff'); poly([[x, y - 8 + b], [x + 6, y - 1 + b], [x, y + 1 + b]], '#c9fbff');
      } else if (it.type === 'star') {
        ctx.save(); ctx.globalAlpha = 0.35; circle(x, y, 16 + Math.sin(G.t * 0.1) * 2, '#ffd23f'); ctx.restore();
        starShape(x, y, 12, 5.5, 5, G.t * 0.03, '#ffd23f');
      } else if (it.type === 'flag') {
        line(x, y, x, y - 54, '#d8d8e0', 3);
        poly([[x, y - 54], [x + (it.on ? 24 : 18), y - 46], [x, y - 38]], it.on ? '#00e68a' : '#7a7f99');
      } else if (it.type === 'goal') {
        // the glowing spinning Aurora Star from Ananya's game
        var ang = G.t * 0.026, pts = [];
        ctx.save(); ctx.globalAlpha = 0.3 + 0.15 * Math.sin(G.t * 0.08); circle(x, y - 50, 40, '#00bfff'); ctx.restore();
        for (var i = 0; i < 24; i++) { var r = i % 2 ? 9 : 22, a = ang + i * Math.PI / 12; pts.push([x + Math.cos(a) * r, y - 50 + Math.sin(a) * r]); }
        poly(pts, '#00bfff'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        if (G.n === LEVELS.length - 1) drawTurtle(x + 14, y - 32, -1, G.won ? Math.abs(Math.sin(G.t * 0.2)) * -6 : 0);
      }
    });
    G.cages.forEach(function (cg) {
      var x = cg.x - G.cam, y = cg.y;
      if (x < -50 || x > VW + 50) return;
      if (!cg.open) {
        drawFriend(cg.id, x - 13, y - 32, -1, 0);
        ctx.strokeStyle = cg.boss && !cg.unlocked ? '#7d3fc4' : '#e0c060'; ctx.lineWidth = 2.5;
        for (var i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x - 20 + i * 8, y - 44); ctx.lineTo(x - 20 + i * 8, y); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(x - 22, y - 44); ctx.lineTo(x + 22, y - 44); ctx.stroke();
        if (G.t % 60 < 40) { ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(cg.boss && !cg.unlocked ? 'Beat Gloomzilla!' : 'Help!', x, y - 52); }
      }
    });
  }

  function drawHero() {
    var h = G.hero, x = h.x - G.cam, y = h.y;
    if (h.inv > 0 && Math.floor(h.inv / 5) % 2 && !G.won) return;
    var bob = h.onGround && Math.abs(h.vx) > 0.5 ? Math.abs(Math.sin(G.t * 0.3)) * -2 : 0;
    var p = powerById(save.power);
    drawPuffin(x, y, h.f, '#1d2340', bob, true);
    drawPower(p, x, y + bob, h.f, h.atk > 0);
    if (h.swing) {
      var sw = h.swing, cx = x + h.w / 2, cy = y + h.h / 2;
      ctx.save(); ctx.globalAlpha = 0.5;
      if (sw.area) { ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, sw.area * (1 - sw.t / 16), 0, Math.PI * 2); ctx.stroke(); }
      else if (sw.gate) {
        ctx.globalAlpha = 1; var gx = h.f > 0 ? x + h.w + 6 : x - 6, ang = Math.min(1, (26 - sw.t) / 8) * Math.PI / 2;
        line(gx, y + h.h, gx, y - 18, '#9aa0aa', 3);
        ctx.save(); ctx.translate(gx, y - 14); ctx.rotate(h.f > 0 ? -Math.PI / 2 + ang : Math.PI / 2 - ang);
        for (var gi = 0; gi < 6; gi++) { ctx.fillStyle = gi % 2 ? '#fff' : '#e5303a'; ctx.fillRect(h.f > 0 ? gi * 9 : -(gi + 1) * 9, -3, 9, 6); }
        ctx.restore();
        circle(gx, y - 22, 3.5, G.t % 16 < 8 ? '#ff3b3b' : '#5a1010');
      }
      else if (sw.pull) { ctx.strokeStyle = p.color; ctx.lineWidth = 3; for (var pi = 0; pi < 3; pi++) { var pr = ((14 - sw.t) * 7 + pi * 30) % sw.range; ctx.beginPath(); ctx.arc(h.f > 0 ? x + h.w + sw.range - pr : x - sw.range + pr, y + 14, 14, h.f > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, h.f > 0 ? Math.PI * 1.4 : Math.PI * 0.4); ctx.stroke(); } }
      else if (sw.beam) { ctx.fillStyle = p.color; ctx.fillRect(h.f > 0 ? x + h.w : x - sw.range, y + 10 + Math.sin(G.t) * 2, sw.range, 6); }
      else if (sw.dash) { ctx.fillStyle = p.color; ctx.fillRect(x - 20 * h.f, y + 6, 18, 4); ctx.fillRect(x - 26 * h.f, y + 16, 22, 3); }
      else { ctx.strokeStyle = p.color; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, sw.range * 0.8, h.f > 0 ? -1.2 : Math.PI - 0.6, h.f > 0 ? 0.6 : Math.PI + 1.2); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawFollowers() {
    G.team.forEach(function (id, i) {
      var p = G.trail[G.trail.length - 1 - (i + 1) * 12] || G.trail[0];
      if (!p) return;
      var bob = G.won ? -Math.abs(Math.sin(G.t * 0.2 + i)) * 10 : Math.abs(Math.sin(G.t * 0.25 + i)) * -2;
      ctx.save(); ctx.globalAlpha = 0.92;
      drawFriend(id, p.x - G.cam, p.y + 2, p.f, bob);
      ctx.restore();
    });
  }

  function drawShots() {
    G.shots.forEach(function (s) {
      var x = s.x - G.cam;
      if (s.style === 'star') { starShape(x, s.y, s.r + 2, s.r / 2, 5, G.t * 0.3, s.color); circle(x, s.y, s.r / 3, '#fff'); }
      else if (s.style === 'ring') { ctx.strokeStyle = s.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); }
      else if (s.style === 'bomb') { circle(x, s.y, s.r, s.color); circle(x + 3, s.y - 8, 2.5, G.t % 6 < 3 ? '#ff6a00' : '#ffd23f'); }
      else if (s.style === 'orb') { ctx.save(); ctx.globalAlpha = 0.4; circle(x, s.y, s.r + 4, s.color); ctx.restore(); circle(x, s.y, s.r, s.color); circle(x, s.y, 2.5, '#fff'); }
      else if (s.style === 'cloud') { ctx.save(); ctx.globalAlpha = 0.95; circle(x - 10, s.y + 2, 9, '#cfd8e8'); circle(x + 10, s.y + 2, 9, '#cfd8e8'); circle(x, s.y - 4, 12, '#eef3fb'); ctx.fillStyle = '#cfd8e8'; ctx.fillRect(x - 10, s.y + 2, 20, 9); ctx.restore(); if (s.life % 20 < 3) line(x + 2, s.y + 10, x - 4, s.y + 24, '#ffef3a', 2.5); }
      else if (s.style === 'drop') { ctx.fillStyle = s.color; ctx.beginPath(); ctx.ellipse(x, s.y, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); }
      else circle(x, s.y, s.r, s.color);
    });
    G.eshots.forEach(function (s) { var x = s.x - G.cam; circle(x, s.y, 8, '#e0400f'); circle(x, s.y, 4.5, '#ffd23f'); });
    G.fx.forEach(function (p) { ctx.globalAlpha = Math.min(1, p.life / 20); ctx.fillStyle = p.color; ctx.fillRect(p.x - G.cam - 2, p.y - 2, 4, 4); });
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    var h = G.hero;
    for (var i = 0; i < 5; i++) { ctx.fillStyle = i < h.hp ? '#ff5a6e' : 'rgba(255,255,255,.25)'; ctx.font = '18px system-ui'; ctx.textAlign = 'left'; ctx.fillText('♥', 10 + i * 18, 24); }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('💎 ' + G.gems, VW - 72, 22);
    for (i = 0; i < 3; i++) starShape(VW - 52 + i * 18, 17, 7, 3, 5, 0, i < G.stars ? '#ffd23f' : 'rgba(255,255,255,.25)');
    if (G.toastT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, G.toastT / 20);
      ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
      var w = ctx.measureText(G.toast).width + 28;
      ctx.fillStyle = 'rgba(20,10,40,.75)'; roundRect(VW / 2 - w / 2, 62, w, 30, 15); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(G.toast, VW / 2, 82);
      ctx.restore();
    }
  }

  function draw() {
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawSky(); drawTiles(); drawItems(); drawBoss();
    G.enemies.forEach(drawEnemy);
    drawFollowers(); drawHero(); drawShots(); drawHud();
    ctx.restore();
  }

  // ---------------- loop ----------------
  var scale = 1;
  function resize() {
    var avail = Math.min(window.innerWidth - 16, 560, window.innerHeight * 0.58);
    var dpr = window.devicePixelRatio || 1;
    cv.style.width = avail + 'px'; cv.style.height = avail + 'px';
    cv.width = Math.round(avail * dpr); cv.height = Math.round(avail * dpr);
    scale = cv.width / VW;
  }
  function loop(ts) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (!document.getElementById('modal').classList.contains('hidden')) { last = ts; return; }
    if (!last) last = ts;
    acc += Math.min(100, ts - last); last = ts;
    while (acc >= 1000 / 60) { update(); acc -= 1000 / 60; frame++; if (!running) break; }
    draw();
  }
  function resume() { if (running || !G) return; running = true; last = 0; acc = 0; raf = requestAnimationFrame(loop); }
  function pause() { running = false; cancelAnimationFrame(raf); }

  // ---------------- menus ----------------
  // A modal whose buttons run an action, and whose dismissal (X / tap outside) runs onDismiss.
  function menu(html, onDismiss) {
    var picked = false;
    var b = App.modal(html, function () { if (!picked && onDismiss) onDismiss(); });
    b.pick = function (fn) { return function () { picked = true; App.closeModal(); fn(); }; };
    return b;
  }
  function resumeIfPlaying() { if (!document.getElementById('screen-volcano').classList.contains('active')) return; if (!G) levelSelect(); else if (!G.lost && !G.won) resume(); }
  function cyclePower(d) {
    var list = unlocked(), i = list.map(function (p) { return p.id; }).indexOf(save.power);
    save.power = list[(i + d + list.length) % list.length].id; persist(); updatePowerBtn();
    if (G) toast(powerById(save.power).name + ' power!');
  }
  function updatePowerBtn() { var p = powerById(save.power); document.getElementById('vw-power-btn').innerHTML = '✦ ' + (p.id === 'railroad' ? 'Railroad' : p.name) + ' ▾'; }

  function powerPicker() {
    var b = menu('<h2>Choose a power</h2>' + (G ? '<p style="text-align:center;color:var(--muted);margin-top:-6px">⭐ = double damage on this stage</p>' : '') + '<div class="au-powers">' + POWERS.map(function (p) {
      var ok = save.done >= p.unlock;
      var wk = G && LEVELS[G.n].weak.indexOf(p.id) >= 0;
      return '<button class="choice' + (save.power === p.id ? ' on' : '') + (wk ? ' vw-wk' : '') + '" data-p="' + p.id + '"' + (ok ? '' : ' disabled') + '>' + (wk ? '⭐ ' : '<span class="au-pdot" style="background:' + p.color + '"></span>') + p.name +
        '<small>' + (ok ? kindLabel(p) : '🔒 finish stage ' + p.unlock) + '</small></button>';
    }).join('') + '</div>', resumeIfPlaying);
    b.querySelectorAll('[data-p]').forEach(function (x) { x.onclick = b.pick(function () { save.power = x.dataset.p; persist(); updatePowerBtn(); if (G) toast(powerById(save.power).name + ' power!'); resumeIfPlaying(); }); });
  }
  function kindLabel(p) { return { melee: 'swing', bomb: 'throw bombs', spread: 'triple shot', area: 'zap all around', proj: 'shooter', ring: 'sound rings', beam: 'long beam', dash: 'horn charge', homing: 'seeking orb', gate: 'stops enemies', pull: 'magnet pull', rain: 'rain cloud' }[p.kind]; }

  function levelSelect() {
    pause();
    var b = menu('<h2>Volcano World</h2><p style="text-align:center;color:var(--muted);margin-top:-6px">Puffin Star, Sunny, Frosty and Minty must cross the hot peaks of Volcano World to reach Aurora!</p>' +
      '<div class="au-levels">' + LEVELS.map(function (L, i) {
        var open = i <= save.done, st = save.stars[i] || 0;
        return '<button class="au-lv' + (open ? '' : ' locked') + '" data-lv="' + i + '"' + (open ? '' : ' disabled') + '><b>' + (open ? i + 1 : '🔒') + '</b><span>' + L.name + '</span><i>' +
          [0, 1, 2].map(function (k) { return k < st ? '★' : '☆'; }).join('') + '</i></button>';
      }).join('') + '</div>' +
      '<h3>Your team</h3><p class="au-team">Puffin Star · Sunny · Frosty · Minty' + (save.done >= LEVELS.length ? ' · reached Aurora 🌌' : '') + '</p>' +
      '<div class="btn-row"><button class="btn alt" id="vw-howto">How to play</button></div>', function () { if (!G || G.won || G.lost) App.show('home'); else resume(); });
    b.querySelectorAll('[data-lv]').forEach(function (x) { x.onclick = b.pick(function () { startLevel(+x.dataset.lv); resume(); }); });
    b.querySelector('#vw-howto').onclick = b.pick(help);
  }
  function help() {
    menu('<h2>How to play</h2><p><b>◀ ▶</b> to walk, <b>Jump</b> to jump — tap it again in the air for a <b>double jump</b>!</p>' +
      '<p><b>✦ Power</b> uses your power. Tap <b>⟳</b> (or the power name at the top) to switch. Every stage\'s enemies are <b>weak</b> to some powers (marked ⭐) — those do double damage!</p>' +
      '<p><b>Railroad Crossing</b> drops the gates: every enemy nearby has to stop and wait. <b>Magnet</b> pulls in crystals. <b>Cloud</b> rains down on enemies below.</p>' +
      '<p>Jump on ember blobs to bop them — but not the spiky rocks! Don\'t fall into the lava. Sunny, Frosty and Minty follow you and help.</p>' +
      '<p>Reach the spinning star to finish each stage. Beat the <b>Magma Dragon</b> on Caldera Summit to reach Aurora!</p>', resumeIfPlaying);
  }
  function pauseMenu() {
    pause();
    var b = menu('<h2>Paused</h2><div class="btn-row" style="flex-direction:column;align-items:stretch">' +
      '<button class="btn" id="vw-res">Keep playing</button><button class="btn alt" id="vw-rst">Restart level</button><button class="btn alt" id="vw-lvl">Levels</button>' +
      '<button class="btn alt" id="vw-snd">Sound: ' + (save.mute ? 'off' : 'on') + '</button><button class="btn alt" id="vw-hlp">How to play</button></div>', resumeIfPlaying);
    b.querySelector('#vw-res').onclick = b.pick(resumeIfPlaying);
    b.querySelector('#vw-rst').onclick = b.pick(function () { startLevel(G.n); resume(); });
    b.querySelector('#vw-lvl').onclick = b.pick(levelSelect);
    b.querySelector('#vw-snd').onclick = function () { save.mute = !save.mute; persist(); this.textContent = 'Sound: ' + (save.mute ? 'off' : 'on'); };
    b.querySelector('#vw-hlp').onclick = b.pick(help);
  }

  // ---------------- controls ----------------
  function press(k, down) {
    if (k === 'left' || k === 'right') input[k] = down;
    else if (k === 'jump') { if (down && !input.jump) input.jumpQ = true; input.jump = down; }
    else if (k === 'attack') { if (down && !input.attack) input.attackQ = true; input.attack = down; }
    else if (k === 'switch' && down) input.switchQ = true;
  }
  document.querySelectorAll('#screen-volcano [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} press(k, true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('on'); press(k, false); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', z: 'attack', x: 'attack', Enter: 'attack', s: 'switch', ArrowDown: 'switch' };
  document.addEventListener('keydown', function (e) { if (!document.getElementById('screen-volcano').classList.contains('active')) return; var k = KEYMAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) press(k, true); } });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) press(k, false); });
  document.getElementById('vw-power-btn').onclick = function () { pause(); powerPicker(); };
  document.getElementById('vw-pause-btn').onclick = pauseMenu;
  window.addEventListener('resize', function () { if (document.getElementById('screen-volcano').classList.contains('active')) resize(); });

  App.screens.volcano = {
    onShow: function () { resize(); updatePowerBtn(); if (!G || G.won || G.lost) levelSelect(); else pauseMenu(); },
    onHide: function () { pause(); input.left = input.right = input.jump = input.attack = false; },
    homeSub: function () { return save.done >= LEVELS.length ? 'Reached Aurora!' : 'Stage ' + (save.done + 1) + ' of ' + LEVELS.length; }
  };
  App.volcanoWorld = { input: input, state: function () { return G; }, save: function () { return save; }, start: function (n) { startLevel(n); resume(); }, buildLevel: buildLevel, LEVELS: LEVELS, POWERS: POWERS };
})();
