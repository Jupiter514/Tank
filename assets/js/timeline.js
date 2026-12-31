/* 铁流 — category timeline: scroll-driven horizontal rail with a fixed tank at centre */
(function () {
  'use strict';
  const { DATA, qs, qsa, pad2, catMark, icons, prefersReduced } = window.TIELIU;

  const page = qs('.tl-page');
  const track = qs('#tlTrack');
  const rail = qs('#tl-rail');
  const stage = qs('#tlStage');
  const tank = qs('#tlTank');
  if (!page || !track || !rail || !stage || !tank) return;

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('type');
  const cat = DATA.categoryById[requested] || DATA.categories[0];
  if (requested !== cat.id) {
    try { window.history.replaceState(null, '', 'timeline.html?type=' + cat.id); } catch (err) { /* ignore */ }
  }
  const list = cat.vehicles.map((id) => DATA.vehicles[id]).filter(Boolean);
  const reduced = prefersReduced();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------------------------------------------------
     Render from data
     ------------------------------------------------------------------------ */
  function renderIntro() {
    page.style.setProperty('--accent', cat.accent);
    document.title = cat.name + '发展谱系 · 铁流';
    const set = (id, text) => { const el = qs('#' + id); if (el) el.textContent = text; };
    set('crumbName', cat.name);
    set('tlGhost', cat.index);
    set('tlEn', cat.en);
    set('tlNo', 'LINEAGE ' + cat.index);
    set('tlName', cat.name);
    set('tlLine', cat.line);
    set('tlDesc', cat.desc);
    set('tlCount', pad2(list.length));
    set('tlYears', cat.years);
    set('tlFigNo', cat.index);
    set('tlFeatured', '代表车型 · ' + cat.featured);
    set('tlMetaLeft', 'CHRONOLOGY / ' + cat.name);
    set('tlTotal', pad2(list.length));
    set('tlMin', String(list[0].year));
    set('tlMax', String(list[list.length - 1].year));
    const mark = qs('#tlMark');
    if (mark) mark.innerHTML = catMark(cat.id);
    const hero = qs('#tlHeroImg');
    if (hero) { hero.src = cat.hero; hero.alt = cat.heroAlt; }
    const nextIndex = (DATA.categories.findIndex((c) => c.id === cat.id) + 1) % DATA.categories.length;
    const next = DATA.categories[nextIndex];
    const nextLink = qs('#tlNext');
    if (nextLink) nextLink.href = 'timeline.html?type=' + next.id;
    set('tlNextNo', next.index);
    set('tlNextEn', next.en);
    set('tlNextName', next.name);
    set('tlNextLine', next.line);
    if (nextLink) nextLink.style.setProperty('--next-accent', next.accent);
  }

  function renderItems() {
    const axis = '<div class="tl-axis" aria-hidden="true"></div>';
    track.innerHTML = axis + list.map((v, i) => {
      const up = i % 2 === 0;
      return (
        '<a class="tl-item tl-item--' + (up ? 'up' : 'down') + '" href="detail.html?id=' + v.id + '" data-index="' + i + '">' +
          '<span class="tl-item__stem" aria-hidden="true"></span>' +
          '<span class="tl-node" aria-hidden="true"></span>' +
          '<div class="tl-card">' +
            '<div class="tl-card__main">' +
              '<span class="tl-card__idx">MODEL ' + pad2(i + 1) + '</span>' +
              '<span class="tl-card__year">' + v.year + '</span>' +
              '<h2 class="tl-card__name">' + v.shortName + '</h2>' +
              '<span class="tl-card__cta">查看详情 ' + icons.ARROW_RIGHT + '</span>' +
            '</div>' +
            '<div class="tl-card__media' + (v.mirror ? ' is-mirrored' : '') + '"><img src="' + v.image + '" alt="" loading="' + (i < 2 ? 'eager' : 'lazy') + '" draggable="false"></div>' +
          '</div>' +
        '</a>'
      );
    }).join('');
  }

  /* ------------------------------------------------------------------------
     Scroll → horizontal travel
     ------------------------------------------------------------------------ */
  const fill = qs('#tlFill');
  const watermark = qs('#tlWatermark');
  const counter = qs('#tlCounter');
  const items = [];
  let pitch = 0;
  let travel = 0;
  let railSpan = 1;
  let displayP = 0;
  let activeIdx = -1;
  let firstTick = true;
  let driving = false;
  let raf = 0;
  let lastTime = 0;
  let snapTimer = 0;
  let snappingUntil = 0;

  function measure() {
    items.length = 0;
    qsa('.tl-item', track).forEach((el) => items.push(el));
    if (items.length < 2) {
      pitch = 0;
      travel = 0;
    } else {
      pitch = items[1].offsetLeft - items[0].offsetLeft;
      travel = pitch * (items.length - 1);
    }
    const stageHeight = stage.offsetHeight || window.innerHeight;
    railSpan = Math.max(travel, stageHeight * 0.85);
    rail.style.height = Math.round(stageHeight + railSpan) + 'px';
    // Re-apply current transform because pitch may have changed.
    track.style.transform = 'translate3d(' + (-displayP * travel).toFixed(2) + 'px,0,0)';
  }

  function targetProgress() {
    const top = rail.getBoundingClientRect().top + window.scrollY;
    const span = Math.max(1, rail.offsetHeight - stage.offsetHeight);
    return clamp((window.scrollY - top) / span, 0, 1);
  }

  function setDriving(on) {
    if (driving === on) return;
    driving = on;
    tank.classList.toggle('is-driving', on && !reduced);
  }

  function setActive(idx) {
    if (idx === activeIdx) return;
    activeIdx = idx;
    items.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      if (i === idx) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current');
    });
    const v = list[idx];
    if (v) {
      if (watermark) watermark.textContent = String(v.year);
      if (counter) counter.textContent = pad2(idx + 1);
    }
  }

  function tick(now) {
    raf = 0;
    const dt = lastTime ? Math.min(0.06, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
    lastTime = now;
    const target = targetProgress();
    if (firstTick) { displayP = reduced ? target : displayP; firstTick = false; }
    const prev = displayP;
    if (reduced) {
      displayP = target;
    } else {
      displayP += (target - displayP) * (1 - Math.exp(-dt * 11));
      if (Math.abs(target - displayP) < 0.00012) displayP = target;
    }
    displayP = clamp(displayP, 0, 1);
    track.style.transform = 'translate3d(' + (-displayP * travel).toFixed(2) + 'px,0,0)';
    const moving = Math.abs(target - prev) > 0.000008 || Math.abs(target - displayP) > 0.0012;
    setDriving(moving);
    const idx = Math.round(displayP * (items.length - 1));
    setActive(clamp(idx, 0, items.length - 1));
    if (fill) fill.style.transform = 'scaleX(' + displayP.toFixed(4) + ')';
    raf = requestAnimationFrame(tick);
  }

  // When the wheel (or trackpad / touch) stops, ease the nearest year to the centre.
  // The tank still lives at the exact middle; the rail simply settles under it.
  function scheduleSnap() {
    if (reduced || items.length < 2) return;
    if (performance.now() < snappingUntil) return;
    window.clearTimeout(snapTimer);
    snapTimer = window.setTimeout(() => {
      if (performance.now() < snappingUntil) return;
      const span = rail.offsetHeight - stage.offsetHeight;
      if (span <= 0) return;
      const top = rail.getBoundingClientRect().top + window.scrollY;
      const raw = (window.scrollY - top) / span;
      if (raw <= 0.0005 || raw > 1.02) return; // before the rail, or already rolling into the outro
      const idx = clamp(Math.round(raw * (items.length - 1)), 0, items.length - 1);
      const goal = top + (idx / (items.length - 1)) * span;
      if (Math.abs(window.scrollY - goal) < 3) return;
      snappingUntil = performance.now() + 900;
      window.scrollTo({ top: goal, behavior: 'smooth' });
    }, 190);
  }
  function cancelSnap() {
    window.clearTimeout(snapTimer);
    snappingUntil = 0;
  }
  window.addEventListener('scroll', () => {
    if (performance.now() >= snappingUntil) scheduleSnap();
  }, { passive: true });
  window.addEventListener('wheel', cancelSnap, { passive: true });
  window.addEventListener('touchstart', cancelSnap, { passive: true });
  window.addEventListener('pointerdown', cancelSnap, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Spacebar'].indexOf(e.key) !== -1) cancelSnap();
  });

  renderIntro();
  renderItems();
  measure();
  setActive(0);
  // Initialise immediately at the current scroll position (covers refresh mid-rail).
  displayP = targetProgress();
  track.style.transform = 'translate3d(' + (-displayP * travel).toFixed(2) + 'px,0,0)';
  setActive(clamp(Math.round(displayP * (items.length - 1)), 0, items.length - 1));
  requestAnimationFrame(tick);

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(measure, 90);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measure).catch(() => {});
  }
  window.addEventListener('load', measure);
  window.addEventListener('pageshow', () => { lastTime = 0; measure(); });
})();
