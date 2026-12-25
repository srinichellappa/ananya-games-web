/* Hangman: 8 categories, Easy / Medium / Difficult, clues, letter hints, streaks and history. Next word any time a round ends. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;
  var CATS = window.HANGMAN_CATS;
  var MODES = {
    easy:   { name: 'Easy', lives: 8, clueFree: true,  clueShown: true,  sub: '8 lives · clue shown' },
    medium: { name: 'Medium', lives: 6, clueFree: true, clueShown: false, sub: '6 lives · free clue' },
    hard:   { name: 'Difficult', lives: 6, clueFree: false, clueShown: false, sub: '6 lives · clue costs a life' }
  };
  var set = S.get('hangman.setup', { cat: 'mixed', mode: 'easy' });
  var g = null; // {cat, catName, icon, mode, word, clue, guessed:[], wrong, clueOn, hintsUsed, done, won}
  var el = function (id) { return document.getElementById(id); };

  function catById(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }

  function pickWord() {
    var pools = set.cat === 'mixed' ? CATS : [catById(set.cat)];
    var usedAll = S.get('hangman.used', {}), key = set.cat + '.' + set.mode;
    var used = usedAll[key] || [];
    var all = [];
    pools.forEach(function (c) { c[set.mode].forEach(function (w) { all.push({ c: c, w: w }); }); });
    var fresh = all.filter(function (x) { return used.indexOf(x.w[0]) < 0; });
    if (!fresh.length) { used = []; fresh = all; }
    var pick = fresh[Math.floor(Math.random() * fresh.length)];
    used.push(pick.w[0]); usedAll[key] = used; S.set('hangman.used', usedAll);
    return { cat: pick.c.id, catName: pick.c.name, icon: pick.c.icon, mode: set.mode, word: pick.w[0], clue: pick.w[1],
      guessed: [], wrong: 0, clueOn: MODES[set.mode].clueShown, hintsUsed: 0, done: false, won: false };
  }

  function newRound() { g = pickWord(); save(); render(); }
  function save() { S.set('hangman.game', g); }

  function letters() { return g.word.replace(/[^A-Z]/g, '').split(''); }
  function lives() { return MODES[g.mode].lives - g.wrong; }
  function solved() { return letters().every(function (l) { return g.guessed.indexOf(l) >= 0; }); }

  // ---------- drawing ----------
  var PARTS = [
    '<line x1="20" y1="230" x2="150" y2="230"/>',                 // base
    '<line x1="50" y1="230" x2="50" y2="20"/>',                   // pole
    '<line x1="50" y1="20" x2="150" y2="20"/>',                   // beam
    '<line x1="150" y1="20" x2="150" y2="50"/>',                  // rope
    '<circle cx="150" cy="72" r="22"/>',                           // head
    '<line x1="150" y1="94" x2="150" y2="160"/>',                 // body
    '<line x1="150" y1="110" x2="120" y2="140"/>',                // left arm
    '<line x1="150" y1="110" x2="180" y2="140"/>',                // right arm
    '<line x1="150" y1="160" x2="125" y2="200"/>',                // left leg
    '<line x1="150" y1="160" x2="175" y2="200"/>'                 // right leg
  ];
  function drawing() {
    var pre = 10 - MODES[g.mode].lives, n = pre + g.wrong, out = '';
    for (var i = 0; i < Math.min(n, 10); i++) out += PARTS[i].replace('/>', ' class="' + (i < 4 ? 'hm-frame' : 'hm-man') + '"/>');
    if (g.done && n >= 5) {
      out += g.won
        ? '<path d="M140 78 q10 9 20 0" class="hm-face"/><circle cx="142" cy="66" r="2.5" class="hm-eye"/><circle cx="158" cy="66" r="2.5" class="hm-eye"/>'
        : '<path d="M138 62 l8 8 M146 62 l-8 8 M154 62 l8 8 M162 62 l-8 8 M141 84 q9 -7 18 0" class="hm-face"/>';
    }
    if (g.done && g.won) out += '<text x="200" y="60" font-size="34">🎉</text>';
    return '<svg viewBox="0 0 240 240" class="hm-svg">' + out + '</svg>';
  }

  // ---------- render ----------
  function render() {
    if (!g) return;
    var m = MODES[g.mode];
    el('hm-tag').textContent = m.name;
    el('hm-cat-btn').innerHTML = (set.cat === 'mixed' ? '🎲 Mixed' : esc(catById(set.cat).icon + ' ' + catById(set.cat).name)) + ' ▾';
    el('hm-mode-btn').innerHTML = esc(MODES[set.mode].name) + ' ▾';
    el('hm-draw').innerHTML = drawing();
    var hearts = '';
    for (var i = 0; i < m.lives; i++) hearts += '<span class="' + (i < lives() ? '' : 'lost') + '">♥</span>';
    el('hm-lives').innerHTML = hearts;
    el('hm-word').innerHTML = g.word.split(' ').map(function (part) {
      return '<span class="hm-wd">' + part.split('').map(function (ch) {
        var show = g.guessed.indexOf(ch) >= 0 || !/[A-Z]/.test(ch) || g.done;
        var cls = 'hm-l' + (g.done && g.guessed.indexOf(ch) < 0 && /[A-Z]/.test(ch) ? ' miss' : '') + (!/[A-Z]/.test(ch) ? ' sym' : '');
        return '<span class="' + cls + '">' + (show ? ch : '') + '</span>';
      }).join('') + '</span>';
    }).join('');
    var clueHtml = '<span class="hm-catname">' + g.icon + ' ' + esc(g.catName) + '</span>';
    if (g.clueOn || g.done) clueHtml += '<span class="hm-clue">' + esc(g.clue) + '</span>';
    else clueHtml += '<button class="linkbtn" id="hm-clue-btn">Show clue' + (m.clueFree ? '' : ' (costs 1 life)') + '</button>';
    el('hm-cluebox').innerHTML = clueHtml;
    var cb = el('hm-clue-btn'); if (cb) cb.onclick = showClue;
    // keyboard
    el('hm-keys').querySelectorAll('.hm-key').forEach(function (k) {
      var l = k.dataset.k, used = g.guessed.indexOf(l) >= 0;
      k.className = 'hm-key' + (used ? (g.word.indexOf(l) >= 0 ? ' hit' : ' miss') : '');
      k.disabled = used || g.done;
    });
    el('hm-hint').disabled = g.done || lives() <= 1;
    el('hm-hint').textContent = '💡 Reveal a letter (−1 life)';
    el('hm-next').classList.toggle('hidden', !g.done);
    el('hm-hint').classList.toggle('hidden', g.done);
    var st = stats()[g.mode];
    el('hm-msg').innerHTML = g.done
      ? (g.won ? '<b>Well done!</b> ' + (st.cur > 1 ? '🔥 ' + st.cur + ' in a row!' : 'You saved him!') : 'The word was <b>' + esc(g.word) + '</b>. Try the next one!')
      : (lives() === 1 ? 'Careful — last life!' : '');
    renderRecord();
  }
  function renderRecord() {
    var s = stats()[set.mode];
    el('hm-record').textContent = MODES[set.mode].name + ': ' + s.won + ' won of ' + s.played + ' · streak ' + s.cur + ' · best ' + s.best;
  }

  // ---------- play ----------
  function guess(l) {
    if (!g || g.done || g.guessed.indexOf(l) >= 0) return;
    g.guessed.push(l);
    if (g.word.indexOf(l) < 0) { g.wrong++; App.vibrate(60); }
    checkEnd(); save(); render();
  }
  function showClue() {
    if (g.done || g.clueOn) return;
    if (!MODES[g.mode].clueFree) { if (lives() <= 1) return; g.wrong++; }
    g.clueOn = true; checkEnd(); save(); render();
  }
  function revealLetter() {
    if (g.done || lives() <= 1) return;
    var left = letters().filter(function (l) { return g.guessed.indexOf(l) < 0; });
    if (!left.length) return;
    // reveal the letter that appears most often
    var counts = {}; left.forEach(function (l) { counts[l] = (counts[l] || 0) + 1; });
    var best = left.sort(function (a, b) { return counts[b] - counts[a]; })[0];
    g.wrong++; g.hintsUsed++; g.guessed.push(best);
    checkEnd(); save(); render();
  }
  function checkEnd() {
    if (g.done) return;
    if (solved()) { g.done = true; g.won = true; }
    else if (lives() <= 0) { g.done = true; g.won = false; }
    if (!g.done) return;
    var all = stats(), s = all[g.mode];
    s.played++;
    if (g.won) { s.won++; s.cur++; if (s.cur > s.best) s.best = s.cur; } else s.cur = 0;
    S.set('hangman.stats', all);
    if (g.won) { var bc = S.get('hangman.byCat', {}); bc[g.cat] = (bc[g.cat] || 0) + 1; S.set('hangman.byCat', bc); }
    var h = S.get('hangman.history', []);
    h.push({ t: Date.now(), word: g.word, cat: g.cat, mode: g.mode, won: g.won, wrong: g.wrong });
    S.set('hangman.history', h.slice(-300));
    if (!g.won) App.vibrate(200);
  }
  function stats() {
    var s = S.get('hangman.stats', {});
    Object.keys(MODES).forEach(function (m) { s[m] = s[m] || { played: 0, won: 0, cur: 0, best: 0 }; });
    return s;
  }

  // ---------- dialogs ----------
  function pickCategory() {
    var bc = S.get('hangman.byCat', {});
    var body = App.modal('<h2>Choose a category</h2><div class="hm-cats">' +
      [{ id: 'mixed', icon: '🎲', name: 'Mixed' }].concat(CATS).map(function (c) {
        return '<button class="choice' + (set.cat === c.id ? ' on' : '') + '" data-cat="' + c.id + '"><span style="font-size:26px">' + c.icon + '</span><br>' + esc(c.name) +
          (c.id !== 'mixed' ? '<small>' + (bc[c.id] || 0) + ' solved</small>' : '<small>all categories</small>') + '</button>';
      }).join('') + '</div>');
    body.querySelectorAll('[data-cat]').forEach(function (b) { b.onclick = function () {
      set.cat = b.dataset.cat; S.set('hangman.setup', set); App.closeModal(); if (!g || g.done || !g.guessed.length) newRound(); else render(); }; });
  }
  function pickMode() {
    var body = App.modal('<h2>Choose a level</h2><div class="choice-grid">' + Object.keys(MODES).map(function (k) {
      return '<button class="choice' + (set.mode === k ? ' on' : '') + '" data-mode="' + k + '">' + MODES[k].name + '<small>' + MODES[k].sub + '</small></button>'; }).join('') +
      '</div><p style="text-align:center;color:var(--muted);font-size:13px">Difficult has longer, trickier words.</p>');
    body.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () {
      set.mode = b.dataset.mode; S.set('hangman.setup', set); App.closeModal(); if (!g || g.done || !g.guessed.length) newRound(); else render(); }; });
  }
  function showStats() {
    var all = stats(), bc = S.get('hangman.byCat', {}), hist = S.get('hangman.history', []).slice().reverse();
    var html = '<h2>Hangman stats</h2><table class="s-stats"><tr><th></th><th>Played</th><th>Won</th><th>Streak</th><th>Best</th></tr>' +
      Object.keys(MODES).map(function (k) { var s = all[k]; return '<tr><td><b>' + MODES[k].name + '</b></td><td>' + s.played + '</td><td>' + s.won + '</td><td>' + s.cur + '</td><td>' + s.best + '</td></tr>'; }).join('') +
      '</table><h3>Words solved by category</h3><div class="b-two">' + CATS.map(function (c) { return '<span>' + c.icon + ' ' + esc(c.name) + ' <i>' + (bc[c.id] || 0) + '</i></span>'; }).join('') + '</div>' +
      '<h3>History (' + hist.length + ')</h3><div class="hist-list">' + (hist.length ? hist.slice(0, 100).map(function (x) {
        var c = catById(x.cat) || { icon: '', name: '' };
        return '<div class="hist-item"><span style="font-size:22px">' + c.icon + '</span><div><div class="hw" style="letter-spacing:1px">' + esc(x.word) + '</div><div class="hm">' +
          new Date(x.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' + MODES[x.mode].name + '</div></div><div class="hr">' + (x.won ? '✅' : '❌') + '</div></div>';
      }).join('') : '<p style="color:var(--muted)">No words yet.</p>') + '</div>';
    App.modal(html);
  }
  function help() {
    App.modal('<h2>How to play Hangman</h2><p>Guess the hidden word one letter at a time. Each wrong letter adds a piece to the drawing — finish the word before you run out of lives!</p>' +
      '<h3>Levels</h3><p><b>Easy</b> — 8 lives and the clue is shown.<br><b>Medium</b> — 6 lives, tap to see the clue for free.<br><b>Difficult</b> — 6 lives, longer words, and the clue costs a life.</p>' +
      '<h3>Help</h3><p><b>Reveal a letter</b> fills in a letter for you but costs one life.</p>' +
      '<p>Pick a category, or choose <b>Mixed</b> for a bit of everything. When a word is done, tap <b>Next word</b>.</p>');
  }

  // ---------- wiring ----------
  (function buildKeys() {
    var rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], h = '';
    rows.forEach(function (r) { h += '<div class="w-krow">' + r.split('').map(function (l) { return '<button class="hm-key" data-k="' + l + '">' + l + '</button>'; }).join('') + '</div>'; });
    el('hm-keys').innerHTML = h;
  })();
  el('hm-keys').addEventListener('click', function (e) { var b = e.target.closest('.hm-key'); if (b) guess(b.dataset.k); });
  el('hm-hint').onclick = revealLetter;
  el('hm-next').onclick = newRound;
  el('hm-cat-btn').onclick = pickCategory;
  el('hm-mode-btn').onclick = pickMode;
  el('hm-stats-btn').onclick = showStats;
  el('hm-help-btn').onclick = help;
  document.addEventListener('keydown', function (e) {
    if (!el('screen-hangman').classList.contains('active') || !el('modal').classList.contains('hidden')) return;
    if (/^[a-zA-Z]$/.test(e.key)) guess(e.key.toUpperCase());
    else if (e.key === 'Enter' && g && g.done) newRound();
  });

  App.screens.hangman = {
    onShow: function () {
      g = S.get('hangman.game', null);
      if (!g || g.mode !== set.mode) newRound(); else render();
      if (!S.get('hangman.seenHelp', false)) { S.set('hangman.seenHelp', true); help(); }
    },
    homeSub: function () { var s = stats(), w = s.easy.won + s.medium.won + s.hard.won; return w + ' words solved'; }
  };
  App.hangman = { current: function () { return g; } };
})();
