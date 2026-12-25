/* Wordle: numbered levels (word 1, 2, 3 …), hard mode, full history and streaks. */
(function () {
  'use strict';
  var S = App.Store;
  var VALID = new Set(window.WORDLE_VALID.split(' '));
  WORDLE_ANSWERS.forEach(function (w) { VALID.add(w); });

  // Level order: common words first, lightly shuffled in blocks of 25 so it gets gradually harder.
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var ORDER = [];
  (function () { var r = mulberry(20140715);
    for (var b = 0; b < WORDLE_ANSWERS.length; b += 25) {
      var blk = WORDLE_ANSWERS.slice(b, b + 25);
      for (var i = blk.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = blk[i]; blk[i] = blk[j]; blk[j] = t; }
      ORDER = ORDER.concat(blk);
    } })();
  function levelWord(n) { return ORDER[(n - 1) % ORDER.length]; }

  var game = null;        // {level, answer, guesses:[], results:[], done, won, hard}
  var typed = '';
  var busy = false;

  var boardEl = document.getElementById('w-board');
  var keysEl = document.getElementById('w-keys');
  var toastEl = document.getElementById('w-toast');
  var hardEl = document.getElementById('w-hard');

  function score(guess, answer) {
    var res = ['absent', 'absent', 'absent', 'absent', 'absent'], counts = {}, i;
    for (i = 0; i < 5; i++) { if (guess[i] === answer[i]) res[i] = 'correct'; else counts[answer[i]] = (counts[answer[i]] || 0) + 1; }
    for (i = 0; i < 5; i++) { if (res[i] !== 'correct' && counts[guess[i]]) { res[i] = 'present'; counts[guess[i]]--; } }
    return res;
  }

  function newGame(level) {
    return { level: level, answer: levelWord(level), guesses: [], results: [], done: false, won: false, hard: !!S.get('wordle.hard', false) };
  }
  function load() {
    var g = S.get('wordle.cur', null);
    if (!g || !g.level) g = newGame(S.get('wordle.level', 1));
    game = g; typed = ''; save(); render();
  }
  function save() { S.set('wordle.cur', game); S.set('wordle.level', game.level); }
  function nextLevel() {
    if (busy || !game.done) return;
    game = newGame(game.level + 1); typed = ''; save(); render();
  }

  // ---------- rendering ----------
  function buildBoard() {
    boardEl.innerHTML = '';
    for (var r = 0; r < 6; r++) {
      var row = document.createElement('div'); row.className = 'w-row';
      for (var c = 0; c < 5; c++) { var t = document.createElement('div'); t.className = 'w-tile'; row.appendChild(t); }
      boardEl.appendChild(row);
    }
  }
  var KEYROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
  function buildKeys() {
    keysEl.innerHTML = '';
    KEYROWS.forEach(function (r) {
      var row = document.createElement('div'); row.className = 'w-krow';
      r.split('').forEach(function (k) {
        var b = document.createElement('button'); b.className = 'w-key';
        if (k === '+') { b.textContent = 'Enter'; b.classList.add('wide'); b.dataset.k = 'enter'; }
        else if (k === '-') { b.innerHTML = '&#x232B;'; b.classList.add('wide'); b.dataset.k = 'back'; }
        else { b.textContent = k; b.dataset.k = k; }
        row.appendChild(b);
      });
      keysEl.appendChild(row);
    });
  }

  function render() {
    document.getElementById('w-mode-tag').textContent = 'Level ' + game.level;
    var solved = S.get('wordle.history', []).filter(function (h) { return h.won; }).length;
    document.getElementById('w-progress').textContent = solved + ' word' + (solved === 1 ? '' : 's') + ' solved';
    document.getElementById('w-next').classList.toggle('hidden', !game.done);
    hardEl.checked = game.hard;
    hardEl.disabled = game.guesses.length > 0 && !game.done;
    var rows = boardEl.children;
    for (var r = 0; r < 6; r++) {
      var word = r < game.guesses.length ? game.guesses[r] : (r === game.guesses.length && !game.done ? typed : '');
      for (var c = 0; c < 5; c++) {
        var t = rows[r].children[c];
        t.className = 'w-tile';
        t.textContent = word[c] || '';
        if (word[c]) t.classList.add('filled');
        if (r < game.results.length) t.classList.add(game.results[r][c]);
      }
    }
    paintKeys();
  }
  function paintKeys() {
    var best = {}, rank = { absent: 1, present: 2, correct: 3 };
    game.guesses.forEach(function (g, i) { for (var c = 0; c < 5; c++) {
      var st = game.results[i][c], l = g[c]; if (!best[l] || rank[st] > rank[best[l]]) best[l] = st; } });
    keysEl.querySelectorAll('.w-key').forEach(function (k) {
      k.classList.remove('correct', 'present', 'absent');
      if (best[k.dataset.k]) k.classList.add(best[k.dataset.k]);
    });
  }

  var toastTimer;
  function toast(msg, ms) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 1600);
  }
  function shakeRow() {
    var row = boardEl.children[game.guesses.length];
    row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); App.vibrate(80);
  }

  // ---------- input ----------
  function press(k) {
    if (busy || !game || game.done) { if (game && game.done && k === 'enter') nextLevel(); return; }
    if (k === 'enter') return submit();
    if (k === 'back') { typed = typed.slice(0, -1); return render(); }
    if (/^[a-z]$/.test(k) && typed.length < 5) { typed += k; render(); }
  }

  function hardModeError(guess) {
    for (var i = 0; i < game.guesses.length; i++) {
      var g = game.guesses[i], res = game.results[i], need = {};
      for (var c = 0; c < 5; c++) {
        if (res[c] === 'correct' && guess[c] !== g[c]) return (c + 1) + ['st', 'nd', 'rd', 'th', 'th'][c] + ' letter must be ' + g[c].toUpperCase();
        if (res[c] !== 'absent') need[g[c]] = (need[g[c]] || 0) + 1;
      }
      for (var l in need) {
        var have = guess.split('').filter(function (x) { return x === l; }).length;
        if (have < need[l]) return 'Guess must contain ' + l.toUpperCase();
      }
    }
    return null;
  }

  function submit() {
    if (typed.length < 5) { shakeRow(); return toast('Not enough letters'); }
    if (!VALID.has(typed)) { shakeRow(); return toast('Not in word list'); }
    if (game.hard) { var e = hardModeError(typed); if (e) { shakeRow(); return toast(e); } }
    var guess = typed, res = score(guess, game.answer);
    game.guesses.push(guess); game.results.push(res); typed = '';
    var rowIdx = game.guesses.length - 1;
    var won = guess === game.answer, lost = !won && game.guesses.length === 6;
    if (won || lost) { game.done = true; game.won = won; recordResult(); }
    save();
    // reveal animation
    busy = true;
    var row = boardEl.children[rowIdx];
    for (var c = 0; c < 5; c++) (function (c) {
      var t = row.children[c];
      setTimeout(function () { t.classList.add('flip'); }, c * 260);
      setTimeout(function () { t.classList.add(res[c]); }, c * 260 + 250);
    })(c);
    setTimeout(function () {
      busy = false;
      for (var c = 0; c < 5; c++) row.children[c].classList.remove('flip');
      render();
      if (won) {
        var msgs = ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'];
        toast(msgs[rowIdx], 2000);
        for (var i = 0; i < 5; i++) (function (i) { setTimeout(function () { row.children[i].classList.add('win'); }, i * 100); })(i);
        setTimeout(showStats, 2000);
      } else if (lost) {
        toast(game.answer.toUpperCase(), 3000);
        setTimeout(showStats, 2200);
      }
    }, 5 * 260 + 300);
  }

  // ---------- history & stats ----------
  function recordResult() {
    var hist = S.get('wordle.history', []);
    hist.push({ date: App.todayKey(), t: Date.now(), mode: 'level', num: game.level, word: game.answer,
      guesses: game.guesses.slice(), results: game.results.slice(), won: game.won, tries: game.won ? game.guesses.length : 0, hard: game.hard });
    S.set('wordle.history', hist);
  }

  function computeStats(hist, filterMode) {
    var h = filterMode ? hist.filter(function (x) { return x.mode === filterMode; }) : hist;
    var played = h.length, wins = 0, cur = 0, max = 0, run = 0, dist = [0, 0, 0, 0, 0, 0];
    h.forEach(function (x) { if (x.won) { wins++; run++; dist[x.tries - 1]++; if (run > max) max = run; } else run = 0; });
    cur = run;
    return { played: played, winPct: played ? Math.round(100 * wins / played) : 0, cur: cur, max: max, dist: dist };
  }
  var statsFilter = '';
  function showStats() {
    var hist = S.get('wordle.history', []);
    var st = computeStats(hist, '');
    var maxD = Math.max.apply(null, st.dist.concat([1]));
    var lastTries = game && game.done && game.won ? game.guesses.length : 0;
    var html = '<h2>Statistics</h2>' +
      '<div class="stat-row" style="margin-top:14px"><div><b>' + st.played + '</b><small>Played</small></div><div><b>' + st.winPct + '</b><small>Win %</small></div>' +
      '<div><b>' + st.cur + '</b><small>Current<br>streak</small></div><div><b>' + st.max + '</b><small>Max<br>streak</small></div></div>' +
      '<h3>Guess distribution</h3>' +
      st.dist.map(function (n, i) { return '<div class="dist-row"><span style="width:12px">' + (i + 1) + '</span><span class="dist-bar ' + (lastTries === i + 1 ? 'hl' : '') + '" style="width:' + Math.max(7, 100 * n / maxD) + '%">' + n + '</span></div>'; }).join('');
    if (game && game.done) {
      html += '<div class="btn-row"><button class="btn" id="w-play-next">Next word: Level ' + (game.level + 1) + ' &#x203A;</button></div>';
    }
    var shown = hist.slice().reverse();
    html += '<h3>History (' + shown.length + ' games)</h3><div class="hist-list">' + (shown.length ? shown.map(function (x) {
      var mini = '<div class="mini">' + x.results.map(function (r) { return r.map(function (s) { return '<i class="' + s + '"></i>'; }).join(''); }).join('') + '</div>';
      var d = new Date(x.t);
      return '<div class="hist-item">' + mini + '<div><div class="hw">' + App.esc(x.word) + '</div><div class="hm">' +
        d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + (x.mode === 'level' ? 'Level ' + x.num : x.mode === 'daily' ? 'Daily' : 'Practice') + (x.hard ? ' · Hard' : '') + '</div></div>' +
        '<div class="hr">' + (x.won ? x.tries + '/6 &#x2705;' : 'X/6 &#x274C;') + '</div></div>';
    }).join('') : '<p style="color:var(--muted)">No games yet. Have a go!</p>') + '</div>';
    var body = App.modal(html);
    var pp = body.querySelector('#w-play-next');
    if (pp) pp.onclick = function () { App.closeModal(); nextLevel(); };
  }

  function showHelp() {
    function ex(word, idx, cls) { return '<div class="ex-row">' + word.split('').map(function (l, i) { return '<div class="w-tile ' + (i === idx ? cls : 'filled') + '">' + l + '</div>'; }).join('') + '</div>'; }
    App.modal('<h2>How to play</h2><p>Guess the hidden word in <b>6 tries</b>. Each guess must be a real 5-letter word.</p>' +
      '<p>After each guess the tiles change colour:</p>' +
      ex('WEARY', 0, 'correct') + '<p><b>W</b> is in the word and in the right spot.</p>' +
      ex('PILLS', 1, 'present') + '<p><b>I</b> is in the word but in the wrong spot.</p>' +
      ex('VAGUE', 3, 'absent') + '<p><b>U</b> is not in the word at all.</p>' +
      '<h3>Levels</h3><p>Each word is a level. When you finish one, tap <b>Next word</b> to go on to the next level. Win in a row to build your streak!</p>' +
      '<h3>Hard mode</h3><p>Any letters you have found must be used in your next guesses. You can switch it on before your first guess.</p>');
  }

  // ---------- wiring ----------
  buildBoard(); buildKeys();
  keysEl.addEventListener('click', function (e) { var b = e.target.closest('.w-key'); if (b) press(b.dataset.k); });
  document.getElementById('w-next').addEventListener('click', nextLevel);
  hardEl.addEventListener('change', function () {
    if (game.guesses.length && !game.done) { hardEl.checked = game.hard; return toast('Change hard mode before your first guess'); }
    S.set('wordle.hard', hardEl.checked); game.hard = hardEl.checked; save();
    toast(hardEl.checked ? 'Hard mode on' : 'Hard mode off');
  });
  document.getElementById('w-stats-btn').addEventListener('click', showStats);
  document.getElementById('w-help-btn').addEventListener('click', showHelp);
  document.addEventListener('keydown', function (e) {
    if (!document.getElementById('screen-wordle').classList.contains('active')) return;
    if (!document.getElementById('modal').classList.contains('hidden')) return;
    if (e.key === 'Enter') press('enter'); else if (e.key === 'Backspace') press('back');
    else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase());
  });

  App.screens.wordle = {
    onShow: function () {
      load();
      if (!S.get('wordle.seenHelp2', false)) { S.set('wordle.seenHelp2', true); showHelp(); }
    },
    homeSub: function () {
      var hist = S.get('wordle.history', []), st = computeStats(hist, '');
      return 'Level ' + S.get('wordle.level', 1) + (st.cur ? ' · 🔥 ' + st.cur + ' win streak' : '');
    }
  };
  // exposed for tests
  App.wordle = { score: score, levelWord: levelWord, current: function () { return game; } };
})();
