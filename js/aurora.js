/* Aurora Rescue — a platformer based on Ananya's own game idea.
   Puffin Star runs and jumps under the aurora, uses 19 powers (each with its own hat),
   frees friends from cages (they then follow and help), and beats Gloomzilla to rescue Captain Mossy. */
(function () {
  'use strict';
  var S = App.Store;
  var T = 40, ROWS = 10, VW = 400, VH = 400;
  var cv = document.getElementById('au-canvas'), ctx = cv.getContext('2d');

  // ---------------- powers (Ananya's 19 abilities) ----------------
  var POWERS = [
    { id: 'blade',   name: 'Blade',   kind: 'melee',  range: 50, dmg: 2, cd: 18, color: '#dff2ff', unlock: 0 },
    { id: 'boomer',  name: 'Boomer',  kind: 'bomb',   dmg: 3, cd: 40, color: '#2a2a35', unlock: 0 },
    { id: 'frost',   name: 'Frost',   kind: 'spread', dmg: 1, cd: 20, color: '#96f0ff', freeze: true, unlock: 0 },
    { id: 'spark',   name: 'Spark',   kind: 'area',   range: 58, dmg: 1, cd: 16, color: '#ffef3a', unlock: 1 },
    { id: 'ranger',  name: 'Ranger',  kind: 'proj',   dmg: 1, cd: 12, color: '#fff06a', unlock: 1 },
    { id: 'yoyo',    name: 'Yo-yo',   kind: 'melee',  range: 64, dmg: 1, cd: 14, color: '#ff4a4a', unlock: 1 },
    { id: 'leaf',    name: 'Leaf',    kind: 'spread', dmg: 1, cd: 16, color: '#43c943', unlock: 2 },
    { id: 'bell',    name: 'Bell',    kind: 'ring',   dmg: 1, cd: 18, color: '#ffd700', unlock: 2 },
    { id: 'staff',   name: 'Staff',   kind: 'melee',  range: 60, dmg: 2, cd: 20, color: '#d23c3c', unlock: 2 },
    { id: 'beam',    name: 'Beam',    kind: 'beam',   range: 120, dmg: 1, cd: 22, color: '#ffff66', unlock: 3 },
    { id: 'axe',     name: 'Axe',     kind: 'melee',  range: 54, dmg: 3, cd: 28, color: '#b4bec8', unlock: 3 },
    { id: 'mirror',  name: 'Mirror',  kind: 'spread', dmg: 1, cd: 18, color: '#ffb4ff', unlock: 3 },
    { id: 'parasol', name: 'Parasol', kind: 'melee',  range: 46, dmg: 1, cd: 12, color: '#ff3c3c', shield: true, unlock: 4 },
    { id: 'spear',   name: 'Spear',   kind: 'melee',  range: 74, dmg: 2, cd: 22, color: '#c8dcff', unlock: 4 },
    { id: 'bat',     name: 'Bat',     kind: 'ring',   dmg: 1, cd: 18, color: '#a050dc', unlock: 4 },
    { id: 'blaster', name: 'Blaster', kind: 'proj',   dmg: 2, cd: 22, color: '#00ffc8', fast: true, unlock: 5 },
    { id: 'beetle',  name: 'Beetle',  kind: 'dash',   dmg: 2, cd: 30, color: '#2860c8', unlock: 5 },
    { id: 'plasma',  name: 'Plasma',  kind: 'area',   range: 78, dmg: 2, cd: 40, color: '#00ff96', unlock: 5 },
    { id: 'psychic', name: 'Psychic', kind: 'homing', dmg: 2, cd: 36, color: '#c850ff', unlock: 5 }
  ];

  // ---------------- friends ----------------
  var FRIENDS = {
    sunny:  { name: 'Sunny',          kind: 'puffin', color: '#f2c200' },
    frosty: { name: 'Frosty',         kind: 'puffin', color: '#7cc8e8' },
    pip:    { name: 'Pip',            kind: 'hedgehog' },
    minty:  { name: 'Minty',          kind: 'puffin', color: '#5fcf9a' },
    rosy:   { name: 'Rosy',           kind: 'puffin', color: '#f27aa6' },
    nova:   { name: 'Nightwing Nova', kind: 'owl' },
    boomba: { name: 'King Boomba',    kind: 'walrus' }
  };
  var LEVELS = [
    { name: 'Aurora Meadow',    friends: ['sunny'],         len: 9,  enemies: ['walk'],                 sky: 0 },
    { name: 'Frozen Ridge',     friends: ['frosty'],        len: 11, enemies: ['walk', 'spikes'],       sky: 1 },
    { name: 'Glowing Forest',   friends: ['pip'],           len: 12, enemies: ['walk', 'spikes', 'bat'], sky: 2 },
    { name: 'Crystal Caves',    friends: ['minty'],         len: 13, enemies: ['walk', 'spikes', 'bat', 'spiky'], sky: 3 },
    { name: 'Starlight Bridge', friends: ['rosy', 'nova'],  len: 15, enemies: ['walk', 'spikes', 'bat', 'spiky'], sky: 4 },
    { name: 'Gloomzilla’s Lair', friends: ['boomba'],      len: 6,  enemies: ['walk', 'bat'], boss: true,  sky: 5 }
  ];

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
    arena: ['.......................X', '.......................X', '............B..........X', '.......................X', '.......................X', '...====..........====..X', '.......................X', '...........c...........X', '########################', '########################']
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
  var save = S.get('aurora.save', { done: 0, stars: {}, friends: [], power: 'blade', mute: false });
  var G = null; // current level state
  var input = { left: false, right: false, jump: false, attack: false, jumpQ: false, attackQ: false, switchQ: false };
  var running = false, raf = 0, last = 0, acc = 0, frame = 0;

  function unlocked() { return POWERS.filter(function (p) { return save.done >= p.unlock; }); }
  function powerById(id) { for (var i = 0; i < POWERS.length; i++) if (POWERS[i].id === id) return POWERS[i]; return POWERS[0]; }
  function persist() { S.set('aurora.save', save); }

  function startLevel(n) {
    var grid = buildLevel(n), W = grid[0].length;
    G = { n: n, grid: grid, W: W, enemies: [], shots: [], eshots: [], fx: [], items: [], cages: [], hits: [],
      hero: { x: 60, y: 260, w: 24, h: 28, vx: 0, vy: 0, onGround: false, jumps: 0, f: 1, hp: 5, inv: 0, atk: 0, cool: 0, dash: 0, swing: null },
      respawn: { x: 60, y: 260 }, gems: 0, stars: 0, cam: 0, trail: [], barrier: true, boss: null, won: false, lost: false,
      team: save.friends.slice(), freed: [], t: 0, toast: '', toastT: 0, cageIdx: 0 };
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
      else if (ch === 'B') G.boss = { x: px - 40, y: 60, w: 110, h: 76, hp: 30, max: 30, t: 0, home: px - 40, flash: 0, dead: false };
      if ('gskMcexbB'.indexOf(ch) >= 0) grid[y][x] = '.';
    }
    document.getElementById('au-tag').textContent = 'Level ' + (n + 1);
    toast(LEVELS[n].name);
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
    var cx = h.x + h.w / 2, cy = h.y + h.h / 2, f = h.f;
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
  }

  function targets() {
    var t = G.enemies.filter(function (e) { return !e.dead; });
    if (G.boss && !G.boss.dead) t.push(G.boss);
    return t;
  }

  function damage(e, dmg, fromX, freeze) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 8; SFX.hit();
    if (freeze && e !== G.boss) e.frozen = 90;
    if (e !== G.boss) { e.x += (e.x > fromX ? 6 : -6); }
    burst(e.x + e.w / 2, e.y + e.h / 2, e === G.boss ? '#c9a7ff' : '#fff', 5);
    if (e.hp <= 0) {
      e.dead = true;
      if (e === G.boss) bossDefeated();
      else { burst(e.x + e.w / 2, e.y + e.h / 2, '#b48cff', 12); G.items.push({ type: 'gem', x: e.x + e.w / 2, y: e.y, drop: true, vy: -4 }); }
    }
  }

  function bossDefeated() {
    G.barrier = false; SFX.boom(); setTimeout(SFX.win, 400);
    for (var i = 0; i < 6; i++) burst(G.boss.x + Math.random() * G.boss.w, G.boss.y + Math.random() * G.boss.h, ['#00ff96', '#7cc8ff', '#ff9bd2'][i % 3], 14);
    toast('Gloomzilla is gone! The aurora is back!');
    G.cages.forEach(function (c) {
      if (!c.boss || c.open) return;
      c.open = true; G.freed.push(c.id); if (G.team.indexOf(c.id) < 0) G.team.push(c.id);
      burst(c.x, c.y - 20, '#ffe680', 20);
    });
    setTimeout(function () { if (G && !G.won) { SFX.rescue(); toast('King Boomba is free! Now reach the Aurora Star!'); } }, 2200);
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
      var b = menu('<div class="big-emoji">💫</div><h2>Oh no, Puffin Star!</h2><p style="text-align:center">Gloomzilla’s shadows got you this time. Try again — your friends believe in you!</p>' +
        '<div class="btn-row"><button class="btn" id="au-retry">Try again</button><button class="btn alt" id="au-levels">Levels</button></div>', levelSelect);
      b.querySelector('#au-retry').onclick = b.pick(function () { startLevel(G.n); resume(); });
      b.querySelector('#au-levels').onclick = b.pick(levelSelect);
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
    G.freed.forEach(function (f) { if (save.friends.indexOf(f) < 0) save.friends.push(f); });
    persist();
    var newPowers = POWERS.filter(function (p) { return p.unlock > prevDone && p.unlock <= save.done; });
    for (var i = 0; i < 30; i++) G.fx.push({ x: G.hero.x + (Math.random() - 0.5) * 300, y: G.hero.y - 120 - Math.random() * 80, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, life: 90, color: ['#00ff96', '#ffd23f', '#ff7aa8', '#7cc8ff'][i % 4] });
    setTimeout(function () {
      running = false;
      var last = n === LEVELS.length - 1;
      var html = '<div class="big-emoji">' + (last ? '👑🌌' : '🌟') + '</div><h2>' + (last ? 'You rescued Captain Mossy!' : 'Level complete!') + '</h2>' +
        (last ? '<p style="text-align:center">The aurora shines again and the whole team is safe. You did it!</p>' : '') +
        '<div class="au-stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < G.stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
        '<p style="text-align:center">💎 ' + G.gems + ' crystals' + (G.freed.length ? ' · Rescued ' + G.freed.map(function (f) { return FRIENDS[f].name; }).join(' & ') : '') + '</p>' +
        (newPowers.length ? '<p style="text-align:center">New powers: <b>' + newPowers.map(function (p) { return p.name; }).join(', ') + '</b> ✨</p>' : '') +
        '<div class="btn-row">' + (!last ? '<button class="btn" id="au-next">Next level &#x203A;</button>' : '') + '<button class="btn alt" id="au-levels">Levels</button></div>';
      var b = menu(html, levelSelect);
      var nx = b.querySelector('#au-next'); if (nx) nx.onclick = b.pick(function () { startLevel(n + 1); resume(); });
      b.querySelector('#au-levels').onclick = b.pick(levelSelect);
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
      else if (sw.beam) box = { x: h.f > 0 ? h.x + h.w : h.x - sw.range, y: h.y + 6, w: sw.range, h: 16 };
      else box = { x: h.f > 0 ? h.x + h.w / 2 : h.x + h.w / 2 - sw.range, y: h.y - 14, w: sw.range, h: h.h + 22 };
      targets().forEach(function (e) { if (sw.hit.indexOf(e) < 0 && overlap(box, e)) { sw.hit.push(e); damage(e, sw.dmg, h.x); } });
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
    B.t++; if (B.flash > 0) B.flash--;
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
      var hitWall = solidAt(s.x, s.y);
      var box = { x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 };
      var hitE = null;
      targets().forEach(function (e) { if (!hitE && overlap(box, e) && !(s.hit && s.hit.indexOf(e) >= 0)) hitE = e; });
      if (s.style === 'bomb' && (hitWall || hitE || s.life <= 0)) {
        SFX.boom(); burst(s.x, s.y, '#ffb43c', 18); burst(s.x, s.y, '#555', 8);
        var ex = { x: s.x - 55, y: s.y - 55, w: 110, h: 110 };
        targets().forEach(function (e) { if (overlap(ex, e)) damage(e, s.dmg, s.x); });
        s.life = 0; return;
      }
      if (hitE) {
        damage(hitE, s.dmg, s.x, s.freeze);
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
  var SKIES = [['#0a1930', '#123a5a'], ['#0b1630', '#2a4a7a'], ['#081a1f', '#174a3a'], ['#120c2a', '#2c2160'], ['#0a1030', '#352a6a'], ['#140818', '#3a1438']];
  var STARS = []; (function () { var r = rng(7); for (var i = 0; i < 70; i++) STARS.push([r() * 1600, r() * 220, r() * 1.6 + 0.4]); })();

  function drawSky() {
    var s = SKIES[LEVELS[G.n].sky], g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, s[0]); g.addColorStop(1, s[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#fff';
    STARS.forEach(function (st) { var x = ((st[0] - G.cam * 0.1) % 1600 + 1600) % 1600; if (x < VW) { ctx.globalAlpha = 0.4 + 0.4 * Math.sin(G.t * 0.05 + st[0]); ctx.fillRect(x, st[1], st[2], st[2]); } });
    ctx.globalAlpha = 1;
    // aurora curtains (from Ananya's aurora shimmer)
    var bossDim = G.boss && !G.boss.dead ? 0.35 : 1;
    [['0,255,150', 60, 0], ['80,200,255', 90, 2], ['200,120,255', 120, 4]].forEach(function (band) {
      ctx.beginPath();
      for (var x = 0; x <= VW; x += 10) {
        var y = band[1] + Math.sin((x + G.cam * 0.2) * 0.012 + G.t * 0.01 + band[2]) * 22 + Math.sin(x * 0.03 + G.t * 0.02) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (x = VW; x >= 0; x -= 10) ctx.lineTo(x, band[1] + 70 + Math.sin((x + G.cam * 0.2) * 0.01 + band[2]) * 16);
      ctx.closePath();
      var gg = ctx.createLinearGradient(0, band[1] - 30, 0, band[1] + 80);
      var a = (0.18 + 0.08 * Math.sin(G.t * 0.02 + band[2])) * bossDim;
      gg.addColorStop(0, 'rgba(' + band[0] + ',0)'); gg.addColorStop(0.5, 'rgba(' + band[0] + ',' + a + ')'); gg.addColorStop(1, 'rgba(' + band[0] + ',0)');
      ctx.fillStyle = gg; ctx.fill();
    });
    // far hills
    ctx.fillStyle = 'rgba(10,30,40,0.7)';
    ctx.beginPath(); ctx.moveTo(0, VH);
    for (var x = 0; x <= VW; x += 20) ctx.lineTo(x, 270 + Math.sin((x + G.cam * 0.35) * 0.008) * 30 + Math.sin((x + G.cam * 0.35) * 0.021) * 12);
    ctx.lineTo(VW, VH); ctx.fill();
  }

  function drawTiles() {
    var c0 = Math.floor(G.cam / T), c1 = c0 + Math.ceil(VW / T) + 1;
    for (var r = 0; r < ROWS; r++) for (var c = c0; c <= c1; c++) {
      var t = tileAt(c, r), x = Math.round(c * T - G.cam), y = r * T;
      if (t === '#') {
        ctx.fillStyle = '#5a3720'; ctx.fillRect(x, y, T, T);
        if (tileAt(c, r - 1) !== '#') { ctx.fillStyle = '#2f8a4a'; ctx.fillRect(x, y, T, 12); ctx.fillStyle = '#45b864'; ctx.fillRect(x, y, T, 5); }
        else { ctx.fillStyle = '#4b2d1a'; ctx.fillRect(x + 8, y + 14, 6, 4); ctx.fillRect(x + 26, y + 28, 5, 4); }
      } else if (t === '=') { // logs, like the log in Ananya's rescue scene
        ctx.fillStyle = '#8b5a2b'; roundRect(x, y + 4, T, 26, 6); ctx.fill();
        ctx.strokeStyle = '#50321a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 10, y + 8); ctx.lineTo(x + 22, y + 26); ctx.stroke();
        ctx.fillStyle = '#a8743c'; ctx.fillRect(x, y + 4, T, 4);
      } else if (t === '^') {
        ctx.fillStyle = '#d6dbe6';
        for (var k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + k * 13 + 1, y + T); ctx.lineTo(x + k * 13 + 7, y + 20); ctx.lineTo(x + k * 13 + 13, y + T); ctx.fill(); }
      } else if (t === 'X' && G.barrier) {
        ctx.fillStyle = 'rgba(90,30,140,' + (0.55 + 0.2 * Math.sin(G.t * 0.1 + r)) + ')'; ctx.fillRect(x + 8, y, 24, T);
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
    if (e.type === 'walk') {
      var sq = Math.sin(G.t * 0.2) * 1.5;
      ctx.fillStyle = '#4b2a7a'; ctx.beginPath(); ctx.ellipse(x + 13, y + 14 - sq / 2, 14, 11 + sq / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6a3fa8'; ctx.beginPath(); ctx.ellipse(x + 9, y + 9, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      var d = e.vx > 0 ? 2 : -2;
      circle(x + 9 + d, y + 12, 3.5, '#fff'); circle(x + 17 + d, y + 12, 3.5, '#fff'); circle(x + 9 + d * 1.5, y + 13, 1.6, '#111'); circle(x + 17 + d * 1.5, y + 13, 1.6, '#111');
      line(x + 6 + d, y + 7, x + 11 + d, y + 9, '#1a0d33', 2); line(x + 20 + d, y + 7, x + 15 + d, y + 9, '#1a0d33', 2);
    } else if (e.type === 'spiky') {
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + G.t * 0.03; poly([[x + 13 + Math.cos(a - 0.3) * 10, y + 13 + Math.sin(a - 0.3) * 10], [x + 13 + Math.cos(a) * 18, y + 13 + Math.sin(a) * 18], [x + 13 + Math.cos(a + 0.3) * 10, y + 13 + Math.sin(a + 0.3) * 10]], '#c9ccd6'); }
      circle(x + 13, y + 13, 11, '#6e7385'); circle(x + 9, y + 11, 2.5, '#ff5a5a'); circle(x + 17, y + 11, 2.5, '#ff5a5a');
    } else {
      var w = Math.sin(G.t * 0.4) * 8;
      poly([[x + 13, y + 9], [x - 4, y + 2 + w], [x + 2, y + 14]], '#2c1844'); poly([[x + 13, y + 9], [x + 30, y + 2 + w], [x + 24, y + 14]], '#2c1844');
      circle(x + 13, y + 10, 8, '#3d2360'); circle(x + 10, y + 9, 2, '#ffd23f'); circle(x + 16, y + 9, 2, '#ffd23f');
    }
    if (e.frozen > 0) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#bff3ff'; roundRect(x - 3, y - 3, e.w + 6, e.h + 6, 5); ctx.fill(); }
    ctx.restore();
  }

  function drawBoss() {
    var B = G.boss; if (!B || B.dead) return;
    var x = B.x - G.cam, y = B.y;
    if (x < -150 || x > VW + 150) return;
    ctx.save();
    if (B.flash > 0 && B.flash % 2) ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#24113d';
    [[20, 40, 30], [50, 28, 38], [86, 40, 30], [36, 56, 28], [72, 56, 28]].forEach(function (c) { ctx.beginPath(); ctx.arc(x + c[0], y + c[1] + Math.sin(G.t * 0.05 + c[0]) * 3, c[2], 0, Math.PI * 2); ctx.fill(); });
    var rage = B.hp < B.max / 2;
    circle(x + 38, y + 36, 9, rage ? '#ff3b3b' : '#ffcf3b'); circle(x + 72, y + 36, 9, rage ? '#ff3b3b' : '#ffcf3b');
    circle(x + 38, y + 37, 4, '#2a0a0a'); circle(x + 72, y + 37, 4, '#2a0a0a');
    ctx.fillStyle = '#0d0517'; ctx.beginPath(); ctx.ellipse(x + 55, y + 60, 18, 7 + Math.sin(G.t * 0.1) * 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // health bar
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(100, 40, 200, 10);
    ctx.fillStyle = '#c850ff'; ctx.fillRect(100, 40, 200 * Math.max(0, B.hp) / B.max, 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('GLOOMZILLA', 200, 36);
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
      else circle(x, s.y, s.r, s.color);
    });
    G.eshots.forEach(function (s) { var x = s.x - G.cam; circle(x, s.y, 7, '#2a0d40'); circle(x, s.y, 4, '#b04dff'); });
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
  function resumeIfPlaying() { if (!document.getElementById('screen-aurora').classList.contains('active')) return; if (!G) levelSelect(); else if (!G.lost && !G.won) resume(); }
  function cyclePower(d) {
    var list = unlocked(), i = list.map(function (p) { return p.id; }).indexOf(save.power);
    save.power = list[(i + d + list.length) % list.length].id; persist(); updatePowerBtn();
    if (G) toast(powerById(save.power).name + ' power!');
  }
  function updatePowerBtn() { var p = powerById(save.power); document.getElementById('au-power-btn').innerHTML = '✦ ' + p.name + ' ▾'; }

  function powerPicker() {
    var b = menu('<h2>Choose a power</h2><div class="au-powers">' + POWERS.map(function (p) {
      var ok = save.done >= p.unlock;
      return '<button class="choice' + (save.power === p.id ? ' on' : '') + '" data-p="' + p.id + '"' + (ok ? '' : ' disabled') + '><span class="au-pdot" style="background:' + p.color + '"></span>' + p.name +
        '<small>' + (ok ? kindLabel(p) : '🔒 finish level ' + p.unlock) + '</small></button>';
    }).join('') + '</div>', resumeIfPlaying);
    b.querySelectorAll('[data-p]').forEach(function (x) { x.onclick = b.pick(function () { save.power = x.dataset.p; persist(); updatePowerBtn(); if (G) toast(powerById(save.power).name + ' power!'); resumeIfPlaying(); }); });
  }
  function kindLabel(p) { return { melee: 'swing', bomb: 'throw bombs', spread: 'triple shot', area: 'zap all around', proj: 'shooter', ring: 'sound rings', beam: 'long beam', dash: 'horn charge', homing: 'seeking orb' }[p.kind]; }

  function levelSelect() {
    pause();
    var b = menu('<h2>Aurora Rescue</h2><p style="text-align:center;color:var(--muted);margin-top:-6px">Gloomzilla has hidden the aurora and trapped your friends. Help Puffin Star save them!</p>' +
      '<div class="au-levels">' + LEVELS.map(function (L, i) {
        var open = i <= save.done, st = save.stars[i] || 0;
        return '<button class="au-lv' + (open ? '' : ' locked') + '" data-lv="' + i + '"' + (open ? '' : ' disabled') + '><b>' + (open ? i + 1 : '🔒') + '</b><span>' + L.name + '</span><i>' +
          [0, 1, 2].map(function (k) { return k < st ? '★' : '☆'; }).join('') + '</i></button>';
      }).join('') + '</div>' +
      '<h3>Your team (' + (save.friends.length + 1) + ' of 8)</h3><p class="au-team">Puffin Star' + save.friends.map(function (f) { return ' · ' + FRIENDS[f].name; }).join('') + (save.done >= LEVELS.length ? ' · Captain Mossy 🐢' : '') + '</p>' +
      '<div class="btn-row"><button class="btn alt" id="au-howto">How to play</button></div>', function () { if (!G || G.won || G.lost) App.show('home'); else resume(); });
    b.querySelectorAll('[data-lv]').forEach(function (x) { x.onclick = b.pick(function () { startLevel(+x.dataset.lv); resume(); }); });
    b.querySelector('#au-howto').onclick = b.pick(help);
  }
  function help() {
    menu('<h2>How to play</h2><p><b>◀ ▶</b> to walk, <b>Jump</b> to jump — tap it again in the air for a <b>double jump</b>!</p>' +
      '<p><b>✦ Power</b> uses your power. Tap <b>⟳</b> (or the power name at the top) to switch between powers. Each power has its own hat and attack!</p>' +
      '<p>Jump on Gloomies to bop them — but not the spiky ones! 💎 Crystals and ★ Aurora stars are hidden in every level. Free your friends from their cages and they will follow you and help.</p>' +
      '<p>Reach the spinning <b>Aurora Star</b> to finish each level. Finish levels to unlock new powers. In the last level, defeat <b>Gloomzilla</b> to rescue Captain Mossy!</p>' +
      '<p style="color:var(--muted);font-size:13px">Game idea, the aurora sky, the rescue log and all 19 power designs by Ananya.</p>', resumeIfPlaying);
  }
  function pauseMenu() {
    pause();
    var b = menu('<h2>Paused</h2><div class="btn-row" style="flex-direction:column;align-items:stretch">' +
      '<button class="btn" id="au-res">Keep playing</button><button class="btn alt" id="au-rst">Restart level</button><button class="btn alt" id="au-lvl">Levels</button>' +
      '<button class="btn alt" id="au-snd">Sound: ' + (save.mute ? 'off' : 'on') + '</button><button class="btn alt" id="au-hlp">How to play</button></div>', resumeIfPlaying);
    b.querySelector('#au-res').onclick = b.pick(resumeIfPlaying);
    b.querySelector('#au-rst').onclick = b.pick(function () { startLevel(G.n); resume(); });
    b.querySelector('#au-lvl').onclick = b.pick(levelSelect);
    b.querySelector('#au-snd').onclick = function () { save.mute = !save.mute; persist(); this.textContent = 'Sound: ' + (save.mute ? 'off' : 'on'); };
    b.querySelector('#au-hlp').onclick = b.pick(help);
  }

  // ---------------- controls ----------------
  function press(k, down) {
    if (k === 'left' || k === 'right') input[k] = down;
    else if (k === 'jump') { if (down && !input.jump) input.jumpQ = true; input.jump = down; }
    else if (k === 'attack') { if (down && !input.attack) input.attackQ = true; input.attack = down; }
    else if (k === 'switch' && down) input.switchQ = true;
  }
  document.querySelectorAll('#screen-aurora [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} press(k, true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('on'); press(k, false); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', z: 'attack', x: 'attack', Enter: 'attack', s: 'switch', ArrowDown: 'switch' };
  document.addEventListener('keydown', function (e) { if (!document.getElementById('screen-aurora').classList.contains('active')) return; var k = KEYMAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) press(k, true); } });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) press(k, false); });
  document.getElementById('au-power-btn').onclick = function () { pause(); powerPicker(); };
  document.getElementById('au-pause-btn').onclick = pauseMenu;
  window.addEventListener('resize', function () { if (document.getElementById('screen-aurora').classList.contains('active')) resize(); });

  App.screens.aurora = {
    onShow: function () { resize(); updatePowerBtn(); if (!G || G.won || G.lost) levelSelect(); else pauseMenu(); },
    onHide: function () { pause(); input.left = input.right = input.jump = input.attack = false; },
    homeSub: function () { return 'Level ' + Math.min(save.done + 1, LEVELS.length) + ' · ' + save.friends.length + ' friends rescued'; }
  };
  App.aurora = { input: input, state: function () { return G; }, save: function () { return save; }, start: function (n) { startLevel(n); resume(); }, buildLevel: buildLevel, LEVELS: LEVELS, POWERS: POWERS };
})();
