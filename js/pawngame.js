/* Pawn Game (like ChessKid's). Two versions:
   - King & pawns (default): each side has a king and 8 pawns. Kings move one square in any
     direction, can capture pawns and may not move into check.
   - Pawns only.
   Pawns move as in chess (one step, two from the start, capture diagonally, en passant).
   You win by getting a pawn to the other end, by capturing every enemy pawn, or by checkmate.
   If the player to move has no legal move (and isn't in check) it's a draw.
   PawnGame offers the part of the chess.js interface the chess screen uses, plus
   PawnGame.best(game, level) for the computer player. */
(function () {
  'use strict';
  var FILES = 'abcdefgh';
  function sqName(i) { return FILES[i & 7] + ((i >> 3) + 1); }   // index 0 = a1, 63 = h8
  function sqIdx(n) { return FILES.indexOf(n[0]) + (parseInt(n[1], 10) - 1) * 8; }
  var KD = [-9, -8, -7, -1, 1, 7, 8, 9];

  function PawnGame(opts) {
    this.kings = !(opts && opts.kings === false);
    this.b = new Array(64).fill(0);            // 1 / -1 = white / black pawn, 2 / -2 = white / black king
    for (var f = 0; f < 8; f++) { this.b[8 + f] = 1; this.b[48 + f] = -1; }
    if (this.kings) { this.b[4] = 2; this.b[60] = -2; }
    this.side = 1; this.ep = -1; this.hist = []; this.result = null; this.why = '';
  }
  var P = PawnGame.prototype;

  // ---- board helpers (also used by the search) ----
  function kingOf(b, side) { for (var i = 0; i < 64; i++) if (b[i] === 2 * side) return i; return -1; }
  function attacked(b, sq, by) {
    // is square sq attacked by side `by`? (pawns attack diagonally forward, kings the squares next to them)
    var f = sq & 7, from = sq - by * 8;
    if (from >= 0 && from < 64) {
      if (f > 0 && b[from - 1] === by) return true;
      if (f < 7 && b[from + 1] === by) return true;
    }
    for (var k = 0; k < 8; k++) {
      var t = sq + KD[k];
      if (t < 0 || t > 63 || Math.abs((t & 7) - f) > 1) continue;
      if (b[t] === 2 * by) return true;
    }
    return false;
  }
  function inCheck(b, side) { var k = kingOf(b, side); return k >= 0 && attacked(b, k, -side); }
  function pseudo(b, side, ep) {
    var out = [], dir = side === 1 ? 8 : -8, startRank = side === 1 ? 1 : 6;
    for (var i = 0; i < 64; i++) {
      var v = b[i], f = i & 7;
      if (v === side) {
        var r = i >> 3, one = i + dir;
        if (one >= 0 && one < 64 && b[one] === 0) {
          out.push([i, one, 0]);
          var two = one + dir;
          if (r === startRank && b[two] === 0) out.push([i, two, 2]);         // 2 = double step
        }
        for (var df = -1; df <= 1; df += 2) {
          if (f + df < 0 || f + df > 7) continue;
          var t = one + df;
          if (t < 0 || t >= 64) continue;
          if (b[t] === -side) out.push([i, t, 1]);                          // 1 = capture (pawns only, never the king)
          else if (t === ep) out.push([i, t, 3]);                           // 3 = en passant
        }
      } else if (v === 2 * side) {
        for (var k = 0; k < 8; k++) {
          var s = i + KD[k];
          if (s < 0 || s > 63 || Math.abs((s & 7) - f) > 1) continue;
          if (b[s] === 0) out.push([i, s, 4]);                              // 4 = king step
          else if (b[s] === -side) out.push([i, s, 5]);                     // 5 = king takes a pawn
        }
      }
    }
    return out;
  }
  function apply(b, m, side) {
    var cap = -1, cv = 0, piece = b[m[0]];
    if (m[2] === 1 || m[2] === 5) { cap = m[1]; cv = b[m[1]]; }
    if (m[2] === 3) { cap = m[1] - (side === 1 ? 8 : -8); cv = b[cap]; b[cap] = 0; }
    b[m[1]] = piece; b[m[0]] = 0;
    return [cap, cv, piece];
  }
  function unapply(b, m, side, u) {
    b[m[0]] = u[2]; b[m[1]] = 0;
    if (u[0] >= 0) b[u[0]] = u[1];
  }
  function gen(b, side, ep) {
    // legal moves: a move may not leave your own king attacked
    var ms = pseudo(b, side, ep);
    if (kingOf(b, side) < 0) return ms;
    return ms.filter(function (m) { var u = apply(b, m, side), bad = inCheck(b, side); unapply(b, m, side, u); return !bad; });
  }
  function promotes(m, side) { return m[2] <= 3 && (side === 1 ? (m[1] >> 3) === 7 : (m[1] >> 3) === 0); }
  function pawns(b, side) { var n = 0; for (var i = 0; i < 64; i++) if (b[i] === side) n++; return n; }

  // ---- chess.js-like interface ----
  P.turn = function () { return this.side === 1 ? 'w' : 'b'; };
  function pieceObj(v) { return v ? { type: Math.abs(v) === 2 ? 'k' : 'p', color: v > 0 ? 'w' : 'b' } : null; }
  P.get = function (n) { return pieceObj(this.b[sqIdx(n)]); };
  P.board = function () {
    var rows = [];
    for (var r = 7; r >= 0; r--) { var row = []; for (var f = 0; f < 8; f++) row.push(pieceObj(this.b[r * 8 + f])); rows.push(row); }
    return rows;
  };
  P.moves = function (o) {
    if (this.result) return [];
    var self = this, ms = gen(this.b, this.side, this.ep);
    if (o && o.square) { var s = sqIdx(o.square); ms = ms.filter(function (m) { return m[0] === s; }); }
    return ms.map(function (m) {
      return { from: sqName(m[0]), to: sqName(m[1]), flags: m[2] === 2 ? 'b' : m[2] === 3 ? 'e' : (m[2] === 1 || m[2] === 5) ? 'c' : 'n',
        color: self.turn(), piece: Math.abs(self.b[m[0]]) === 2 ? 'k' : 'p' };
    });
  };
  P.move = function (mv) {
    if (this.result) return null;
    var from = sqIdx(mv.from), to = sqIdx(mv.to), side = this.side, m = null, b = this.b;
    gen(b, side, this.ep).forEach(function (x) { if (x[0] === from && x[1] === to) m = x; });
    if (!m) return null;
    var isKing = Math.abs(b[from]) === 2;
    var u = apply(b, m, side);
    var takes = m[2] === 1 || m[2] === 3 || m[2] === 5;
    var san = (isKing ? 'K' : takes ? FILES[from & 7] : '') + (takes ? 'x' : '') + sqName(to);
    this.hist.push({ m: m, side: side, u: u, ep: this.ep, from: sqName(from), to: sqName(to), san: san });
    this.ep = m[2] === 2 ? (from + to) / 2 : -1;
    this.side = -side;
    var me = side === 1 ? 'w' : 'b';
    if (!isKing && promotes(m, side)) { this.result = me; this.why = 'promote'; }
    else if (!pawns(b, -side)) { this.result = me; this.why = 'pawns'; }
    else if (!gen(b, -side, this.ep).length) {
      if (inCheck(b, -side)) { this.result = me; this.why = 'mate'; }
      else { this.result = 'draw'; this.why = 'stuck'; }
    }
    if (this.why === 'mate') san += '#'; else if (inCheck(b, -side)) san += '+';
    this.hist[this.hist.length - 1].san = san;
    return { from: sqName(from), to: sqName(to), san: san, color: me, flags: takes ? 'c' : 'n', piece: isKing ? 'k' : 'p' };
  };
  P.undo = function () {
    var h = this.hist.pop(); if (!h) return null;
    unapply(this.b, h.m, h.side, h.u);
    this.side = h.side; this.ep = h.ep; this.result = null; this.why = '';
    return h;
  };
  P.history = function (o) { return this.hist.map(function (h) { return o && o.verbose ? { from: h.from, to: h.to, san: h.san } : h.san; }); };
  P.in_check = function () { return inCheck(this.b, this.side); };
  P.in_checkmate = function () { return this.why === 'mate'; };
  P.game_over = function () { return !!this.result; };
  P.winner = function () { return this.result; };   // 'w', 'b', 'draw' or null
  P.reason = function () { return this.why; };      // 'promote', 'pawns', 'mate', 'stuck'
  P.fen = function () { return this.b.join(',') + ':' + this.side + ':' + this.ep; };
  P.save = function () { return this.hist.map(function (h) { return h.from + h.to; }); };
  PawnGame.load = function (list, opts) { var g = new PawnGame(opts); (list || []).forEach(function (u) { g.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); }); return g; };

  // ---- computer player: alpha-beta search ----
  var WIN = 100000;
  function steps(i, side) { var r = i >> 3; var d = side === 1 ? 7 - r : r; if ((side === 1 && r === 1) || (side === -1 && r === 6)) d--; return d; }
  function passed(b, i, side) {
    var f = i & 7, r = i >> 3;
    for (var rr = r + side; rr >= 0 && rr <= 7; rr += side)
      for (var ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1); ff++) if (b[rr * 8 + ff] === -side) return false;
    return true;
  }
  function dist(a, c) { return Math.max(Math.abs((a & 7) - (c & 7)), Math.abs((a >> 3) - (c >> 3))); }
  function evaluate(b, side) {
    // from the point of view of `side` (who is to move)
    var score = 0, race = { 1: 99, '-1': 99 }, K = { 1: kingOf(b, 1), '-1': kingOf(b, -1) };
    for (var i = 0; i < 64; i++) {
      var v = b[i]; if (v !== 1 && v !== -1) continue;
      var r = i >> 3, f = i & 7, adv = v === 1 ? r - 1 : 6 - r, s = 100 + adv * adv * 4;
      if (f > 1 && f < 6) s += 4;
      if (passed(b, i, v)) {
        var st = steps(i, v), enemyK = K[-v];
        s += 30 + adv * 18;
        // "rule of the square": a passed pawn the enemy king can't catch will promote
        var promo = (v === 1 ? 56 : 0) + f, free = true;
        if (enemyK >= 0) free = dist(enemyK, promo) - (side === -v ? 1 : 0) > st;
        if (free && st < race[v]) race[v] = st;
      }
      if (f > 0 && b[i - v * 8 - 1] === v) s += 6;
      if (f < 7 && b[i - v * 8 + 1] === v) s += 6;
      if (K[v] >= 0) s += Math.max(0, 4 - dist(K[v], i)) * 3;     // own king near its pawns
      if (K[-v] >= 0) s -= Math.max(0, 3 - dist(K[-v], i)) * 4;   // enemy king attacking them
      score += v === side ? s : -s;
    }
    [1, -1].forEach(function (sd) {
      if (K[sd] < 0) return;
      var c = 3.5 - Math.max(Math.abs((K[sd] & 7) - 3.5), Math.abs((K[sd] >> 3) - 3.5));
      score += (sd === side ? 1 : -1) * c * 5;
    });
    var mine = race[side], theirs = race[-side];
    if (mine < 99 || theirs < 99) {
      if (mine <= theirs) score += 3000 - mine * 50;           // I'm to move, so a tie goes to me
      else score -= 3000 - theirs * 50;
    }
    return score;
  }
  function order(b, ms, side) {
    return ms.map(function (m) {
      var r = m[1] >> 3, adv = side === 1 ? r : 7 - r;
      return [m, (m[2] === 1 || m[2] === 3 || m[2] === 5 ? 60 : 0) + (m[2] <= 3 ? adv * 2 : 0)];
    }).sort(function (a, c) { return c[1] - a[1]; }).map(function (x) { return x[0]; });
  }
  var nodes = 0, deadline = 0, timeUp = false;
  function search(b, side, ep, depth, alpha, beta, ply) {
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) timeUp = true;
    if (timeUp) return 0;
    var ms = gen(b, side, ep);
    if (!ms.length) return inCheck(b, side) ? -(WIN - ply) : 0;   // checkmated, or stuck (draw)
    if (depth <= 0) return evaluate(b, side);
    ms = order(b, ms, side);
    for (var k = 0; k < ms.length; k++) {
      var m = ms[k], val;
      if (Math.abs(b[m[0]]) === 1 && promotes(m, side)) return WIN - ply;   // a pawn reaching the end wins at once
      var u = apply(b, m, side);
      if (!pawns(b, -side)) val = WIN - ply;
      else val = -search(b, -side, m[2] === 2 ? (m[0] + m[1]) / 2 : -1, depth - 1, -beta, -alpha, ply + 1);
      unapply(b, m, side, u);
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return alpha;
  }
  PawnGame.best = function (game, level) {
    var b = game.b.slice(), side = game.side, ms = gen(b, side, game.ep);
    if (!ms.length) return null;
    var depth = level === 'easy' ? 2 : level === 'medium' ? 4 : 9;
    deadline = Date.now() + (level === 'hard' ? 800 : 350); nodes = 0; timeUp = false;
    var scored = [];
    // iterative deepening: only a search depth that finished in time is used
    for (var d = 1; d <= depth; d++) {
      var res = [];
      for (var k = 0; k < ms.length && !timeUp; k++) {
        var m = ms[k], v;
        if (Math.abs(b[m[0]]) === 1 && promotes(m, side)) v = WIN;
        else {
          var u = apply(b, m, side);
          v = !pawns(b, -side) ? WIN : -search(b, -side, m[2] === 2 ? (m[0] + m[1]) / 2 : -1, d - 1, -WIN * 2, WIN * 2, 1);
          unapply(b, m, side, u);
        }
        res.push([m, v]);
      }
      if (timeUp && scored.length) break;
      scored = res;
      if (Date.now() > deadline) break;
    }
    scored.sort(function (a, c) { return c[1] - a[1]; });
    var pick = scored[0];
    if (level === 'easy') {
      // the easy computer makes mistakes: often a random move, but it still takes a win
      if (pick[1] < WIN / 2 && Math.random() < 0.45) pick = scored[Math.floor(Math.random() * scored.length)];
    } else if (level === 'medium') {
      var close = scored.filter(function (x) { return x[1] >= pick[1] - 30; });
      pick = close[Math.floor(Math.random() * close.length)];
    }
    return { from: sqName(pick[0][0]), to: sqName(pick[0][1]) };
  };
  window.PawnGame = PawnGame;
})();
