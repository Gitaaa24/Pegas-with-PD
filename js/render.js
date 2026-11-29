const CW = 360, CH = 500, TOP = 64, EQ = [198, 348], PX = 38, BH = 46, BW = 108, CX = 192;
const SUBS = ['₁', '₂'];
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const IS_MOBILE = window.matchMedia && matchMedia('(pointer: coarse)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

const isAurora = () => document.documentElement.dataset.theme === 'aurora';
function pal() {
  return isAurora()
    ? {
        m1: '#fb7185',
        m2: '#38bdf8',
        grn: '#34d399',
        ind: '#c084fc',
        ink: '#f1f5f9',
        mut: '#94a3b8',
        grid: 'rgba(148, 163, 184, 0.14)',
        zero: 'rgba(148, 163, 184, 0.38)',
        ceilBg: 'rgba(30, 41, 59, 0.9)',
        ceilLine: '#38bdf8'
      }
    : {
        m1: '#ff2d55',
        m2: '#007aff',
        grn: '#28a745',
        ind: '#5856d6',
        ink: '#1d1d1f',
        mut: '#6e6e73',
        grid: '#ececf0',
        zero: '#c7c7cc',
        ceilBg: '#e5e5ea',
        ceilLine: '#8e8e93'
      };
}

/* ---- Efek sentuh ---- */
const FX = [];
function fxRing(x, y, c, max = 72) {
  if (!REDUCED) FX.push({ k: 'r', x, y, c, r: 10, max, l: 1 });
}
function fxBurst(x, y, c, n = 10) {
  if (REDUCED) return;
  for (let i = 0; i < n; i++) {
    const a = (6.283 * i) / n + Math.random() * 0.3;
    const s = 35 + Math.random() * 75;
    FX.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, l: 1, z: 2 + Math.random() * 1.5 });
  }
}
function stepFX(dt) {
  for (const f of FX) {
    if (f.k === 'r') {
      f.r += (f.max - f.r) * Math.min(1, dt * 7.5) + dt * 18;
      f.l -= dt * 1.9;
    } else {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= 0.91;
      f.vy *= 0.91;
      f.l -= dt * 1.8;
    }
  }
  for (let i = FX.length - 1; i >= 0; i--) {
    if (FX[i].l <= 0) FX.splice(i, 1);
  }
}
function drawFX(g) {
  for (const f of FX) {
    g.globalAlpha = Math.max(0, f.l * 0.6);
    if (f.k === 'r') {
      g.strokeStyle = f.c;
      g.lineWidth = 2 * f.l + 0.5;
      g.beginPath();
      g.arc(f.x, f.y, f.r, 0, 6.283);
      g.stroke();
    } else {
      g.fillStyle = f.c;
      g.beginPath();
      g.arc(f.x, f.y, f.z * f.l + 0.4, 0, 6.283);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}
function massXY(i) {
  const c = currentState();
  return [CX, EQ[i] + PX * c[i]];
}

let cachedCvW = 0;
let cachedGrW = 0;
function updateCanvasMetrics() {
  const cv = $('cv');
  if (cv && cv.parentElement) {
    cachedCvW = Math.min(cv.parentElement.clientWidth - 8, 424);
  }
  const gr = $('gr');
  if (gr) {
    cachedGrW = gr.clientWidth || 600;
  }
}

function fitCanvas(cv, w, h) {
  const d = Math.min(window.devicePixelRatio || 1, 2);
  const pw = Math.round(w * d);
  const ph = Math.round(h * d);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  }
  return d;
}

function spring(g, x, y1, y2, color) {
  const L = y2 - y1;
  const lead = Math.min(12, Math.abs(L) / 4);
  const n = 10;
  const amp = 12;
  g.save();
  g.strokeStyle = color;
  if (!IS_MOBILE) {
    if (isAurora()) {
      g.shadowColor = color;
      g.shadowBlur = 9;
    } else {
      g.shadowColor = 'rgba(0,0,0,0.08)';
      g.shadowBlur = 4;
      g.shadowOffsetY = 2;
    }
  }
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y1);
  g.lineTo(x, y1 + lead);
  for (let j = 1; j < 2 * n; j++) {
    g.lineTo(x + (j % 2 ? amp : -amp), y1 + lead + ((L - 2 * lead) * j) / (2 * n));
  }
  g.lineTo(x, y2 - lead);
  g.lineTo(x, y2);
  g.stroke();
  g.restore();
}

const strain = (L, rest) => {
  const ratio = Math.min(1, Math.abs(L - rest) / rest / 0.55);
  if (isAurora()) {
    const hue = 172 + 148 * ratio;
    return `hsl(${hue}, 90%, 62%)`;
  }
  const hue = 211 - 183 * ratio;
  return `hsl(${hue}, 92%, 48%)`;
};

function arrow(g, x, y1, y2, c) {
  if (Math.abs(y2 - y1) < 3) return;
  const s = Math.sign(y2 - y1);
  g.strokeStyle = g.fillStyle = c;
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x, y1);
  g.lineTo(x, y2 - 5 * s);
  g.stroke();
  g.beginPath();
  g.moveTo(x, y2);
  g.lineTo(x - 4.5, y2 - 7.5 * s);
  g.lineTo(x + 4.5, y2 - 7.5 * s);
  g.closePath();
  g.fill();
}

function currentState() {
  if (ST.drag) return [ST.drag.u[0], ST.drag.u[1], 0, 0];
  const r = evalSol(ST.sol, ST.tA, ST.mask);
  return [r.u1, r.u2, r.v1, r.v2];
}

const _domCache = {};
function setTextCached(id, val) {
  if (_domCache[id] === val) return;
  _domCache[id] = val;
  const el = $(id);
  if (el) el.textContent = val;
}

function setSpringBadge(id, dl) {
  const el = $(id);
  if (!el) return;
  let txt = 'Netral';
  let cls = 'st-pill';
  if (dl > 0.005) {
    txt = 'Meregang';
    cls = 'st-pill stretch';
  } else if (dl < -0.005) {
    txt = 'Tertekan';
    cls = 'st-pill compress';
  }
  const key = cls + '|' + txt;
  if (_domCache[id] === key) return;
  _domCache[id] = key;
  el.textContent = txt;
  el.className = cls;
}

function renderStaticSceneBg(w, h, d) {
  if (!ST.sceneBgCache) ST.sceneBgCache = document.createElement('canvas');
  ST.sceneBgCache.width = Math.round(w * d);
  ST.sceneBgCache.height = Math.round(h * d);
  ST.sceneBgMeta = { w, h, d, theme: document.documentElement.dataset.theme };

  const g = ST.sceneBgCache.getContext('2d');
  const s = w / CW;
  const P = pal();

  g.setTransform(s * d, 0, 0, s * d, 0, 0);
  g.clearRect(0, 0, CW, CH);

  g.fillStyle = P.ceilBg;
  g.beginPath();
  g.roundRect(CX - 94, TOP - 16, 188, 16, [6, 6, 0, 0]);
  g.fill();

  g.strokeStyle = P.ceilLine;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(CX - 94, TOP);
  g.lineTo(CX + 94, TOP);
  g.stroke();

  g.strokeStyle = P.zero;
  g.lineWidth = 1.2;
  g.beginPath();
  for (let x = CX - 86; x < CX + 90; x += 14) {
    g.moveTo(x + 8, TOP - 15);
    g.lineTo(x, TOP - 25);
  }
  g.stroke();

  g.fillStyle = P.mut;
  g.font = '600 9.5px -apple-system,BlinkMacSystemFont,sans-serif';
  g.textAlign = 'right';
  g.fillText('PENOPANG', CW - 14, TOP - 6);

  g.setLineDash([5, 5]);
  g.strokeStyle = P.zero;
  g.lineWidth = 1.1;
  g.beginPath();
  EQ.forEach(e => {
    g.moveTo(20, e);
    g.lineTo(CW - 20, e);
  });
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = P.mut;
  g.font = '500 10px -apple-system,BlinkMacSystemFont,sans-serif';
  g.textAlign = 'left';
  EQ.forEach((e, i) => g.fillText('setimbang u' + SUBS[i] + ' = 0', 22, e - 6));

  arrow(g, 18, TOP + 6, TOP + 52, P.mut);
  g.fillStyle = P.mut;
  g.font = '600 11px "SF Mono",ui-monospace,monospace';
  g.textAlign = 'left';
  g.fillText('+u', 26, TOP + 36);
}

function getMassGradients(g) {
  const theme = document.documentElement.dataset.theme;
  if (ST.gradCache && ST.gradCache.theme === theme) return ST.gradCache.grads;

  const g0 = g.createLinearGradient(0, -BH / 2, 0, BH / 2);
  const g1 = g.createLinearGradient(0, -BH / 2, 0, BH / 2);
  if (theme === 'aurora') {
    g0.addColorStop(0, '#fb7185');
    g0.addColorStop(1, '#c026d3');
    g1.addColorStop(0, '#38bdf8');
    g1.addColorStop(1, '#4f46e5');
  } else {
    g0.addColorStop(0, '#ff3b64');
    g0.addColorStop(1, '#e01e48');
    g1.addColorStop(0, '#0a84ff');
    g1.addColorStop(1, '#0066cc');
  }
  ST.gradCache = { theme, grads: [g0, g1] };
  return ST.gradCache.grads;
}

function drawScene() {
  const cv = $('cv');
  if (!cachedCvW) updateCanvasMetrics();
  const w = cachedCvW || 360;
  const h = (w * CH) / CW;
  const d = fitCanvas(cv, w, h);
  const s = w / CW;
  const g = cv.getContext('2d');
  const P = pal();
  const COL = [P.m1, P.m2];

  if (
    !ST.sceneBgCache ||
    !ST.sceneBgMeta ||
    ST.sceneBgMeta.w !== w ||
    ST.sceneBgMeta.d !== d ||
    ST.sceneBgMeta.theme !== document.documentElement.dataset.theme
  ) {
    renderStaticSceneBg(w, h, d);
  }

  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  g.drawImage(ST.sceneBgCache, 0, 0, w, h);

  g.setTransform(s * d, 0, 0, s * d, 0, 0);

  const [u1, u2, v1, v2] = currentState();
  const dl1 = u1;
  const dl2 = u2 - u1;
  const U = [u1, u2];
  const V = [v1, v2];
  const y = [EQ[0] + PX * u1, EQ[1] + PX * u2];
  const now = performance.now() / 1000;

  if (ST.trailOn && !REDUCED) {
    if (ST.playing && !ST.drag) {
      ST.acc += ST.dt;
      if (ST.acc > 0.05) {
        ST.acc = 0;
        ST.trail.push([y[0], y[1]]);
        if (ST.trail.length > 10) ST.trail.shift();
      }
    }
    ST.trail.forEach((p, k) => {
      const al = ((k + 1) / ST.trail.length) * (isAurora() ? 0.24 : 0.16);
      g.lineWidth = 1.5;
      for (let i = 0; i < 2; i++) {
        g.strokeStyle = COL[i];
        g.globalAlpha = al;
        g.beginPath();
        g.roundRect(CX - BW / 2, p[i] - BH / 2, BW, BH, 12);
        g.stroke();
      }
    });
    g.globalAlpha = 1;
  }

  const L1 = y[0] - BH / 2 - TOP;
  const R1 = EQ[0] - BH / 2 - TOP;
  const L2 = y[1] - y[0] - BH;
  const R2 = EQ[1] - EQ[0] - BH;
  spring(g, CX, TOP, y[0] - BH / 2, strain(L1, R1));
  spring(g, CX, y[0] + BH / 2, y[1] - BH / 2, strain(L2, R2));

  const mid1 = (TOP + y[0] - BH / 2) / 2;
  const mid2 = (y[0] + y[1]) / 2;
  g.textAlign = 'right';
  g.fillStyle = P.ink;
  g.font = '600 11px "SF Mono",ui-monospace,monospace';
  g.fillText('k₁=' + ST.P.k1, CX - 18, mid1 - 1);
  g.fillText('k₂=' + ST.P.k2, CX - 18, mid2 - 1);

  g.fillStyle = P.mut;
  g.font = '500 10px "SF Mono",ui-monospace,monospace';
  const fmtSigned = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);
  g.fillText('ΔL₁=' + fmtSigned(dl1), CX - 18, mid1 + 12);
  g.fillText('ΔL₂=' + fmtSigned(dl2), CX - 18, mid2 + 12);

  const grads = getMassGradients(g);
  for (let i = 0; i < 2; i++) {
    const act = ST.drag && ST.drag.i === i;
    const targetScale = act ? 1.055 : 1 + ST.pulse[i] * 0.03;
    ST.massScale[i] += (targetScale - ST.massScale[i]) * Math.min(1, ST.dt * 18);
    const sc = ST.massScale[i];

    g.save();
    g.translate(CX, y[i]);
    g.scale(sc, sc);

    if (!IS_MOBILE) {
      if (isAurora()) {
        g.shadowColor = i === 0 ? 'rgba(244, 63, 94, 0.42)' : 'rgba(56, 189, 248, 0.42)';
        g.shadowBlur = act ? 24 : 15;
      } else {
        g.shadowColor = act ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.13)';
        g.shadowBlur = act ? 20 : 12;
        g.shadowOffsetY = act ? 8 : 4;
      }
    }

    g.fillStyle = grads[i];
    g.beginPath();
    g.roundRect(-BW / 2, -BH / 2, BW, BH, 12);
    g.fill();

    g.shadowColor = 'transparent';
    g.strokeStyle = isAurora() ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(-BW / 2 + 0.5, -BH / 2 + 0.5, BW - 1, BH - 1, 11.5);
    g.stroke();

    g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(-BW / 2 + 12, k * 4.5);
      g.lineTo(-BW / 2 + 22, k * 4.5);
      g.stroke();
    }

    g.fillStyle = '#ffffff';
    g.font = '700 14px -apple-system,BlinkMacSystemFont,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('m' + SUBS[i] + ' = ' + ST.P['m' + (i + 1)], 8, 0.5);
    g.restore();

    arrow(g, CX + BW / 2 + 20, EQ[i], y[i], COL[i]);
    g.fillStyle = COL[i];
    g.font = '600 11px "SF Mono",ui-monospace,monospace';
    g.textAlign = 'left';
    g.fillText(
      'u' + SUBS[i] + '=' + U[i].toFixed(2),
      CX + BW / 2 + 28,
      (EQ[i] + y[i]) / 2 + (Math.abs(y[i] - EQ[i]) < 14 ? -10 : 4)
    );

    if ($('vv').checked && !ST.drag) {
      arrow(g, CX - BW / 2 - 20, y[i], y[i] + clamp(V[i] * 14, -60, 60), P.grn);
    }
    ST.pulse[i] = Math.max(0, ST.pulse[i] - ST.dt * 2.6);
  }

  if (!ST.touched && !REDUCED) {
    const b = Math.sin(now * 3.5) * 3.5;
    g.fillStyle = P.m2;
    g.font = '600 11px -apple-system,BlinkMacSystemFont,sans-serif';
    g.textAlign = 'center';
    g.fillText('▲', CX, y[1] - BH / 2 - 8 + b);
    g.fillText('▼', CX, y[1] + BH / 2 + 17 - b);
    g.fillText('Tarik massa', CX, y[1] + BH / 2 + 31);
  }

  drawFX(g);

  g.fillStyle = P.ink;
  g.font = '600 12.5px "SF Mono",ui-monospace,monospace';
  g.textAlign = 'right';
  g.fillText('t = ' + (ST.drag ? 0 : ST.tA).toFixed(2) + ' s', CW - 14, 22);

  if (ST.mask[0] !== ST.mask[1]) {
    const i = ST.mask[0] ? 0 : 1;
    g.fillStyle = P.ind;
    g.font = '600 11.5px -apple-system,BlinkMacSystemFont,sans-serif';
    g.fillText('Ragam ' + (i + 1) + ' · ω = ' + ST.sol.w[i].toFixed(3), CW - 14, 40);
  }

  const r = currentState();
  setTextCached('r_u1', r[0].toFixed(3));
  setTextCached('r_u2', r[1].toFixed(3));
  setTextCached('r_v1', r[2].toFixed(3));
  setTextCached('r_v2', r[3].toFixed(3));
  setTextCached('r_dl1', (dl1 >= 0 ? '+' : '') + dl1.toFixed(3));
  setTextCached('r_dl2', (dl2 >= 0 ? '+' : '') + dl2.toFixed(3));
  setSpringBadge('st_dl1', dl1);
  setSpringBadge('st_dl2', dl2);
}

function buildGraph() {
  const N = IS_MOBILE ? 420 : 600;
  const t = new Float64Array(N + 1);
  const u1Arr = new Float64Array(N + 1);
  const u2Arr = new Float64Array(N + 1);
  const dl1Arr = new Float64Array(N + 1);
  const dl2Arr = new Float64Array(N + 1);
  const S = ST.sol;
  let maxU = 0, maxDL = 0;

  for (let i = 0; i <= N; i++) {
    const tt = (ST.Tg * i) / N;
    const e = evalSol(S, tt, ST.mask);
    const d1 = e.u1;
    const d2 = e.u2 - e.u1;
    t[i] = tt;
    u1Arr[i] = e.u1;
    u2Arr[i] = e.u2;
    dl1Arr[i] = d1;
    dl2Arr[i] = d2;
    maxU = Math.max(maxU, Math.abs(e.u1), Math.abs(e.u2));
    maxDL = Math.max(maxDL, Math.abs(d1), Math.abs(d2));
  }

  ST.gr = {
    t,
    u1: u1Arr,
    u2: u2Arr,
    dl1: dl1Arr,
    dl2: dl2Arr,
    limU: Math.max(maxU * 1.15, 0.5),
    limDL: Math.max(maxDL * 1.15, 0.5)
  };
  ST.grCache = null;
}

function renderStaticGraphLayer(w, h, d) {
  if (!ST.grCache) ST.grCache = document.createElement('canvas');
  ST.grCache.width = Math.round(w * d);
  ST.grCache.height = Math.round(h * d);
  ST.grCacheMeta = {
    w,
    h,
    d,
    mode: ST.graphMode,
    theme: document.documentElement.dataset.theme
  };

  const g = ST.grCache.getContext('2d');
  const P = pal();
  const isDL = ST.graphMode === 'dl';
  const arr1 = isDL ? ST.gr.dl1 : ST.gr.u1;
  const arr2 = isDL ? ST.gr.dl2 : ST.gr.u2;
  const lim = isDL ? ST.gr.limDL : ST.gr.limU;
  const t = ST.gr.t;

  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);

  const L = 48, R = 12, T = 12, B = 30;
  const X = x => L + ((w - L - R) * x) / ST.Tg;
  const Y = v => T + (h - T - B) * (1 - (v + lim) / (2 * lim));

  g.font = '11px "SF Mono",ui-monospace,monospace';
  g.lineWidth = 1;

  const raw = lim / 2.5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const st = [1, 2, 5, 10].find(q => q * mag >= raw) * mag;

  for (let v = -Math.floor(lim / st) * st; v <= lim + 1e-9; v += st) {
    g.strokeStyle = Math.abs(v) < st / 1e3 ? P.zero : P.grid;
    g.beginPath();
    g.moveTo(L, Y(v));
    g.lineTo(w - R, Y(v));
    g.stroke();

    g.fillStyle = P.mut;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText((+v.toPrecision(3)).toString().replace('-', '−'), L - 8, Y(v));
  }

  for (let j = 0; j <= 6; j++) {
    const tt = (ST.Tg * j) / 6;
    g.strokeStyle = P.grid;
    g.beginPath();
    g.moveTo(X(tt), T);
    g.lineTo(X(tt), h - B);
    g.stroke();

    g.fillStyle = P.mut;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillText(tt.toFixed(1), X(tt), h - B + 6);
  }

  g.fillStyle = P.mut;
  g.fillText('t (s)', (L + w - R) / 2, h - 13);

  g.save();
  g.translate(11, h / 2);
  g.rotate(-Math.PI / 2);
  g.textBaseline = 'top';
  g.fillText(isDL ? 'ΔL (m)' : 'u (m)', 0, 0);
  g.restore();

  [[arr1, P.m1], [arr2, P.m2]].forEach(([arr, c]) => {
    g.save();
    g.strokeStyle = c;
    if (isAurora() && !IS_MOBILE) {
      g.shadowColor = c;
      g.shadowBlur = 7;
    }
    g.lineWidth = 2.3;
    g.lineJoin = 'round';
    g.beginPath();
    arr.forEach((v, i) => (i ? g.lineTo(X(t[i]), Y(v)) : g.moveTo(X(t[i]), Y(v))));
    g.stroke();
    g.restore();
  });
}

function drawGraph() {
  if (!ST.gr) return;
  const cv = $('gr');
  if (!cachedGrW) updateCanvasMetrics();
  const w = cachedGrW || 600;
  const h = 250;
  const d = fitCanvas(cv, w, h);

  if (
    !ST.grCache ||
    !ST.grCacheMeta ||
    ST.grCacheMeta.w !== w ||
    ST.grCacheMeta.d !== d ||
    ST.grCacheMeta.mode !== ST.graphMode ||
    ST.grCacheMeta.theme !== document.documentElement.dataset.theme
  ) {
    renderStaticGraphLayer(w, h, d);
  }

  const g = cv.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  g.drawImage(ST.grCache, 0, 0, w, h);

  if (!ST.drag) {
    const P = pal();
    const isDL = ST.graphMode === 'dl';
    const lim = isDL ? ST.gr.limDL : ST.gr.limU;
    const L = 48, R = 12, T = 12, B = 30;
    const X = x => L + ((w - L - R) * x) / ST.Tg;
    const Y = v => T + (h - T - B) * (1 - (v + lim) / (2 * lim));

    const tc = ST.tA % ST.Tg;
    const e = evalSol(ST.sol, tc, ST.mask);
    const v1 = e.u1;
    const v2 = isDL ? e.u2 - e.u1 : e.u2;

    g.strokeStyle = P.zero;
    g.lineWidth = 1.2;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(X(tc), T);
    g.lineTo(X(tc), h - B);
    g.stroke();
    g.setLineDash([]);

    [[v1, P.m1], [v2, P.m2]].forEach(([v, c]) => {
      g.fillStyle = c;
      g.strokeStyle = isAurora() ? '#0f172a' : '#ffffff';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(X(tc), Y(v), 5, 0, 6.283);
      g.fill();
      g.stroke();
    });
  }
}
