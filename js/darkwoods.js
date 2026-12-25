/* Dark Woods — Ananya's sequel to Volcano World, on the same platformer engine.
   From her scripts dark_woods_worldv1.py, snow_biome.py and spider_web.py:
   the log bridge to Aurora snaps and Team Puffin Star falls into the Dark Woods. They clear three
   Star Doors (each with a guardian), push through the Snow Biome, then catch and ride spider webs
   across a canyon to Aurora, where their friends are waiting.
   New here: switch which puffin leads (each has a perk), Hammer and Cutter powers, Parasol floating,
   slippery ice, snowmen that throw snowballs, and web swinging. */
(function () {
  'use strict';
  var S = App.Store;
  var T = 40, ROWS = 10, VW = 400, VH = 400;
  var cv = document.getElementById('dw-canvas'), ctx = cv.getContext('2d');

  // ---------------- powers (Ananya's copy palette — all open, the team earned them in Volcano World) ----------------
  var POWERS = [
    { id: 'blade',   name: 'Blade',   kind: 'melee',  range: 50, dmg: 2, cd: 18, color: '#dff2ff' },
    { id: 'hammer',  name: 'Hammer',  kind: 'melee',  range: 52, dmg: 3, cd: 26, color: '#c8a070' },
    { id: 'cutter',  name: 'Cutter',  kind: 'boomerang', dmg: 2, cd: 30, color: '#ffd23f' },
    { id: 'boomer',  name: 'Boomer',  kind: 'bomb',   dmg: 3, cd: 40, color: '#2a2a35' },
    { id: 'frost',   name: 'Frost',   kind: 'spread', dmg: 1, cd: 20, color: '#96f0ff', freeze: true },
    { id: 'parasol', name: 'Parasol', kind: 'melee',  range: 46, dmg: 1, cd: 12, color: '#ff3c3c', shield: true },
    { id: 'cloud',   name: 'Cloud',   kind: 'rain',   dmg: 1, cd: 34, color: '#7cc8ff' },
    { id: 'railroad', name: 'Railroad Crossing', kind: 'gate', range: 56, dmg: 2, cd: 60, color: '#ff3b3b' },
    { id: 'ranger',  name: 'Ranger',  kind: 'proj',   dmg: 1, cd: 12, color: '#fff06a' },
    { id: 'spark',   name: 'Spark',   kind: 'area',   range: 58, dmg: 1, cd: 16, color: '#ffef3a' },
    { id: 'yoyo',    name: 'Yo-yo',   kind: 'melee',  range: 64, dmg: 1, cd: 14, color: '#ff4a4a' },
    { id: 'axe',     name: 'Axe',     kind: 'melee',  range: 54, dmg: 3, cd: 28, color: '#b4bec8' },
    { id: 'beetle',  name: 'Beetle',  kind: 'dash',   dmg: 2, cd: 30, color: '#2860c8' },
    { id: 'magnet',  name: 'Magnet',  kind: 'pull',   range: 96, dmg: 1, cd: 22, color: '#ff4040' },
    { id: 'leaf',    name: 'Leaf',    kind: 'spread', dmg: 1, cd: 16, color: '#43c943' },
    { id: 'bell',    name: 'Bell',    kind: 'ring',   dmg: 1, cd: 18, color: '#ffd700' },
    { id: 'staff',   name: 'Staff',   kind: 'melee',  range: 60, dmg: 2, cd: 20, color: '#d23c3c' },
    { id: 'beam',    name: 'Beam',    kind: 'beam',   range: 120, dmg: 1, cd: 22, color: '#ffff66' },
    { id: 'mirror',  name: 'Mirror',  kind: 'spread', dmg: 1, cd: 18, color: '#ffb4ff' },
    { id: 'spear',   name: 'Spear',   kind: 'melee',  range: 74, dmg: 2, cd: 22, color: '#c8dcff' },
    { id: 'bat',     name: 'Bat',     kind: 'ring',   dmg: 1, cd: 18, color: '#a050dc' },
    { id: 'psychic', name: 'Psychic', kind: 'homing', dmg: 2, cd: 36, color: '#c850ff' },
    { id: 'blaster', name: 'Blaster', kind: 'proj',   dmg: 2, cd: 22, color: '#00ffc8', fast: true },
    { id: 'plasma',  name: 'Plasma',  kind: 'area',   range: 78, dmg: 2, cd: 40, color: '#00ff96' }
  ];
  POWERS.forEach(function (p) { p.unlock = 0; });

  // ---------------- Team Puffin Star — tap 👥 to change who leads ----------------
  var HEROES = [
    { id: 'blacky', name: 'Blacky', color: '#1d2340', perk: 'powers recharge faster' },
    { id: 'sunny',  name: 'Sunny',  color: '#f2c200', perk: 'jumps higher' },
    { id: 'frosty', name: 'Frosty', color: '#7cc8e8', perk: 'never slips on ice' },
    { id: 'minty',  name: 'Minty',  color: '#5fcf9a', perk: 'heals a heart every 15 seconds' }
  ];
  var FRIENDS = {};
  HEROES.forEach(function (h) { FRIENDS[h.id] = { name: h.name, kind: 'puffin', color: h.color }; });
  function heroDef(id) { for (var i = 0; i < HEROES.length; i++) if (HEROES[i].id === id) return HEROES[i]; return HEROES[0]; }
  function followers() { return HEROES.map(function (h) { return h.id; }).filter(function (id) { return id !== save.hero; }); }

  // friends waiting in Aurora at the end (Ananya's lines)
  var AURORA_FRIENDS = [
    ['Captain Mossy', 'Ready for adventure! We heard a huge THUD from the Dark Woods — glad you all made it out!', 'turtle'],
    ['Rosy', 'I\'ve been cataloguing the rare plants of the Dark Woods and the volcanic minerals here!', 'rosy'],
    ['Pip', 'Team Puffin Star! You cleared all three Star Doors?! Let\'s celebrate with apple juice!', 'hedgehog'],
    ['Nightwing Nova', 'Surviving the fall and conquering the Dark Woods proves your true strength.', 'owl'],
    ['King Boomba', 'You survived the fall?! I could never do that — how?!', 'walrus'],
    ['Cherry', 'So glad you\'re safe!', 'frogR'],
    ['Leafy', 'Welcome to Aurora!', 'frogG']
  ];

  // ---------------- stages ----------------
  var LEVELS = [
    { name: 'Punch Arena', ch: 'Star Door 1', world: 'woods', door: 1, len: 7, enemies: ['walk', 'spiky'], boss: 'brawler',
      weak: ['hammer', 'beetle', 'axe', 'railroad'], reward: 'Star Piece 1 of 3',
      story: 'Inside the first Star Door, a giant stone block sits under glowing lanterns. A shadowy guardian steps forward!' },
    { name: 'Bamboo Dojo', ch: 'Star Door 2', world: 'woods', door: 2, len: 8, enemies: ['walk', 'spikes', 'bat'], boss: 'knight',
      weak: ['blade', 'cutter', 'spear', 'staff', 'mirror'], reward: 'Star Piece 2 of 3',
      story: 'Bamboo rustles in the dark breeze inside the second Star Door. A swift woodland swordsman draws his blade!' },
    { name: 'Star Slam Stadium', ch: 'Star Door 3', world: 'woods', door: 3, len: 9, enemies: ['walk', 'spikes', 'bat', 'spiky'], boss: 'oak',
      weak: ['bat', 'boomer', 'leaf', 'beam', 'bell', 'psychic'], reward: 'Star Piece 3 of 3',
      story: 'The final Star Door opens onto a moonlit clearing. The Gloomy Oak wakes up and steps up to the plate!' },
    { name: 'Frosty Slopes', ch: 'Snow Biome', world: 'snow', len: 10, enemies: ['walk', 'snowman', 'ice'],
      weak: ['spark', 'plasma', 'axe', 'boomer'], reward: 'a mug of Hot Cocoa',
      story: 'CRASH! Team Puffin Star tumbles out of the Dark Woods into the Snow Biome. Careful — the ice is slippery!' },
    { name: 'Blizzard Peak', ch: 'Snow Biome', world: 'snow', len: 12, enemies: ['walk', 'snowman', 'ice', 'bat', 'spikes'],
      weak: ['spark', 'plasma', 'blaster', 'hammer'], reward: 'a Snow Crystal',
      story: 'Snowflakes swirl as the team climbs Blizzard Peak. Snowmen are throwing snowballs!' },
    { name: 'Spider Web Canyon', ch: 'Spider Web', world: 'web', len: 6, enemies: ['bat'],
      weak: ['ranger', 'blaster', 'cutter'], reward: '',
      story: 'Spider, catch the web! Spider, ride the web! Swing across the canyon — Aurora is on the other side!' }
  ];
  var BOSS_NAMES = { brawler: 'SHADOW PUNCHER', knight: 'PHANTOM BLADE KNIGHT', oak: 'GLOOMY OAK' };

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
    goal: ['................', '................', '................', '................', '..........M.....', '.......=========', '................', '....==..........', '################', '################'],
    arena: ['.......................X', '.......................X', '............B..........X', '.......................X', '.......................X', '...====..........====..X', '.......................X', '.......................X', '########################', '########################'],
    // Snow Biome
    snowman: ['............', '............', '............', '............', '....ggg.....', '............', '............', '........n...', '############', '############'],
    snowman2: ['..............', '..............', '..............', '.....ggg......', '..............', '....=====.....', '..............', '.n.........n..', '##############', '##############'],
    ice: ['............', '............', '............', '............', '.....gg.....', '............', '............', '............', '##~~~~~~~~##', '############'],
    ice2: ['..............', '..............', '..............', '..............', '..............', '....gg..gg....', '..............', '...e..........', '#~~~~~~~~~~~~#', '##############'],
    // Spider Web Canyon: gaps too wide to jump, with webs (w) to catch
    chasm: ['............', '............', '......w.....', '............', '............', '............', '............', '............', '##........##', '##........##'],
    chasm2: ['................', '................', '.....w....w.....', '................', '................', '................', '................', '................', '##............##', '##............##'],
    rest: ['..........', '..........', '..........', '..........', '..........', '...gggg...', '..........', '..........', '##########', '##########'],
    restbat: ['..........', '..........', '..........', '....b.....', '..........', '...gggg...', '..........', '..........', '##########', '##########'],
    aurora: ['....................', '....................', '....................', '....................', '......M.............', '....................', '....................', '....................', '####################', '####################']
  };
  var POOLS = {
    woods: { walk: ['walker', 'walker2'], spikes: ['spikes', 'spikes2'], bat: ['bats'], spiky: ['spiky'], easy: ['flat', 'gap2', 'island', 'steps', 'bridge'] },
    snow: { walk: ['walker', 'walker2'], snowman: ['snowman', 'snowman2'], ice: ['ice', 'ice2'], bat: ['bats'], spikes: ['spikes', 'spikes2'], easy: ['flat', 'gap2', 'island', 'steps', 'ice'] }
  };

  function rng(seed) { return function () { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }; }

  function buildLevel(n) {
    var L = LEVELS[n], r = rng(2000 + n * 77), parts = ['start'];
    var pick = function (a) { return a[Math.floor(r() * a.length)]; };
    if (L.world === 'web') {
      parts = parts.concat(['chasm', 'rest', 'chasm2', 'restbat', 'checkpoint', 'chasm', 'rest', 'chasm2', 'restbat', 'chasm', 'aurora']);
    } else {
      var P = POOLS[L.world], mid = Math.floor(L.len / 2);
      for (var i = 0; i < L.len; i++) {
        if (i === mid) parts.push('checkpoint');
        var hazard = r() < 0.5 + n * 0.04;
        parts.push(hazard ? pick(P[pick(L.enemies)]) : pick(P.easy));
      }
      if (L.boss) { parts.push('checkpoint'); parts.push('arena'); }
      parts.push('goal');
    }
    var rows = []; for (var y = 0; y < ROWS; y++) rows.push('');
    parts.forEach(function (p) { for (var y = 0; y < ROWS; y++) rows[y] += BLOCKS[p][y]; });
    var grid = rows.map(function (s) { return s.split(''); });
    var W = grid[0].length, k, c;
    if (L.world === 'web') {
      // a big star hangs under three of the webs: catch it on the swing
      var webs = [];
      for (c = 0; c < W; c++) if (grid[2][c] === 'w') webs.push(c);
      [0, 2, 5].forEach(function (i) { if (webs[i] != null) grid[6][webs[i]] = 's'; });
      return grid;
    }
    // place 3 big stars on empty spots high up in different thirds of the level
    for (k = 0; k < 3; k++) {
      for (var tries = 0; tries < 60; tries++) {
        c = Math.floor(W * (k + 0.15 + r() * 0.7) / 3); var row = 3 + Math.floor(r() * 2);
        if (grid[row][c] === '.' && grid[row + 1][c] === '.' && (grid[8][c] === '#' || grid[6][c] === '=' || grid[5][c] === '=')) { grid[row][c] = 's'; break; }
      }
    }
    return grid;
  }

  // ---------------- state ----------------
  var save = S.get('darkwoods.save', { done: 0, stars: {}, power: 'blade', hero: 'blacky', mute: false, seenIntro: false });
  if (!save.hero) save.hero = 'blacky';
  var G = null; // current level state
  var input = { left: false, right: false, jump: false, attack: false, jumpQ: false, attackQ: false, switchQ: false, heroQ: false };
  var running = false, raf = 0, last = 0, acc = 0, frame = 0;

  function unlocked() { return POWERS; }
  function powerById(id) { for (var i = 0; i < POWERS.length; i++) if (POWERS[i].id === id) return POWERS[i]; return POWERS[0]; }
  function persist() { S.set('darkwoods.save', save); }
  function world() { return LEVELS[G.n].world; }

  function startLevel(n) {
    var grid = buildLevel(n), W = grid[0].length;
    G = { n: n, grid: grid, W: W, enemies: [], shots: [], eshots: [], fx: [], items: [], cages: [], hits: [], anchors: [],
      hero: { x: 60, y: 260, w: 24, h: 28, vx: 0, vy: 0, onGround: false, jumps: 0, f: 1, hp: 5, inv: 0, atk: 0, cool: 0, dash: 0, swing: null, web: null },
      respawn: { x: 60, y: 260 }, gems: 0, stars: 0, cam: 0, trail: [], barrier: true, boss: null, won: false, lost: false,
      team: followers(), freed: [], superT: 0, t: 0, toast: '', toastT: 0, cageIdx: 0, goalX: 0 };
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < W; x++) {
      var ch = grid[y][x], px = x * T, py = y * T;
      if (ch === 'g') G.items.push({ type: 'gem', x: px + 20, y: py + 20 });
      else if (ch === 's') G.items.push({ type: 'star', x: px + 20, y: py + 20 });
      else if (ch === 'k') G.items.push({ type: 'flag', x: px + 20, y: py + 40 });
      else if (ch === 'M') { G.items.push({ type: 'goal', x: px + 20, y: py + 40 }); G.goalX = px + 20; }
      else if (ch === 'w') G.anchors.push({ x: px + 20, y: py + 20 });
      else if (ch === 'e') G.enemies.push(enemy('walk', px + 8, py + 16));
      else if (ch === 'x') G.enemies.push(enemy('spiky', px + 8, py + 14));
      else if (ch === 'b') G.enemies.push(enemy('bat', px + 8, py + 8));
      else if (ch === 'n') G.enemies.push(enemy('snowman', px + 6, py + 6));
      else if (ch === 'B') G.boss = makeBoss(LEVELS[n].boss, px);
      if ('gskMcexbBwn'.indexOf(ch) >= 0) grid[y][x] = '.';
    }
    // the goal sits on a ledge: put the Aurora goal on the ground instead
    G.items.forEach(function (it) { if (it.type === 'goal' && LEVELS[n].world === 'web') it.y = 8 * T; });
    document.getElementById('dw-tag').textContent = LEVELS[n].door ? 'Door ' + LEVELS[n].door : LEVELS[n].world === 'snow' ? 'Snow' : 'Web';
    toast(LEVELS[n].name);
    setTimeout(function () { if (G && G.n === n && !G.won) toast('Weak to: ' + LEVELS[n].weak.map(function (w) { return w === 'railroad' ? 'Railroad' : powerById(w).name; }).join(', ')); }, 2200);
    if (LEVELS[n].world === 'web') setTimeout(function () { if (G && G.n === n && !G.won) toast('Jump in the air near a web to catch it!'); }, 4600);
    updatePowerBtn(); updateHeroBtn();
  }

  function makeBoss(kind, px) {
    var hp = { brawler: 30, knight: 34, oak: 40 }[kind];
    var B = { kind: kind, x: px - 40, y: 60, w: 90, h: 80, hp: hp, max: hp, t: 0, home: px - 40, flash: 0, dead: false, stun: 0 };
    if (kind === 'brawler') { B.w = 80; B.h = 80; B.y = 8 * T - 80; }
    if (kind === 'knight') { B.w = 56; B.h = 64; B.y = 140; }
    if (kind === 'oak') { B.w = 100; B.h = 150; B.home = px + 150; B.x = B.home; B.y = 8 * T - 150; }
    return B;
  }

  function enemy(type, x, y) {
    if (type === 'walk') return { type: type, x: x, y: y, w: 26, h: 24, vx: -0.8, vy: 0, hp: 2, flash: 0, frozen: 0 };
    if (type === 'spiky') return { type: type, x: x, y: y, w: 26, h: 26, vx: -0.6, vy: 0, hp: 3, flash: 0, frozen: 0 };
    if (type === 'snowman') return { type: type, x: x, y: y, w: 28, h: 34, vx: 0, vy: 0, hp: 3, flash: 0, frozen: 0, t: Math.floor(Math.random() * 100) };
    return { type: 'bat', x: x, y: y, w: 26, h: 18, vx: 0, vy: 0, hp: 1, flash: 0, frozen: 0, ox: x, oy: y, ph: Math.random() * 6 };
  }
  // ---------------- tiles & collision ----------------
  function tileAt(c, r) { if (r < 0 || r >= ROWS || c < 0 || c >= G.W) return '.'; return G.grid[r][c]; }
  function solidAt(px, py) {
    var c = Math.floor(px / T), r = Math.floor(py / T);
    if (c < 0 || c >= G.W) return true;
    if (r < 0 || r >= ROWS) return false;
    var t = G.grid[r][c];
    return t === '#' || t === '=' || t === '~' || (t === 'X' && G.barrier);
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
    if (p.kind === 'melee') h.swing = { t: 10, range: p.range, dmg: p.dmg, hit: [], shield: p.shield };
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
    toast(BOSS_NAMES[G.boss.kind] + ' is beaten!');
    setTimeout(function () { if (G && !G.won) toast('Run to the star to leave the Star Door!'); }, 2400);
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
      var b = menu('<div class="big-emoji">' + WORLD_EMOJI[world()] + '</div><h2>Oh no, ' + heroDef(save.hero).name + '!</h2><p style="text-align:center">' + { woods: 'The Dark Woods proved too strong this time.', snow: 'Brrr! The Snow Biome was too chilly this time.', web: 'The webs were too wobbly this time.' }[world()] + ' Try again — your friends are waiting in Aurora!</p>' +
        '<div class="btn-row"><button class="btn" id="dw-retry">Try again</button><button class="btn alt" id="dw-levels">Levels</button></div>', levelSelect);
      b.querySelector('#dw-retry').onclick = b.pick(function () { startLevel(G.n); resume(); });
      b.querySelector('#dw-levels').onclick = b.pick(levelSelect);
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
      var last = n === LEVELS.length - 1, L = LEVELS[n];
      var html = '<div class="big-emoji">' + (last ? '🌌' : WORLD_EMOJI[L.world]) + '</div><h2>' + (last ? 'Welcome to Aurora, Team Puffin Star!' : L.door ? 'Star Door ' + L.door + ' cleared!' : 'Stage complete!') + '</h2>' +
        (L.reward ? '<p style="text-align:center">You found ' + (L.door ? 'a ' : '') + '<b>' + L.reward + '</b>! ✨</p>' : '') +
        (n === 2 ? '<p style="text-align:center">The three Star Pieces join together and launch the team out of the Dark Woods… straight towards the Snow Biome!</p>' : '') +
        (last ? '<p style="text-align:center">Colourful lights dance across the sky as your friends rush over to greet you:</p>' +
          '<div class="vw-greet">' + AURORA_FRIENDS.map(function (a) { return '<p><b>' + a[0] + ':</b> “' + a[1] + '”</p>'; }).join('') + '</div>' : '') +
        '<div class="au-stars">' + [0, 1, 2].map(function (i) { return '<span class="' + (i < G.stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
        '<p style="text-align:center">💎 ' + G.gems + ' crystals</p>' +
        (newPowers.length ? '<p style="text-align:center">New powers: <b>' + newPowers.map(function (p) { return p.name; }).join(', ') + '</b> ✨</p>' : '') +
        (last ? '<p style="text-align:center;font-weight:800">Congratulations! You conquered Volcano World and the Dark Woods! 🏆</p>' : '') +
        '<div class="btn-row">' + (!last ? '<button class="btn" id="dw-next">Next stage &#x203A;</button>' : '') + '<button class="btn alt" id="dw-levels">Stages</button></div>';
      var b = menu(html, levelSelect);
      var nx = b.querySelector('#dw-next'); if (nx) nx.onclick = b.pick(function () { storyCard(n + 1); });
      b.querySelector('#dw-levels').onclick = b.pick(levelSelect);
    }, 1500);
  }

  function update() {
    var h = G.hero; G.t++;
    if (G.toastT > 0) G.toastT--;
    if (input.switchQ) { input.switchQ = false; cyclePower(1); }
    if (input.heroQ) { input.heroQ = false; switchHero(); }
    if (G.won) { if (G.n === LEVELS.length - 1) G.cam += (Math.min(G.W * T - VW, G.goalX - 100) - G.cam) * 0.05; h.vx *= 0.8; h.vy += 0.55; move(h, h.vx, h.vy); if (h.onGround && G.t % 30 === 0) h.vy = -6; updateFx(); return; }
    // movement
    var dir = (input.left ? -1 : 0) + (input.right ? 1 : 0);
    if (dir) h.f = dir;
    if (h.web) swing(dir);
    else {
      // slippery ice, unless Frosty is leading
      var under = tileAt(Math.floor((h.x + h.w / 2) / T), Math.floor((h.y + h.h + 2) / T)), slip = h.onGround && under === '~' && save.hero !== 'frosty';
      if (h.dash > 0) { h.dash--; h.vx = 9 * h.f; }
      else h.vx += (dir * (slip ? 4 : 3.3) - h.vx) * (slip ? 0.035 : h.onGround ? 0.3 : 0.18);
      if (input.jumpQ) {
        input.jumpQ = false;
        var anc = !h.onGround && world() === 'web' ? nearestAnchor() : null;
        if (anc) catchWeb(anc);
        else if (h.onGround || h.jumps < 2) {
          var hi = save.hero === 'sunny' ? 1.14 : 1;
          h.vy = (h.onGround ? -10.8 : -9.8) * hi; h.jumps = h.onGround ? 1 : 2; SFX.jump(); if (!h.onGround) burst(h.x + h.w / 2, h.y + h.h, '#e8f6ff', 5);
        }
      }
      if (!input.jump && h.vy < -4) h.vy += 0.6; // short hop when jump released early
      h.vy = Math.min(h.vy + 0.55, 12);
      // Parasol: hold jump while falling to float down gently
      if (save.power === 'parasol' && input.jump && h.vy > 1.8) h.vy = 1.8;
      move(h, h.vx, h.vy);
    }
    if (save.hero === 'minty' && G.t % 900 === 0 && h.hp < 5) { h.hp++; burst(h.x + h.w / 2, h.y, '#5fcf9a', 10); toast('Minty healed a heart!'); }
    if (h.onGround) h.jumps = 0;
    if (h.x > G.W * T - h.w) h.x = G.W * T - h.w;
    if (h.y > VH + 40) { h.web = null; fall(); }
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
      else if (e.type === 'snowman') {
        e.vy = Math.min(e.vy + 0.5, 10); move(e, 0, e.vy); e.t++;
        var dx = h.x - e.x;
        if (Math.abs(dx) < 300 && e.t % 120 === 0) { var sd = dx > 0 ? 1 : -1; G.eshots.push({ x: e.x + 14 + sd * 12, y: e.y + 6, vx: sd * Math.min(4.5, Math.abs(dx) / 34 + 1.2), vy: -5.5, grav: 0.22, life: 140, style: 'snow' }); }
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
    var stomp = function () { return overlap(h, B) && h.vy > 1 && h.y + h.h - B.y < 18; };
    if (B.stun > 0) { B.stun--; if (stomp()) { damage(B, 2, h.x); h.vy = -9; } return; }
    B.t++;
    var rage = B.hp < B.max / 2, cx = B.x + B.w / 2, live = G.enemies.filter(function (e) { return !e.dead; }).length;
    if (B.kind === 'brawler') {
      // walks back and forth, then slams the ground: a shockwave rolls both ways — jump over it!
      B.x = B.home + Math.sin(B.t * (rage ? 0.024 : 0.016)) * 200;
      B.punch = Math.max(0, (B.punch || 0) - 1);
      if (B.t % (rage ? 85 : 120) === 0) {
        B.punch = 18; SFX.boom();
        [-1, 1].forEach(function (d) { G.eshots.push({ x: cx + d * 40, y: 8 * T - 10, vx: d * (rage ? 4.4 : 3.6), vy: 0, life: 150, style: 'wave' }); });
      }
    } else if (B.kind === 'knight') {
      // swoops around the dojo and throws blade waves
      B.x = B.home + Math.sin(B.t * (rage ? 0.03 : 0.022)) * 250;
      B.y = 120 + Math.sin(B.t * 0.05) * 60;
      if (B.t % (rage ? 65 : 95) === 0) {
        var d = h.x > cx ? 1 : -1;
        G.eshots.push({ x: cx, y: h.y + h.h / 2, vx: d * 4.2, vy: 0, life: 140, style: 'slash' });
        if (rage) G.eshots.push({ x: cx, y: h.y + h.h / 2 - 34, vx: d * 4.2, vy: 0, life: 140, style: 'slash' });
      }
      if (B.t % 400 === 0 && live < 4) G.enemies.push(enemy('bat', cx, 120));
    } else {
      // the Gloomy Oak stands still, drops acorns and wakes up little mushrooms
      if (B.t % (rage ? 70 : 100) === 0) {
        for (var i = 0; i < (rage ? 4 : 3); i++) G.eshots.push({ x: h.x + h.w / 2 + (i - 1) * 60 + (Math.random() - 0.5) * 30, y: 10, vx: 0, vy: 1, grav: 0.12, life: 200, style: 'acorn' });
      }
      if (B.t % 360 === 0 && live < 5) G.enemies.push(enemy('walk', B.x - 10, 8 * T - 30));
    }
    if (overlap(h, B)) {
      if (stomp()) { damage(B, 2, h.x); h.vy = -9; }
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
  // ---------------- web swinging (spider_web.py) ----------------
  function nearestAnchor() {
    var h = G.hero, best = null, bd = 235;
    G.anchors.forEach(function (a) {
      var d = Math.hypot(a.x - (h.x + 12), a.y - (h.y + 4));
      if (d < bd && a.y < h.y) { bd = d; best = a; }
    });
    return best;
  }
  function catchWeb(a) {
    var h = G.hero, dx = h.x + 12 - a.x, dy = h.y + 4 - a.y;
    var len = Math.max(135, Math.min(170, Math.hypot(dx, dy))), ang = Math.atan2(dx, dy);
    // keep the speed we had: turn it into swinging speed along the web
    var av = (h.vx * Math.cos(ang) - h.vy * Math.sin(ang)) / len;
    h.web = { ax: a.x, ay: a.y, len: len, ang: ang, av: Math.max(-0.09, Math.min(0.09, av)) };
    h.jumps = 1; SFX.gem(); burst(a.x, a.y, '#ffffff', 6);
  }
  function swing(dir) {
    var h = G.hero, w = h.web;
    if (dir) w.av += dir * 0.0016;
    w.av += -(0.55 / w.len) * Math.sin(w.ang);
    w.av *= 0.996;
    w.ang += w.av;
    if (w.ang > 1.45) { w.ang = 1.45; w.av = Math.min(0, w.av); }
    if (w.ang < -1.45) { w.ang = -1.45; w.av = Math.max(0, w.av); }
    h.vx = Math.cos(w.ang) * w.av * w.len; h.vy = -Math.sin(w.ang) * w.av * w.len;
    h.x = w.ax + Math.sin(w.ang) * w.len - 12; h.y = w.ay + Math.cos(w.ang) * w.len - 4;
    if (h.vx > 0.3) h.f = 1; else if (h.vx < -0.3) h.f = -1;
    var release = input.jumpQ;
    input.jumpQ = false;
    if (solidAt(h.x + 12, h.y + h.h)) { release = true; h.y = Math.floor((h.y + h.h) / T) * T - h.h; h.vy = 0; }
    if (release) { h.web = null; h.vy = Math.min(h.vy, 0) - 4.5; h.jumps = 1; SFX.jump(); }
  }

  // ---------------- team ----------------
  function switchHero() {
    var ids = HEROES.map(function (x) { return x.id; }), i = ids.indexOf(save.hero);
    save.hero = ids[(i + 1) % ids.length]; persist(); updateHeroBtn();
    if (G) { G.team = followers(); var d = heroDef(save.hero); toast(d.name + ' leads — ' + d.perk + '!'); burst(G.hero.x + 12, G.hero.y + 10, d.color, 12); }
  }
  function updateHeroBtn() { var b = document.getElementById('dw-hero-btn'); if (b) b.style.setProperty('--hc', heroDef(save.hero).color); }

  // ---------------- drawing: the three worlds ----------------
  var WORLD_EMOJI = { woods: '🌲', snow: '❄️', web: '🕸️' };
  var STARS = []; (function () { var r = rng(7); for (var i = 0; i < 70; i++) STARS.push([r() * 1600, r() * 220, r() * 1.6 + 0.4]); })();
  var FLAKES = []; (function () { var r = rng(11); for (var i = 0; i < 60; i++) FLAKES.push([r() * VW, r() * VH, 1 + r() * 2.5, r() * 6]); })();

  function auroraBands(alpha, top) {
    [['80,255,190', top, 0], ['130,170,255', top + 24, 1], ['210,120,255', top + 48, 2]].forEach(function (band) {
      ctx.beginPath();
      for (var x = 0; x <= VW; x += 10) {
        var y = band[1] + Math.sin((x + G.cam * 0.2) * 0.015 + G.t * 0.02 + band[2]) * 18;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (x = VW; x >= 0; x -= 10) ctx.lineTo(x, band[1] + 40 + Math.sin((x + G.cam * 0.2) * 0.01 + band[2]) * 12);
      ctx.closePath();
      var gg = ctx.createLinearGradient(0, band[1] - 20, 0, band[1] + 50);
      gg.addColorStop(0, 'rgba(' + band[0] + ',0)'); gg.addColorStop(0.5, 'rgba(' + band[0] + ',' + alpha + ')'); gg.addColorStop(1, 'rgba(' + band[0] + ',0)');
      ctx.fillStyle = gg; ctx.fill();
    });
  }
  function skyGrad(a, b) { var g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
  function twinkle(col, maxY) {
    ctx.fillStyle = col;
    STARS.forEach(function (st) { var x = ((st[0] - G.cam * 0.1) % 1600 + 1600) % 1600; if (x < VW && st[1] < maxY) { ctx.globalAlpha = 0.3 + 0.3 * Math.sin(G.t * 0.05 + st[0]); ctx.fillRect(x, st[1], st[2], st[2]); } });
    ctx.globalAlpha = 1;
  }

  function drawSky() {
    var w = world(), L = LEVELS[G.n], k, x, off;
    if (w === 'woods') {
      skyGrad(L.door === 3 ? '#0d1030' : '#0a0f1c', L.door === 2 ? '#14261c' : '#1c1a2c');
      twinkle('#e8f0ff', 170);
      // the moon (big and bright over the Star Slam Stadium)
      var mr = L.door === 3 ? 34 : 20;
      ctx.save(); ctx.globalAlpha = 0.25; circle(310, 70, mr + 14, '#fff6d0'); ctx.restore(); circle(310, 70, mr, '#fff6d0'); circle(310 - mr * 0.3, 70 - mr * 0.2, mr * 0.18, '#e8dfb8');
      // two rows of dark trees
      [[0.2, 'rgba(20,32,36,0.9)', 250, 150], [0.45, 'rgba(10,18,20,0.95)', 300, 110]].forEach(function (row, ri) {
        off = G.cam * row[0];
        for (k = -1; k < 8; k++) {
          x = ((k * row[3] - off) % (row[3] * 6) + row[3] * 6) % (row[3] * 6) - row[3];
          var top = row[2] - 60 - ((k * 37 + ri * 11) % 3) * 22;
          poly([[x, 340], [x + 28, top], [x + 56, 340]], row[1]);
          poly([[x + 6, top + 70], [x + 28, top + 10], [x + 50, top + 70]], row[1]);
        }
      });
      if (L.door === 1) { // glowing lanterns on strings
        off = G.cam * 0.6;
        for (k = 0; k < 5; k++) {
          x = ((k * 110 - off) % 550 + 550) % 550 - 60; var sway = Math.sin(G.t * 0.03 + k) * 4;
          line(x, 0, x + sway, 70 + (k % 2) * 20, '#5a4a3a', 1.5);
          ctx.save(); ctx.globalAlpha = 0.3; circle(x + sway, 80 + (k % 2) * 20, 18, '#ffb050'); ctx.restore();
          ctx.fillStyle = '#ff8a2a'; roundRect(x + sway - 8, 70 + (k % 2) * 20, 16, 20, 5); ctx.fill();
        }
      } else if (L.door === 2) { // bamboo
        off = G.cam * 0.7;
        for (k = 0; k < 9; k++) {
          x = ((k * 53 - off) % 477 + 477) % 477 - 40;
          ctx.fillStyle = k % 2 ? '#2f6b3a' : '#24552e'; ctx.fillRect(x, 0, 8, 330);
          for (var j = 0; j < 6; j++) { ctx.fillStyle = '#1a3e22'; ctx.fillRect(x - 1, 30 + j * 52, 10, 3); }
          ctx.fillStyle = '#3f8a48'; ctx.beginPath(); ctx.ellipse(x + 14, 60 + k * 23 % 120, 10, 3, -0.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      // fireflies
      for (k = 0; k < 14; k++) {
        x = ((k * 71 - G.cam * 0.5 + Math.sin(G.t * 0.02 + k) * 20) % VW + VW) % VW;
        var y = 150 + ((k * 53) % 180) + Math.sin(G.t * 0.03 + k * 2) * 10;
        ctx.globalAlpha = 0.4 + 0.4 * Math.sin(G.t * 0.1 + k); circle(x, y, 2, '#d8ff7a');
      }
      ctx.globalAlpha = 1;
      // dark misty pit below
      var mg = ctx.createLinearGradient(0, 330, 0, VH); mg.addColorStop(0, 'rgba(40,30,60,0)'); mg.addColorStop(1, 'rgba(70,50,110,0.9)');
      ctx.fillStyle = mg; ctx.fillRect(0, 330, VW, VH - 330);
    } else if (w === 'snow') {
      skyGrad(G.n === 4 ? '#8fb4d8' : '#afd7f5', '#e6f4ff');
      // mountains from snow_biome.py
      off = G.cam * 0.2;
      for (k = -1; k < 4; k++) {
        x = ((k * 300 - off) % 1200 + 1200) % 1200 - 300;
        poly([[x, 340], [x + 230, 110 + (k & 1) * 30], [x + 460, 340]], k & 1 ? 'rgb(200,230,250)' : 'rgb(220,240,255)');
        poly([[x + 190, 150 + (k & 1) * 30], [x + 230, 110 + (k & 1) * 30], [x + 270, 150 + (k & 1) * 30], [x + 245, 140 + (k & 1) * 30], [x + 230, 156 + (k & 1) * 30], [x + 212, 142 + (k & 1) * 30]], '#ffffff');
      }
      off = G.cam * 0.45;
      for (k = -1; k < 7; k++) { x = ((k * 90 - off) % 630 + 630) % 630 - 90; poly([[x, 330], [x + 22, 250], [x + 44, 330]], 'rgba(70,120,110,0.55)'); poly([[x + 8, 290], [x + 22, 250], [x + 36, 290]], 'rgba(255,255,255,0.6)'); }
      // crevasse below
      var cg = ctx.createLinearGradient(0, 330, 0, VH); cg.addColorStop(0, 'rgba(60,120,180,0)'); cg.addColorStop(1, 'rgba(40,90,150,0.9)');
      ctx.fillStyle = cg; ctx.fillRect(0, 330, VW, VH - 330);
    } else {
      skyGrad('#16122f', '#2a1e55');
      twinkle('#ffffff', 300);
      auroraBands(0.5, 70);
    }
  }
  function drawWeather() {
    if (world() !== 'snow') return;
    ctx.fillStyle = '#fff';
    var fast = G.n === 4 ? 1.8 : 1;
    FLAKES.forEach(function (fl) {
      var y = (fl[1] + G.t * fl[2] * 0.4 * fast) % VH, x = ((fl[0] + Math.sin(G.t * 0.02 + fl[3]) * 12 - G.cam * 0.3 - G.t * (fast - 1) * 0.6) % VW + VW) % VW;
      ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(x, y, fl[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawTiles() {
    var w = world(), c0 = Math.floor(G.cam / T), c1 = c0 + Math.ceil(VW / T) + 1;
    for (var r = 0; r < ROWS; r++) for (var c = c0; c <= c1; c++) {
      var t = tileAt(c, r), x = Math.round(c * T - G.cam), y = r * T, topOpen = '#~'.indexOf(tileAt(c, r - 1)) < 0;
      if (t === '#') {
        if (w === 'woods') {
          ctx.fillStyle = '#2b2233'; ctx.fillRect(x, y, T, T);
          if (topOpen) { ctx.fillStyle = '#3f7a3a'; ctx.fillRect(x, y, T, 8); ctx.fillStyle = '#5aa04f'; ctx.fillRect(x + (c % 4) * 8, y, 8, 3); ctx.fillStyle = '#2b5a2a'; ctx.fillRect(x, y + 8, T, 2); }
          else if ((c * 7 + r) % 4 === 0) { ctx.fillStyle = '#3a2e44'; ctx.fillRect(x + 10, y + 16, 7, 5); }
        } else if (w === 'snow') {
          ctx.fillStyle = '#bcd8ec'; ctx.fillRect(x, y, T, T);
          if (topOpen) { ctx.fillStyle = '#f4fbff'; ctx.fillRect(x, y, T, 12); ctx.beginPath(); ctx.arc(x + 10, y + 12, 6, 0, Math.PI); ctx.arc(x + 30, y + 12, 5, 0, Math.PI); ctx.fill(); }
          else if ((c * 5 + r) % 3 === 0) { ctx.fillStyle = '#a6c8e2'; ctx.fillRect(x + 12, y + 18, 6, 6); }
        } else {
          var aur = G.goalX && c * T > G.goalX - 240;
          ctx.fillStyle = aur ? 'rgb(95,185,175)' : 'rgb(70,55,110)'; ctx.fillRect(x, y, T, T);
          if (topOpen) { ctx.fillStyle = aur ? '#8ff0dc' : '#8a74c8'; ctx.fillRect(x, y, T, 6); }
        }
      } else if (t === '~') { // ice
        ctx.fillStyle = '#9fe0ff'; ctx.fillRect(x, y, T, T);
        ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x + 4, y + 4, 14, 3); ctx.fillRect(x + 22, y + 10, 10, 2);
        ctx.fillStyle = '#6cc4ec'; ctx.fillRect(x, y + T - 4, T, 4);
      } else if (t === '=') {
        if (w === 'snow') { ctx.fillStyle = '#cdeeff'; roundRect(x, y + 4, T, 22, 5); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x + 2, y + 4, T - 4, 5); }
        else if (w === 'web') { ctx.fillStyle = '#5a4a8a'; roundRect(x, y + 4, T, 22, 5); ctx.fill(); }
        else { ctx.fillStyle = '#6b4a2e'; roundRect(x, y + 4, T, 22, 4); ctx.fill(); ctx.fillStyle = '#8a6440'; ctx.fillRect(x + 2, y + 7, T - 4, 3); ctx.fillStyle = '#4a3220'; ctx.fillRect(x + 18, y + 6, 2, 18); }
      } else if (t === '^') {
        for (var k = 0; k < 3; k++) {
          if (w === 'snow') poly([[x + k * 13 + 1, y + T], [x + k * 13 + 7, y + 12], [x + k * 13 + 13, y + T]], k % 2 ? '#bfefff' : '#8fd8f8');
          else { poly([[x + k * 13 + 1, y + T], [x + k * 13 + 7, y + 14], [x + k * 13 + 13, y + T]], '#2a4a24'); poly([[x + k * 13 + 5, y + T], [x + k * 13 + 7, y + 22], [x + k * 13 + 9, y + T]], '#a8d040'); }
        }
      } else if (t === 'X' && G.barrier) {
        ctx.fillStyle = 'rgba(160,110,255,' + (0.45 + 0.2 * Math.sin(G.t * 0.1 + r)) + ')'; ctx.fillRect(x + 8, y, 24, T);
      }
    }
    // the webs to catch
    G.anchors.forEach(function (a) {
      var x = a.x - G.cam; if (x < -40 || x > VW + 40) return;
      line(x, 0, x, a.y, 'rgba(220,220,240,0.8)', 1.5);
      var near = !G.hero.onGround && !G.hero.web && nearestAnchor() === a;
      ctx.strokeStyle = near ? '#ffffff' : 'rgba(200,200,230,0.7)'; ctx.lineWidth = near ? 1.8 : 1;
      for (var i = 0; i < 8; i++) { var an = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x + Math.cos(an) * 18, a.y + Math.sin(an) * 18); ctx.stroke(); }
      [7, 12, 17].forEach(function (rr) { ctx.beginPath(); for (var j = 0; j <= 8; j++) { var aa = j * Math.PI / 4; if (j) ctx.lineTo(x + Math.cos(aa) * rr, a.y + Math.sin(aa) * rr); else ctx.moveTo(x + rr, a.y); } ctx.stroke(); });
      circle(x, a.y, near ? 5 : 3.5, '#ffffff');
      if (near && G.t % 40 < 26) { ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('jump!', x, a.y - 24); }
    });
  }

  function drawEnemy(e) {
    var x = e.x - G.cam, y = e.y, w = world();
    if (x < -60 || x > VW + 60 || e.dead) return;
    ctx.save();
    if (e.flash > 0 && e.flash % 2) ctx.globalAlpha = 0.4;
    var d = e.vx > 0 ? 2 : -2;
    if (e.type === 'snowman') {
      circle(x + 14, y + 25, 11, '#ffffff'); circle(x + 14, y + 10, 8, '#ffffff');
      ctx.strokeStyle = '#b8d4ea'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + 14, y + 25, 11, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 14, y + 10, 8, 0, Math.PI * 2); ctx.stroke();
      var look = G.hero.x > e.x ? 2 : -2;
      circle(x + 11 + look, y + 8, 1.6, '#1b1b2a'); circle(x + 17 + look, y + 8, 1.6, '#1b1b2a');
      poly([[x + 14 + look, y + 10], [x + 14 + look * 5, y + 12], [x + 14 + look, y + 13]], '#ff8a1f');
      ctx.fillStyle = '#3a5a9a'; ctx.fillRect(x + 7, y - 1, 14, 4); ctx.fillRect(x + 9, y - 8, 10, 8);
      circle(x + 14, y + 22, 1.6, '#1b1b2a'); circle(x + 14, y + 28, 1.6, '#1b1b2a');
      line(x + 4, y + 20, x - 4, y + 12 + (e.t % 120 > 100 ? -6 : 0), '#7a5030', 2); line(x + 24, y + 20, x + 32, y + 12, '#7a5030', 2);
    } else if (e.type === 'walk') {
      var sq = Math.sin(G.t * 0.2) * 1.5;
      if (w === 'snow') { // little snowball critter
        circle(x + 13, y + 14 - sq / 2, 12, '#f4fbff'); ctx.strokeStyle = '#b8d4ea'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + 13, y + 14 - sq / 2, 12, 0, Math.PI * 2); ctx.stroke();
        circle(x + 9 + d, y + 12, 2.2, '#2a4a8a'); circle(x + 17 + d, y + 12, 2.2, '#2a4a8a');
        circle(x + 6, y + 24, 3.5, '#9fc8e8'); circle(x + 20, y + 24, 3.5, '#9fc8e8');
      } else { // shadow mushroom
        ctx.fillStyle = '#e8dcc8'; ctx.fillRect(x + 7, y + 12, 12, 12);
        ctx.fillStyle = '#5a2a8a'; ctx.beginPath(); ctx.ellipse(x + 13, y + 11 - sq / 2, 15, 10, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(x - 2, y + 10 - sq / 2, 30, 3);
        circle(x + 7, y + 5 - sq / 2, 2.5, '#c8a8ff'); circle(x + 18, y + 3 - sq / 2, 2, '#c8a8ff');
        circle(x + 10 + d, y + 17, 2, '#2a0a3a'); circle(x + 16 + d, y + 17, 2, '#2a0a3a');
      }
    } else if (e.type === 'spiky') {
      var c1 = w === 'snow' ? '#8fd8f8' : '#1e3a1a', c2 = w === 'snow' ? '#dff6ff' : '#3a5a2a';
      for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 + G.t * 0.03; poly([[x + 13 + Math.cos(a - 0.3) * 10, y + 13 + Math.sin(a - 0.3) * 10], [x + 13 + Math.cos(a) * 18, y + 13 + Math.sin(a) * 18], [x + 13 + Math.cos(a + 0.3) * 10, y + 13 + Math.sin(a + 0.3) * 10]], c1); }
      circle(x + 13, y + 13, 11, c2);
      circle(x + 9, y + 11, 2.5, w === 'snow' ? '#2a4a8a' : '#ffd23f'); circle(x + 17, y + 11, 2.5, w === 'snow' ? '#2a4a8a' : '#ffd23f');
    } else {
      var fl = Math.sin(G.t * 0.4) * 8, wc = w === 'snow' ? '#7ab0d8' : w === 'web' ? '#8a5ac8' : '#3a2a5a', bc = w === 'snow' ? '#eaf6ff' : w === 'web' ? '#c8a0ff' : '#5a3a8a';
      poly([[x + 13, y + 9], [x - 4, y + 2 + fl], [x + 2, y + 14]], wc); poly([[x + 13, y + 9], [x + 30, y + 2 + fl], [x + 24, y + 14]], wc);
      circle(x + 13, y + 10, 8, bc); circle(x + 10, y + 9, 2, '#ffe680'); circle(x + 16, y + 9, 2, '#ffe680');
    }
    if (e.frozen > 0) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#bff3ff'; roundRect(x - 3, y - 3, e.w + 6, e.h + 6, 5); ctx.fill(); ctx.globalAlpha = 1; if (G.t % 30 < 15) { circle(x + e.w / 2 - 5, y - 8, 3, '#ff3b3b'); } else circle(x + e.w / 2 + 5, y - 8, 3, '#ff3b3b'); }
    ctx.restore();
  }

  function drawBoss() {
    var B = G.boss; if (!B || B.dead) return;
    var x = B.x - G.cam, y = B.y;
    if (x < -160 || x > VW + 160) return;
    ctx.save();
    if (B.flash > 0 && B.flash % 2) ctx.globalAlpha = 0.5;
    var rage = B.hp < B.max / 2, fx = (G.hero.x > B.x + B.w / 2) ? 1 : -1, mx = x + B.w / 2, eye = rage ? '#ff4060' : '#ffd23f';
    if (B.kind === 'brawler') { // a shadowy stone puncher with huge fists
      var bob = Math.abs(Math.sin(G.t * 0.1)) * 3, pz = B.punch > 0 ? 14 : 0;
      ctx.fillStyle = '#3a3050'; ctx.beginPath(); ctx.ellipse(mx, y + 46 - bob, 36, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4e4270'; ctx.beginPath(); ctx.ellipse(mx - 10, y + 32 - bob, 14, 10, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1428'; ctx.fillRect(mx - 26, y + 26 - bob, 52, 12);
      circle(mx - 10 + 3 * fx, y + 32 - bob, 4.5, eye); circle(mx + 10 + 3 * fx, y + 32 - bob, 4.5, eye);
      ctx.fillStyle = '#e04040'; ctx.fillRect(mx - 30, y + 14 - bob, 60, 6); line(mx + 30, y + 17 - bob, mx + 44, y + 10, '#e04040', 4);
      circle(mx - 42, y + 56 + pz, 15, '#5a4a80'); circle(mx + 42, y + 56 + pz, 15, '#5a4a80');
      circle(mx - 42, y + 52 + pz, 6, '#6e5e98'); circle(mx + 42, y + 52 + pz, 6, '#6e5e98');
      circle(mx - 16, y + 78, 9, '#2a2240'); circle(mx + 16, y + 78, 9, '#2a2240');
    } else if (B.kind === 'knight') { // a phantom swordsman with a cape
      var cp = Math.sin(G.t * 0.15) * 6;
      poly([[mx - 18, y + 14], [mx - 30 - cp, y + 62], [mx + 30 + cp, y + 62], [mx + 18, y + 14]], '#3a1a5a');
      circle(mx, y + 30, 20, '#2a2a48');
      ctx.fillStyle = '#c8cce0'; ctx.beginPath(); ctx.ellipse(mx + 2 * fx, y + 28, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a2e'; ctx.fillRect(mx - 12 + 2 * fx, y + 24, 24, 3); ctx.fillRect(mx - 1 + 2 * fx, y + 18, 3, 20);
      circle(mx - 6 + 2 * fx, y + 30, 2.6, eye); circle(mx + 7 + 2 * fx, y + 30, 2.6, eye);
      poly([[mx - 14, y + 12], [mx - 22, y - 4], [mx - 6, y + 10]], '#c8cce0'); poly([[mx + 14, y + 12], [mx + 22, y - 4], [mx + 6, y + 10]], '#c8cce0');
      var sw = G.t % 95 > 80 ? -0.8 : 0.4;
      ctx.save(); ctx.translate(mx + 22 * fx, y + 40); ctx.rotate(fx * sw); ctx.fillStyle = '#8a6a2a'; ctx.fillRect(-2, -6, 4, 10); ctx.fillStyle = '#e8f0ff'; ctx.fillRect(-2.5, -40, 5, 34); ctx.restore();
    } else { // the Gloomy Oak
      var sway = Math.sin(G.t * 0.03) * 4;
      ctx.fillStyle = '#3a2618'; ctx.fillRect(mx - 26, y + 50, 52, 100);
      line(mx - 26, y + 140, mx - 44, y + 150, '#3a2618', 8); line(mx + 26, y + 140, mx + 44, y + 150, '#3a2618', 8);
      circle(mx + sway, y + 36, 46, '#1e3a24'); circle(mx - 34 + sway, y + 50, 30, '#244a2c'); circle(mx + 34 + sway, y + 48, 30, '#244a2c'); circle(mx + sway, y + 6, 30, '#2a5232');
      for (var a = 0; a < 5; a++) circle(mx - 30 + a * 15 + sway, y + 20 + (a % 2) * 30, 4, '#a0662e');
      ctx.fillStyle = '#140c08'; ctx.beginPath(); ctx.ellipse(mx - 10, y + 80, 6, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(mx + 10, y + 80, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
      circle(mx - 10, y + 82, 2.5, eye); circle(mx + 10, y + 82, 2.5, eye);
      ctx.fillStyle = '#140c08'; ctx.beginPath(); ctx.ellipse(mx, y + 108, 11, rage ? 12 : 7, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (B.stun > 0) { ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText('STOPPED!', mx, y - 8); }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(100, 40, 200, 10);
    ctx.fillStyle = '#b07aff'; ctx.fillRect(100, 40, 200 * Math.max(0, B.hp) / B.max, 10);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(BOSS_NAMES[B.kind], 200, 36);
  }

  // Aurora: everyone waits next to the goal, and waves when the team arrives (spider_web.py)
  function drawGreeters() {
    if (G.n !== LEVELS.length - 1 || !G.goalX) return;
    var near = G.hero.x > G.goalX - 260;
    AURORA_FRIENDS.forEach(function (a, i) {
      var x = G.goalX + 30 + i * 34 - G.cam, y = 8 * T - 30;
      if (x < -40 || x > VW + 40) return;
      var bob = near ? -Math.abs(Math.sin(G.t * 0.2 + i)) * 8 : 0;
      drawGreeter(a[2], x, y, -1, bob);
      if (near) { var wv = Math.sin(G.t * 0.22 + i) * 6; line(x + 2, y + 14 + bob, x - 6, y + 2 + wv + bob, '#ffffff', 2); }
      ctx.fillStyle = '#fff'; ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText(a[0].split(' ')[a[0].indexOf('King') === 0 ? 1 : 0], x + 12, y + 44 + (i % 2) * 10);
    });
    if (near) {
      ctx.save(); ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(20,10,40,.6)'; roundRect(30, 98, 340, 26, 13); ctx.fill();
      ctx.fillStyle = '#82ffd2'; ctx.fillText('WELCOME TO AURORA, TEAM PUFFIN STAR!', 200, 116); ctx.restore();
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
  function drawFrog(x, y, f, bob, col) {
    var cx = x + 12, cy = y + 18 + bob;
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx, cy, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    circle(cx - 6, cy - 9, 5, col); circle(cx + 6, cy - 9, 5, col);
    circle(cx - 6, cy - 10, 3, '#fff'); circle(cx + 6, cy - 10, 3, '#fff'); circle(cx - 6 + f, cy - 10, 1.5, '#111'); circle(cx + 6 + f, cy - 10, 1.5, '#111');
    ctx.strokeStyle = '#1b1b2a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy - 1, 6, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.fillStyle = '#fff8d8'; ctx.beginPath(); ctx.ellipse(cx, cy + 4, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  }
  function drawHedgehog(x, y, f, bob, body, spikes) {
    var cx = x + 12, cy = y + 16 + bob;
    for (var i = 0; i < 6; i++) { var a = Math.PI + 0.3 + i * 0.45; poly([[cx + Math.cos(a) * 8, cy + Math.sin(a) * 8], [cx + Math.cos(a + 0.2) * 17, cy + Math.sin(a + 0.2) * 17], [cx + Math.cos(a + 0.4) * 8, cy + Math.sin(a + 0.4) * 8]], spikes || '#6b4a2e'); }
    circle(cx, cy, 11, body || '#8a6440');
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
  function drawGreeter(kind, x, y, f, bob) {
    if (kind === 'turtle') drawTurtle(x, y, f, bob);
    else if (kind === 'owl') drawOwl(x, y, f, bob);
    else if (kind === 'walrus') drawWalrus(x, y, f, bob);
    else if (kind === 'hedgehog') drawHedgehog(x, y, f, bob);
    else if (kind === 'rosy') { drawHedgehog(x, y, f, bob, '#f0a0c0', '#c4508a'); poly([[x + 6, y + 1 + bob], [x + 12, y + 6 + bob], [x + 6, y + 11 + bob]], '#ff4f9a'); poly([[x + 18, y + 1 + bob], [x + 12, y + 6 + bob], [x + 18, y + 11 + bob]], '#ff4f9a'); }
    else drawFrog(x, y, f, bob, kind === 'frogR' ? '#e8504a' : '#4fbf4a');
  }

  // Hats & tools — Ananya's designs for each power
  function drawPower(p, x, y, f, atk) {
    var cx = x + 12, top = y + 2, cy = y + 15;
    switch (p.id) {
      case 'blade':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx - 18 * f, top - 10]], '#22b14c'); ctx.fillStyle = '#ffd700'; ctx.fillRect(cx - 12, top + 2, 24, 3);
        line(cx + 12 * f, cy, atk ? cx + 34 * f : cx + 18 * f, atk ? cy + 4 : cy - 16, '#dff2ff', 3.5); break;
      case 'hammer':
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(cx - 13, top + 1, 26, 5); ctx.fillStyle = '#e04040'; ctx.fillRect(cx - 13, top + 3, 26, 2);
        var hy = atk ? cy + 2 : cy - 18; line(cx + 8 * f, cy + 6, cx + 20 * f, hy, '#8a5a2a', 3.5);
        ctx.fillStyle = '#b07a40'; roundRect(cx + 20 * f - 9, hy - 7, 18, 13, 3); ctx.fill(); break;
      case 'cutter':
        poly([[cx - 12, top + 4], [cx + 12, top + 4], [cx + 2 * f, top - 14]], '#2a9a4a'); ctx.fillStyle = '#ffd23f'; ctx.fillRect(cx - 12, top + 2, 24, 3);
        if (!atk) { ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(cx + 16 * f, cy, 7, -1.2, 1.2); ctx.arc(cx + 13 * f, cy, 5, 1.2, -1.2, true); ctx.fill(); } break;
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
    if (h.web) line(h.web.ax - G.cam, h.web.ay, x + 12, y + 6, '#ffffff', 2.5);
    drawPuffin(x, y, h.f, heroDef(save.hero).color, bob, true);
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
      else if (s.style === 'cutter') { ctx.save(); ctx.translate(x, s.y); ctx.rotate(G.t * 0.5); ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(0, 0, 10, -1.3, 1.3); ctx.arc(-4, 0, 7, 1.3, -1.3, true); ctx.fill(); ctx.restore(); }
      else if (s.style === 'drop') { ctx.fillStyle = s.color; ctx.beginPath(); ctx.ellipse(x, s.y, 2, 5, 0, 0, Math.PI * 2); ctx.fill(); }
      else circle(x, s.y, s.r, s.color);
    });
    G.eshots.forEach(function (s) {
      var x = s.x - G.cam;
      if (s.style === 'snow') { circle(x, s.y, 7, '#ffffff'); circle(x - 2, s.y - 2, 2.5, '#dff2ff'); }
      else if (s.style === 'acorn') { ctx.fillStyle = '#a0662e'; ctx.beginPath(); ctx.ellipse(x, s.y + 2, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#5a3a1a'; ctx.beginPath(); ctx.ellipse(x, s.y - 4, 7, 4, 0, 0, Math.PI * 2); ctx.fill(); }
      else if (s.style === 'wave') { ctx.save(); ctx.globalAlpha = 0.85; poly([[x - 10, s.y + 10], [x, s.y - 16 - Math.sin(G.t * 0.5) * 3], [x + 10, s.y + 10]], '#7d5ac9'); poly([[x - 5, s.y + 10], [x, s.y - 6], [x + 5, s.y + 10]], '#d8c8ff'); ctx.restore(); }
      else if (s.style === 'slash') { ctx.strokeStyle = '#d8e8ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x - (s.vx > 0 ? 8 : -8), s.y, 14, s.vx > 0 ? -1.1 : Math.PI - 1.1, s.vx > 0 ? 1.1 : Math.PI + 1.1); ctx.stroke(); }
      else { circle(x, s.y, 8, '#e0400f'); circle(x, s.y, 4.5, '#ffd23f'); }
    });
    G.fx.forEach(function (p) { ctx.globalAlpha = Math.min(1, p.life / 20); ctx.fillStyle = p.color; ctx.fillRect(p.x - G.cam - 2, p.y - 2, 4, 4); });
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    var h = G.hero;
    ctx.fillStyle = 'rgba(14,16,40,.35)'; roundRect(4, 4, 112, 42, 10); ctx.fill(); roundRect(VW - 150, 4, 146, 26, 10); ctx.fill();
    for (var i = 0; i < 5; i++) { ctx.fillStyle = i < h.hp ? '#ff5a6e' : 'rgba(255,255,255,.25)'; ctx.font = '18px system-ui'; ctx.textAlign = 'left'; ctx.fillText('♥', 10 + i * 18, 24); }
    ctx.fillStyle = heroDef(save.hero).color === '#1d2340' ? '#c8d0ff' : heroDef(save.hero).color; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left'; ctx.fillText(heroDef(save.hero).name + ' leads', 12, 40);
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
    drawSky(); drawTiles(); drawItems(); drawGreeters(); drawBoss();
    G.enemies.forEach(drawEnemy);
    drawFollowers(); drawHero(); drawShots(); drawWeather(); drawHud();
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
  function resumeIfPlaying() { if (!document.getElementById('screen-darkwoods').classList.contains('active')) return; if (!G) levelSelect(); else if (!G.lost && !G.won) resume(); }
  function cyclePower(d) {
    var list = unlocked(), i = list.map(function (p) { return p.id; }).indexOf(save.power);
    save.power = list[(i + d + list.length) % list.length].id; persist(); updatePowerBtn();
    if (G) toast(powerById(save.power).name + ' power!');
  }
  function updatePowerBtn() { var p = powerById(save.power); document.getElementById('dw-power-btn').innerHTML = '✦ ' + (p.id === 'railroad' ? 'Railroad' : p.name) + ' ▾'; }

  function powerPicker() {
    var b = menu('<h2>Choose a power</h2>' + (G ? '<p style="text-align:center;color:var(--muted);margin-top:-6px">⭐ = double damage on this stage</p>' : '') + '<div class="au-powers">' + POWERS.map(function (p) {
      var ok = save.done >= p.unlock;
      var wk = G && LEVELS[G.n].weak.indexOf(p.id) >= 0;
      return '<button class="choice' + (save.power === p.id ? ' on' : '') + (wk ? ' dw-wk' : '') + '" data-p="' + p.id + '"' + (ok ? '' : ' disabled') + '>' + (wk ? '⭐ ' : '<span class="au-pdot" style="background:' + p.color + '"></span>') + p.name +
        '<small>' + (ok ? kindLabel(p) : '🔒 finish stage ' + p.unlock) + '</small></button>';
    }).join('') + '</div>', resumeIfPlaying);
    b.querySelectorAll('[data-p]').forEach(function (x) { x.onclick = b.pick(function () { save.power = x.dataset.p; persist(); updatePowerBtn(); if (G) toast(powerById(save.power).name + ' power!'); resumeIfPlaying(); }); });
  }
  function kindLabel(p) { return { melee: 'swing', bomb: 'throw bombs', spread: 'triple shot', area: 'zap all around', proj: 'shooter', ring: 'sound rings', beam: 'long beam', dash: 'horn charge', homing: 'seeking orb', gate: 'stops enemies', pull: 'magnet pull', rain: 'rain cloud' }[p.kind]; }

  function levelSelect() {
    pause();
    var html = '<h2>Dark Woods</h2><p style="text-align:center;color:var(--muted);margin-top:-6px">CRACK… SNAP! The log bridge to Aurora broke and Team Puffin Star fell into the Dark Woods. Find the way to Aurora!</p>', ch = '';
    LEVELS.forEach(function (L, i) {
      if (L.ch.indexOf('Star Door') === 0 ? ch !== 'doors' : ch !== L.ch) {
        if (ch) html += '</div>';
        ch = L.ch.indexOf('Star Door') === 0 ? 'doors' : L.ch;
        html += '<h3>' + (ch === 'doors' ? '🌲 Three Star Doors' : WORLD_EMOJI[L.world] + ' ' + L.ch) + '</h3><div class="au-levels">';
      }
      var open = i <= save.done, st = save.stars[i] || 0;
      html += '<button class="au-lv' + (open ? '' : ' locked') + '" data-lv="' + i + '"' + (open ? '' : ' disabled') + '><b>' + (open ? (L.door ? '⭐' + L.door : i + 1) : '🔒') + '</b><span>' + L.name + '</span><i>' +
        [0, 1, 2].map(function (k) { return k < st ? '★' : '☆'; }).join('') + '</i></button>';
    });
    html += '</div><h3>Team Puffin Star</h3><p class="au-team">' + HEROES.map(function (hh) { return '<b>' + hh.name + '</b> ' + hh.perk; }).join(' · ') +
      '<br>Tap 👥 to change who leads.' + (save.done >= LEVELS.length ? ' Reached Aurora 🌌' : '') + '</p>' +
      '<div class="btn-row"><button class="btn alt" id="dw-howto">How to play</button></div>';
    var b = menu(html, function () { if (!G || G.won || G.lost) App.show('home'); else resume(); });
    b.querySelectorAll('[data-lv]').forEach(function (x) { x.onclick = b.pick(function () { storyCard(+x.dataset.lv); }); });
    b.querySelector('#dw-howto').onclick = b.pick(help);
  }
  // A short story card before each stage (the stories are from Ananya's scripts).
  function storyCard(n) {
    var L = LEVELS[n], intro = n === 0 && !save.seenIntro;
    var html = (intro ? '<div class="big-emoji">🪵💥</div><h2>CRACK… CREAK… SNAP!!</h2><p style="text-align:center">While crossing the giant log bridge on their way to Aurora, the log cracked and… <b>THUD!</b> Team Puffin Star landed deep in the mysterious Dark Woods.</p>' +
        '<p style="text-align:center">Looking around the shadowy trees, they spotted <b>three Star Doors</b>. Their friends are still waiting in Aurora — clear all three to escape!</p>'
      : '<div class="big-emoji">' + WORLD_EMOJI[L.world] + '</div><h2>' + (L.door ? '⭐ ' + L.ch + ': ' : '') + L.name + '</h2>') +
      (intro ? '<h3 style="text-align:center">⭐ ' + L.ch + ': ' + L.name + '</h3>' : '') +
      '<p style="text-align:center">' + L.story + '</p>' +
      '<p style="text-align:center;color:var(--muted)">Weak to: <b>' + L.weak.map(function (w) { return powerById(w).name; }).join(', ') + '</b></p>' +
      '<div class="btn-row"><button class="btn" id="dw-go">Let\'s go! &#x203A;</button></div>';
    var b = menu(html, levelSelect);
    b.querySelector('#dw-go').onclick = b.pick(function () { if (intro) { save.seenIntro = true; persist(); } startLevel(n); resume(); });
  }
  function help() {
    menu('<h2>How to play</h2><p><b>◀ ▶</b> to walk, <b>Jump</b> to jump — tap it again in the air for a <b>double jump</b>!</p>' +
      '<p><b>✦ Power</b> uses your power. Tap <b>⟳</b> (or the power name at the top) to switch. Every stage\'s enemies are <b>weak</b> to some powers (marked ⭐) — those do double damage!</p>' +
      '<p><b>👥</b> changes which puffin leads: <b>Blacky</b>\'s powers recharge faster, <b>Sunny</b> jumps higher, <b>Frosty</b> never slips on ice, and <b>Minty</b> heals a heart every 15 seconds.</p>' +
      '<p><b>Parasol</b>: hold Jump while falling to float down. <b>Cutter</b> flies out and comes back. <b>Railroad Crossing</b> makes every enemy stop and wait.</p>' +
      '<p>Each <b>Star Door</b> has a guardian. Jump over the Shadow Puncher\'s shockwaves, dodge the Phantom Blade Knight\'s blade waves and the Gloomy Oak\'s acorns!</p>' +
      '<p>In the <b>Snow Biome</b> the ice is slippery and snowmen throw snowballs. In <b>Spider Web Canyon</b>, jump into the air near a web to <b>catch it</b>, hold ◀ ▶ to swing, and tap Jump to <b>let go</b>.</p>', resumeIfPlaying);
  }
  function pauseMenu() {
    pause();
    var b = menu('<h2>Paused</h2><div class="btn-row" style="flex-direction:column;align-items:stretch">' +
      '<button class="btn" id="dw-res">Keep playing</button><button class="btn alt" id="dw-rst">Restart level</button><button class="btn alt" id="dw-lvl">Levels</button>' +
      '<button class="btn alt" id="dw-snd">Sound: ' + (save.mute ? 'off' : 'on') + '</button><button class="btn alt" id="dw-hlp">How to play</button></div>', resumeIfPlaying);
    b.querySelector('#dw-res').onclick = b.pick(resumeIfPlaying);
    b.querySelector('#dw-rst').onclick = b.pick(function () { startLevel(G.n); resume(); });
    b.querySelector('#dw-lvl').onclick = b.pick(levelSelect);
    b.querySelector('#dw-snd').onclick = function () { save.mute = !save.mute; persist(); this.textContent = 'Sound: ' + (save.mute ? 'off' : 'on'); };
    b.querySelector('#dw-hlp').onclick = b.pick(help);
  }

  // ---------------- controls ----------------
  function press(k, down) {
    if (k === 'left' || k === 'right') input[k] = down;
    else if (k === 'jump') { if (down && !input.jump) input.jumpQ = true; input.jump = down; }
    else if (k === 'attack') { if (down && !input.attack) input.attackQ = true; input.attack = down; }
    else if (k === 'switch' && down) input.switchQ = true;
    else if (k === 'hero' && down) input.heroQ = true;
  }
  document.querySelectorAll('#screen-darkwoods [data-k]').forEach(function (b) {
    var k = b.dataset.k;
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er) {} press(k, true); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('on'); press(k, false); }); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });
  var KEYMAP = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', z: 'attack', x: 'attack', Enter: 'attack', s: 'switch', ArrowDown: 'switch', c: 'hero' };
  document.addEventListener('keydown', function (e) { if (!document.getElementById('screen-darkwoods').classList.contains('active')) return; var k = KEYMAP[e.key]; if (k) { e.preventDefault(); if (!e.repeat) press(k, true); } });
  document.addEventListener('keyup', function (e) { var k = KEYMAP[e.key]; if (k) press(k, false); });
  document.getElementById('dw-power-btn').onclick = function () { pause(); powerPicker(); };
  document.getElementById('dw-pause-btn').onclick = pauseMenu;
  document.getElementById('dw-hero-btn').onclick = function () { if (G && running) input.heroQ = true; else switchHero(); };
  window.addEventListener('resize', function () { if (document.getElementById('screen-darkwoods').classList.contains('active')) resize(); });

  App.screens.darkwoods = {
    onShow: function () { resize(); updatePowerBtn(); updateHeroBtn(); if (!G || G.won || G.lost) levelSelect(); else pauseMenu(); },
    onHide: function () { pause(); input.left = input.right = input.jump = input.attack = false; },
    homeSub: function () { return save.done >= LEVELS.length ? 'Reached Aurora!' : (LEVELS[save.done].ch + ' · ' + LEVELS[save.done].name); }
  };
  App.darkWoods = { input: input, state: function () { return G; }, save: function () { return save; }, start: function (n) { startLevel(n); resume(); }, buildLevel: buildLevel, LEVELS: LEVELS, POWERS: POWERS };
})();
