/* dictionary.js — shared English word list (ENABLE, public domain, in wordlist.js) for Spelling Bee and Word Tiles.
   Loaded only when a word game opens. A short blocklist keeps rude words out of a kids' app. */
(function () {
  'use strict';
  var BLOCK = ('anal anus arse arses ass asses asshole bastard bastards bitch bitches bitchy boob boobs boobies bollocks cock cocks crap crappy ' +
    'cunt cunts damn damned dick dicks dildo dildos dyke dykes fag fags faggot faggots fart farts farted farting fuck fucked fucker fuckers fucking fucks ' +
    'hooker hookers horny jizz nigger niggers penis penises piss pissed pisses porn porno pornos prick pricks pube pubes pussy pussies rape raped raper ' +
    'rapes rapist rapists scrotum scrota semen sexy shit shits shitty shat slut sluts slutty sperm sperms tit tits titty turd turds twat twats vagina ' +
    'vaginae vaginas wank wanked wanker wanks whore whores').toUpperCase().split(' ');
  var blocked = new Set(BLOCK), W = null, loading = false, waiting = [];
  App.words = {
    load: function (cb) {
      if (W) { if (cb) cb(); return; }
      if (cb) waiting.push(cb);
      if (loading) return;
      loading = true;
      var s = document.createElement('script');
      s.src = 'js/wordlist.js';
      s.onload = function () {
        W = new Set(window.WT_WORDS_RAW.split('\n')); window.WT_WORDS_RAW = null; loading = false;
        waiting.splice(0).forEach(function (f) { f(); });
      };
      s.onerror = function () { W = new Set(); loading = false; waiting.splice(0).forEach(function (f) { f(); }); };
      document.head.appendChild(s);
    },
    ready: function () { return !!W; },
    has: function (w) { w = String(w).toUpperCase(); return !!W && W.has(w) && !blocked.has(w); },
    blocked: function (w) { return blocked.has(String(w).toUpperCase()); },
    size: function () { return W ? W.size : 0; }
  };
})();
