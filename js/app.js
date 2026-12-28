/* Shared helpers: storage, screens, modal, Android back button. */
(function () {
  'use strict';
  var Store = {
    get: function (k, def) {
      try { var v = localStorage.getItem('ag.' + k); return v === null ? def : JSON.parse(v); } catch (e) { return def; }
    },
    set: function (k, v) { try { localStorage.setItem('ag.' + k, JSON.stringify(v)); } catch (e) {} }
  };

  var screens = {};
  var current = 'home';
  function show(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    document.getElementById('screen-' + name).classList.add('active');
    var prev = current; current = name;
    if (screens[prev] && screens[prev].onHide) screens[prev].onHide();
    if (screens[name] && screens[name].onShow) screens[name].onShow();
    if (name === 'home') refreshHome();
  }

  var modalOnClose = null;
  function modal(html, onClose) {
    document.getElementById('modal-body').innerHTML = html;
    document.getElementById('modal').classList.remove('hidden');
    modalOnClose = onClose || null;
    return document.getElementById('modal-body');
  }
  function closeModal() {
    var m = document.getElementById('modal');
    if (m.classList.contains('hidden')) return false;
    m.classList.add('hidden');
    var cb = modalOnClose; modalOnClose = null;
    if (cb) cb();
    return true;
  }
  document.getElementById('modal-x').addEventListener('click', closeModal);
  document.getElementById('modal').addEventListener('click', function (e) { if (e.target.id === 'modal') closeModal(); });

  // Called by the Android activity when the system back button is pressed.
  window.appBack = function () {
    if (closeModal()) return true;
    if (current !== 'home') { show('home'); return true; }
    return false;
  };

  document.querySelectorAll('[data-go]').forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-go')); });
  });
  document.querySelectorAll('[data-back]').forEach(function (b) {
    b.addEventListener('click', function () { show('home'); });
  });

  // Colours for the "Today's pick" card on the home screen.
  var PICK_COLORS = {
    tricksticks: ['#50b8d4','#217a9e'], kettii: ['#f3ac37','#b66b1a'], wordle: ['#5fc46a', '#2e9e4a'], bee: ['#ffc93c', '#e59a00'], crossword: ['#ffae5c', '#f0761a'], jumble: ['#5ab0ff', '#2678e3'],
    chess: ['#b08968', '#7f5539'], sudoku: ['#9c82ff', '#6e4fe8'], hangman: ['#2bc9a4', '#0e9f7e'],
    flags: ['#ff7a7a', '#e5484d'], capitals: ['#f56fa1', '#d63a78'], crossing: ['#ffb347', '#e5731a'],
    aurora: ['#3a5bd9', '#1d2a6e'], knock: ['#c77dff', '#6c4cf1'], volcano: ['#ff7a2a', '#b3261e'], darkwoods: ['#7d5ac9', '#2b2a5a'], muscat: ['#3a6ae5', '#c0392b'], arrival: ['#ffb31e', '#1f6a4a'], snakes: ['#2bb673', '#8a5a2a'], ttt: ['#ffb31e', '#6b5a8e'], ludo: ['#e5484d', '#2f7fd8'], aggravation: ['#d9a35f', '#9c6a2f'], fishing: ['#3aa0e8', '#1f6fb0']
  };
  function refreshHome() {
    var h = new Date().getHours();
    document.getElementById('home-hello').textContent =
      (h < 5 ? 'Hello, night owl' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ',';
    document.getElementById('home-sky').textContent = h < 5 || h >= 21 ? '\u{1F319}' : h < 12 ? '\u2600\uFE0F' : h < 17 ? '\u{1F324}\uFE0F' : '\u{1F307}';
    // Today's pick rotates across all unique game titles, including friend games.
    var seen = new Set(); var tiles = Array.from(document.querySelectorAll('.home-shelf .game-card')).filter(function(t) { var id=t.getAttribute('data-go'); if(seen.has(id)) return false; seen.add(id); return true; });
    var day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    var t = tiles[day % tiles.length], id = t.getAttribute('data-go'), col = PICK_COLORS[id] || ['#9c82ff', '#6e4fe8'];
    var pick = document.getElementById('home-pick');
    pick.setAttribute('data-go', id);
    pick.style.setProperty('--p1', col[0]); pick.style.setProperty('--p2', col[1]);
    document.getElementById('home-pick-name').textContent = t.querySelector('.gc-text b').textContent;
    var pi = document.getElementById('home-pick-icon');
    pi.className = 'hp-icon c-' + id;
    pi.innerHTML = t.querySelector('.gc-icon').outerHTML;
    Object.keys(screens).forEach(function (k) { if (screens[k].homeSub) {
      var t = screens[k].homeSub(); if (t) document.getElementById('home-' + k + '-sub').textContent = t; } });
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtTime(sec) { sec = Math.floor(sec); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function todayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

  window.App = { Store: Store, show: show, modal: modal, closeModal: closeModal, screens: screens,
    esc: esc, fmtTime: fmtTime, todayKey: todayKey, vibrate: vibrate, refreshHome: refreshHome };
  setTimeout(refreshHome, 0);
})();
