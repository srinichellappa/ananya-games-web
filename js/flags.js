/* Flag Quiz: name the country from its flag, or find the flag for a country. 197 countries.
   Every flag is shown as a country marble (Ananya is a big marble-racing fan). */
(function () {
  'use strict';
  var C = window.FLAG_COUNTRIES, esc = App.esc;
  function img(c, roll) { return '<span class="marble' + (roll ? ' roll' : '') + '"><img src="img/flags/' + c.c + '.svg" alt=""></span>'; }

  App.makeQuiz({
    id: 'flags', key: 'flags',
    intro: '<p class="q-intro">How many of the world\'s ' + C.length + ' flags do you know?</p>',
    modes: [
      { id: 'name', icon: img({ c: 'jp' }), title: 'Name the country', sub: 'See a flag, pick its name' },
      { id: 'find', icon: '&#x1F50D;', title: 'Find the flag', sub: 'See a name, pick its flag' }
    ],
    filters: { label: 'Which part of the world?', all: 'Whole world',
      values: ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'] },
    counts: [10, 20, 30, 0],
    timers: [0, 10, 15, 20],
    pool: function (mode, region) { return region ? C.filter(function (c) { return c.r === region; }) : C; },
    prompt: function (q, mode) {
      return mode === 'name'
        ? '<div class="f-big">' + img(q, true) + '</div><div class="q-ask">Which country is this?</div>'
        : '<div class="q-ask">Which flag belongs to</div><div class="f-name">' + esc(q.n) + '?</div>';
    },
    options: function (q, mode, pool) {
      // Three wrong answers from the same part of the world when possible, so the choices are fair.
      var near = App.shuffle(pool.filter(function (c) { return c.c !== q.c && c.r === q.r; })).slice(0, 3);
      return App.shuffle([q].concat(near));
    },
    optKey: function (o) { return o.c; },
    answerKey: function (q) { return q.c; },
    optHtml: function (o, mode) { return mode === 'name' ? esc(o.n) : img(o); },
    optClass: function (mode) { return mode === 'find' ? 'q-opts-img' : ''; },
    reveal: function (q, mode, ok) {
      return mode === 'find' || !ok ? '<span class="f-rev">' + img(q) + ' <b>' + esc(q.n) + '</b></span>' : '';
    },
    review: function (q) { return img(q) + '<span>' + esc(q.n) + '</span>'; }
  });
})();
