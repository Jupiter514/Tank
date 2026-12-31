/* 铁流 — vehicle detail page */
(function () {
  'use strict';
  const { DATA, qs, pad2, catMark } = window.TIELIU;
  const root = qs('#detailRoot');
  const page = qs('.detail-page');
  if (!root || !page) return;

  const id = new URLSearchParams(window.location.search).get('id');
  const v = id ? DATA.vehicles[id] : null;

  function renderMissing() {
    page.classList.add('detail-page--missing');
    document.title = '未找到档案 · 铁流';
    root.innerHTML =
      '<section class="detail-missing">' +
        '<div class="container detail-missing__inner">' +
          '<span class="detail-missing__code">404 / ARCHIVE NOT FOUND</span>' +
          '<h1>这份档案，暂时不在架上。</h1>' +
          '<p>可能是链接里的车型编号有误，或者它还没被收录进图谱。回到六条谱系，再挑一型看看。</p>' +
          '<div class="detail-missing__actions">' +
            '<a class="btn" href="index.html#archive"><span>回到六条谱系</span><svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h21M17 1l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg></a>' +
            '<a class="detail-missing__home" href="index.html">回到首页 <span aria-hidden="true">↗</span></a>' +
          '</div>' +
        '</div>' +
      '</section>';
    document.body.classList.add('is-detail-ready');
  }

  if (!v) { renderMissing(); return; }

  const cat = DATA.categoryById[v.category];
  const siblings = cat.vehicles.map((vid) => DATA.vehicles[vid]).filter(Boolean);
  const sIndex = siblings.findIndex((item) => item.id === v.id);
  const prev = siblings[(sIndex - 1 + siblings.length) % siblings.length];
  const next = siblings[(sIndex + 1) % siblings.length];

  page.style.setProperty('--accent', cat.accent);
  document.title = v.name + ' · ' + cat.name + ' · 铁流';
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', v.summary);

  function set(id, text) { const el = qs('#' + id); if (el) el.textContent = text; }
  function setHref(id, href) { const el = qs('#' + id); if (el) el.href = href; }
  // Keep model codes and Chinese names intact, and let the heading break only at
  // meaningful boundaries (e.g. "ZTL-11" / "轮式突击炮", "83式152毫米" / "自行加榴炮").
  function nameMarkup(name) {
    const m = name.match(/^([A-Za-z0-9]+(?:-[A-Za-z0-9]+)?(?:式)?)(.+)$/);
    if (!m) return name;
    const parts = [m[1]];
    const rest = m[2];
    const idx = rest.indexOf('自行');
    if (idx > 0) { parts.push(rest.slice(0, idx)); parts.push(rest.slice(idx)); }
    else parts.push(rest);
    return parts.map((part) => '<span class="name-part">' + part + '</span>').join('<wbr>');
  }

  // breadcrumbs + category link
  set('crumbName', v.name);
  set('crumbCat', cat.name);
  setHref('crumbCat', 'timeline.html?type=' + cat.id);
  set('detailCatName', cat.name);
  set('detailCatEn', cat.en);
  setHref('detailCat', 'timeline.html?type=' + cat.id);
  const mark = qs('#detailCatMark');
  if (mark) mark.innerHTML = catMark(cat.id);

  // hero copy
  const nameEl = qs('#detailName');
  if (nameEl) nameEl.innerHTML = nameMarkup(v.name);
  set('detailService', v.service + ' · ' + v.code);
  set('detailYear', String(v.year));
  set('detailYearNote', v.yearNote);
  set('detailRole', v.role);
  set('detailSummary', v.summary);
  set('detailWatermark', String(v.year));
  set('detailFigIndex', 'FILE / ' + pad2(sIndex + 1));
  set('detailCaption', '资料图 · ' + v.imageCredit + ' / 版权归原作者所有');

  const img = qs('#detailImage');
  if (img) {
    img.src = v.image;
    img.alt = v.name + ' 资料图';
    img.addEventListener('error', () => {
      img.src = cat.hero;
      img.classList.add('is-fallback');
    }, { once: true });
  }

  // article
  set('detailLead', v.summary);
  const bodyHost = qs('#detailBody');
  if (bodyHost) bodyHost.innerHTML = v.body.map((p) => '<p>' + p + '</p>').join('');
  set('detailFact', v.fact);

  // spec sheet
  set('detailCode', v.code);
  const specHost = qs('#detailSpecs');
  if (specHost) {
    specHost.innerHTML = v.specs.map((s) => '<div><dt>' + s.k + '</dt><dd>' + s.v + '</dd></div>').join('');
  }
  setHref('detailBack', 'timeline.html?type=' + cat.id);
  set('detailBackName', cat.name);
  setHref('detailTopBack', 'timeline.html?type=' + cat.id);
  setHref('detailUp', 'timeline.html?type=' + cat.id);
  set('detailUpName', cat.name + '时间轴');
  const topBack = qs('#detailTopBack');
  if (topBack) topBack.setAttribute('aria-label', '返回' + cat.name + '时间轴');
  const upLink = qs('#detailUp');
  if (upLink) upLink.setAttribute('aria-label', '返回上一级：' + cat.name + '时间轴');

  // pager (loops within the category)
  if (prev) {
    setHref('detailPrev', 'detail.html?id=' + prev.id);
    set('detailPrevName', prev.name);
  }
  if (next) {
    setHref('detailNext', 'detail.html?id=' + next.id);
    set('detailNextName', next.name);
  }
  const prevLink = qs('#detailPrev');
  if (prevLink && prev) prevLink.setAttribute('aria-label', '上一型：' + prev.name);
  const nextLink = qs('#detailNext');
  if (nextLink && next) nextLink.setAttribute('aria-label', '下一型：' + next.name);

  window.requestAnimationFrame(() => {
    document.body.classList.add('is-detail-ready');
  });
})();
