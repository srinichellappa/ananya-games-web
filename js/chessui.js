/* Chess: Ananya vs computer (easy / medium / hard, play white or black), puzzles by theme
   (mate in 1/2/3, forks, pins, sacrifices, castling, promotion…), the Pawn Game, and a choice of
   board colours and piece styles. */
(function () {
  'use strict';
  var S = App.Store;
  var boardEl = document.getElementById('c-board');
  var statusEl = document.getElementById('c-status');
  var chess = new Chess();
  var tab = 'play';
  var settings = S.get('chess.settings', { level: 'medium', color: 'w' });
  var myColor = 'w', flipped = false, selected = null, legalTargets = [], hintSqs = [], thinking = false, over = false;
  var lastMove = null;
  var puzzleIdx = S.get('chess.puzzleIdx', 0), puzzleSolved = S.get('chess.puzzleSolved', {}), puzzleDone = false, puzzleTries = 0;
  var LEVEL_NAME = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

  // ---------- board colours and piece styles ----------
  // Textured boards are whole-board pictures (img/boards/); the others are two flat colours.
  var BOARDS = [['wood', 'Wood', 'tex'], ['ocean', 'Ocean', 'tex'], ['candy', 'Candy', 'tex'], ['marble', 'Marble', 'tex'], ['glass', 'Glass', 'tex'], ['galaxy', 'Galaxy', 'tex'],
    ['sand', 'Desert Sand', 'tex'], ['ice', 'Ice', 'tex'], ['grass', 'Garden', 'tex'], ['stone', 'Castle Stone', 'tex'], ['lava', 'Lava', 'tex'], ['rainbow', 'Rainbow', 'tex'],
    ['brown', 'Classic', '#f0d9b5', '#b58863'], ['green', 'Green', '#eeeed2', '#769656'], ['blue', 'Blue', '#dee3e6', '#8ca2ad'],
    ['sky', 'Sky', '#dbeefa', '#4f8fcf'], ['purple', 'Purple', '#ece4fa', '#9a7ed6'], ['pink', 'Pink', '#fde4ee', '#e8869f'],
    ['mint', 'Mint', '#e3f6ec', '#66b98c'], ['orange', 'Orange', '#fde8cc', '#e3974f'], ['grey', 'Grey', '#e3e3e3', '#9a9a9a'], ['night', 'Night', '#9aa6b8', '#4a5568'],
    ['coral', 'Coral', '#ffe3d8', '#f07a5a'], ['teal', 'Teal', '#dff5f2', '#2f9e93'], ['lemon', 'Lemon', '#fffbe0', '#e6c32e'], ['lavender', 'Lavender', '#f2ecfb', '#b39ddb'],
    ['choco', 'Chocolate', '#f3e2cf', '#7b4a2a'], ['tourney', 'Tournament', '#e8edf4', '#3d5a80']];
  // Materials are made by tools/make_chess_materials.py; styles are piece sets from Lichess.
  var SETS = [['plastic', 'Plastic', 'mat'], ['wood', 'Wood', 'mat'], ['glass', 'Glass', 'mat'], ['metal', 'Gold & Silver', 'mat'], ['marble', 'Marble', 'mat'],
    ['ocean', 'Ocean', 'mat'], ['candy', 'Candy', 'mat'], ['neon', 'Neon', 'mat'], ['galaxy', 'Galaxy', 'mat'],
    ['classic', 'Classic'], ['standard', 'Standard'], ['toy', 'Toy'], ['cute', 'Cute'], ['pixel', 'Pixel'], ['merida', 'Merida'],
    ['maestro', 'Maestro'], ['california', 'California'], ['gioco', 'Gioco'], ['celtic', 'Celtic'], ['fantasy', 'Fantasy'],
    ['chessnut', 'Chessnut'], ['tatiana', 'Tatiana'], ['staunty', 'Staunty'], ['fresca', 'Fresca'], ['cardinal', 'Cardinal'], ['dubrovny', 'Dubrovny'],
    ['anarcandy', 'Anarcandy'], ['caliente', 'Caliente'], ['cooke', 'Cooke'], ['spatial', 'Spatial'], ['shapes', 'Shapes'], ['papercut', 'Papercut'],
    ['totoy', 'Totoy'], ['xkcd', 'Doodle'], ['kiwen-suwi', 'Kiwen Suwi']];
  var style = S.get('chess.style', { board: 'brown', pieces: 'classic' });
  function pieceHtml(set, color, type) {
    if (set === 'classic') return '<svg viewBox="0 0 40 40"><use href="#' + color + type.toLowerCase() + '"/></svg>';
    return '<img class="pc" src="img/pieces/' + set + '/' + color + type.toUpperCase() + '.svg" alt="">';
  }
  function svgPiece(color, type) { return pieceHtml(style.pieces, color, type); }
  function applyStyle() { boardEl.setAttribute('data-bt', style.board); }
  function styleDialog() {
    function boardBtn(b) {
      var mini = b[2] === 'tex' ? '<span class="st-mini tex" data-bt="' + b[0] + '"></span>'
        : '<span class="st-mini" style="--l:' + b[2] + ';--d:' + b[3] + '"><i></i><i></i><i></i><i></i></span>';
      return '<button class="st-b' + (b[0] === style.board ? ' on' : '') + '" data-b="' + b[0] + '">' + mini + b[1] + '</button>';
    }
    function setBtn(x) {
      return '<button class="st-p' + (x[0] === style.pieces ? ' on' : '') + '" data-p="' + x[0] + '"><span class="st-pv" data-bt="' + style.board + '"><span>' +
        pieceHtml(x[0], 'w', 'N') + '</span><span>' + pieceHtml(x[0], 'b', 'Q') + '</span></span>' + x[1] + '</button>';
    }
    var body = App.modal('<h2>Board &amp; pieces</h2>' +
      '<h3>Boards</h3><div class="st-boards">' + BOARDS.filter(function (b) { return b[2] === 'tex'; }).map(boardBtn).join('') + '</div>' +
      '<h3 class="st-sub">Colours</h3><div class="st-boards">' + BOARDS.filter(function (b) { return b[2] !== 'tex'; }).map(boardBtn).join('') + '</div>' +
      '<h3>Piece materials</h3><div class="st-sets">' + SETS.filter(function (x) { return x[2] === 'mat'; }).map(setBtn).join('') + '</div>' +
      '<h3 class="st-sub">Piece styles</h3><div class="st-sets">' + SETS.filter(function (x) { return x[2] !== 'mat'; }).map(setBtn).join('') + '</div>' +
      '<div class="btn-row"><button class="btn" id="st-done">Done</button></div>');
    body.querySelectorAll('[data-b]').forEach(function (b) {
      b.onclick = function () {
        style.board = b.dataset.b; S.set('chess.style', style); applyStyle(); render();
        body.querySelectorAll('[data-b]').forEach(function (x) { x.classList.toggle('on', x === b); });
        body.querySelectorAll('.st-pv').forEach(function (x) { x.setAttribute('data-bt', style.board); });
      };
    });
    body.querySelectorAll('[data-p]').forEach(function (b) {
      b.onclick = function () {
        style.pieces = b.dataset.p; S.set('chess.style', style); render();
        body.querySelectorAll('[data-p]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    body.querySelector('#st-done').onclick = App.closeModal;
  }
  document.getElementById('c-style-btn').onclick = styleDialog;

  // ---------- board ----------
  var squares = {};
  function buildBoard() {
    boardEl.innerHTML = ''; squares = {}; applyStyle();
    var bottomIsWhite = (myColor === 'w') !== flipped;
    for (var row = 0; row < 8; row++) {
      for (var col = 0; col < 8; col++) {
        var file = bottomIsWhite ? col : 7 - col, rank = bottomIsWhite ? 7 - row : row;
        var name = 'abcdefgh'[file] + (rank + 1);
        var d = document.createElement('div');
        d.className = 'sq ' + ((file + rank) % 2 ? 'l' : 'd');
        d.dataset.sq = name;
        squares[name] = d;
        boardEl.appendChild(d);
        d._coords = (row === 7 ? '<span class="coord f">' + 'abcdefgh'[file] + '</span>' : '') + (col === 0 ? '<span class="coord r">' + (rank + 1) + '</span>' : '');
      }
    }
  }

  function kingSquare(color) {
    var b = chess.board();
    for (var r = 0; r < 8; r++) for (var f = 0; f < 8; f++) { var p = b[r][f]; if (p && p.type === 'k' && p.color === color) return 'abcdefgh'[f] + (8 - r); }
    return null;
  }

  function render() {
    var checkSq = chess.in_check() ? kingSquare(chess.turn()) : null;
    Object.keys(squares).forEach(function (n) {
      var d = squares[n], p = chess.get(n);
      var cls = 'sq ' + (d.classList.contains('l') ? 'l' : 'd');
      if (lastMove && (lastMove.from === n || lastMove.to === n)) cls += ' last';
      if (selected === n) cls += ' selected';
      if (n === checkSq) cls += ' check';
      if (hintSqs.indexOf(n) >= 0) cls += ' hint';
      d.className = cls;
      var html = d._coords + (p ? svgPiece(p.color, p.type.toUpperCase()) : '');
      if (legalTargets.indexOf(n) >= 0) html += p ? '<span class="ring"></span>' : '<span class="dot"></span>';
      d.innerHTML = html;
    });
    renderPlayers();
  }

  function renderPlayers() {
    var topName = document.getElementById('c-top-name'), botName = document.getElementById('c-bot-name');
    var bottomColor = flipped ? (myColor === 'w' ? 'b' : 'w') : myColor;
    var label = function (c) {
      if (tab === 'puzzle') return c === myColor ? 'Ananya' : 'Opponent';
      if (tab === 'pawns') return c === myColor ? 'Ananya' : 'Computer (' + LEVEL_NAME[pawnSet.level] + ')';
      return c === myColor ? 'Ananya' : 'Computer (' + LEVEL_NAME[settings.level] + ')';
    };
    botName.textContent = label(bottomColor) + (bottomColor === 'w' ? ' · White' : ' · Black');
    topName.textContent = label(bottomColor === 'w' ? 'b' : 'w') + (bottomColor === 'w' ? ' · Black' : ' · White');
    botName.classList.toggle('turn', !over && chess.turn() === bottomColor);
    topName.classList.toggle('turn', !over && chess.turn() !== bottomColor);
    // captured material
    var start = tab === 'pawns' ? { p: 8, n: 0, b: 0, r: 0, q: 0 } : { p: 8, n: 2, b: 2, r: 2, q: 1 }, vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    var have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    chess.board().forEach(function (r) { r.forEach(function (p) { if (p && p.type !== 'k') have[p.color][p.type]++; }); });
    function caps(capturer) { // pieces of the other colour that are missing
      var other = capturer === 'w' ? 'b' : 'w', html = '', mat = 0;
      ['q', 'r', 'b', 'n', 'p'].forEach(function (t) { var n = Math.max(0, start[t] - have[other][t]); for (var i = 0; i < n; i++) html += svgPiece(other, t.toUpperCase()); });
      ['q', 'r', 'b', 'n', 'p'].forEach(function (t) { mat += (have[capturer][t] - have[other][t]) * vals[t]; });
      return html + (mat > 0 ? '<span class="adv">+' + mat + '</span>' : '');
    }
    if (tab === 'puzzle') { document.getElementById('c-bot-caps').innerHTML = ''; document.getElementById('c-top-caps').innerHTML = ''; return; }
    document.getElementById('c-bot-caps').innerHTML = caps(bottomColor);
    document.getElementById('c-top-caps').innerHTML = caps(bottomColor === 'w' ? 'b' : 'w');
  }

  function setStatus(t, cls) { statusEl.textContent = t; statusEl.className = 'c-status' + (cls ? ' ' + cls : ''); }

  // ---------- input ----------
  boardEl.addEventListener('click', function (e) {
    var d = e.target.closest('.sq'); if (!d) return;
    onSquare(d.dataset.sq);
  });

  function canMove() {
    if (thinking || over) return false;
    if (tab === 'puzzle') return !puzzleDone;
    return chess.turn() === myColor;   // play and pawn game
  }

  function onSquare(sq) {
    if (!canMove()) return;
    var p = chess.get(sq);
    if (selected && legalTargets.indexOf(sq) >= 0) return tryMove(selected, sq);
    if (p && p.color === chess.turn()) {
      selected = sq;
      legalTargets = chess.moves({ square: sq, verbose: true }).map(function (m) { return m.to; });
    } else { selected = null; legalTargets = []; }
    render();
  }

  function tryMove(from, to) {
    var moves = chess.moves({ square: from, verbose: true }).filter(function (m) { return m.to === to; });
    if (!moves.length) return;
    if (moves[0].flags.indexOf('p') >= 0) {
      var color = chess.turn();
      var body = App.modal('<h2>Promote to…</h2><div class="promo-row">' + ['q', 'r', 'b', 'n'].map(function (t) {
        return '<button data-pr="' + t + '">' + svgPiece(color, t.toUpperCase()) + '</button>'; }).join('') + '</div>');
      body.querySelectorAll('[data-pr]').forEach(function (b) { b.onclick = function () { App.closeModal(); doMove({ from: from, to: to, promotion: b.dataset.pr }); }; });
      return;
    }
    doMove({ from: from, to: to });
  }

  function doMove(m) {
    var res = chess.move(m);
    if (!res) return;
    lastMove = { from: res.from, to: res.to };
    selected = null; legalTargets = []; hintSqs = [];
    render();
    if (tab === 'puzzle') return afterPuzzleMove(res);
    if (tab === 'pawns') return afterPawnMove();
    saveGame();
    if (checkGameOver()) return;
    computerMove();
  }

  // ---------- play vs computer ----------
  function computerMove() {
    if (chess.turn() === myColor || over) return;
    thinking = true;
    setStatus('Computer is thinking', 'thinking');
    updateButtons();
    var fen = chess.fen();
    setTimeout(function () {
      var t0 = Date.now();
      var m = ChessEngine.bestMove(fen, settings.level);
      var wait = Math.max(0, 450 - (Date.now() - t0)); // small pause so the move is easy to follow
      setTimeout(function () {
        thinking = false;
        if (tab !== 'play' || chess.fen() !== fen) return;
        if (m) { var res = chess.move(m); if (res) lastMove = { from: res.from, to: res.to }; }
        saveGame(); render();
        if (!checkGameOver()) setStatus(chess.in_check() ? 'Check! Your move' : 'Your move');
        updateButtons();
      }, wait);
    }, 60);
  }

  function checkGameOver() {
    if (!chess.game_over()) { setStatus(chess.turn() === myColor ? (chess.in_check() ? 'Check! Your move' : 'Your move') : ''); return false; }
    over = true;
    var result, msg;
    if (chess.in_checkmate()) {
      var winner = chess.turn() === 'w' ? 'b' : 'w';
      result = winner === myColor ? 'win' : 'loss';
      msg = result === 'win' ? 'Checkmate! You won! 🎉' : 'Checkmate. The computer won this time.';
    } else {
      result = 'draw';
      msg = chess.in_stalemate() ? 'Stalemate — it’s a draw.' : chess.in_threefold_repetition() ? 'Draw by repetition.' :
        chess.insufficient_material() ? 'Draw — not enough pieces left to checkmate.' : 'Draw (50-move rule).';
    }
    finish(result, msg);
    return true;
  }

  function finish(result, msg) {
    over = true;
    if (settings.practice) return practiceOver(result, msg);
    setStatus(msg);
    var rec = S.get('chess.record', {});
    var r = rec[settings.level] || { win: 0, loss: 0, draw: 0 };
    r[result]++; rec[settings.level] = r; S.set('chess.record', rec);
    var hist = S.get('chess.history', []);
    hist.push({ t: Date.now(), level: settings.level, color: myColor, result: result, moves: chess.history().length });
    S.set('chess.history', hist.slice(-200));
    S.set('chess.game', null);
    renderRecord(); render(); updateButtons();
    setTimeout(function () {
      var body = App.modal('<div class="big-emoji">' + (result === 'win' ? '🏆' : result === 'draw' ? '🤝' : '💪') + '</div><h2>' + App.esc(msg) + '</h2>' +
        (result === 'loss' ? '<p style="text-align:center">Good try! Every game makes you stronger.</p>' : '') +
        '<div class="btn-row"><button class="btn" id="c-again">Play again</button><button class="btn alt" id="c-close">Look at board</button></div>');
      body.querySelector('#c-again').onclick = function () { App.closeModal(); newGameDialog(); };
      body.querySelector('#c-close').onclick = App.closeModal;
    }, 700);
  }

  // ---------- practise a basic checkmate against the computer ----------
  function practiceFen(pieces) {
    var files = 'abcdefgh';
    for (var tries = 0; tries < 500; tries++) {
      var board = {}, sq = function (f, r) { return files[f] + (r + 1); };
      var bk = sq(2 + Math.floor(Math.random() * 4), 2 + Math.floor(Math.random() * 4)); board[bk] = 'k';
      var wk; do { wk = sq(Math.floor(Math.random() * 8), Math.floor(Math.random() * 3)); } while (board[wk] || Math.abs(wk.charCodeAt(0) - bk.charCodeAt(0)) < 2 && Math.abs(+wk[1] - +bk[1]) < 2);
      board[wk] = 'K';
      var used = [];
      pieces.forEach(function (p) {
        var s2; do { s2 = sq(Math.floor(Math.random() * 8), Math.floor(Math.random() * 2)); } while (board[s2]);
        board[s2] = p.toUpperCase(); used.push(s2);
      });
      if (pieces.join('') === 'bb' && ((used[0].charCodeAt(0) + +used[0][1]) % 2) === ((used[1].charCodeAt(0) + +used[1][1]) % 2)) continue;
      var rows = [];
      for (var r = 7; r >= 0; r--) { var row = '', e = 0; for (var f = 0; f < 8; f++) { var p = board[sq(f, r)]; if (p) { if (e) { row += e; e = 0; } row += p; } else e++; } if (e) row += e; rows.push(row); }
      var fen = rows.join('/') + ' w - - 0 1', c = new Chess(fen);
      // black must not be in check (white to move), and it must be a real start
      var flip = new Chess(fen.replace(' w ', ' b '));
      if (!flip.in_check() && !c.game_over() && !c.in_check()) return fen;
    }
    return '8/8/3k4/8/8/8/8/R3K3 w - - 0 1';
  }
  function startPractice(id) {
    // switch to the Play view without touching a saved normal game
    tab = 'play';
    document.querySelectorAll('[data-ctab]').forEach(function (b) { b.classList.toggle('on', b.dataset.ctab === 'play'); });
    document.getElementById('c-actions-play').classList.remove('hidden');
    document.getElementById('c-actions-puzzle').classList.add('hidden');
    document.getElementById('c-actions-pawns').classList.add('hidden');
    thinking = false;
    startGame('hard', 'w', practiceFen(themeOf(id).practice), id);
  }
  function practiceOver(result, msg) {
    var id = settings.practice, moves = Math.ceil(chess.history().length / 2), won = result === 'win';
    setStatus(won ? 'Checkmate in ' + moves + ' moves! 🎉' : msg);
    if (won) { var best = S.get('chess.practiceBest', {}); if (!best[id] || moves < best[id]) { best[id] = moves; S.set('chess.practiceBest', best); } }
    render(); updateButtons();
    setTimeout(function () {
      var best = S.get('chess.practiceBest', {})[id];
      var body = App.modal('<div class="big-emoji">' + (won ? '🏆' : '🤝') + '</div><h2>' + (won ? 'Checkmate in ' + moves + ' moves!' : App.esc(msg)) + '</h2>' +
        '<p style="text-align:center">' + (won ? themeOf(id).name + ' — you did it!' + (best ? ' Your best: ' + best + ' moves.' : '') : 'So close! ' + themeOf(id).about) + '</p>' +
        '<div class="btn-row"><button class="btn" id="c-again">Try another</button><button class="btn alt" id="c-close">Look at board</button></div>');
      body.querySelector('#c-again').onclick = function () { App.closeModal(); startGame('hard', 'w', practiceFen(themeOf(id).practice), id); };
      body.querySelector('#c-close').onclick = App.closeModal;
    }, 700);
  }

  function saveGame() {
    if (tab !== 'play' || settings.practice) return;
    S.set('chess.game', { level: settings.level, color: myColor, fen: settings.fen || null, practice: settings.practice || null, moves: chess.history({ verbose: true }).map(function (m) { return { from: m.from, to: m.to, promotion: m.promotion }; }) });
  }

  function startGame(level, color, fen, practice) {
    settings = { level: level, color: color, fen: fen || null, practice: practice || null }; if (!practice) S.set('chess.settings', { level: level, color: color });
    myColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    chess = fen ? new Chess(fen) : new Chess(); over = false; lastMove = null; selected = null; legalTargets = []; hintSqs = []; flipped = false;
    buildBoard(); updateTag(); render(); saveGame(); renderRecord(); updateButtons();
    if (practice) setStatus('Practice: ' + themeOf(practice).goal + ' Your move!');
    else if (myColor === 'b') computerMove(); else setStatus('Your move — you are White');
  }

  function resumeGame() {
    var g = S.get('chess.game', null);
    if (!g) return false;
    settings.level = g.level; settings.fen = g.fen || null; settings.practice = g.practice || null; myColor = g.color; chess = g.fen ? new Chess(g.fen) : new Chess(); over = false; flipped = false;
    g.moves.forEach(function (m) { chess.move(m); });
    var h = chess.history({ verbose: true }); lastMove = h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
    buildBoard(); updateTag(); render(); renderRecord(); updateButtons();
    if (!checkGameOver() && chess.turn() !== myColor) computerMove();
    return true;
  }

  function newGameDialog() {
    var lv = settings.level, col = settings.color;
    var body = App.modal('<h2>New game</h2><h3>Computer level</h3><div class="choice-grid">' +
      [['easy', 'Easy', 'Just learning'], ['medium', 'Medium', 'A good game'], ['hard', 'Hard', 'Really tough']].map(function (x) {
        return '<button class="choice' + (lv === x[0] ? ' on' : '') + '" data-lv="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><h3>Ananya plays</h3><div class="choice-grid">' +
      [['w', 'White', 'moves first'], ['b', 'Black', 'moves second'], ['random', 'Surprise', 'random']].map(function (x) {
        return '<button class="choice' + (col === x[0] ? ' on' : '') + '" data-col="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><div class="btn-row"><button class="btn" id="c-start">Start game</button></div>');
    body.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { lv = b.dataset.lv; body.querySelectorAll('[data-lv]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    body.querySelectorAll('[data-col]').forEach(function (b) { b.onclick = function () { col = b.dataset.col; body.querySelectorAll('[data-col]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    body.querySelector('#c-start').onclick = function () { App.closeModal(); startGame(lv, col); };
  }

  function updateTag() {
    document.getElementById('c-mode-tag').textContent = tab === 'puzzle' ? themeOf(pzTheme).name : tab === 'pawns' ? (pawnSet.kings !== false ? 'K+P · ' : 'Pawns · ') + LEVEL_NAME[pawnSet.level] : settings.practice ? 'Practice' : LEVEL_NAME[settings.level];
    document.getElementById('p-theme-row').classList.toggle('hidden', tab !== 'puzzle');
    if (tab === 'puzzle') document.getElementById('p-theme').innerHTML = themeOf(pzTheme).icon + ' ' + themeOf(pzTheme).name + ' <span>▾ change</span>';
    document.getElementById('p-practice').classList.toggle('hidden', !(tab === 'puzzle' && themeOf(pzTheme).practice));
    document.getElementById('p-lesson').classList.toggle('hidden', !(tab === 'puzzle' && LESSONS[pzTheme]));
  }

  function renderRecord() {
    var el = document.getElementById('c-record');
    if (tab === 'puzzle') {
      var list = listFor(pzTheme), i = pzIdx[pzTheme] || 0;
      el.textContent = 'Puzzle ' + (i + 1) + ' of ' + list.length + (cur && cur.r ? ' · ' + level(cur.r) : '') + ' · Solved ' + solvedIn(pzTheme) + ' / ' + list.length;
      return;
    }
    if (tab === 'pawns') {
      var pr = S.get('chess.pawnRecord', {});
      el.innerHTML = 'Pawn Game — ' + ['easy', 'medium', 'hard'].map(function (l) {
        var r = pr[l] || { win: 0, loss: 0, draw: 0 };
        return LEVEL_NAME[l] + ': <b>' + r.win + 'W</b> ' + r.loss + 'L ' + r.draw + 'D';
      }).join(' &nbsp;·&nbsp; ');
      return;
    }
    var rec = S.get('chess.record', {});
    el.innerHTML = ['easy', 'medium', 'hard'].map(function (l) {
      var r = rec[l] || { win: 0, loss: 0, draw: 0 };
      return LEVEL_NAME[l] + ': <b>' + r.win + 'W</b> ' + r.loss + 'L ' + r.draw + 'D';
    }).join(' &nbsp;·&nbsp; ');
  }

  function updateButtons() {
    document.getElementById('c-undo').disabled = thinking || chess.history().length === 0 || tab !== 'play';
    document.getElementById('c-hint').disabled = thinking || over;
    document.getElementById('c-resign').disabled = thinking || over;
  }

  document.getElementById('c-undo').onclick = function () {
    if (thinking) return;
    if (over) { over = false; }
    chess.undo();
    if (chess.turn() !== myColor) chess.undo();
    if (chess.history().length === 0 && myColor === 'b') { saveGame(); computerMove(); }
    var h = chess.history({ verbose: true }); lastMove = h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
    selected = null; legalTargets = []; hintSqs = [];
    saveGame(); render(); updateButtons();
    if (chess.turn() === myColor) setStatus('Move taken back — your move');
  };
  document.getElementById('c-hint').onclick = function () {
    if (thinking || over || chess.turn() !== myColor) return;
    setStatus('Thinking of a good move', 'thinking');
    setTimeout(function () {
      var m = ChessEngine.hint(chess.fen());
      if (!m) return;
      hintSqs = [m.from, m.to]; render();
      var p = chess.get(m.from);
      var names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
      setStatus('Hint: move your ' + names[p.type] + ' from ' + m.from + ' to ' + m.to);
    }, 50);
  };
  document.getElementById('c-flip').onclick = function () { flipped = !flipped; buildBoard(); render(); };
  document.getElementById('c-resign').onclick = function () {
    if (thinking || over) return;
    var body = App.modal('<h2>Resign this game?</h2><div class="btn-row"><button class="btn" id="c-yes">Yes, resign</button><button class="btn alt" id="c-no">Keep playing</button></div>');
    body.querySelector('#c-yes').onclick = function () { App.closeModal(); finish('loss', 'You resigned.'); };
    body.querySelector('#c-no').onclick = App.closeModal;
  };
  document.getElementById('c-new-btn').onclick = function () { if (tab === 'pawns') return pawnDialog(); if (tab === 'puzzle') { setTab('play'); } newGameDialog(); };

  // ---------- pawn game ----------
  var pawnSet = S.get('chess.pawnSettings', { level: 'easy', color: 'w', kings: true });
  if (pawnSet.kings === undefined) pawnSet.kings = true;
  function savePawn() { S.set('chess.pawnGame', over ? null : { level: pawnSet.level, color: myColor, kings: chess.kings, moves: chess.save() }); }
  function pawnRules(then) {
    var body = App.modal('<div class="big-emoji">♔♙♟♚</div><h2>Pawn Game</h2>' +
      '<p><b>King &amp; pawns:</b> each side has a king and 8 pawns. <b>Pawns only:</b> just the pawns.</p>' +
      '<p>Pawns move like in chess: one square forward (or two on their first move), capturing diagonally. En passant works too. ' +
      'Kings move one square in any direction, can capture pawns, and can\'t move into check.</p>' +
      '<p><b>You win</b> by getting a pawn all the way to the other side, by capturing every enemy pawn, or by checkmate.</p>' +
      '<p>If the player whose turn it is can\'t move at all (and isn\'t in check), it\'s a draw.</p>' +
      '<p><b>Tip:</b> a pawn with no enemy pawns in front of it can only be stopped by the king — race it before the king catches it!</p>' +
      '<div class="btn-row"><button class="btn" id="pw-ok">Got it!</button></div>');
    body.querySelector('#pw-ok').onclick = function () { App.closeModal(); S.set('chess.pawnRulesSeen', true); if (then) then(); };
  }
  function pawnDialog() {
    var lv = pawnSet.level, col = pawnSet.color, kg = pawnSet.kings !== false;
    var body = App.modal('<h2>New pawn game</h2><h3>Game</h3><div class="choice-grid two">' +
      [[true, '♔ King & pawns', 'kings join in'], [false, '♙ Pawns only', 'just the pawns']].map(function (x) {
        return '<button class="choice' + (kg === x[0] ? ' on' : '') + '" data-kg="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><h3>Computer level</h3><div class="choice-grid">' +
      [['easy', 'Easy', 'Just learning'], ['medium', 'Medium', 'A good game'], ['hard', 'Hard', 'Really tough']].map(function (x) {
        return '<button class="choice' + (lv === x[0] ? ' on' : '') + '" data-lv="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><h3>Ananya plays</h3><div class="choice-grid">' +
      [['w', 'White', 'moves first'], ['b', 'Black', 'moves second'], ['random', 'Surprise', 'random']].map(function (x) {
        return '<button class="choice' + (col === x[0] ? ' on' : '') + '" data-col="' + x[0] + '">' + x[1] + '<small>' + x[2] + '</small></button>'; }).join('') +
      '</div><div class="btn-row"><button class="btn" id="pw-start">Start</button><button class="btn alt" id="pw-rules">How to play</button></div>');
    body.querySelectorAll('[data-lv]').forEach(function (b) { b.onclick = function () { lv = b.dataset.lv; body.querySelectorAll('[data-lv]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    body.querySelectorAll('[data-col]').forEach(function (b) { b.onclick = function () { col = b.dataset.col; body.querySelectorAll('[data-col]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    body.querySelectorAll('[data-kg]').forEach(function (b) { b.onclick = function () { kg = b.dataset.kg === 'true'; body.querySelectorAll('[data-kg]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    body.querySelector('#pw-start').onclick = function () { App.closeModal(); pawnStart(lv, col, kg); };
    body.querySelector('#pw-rules').onclick = function () { pawnRules(pawnDialog); };
  }
  function pawnStart(level, color, kings) {
    pawnSet = { level: level, color: color, kings: kings !== false }; S.set('chess.pawnSettings', pawnSet);
    myColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    chess = new PawnGame({ kings: pawnSet.kings }); over = false; lastMove = null; selected = null; legalTargets = []; hintSqs = []; flipped = false;
    buildBoard(); updateTag(); render(); savePawn(); renderRecord(); updatePawnButtons();
    if (myColor === 'b') pawnComputer(); else setStatus('Your move — race a pawn to the other side!');
  }
  function pawnResume() {
    var g = S.get('chess.pawnGame', null);
    if (!g) return false;
    pawnSet.level = g.level; myColor = g.color; chess = PawnGame.load(g.moves, { kings: g.kings === true }); over = false; flipped = false; selected = null; legalTargets = []; hintSqs = [];
    var h = chess.history({ verbose: true }); lastMove = h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
    buildBoard(); updateTag(); render(); renderRecord(); updatePawnButtons();
    if (!pawnOver()) { if (chess.turn() !== myColor) pawnComputer(); else setStatus('Your move'); }
    return true;
  }
  function afterPawnMove() {
    savePawn(); updatePawnButtons();
    if (pawnOver()) return;
    pawnComputer();
  }
  function pawnComputer() {
    if (over || chess.turn() === myColor) return;
    thinking = true; setStatus('Computer is thinking', 'thinking'); updatePawnButtons();
    var game = chess;
    setTimeout(function () {
      var t0 = Date.now(), m = PawnGame.best(game, pawnSet.level), wait = Math.max(0, 450 - (Date.now() - t0));
      setTimeout(function () {
        thinking = false;
        if (tab !== 'pawns' || chess !== game) return;
        if (m) { var r = chess.move(m); if (r) lastMove = { from: r.from, to: r.to }; }
        savePawn(); render(); updatePawnButtons();
        if (!pawnOver()) setStatus(chess.in_check() ? 'Check! Your move' : 'Your move');
      }, wait);
    }, 60);
  }
  function pawnOver() {
    var w = chess.winner(); if (!w) return false;
    over = true;
    var why = chess.reason();
    var result = w === 'draw' ? 'draw' : w === myColor ? 'win' : 'loss';
    var msg = result === 'draw' ? 'Nobody can move — it\'s a draw!' :
      result === 'win' ? ({ promote: 'Your pawn reached the other side — you win! 🎉', pawns: 'You captured every pawn — you win! 🎉', mate: 'Checkmate! You win! 🎉' })[why] :
      ({ promote: 'The computer\'s pawn got through this time.', pawns: 'The computer captured all your pawns.', mate: 'Checkmate — the computer won this time.' })[why];
    var rec = S.get('chess.pawnRecord', {}), r = rec[pawnSet.level] || { win: 0, loss: 0, draw: 0 };
    r[result]++; rec[pawnSet.level] = r; S.set('chess.pawnRecord', rec);
    S.set('chess.pawnGame', null);
    setStatus(msg, result === 'win' ? 'win' : ''); renderRecord(); render(); updatePawnButtons();
    setTimeout(function () {
      var body = App.modal('<div class="big-emoji">' + (result === 'win' ? '🏆' : result === 'draw' ? '🤝' : '💪') + '</div><h2>' + App.esc(msg) + '</h2>' +
        '<div class="btn-row"><button class="btn" id="pw-again">Play again</button><button class="btn alt" id="pw-look">Look at board</button></div>');
      body.querySelector('#pw-again').onclick = function () { App.closeModal(); pawnDialog(); };
      body.querySelector('#pw-look').onclick = App.closeModal;
    }, 700);
    return true;
  }
  function updatePawnButtons() {
    document.getElementById('pw-undo').disabled = thinking || !chess.history || chess.history().length === 0;
    document.getElementById('pw-hint').disabled = thinking || over;
  }
  document.getElementById('pw-undo').onclick = function () {
    if (thinking || tab !== 'pawns') return;
    over = false;
    chess.undo();
    if (chess.turn() !== myColor) chess.undo();
    if (chess.history().length === 0 && myColor === 'b') { savePawn(); pawnComputer(); }
    var h = chess.history({ verbose: true }); lastMove = h.length ? { from: h[h.length - 1].from, to: h[h.length - 1].to } : null;
    selected = null; legalTargets = []; hintSqs = [];
    savePawn(); render(); updatePawnButtons();
    if (chess.turn() === myColor) setStatus('Move taken back — your move');
  };
  document.getElementById('pw-hint').onclick = function () {
    if (thinking || over || chess.turn() !== myColor || tab !== 'pawns') return;
    var m = PawnGame.best(chess, 'hard'); if (!m) return;
    hintSqs = [m.from, m.to]; render();
    setStatus('Hint: move the ' + (chess.get(m.from).type === 'k' ? 'king' : 'pawn') + ' on ' + m.from + ' to ' + m.to);
  };
  document.getElementById('pw-flip').onclick = function () { flipped = !flipped; buildBoard(); render(); };
  document.getElementById('pw-rules').onclick = function () { pawnRules(); };

  // ---------- puzzles ----------
  // Themes: the first set is the original mate-in-one starters; the rest come from the Lichess
  // puzzle database (CC0), from easy to harder. A puzzle's moves start with the opponent's move
  // (played for you), then alternate: your move, their reply, your move…
  var PZ = window.CHESS_PZ || {};
  var THEMES = [
    { g: 'Checkmates', id: 'classic', name: 'Mate in 1 · Starters', icon: '♔', goal: 'Find checkmate in one move!', about: 'Famous easy checkmates to begin with.' },
    { g: 'Checkmates', id: 'mate1', name: 'Mate in 1', icon: '♕', goal: 'Find checkmate in one move!', about: 'One move to checkmate.' },
    { g: 'Checkmates', id: 'mate2', name: 'Mate in 2', icon: '♖', goal: 'Find checkmate in two moves!', about: 'Your move, their reply, then checkmate.' },
    { g: 'Checkmates', id: 'mate3', name: 'Mate in 3', icon: '♜', goal: 'Find checkmate in three moves!', about: 'Plan three moves ahead.' },
    { g: 'Checkmates', id: 'backrank', name: 'Back-rank mate', icon: '♚', goal: 'Checkmate the king trapped on its back row!', about: 'The king is stuck behind its own pawns.' },
    { g: 'Checkmates', id: 'smother', name: 'Smothered mate', icon: '♞', goal: 'Find the smothered mate with a knight!', about: 'A knight mates a king boxed in by its own pieces.' },
    { g: 'Tactics', id: 'forkN', name: 'Knight fork', icon: '♘', goal: 'Find a knight fork — attack two pieces at once!', about: 'A knight attacks two pieces at the same time.' },
    { g: 'Tactics', id: 'forkQ', name: 'Queen fork', icon: '♕', goal: 'Find a queen fork — attack two pieces at once!', about: 'The queen attacks two pieces at the same time.' },
    { g: 'Tactics', id: 'forkO', name: 'Pawn, bishop & rook forks', icon: '♙', goal: 'Find the fork — attack two pieces at once!', about: 'Forks by the other pieces, even pawns.' },
    { g: 'Tactics', id: 'pin', name: 'Pin', icon: '📌', goal: 'Use a pin to win!', about: 'A piece can’t move without exposing a bigger one behind it.' },
    { g: 'Tactics', id: 'skewer', name: 'Skewer', icon: '🍢', goal: 'Find the skewer!', about: 'Attack a big piece; when it moves, take the one behind.' },
    { g: 'Tactics', id: 'discover', name: 'Discovered attack', icon: '💥', goal: 'Find the discovered attack!', about: 'Move one piece out of the way to unleash another.' },
    { g: 'Tactics', id: 'double', name: 'Double check', icon: '‼', goal: 'Find the double check!', about: 'Two pieces give check at once — only the king can move.' },
    { g: 'Tactics', id: 'sacQ', name: 'Queen sacrifice', icon: '♛', goal: 'Give up your queen to win something even better!', about: 'Sacrifice the queen to checkmate or win more.' },
    { g: 'Tactics', id: 'sacR', name: 'Rook sacrifice', icon: '♜', goal: 'Give up a rook to break through!', about: 'Sacrifice a rook to open up the king or win more.' },
    { g: 'Tactics', id: 'hanging', name: 'Hanging piece', icon: '🎯', goal: 'Win the piece that isn’t protected!', about: 'Spot an unprotected piece and take it.' },
    { g: 'Defender manipulation', id: 'removeDef', name: 'Removing the defender', icon: '🛡', goal: 'Take away the piece that’s guarding!', about: 'Capture or chase the defender, then win what it protected.' },
    { g: 'Defender manipulation', id: 'deflection', name: 'Deflection', icon: '↪', goal: 'Lure a defender away from its job!', about: 'Force a guard to move away from what it protects.' },
    { g: 'Defender manipulation', id: 'overload', name: 'Overloading', icon: '🏋', goal: 'One defender, two jobs — overload it!', about: 'A piece guarding two things can’t do both.' },
    { g: 'Defender manipulation', id: 'interfere', name: 'Interference', icon: '🚧', goal: 'Block the line between two enemy pieces!', about: 'Put a piece in the way so a defender can’t help.' },
    { g: 'Hidden & line tactics', id: 'discCheck', name: 'Discovered check', icon: '🔦', goal: 'Move a piece out of the way to give check!', about: 'Uncover a check — your moving piece gets a free move.' },
    { g: 'Hidden & line tactics', id: 'battery', name: 'Battery', icon: '🔋', goal: 'Line up two pieces and strike!', about: 'Two pieces on the same line, one backing the other up.' },
    { g: 'Hidden & line tactics', id: 'xray', name: 'X-ray attack', icon: '🩻', goal: 'Attack straight through a piece!', about: 'A piece’s power goes through another piece on its line.' },
    { g: 'Hidden & line tactics', id: 'clearance', name: 'Clearance sacrifice', icon: '🧹', goal: 'Clear the way for another piece!', about: 'Move (or give up) a piece that’s blocking a better one.' },
    { g: 'Lures, traps & tempo', id: 'decoy', name: 'Decoy (attraction)', icon: '🧲', goal: 'Lure an enemy piece onto a bad square!', about: 'Force a piece, often the king, to a square where it gets hit.' },
    { g: 'Lures, traps & tempo', id: 'trapped', name: 'Trapped piece', icon: '🪤', goal: 'Trap a piece that has nowhere to run!', about: 'Attack a piece with no safe squares left.' },
    { g: 'Lures, traps & tempo', id: 'zwischen', name: 'Zwischenzug', icon: '⏸', goal: 'Don’t recapture yet — find the in-between move!', about: 'Play a stronger move first, then take back.' },
    { g: 'Lures, traps & tempo', id: 'desperado', name: 'Desperado', icon: '🤠', goal: 'Your piece is lost anyway — make it count!', about: 'A doomed piece grabs something before it’s taken.' },
    { g: 'King attacks & classic mates', id: 'f2f7', name: 'f2/f7 weakness', icon: '🎯', goal: 'Attack the weak f7 (or f2) square!', about: 'Next to the king and guarded only by the king.' },
    { g: 'King attacks & classic mates', id: 'rook7', name: 'Rooks on the 7th', icon: '♖', goal: 'Get your rook to the 7th row and attack!', about: 'A rook on the 7th eats pawns and traps the king.' },
    { g: 'King attacks & classic mates', id: 'arabian', name: 'Arabian mate', icon: '🐪', goal: 'Mate with a rook and a knight in the corner!', about: 'The knight guards the rook next to the cornered king.' },
    { g: 'King attacks & classic mates', id: 'earlyMate', name: 'Scholar’s & Légal’s mates', icon: '🎓', goal: 'Find the early checkmate on f7 (or f2)!', about: 'Quick mates in the opening that target f7.' },
    { g: 'Endgames & game-savers', id: 'underpromo', name: 'Underpromotion', icon: '♘', goal: 'Promote — but not always to a queen!', about: 'Sometimes a knight or rook is the right choice.' },
    { g: 'Endgames & game-savers', id: 'opposition', name: 'Opposition & zugzwang', icon: '♚', goal: 'Make the move that leaves them stuck!', about: 'Kings face off; whoever has to move loses ground.' },
    { g: 'Endgames & game-savers', id: 'perpetual', name: 'Perpetual check', icon: '🔁', goal: 'Losing? Keep checking to save a draw!', about: 'Check, check, check — the king can never escape.' },
    { g: 'Endgames & game-savers', id: 'stalemate', name: 'Stalemate trick', icon: '🤝', goal: 'Save the game with a stalemate!', about: 'Leave the side to move with no legal moves — it’s a draw.' },
    { g: 'Basic endgame checkmates', id: 'ladder', name: 'Ladder mate', icon: '🪜', goal: 'Climb the ladder: two heavy pieces take turns checking!', about: 'Two rooks (or queen + rook) push the king to the edge, one row at a time.', practice: ['r', 'r'] },
    { g: 'Basic endgame checkmates', id: 'kq', name: 'King + queen mate', icon: '♕', goal: 'Checkmate with your king and queen!', about: 'Box the king in with the queen, bring your king, then mate.', practice: ['q'] },
    { g: 'Basic endgame checkmates', id: 'kr', name: 'King + rook mate', icon: '♖', goal: 'Checkmate with your king and rook!', about: 'The rook cuts the king off; your king helps push it to the edge.', practice: ['r'] },
    { g: 'Basic endgame checkmates', id: 'bb', name: 'Two bishops mate', icon: '♗', goal: 'Checkmate with your two bishops!', about: 'Side-by-side bishops make a wall; drive the king into a corner.', practice: ['b', 'b'] },
    { g: 'Core opening principles', id: 'center', name: 'Control the center', icon: '🎯', goal: 'Put a pawn in the center!', about: 'Pawns on d4, e4, d5 and e5 give your pieces room.', opening: true },
    { g: 'Core opening principles', id: 'develop', name: 'Develop minor pieces', icon: '🐴', goal: 'Bring a knight or bishop into the game!', about: 'Get knights and bishops off the back row early — knights not on the edge.', opening: true },
    { g: 'Core opening principles', id: 'castle', name: 'Castle early', icon: '🏰', goal: 'Keep your king safe — castle!', about: 'Tuck the king away and bring a rook toward the middle.', opening: true },
    { g: 'Core opening principles', id: 'connect', name: 'Connect your rooks', icon: '🔗', goal: 'Clear the back row so your rooks protect each other!', about: 'Move the last piece between your rooks off the back row.', opening: true },
    { g: 'Special moves', id: 'castling', name: 'Castling', icon: '🏰', goal: 'Castling is part of the answer!', about: 'Tap the king, then the square two steps to the side.' },
    { g: 'Special moves', id: 'promotion', name: 'Pawn promotion', icon: '👑', goal: 'Promote a pawn to win!', about: 'A pawn that reaches the end becomes a new piece.' },
    { g: 'Special moves', id: 'enpassant', name: 'En passant', icon: '🥷', goal: 'Capture en passant!', about: 'A pawn captures a pawn that just jumped two squares past it.' }
  ].filter(function (t) { return t.id === 'classic' || (PZ[t.id] && PZ[t.id].length); });
  // Short lessons shown before the challenges, like a chess lesson (written for Ananya, chess.com-style).
  var LESSONS = {
    "removeDef": [
    "Find the enemy piece that is guarding something important.",
    "Capture it, or chase it away with a threat.",
    "Now the piece it was guarding is unprotected — take it!"
    ],
    "deflection": [
    "A defender can only stand in one place.",
    "Give it something it has to deal with — a check or a capture it must answer.",
    "Once it moves away, the square or piece it guarded is yours."
    ],
    "overload": [
    "Look for an enemy piece doing two jobs at once, like guarding two pieces.",
    "Attack one of the things it guards. If it helps there…",
    "…it can’t help with the other job. Take the second target!"
    ],
    "interfere": [
    "Two enemy pieces protect each other along a line.",
    "Drop one of your pieces onto that line, between them.",
    "The line is cut, so one of them is left without help."
    ],
    "discCheck": [
    "Line up a long-range piece (queen, rook or bishop) with the enemy king, with one of your own pieces in the way.",
    "Move the piece in front — the piece behind it now gives check!",
    "The king must deal with the check, so the piece you moved gets a free hit anywhere it likes."
    ],
    "battery": [
    "Put two pieces on the same line, one behind the other: queen + rook on a file, or queen + bishop on a diagonal.",
    "The front piece now has a bodyguard behind it.",
    "Strike along the line — when they take your front piece, the back piece takes back (or it’s simply mate)."
    ],
    "xray": [
    "A queen, rook or bishop’s power doesn’t stop at the first piece it meets.",
    "It still guards — or attacks — the square behind that piece.",
    "Use that hidden power: it often protects a key square even through an enemy piece."
    ],
    "clearance": [
    "Sometimes your own piece is in the way of a stronger idea.",
    "Move it off the square or line — even by giving it away with a check or capture.",
    "Now the square or line is clear for your next, deadlier move."
    ],
    "decoy": [
    "Pick a bad square for the enemy king or queen — one where a fork or mate is waiting.",
    "Offer a piece there with check or a capture they must take.",
    "Once they’ve been pulled in, spring the trap!"
    ],
    "trapped": [
    "Look for an enemy piece with very few safe squares — often a bishop or knight far from home, or a queen that went greedy.",
    "Attack it in a way that leaves it nowhere safe to run.",
    "Then pick it up for free on the next move."
    ],
    "zwischen": [
    "When a capture happens, you don’t always have to take back straight away.",
    "First look for an in-between move: a check, or a bigger threat they must answer.",
    "Then take back — and you’ve gained something extra."
    ],
    "desperado": [
    "Your piece is attacked and can’t be saved — or you’re in the middle of a trade.",
    "Don’t just let it go. Use it to capture something before it’s taken.",
    "Grab the most valuable thing you can on its last move."
    ],
    "f2f7": [
    "At the start of the game, f7 (for Black) and f2 (for White) are guarded only by the king.",
    "Aim your queen and bishop at that square — like Bc4 and Qh5 at f7.",
    "Capturing there often wins material or even checkmates."
    ],
    "rook7": [
    "The 7th row is the enemy’s second row, where their pawns start.",
    "A rook there eats pawns from the side and keeps the king stuck on the back row.",
    "Two rooks on the 7th are often strong enough to checkmate."
    ],
    "arabian": [
    "The enemy king is in a corner.",
    "Put your knight two squares away diagonally, so it guards the square next to the king.",
    "Your rook gives check right next to the king, protected by the knight — checkmate!"
    ],
    "earlyMate": [
    "Scholar’s mate: the queen and bishop team up on f7 for a quick checkmate.",
    "Légal’s mate: a surprise piece sacrifice, then the knights and bishop finish the job around f7.",
    "Learn the patterns so you can win with them — and spot them coming against you!"
    ],
    "underpromo": [
    "When a pawn reaches the last row, it can become a queen, rook, bishop or knight.",
    "A queen is usually best — but check first!",
    "Sometimes a knight gives a check or fork the queen can’t, or a queen would cause a stalemate."
    ],
    "opposition": [
    "Kings can never stand next to each other.",
    "When the kings face each other with one square between, the player who must move has to step aside — that’s the opposition.",
    "In king-and-pawn endings, take the opposition so the other king has to give way. Being forced to move and make things worse is called zugzwang."
    ],
    "perpetual": [
    "Behind on material? Look for a way to keep checking the king.",
    "If the king can never escape your checks, the game is a draw.",
    "Find the checks that keep going round and round."
    ],
    "stalemate": [
    "Stalemate: the player to move is not in check but has no legal move. It’s a draw!",
    "If you’re losing and your king is stuck, try to get rid of your last moving pieces.",
    "Offer a piece with check so that taking it leaves you with no moves at all."
    ],
    "ladder": [
    "Two rooks (or a queen and a rook) can checkmate without the king’s help.",
    "One rook guards a row so the king can’t come back; the other gives check on the next row.",
    "Take turns, row by row, like climbing a ladder, until the king is on the edge — checkmate!",
    "Careful: if the king walks up to a rook, move it far away along the same row."
    ],
    "kq": [
    "Use the queen to make the king’s box smaller — stay a knight’s move away from the king, never right next to it.",
    "Push the king to the edge of the board.",
    "Now walk your own king up to help.",
    "Give checkmate with the queen next to the king, protected by your king. Watch out for stalemate: always leave the king a move until the mate!"
    ],
    "kr": [
    "The rook cuts the king off along a row or column.",
    "Bring your king up so the two kings face each other.",
    "When they face each other, check with the rook to push the king back one row.",
    "Repeat until the king is on the edge, then mate with the rook supported by your king."
    ],
    "bb": [
    "The two bishops work side by side, like a wall on two diagonals.",
    "Bring your king up to help — the bishops can’t do it alone.",
    "Push the enemy king to the edge, then into a corner.",
    "Mate in the corner with one bishop checking and the other guarding the escape square. Don’t forget stalemate!"
    ],
    "center": [
    "The four middle squares — d4, e4, d5 and e5 — are the most important part of the board.",
    "Pawns in the center give your pieces room and take space away from the other side.",
    "In the first few moves, put a pawn on one of these squares (when it’s safe)."
    ],
    "develop": [
    "Knights and bishops are your minor pieces. Bring them out early!",
    "Knights usually go to c3 and f3 (c6 and f6 for Black) — a knight on the edge has fewer squares.",
    "Try not to move the same piece twice or bring the queen out too early."
    ],
    "castle": [
    "Castling moves your king to safety and brings a rook toward the middle in one move.",
    "Move the knight and bishop between them out of the way first.",
    "Castle early, before the center opens up and the king gets attacked."
    ],
    "connect": [
    "When your rooks have no pieces between them on the back row, they protect each other — they’re connected.",
    "After castling and developing, usually only the queen (or one piece) is still in the way.",
    "Move it off the back row, and your rooks are ready to work together."
    ]
    };
  var lists = {};
  function listFor(id) {
    if (lists[id]) return lists[id];
    lists[id] = id === 'classic'
      ? MATE_PUZZLES.map(function (p, i) { return { id: 'c' + i, fen: p.fen, moves: [p.sol], first: false, name: p.name }; })
      : (PZ[id] || []).map(function (p) { return { id: p[0], fen: p[1], moves: p[2].split(' '), first: !p[4], r: p[3], alt: p[5] ? p[5].split(' ') : [], name: p[6] }; });
    return lists[id];
  }
  function themeOf(id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return THEMES[0]; }
  var pzTheme = S.get('chess.pzTheme', THEMES.length > 1 ? 'mate1' : 'classic');
  if (!themeOf(pzTheme) || themeOf(pzTheme).id !== pzTheme) pzTheme = THEMES[0].id;
  var pzIdx = S.get('chess.pzIdx', {}), pzSolved = S.get('chess.pzSolved', null);
  if (!pzSolved) {   // carry over mate-in-one progress from the first version
    pzSolved = { classic: {} };
    listFor('classic').forEach(function (p) { if (puzzleSolved[p.fen]) pzSolved.classic[p.id] = 1; });
    S.set('chess.pzSolved', pzSolved);
    if (puzzleIdx) { pzIdx.classic = puzzleIdx; S.set('chess.pzIdx', pzIdx); }
  }
  var cur = null, step = 0, seq = [];
  function solvedIn(id) { return Object.keys(pzSolved[id] || {}).length; }
  function totalSolved() { var n = 0; Object.keys(pzSolved).forEach(function (k) { n += solvedIn(k); }); return n; }
  function level(r) { return !r ? '' : r < 900 ? 'Easy' : r < 1300 ? 'Medium' : 'Hard'; }
  function uciOf(res) { return res.from + res.to + (res.promotion || ''); }
  function playUci(u) {
    var res = chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u.length > 4 ? u[4] : undefined });
    if (res) { lastMove = { from: res.from, to: res.to }; seq.push(res.san); }
    return res;
  }
  function goal() { return themeOf(pzTheme).goal; }

  function loadPuzzle(i) {
    var list = listFor(pzTheme);
    var idx = ((i % list.length) + list.length) % list.length;
    pzIdx[pzTheme] = idx; S.set('chess.pzIdx', pzIdx);
    cur = list[idx];
    chess = new Chess(cur.fen);
    myColor = cur.first ? (chess.turn() === 'w' ? 'b' : 'w') : chess.turn();
    flipped = false; over = false; puzzleDone = false; puzzleTries = 0;
    selected = null; legalTargets = []; hintSqs = []; lastMove = null; seq = [];
    step = cur.first ? 1 : 0;
    buildBoard(); render(); renderRecord(); updateTag();
    var side = myColor === 'w' ? 'White' : 'Black', done = (pzSolved[pzTheme] || {})[cur.id] ? '✅ ' : '';
    if (cur.first) {
      thinking = true; setStatus('Watch the opponent’s move…');
      setTimeout(function () {
        if (cur !== list[idx] || tab !== 'puzzle') return;
        playUci(cur.moves[0]); seq = []; thinking = false; render();
        setStatus(done + side + ' to move. ' + goal());
      }, 800);
    } else setStatus(done + (cur.name ? cur.name + ': ' : '') + side + ' to move. ' + goal());
  }
  function afterPuzzleMove(res) {
    var expected = cur.moves[step];
    // the planned move, or any checkmate (in a mating puzzle, every mate is a right answer)
    // opening principles: any good move that follows the idea is right
    var ok = uciOf(res) === expected || chess.in_checkmate() || (cur.alt && cur.alt.indexOf(uciOf(res)) >= 0);
    if (!ok) {
      puzzleTries++; seq.pop();
      setStatus(themeOf(pzTheme).opening ? 'Not quite. ' + themeOf(pzTheme).about + ' Try again!' : chess.in_check() ? 'That’s check, but not the best move. Try again!' : 'Not the best move. Try again!');
      thinking = true;
      setTimeout(function () { chess.undo(); lastMove = null; thinking = false; render(); }, 900);
      return;
    }
    step++;
    if (step >= cur.moves.length || chess.in_checkmate() || themeOf(pzTheme).opening) return solved();
    thinking = true;
    setStatus('Good move! 👍');
    setTimeout(function () {
      playUci(cur.moves[step]); step++; thinking = false; render();
      if (step >= cur.moves.length) return solved();
      setStatus('Your opponent replied. What’s your next move?');
    }, 700);
  }
  function solved() {
    puzzleDone = true;
    var map = pzSolved[pzTheme] = pzSolved[pzTheme] || {}, first = !map[cur.id];
    map[cur.id] = 1; S.set('chess.pzSolved', pzSolved);
    render(); renderRecord();
    setStatus((chess.in_checkmate() ? 'Checkmate! ' : chess.in_stalemate() ? 'Stalemate — it’s a draw! You saved the game! ' : pzTheme === 'perpetual' ? 'They can’t escape the checks — it’s a draw! ' : 'Solved! ') + (puzzleTries === 0 ? 'First try — brilliant! 🎉' : 'You got it! 🎉'), 'win');
    var list = listFor(pzTheme);
    if (first && solvedIn(pzTheme) === list.length) setTimeout(function () { App.modal('<div class="big-emoji">🏆</div><h2>You solved every ' + themeOf(pzTheme).name + ' puzzle!</h2>'); }, 600);
  }
  document.getElementById('p-prev').onclick = function () { if (!thinking) loadPuzzle(pzIdx[pzTheme] - 1); };
  document.getElementById('p-next').onclick = function () { if (!thinking) loadPuzzle((pzIdx[pzTheme] || 0) + 1); };
  document.getElementById('p-hint').onclick = function () {
    if (puzzleDone || thinking || !cur) return;
    var u = cur.moves[step], from = u.slice(0, 2), names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
    hintSqs = [from]; render();
    var p = chess.get(from);
    setStatus('Hint: move your ' + names[p.type] + ' on ' + from + (u.length > 4 ? ' — and promote it!' : ''));
  };
  document.getElementById('p-show').onclick = function () {
    if (puzzleDone || thinking || !cur) return;
    // play the rest of the answer one move at a time
    puzzleDone = true; hintSqs = []; thinking = true;
    var shown = [];
    (function next() {
      if (step >= cur.moves.length) {
        thinking = false; render();
        setStatus('The answer: ' + shown.join(' ') + '. Try the next one!');
        return;
      }
      var res = playUci(cur.moves[step]); step++;
      if (res) shown.push(res.san);
      render();
      setTimeout(next, 800);
    })();
  };
  function showLesson(id) {
    var t = themeOf(id), steps = LESSONS[id] || [];
    var body = App.modal('<div class="big-emoji">' + t.icon + '</div><h2>' + t.name + '</h2><p class="lesson-g">' + t.g + '</p>' +
      '<ol class="lesson">' + steps.map(function (x) { return '<li>' + App.esc(x) + '</li>'; }).join('') + '</ol>' +
      '<div class="btn-row"><button class="btn" id="ls-go">' + (t.practice ? 'Try the puzzles' : 'Start the challenges') + '</button>' +
      (t.practice ? '<button class="btn alt" id="ls-prac">🤖 Practise vs computer</button>' : '') + '</div>');
    body.querySelector('#ls-go').onclick = App.closeModal;
    if (t.practice) body.querySelector('#ls-prac').onclick = function () { App.closeModal(); startPractice(id); };
  }
  function themePicker() {
    var groups = [];
    THEMES.forEach(function (t) { if (groups.indexOf(t.g) < 0) groups.push(t.g); });
    var body = App.modal('<h2>Puzzle themes</h2>' + groups.map(function (g) {
      return '<h3 class="pz-g">' + g + '</h3><div class="pz-grid">' + THEMES.filter(function (t) { return t.g === g; }).map(function (t) {
        var n = listFor(t.id).length;
        return '<button class="pz-card' + (t.id === pzTheme ? ' on' : '') + '" data-th="' + t.id + '"><span class="pz-ic">' + t.icon + '</span><b>' + t.name + '</b>' +
          '<small>' + t.about + '</small><i>' + solvedIn(t.id) + ' / ' + n + ' solved</i></button>';
      }).join('') + '</div>';
    }).join('') + '<p class="net-tip">Puzzles from the Lichess puzzle database; endgame mates and opening principles checked with Stockfish. They start easy and get harder.</p>');
    body.querySelectorAll('[data-th]').forEach(function (b) {
      b.onclick = function () {
        App.closeModal(); thinking = false; pzTheme = b.dataset.th; S.set('chess.pzTheme', pzTheme); loadPuzzle(pzIdx[pzTheme] || 0);
        var seen = S.get('chess.lessonsSeen', {});
        if (LESSONS[pzTheme] && !seen[pzTheme]) { seen[pzTheme] = 1; S.set('chess.lessonsSeen', seen); setTimeout(function () { showLesson(pzTheme); }, 350); }
      };
    });
  }
  document.getElementById('p-theme').onclick = function () { themePicker(); };
  document.getElementById('p-practice').onclick = function () { startPractice(pzTheme); };
  document.getElementById('p-lesson').onclick = function () { showLesson(pzTheme); };
  App.chessUI = { fen: function () { return chess.fen && chess.fen(); }, tab: function () { return tab; } }; // for tests

  function setTab(t) {
    tab = t;
    document.querySelectorAll('[data-ctab]').forEach(function (b) { b.classList.toggle('on', b.dataset.ctab === t); });
    document.getElementById('c-actions-play').classList.toggle('hidden', t !== 'play');
    document.getElementById('c-actions-puzzle').classList.toggle('hidden', t !== 'puzzle');
    document.getElementById('c-actions-pawns').classList.toggle('hidden', t !== 'pawns');
    thinking = false;
    updateTag();
    if (t === 'puzzle') loadPuzzle(pzIdx[pzTheme] || 0);
    else if (t === 'pawns') {
      if (!pawnResume()) {
        chess = new PawnGame({ kings: pawnSet.kings !== false }); over = false; lastMove = null; selected = null; legalTargets = []; hintSqs = [];
        myColor = pawnSet.color === 'b' ? 'b' : 'w'; flipped = false;
        buildBoard(); render(); renderRecord(); updatePawnButtons();
        setStatus('Tap ➕ to start a pawn game');
        if (S.get('chess.pawnRulesSeen', false)) pawnDialog(); else pawnRules(pawnDialog);
      }
    }
    else if (!resumeGame()) { chess = new Chess(); over = false; lastMove = null; myColor = settings.color === 'b' ? 'b' : 'w'; buildBoard(); render(); renderRecord(); setStatus('Tap ➕ to start a new game'); newGameDialog(); }
  }
  document.querySelectorAll('[data-ctab]').forEach(function (b) { b.addEventListener('click', function () { if (tab !== b.dataset.ctab) setTab(b.dataset.ctab); }); });

  var shownOnce = false;
  App.screens.chess = {
    onShow: function () { if (!shownOnce) { shownOnce = true; setTab('play'); } else render(); },
    homeSub: function () {
      var rec = S.get('chess.record', {}), w = 0;
      Object.keys(rec).forEach(function (k) { w += rec[k].win; });
      var g = S.get('chess.game', null);
      return (g ? 'Game in progress · ' : '') + w + ' wins · ' + totalSolved() + ' puzzles solved';
    }
  };
})();
