/* Sudoku: generator with unique solutions, three levels, notes, auto-notes, explained hints, mistake checking. */
(function () {
  'use strict';
  var S = App.Store;
  var ROW = [], COL = [], BOX = [], PEERS = [];
  for (var i = 0; i < 81; i++) { ROW[i] = Math.floor(i / 9); COL[i] = i % 9; BOX[i] = Math.floor(ROW[i] / 3) * 3 + Math.floor(COL[i] / 3); }
  var UNITS = { row: [], col: [], box: [] };
  for (var u = 0; u < 9; u++) { UNITS.row[u] = []; UNITS.col[u] = []; UNITS.box[u] = []; }
  for (i = 0; i < 81; i++) { UNITS.row[ROW[i]].push(i); UNITS.col[COL[i]].push(i); UNITS.box[BOX[i]].push(i); }
  for (i = 0; i < 81; i++) {
    var set = {};
    UNITS.row[ROW[i]].concat(UNITS.col[COL[i]], UNITS.box[BOX[i]]).forEach(function (j) { if (j !== i) set[j] = 1; });
    PEERS[i] = Object.keys(set).map(Number);
  }
  var ALL = 0x3FE; // bits 1..9
  function bits(m) { var out = []; for (var d = 1; d <= 9; d++) if (m & (1 << d)) out.push(d); return out; }
  function popc(m) { var n = 0; while (m) { m &= m - 1; n++; } return n; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function candMask(g, i) { var used = 0; var p = PEERS[i]; for (var k = 0; k < p.length; k++) used |= 1 << g[p[k]]; return ALL & ~used; }

  // Count solutions up to `limit` (backtracking, fewest-candidates first).
  function countSolutions(g, limit) {
    var best = -1, bestM = 0, bestC = 10;
    for (var i = 0; i < 81; i++) if (!g[i]) {
      var m = candMask(g, i), c = popc(m);
      if (c === 0) return 0;
      if (c < bestC) { bestC = c; best = i; bestM = m; if (c === 1) break; }
    }
    if (best < 0) return 1;
    var n = 0, ds = bits(bestM);
    for (var k = 0; k < ds.length; k++) {
      g[best] = ds[k];
      n += countSolutions(g, limit - n);
      if (n >= limit) break;
    }
    g[best] = 0;
    return n;
  }
  function fillRandom(g) {
    var best = -1, bestM = 0, bestC = 10;
    for (var i = 0; i < 81; i++) if (!g[i]) { var m = candMask(g, i), c = popc(m); if (c === 0) return false; if (c < bestC) { bestC = c; best = i; bestM = m; } }
    if (best < 0) return true;
    var ds = shuffle(bits(bestM));
    for (var k = 0; k < ds.length; k++) { g[best] = ds[k]; if (fillRandom(g)) return true; }
    g[best] = 0; return false;
  }

  // Logical step finder: naked single, then hidden single. Returns {cell, digit, kind, unit, unitIdx} or null.
  function findSingle(g) {
    var i, m;
    for (i = 0; i < 81; i++) if (!g[i]) { m = candMask(g, i); if (popc(m) === 1) return { cell: i, digit: bits(m)[0], kind: 'naked' }; }
    var kinds = ['box', 'row', 'col'];
    for (var k = 0; k < 3; k++) for (var u = 0; u < 9; u++) {
      var cells = UNITS[kinds[k]][u];
      for (var d = 1; d <= 9; d++) {
        var spots = [], placed = false;
        for (var c = 0; c < 9; c++) { var x = cells[c]; if (g[x] === d) { placed = true; break; } if (!g[x] && (candMask(g, x) & (1 << d))) spots.push(x); }
        if (!placed && spots.length === 1) return { cell: spots[0], digit: d, kind: 'hidden', unit: kinds[k], unitIdx: u };
      }
    }
    return null;
  }
  function solvableBySingles(p) {
    var g = p.slice();
    for (;;) { var s = findSingle(g); if (!s) break; g[s.cell] = s.digit; }
    return g.indexOf(0) < 0;
  }

  var TARGET = { easy: 40, medium: 32, hard: 25 };
  function generate(level) {
    for (var attempt = 0; attempt < 30; attempt++) {
      var sol = new Array(81).fill(0); fillRandom(sol);
      var puz = sol.slice(), order = shuffle(Array.from({ length: 81 }, function (_, i) { return i; }));
      var clues = 81;
      for (var k = 0; k < order.length && clues > TARGET[level]; k++) {
        var i = order[k], j = 80 - i; // symmetric pairs look nicer
        if (!puz[i]) continue;
        var bi = puz[i], bj = puz[j];
        puz[i] = 0; if (j !== i) puz[j] = 0;
        var ok = countSolutions(puz.slice(), 2) === 1;
        if (ok && level !== 'hard' && !solvableBySingles(puz)) ok = false;
        if (ok) clues -= (j !== i && bj) ? 2 : 1; else { puz[i] = bi; puz[j] = bj; }
      }
      var singles = solvableBySingles(puz);
      if (level === 'easy' && clues <= 42) return { puzzle: puz, solution: sol };
      if (level === 'medium' && clues <= 34 && clues >= 28) return { puzzle: puz, solution: sol };
      if (level === 'hard' && clues <= 28 && (!singles || attempt > 6)) return { puzzle: puz, solution: sol };
    }
    return { puzzle: puz, solution: sol };
  }

  // ---------- state ----------
  var st = null; // {level, puzzle, solution, values, notes, time, mistakes, hints, done, solvedByHelp}
  var sel = -1, notesMode = false, undoStack = [], timer = null;
  var gridEl = document.getElementById('s-grid'), padEl = document.getElementById('s-pad'), msgEl = document.getElementById('s-msg');
  var autoCheck = S.get('sudoku.autocheck', true);
  document.getElementById('s-autocheck').checked = autoCheck;
  var LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

  function save() { if (st) S.set('sudoku.game', st); }

  function buildGrid() {
    gridEl.innerHTML = '';
    for (var i = 0; i < 81; i++) {
      var c = document.createElement('div');
      c.className = 'cell'; c.dataset.i = i;
      gridEl.appendChild(c);
    }
    padEl.innerHTML = '';
    for (var d = 1; d <= 9; d++) { var b = document.createElement('button'); b.className = 'num'; b.dataset.d = d; b.innerHTML = d + '<small></small>'; padEl.appendChild(b); }
  }

  function render() {
    if (!st) return;
    var selVal = sel >= 0 ? st.values[sel] : 0;
    var counts = new Array(10).fill(0);
    for (var i = 0; i < 81; i++) {
      var v = st.values[i];
      if (v && v === st.solution[i]) counts[v]++;
      var c = gridEl.children[i];
      var cls = 'cell';
      if (COL[i] === 2 || COL[i] === 5) cls += ' br';
      if (ROW[i] === 2 || ROW[i] === 5) cls += ' bb';
      if (COL[i] === 8) cls += ' c8';
      if (ROW[i] === 8) cls += ' r8';
      if (st.puzzle[i]) cls += ' given';
      if (sel >= 0 && i !== sel && (ROW[i] === ROW[sel] || COL[i] === COL[sel] || BOX[i] === BOX[sel])) cls += ' peer';
      if (selVal && v === selVal && i !== sel) cls += ' same';
      if (i === sel) cls += ' sel';
      if (v && !st.puzzle[i] && v !== st.solution[i] && (autoCheck || st.flagged && st.flagged[i])) cls += ' wrong';
      if (c._extra) cls += ' ' + c._extra;
      c.className = cls;
      if (v) c.textContent = v;
      else if (st.notes[i]) {
        c.innerHTML = '<div class="notes">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (d) {
          return '<span' + (selVal === d && (st.notes[i] & (1 << d)) ? ' class="hl"' : '') + '>' + ((st.notes[i] & (1 << d)) ? d : '') + '</span>'; }).join('') + '</div>';
      } else c.textContent = '';
    }
    padEl.querySelectorAll('.num').forEach(function (b) {
      var d = +b.dataset.d, left = 9 - counts[d];
      b.classList.toggle('gone', left === 0);
      b.querySelector('small').textContent = left ? left + ' left' : '';
    });
    document.getElementById('s-mist').textContent = st.mistakes;
    document.getElementById('s-hints').textContent = st.hints;
    document.getElementById('s-time').textContent = App.fmtTime(st.time);
    document.getElementById('s-mode-tag').textContent = LEVEL_NAME[st.level];
    document.getElementById('s-notes').classList.toggle('on', notesMode);
    document.getElementById('s-notes-state').textContent = notesMode ? 'ON' : 'OFF';
  }

  function msg(html) { msgEl.innerHTML = html || ''; }
  function cellName(i) { return 'row ' + (ROW[i] + 1) + ', column ' + (COL[i] + 1); }

  function startTimer() {
    stopTimer();
    timer = setInterval(function () {
      if (!st || st.done) return;
      if (!document.getElementById('modal').classList.contains('hidden')) return;
      st.time++; document.getElementById('s-time').textContent = App.fmtTime(st.time);
      if (st.time % 5 === 0) save();
    }, 1000);
  }
  function stopTimer() { if (timer) clearInterval(timer); timer = null; }

  function newGame(level) {
    msg('Making a new ' + LEVEL_NAME[level] + ' puzzle…');
    setTimeout(function () {
      var g = generate(level);
      st = { level: level, puzzle: g.puzzle, solution: g.solution, values: g.puzzle.slice(), notes: new Array(81).fill(0),
        time: 0, mistakes: 0, hints: 0, done: false, flagged: {} };
      sel = -1; undoStack = []; notesMode = false;
      var stats = S.get('sudoku.stats', {}); var s = stats[level] || { played: 0, solved: 0, best: null, totalTime: 0 };
      s.played++; stats[level] = s; S.set('sudoku.stats', stats);
      save(); render(); startTimer();
      msg('Tap a square, then tap a number. Stuck? Try <b>Hint</b> or <b>Auto notes</b>.');
    }, 30);
  }

  function newGameDialog() {
    var stats = S.get('sudoku.stats', {});
    var body = App.modal('<h2>New Sudoku</h2><div class="choice-grid">' +
      [['easy', 'Easy', '~40 numbers given'], ['medium', 'Medium', '~32 given'], ['hard', 'Hard', '~25 given']].map(function (x) {
        return '<button class="choice' + (st && st.level === x[0] ? ' on' : '') + '" data-lv="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><h3>Your records</h3><table class="s-stats"><tr><th></th><th>Played</th><th>Solved</th><th>Best time</th></tr>' +
      ['easy', 'medium', 'hard'].map(function (l) { var s = stats[l] || {}; return '<tr><td><b>' + LEVEL_NAME[l] + '</b></td><td>' + (s.played || 0) + '</td><td>' + (s.solved || 0) + '</td><td>' + (s.best ? App.fmtTime(s.best) : '–') + '</td></tr>'; }).join('') +
      '</table>');
    body.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { App.closeModal(); newGame(b.dataset.lv); }; });
  }

  function pushUndo() { undoStack.push({ values: st.values.slice(), notes: st.notes.slice() }); if (undoStack.length > 200) undoStack.shift(); }

  function flash(i, cls) {
    var c = gridEl.children[i]; c._extra = cls; render();
    setTimeout(function () { c._extra = ''; render(); }, 2800);
  }

  function place(d) {
    if (!st || st.done || sel < 0 || st.puzzle[sel]) return;
    if (notesMode) {
      if (st.values[sel]) return;
      pushUndo(); st.notes[sel] ^= (1 << d); save(); render(); return;
    }
    if (st.values[sel] === d) return;
    pushUndo();
    st.values[sel] = d; st.notes[sel] = 0;
    if (st.flagged) delete st.flagged[sel];
    if (d !== st.solution[sel]) {
      if (autoCheck) { st.mistakes++; App.vibrate(120); msg('Oops — <b>' + d + '</b> doesn’t go there. Check its row, column and box.'); }
    } else {
      PEERS[sel].forEach(function (p) { st.notes[p] &= ~(1 << d); }); // tidy notes
      msg('');
      checkUnitDone(sel);
    }
    save(); render(); checkWin();
  }

  function checkUnitDone(i) {
    [UNITS.row[ROW[i]], UNITS.col[COL[i]], UNITS.box[BOX[i]]].forEach(function (cells) {
      if (cells.every(function (x) { return st.values[x] === st.solution[x]; })) cells.forEach(function (x) {
        var c = gridEl.children[x]; c._extra = 'done'; setTimeout(function () { c._extra = ''; }, 600); });
    });
  }

  function checkWin() {
    for (var i = 0; i < 81; i++) if (st.values[i] !== st.solution[i]) return;
    st.done = true; save(); stopTimer();
    var stats = S.get('sudoku.stats', {}); var s = stats[st.level] || { played: 1, solved: 0, best: null, totalTime: 0 };
    var newBest = false;
    if (!st.solvedByHelp) { s.solved++; s.totalTime = (s.totalTime || 0) + st.time; if (!s.best || st.time < s.best) { s.best = st.time; newBest = true; } }
    stats[st.level] = s; S.set('sudoku.stats', stats);
    var hist = S.get('sudoku.history', []);
    hist.push({ t: Date.now(), level: st.level, time: st.time, mistakes: st.mistakes, hints: st.hints, auto: !!st.solvedByHelp });
    S.set('sudoku.history', hist.slice(-200));
    sel = -1; render();
    setTimeout(function () {
      var body = App.modal(st.solvedByHelp ? '<div class="big-emoji">🧩</div><h2>Here is the solution</h2><p style="text-align:center">Try another one — you can do it!</p><div class="btn-row"><button class="btn" id="s-again">New puzzle</button></div>' :
        '<div class="big-emoji">🎉</div><h2>Puzzle solved!</h2><div class="stat-row"><div><b>' + App.fmtTime(st.time) + '</b><small>Time' + (newBest ? ' · New best!' : '') + '</small></div><div><b>' + st.mistakes + '</b><small>Mistakes</small></div><div><b>' + st.hints + '</b><small>Hints</small></div></div>' +
        '<div class="btn-row"><button class="btn" id="s-again">Play again</button></div>');
      body.querySelector('#s-again').onclick = function () { App.closeModal(); newGameDialog(); };
    }, 600);
  }

  function hint() {
    if (!st || st.done) return;
    // 1. point out a wrong number first
    for (var i = 0; i < 81; i++) if (st.values[i] && st.values[i] !== st.solution[i]) {
      sel = i; st.flagged = st.flagged || {}; st.flagged[i] = true; render(); flash(i, 'hintcell');
      msg('Look at ' + cellName(i) + ': <b>' + st.values[i] + '</b> is not right. Erase it and try again.');
      return;
    }
    var g = st.values.slice();
    var s = findSingle(g);
    st.hints++;
    pushUndo();
    if (s) {
      var why;
      if (s.kind === 'naked') {
        why = 'Its row, column and box already use every number except <b>' + s.digit + '</b>, so it must be <b>' + s.digit + '</b>.';
      } else {
        var where = s.unit === 'box' ? 'this 3×3 box' : s.unit === 'row' ? 'row ' + (s.unitIdx + 1) : 'column ' + (s.unitIdx + 1);
        why = 'In ' + where + ', <b>' + s.digit + '</b> can only fit in this one square.';
      }
      st.values[s.cell] = s.digit; st.notes[s.cell] = 0;
      PEERS[s.cell].forEach(function (p) { st.notes[p] &= ~(1 << s.digit); });
      sel = s.cell; msg('💡 ' + why);
      flash(s.cell, 'hintcell');
    } else {
      // tricky position: reveal the square with the fewest options
      var best = -1, bc = 10;
      for (i = 0; i < 81; i++) if (!g[i]) { var c = popc(candMask(g, i)); if (c < bc) { bc = c; best = i; } }
      st.values[best] = st.solution[best]; st.notes[best] = 0;
      PEERS[best].forEach(function (p) { st.notes[p] &= ~(1 << st.solution[best]); });
      sel = best;
      msg('💡 This is a tricky one! Only ' + bits(candMask(g, best)).join(' or ') + ' could go here — the answer is <b>' + st.solution[best] + '</b>.');
      flash(best, 'hintcell');
    }
    save(); render(); checkWin();
  }

  // ---------- wiring ----------
  buildGrid();
  gridEl.addEventListener('click', function (e) { var c = e.target.closest('.cell'); if (!c) return; sel = +c.dataset.i; render(); });
  padEl.addEventListener('click', function (e) { var b = e.target.closest('.num'); if (b) place(+b.dataset.d); });
  document.getElementById('s-erase').onclick = function () {
    if (!st || st.done || sel < 0 || st.puzzle[sel]) return;
    if (!st.values[sel] && !st.notes[sel]) return;
    pushUndo(); st.values[sel] = 0; st.notes[sel] = 0; if (st.flagged) delete st.flagged[sel]; save(); render(); msg('');
  };
  document.getElementById('s-undo').onclick = function () {
    if (!st || st.done || !undoStack.length) return;
    var u = undoStack.pop(); st.values = u.values; st.notes = u.notes; save(); render();
  };
  document.getElementById('s-notes').onclick = function () { notesMode = !notesMode; render(); msg(notesMode ? 'Notes on: tap numbers to pencil in ideas.' : ''); };
  document.getElementById('s-autonotes').onclick = function () {
    if (!st || st.done) return;
    pushUndo();
    var g = st.values.map(function (v, i) { return v === st.solution[i] ? v : 0; });
    for (var i = 0; i < 81; i++) if (!st.values[i]) st.notes[i] = candMask(g, i);
    save(); render(); msg('✨ Every empty square now shows the numbers that could fit. Look for squares with only one!');
  };
  document.getElementById('s-hint').onclick = hint;
  document.getElementById('s-new-btn').onclick = newGameDialog;
  document.getElementById('s-autocheck').onchange = function (e) { autoCheck = e.target.checked; S.set('sudoku.autocheck', autoCheck); render(); };
  document.getElementById('s-check').onclick = function () {
    if (!st || st.done) return;
    var wrong = 0, empty = 0; st.flagged = {};
    for (var i = 0; i < 81; i++) { if (!st.values[i]) empty++; else if (st.values[i] !== st.solution[i]) { wrong++; st.flagged[i] = true; } }
    save(); render();
    msg(wrong ? 'Found <b>' + wrong + '</b> square' + (wrong > 1 ? 's' : '') + ' that need fixing (in red).' : 'Everything so far is correct! ' + empty + ' squares to go. 👍');
  };
  document.getElementById('s-solve').onclick = function () {
    if (!st || st.done) return;
    var body = App.modal('<h2>Show the whole answer?</h2><p style="text-align:center">This puzzle won’t count as solved.</p><div class="btn-row"><button class="btn" id="s-yes">Show answer</button><button class="btn alt" id="s-no">Keep trying</button></div>');
    body.querySelector('#s-yes').onclick = function () { App.closeModal(); pushUndo(); st.values = st.solution.slice(); st.solvedByHelp = true; render(); checkWin(); };
    body.querySelector('#s-no').onclick = App.closeModal;
  };
  document.getElementById('s-help-btn').onclick = function () {
    App.modal('<h2>How to play Sudoku</h2><p>Fill every square so that each <b>row</b>, each <b>column</b> and each <b>3×3 box</b> has the numbers <b>1 to 9</b> exactly once.</p>' +
      '<h3>Helpers</h3><p><b>Notes</b> — turn on to pencil in small numbers you are thinking about.</p>' +
      '<p><b>Auto notes</b> — fills in every possible number for each empty square. A square with just one note is the answer!</p>' +
      '<p><b>Hint</b> — fills in one square and explains why it has to be that number.</p>' +
      '<p><b>Show mistakes</b> — wrong numbers turn red straight away. Turn it off for a challenge, then use <b>Check board</b>.</p>' +
      '<p><b>Highlights</b> — tapping a square lights up its row, column and box, and every matching number.</p>' +
      '<p>The small number under each button shows how many of that number are still left to place.</p>');
  };
  document.addEventListener('keydown', function (e) {
    if (!document.getElementById('screen-sudoku').classList.contains('active')) return;
    if (/^[1-9]$/.test(e.key)) place(+e.key);
  });

  App.screens.sudoku = {
    onShow: function () {
      if (!st) st = S.get('sudoku.game', null);
      if (!st || st.done) { if (!st) { buildGrid(); } newGameDialog(); if (st) render(); }
      else { render(); startTimer(); msg(''); }
    },
    onHide: function () { save(); stopTimer(); },
    homeSub: function () {
      var g = S.get('sudoku.game', null), stats = S.get('sudoku.stats', {}), n = 0;
      Object.keys(stats).forEach(function (k) { n += stats[k].solved || 0; });
      return (g && !g.done ? LEVEL_NAME[g.level] + ' puzzle in progress · ' : '') + n + ' puzzles solved';
    }
  };
  App.sudoku = { generate: generate, countSolutions: countSolutions, solvableBySingles: solvableBySingles };
})();
