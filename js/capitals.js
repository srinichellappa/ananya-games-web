/* Capitals Quiz: name the capital of a country, or name the country for a capital. 197 countries. */
(function () {
  'use strict';
  var C = window.CAPITAL_COUNTRIES, esc = App.esc;
  function flag(c) { return '<img class="flag" src="img/flags/' + c.c + '.svg" alt="">'; }

  App.makeQuiz({
    id: 'capitals', key: 'capitals',
    intro: '<p class="q-intro">How many of the world\'s ' + C.length + ' capital cities do you know?</p>',
    modes: [
      { id: 'capital', icon: '&#x1F3DB;&#xFE0F;', title: 'Name the capital', sub: 'See a country, pick its capital' },
      { id: 'country', icon: '&#x1F30D;', title: 'Name the country', sub: 'See a capital, pick its country' }
    ],
    filters: { label: 'Which part of the world?', all: 'Whole world',
      values: ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'] },
    counts: [10, 20, 30, 0],
    timers: [0, 10, 15, 20],
    pool: function (mode, region) { return region ? C.filter(function (c) { return c.r === region; }) : C; },
    prompt: function (q, mode) {
      return mode === 'capital'
        ? '<div class="q-ask">What is the capital of</div><div class="k-big">' + flag(q) + '</div><div class="f-name">' + esc(q.n) + '?</div>'
        : '<div class="q-ask">Which country\'s capital is</div><div class="f-name k-city">' + esc(q.cap) + '?</div>';
    },
    options: function (q, mode, pool) {
      var near = App.shuffle(pool.filter(function (c) { return c.c !== q.c && c.r === q.r && c.cap !== q.cap; }));
      if (mode === 'country') return App.shuffle([q].concat(near.slice(0, 3)));
      // Name the capital: one tricky answer is another big city of the same country,
      // the other two are capitals of nearby countries.
      var wrong = [];
      var own = App.shuffle(q.o.filter(function (x) { return x !== q.cap; }));
      if (own.length) wrong.push({ k: 'o', t: own[0] });
      near.slice(0, 3 - wrong.length).forEach(function (c) { wrong.push({ k: c.c, t: c.cap }); });
      return App.shuffle([{ k: q.c, t: q.cap }].concat(wrong));
    },
    optKey: function (o) { return o.k || o.c; },
    answerKey: function (q) { return q.c; },
    optHtml: function (o, mode) { return mode === 'capital' ? esc(o.t) : flag(o) + '<span>' + esc(o.n) + '</span>'; },
    reveal: function (q) {
      return '<span class="f-rev">' + flag(q) + ' <b>' + esc(q.cap) + '</b> is the capital of <b>' + esc(q.n) + '</b></span>';
    },
    review: function (q) { return flag(q) + '<span>' + esc(q.n) + '<br><small>' + esc(q.cap) + '</small></span>'; }
  });
})();
