/* Friend Chess: two players, each on their own phone on Wi-Fi or online. Player A and player B take
   turns; colours swap every game. Every rule from the Chess game (castling, en passant, promotion).
   Both phones keep the whole game and check each move, so neither phone can cheat.
   Uses the board and pieces chosen in Chess (🎨). */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;
  var body = document.getElementById('fc-body'), tag = document.getElementById('fc-tag');
  var peer = null, g = null, lastWhite = null, series = { me: 0, them: 0, draw: 0 };
  var sel = null, targets = [], flipped = false, round = 0, readyTimer = null;

  function style() { return S.get('chess.style', { board: 'brown', pieces: 'classic' }); }
  function piece(color, type) {
    var set = style().pieces;
    if (set === 'classic') return '<svg viewBox="0 0 40 40"><use href="#' + color + type.toLowerCase() + '"/></svg>';
    return '<img class="pc" src="img/pieces/' + set + '/' + color + type.toUpperCase() + '.svg" alt="">';
  }

  // ---------------------------------------------------------------- connecting
  function clearReady() { clearTimeout(readyTimer); readyTimer = null; }
  function lobby() {
    clearReady(); tag.textContent = 'Two phones';
    peer = null; g = null; round = 0;
    App.Net.room(body, 'fchess', 'Chess with a friend',
      'One player starts a game and shares the code. The other joins on their own phone.',
      { onStart: onStart, onMessage: onMessage, onLeft: function () {}, onClosed: onClosed }, { max: 2 });
  }
  function onStart(ps) {
    peer = ps.find(function (p) { return p.id !== App.Net.me.id; });
    lastWhite = null; series = { me: 0, them: 0, draw: 0 }; round = 0;
    body.innerHTML = '<div class="q-card net-card"><div class="big-emoji">&#x265E;</div><h2>Setting up the board&hellip;</h2><p>Waiting for the host.</p></div>';
    if (!App.Net.isHost()) requestBoard();
  }
  function requestBoard() {
    clearReady();
    if (g || !peer) return;
    App.Net.send({ t: 'fc-ready' });
    readyTimer = setTimeout(requestBoard, 1800);
  }
  function onClosed(reason) {
    var who = esc((peer && peer.name) || 'Your friend');
    g = null;
    lobby();
    body.insertAdjacentHTML('afterbegin', '<div class="dq-banner">' + (reason === 'host-left' || reason === 'alone' ? who + ' left the game.' : 'Lost the connection to ' + who + '.') + '</div>');
  }

  // The leader phone picks colours (swapping each game) and tells the other phone.
  function newGame() {
    var white = lastWhite === null ? (Math.random() < 0.5 ? App.Net.me.id : peer.id) : (lastWhite === App.Net.me.id ? peer.id : App.Net.me.id);
    round++;
    start(white);
    g.awaiting = true; render();
    App.Net.send({ t: 'new', white: white, round: round });
    function retryOpen() {
      if (!g || !g.awaiting || !peer) return;
      App.Net.sendTo(peer.id,{t:'fc-open',white:lastWhite,round:round,moves:[]});
      readyTimer=setTimeout(retryOpen,1800);
    }
    readyTimer=setTimeout(retryOpen,1800);
  }
  function start(white) {
    clearReady(); lastWhite = white;
    g = { chess: new Chess(), me: white === App.Net.me.id ? 'w' : 'b', last: null, over: null, again: { me: false, them: false },
      offer: null /* 'out' | 'in' : draw offer */, undo: null /* {dir, len} */ };
    sel = null; targets = []; flipped = false;
    App.closeModal();
    render();
  }

  function onMessage(m, from) {
    if (!peer || from !== peer.id) return;
    if (m.t === 'fc-ready') {
      if (App.Net.isHost() && !g) newGame();
      else if (App.Net.isHost() && g) App.Net.sendTo(peer.id, { t: 'fc-open', white: lastWhite, round: round,
        moves: g.chess.history({ verbose: true }).map(function (x) { return {from:x.from,to:x.to,p:x.promotion}; }) });
      return;
    }
    if (m.t === 'new' || m.t === 'fc-open') {
      if (!App.Net.isHost() && g && m.round === round) { App.Net.send({t:'fc-ack',round:round}); return; }
      if (App.Net.isHost() || !Number.isInteger(m.round) || m.round <= round ||
          (m.white !== App.Net.me.id && m.white !== peer.id)) return;
      round = m.round; start(m.white);
      (m.moves || []).forEach(function (x) { var r = g.chess.move({from:x.from,to:x.to,promotion:x.p || undefined}); if (r) g.last = {from:r.from,to:r.to}; });
      App.Net.send({t:'fc-ack',round:round}); afterMove(); return;
    }
    if (!g) return;
    if (m.t === 'fc-ack') { if (App.Net.isHost() && m.round === round) { g.awaiting = false; clearReady(); render(); } return; }
    if (m.t === 'mv') {
      var c = g.chess;
      g.awaiting = false; clearReady();
      if (g.over || m.n !== c.history().length || c.turn() === g.me) return App.Net.send({ t: 'sync?' });
      var res = c.move({ from: m.from, to: m.to, promotion: m.p || undefined });
      if (!res) return App.Net.send({ t: 'sync?' });
      g.last = { from: res.from, to: res.to }; g.offer = null; g.undo = null;
      App.vibrate(30);
      afterMove();
    } else if (m.t === 'sync?') {
      App.Net.send({ t: 'sync', white: lastWhite, moves: g.chess.history({ verbose: true }).map(function (x) { return { from: x.from, to: x.to, p: x.promotion }; }) });
    } else if (m.t === 'sync') {
      lastWhite = m.white;
      var keepAgain = g.again;
      start(m.white); g.again = keepAgain;
      (m.moves || []).forEach(function (x) { var r = g.chess.move({ from: x.from, to: x.to, promotion: x.p || undefined }); if (r) g.last = { from: r.from, to: r.to }; });
      afterMove();
    } else if (m.t === 'resign') {
      endGame('win', esc(peer.name) + ' resigned. You win! 🎉');
    } else if (m.t === 'draw?') {
      g.offer = 'in'; App.vibrate(60); render();
    } else if (m.t === 'draw!') {
      if (g.offer === 'out') endGame('draw', 'You agreed to a draw.');
    } else if (m.t === 'drawno') {
      if (g.offer === 'out') { g.offer = null; render(); bubble(esc(peer.name) + ' wants to keep playing'); }
    } else if (m.t === 'undo?') {
      g.undo = { dir: 'in', len: m.len | 0 }; App.vibrate(60); render();
    } else if (m.t === 'undo!') {
      if (g.undo && g.undo.dir === 'out') { takeBack(g.undo.len); }
    } else if (m.t === 'undono') {
      if (g.undo && g.undo.dir === 'out') { g.undo = null; render(); bubble(esc(peer.name) + ' said no take-backs'); }
    } else if (m.t === 'again') {
      g.again.them = true; maybeAgain(); render();
    } else if (m.t === 'emoji') {
      bubble(esc(peer.name) + ' ' + esc(String(m.e).slice(0, 8)));
    }
  }

  // ---------------------------------------------------------------- moves
  function myTurn() { return g && !g.over && !g.awaiting && g.chess.turn() === g.me; }
  function tap(sq) {
    if (!myTurn() || g.undo) return;
    var c = g.chess, p = c.get(sq);
    if (sel && targets.indexOf(sq) >= 0) return tryMove(sel, sq);
    if (p && p.color === g.me) { sel = sq; targets = c.moves({ square: sq, verbose: true }).map(function (m) { return m.to; }); }
    else { sel = null; targets = []; }
    render();
  }
  function tryMove(from, to) {
    var ms = g.chess.moves({ square: from, verbose: true }).filter(function (m) { return m.to === to; });
    if (!ms.length) return;
    if (ms[0].flags.indexOf('p') >= 0) {
      var b = App.modal('<h2>Promote to&hellip;</h2><div class="promo-row">' + ['q', 'r', 'b', 'n'].map(function (t) {
        return '<button data-pr="' + t + '">' + piece(g.me, t.toUpperCase()) + '</button>'; }).join('') + '</div>');
      b.querySelectorAll('[data-pr]').forEach(function (x) { x.onclick = function () { App.closeModal(); play(from, to, x.getAttribute('data-pr')); }; });
      return;
    }
    play(from, to);
  }
  function play(from, to, promo) {
    var n = g.chess.history().length;
    var res = g.chess.move({ from: from, to: to, promotion: promo });
    if (!res) return;
    App.Net.send({ t: 'mv', from: from, to: to, p: promo || '', n: n });
    g.last = { from: res.from, to: res.to }; g.offer = null;
    sel = null; targets = [];
    afterMove();
  }
  function afterMove() {
    var c = g.chess;
    if (c.game_over()) {
      if (c.in_checkmate()) {
        var iWon = c.turn() !== g.me;
        return endGame(iWon ? 'win' : 'loss', iWon ? 'Checkmate! You beat ' + esc(peer.name) + '! 🎉' : 'Checkmate. ' + esc(peer.name) + ' wins this one.');
      }
      return endGame('draw', c.in_stalemate() ? 'Stalemate: it\'s a draw.' : c.in_threefold_repetition() ? 'Draw by repetition.' :
        c.insufficient_material() ? 'Draw: not enough pieces left to checkmate.' : 'Draw (50-move rule).');
    }
    render();
  }
  function endGame(result, msg) {
    if (g.over) return;
    g.over = { result: result, msg: msg };
    if (result === 'win') series.me++; else if (result === 'loss') series.them++; else series.draw++;
    var rec = S.get('fchess.record', { win: 0, loss: 0, draw: 0 }); rec[result]++; S.set('fchess.record', rec);
    App.vibrate(result === 'win' ? [60, 40, 120] : 80);
    render();
  }
  // Take back to `len` moves on both phones (the asker's last move, and the reply if there was one).
  function takeBack(len) {
    while (g.chess.history().length > len) g.chess.undo();
    var h = g.chess.history({ verbose: true }), l = h[h.length - 1];
    g.last = l ? { from: l.from, to: l.to } : null; g.undo = null; sel = null; targets = [];
    render();
  }
  function undoLen() {   // how far back to go so it's my turn again, before my last move
    var h = g.chess.history({ verbose: true }), i = h.length - 1;
    while (i >= 0 && h[i].color !== g.me) i--;
    return i;          // -1 means I haven't moved yet
  }
  function maybeAgain() {
    if (!(g.again.me && g.again.them)) return;
    if (App.Net.isHost()) newGame();
  }

  // ---------------------------------------------------------------- drawing
  function kingSq(color) {
    var b = g.chess.board();
    for (var r = 0; r < 8; r++) for (var f = 0; f < 8; f++) { var p = b[r][f]; if (p && p.type === 'k' && p.color === color) return 'abcdefgh'[f] + (8 - r); }
    return null;
  }
  function caps(color) {   // pieces this colour has taken, and the material lead
    var have = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } }, start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, vals = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    g.chess.board().forEach(function (r) { r.forEach(function (p) { if (p && p.type !== 'k') have[p.color][p.type]++; }); });
    var other = color === 'w' ? 'b' : 'w', h = '', mat = 0;
    ['q', 'r', 'b', 'n', 'p'].forEach(function (t) { for (var i = 0; i < Math.max(0, start[t] - have[other][t]); i++) h += piece(other, t.toUpperCase()); mat += (have[color][t] - have[other][t]) * vals[t]; });
    return h + (mat > 0 ? '<span class="adv">+' + mat + '</span>' : '');
  }
  function render() {
    if (!g || !peer) return;
    var c = g.chess, them = g.me === 'w' ? 'b' : 'w', bottom = flipped ? them : g.me, top = bottom === 'w' ? 'b' : 'w';
    var check = c.in_check() ? kingSq(c.turn()) : null;
    var name = function (col) { return (col === g.me ? esc(App.Net.me.name || 'You') + ' (you)' : esc(peer.name)) + (col === 'w' ? ' · White' : ' · Black'); };
    tag.textContent = g.over ? 'Game over' : myTurn() ? (App.Net.me.name || 'Player') + ' · Your move' : peer.name + '\'s move';

    var sq = '';
    for (var row = 0; row < 8; row++) for (var col = 0; col < 8; col++) {
      var file = bottom === 'w' ? col : 7 - col, rank = bottom === 'w' ? 7 - row : row, n = 'abcdefgh'[file] + (rank + 1), p = c.get(n);
      var cls = 'sq ' + ((file + rank) % 2 ? 'l' : 'd');
      if (g.last && (g.last.from === n || g.last.to === n)) cls += ' last';
      if (sel === n) cls += ' selected';
      if (n === check) cls += ' check';
      sq += '<div class="' + cls + '" data-sq="' + n + '">' +
        (row === 7 ? '<span class="coord f">' + 'abcdefgh'[file] + '</span>' : '') + (col === 0 ? '<span class="coord r">' + (rank + 1) + '</span>' : '') +
        (p ? piece(p.color, p.type.toUpperCase()) : '') + (targets.indexOf(n) >= 0 ? (p ? '<span class="ring"></span>' : '<span class="dot"></span>') : '') + '</div>';
    }
    var status;
    if (g.over) status = g.over.msg;
    else if (g.awaiting) status = 'Waiting for ' + esc(peer.name) + ' to load the board…';
    else if (g.undo && g.undo.dir === 'out') status = 'Asking ' + esc(peer.name) + ' for a take-back&hellip;';
    else if (myTurn()) status = c.in_check() ? 'Check! Your move' : 'Your move';
    else status = esc(peer.name) + (c.in_check() ? ' is in check' : ' is thinking&hellip;');

    var h = '<div class="fc-series">' + esc(App.Net.me.name || 'You') + ' <b>' + series.me + '</b> &ndash; <b>' + series.them + '</b> ' + esc(peer.name) +
      (series.draw ? ' <small>(' + series.draw + ' draw' + (series.draw > 1 ? 's' : '') + ')</small>' : '') + '</div>' +
      '<div class="c-player"><span class="c-name' + (!g.over && c.turn() === top ? ' turn' : '') + '">' + name(top) + '</span><span class="c-caps">' + caps(top) + '</span></div>' +
      '<div class="c-board-wrap"><div class="c-board fc-board" data-bt="' + esc(style().board) + '">' + sq + '</div></div>' +
      '<div class="c-player"><span class="c-name' + (!g.over && c.turn() === bottom ? ' turn' : '') + '">' + name(bottom) + '</span><span class="c-caps">' + caps(bottom) + '</span></div>' +
      '<div class="c-status' + (g.over && g.over.result === 'win' ? ' win' : '') + '">' + status + '</div>';

    if (g.offer === 'in' && !g.over) {
      h += '<div class="fc-ask"><b>' + esc(peer.name) + '</b> offers a draw. <button class="btn fc-dyes">Agree</button><button class="btn alt fc-dno">Keep playing</button></div>';
    } else if (g.undo && g.undo.dir === 'in' && !g.over) {
      h += '<div class="fc-ask"><b>' + esc(peer.name) + '</b> asks to take back a move. <button class="btn fc-uyes">OK</button><button class="btn alt fc-uno">No</button></div>';
    }
    if (g.over) {
      h += '<div class="btn-row"><button class="btn fc-again"' + (g.again.me ? ' disabled' : '') + '>' +
        (g.again.me ? 'Waiting for ' + esc(peer.name) + '&hellip;' : g.again.them ? esc(peer.name) + ' wants a rematch!' : 'Play again (swap colours)') + '</button>' +
        '<button class="btn alt fc-leave">Leave</button></div>';
    } else {
      var canUndo = !g.undo && undoLen() >= 0;
      h += '<div class="c-actions">' +
        '<button class="act fc-undo"' + (canUndo ? '' : ' disabled') + '>&#x21B6; Take back</button>' +
        '<button class="act fc-draw"' + (g.offer ? ' disabled' : '') + '>&#x1F91D; Draw?</button>' +
        '<button class="act fc-flip">&#x21C5; Flip</button>' +
        '<button class="act fc-resign">&#x1F3F3; Resign</button></div>';
    }
    h += '<div class="sb-emoji fc-emojis">' + ['&#x1F44B;', '&#x1F44D;', '&#x1F602;', '&#x1F62E;', '&#x1F914;', '&#x1F389;'].map(function (e) {
      return '<button class="sb-em" data-e="' + e + '">' + e + '</button>'; }).join('') + '</div>';
    body.innerHTML = h;
  }

  var bubbleT = null;
  function bubble(text) {
    var b = document.getElementById('fc-bubble');
    b.innerHTML = text; b.classList.add('show');
    clearTimeout(bubbleT); bubbleT = setTimeout(function () { b.classList.remove('show'); }, 2200);
  }

  // ---------------------------------------------------------------- taps
  body.addEventListener('click', function (e) {
    if (!g || !peer) return;
    var s = e.target.closest('.sq'); if (s) return tap(s.getAttribute('data-sq'));
    var b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.classList.contains('fc-flip')) { flipped = !flipped; return render(); }
    if (b.classList.contains('fc-resign')) {
      var m = App.modal('<h2>Resign this game?</h2><div class="btn-row"><button class="btn" id="fc-yes">Yes, resign</button><button class="btn alt" id="fc-no">Keep playing</button></div>');
      m.querySelector('#fc-yes').onclick = function () { App.closeModal(); if (!g.over) { App.Net.send({ t: 'resign' }); endGame('loss', 'You resigned. ' + esc(peer.name) + ' wins.'); } };
      m.querySelector('#fc-no').onclick = App.closeModal;
      return;
    }
    if (b.classList.contains('fc-draw')) { g.offer = 'out'; App.Net.send({ t: 'draw?' }); render(); return bubble('Draw offered to ' + esc(peer.name)); }
    if (b.classList.contains('fc-dyes')) { App.Net.send({ t: 'draw!' }); return endGame('draw', 'You agreed to a draw.'); }
    if (b.classList.contains('fc-dno')) { g.offer = null; App.Net.send({ t: 'drawno' }); return render(); }
    if (b.classList.contains('fc-undo')) { var len = undoLen(); if (len < 0) return; g.undo = { dir: 'out', len: len }; sel = null; targets = []; App.Net.send({ t: 'undo?', len: len }); return render(); }
    if (b.classList.contains('fc-uyes')) { var l2 = g.undo.len; App.Net.send({ t: 'undo!' }); return takeBack(l2); }
    if (b.classList.contains('fc-uno')) { g.undo = null; App.Net.send({ t: 'undono' }); return render(); }
    if (b.classList.contains('fc-again')) { g.again.me = true; App.Net.send({ t: 'again' }); maybeAgain(); return render(); }
    if (b.classList.contains('fc-leave')) { App.Net.leaveRoom(); return lobby(); }
    if (b.hasAttribute('data-e')) { var em = b.textContent; App.Net.send({ t: 'emoji', e: em }); return bubble('You ' + esc(em)); }
  });

  document.getElementById('fc-help-btn').addEventListener('click', function () {
    App.modal('<h2>Chess with a friend</h2><p>One player opens <b>Chess with a friend</b> and taps <b>Start a game</b>. The other taps <b>Join a game</b> and enters the host\'s code online.</p>' +
      '<p>Each of you sees the board from your own side. White moves first, and you swap colours every game. Every chess rule works: castling, en passant and promotion.</p>' +
      '<p><b>Take back</b> asks your friend if you can undo your last move. <b>Draw?</b> offers a draw. Change the board and pieces with 🎨 in the Chess game.</p>');
  });

  App.screens.fchess = {
    onShow: function () { lobby(); },
    onHide: function () { clearReady(); App.Net.leaveRoom(); g = null; peer = null; App.closeModal(); },
    homeSub: function () { var r = S.get('fchess.record', null); return r ? r.win + ' wins · ' + r.loss + ' losses · ' + r.draw + ' draws' : ''; }
  };
})();

