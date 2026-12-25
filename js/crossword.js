/* Crossword: a new puzzle every time, built from the Hangman word bank and its clues.
   Two ways to play: the full grid (tap a square, type with the keyboard below) or one clue at a time.
   Moved here from the Edu Fun / Gameworld app. */
(function () {
  'use strict';

  // ================= puzzle builder (pure; also used by tools/test-crossword.js) =================
  var G = 21, MAXW = 13, MAXH = 15; // keep puzzles narrow enough to tap on a phone

  function canPlace(grid, word, dir, row, col) {
    if (row < 0 || col < 0) return false;
    var eR = dir === 'D' ? row + word.length - 1 : row, eC = dir === 'A' ? col + word.length - 1 : col;
    if (eR >= G || eC >= G) return false;
    var pR = dir === 'D' ? row - 1 : row, pC = dir === 'A' ? col - 1 : col;
    if (pR >= 0 && pC >= 0 && grid[pR][pC]) return false;
    var nR = dir === 'D' ? eR + 1 : row, nC = dir === 'A' ? eC + 1 : col;
    if (nR < G && nC < G && grid[nR][nC]) return false;
    for (var i = 0; i < word.length; i++) {
      var r = dir === 'D' ? row + i : row, c = dir === 'A' ? col + i : col, ex = grid[r][c];
      if (ex) { if (ex !== word[i]) return false; }
      else if (dir === 'A') {
        if (r > 0 && grid[r - 1][c]) return false;
        if (r < G - 1 && grid[r + 1][c]) return false;
      } else {
        if (c > 0 && grid[r][c - 1]) return false;
        if (c < G - 1 && grid[r][c + 1]) return false;
      }
    }
    return true;
  }
  function doPlace(grid, word, dir, row, col) {
    for (var i = 0; i < word.length; i++) grid[dir === 'D' ? row + i : row][dir === 'A' ? col + i : col] = word[i];
  }
  function shuffled(a, rnd) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /** bank: [{w, clue, en}] (w = letters only). Returns {rows, cols, grid, words:[{w,clue,en,dir,r,c,n}]}. */
  function build(bank, rnd) {
    rnd = rnd || Math.random;
    var target = Math.min(13, bank.length), best = null;
    for (var attempt = 0; attempt < 14; attempt++) {
      var sh = shuffled(bank, rnd), grid = [], placed = [], box = null;
      for (var r = 0; r < G; r++) { grid.push([]); for (var c = 0; c < G; c++) grid[r].push(null); }
      var fw = sh[0], fRow = Math.floor(G / 2), fCol = Math.floor((G - fw.w.length) / 2);
      doPlace(grid, fw.w, 'A', fRow, fCol);
      placed.push({ w: fw.w, clue: fw.clue, en: fw.en, dir: 'A', r: fRow, c: fCol });
      box = { r0: fRow, r1: fRow, c0: fCol, c1: fCol + fw.w.length - 1 };
      for (var wi = 1; wi < sh.length && placed.length < target; wi++) {
        var e = sh[wi], cands = [];
        ['D', 'A'].forEach(function (d) {
          placed.forEach(function (pw) {
            if (pw.dir === d) return;
            for (var pi = 0; pi < pw.w.length; pi++) for (var k = 0; k < e.w.length; k++) {
              if (e.w[k] !== pw.w[pi]) continue;
              var rr, cc;
              if (d === 'D') { cc = pw.c + pi; rr = pw.r - k; } else { rr = pw.r + pi; cc = pw.c - k; }
              if (!canPlace(grid, e.w, d, rr, cc)) continue;
              var er = d === 'D' ? rr + e.w.length - 1 : rr, ec = d === 'A' ? cc + e.w.length - 1 : cc;
              if (Math.max(box.c1, ec) - Math.min(box.c0, cc) + 1 > MAXW) continue;
              if (Math.max(box.r1, er) - Math.min(box.r0, rr) + 1 > MAXH) continue;
              var score = 0;
              for (var m = 0; m < e.w.length; m++) if (grid[d === 'D' ? rr + m : rr][d === 'A' ? cc + m : cc]) score++;
              cands.push({ d: d, r: rr, c: cc, s: score });
            }
          });
        });
        if (cands.length) {
          var top = Math.max.apply(null, cands.map(function (x) { return x.s; }));
          var bestC = shuffled(cands.filter(function (x) { return x.s === top; }), rnd)[0];
          doPlace(grid, e.w, bestC.d, bestC.r, bestC.c);
          var br = bestC.d === 'D' ? bestC.r + e.w.length - 1 : bestC.r, bc = bestC.d === 'A' ? bestC.c + e.w.length - 1 : bestC.c;
          box = { r0: Math.min(box.r0, bestC.r), r1: Math.max(box.r1, br), c0: Math.min(box.c0, bestC.c), c1: Math.max(box.c1, bc) };
          placed.push({ w: e.w, clue: e.clue, en: e.en, dir: bestC.d, r: bestC.r, c: bestC.c });
        }
      }
      if (!best || placed.length > best.placed.length) best = { grid: grid, placed: placed };
      if (best.placed.length >= target) break;
    }
    return trimAndNumber(best.grid, best.placed);
  }

  function trimAndNumber(grid, placed) {
    var minR = G, maxR = 0, minC = G, maxC = 0;
    for (var r = 0; r < G; r++) for (var c = 0; c < G; c++) if (grid[r][c]) {
      minR = Math.min(minR, r); maxR = Math.max(maxR, r); minC = Math.min(minC, c); maxC = Math.max(maxC, c);
    }
    var rows = maxR - minR + 1, cols = maxC - minC + 1, out = [];
    for (r = 0; r < rows; r++) { out.push([]); for (c = 0; c < cols; c++) out[r].push(grid[r + minR][c + minC]); }
    var words = placed.map(function (p) { return { w: p.w, clue: p.clue, en: p.en, dir: p.dir, r: p.r - minR, c: p.c - minC, n: 0 }; });
    var num = 1, nums = {};
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      if (!out[r][c]) continue;
      var starts = words.filter(function (w) { return w.r === r && w.c === c; });
      if (starts.length) { nums[r + ',' + c] = num; starts.forEach(function (w) { w.n = num; }); num++; }
    }
    words.sort(function (a, b) { return a.dir === b.dir ? a.n - b.n : (a.dir === 'A' ? -1 : 1); });
    return { rows: rows, cols: cols, grid: out, words: words, nums: nums };
  }

  function cellOf(w, i) { return w.dir === 'D' ? [w.r + i, w.c] : [w.r, w.c + i]; }
  function hasCell(w, r, c) {
    return w.dir === 'A' ? (r === w.r && c >= w.c && c < w.c + w.w.length) : (c === w.c && r >= w.r && r < w.r + w.w.length);
  }

  /** Hangman answers become crossword entries: spaces removed, shown as (3, 5) after the clue. */
  function entryFrom(pair) {
    var parts = pair[0].toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    return { w: parts.join(''), clue: pair[1], en: '(' + parts.map(function (p) { return p.length; }).join(', ') + ')' };
  }
  function bankFor(cats, catId, level, rnd) {
    var maxLen = level === 'hard' ? 13 : 12, seen = {}, pool = [];
    cats.forEach(function (c) {
      if (catId !== 'mixed' && c.id !== catId) return;
      (c[level] || []).forEach(function (p) {
        var e = entryFrom(p);
        if (e.w.length < 3 || e.w.length > maxLen || seen[e.w]) return;
        seen[e.w] = true; e.cat = c; pool.push(e);
      });
    });
    return shuffled(pool, rnd || Math.random).slice(0, 16);
  }

  window.CrosswordBuilder = { build: build, bankFor: bankFor, cellOf: cellOf, hasCell: hasCell, entryFrom: entryFrom };
  if (typeof document === 'undefined' || !document.getElementById('crossword-body')) return;

  // ================= game =================
  var S = App.Store, esc = App.esc, CATS = window.HANGMAN_CATS;
  var body = document.getElementById('crossword-body'), tag = document.getElementById('cw-tag');
  var set = S.get('crossword.setup', { mode: 'grid', cat: 'mixed', level: 'easy' });
  var LEVELS = [['easy', 'Easy', 'Short words'], ['medium', 'Medium', 'Longer words'], ['hard', 'Difficult', 'Big tricky words']];
  var phase = 'setup', P = null, st = null;

  function catName(id) {
    if (id === 'mixed') return 'Everything';
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].name;
    return '';
  }

  // ---------- setup ----------
  function renderSetup() {
    phase = 'setup'; tag.textContent = 'New puzzle';
    var cats = [{ id: 'mixed', name: 'Everything', icon: '&#x1F3B2;' }].concat(CATS);
    var tot = S.get('crossword.totals', null);
    body.innerHTML = '<div class="q-card"><p class="q-intro">A brand-new crossword every time. Read the clues and fill in the words!</p>' +
      '<h3>How do you want to play?</h3><div class="choice-grid q-modes">' +
      '<button class="choice' + (set.mode === 'grid' ? ' on' : '') + '" data-mode="grid"><div class="q-mode-icon">&#x1F533;</div>Full grid<small>Fill in the whole crossword</small></button>' +
      '<button class="choice' + (set.mode === 'clue' ? ' on' : '') + '" data-mode="clue"><div class="q-mode-icon">&#x1F4AC;</div>One clue at a time<small>Answer the words one by one</small></button></div>' +
      '<h3>Topic</h3><div class="jb-cats">' + cats.map(function (c) {
        return '<button class="choice' + (c.id === set.cat ? ' on' : '') + '" data-cat="' + c.id + '"><div class="q-mode-icon">' + c.icon + '</div>' + esc(c.name) + '</button>';
      }).join('') + '</div>' +
      '<h3>How tricky?</h3><div class="choice-grid">' + LEVELS.map(function (l) {
        return '<button class="choice' + (l[0] === set.level ? ' on' : '') + '" data-level="' + l[0] + '">' + l[1] + '<small>' + l[2] + '</small></button>';
      }).join('') + '</div>' +
      '<div class="btn-row"><button class="btn cw-start">Make my puzzle!</button></div>' +
      '<p class="q-best">' + (tot && tot.words ? tot.puzzles + (tot.puzzles === 1 ? ' puzzle' : ' puzzles') + ' played &middot; ' + tot.words + ' words solved' : '&nbsp;') + '</p></div>';
  }

  function start() {
    var bank = bankFor(CATS, set.cat, set.level);
    P = build(bank);
    if (set.mode === 'grid') {
      st = { user: {}, mark: {}, solved: {}, hinted: 0, act: null, dir: 'A', wi: -1, tab: 'A', done: false };
      phase = 'grid';
      selectWord(0);
    } else {
      st = { queue: shuffled(P.words, Math.random), i: 0, input: '', score: 0, msg: '', cls: '', locked: false, missed: [] };
      phase = 'clue';
      renderClue();
    }
  }

  // ---------- grid mode ----------
  function key(r, c) { return r + ',' + c; }
  function findWord(r, c, d) {
    for (var i = 0; i < P.words.length; i++) if (P.words[i].dir === d && hasCell(P.words[i], r, c)) return i;
    return -1;
  }
  function solvedCount() { return Object.keys(st.solved).length; }

  function selectWord(wi) {
    var w = P.words[wi]; st.dir = w.dir; st.wi = wi;
    var first = 0;
    for (var i = 0; i < w.w.length; i++) { var p = cellOf(w, i); if (!st.user[key(p[0], p[1])]) { first = i; break; } }
    st.act = cellOf(w, first);
    renderGrid();
  }
  function tapCell(r, c) {
    var hA = findWord(r, c, 'A') >= 0, hD = findWord(r, c, 'D') >= 0;
    if (st.act && st.act[0] === r && st.act[1] === c) { if (hA && hD) st.dir = st.dir === 'A' ? 'D' : 'A'; }
    else { st.act = [r, c]; if (!hA && hD) st.dir = 'D'; else if (hA && !hD) st.dir = 'A'; }
    st.wi = findWord(r, c, st.dir);
    renderGrid();
  }
  function move(d) {
    var r = st.act[0] + (st.dir === 'D' ? d : 0), c = st.act[1] + (st.dir === 'A' ? d : 0);
    if (r >= 0 && c >= 0 && r < P.rows && c < P.cols && P.grid[r][c]) { st.act = [r, c]; st.wi = findWord(r, c, st.dir); }
  }
  function checkWord(wi) {
    if (wi < 0 || st.solved[wi]) return;
    var w = P.words[wi];
    for (var i = 0; i < w.w.length; i++) { var p = cellOf(w, i); if (st.user[key(p[0], p[1])] !== w.w[i]) return; }
    st.solved[wi] = true;
    for (i = 0; i < w.w.length; i++) { p = cellOf(w, i); st.mark[key(p[0], p[1])] = 'ok'; }
  }
  function checkCell(r, c) { P.words.forEach(function (w, i) { if (hasCell(w, r, c)) checkWord(i); }); }
  function typeLetter(ch) {
    if (!st.act || st.done) return;
    var k = key(st.act[0], st.act[1]), r = st.act[0], c = st.act[1];
    st.user[k] = ch; delete st.mark[k];
    move(1); checkCell(r, c); afterChange();
  }
  function backspace() {
    if (!st.act || st.done) return;
    var k = key(st.act[0], st.act[1]);
    if (st.user[k] && st.mark[k] !== 'ok') { delete st.user[k]; delete st.mark[k]; }
    else { move(-1); var k2 = key(st.act[0], st.act[1]); if (st.mark[k2] !== 'ok') { delete st.user[k2]; delete st.mark[k2]; } }
    renderGrid();
  }
  function checkAll() {
    var wrong = 0;
    P.words.forEach(function (w, wi) {
      for (var i = 0; i < w.w.length; i++) {
        var p = cellOf(w, i), k = key(p[0], p[1]), u = st.user[k];
        if (!u) continue;
        if (u === w.w[i]) { if (st.mark[k] !== 'ok') st.mark[k] = 'ok'; } else { st.mark[k] = 'bad'; wrong++; }
      }
      checkWord(wi);
    });
    if (!afterChange()) toast(wrong ? 'Red squares need another look' : 'Everything so far is right!');
  }
  function hintLetter() {
    if (st.wi < 0 || st.done) return;
    var w = P.words[st.wi];
    for (var i = 0; i < w.w.length; i++) {
      var p = cellOf(w, i), k = key(p[0], p[1]);
      if (st.user[k] !== w.w[i]) {
        st.user[k] = w.w[i]; st.mark[k] = 'ok'; st.hinted++; st.act = p;
        checkCell(p[0], p[1]); afterChange(); return;
      }
    }
  }
  /** Re-renders; returns true when the puzzle has just been finished. */
  function afterChange() {
    if (solvedCount() === P.words.length && !st.done) {
      st.done = true; renderGrid();
      setTimeout(function () { finish(P.words.length, P.words.length, []); }, 900);
      return true;
    }
    renderGrid();
    return false;
  }
  function toast(t) {
    var el = body.querySelector('.cw-toast'); if (!el) return;
    el.textContent = t; el.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  function renderGrid() {
    tag.textContent = catName(set.cat);
    var n = P.words.length, s = solvedCount(), cur = st.wi >= 0 ? P.words[st.wi] : null;
    var hi = {};
    if (cur) for (var i = 0; i < cur.w.length; i++) { var p = cellOf(cur, i); hi[key(p[0], p[1])] = true; }
    var h = '<div class="q-top"><div class="q-prog"><i style="width:' + (100 * s / n) + '%"></i></div><span class="q-score">' + s + ' / ' + n + ' words</span></div>';
    h += '<div class="cw-board-wrap"><div class="cw-board" style="--cols:' + P.cols + '">';
    for (var r = 0; r < P.rows; r++) for (var c = 0; c < P.cols; c++) {
      var k = key(r, c);
      if (!P.grid[r][c]) { h += '<i class="cw-gap"></i>'; continue; }
      var cls = 'cw-cell';
      if (st.act && st.act[0] === r && st.act[1] === c) cls += ' act';
      else if (st.mark[k] === 'ok') cls += ' ok';
      else if (st.mark[k] === 'bad') cls += ' bad';
      else if (hi[k]) cls += ' hi';
      h += '<button class="' + cls + '" data-r="' + r + '" data-c="' + c + '">' + (P.nums[k] ? '<sup>' + P.nums[k] + '</sup>' : '') + (st.user[k] || '') + '</button>';
    }
    h += '</div></div>';
    h += '<div class="cw-clue"><button class="cw-arrow" data-step="-1">&#x2039;</button><div class="cw-clue-text">' +
      (cur ? '<b>' + cur.n + (cur.dir === 'A' ? ' across' : ' down') + '</b> ' + esc(cur.clue) + ' <span class="cw-en">' + cur.en + '</span>' : 'Tap a square to start') +
      '</div><button class="cw-arrow" data-step="1">&#x203A;</button></div>';
    h += keyboard(true);
    h += '<div class="btn-row cw-tools"><button class="btn alt cw-check">&#x2714; Check</button><button class="btn alt cw-hint">&#x1F4A1; Hint letter</button><button class="btn alt cw-new">New puzzle</button></div>';
    h += '<div class="q-card cw-list"><div class="c-tabs"><button class="seg' + (st.tab === 'A' ? ' on' : '') + '" data-tab="A">Across</button><button class="seg' + (st.tab === 'D' ? ' on' : '') + '" data-tab="D">Down</button></div>' +
      P.words.map(function (w, wi) {
        if (w.dir !== st.tab) return '';
        return '<button class="cw-li' + (wi === st.wi ? ' on' : '') + (st.solved[wi] ? ' done' : '') + '" data-w="' + wi + '"><b>' + w.n + '</b><span>' + esc(w.clue) + ' <span class="cw-en">' + w.en + '</span></span>' + (st.solved[wi] ? '<i>&#x2714;</i>' : '') + '</button>';
      }).join('') + '</div>';
    h += '<div class="cw-toast"></div>';
    var y = body.scrollTop;
    body.innerHTML = h;
    body.scrollTop = y;
  }

  function keyboard(withDir) {
    var rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
    return '<div class="cw-keys">' + rows.map(function (row, i) {
      return '<div class="cw-krow">' + (i === 2 && withDir ? '<button class="cw-key wide" data-dir="1" title="Across / down">&#x21C4;</button>' : '') +
        row.split('').map(function (ch) { return '<button class="cw-key" data-k="' + ch + '">' + ch + '</button>'; }).join('') +
        (i === 2 ? '<button class="cw-key wide" data-del="1">&#x232B;</button>' : '') + '</div>';
    }).join('') + '</div>';
  }

  // ---------- one clue at a time ----------
  function renderClue() {
    var q = st.queue[st.i], n = st.queue.length;
    tag.textContent = (st.i + 1) + ' of ' + n;
    var shown = st.locked ? q.w : st.input;
    var h = '<div class="q-top"><div class="q-prog"><i style="width:' + (100 * st.i / n) + '%"></i></div><span class="q-score">&#x2B50; ' + st.score + '</span></div>' +
      '<div class="q-card cw-q"><span class="cw-dirtag">' + (q.dir === 'A' ? 'ACROSS' : 'DOWN') + '</span>' +
      '<div class="cw-qclue">' + esc(q.clue) + '</div><div class="cw-qlen">' + q.w.length + ' letters ' + (q.en.indexOf(',') > 0 ? q.en : '') + '</div>' +
      '<div class="jb-slots' + (st.cls === 'ok' ? ' ok' : st.locked ? ' shown' : '') + '" style="--n:' + q.w.length + '">' + q.w.split('').map(function (_, i) {
        var ch = shown[i] || '';
        return '<button class="jb-slot' + (ch ? ' full' : '') + '" disabled>' + ch + '</button>';
      }).join('') + '</div>' +
      '<div class="jb-msg ' + st.cls + '">' + (st.msg || '&nbsp;') + '</div></div>';
    if (!st.locked) {
      h += keyboard(false) +
        '<div class="btn-row cw-tools"><button class="btn cw-qcheck"' + (st.input.length === q.w.length ? '' : ' disabled') + '>Check</button>' +
        '<button class="btn alt cw-qskip">Skip</button><button class="btn alt cw-qshow">&#x1F4A1; Show me</button></div>';
    } else {
      h += '<div class="btn-row"><button class="btn cw-qnext">' + (st.i === n - 1 ? 'See my score' : 'Next clue &#x203A;') + '</button></div>';
    }
    body.innerHTML = h;
  }
  function clueType(ch) {
    var q = st.queue[st.i];
    if (st.locked || st.input.length >= q.w.length) return;
    st.input += ch; st.msg = ''; st.cls = '';
    renderClue();
  }
  function clueCheck() {
    var q = st.queue[st.i];
    if (st.locked || st.input.length !== q.w.length) return;
    if (st.input === q.w) {
      st.score++; st.locked = true; st.cls = 'ok';
      st.msg = ['Brilliant!', 'Perfect!', 'Super!', 'Well done!'][Math.floor(Math.random() * 4)] + ' &#x1F389;';
    } else {
      App.vibrate(60); st.input = ''; st.cls = 'no'; st.msg = 'Not quite — try again!';
    }
    renderClue();
  }
  function clueGiveUp(skip) {
    var q = st.queue[st.i];
    if (st.locked) return;
    st.locked = true; st.cls = 'no'; st.missed.push(q);
    st.msg = (skip ? 'Skipped — ' : '') + 'the answer is <b>' + q.w + '</b>';
    renderClue();
  }
  function clueNext() {
    if (st.i < st.queue.length - 1) { st.i++; st.input = ''; st.msg = ''; st.cls = ''; st.locked = false; renderClue(); }
    else finish(st.score, st.queue.length, st.missed);
  }

  // ---------- results ----------
  function finish(ok, n, missed) {
    phase = 'done'; tag.textContent = 'Finished';
    var tot = S.get('crossword.totals', { puzzles: 0, words: 0 }); tot.puzzles++; tot.words += ok; S.set('crossword.totals', tot);
    var pct = Math.round(100 * ok / n), hints = st.hinted || 0;
    var face = pct === 100 && !hints ? '&#x1F3C6;' : pct >= 80 ? '&#x1F31F;' : pct >= 50 ? '&#x1F44D;' : '&#x1F4AA;';
    var line = pct === 100 && !hints ? 'Perfect crossword!' : pct === 100 ? 'Puzzle complete!' : pct >= 80 ? 'Fantastic!' : pct >= 50 ? 'Good job!' : 'Keep practising!';
    body.innerHTML = '<div class="q-card"><div class="big-emoji">' + face + '</div><h2>' + line + '</h2>' +
      '<div class="stat-row"><div><b>' + ok + '/' + n + '</b><small>Words</small></div>' +
      (phase === 'done' && set.mode === 'grid' ? '<div><b>' + hints + '</b><small>Hint letters</small></div>' : '<div><b>' + (n - ok) + '</b><small>Shown</small></div>') +
      '<div><b>' + esc(catName(set.cat)) + '</b><small>Topic</small></div></div>' +
      '<div class="btn-row"><button class="btn cw-start">New puzzle</button><button class="btn alt cw-setup">Change game</button></div>' +
      (missed.length ? '<h3>Words to practise</h3><div class="q-review">' + missed.map(function (q) {
        return '<div class="q-rev-item"><span>' + q.cat.icon + '</span><span>' + q.w + '<br><small>' + esc(q.clue) + '</small></span></div>';
      }).join('') + '</div>' : '') + '</div>';
    body.scrollTop = 0;
  }

  // ---------- input ----------
  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !body.contains(b) || b.disabled) return;
    if (b.hasAttribute('data-mode')) { set.mode = b.getAttribute('data-mode'); S.set('crossword.setup', set); return renderSetup(); }
    if (b.hasAttribute('data-cat')) { set.cat = b.getAttribute('data-cat'); S.set('crossword.setup', set); return renderSetup(); }
    if (b.hasAttribute('data-level')) { set.level = b.getAttribute('data-level'); S.set('crossword.setup', set); return renderSetup(); }
    if (b.classList.contains('cw-start')) return start();
    if (b.classList.contains('cw-setup') || b.classList.contains('cw-new')) return renderSetup();
    if (phase === 'grid') {
      if (b.hasAttribute('data-r')) return tapCell(+b.getAttribute('data-r'), +b.getAttribute('data-c'));
      if (b.hasAttribute('data-k')) return typeLetter(b.getAttribute('data-k'));
      if (b.hasAttribute('data-del')) return backspace();
      if (b.hasAttribute('data-dir')) {
        if (st.act && findWord(st.act[0], st.act[1], st.dir === 'A' ? 'D' : 'A') >= 0) { st.dir = st.dir === 'A' ? 'D' : 'A'; st.wi = findWord(st.act[0], st.act[1], st.dir); renderGrid(); }
        return;
      }
      if (b.hasAttribute('data-step')) {
        var i = st.wi < 0 ? 0 : (st.wi + +b.getAttribute('data-step') + P.words.length) % P.words.length;
        st.tab = P.words[i].dir;
        return selectWord(i);
      }
      if (b.hasAttribute('data-w')) return selectWord(+b.getAttribute('data-w'));
      if (b.hasAttribute('data-tab')) { st.tab = b.getAttribute('data-tab'); return renderGrid(); }
      if (b.classList.contains('cw-check')) return checkAll();
      if (b.classList.contains('cw-hint')) return hintLetter();
    }
    if (phase === 'clue') {
      if (b.hasAttribute('data-k')) return clueType(b.getAttribute('data-k'));
      if (b.hasAttribute('data-del')) { if (!st.locked) { st.input = st.input.slice(0, -1); st.msg = ''; st.cls = ''; renderClue(); } return; }
      if (b.classList.contains('cw-qcheck')) return clueCheck();
      if (b.classList.contains('cw-qskip')) return clueGiveUp(true);
      if (b.classList.contains('cw-qshow')) return clueGiveUp(false);
      if (b.classList.contains('cw-qnext')) return clueNext();
    }
  });
  // A physical keyboard works too (handy in a desktop browser).
  document.addEventListener('keydown', function (e) {
    if (!document.getElementById('screen-crossword').classList.contains('active')) return;
    var k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (phase === 'grid') {
      if (/^[A-Z]$/.test(k)) typeLetter(k); else if (k === 'Backspace') backspace();
    } else if (phase === 'clue') {
      if (/^[A-Z]$/.test(k)) clueType(k);
      else if (k === 'Backspace' && !st.locked) { st.input = st.input.slice(0, -1); renderClue(); }
      else if (k === 'Enter') { if (st.locked) clueNext(); else clueCheck(); }
    }
  });
  document.getElementById('cw-help-btn').addEventListener('click', function () {
    App.modal('<h2>Crossword</h2><p><b>Full grid:</b> tap a square, then type with the keyboard. Tap the same square again (or &#x21C4;) to switch between across and down. Use &#x2039; &#x203A; to jump between clues.</p>' +
      '<p><b>Check</b> shows right squares in green and wrong ones in red. <b>Hint letter</b> fills in one letter of the word you are on.</p>' +
      '<p><b>One clue at a time:</b> read the clue, type the answer, tap Check. Numbers like (3, 5) mean the answer is two words.</p>');
  });

  App.screens.crossword = {
    onShow: function () { if (phase !== 'grid' && phase !== 'clue') renderSetup(); },
    homeSub: function () { var t = S.get('crossword.totals', null); return t && t.words ? t.words + ' words solved' : ''; }
  };
  renderSetup();
})();
