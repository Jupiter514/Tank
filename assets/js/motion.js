/* 铁流 — ambient motion layer (round IV)
   Adds drifting embers, a soft pointer aura, a reading-progress hairline and
   measured scroll entrances for the article pages. Everything decorative is
   skipped for prefers-reduced-motion users. */
(function () {
  'use strict';
  var reduceMq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var fineMq = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
  var page = document.body && document.body.dataset ? document.body.dataset.page : '';
  var TAU = Math.PI * 2;

  function isReduced() { return !!(reduceMq && reduceMq.matches); }
  function isFine() { return !!(fineMq && fineMq.matches); }

  /* ---------------------------------------------------------------- ambient */
  function initAmbient() {
    if (isReduced() || document.querySelector('.ambient')) return;
    var layer = document.createElement('div');
    layer.className = 'ambient';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML =
      '<span class="ambient__glow ambient__glow--a"></span>' +
      '<span class="ambient__glow ambient__glow--b"></span>' +
      '<canvas class="ambient__dust"></canvas>' +
      '<span class="ambient__aura"></span>';
    document.body.appendChild(layer);

    var canvas = layer.querySelector('.ambient__dust');
    var aura = layer.querySelector('.ambient__aura');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var COLORS = ['235,200,146', '222,164,104', '244,224,187', '212,139,88'];
    var w = 0, h = 0, dpr = 1, motes = [], raf = 0, last = performance.now();
    var auraX = 0, auraY = 0, targetX = 0, targetY = 0, auraVisible = false;

    function resetMote(p, initial) {
      p.x = Math.random() * w;
      p.y = initial ? Math.random() * h : h + 12 + Math.random() * 44;
      p.r = Math.random() < .13 ? 1.7 + Math.random() * 1.4 : .55 + Math.random() * .95;
      p.vx = (Math.random() - .5) * 7;
      p.vy = -(4 + Math.random() * 10);
      p.sway = 7 + Math.random() * 14;
      p.phase = Math.random() * TAU;
      p.tws = .4 + Math.random() * .8;
      p.base = p.r > 1.5 ? .25 + Math.random() * .22 : .18 + Math.random() * .28;
      p.c = COLORS[Math.floor(Math.random() * COLORS.length)];
      return p;
    }
    function resize() {
      w = Math.max(1, window.innerWidth);
      h = Math.max(1, window.innerHeight);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.max(14, Math.min(46, Math.round(w * h / 48000)));
      motes = [];
      for (var i = 0; i < count; i++) motes.push(resetMote({}, true));
      targetX = Math.min(Math.max(targetX, 0), w);
      targetY = Math.min(Math.max(targetY, 0), h);
    }
    function showAura(e) {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!auraVisible) {
        auraVisible = true;
        auraX = targetX;
        auraY = targetY;
        layer.classList.add('has-pointer');
      }
    }
    function hideAura() {
      auraVisible = false;
      layer.classList.remove('has-pointer');
    }
    function frame(now) {
      raf = 0;
      var dt = Math.min(.05, Math.max(.001, (now - last) / 1000));
      last = now;
      if (!document.hidden) {
        var t = now / 1000;
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        for (var i = 0; i < motes.length; i++) {
          var p = motes[i];
          p.x += (p.vx + Math.sin(t * .62 + p.phase) * p.sway) * dt;
          p.y += p.vy * dt;
          if (p.y < -24 || p.x < -50 || p.x > w + 50) resetMote(p, false);
          var a = p.base * (.42 + .58 * (.5 + .5 * Math.sin(t * p.tws + p.phase)));
          ctx.fillStyle = 'rgba(' + p.c + ',' + (a * .16).toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(' + p.c + ',' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        if (auraVisible) {
          var f = 1 - Math.exp(-dt * 6.5);
          auraX += (targetX - auraX) * f;
          auraY += (targetY - auraY) * f;
          aura.style.transform = 'translate3d(' + auraX.toFixed(1) + 'px,' + auraY.toFixed(1) + 'px,0)';
        }
      }
      raf = window.requestAnimationFrame(frame);
    }
    function resume() {
      if (raf || document.hidden) return;
      last = performance.now();
      raf = window.requestAnimationFrame(frame);
    }

    resize();
    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    }, { passive: true });
    if (isFine()) {
      window.addEventListener('pointermove', showAura, { passive: true });
      document.documentElement.addEventListener('mouseleave', hideAura);
      window.addEventListener('blur', hideAura);
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (raf) window.cancelAnimationFrame(raf);
        raf = 0;
      } else {
        resume();
      }
    });
    window.addEventListener('pageshow', resume);
    resume();
  }

  /* --------------------------------------------------------- reading progress */
  function initReadProgress() {
    if (document.querySelector('.read-progress')) return;
    var bar = document.createElement('div');
    bar.className = 'read-progress';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<i></i>';
    document.body.appendChild(bar);
    var fill = bar.querySelector('i');
    var queued = false;
    function update() {
      queued = false;
      var doc = document.documentElement;
      var max = Math.max(1, doc.scrollHeight - window.innerHeight);
      var p = Math.min(1, Math.max(0, (window.pageYOffset || doc.scrollTop || 0) / max));
      fill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      bar.classList.toggle('is-active', p > .004);
    }
    function schedule() {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    window.addEventListener('load', schedule);
    update();
  }

  /* ------------------------------------------------------------ scroll reveal */
  var REVEAL = {
    timeline: ['.tl-intro__copy', '.tl-intro__visual', '.tl-outro__next', '.tl-outro__side'],
    detail: ['.detail-article > *', '.detail-side > *', '.detail-pager'],
    about: ['.about-article > *', '.about-side > *']
  };

  function initReveals() {
    if (isReduced() || !('IntersectionObserver' in window)) return;
    var selectors = REVEAL[page];
    if (!selectors) return;
    var items = [];
    var seen = new Set();
    selectors.forEach(function (sel) {
      var group = Array.prototype.slice.call(document.querySelectorAll(sel));
      group.forEach(function (el, i) {
        if (seen.has(el) || el.classList.contains('reveal') || el.closest('.reveal')) return;
        seen.add(el);
        el.style.setProperty('--mr-delay', ((i % 4) * 70) + 'ms');
        items.push(el);
      });
    });
    if (!items.length) return;
    // Anything already on screen stays visible. Only off-screen blocks are
    // armed for an entrance, so nothing flashes out before scrolling to it.
    items = items.filter(function (el) {
      var r = el.getBoundingClientRect();
      return !(r.top < window.innerHeight * .92 && r.bottom > -80);
    });
    if (!items.length) return;
    // Disable transitions for one style flush: arming an off-screen block must
    // not play a reverse 1 → 0 fade before it has ever been seen.
    items.forEach(function (el) {
      el.style.transition = 'none';
      el.classList.add('motion-reveal');
    });
    void document.documentElement.offsetWidth;
    items.forEach(function (el) { el.style.transition = ''; });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: .08, rootMargin: '0px 0px -6% 0px' });

    items.forEach(function (el) { io.observe(el); });
  }

  /* ------------------------------------------------------- scenic backdrops */
  function initScenery() {
    // Shared dawn horizon behind the dark page headers and the home closing.
    var heroes = document.querySelectorAll('.tl-intro, .detail-hero, .about-hero, .closing');
    for (var i = 0; i < heroes.length; i++) {
      var hero = heroes[i];
      if (hero.querySelector(':scope > .section-scene')) continue;
      var scene = document.createElement('div');
      scene.className = 'section-scene';
      scene.setAttribute('aria-hidden', 'true');
      hero.insertBefore(scene, hero.firstChild);
    }

    // Animated light shafts centred on the sun of the home illustration.
    var atmos = document.querySelector('.hero__atmos');
    if (atmos && !atmos.querySelector('.hero__rays')) {
      var rays = document.createElement('span');
      rays.className = 'hero__rays';
      rays.setAttribute('aria-hidden', 'true');
      atmos.insertBefore(rays, atmos.firstChild);
    }

    // Drafting-paper maps with a huge quiet label under the editorial sections.
    var papers = [
      ['#archive', 'SIX LINEAGES'],
      ['.detail-body', 'FIELD NOTES'],
      ['.about-body', 'ARCHIVE NOTES']
    ];
    for (var j = 0; j < papers.length; j++) {
      var host = document.querySelector(papers[j][0]);
      if (!host || host.querySelector(':scope > .paper-atmosphere')) continue;
      var paper = document.createElement('div');
      paper.className = 'paper-atmosphere';
      paper.setAttribute('aria-hidden', 'true');
      var word = document.createElement('span');
      word.className = 'paper-atmosphere__word';
      word.textContent = papers[j][1];
      paper.appendChild(word);
      host.insertBefore(paper, host.firstChild);
    }
  }

  function boot() {
    initScenery();
    initAmbient();
    initReadProgress();
    initReveals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
