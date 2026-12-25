/* Knock Knock: tap your way through classic knock-knock jokes, just like telling them out loud.
   "Knock knock!" → "Who's there?" → "Lettuce." → "Lettuce who?" → the punchline.
   Jokes don't repeat until you've heard them all; ⭐ keeps your favourites. */
(function () {
  'use strict';
  var S = App.Store, esc = App.esc;
  var body = document.getElementById('kk-body'), tag = document.getElementById('kk-tag');

  // [who's there, punchline, emoji]
  var J = {
    food: [
      ['Lettuce', 'Lettuce in, it\'s cold out here!', '🥬'],
      ['Orange', 'Orange you going to open the door?', '🍊'],
      ['Olive', 'Olive you, and I missed you!', '🫒'],
      ['Cash', 'No thanks, I\'d rather have peanuts!', '🥜'],
      ['Butter', 'Butter let me in, I need the bathroom!', '🧈'],
      ['Bean', 'Bean a long time since I saw you!', '🫘'],
      ['Water', 'Water you doing? Let me in!', '💧'],
      ['Ketchup', 'Ketchup with me and I\'ll tell you!', '🍅'],
      ['Figs', 'Figs the doorbell, it\'s broken!', '🔔'],
      ['Muffin', 'Muffin to worry about, it\'s just me!', '🧁'],
      ['Honeydew', 'Honeydew you want to dance?', '🍈'],
      ['Peas', 'Peas let me in!', '🟢'],
      ['Doughnut', 'Doughnut ask, it\'s a secret!', '🍩'],
      ['Bacon', 'Bacon a cake for your birthday!', '🎂'],
      ['Turnip', 'Turnip the music, let\'s dance!', '🎶'],
      ['Cereal', 'Cereal pleasure to meet you!', '🥣'],
      ['Kiwi', 'Kiwi go to the park now?', '🥝'],
      ['Juicy', 'Juicy what I just saw?', '🧃'],
      ['Candy', 'Candy you open the door already?', '🍬'],
      ['Tuna', 'Tuna piano, it sounds funny!', '🎹'],
      ['Egg', 'Egg-cited to see me?', '🥚'],
      ['Mint', 'Mint to tell you, I\'m here!', '🌿'],
      ['Arthur', 'Arthur any more biscuits left?', '🍪'],
      ['Pudding', 'Pudding on my shoes, I\'ll be right in!', '👟']
    ],
    animals: [
      ['Cows go', 'No silly, cows go MOO!', '🐄'],
      ['Owls say', 'Yes, they do!', '🦉'],
      ['Interrupting cow', 'MOOOOO! (Oops, sorry for interrupting!)', '🐮'],
      ['Kanga', 'No, it\'s kangaROO!', '🦘'],
      ['Owl', 'Owl tell you later!', '🦉'],
      ['Goat', 'Goat to the door and find out!', '🐐'],
      ['Moose', 'Moose you be so nosy?', '🦌'],
      ['Alpaca', 'Alpaca the suitcase, you load the car!', '🦙'],
      ['Rhino', 'Rhino every knock-knock joke there is!', '🦏'],
      ['Gorilla', 'Gorilla me a cheese sandwich, please!', '🦍'],
      ['Toucan', 'Toucan play at this game!', '🦜'],
      ['Iguana', 'Iguana hold your hand!', '🦎'],
      ['Weasel', 'Weasel while you work!', '🎵'],
      ['Llama', 'Llama tell you another joke!', '🦙'],
      ['Ant', 'Ant you going to let me in?', '🐜'],
      ['Bee', 'Bee nice and open the door!', '🐝'],
      ['Hippo', 'Hippo birthday to you!', '🦛'],
      ['Cheetah', 'Cheetahs never win!', '🐆'],
      ['Some bunny', 'Some bunny loves you!', '🐰'],
      ['Honey bee', 'Honey bee a dear and open the door!', '🍯'],
      ['Yak', 'Yakety yak, I could talk all day!', '🐂'],
      ['Duck', 'Duck! Something\'s flying at you!', '🦆'],
      ['Bat', 'Bat you can\'t guess who this is!', '🦇']
    ],
    names: [
      ['Boo', 'Don\'t cry, it\'s only a joke!', '👻'],
      ['Tank', 'You\'re welcome!', '😊'],
      ['Annie', 'Annie-body home?', '🏠'],
      ['Harry', 'Harry up, it\'s cold out here!', '🥶'],
      ['Justin', 'Justin time for dinner!', '🍽️'],
      ['Luke', 'Luke through the keyhole and you\'ll see!', '🔑'],
      ['Abby', 'Abby birthday to you!', '🎉'],
      ['Isabel', 'Isabel working? I had to knock!', '🔔'],
      ['Anita', 'Anita borrow a pencil!', '✏️'],
      ['Ken', 'Ken I come in?', '🚪'],
      ['Wanda', 'Wanda go to the park?', '🛝'],
      ['Alex', 'Alex-plain later, let me in!', '🙋'],
      ['Ben', 'Ben knocking for ages!', '⏳'],
      ['Al', 'Al give you a hug if you open the door!', '🤗'],
      ['Will', 'Will you let me in already?', '🙏'],
      ['Ida', 'Ida know, why don\'t you tell me?', '🤷'],
      ['Sadie', 'Sadie magic word and I\'ll come in!', '✨'],
      ['Dewey', 'Dewey have to keep telling knock-knock jokes?', '😂'],
      ['Nana', 'Nana your business!', '🤫'],
      ['Lena', 'Lena little closer and I\'ll tell you!', '👂'],
      ['Claire', 'Claire the way, I\'m coming in!', '🏃'],
      ['Tyrone', 'Tyrone shoelaces!', '👟'],
      ['Owen', 'Owen are you going to let me in?', '⌚'],
      ['Shirley', 'Shirley you know who I am!', '😎'],
      ['Iva', 'Iva sore hand from all this knocking!', '✊'],
      ['Theodore', 'Theodore is stuck, please open it!', '🚪'],
      ['Watson', 'Watson TV tonight?', '📺'],
      ['Mikey', 'Mikey doesn\'t fit in the keyhole!', '🗝️'],
      ['Amos', 'A mosquito bit me!', '🦟'],
      ['Andy', 'Andy mosquito bit me again!', '🦟'],
      ['Norway', 'Norway am I leaving until you open this door!', '🇳🇴'],
      ['Oswald', 'Oswald my bubble gum!', '🫧']
    ],
    silly: [
      ['Atch', 'Bless you!', '🤧'],
      ['Ya', 'Wow, I\'m excited to see you too! Yahoo!', '🤠'],
      ['Woo', 'Glad you\'re excited too!', '🥳'],
      ['Cook', 'Hey! Who are you calling cuckoo?', '🐦'],
      ['Spell', 'W. H. O.', '🔤'],
      ['Hawaii', 'I\'m fine, Hawaii you?', '🌺'],
      ['Little old lady', 'I didn\'t know you could yodel!', '👵'],
      ['Who', 'Is there an owl in here?', '🦉'],
      ['Tennis', 'Tennis five plus five!', '🎾'],
      ['Cargo', 'Car go beep beep!', '🚗'],
      ['Broken pencil', 'Never mind, it\'s pointless!', '✏️'],
      ['Wooden shoe', 'Wooden shoe like to hear another joke?', '👞'],
      ['Says', 'Says me, that\'s who!', '🙋'],
      ['Police', 'Police let me in, it\'s chilly out here!', '🚓'],
      ['Radio', 'Radio not, here I come!', '📻'],
      ['Leaf', 'Leaf me alone!', '🍃'],
      ['Snow', 'Snow use, I forgot my name!', '❄️'],
      ['Abe', 'Abe C D E F G!', '🔠'],
      ['Weirdo', 'Weirdo you think you\'re going?', '🤪'],
      ['Thermos', 'Thermos be a better way to get in!', '🤔'],
      ['Dozen', 'Dozen anybody want to let me in?', '🥚'],
      ['Nobel', 'No bell, that\'s why I knocked!', '🔕'],
      ['Ears', 'Ears another knock-knock joke for you!', '👂'],
      ['Avenue', 'Avenue knocked on this door before?', '🛣️'],
      ['Stopwatch', 'Stopwatch you\'re doing and let me in!', '⏱️'],
      ['Heart', 'Heart to hear you, speak up!', '❤️'],
      ['Alien', 'Um, how many aliens do you know?', '👽'],
      ['Yukon', 'Yukon say that again!', '🗣️'],
      ['Ice cream', 'Ice cream every time I see a spider!', '🕷️'],
      ['Europe', 'Europe early today! Did you sleep well?', '🌅']
    ]
  };
  var CATS = [['all', 'All', '🎲'], ['food', 'Food', '🍎'], ['animals', 'Animals', '🐾'], ['names', 'Names', '🙋'], ['silly', 'Silly', '🤪'], ['fav', 'Favourites', '⭐']];
  var ALL = [];
  Object.keys(J).forEach(function (c) { J[c].forEach(function (j) { ALL.push({ cat: c, who: j[0], punch: j[1], em: j[2], id: j[0].toLowerCase() }); }); });

  var cat = S.get('knock.cat', 'all'), cur = null, step = 0;
  function favs() { return S.get('knock.favs', {}); }
  function pool() { return cat === 'fav' ? ALL.filter(function (j) { return favs()[j.id]; }) : cat === 'all' ? ALL : ALL.filter(function (j) { return j.cat === cat; }); }
  function pick() {
    var p = pool(); if (!p.length) return null;
    var seen = S.get('knock.seen', {}), fresh = p.filter(function (j) { return !seen[j.id]; });
    if (!fresh.length) { p.forEach(function (j) { delete seen[j.id]; }); fresh = p; }    // heard them all: start again
    var j = fresh[Math.floor(Math.random() * fresh.length)];
    if (cur && fresh.length > 1 && j.id === cur.id) j = fresh[(fresh.indexOf(j) + 1) % fresh.length];
    seen[j.id] = Date.now(); S.set('knock.seen', seen);
    return j;
  }

  // Reading out loud, if the phone can (not every Android web view can).
  var canSay = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
  function say(t) {
    if (!canSay) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.rate = 0.95; u.pitch = 1.15; speechSynthesis.speak(u); } catch (e) { }
  }

  function next() { cur = pick(); step = 0; render(); }
  function render() {
    var f = favs(), seenN = Object.keys(S.get('knock.seen', {})).length;
    var h = '<div class="kk-cats">' + CATS.map(function (c) {
      return '<button class="seg' + (c[0] === cat ? ' on' : '') + '" data-cat="' + c[0] + '">' + c[2] + ' ' + c[1] + '</button>'; }).join('') + '</div>';
    if (!cur) {
      h += '<div class="q-card net-card"><div class="big-emoji">⭐</div><h2>No favourites yet</h2><p class="q-intro">Tap ⭐ on a joke you love and it will be saved here.</p></div>';
      body.innerHTML = h; return;
    }
    var lines = [['joker', 'Knock knock!']];
    if (step >= 1) lines.push(['you', 'Who\'s there?'], ['joker', cur.who + '.']);
    if (step >= 2) lines.push(['you', cur.who + ' who?'], ['joker punch', cur.punch]);
    h += '<div class="kk-stage"><div class="kk-door' + (step >= 2 ? ' open' : '') + '"><span>' + (step >= 2 ? cur.em : '🚪') + '</span></div>' +
      '<div class="kk-chat">' + lines.map(function (l, i) {
        return '<div class="kk-line ' + l[0] + (i === lines.length - 1 ? ' new' : '') + '"><span class="kk-face">' + (l[0] === 'you' ? '🙋‍♀️' : '🤡') + '</span><span class="kk-bub">' + esc(l[1]) + '</span></div>';
      }).join('') + '</div></div>';
    if (step === 0) h += '<div class="btn-row"><button class="btn kk-big kk-step">Who\'s there? 🤔</button></div>';
    else if (step === 1) h += '<div class="btn-row"><button class="btn kk-big kk-step">' + esc(cur.who) + ' who?</button></div>';
    else h += '<div class="btn-row"><button class="btn kk-big kk-next">Next joke ➜</button></div>' +
      '<div class="btn-row"><button class="btn alt kk-fav">' + (f[cur.id] ? '⭐ Saved' : '☆ Save it') + '</button>' +
      (canSay ? '<button class="btn alt kk-say">🔊 Say it</button>' : '') + '</div>';
    h += '<p class="net-tip">' + Math.min(seenN, ALL.length) + ' of ' + ALL.length + ' jokes heard · ' + Object.keys(f).length + ' favourites</p>';
    body.innerHTML = h;
    if (step === 2) { var p = body.querySelector('.punch'); if (p) p.classList.add('pop'); }
  }

  body.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-cat')) { cat = b.getAttribute('data-cat'); S.set('knock.cat', cat); return next(); }
    if (b.classList.contains('kk-step')) {
      step++;
      if (canSay && S.get('knock.voice', false)) say(step === 1 ? cur.who : cur.punch);
      if (step === 2) App.vibrate([30, 40, 30]);
      return render();
    }
    if (b.classList.contains('kk-next')) return next();
    if (b.classList.contains('kk-fav')) { var f = favs(); if (f[cur.id]) delete f[cur.id]; else f[cur.id] = 1; S.set('knock.favs', f); return render(); }
    if (b.classList.contains('kk-say')) return say('Knock knock! Who\'s there? ' + cur.who + '. ' + cur.who + ' who? ' + cur.punch);
  });
  document.getElementById('kk-help-btn').addEventListener('click', function () {
    App.modal('<h2>Knock Knock</h2><p>Tap the buttons to answer, just like telling a knock-knock joke out loud. Then try it on your family!</p>' +
      '<p>Pick a group at the top. Tap ☆ to save the funniest ones to <b>Favourites</b>. Jokes don\'t repeat until you\'ve heard them all.</p>' +
      (canSay ? '<p><label><input type="checkbox" id="kk-voice"' + (S.get('knock.voice', false) ? ' checked' : '') + '> Read the jokes out loud as I tap</label></p>' : ''));
    var v = document.getElementById('kk-voice'); if (v) v.onchange = function () { S.set('knock.voice', v.checked); };
  });

  App.screens.knock = {
    onShow: function () { if (!cur || step === 2) next(); else render(); },
    homeSub: function () { var n = Object.keys(favs()).length; return n ? n + ' favourite' + (n > 1 ? 's' : '') : ALL.length + ' jokes'; }
  };
  App.knockTest = { ALL: ALL };
})();
