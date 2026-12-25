/* Jumble: unscramble the letters to make the word. 75 words in 5 categories, each with a hint.
   Tap a letter to place it, tap a placed letter to take it back. Hint places the next letter. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc, CATS = window.JUMBLE_CATS;
  var body = document.getElementById('jumble-body'), tag = document.getElementById('jumble-tag');
  var set = S.get('jumble.setup', { cat: 'mixed', count: 10 });
  var phase = 'setup', words = [], wi = 0, g = null, results = [];

  function catById(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }

  function scramble(w) {
    var a = w.split(''), out = w, tries = 0;
    while ((out === w) && tries++ < 50) { out = App.shuffle(a).join(''); }
    return out.split('');
  }

  // ---------- setup ----------
  function renderSetup() {
    phase = 'setup'; tag.textContent = 'New game';
    var cats = [{ id: 'mixed', name: 'Mixed', icon: '&#x1F3B2;' }].concat(CATS);
    var tot = S.get('jumble.totals', null);
    body.innerHTML = '<div class="q-card"><p class="q-intro">Mix-up letters! Put them in the right order to make the word.</p>' +
      '<h3>Pick a category</h3><div class="jb-cats">' + cats.map(function (c) {
        return '<button class="choice' + (c.id === set.cat ? ' on' : '') + '" data-cat="' + c.id + '"><div class="q-mode-icon">' + c.icon + '</div>' + esc(c.name) + '</button>';
      }).join('') + '</div>' +
      '<h3>How many words?</h3><div class="q-chips" data-set="count">' + [5, 10, 15, 0].map(function (v) {
        return '<button class="seg' + (v === set.count ? ' on' : '') + '" data-v="' + v + '">' + (v ? v : 'All') + '</button>';
      }).join('') + '</div>' +
      '<div class="btn-row"><button class="btn jb-start">Let\'s go!</button></div>' +
      '<p class="q-best">' + (tot && tot.words ? tot.words + ' words solved so far' : '&nbsp;') + '</p></div>';
  }

  // ---------- play ----------
  function start() {
    var pool = [];
    (set.cat === 'mixed' ? CATS : [catById(set.cat)]).forEach(function (c) {
      c.words.forEach(function (w) { pool.push({ w: w[0], hint: w[1], cat: c }); });
    });
    words = App.shuffle(pool);
    if (set.count) words = words.slice(0, set.count);
    wi = 0; results = []; phase = 'play';
    newWord();
  }
  function newWord() {
    var q = words[wi];
    // tiles: scrambled letters; slots: index of the tile placed there (or -1); locked: placed by a hint
    g = { q: q, tiles: scramble(q.w), slots: [], locked: [], used: [], hints: 0, done: false, ok: false };
    for (var i = 0; i < q.w.length; i++) { g.slots.push(-1); g.locked.push(false); }
    g.tiles.forEach(function () { g.used.push(false); });
    render();
  }
  function render(msg, cls) {
    var q = g.q, n = words.length;
    tag.textContent = (wi + 1) + ' of ' + n;
    var solved = results.filter(function (r) { return r.ok; }).length;
    var h = '<div class="q-top"><div class="q-prog"><i style="width:' + (100 * wi / n) + '%"></i></div><span class="q-score">&#x2B50; ' + solved + '</span></div>' +
      '<div class="jb-hint"><span class="jb-cat">' + q.cat.icon + ' ' + esc(q.cat.name) + '</span>' + esc(q.hint) + '</div>' +
      '<div class="jb-slots' + (g.done ? (g.ok ? ' ok' : ' shown') : '') + '" style="--n:' + q.w.length + '">' + g.slots.map(function (t, i) {
        var ch = g.done && !g.ok ? q.w[i] : (t >= 0 ? g.tiles[t] : '');
        return '<button class="jb-slot' + (ch ? ' full' : '') + (g.locked[i] ? ' lock' : '') + '" data-s="' + i + '"' + (g.done ? ' disabled' : '') + '>' + ch + '</button>';
      }).join('') + '</div>' +
      '<div class="jb-msg ' + (cls || '') + '">' + (msg || '&nbsp;') + '</div>';
    if (!g.done) {
      h += '<div class="jb-tiles" style="--n:' + q.w.length + '">' + g.tiles.map(function (ch, i) {
        return '<button class="jb-tile' + (g.used[i] ? ' gone' : '') + '" data-t="' + i + '"' + (g.used[i] ? ' disabled' : '') + '>' + ch + '</button>';
      }).join('') + '</div>' +
        '<div class="btn-row jb-tools"><button class="btn alt jb-clear">Clear</button><button class="btn alt jb-help">&#x1F4A1; Hint</button><button class="btn alt jb-skip">Show me</button></div>';
    } else {
      h += '<div class="btn-row"><button class="btn jb-next">' + (wi === words.length - 1 ? 'See my score' : 'Next word &#x203A;') + '</button></div>';
    }
    body.innerHTML = h;
  }
  function placeTile(t) {
    var i = g.slots.indexOf(-1); if (i < 0) return;
    g.slots[i] = t; g.used[t] = true;
    if (g.slots.indexOf(-1) < 0) check(); else render();
  }
  function removeSlot(i) {
    if (g.slots[i] < 0 || g.locked[i]) return;
    g.used[g.slots[i]] = false; g.slots[i] = -1; render();
  }
  function clearAll() {
    g.slots.forEach(function (t, i) { if (t >= 0 && !g.locked[i]) { g.used[t] = false; g.slots[i] = -1; } });
    render();
  }
  function hint() {
    // Put the right letter in the first slot that isn't right yet, and lock it.
    var w = g.q.w;
    for (var i = 0; i < w.length; i++) {
      if (g.locked[i]) continue;
      if (g.slots[i] >= 0 && g.tiles[g.slots[i]] === w[i]) { g.locked[i] = true; continue; }
      if (g.slots[i] >= 0) { g.used[g.slots[i]] = false; g.slots[i] = -1; }
      // find an unused tile with that letter, else take it back from a wrong slot
      var t = -1;
      for (var k = 0; k < g.tiles.length; k++) if (!g.used[k] && g.tiles[k] === w[i]) { t = k; break; }
      if (t < 0) for (var j = 0; j < w.length; j++) {
        if (!g.locked[j] && g.slots[j] >= 0 && g.tiles[g.slots[j]] === w[i]) { t = g.slots[j]; g.slots[j] = -1; break; }
      }
      g.slots[i] = t; g.used[t] = true; g.locked[i] = true; g.hints++;
      break;
    }
    if (g.slots.indexOf(-1) < 0) check(); else render();
  }
  function check() {
    var guess = g.slots.map(function (t) { return g.tiles[t]; }).join('');
    if (guess === g.q.w) {
      g.done = true; g.ok = true;
      results.push({ q: g.q, ok: true, hints: g.hints });
      var cheer = g.hints ? 'You got it!' : ['Brilliant!', 'Perfect!', 'Super!', 'Well done!'][Math.floor(Math.random() * 4)];
      render(cheer + ' &#x1F389;', 'ok');
    } else {
      App.vibrate(60);
      render('Not quite — tap a letter to move it back', 'no');
      var row = body.querySelector('.jb-slots'); if (row) row.classList.add('shake');
    }
  }
  function showMe() {
    g.done = true; g.ok = false;
    results.push({ q: g.q, ok: false, hints: g.hints });
    render('The word was <b>' + g.q.w + '</b>', 'no');
  }
  function next() { if (wi < words.length - 1) { wi++; newWord(); } else finish(); }

  // ---------- results ----------
  function finish() {
    phase = 'done'; tag.textContent = 'Finished';
    var n = results.length, ok = results.filter(function (r) { return r.ok; }).length;
    var clean = results.filter(function (r) { return r.ok && !r.hints; }).length;
    var tot = S.get('jumble.totals', { games: 0, words: 0 }); tot.games++; tot.words += ok; S.set('jumble.totals', tot);
    var pct = Math.round(100 * ok / n);
    var face = pct === 100 && clean === n ? '&#x1F3C6;' : pct >= 80 ? '&#x1F31F;' : pct >= 50 ? '&#x1F44D;' : '&#x1F4AA;';
    var line = pct === 100 && clean === n ? 'Perfect — no hints at all!' : pct >= 80 ? 'Fantastic!' : pct >= 50 ? 'Good job!' : 'Keep practising!';
    var missed = results.filter(function (r) { return !r.ok || r.hints; });
    body.innerHTML = '<div class="q-card"><div class="big-emoji">' + face + '</div><h2>' + line + '</h2>' +
      '<div class="stat-row"><div><b>' + ok + '/' + n + '</b><small>Solved</small></div><div><b>' + clean + '</b><small>No hints</small></div>' +
      '<div><b>' + (n - ok) + '</b><small>Shown</small></div></div>' +
      '<div class="btn-row"><button class="btn jb-start">Play again</button><button class="btn alt jb-new">Change game</button></div>' +
      (missed.length ? '<h3>Words to practise</h3><div class="q-review">' + missed.map(function (r) {
        return '<div class="q-rev-item"><span>' + r.q.cat.icon + '</span><span>' + r.q.w + '<br><small>' + (r.ok ? r.hints + (r.hints === 1 ? ' hint' : ' hints') : 'shown') + '</small></span></div>';
      }).join('') + '</div>' : '') + '</div>';
    body.scrollTop = 0;
  }

  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !body.contains(b) || b.disabled) return;
    if (b.hasAttribute('data-t')) return placeTile(+b.getAttribute('data-t'));
    if (b.hasAttribute('data-s')) return removeSlot(+b.getAttribute('data-s'));
    if (b.classList.contains('jb-clear')) return clearAll();
    if (b.classList.contains('jb-help')) return hint();
    if (b.classList.contains('jb-skip')) return showMe();
    if (b.classList.contains('jb-next')) return next();
    if (b.classList.contains('jb-start')) return start();
    if (b.classList.contains('jb-new')) return renderSetup();
    if (b.hasAttribute('data-cat')) { set.cat = b.getAttribute('data-cat'); S.set('jumble.setup', set); return renderSetup(); }
    if (b.closest('[data-set=count]')) { set.count = +b.getAttribute('data-v'); S.set('jumble.setup', set); return renderSetup(); }
  });
  document.getElementById('jb-help-btn').addEventListener('click', function () {
    App.modal('<h2>Jumble</h2><p>The letters of a word are all mixed up. Read the hint, then tap the letters in the right order.</p>' +
      '<p>Tap a letter in the top row to send it back. <b>Hint</b> puts the next letter in for you, and <b>Show me</b> tells you the word.</p>');
  });

  App.screens.jumble = {
    onShow: function () { if (phase !== 'play') renderSetup(); },
    homeSub: function () { var t = S.get('jumble.totals', null); return t && t.words ? t.words + ' words solved' : ''; }
  };
  renderSetup();
})();
