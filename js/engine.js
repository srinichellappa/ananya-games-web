/* Ananya Games — compact 0x88 chess engine used for the computer opponent and hints.
   Legal-move rules, SAN and game-over detection in the UI come from chess.js; this file
   only needs to find good moves quickly. */
(function (root) {
  'use strict';
  var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  var VAL = [0, 100, 320, 330, 500, 900, 20000];
  var MATE = 100000;
  var FLAG_EP = 1, FLAG_CASTLE = 2, FLAG_DOUBLE = 4;

  var KN = [33, 31, 18, 14, -33, -31, -18, -14];
  var BI = [15, 17, -15, -17];
  var RO = [1, -1, 16, -16];
  var KI = [1, -1, 16, -16, 15, 17, -15, -17];

  // Piece-square tables (Simplified Evaluation Function), index 0 = a8 ... 63 = h1, white's view.
  var PST = [];
  PST[P] = [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
    0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0];
  PST[N] = [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
    -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50];
  PST[B] = [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
    -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20];
  PST[R] = [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
    -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0];
  PST[Q] = [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
    0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20];
  PST[K] = [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20];
  var KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30,
    -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

  var CASTLE_MASK = new Int8Array(128);
  for (var i = 0; i < 128; i++) CASTLE_MASK[i] = 15;
  CASTLE_MASK[0] = 15 & ~2; CASTLE_MASK[4] = 15 & ~3; CASTLE_MASK[7] = 15 & ~1;
  CASTLE_MASK[112] = 15 & ~8; CASTLE_MASK[116] = 15 & ~12; CASTLE_MASK[119] = 15 & ~4;

  function Pos() {
    this.b = new Int8Array(128); // 0 empty; white 1..6; black 9..14
    this.side = 0; this.castle = 0; this.ep = -1; this.half = 0;
    this.kings = [0, 0];
    this.stack = [];
  }

  function sqName(s) { return 'abcdefgh'[s & 7] + ((s >> 4) + 1); }
  function sqFrom(n) { return (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97); }

  Pos.prototype.load = function (fen) {
    var parts = fen.trim().split(/\s+/);
    var b = this.b; b.fill(0);
    var rows = parts[0].split('/');
    for (var r = 0; r < 8; r++) {
      var f = 0, row = rows[r];
      for (var j = 0; j < row.length; j++) {
        var c = row[j];
        if (c >= '1' && c <= '8') { f += +c; continue; }
        var lower = c.toLowerCase();
        var t = 'pnbrqk'.indexOf(lower) + 1;
        var col = (c === lower) ? 1 : 0;
        var sq = (7 - r) * 16 + f;
        b[sq] = t + col * 8;
        if (t === K) this.kings[col] = sq;
        f++;
      }
    }
    this.side = parts[1] === 'b' ? 1 : 0;
    var cs = parts[2] || '-'; this.castle = 0;
    if (cs.indexOf('K') >= 0) this.castle |= 1;
    if (cs.indexOf('Q') >= 0) this.castle |= 2;
    if (cs.indexOf('k') >= 0) this.castle |= 4;
    if (cs.indexOf('q') >= 0) this.castle |= 8;
    this.ep = (parts[3] && parts[3] !== '-') ? sqFrom(parts[3]) : -1;
    this.half = parseInt(parts[4] || '0', 10);
    this.stack = [];
    return this;
  };

  Pos.prototype.attacked = function (sq, by) {
    var b = this.b, s, i, d, p;
    var pc = by * 8;
    if (by === 0) {
      s = sq - 15; if (!(s & 0x88) && b[s] === P) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === P) return true;
    } else {
      s = sq + 15; if (!(s & 0x88) && b[s] === P + 8) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === P + 8) return true;
    }
    for (i = 0; i < 8; i++) { s = sq + KN[i]; if (!(s & 0x88) && b[s] === N + pc) return true; }
    for (i = 0; i < 8; i++) { s = sq + KI[i]; if (!(s & 0x88) && b[s] === K + pc) return true; }
    for (i = 0; i < 4; i++) {
      d = BI[i]; s = sq + d;
      while (!(s & 0x88)) { p = b[s]; if (p) { if (p === B + pc || p === Q + pc) return true; break; } s += d; }
    }
    for (i = 0; i < 4; i++) {
      d = RO[i]; s = sq + d;
      while (!(s & 0x88)) { p = b[s]; if (p) { if (p === R + pc || p === Q + pc) return true; break; } s += d; }
    }
    return false;
  };

  Pos.prototype.inCheck = function (side) {
    if (side === undefined) side = this.side;
    return this.attacked(this.kings[side], side ^ 1);
  };

  // Move: from | to<<7 | promo<<14 | flags<<17
  function mv(from, to, promo, flags) { return from | (to << 7) | (promo << 14) | (flags << 17); }
  function mFrom(m) { return m & 127; }
  function mTo(m) { return (m >> 7) & 127; }
  function mPromo(m) { return (m >> 14) & 7; }
  function mFlags(m) { return (m >> 17) & 7; }

  Pos.prototype.gen = function (capsOnly) {
    var b = this.b, side = this.side, them = side ^ 1, out = [];
    var fwd = side === 0 ? 16 : -16, startRank = side === 0 ? 1 : 6, promoRank = side === 0 ? 7 : 0;
    for (var sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      var p = b[sq]; if (!p || (p >> 3) !== side) continue;
      var t = p & 7, s, i, d, q;
      if (t === P) {
        s = sq + fwd;
        if (!(s & 0x88) && !b[s]) {
          if ((s >> 4) === promoRank) { out.push(mv(sq, s, Q, 0)); if (!capsOnly) { out.push(mv(sq, s, R, 0), mv(sq, s, B, 0), mv(sq, s, N, 0)); } }
          else if (!capsOnly) {
            out.push(mv(sq, s, 0, 0));
            if ((sq >> 4) === startRank && !b[s + fwd]) out.push(mv(sq, s + fwd, 0, FLAG_DOUBLE));
          }
        }
        for (i = -1; i <= 1; i += 2) {
          s = sq + fwd + i;
          if (s & 0x88) continue;
          q = b[s];
          if (q && (q >> 3) === them) {
            if ((s >> 4) === promoRank) { out.push(mv(sq, s, Q, 0), mv(sq, s, R, 0), mv(sq, s, B, 0), mv(sq, s, N, 0)); }
            else out.push(mv(sq, s, 0, 0));
          } else if (s === this.ep) out.push(mv(sq, s, 0, FLAG_EP));
        }
      } else if (t === N || t === K) {
        var offs = t === N ? KN : KI;
        for (i = 0; i < 8; i++) {
          s = sq + offs[i]; if (s & 0x88) continue;
          q = b[s];
          if (!q) { if (!capsOnly) out.push(mv(sq, s, 0, 0)); }
          else if ((q >> 3) === them) out.push(mv(sq, s, 0, 0));
        }
        if (t === K && !capsOnly) {
          if (side === 0 && sq === 4) {
            if ((this.castle & 1) && !b[5] && !b[6] && b[7] === R && !this.attacked(4, 1) && !this.attacked(5, 1) && !this.attacked(6, 1)) out.push(mv(4, 6, 0, FLAG_CASTLE));
            if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === R && !this.attacked(4, 1) && !this.attacked(3, 1) && !this.attacked(2, 1)) out.push(mv(4, 2, 0, FLAG_CASTLE));
          } else if (side === 1 && sq === 116) {
            if ((this.castle & 4) && !b[117] && !b[118] && b[119] === R + 8 && !this.attacked(116, 0) && !this.attacked(117, 0) && !this.attacked(118, 0)) out.push(mv(116, 118, 0, FLAG_CASTLE));
            if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === R + 8 && !this.attacked(116, 0) && !this.attacked(115, 0) && !this.attacked(114, 0)) out.push(mv(116, 114, 0, FLAG_CASTLE));
          }
        }
      } else {
        var dirs = t === B ? BI : t === R ? RO : KI;
        for (i = 0; i < dirs.length; i++) {
          d = dirs[i]; s = sq + d;
          while (!(s & 0x88)) {
            q = b[s];
            if (!q) { if (!capsOnly) out.push(mv(sq, s, 0, 0)); }
            else { if ((q >> 3) === them) out.push(mv(sq, s, 0, 0)); break; }
            s += d;
          }
        }
      }
    }
    return out;
  };

  Pos.prototype.make = function (m) {
    var b = this.b, from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
    var piece = b[from], cap = b[to], side = this.side;
    this.stack.push(m, cap, this.castle, this.ep, this.half);
    if (fl & FLAG_EP) { var cs = to + (side === 0 ? -16 : 16); cap = b[cs]; b[cs] = 0; this.stack[this.stack.length - 4] = cap; }
    b[to] = promo ? promo + side * 8 : piece; b[from] = 0;
    if (fl & FLAG_CASTLE) {
      if (to > from) { b[from + 1] = b[from + 3]; b[from + 3] = 0; }
      else { b[from - 1] = b[from - 4]; b[from - 4] = 0; }
    }
    if ((piece & 7) === K) this.kings[side] = to;
    this.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
    this.ep = (fl & FLAG_DOUBLE) ? (from + to) >> 1 : -1;
    this.half = ((piece & 7) === P || cap) ? 0 : this.half + 1;
    this.side ^= 1;
  };

  Pos.prototype.unmake = function () {
    var st = this.stack;
    var half = st.pop(), ep = st.pop(), castle = st.pop(), cap = st.pop(), m = st.pop();
    this.side ^= 1;
    var side = this.side, b = this.b, from = mFrom(m), to = mTo(m), promo = mPromo(m), fl = mFlags(m);
    var piece = promo ? P + side * 8 : b[to];
    b[from] = piece;
    if (fl & FLAG_EP) { b[to] = 0; b[to + (side === 0 ? -16 : 16)] = cap; }
    else b[to] = cap;
    if (fl & FLAG_CASTLE) {
      if (to > from) { b[from + 3] = b[from + 1]; b[from + 1] = 0; }
      else { b[from - 4] = b[from - 1]; b[from - 1] = 0; }
    }
    if ((piece & 7) === K) this.kings[side] = from;
    this.castle = castle; this.ep = ep; this.half = half;
  };

  Pos.prototype.legal = function () {
    var ms = this.gen(false), out = [];
    for (var i = 0; i < ms.length; i++) {
      this.make(ms[i]);
      if (!this.attacked(this.kings[this.side ^ 1], this.side)) out.push(ms[i]);
      this.unmake();
    }
    return out;
  };

  Pos.prototype.perft = function (d) {
    if (d === 0) return 1;
    var ms = this.gen(false), n = 0;
    for (var i = 0; i < ms.length; i++) {
      this.make(ms[i]);
      if (!this.attacked(this.kings[this.side ^ 1], this.side)) n += this.perft(d - 1);
      this.unmake();
    }
    return n;
  };

  Pos.prototype.evaluate = function () {
    var b = this.b, mg = 0, nonPawn = 0, queens = 0, sq, p, t, idx;
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq]; if (!p) continue; t = p & 7;
      if (t !== P && t !== K) nonPawn += VAL[t];
      if (t === Q) queens++;
    }
    var endgame = queens === 0 || nonPawn <= 1300;
    var bishops = [0, 0];
    for (sq = 0; sq < 128; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      p = b[sq]; if (!p) continue; t = p & 7;
      var col = p >> 3, r = sq >> 4, f = sq & 7;
      idx = col === 0 ? (7 - r) * 8 + f : r * 8 + f;
      var tbl = (t === K && endgame) ? KING_END : PST[t];
      var v = VAL[t] + tbl[idx];
      if (t === B) bishops[col]++;
      mg += col === 0 ? v : -v;
    }
    if (bishops[0] >= 2) mg += 30;
    if (bishops[1] >= 2) mg -= 30;
    // In won endgames, push the losing king to the edge and bring ours closer (helps finish mates).
    if (endgame && Math.abs(mg) > 400) {
      var strong = mg > 0 ? 0 : 1, wk = this.kings[strong], lk = this.kings[strong ^ 1];
      var lr = lk >> 4, lf = lk & 7;
      var centerDist = Math.max(3 - lr, lr - 4) + Math.max(3 - lf, lf - 4);
      var kd = Math.abs((wk >> 4) - lr) + Math.abs((wk & 7) - lf);
      var bonus = centerDist * 10 + (14 - kd) * 4;
      mg += strong === 0 ? bonus : -bonus;
    }
    return this.side === 0 ? mg : -mg;
  };

  // ---------------- search ----------------
  function Searcher(pos, opts) {
    this.pos = pos; this.nodes = 0; this.stop = false;
    this.deadline = opts.deadline || Infinity;
    this.maxNodes = opts.maxNodes || Infinity;
    this.killers = []; this.history = new Int32Array(128 * 128);
  }

  Searcher.prototype.score = function (m, ply, pv) {
    if (m === pv) return 1e7;
    var b = this.pos.b, cap = b[mTo(m)], sc = 0;
    if (mFlags(m) & FLAG_EP) cap = P;
    if (cap) sc = 1e6 + VAL[cap & 7] * 10 - VAL[b[mFrom(m)] & 7] / 10;
    if (mPromo(m)) sc += 9e5 + VAL[mPromo(m)];
    if (!sc) {
      var k = this.killers[ply];
      if (k && (k[0] === m || k[1] === m)) sc = 8e5;
      else sc = this.history[mFrom(m) * 128 + mTo(m)];
    }
    return sc;
  };

  Searcher.prototype.order = function (ms, ply, pv) {
    var self = this, scored = ms.map(function (m) { return [self.score(m, ply, pv), m]; });
    scored.sort(function (a, b) { return b[0] - a[0]; });
    return scored.map(function (x) { return x[1]; });
  };

  Searcher.prototype.checkTime = function () {
    if ((++this.nodes & 1023) === 0) {
      if (Date.now() > this.deadline || this.nodes > this.maxNodes) this.stop = true;
    }
    return this.stop;
  };

  Searcher.prototype.quiesce = function (alpha, beta, ply) {
    if (this.checkTime()) return 0;
    var pos = this.pos, stand = pos.evaluate();
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 40) return stand;
    var ms = this.order(pos.gen(true), ply, 0);
    for (var i = 0; i < ms.length; i++) {
      pos.make(ms[i]);
      if (pos.attacked(pos.kings[pos.side ^ 1], pos.side)) { pos.unmake(); continue; }
      var s = -this.quiesce(-beta, -alpha, ply + 1);
      pos.unmake();
      if (this.stop) return 0;
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  };

  Searcher.prototype.search = function (depth, alpha, beta, ply) {
    var pos = this.pos;
    var inCheck = pos.inCheck();
    if (inCheck) depth++;
    if (depth <= 0) return this.quiesce(alpha, beta, ply);
    if (this.checkTime()) return 0;
    if (ply > 0 && pos.half >= 100) return 0;
    var ms = this.order(pos.gen(false), ply, 0), legal = 0, best = -MATE;
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      pos.make(m);
      if (pos.attacked(pos.kings[pos.side ^ 1], pos.side)) { pos.unmake(); continue; }
      legal++;
      var s = -this.search(depth - 1, -beta, -alpha, ply + 1);
      pos.unmake();
      if (this.stop) return 0;
      if (s > best) best = s;
      if (s > alpha) {
        alpha = s;
        if (s >= beta) {
          if (!pos.b[mTo(m)]) {
            var k = this.killers[ply] || (this.killers[ply] = [0, 0]);
            if (k[0] !== m) { k[1] = k[0]; k[0] = m; }
            this.history[mFrom(m) * 128 + mTo(m)] += depth * depth;
          }
          return s;
        }
      }
    }
    if (!legal) return inCheck ? -MATE + ply : 0;
    return best;
  };

  // Score every root move at a fixed depth (used for the gentler levels).
  Searcher.prototype.rootScores = function (depth) {
    var pos = this.pos, ms = pos.legal(), out = [];
    for (var i = 0; i < ms.length; i++) {
      pos.make(ms[i]);
      var s = -this.search(depth - 1, -MATE - 1, MATE + 1, 1);
      pos.unmake();
      out.push({ m: ms[i], s: s });
    }
    out.sort(function (a, b) { return b.s - a.s; });
    return out;
  };

  // Iterative deepening with a time limit (strongest play).
  Searcher.prototype.iterate = function (maxDepth) {
    var pos = this.pos, ms = pos.legal(), bestMove = ms[0], bestScore = 0, depthDone = 0;
    if (ms.length <= 1) return { m: bestMove, s: 0, depth: 0 };
    for (var d = 1; d <= maxDepth; d++) {
      var alpha = -MATE - 1, beta = MATE + 1, curBest = 0, curScore = -MATE - 1;
      ms = this.order(ms, 0, bestMove);
      for (var i = 0; i < ms.length; i++) {
        pos.make(ms[i]);
        var s = -this.search(d - 1, -beta, -alpha, 1);
        pos.unmake();
        if (this.stop) break;
        if (s > curScore) { curScore = s; curBest = ms[i]; }
        if (s > alpha) alpha = s;
      }
      if (this.stop) {
        // keep a partially searched iteration's move only if it beat the previous best
        if (curBest && curScore > bestScore && curBest !== bestMove && d > 1) { bestMove = curBest; bestScore = curScore; }
        break;
      }
      bestMove = curBest; bestScore = curScore; depthDone = d;
      if (bestScore > MATE - 100) break; // found a forced mate
    }
    return { m: bestMove, s: bestScore, depth: depthDone };
  };

  function toObj(m) {
    var o = { from: sqName(mFrom(m)), to: sqName(mTo(m)) };
    if (mPromo(m)) o.promotion = ' pnbrqk'[mPromo(m)];
    return o;
  }

  var LEVELS = {
    easy:   { depth: 1, spread: 250, randomPct: 0.30, ms: 400 },
    medium: { depth: 3, spread: 40, randomPct: 0.0, ms: 1200 },
    hard:   { iterate: 8, ms: 2200 }
  };

  function bestMove(fen, level) {
    var cfg = LEVELS[level] || LEVELS.medium;
    var pos = new Pos().load(fen);
    var legal = pos.legal();
    if (!legal.length) return null;
    var srch = new Searcher(pos, { deadline: Date.now() + cfg.ms });
    if (cfg.iterate) return toObj(srch.iterate(cfg.iterate).m);
    if (Math.random() < cfg.randomPct) {
      // Easy mode still takes a free piece or gives mate when it sees one, otherwise sometimes plays loosely.
      var quick = new Searcher(pos, {}).rootScores(1);
      if (quick[0].s > MATE - 100 || quick[0].s - quick[quick.length - 1].s < 50) return toObj(quick[0].m);
      return toObj(legal[Math.floor(Math.random() * legal.length)]);
    }
    var scores = srch.rootScores(cfg.depth);
    if (srch.stop) { srch = new Searcher(pos, {}); scores = srch.rootScores(Math.max(1, cfg.depth - 1)); }
    var top = scores[0].s;
    if (top > MATE - 100) return toObj(scores[0].m);
    var pool = scores.filter(function (x) { return x.s >= top - cfg.spread; });
    return toObj(pool[Math.floor(Math.random() * pool.length)].m);
  }

  // Suggest a good move for the player (hint button).
  function hint(fen) {
    var pos = new Pos().load(fen);
    if (!pos.legal().length) return null;
    var srch = new Searcher(pos, { deadline: Date.now() + 1500 });
    return toObj(srch.iterate(6).m);
  }

  // All moves that give immediate checkmate.
  function matingMoves(fen) {
    var pos = new Pos().load(fen), out = [], ms = pos.legal();
    for (var i = 0; i < ms.length; i++) {
      pos.make(ms[i]);
      if (pos.inCheck() && pos.legal().length === 0) out.push(toObj(ms[i]));
      pos.unmake();
    }
    return out;
  }

  var api = { Pos: Pos, bestMove: bestMove, hint: hint, matingMoves: matingMoves, sqName: sqName, sqFrom: sqFrom };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ChessEngine = api;
})(this);
