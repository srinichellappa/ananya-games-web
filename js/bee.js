/* Spelling Bee: 7 letters, every word uses the centre letter. Numbered levels — Prev / Next any time.
   Each puzzle has a main word list (used for the ranks and Queen Bee). Any other real English word
   that follows the rules is accepted too, as a bonus word that still scores points. */
(function () {
  'use strict';
  var S = App.Store;
  var P = window.BEE_PUZZLES;
  var RANKS = [['Beginner', 0], ['Good Start', 0.02], ['Moving Up', 0.05], ['Good', 0.08], ['Solid', 0.15],
    ['Nice', 0.25], ['Great', 0.40], ['Amazing', 0.50], ['Genius', 0.70], ['Queen Bee', 1]];

  var idx = S.get('bee.level', 0), puz, letters, outer, found, typed = '';
  var hiveEl = document.getElementById('b-hive'), inputEl = document.getElementById('b-input'), toastEl = document.getElementById('b-toast');

  function isPangram(w) { var set = {}; for (var i = 0; i < w.length; i++) set[w[i]] = 1; return Object.keys(set).length === 7; }
  function points(w) { return (w.length === 4 ? 1 : w.length) + (isPangram(w) ? 7 : 0); }
  function maxScore() { return puz.w.reduce(function (a, w) { return a + points(w); }, 0); }
  function score() { return found.reduce(function (a, w) { return a + points(w); }, 0); }
  function isMain(w) { return puz.w.indexOf(w) >= 0; }
  function mainFound() { return found.filter(isMain).length; }
  function rankOf(sc) {
    // Bonus words add points, but Queen Bee still means finding every word on the puzzle's list.
    var max = maxScore(), r = RANKS[0][0];
    RANKS.forEach(function (x) {
      if (x[0] === 'Queen Bee') { if (mainFound() === puz.w.length) r = x[0]; }
      else if (sc >= Math.round(x[1] * max)) r = x[0];
    });
    return r;
  }
  function allFound() { return S.get('bee.found', {}); }

  function load(i) {
    idx = (i + P.length) % P.length; S.set('bee.level', idx);
    puz = P[idx]; letters = puz.c + puz.l;
    found = (allFound()[idx] || []).slice();
    outer = puz.l.split('');
    typed = '';
    render();
  }
  function saveFound() {
    var all = allFound(); all[idx] = found; S.set('bee.found', all);
    var best = S.get('bee.ranks', {}); best[idx] = rankOf(score()); S.set('bee.ranks', best);
  }

  // ---------- rendering ----------
  function buildHive() {
    hiveEl.innerHTML = '';
    var W = 0.31, offs = [[0, 0], [0, -0.2887], [0.25, -0.1443], [0.25, 0.1443], [0, 0.2887], [-0.25, 0.1443], [-0.25, -0.1443]];
    var h = W / 1.1547;
    offs.forEach(function (o, k) {
      var b = document.createElement('button');
      b.className = 'b-cell' + (k === 0 ? ' center' : '');
      b.style.width = (W * 100) + '%';
      b.style.left = ((0.5 + o[0] - W / 2) * 100) + '%';
      b.style.top = (((0.51 + o[1] - h / 2) / 1.02) * 100) + '%';
      b.dataset.k = k;
      hiveEl.appendChild(b);
    });
  }
  function render() {
    document.getElementById('b-level-tag').textContent = 'Level ' + (idx + 1);
    var cells = hiveEl.children;
    cells[0].textContent = puz.c;
    for (var k = 1; k < 7; k++) cells[k].textContent = outer[k - 1];
    renderTyped();
    var sc = score(), max = maxScore();
    var rank = rankOf(sc);
    document.getElementById('b-rank-name').textContent = rank;
    var bonus = found.length - mainFound();
    document.getElementById('b-score').textContent = sc + ' point' + (sc === 1 ? '' : 's') + ' · ' + mainFound() + ' of ' + puz.w.length + ' words' +
      (bonus ? ' + ' + bonus + ' bonus' : '');
    // progress bar to Genius (Queen Bee is the end of the bar)
    document.getElementById('b-bar-fill').style.width = Math.min(100, 100 * sc / max) + '%';
    document.getElementById('b-dots').innerHTML = RANKS.map(function (r) {
      return '<i class="' + (sc >= Math.round(r[1] * max) ? 'on' : '') + '" style="left:' + (r[1] * 100) + '%"></i>'; }).join('');
    document.getElementById('b-found-count').textContent = 'You have found ' + found.length + ' word' + (found.length === 1 ? '' : 's');
    document.getElementById('b-found-list').textContent = found.length ? found.slice().reverse().join('  ·  ') : 'Tap the letters to make words';
    var ranks = S.get('bee.ranks', {}), genius = 0;
    Object.keys(ranks).forEach(function (k) { if (ranks[k] === 'Genius' || ranks[k] === 'Queen Bee') genius++; });
    document.getElementById('b-record').textContent = 'Level ' + (idx + 1) + ' of ' + P.length + ' · Genius on ' + genius + ' level' + (genius === 1 ? '' : 's');
  }
  function renderTyped() {
    var el = document.getElementById('b-typed');
    el.innerHTML = typed.split('').map(function (ch) {
      return '<span class="' + (ch === puz.c ? 'ctr' : letters.indexOf(ch) < 0 ? 'bad' : '') + '">' + ch + '</span>'; }).join('');
  }

  var toastTimer;
  function toast(msg, ms) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 1400);
  }
  function reject(msg) {
    toast(msg); App.vibrate(80);
    inputEl.classList.remove('shake'); void inputEl.offsetWidth; inputEl.classList.add('shake');
    setTimeout(function () { typed = ''; renderTyped(); }, 500);
  }

  // ---------- input ----------
  function add(ch) { if (typed.length < 19) { typed += ch; renderTyped(); } }
  function del() { typed = typed.slice(0, -1); renderTyped(); }
  function enter() {
    var w = typed;
    if (!w) return;
    if (w.length < 4) return reject('Too short — 4 letters or more');
    for (var i = 0; i < w.length; i++) if (letters.indexOf(w[i]) < 0) return reject('Only use the letters in the hive');
    if (w.indexOf(puz.c) < 0) return reject('Every word needs the yellow letter ' + puz.c.toUpperCase());
    if (found.indexOf(w) >= 0) return reject('Already found');
    var bonus = !isMain(w);
    if (bonus && (App.words.blocked(w) || !(puz.b.indexOf(w) >= 0 || App.words.has(w)))) return reject('Not in the word list');
    var before = rankOf(score());
    found.push(w); saveFound();
    var p = points(w);
    toast((bonus ? 'Bonus word! ' : '') + (isPangram(w) ? 'Pangram! +' + p + ' 🎉' : (p === 1 ? 'Good! +1' : p < 7 ? 'Nice! +' + p : 'Awesome! +' + p)), 1500);
    typed = ''; render();
    var after = rankOf(score());
    if (after !== before) setTimeout(function () {
      if (after === 'Queen Bee') {
        // The puzzle is finished. The buttons only wake up after a moment, so a tap that was
        // meant for the hive can't land on "Next level" by accident.
        App.modal('<div class="big-emoji">👑🐝</div><h2>Queen Bee!</h2><p style="text-align:center">You found every word on the list!</p>' +
          '<div class="btn-row"><button class="btn" id="b-go-next" disabled>Next level &#x203A;</button><button class="btn alt" id="b-stay" disabled>Stay here</button></div>');
        setTimeout(function () {
          var n = document.getElementById('b-go-next'), st = document.getElementById('b-stay');
          if (n) { n.disabled = false; n.onclick = function () { App.closeModal(); load(idx + 1); }; }
          if (st) { st.disabled = false; st.onclick = function () { App.closeModal(); }; }
        }, 1500);
      } else if (after === 'Genius') {
        toast('🧠 Genius! Keep going for Queen Bee 👑 — tap Next whenever you like', 3200);
      } else toast('New rank: ' + after + '!', 1800);
    }, 900);
  }

  function shuffle() {
    for (var i = outer.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = outer[i]; outer[i] = outer[j]; outer[j] = t; }
    render();
  }

  // ---------- help ----------
  function remaining() { return puz.w.filter(function (w) { return found.indexOf(w) < 0; }); }
  function hint() {
    var left = remaining();
    if (!left.length) return toast('You found them all! 👑');
    var w = left[Math.floor(Math.random() * left.length)];
    var hints = S.get('bee.hints', 0) + 1; S.set('bee.hints', hints);
    App.modal('<div class="big-emoji">💡</div><h2>Try this one</h2><p style="text-align:center;font-size:18px">A <b>' + w.length + '-letter</b> word starting with <b style="text-transform:uppercase;color:#c48a00">' + w.slice(0, 2) + '</b>' +
      (isPangram(w) ? '<br>…and it’s a <b>pangram</b> (uses every letter)!' : '') + '</p>');
  }
  function clues() {
    var left = remaining(), lens = {}, two = {}, rows = {};
    left.forEach(function (w) {
      var L = Math.min(w.length, 10); lens[L] = 1;
      rows[w[0]] = rows[w[0]] || {}; rows[w[0]][L] = (rows[w[0]][L] || 0) + 1;
      two[w.slice(0, 2)] = (two[w.slice(0, 2)] || 0) + 1;
    });
    var cols = Object.keys(lens).map(Number).sort(function (a, b) { return a - b; });
    var pgLeft = left.filter(isPangram).length;
    var html = '<h2>Clues</h2><p style="text-align:center">' + left.length + ' word' + (left.length === 1 ? '' : 's') + ' left' + (pgLeft ? ' · ' + pgLeft + ' pangram' + (pgLeft > 1 ? 's' : '') : '') + '</p>';
    if (left.length) {
      html += '<h3>Words left by first letter and length</h3><table class="b-grid"><tr><th></th>' + cols.map(function (c) { return '<th>' + (c === 10 ? '10+' : c) + '</th>'; }).join('') + '<th>Σ</th></tr>' +
        Object.keys(rows).sort().map(function (l) {
          var tot = 0;
          return '<tr><th style="text-transform:uppercase;color:var(--ink)">' + l + '</th>' + cols.map(function (c) { var n = rows[l][c] || 0; tot += n; return '<td class="' + (n ? '' : 'z') + '">' + (n || '-') + '</td>'; }).join('') + '<td><b>' + tot + '</b></td></tr>';
        }).join('') + '</table>' +
        '<h3>First two letters</h3><div class="b-two">' + Object.keys(two).sort().map(function (k) { return '<span>' + k + '<i>-' + two[k] + '</i></span>'; }).join('') + '</div>' +
        '<div class="btn-row"><button class="btn alt" id="b-reveal">Show all the answers</button></div>';
    }
    var body = App.modal(html);
    var rv = body.querySelector('#b-reveal');
    if (rv) rv.onclick = function () {
      App.modal('<h2>All answers</h2><p style="text-align:center;color:var(--muted)">Grey words are ones you hadn’t found yet.</p><div class="b-words">' +
        puz.w.map(function (w) { return '<div class="' + (isPangram(w) ? 'pg ' : '') + (found.indexOf(w) < 0 ? 'miss' : '') + '">' + w + '</div>'; }).join('') + '</div>' +
        '<div class="btn-row"><button class="btn" id="b-go-next2">Next level &#x203A;</button></div>');
      document.getElementById('b-go-next2').onclick = function () { App.closeModal(); load(idx + 1); };
    };
  }
  function showFound() {
    var list = found.slice().sort();
    App.modal('<h2>Your words (' + list.length + ')</h2>' + (list.length ? '<div class="b-words">' + list.map(function (w) {
      return '<div class="' + (isPangram(w) ? 'pg' : '') + '">' + w + ' <small style="color:var(--muted)">+' + points(w) + (isMain(w) ? '' : ' ⭐ bonus') + '</small></div>'; }).join('') + '</div>' :
      '<p style="text-align:center">No words yet — you can do it!</p>'));
  }
  function help() {
    App.modal('<h2>How to play Spelling Bee</h2><p>Make as many words as you can from the 7 letters.</p>' +
      '<p>• Words must be <b>4 letters or longer</b>.<br>• Every word must use the <b>yellow centre letter</b>.<br>• Letters can be used more than once.</p>' +
      '<h3>Points</h3><p>4-letter words score 1 point. Longer words score 1 point per letter. A <b>pangram</b> uses all 7 letters and scores 7 extra points!</p>' +
      '<h3>Ranks</h3><p>Climb from Beginner to <b>Genius</b>, and find every word on the puzzle\'s list to become <b>Queen Bee</b> 👑.</p>' +
      '<h3>Bonus words</h3><p>Any other real word that follows the rules counts too, as a ⭐ <b>bonus word</b> — it adds points to your score.</p>' +
      '<h3>Stuck?</h3><p><b>Hint</b> gives the start of a word. <b>Clues</b> shows how many words are left for each letter and length, and can show all the answers. <b>&#x21BB;</b> mixes up the letters to help you spot new words.</p>' +
      '<p>Use <b>Next</b> and <b>Prev</b> to move between levels whenever you like — your words on each level are saved.</p>');
  }

  // ---------- wiring ----------
  buildHive();
  hiveEl.addEventListener('click', function (e) { var b = e.target.closest('.b-cell'); if (b) add(b.textContent); });
  document.getElementById('b-del').onclick = del;
  document.getElementById('b-enter').onclick = enter;
  document.getElementById('b-shuffle').onclick = shuffle;
  document.getElementById('b-prev').onclick = function () { load(idx - 1); };
  document.getElementById('b-next').onclick = function () { load(idx + 1); };
  document.getElementById('b-hint').onclick = hint;
  document.getElementById('b-grid').onclick = clues;
  document.getElementById('b-found').onclick = showFound;
  document.getElementById('b-help-btn').onclick = help;
  document.addEventListener('keydown', function (e) {
    if (!document.getElementById('screen-bee').classList.contains('active')) return;
    if (!document.getElementById('modal').classList.contains('hidden')) return;
    if (e.key === 'Enter') enter(); else if (e.key === 'Backspace') del(); else if (e.key === ' ') shuffle();
    else if (/^[a-zA-Z]$/.test(e.key)) add(e.key.toLowerCase());
  });

  App.screens.bee = {
    onShow: function () {
      App.words.load();
      load(idx);
      if (!S.get('bee.seenHelp', false)) { S.set('bee.seenHelp', true); help(); }
    },
    homeSub: function () {
      var lv = S.get('bee.level', 0) + 1, ranks = S.get('bee.ranks', {}), g = 0;
      Object.keys(ranks).forEach(function (k) { if (ranks[k] === 'Genius' || ranks[k] === 'Queen Bee') g++; });
      return 'Level ' + lv + (g ? ' · 🧠 Genius on ' + g : ' · Make words from 7 letters');
    }
  };
  App.bee = { current: function () { return { idx: idx, puz: puz, found: found }; } };
})();
