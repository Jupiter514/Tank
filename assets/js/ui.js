/* 铁流 — shared chrome and navigation */
(function () {
  'use strict';

  const DATA = window.TANK_DATA;
  const CATEGORY_MARKS = {
    light: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.5 16.5 9 9 16.5 1.5 9Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="9" r="1.8" fill="currentColor"/></svg>',
    medium: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.5 16.5 9 9 16.5 1.5 9Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.4 9h9.2" stroke="currentColor" stroke-width="2"/></svg>',
    heavy: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1 17 9 9 17 1 9Z" fill="currentColor"/><path d="M9 4.6 13.4 9 9 13.4 4.6 9Z" fill="none" stroke="#0d1611" stroke-width="1.8"/></svg>',
    spg: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2" y="2" width="14" height="14" fill="currentColor"/><rect x="5.7" y="5.7" width="6.6" height="6.6" fill="#0d1611"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/></svg>',
    ifv: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.4 16.6 9 9 16.6 1.4 9Z" fill="currentColor"/><path d="M4.8 10.7 9 6.5l4.2 4.2" fill="none" stroke="#0d1611" stroke-width="1.8"/></svg>',
    wheeled: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.6 16 5.6v6.8L9 16.4 2 12.4V5.6Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5.3 9h7.4" stroke="currentColor" stroke-width="2"/><circle cx="5.8" cy="12.2" r="1.4" fill="currentColor"/><circle cx="12.2" cy="12.2" r="1.4" fill="currentColor"/></svg>'
  };

  const ARROW_NE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 15 15 5M7 5h8v8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>';
  const ARROW_RIGHT = '<svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>';
  const CHEVRON_DOWN = '<svg viewBox="0 0 10 6" aria-hidden="true"><path d="m1 1 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';

  const qs = (sel, root) => (root || document).querySelector(sel);
  const qsa = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const pad2 = (n) => String(n).padStart(2, '0');
  const catMark = (id) => CATEGORY_MARKS[id] || CATEGORY_MARKS.light;

  function headerHTML() {
    const page = document.body.dataset.page || 'home';
    const isArchive = page === 'timeline' || page === 'detail';
    const navClass = (active) => 'site-nav__link' + (active ? ' is-active' : '');
    const allVehicles = Object.values(DATA.vehicles);
    const firstYear = Math.min.apply(null, allVehicles.map((v) => v.year));
    const lastYear = Math.max.apply(null, allVehicles.map((v) => v.year));
    const span = firstYear + ' — ' + lastYear;
    const dropItems = DATA.categories.map((c) => (
      '<a class="nav-drop__item" href="timeline.html?type=' + c.id + '" style="--accent:' + c.accent + '">' +
        '<span class="nav-drop__num">' + c.index + '</span>' +
        '<span class="nav-drop__body"><strong>' + c.name + '</strong><small>' + c.en + ' · ' + c.years + '</small></span>' +
        '<span class="nav-drop__arrow">' + ARROW_RIGHT + '</span>' +
      '</a>'
    )).join('');
    return (
      '<div class="site-header__inner">' +
        '<a class="brand" href="index.html" aria-label="铁流 · 中国装甲车辆图谱 首页">' +
          '<img class="brand__mark" src="assets/img/logo-mark.svg" width="42" height="42" alt="">' +
          '<span class="brand__txt"><strong>铁流</strong><small>TIELIU · ARMOURED ARCHIVE</small></span>' +
        '</a>' +
        '<nav class="site-nav" aria-label="主导航">' +
          '<a class="' + navClass(page === 'home') + '" href="index.html">首页</a>' +
          '<div class="nav-drop" data-nav-drop>' +
            '<button class="' + navClass(isArchive) + ' nav-drop__btn" type="button" aria-expanded="false" aria-haspopup="true">装甲谱系 <span class="nav-drop__chev">' + CHEVRON_DOWN + '</span></button>' +
            '<div class="nav-drop__panel" role="menu" aria-label="六类装甲车辆">' +
              '<div class="nav-drop__head"><span>六条谱系 · SIX LINEAGES</span><span>' + span + '</span></div>' +
              '<div class="nav-drop__grid">' + dropItems + '</div>' +
            '</div>' +
          '</div>' +
          '<a class="site-nav__link" href="index.html#gunnery">装甲前哨</a>' +
          '<a class="' + navClass(page === 'about') + '" href="about.html">关于</a>' +
        '</nav>' +
        '<div class="site-header__side" aria-hidden="true"><span>N 39°54′ · E 116°23′</span><i></i><span>ISSUE 02</span></div>' +
        '<button class="bgm-toggle" id="bgmToggle" type="button" aria-pressed="false" aria-label="播放背景音乐 Discovery" title="背景音乐：Discovery — Scott Buckley（CC BY 4.0）">' +
          '<span class="bgm-toggle__disc" aria-hidden="true"></span>' +
          '<span class="bgm-toggle__label"><b>BGM</b><small>OFF</small></span>' +
          '<span class="bgm-toggle__bars" aria-hidden="true"><i></i><i></i><i></i></span>' +
        '</button>' +
        '<button class="menu-btn" id="menuBtn" type="button" aria-label="打开菜单" aria-controls="mobileNav" aria-expanded="false"><span></span><span></span></button>' +
      '</div>' +
      '<div class="mobile-nav" id="mobileNav" aria-hidden="true">' +
        '<nav class="mobile-nav__main" aria-label="移动端导航">' +
          '<a href="index.html">首页 <small>HOME</small></a>' +
          '<a href="index.html#gunnery">装甲前哨 <small>OUTPOST DEFENCE</small></a>' +
          '<a href="about.html">关于 <small>ABOUT</small></a>' +
        '</nav>' +
        '<p class="mobile-nav__label">六条谱系 / SIX LINEAGES</p>' +
        '<div class="mobile-nav__cats">' +
          DATA.categories.map((c) => (
            '<a href="timeline.html?type=' + c.id + '" style="--accent:' + c.accent + '">' +
              '<span class="mobile-nav__num">' + c.index + '</span>' +
              '<span><strong>' + c.name + '</strong><small>' + c.years + '</small></span>' +
              '<span class="mobile-nav__go">' + ARROW_NE + '</span>' +
            '</a>'
          )).join('') +
        '</div>' +
        '<p class="mobile-nav__foot">中国装甲车辆图谱 · 非官方科普项目</p>' +
      '</div>'
    );
  }

  function footerHTML() {
    const count = Object.keys(DATA.vehicles).length;
    return (
      '<div class="container footer__grid">' +
        '<div class="footer__brand">' +
          '<img src="assets/img/logo-mark.svg" width="46" height="46" alt="">' +
          '<div><strong>铁流</strong><span>中国装甲车辆图谱</span><small>TIELIU · ARMOURED ARCHIVE</small></div>' +
        '</div>' +
        '<nav class="footer__nav" aria-label="页脚谱系导航">' +
          DATA.categories.map((c) => '<a href="timeline.html?type=' + c.id + '"><span>' + c.index + '</span>' + c.name + '</a>').join('') +
        '</nav>' +
        '<div class="footer__note">' +
          '<p>年代取设计定型、列装或首次公开年份，公开资料口径不尽相同，本站仅作科普展示。</p>' +
          '<p><a href="about.html">资料口径与致谢</a><span> / </span><a href="index.html#gunnery">装甲前哨</a></p>' +
          '<p class="footer__bgm">BGM · “Discovery” by Scott Buckley · <a href="https://www.scottbuckley.com.au/library/discovery/" target="_blank" rel="noopener">CC BY 4.0</a></p>' +
        '</div>' +
      '</div>' +
      '<div class="container footer__bottom">' +
        '<span>© 2026 铁流 TIELIU ARCHIVE</span>' +
        '<span>非官方科普项目 · 图片版权归原作者所有</span>' +
        '<span>SIX LINEAGES · ' + count + ' MACHINES</span>' +
      '</div>'
    );
  }

  function initHeader() {
    const host = qs('#site-header');
    if (host) {
      host.classList.add('site-header');
      host.innerHTML = headerHTML();
      const onScroll = () => host.classList.toggle('is-scrolled', window.scrollY > 22);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });

      const drop = qs('[data-nav-drop]', host);
      const dropBtn = qs('.nav-drop__btn', host);
      const closeDrop = () => { if (drop) drop.classList.remove('is-open'); if (dropBtn) dropBtn.setAttribute('aria-expanded', 'false'); };
      if (dropBtn && drop) {
        dropBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const open = drop.classList.toggle('is-open');
          dropBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', (e) => { if (!drop.contains(e.target)) closeDrop(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrop(); });
      }
    }
    const footer = qs('#site-footer');
    if (footer) {
      footer.classList.add('site-footer');
      footer.innerHTML = footerHTML();
    }

    const menuBtn = qs('#menuBtn');
    const mobileNav = qs('#mobileNav');
    if (menuBtn && mobileNav) {
      const setMenu = (open) => {
        menuBtn.classList.toggle('is-open', open);
        menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        menuBtn.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
        mobileNav.classList.toggle('is-open', open);
        mobileNav.setAttribute('aria-hidden', open ? 'false' : 'true');
        document.documentElement.classList.toggle('menu-open', open);
      };
      menuBtn.addEventListener('click', () => setMenu(!mobileNav.classList.contains('is-open')));
      qsa('a', mobileNav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) setMenu(false); });
      window.addEventListener('resize', () => { if (window.innerWidth > 960 && mobileNav.classList.contains('is-open')) setMenu(false); });
    }
  }

  const NAV_FLAG = 'tieliu:nav';

  function initVeil() {
    const root = document.documentElement;
    const reduced = prefersReduced();
    let veil = qs('#pageVeil');
    if (!veil) {
      veil = document.createElement('div');
      veil.id = 'pageVeil';
      veil.className = 'page-veil';
      veil.setAttribute('aria-hidden', 'true');
      veil.innerHTML = [
        '<div class="page-veil__bands" aria-hidden="true">',
          '<i class="page-veil__band page-veil__band--amber"></i>',
          '<i class="page-veil__band page-veil__band--red"></i>',
          '<i class="page-veil__band page-veil__band--ink"></i>',
        '</div>',
        '<div class="page-veil__center">',
          '<span class="page-veil__halo" aria-hidden="true"></span>',
          '<img class="page-veil__emblem" src="assets/img/logo-mark.svg" width="88" height="88" alt="">',
          '<span class="page-veil__mark">铁流</span>',
          '<span class="page-veil__sub">TIELIU · ARMOURED ARCHIVE</span>',
          '<span class="page-veil__track" aria-hidden="true"><i></i></span>',
          '<small>下一段谱系，正在驶入</small>',
        '</div>'
      ].join('');
      document.body.appendChild(veil);
    }

    const isHome = document.body.dataset.page === 'home';
    const clearFlag = () => { try { sessionStorage.removeItem(NAV_FLAG); } catch (err) { /* file: origins can be strict */ } };
    const cleanup = () => {
      veil.classList.remove('is-leaving', 'is-revealing', 'is-covering');
      root.classList.remove('is-nav-leaving');
    };
    const finishReveal = () => {
      window.setTimeout(() => {
        veil.classList.remove('is-revealing', 'is-covering');
      }, 880);
    };

    // A brand-new page arrives hidden under the curtain; reveal it only after
    // styles, shared chrome and the first paint are ready.
    if (root.classList.contains('is-arriving')) {
      clearFlag();
      if (isHome || reduced) {
        root.classList.remove('is-arriving');
      } else {
        veil.classList.add('is-covering');
        void veil.offsetWidth; // commit the covered state before animating
        root.classList.remove('is-arriving');
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            veil.classList.remove('is-covering');
            veil.classList.add('is-revealing');
            finishReveal();
          });
        });
      }
    }

    let leaving = false;
    window.addEventListener('pageshow', (event) => {
      if (!event.persisted) return;
      cleanup();
      root.classList.remove('is-arriving', 'is-booting');
      // An active bfcache snapshot still has the old closure state: without
      // releasing this guard every later in-site link would be swallowed.
      leaving = false;
    });

    const travel = (href) => {
      if (leaving) return;
      leaving = true;
      if (reduced) { window.location.href = href; return; }
      try { sessionStorage.setItem(NAV_FLAG, '1'); } catch (err) { /* file: origins can be strict */ }
      root.classList.add('is-nav-leaving');
      veil.classList.remove('is-covering', 'is-revealing');
      veil.classList.add('is-leaving');
      window.setTimeout(() => { window.location.href = href; }, 620);
    };

    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href || href === '#' || a.target === '_blank' || a.hasAttribute('download')) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (href.charAt(0) === '#') {
        const target = document.getElementById(href.slice(1));
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          history.replaceState(null, '', href);
        }
        return;
      }
      if (isHome && href === 'index.html') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
        try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (err) { /* file: origins can be strict */ }
        return;
      }
      if (href.indexOf('index.html#') === 0 && isHome) {
        e.preventDefault();
        const id = href.split('#')[1];
        const target = document.getElementById(id);
        if (target) {
          target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          history.replaceState(null, '', '#' + id);
        }
        return;
      }
      if (/^(?:https?:|mailto:|tel:)/i.test(href)) return;
      e.preventDefault();
      travel(href);
    });
  }

  function prefersReduced() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  window.TIELIU = {
    DATA, qs, qsa, pad2, catMark, prefersReduced,
    icons: { ARROW_NE, ARROW_RIGHT, CHEVRON_DOWN }
  };

  function bootCommon() {
    initHeader();
    initVeil();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootCommon);
  } else {
    bootCommon();
  }
})();
