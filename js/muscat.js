/* Muscat Trip — "The Puffin & Owl & Walrus & Hedgehog go to Muscat". Ananya's game idea, on the
   Aurora Rescue / Dark Woods platformer engine.
   The whole team wants to fly to Muscat, but first they must get through the airport: Security Check,
   Baggage Counter and Immigration, then beat the security guard guarding the plane at the boarding gate.
   Switch the leader any time (all 13 friends, each with a perk); 26 copy abilities in Ananya's order,
   picked from the list or with ⟳ (the leader is never unarmed). Every level's enemies are weak to 5–7 of them. */
(function () {
  'use strict';
  var S = App.Store;
  var T = 40, ROWS = 10, VW = 400, VH = 400;
  var cv = document.getElementById('mt-canvas'), ctx = cv.getContext('2d');

  // ---------------- copy abilities — Ananya's list, in her order (all open from the start) ----------------
  var POWERS = [
    { id: 'sword',   name: 'Sword',   kind: 'melee',  range: 50, dmg: 2, cd: 18, color: '#dff2ff' },
    { id: 'hammer',  name: 'Hammer',  kind: 'melee',  range: 52, dmg: 3, cd: 26, color: '#c8a070' },
    { id: 'cutter',  name: 'Cutter',  kind: 'boomerang', dmg: 2, cd: 30, color: '#ffd23f' },
    { id: 'bomb',    name: 'Bomb',    kind: 'bomb',   dmg: 3, cd: 40, color: '#2a2a35' },
    { id: 'frost',   name: 'Frost',   kind: 'spread', dmg: 1, cd: 20, color: '#96f0ff', freeze: true },
    { id: 'parasol', name: 'Parasol', kind: 'melee',  range: 46, dmg: 1, cd: 12, color: '#ff3c3c', shield: true },
    { id: 'snow',    name: 'Snow',    kind: 'snowball', dmg: 2, cd: 26, color: '#ffffff' },
    { id: 'cloud',   name: 'Cloud',   kind: 'rain',   dmg: 1, cd: 34, color: '#7cc8ff' },
    { id: 'railroad', name: 'Railroad Crossing', kind: 'gate', range: 56, dmg: 2, cd: 60, color: '#ff3b3b' },
    { id: 'ranger',  name: 'Ranger',  kind: 'proj',   dmg: 1, cd: 12, color: '#fff06a' },
    { id: 'spark',   name: 'Spark',   kind: 'area',   range: 58, dmg: 1, cd: 16, color: '#ffef3a' },
    { id: 'yoyo',    name: 'Yo-yo',   kind: 'melee',  range: 64, dmg: 1, cd: 14, color: '#ff4a4a' },
    { id: 'axe',     name: 'Axe',     kind: 'melee',  range: 54, dmg: 3, cd: 28, color: '#b4bec8' },
    { id: 'bee',     name: 'Bee',     kind: 'swarm',  dmg: 1, cd: 30, color: '#ffd23f' },
    { id: 'beetle',  name: 'Beetle',  kind: 'dash',   dmg: 2, cd: 30, color: '#2860c8' },
    { id: 'magnet',  name: 'Magnet',  kind: 'pull',   range: 96, dmg: 1, cd: 22, color: '#ff4040' },
    { id: 'leaf',    name: 'Leaf',    kind: 'spread', dmg: 1, cd: 16, color: '#43c943' },
    { id: 'bell',    name: 'Bell',    kind: 'ring',   dmg: 1, cd: 18, color: '#ffd700' },
    { id: 'staff',   name: 'Staff',   kind: 'melee',  range: 60, dmg: 2, cd: 20, color: '#d23c3c' },
    { id: 'beam',    name: 'Beam',    kind: 'beam',   range: 120, dmg: 1, cd: 22, color: '#ffff66' },
    { id: 'mirror',  name: 'Mirror',  kind: 'spread', dmg: 1, cd: 18, color: '#ffb4ff' },
    { id: 'spear',   name: 'Spear',   kind: 'melee',  range: 74, dmg: 2, cd: 22, color: '#c8dcff' },
    { id: 'bat',     name: 'Bat',     kind: 'melee',  range: 58, dmg: 2, cd: 20, color: '#c8964a', homerun: true }, // a baseball bat, not the creature!
    { id: 'esp',     name: 'ESP',     kind: 'homing', dmg: 2, cd: 36, color: '#c850ff' },
    { id: 'blaster', name: 'Blaster', kind: 'proj',   dmg: 2, cd: 22, color: '#00ffc8', fast: true },
    { id: 'plasma',  name: 'Plasma',  kind: 'area',   range: 78, dmg: 2, cd: 40, color: '#00ff96' }
  ];
  POWERS.forEach(function (p) { p.unlock = 0; });

  // ---------------- the team, in Ananya's order — tap 👥 to change who leads ----------------
  var HEROES = [
    { id: 'blacky',  name: 'Blacky',  kind: 'puffin',   color: '#1d2340', perk: 'powers recharge faster' },
    { id: 'sunny',   name: 'Sunny',   kind: 'puffin',   color: '#f2c200', perk: 'jumps higher' },
    { id: 'frosty',  name: 'Frosty',  kind: 'puffin',   color: '#7cc8e8', perk: 'never slips on wet floors' },
    { id: 'minty',   name: 'Minty',   kind: 'puffin',   color: '#5fcf9a', perk: 'heals a heart every 15 seconds' },
    { id: 'rosy',    name: 'Rosy',    kind: 'puffin',   color: '#ff8fbf', perk: 'every coin counts double' },
    { id: 'pip',     name: 'Pip',     kind: 'hedgehog', color: '#8a6440', perk: 'spikes hurt enemies that touch him' },
    { id: 'plumy',   name: 'Plumy',   kind: 'puffin',   color: '#b98ae6', perk: 'glides down slowly (hold jump)' },
    { id: 'swimy',   name: 'Swimy',   kind: 'puffin',   color: '#3fc0b0', perk: 'runs faster' },
    { id: 'hamsty',  name: 'Hamsty',  kind: 'puffin',   color: '#d9a464', perk: 'has an extra heart' },
    { id: 'toasty',  name: 'Toasty',  kind: 'puffin',   color: '#ff8a2a', perk: 'powers hit harder' },
    { id: 'nova',    name: 'Nightwing Nova', kind: 'owl', color: '#4a3a86', perk: 'can fly — triple jump' },
    { id: 'snowy',   name: 'Snowy',   kind: 'puffin',   color: '#cfe6f6', perk: 'stomps freeze enemies nearby' },
    { id: 'boomba',  name: 'King Boomba', kind: 'walrus', color: '#8c6d5a', perk: 'big stomps do double damage' }
  ];
  var FRIENDS = {};
  HEROES.forEach(function (h) { FRIENDS[h.id] = { name: h.name, kind: h.kind, color: h.color }; });
  function heroDef(id) { for (var i = 0; i < HEROES.length; i++) if (HEROES[i].id === id) return HEROES[i]; return HEROES[0]; }
  function followers() { return HEROES.map(function (h) { return h.id; }).filter(function (id) { return id !== save.hero; }); }
  function maxHp() { return save.hero === 'hamsty' ? 6 : 5; }
  function shortName(id) { return { nova: 'Nova', boomba: 'Boomba' }[id] || heroDef(id).name; }

  // ---------------- levels (Ananya's list) — each one's enemies are weak to 5–7 abilities ----------------
  var LEVELS = [
    { name: 'Security Check', theme: 'security', len: 8, enemies: ['walk', 'spikes', 'thrower'],
      weak: ['hammer', 'railroad', 'spark', 'magnet', 'beam', 'esp'],
      story: 'Bags on the belt, shoes in the tray! The scanners are beeping, the trays are flying and the runaway suitcases want to stop the team.' },
    { name: 'Baggage Counter', theme: 'baggage', len: 10, enemies: ['walk', 'spiky', 'thrower', 'bat', 'belt'],
      weak: ['sword', 'cutter', 'bomb', 'axe', 'spear'],
      story: 'Conveyor belts everywhere, and the floor has just been mopped — careful, it\'s slippery! Grumpy luggage tags are throwing bags.' },
    { name: 'Immigration', theme: 'immigration', len: 11, enemies: ['walk', 'spiky', 'thrower', 'bat', 'spikes'],
      weak: ['snow', 'cloud', 'leaf', 'bell', 'mirror'],
      story: 'Passports ready! Stamp robots are stamping everything in sight, and the paper planes swoop down the queue.' },
    { name: 'Boarding Gates', theme: 'gates', len: 12, enemies: ['walk', 'spiky', 'thrower', 'bat', 'belt', 'spikes'],
      weak: ['yoyo', 'bee', 'staff', 'ranger', 'parasol'],
      story: '"Now boarding!" The team races past the gates and the moving walkways. The plane to Muscat is waiting at the end of the Aero Bridge.' },
    { name: 'Aero Bridge', theme: 'bridge', len: 4, enemies: ['walk', 'bat'], boss: 'guard',
      weak: ['frost', 'beetle', 'bat', 'blaster', 'plasma'],
      story: 'The plane door is open… but a GIANT security guard is guarding the plane! When he gets furious his eyes glow red. Beat him so the crew can board!' }
  ];
  var BOSS_NAMES = { guard: 'THE SECURITY GUARD' };

  // ---------------- level building blocks (10 rows each, floor on rows 8-9) ----------------
  // # floor  = luggage carts / benches  ^ traffic cones  ~ wet floor  > < conveyor belts  A scanner arch / desk (just scenery)
  // e runaway suitcase  x prickly cactus  b drone or paper plane  n thrower  g coin  s golden boarding pass  k checkpoint  M the plane
  var BLOCKS = {
    start: ['............', '............', '............', '............', '............', '............', '............', '............', '############', '############'],
    flat: ['............', '............', '............', '............', '............', '...gg..gg...', '............', '............', '############', '############'],
    gap2: ['..........', '..........', '..........', '..........', '....gg....', '..........', '..........', '..........', '####..####', '####..####'],
    island: ['............', '............', '............', '............', '............', '.....gg.....', '.....==.....', '............', '###......###', '###......###'],
    steps: ['............', '............', '..........gg', '.........===', '............', '......===...', '............', '..===.......', '############', '############'],
    desk: ['............', '............', '............', '............', '....ggg.....', '............', '............', '.....A......', '############', '############'],
    walker: ['............', '............', '............', '............', '............', '....ggg.....', '............', '.......e....', '############', '############'],
    walker2: ['..............', '..............', '..............', '..............', '.....ggg......', '....=====.....', '..............', '..e.......e...', '##############', '##############'],
    spikes: ['..........', '..........', '..........', '..........', '....gg....', '..........', '..........', '....^^....', '##########', '##########'],
    spikes2: ['............', '............', '............', '............', '...ggggg....', '............', '...=====....', '.^^.....^^..', '############', '############'],
    bats: ['............', '............', '............', '....b.......', '............', '..........b.', '............', '............', '############', '############'],
    spiky: ['............', '............', '............', '............', '...g...g....', '............', '............', '......x.....', '############', '############'],
    thrower: ['............', '............', '............', '............', '....ggg.....', '............', '............', '........n...', '############', '############'],
    thrower2: ['..............', '..............', '..............', '.....ggg......', '..............', '....=====.....', '..............', '.n.........n..', '##############', '##############'],
    belt: ['............', '............', '............', '............', '....gggg....', '............', '............', '......e.....', '##>>>>>>>>##', '############'],
    belt2: ['..............', '..............', '..............', '..............', '..............', '....gg..gg....', '..............', '..............', '#<<<<<<<<<<<<#', '##############'],
    wet: ['............', '............', '............', '............', '.....gg.....', '............', '............', '............', '##~~~~~~~~##', '############'],
    wet2: ['..............', '..............', '..............', '..............', '..............', '....gg..gg....', '..............', '...e..........', '#~~~~~~~~~~~~#', '##############'],
    bridge: ['..............', '..............', '..............', '..............', '......gg......', '..............', '...===..===...', '..............', '##..........##', '##..........##'],
    checkpoint: ['..........', '..........', '..........', '..........', '..........', '..........', '..........', '....k.....', '##########', '##########'],
    goal: ['................', '................', '................', '................', '..........M.....', '.......=========', '................', '....==..........', '################', '################'],
    arena: ['.......................X', '.......................X', '............B..........X', '.......................X', '.......................X', '...====..........====..X', '.......................X', '.......................X', '########################', '########################'],
    plane: ['....................', '....................', '....................', '....................', '....................', '....................', '....................', '..........M.........', '####################', '####################']
  };
  var POOL = { walk: ['walker', 'walker2'], spikes: ['spikes', 'spikes2'], bat: ['bats'], spiky: ['spiky'], thrower: ['thrower', 'thrower2'], belt: ['belt', 'belt2', 'wet', 'wet2'],
    easy: ['flat', 'gap2', 'island', 'steps', 'desk', 'bridge'] };

  function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

  function buildLevel(n) {
    var L = LEVELS[n], r = rng(3100 + n * 53), parts = ['start', 'desk'];
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    var mid = Math.floor(L.len / 2);
    for (var i = 0; i < L.len; i++) {
      if (i === mid) parts.push('checkpoint');
      var hazard = r() < 0.55 + n * 0.05;
      parts.push(hazard ? pick(POOL[pick(L.enemies)]) : pick(POOL.easy));
    }
    if (L.boss) { parts.push('checkpoint'); parts.push('arena'); parts.push('plane'); }
    else parts.push('goal');
    var rows = []; for (var y = 0; y < ROWS; y++) rows.push('');
    parts.forEach(function (p) { for (var y = 0; y < ROWS; y++) rows[y] += BLOCKS[p][y]; });
    var grid = rows.map(function (s) { return s.split(''); });
    var W = grid[0].length, k, c;
    // place 3 golden boarding passes on empty spots high up in different thirds of the level
    for (k = 0; k < 3; k++) {
      for (var tries = 0; tries < 60; tries++) {
        c = Math.floor(W * (k + 0.15 + r() * 0.7) / 3); var row = 3 + Math.floor(r() * 2);
        if (grid[row][c] === '.' && grid[row + 1][c] === '.' && ('#~<>'.indexOf(grid[8][c]) >= 0 || grid[6][c] === '=' || grid[5][c] === '=')) { grid[row][c] = 's'; break; }
      }
    }
    return grid;
  }

  // ---------------- state ----------------
  var save = S.get('muscat.save', { done: 0, stars: {}, power: 'sword', hero: 'blacky', mute: false, seenIntro: false });
  if (!save.hero) save.hero = 'blacky';
  if (!POWERS.some(function (p) { return p.id === save.power; })) save.power = 'sword'; // never unarmed
  var G = null; // current level state
  var input = { left: false, right: false, jump: false, attack: false, jumpQ: false, attackQ: false, switchQ: false, heroQ: false };
  var running = false, raf = 0, last = 0, acc = 0, frame = 0;

  function unlocked() { return POWERS; }
  function powerById(id) { for (var i = 0; i < POWERS.length; i++) if (POWERS[i].id === id) return POWERS[i]; return POWERS[0]; }
  function persist() { S.set('muscat.save', save); }
  function theme() { return LEVELS[G.n].theme; }

  function startLevel(n) {
    var grid = buildLevel(n), W = grid[0].length;
    G = { n: n, grid: grid, W: W, enemies: [], shots: [], eshots: [], fx: [], items: [], cages: [], hits: [], anchors: [],
      hero: { x: 60, y: 260, w: 24, h: 28, vx: 0, vy: 0, onGround: false, jumps: 0, f: 1, hp: maxHp(), inv: 0, atk: 0, cool: 0, dash: 0, swing: null },
      respawn: { x: 60, y: 260 }, gems: 0, stars: 0, cam: 0, trail: [], barrier: true, boss: null, won: false, lost: false,
      team: followers(), freed: [], superT: 0, t: 0, toast: '', toastT: 0, cageIdx: 0, goalX: 0 };
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < W; x++) {
      var ch = grid[y][x], px = x * T, py = y * T;
      if (ch === 'g') G.items.push({ type: 'gem', x: px + 20, y: py + 20 });
      else if (ch === 's') G.items.push({ type: 'star', x: px + 20, y: py + 20 });
      else if (ch === 'k') G.items.push({ type: 'flag', x: px + 20, y: py + 40 });
      else if (ch === 'M') { G.items.push({ type: 'goal', x: px + 20, y: py + 40 }); G.goalX = px + 20; }
      else if (ch === 'e') G.enemies.push(enemy('walk', px + 8, py + 16));
      else if (ch === 'x') G.enemies.push(enemy('spiky', px + 8, py + 14));
      else if (ch === 'b') G.enemies.push(enemy('bat', px + 8, py + 8));
      else if (ch === 'n') G.enemies.push(enemy('thrower', px + 6, py + 6));
      else if (ch === 'B') G.boss = makeBoss(LEVELS[n].boss, px);
      if ('gskMexbBn'.indexOf(ch) >= 0) grid[y][x] = '.';
    }
    // the plane sits on the floor at the end of the Aero Bridge; elsewhere the goal is a departures sign
    document.getElementById('mt-tag').textContent = (n + 1) + ' / ' + LEVELS.length;
    toast(LEVELS[n].name);
    setTimeout(function () { if (G && G.n === n && !G.won) toast('Weak to: ' + LEVELS[n].weak.map(function (w) { return w === 'railroad' ? 'Railroad' : powerById(w).name; }).join(', ')); }, 2200);
    if (LEVELS[n].theme === 'baggage') setTimeout(function () { if (G && G.n === n && !G.won) toast('Conveyor belts push you along!'); }, 4600);
    updatePowerBtn(); updateHeroBtn();
  }

  function makeBoss(kind, px) {
    // the giant security guard: as big as Gloomzilla, pacing in front of the plane door
    var B = { kind: kind, x: px - 48, y: 8 * T - 150, w: 96, h: 150, hp: 48, max: 48, t: 0, home: px - 48, flash: 0, dead: false, stun: 0, slam: 0 };
    return B;
  }

  function enemy(type, x, y) {
    if (type === 'walk') return { type: type, x: x, y: y, w: 26, h: 24, vx: -0.8, vy: 0, hp: 2, flash: 0, frozen: 0 };
    if (type === 'spiky') return { type: type, x: x, y: y, w: 26, h: 26, vx: -0.6, vy: 0, hp: 3, flash: 0, frozen: 0 };
    if (type === 'thrower') return { type: type, x: x, y: y, w: 28, h: 34, vx: 0, vy: 0, hp: 3, flash: 0, frozen: 0, t: Math.floor(Math.random() * 100) };
    return { type: 'bat', x: x, y: y, w: 26, h: 18, vx: 0, vy: 0, hp: 1, flash: 0, frozen: 0, ox: x, oy: y, ph: Math.random() * 6 };
  }
  // ---------------- tiles & collision ----------------
  function tileAt(c, r) { if (r < 0 || r >= ROWS || c < 0 || c >= G.W) return '.'; return G.grid[r][c]; }
  function solidAt(px, py) {
    var c = Math.floor(px / T), r = Math.floor(py / T);
    if (c < 0 || c >= G.W) return true;
    if (r < 0 || r >= ROWS) return false;
    var t = G.grid[r][c];
    return t === '#' || t === '=' || t === '~' || t === '>' || t === '<' || (t === 'X' && G.barrier);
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
    h.cool = Math.round(p.cd * (save.hero === 'blacky' ? 0.7 : 1)); h.atk = 12;
    var cx = h.x + h.w / 2, cy = h.y + h.h / 2, f = h.f, nShots = G.shots.length;
    SFX.zap();
    if (p.kind === 'melee') h.swing = { t: 10, range: p.range, dmg: p.dmg, hit: [], shield: p.shield, homerun: p.homerun };
    else if (p.kind === 'beam') h.swing = { t: 12, range: p.range, dmg: p.dmg, hit: [], beam: true };
    else if (p.kind === 'area') { h.swing = { t: 14, area: p.range, dmg: p.dmg, hit: [] }; }
    else if (p.kind === 'proj') G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: (p.fast ? 11 : 8) * f, vy: 0, r: p.fast ? 5 : 6, dmg: p.dmg, life: 60, color: p.color, style: 'star' });
    else if (p.kind === 'spread') for (var i = -1; i <= 1; i++) G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: 7 * f, vy: i * 1.3, r: 5, dmg: p.dmg, life: 38, color: p.color, style: 'dot', freeze: p.freeze });
    else if (p.kind === 'ring') G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: 6 * f, vy: 0, r: 12, dmg: p.dmg, life: 45, color: p.color, style: 'ring', pierce: true, hit: [] });
    else if (p.kind === 'bomb') G.shots.push({ x: cx + 10 * f, y: cy - 10, vx: 4.5 * f, vy: -7, r: 8, dmg: p.dmg, life: 90, color: p.color, style: 'bomb', grav: true });
    else if (p.kind === 'homing') G.shots.push({ x: cx, y: cy - 20, vx: 3 * f, vy: -1, r: 7, dmg: p.dmg, life: 120, color: p.color, style: 'orb', homing: true });
    else if (p.kind === 'boomerang') G.shots.push({ x: cx + 14 * f, y: cy - 2, vx: 8 * f, vy: 0, r: 9, dmg: p.dmg, life: 80, color: p.color, style: 'cutter', pierce: true, hit: [], back: 0 });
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
      // Magnet: a pulling wave in front, and coins nearby fly to the leader
      h.swing = { t: 14, range: p.range, dmg: p.dmg, hit: [], beam: true, pull: true };
      G.items.forEach(function (it) { if (it.type === 'gem' && !it.taken && Math.abs(it.x - cx) < 280) it.pulled = true; });
    }
    else if (p.kind === 'snowball') G.shots.push({ x: cx + 12 * f, y: cy - 8, vx: 5.5 * f, vy: -5, r: 9, dmg: p.dmg, life: 110, color: '#ffffff', style: 'snowball', grav: true, roll: true, freeze: true, pierce: true, hit: [] });
    else if (p.kind === 'swarm') for (var bi = 0; bi < 3; bi++) G.shots.push({ x: cx, y: cy - 6 - bi * 8, vx: (2 + bi) * f, vy: -1.5 + bi, r: 5, dmg: p.dmg, life: 140, color: p.color, style: 'bee', homing: true });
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
    if (pw && save.hero === 'toasty') dmg += 1;
    e.hp -= dmg; e.flash = 8; SFX.hit();
    if (freeze && e !== G.boss) e.frozen = 90;
    if (e !== G.boss) { e.x += (e.x > fromX ? 6 : -6) * (pw === 'bat' ? 6 : 1); if (pw === 'bat') { e.vy = -6; if (G.t - G.superT > 120) { G.superT = G.t; toast('Home run!'); } } }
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
    toast('The security guard is beaten!');
    setTimeout(function () { if (G && !G.won) toast('The plane door is open — climb aboard!'); }, 2400);
  }

  // Snowy: a stomp freezes every enemy close by
  function snowyFreeze(e) {
    G.enemies.forEach(function (o) { if (!o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 130) o.frozen = 120; });
    burst(e.x + e.w / 2, e.y, '#bff3ff', 12);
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
      var b = menu('<div class="big-emoji">' + THEME_EMOJI[theme()] + '</div><h2>Oh no, ' + heroDef(save.hero).name + '!</h2><p style="text-align:center">' + LOSE_TEXT[theme()] + ' Try again — the plane to Muscat won\'t leave without you!</p>' +
        '<div class="btn-row"><button class="btn" id="mt-retry">Try again</button><button class="btn alt" id="mt-levels">Levels</button></div>', levelSelect);
      b.querySelector('#mt-retry').onclick = b.pick(function () { startLevel(G.n); resume(); });
      b.querySelector('#mt-levels').onclick = b.pick(levelSelect);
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
    var n = G.n;
    save.done = Math.max(save.done, n + 1);
    save.stars[n] = Math.max(save.stars[n] || 0, G.stars);
    persist();
    for (var i = 0; i < 30; i++) G.fx.push({ x: G.hero.x + (Math.random() - 0.5) * 300, y: G.hero.y - 120 - Math.random() * 80, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, life: 90, color: ['#00ff96', '#ffd23f', '#ff7aa8', '#7cc8ff'][i % 4] });
    setTimeout(function () {
      running = false;
      var last = n === LEVELS.length - 1, L = LEVELS[n];
      var html = '<div class="big-emoji">' + (last ? '✈️' : THEME_EMOJI[L.theme]) + '</div><h2>' + (last ? 'Everyone on board — next stop, Muscat!' : L.name + ' cleared!') + '</h2>' +
        (last ? '<p style="text-align:center">The crew climbs aboard, the doors close and the plane takes off over the sea. A few hours later… <b>Welcome to Muscat!</b> 🌴</p>' +
          '<div class="vw-greet">' + MUSCAT_LINES.map(function (a) { return '<p><b>' + a[0] + ':</b> “' + a[1] + '”</p>'; }).join('') + '</div>' : '') +
        '<div class="au-stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < G.stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
        '<p style="text-align:center">🪙 ' + G.gems + ' coins</p>' +
        (last ? '<p style="text-align:center;font-weight:800">Congratulations! You made it through the whole airport! 🏆</p>' : '') +
        '<div class="btn-row">' + (!last ? '<button class="btn" id="mt-next">Next level &#x203A;</button>' : '') + '<button class="btn alt" id="mt-levels">Levels</button></div>';
      var b = menu(html, levelSelect);
      var nx = b.querySelector('#mt-next'); if (nx) nx.onclick = b.pick(function () { storyCard(n + 1); });
      b.querySelector('#mt-levels').onclick = b.pick(levelSelect);
    }, 1500);
  }

  function update() {
    var h = G.hero; G.t++;
    if (G.toastT > 0) G.toastT--;
    if (input.switchQ) { input.switchQ = false; cyclePower(1); }
    if (input.heroQ) { input.heroQ = false; switchHero(); }
    if (G.won) {
      // the crew walks into the plane
      if (G.n === LEVELS.length - 1) { G.cam += (Math.min(G.W * T - VW, G.goalX - 160) - G.cam) * 0.05; h.vx = h.x < G.goalX + 220 ? 2.6 : 0; h.vy += 0.55; move(h, h.vx, h.vy); }
      else { h.vx *= 0.8; h.vy += 0.55; move(h, h.vx, h.vy); if (h.onGround && G.t % 30 === 0) h.vy = -6; }
      var lt0 = G.trail[G.trail.length - 1]; if (!lt0 || Math.abs(lt0.x - h.x) > 1.5) G.trail.push({ x: h.x, y: h.y, f: 1 });
      updateFx(); return;
    }
    // movement
    var dir = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    if (dir) h.f = dir;
    // freshly mopped floors are slippery, unless Frosty is leading
    var under = tileAt(Math.floor((h.x + h.w / 2) / T), Math.floor((h.y + h.h + 2) / T)), slip = h.onGround && under === '~' && save.hero !== 'frosty';
    var spd = save.hero === 'swimy' ? 4.3 : 3.3;
    if (h.dash > 0) { h.dash--; h.vx = 9 * h.f; }
    else h.vx += (dir * (slip ? spd + 0.7 : spd) - h.vx) * (slip ? 0.035 : h.onGround ? 0.3 : 0.18);
    if (input.jumpQ) {
      input.jumpQ = false;
      var maxJ = save.hero === 'nova' ? 3 : 2;
      if (h.onGround || h.jumps < maxJ) {
        var hi = save.hero === 'sunny' ? 1.14 : 1;
        h.vy = (h.onGround ? -10.8 : -9.8) * hi; h.jumps = h.onGround ? 1 : h.jumps + 1; SFX.jump(); if (!h.onGround) burst(h.x + h.w / 2, h.y + h.h, '#e8f6ff', 5);
      }
    }
    if (!input.jump && h.vy < -4) h.vy += 0.6; // short hop when jump released early
    h.vy = Math.min(h.vy + 0.55, 12);
    // Parasol (or Plumy leading): hold jump while falling to float down gently
    if ((save.power === 'parasol' || save.hero === 'plumy') && input.jump && h.vy > 1.8) h.vy = 1.8;
    move(h, h.vx, h.vy);
    // conveyor belts carry you along
    if (h.onGround && (under === '>' || under === '<')) move(h, under === '>' ? 1.7 : -1.7, 0);
    if (save.hero === 'minty' && G.t % 900 === 0 && h.hp < maxHp()) { h.hp++; burst(h.x + h.w / 2, h.y, '#5fcf9a', 10); toast('Minty healed a heart!'); }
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
    if (G.trail.length > 220) G.trail.shift();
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
      else if (e.type === 'thrower') {
        e.vy = Math.min(e.vy + 0.5, 10); move(e, 0, e.vy); e.t++;
        var dx = h.x - e.x;
        if (Math.abs(dx) < 300 && e.t % 120 === 0) { var sd = dx > 0 ? 1 : -1; G.eshots.push({ x: e.x + 14 + sd * 12, y: e.y + 6, vx: sd * Math.min(4.5, Math.abs(dx) / 34 + 1.2), vy: -5.5, grav: 0.22, life: 140, style: THROW_STYLE[theme()] }); }
      }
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
        if (stomp) { damage(e, save.hero === 'boomba' ? 4 : 2, h.x); h.vy = -8; h.jumps = 1; if (save.hero === 'snowy') snowyFreeze(e); }
        else if (save.hero === 'pip') { if (!(e.pipT > G.t)) { e.pipT = G.t + 30; damage(e, 1, h.x); h.vx = (h.x < e.x ? -4 : 4); } }
        else if (h.dash <= 0) hurt(e.x + e.w / 2);
      }
    });
  }

  function updateBoss() {
    var B = G.boss, h = G.hero;
    if (!B || B.dead) return;
    if (Math.abs(B.x - h.x) > 560) return;
    if (B.flash > 0) B.flash--;
    var stomp = function () { return overlap(h, B) && h.vy > 1 && h.y + h.h - B.y < 18; };
    var sd = save.hero === 'boomba' ? 4 : 2;
    if (B.stun > 0) { B.stun--; if (stomp()) { damage(B, sd, h.x); h.vy = -9; } return; }
    B.t++;
    var rage = B.hp < B.max / 2, cx = B.x + B.w / 2, live = G.enemies.filter(function (e) { return !e.dead; }).length;
    if (rage && !B.furious) { B.furious = true; SFX.boom(); toast('His eyes glow red — he\'s FURIOUS!'); }
    // the giant guard paces in front of the plane door
    B.x = B.home + Math.sin(B.t * (rage ? 0.022 : 0.014)) * 190;
    B.slam = Math.max(0, B.slam - 1);
    var every = rage ? 72 : 110;
    if (B.t % every === 0) {
      var move3 = (B.t / every) % 3, d = h.x > cx ? 1 : -1;
      if (move3 === 0) { // whistle: three sound rings fly at the team
        SFX.ding();
        for (var wi = 0; wi < (rage ? 3 : 2); wi++) G.eshots.push({ x: cx + d * 30, y: B.y + 40, vx: d * (3.2 + wi * 0.5), vy: (h.y - B.y - 40) / 90 + (wi - 1) * 0.5, life: 160, style: 'whistle' });
      } else if (move3 === 1) { // stomp: shockwaves roll both ways — jump over them!
        B.slam = 18; SFX.boom();
        [-1, 1].forEach(function (dd) { G.eshots.push({ x: cx + dd * 46, y: 8 * T - 10, vx: dd * (rage ? 4.6 : 3.6), vy: 0, life: 150, style: 'wave' }); });
      } else if (live < (rage ? 4 : 3)) { // throws a runaway suitcase
        var sc = enemy('walk', cx + d * 50, B.y + 40); sc.vx = d * 1.4; sc.vy = -6; G.enemies.push(sc);
      }
    }
    if (overlap(h, B)) {
      if (stomp()) { damage(B, sd, h.x); h.vy = -9; }
      else hurt(cx);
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
      if (s.style === 'cutter') {
        s.back++;
        if (s.back === 22) s.hit = [];
        if (s.back >= 22) { var ha = Math.atan2(h.y + 12 - s.y, h.x + 12 - s.x); s.vx = Math.cos(ha) * 8.5; s.vy = Math.sin(ha) * 8.5; if (Math.hypot(h.x + 12 - s.x, h.y + 12 - s.y) < 16) s.life = 0; }
      }
      s.x += s.vx; s.y += s.vy;
      if (s.roll) { // Snow: the snowball lands and rolls along the floor, freezing what it hits
        if (solidAt(s.x, s.y + s.r)) { s.y = Math.floor((s.y + s.r) / T) * T - s.r; s.vy = 0; }
        if (solidAt(s.x + (s.vx > 0 ? s.r : -s.r), s.y - 2)) { s.life = 0; burst(s.x, s.y, '#ffffff', 8); return; }
      }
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
      s.life--; if (s.grav) s.vy += s.grav; s.x += s.vx; s.y += s.vy;
      var sz = s.style === 'wave' ? { x: s.x - 9, y: s.y - 14, w: 18, h: 22 } : s.style === 'slash' ? { x: s.x - 8, y: s.y - 12, w: 16, h: 24 } : { x: s.x - 7, y: s.y - 7, w: 14, h: 14 };
      if (overlap(sz, h)) { s.life = 0; hurt(s.x); }
      if (s.style !== 'wave' && solidAt(s.x, s.y)) { s.life = 0; if (s.style === 'snow') burst(s.x, s.y, '#fff', 6); }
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
      if (it.type === 'gem') { it.taken = true; G.gems += save.hero === 'rosy' ? 2 : 1; SFX.gem(); burst(it.x, it.y, '#7cf3ff', 5); }
      else if (it.type === 'star') { it.taken = true; G.stars++; SFX.star(); burst(it.x, it.y, '#ffd23f', 14); toast('Golden boarding pass ' + G.stars + ' of 3!'); }
      else if (it.type === 'flag' && !it.on) { it.on = true; G.respawn = { x: it.x - 12, y: it.y - 40 }; SFX.gem(); toast('Checkpoint!'); if (G.hero.hp < maxHp()) G.hero.hp++; }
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

  var GAP = 11; // trail steps between friends in the line
  function updateFollowers() {
    G.team.forEach(function (id, i) {
      if (i > 3) return; // the four closest friends help fight
      var p = G.trail[G.trail.length - 1 - (i + 1) * GAP];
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
  // ---------------- team: 👥 opens the list of all 13 friends ----------------
  function setHero(id) {
    save.hero = id; persist(); updateHeroBtn();
    if (G) {
      G.team = followers(); var d = heroDef(save.hero);
      if (G.hero.hp > maxHp()) G.hero.hp = maxHp();
      toast(shortName(d.id) + ' leads — ' + d.perk + '!'); burst(G.hero.x + 12, G.hero.y + 10, d.color, 12);
    }
  }
  function switchHero() {
    var ids = HEROES.map(function (x) { return x.id; }), i = ids.indexOf(save.hero);
    setHero(ids[(i + 1) % ids.length]);
  }
  function heroPicker() {
    var b = menu('<h2>Who leads?</h2><div class="au-powers">' + HEROES.map(function (hh) {
      return '<button class="choice' + (save.hero === hh.id ? ' on' : '') + '" data-h="' + hh.id + '"><span class="au-pdot" style="background:' + hh.color + '"></span>' + hh.name +
        '<small>' + hh.perk + '</small></button>';
    }).join('') + '</div>', resumeIfPlaying);
    b.querySelectorAll('[data-h]').forEach(function (x) { x.onclick = b.pick(function () { setHero(x.dataset.h); resumeIfPlaying(); }); });
  }
  function updateHeroBtn() { var b = document.getElementById('mt-hero-btn'); if (b) b.style.setProperty('--hc', heroDef(save.hero).color); }

  // ---------------- the airport ----------------
  var THEME_EMOJI = { security: '🛃', baggage: '🧳', immigration: '🛂', gates: '🛫', bridge: '✈️' };
  var LOSE_TEXT = { security: 'The scanners beeped one time too many.', baggage: 'Those runaway suitcases were too fast this time.', immigration: 'The stamp robots stamped you out this time.',
    gates: 'You almost made it to the gate!', bridge: 'The security guard was too strong this time.' };
  var THROW_STYLE = { security: 'tray', baggage: 'bag', immigration: 'stamp', gates: 'cup', bridge: 'cup' };
  // what the friends say when they land in Muscat
  var MUSCAT_LINES = [
    ['Blacky', 'We made it! Look at the mountains and the sea!'],
    ['Pip', 'Let\'s celebrate with apple juice by the beach!'],
    ['Nightwing Nova', 'Those copy abilities got us through every gate. Well done, team.'],
    ['King Boomba', 'Hmph! That guard was nothing. Now — where\'s the food?'],
    ['Rosy', 'I can\'t wait to see the souq and the old forts!']
  ];
  var WALL = { security: ['#dfe6ee', '#b9c6d4'], baggage: ['#efe4d2', '#d3c1a6'], immigration: ['#dbe4f4', '#b4c3e0'], gates: ['#e8dff0', '#c6b8d8'], bridge: ['#c9ced6', '#9aa3b0'] };
  var FLOOR = { security: ['#9aa8b8', '#c8d2de'], baggage: ['#a8916e', '#d2bc98'], immigration: ['#7f90b8', '#aebbd8'], gates: ['#8c7aa6', '#b8a8cc'], bridge: ['#5e6672', '#8a929e'] };
  var CLOUDS = []; (function () { var r = rng(5); for (var i = 0; i < 8; i++) CLOUDS.push([r() * 900, 80 + r() * 70, 14 + r() * 14]); })();

  function skyGrad(a, b, y0, y1) { var g = ctx.createLinearGradient(0, y0 || 0, 0, y1 || VH); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; }

  function drawSky() {
    var th = theme(), w = WALL[th], k, x, off;
    skyGrad(w[0], w[1]); ctx.fillRect(0, 0, VW, VH);
    if (th === 'bridge') {
      // inside the Aero Bridge: a ribbed tunnel with little round windows
      off = G.cam * 0.5;
      for (k = -1; k < 12; k++) { x = ((k * 46 - off) % 552 + 552) % 552 - 46; ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x, 30, 6, 290); }
      for (k = -1; k < 6; k++) {
        x = ((k * 120 - off) % 720 + 720) % 720 - 60;
        skyGrad('#6fb6ff', '#cfe9ff', 110, 170); ctx.beginPath(); ctx.ellipse(x, 140, 22, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7b8390'; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.fillStyle = '#7b8390'; ctx.fillRect(0, 22, VW, 10);
    } else {
      // big airport windows: sky, clouds, the runway and planes taking off
      var y0 = 48, y1 = 230;
      skyGrad(th === 'gates' ? '#ff9e6e' : '#6fb6ff', th === 'gates' ? '#ffe2a8' : '#d6efff', y0, y1); ctx.fillRect(0, y0, VW, y1 - y0);
      off = G.cam * 0.08;
      CLOUDS.forEach(function (c) { var cx = ((c[0] - off - G.t * 0.1) % 900 + 900) % 900 - 60; ctx.globalAlpha = 0.85; circle(cx, c[1], c[2], '#fff'); circle(cx + c[2], c[1] + 4, c[2] * 0.8, '#fff'); circle(cx - c[2], c[1] + 5, c[2] * 0.7, '#fff'); });
      ctx.globalAlpha = 1;
      // a plane climbs across the window now and then
      var pt = (G.t + G.n * 300) % 900;
      if (pt < 420) { var px = -60 + pt * 1.2, py = 190 - pt * 0.25; drawJet(px, py, 0.5, -0.2); }
      ctx.fillStyle = '#8a9a8a'; ctx.fillRect(0, y1 - 26, VW, 26); ctx.fillStyle = '#5a6066'; ctx.fillRect(0, y1 - 18, VW, 10);
      off = G.cam * 0.3;
      for (k = 0; k < 12; k++) { x = ((k * 40 - off) % 480 + 480) % 480 - 40; ctx.fillStyle = '#fff'; ctx.fillRect(x, y1 - 14, 20, 2); }
      // window frames
      off = G.cam * 0.5;
      ctx.fillStyle = '#7d8a99';
      for (k = -1; k < 6; k++) { x = ((k * 90 - off) % 540 + 540) % 540 - 45; ctx.fillRect(x, y0, 6, y1 - y0); }
      ctx.fillRect(0, y0 - 4, VW, 6); ctx.fillRect(0, y1, VW, 6);
      // ceiling lights
      for (k = 0; k < 6; k++) { x = ((k * 80 - G.cam * 0.6) % 480 + 480) % 480 - 40; ctx.fillStyle = '#fffbe0'; roundRect(x, 10, 34, 8, 4); ctx.fill(); }
      // a sign for each part of the airport
      var sign = { security: 'SECURITY CHECK', baggage: 'BAGGAGE COUNTER', immigration: 'PASSPORT CONTROL', gates: 'GATES  A1 – A12  →' }[th];
      x = ((200 - G.cam * 0.5) % 640 + 640) % 640 - 120;
      ctx.fillStyle = '#1f2a44'; roundRect(x, 238, 150, 22, 5); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(sign, x + 75, 253);
      if (th === 'baggage' || th === 'gates') { // departures board
        x = ((520 - G.cam * 0.5) % 640 + 640) % 640 - 120;
        ctx.fillStyle = '#14182a'; roundRect(x, 236, 110, 34, 4); ctx.fill();
        ctx.font = 'bold 8px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23f';
        ctx.fillText('MUSCAT    ON TIME', x + 6, 249); ctx.fillStyle = G.t % 60 < 40 ? '#5fff8a' : '#2a8a4a'; ctx.fillText('BOARDING  GATE A7', x + 6, 262);
      }
    }
    // the drop under the floor (a baggage chute)
    var mg = ctx.createLinearGradient(0, 330, 0, VH); mg.addColorStop(0, 'rgba(30,30,40,0)'); mg.addColorStop(1, 'rgba(30,30,40,0.85)');
    ctx.fillStyle = mg; ctx.fillRect(0, 330, VW, VH - 330);
  }
  // a little jet (for the window, and the big one at the end of the Aero Bridge)
  function drawJet(x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, 60, 12, 0, 0, Math.PI * 2); ctx.fill();
    poly([[-10, 0], [20, 0], [-14, 34]], '#dfe6f0'); poly([[-40, -4], [-60, -30], [-50, -2]], '#e5303a');
    ctx.fillStyle = '#3a6ae5'; ctx.fillRect(-40, 2, 90, 3);
    for (var i = 0; i < 7; i++) circle(-28 + i * 10, -3, 2, '#4a6a9a');
    ctx.restore();
  }

  function drawTiles() {
    var th = theme(), fc = FLOOR[th], c0 = Math.floor(G.cam / T), c1 = c0 + Math.ceil(VW / T) + 1;
    for (var r = 0; r < ROWS; r++) for (var c = c0; c <= c1; c++) {
      var t = tileAt(c, r), x = Math.round(c * T - G.cam), y = r * T, topOpen = '#~<>'.indexOf(tileAt(c, r - 1)) < 0;
      if (t === '#') {
        ctx.fillStyle = fc[0]; ctx.fillRect(x, y, T, T);
        if (topOpen) { ctx.fillStyle = fc[1]; ctx.fillRect(x, y, T, 10); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 4, y + 2, 12, 2); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(x + T - 1, y, 1, 10); }
        else { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(x, y, T, 1); ctx.fillRect(x, y, 1, T); }
      } else if (t === '~') { // freshly mopped floor
        ctx.fillStyle = fc[0]; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = '#9fe0ff'; ctx.fillRect(x, y, T, 10);
        ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillRect(x + 4 + (G.t >> 2) % 20, y + 3, 8, 2);
        if (c % 5 === 0 && r === 8 && tileAt(c, r - 1) === '.') { // yellow wet-floor sign
          poly([[x + 12, y], [x + 20, y - 26], [x + 28, y]], '#ffd23f'); ctx.fillStyle = '#1b1b2a'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', x + 20, y - 6);
        }
      } else if (t === '>' || t === '<') { // conveyor belt
        ctx.fillStyle = '#4a5058'; ctx.fillRect(x, y, T, T); ctx.fillStyle = '#2a2e34'; ctx.fillRect(x, y, T, 10);
        var sh = (G.t * 1.7) % 20, dd = t === '>' ? 1 : -1;
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2;
        for (var k = -1; k < 3; k++) { var cx = x + ((k * 20 + sh * dd) % 40 + 40) % 40; ctx.beginPath(); ctx.moveTo(cx - 3 * dd, y + 2); ctx.lineTo(cx + 2 * dd, y + 5); ctx.lineTo(cx - 3 * dd, y + 8); ctx.stroke(); }
        circle(x + 8, y + 24, 5, '#2a2e34'); circle(x + 30, y + 24, 5, '#2a2e34');
      } else if (t === '=') { // luggage trolley
        ctx.fillStyle = '#9aa3ad'; roundRect(x, y + 4, T, 16, 4); ctx.fill(); ctx.fillStyle = '#c8d0d8'; ctx.fillRect(x + 2, y + 6, T - 4, 4);
        ctx.fillStyle = '#5a6168'; ctx.fillRect(x + 4, y + 20, 3, 6); ctx.fillRect(x + T - 7, y + 20, 3, 6);
      } else if (t === '^') { // traffic cones
        for (var j = 0; j < 2; j++) {
          var bx = x + 2 + j * 19;
          poly([[bx, y + T], [bx + 8, y + 14], [bx + 16, y + T]], '#ff7a1f');
          ctx.fillStyle = '#fff'; ctx.fillRect(bx + 4, y + 26, 8, 4); ctx.fillStyle = '#d65a10'; ctx.fillRect(bx - 1, y + T - 3, 18, 3);
        }
      } else if (t === 'A') { drawScenery(th, x, y + T); }
      else if (t === 'X' && G.barrier) { // a red-and-white barrier pole
        for (var b = 0; b < 4; b++) { ctx.fillStyle = b % 2 ? '#fff' : '#e5303a'; ctx.fillRect(x + 14, y + b * 10, 12, 10); }
      }
    }
  }
  // the scenery 'A' tile, standing on the floor at (x, y)
  function drawScenery(th, x, y) {
    if (th === 'security') { // a metal-detector arch that flashes when you walk through
      var near = Math.abs(G.hero.x + 12 - (x + G.cam + 20)) < 22 && G.hero.y > y - 80;
      ctx.fillStyle = '#c8d0da'; ctx.fillRect(x - 4, y - 78, 8, 78); ctx.fillRect(x + 36, y - 78, 8, 78); ctx.fillRect(x - 4, y - 82, 48, 10);
      circle(x + 20, y - 77, 3, near && G.t % 10 < 5 ? '#ff3b3b' : '#5fff8a');
      if (near && G.t % 24 === 0) beep(1500, 0.06, 'square', 0.025);
    } else if (th === 'baggage') { // check-in desk with a scale
      ctx.fillStyle = '#3a6ae5'; ctx.fillRect(x - 10, y - 34, 60, 34); ctx.fillStyle = '#fff'; ctx.fillRect(x - 10, y - 38, 60, 6);
      ctx.fillStyle = '#1b1b2a'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('CHECK-IN', x + 20, y - 20);
    } else if (th === 'immigration') { // passport booth
      ctx.fillStyle = '#5a6a9a'; ctx.fillRect(x - 6, y - 56, 52, 56); ctx.fillStyle = '#bfe0ff'; ctx.fillRect(x, y - 50, 40, 22);
      ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 7px system-ui'; ctx.textAlign = 'center'; ctx.fillText('PASSPORTS', x + 20, y - 8);
    } else { // gate desk
      ctx.fillStyle = '#6b4aa0'; ctx.fillRect(x - 6, y - 30, 52, 30); ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('GATE A7', x + 20, y - 12);
    }
  }

  function drawEnemy(e) {
    var x = e.x - G.cam, y = e.y, th = theme();
    if (x < -60 || x > VW + 60 || e.dead) return;
    ctx.save();
    if (e.flash > 0 && e.flash % 2) ctx.globalAlpha = 0.4;
    var d = e.vx > 0 ? 2 : -2, look = G.hero.x > e.x ? 2 : -2;
    if (e.type === 'thrower') { // a robot that throws trays / bags / stamps / cups
      var arm = e.t % 120 > 100 ? -8 : 0, col = { security: '#8a96a8', baggage: '#c8843a', immigration: '#3a5aa8', gates: '#8a5ac8', bridge: '#5a6a7a' }[th];
      ctx.fillStyle = col; roundRect(x + 4, y + 12, 20, 20, 4); ctx.fill();
      ctx.fillStyle = '#e6ecf2'; roundRect(x + 5, y, 18, 14, 4); ctx.fill();
      circle(x + 10 + look, y + 7, 2, '#1b1b2a'); circle(x + 18 + look, y + 7, 2, '#1b1b2a');
      line(x + 14, y, x + 14, y - 6, '#5a6168', 1.5); circle(x + 14, y - 7, 2.5, G.t % 30 < 15 ? '#ff3b3b' : '#ffd23f');
      line(x + 4, y + 18, x - 4, y + 10 + arm, '#5a6168', 3); line(x + 24, y + 18, x + 32, y + 12, '#5a6168', 3);
      circle(x + 9, y + 33, 3, '#2a2e34'); circle(x + 19, y + 33, 3, '#2a2e34');
    } else if (e.type === 'walk') { // a runaway suitcase on wheels
      var sq = Math.sin(G.t * 0.2) * 1.2, sc = { security: '#e5484d', baggage: '#2f7fd8', immigration: '#2bb673', gates: '#f28c28', bridge: '#8a5ac8' }[th];
      ctx.fillStyle = sc; roundRect(x + 1, y + 2 - sq, 24, 18, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 9, y + 3 - sq); ctx.lineTo(x + 9, y + 19 - sq); ctx.moveTo(x + 17, y + 3 - sq); ctx.lineTo(x + 17, y + 19 - sq); ctx.stroke();
      ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 9, y + 2 - sq); ctx.lineTo(x + 9, y - 4 - sq); ctx.lineTo(x + 17, y - 4 - sq); ctx.lineTo(x + 17, y + 2 - sq); ctx.stroke();
      circle(x + 9 + d, y + 9 - sq, 2.4, '#fff'); circle(x + 17 + d, y + 9 - sq, 2.4, '#fff'); circle(x + 9 + d * 1.4, y + 9 - sq, 1.2, '#1b1b2a'); circle(x + 17 + d * 1.4, y + 9 - sq, 1.2, '#1b1b2a');
      line(x + 6, y + 5 - sq, x + 11, y + 7 - sq, '#1b1b2a', 1.5); line(x + 20, y + 5 - sq, x + 15, y + 7 - sq, '#1b1b2a', 1.5);
      circle(x + 6, y + 22, 2.5, '#2a2e34'); circle(x + 20, y + 22, 2.5, '#2a2e34');
    } else if (e.type === 'spiky') { // a prickly potted cactus
      ctx.fillStyle = '#c8643a'; ctx.fillRect(x + 5, y + 16, 16, 10); ctx.fillStyle = '#a84e2a'; ctx.fillRect(x + 3, y + 14, 20, 4);
      ctx.fillStyle = '#3fa04a'; roundRect(x + 8, y - 2, 10, 18, 5); ctx.fill(); roundRect(x + 1, y + 4, 7, 8, 3); ctx.fill(); roundRect(x + 18, y + 2, 7, 9, 3); ctx.fill();
      ctx.strokeStyle = '#eaffd8'; ctx.lineWidth = 1; for (var k = 0; k < 7; k++) { var sy = y + k * 2.5; ctx.beginPath(); ctx.moveTo(x + 8, sy); ctx.lineTo(x + 5, sy - 1); ctx.moveTo(x + 18, sy + 1); ctx.lineTo(x + 21, sy); ctx.stroke(); }
      circle(x + 11 + d / 2, y + 5, 1.5, '#1b1b2a'); circle(x + 15 + d / 2, y + 5, 1.5, '#1b1b2a');
    } else if (th === 'immigration') { // a swooping paper plane
      var tilt = Math.cos(e.ph) > 0 ? 1 : -1;
      poly([[x + 13 + 14 * tilt, y + 9], [x + 13 - 14 * tilt, y + 2], [x + 13 - 8 * tilt, y + 9]], '#ffffff'); poly([[x + 13 + 14 * tilt, y + 9], [x + 13 - 14 * tilt, y + 16], [x + 13 - 8 * tilt, y + 9]], '#d8e2f0');
    } else { // a buzzing drone
      ctx.fillStyle = '#3a3f46'; roundRect(x + 6, y + 6, 14, 9, 3); ctx.fill();
      line(x + 2, y + 6, x + 24, y + 6, '#3a3f46', 2);
      var pw = Math.abs(Math.sin(G.t * 0.8)) * 7 + 2; ctx.fillStyle = 'rgba(200,210,220,.8)'; ctx.fillRect(x + 2 - pw / 2, y + 2, pw, 2); ctx.fillRect(x + 24 - pw / 2, y + 2, pw, 2);
      circle(x + 13, y + 11, 2.5, G.t % 20 < 10 ? '#ff3b3b' : '#ffd23f');
    }
    if (e.frozen > 0) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#bff3ff'; roundRect(x - 3, y - 3, e.w + 6, e.h + 6, 5); ctx.fill(); ctx.globalAlpha = 1; if (G.t % 30 < 15) { circle(x + e.w / 2 - 5, y - 8, 3, '#ff3b3b'); } else circle(x + e.w / 2 + 5, y - 8, 3, '#ff3b3b'); }
    ctx.restore();
  }

  // THE SECURITY GUARD — big as Gloomzilla; his eyes glow red when he's furious
  function drawBoss() {
    var B = G.boss; if (!B || B.dead) return;
    var x = B.x - G.cam, y = B.y;
    if (x < -160 || x > VW + 160) return;
    ctx.save();
    if (B.flash > 0 && B.flash % 2) ctx.globalAlpha = 0.5;
    var rage = B.hp < B.max / 2, fx = (G.hero.x > B.x + B.w / 2) ? 1 : -1, mx = x + B.w / 2;
    var bob = Math.abs(Math.sin(G.t * 0.08)) * 3, lift = B.slam > 0 ? -10 : 0;
    // legs and boots
    ctx.fillStyle = '#1f2a44'; ctx.fillRect(mx - 30, y + 108, 24, 36 + lift); ctx.fillRect(mx + 6, y + 108, 24, 36);
    ctx.fillStyle = '#111'; roundRect(mx - 34, y + 140 + lift, 32, 10, 4); ctx.fill(); roundRect(mx + 2, y + 140, 32, 10, 4); ctx.fill();
    // body: uniform with a belt and a badge
    ctx.fillStyle = '#2a3a66'; roundRect(mx - 44, y + 44 - bob, 88, 70, 18); ctx.fill();
    ctx.fillStyle = '#d8dee8'; poly([[mx - 10, y + 44 - bob], [mx + 10, y + 44 - bob], [mx, y + 64 - bob]], '#d8dee8');
    ctx.fillStyle = '#111'; ctx.fillRect(mx - 44, y + 100 - bob, 88, 8); ctx.fillStyle = '#ffd23f'; ctx.fillRect(mx - 6, y + 100 - bob, 12, 8);
    starShape(mx - 24, y + 66 - bob, 7, 3.5, 5, 0, '#ffd23f');
    ctx.fillStyle = '#fff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('SECURITY', mx + 18, y + 72 - bob);
    // arms: one holds the whistle up when he blows it
    var blow = B.t % (rage ? 72 : 110) < 16 && (Math.floor(B.t / (rage ? 72 : 110)) % 3) === 0;
    line(mx - 44, y + 56 - bob, mx - 58, y + (B.slam > 0 ? 40 : 96) - bob, '#2a3a66', 14); circle(mx - 58, y + (B.slam > 0 ? 40 : 96) - bob, 8, '#e8b88a');
    line(mx + 44, y + 56 - bob, mx + 56, y + (blow ? 30 : 96) - bob, '#2a3a66', 14); circle(mx + 56, y + (blow ? 30 : 96) - bob, 8, '#e8b88a');
    // head
    circle(mx, y + 26 - bob, 26, '#e8b88a');
    ctx.fillStyle = '#1f2a44'; ctx.beginPath(); ctx.ellipse(mx, y + 6 - bob, 30, 10, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(mx - 30, y + 4 - bob, 60, 6);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(mx + 10 * fx, y + 10 - bob, 22, 5, 0, 0, Math.PI); ctx.fill();
    starShape(mx, y - 2 - bob, 5, 2.5, 5, 0, '#ffd23f');
    // eyes: yellow, then glowing red when furious
    var eye = rage ? '#ff2a3a' : '#ffd23f';
    if (rage) { ctx.save(); ctx.globalAlpha = 0.35 + 0.2 * Math.sin(G.t * 0.3); circle(mx - 10 + 3 * fx, y + 22 - bob, 11, '#ff2a3a'); circle(mx + 10 + 3 * fx, y + 22 - bob, 11, '#ff2a3a'); ctx.restore(); }
    circle(mx - 10 + 3 * fx, y + 22 - bob, 5.5, '#1b1b2a'); circle(mx + 10 + 3 * fx, y + 22 - bob, 5.5, '#1b1b2a');
    circle(mx - 10 + 3 * fx, y + 22 - bob, 3.5, eye); circle(mx + 10 + 3 * fx, y + 22 - bob, 3.5, eye);
    line(mx - 18, y + (rage ? 12 : 14) - bob, mx - 4, y + 16 - bob, '#3a2a1a', 3); line(mx + 18, y + (rage ? 12 : 14) - bob, mx + 4, y + 16 - bob, '#3a2a1a', 3);
    // big moustache, and the whistle
    ctx.fillStyle = '#4a3020'; ctx.beginPath(); ctx.ellipse(mx - 8, y + 36 - bob, 10, 5, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(mx + 8, y + 36 - bob, 10, 5, -0.2, 0, Math.PI * 2); ctx.fill();
    if (blow) { ctx.fillStyle = '#c8d0da'; roundRect(mx + 4 * fx - 5, y + 38 - bob, 14, 6, 3); ctx.fill(); }
    if (B.stun > 0) { ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('STOPPED!', mx, y - 18); }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(100, 108, 200, 10);
    ctx.fillStyle = rage ? '#ff4a5a' : '#5a8aff'; ctx.fillRect(100, 108, 200 * Math.max(0, B.hp) / B.max, 10);
    ctx.fillStyle = '#1b1b2a'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(BOSS_NAMES[B.kind], 200, 104);
  }

  // at the end of the Aero Bridge: the plane to Muscat, door open
  function drawPlane() {
    if (!G.goalX || !LEVELS[G.n].boss) return;
    var x = G.goalX - G.cam, fy = 8 * T;
    if (x < -120 || x > VW + 400) return;
    ctx.fillStyle = '#f4f7fb'; roundRect(x - 30, fy - 150, 420, 150, 60); ctx.fill();
    ctx.fillStyle = '#3a6ae5'; ctx.fillRect(x - 30, fy - 52, 420, 8); ctx.fillStyle = '#e5303a'; ctx.fillRect(x - 30, fy - 42, 420, 4);
    for (var i = 0; i < 6; i++) { ctx.fillStyle = '#4a6a9a'; roundRect(x + 50 + i * 40, fy - 110, 16, 20, 7); ctx.fill(); }
    ctx.fillStyle = '#3a6ae5'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'left'; ctx.fillText('MUSCAT ✈', x + 70, fy - 66);
    // the open door
    ctx.fillStyle = G.barrier ? '#9aa3b0' : '#ffe8a0'; roundRect(x - 18, fy - 96, 38, 96, 10); ctx.fill();
    ctx.strokeStyle = '#7b8390'; ctx.lineWidth = 3; ctx.stroke();
    if (!G.barrier && G.t % 50 < 34) { ctx.fillStyle = '#1b1b2a'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('Board here!', x, fy - 104); }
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
  function drawPuffin(x, y, f, back, bob, hero, bow) {
    var cx = x + 12, cy = y + 15 + bob;
    circle(cx - 6, y + 27, 4, '#ff8a1f'); circle(cx + 6, y + 27, 4, '#ff8a1f'); // feet
    circle(cx, cy, 14, back);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(cx + 3 * f, cy + 2, 10, 11, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx + 4 * f, cy - 4, 2.6, '#1b1b2a'); circle(cx + 5 * f, cy - 5, 0.9, '#fff');
    poly([[cx + 9 * f, cy - 3], [cx + 19 * f, cy + 1], [cx + 9 * f, cy + 4]], '#ff8a1f');
    line(cx + 9 * f, cy + 1, cx + 15 * f, cy + 1, '#d1541a', 1.5);
    if (hero) starShape(cx + 2 * f, cy + 7, 4.5, 2, 5, 0, '#ffd23f');
    ctx.fillStyle = back; ctx.beginPath(); ctx.ellipse(cx - 9 * f, cy + 3, 5, 8, 0.4 * f, 0, Math.PI * 2); ctx.fill(); // wing
    if (back === '#cfe6f6') { ctx.strokeStyle = '#a6cce6'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke(); } // Snowy
    if (bow) { poly([[cx - 4, cy - 14], [cx - 11, cy - 18], [cx - 11, cy - 10]], '#ff4f9a'); poly([[cx - 4, cy - 14], [cx + 3, cy - 18], [cx + 3, cy - 10]], '#ff4f9a'); } // Rosy's bow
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
  function drawHedgehog(x, y, f, bob, body, spikes) {
    var cx = x + 12, cy = y + 16 + bob;
    for (var i = 0; i < 6; i++) { var a = Math.PI + 0.3 + i * 0.45; poly([[cx + Math.cos(a) * 8, cy + Math.sin(a) * 8], [cx + Math.cos(a + 0.2) * 17, cy + Math.sin(a + 0.2) * 17], [cx + Math.cos(a + 0.4) * 8, cy + Math.sin(a + 0.4) * 8]], spikes || '#6b4a2e'); }
    circle(cx, cy, 11, body || '#8a6440');
    ctx.fillStyle = '#e8cfa8'; ctx.beginPath(); ctx.ellipse(cx + 5 * f, cy + 2, 7, 8, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx + 6 * f, cy - 2, 1.8, '#111'); circle(cx + 12 * f, cy + 2, 2, '#3a2a1a');
    ctx.fillStyle = '#e5484d'; ctx.fillRect(cx - 9, cy + 6, 18, 4);
  }
  function drawFriend(id, x, y, f, bob) {
    var d = FRIENDS[id];
    if (d.kind === 'puffin') drawPuffin(x, y, f, d.color, bob, false, id === 'rosy');
    else if (d.kind === 'owl') drawOwl(x, y, f, bob);
    else if (d.kind === 'walrus') drawWalrus(x, y, f, bob);
    else drawHedgehog(x, y, f, bob);
  }
  // Hats & tools — Ananya's designs for each power
  function drawPower(p, x, y, f, atk) {
    var cx = x + 12, top = y + 2, cy = y + 15;
    switch (p.id) {
      case 'sword':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx - 18 * f, top - 10]], '#22b14c'); ctx.fillStyle = '#ffd700'; ctx.fillRect(cx - 12, top + 2, 24, 3);
        line(cx + 12 * f, cy, atk ? cx + 34 * f : cx + 18 * f, atk ? cy + 4 : cy - 16, '#dff2ff', 3.5); break;
      case 'hammer':
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(cx - 13, top + 1, 26, 5); ctx.fillStyle = '#e04040'; ctx.fillRect(cx - 13, top + 3, 26, 2);
        var hy = atk ? cy + 2 : cy - 18; line(cx + 8 * f, cy + 6, cx + 20 * f, hy, '#8a5a2a', 3.5);
        ctx.fillStyle = '#b07a40'; roundRect(cx + 20 * f - 9, hy - 7, 18, 13, 3); ctx.fill(); break;
      case 'cutter':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx + 2 * f, top - 14]], '#2a9a4a'); ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 12, top + 2, 24, 3);
        if (!atk) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx + 16 * f, cy, 7, -1.2, 1.2); ctx.arc(cx + 13 * f, cy, 5, 1.2, -1.2, true); ctx.fill(); } break;
      case 'bomb':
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
      case 'bat': // a baseball cap and a baseball bat (not the creature!)
        ctx.fillStyle = '#e5303a'; ctx.beginPath(); ctx.arc(cx, top + 5, 12, Math.PI, 0); ctx.fill(); ctx.fillRect(f > 0 ? cx + 4 : cx - 20, top + 3, 16, 3);
        ctx.save(); ctx.translate(cx + 12 * f, cy + 6); ctx.rotate(atk ? f * 1.4 : -f * 0.5); ctx.fillStyle = '#c8964a'; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-4, -26); ctx.lineTo(4, -26); ctx.lineTo(2, 0); ctx.fill(); ctx.restore(); break;
      case 'snow': // a woolly hat with a pom-pom
        ctx.fillStyle = '#4a9ae8'; ctx.beginPath(); ctx.arc(cx, top + 5, 12, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(cx - 12, top + 3, 24, 4); circle(cx, top - 8, 4.5, '#fff');
        if (!atk) circle(cx + 15 * f, cy + 4, 6, '#ffffff'); break;
      case 'bee': // antennae and a striped headband
        ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 12, top + 1, 24, 5); ctx.fillStyle = '#1b1b2a'; ctx.fillRect(cx - 6, top + 1, 4, 5); ctx.fillRect(cx + 2, top + 1, 4, 5);
        line(cx - 4, top + 1, cx - 9, top - 11, '#1b1b2a', 1.5); line(cx + 4, top + 1, cx + 9, top - 11, '#1b1b2a', 1.5); circle(cx - 9, top - 11, 2.2, '#1b1b2a'); circle(cx + 9, top - 11, 2.2, '#1b1b2a'); break;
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
      case 'esp':
        ctx.fillStyle = '#dcdcf0'; ctx.beginPath(); ctx.arc(cx, top + 6, 13, Math.PI, 0); ctx.fill();
        var oy = top - 8 + Math.sin(G.t * 0.15) * 3; circle(cx + 16 * f, oy, 5, '#c850ff'); circle(cx + 16 * f, oy, 2.2, '#fff'); break;
    }
  }

  function drawItems() {
    G.items.forEach(function (it) {
      if (it.taken) return;
      var x = it.x - G.cam, y = it.y;
      if (x < -50 || x > VW + 50) return;
      if (it.type === 'gem') { // a spinning gold coin
        var b = Math.sin(G.t * 0.08 + it.x) * 2, sw = Math.abs(Math.cos(G.t * 0.07 + it.x)) * 7 + 1;
        ctx.fillStyle = '#e0a800'; ctx.beginPath(); ctx.ellipse(x, y + b, sw, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(x, y + b, Math.max(0.5, sw - 2), 6, 0, 0, Math.PI * 2); ctx.fill();
      } else if (it.type === 'star') { // a golden boarding pass
        var bb = Math.sin(G.t * 0.06) * 3;
        ctx.save(); ctx.globalAlpha = 0.35; circle(x, y + bb, 18, '#ffd23f'); ctx.restore();
        ctx.save(); ctx.translate(x, y + bb); ctx.rotate(Math.sin(G.t * 0.05) * 0.15);
        ctx.fillStyle = '#ffcf33'; roundRect(-15, -9, 30, 18, 3); ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 1; ctx.stroke();
        ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(6, -9); ctx.lineTo(6, 9); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#8a5a00'; ctx.font = 'bold 6px system-ui'; ctx.textAlign = 'center'; ctx.fillText('MCT', -4, 2); ctx.fillText('✈', 10, 2);
        ctx.restore();
      } else if (it.type === 'flag') {
        line(x, y, x, y - 54, '#d8d8e0', 3);
        poly([[x, y - 54], [x + (it.on ? 24 : 18), y - 46], [x, y - 38]], it.on ? '#00e68a' : '#7a7f99');
      } else if (it.type === 'goal' && !LEVELS[G.n].boss) { // the way on: a glowing exit sign
        ctx.save(); ctx.globalAlpha = 0.3 + 0.15 * Math.sin(G.t * 0.08); circle(x, y - 46, 36, '#5fff8a'); ctx.restore();
        ctx.fillStyle = '#1f8a4a'; roundRect(x - 26, y - 70, 52, 30, 6); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText('➜', x, y - 48);
        line(x, y - 40, x, y, '#c8d0da', 3);
      }
    });
  }

  function drawHero() {
    var h = G.hero, x = h.x - G.cam, y = h.y;
    if (h.inv > 0 && Math.floor(h.inv / 5) % 2 && !G.won) return;
    if (boarded(h.x)) return;
    var bob = h.onGround && Math.abs(h.vx) > 0.5 ? Math.abs(Math.sin(G.t * 0.3)) * -2 : 0;
    var p = powerById(save.power);
    var hd = heroDef(save.hero);
    if (hd.kind === 'puffin') drawPuffin(x, y, h.f, hd.color, bob, true, hd.id === 'rosy');
    else drawFriend(hd.id, x, y, h.f, bob);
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

  function boarded(x) { return G.won && LEVELS[G.n].boss && x > G.goalX - 14; }
  function drawFollowers() {
    G.team.forEach(function (id, i) {
      var p = G.trail[G.trail.length - 1 - (i + 1) * GAP] || G.trail[0];
      if (!p || boarded(p.x)) return;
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
      else if (s.style === 'cutter') { ctx.save(); ctx.translate(x, s.y); ctx.rotate(G.t * 0.5); ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(0, 0, 10, -1.3, 1.3); ctx.arc(-4, 0, 7, 1.3, -1.3, true); ctx.fill(); ctx.restore(); }
      else if (s.style === 'snowball') { circle(x, s.y, s.r, '#ffffff'); circle(x - 3, s.y - 3, 3, '#dff2ff'); ctx.strokeStyle = '#b8d4ea'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); }
      else if (s.style === 'bee') { var wf = G.t % 6 < 3 ? 4 : 2; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(x - 1, s.y - 5, 3, wf, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(x, s.y, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#1b1b2a'; ctx.fillRect(x - 2, s.y - 4, 2, 8); ctx.fillRect(x + 2, s.y - 4, 2, 8); }
      else if (s.style === 'drop') { ctx.fillStyle = s.color; ctx.beginPath(); ctx.ellipse(x, s.y, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); }
      else circle(x, s.y, s.r, s.color);
    });
    G.eshots.forEach(function (s) {
      var x = s.x - G.cam;
      if (s.style === 'tray') { ctx.fillStyle = '#9aa3ad'; roundRect(x - 9, s.y - 4, 18, 8, 2); ctx.fill(); ctx.fillStyle = '#c8d0d8'; ctx.fillRect(x - 7, s.y - 3, 14, 3); }
      else if (s.style === 'bag') { ctx.fillStyle = '#2bb673'; roundRect(x - 7, s.y - 5, 14, 11, 3); ctx.fill(); line(x - 3, s.y - 5, x + 3, s.y - 5, '#1b1b2a', 2); }
      else if (s.style === 'stamp') { ctx.fillStyle = '#8a5a2a'; ctx.fillRect(x - 2, s.y - 9, 4, 8); ctx.fillStyle = '#e5303a'; roundRect(x - 7, s.y - 2, 14, 7, 2); ctx.fill(); }
      else if (s.style === 'cup') { poly([[x - 5, s.y - 6], [x + 5, s.y - 6], [x + 3, s.y + 6], [x - 3, s.y + 6]], '#ffffff'); ctx.fillStyle = '#e5303a'; ctx.fillRect(x - 4, s.y - 1, 8, 3); }
      else if (s.style === 'whistle') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, s.y, 9, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#3a6ae5'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, s.y, 5, 0, Math.PI * 2); ctx.stroke(); }
      else if (s.style === 'wave') { ctx.save(); ctx.globalAlpha = 0.85; poly([[x - 10, s.y + 10], [x, s.y - 16 - Math.sin(G.t * 0.5) * 3], [x + 10, s.y + 10]], '#2a3a66'); poly([[x - 5, s.y + 10], [x, s.y - 6], [x + 5, s.y + 10]], '#ffd23f'); ctx.restore(); }
      else if (s.style === 'slash') { ctx.strokeStyle = '#d8e8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x - (s.vx > 0 ? 8 : -8), s.y, 14, s.vx > 0 ? -1.1 : Math.PI - 1.1, s.vx > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke(); }
      else { circle(x, s.y, 8, '#e0400f'); circle(x, s.y, 4.5, '#ffd23f'); }
    });
    G.fx.forEach(function (p) { ctx.globalAlpha = Math.min(1, p.life / 20); ctx.fillStyle = p.color; ctx.fillRect(p.x - G.cam - 2, p.y - 2, 4, 4); });
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    var h = G.hero;
    ctx.fillStyle = 'rgba(14,16,40,.55)'; roundRect(4, 4, 126, 42, 10); ctx.fill(); roundRect(VW - 150, 4, 146, 26, 10); ctx.fill();
    for (var i = 0; i < maxHp(); i++) { ctx.fillStyle = i < h.hp ? '#ff5a6e' : 'rgba(255,255,255,.25)'; ctx.font = '18px system-ui'; ctx.textAlign = 'left'; ctx.fillText('♥', 10 + i * 18, 24); }
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left'; ctx.fillText(shortName(save.hero) + ' leads', 12, 40);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'right';
    ctx.fillText('🪙 ' + G.gems, VW - 72, 22);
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
    drawSky(); drawPlane(); drawTiles(); drawItems(); drawBoss();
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
  function resumeIfPlaying() { if (!document.getElementById('screen-muscat').classList.contains('active')) return; if (!G) levelSelect(); else if (!G.lost && !G.won) resume(); }
  function cyclePower(d) {
    var list = unlocked(), i = list.map(function (p) { return p.id; }).indexOf(save.power);
    save.power = list[(i + d + list.length) % list.length].id; persist(); updatePowerBtn();
    if (G) toast(powerById(save.power).name + ' power!');
  }
  function updatePowerBtn() { var p = powerById(save.power); document.getElementById('mt-power-btn').innerHTML = '✦ ' + (p.id === 'railroad' ? 'Railroad' : p.name) + ' ▾'; }

  function powerPicker() {
    var b = menu('<h2>Choose a power</h2>' + (G ? '<p style="text-align:center;color:var(--muted);margin-top:-6px">⭐ = double damage on this stage</p>' : '') + '<div class="au-powers">' + POWERS.map(function (p) {
      var ok = save.done >= p.unlock;
      var wk = G && LEVELS[G.n].weak.indexOf(p.id) >= 0;
      return '<button class="choice' + (save.power === p.id ? ' on' : '') + (wk ? ' mt-wk' : '') + '" data-p="' + p.id + '"' + (ok ? '' : ' disabled') + '>' + (wk ? '⭐ ' : '<span class="au-pdot" style="background:' + p.color + '"></span>') + p.name +
        '<small>' + kindLabel(p) + '</small></button>';
    }).join('') + '</div>', resumeIfPlaying);
    b.querySelectorAll('[data-p]').forEach(function (x) { x.onclick = b.pick(function () { save.power = x.dataset.p; persist(); updatePowerBtn(); if (G) toast(powerById(save.power).name + ' power!'); resumeIfPlaying(); }); });
  }
  function kindLabel(p) { if (p.homerun) return 'home-run swing'; return { melee: 'swing', bomb: 'throw bombs', spread: 'triple shot', area: 'zap all around', proj: 'shooter', ring: 'sound rings', beam: 'long beam', dash: 'horn charge', homing: 'seeking orb', gate: 'stops enemies', pull: 'magnet pull', rain: 'rain cloud', snowball: 'rolling snowball', swarm: 'bee swarm' }[p.kind]; }

  function levelSelect() {
    pause();
    var html = '<h2>Muscat Trip</h2><p style="text-align:center;color:var(--muted);margin-top:-6px">The Puffin &amp; Owl &amp; Walrus &amp; Hedgehog go to Muscat! Get the whole team through the airport and onto the plane.</p><div class="au-levels">';
    LEVELS.forEach(function (L, i) {
      var open = i <= save.done, st = save.stars[i] || 0;
      html += '<button class="au-lv' + (open ? '' : ' locked') + '" data-lv="' + i + '"' + (open ? '' : ' disabled') + '><b>' + (open ? THEME_EMOJI[L.theme] : '🔒') + '</b><span>' + L.name + '</span><i>' +
        [0, 1, 2].map(function (k) { return k < st ? '★' : '☆'; }).join('') + '</i></button>';
    });
    html += '</div><h3>The team</h3><p class="au-team">' + HEROES.map(function (hh) { return '<b>' + hh.name + '</b> ' + hh.perk; }).join(' · ') +
      '<br>Tap 👥 to choose who leads.' + (save.done >= LEVELS.length ? ' Made it to Muscat 🌴' : '') + '</p>' +
      '<div class="btn-row"><button class="btn alt" id="mt-howto">How to play</button></div>';
    var b = menu(html, function () { if (!G || G.won || G.lost) App.show('home'); else resume(); });
    b.querySelectorAll('[data-lv]').forEach(function (x) { x.onclick = b.pick(function () { storyCard(+x.dataset.lv); }); });
    b.querySelector('#mt-howto').onclick = b.pick(help);
  }
  // A short story card before each level.
  function storyCard(n) {
    var L = LEVELS[n], intro = n === 0 && !save.seenIntro;
    var html = (intro ? '<div class="big-emoji">🐧🦉🦭🦔</div><h2>Off to Muscat!</h2><p style="text-align:center">Blacky, Sunny, Frosty, Minty, Rosy, Pip, Plumy, Swimy, Hamsty, Toasty, Nightwing Nova, Snowy and King Boomba want to go on a trip to <b>Muscat</b>!</p>' +
        '<p style="text-align:center">But first they must get through the airport. Anyone can lead — and the leader is never without a copy ability.</p><h3 style="text-align:center">' + THEME_EMOJI[L.theme] + ' ' + L.name + '</h3>'
      : '<div class="big-emoji">' + THEME_EMOJI[L.theme] + '</div><h2>' + L.name + '</h2>') +
      '<p style="text-align:center">' + L.story + '</p>' +
      '<p style="text-align:center;color:var(--muted)">Weak to: <b>' + L.weak.map(function (w) { return powerById(w).name; }).join(', ') + '</b></p>' +
      '<div class="btn-row"><button class="btn" id="mt-go">Let\'s go! &#x203A;</button></div>';
    var b = menu(html, levelSelect);
    b.querySelector('#mt-go').onclick = b.pick(function () { if (intro) { save.seenIntro = true; persist(); } startLevel(n); resume(); });
  }
  function help() {
    menu('<h2>How to play</h2><p><b>◀ ▶</b> to walk, <b>Jump</b> to jump — tap it again in the air for a <b>double jump</b>!</p>' +
      '<p><b>✦ Power</b> uses your copy ability. Tap <b>⟳</b> to go to the next one, or tap the ability name at the top to pick from the list of all 26. Each level\'s enemies are <b>weak</b> to some abilities (marked ⭐) — those do double damage!</p>' +
      '<p><b>👥</b> chooses who leads. Everyone has a perk: Sunny jumps higher, Nightwing Nova can triple jump, Plumy glides, Pip\'s spikes hurt enemies, King Boomba\'s stomps are extra strong, and more.</p>' +
      '<p><b>Snow</b> rolls a snowball that freezes. <b>Bee</b> sends bees that chase enemies. <b>Bat</b> is a baseball bat — home run! <b>Railroad Crossing</b> makes every enemy stop and wait.</p>' +
      '<p>Watch out for traffic cones, slippery wet floors and conveyor belts. Grab the coins and the 3 <b>golden boarding passes</b> in each level.</p>' +
      '<p>On the <b>Aero Bridge</b>, jump over the security guard\'s stomp waves and dodge his whistle — when his eyes glow red he\'s furious and gets faster! Beat him and the crew can board the plane.</p>', resumeIfPlaying);
  }
  function pauseMenu() {
    pause();
    var b = menu('<h2>Paused</h2><div class="btn-row" style="flex-direction:column;align-items:stretch">' +
      '<button class="btn" id="mt-res">Keep playing</button><button class="btn alt" id="mt-rst">Restart level</button><button class="btn alt" id="mt-lvl">Levels</button>' +
      '<button class="btn alt" id="mt-snd">Sound: ' + (save.mute ? 'off' : 'on') + '</button><button class="btn alt" id="mt-hlp">How to play</button></div>', resumeIfPlaying);
    b.querySelector('#mt-res').onclick = b.pick(resumeIfPlaying);
    b.querySelector('#mt-rst').onclick = b.pick(function () { startLevel(G.n); resume(); });
    b.querySelector('#mt-lvl').onclick = b.pick(levelSelect);
    b.querySelector('#mt-snd').onclick = function () { save.mute = !save.mute; persist(); this.textContent = 'Sound: ' + (save.mute ? 'off' : 'on'); };
    b.querySelector('#mt-hlp').onclick = b.pick(help);
  }

  // ---------------- controls ----------------
  function press(k, down) {
    if (k === 'left' || k === 'right') input[k] = down;
    else if (k === 'jump') { if (down && !input.jump) input.jumpQ = true; input.jump = down; }
    else if (k === 'attack') { if (down && !input.attack) input.attackQ = true; input.attack = down; }
    else if (k === 'switch' && down) input.switchQ = true;
    else if (k === 'hero' && down) input.heroQ = true;
  }
  document.querySelectorAll('#screen-muscat [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} press(k, true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('on'); press(k, false); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', z: 'attack', x: 'attack', Enter: 'attack', s: 'switch', ArrowDown: 'switch', c: 'hero' };
  document.addEventListener('keydown', function (e) { if (!document.getElementById('screen-muscat').classList.contains('active')) return; var k = KEYMAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) press(k, true); } });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) press(k, false); });
  document.getElementById('mt-power-btn').onclick = function () { pause(); powerPicker(); };
  document.getElementById('mt-pause-btn').onclick = pauseMenu;
  document.getElementById('mt-hero-btn').onclick = function () { pause(); heroPicker(); };
  window.addEventListener('resize', function () { if (document.getElementById('screen-muscat').classList.contains('active')) resize(); });

  App.screens.muscat = {
    onShow: function () { resize(); updatePowerBtn(); updateHeroBtn(); if (!G || G.won || G.lost) levelSelect(); else pauseMenu(); },
    onHide: function () { pause(); input.left = input.right = input.jump = input.attack = false; },
    homeSub: function () { return save.done >= LEVELS.length ? 'Made it to Muscat!' : ('Level ' + (save.done + 1) + ' · ' + LEVELS[save.done].name); }
  };
  App.muscat = { input: input, state: function () { return G; }, save: function () { return save; }, start: function (n) { startLevel(n); resume(); }, buildLevel: buildLevel, LEVELS: LEVELS, POWERS: POWERS };
})();
