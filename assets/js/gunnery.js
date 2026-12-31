/* 铁流 · 装甲前哨 — a small canvas outpost-defence game.
   Three waves, three integrity points, two shell types and a call-for-fire button.
   No dependencies. The scene, vehicles, effects and sounds are all generated here. */
(function () {
  'use strict';

  const stage = document.getElementById('rangeStage');
  const canvas = document.getElementById('rangeCanvas');
  if (!stage || !canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2;
  const W = 1000;
  const DEFENSE_X = 300;
  const FRIENDLY_TANK = { x: 112, yRatio: 0.55, scale: 1.56 };
  const SPAWN_X = W + 90;
  const HORIZON = 0.34;
  const LANES = [0.61, 0.73, 0.85];
  const LANE_SCALE = [0.86, 1.0, 1.12];
  const BEST_KEY = 'tieliu-outpost-best-v2';
  const reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const TYPES = {
    light: { name: '轮式侦察车', en: 'RECON', hp: 1, speed: 58, score: 100, reach: [-80, 50, 46, 2], weak: [3, -44], smoke: [16, -33] },
    medium: { name: '主战坦克', en: 'MBT', hp: 2, speed: 40, score: 180, reach: [-122, 53, 58, 2], weak: [4, -56], smoke: [27, -39] },
    heavy: { name: '重型坦克', en: 'HEAVY', hp: 3, speed: 27, score: 300, reach: [-136, 68, 73, 2], weak: [2, -68], smoke: [35, -48] }
  };

  const WAVES = [
    {
      name: '前哨接触', sub: 'RECON CONTACT · 侦察分队接近',
      queue: [[1.0, 'light', 1], [2.7, 'light', 0], [4.4, 'light', 2], [6.1, 'light', 1], [8.0, 'medium', 0]]
    },
    {
      name: '装甲突击', sub: 'ARMOURED PUSH · 主战坦克集群',
      queue: [[0.8, 'medium', 0], [2.2, 'medium', 2], [3.6, 'light', 1], [5.0, 'medium', 1], [6.4, 'light', 0], [7.9, 'medium', 2], [9.5, 'medium', 0]]
    },
    {
      name: '纵深火力', sub: 'DEEP STRIKE · 重型装甲突击',
      queue: [[1.0, 'heavy', 1], [2.4, 'medium', 0], [3.7, 'light', 2], [5.1, 'medium', 1], [6.5, 'heavy', 2], [8.0, 'medium', 0], [9.4, 'light', 1], [11.0, 'heavy', 0]]
    }
  ];
  const TOTAL_TARGETS = WAVES.reduce((n, w) => n + w.queue.length, 0);

  const PALS = {
    light: { hull: '#7d6c51', hi: '#cbb58b', lo: '#443a2d', turret: '#8d7857', camo: '#4e503b', gun: '#687063', rim: '#cabb93', hub: '#e1cfa8', glass: '#9cc0bf', mark: '#ee6c49' },
    medium: { hull: '#606d58', hi: '#c7c6a4', lo: '#29362b', turret: '#6d7a62', camo: '#3d4a3d', gun: '#6c7666', rim: '#c5bc97', hub: '#d7c59b', glass: '#9ab8ae', mark: '#f07650' },
    heavy: { hull: '#4f5f4e', hi: '#bab18d', lo: '#202d24', turret: '#596952', camo: '#313d30', gun: '#606c5e', rim: '#b9b18d', hub: '#d0bc90', glass: '#86a4a0', mark: '#f27950' },
    wreck: { hull: '#2e342c', hi: '#66665a', lo: '#10140f', turret: '#373d34', camo: '#1d1e18', gun: '#3a3e35', rim: '#696556', hub: '#797059', glass: '#1a2120', mark: '#3c372d' }
  };

  const G = {
    mode: 'ready', outcome: null, clock: 0, elapsed: 0,
    wave: 0, waveClock: 0, spawns: [], waveCleared: false, intermission: 0, nextWave: 0, endTimer: 0,
    enemies: [], wrecks: [], particles: [], texts: [], tracers: [], strikes: [],
    score: 0, combo: 0, comboTimer: 0, maxCombo: 0, integrity: 3,
    support: 2, supportCd: 0, supportTargets: null, supportTimer: 0,
    shell: 'AP', reload: 0, shots: 0, hits: 0, kills: 0, weakHits: 0, breaches: 0,
    shake: 0, flash: 0, reticle: { x: 630, y: 330 }, held: new Set(),
    banner: null, toast: null, best: 0, newBest: false, uid: 0
  };

  let fieldH = 562;
  let cssW = 800;
  let cssH = 450;
  let visualScale = 1;
  let dpr = 1;
  let bgCanvas = null;
  let bgCtx = null;
  let motes = [];
  let lastTime = 0;
  let muted = false;
  let audio = null;
  let battleRoot = null;

  const els = {
    waveVal: $('waveVal'), scoreVal: $('scoreVal'), comboVal: $('comboVal'), integrityVal: $('integrityVal'),
    shellAP: $('shellAP'), shellHE: $('shellHE'), supportBtn: $('supportBtn'), supportPips: $('supportPips'),
    supportNote: $('supportNote'), bestVal: $('bestVal'), rangeStart: $('rangeStart'), rangeTip: $('rangeTip'),
    rangeAgain: $('rangeAgain'), rangeResult: $('rangeResult'), resultKicker: $('resultKicker'),
    resultScore: $('resultScore'), resultTitle: $('resultTitle'), resultDesc: $('resultDesc'), resultGrid: $('resultGrid'),
    soundToggle: $('soundToggle'), hudTargets: $('hudTargets'), hudShell: $('hudShell')
  };
  const uiCache = {};

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtScore(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function comboMul() { return 1 + Math.min(Math.max(G.combo - 1, 0), 8) * 0.25; }
  function weakR() { return Math.max(16, 24 * visualScale); }
  function weakWorld(e) {
    const t = TYPES[e.kind];
    return { x: e.x + t.weak[0] * e.scale, y: e.y + t.weak[1] * e.scale, r: weakR() };
  }
  function bodyPoint(e) { return { x: e.x, y: e.y - 18 * e.scale }; }
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* -------------------------------------------------------------------------
     Canvas sizing and the cached battlefield backdrop
     ------------------------------------------------------------------------- */
  function resizeCanvas() {
    const r = stage.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    cssW = r.width; cssH = r.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    fieldH = W * cssH / cssW;
    visualScale = clamp(470 / cssW, 1, 1.34);
    G.reticle.x = clamp(G.reticle.x, 20, W - 20);
    G.reticle.y = clamp(G.reticle.y, 30, fieldH - 20);
    G.enemies.forEach((e) => {
      e.y = fieldH * LANES[e.lane];
      e.scale = LANE_SCALE[e.lane] * visualScale;
    });
    buildBackdrop();
    buildMotes();
  }

  function buildBackdrop() {
    if (!bgCanvas) { bgCanvas = document.createElement('canvas'); bgCtx = bgCanvas.getContext('2d'); }
    bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
    bgCtx.setTransform(1, 0, 0, 1, 0, 0);
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    const k = bgCanvas.width / W;
    bgCtx.setTransform(k, 0, 0, k, 0, 0);
    paintBackdrop(bgCtx, fieldH);
  }

  function ridge(c, seed, base, amp, color, alpha, n) {
    const r = mulberry32(seed);
    c.save(); c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); c.moveTo(-30, base);
    let y = base - amp * 0.4;
    for (let i = 0; i <= n; i++) {
      const x = -30 + (W + 60) * i / n;
      y = base - amp * (i === 0 || i === n ? 0.16 : 0.2 + r() * 0.8);
      if (i === 0) c.lineTo(x, y); else c.lineTo(x, y);
    }
    c.lineTo(W + 40, fieldH * HORIZON + 80); c.lineTo(-40, fieldH * HORIZON + 80); c.closePath(); c.fill(); c.restore();
  }

  function pine(c, x, base, h, color, alpha) {
    const w = h * 0.36;
    c.save(); c.globalAlpha = alpha; c.fillStyle = color;
    c.beginPath(); c.moveTo(x, base - h); c.lineTo(x - w, base - h * 0.38); c.lineTo(x - w * 0.35, base - h * 0.42); c.lineTo(x - w * 0.8, base); c.lineTo(x + w * 0.8, base); c.lineTo(x + w * 0.35, base - h * 0.42); c.lineTo(x + w, base - h * 0.38); c.closePath(); c.fill();
    c.restore();
  }

  function watchtower(c, x, base, h, color, alpha) {
    c.save(); c.globalAlpha = alpha; c.fillStyle = color;
    c.fillRect(x - 2.2, base - h * 0.7, 4.4, h * 0.7);
    c.fillRect(x - h * 0.25, base - h * 0.95, h * 0.5, h * 0.3);
    c.fillRect(x - h * 0.32, base - h, h * 0.64, h * 0.09);
    c.fillRect(x - h * 0.4, base - h * 1.04, h * 0.1, h * 0.15);
    c.fillRect(x + h * 0.3, base - h * 1.04, h * 0.1, h * 0.15);
    c.clearRect(x - h * 0.19, base - h * 0.88, h * 0.13, h * 0.1);
    c.restore();
  }

  function paintBackdrop(c, H) {
    const hy = H * HORIZON;
    // sky
    let g = c.createLinearGradient(0, 0, 0, hy * 1.15);
    g.addColorStop(0, '#071417'); g.addColorStop(0.27, '#102320'); g.addColorStop(0.52, '#253a32');
    g.addColorStop(0.72, '#4a5142'); g.addColorStop(0.86, '#876449'); g.addColorStop(1, '#c99867');
    c.fillStyle = g; c.fillRect(0, 0, W, hy * 1.22);

    // low sun and its glow
    const sx = 696, sy = hy * 0.76;
    g = c.createRadialGradient(sx, sy, 8, sx, sy, 310);
    g.addColorStop(0, 'rgba(253,211,151,.6)'); g.addColorStop(0.18, 'rgba(243,183,118,.28)');
    g.addColorStop(0.5, 'rgba(202,135,88,.08)'); g.addColorStop(1, 'rgba(202,135,88,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, hy * 1.4);
    c.fillStyle = 'rgba(248,208,154,.8)'; c.beginPath(); c.arc(sx, sy, 34, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,232,187,.18)'; c.beginPath(); c.arc(sx, sy, 58, 0, TAU); c.fill();

    // clouds in layered bands
    const cloud = (x, y, w, h, a, col) => {
      c.save(); c.globalAlpha = a; c.fillStyle = col; c.beginPath();
      c.ellipse(x, y, w, h, 0, 0, TAU); c.ellipse(x + w * 0.46, y - h * 0.1, w * 0.65, h * 0.8, 0, 0, TAU); c.ellipse(x - w * 0.48, y + h * 0.15, w * 0.6, h * 0.55, 0, 0, TAU); c.fill(); c.restore();
    };
    cloud(122, hy * 0.34, 170, 12, 0.11, '#9d9f8c');
    cloud(445, hy * 0.2, 230, 10, 0.09, '#a8a18a');
    cloud(770, hy * 0.4, 190, 11, 0.13, '#d0a480');
    cloud(315, hy * 0.56, 300, 8, 0.1, '#ddaf88');
    cloud(875, hy * 0.62, 210, 6, 0.12, '#e5b48a');
    cloud(58, hy * 0.19, 110, 7, 0.08, '#8a9587');

    // distant smoke columns
    for (const [px, ph, pw] of [[326, 170, 22], [820, 115, 16], [558, 95, 12]]) {
      for (let i = 0; i < 7; i++) {
        c.fillStyle = `rgba(30,39,33,${0.085 - i * 0.008})`;
        c.beginPath(); c.ellipse(px + Math.sin(i * 1.8) * pw * 0.8, hy + 5 - i * ph / 7, pw * (0.8 + i * 0.2), pw * 1.2, 0.2, 0, TAU); c.fill();
      }
    }

    // mountain ridges
    ridge(c, 11, hy + 16, 116, '#2b4138', 0.9, 8);
    ridge(c, 27, hy + 27, 79, '#21362d', 0.95, 10);
    ridge(c, 51, hy + 42, 47, '#192c25', 1, 11);
    watchtower(c, 171, hy + 5, 30, '#1a2d26', 0.84);
    watchtower(c, 647, hy + 7, 36, '#1a2c25', 0.76);

    // horizon haze
    g = c.createLinearGradient(0, hy - 30, 0, hy + 74);
    g.addColorStop(0, 'rgba(232,184,129,0)'); g.addColorStop(0.5, 'rgba(232,184,129,.25)'); g.addColorStop(1, 'rgba(232,184,129,0)');
    c.fillStyle = g; c.fillRect(0, hy - 30, W, 105);

    // far tree line
    const rt = mulberry32(701);
    for (let i = 0; i < 62; i++) {
      const x = rt() * W, h = 16 + rt() * 30, base = hy + 30 + rt() * 22;
      pine(c, x, base, h, i % 4 === 0 ? '#21352c' : '#162921', 0.62 + rt() * 0.3);
    }

    // field
    g = c.createLinearGradient(0, hy + 26, 0, H);
    g.addColorStop(0, '#5b5943'); g.addColorStop(0.2, '#484a37'); g.addColorStop(0.48, '#34402f'); g.addColorStop(0.76, '#223225'); g.addColorStop(1, '#0d1a13');
    c.fillStyle = g; c.fillRect(0, hy + 22, W, H - hy - 22);

    // faint track ruts to hint at the approach lanes without striping the field
    LANES.forEach((f, i) => {
      const ly = H * f;
      c.strokeStyle = 'rgba(9,16,12,.17)'; c.lineWidth = 1.2;
      for (let k = 0; k < 2; k++) {
        c.setLineDash([13, 29]); c.lineDashOffset = i * 17 + k * 9;
        c.beginPath(); c.moveTo(110, ly + 11 + k * 7); c.lineTo(W + 20, ly + 5 + k * 7); c.stroke();
      }
      c.setLineDash([]);
    });
    // irregular dry patches across the field
    const rp = mulberry32(188);
    for (let i = 0; i < 11; i++) {
      const x = rp() * W, y = hy + 50 + rp() * (H - hy - 70), rx = 50 + rp() * 140, ry = 9 + rp() * 20;
      c.fillStyle = i % 3 === 0 ? 'rgba(182,153,105,.055)' : 'rgba(12,24,17,.10)';
      c.beginPath(); c.ellipse(x, y, rx, ry, (rp() - 0.5) * 0.18, 0, TAU); c.fill();
    }

    // scattered grass, rocks and scrub
    const rg = mulberry32(242);
    for (let i = 0; i < 330; i++) {
      const d = Math.pow(rg(), 0.7);
      const x = rg() * W, y = hy + 38 + d * (H - hy - 38);
      const len = (4 + rg() * 14) * (0.45 + d * 0.9);
      const col = rg() > 0.68 ? 'rgba(191,162,108,.32)' : (rg() > 0.4 ? 'rgba(100,115,78,.36)' : 'rgba(31,48,35,.65)');
      c.strokeStyle = col; c.lineWidth = 0.7 + d * 1.1;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 2 + rg() * 3, y - len * 0.5, x + (rg() - 0.5) * 8, y - len); c.stroke();
      if (rg() > 0.7) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 4, y - len * 0.4, x - 6, y - len * 0.8); c.stroke(); }
    }
    const rr = mulberry32(417);
    for (let i = 0; i < 46; i++) {
      const x = rr() * W, y = hy + 50 + rr() * (H - hy - 65), w = 4 + rr() * 16;
      c.fillStyle = 'rgba(15,25,19,.45)'; c.beginPath(); c.ellipse(x, y + w * 0.25, w, w * 0.3, -0.1, 0, TAU); c.fill();
      c.fillStyle = 'rgba(120,125,98,.22)'; c.beginPath(); c.ellipse(x - w * 0.2, y, w * 0.72, w * 0.24, -0.15, 0, TAU); c.fill();
    }

    // The defence line sits just ahead of the friendly tank. Sandbag walls and
    // hedgehogs are drawn on the friendly side of it, one cluster per lane.
    LANES.forEach((f, i) => {
      const y = H * f;
      const bw = i === 1 ? 56 : 50, bx = DEFENSE_X - bw - 22, rows = 2;
      for (let row = 0; row < rows; row++) {
        const n = 5 + (i === 1 ? 1 : 0);
        for (let k = 0; k < n; k++) {
          const sx = bx + (k + (row % 2) * 0.5) * (bw / n);
          const sy = y + 11 - row * 8 + Math.sin(k * 2.3 + row) * 1.3;
          c.fillStyle = row === 0 ? '#363b2e' : '#434738'; c.strokeStyle = 'rgba(15,22,17,.55)'; c.lineWidth = 1;
          c.beginPath(); c.ellipse(sx, sy, bw / n * 0.58, 5.7, -0.07, 0, TAU); c.fill(); c.stroke();
          c.strokeStyle = 'rgba(214,196,151,.13)'; c.beginPath(); c.arc(sx - 1.5, sy - 1.5, bw / n * 0.34, Math.PI, TAU); c.stroke();
        }
      }
      drawHedgehog(c, DEFENSE_X - 34, y - 1, 13 + i, '#31392f');
    });

    // Friendly firing tank: the left edge, vertically centred, facing the enemy.
    // The canvas is mirrored here because the shared tank routine faces left.
    c.save();
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.beginPath(); c.ellipse(FRIENDLY_TANK.x + 4, H * FRIENDLY_TANK.yRatio + 4, 64 * FRIENDLY_TANK.scale, 7.5 * FRIENDLY_TANK.scale, 0, 0, TAU); c.fill();
    c.translate(FRIENDLY_TANK.x, H * FRIENDLY_TANK.yRatio);
    c.scale(-FRIENDLY_TANK.scale, FRIENDLY_TANK.scale);
    drawMedium(c, { travelLocal: 0, seed: 0, flash: 0 }, 0, Object.assign({}, PALS.medium, { mark: '#c9ab72' }));
    c.restore();

    // base shadow toward the viewer and tall foreground grass
    g = c.createLinearGradient(0, H * 0.88, 0, H);
    g.addColorStop(0, 'rgba(5,11,8,0)'); g.addColorStop(1, 'rgba(4,9,6,.82)');
    c.fillStyle = g; c.fillRect(0, H * 0.87, W, H * 0.14);
    const rf = mulberry32(998);
    c.strokeStyle = '#0b1510'; c.fillStyle = '#0b1510';
    for (let i = 0; i < 83; i++) {
      const x = rf() * W, h = 10 + rf() * 32, lean = (rf() - 0.5) * 22;
      c.lineWidth = 1.2 + rf() * 1.6;
      c.beginPath(); c.moveTo(x, H + 4); c.quadraticCurveTo(x + lean * 0.35, H - h * 0.48, x + lean, H - h); c.stroke();
    }
    c.fillStyle = 'rgba(5,11,7,.85)';
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H - 26); c.quadraticCurveTo(74, H - 40, 140, H - 8); c.quadraticCurveTo(180, H + 3, 250, H); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(W, H); c.lineTo(W, H - 22); c.quadraticCurveTo(W - 95, H - 37, W - 180, H - 7); c.lineTo(W - 210, H); c.closePath(); c.fill();
  }

  function drawHedgehog(c, x, y, s, color) {
    c.save(); c.translate(x, y); c.strokeStyle = color; c.lineWidth = Math.max(2.2, s * 0.19); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-s, 0); c.lineTo(s * 0.8, -s * 0.9); c.moveTo(-s * 0.8, -s * 0.9); c.lineTo(s, 0); c.moveTo(-s * 0.2, -s * 0.15); c.lineTo(s * 0.15, -s * 1.25); c.stroke();
    c.strokeStyle = 'rgba(214,195,150,.14)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-s, 0); c.lineTo(s * 0.8, -s * 0.9); c.stroke();
    c.restore();
  }

  function buildMotes() {
    const r = mulberry32(93); motes = [];
    const n = reduced ? 8 : 26;
    for (let i = 0; i < n; i++) motes.push({ x: r() * W, y: r() * fieldH, r: 0.8 + r() * 2.1, phase: r() * TAU, sp: 0.2 + r() * 0.5, drift: 10 + r() * 26, a: 0.05 + r() * 0.09 });
  }

  /* -------------------------------------------------------------------------
     Enemy tanks (drawn in local units; origin = centre of the ground contact)
     ------------------------------------------------------------------------- */
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.lineJoin = 'round'; c.stroke(); }
  }
  function line(c, x1, y1, x2, y2, col, lw, alpha) {
    if (alpha !== undefined) { c.save(); c.globalAlpha = alpha; }
    c.strokeStyle = col; c.lineWidth = lw || 1; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    if (alpha !== undefined) c.restore();
  }
  function rr(c, x, y, w, h, r, fill, stroke, lw) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function diamond(c, x, y, r) {
    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath();
  }
  function wheel(c, x, y, r, rot, pal, spokes) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#0d130f'; c.fill();
    c.strokeStyle = pal.rim; c.lineWidth = Math.max(1, r * 0.10); c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.67, 0, TAU); c.strokeStyle = 'rgba(190,179,148,.35)'; c.lineWidth = r * 0.14; c.stroke();
    c.strokeStyle = 'rgba(232,211,168,.55)'; c.lineWidth = Math.max(1, r * 0.09);
    for (let i = 0; i < (spokes || 5); i++) {
      const a = i * TAU / (spokes || 5);
      c.beginPath(); c.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25); c.lineTo(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); c.stroke();
    }
    c.beginPath(); c.arc(0, 0, r * 0.23, 0, TAU); c.fillStyle = pal.hub; c.fill();
    c.beginPath(); c.arc(0, 0, r * 0.08, 0, TAU); c.fillStyle = '#17241c'; c.fill();
    c.restore();
  }
  function camoEllipse(c, x, y, rx, ry, rot, color, alpha) {
    c.save(); c.globalAlpha = alpha; c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); c.restore();
  }

  function drawLight(c, e, t, pal) {
    const rot = e.travelLocal || 0;
    // all-terrain tyres
    for (const [wx, r] of [[-35, 10.4], [-15.5, 10.8], [22, 10.8], [39.5, 10.4]]) wheel(c, wx, -10.4, r, rot, pal, 6);
    // hull
    const hull = [[-49, -12], [-45, -24], [-31, -31], [17, -31], [37, -26], [49, -18], [48, -12]];
    poly(c, hull, pal.hull, 'rgba(20,29,22,.85)', 1.3);
    // camo blotches
    camoEllipse(c, -21, -21, 15, 5.5, -0.08, pal.camo, 0.72);
    camoEllipse(c, 22, -22, 17, 5, 0.06, pal.camo, 0.6);
    // highlight & front glass
    c.strokeStyle = pal.hi; c.globalAlpha = 0.68; c.lineWidth = 1.25; c.beginPath(); c.moveTo(-44, -24); c.lineTo(-31, -31); c.lineTo(17, -31); c.lineTo(36, -26); c.stroke(); c.globalAlpha = 1;
    poly(c, [[-42, -21], [-33, -28], [-25, -25], [-33, -16]], pal.glass, 'rgba(20,35,30,.8)', 0.8);
    poly(c, [[-30, -17], [-25, -25], [2, -26], [-4, -18]], 'rgba(20,33,27,.22)', pal.hi, 0.4);
    rr(c, 3, -23, 27, 7, 1.6, 'rgba(15,25,19,.35)', pal.hi, 0.55);
    // turret
    poly(c, [[-24, -31], [-21, -37], [-10, -43], [7, -44], [18, -40], [24, -32]], pal.turret, 'rgba(18,29,22,.9)', 1.15);
    c.strokeStyle = pal.hi; c.globalAlpha = 0.7; c.lineWidth = 1; c.beginPath(); c.moveTo(-21, -37); c.lineTo(-10, -43); c.lineTo(7, -44); c.stroke(); c.globalAlpha = 1;
    // gun barrel (left-facing)
    poly(c, [[-15, -38], [-73, -41], [-73, -37.5], [-15, -32.8]], pal.gun, 'rgba(15,23,17,.9)', 0.85);
    line(c, -71, -37.1, -16, -33.2, pal.hi, 0.9, 0.45);
    rr(c, -80, -42.6, 8, 6.3, 1, pal.lo, pal.rim, 0.7);
    rr(c, -60, -41.2, 10, 4.7, 1, pal.lo, pal.rim, 0.55);
    rr(c, -10, -29, 12, 4.1, 1.2, 'rgba(22,34,26,.55)', pal.hi, 0.5);
    // detail: hatch, sight, smoke, antenna, marker
    c.beginPath(); c.ellipse(2, -44.3, 5.8, 2.3, 0, 0, TAU); c.fillStyle = '#26382b'; c.fill(); c.strokeStyle = pal.rim; c.lineWidth = 0.7; c.stroke();
    rr(c, 12, -42.5, 4.2, 4.2, 0.8, pal.glass, pal.rim, 0.5);
    line(c, 17.5, -39.5, 27, -58, pal.rim, 0.9, 0.8);
    for (let i = 0; i < 3; i++) { c.save(); c.translate(-11 - i * 3.4, -35.5 - i * 2.4); c.rotate(-0.68); c.fillStyle = pal.rim; c.fillRect(-2.8, -1.3, 5.6, 2.6); c.restore(); }
    // OPFOR marking: a bright orange plate, readable at small sizes
    rr(c, 27, -24, 12, 4.4, 1, pal.mark, 'rgba(30,22,16,.8)', 0.6);
    diamond(c, 13, -36, 3.1); c.fillStyle = pal.mark; c.fill();
    c.fillStyle = 'rgba(248,231,190,.75)'; c.fillRect(-44, -17, 4, 3);
  }

  function drawMedium(c, e, t, pal) {
    const rot = e.travelLocal || 0;
    // tracks and wheels
    poly(c, [[-66, -6], [-64, -18], [-56, -27], [48, -27], [62, -18], [66, -7], [60, 0], [-58, 0]], '#0d140f', pal.rim, 1.2);
    c.strokeStyle = 'rgba(213,198,160,.42)'; c.lineWidth = 2.9; c.lineCap = 'round'; c.setLineDash([1.3, 8]);
    c.beginPath(); c.moveTo(-60, -10); c.lineTo(61, -10); c.moveTo(-56, 0); c.lineTo(59, 0); c.stroke(); c.setLineDash([]);
    for (const wx of [-46, -29, -12, 5, 22, 39]) wheel(c, wx, -11.8, 9.8, rot, pal, 5);
    c.save(); c.translate(-56, -15.5); wheel(c, 0, 0, 8, rot, pal, 5); c.restore();
    // hull
    const hull = [[-66, -15], [-62, -30], [-47, -37], [29, -37], [54, -31], [66, -21], [66, -15]];
    poly(c, hull, pal.hull, 'rgba(16,26,20,.9)', 1.3);
    camoEllipse(c, -33, -29, 20, 6.5, -0.08, pal.camo, 0.78);
    camoEllipse(c, 20, -30, 24, 6.2, 0.06, pal.camo, 0.7);
    camoEllipse(c, 54, -23, 10, 6.4, 0.3, pal.camo, 0.58);
    c.strokeStyle = pal.hi; c.globalAlpha = 0.62; c.lineWidth = 1.25; c.beginPath(); c.moveTo(-62, -30); c.lineTo(-47, -37); c.lineTo(29, -37); c.lineTo(54, -31); c.stroke(); c.globalAlpha = 1;
    // glacis ERA
    for (let i = 0; i < 3; i++) poly(c, [[-59 + i * 8.3, -31], [-53 + i * 8.3, -35], [-45 + i * 8.3, -35], [-51 + i * 8.3, -31]], '#69775f', pal.hi, 0.45);
    line(c, -50, -24, 53, -24, 'rgba(16,27,20,.4)', 0.9);
    // turret
    poly(c, [[-35, -37], [-30, -46], [-19, -52], [3, -57], [25, -54], [39, -44], [45, -34], [-35, -33]], pal.turret, 'rgba(16,27,20,.92)', 1.25);
    camoEllipse(c, -9, -43, 17, 6.5, -0.16, pal.camo, 0.74);
    camoEllipse(c, 25, -44, 14, 5.5, 0.2, pal.camo, 0.62);
    c.strokeStyle = pal.hi; c.globalAlpha = 0.72; c.lineWidth = 1.15; c.beginPath(); c.moveTo(-30, -46); c.lineTo(-19, -52); c.lineTo(3, -57); c.lineTo(25, -54); c.stroke(); c.globalAlpha = 1;
    // wedge ERA blocks
    for (let i = 0; i < 3; i++) poly(c, [[-33 + i * 8.7, -39], [-27 + i * 8.7, -46], [-21 + i * 8.7, -45.5], [-26 + i * 8.7, -37]], '#4b5c4a', pal.hi, 0.45);
    for (let i = 0; i < 2; i++) poly(c, [[25 + i * 9, -50], [32 + i * 9, -44], [34 + i * 9, -36], [28 + i * 9, -39]], '#4b5c4a', pal.hi, 0.45);
    // gun
    poly(c, [[-29, -49.5], [-100, -53.4], [-101, -47.5], [-29, -41.1]], pal.gun, 'rgba(12,21,16,.92)', 0.95);
    line(c, -97, -52, -30, -48.3, pal.hi, 1, 0.45);
    rr(c, -111, -55, 13, 9.2, 1.1, pal.lo, pal.rim, 0.8);
    line(c, -104, -53.6, -104, -47.2, '#08110c', 2.2, 0.8);
    rr(c, -82, -56, 23, 12.2, 1.8, '#4a5b49', pal.rim, 0.7);
    line(c, -73, -54.5, -73, -44, pal.hi, 0.75, 0.25);
    // mantlet
    rr(c, -35, -51, 16, 15, 3.2, '#566552', pal.rim, 0.65);
    // hatch, sights, antenna
    c.beginPath(); c.ellipse(8, -58, 11, 3.4, 0, 0, TAU); c.fillStyle = '#23362a'; c.fill(); c.strokeStyle = pal.rim; c.lineWidth = 0.75; c.stroke();
    rr(c, 24, -60, 7.2, 6.4, 1, pal.glass, pal.rim, 0.6);
    line(c, 38, -48, 55, -72, pal.rim, 0.9, 0.82);
    // small OPFOR identifiers
    rr(c, 40, -29.5, 17, 5.4, 1.2, pal.mark, 'rgba(28,22,16,.8)', 0.6);
    diamond(c, 38, -43, 3.4); c.fillStyle = pal.mark; c.fill();
    rr(c, -62, -20, 10, 4.2, 1, 'rgba(237,222,190,.72)', 'rgba(22,31,24,.7)', 0.5);
  }

  function drawHeavy(c, e, t, pal) {
    const rot = e.travelLocal || 0;
    // wide tracks
    poly(c, [[-83, -6], [-80, -20], [-72, -31], [60, -31], [76, -22], [82, -10], [76, 0], [-73, 0]], '#0c130e', pal.rim, 1.25);
    c.strokeStyle = 'rgba(217,200,161,.4)'; c.lineWidth = 3.2; c.lineCap = 'round'; c.setLineDash([1.4, 8.7]);
    c.beginPath(); c.moveTo(-76, -12); c.lineTo(78, -12); c.moveTo(-72, 0); c.lineTo(77, 0); c.stroke(); c.setLineDash([]);
    for (const wx of [-58, -38, -18, 2, 22, 42, 60]) wheel(c, wx, -13.1, 10.7, rot, pal, 6);
    // skirt armor
    poly(c, [[-78, -15], [-70, -27], [-61, -35], [59, -35], [72, -26], [80, -16]], pal.hull, 'rgba(12,21,16,.94)', 1.3);
    for (let i = 0; i < 7; i++) {
      const x = -63 + i * 18.1;
      rr(c, x, -32, 15.8, 15.2, 1.2, i % 2 ? '#52634f' : '#485a48', 'rgba(199,190,158,.3)', 0.5);
    }
    // hull deck
    poly(c, [[-80, -31], [-66, -45], [33, -47], [63, -40], [82, -24], [81, -15], [-73, -15]], pal.hull, 'rgba(14,24,18,.92)', 1.35);
    camoEllipse(c, -45, -38, 23, 6.6, -0.1, pal.camo, 0.8);
    camoEllipse(c, 2, -38, 24, 6.8, 0.06, pal.camo, 0.75);
    camoEllipse(c, 46, -33, 18, 6.8, 0.18, pal.camo, 0.68);
    c.strokeStyle = pal.hi; c.globalAlpha = 0.65; c.lineWidth = 1.25; c.beginPath(); c.moveTo(-66, -45); c.lineTo(33, -47); c.lineTo(63, -40); c.stroke(); c.globalAlpha = 1;
    // side stowage
    rr(c, 44, -32, 30, 8, 1.4, '#455846', 'rgba(208,197,164,.35)', 0.55);
    line(c, 44, -28, 74, -28, 'rgba(16,27,20,.52)', 0.85);
    // turret big & boxy
    poly(c, [[-45, -46], [-40, -56], [-27, -63], [-13, -69], [15, -70], [35, -63], [49, -51], [54, -41], [-45, -40]], pal.turret, 'rgba(11,20,15,.94)', 1.35);
    camoEllipse(c, -14, -55, 19, 6, -0.12, pal.camo, 0.8);
    camoEllipse(c, 24, -56, 14, 5.7, 0.16, pal.camo, 0.68);
    c.strokeStyle = pal.hi; c.globalAlpha = 0.72; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-40, -56); c.lineTo(-27, -63); c.lineTo(-13, -69); c.lineTo(15, -70); c.stroke(); c.globalAlpha = 1;
    // ERA tiles
    for (let i = 0; i < 4; i++) poly(c, [[-43 + i * 9.2, -49], [-36 + i * 9.2, -59], [-29 + i * 9.2, -58], [-35 + i * 9.2, -47]], '#3b4d3e', pal.hi, 0.45);
    for (let i = 0; i < 2; i++) poly(c, [[33 + i * 10, -61], [42 + i * 10, -53], [45 + i * 10, -43], [37 + i * 10, -49]], '#3b4d3e', pal.hi, 0.45);
    // main gun
    poly(c, [[-40, -62], [-117, -67], [-118, -58], [-40, -51]], pal.gun, 'rgba(9,18,13,.94)', 1.1);
    line(c, -113, -64.6, -41, -59, pal.hi, 1.1, 0.42);
    rr(c, -130, -69.4, 15, 11.5, 1.4, pal.lo, pal.rim, 0.9);
    line(c, -121, -67.8, -121, -59, '#07100b', 2.7, 0.85);
    rr(c, -91, -72, 27, 16.3, 2.2, '#465947', pal.rim, 0.75);
    line(c, -80, -68.5, -80, -55.5, pal.hi, 0.8, 0.28);
    // mantlet and coaxial port
    rr(c, -49, -64, 20, 21, 4, '#465a48', pal.rim, 0.75);
    c.beginPath(); c.arc(-34, -53, 3.2, 0, TAU); c.fillStyle = '#1a2a20'; c.fill(); c.strokeStyle = pal.rim; c.lineWidth = 0.65; c.stroke();
    // cupola, sight, antenna
    c.beginPath(); c.ellipse(18, -72, 13, 4.1, 0, 0, TAU); c.fillStyle = '#1f3227'; c.fill(); c.strokeStyle = pal.rim; c.lineWidth = 0.8; c.stroke();
    c.beginPath(); c.ellipse(18, -73.3, 8.6, 2.8, 0, 0, TAU); c.fillStyle = '#526451'; c.fill();
    rr(c, 35, -72, 8.5, 8, 1.3, pal.glass, pal.rim, 0.65);
    line(c, 49, -56, 68, -83, pal.rim, 1, 0.82);
    rr(c, 48, -25, 22, 6.2, 1.4, pal.mark, 'rgba(28,22,16,.8)', 0.65);
    diamond(c, 41, -51, 4); c.fillStyle = pal.mark; c.fill();
    // big lifting eyes
    c.strokeStyle = pal.rim; c.lineWidth = 0.8; c.globalAlpha = 0.48; c.beginPath(); c.arc(-53, -36, 4, Math.PI, TAU); c.stroke(); c.beginPath(); c.arc(66, -37, 4, Math.PI, TAU); c.stroke(); c.globalAlpha = 1;
  }

  function drawVehicle(c, kind, e, t, wreck) {
    const pal = wreck ? PALS.wreck : PALS[kind];
    if (kind === 'light') drawLight(c, e, t, pal);
    else if (kind === 'medium') drawMedium(c, e, t, pal);
    else drawHeavy(c, e, t, pal);
  }

  function drawEnemy(c, e, t) {
    const s = e.scale;
    // shadow
    c.save(); c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(e.x + 4 * s, e.y + 3 * s, (e.kind === 'heavy' ? 82 : e.kind === 'light' ? 46 : 60) * s, 7.5 * s, 0, 0, TAU); c.fill(); c.restore();
    c.save();
    c.translate(e.x, e.y + Math.sin(t * 5.6 + e.seed) * 0.65 * s);
    c.scale(s, s);
    drawVehicle(c, e.kind, e, t, false);
    c.restore();
    if (e.flash > 0) {
      c.save(); c.globalAlpha = Math.min(1, e.flash * 5.5) * 0.34; c.fillStyle = '#fff4dd';
      c.beginPath(); c.ellipse(e.x, e.y - 28 * s, 57 * s, 32 * s, 0, 0, TAU); c.fill(); c.restore();
    }
    // weak-point diamond (only while it can still be hit)
    const w = weakWorld(e);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2 + e.seed);
    c.save();
    c.translate(w.x, w.y);
    c.strokeStyle = `rgba(255,185,105,${0.32 + pulse * 0.42})`; c.lineWidth = 1.15;
    c.beginPath(); c.arc(0, 0, 10 + pulse * 4.5, 0, TAU); c.stroke();
    c.fillStyle = `rgba(255,196,119,${0.82 + pulse * 0.16})`;
    diamond(c, 0, 0, 5.2); c.fill();
    c.fillStyle = 'rgba(28,22,15,.85)'; diamond(c, 0, 0, 1.8); c.fill();
    c.restore();
  }

  /* -------------------------------------------------------------------------
     Effects
     ------------------------------------------------------------------------- */
  function spawnSmoke(x, y, size, alpha, rise, col) {
    if (G.particles.length > 520) return;
    const life = 1.0 + Math.random() * 1.2;
    G.particles.push({ x, y, vx: (Math.random() - 0.5) * 18, vy: -(8 + Math.random() * (rise || 26)), life, max: life, r: size || 8, grow: 20, color: col || 'rgba(92,95,83,', alpha: alpha || 0.25, kind: 'smoke' });
  }
  function spawnSpark(x, y, n, power) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (power || 110) * (0.3 + Math.random());
      const life = 0.28 + Math.random() * 0.42;
      G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.58 - 20, life, max: life, r: 1.1 + Math.random() * 1.8, grow: 0, color: Math.random() > 0.45 ? '#ffd28a' : '#ff8b50', alpha: 1, kind: 'spark', gravity: 150 });
    }
  }
  function spawnDust(x, y, n) {
    for (let i = 0; i < (n || 8); i++) {
      const life = 0.55 + Math.random() * 0.75;
      G.particles.push({ x: x + (Math.random() - 0.5) * 22, y: y - Math.random() * 8, vx: (Math.random() - 0.5) * 42, vy: -(8 + Math.random() * 34), life, max: life, r: 3.5 + Math.random() * 7, grow: 24, color: 'rgba(176,155,114,', alpha: 0.35, kind: 'dust' });
    }
  }
  function explosion(x, y, power, kind) {
    const s = power || 1;
    for (let i = 0; i < Math.round(18 * s); i++) {
      const a = Math.random() * TAU, sp = (30 + Math.random() * 150) * s;
      const life = 0.35 + Math.random() * 0.62;
      G.particles.push({ x, y: y - Math.random() * 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.55 - 28, life, max: life, r: 4 + Math.random() * 9 * s, grow: 12, color: i % 3 === 0 ? '#fff0bd' : (i % 3 === 1 ? '#ffb156' : '#e7693b'), alpha: 0.95, kind: 'fire', gravity: -25 });
    }
    for (let i = 0; i < Math.round(10 * s); i++) spawnSmoke(x + (Math.random() - 0.5) * 35 * s, y - Math.random() * 18, 9 + Math.random() * 12 * s, 0.36, 38, 'rgba(43,45,40,');
    for (let i = 0; i < Math.round(8 * s); i++) {
      const a = Math.random() * TAU, sp = (90 + Math.random() * 190) * s;
      G.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5 - 40, life: 0.3 + Math.random() * 0.55, max: 0.85, r: 1.1 + Math.random() * 2.2, grow: 0, color: '#ffdda0', alpha: 1, kind: 'spark', gravity: 210 });
    }
    G.shake = Math.max(G.shake, 7 * s);
    if (kind !== 'muted') playSound(kind || 'boom');
  }
  function addText(x, y, text, color, size, life) {
    G.texts.push({ x, y, text, color: color || '#f7e7ca', size: size || 22, life: life || 0.95, max: life || 0.95, vy: -30 });
    if (G.texts.length > 36) G.texts.shift();
  }
  function addToast(text) { G.toast = { text, life: 2.1, max: 2.1 }; }
  function addTracer(x1, y1, x2, y2, shell) {
    G.tracers.push({ x1, y1, x2, y2, age: 0, dur: shell === 'HE' ? 0.15 : 0.1, color: shell === 'HE' ? '#ffc36f' : '#fff0c9', w: shell === 'HE' ? 2.8 : 1.9 });
  }
  function muzzlePoint() {
    return {
      x: FRIENDLY_TANK.x + 111 * FRIENDLY_TANK.scale,
      y: fieldH * FRIENDLY_TANK.yRatio - 50 * FRIENDLY_TANK.scale
    };
  }

  function spawnParticlesForEnemy(e) {
    const t = TYPES[e.kind]; const s = e.scale;
    const x = e.x + t.smoke[0] * s, y = e.y + t.smoke[1] * s;
    spawnSmoke(x, y, 5.5 + s * 5, 0.16 + (1 - e.hp / t.hp) * 0.18, 22);
    spawnSpark(x, y, 1, 32);
  }

  /* -------------------------------------------------------------------------
     Sound — tiny synthesized cues, no audio files
     ------------------------------------------------------------------------- */
  function ensureAudio() {
    if (audio) { if (audio.state === 'suspended') audio.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { audio = new AC(); } catch (err) { audio = null; }
  }
  function noiseBurst(dur, gain, freq, type) {
    if (!audio || muted) return;
    const t = audio.currentTime;
    const buf = audio.createBuffer(1, Math.max(1, Math.floor(audio.sampleRate * dur)), audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
    const src = audio.createBufferSource(); src.buffer = buf;
    const f = audio.createBiquadFilter(); f.type = type || 'lowpass'; f.frequency.value = freq || 700;
    const g = audio.createGain(); g.gain.value = gain || 0.1;
    src.connect(f); f.connect(g); g.connect(audio.destination); src.start(t);
    try { src.stop(t + dur + 0.05); } catch (err) { /* noop */ }
  }
  function tone(freq, dur, gain, type, slide) {
    if (!audio || muted) return;
    const t = audio.currentTime; const o = audio.createOscillator(); const g = audio.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain || 0.05, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function playSound(kind) {
    if (!audio || muted) return;
    if (kind === 'ap') { noiseBurst(0.2, 0.18, 1700, 'bandpass'); tone(120, 0.22, 0.14, 'triangle', 48); }
    else if (kind === 'he') { noiseBurst(0.25, 0.15, 620, 'lowpass'); tone(85, 0.25, 0.13, 'triangle', 40); }
    else if (kind === 'boom') { noiseBurst(0.55, 0.2, 420, 'lowpass'); tone(72, 0.45, 0.14, 'sine', 32); }
    else if (kind === 'hit') tone(720, 0.07, 0.035, 'square', 1200);
    else if (kind === 'weak') { tone(880, 0.08, 0.045, 'triangle', 1320); tone(1320, 0.12, 0.03, 'sine', 1760); }
    else if (kind === 'tick') tone(240, 0.04, 0.025, 'square', 180);
    else if (kind === 'alarm') { tone(190, 0.28, 0.05, 'sawtooth', 120); }
    else if (kind === 'win') { tone(392, 0.16, 0.05, 'triangle'); setTimeout(() => tone(523, 0.22, 0.045, 'triangle'), 120); setTimeout(() => tone(659, 0.35, 0.045, 'triangle'), 250); }
    else if (kind === 'lose') { tone(190, 0.3, 0.05, 'sawtooth', 110); setTimeout(() => tone(130, 0.5, 0.045, 'sine', 80), 200); }
  }

  /* -------------------------------------------------------------------------
     Wave and enemy logic
     ------------------------------------------------------------------------- */
  function resetGameState() {
    G.outcome = null; G.elapsed = 0; G.wave = 0; G.waveClock = 0; G.spawns = []; G.waveCleared = false;
    G.intermission = 0; G.nextWave = 0; G.endTimer = 0;
    G.enemies = []; G.wrecks = []; G.particles = []; G.texts = []; G.tracers = []; G.strikes = [];
    G.score = 0; G.combo = 0; G.comboTimer = 0; G.maxCombo = 0; G.integrity = 3;
    G.support = 2; G.supportCd = 0; G.supportTargets = null; G.supportTimer = 0;
    G.shell = 'AP'; G.reload = 0; G.shots = 0; G.hits = 0; G.kills = 0; G.weakHits = 0; G.breaches = 0;
    G.shake = 0; G.flash = 0; G.banner = null; G.toast = null; G.newBest = false;
    G.held.clear();
    G.reticle.x = W * 0.64; G.reticle.y = fieldH * 0.55;
  }

  function beginWave(index) {
    G.wave = index; G.waveClock = 0; G.waveCleared = false; G.intermission = 0;
    G.spawns = WAVES[index].queue.map(([t, kind, lane]) => ({ t, kind, lane, done: false }));
    G.banner = { title: '第' + ['一', '二', '三'][index] + '波 · ' + WAVES[index].name, sub: WAVES[index].sub, age: 0, life: 2.55 };
    syncUI();
  }

  function startBattle() {
    resetGameState();
    G.mode = 'playing';
    stage.dataset.state = 'playing';
    beginWave(0);
    ensureAudio();
    addToast('敌军接近 · 守住阵地线');
    try { stage.focus({ preventScroll: true }); } catch (err) { stage.focus(); }
    syncUI();
    // On phones and narrow tablets the controls + stage fit into one screen
    // once the compact in-game panel is active; bring the whole board into view.
    if (window.innerWidth <= 960) {
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          const header = document.getElementById('site-header');
          const hh = header ? header.getBoundingClientRect().height : 68;
          const r = (battleRoot || stage).getBoundingClientRect();
          const y = Math.max(0, r.top + window.scrollY - hh - 8);
          window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
        }, 40);
      });
    }
  }

  function spawnEnemy(kind, lane) {
    const type = TYPES[kind];
    const e = {
      uid: ++G.uid, kind, lane, x: SPAWN_X + (lane * 17 + (G.uid % 3) * 16),
      y: fieldH * LANES[lane], scale: LANE_SCALE[lane] * visualScale,
      hp: type.hp, maxHp: type.hp, dead: false, flash: 0, smokeTimer: 0.6 + Math.random() * 0.7,
      travelLocal: 0, seed: 0.4 + (G.uid % 7) * 0.9
    };
    G.enemies.push(e);
  }

  function updateWaves(dt) {
    if (G.endTimer > 0) {
      G.endTimer -= dt;
      if (G.endTimer <= 0) finishBattle('victory');
      return;
    }
    if (G.intermission > 0) {
      G.intermission -= dt;
      if (G.intermission <= 0) beginWave(G.nextWave);
      return;
    }
    if (G.waveCleared) return;
    G.waveClock += dt;
    for (const s of G.spawns) {
      if (!s.done && G.waveClock >= s.t) { s.done = true; spawnEnemy(s.kind, s.lane); }
    }
    const allDone = G.spawns.every((s) => s.done);
    if (allDone && G.enemies.length === 0) {
      G.waveCleared = true;
      if (G.wave < WAVES.length - 1) {
        G.intermission = 1.9; G.nextWave = G.wave + 1;
        addToast('本波肃清 · 下一波 2 秒后接近');
        G.banner = { title: '阵线肃清', sub: 'NEXT WAVE INBOUND', age: 0, life: 1.5 };
      } else {
        G.endTimer = 0.7;
      }
    }
  }

  function updateEnemies(dt) {
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (!e || e.dead) continue;
      const t = TYPES[e.kind];
      e.x -= t.speed * dt;
      e.travelLocal += (t.speed * dt) / e.scale;
      e.flash = Math.max(0, e.flash - dt);
      if (e.hp < t.hp) {
        e.smokeTimer -= dt;
        if (e.smokeTimer <= 0) { e.smokeTimer = 0.25 + Math.random() * 0.3; spawnParticlesForEnemy(e); }
      }
      if (e.x < DEFENSE_X) {
        breachEnemy(e, i);
        if (G.mode !== 'playing') return;
      }
    }
  }

  function breachEnemy(e, i) {
    const t = TYPES[e.kind];
    if (i >= 0 && G.enemies[i] === e) G.enemies.splice(i, 1);
    e.dead = true;
    G.integrity = Math.max(0, G.integrity - 1);
    G.breaches++;
    G.combo = 0; G.comboTimer = 0;
    explosion(DEFENSE_X + 35, e.y - 16 * e.scale, 1.45, 'boom');
    G.flash = Math.max(G.flash, 0.55); G.shake = Math.max(G.shake, 18);
    addText(DEFENSE_X + 135, e.y - 58 * e.scale, '阵地失守!', '#ff9a75', 27, 1.4);
    addToast('阵地被突破 · 耐久 −1');
    playSound('alarm');
    if (G.integrity <= 0) finishBattle('defeat');
  }

  function updateSupport(dt) {
    if (G.supportTimer > 0) {
      G.supportTimer -= dt;
      if (G.supportTimer <= 0) {
        const list = (G.supportTargets || []).filter((e) => e && !e.dead);
        G.supportTargets = null;
        for (const e of list) {
          if (e.dead) continue;
          const t = TYPES[e.kind];
          explosion(e.x, e.y - 25 * e.scale, e.kind === 'heavy' ? 1.25 : 0.95, 'boom');
          damageEnemy(e, 1, { source: 'support' });
        }
        // extra shell impacts for spectacle
        for (let n = 0; n < 4; n++) {
          const lx = 230 + Math.random() * 650, ly = fieldH * LANES[Math.floor(Math.random() * 3)] + (Math.random() - 0.5) * 30;
          explosion(lx, ly, 0.42, 'muted'); spawnDust(lx, ly, 4);
        }
        addToast('炮火覆盖完毕');
      }
    }
  }

  function updateEffects(dt) {
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.4);
    if (G.banner) { G.banner.age += dt; if (G.banner.age > G.banner.life) G.banner = null; }
    if (G.toast) { G.toast.life -= dt; if (G.toast.life <= 0) G.toast = null; }
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) { G.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.kind === 'spark') { p.vx *= (1 - 1.8 * dt); p.vy *= (1 - 1.2 * dt); }
      if (p.kind === 'smoke') { p.vx += 5 * dt; p.vy -= 2 * dt; }
      if (p.grow) p.r += p.grow * dt;
    }
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i]; t.life -= dt; t.y += t.vy * dt; t.vy *= (1 - 0.9 * dt);
      if (t.life <= 0) G.texts.splice(i, 1);
    }
    for (let i = G.tracers.length - 1; i >= 0; i--) {
      const t = G.tracers[i]; t.age += dt; if (t.age > t.dur + 0.18) G.tracers.splice(i, 1);
    }
    for (const w of G.wrecks) {
      w.age += dt; w.smokeTimer -= dt;
      if (w.smokeTimer <= 0) {
        w.smokeTimer = 0.2 + Math.random() * 0.24;
        spawnSmoke(w.x + (Math.random() - 0.5) * 42 * w.scale, w.y - 30 * w.scale, 11 + Math.random() * 12, 0.27, 34, 'rgba(39,41,37,');
        if (w.age < 7 && Math.random() > 0.45) spawnSpark(w.x + (Math.random() - 0.5) * 28 * w.scale, w.y - 22 * w.scale, 1, 30);
      }
    }
    while (G.wrecks.length > 12) G.wrecks.shift();
  }

  function update(dt) {
    G.clock += dt;
    if (G.mode === 'playing') {
      G.elapsed += dt;
      if (G.reload > 0) G.reload = Math.max(0, G.reload - dt);
      if (G.combo > 0) { G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0; }
      if (G.supportCd > 0) G.supportCd = Math.max(0, G.supportCd - dt);
      moveReticleByKeys(dt);
      updateWaves(dt);
      if (G.mode === 'playing') updateEnemies(dt);
      if (G.mode === 'playing') updateSupport(dt);
      if (G.mode === 'playing') updateEffects(dt);
    } else if (G.mode === 'ended') {
      updateEffects(dt);
    }
    syncUI();
  }

  /* -------------------------------------------------------------------------
     Shooting
     ------------------------------------------------------------------------- */
  function findHit(x, y) {
    let best = null;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const t = TYPES[e.kind], s = e.scale;
      const l = e.x + t.reach[0] * s, r = e.x + t.reach[1] * s;
      const top = e.y - t.reach[2] * s, bottom = e.y + t.reach[3] * s;
      const pad = 3 * visualScale;
      if (x >= l - pad && x <= r + pad && y >= top - pad && y <= bottom + pad) {
        if (!best || e.y > best.y) best = e;
      }
    }
    return best;
  }
  function isWeak(e, x, y) {
    const w = weakWorld(e);
    return (x - w.x) * (x - w.x) + (y - w.y) * (y - w.y) <= w.r * w.r;
  }

  function damageEnemy(e, amount, opts) {
    if (!e || e.dead) return;
    e.hp -= amount; e.flash = 0.16;
    if (e.hp <= 0) { killEnemy(e, opts || {}); return; }
    addText(e.x, e.y - TYPES[e.kind].reach[2] * e.scale * 0.82, opts && opts.weak ? '弱点命中' : '命中', opts && opts.weak ? '#ffd08e' : '#f1e1c4', 19, 0.7);
    playSound(opts && opts.weak ? 'weak' : 'hit');
  }

  function killEnemy(e, opts) {
    if (e.dead) return;
    e.dead = true;
    const idx = G.enemies.indexOf(e);
    if (idx >= 0) G.enemies.splice(idx, 1);
    G.kills++;
    G.combo++;
    G.comboTimer = 4.35;
    if (G.combo > G.maxCombo) G.maxCombo = G.combo;
    const mul = comboMul();
    const t = TYPES[e.kind];
    let pts = Math.round(t.score * mul / 10) * 10;
    if (opts && opts.weak) pts += Math.round(60 * mul / 10) * 10;
    G.score += pts;
    addText(e.x, e.y - t.reach[2] * e.scale, '+' + pts, '#ffe0a9', 25, 1.0);
    if (opts && opts.weak) addText(e.x, e.y - t.reach[2] * e.scale - 26, '弱点击穿', '#ffaf6b', 18, 1.1);
    explosion(e.x, e.y - 22 * e.scale, e.kind === 'heavy' ? 1.3 : e.kind === 'medium' ? 1 : 0.8, 'boom');
    G.wrecks.push({ kind: e.kind, x: e.x, y: e.y, scale: e.scale, age: 0, seed: e.seed, smokeTimer: 0.1, tilt: (Math.random() - 0.5) * 0.035 });
    syncUI();
  }

  function fire() {
    if (G.mode !== 'playing' || G.reload > 0) return;
    ensureAudio();
    const shell = G.shell;
    G.shots++;
    const x = G.reticle.x, y = G.reticle.y;
    const m = muzzlePoint();
    G.reload = shell === 'AP' ? 0.72 : 1.18;
    addTracer(m.x, m.y, x, y, shell);
    spawnSpark(m.x + 8, m.y, 6, 170);
    spawnSmoke(m.x + 20, m.y - 4, 8, 0.28, 22);
    playSound(shell === 'AP' ? 'ap' : 'he');

    if (shell === 'AP') {
      const hit = findHit(x, y);
      if (hit) {
        G.hits++;
        const weak = isWeak(hit, x, y);
        if (weak) G.weakHits++;
        spawnSpark(x, y, weak ? 16 : 8, weak ? 160 : 110);
        damageEnemy(hit, weak ? 2 : 1, { weak, source: 'AP', x, y });
      } else {
        spawnDust(x, y, 9);
      }
    } else {
      const radius = 96 * visualScale;
      const hits = [];
      for (const e of G.enemies) {
        const b = bodyPoint(e);
        if (Math.hypot(x - b.x, y - b.y) <= radius + 28 * e.scale) hits.push(e);
      }
      if (hits.length) {
        G.hits++;
        explosion(x, y, 0.72, 'muted');
        for (const e of hits) {
          const weak = isWeak(e, x, y);
          if (weak) G.weakHits++;
          damageEnemy(e, 1, { weak, source: 'HE', x, y });
        }
      } else {
        explosion(x, y, 0.38, 'muted'); spawnDust(x, y, 10);
      }
    }
    syncUI();
  }

  function setShell(shell) {
    if (shell !== 'AP' && shell !== 'HE') return;
    if (G.mode === 'ended') return;
    G.shell = shell;
    if (G.mode === 'playing') G.reload = Math.max(G.reload, 0.22);
    ensureAudio(); playSound('tick');
    syncUI(true);
  }

  function callSupport() {
    if (G.mode !== 'playing') { if (G.mode === 'ready') addToast('先按「开始阻击」进入战位'); return; }
    if (G.support <= 0) { addToast('炮火支援已用尽'); playSound('tick'); return; }
    if (G.supportCd > 0) { addToast('炮兵正在装填 · ' + Math.ceil(G.supportCd) + ' 秒'); playSound('tick'); return; }
    if (!G.enemies.length) { addToast('视野内没有可打击的目标'); return; }
    G.support--; G.supportCd = 20; G.supportTimer = 0.48;
    G.supportTargets = G.enemies.slice();
    addToast('炮火覆盖 · 请求已发出');
    ensureAudio(); playSound('alarm');
    syncUI(true);
  }

  function finishBattle(outcome) {
    if (G.mode === 'ended' || G.mode === 'ready') return;
    G.mode = 'ended'; G.outcome = outcome; G.endTimer = 0; G.intermission = 0; G.waveCleared = true;
    G.held.clear();
    let bonus = 0;
    if (outcome === 'victory') { bonus = G.integrity * 300; G.score += bonus; }
    G.newBest = G.score > G.best;
    if (G.newBest) {
      G.best = G.score;
      try { localStorage.setItem(BEST_KEY, String(G.best)); } catch (err) { /* file: origins may restrict */ }
    }
    const win = outcome === 'victory';
    const mul = comboMul();
    els.resultKicker.textContent = win ? 'MISSION COMPLETE / 阻击成功' : 'POSITION OVERRUN / 阵地失守';
    els.resultScore.textContent = fmtScore(G.score);
    if (win) {
      els.resultTitle.textContent = G.integrity === 3 ? '防线固若金汤' : (G.integrity === 2 ? '阵地仍在手中' : '惨胜，也是胜利');
      els.resultDesc.textContent = '三波攻势全部击退，阵地耐久 ' + G.integrity + ' / 3。' + (bonus ? ' 坚守奖励 +' + bonus + ' 分。' : '') + (G.newBest ? ' 刷新个人最佳。' : '');
    } else {
      els.resultTitle.textContent = '阵地被突破了';
      els.resultDesc.textContent = '装甲纵队越过阵地线。已击毁 ' + G.kills + ' 型目标，最高连击 ×' + Math.max(1, G.maxCombo) + '。' + (G.newBest ? ' 刷新个人最佳。' : ' 重整火控，再来一次。');
    }
    const acc = G.shots ? Math.round(G.hits / G.shots * 100) : 0;
    els.resultGrid.innerHTML =
      '<div><span>击毁 / KILLS</span><b>' + G.kills + '<small>/ ' + TOTAL_TARGETS + '</small></b></div>' +
      '<div><span>最高连击 / MAX COMBO</span><b>×' + Math.max(1, G.maxCombo) + '</b></div>' +
      '<div><span>命中率 / ACCURACY</span><b>' + acc + '<small>%</small></b></div>' +
      '<div><span>弱点命中 / WEAK HITS</span><b>' + G.weakHits + '</b></div>';
    stage.dataset.state = 'ended';
    G.flash = Math.max(G.flash, win ? 0.18 : 0.4);
    playSound(win ? 'win' : 'lose');
    syncUI(true);
  }

  /* -------------------------------------------------------------------------
     Drawing
     ------------------------------------------------------------------------- */
  function drawBackdropMotesAndFlag(c, t) {
    // drifting motes
    for (const m of motes) {
      const x = (m.x + Math.sin(t * m.sp + m.phase) * m.drift + t * 5) % W;
      const y = m.y + Math.sin(t * m.sp * 0.7 + m.phase) * 12;
      c.fillStyle = 'rgba(247,221,170,' + (m.a * (0.6 + 0.4 * Math.sin(t * 0.6 + m.phase))) + ')';
      c.beginPath(); c.arc(x < 0 ? x + W : x, y, m.r, 0, TAU); c.fill();
    }
  }

  function drawFlag(c, t) {
    const px = 32, top = fieldH * 0.17, base = fieldH * 0.35;
    c.save();
    c.strokeStyle = 'rgba(205,188,152,.55)'; c.lineWidth = 1.25; c.beginPath(); c.moveTo(px, base); c.lineTo(px + 2, top); c.stroke();
    const wav = Math.sin(t * 2.1) * 2.6;
    c.beginPath(); c.moveTo(px + 2, top);
    for (let i = 1; i <= 9; i++) {
      const x = px + 2 + i * 4.6, y = top + Math.sin(i * 0.62 + t * 2.4) * (1.3 + i * 0.15) * 0.8 + wav * 0.25;
      c.lineTo(x, y);
    }
    for (let i = 9; i >= 0; i--) {
      const x = px + 2 + i * 4.6, y = top + 12 + Math.sin(i * 0.62 + t * 2.4 + 0.5) * (1 + i * 0.1) * 0.8;
      c.lineTo(x, y);
    }
    c.closePath(); c.fillStyle = 'rgba(198,68,47,.9)'; c.fill();
    c.strokeStyle = 'rgba(248,215,175,.35)'; c.lineWidth = 0.7; c.stroke();
    c.restore();
  }

  function drawWreck(c, w, t) {
    const s = w.scale;
    c.save();
    c.globalAlpha = 0.92;
    c.translate(w.x, w.y);
    c.rotate(w.tilt);
    c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.34)'; c.beginPath(); c.ellipse(0, 3, w.kind === 'heavy' ? 82 : w.kind === 'light' ? 46 : 60, 7, 0, 0, TAU); c.fill();
    const fake = { kind: w.kind, scale: 1, seed: w.seed, flash: 0, hp: 1, y: 0, x: 0 };
    drawVehicle(c, w.kind, fake, t, true);
    c.restore();
    // embers / low glow
    c.save(); c.globalCompositeOperation = 'lighter';
    const glow = 0.5 + 0.5 * Math.sin(t * 5 + w.seed);
    c.fillStyle = 'rgba(240,105,45,' + (0.10 + glow * 0.07) * Math.max(0, 1 - w.age / 11) + ')';
    c.beginPath(); c.ellipse(w.x - 8 * s, w.y - 20 * s, 28 * s, 13 * s, 0, 0, TAU); c.fill();
    c.restore();
  }

  function drawParticles(c) {
    for (const p of G.particles) {
      const a = clamp(p.life / p.max, 0, 1) * (p.alpha === undefined ? 1 : p.alpha);
      if (p.kind === 'smoke' || p.kind === 'dust') {
        c.fillStyle = p.color + (a * (p.kind === 'smoke' ? 0.6 : 0.65)) + ')';
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
      } else {
        c.globalAlpha = a; c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, Math.max(0.4, p.r * (p.kind === 'spark' ? a : 1)), 0, TAU); c.fill(); c.globalAlpha = 1;
      }
    }
  }

  function drawTracers(c) {
    for (const t of G.tracers) {
      const k = clamp(t.age / t.dur, 0, 1.3);
      const remain = 1 - k;
      if (remain < 0) continue;
      c.save();
      c.strokeStyle = t.color; c.globalAlpha = Math.min(1, 1.8 * remain + 0.15); c.lineWidth = t.w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(lerp(t.x1, t.x2, Math.max(0, k - 0.38)), lerp(t.y1, t.y2, Math.max(0, k - 0.38))); c.lineTo(lerp(t.x1, t.x2, Math.min(1, k)), lerp(t.y1, t.y2, Math.min(1, k))); c.stroke();
      c.globalAlpha = remain * 0.4; c.lineWidth = t.w * 3; c.stroke();
      c.restore();
    }
  }

  function drawTexts(c) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const t of G.texts) {
      const k = t.life / t.max;
      c.globalAlpha = Math.min(1, k * 1.8);
      c.font = '600 ' + t.size + 'px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      c.lineWidth = 4; c.strokeStyle = 'rgba(6,12,8,.72)'; c.strokeText(t.text, t.x, t.y);
      c.fillStyle = t.color; c.fillText(t.text, t.x, t.y);
    }
    c.restore();
  }

  function drawBanner(c, H) {
    if (!G.banner) return;
    const b = G.banner; const age = b.age, life = b.life;
    const k = age < 0.3 ? age / 0.3 : (age > life - 0.45 ? Math.max(0, (life - age) / 0.45) : 1);
    c.save(); c.globalAlpha = k; c.textAlign = 'center';
    const y = H * 0.28;
    c.fillStyle = 'rgba(6,12,8,.36)'; c.fillRect(0, y - 46, W, 98);
    c.strokeStyle = 'rgba(227,201,150,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(W * 0.37, y - 46); c.lineTo(W * 0.63, y - 46); c.moveTo(W * 0.37, y + 52); c.lineTo(W * 0.63, y + 52); c.stroke();
    c.font = '600 42px "Noto Serif SC", "SimSun", serif'; c.fillStyle = '#f4ead6'; c.fillText(b.title, W / 2, y - 4);
    c.font = '500 17px "Barlow Condensed", "Microsoft YaHei", sans-serif'; c.fillStyle = 'rgba(235,214,178,.7)'; c.letterSpacing = '2px';
    c.fillText(b.sub, W / 2, y + 32);
    c.restore();
  }

  function drawToast(c, H) {
    if (!G.toast) return;
    const t = G.toast; const a = Math.min(1, t.life * 2.2) * Math.min(1, (t.max - t.life) * 5 + 0.2);
    c.save(); c.globalAlpha = a; c.textAlign = 'center';
    c.font = '600 19px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const w = Math.min(W - 160, Math.max(220, t.text.length * 19 + 56));
    c.fillStyle = 'rgba(9,17,12,.76)'; rr(c, W / 2 - w / 2, H * 0.095, w, 34, 3, 'rgba(9,17,12,.72)', 'rgba(221,190,136,.28)', 0.8);
    c.fillStyle = '#f0dfbf'; c.fillText(t.text, W / 2, H * 0.095 + 22);
    c.restore();
  }

  function drawReticle(c, t) {
    const hit = (G.mode === 'playing' || G.mode === 'paused') ? findHit(G.reticle.x, G.reticle.y) : null;
    const weak = hit ? isWeak(hit, G.reticle.x, G.reticle.y) : false;
    const col = hit ? (weak ? '#ffc27b' : '#ef8665') : '#f1e4c9';
    c.save();
    c.translate(G.reticle.x, G.reticle.y);
    c.strokeStyle = col; c.lineWidth = 1.15; c.globalAlpha = 0.72;
    c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.stroke();
    c.globalAlpha = 0.25; c.beginPath(); c.arc(0, 0, 41, 0, TAU); c.stroke();
    c.globalAlpha = 0.88; c.lineWidth = 1.4;
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      c.beginPath(); c.moveTo(a * 49, b * 49); c.lineTo(a * 34, b * 34); c.stroke();
    }
    c.fillStyle = col; c.beginPath(); c.arc(0, 0, 2, 0, TAU); c.fill();
    if (G.mode === 'playing' && G.reload > 0) {
      const p = G.reload / (G.shell === 'AP' ? 0.72 : 1.18);
      c.strokeStyle = '#f0ba7e'; c.globalAlpha = 0.9; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, 33, -Math.PI / 2, -Math.PI / 2 + (1 - clamp(p, 0, 1)) * TAU); c.stroke();
    }
    if (hit) {
      const s = hit.scale;
      const top = hit.y - TYPES[hit.kind].reach[2] * s - 9;
      const bottom = hit.y + 3;
      c.globalAlpha = 0.68; c.strokeStyle = col; c.lineWidth = 1.25; c.setLineDash([4, 5]);
      c.strokeRect(hit.x - TYPES[hit.kind].reach[1] * s * 0.8, top, (TYPES[hit.kind].reach[1] - TYPES[hit.kind].reach[0]) * s * 0.8, bottom - top);
      c.setLineDash([]);
      c.globalAlpha = 0.95; c.font = '600 15px "Noto Sans SC", "Microsoft YaHei", sans-serif'; c.textAlign = 'center';
      c.fillStyle = col; c.fillText((weak ? '弱点 · ' : '') + TYPES[hit.kind].name, hit.x, top - 12);
    }
    c.restore();
  }

  function draw() {
    const H = fieldH;
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (bgCanvas) ctx.drawImage(bgCanvas, 0, 0, W, H);

    drawBackdropMotesAndFlag(ctx, G.clock);
    drawFlag(ctx, G.clock);

    ctx.save();
    if (G.shake > 0.1 && !reduced) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);

    for (const w of G.wrecks) drawWreck(ctx, w, G.clock);
    const ordered = G.enemies.slice().sort((a, b) => a.y - b.y);
    for (const e of ordered) drawEnemy(ctx, e, G.clock);

    // sight line / defence line
    ctx.save();
    ctx.strokeStyle = 'rgba(240,220,184,.22)'; ctx.lineWidth = 1; ctx.setLineDash([4, 12]);
    const lineTop = H * (HORIZON + 0.155);
    ctx.beginPath(); ctx.moveTo(DEFENSE_X, lineTop + 14); ctx.lineTo(DEFENSE_X, H - 8); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(227,204,166,.36)'; ctx.font = '500 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('DEFENCE LINE', DEFENSE_X, lineTop);
    ctx.restore();

    drawTracers(ctx);
    drawParticles(ctx);
    drawTexts(ctx);
    ctx.restore();

    drawBanner(ctx, H);
    drawToast(ctx, H);
    if (G.mode !== 'ended') drawReticle(ctx, G.clock);
    if (G.flash > 0.01) {
      ctx.fillStyle = 'rgba(255,226,190,' + (G.flash * 0.3) + ')'; ctx.fillRect(0, 0, W, H);
    }
  }

  /* -------------------------------------------------------------------------
     UI
     ------------------------------------------------------------------------- */
  function put(key, value, setter) {
    if (uiCache[key] === value) return;
    uiCache[key] = value; setter(value);
  }
  function syncUI(force) {
    if (force) { for (const k in uiCache) delete uiCache[k]; }
    const playing = G.mode === 'playing';
    const mul = comboMul();
    if (els.waveVal) put('wave', pad2(Math.min(G.wave + 1, WAVES.length)), (v) => { els.waveVal.textContent = v; });
    if (els.scoreVal) put('score', String(Math.round(G.score)).padStart(4, '0'), (v) => { els.scoreVal.textContent = v; });
    if (els.comboVal) put('combo', '×' + mul.toFixed(1), (v) => { els.comboVal.textContent = v; });
    if (els.integrityVal) put('integrity', '◆'.repeat(G.integrity) + '◇'.repeat(3 - G.integrity), (v) => { els.integrityVal.textContent = v; els.integrityVal.setAttribute('aria-label', '阵地耐久 ' + G.integrity + ' / 3'); });
    if (els.shellAP) put('ap', G.shell === 'AP', (v) => { els.shellAP.classList.toggle('is-active', v); els.shellAP.setAttribute('aria-pressed', v ? 'true' : 'false'); });
    if (els.shellHE) put('he', G.shell === 'HE', (v) => { els.shellHE.classList.toggle('is-active', v); els.shellHE.setAttribute('aria-pressed', v ? 'true' : 'false'); });
    if (els.supportPips) put('support', G.support, (v) => { Array.from(els.supportPips.children).forEach((el, i) => el.classList.toggle('is-spent', i >= v)); });
    if (els.supportNote) put('supportNote', G.support <= 0 ? '火力已用尽' : (G.supportCd > 0 ? '装填中 ' + Math.ceil(G.supportCd) + 's' : '炮火准备'), (v) => { els.supportNote.textContent = v; });
    if (els.supportBtn) put('supportReady', G.support > 0 && G.supportCd <= 0 && G.mode === 'playing', (v) => { els.supportBtn.classList.toggle('is-ready', v); els.supportBtn.setAttribute('aria-disabled', v ? 'false' : 'true'); });
    if (els.bestVal) put('best', G.best ? fmtScore(G.best) : '—', (v) => { els.bestVal.textContent = v; });
    if (els.hudShell) put('hudShell', (G.shell === 'AP' ? 'APFSDS' : 'HE') + (G.reload > 0 ? ' · RELOADING' : ' · READY'), (v) => { els.hudShell.textContent = v; });
    if (els.hudTargets) {
      const pending = G.spawns.reduce((n, s) => n + (s.done ? 0 : 1), 0);
      const value = 'TARGETS ' + pad2(G.enemies.length + pending) + ' · WAVE ' + pad2(Math.min(G.wave + 1, WAVES.length));
      put('hudTargets', value, (v) => { els.hudTargets.textContent = v; });
    }
    if (els.rangeTip) {
      let tip;
      if (G.mode === 'ready') tip = '点击战场任意位置或按 Enter 开始';
      else if (G.mode === 'playing') tip = '方向键瞄准 · Space 开火 · 1 / 2 换弹 · Q 炮火';
      else if (G.mode === 'paused') tip = '已暂停 · 按 P 或点击画面继续';
      else tip = '点击「再战一轮」或按 Enter 重新开始';
      put('tip', tip, (v) => { els.rangeTip.textContent = v; });
    }
    if (els.rangeStart) {
      let label = '开始阻击', dis = false;
      if (G.mode === 'playing') { label = '战斗进行中'; dis = true; }
      else if (G.mode === 'paused') label = '继续战斗';
      else if (G.mode === 'ended') label = '再战一轮';
      put('start', label + '|' + dis, () => {
        const span = els.rangeStart.querySelector('span');
        if (span) span.textContent = label;
        els.rangeStart.disabled = dis;
      });
    }
    put('state', G.mode, (v) => {
      stage.dataset.state = v;
      if (battleRoot) battleRoot.dataset.state = v;
      stage.classList.toggle('is-playing', v === 'playing');
    });
  }

  /* -------------------------------------------------------------------------
     Input
     ------------------------------------------------------------------------- */
  function pointerToField(e) {
    const r = canvas.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width * W, 18, W - 18), y: clamp((e.clientY - r.top) / r.height * fieldH, 25, fieldH - 12) };
  }
  function setPaused(paused) {
    if (paused && G.mode === 'playing') {
      G.mode = 'paused'; stage.dataset.state = 'paused'; G.held.clear(); syncUI();
    } else if (!paused && G.mode === 'paused') {
      G.mode = 'playing'; stage.dataset.state = 'playing'; lastTime = 0;
      try { stage.focus({ preventScroll: true }); } catch (err) { stage.focus(); }
      syncUI();
    }
  }
  function moveReticleByKeys(dt) {
    const k = G.held;
    const speed = 620 * Math.max(1, visualScale * 0.85);
    let dx = 0, dy = 0;
    if (k.has('ArrowLeft') || k.has('a') || k.has('A')) dx -= 1;
    if (k.has('ArrowRight') || k.has('d') || k.has('D')) dx += 1;
    if (k.has('ArrowUp') || k.has('w') || k.has('W')) dy -= 1;
    if (k.has('ArrowDown') || k.has('s') || k.has('S')) dy += 1;
    if (dx || dy) {
      const n = Math.hypot(dx, dy) || 1;
      G.reticle.x = clamp(G.reticle.x + dx / n * speed * dt, 16, W - 16);
      G.reticle.y = clamp(G.reticle.y + dy / n * speed * dt, 24, fieldH - 12);
    }
  }

  function toggleSound() {
    muted = !muted;
    if (!muted) ensureAudio();
    if (els.soundToggle) { els.soundToggle.textContent = muted ? '音效：关' : '音效：开'; els.soundToggle.setAttribute('aria-pressed', muted ? 'false' : 'true'); }
  }

  function bindUI() {
    stage.addEventListener('pointermove', (e) => {
      if (G.mode === 'ended') return;
      if (e.pointerType === 'touch' && e.buttons === 0) return;
      const p = pointerToField(e); G.reticle.x = p.x; G.reticle.y = p.y;
    });
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (G.mode === 'ended') return;
      e.preventDefault();
      if (e.target.closest && e.target.closest('button')) return;
      if (G.mode === 'ready') { startBattle(); return; }
      if (G.mode === 'paused') { setPaused(false); return; }
      const p = pointerToField(e); G.reticle.x = p.x; G.reticle.y = p.y;
      if (document.activeElement !== stage) { try { stage.focus({ preventScroll: true }); } catch (err) { stage.focus(); } }
      fire();
    });
    stage.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key;
      if (G.mode === 'ready' || G.mode === 'ended') {
        if (key === 'Enter') { e.preventDefault(); startBattle(); }
        return;
      }
      if (G.mode === 'paused') { if (key === 'p' || key === 'P' || key === 'Escape' || key === 'Enter') { e.preventDefault(); setPaused(false); } return; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S'].indexOf(key) !== -1) {
        e.preventDefault(); G.held.add(key); return;
      }
      if (key === ' ' || key === 'Spacebar') { e.preventDefault(); fire(); return; }
      if (key === '1') { e.preventDefault(); setShell('AP'); return; }
      if (key === '2') { e.preventDefault(); setShell('HE'); return; }
      if (key === 'q' || key === 'Q') { e.preventDefault(); callSupport(); return; }
      if (key === 'p' || key === 'P' || key === 'Escape') { e.preventDefault(); setPaused(true); return; }
    });
    window.addEventListener('keyup', (e) => { G.held.delete(e.key); });
    window.addEventListener('blur', () => { G.held.clear(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'playing') setPaused(true); });

    if (els.rangeStart) els.rangeStart.addEventListener('click', () => {
      ensureAudio();
      if (G.mode === 'ready' || G.mode === 'ended') startBattle();
      else if (G.mode === 'paused') setPaused(false);
    });
    if (els.rangeAgain) els.rangeAgain.addEventListener('click', () => { ensureAudio(); startBattle(); });
    if (els.shellAP) els.shellAP.addEventListener('click', () => { setShell('AP'); if (G.mode === 'playing') stage.focus({ preventScroll: true }); });
    if (els.shellHE) els.shellHE.addEventListener('click', () => { setShell('HE'); if (G.mode === 'playing') stage.focus({ preventScroll: true }); });
    if (els.supportBtn) els.supportBtn.addEventListener('click', () => { callSupport(); if (G.mode === 'playing') stage.focus({ preventScroll: true }); });
    if (els.soundToggle) els.soundToggle.addEventListener('click', toggleSound);
  }

  function tick(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    draw();
    window.requestAnimationFrame(tick);
  }

  function init() {
    // load the best score; storage can be blocked on file:// in some browsers
    try { const v = parseInt(localStorage.getItem(BEST_KEY) || '0', 10); G.best = isNaN(v) || v < 0 ? 0 : v; } catch (err) { G.best = 0; }
    if (els.bestVal) els.bestVal.textContent = G.best ? fmtScore(G.best) : '—';
    stage.dataset.state = 'ready';
    battleRoot = stage.closest('.battle');
    if (battleRoot) battleRoot.dataset.state = 'ready';
    resizeCanvas();
    bindUI();
    syncUI(true);
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => resizeCanvas());
      try { ro.observe(stage); } catch (err) { /* noop */ }
    }
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => window.setTimeout(resizeCanvas, 160));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { resizeCanvas(); }).catch(() => {});
    window.requestAnimationFrame(tick);

    const snapshot = () => ({
      mode: G.mode, outcome: G.outcome, wave: G.wave + 1, waveName: (WAVES[G.wave] || WAVES[0]).name,
      waveClock: G.waveClock, intermission: G.intermission, score: G.score, combo: G.combo, comboMultiplier: comboMul(),
      maxCombo: G.maxCombo, integrity: G.integrity, support: G.support, supportCooldown: G.supportCd, shell: G.shell,
      reload: G.reload, shots: G.shots, hits: G.hits, kills: G.kills, weakHits: G.weakHits, breaches: G.breaches,
      best: G.best, newBest: G.newBest,
      field: { width: W, height: fieldH, cssWidth: cssW, cssHeight: cssH, visualScale: visualScale },
      reticle: { x: G.reticle.x, y: G.reticle.y },
      enemies: G.enemies.map((e) => ({ id: e.uid, kind: e.kind, name: TYPES[e.kind].name, lane: e.lane, x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp, scale: e.scale, weak: weakWorld(e), reach: TYPES[e.kind].reach, body: bodyPoint(e) })),
      pendingSpawns: G.spawns.filter((s) => !s.done).map((s) => ({ kind: s.kind, lane: s.lane, at: s.t })),
      totalTargets: TOTAL_TARGETS
    });
    window.__tieliuBattle = { snapshot };
    window.__tieliuGunnery = window.__tieliuBattle; // old handle kept for compatibility
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
