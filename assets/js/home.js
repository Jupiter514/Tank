/* 铁流 — home page: roster, archive, boot loader, section reveals */
(function () {
  'use strict';
  const { DATA, qs, qsa, catMark, icons, prefersReduced } = window.TIELIU;

  function renderHero() {
    const host = qs('#heroRoster');
    if (!host) return;
    const shortEn = { light: 'LIGHT TANK', medium: 'MEDIUM TANK', heavy: 'HEAVY TANK', spg: 'ARTILLERY', ifv: 'IFV', wheeled: 'ASSAULT GUN' };
    host.innerHTML = DATA.categories.map((c, i) => {
      const words = c.line.split(' ');
      const line = words.map((w) => '<span>' + w + '</span>').join('');
      return (
        '<a class="unit unit--' + c.id + '" href="timeline.html?type=' + c.id + '" style="--accent:' + c.accent + ';--i:' + i + '" aria-label="' + c.name + '：' + c.line + '，点击打开发展谱系">' +
          '<div class="unit__info">' +
            '<div class="unit__top"><span class="unit__mark">' + catMark(c.id) + '</span><span class="unit__num">' + c.index + ' / ' + (shortEn[c.id] || c.en) + '</span></div>' +
            '<h2 class="unit__name">' + c.name + '</h2>' +
            '<p class="unit__line">' + line + '</p>' +
            '<span class="unit__model"><span class="unit__model-prefix">代表车型 · </span><span class="unit__model-name">' + c.featured + '</span></span>' +
            '<span class="unit__cta">追溯谱系 ' + icons.ARROW_RIGHT + '</span>' +
          '</div>' +
          '<div class="unit__vehicle"><img class="unit__img" src="' + c.hero + '" alt="' + c.heroAlt + '" draggable="false" fetchpriority="' + (i < 3 ? 'high' : 'auto') + '"></div>' +
        '</a>'
      );
    }).join('');
  }

  function renderArchive() {
    const host = qs('#archiveGrid');
    if (!host) return;
    host.innerHTML = DATA.categories.map((c, i) => (
      '<article class="archive-card reveal" style="--accent:' + c.accent + ';--reveal-delay:' + (i % 3) * 80 + 'ms">' +
        '<a class="archive-card__link" href="timeline.html?type=' + c.id + '" aria-label="' + c.name + '发展谱系">' +
          '<div class="archive-card__top"><span class="archive-card__num">' + c.index + '</span><span class="archive-card__en">' + c.en + '</span></div>' +
          '<div class="archive-card__body"><h3 class="archive-card__name">' + c.name + '</h3><p class="archive-card__line">' + c.line + '</p></div>' +
          '<div class="archive-card__meta"><span>' + c.years + '</span><i></i><span>' + c.vehicles.length + ' 型</span></div>' +
          '<img class="archive-card__img" src="' + c.hero + '" alt="" loading="lazy" draggable="false">' +
          '<span class="archive-card__arrow" aria-hidden="true">' + icons.ARROW_NE + '</span>' +
        '</a>' +
      '</article>'
    )).join('');
  }

  function initReveals() {
    const items = qsa('.reveal');
    if (!items.length) return;
    if (prefersReduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });
    items.forEach((el) => io.observe(el));
  }

  function initBootLoader() {
    const boot = qs('#boot');
    const heroImgs = DATA.categories.map((c) => c.hero);
    if (!boot) {
      document.documentElement.classList.remove('is-booting');
      document.body.classList.add('is-ready');
      return;
    }

    const fill = qs('#bootFill');
    const tank = qs('#bootTank');
    const track = qs('.boot__track');
    const num = qs('#bootNum');
    const label = qs('#bootLabel');
    const skip = qs('#bootSkip');
    const reduced = prefersReduced();
    const duration = reduced ? 160 : 1950;
    let assetsReady = false;
    let done = false;
    let started = performance.now();
    let display = 0;
    let raf = 0;

    const assetPromises = heroImgs.map((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = resolve;
      img.onerror = resolve;
      img.src = src;
    }));
    Promise.all(assetPromises).then(() => { assetsReady = true; });

    const labels = [
      [0, '校准火控 · 装载图谱'],
      [0.3, '点亮车灯 · 检查履带'],
      [0.62, '列队完毕 · 准备出发'],
      [0.9, '铁流启动 · 进入图谱']
    ];
    function labelFor(p) {
      let text = labels[0][1];
      labels.forEach(([threshold, value]) => { if (p >= threshold) text = value; });
      return text;
    }
    function paint(p) {
      const clamped = Math.max(0, Math.min(1, p));
      if (fill) fill.style.width = (clamped * 100).toFixed(2) + '%';
      if (tank && track) {
        const max = Math.max(0, track.clientWidth - tank.offsetWidth);
        tank.style.transform = 'translateX(' + (clamped * max).toFixed(1) + 'px)';
      }
      if (num) num.textContent = String(Math.floor(clamped * 100)).padStart(3, '0');
      if (label) label.textContent = labelFor(clamped);
    }
    function finish(immediate) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      display = 1;
      paint(1);
      if (immediate) {
        boot.style.transition = 'none';
      }
      boot.classList.add('is-done');
      boot.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('is-booting');
      document.body.classList.add('is-ready');
      window.setTimeout(() => {
        if (boot.parentNode) boot.parentNode.removeChild(boot);
      }, 1100);
      window.setTimeout(() => {
        if (location.hash) {
          const target = document.getElementById(location.hash.slice(1));
          if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
        }
      }, 80);
    }

    function tick(now) {
      if (done) return;
      const elapsed = now - started;
      const timePart = 1 - Math.pow(1 - Math.min(1, elapsed / (duration * 0.9)), 2.25);
      let target = Math.min(0.925, timePart * 0.925);
      if (assetsReady && elapsed >= duration) target = 1;
      display += (target - display) * (target === 1 ? 0.17 : 0.12);
      if (target === 1 && display > 0.992) {
        display = 1;
        paint(1);
        finish(false);
        return;
      }
      paint(display);
      raf = requestAnimationFrame(tick);
    }

    paint(0);
    if (skip) skip.addEventListener('click', () => finish(true));
    document.addEventListener('keydown', (e) => {
      if (!done && e.key === 'Escape') finish(true);
    });
    window.addEventListener('resize', () => paint(display));
    raf = requestAnimationFrame(tick);
  }

  renderHero();
  renderArchive();
  initReveals();
  initBootLoader();
})();
