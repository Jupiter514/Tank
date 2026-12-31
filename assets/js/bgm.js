/* 铁流 — background music controller
   Score: "Discovery" by Scott Buckley (CC BY 4.0)
   https://www.scottbuckley.com.au/library/discovery/
   The score is opt-in, remembers the preference, resumes in the same tab across
   static page loads, and ducks while the Outpost game is being played. */
(function () {
  'use strict';

  var SRC = 'assets/audio/discovery.mp3';
  var PREF_KEY = 'tieliu:bgm:v1';
  var POS_KEY = 'tieliu:bgm:pos';
  var VOLUME = 0.28;
  var DUCK_FACTOR = 0.26;
  var FADE_IN = 900;
  var FADE_OUT = 420;

  var btn = null;
  var labelEl = null;
  var audio = null;
  var state = 'off';
  var active = false;
  var playing = false;
  var loading = false;
  var requestId = 0;
  var fadeTimer = 0;
  var duckFactor = 1;
  var saveTimer = 0;

  function readPref() {
    try { return localStorage.getItem(PREF_KEY) === 'on'; } catch (err) { return false; }
  }
  function writePref(on) {
    try {
      if (on) localStorage.setItem(PREF_KEY, 'on');
      else localStorage.removeItem(PREF_KEY);
    } catch (err) { /* file: origins or private modes can refuse storage */ }
  }
  function readPos() {
    try {
      var v = parseFloat(sessionStorage.getItem(POS_KEY));
      return isFinite(v) && v > 0 ? v : 0;
    } catch (err) { return 0; }
  }
  function savePos() {
    if (!audio || !isFinite(audio.currentTime)) return;
    try { sessionStorage.setItem(POS_KEY, String(audio.currentTime)); } catch (err) { /* ignore */ }
  }

  function readDuck() {
    var battle = document.querySelector('.battle');
    return battle && battle.getAttribute('data-state') === 'playing' ? DUCK_FACTOR : 1;
  }
  function targetVolume() { return VOLUME * duckFactor; }

  function fadeTo(target, ms, done) {
    if (!audio) { if (done) done(); return; }
    window.clearInterval(fadeTimer);
    fadeTimer = 0;
    var from = audio.volume;
    var t0 = performance.now();
    var duration = Math.max(1, ms);
    fadeTimer = window.setInterval(function () {
      var p = Math.min(1, (performance.now() - t0) / duration);
      var eased = p * p * (3 - 2 * p);
      var v = from + (target - from) * eased;
      audio.volume = Math.min(1, Math.max(0, v));
      if (p >= 1) {
        window.clearInterval(fadeTimer);
        fadeTimer = 0;
        if (done) done();
      }
    }, 30);
  }

  var COPY = {
    off: { text: 'OFF', aria: '播放背景音乐 Discovery', title: '点击播放背景音乐：Discovery — Scott Buckley（CC BY 4.0）' },
    on: { text: 'ON', aria: '暂停背景音乐 Discovery', title: 'Discovery — Scott Buckley · 正在播放，点击暂停' },
    loading: { text: '···', aria: '正在准备背景音乐 Discovery', title: '正在加载背景音乐…' },
    blocked: { text: 'TAP', aria: '点击继续播放背景音乐 Discovery', title: '浏览器暂停了自动续播，点击继续播放 Discovery' },
    error: { text: 'TAP', aria: '背景音乐加载失败，点击重试', title: '背景音乐加载失败，点击重试' }
  };
  function setState(next) {
    state = next;
    var copy = COPY[next] || COPY.off;
    if (!btn) return;
    btn.setAttribute('data-state', next);
    btn.setAttribute('aria-pressed', next === 'on' || next === 'loading' ? 'true' : 'false');
    btn.setAttribute('aria-label', copy.aria);
    btn.title = copy.title;
    if (labelEl) labelEl.textContent = copy.text;
  }

  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0;
    audio.setAttribute('aria-hidden', 'true');
    audio.addEventListener('error', function () {
      if (!audio.getAttribute('src')) return;
      playing = false;
      loading = false;
      if (active) setState('error');
    });
    audio.addEventListener('pause', function () {
      // Pauses issued by the browser/OS (not our fade-out) should not leave a
      // button saying ON while the record is actually still.
      if (state === 'on' && !loading) {
        playing = false;
        setState('blocked');
      }
    });
    return audio;
  }

  function attemptStart() {
    var my = ++requestId;
    active = true;
    loading = true;
    playing = false;
    setState('loading');
    var a = ensureAudio();
    try {
      if (!a.getAttribute('src')) {
        a.setAttribute('src', SRC);
        a.load();
      } else if (a.error) {
        a.load();
      }
    } catch (err) { /* play() below will surface a useful error */ }

    var pos = a.currentTime > 0.2 ? a.currentTime : readPos();
    if (pos > 0.2) {
      var applyPos = function () {
        if (!isFinite(a.duration) || pos >= a.duration - 3) return;
        try { a.currentTime = pos; } catch (err) { /* ignore */ }
      };
      if (a.readyState >= 1) applyPos();
      else a.addEventListener('loadedmetadata', applyPos, { once: true });
    }
    a.volume = 0;

    var promise;
    try { promise = a.play(); } catch (err) { promise = Promise.reject(err); }
    Promise.resolve(promise).then(function () {
      if (my !== requestId) { try { a.pause(); } catch (err) { /* ignore */ } return; }
      loading = false;
      playing = true;
      active = true;
      writePref(true);
      setState('on');
      fadeTo(targetVolume(), FADE_IN);
    }).catch(function (err) {
      if (my !== requestId) return;
      loading = false;
      playing = false;
      var blocked = err && (err.name === 'NotAllowedError' || err.name === 'NotSupportedError');
      setState(blocked ? 'blocked' : 'error');
    });
  }

  function turnOn() {
    writePref(true);
    attemptStart();
  }

  function turnOff() {
    active = false;
    writePref(false);
    requestId++;
    loading = false;
    var wasPlaying = playing;
    playing = false;
    setState('off');
    if (!audio) return;
    if (wasPlaying) {
      fadeTo(0, FADE_OUT, function () {
        try { audio.pause(); } catch (err) { /* ignore */ }
        savePos();
      });
    } else {
      try { audio.pause(); } catch (err) { /* ignore */ }
    }
  }

  function onClick() {
    if (state === 'on' || state === 'loading') turnOff();
    else turnOn();
  }

  function init() {
    btn = document.getElementById('bgmToggle');
    if (!btn) return;
    labelEl = btn.querySelector('.bgm-toggle__label small');
    btn.addEventListener('click', onClick);

    var battle = document.querySelector('.battle');
    duckFactor = readDuck();
    if (battle && 'MutationObserver' in window) {
      new MutationObserver(function () {
        duckFactor = readDuck();
        if (playing && state === 'on') fadeTo(targetVolume(), 450);
      }).observe(battle, { attributes: true, attributeFilter: ['data-state'] });
    }

    saveTimer = window.setInterval(function () {
      if (playing && audio && !audio.paused) savePos();
    }, 1000);
    window.addEventListener('pagehide', savePos);
    document.addEventListener('visibilitychange', function () { if (document.hidden) savePos(); });

    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      if (active && state !== 'loading' && (!audio || audio.paused)) attemptStart();
    });

    // A stored preference means "wanted on" — browsers may still require one
    // extra tap on a new page before allowing audible autoplay.
    active = readPref();
    if (active) attemptStart();
    else setState('off');

    window.TIELIU_BGM = {
      state: function () { return state; },
      playing: function () { return playing; },
      audio: function () { return audio; },
      enable: turnOn,
      disable: turnOff
    };
  }

  // ui.js builds the header in its own DOMContentLoaded handler, which is
  // registered earlier than this one because bgm.js loads last.
  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded', init, { once: true });
})();
