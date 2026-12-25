/* Quiz Duel: two players, same questions, on two phones on the same Wi-Fi.
   - Party: up to three phones play the same live quiz together (a game room, see net.js).
   - Live: both play at the same time, question by question, and see each other's answers.
   - Challenge: play a round now; next time the two phones meet on the Wi-Fi the challenge is sent,
     your friend plays the same questions whenever they like, and the results are compared when the
     phones meet again (or straight away if they are still connected). */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc, Q_TIME = 15, PER_ROUND = 10;
  var root = document.getElementById('duel-body'), tag = document.getElementById('duel-tag');
  root.innerHTML = '<div id="dq-net"></div><div id="dq-list"></div><div id="dq-play" style="display:none"></div>';
  var netEl = document.getElementById('dq-net'), listEl = document.getElementById('dq-list'), playEl = document.getElementById('dq-play');
  var peer = null, invite = null /* {out|in, id, round} */, play = null /* round being played */;

  // ---------------------------------------------------------------- questions
  // Every question is a "maker": { k: a key used to avoid repeats, make: function () -> {q, img, opts, a, k} }.
  // Wrong answers always come from the same kind of answer (other currencies, other baby animal names…).
  var D = window.DUEL_DATA, EP = window.DUEL_EPICS, BANK = window.DUEL_BANK;
  function sh(a) { return App.shuffle(a); }
  function norm(v) { return String(v).toLowerCase().replace(/^(a|an|the)\s+/, '').trim(); }
  function cap(s) { s = String(s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function an(w) { return (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w; }
  function uniq(a) { var seen = {}, o = []; a.forEach(function (v) { if (!seen[norm(v)]) { seen[norm(v)] = 1; o.push(v); } }); return o; }
  function wrongs(right, pool, bad, near) {
    var no = {}, out = [];
    no[norm(right)] = 1; (bad || []).forEach(function (b) { no[norm(b)] = 1; });
    function take(list) { sh(list || []).forEach(function (v) { if (out.length < 3 && !no[norm(v)]) { no[norm(v)] = 1; out.push(v); } }); }
    take(near); take(pool);
    return out;
  }
  function mcq(q, right, wr, img, k) {
    var opts = sh([right].concat(wr.slice(0, 3)));
    return { q: q, img: img || '', opts: opts, a: opts.indexOf(right), k: k };
  }
  function mk(q, right, wrongFn, img) {
    var k = q + '|' + right;
    return { k: k, make: function () { return mcq(q, right, wrongFn(), img, k); } };
  }
  function hand(list) { return (list || []).map(function (r) { return mk(r[0], r[1], function () { return r.slice(2); }); }); }
  /* A table of facts -> questions. ask(row) is the question, ans(row) the right answer; the wrong answers
     are other answers from the same table. opt(row) can give {bad: [also right, never offer], near: [offer first]}. */
  function table(rows, ask, ans, opt, extraPool) {
    var pool = uniq(rows.map(ans).concat(extraPool || []));
    return rows.map(function (r) {
      var o = opt ? opt(r) : {};
      return mk(ask(r), ans(r), function () { return wrongs(ans(r), pool, o.bad, o.near); }, o.img);
    });
  }
  function others(rows, keyIdx, valIdx, key) { // every value that goes with this key (e.g. all books by one author)
    return rows.filter(function (x) { return x[keyIdx] === key; }).map(function (x) { return x[valIdx]; });
  }

  // continents of countries (from the flag list), used to pick believable wrong countries
  var CONT = {}; window.FLAG_COUNTRIES.forEach(function (c) { CONT[c.n] = c.r; });
  function sameContinent(name) { var r = CONT[name]; return r ? window.FLAG_COUNTRIES.filter(function (c) { return c.r === r; }).map(function (c) { return c.n; }) : []; }

  function flags() {
    return window.FLAG_COUNTRIES.map(function (c) {
      return mk('Which country\'s flag is this?', c.n, function () { return wrongs(c.n, [], [], sameContinent(c.n)); }, c.c);
    });
  }
  function capitals() {
    var C = window.CAPITAL_COUNTRIES, out = [];
    C.forEach(function (c) {
      var near = C.filter(function (o) { return o.r === c.r && o.c !== c.c; });
      out.push(mk('What is the capital of ' + c.n + '?', c.cap, function () {
        return wrongs(c.cap, [], [], c.o.filter(function (x) { return x !== c.cap; }).slice(0, 1).concat(near.map(function (o) { return o.cap; })));
      }, c.c));
      out.push(mk(c.cap + ' is the capital city of which country?', c.n, function () { return wrongs(c.n, [], [], near.map(function (o) { return o.n; })); }));
    });
    return out;
  }
  var AMBIG = { 'Russia': 1, 'Turkey': 1, 'Kazakhstan': 1, 'Egypt': 1, 'Azerbaijan': 1, 'Georgia': 1, 'Armenia': 1, 'Cyprus': 1, 'Panama': 1 };
  var INDIA_RIVERS = { 'Ganga': 1, 'Sabarmati': 1, 'Hooghly': 1, 'Musi': 1, 'Gomti': 1 };
  var CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
  function geography() {
    return [].concat(
      table(window.FLAG_COUNTRIES.filter(function (c) { return !AMBIG[c.n] && CONTINENTS.indexOf(c.r) >= 0; }),
        function (c) { return 'Which continent is ' + c.n + ' in?'; }, function (c) { return c.r; }, function (c) { return { img: c.c }; }, CONTINENTS),
      table(D.currencies, function (r) { return 'What is the currency of ' + r[0] + ' called?'; }, function (r) { return r[1]; }),
      table(D.languages, function (r) { return 'What is the main language spoken in ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.landmarks, function (r) { return 'In which country is ' + r[0] + '?'; }, function (r) { return r[1]; }, function (r) { return { near: sameContinent(r[1]) }; }),
      table(D.riverCities, function (r) { return 'Which city does the ' + r[0] + ' river flow through?'; }, function (r) { return r[1]; },
        function (r) { return { near: INDIA_RIVERS[r[0]] ? D.indiaStates.map(function (x) { return x[1]; }).concat(['Varanasi', 'Ahmedabad', 'Delhi', 'Agra', 'Pune']) : null }; }),
      table(D.indiaStates, function (r) { return 'What is the capital of the Indian state of ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.indiaStates, function (r) { return r[1] + ' is the capital of which Indian state?'; }, function (r) { return r[0]; }),
      hand(D.geoHand));
  }
  function animals() {
    return [].concat(
      table(D.animalClass, function (r) { return 'What kind of animal is ' + an(r[0]) + '?'; }, function (r) { return r[1]; }),
      table(D.babies, function (r) { return 'What is a baby ' + r[0] + ' called?'; }, function (r) { return r[1]; }, function (r) { return { bad: r[2] }; }),
      table(D.groups, function (r) { return 'What is a group of ' + r[0] + ' called?'; }, function (r) { return 'A ' + r[1].toLowerCase(); },
        function (r) { return { bad: (r[2] || []).map(function (x) { return 'A ' + x.toLowerCase(); }) }; }),
      table(D.diet, function (r) { return 'What kind of eater is ' + an(r[0]) + '?'; }, function (r) { return r[1]; }),
      table(D.habitat, function (r) { return 'Where does the ' + r[0] + ' live in the wild?'; }, function (r) { return r[1]; }),
      hand(BANK.animals));
  }
  var ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
  function space() {
    var P = D.planets, out = [];
    P.forEach(function (p, i) {
      out.push(mk('Which planet is ' + ORD[i] + ' from the Sun?', p, function () { return wrongs(p, P, [], [P[i - 1], P[i + 1]].filter(Boolean)); }));
      out.push(mk('Counting from the Sun, which planet is ' + p + '?', ORD[i], function () { return wrongs(ORD[i], ORD, [], [ORD[i - 1], ORD[i + 1]].filter(Boolean)); }));
    });
    return out.concat(
      table(D.moons, function (r) { return 'Which planet does the moon ' + r[0] + ' go around?'; }, function (r) { return r[1]; }, null, P),
      hand(D.spaceHand), hand(BANK.space));
  }
  function science() {
    var E = D.elements;
    return [].concat(
      table(E, function (r) { return 'What is the chemical symbol for ' + r[0] + '?'; }, function (r) { return r[1]; },
        function (r) { return { near: E.filter(function (o) { return o[1][0] === r[1][0] || o[1][0] === r[0][0]; }).map(function (o) { return o[1]; }) }; }),
      table(E, function (r) { return 'Which element has the symbol ' + r[1] + '?'; }, function (r) { return r[0]; },
        function (r) { return { near: E.filter(function (o) { return o[0][0] === r[0][0] || o[1][0] === r[1][0]; }).map(function (o) { return o[0]; }) }; }),
      table(D.units, function (r) { return 'Which unit is used to measure ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.units, function (r) { return 'What does the unit called the ' + r[1].toLowerCase() + ' measure?'; }, function (r) { return cap(r[0]); }),
      table(D.instruments, function (r) { return 'What does ' + an(r[0]) + ' measure or show?'; }, function (r) { return r[1]; }),
      table(D.instruments, function (r) { return 'Which instrument is used for: ' + r[1].toLowerCase() + '?'; }, function (r) { return cap(r[0]); }),
      table(D.inventors, function (r) { return 'Who is famous for ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.inventors, function (r) { return 'What is ' + r[1] + ' famous for?'; }, function (r) { return cap(r[0]); }),
      hand(D.scienceHand), hand(BANK.science));
  }
  function body() {
    return [].concat(
      table(D.organs, function (r) { return 'What is the main job of the ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.organs, function (r) { return 'Which part of the body does this job: ' + r[1].toLowerCase() + '?'; }, function (r) { return cap(r[0]); }),
      table(D.bones, function (r) { return 'Where in the body is the ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.bones, function (r) { return 'Which bone or bones are in the ' + r[1].toLowerCase() + '?'; }, function (r) { return cap(r[0]); }),
      hand(D.bodyHand), hand(BANK.body));
  }
  function sports() {
    var now = new Date().getFullYear();
    return [].concat(
      table(D.teamSize, function (r) { return 'How many players does a ' + r[0] + ' team have playing at one time?'; }, function (r) { return r[1]; }, null, ['8', '10', '12']),
      table(D.sportTerms, function (r) { return 'In which sport would you find ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(D.athletes, function (r) { return 'Which sport is ' + r[0] + ' famous for?'; }, function (r) { return r[1]; }),
      table(D.olympics, function (r) { return 'Which city ' + (parseInt(r[0], 10) > now ? 'will host' : 'hosted') + ' the Summer Olympics in ' + r[0] + '?'; },
        function (r) { return r[1]; }, null, ['Moscow', 'Seoul', 'Barcelona', 'Atlanta', 'Montreal']),
      table(D.worldCup, function (r) { return 'Which country won the FIFA World Cup in ' + r[0] + '?'; }, function (r) { return r[1]; }, null,
        ['Netherlands', 'England', 'Portugal', 'Croatia', 'Uruguay', 'Belgium']),
      hand(D.sportsHand), hand(BANK.sports));
  }
  function gk() {
    var A = D.authors;
    return [].concat(
      table(A, function (r) { return 'Who wrote ' + r[0] + '?'; }, function (r) { return r[1]; }),
      table(A, function (r) { return 'Which of these did ' + r[1] + ' write?'; }, function (r) { return r[0]; }, function (r) { return { bad: others(A, 1, 0, r[1]) }; }),
      table(D.art, function (r) { return 'Who painted ' + r[0] + '?'; }, function (r) { return r[1]; }),
      hand(D.gkHand), hand(BANK.gk));
  }
  function english() {
    var O = D.opposites, Y = D.synonyms;
    return [].concat(
      table(O, function (r) { return 'What is the opposite of "' + r[0] + '"?'; }, function (r) { return r[1]; }, function (r) { return { near: [r[2]] }; }),
      table(Y, function (r) { return 'Which word means the same as "' + r[0] + '"?'; }, function (r) { return r[1]; }, function (r) { return { near: [r[2]] }; }),
      D.plurals.map(function (r) { return mk('What is the plural of "' + r[0] + '"?', r[1], function () { return r.slice(2); }); }),
      D.spelling.map(function (r) { return mk('Which word is spelled correctly?', r[0], function () { return r.slice(1); }); }),
      D.homophones.map(function (r) { return mk('Fill the gap: ' + r[0], r[1], function () { return r.slice(2); }); }));
  }
  function maths() {
    var out = [], R = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
    function near(ans, steps) {
      var w = [];
      sh(steps).forEach(function (d) { var v = ans + d; if (v >= 0 && v !== ans && w.indexOf(String(v)) < 0 && w.length < 3) w.push(String(v)); });
      return w;
    }
    function num(q, ans, steps) { out.push(mk(q, String(ans), function () { return near(ans, steps); })); }
    for (var a = 2; a <= 12; a++) for (var b = 2; b <= 12; b++) {
      num(a + ' × ' + b + ' = ?', a * b, [a, -a, b, -b, 1, -1, 2, 10]);
      if (b >= a) num((a * b) + ' ÷ ' + a + ' = ?', b, [1, -1, 2, -2, 3]);
    }
    for (var i = 0; i < 60; i++) {
      var x = R(12, 89), y = R(11, 89); num(x + ' + ' + y + ' = ?', x + y, [1, -1, 10, -10, 2, 9, -9, 11]);
      var p = R(40, 99), q = R(11, p - 5); num(p + ' − ' + q + ' = ?', p - q, [1, -1, 10, -10, 2, -2, 9]);
    }
    for (var n = 2; n <= 15; n++) { num('What is ' + n + ' squared (' + n + ' × ' + n + ')?', n * n, [n, -n, 1, -1, 2 * n]); num('What is the square root of ' + (n * n) + '?', n, [1, -1, 2, -2, n]); }
    [10, 20, 25, 50].forEach(function (pc) { [40, 60, 80, 120, 200, 300, 400, 500].forEach(function (v) { num('What is ' + pc + '% of ' + v + '?', v * pc / 100, [v / 10, -v / 10, 5, -5, v * pc / 200]); }); });
    [[2, 'half'], [3, 'a third'], [4, 'a quarter']].forEach(function (f) { [12, 24, 36, 48, 60, 72, 84, 96].forEach(function (v) { num('What is ' + f[1] + ' of ' + v + '?', v / f[0], [1, -1, 2, -2, v / f[0]]); }); });
    [['triangle', 3], ['square', 4], ['pentagon', 5], ['hexagon', 6], ['heptagon', 7], ['octagon', 8], ['nonagon', 9], ['decagon', 10]].forEach(function (s) {
      num('How many sides does a ' + s[0] + ' have?', s[1], [1, -1, 2, -2]); });
    [['a right angle', 90], ['a straight line', 180], ['a full turn', 360]].forEach(function (s) { num('How many degrees are in ' + s[0] + '?', s[1], [90, -90, 45, 180]); });
    num('What do the angles in a triangle add up to?', 180, [90, -90, 180]);
    num('What do the angles in a square add up to?', 360, [-180, 180, -90]);
    [[3, 'hours'], [2, 'hours'], [5, 'hours'], [4, 'hours']].forEach(function (t) { num('How many minutes are in ' + t[0] + ' ' + t[1] + '?', t[0] * 60, [60, -60, 30, -30, 100]); });
    [[2, 'days'], [3, 'days'], [7, 'days']].forEach(function (t) { num('How many hours are in ' + t[0] + ' ' + t[1] + '?', t[0] * 24, [24, -24, 12, -12]); });
    var ROM = [[4, 'IV'], [9, 'IX'], [14, 'XIV'], [19, 'XIX'], [40, 'XL'], [50, 'L'], [90, 'XC'], [100, 'C'], [500, 'D'], [1000, 'M'], [12, 'XII'], [27, 'XXVII']];
    ROM.forEach(function (r) { num('What number is the Roman numeral ' + r[1] + '?', r[0], [1, -1, 10, -10, 5, 6]); });
    var PR = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], NP = [4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 21, 22, 25, 27, 33, 35, 39, 49, 51];
    PR.forEach(function (pn) { out.push(mk('Which of these is a prime number?', String(pn), function () { return sh(NP).slice(0, 3).map(String); })); });
    [[1234, 'hundreds', '2'], [5678, 'tens', '7'], [9031, 'thousands', '9'], [4562, 'ones', '2'], [70815, 'ten thousands', '7'], [36492, 'hundreds', '4']].forEach(function (r) {
      out.push(mk('In ' + r[0] + ', which digit is in the ' + r[1] + ' place?', r[2], function () {
        return uniq(String(r[0]).split('').filter(function (d) { return d !== r[2]; })).slice(0, 3).concat(['0', '1', '5']).filter(function (d, i, a) { return a.indexOf(d) === i && d !== r[2]; }).slice(0, 3); }));
    });
    [[47, 50], [63, 60], [85, 90], [124, 120], [355, 360], [999, 1000]].forEach(function (r) { num('What is ' + r[0] + ' rounded to the nearest ten?', r[1], [10, -10, 20, -20, 5]); });
    return out;
  }

  var CATS = [
    { id: 'flags', name: 'Flags', icon: '&#x1F6A9;', make: flags },
    { id: 'capitals', name: 'Capitals', icon: '&#x1F3DB;&#xFE0F;', make: capitals },
    { id: 'geo', name: 'Geography', icon: '&#x1F30D;', make: geography },
    { id: 'animals', name: 'Animals', icon: '&#x1F42F;', make: animals },
    { id: 'space', name: 'Space', icon: '&#x1F680;', make: space },
    { id: 'science', name: 'Science', icon: '&#x1F9EA;', make: science },
    { id: 'body', name: 'Human Body', icon: '&#x1FAC0;', make: body },
    { id: 'sports', name: 'Sports', icon: '&#x26BD;', make: sports },
    { id: 'gk', name: 'General Knowledge', icon: '&#x1F4A1;', make: gk },
    { id: 'english', name: 'English', icon: '&#x1F4DD;', make: english },
    { id: 'maths', name: 'Maths', icon: '&#x2797;', make: maths },
    { id: 'ramayana', name: 'Ramayana', icon: '&#x1F3F9;', make: function () { return hand(EP.ramayana); } },
    { id: 'mahabharata', name: 'Mahabharata', icon: '&#x1F6DE;', make: function () { return hand(EP.mahabharata); } },
    { id: 'mixed', name: 'Mixed', icon: '&#x1F3B2;', make: null }
  ];
  // Quiz Night colours for the category tiles
  var TILE = { flags: ['#ff8a5c', '#d9480f'], capitals: ['#c08cff', '#7a3fd6'], geo: ['#42c6a0', '#127a63'], animals: ['#ffb347', '#d9771f'],
    space: ['#5b6cff', '#2a2f9e'], science: ['#3ecbe0', '#167f9a'], body: ['#ff7a9a', '#c23a63'], sports: ['#6fd36f', '#2f8f3a'],
    gk: ['#f2c46d', '#c78a1f'], english: ['#7ab8ff', '#3a6fd1'], maths: ['#ff9d6f', '#c9533a'], ramayana: ['#ffcf5c', '#d98a1f'],
    mahabharata: ['#d68cff', '#8a3fc2'], mixed: ['#8f7bff', '#4b33b8'] };
  var OLD = { countries: 'geo', cities: 'geo' };   // categories from the first version
  function catById(id) { id = OLD[id] || (/^logo/.test(id) ? 'mixed' : id); /* v1.0.28 had a Logo Quiz */ for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return CATS[0]; }
  var cache = {};
  function makersFor(id) { if (!cache[id]) cache[id] = catById(id).make(); return cache[id]; }

  // Questions this phone has seen recently, so rounds don't repeat.
  function seenMap() { return S.get('duel.seen', {}); }
  function markSeen(qs) {
    var m = seenMap(), t = Date.now();
    qs.forEach(function (q, i) { if (q.k) m[q.k] = t + i; });
    var keys = Object.keys(m);
    if (keys.length > 5000) { keys.sort(function (a, b) { return m[a] - m[b]; }); keys.slice(0, keys.length - 4000).forEach(function (k) { delete m[k]; }); }
    S.set('duel.seen', m);
  }
  function buildRound(catId) {
    var c = catById(catId), makers;
    if (c.id === 'mixed') {
      makers = [];
      CATS.forEach(function (o) { if (o.make) makers = makers.concat(sh(makersFor(o.id)).slice(0, 12)); });
    } else makers = makersFor(c.id);
    var m = seenMap();
    // never-seen questions first (in random order), then the ones seen longest ago
    var fresh = sh(makers.filter(function (x) { return !m[x.k]; }));
    var old = makers.filter(function (x) { return m[x.k]; }).sort(function (a, b) { return m[a.k] - m[b.k]; });
    var qs = [], used = {};
    fresh.concat(old).some(function (x) {
      if (used[x.k]) return false;
      var q = x.make(); if (q.opts.length !== 4 || q.a < 0) return false;
      used[x.k] = 1; qs.push(q); return qs.length >= PER_ROUND;
    });
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cat: c.id, qs: qs };
  }
  function points(ok, msLeft) { return ok ? 10 + Math.round(10 * Math.max(0, msLeft) / (Q_TIME * 1000)) : 0; }

  // ---------------------------------------------------------------- saved duels (challenges and live games)
  // { id, cat, qs, live, from:{id,name}, to:{id,name}|null, res:{ [playerId]: {name, pts, ans:[choice], p:[points], at} }, at, seen }
  function all() { return S.get('duel.list', []); }
  function save(list) { S.set('duel.list', list.slice(0, 40)); }
  function upsert(d) { var l = all().filter(function (x) { return x.id !== d.id; }); l.unshift(d); save(l); }
  function other(d) { var me = App.Net.me.id; return d.from.id === me ? d.to : d.from; }
  function done(d) { return d.to && d.res[d.from.id] && d.res[d.to.id]; }
  function verdict(d) {
    var me = App.Net.me.id, o = other(d), a = d.res[me].pts, b = d.res[o.id].pts;
    return { me: a, them: b, who: a > b ? 'me' : b > a ? 'them' : 'draw', name: o.name };
  }

  // Send the friend every duel that involves them (and hand them any challenges not yet sent to anyone).
  function syncOut(list) {
    if (!peer) return;
    var l = all(), me = App.Net.me.id, changed = false;
    l.forEach(function (d) {
      if (!d.live && d.from.id === me && !d.to) { d.to = { id: peer.id, name: peer.name }; changed = true; }
    });
    if (changed) save(l);
    var out = (list || l).filter(function (d) { return d.to && (d.from.id === peer.id || d.to.id === peer.id); });
    App.Net.send({ t: 'sync', list: out });
  }
  function syncIn(list) {
    var l = all(), me = App.Net.me.id, news = [], results = [];
    (list || []).forEach(function (d) {
      if (!d || !d.id || !d.from || !d.to) return;
      if (d.from.id !== me && d.to.id !== me) return;
      var mine = null; l.forEach(function (x) { if (x.id === d.id) mine = x; });
      if (!mine) {
        d.seen = false; l.unshift(d);
        if (d.from.id !== me && !d.res[me]) news.push(d);
        return;
      }
      var before = done(mine);
      Object.keys(d.res || {}).forEach(function (k) { if (!mine.res[k]) mine.res[k] = d.res[k]; });
      if (!mine.to) mine.to = d.to;
      if (!before && done(mine)) { mine.seen = false; results.push(mine); }
    });
    save(l);
    if (news.length || results.length) {
      var h = '';
      news.forEach(function (d) { h += '<p>&#x1F3AF; <b>' + esc(d.from.name) + '</b> challenged you to <b>' + catById(d.cat).name + '</b>!</p>'; });
      results.forEach(function (d) {
        var v = verdict(d);
        h += '<p>&#x1F3C1; <b>' + esc(v.name) + '</b> finished your <b>' + catById(d.cat).name + '</b> challenge: ' +
          (v.who === 'me' ? 'you won' : v.who === 'them' ? esc(v.name) + ' won' : 'it\'s a draw') + ' ' + v.me + '–' + v.them + '!</p>';
      });
      if (!play) App.modal('<h2>Quiz Duel news</h2>' + h);
      App.vibrate(60);
    }
    renderList();
  }

  // ---------------------------------------------------------------- connection
  function connect(auto) {
    peer = null; invite = null;
    App.Net.lobby(netEl, 'duel', 'Quiz Duel',
      'Connect with a friend\'s phone to play live, or to swap challenges you each play in your own time.',
      { onPeer: onPeer, onMessage: onMessage, onClosed: onClosed }, auto);
  }
  function onPeer(p) { peer = p; renderNet(); syncOut(); }
  function onClosed(reason, p) {
    var who = esc((p && p.name) || 'Your friend');
    peer = null; invite = null;
    if (play && play.live) { play.lost = true; showLiveEnd(); }
    connect(false);
    netEl.insertAdjacentHTML('afterbegin', '<div class="dq-banner">' + (reason === 'left' ? who + ' disconnected.' : 'Lost the connection to ' + who + '.') + '</div>');
  }
  function renderNet() {
    if (!peer) return;
    var h = '<div class="q-card dq-paired"><div class="dq-peer">&#x1F7E2; Connected to <b>' + esc(peer.name) + '</b></div>';
    if (invite && invite.dir === 'out') {
      h += '<p class="q-intro">Waiting for ' + esc(peer.name) + ' to accept your live ' + catById(invite.round.cat).name + ' quiz&hellip;</p>' +
        '<div class="btn-row"><button class="btn alt dq-cancel">Cancel</button></div>';
    } else if (invite && invite.dir === 'in') {
      var c = catById(invite.round.cat);
      h += '<div class="big-emoji">' + c.icon + '</div><p class="q-intro"><b>' + esc(peer.name) + '</b> wants to play a live <b>' + c.name + '</b> quiz!</p>' +
        '<div class="btn-row"><button class="btn dq-accept">Let\'s play!</button><button class="btn alt dq-decline">Not now</button></div>';
    } else {
      h += '<div class="btn-row"><button class="btn dq-live">&#x26A1; Play live now</button><button class="btn alt dq-disc">Disconnect</button></div>';
    }
    netEl.innerHTML = h + '</div>';
  }

  function onMessage(m) {
    if (m.t === 'sync') return syncIn(m.list);
    if (m.t === 'invite') {
      if (play) { App.Net.send({ t: 'decline', id: m.round.id, busy: true }); return; }
      if (invite && invite.dir === 'out') {
        // Both asked at once: the leader's invite wins.
        if (App.Net.leader()) return;
        invite = null;
      }
      invite = { dir: 'in', round: m.round }; App.vibrate(60);
      if (playEl.style.display !== 'none') backHome(); else renderNet();   // e.g. still looking at the last results
      return;
    }
    if (m.t === 'cancel') { if (invite && invite.dir === 'in' && invite.round.id === m.id) { invite = null; renderNet(); } return; }
    if (m.t === 'decline') {
      if (invite && invite.dir === 'out' && invite.round.id === m.id) {
        invite = null; renderNet();
        App.modal('<h2>Maybe later</h2><p>' + esc(peer.name) + (m.busy ? ' is busy playing.' : ' said not now.') + '</p>');
      }
      return;
    }
    if (m.t === 'accept') {
      if (invite && invite.dir === 'out' && invite.round.id === m.id) { var r = invite.round; invite = null; startLive(r, true); }
      return;
    }
    if (!play || !play.live) return;
    if (m.t === 'lq') { if (!play.driver) showQuestion(m.i | 0); }
    else if (m.t === 'la') { peerAnswer(m.i | 0, m.c | 0, m.p | 0); }
    else if (m.t === 'lend') { if (!play.driver) finishLive(); }
  }

  // ---------------------------------------------------------------- category picker
  function catTiles(list) {
    return '<div class="dq-cats">' + list.map(function (c) {
      var t = TILE[c.id];
      return '<button class="choice dq-cat" data-cat="' + c.id + '" style="--c1:' + t[0] + ';--c2:' + t[1] + '"><div class="q-mode-icon">' + c.icon + '</div><b>' + esc(c.name) + '</b></button>';
    }).join('') + '</div>';
  }
  function pickCategory(titleText, cb) {
    App.closeModal();
    var body = App.modal('<h2>' + titleText + '</h2>' + catTiles(CATS) + '<p class="net-tip">' + PER_ROUND + ' questions · ' + Q_TIME + ' seconds each · faster answers score more</p>');
    body.querySelectorAll('[data-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-cat');
        App.closeModal(); cb(id);
      });
    });
  }
  // ---------------------------------------------------------------- playing a round (live or challenge)
  function startRound(round, live, driver, solo) {
    markSeen(round.qs);
    play = { round: round, live: live, driver: driver, i: -1, mine: [], minePts: [], theirs: [], theirsPts: [], timer: null, t0: 0, answered: false };
    netEl.style.display = 'none'; listEl.style.display = 'none'; playEl.style.display = '';
    tag.textContent = catById(round.cat).name;
    if (solo || driver) countdown(function () { showQuestion(0); });
    else playEl.innerHTML = '<div class="q-card"><div class="big-emoji">&#x23F3;</div><h2>Get ready&hellip;</h2></div>';
  }
  function countdown(next) {
    var n = 3;
    (function tick() {
      playEl.innerHTML = '<div class="q-card dq-count"><div class="dq-cnum">' + n + '</div><p class="q-intro">' +
        catById(play.round.cat).icon + ' ' + catById(play.round.cat).name + (play.live ? ' · vs ' + esc(peer ? peer.name : '') : '') + '</p></div>';
      if (n-- > 1) play.timer = setTimeout(tick, 800); else play.timer = setTimeout(next, 800);
    })();
  }
  function showQuestion(i) {
    if (!play) return;
    clearTimeout(play.timer); clearInterval(play.tick);
    var q = play.round.qs[i]; if (!q) return;
    play.i = i; play.answered = false; play.revealed = false; play.t0 = Date.now();
    if (play.live && play.driver) App.Net.send({ t: 'lq', i: i });
    var n = play.round.qs.length, tot = sum(play.minePts), them = sum(play.theirsPts);
    playEl.innerHTML =
      '<div class="dq-score"><span>' + esc(App.Net.me.name || 'You') + ' <b>' + tot + '</b></span><span class="dq-qn">' + (i + 1) + ' / ' + n + '</span>' +
      (play.live ? '<span>' + esc(peer ? peer.name : '') + ' <b>' + them + '</b></span>' : '<span></span>') + '</div>' +
      '<div class="q-timer"><i id="dq-bar"></i></div>' +
      '<div class="q-prompt">' + (q.img ? '<div class="f-big dq-img"><img class="flag" src="img/flags/' + q.img + '.svg" alt=""></div>' : '') +
      '<div class="dq-q">' + esc(q.q) + '</div></div>' +
      '<div class="q-opts dq-opts">' + q.opts.map(function (o, k) { return '<button class="q-opt" data-o="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      '<div class="dq-after" id="dq-after"></div>';
    var bar = document.getElementById('dq-bar');
    var me = play, tick = setInterval(function () {
      if (play !== me || me.i !== i) { clearInterval(tick); return; }   // round over or moved on
      var left = Q_TIME * 1000 - (Date.now() - play.t0);
      bar.style.width = Math.max(0, 100 * left / (Q_TIME * 1000)) + '%';
      if (left < 4000) bar.classList.add('low');
      if (left <= 0) { clearInterval(tick); if (!play.answered) answer(-1); }
    }, 100);
    play.tick = tick;
  }
  function sum(a) { return a.reduce(function (s, x) { return s + (x || 0); }, 0); }
  function answer(k) {
    if (!play || play.answered) return;
    play.answered = true;
    var q = play.round.qs[play.i], ok = k === q.a, pts = points(ok, Q_TIME * 1000 - (Date.now() - play.t0));
    play.mine[play.i] = k; play.minePts[play.i] = pts;
    if (!ok) App.vibrate(60);
    if (play.live) App.Net.send({ t: 'la', i: play.i, c: k, p: pts });
    markOptions();
    var after = document.getElementById('dq-after');
    after.innerHTML = '<div class="q-verdict ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Correct! +' + pts : k < 0 ? 'Time\'s up!' : 'Not quite') + '</div>' +
      (play.live ? '<p class="net-tip" id="dq-wait">' + (play.theirs[play.i] === undefined ? 'Waiting for ' + esc(peer ? peer.name : '') + '&hellip;' : '') + '</p>' : '');
    if (play.live) maybeReveal();
    else { clearInterval(play.tick); play.timer = setTimeout(nextSolo, 1400); }
  }
  function markOptions() {
    var q = play.round.qs[play.i], mine = play.mine[play.i], theirs = play.theirs[play.i], showThem = play.live && theirs !== undefined && play.answered;
    playEl.querySelectorAll('.q-opt').forEach(function (b) {
      var k = +b.getAttribute('data-o');
      b.disabled = true;
      b.classList.toggle('right', k === q.a);
      b.classList.toggle('wrong', k === mine && k !== q.a);
      b.classList.toggle('dim', k !== q.a && k !== mine && !(showThem && k === theirs));
      var badge = (k === mine ? '<i class="dq-who me">You</i>' : '') + (showThem && k === theirs ? '<i class="dq-who them">' + esc(peer ? peer.name : '') + '</i>' : '');
      var old = b.querySelector('.dq-badges'); if (old) old.remove();
      if (badge) b.insertAdjacentHTML('beforeend', '<span class="dq-badges">' + badge + '</span>');
    });
  }
  function nextSolo() {
    if (play.i < play.round.qs.length - 1) showQuestion(play.i + 1); else finishSolo();
  }

  // live
  function startLive(round, driver) {
    startRound(round, true, driver, false);
  }
  function peerAnswer(i, c, p) {
    if (!play || !play.live) return;
    play.theirs[i] = c; play.theirsPts[i] = p;
    if (i === play.i) { var w = document.getElementById('dq-wait'); if (w) w.innerHTML = ''; if (play.answered) markOptions(); maybeReveal(); }
  }
  function maybeReveal() {
    if (!play.answered || play.revealed) return;
    var both = play.theirs[play.i] !== undefined;
    if (!both) {
      // Don't wait forever if the friend's answer never comes.
      clearTimeout(play.timer);
      play.timer = setTimeout(function () { if (play && !play.revealed) reveal(); }, Math.max(1500, Q_TIME * 1000 - (Date.now() - play.t0) + 3000));
      return;
    }
    reveal();
  }
  function reveal() {
    play.revealed = true; clearInterval(play.tick); clearTimeout(play.timer);
    markOptions();
    var th = play.theirs[play.i], q = play.round.qs[play.i];
    var w = document.getElementById('dq-wait');
    if (w) w.innerHTML = th === undefined ? esc(peer ? peer.name : 'Friend') + ' didn\'t answer' :
      esc(peer ? peer.name : '') + (th === q.a ? ' got it right too! +' + play.theirsPts[play.i] : th < 0 ? ' ran out of time' : ' got it wrong');
    var sc = playEl.querySelector('.dq-score');
    if (sc) sc.innerHTML = '<span>' + esc(App.Net.me.name || 'You') + ' <b>' + sum(play.minePts) + '</b></span><span class="dq-qn">' + (play.i + 1) + ' / ' +
      play.round.qs.length + '</span><span>' + esc(peer ? peer.name : '') + ' <b>' + sum(play.theirsPts) + '</b></span>';
    if (play.driver) play.timer = setTimeout(function () {
      if (!play) return;
      if (play.i < play.round.qs.length - 1) showQuestion(play.i + 1);
      else { App.Net.send({ t: 'lend' }); finishLive(); }
    }, 2600);
  }
  function finishLive() {
    clearInterval(play.tick); clearTimeout(play.timer);
    var me = App.Net.me, r = play.round;
    var d = { id: r.id, cat: r.cat, qs: r.qs, live: true, at: Date.now(), seen: true,
      from: { id: me.id, name: me.name }, to: { id: peer.id, name: peer.name }, res: {} };
    d.res[me.id] = { name: me.name, pts: sum(play.minePts), ans: fill(play.mine), p: fill(play.minePts), at: Date.now() };
    d.res[peer.id] = { name: peer.name, pts: sum(play.theirsPts), ans: fill(play.theirs), p: fill(play.theirsPts), at: Date.now() };
    upsert(d);
    play = null;
    showResult(d, true);
  }
  function showLiveEnd() {
    clearInterval(play.tick); clearTimeout(play.timer); play = null;
    backHome();
    App.modal('<h2>Quiz stopped</h2><p>The connection was lost, so the live quiz ended.</p>');
  }
  function fill(a) { var o = []; for (var i = 0; i < PER_ROUND; i++) o.push(a[i] === undefined ? -1 : a[i]); return o; }

  // challenges
  function newChallenge() {
    pickCategory('Make a challenge', function (cat) {
      var r = buildRound(cat);
      startRound(r, false, false, true);
      play.challenge = { mode: 'new' };
    });
  }
  function playChallenge(id) {
    var d = null; all().forEach(function (x) { if (x.id === id) d = x; });
    if (!d) return;
    startRound({ id: d.id, cat: d.cat, qs: d.qs }, false, false, true);
    play.challenge = { mode: 'answer', d: d };
  }
  function finishSolo() {
    var me = App.Net.me, r = play.round, res = { name: me.name, pts: sum(play.minePts), ans: fill(play.mine), p: fill(play.minePts), at: Date.now() };
    var d;
    if (play.challenge.mode === 'new') {
      d = { id: r.id, cat: r.cat, qs: r.qs, live: false, at: Date.now(), seen: true, from: { id: me.id, name: me.name }, to: null, res: {} };
      d.res[me.id] = res;
      upsert(d);
    } else {
      all().forEach(function (x) { if (x.id === r.id) d = x; });
      d.res[me.id] = res; d.seen = true; upsert(d);
    }
    play = null;
    if (peer) { syncOut(); all().forEach(function (x) { if (x.id === d.id) d = x; }); }
    showResult(d, true);
  }

  // ---------------------------------------------------------------- results
  function showResult(d, fresh) {
    netEl.style.display = 'none'; listEl.style.display = 'none'; playEl.style.display = '';
    var me = App.Net.me.id, c = catById(d.cat), h = '<div class="q-card">';
    tag.textContent = 'Results';
    if (done(d)) {
      var v = verdict(d);
      h += '<div class="big-emoji">' + (v.who === 'me' ? '&#x1F3C6;' : v.who === 'them' ? '&#x1F948;' : '&#x1F91D;') + '</div><h2>' +
        (v.who === 'me' ? 'You win!' : v.who === 'them' ? esc(v.name) + ' wins!' : 'It\'s a draw!') + '</h2>' +
        '<div class="dq-final"><div class="' + (v.who === 'me' ? 'win' : '') + '"><b>' + v.me + '</b><small>' + esc(App.Net.me.name || 'You') + '</small></div>' +
        '<div class="dq-vs">vs</div><div class="' + (v.who === 'them' ? 'win' : '') + '"><b>' + v.them + '</b><small>' + esc(v.name) + '</small></div></div>';
    } else {
      var mine = d.res[me];
      h += '<div class="big-emoji">' + c.icon + '</div><h2>You scored ' + (mine ? mine.pts : 0) + '</h2>' +
        '<p class="q-intro">' + (d.to ? 'Sent to <b>' + esc(d.to.name) + '</b>. When they\'ve played it, the winner will show here.'
          : 'Challenge saved! Next time you and your friend are both on the Wi-Fi, open Quiz Duel and tap <b>Find my friend</b> to send it.') + '</p>';
    }
    h += '<div class="btn-row"><button class="btn dq-home">Done</button>' +
      (d.live && peer ? '<button class="btn alt dq-live">Play again</button>' : '') + '</div>';
    // question by question
    var o = d.to ? (d.from.id === me ? d.to : d.from) : null;
    h += '<h3>' + c.icon + ' ' + c.name + (d.live ? ' · live' : ' · challenge') + '</h3>' +
      '<div class="dq-cols"><span>' + esc(App.Net.me.name || 'You') + '</span>' + (o ? '<span>' + esc(o.name) + '</span>' : '') + '</div><div class="dq-rows">';
    d.qs.forEach(function (q, i) {
      function cell(r) {
        if (!r) return '<td class="dq-na">&ndash;</td>';
        var k = r.ans[i], ok = k === q.a;
        return '<td class="' + (ok ? 'ok' : 'no') + '">' + (ok ? '&#x2714; ' + r.p[i] : k < 0 ? '&#x23F1;' : '&#x2718;') + '</td>';
      }
      h += '<table class="dq-row"><tr><td class="dq-rq" colspan="2">' + (i + 1) + '. ' + (q.img ? '<img class="flag" src="img/flags/' + q.img + '.svg" alt=""> ' : '') + esc(q.q) +
        '<br><small>&#x2714; ' + esc(q.opts[q.a]) + '</small></td></tr><tr>' + cell(d.res[me]) + (o ? cell(d.res[o.id]) : '') + '</tr></table>';
    });
    h += '</div>';
    playEl.innerHTML = h + '</div>';
    playEl.scrollTop = 0;
    if (fresh && done(d)) App.vibrate(verdict(d).who === 'me' ? [60, 40, 120] : 80);
    if (!d.seen) { d.seen = true; upsert(d); }
  }

  // ---------------------------------------------------------------- home list
  function backHome() {
    play = null; playEl.style.display = 'none'; netEl.style.display = ''; listEl.style.display = '';
    tag.textContent = peer ? 'Connected' : 'Two phones';
    if (peer) renderNet();
    renderList();
  }
  function renderList() {
    var me = App.Net.me.id, l = all();
    var pr = S.get('duel.party', null);
    var h = '<div class="q-card dq-partycard"><h3 class="dq-h">&#x1F389; Party quiz &middot; 3 players</h3>' +
      '<p class="q-intro dq-small">Up to three phones play the same live quiz together. One phone starts the game, the others join.' +
      (pr ? ' You\'ve won ' + pr.won + ' of ' + pr.played + '.' : '') + '</p>' +
      '<div class="btn-row"><button class="btn dq-party">&#x1F465; Play with 3</button></div></div>' +
      '<div class="q-card"><h3 class="dq-h">&#x1F3AF; Challenges</h3>' +
      '<p class="q-intro dq-small">Play a round now and your friend plays the same questions later. You don\'t both need to be online at the same time.</p>' +
      '<div class="btn-row"><button class="btn dq-new">+ New challenge</button></div>';
    if (l.length) h += '<div class="dq-list">' + l.map(function (d) {
      var c = catById(d.cat), o = d.to ? (d.from.id === me ? d.to : d.from) : null, line, act = 'view', cls = '';
      if (done(d)) {
        var v = verdict(d);
        line = (v.who === 'me' ? '&#x1F3C6; You won ' : v.who === 'them' ? esc(v.name) + ' won ' : 'Draw ') + v.me + '–' + v.them + (d.live ? ' (live)' : '');
        cls = v.who === 'me' ? 'win' : '';
        if (!d.seen) cls += ' new';
      } else if (!d.res[me]) { line = '<b>' + esc(d.from.name) + ' challenged you!</b>'; act = 'play'; cls = 'turn'; }
      else if (!d.to) line = '&#x1F4E4; Not sent yet — connect with a friend';
      else line = '&#x23F3; Waiting for ' + esc(o.name) + ' to play';
      return '<button class="dq-item ' + cls + '" data-' + act + '="' + d.id + '"><span class="dq-ic">' + c.icon + '</span><span><b>' + c.name + '</b>' +
        (o ? ' · ' + esc(o.name) : '') + '<br><small>' + line + '</small></span>' + (act === 'play' ? '<span class="dq-go">Play</span>' : '') + '</button>';
    }).join('') + '</div>';
    listEl.innerHTML = h + '</div>';
  }


  // ---------------------------------------------------------------- party quiz: up to 3 phones, live
  // One phone starts the game and picks the category; everyone answers the same question at once.
  var party = null;   // { players:[{id,name}], round, i, ans:{id:[choice]}, pts:{id:[points]}, t0, timer, tick, answered, revealed }
  function partyRoom() {
    App.Net.leave(); peer = null; invite = null; play = null;
    playEl.style.display = 'none'; netEl.style.display = ''; listEl.style.display = '';
    tag.textContent = 'Party · up to 3';
    listEl.innerHTML = '<div class="q-card"><div class="btn-row"><button class="btn alt pq-exit">&#x2039; Back to Quiz Duel (2 players)</button></div></div>';
    App.Net.room(netEl, 'duelparty', 'Party Quiz',
      'Up to 3 players answer the same questions at the same time on their own phones. Fastest right answers score the most!',
      { onStart: partyStart, onMessage: partyMsg, onLeft: partyLeft, onClosed: partyClosed }, { max: 3 });
  }
  function partyExit() {
    if (party) { clearInterval(party.tick); clearTimeout(party.timer); party = null; }
    App.Net.leaveRoom(); connect(false); backHome();
  }
  function pname(id) { var n = 'Player'; (party ? party.players : App.Net.players()).forEach(function (p) { if (p.id === id) n = p.id === App.Net.me.id ? 'You' : p.name; }); return n; }
  function partyStart(players) {
    party = { players: players, round: null, i: -1, ans: {}, pts: {} };
    netEl.style.display = 'none'; listEl.style.display = 'none'; playEl.style.display = '';
    if (App.Net.isHost()) partyPick();
    else playEl.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x23F3;</div><h2>' + esc(players[0].name) + ' is picking a category&hellip;</h2>' +
      '<p class="q-intro">Playing: ' + players.map(function (p) { return esc(p.name); }).join(', ') + '</p></div>';
  }
  function partyPick() {
    playEl.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x1F3B2;</div><h2>Pick a category</h2><div class="btn-row"><button class="btn pq-pick">Choose</button></div></div>';
    pickCategory('Pick a category for everyone', function (cat) {
      if (!party) return;
      var r = buildRound(cat);
      App.Net.send({ t: 'pround', round: r });
      partyBegin(r);
    });
  }
  function partyBegin(r) {
    markSeen(r.qs);
    party.round = r; party.i = -1; party.ans = {}; party.pts = {};
    party.players.forEach(function (p) { party.ans[p.id] = []; party.pts[p.id] = []; });
    netEl.style.display = 'none'; listEl.style.display = 'none'; playEl.style.display = '';
    tag.textContent = catById(r.cat).name + ' · party';
    var n = 3;
    (function tick() {
      if (!party) return;
      playEl.innerHTML = '<div class="q-card dq-count"><div class="dq-cnum">' + n + '</div><p class="q-intro">' + catById(r.cat).icon + ' ' + catById(r.cat).name +
        ' · ' + party.players.map(function (p) { return esc(p.name); }).join(' · ') + '</p></div>';
      if (n-- > 1) party.timer = setTimeout(tick, 800);
      else if (App.Net.isHost()) party.timer = setTimeout(function () { partyQuestion(0); }, 800);
    })();
  }
  function partyScores() {
    return party.players.map(function (p) { return { id: p.id, name: p.id === App.Net.me.id ? (App.Net.me.name || 'You') : p.name, pts: sum(party.pts[p.id] || []) }; });
  }
  function scoreBar() {
    return '<div class="dq-score pq-score">' + partyScores().map(function (x) {
      return '<span' + (x.id === App.Net.me.id ? ' class="me"' : '') + '>' + esc(x.name) + ' <b>' + x.pts + '</b></span>'; }).join('') +
      '<span class="dq-qn">' + (party.i + 1) + ' / ' + party.round.qs.length + '</span></div>';
  }
  function partyQuestion(i) {
    if (!party) return;
    clearTimeout(party.timer); clearInterval(party.tick);
    var q = party.round.qs[i]; if (!q) return;
    party.i = i; party.answered = false; party.revealed = false; party.t0 = Date.now();
    if (App.Net.isHost()) App.Net.send({ t: 'pq', i: i });
    playEl.innerHTML = scoreBar() + '<div class="q-timer"><i id="pq-bar"></i></div>' +
      '<div class="q-prompt">' + (q.img ? '<div class="f-big dq-img"><img class="flag" src="img/flags/' + q.img + '.svg" alt=""></div>' : '') +
      '<div class="dq-q">' + esc(q.q) + '</div></div>' +
      '<div class="q-opts dq-opts">' + q.opts.map(function (o, k) { return '<button class="q-opt" data-po="' + k + '">' + esc(o) + '</button>'; }).join('') + '</div>' +
      '<div class="dq-after" id="pq-after"></div>';
    var bar = document.getElementById('pq-bar'), me = party;
    party.tick = setInterval(function () {
      if (party !== me || me.i !== i) { clearInterval(me.tick); return; }
      var left = Q_TIME * 1000 - (Date.now() - party.t0);
      bar.style.width = Math.max(0, 100 * left / (Q_TIME * 1000)) + '%';
      if (left < 4000) bar.classList.add('low');
      if (left <= 0) { clearInterval(party.tick); if (!party.answered) partyAnswer(-1); }
    }, 100);
  }
  function partyAnswer(k) {
    if (!party || party.answered || party.i < 0) return;
    party.answered = true;
    var q = party.round.qs[party.i], ok = k === q.a, pts = points(ok, Q_TIME * 1000 - (Date.now() - party.t0)), me = App.Net.me.id;
    party.ans[me][party.i] = k; party.pts[me][party.i] = pts;
    if (!ok) App.vibrate(60);
    App.Net.send({ t: 'pa', i: party.i, c: k, p: pts });
    document.getElementById('pq-after').innerHTML = '<div class="q-verdict ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Correct! +' + pts : k < 0 ? 'Time\'s up!' : 'Not quite') + '</div><p class="net-tip" id="pq-wait"></p>';
    partyMark(); partyMaybeReveal();
  }
  function partyWaiting() { return party.players.filter(function (p) { return party.ans[p.id] && party.ans[p.id][party.i] === undefined; }); }
  function partyMark() {
    var q = party.round.qs[party.i], me = App.Net.me.id, show = party.answered;
    playEl.querySelectorAll('[data-po]').forEach(function (b) {
      var k = +b.getAttribute('data-po'), who = [];
      if (show) party.players.forEach(function (p) { if (party.ans[p.id] && party.ans[p.id][party.i] === k) who.push(p.id); });
      b.disabled = party.answered;
      if (party.answered) {
        b.classList.toggle('right', k === q.a);
        b.classList.toggle('wrong', k === party.ans[me][party.i] && k !== q.a);
        b.classList.toggle('dim', k !== q.a && who.length === 0);
      }
      var old = b.querySelector('.dq-badges'); if (old) old.remove();
      if (who.length) b.insertAdjacentHTML('beforeend', '<span class="dq-badges">' + who.map(function (id) {
        return '<i class="dq-who ' + (id === me ? 'me' : 'them') + '">' + esc(pname(id)) + '</i>'; }).join('') + '</span>');
    });
    var w = document.getElementById('pq-wait'), left = partyWaiting();
    if (w && party.answered && !party.revealed) w.innerHTML = left.length ? 'Waiting for ' + left.map(function (p) { return esc(p.name); }).join(' and ') + '&hellip;' : '';
  }
  function partyMaybeReveal() {
    if (!party.answered || party.revealed) return;
    if (partyWaiting().length) {
      clearTimeout(party.timer);
      party.timer = setTimeout(function () { if (party && !party.revealed) partyReveal(); }, Math.max(1500, Q_TIME * 1000 - (Date.now() - party.t0) + 3000));
      return;
    }
    partyReveal();
  }
  function partyReveal() {
    party.revealed = true; clearInterval(party.tick); clearTimeout(party.timer);
    partyMark();
    var q = party.round.qs[party.i], me = App.Net.me.id;
    var w = document.getElementById('pq-wait');
    if (w) w.innerHTML = party.players.filter(function (p) { return p.id !== me; }).map(function (p) {
      var c = party.ans[p.id][party.i];
      return esc(p.name) + (c === undefined ? ' didn\'t answer' : c === q.a ? ' got it! +' + party.pts[p.id][party.i] : c < 0 ? ' ran out of time' : ' got it wrong');
    }).join(' · ');
    var sc = playEl.querySelector('.pq-score'); if (sc) sc.outerHTML = scoreBar();
    if (App.Net.isHost()) party.timer = setTimeout(function () {
      if (!party) return;
      if (party.i < party.round.qs.length - 1) partyQuestion(party.i + 1);
      else { App.Net.send({ t: 'pend' }); partyEnd(); }
    }, 2600);
  }
  function partyMsg(m, from) {
    if (!party) return;
    if (m.t === 'pround') return partyBegin(m.round);
    if (!party.round) return;
    if (m.t === 'pq') { if (!App.Net.isHost()) partyQuestion(m.i | 0); }
    else if (m.t === 'pa') {
      if (!party.ans[from]) return;
      party.ans[from][m.i | 0] = m.c | 0; party.pts[from][m.i | 0] = m.p | 0;
      if ((m.i | 0) === party.i) { if (party.answered) partyMark(); partyMaybeReveal(); }
    } else if (m.t === 'pend') { if (!App.Net.isHost()) partyEnd(); }
  }
  function partyLeft(p) {
    if (!party) return;
    party.players = party.players.filter(function (x) { return x.id !== p.id; });
    delete party.ans[p.id]; delete party.pts[p.id];
    if (party.round && party.i >= 0) { partyMark(); partyMaybeReveal(); }
    var b = document.createElement('div'); b.className = 'dq-banner'; b.textContent = p.name + ' left the game.';
    playEl.insertBefore(b, playEl.firstChild);
  }
  function partyClosed(why) {
    if (party) { clearInterval(party.tick); clearTimeout(party.timer); party = null; }
    partyRoom();
    netEl.insertAdjacentHTML('afterbegin', '<div class="dq-banner">' + (why === 'host-left' ? 'The game was closed.' : why === 'alone' ? 'Everyone else left.' : 'Lost the connection.') + '</div>');
  }
  function partyEnd() {
    clearInterval(party.tick); clearTimeout(party.timer);
    var sc = partyScores().sort(function (a, b) { return b.pts - a.pts; }), c = catById(party.round.cat), me = App.Net.me.id;
    var top = sc[0].pts, winners = sc.filter(function (x) { return x.pts === top; });
    var iWon = winners.some(function (x) { return x.id === me; });
    var medal = ['&#x1F947;', '&#x1F948;', '&#x1F949;'];
    var rec = S.get('duel.party', { played: 0, won: 0 }); rec.played++; if (iWon && winners.length === 1) rec.won++; S.set('duel.party', rec);
    var h = '<div class="q-card"><div class="big-emoji">' + (iWon ? '&#x1F3C6;' : '&#x1F389;') + '</div><h2>' +
      (winners.length > 1 ? 'It\'s a tie between ' + winners.map(function (x) { return esc(x.name); }).join(' and ') + '!' : (iWon ? 'You win!' : esc(winners[0].name) + ' wins!')) + '</h2>' +
      '<div class="pq-podium">' + sc.map(function (x, i) {
        var place = sc.filter(function (y) { return y.pts > x.pts; }).length;
        return '<div class="' + (x.id === me ? 'me' : '') + (place === 0 ? ' win' : '') + '"><span>' + (medal[place] || '') + '</span><b>' + x.pts + '</b><small>' + esc(x.name) + '</small></div>';
      }).join('') + '</div>' +
      '<div class="btn-row">' + (App.Net.isHost() ? '<button class="btn pq-again">Play again</button>' : '<p class="net-tip">' + esc(party.players[0].name) + ' can start another round.</p>') +
      '<button class="btn alt pq-exit">Leave</button></div>' +
      '<h3>' + c.icon + ' ' + c.name + ' · party</h3><div class="dq-rows">';
    party.round.qs.forEach(function (q, i) {
      h += '<table class="dq-row"><tr><td class="dq-rq" colspan="' + sc.length + '">' + (i + 1) + '. ' + esc(q.q) + '<br><small>&#x2714; ' + esc(q.opts[q.a]) + '</small></td></tr><tr>' +
        sc.map(function (x) { var k = (party.ans[x.id] || [])[i], ok = k === q.a;
          return '<td class="' + (ok ? 'ok' : 'no') + '">' + esc(x.name.slice(0, 8)) + ' ' + (ok ? '&#x2714; ' + party.pts[x.id][i] : k === undefined || k < 0 ? '&#x23F1;' : '&#x2718;') + '</td>'; }).join('') + '</tr></table>';
    });
    playEl.innerHTML = h + '</div></div>';
    playEl.scrollTop = 0;
    App.vibrate(iWon ? [60, 40, 120] : 80);
    party.round = null; party.i = -1;
  }

  // ---------------------------------------------------------------- taps
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.hasAttribute('data-o')) return answer(+b.getAttribute('data-o'));
    if (b.hasAttribute('data-po')) return partyAnswer(+b.getAttribute('data-po'));
    if (b.classList.contains('dq-party')) return partyRoom();
    if (b.classList.contains('pq-exit')) return partyExit();
    if (b.classList.contains('pq-again') || b.classList.contains('pq-pick')) { if (party && App.Net.isHost()) partyPick(); return; }
    if (b.classList.contains('dq-new')) return newChallenge();
    if (b.hasAttribute('data-play')) return playChallenge(b.getAttribute('data-play'));
    if (b.hasAttribute('data-view')) { var id = b.getAttribute('data-view'); all().forEach(function (d) { if (d.id === id) showResult(d, false); }); return; }
    if (b.classList.contains('dq-home')) return backHome();
    if (b.classList.contains('dq-disc')) { App.Net.leave(); return connect(false); }
    if (b.classList.contains('dq-live')) {
      if (!peer) return;
      return pickCategory('Pick a category', function (cat) {
        if (!peer) return;
        var r = buildRound(cat);
        invite = { dir: 'out', round: r };
        App.Net.send({ t: 'invite', round: r });
        backHome();
      });
    }
    if (b.classList.contains('dq-cancel')) { if (invite) App.Net.send({ t: 'cancel', id: invite.round.id }); invite = null; return renderNet(); }
    if (b.classList.contains('dq-decline')) { if (invite) App.Net.send({ t: 'decline', id: invite.round.id }); invite = null; return renderNet(); }
    if (b.classList.contains('dq-accept')) {
      if (!invite) return;
      var r = invite.round; invite = null;
      App.Net.send({ t: 'accept', id: r.id });
      return startLive(r, false);
    }
  });
  document.getElementById('dq-help-btn').addEventListener('click', function () {
    App.modal('<h2>Quiz Duel</h2><p>Two players answer the <b>same questions</b> on their own phones. Right answers score 10 points, plus up to 10 more for being quick.</p>' +
      '<p><b>Play live:</b> both phones on the same Wi-Fi open Quiz Duel and tap <b>Find my friend</b>. Then tap <b>Play live now</b> and pick a category. You see each other\'s answers after every question.</p>' +
      '<p><b>Challenges:</b> tap <b>New challenge</b> and play a round any time. Next time your phones connect, your friend gets the same questions to play whenever they like. When both have played, the scores are compared and the winner is shown on both phones.</p>');
  });

  App.screens.duel = {
    onShow: function () { document.body.classList.add('qn'); if (party) return; if (!play) { if (!App.Net.peer()) connect(false); backHome(); } },
    onHide: function () {
      document.body.classList.remove('qn');
      if (play) { clearInterval(play.tick); clearTimeout(play.timer); play = null; }
      if (party) { clearInterval(party.tick); clearTimeout(party.timer); party = null; }
      App.Net.leaveRoom();
      App.Net.leave(); peer = null; invite = null;
      playEl.style.display = 'none'; netEl.style.display = ''; listEl.style.display = '';
    },
    homeSub: function () {
      var me = App.Net.me.id, n = all().filter(function (d) { return d.to && !d.res[me]; }).length;
      return n ? n + ' challenge' + (n > 1 ? 's' : '') + ' waiting for you' : '';
    }
  };
  App.duelTest = { buildRound: buildRound, CATS: CATS, makersFor: makersFor };
})();
