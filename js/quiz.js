/* Shared picture-quiz engine used by the Flag Quiz and Railroad Crossings.
   A game gives it questions and says how to draw the prompt and the answer buttons;
   this file handles setup, timing, scoring, the results card and best scores. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  /* cfg:
       id        screen name (section id is "screen-" + id), key = storage prefix
       modes     [{ id, icon, title, sub }]            (optional, one mode if left out)
       filters   { label, all, values: [..] }          (optional chips, e.g. continents)
       counts    [10, 20, 0]                           (0 means "All")
       timers    [0, 10, 15, 20]                       (optional, seconds per question)
       pool(mode, filter)        -> array of questions
       prompt(q, mode)           -> html shown above the answers
       options(q, mode, pool)    -> array of 4 answer objects, one of which is the right one
       optKey(o)                 -> unique key of an answer; answerKey(q, mode) -> key of the right one
       optHtml(o, mode)          -> html inside an answer button
       optClass(mode)            -> extra class for the answers grid (optional)
       reveal(q, mode, right)    -> html shown after answering (optional)
       review(q, mode)           -> html for the "ones you missed" list
       intro                     -> html shown at the top of the setup card
       extraSetup                -> html shown under the Start button (optional) */
  App.makeQuiz = function (cfg) {
    var body = document.getElementById(cfg.id + '-body');
    var tag = document.getElementById(cfg.id + '-tag');
    var modes = cfg.modes || [{ id: 'main' }];
    var st = S.get(cfg.key + '.setup', {});
    var set = {
      mode: st.mode || modes[0].id,
      filter: st.filter || '',
      count: st.count === undefined ? cfg.counts[0] : st.count,
      timer: st.timer === undefined ? 0 : st.timer
    };
    if (!modes.some(function (m) { return m.id === set.mode; })) set.mode = modes[0].id;
    var phase = 'setup', qs = [], qi = 0, right = 0, missed = [], streak = 0, bestStreak = 0, answered = false;
    var timerId = null, timeLeft = 0, poolNow = [];

    function saveSetup() { S.set(cfg.key + '.setup', set); }
    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    function bests() { return S.get(cfg.key + '.best', {}); }

    // ---------- setup ----------
    function chips(name, list, cur, label) {
      return '<div class="q-chips" data-set="' + name + '">' + list.map(function (v) {
        return '<button class="seg' + (String(v) === String(cur) ? ' on' : '') + '" data-v="' + esc(v) + '">' + esc(label(v)) + '</button>';
      }).join('') + '</div>';
    }
    function renderSetup() {
      phase = 'setup'; stopTimer();
      tag.textContent = 'New game';
      var h = '<div class="q-card">' + (cfg.intro || '');
      if (modes.length > 1) {
        h += '<h3>What do you want to play?</h3><div class="choice-grid q-modes">' + modes.map(function (m) {
          return '<button class="choice' + (m.id === set.mode ? ' on' : '') + '" data-mode="' + m.id + '"><div class="q-mode-icon">' + m.icon + '</div>' +
            esc(m.title) + '<small>' + esc(m.sub) + '</small></button>';
        }).join('') + '</div>';
      }
      if (cfg.filters) {
        h += '<h3>' + esc(cfg.filters.label) + '</h3>' + chips('filter', [''].concat(cfg.filters.values), set.filter,
          function (v) { return v === '' ? cfg.filters.all : v; });
      }
      h += '<h3>How many questions?</h3>' + chips('count', cfg.counts, set.count, function (v) { return String(v) === '0' ? 'All' : v; });
      if (cfg.timers) {
        h += '<h3>Timer</h3>' + chips('timer', cfg.timers, set.timer, function (v) { return String(v) === '0' ? 'No timer' : v + ' sec'; });
      }
      h += '<div class="btn-row"><button class="btn q-start">Let\'s go!</button></div>';
      var b = bests()[set.mode + '|' + set.filter];
      h += '<p class="q-best">' + (b ? 'Best so far: ' + b.right + ' out of ' + b.total + ' (' + b.pct + '%)' : '&nbsp;') + '</p>';
      h += (cfg.extraSetup || '') + '</div>';
      body.innerHTML = h;
    }

    // ---------- play ----------
    function start(list) {
      poolNow = cfg.pool(set.mode, set.filter);
      qs = list || shuffle(poolNow);
      if (!list && set.count > 0) qs = qs.slice(0, set.count);
      qi = 0; right = 0; missed = []; streak = 0; bestStreak = 0;
      phase = 'play';
      renderQuestion();
    }
    function renderQuestion() {
      var q = qs[qi]; answered = false;
      tag.textContent = (qi + 1) + ' of ' + qs.length;
      var opts = cfg.options(q, set.mode, poolNow);
      var h = '<div class="q-top"><div class="q-prog"><i style="width:' + (100 * qi / qs.length) + '%"></i></div>' +
        '<span class="q-score">&#x2B50; ' + right + '</span></div>';
      if (set.timer > 0) h += '<div class="q-timer"><i id="' + cfg.id + '-tbar"></i></div>';
      h += '<div class="q-prompt">' + cfg.prompt(q, set.mode) + '</div>';
      h += '<div class="q-opts ' + (cfg.optClass ? cfg.optClass(set.mode) : '') + '">' + opts.map(function (o) {
        return '<button class="q-opt" data-k="' + esc(cfg.optKey(o)) + '">' + cfg.optHtml(o, set.mode) + '</button>';
      }).join('') + '</div>';
      h += '<div class="q-after" id="' + cfg.id + '-after"></div>';
      body.innerHTML = h;
      body.scrollTop = 0;
      stopTimer();
      if (set.timer > 0) {
        timeLeft = set.timer * 10;
        var bar = document.getElementById(cfg.id + '-tbar');
        timerId = setInterval(function () {
          timeLeft--;
          bar.style.width = Math.max(0, 100 * timeLeft / (set.timer * 10)) + '%';
          if (timeLeft <= 30) bar.classList.add('low');
          if (timeLeft <= 0) answer(null);
        }, 100);
      }
    }
    function answer(key) {
      if (answered || phase !== 'play') return;
      answered = true; stopTimer();
      var q = qs[qi], ok = key !== null && key === String(cfg.answerKey(q, set.mode));
      body.querySelectorAll('.q-opt').forEach(function (b) {
        var k = b.getAttribute('data-k');
        b.disabled = true;
        if (k === String(cfg.answerKey(q, set.mode))) b.classList.add('right');
        else if (k === key) b.classList.add('wrong');
        else b.classList.add('dim');
      });
      if (ok) { right++; streak++; bestStreak = Math.max(bestStreak, streak); }
      else { streak = 0; missed.push(q); App.vibrate(60); }
      var cheer = ['Yes!', 'Correct!', 'Well done!', 'Brilliant!', 'You got it!'][Math.floor(Math.random() * 5)];
      var msg = ok ? cheer + (streak >= 3 ? ' ' + streak + ' in a row!' : '') : (key === null ? 'Time\'s up!' : 'Not quite.');
      var last = qi === qs.length - 1;
      document.getElementById(cfg.id + '-after').innerHTML =
        '<div class="q-verdict ' + (ok ? 'ok' : 'no') + '">' + msg + '</div>' +
        (cfg.reveal ? '<div class="q-reveal">' + cfg.reveal(q, set.mode, ok) + '</div>' : '') +
        '<div class="btn-row"><button class="btn q-next">' + (last ? 'See my score' : 'Next &#x203A;') + '</button></div>';
      var sc = body.querySelector('.q-score'); if (sc) sc.innerHTML = '&#x2B50; ' + right;
      var nb = body.querySelector('.q-next'); if (nb && nb.scrollIntoView) nb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function next() {
      if (qi < qs.length - 1) { qi++; renderQuestion(); } else finish();
    }

    // ---------- results ----------
    function finish() {
      phase = 'done'; stopTimer();
      var total = qs.length, pct = Math.round(100 * right / total);
      var all = bests(), k = set.mode + '|' + set.filter, old = all[k], isBest = false;
      if (total >= 5 && (!old || pct > old.pct || (pct === old.pct && total > old.total))) {
        all[k] = { right: right, total: total, pct: pct }; S.set(cfg.key + '.best', all); isBest = true;
      }
      var tot = S.get(cfg.key + '.totals', { games: 0, right: 0, asked: 0 });
      tot.games++; tot.right += right; tot.asked += total; S.set(cfg.key + '.totals', tot);
      tag.textContent = 'Finished';
      var face = pct === 100 ? '&#x1F3C6;' : pct >= 80 ? '&#x1F31F;' : pct >= 50 ? '&#x1F44D;' : '&#x1F4AA;';
      var line = pct === 100 ? 'Perfect score!' : pct >= 80 ? 'Fantastic!' : pct >= 50 ? 'Good job!' : 'Keep practising!';
      var h = '<div class="q-card"><div class="big-emoji">' + face + '</div><h2>' + line + '</h2>' +
        '<div class="stat-row"><div><b>' + right + '/' + total + '</b><small>Correct</small></div>' +
        '<div><b>' + pct + '%</b><small>Score</small></div><div><b>' + bestStreak + '</b><small>Best streak</small></div></div>' +
        (isBest && old ? '<p class="q-best">New best score!</p>' : '') +
        '<div class="btn-row">' + (missed.length ? '<button class="btn q-retry">Practise the ones I missed</button>' : '') +
        '<button class="btn' + (missed.length ? ' alt' : '') + ' q-again">Play again</button><button class="btn alt q-new">Change game</button></div>';
      if (missed.length) {
        h += '<h3>The ones you missed</h3><div class="q-review">' + missed.map(function (q) {
          return '<div class="q-rev-item">' + cfg.review(q, set.mode) + '</div>'; }).join('') + '</div>';
      }
      body.innerHTML = h + '</div>';
      body.scrollTop = 0;
    }

    body.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || !body.contains(t)) return;
      if (t.classList.contains('q-opt')) return answer(t.getAttribute('data-k'));
      if (t.classList.contains('q-next')) return next();
      if (t.classList.contains('q-start') || t.classList.contains('q-again')) return start();
      if (t.classList.contains('q-retry')) return start(shuffle(missed));
      if (t.classList.contains('q-new')) return renderSetup();
      if (t.hasAttribute('data-mode')) { set.mode = t.getAttribute('data-mode'); saveSetup(); return renderSetup(); }
      var grp = t.closest('[data-set]');
      if (grp) {
        var name = grp.getAttribute('data-set'), v = t.getAttribute('data-v');
        set[name] = name === 'filter' ? v : parseInt(v, 10);
        saveSetup(); return renderSetup();
      }
      if (cfg.onClick) cfg.onClick(t);
    });

    App.screens[cfg.id] = {
      onShow: function () { if (phase !== 'play') renderSetup(); },
      onHide: function () { stopTimer(); if (phase === 'play' && answered === false && set.timer > 0) { phase = 'setup'; } },
      homeSub: function () {
        var tot = S.get(cfg.key + '.totals', null);
        return tot && tot.asked ? tot.games + (tot.games === 1 ? ' game' : ' games') + ' played · ' + Math.round(100 * tot.right / tot.asked) + '% correct' : '';
      }
    };
    renderSetup();
    return { shuffle: shuffle };
  };
  App.shuffle = shuffle;
})();
