/* Turn-based board games for 2 to 4 phones on the same Wi-Fi (Snakes & Ladders, Ludo), or one phone
   against the computer. The phone that starts the game (the host) keeps the real game state: every
   tap on a guest phone is sent to the host as an action, the host applies it and sends the new state
   to everyone. Computer players are moved by the host too.

   App.TurnGame({
     id, title, body, tag,          // game id for the Wi-Fi room, screen title, body element, tag element
     intro,                         // one line for the home card
     max,                           // most players (4 if left out)
     roomBots: true,                // the host may add computers to a game with friends
     colors: [{name, hex}],         // optional: every player picks one of these before the game starts
     options: [{key, label, def, choices: [[value, label]]}],   // optional: settings on the start screen;
                                    // the host's choice is in state.opts
     seat(players),                 // optional: put the players in turn order once colours are chosen
     init(players, prev) -> state   // players = [{id, name, bot, color}]; prev = the last game, when playing again
                                    // state = {ps, turn, winner, over}; over is optional (else: winner >= 0)
     act(state, playerIndex, action) -> state   // apply an action (host only); return the new state
     bot(state, playerIndex) -> action          // what a computer player does now
     auto(state) -> {action, ms} | null         // an action the host makes by itself after a pause
     mount(el, api), draw(state, meIndex)       // the game's own screen
   })
   api.act(action) — the player on this phone does something. */
(function () {
  'use strict';
  var esc = App.esc;
  App.TurnGame = function (cfg) {
    var me = App.Net.me, st = null, mode = null, players = [], timers = [], meIdx = 0;
    var clockOffset=null,clockProbe=null,clockId=0,bestRtt=Infinity,animationAge=0,correctPrediction=false;
    var preview=null;
    var topEl, netEl, playEl, pickEl, MAX = cfg.max || 4, BOTS = ['Computer', 'Robo', 'Chip', 'Beep', 'Bolt'];
    function over(s) { return s.over !== undefined ? s.over : s.winner >= 0; }
    cfg.body.innerHTML = '<div class="tg-top"></div><div class="tg-net"></div><div class="tg-pick" style="display:none"></div><div class="tg-play" style="display:none"></div>';
    pickEl = cfg.body.querySelector('.tg-pick');
    topEl = cfg.body.querySelector('.tg-top'); netEl = cfg.body.querySelector('.tg-net'); playEl = cfg.body.querySelector('.tg-play');

    function clearT() { timers.forEach(clearTimeout); timers = []; }
    function isHost() { return mode === 'solo' || App.Net.isHost(); }
    // Sync the visual start time, not the dice result. Use an RTT midpoint
    // to estimate host clock offset (phones may have different wall clocks).
    function resetClock(){clockOffset=null;clockProbe=null;bestRtt=Infinity;animationAge=0;correctPrediction=false;}
    function mono(){return typeof performance!=='undefined'?performance.now():Date.now();}
    function probeClock(){
      if(!cfg.syncAnimation||mode!=='room'||isHost())return;
      clockProbe={id:++clockId,time:Date.now(),mono:mono()};
      App.Net.send({t:'tg-sync',id:clockProbe.id});
    }
    function takeClock(m){
      if(!clockProbe||m.id!==clockProbe.id||!Number.isFinite(m.hostTime))return;
      var rtt=mono()-clockProbe.mono,now=Date.now();
      if(rtt>=0&&rtt<=4000&&rtt<bestRtt&&Math.abs(now-clockProbe.time-rtt)<150){
        bestRtt=rtt;clockOffset=m.hostTime-(clockProbe.time+rtt/2);
      }
      clockProbe=null;
    }
    function prepareRoll(){if(mode==='room'&&cfg.prepareRoll&&!st.setup)cfg.prepareRoll(st);}
    function stateMessage(toId){
      // The host commits one random outcome for the active guest. Only that
      // guest receives it; everyone else gets the public board state.
      var board=st;
      if(cfg.prepareRoll&&st.nextRoll&&st.ps[st.turn].id!==toId){board=Object.assign({},st);delete board.nextRoll;}
      var m={t:'tg-st',st:board};if(cfg.syncAnimation)m.sentAt=Date.now();return m;
    }
    function sendState(){
      if(cfg.prepareRoll&&st.nextRoll&&App.Net.players){
        App.Net.players().forEach(p=>{if(p.id!==me.id)App.Net.sendTo(p.id,stateMessage(p.id));});
      }else App.Net.send(stateMessage());
    }
    function clearPreview(){if(preview){clearTimeout(preview.timer);preview=null;}}
    function samePrediction(a,b){
      var aa=Object.assign({},a),bb=Object.assign({},b);delete aa.nextRoll;delete bb.nextRoll;
      return JSON.stringify(aa)===JSON.stringify(bb);
    }
    function showPreview(action){
      if(!cfg.previewRoll)return false;
      var result=cfg.previewRoll(st,meIdx,action);if(!result)return false;
      result.seq=st.seq+1;
      var packet={t:'tg-act',a:action,seq:st.seq},p=preview={state:result,baseSeq:st.seq,timer:null,tries:0};
      function failed(){if(preview!==p)return;clearPreview();correctPrediction=true;render();cfg.tag.textContent='Slow connection · retry';}
      function transmit(){
        if(preview!==p)return;
        if(App.Net.send(packet)===false){failed();return;}
        p.tries++;p.timer=setTimeout(()=>{
          if(preview!==p)return;
          // Same sequence/action: the host rejects duplicate rolls and replies
          // with its current confirmed state, so retry cannot roll twice.
          if(p.tries<3)transmit();else failed();
        },2500);
      }
      transmit();if(preview===p)render();return true;
    }
    // Guest feedback only. The host remains the sole source of dice values.
    var pending = null;
    function clearRoll() {
      clearPreview();
      if (!pending) return;
      clearTimeout(pending.timer);
      pending.button.disabled = false;
      pending.button.innerHTML = pending.label;
      pending.box.innerHTML = pending.face;
      pending = null;
    }
    function waitRoll() {
      var button = playEl.querySelector('.tg-roll'), box = playEl.querySelector('.tg-dicebox');
      if (!button || !box) return;
      pending = { button: button, box: box, label: button.innerHTML, face: box.innerHTML };
      button.disabled = true;
      button.textContent = 'Rolling…';
      if (cfg.previewRoll||!box.firstChild) box.innerHTML = App.diceHtml(0, true);
      box.firstChild.classList.add('spin');
      pending.timer = setTimeout(function () {
        clearRoll();
        if (st) render();
        cfg.tag.textContent = 'Slow connection · retry';
      }, 6000);
    }
    function home() {
      clearRoll();
      clearT(); resetClock(); st = null; mode = null;
      cfg.tag.textContent = cfg.tagText || '2–4 players';
      playEl.style.display = 'none'; pickEl.style.display = 'none'; topEl.style.display = ''; netEl.style.display = '';
      topEl.innerHTML = optionsHtml() + '<div class="q-card tg-solo"><h3>&#x1F916; Play with the computer</h3><p class="q-intro dq-small">' + cfg.intro + '</p>' +
        '<div class="btn-row"><button class="btn tg-bots" data-n="1">' + (MAX > 2 ? '1 computer' : 'Play') + '</button>' +
        [2, 3, 4, 5].filter(function (n) { return n < MAX; }).map(function (n) { return '<button class="btn tg-bots" data-n="' + n + '">' + n + '</button>'; }).join('') + '</div></div>';
      App.Net.room(netEl, cfg.id, cfg.title + ' with friends',
        'Play ' + cfg.title + ' together on ' + (MAX > 2 ? '2 to 4 phones' : 'two phones') + ' on the same Wi-Fi or online. One phone starts the game and ' + (MAX > 2 ? 'the others join.' : 'the other joins.'),
        { onStart: roomStart, onMessage: roomMsg, onLeft: roomLeft, onClosed: roomClosed }, { max: MAX });
    }
    // ---- settings on the start screen (saved on this phone; the host's are used for the game)
    function optVal(o) { var v = App.Store.get('tg.' + cfg.id + '.' + o.key, o.def); return o.choices.some(function (c) { return c[0] === v; }) ? v : o.def; }
    function opts() { var o = {}; (cfg.options || []).forEach(function (x) { o[x.key] = optVal(x); }); return o; }
    function optionsHtml() {
      if (!cfg.options) return '';
      return '<div class="q-card tg-opts">' + cfg.options.map(function (o) {
        return '<h3>' + o.label + '</h3><div class="tg-seg">' + o.choices.map(function (c) {
          return '<button class="tg-sg' + (c[0] === optVal(o) ? ' on' : '') + '" data-k="' + o.key + '" data-v="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
      }).join('') + '</div>';
    }
    // ---- choosing colours: st = {setup: true, ps: [{id, name, bot, color}]}, color -1 = not chosen yet
    function setup() {
      if (!cfg.colors) return play();
      players.forEach(function (p) { p.color = -1; });
      st = { setup: true, seq: 1, ps: players };
      if (mode === 'room') sendState();
      show();
    }
    function owner(c) { for (var i = 0; i < st.ps.length; i++) if (st.ps[i].color === c) return st.ps[i]; return null; }
    function humansReady() { return st.ps.every(function (p) { return p.bot || p.color >= 0; }); }
    function choose(id, c) {   // host only
      if (!(c >= 0 && c < cfg.colors.length)) return;
      if (!owner(c)) st.ps.forEach(function (p) { if (p.id === id) p.color = c; });
      st.seq++;
      if (mode === 'solo') return begin();
      sendState(); render();
    }
    function begin() {   // everyone has a colour: the computers take what is left, then the game starts
      if (!st || !st.setup || !humansReady()) return;
      var n = cfg.colors.length, base = st.ps[0].color;
      var order = cfg.botOrder ? cfg.botOrder(base) : cfg.colors.map(function (x, i) { return (base + 1 + i) % n; });
      st.ps.forEach(function (p) { if (p.color < 0) p.color = order.filter(function (c) { return !owner(c); })[0]; });
      players = cfg.seat ? cfg.seat(st.ps) : st.ps;
      play();
    }
    function addBot() {   // host only
      if (!st || !st.setup || st.ps.length >= MAX) return;
      var used = st.ps.filter(function (p) { return p.bot; }).length;
      st.ps.push({ id: 'bot' + used, name: BOTS[used], bot: true, color: -1 }); sendSetup();
    }
    function dropBot() {
      if (!st || !st.setup) return;
      var last = st.ps[st.ps.length - 1]; if (last.bot) { st.ps.pop(); sendSetup(); }
    }
    function sendSetup() { st.seq++; sendState(); render(); }
    function play() {
      st = cfg.init(players); st.opts = opts(); st.seq = 1;prepareRoll();
      if (mode === 'room') sendState();
      show(); next();
    }
    function compsHtml() {
      if (!cfg.roomBots) return '';
      var bots = st.ps.filter(function (p) { return p.bot; }), h = '';
      if (bots.length) h += '<span>&#x1F916; Also playing: <b>' + bots.map(function (p) { return p.name; }).join(', ') + '</b></span>';
      if (isHost() && st.ps.length < MAX) h += '<button class="btn alt tg-addbot">&#x1F916; Add a computer</button>';
      if (isHost() && bots.length) h += '<button class="btn alt tg-dropbot">Remove one</button>';
      return h ? '<div class="tg-comps">' + h + '</div>' : '';
    }
    function renderPick() {
      var mine = st.ps[meIdx], solo = mode === 'solo';
      cfg.tag.textContent = 'Colours';
      pickEl.innerHTML = '<div class="q-card"><h2 class="center">' + (cfg.pickTitle || 'Choose your puffin') + '</h2><div class="tg-colors' + (cfg.colors.length === 4 ? ' four' : '') + '">' + cfg.colors.map(function (c, i) {
        var o = owner(i), me_ = o && o.id === me.id;
        return '<button class="tg-color' + (me_ ? ' mine' : '') + '" data-color="' + i + '"' + (o && !me_ ? ' disabled' : '') + '><canvas width="120" height="120"></canvas><b>' + c.name + '</b><small>' + (me_ ? 'You' : o ? esc(o.name) : '') + '</small></button>';
      }).join('') + '</div>' + (solo ? '<p class="net-tip">Tap a colour to start. The computers take the other colours.</p>' :
        '<p class="net-tip">' + (humansReady() ? (isHost() ? 'Everyone is ready!' : 'Waiting for ' + esc(st.ps[0].name) + ' to start&hellip;') :
          mine && mine.color < 0 ? 'Tap the colour you want.' : 'Waiting for ' + st.ps.filter(function (p) { return !p.bot && p.color < 0; }).map(function (p) { return esc(p.name); }).join(' and ') + ' to choose&hellip;') + '</p>' + compsHtml()) +
        '<div class="btn-row">' + (!solo && isHost() ? '<button class="btn tg-begin"' + (humansReady() ? '' : ' disabled') + '>Start the game</button>' : '') + '<button class="btn alt tg-home">Leave</button></div></div>';
      pickEl.querySelectorAll('canvas').forEach(function (cv, i) { (cfg.pickIcon || App.tgPuffin)(cv.getContext('2d'), 54, 58, 40, cfg.colors[i].hex); });
    }
    function show() {
      st.ps.forEach(function (p, i) { if (p.id === me.id) meIdx = i; });
      topEl.style.display = 'none'; netEl.style.display = 'none';
      pickEl.style.display = st.setup ? '' : 'none'; playEl.style.display = st.setup ? 'none' : '';
      if (st.setup) return renderPick();
      if (!playEl.dataset.mounted) { cfg.mount(playEl, api); playEl.dataset.mounted = '1'; }
      render();
    }
    function render() {
      if (!st) return;
      if (st.setup) return renderPick();
      var view=preview?preview.state:st;
      cfg.draw(view, meIdx, { host: isHost(), solo: mode === 'solo', animationAgeMs: animationAge, predictionPending:!!preview, correctPrediction });animationAge=0;correctPrediction=false;
      cfg.tag.textContent = preview?'Roll sent · syncing…':over(st) ? 'Game over' : (st.ps[st.turn].id === me.id ? (me.name && me.name !== 'Player' ? me.name + ' · Your turn' : 'Your turn') : st.ps[st.turn].name + '\'s turn');
    }
    // the host applies an action and tells everyone
    function apply(pi, a) {
      if (!st || st.setup || over(st) && a.type !== 'again') return;
      if (a.type === 'again') { var o = st.opts; st = cfg.init(players, st); st.opts = o || opts(); st.seq = 0; }
      else st = cfg.act(st, pi, a);
      st.seq = (st.seq || 0) + 1;prepareRoll();
      if (mode === 'room') sendState();
      render();
      next();
    }
    // after every change the host checks for an automatic step or a computer's turn
    function next() {
      clearT();
      if (!st || st.setup || over(st) || !isHost()) return;
      var au = cfg.auto && cfg.auto(st);
      if (au) { timers.push(setTimeout(function () { apply(st.turn, au.action); }, au.ms)); return; }
      var p = st.ps[st.turn];
      if (p.bot) timers.push(setTimeout(function () { apply(st.turn, cfg.bot(st, st.turn)); }, cfg.botMs ? cfg.botMs(st) : 850));
    }
    var api = {
      act: function (a) {
        if (!st || st.setup) return;
        if (a.type === 'end') { if (isHost()) apply(meIdx, a); return; }   // the host ends the game early
        if (a.type !== 'again' && st.ps[st.turn].id !== me.id) return;
        if (isHost()) apply(a.type === 'again' ? st.turn : meIdx, a);
        else {
          if (pending||preview) return;
          if(a.type==='roll'&&showPreview(a))return;
          if (a.type === 'roll') waitRoll();
          App.Net.send({ t: 'tg-act', a: a, seq: st.seq });
        }
      },
      leave: function () { App.Net.leaveRoom(); home(); },
      rolling: function () { return !!(pending||preview); }, isHost: isHost
    };

    function solo(n) {
      App.Net.leaveRoom(); mode = 'solo';
      players = [{ id: me.id, name: me.name || 'You' }];
      for (var i = 0; i < n; i++) players.push({ id: 'bot' + i, name: BOTS[i], bot: true });
      setup();
    }
    function roomStart(ps) {
      resetClock();mode = 'room'; players = ps.map(function (p) { return { id: p.id, name: p.name }; });
      if (App.Net.isHost()) setup();
      else { topEl.style.display = 'none'; netEl.style.display = 'none'; probeClock(); }   // the host's first state arrives next
    }
    function roomMsg(m, fromId) {
      if(m.t==='tg-sync'&&App.Net.isHost()&&cfg.syncAnimation){App.Net.sendTo(fromId,{t:'tg-clock',id:m.id,hostTime:Date.now()});return;}
      if(m.t==='tg-clock'&&!App.Net.isHost()&&cfg.syncAnimation){takeClock(m);return;}
      if (m.t === 'tg-st' && !App.Net.isHost()) {
        if (!st || m.st.seq >= st.seq || m.st.seq === 1) {
          // An old snapshot while our roll is in flight is not a rejection.
          if(preview&&m.st.seq===preview.baseSeq)return;
          var starting=st&&st.setup&&!m.st.setup;
          if(preview&&m.st.seq===preview.state.seq&&!samePrediction(preview.state,m.st))correctPrediction=true;
          clearRoll();st=m.st;
          // Recalibrate after setup to get another sample before the first roll.
          if(starting)probeClock();
          animationAge=cfg.syncAnimation&&clockOffset!==null&&Number.isFinite(m.sentAt)?Math.max(0,Math.min(4000,Date.now()+clockOffset-m.sentAt)):0;
          show();
        }return;
      }
      if (m.t === 'tg-act' && App.Net.isHost() && st && m.a && typeof m.a==='object') {
        var pi = -1; st.ps.forEach(function (p, i) { if (p.id === fromId) pi = i; });
        if (pi < 0) return;
        if (st.setup) { if (m.a.type === 'color') choose(fromId, m.a.c); return; }
        if (m.a.type === 'end') return;
        if (m.a.type === 'roll' && m.seq != null && m.seq !== st.seq) {
          App.Net.sendTo(fromId,stateMessage(fromId));
          return;
        }
        if (m.a.type === 'again' || pi === st.turn) apply(pi, m.a);
      }
    }
    function roomLeft(p) {
      if (!st) return;
      if (st.setup) {
        if (App.Net.isHost()) { players = st.ps = st.ps.filter(function (x) { return x.id !== p.id; }); st.seq++; sendState(); show(); }
        return;
      }
      if (App.Net.isHost()) { st = cfg.act(st, -1, { type: 'gone', id: p.id }); st.seq++; prepareRoll();sendState(); render(); next(); }
      var b = document.createElement('div'); b.className = 'dq-banner'; b.textContent = p.name + ' left the game.';
      playEl.insertBefore(b, playEl.firstChild);
    }
    function roomClosed(why) {
      clearT(); st = null; home();
      netEl.insertAdjacentHTML('afterbegin', '<div class="dq-banner">' + (why === 'host-left' ? 'The game was closed.' : why === 'alone' ? 'Everyone else left.' : 'Lost the connection.') + '</div>');
    }
    cfg.body.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.classList.contains('tg-bots')) solo(+b.getAttribute('data-n'));
      if (b.classList.contains('tg-sg')) {
        App.Store.set('tg.' + cfg.id + '.' + b.getAttribute('data-k'), b.getAttribute('data-v'));
        var box = topEl.querySelector('.tg-opts'); if (box) box.outerHTML = optionsHtml();
        return;
      }
      if (b.classList.contains('tg-color') && st && st.setup) {
        var c = +b.getAttribute('data-color');
        if (isHost()) choose(me.id, c); else App.Net.send({ t: 'tg-act', a: { type: 'color', c: c } });
        return;
      }
      if (b.classList.contains('tg-addbot') && isHost()) return addBot();
      if (b.classList.contains('tg-dropbot') && isHost()) return dropBot();
      if (b.classList.contains('tg-begin') && isHost()) return begin();
      if (b.classList.contains('tg-home')) { App.Net.leaveRoom(); home(); }
    });
    return {
      show: function () { if (!st && !App.Net.inRoom()) home(); },
      hide: function () { clearRoll(); clearT(); resetClock(); App.Net.leaveRoom(); st = null; mode = null; },
      state: function () { return st; }, solo: solo, act: api.act, rules: cfg
    };
  };
  // a round little puffin in any colour (x, y = middle, r = size)
  App.tgPuffin = function (ctx, x, y, r, col) {
    var white = col === '#ffffff';
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.95, r * 0.8, r * 0.25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = white ? '#6b7280' : 'rgba(0,0,0,.4)'; ctx.lineWidth = r * 0.12; ctx.stroke();
    ctx.fillStyle = white ? '#dfe5f0' : '#fff'; ctx.beginPath(); ctx.ellipse(x + r * 0.2, y + r * 0.15, r * 0.6, r * 0.65, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b2a'; ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.18, r * 0.16, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(x + r * 0.62, y - r * 0.15); ctx.lineTo(x + r * 1.2, y + r * 0.05); ctx.lineTo(x + r * 0.62, y + r * 0.25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,40,0,.55)'; ctx.lineWidth = r * 0.06; ctx.stroke();
  };
  // two dhaya kattai: long four-sided brass dice; the sides have 0 (blank), 1, 2 and 3 dots
  App.kattaiHtml = function (k, total, spin) {
    k = k || [0, 0];
    return '<div class="tg-kattai' + (spin ? ' spin' : '') + '">' + k.map(function (n) {
      var h = '<div class="tg-k">'; for (var i = 0; i < n; i++) h += '<i></i>'; return h + '</div>';
    }).join('') + '<b>' + (total || '') + '</b></div>';
  };
  // a dice face drawn with dots
  App.diceHtml = function (n, rolling) {
    var spots = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n] || [];
    var h = '<div class="tg-die' + (rolling ? ' rolling' : '') + '">';
    for (var i = 1; i <= 9; i++) h += '<i' + (spots.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
    return h + '</div>';
  };
  App.tgEsc = esc;
})();


