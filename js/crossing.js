/* Railroad Crossings: a photo of a real crossing and its sign — which country is it in?
   Photos are bundled in img/crossings/ (from Wikimedia Commons, credits in crossing-data.js). */
(function () {
  'use strict';
  var P = window.CROSSING_PHOTOS, K = window.CROSSING_COUNTRIES, esc = App.esc;
  var codes = Object.keys(K);
  function flag(c) { return '<img class="flag" src="img/flags/' + c + '.svg" alt="">'; }
  function src(q) { return 'img/crossings/' + q.f; }

  // The clearest photo of each country's sign, used on the "Learn the signs" page.
  var LEAD = { ca: 'ca-2.jpg', fi: 'fi-2.jpg', us: 'us-2.jpg', de: 'de-4.jpg', fr: 'fr-2.jpg', 'in': 'in-2.jpg', gb: 'gb-2.jpg',
    se: 'se-1.jpg', nz: 'nz-3.jpg', id: 'id-2.jpg', tw: 'tw-3.jpg', jp: 'jp-5.jpg', ru: 'ru-3.jpg' };

  var helpHtml = '<h2>Railroad Crossings</h2>' +
    '<p>You will see a photo of a real railroad crossing somewhere in the world.</p>' +
    '<p>Look closely at the <b>crossing sign</b>, the lights and the gates — every country does them a little differently. Then pick the country from the 4 choices.</p>' +
    '<p>Tap <b>Learn the signs</b> first if you want to study them.</p>';

  function learn() {
    var h = '<h2>Crossing signs of the world</h2><div class="x-learn">' + codes.map(function (c) {
      var first = P.filter(function (p) { return LEAD[c] ? p.f === LEAD[c] : p.c === c; })[0];
      return '<div class="x-learn-item"><img class="x-shot" loading="lazy" src="' + src(first) + '" alt="">' +
        '<b>' + flag(c) + esc(K[c].n) + '</b><p>' + esc(K[c].fact) + '</p></div>';
    }).join('') + '</div>';
    App.modal(h);
  }
  function credits() {
    var h = '<h2>Photo credits</h2><p class="x-credits">All photos are from Wikimedia Commons and are used under their free licences. Some were resized or cropped.</p><div class="x-credits">' +
      P.map(function (p) {
        return '<div>' + flag(p.c) + ' <b>' + esc(p.t) + '</b><br>' + esc(p.by || 'Unknown author') + ' · ' + esc(p.lic) + '</div>';
      }).join('') + '</div>';
    App.modal(h);
  }

  App.makeQuiz({
    id: 'crossing', key: 'crossing',
    intro: '<p class="q-intro">' + P.length + ' real railroad crossings from ' + codes.length + ' countries.<br>Look at the crossing sign and guess the country!</p>',
    counts: [10, 20, 0],
    pool: function () { return P; },
    prompt: function (q) {
      return '<div class="x-photo"><img src="' + src(q) + '" alt="Railroad crossing"></div><div class="q-ask">Which country is this crossing in?</div>';
    },
    options: function (q) {
      var others = App.shuffle(codes.filter(function (c) { return c !== q.c; })).slice(0, 3);
      return App.shuffle([q.c].concat(others));
    },
    optKey: function (c) { return c; },
    answerKey: function (q) { return q.c; },
    optHtml: function (c) { return flag(c) + '<span>' + esc(K[c].n) + '</span>'; },
    reveal: function (q) {
      return '<div class="x-fact">' + flag(q.c) + ' <b>' + esc(K[q.c].n) + '.</b> ' + esc(K[q.c].fact) + '</div>' +
        '<div class="x-credit">Photo: ' + esc(q.by || 'Unknown author') + ' · ' + esc(q.lic) + ' · Wikimedia Commons</div>';
    },
    review: function (q) { return '<img class="x-thumb" src="' + src(q) + '" alt=""><span>' + flag(q.c) + ' ' + esc(K[q.c].n) + '</span>'; },
    extraSetup: '<div class="q-links"><button class="linkbtn" data-x="learn">&#x1F6A6; Learn the signs</button><button class="linkbtn" data-x="credits">Photo credits</button></div>',
    onClick: function (t) {
      if (t.getAttribute('data-x') === 'learn') learn();
      if (t.getAttribute('data-x') === 'credits') credits();
    }
  });
  document.getElementById('x-help-btn').addEventListener('click', function () { App.modal(helpHtml); });
})();
