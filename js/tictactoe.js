/* Tic-Tac-Toe for two phones on the same Wi-Fi, or against the computer (shared turnroom.js).
   Get three in a row. The two players take turns to go first, and the score is kept while you play again. */
(function () {
  'use strict';
  var esc = App.esc, LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  var MARK = ['<path d="M18 18L82 82M82 18L18 82" stroke="#e5484d" stroke-width="16" stroke-linecap="round" fill="none"/>',
    '<circle cx="50" cy="50" r="34" stroke="#2f7fd8" stroke-width="16" fill="none"/>'];
  function mark(i, cls) { return '<svg viewBox="0 0 100 100"' + (cls ? ' class="' + cls + '"' : '') + ' aria-label="' + 'XO'[i] + '">' + MARK[i] + '</svg>'; }
  function lineOf(b, w) { return LINES.filter(function (l) { return l.every(function (c) { return b[c] === w; }); })[0] || null; }
  function free(b) { return [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(function (c) { return b[c] < 0; }); }
  function finishing(b, w) { return free(b).filter(function (c) { var t = b.slice(); t[c] = w; return lineOf(t, w); })[0]; }

  var game = App.TurnGame({
    id: 'ttt', title: 'Tic-Tac-Toe', body: document.getElementById('tt-body'), tag: document.getElementById('tt-tag'), tagText: '2 players', max: 2,
    intro: 'Get three in a row before the computer does!',
    init: function (players, prev) {
      var first = prev ? 1 - prev.first : 0;
      return { ps: players.map(function (p) { return { id: p.id, name: p.name, bot: !!p.bot }; }), b: [-1, -1, -1, -1, -1, -1, -1, -1, -1],
        turn: first, first: first, last: -1, line: null, winner: -1, over: false, wins: prev ? prev.wins : [0, 0], draws: prev ? prev.draws : 0 };
    },
    act: function (st, pi, a) {
      st = JSON.parse(JSON.stringify(st));
      if (a.type === 'gone') { st.over = true; return st; }
      if (a.type !== 'put' || pi !== st.turn || st.over || st.b[a.i] !== -1) return st;
      st.b[a.i] = pi; st.last = a.i; st.line = lineOf(st.b, pi);
      if (st.line) { st.winner = pi; st.over = true; st.wins[pi]++; }
      else if (!free(st.b).length) { st.over = true; st.draws++; }
      else st.turn = 1 - pi;
      return st;
    },
    // wins if it can, blocks if it must, otherwise plays anywhere — so it can be beaten with a double trap
    bot: function (st, pi) {
      var c = finishing(st.b, pi); if (c === undefined) c = finishing(st.b, 1 - pi);
      if (c === undefined) { var f = free(st.b); c = f[Math.floor(Math.random() * f.length)]; }
      return { type: 'put', i: c };
    },
    mount: function (root, api) {
      root.innerHTML = '<div class="tg-players"></div><div class="tt-msg"></div><div class="tt-grid"></div><div class="tg-end"></div>';
      root.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-i')) api.act({ type: 'put', i: +b.getAttribute('data-i') });
        if (b.classList.contains('tg-again')) api.act({ type: 'again' });
      });
    },
    draw: function (st, me, f) {
      var el = document.querySelector('#tt-body .tg-play'), won = st.winner;
      el.querySelector('.tg-players').innerHTML = st.ps.map(function (p, i) {
        return '<span class="tg-p' + (i === st.turn && !st.over ? ' on' : '') + '">' + mark(i, 'tt-mark') + esc(p.name) + (i === me && p.name !== 'You' ? ' (you)' : '') + '<b>' + st.wins[i] + (st.wins[i] === 1 ? ' win' : ' wins') + '</b></span>';
      }).join('') + (st.draws ? '<span class="tg-p"><b>' + st.draws + (st.draws === 1 ? ' draw' : ' draws') + '</b></span>' : '');
      el.querySelector('.tt-msg').innerHTML = st.over ? '<b>' + (won < 0 ? 'It\'s a draw!' : won === me ? '&#x1F3C6; You win!' : esc(st.ps[won].name) + ' wins!') + '</b>' :
        st.turn === me ? '<b>' + esc(st.ps[st.turn].name) + ' · Your turn — tap a square</b>' : esc(st.ps[st.turn].name) + ' is thinking&hellip;';
      el.querySelector('.tt-grid').innerHTML = st.b.map(function (v, i) {
        return '<button class="tt-c' + (i === st.last ? ' new' : '') + (st.line && st.line.indexOf(i) >= 0 ? ' win' : '') + '" data-i="' + i + '" aria-label="Square ' + (i + 1) + '"' +
          (v >= 0 || st.over || st.turn !== me ? ' disabled' : '') + '>' + (v >= 0 ? mark(v) : '') + '</button>';
      }).join('');
      el.querySelector('.tg-end').innerHTML = '<div class="btn-row">' + (st.over ? (f.host ? '<button class="btn tg-again">Play again</button>' : '<p class="q-intro">Waiting for the host to start again&hellip;</p>') : '') + '<button class="btn alt tg-home">Leave</button></div>';
    }
  });
  document.getElementById('tt-help-btn').addEventListener('click', function () {
    App.modal('<h2>Tic-Tac-Toe</h2><p>Take turns putting your mark in an empty square. One player is <b>X</b>, the other is <b>O</b>.</p>' +
      '<p>Get <b>three in a row</b> — across, down or corner to corner — and you win. If the board fills up first, it\'s a draw.</p>' +
      '<p><b>With a friend:</b> one phone taps <b>Start a game</b>, the other taps <b>Join a game</b> (same Wi-Fi). The other player goes first each time you play again.</p>');
  });
  App.screens.ttt = { onShow: function () { game.show(); }, onHide: function () { game.hide(); }, homeSub: function () { return 'Three in a row'; } };
  App.ttt = { game: game };
})();

