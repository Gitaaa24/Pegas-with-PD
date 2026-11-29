const $ = id => document.getElementById(id);
const ORIG = { m1: 1, m2: 1, k1: 3, k2: 2 };
const PRESET = {
  c: { u1: 1, v1: 0, u2: 2, v2: 0 },
  d: { u1: -2, v1: 0, u2: 1, v2: 0 },
  mix: { u1: -1, v1: 0, u2: 3, v2: 0 }
};

const ST = {
  P: { ...ORIG },
  I: { ...PRESET.c },
  sol: null,
  mask: [1, 1],
  graphMode: 'u',
  tA: 0,
  playing: true,
  speed: 0.5,
  drag: null,
  Tg: 12.6,
  gr: null,
  grCache: null,
  grCacheMeta: null,
  sceneBgCache: null,
  sceneBgMeta: null,
  gradCache: null,
  dirty: true,
  dt: 0.016,
  trail: [],
  acc: 0,
  trailOn: true,
  touched: false,
  pulse: [0, 0],
  massScale: [1, 1]
};

const IC = [
  ['u1', 'u₁(0)', 'm'],
  ['v1', 'u₁′(0)', 'm/s'],
  ['u2', 'u₂(0)', 'm'],
  ['v2', 'u₂′(0)', 'm/s']
];

/* Rentang slider k1 & k2 hingga 200 N/m, serta input angka bebas hingga N > 0 */
const PAR = [
  ['m1', 'm₁', 'kg', 0.2, 20, 0.1],
  ['m2', 'm₂', 'kg', 0.2, 20, 0.1],
  ['k1', 'k₁', 'N/m', 0.5, 200, 0.5],
  ['k2', 'k₂', 'N/m', 0.5, 200, 0.5]
];
const buzz = ms => { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (_) {} };

/* ---- Pengaturan Tema: Aurora UI (Gelap) vs Clean iOS (Terang) ---- */
function applyTheme(theme) {
  const t = theme === 'light' ? 'light' : 'aurora';
  document.documentElement.dataset.theme = t;
  const meta = $('meta-theme');
  if (meta) meta.setAttribute('content', t === 'aurora' ? '#060913' : '#f5f5f7');

  const btns = [...document.querySelectorAll('[data-theme-btn]')];
  const idx = btns.findIndex(b => b.dataset.themeBtn === t);
  btns.forEach((b, i) => b.classList.toggle('on', i === idx));
  const pill = $('theme-pill');
  if (pill && idx >= 0) pill.style.transform = `translateX(${idx * 100}%)`;

  try { localStorage.setItem('spring_theme', t); } catch (_) {}
  ST.grCache = null;
  ST.sceneBgCache = null;
  ST.gradCache = null;
  ST.dirty = true;
  if (ST.sol) {
    drawScene();
    drawGraph();
  }
}

document.querySelectorAll('[data-theme-btn]').forEach(b => {
  b.onclick = () => applyTheme(b.dataset.themeBtn);
});

const savedTheme = (() => {
  try { return localStorage.getItem('spring_theme'); } catch (_) { return null; }
})();
applyTheme(savedTheme || 'aurora');

/* ---- Bangun kontrol slider + angka untuk Kondisi Awal & Parameter (m, k) ---- */
$('ics').innerHTML = IC.map(
  ([k, lb, unit]) => `<div class="ic">
    <label for="n_${k}">${lb} <small>${unit}</small></label>
    <input type="range" id="s_${k}" min="-3" max="3" step="0.05">
    <input type="number" id="n_${k}" step="any" inputmode="decimal">
  </div>`
).join('');

$('pars').innerHTML = PAR.map(
  ([k, lb, unit, min, max, step]) => `<div class="ic">
    <label for="p_${k}">${lb} <small>${unit}</small></label>
    <input type="range" id="sp_${k}" min="${min}" max="${max}" step="${step}">
    <input type="number" id="p_${k}" step="any" min="0.01" inputmode="decimal">
  </div>`
).join('');

function updateSliderFill(el) {
  if (!el) return;
  const min = parseFloat(el.min);
  const max = parseFloat(el.max);
  const val = clamp(parseFloat(el.value) || 0, min, max);
  const pct = ((val - min) / (max - min)) * 100;
  el.style.background = `linear-gradient(90deg, var(--accent) ${pct}%, var(--slider-track) ${pct}%)`;
}

function syncInputs() {
  IC.forEach(([k]) => {
    const sl = $('s_' + k);
    const num = $('n_' + k);
    if (sl) {
      sl.value = clamp(ST.I[k], -3, 3);
      updateSliderFill(sl);
    }
    if (num) num.value = +ST.I[k].toFixed(3);
  });
  PAR.forEach(([k, , , min, max]) => {
    const sl = $('sp_' + k);
    const num = $('p_' + k);
    if (sl) {
      sl.value = clamp(ST.P[k], min, max);
      updateSliderFill(sl);
    }
    if (num) num.value = +ST.P[k].toFixed(3);
  });
}

function updateHeaderAndBadge() {
  const { m1, m2, k1, k2 } = ST.P;
  if ($('chip-m')) $('chip-m').textContent = m1 === m2 ? `m₁ = m₂ = ${nf(m1)}` : `m₁ = ${nf(m1)}, m₂ = ${nf(m2)}`;
  if ($('chip-k1')) $('chip-k1').textContent = `k₁ = ${nf(k1)}`;
  if ($('chip-k2')) $('chip-k2').textContent = `k₂ = ${nf(k2)}`;
  if ($('sol-badge')) {
    const modeLabel = ST.mask[0] && ST.mask[1] ? 'Gabungan' : ST.mask[0] ? 'Ragam 1' : 'Ragam 2';
    $('sol-badge').textContent = `m=(${nf(m1)},${nf(m2)}) · k=(${nf(k1)},${nf(k2)}) · ${modeLabel}`;
  }
  if (ST.sol) {
    if ($('r_w1')) $('r_w1').textContent = ST.sol.w[0].toFixed(3);
    if ($('r_w2')) $('r_w2').textContent = ST.sol.w[1].toFixed(3);
  }
}

/* ---- Bidirectional iOS Scroll Engine (Ringan & Anti-Blank Safe) ---- */
const ScrollEngine = (() => {
  const heroHd = $('hero-hd');
  const nav = $('nav');
  const aurora = $('aurora-bg');
  const cardsList = [...document.querySelectorAll('.card')];
  let targets = [];
  let prevY = window.scrollY || window.pageYOffset || 0;
  let scrollDir = 'down';
  let inertia = 0;
  let ticking = false;
  let inertiaRaf = null;
  let mobileObs = null;

  function collectTargets() {
    document.querySelectorAll('.prob-list li, .read-group').forEach(el => {
      el.classList.add('ios-item');
    });
    targets = [
      ...document.querySelectorAll('.ios-reveal'),
      ...document.querySelectorAll('.ios-item'),
      ...document.querySelectorAll('#steps .st')
    ];
  }

  function setupMobileObserver() {
    if (!('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('is-in'));
      return;
    }
    if (!mobileObs) {
      mobileObs = new IntersectionObserver(
        entries => {
          for (let i = 0; i < entries.length; i++) {
            const ent = entries[i];
            if (ent.isIntersecting) {
              ent.target.classList.remove('from-bottom', 'from-top');
              ent.target.classList.add('is-in');
            }
          }
        },
        { threshold: 0.05 }
      );
    }
    for (let i = 0; i < targets.length; i++) {
      mobileObs.observe(targets[i]);
    }
  }

  function syncVisibility(instantInView = false) {
    document.documentElement.classList.add('js-anim');
    if (IS_MOBILE) {
      setupMobileObserver();
      return;
    }
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (REDUCED) {
      targets.forEach(el => {
        el.classList.remove('from-bottom', 'from-top');
        el.classList.add('is-in');
      });
      return;
    }

    let enterOrder = 0;
    for (let i = 0; i < targets.length; i++) {
      const el = targets[i];
      const rect = el.getBoundingClientRect();

      if (rect.top < vh * 0.92 && rect.bottom > vh * 0.06) {
        if (!el.classList.contains('is-in')) {
          const delay = instantInView ? 0 : Math.min(enterOrder, 5) * 60;
          el.style.setProperty('--stagger-d', `${delay}ms`);
          el.classList.remove('from-bottom', 'from-top');
          el.classList.add('is-in');
          enterOrder++;
        }
      } else if (rect.top >= vh + 32) {
        if (el.classList.contains('is-in') || !el.classList.contains('from-bottom')) {
          el.style.setProperty('--stagger-d', '0ms');
          el.classList.remove('is-in', 'from-top');
          el.classList.add('from-bottom');
        }
      } else if (rect.bottom <= -32) {
        if (el.classList.contains('is-in') || !el.classList.contains('from-top')) {
          el.style.setProperty('--stagger-d', '0ms');
          el.classList.remove('is-in', 'from-bottom');
          el.classList.add('from-top');
        }
      }
    }
  }

  function stepInertia() {
    inertia *= 0.84;
    if (Math.abs(inertia) < 0.05) {
      inertia = 0;
      inertiaRaf = null;
    } else {
      inertiaRaf = requestAnimationFrame(stepInertia);
    }
    const val = `${inertia.toFixed(2)}px`;
    for (let i = 0; i < cardsList.length; i++) {
      cardsList[i].style.setProperty('--scroll-inertia', val);
    }
  }

  function onScrollFrame() {
    ticking = false;
    const y = window.scrollY || window.pageYOffset || 0;
    const dy = y - prevY;
    prevY = y;

    if (dy < -0.5) scrollDir = 'up';
    else if (dy > 0.5) scrollDir = 'down';
    document.documentElement.dataset.scrollDir = scrollDir;

    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = clamp(y / docH, 0, 1);

    if (nav) {
      const scrolled = y > 72;
      nav.classList.toggle('is-scrolled', scrolled);
      nav.classList.toggle('scroll-up', scrolled && scrollDir === 'up');
      nav.style.setProperty('--scroll-p', progress.toFixed(4));
    }

    if (!REDUCED && !IS_MOBILE) {
      if (heroHd) {
        const p = clamp(y / 170, 0, 1);
        const shiftY = p * 22;
        const scale = 1 - p * 0.032;
        const opacity = 1 - p * 0.45;
        heroHd.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        heroHd.style.opacity = opacity.toFixed(3);
      }

      if (aurora) {
        aurora.style.transform = `translate3d(0, ${(-y * 0.06).toFixed(1)}px, 0)`;
      }

      if (Math.abs(dy) > 0.5) {
        inertia = clamp(inertia - dy * 0.065, -5.5, 5.5);
        if (!inertiaRaf) inertiaRaf = requestAnimationFrame(stepInertia);
      }
    }

    if (!IS_MOBILE) syncVisibility(false);
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScrollFrame);
      }
    },
    { passive: true }
  );

  return {
    refresh(instantInView = false) {
      collectTargets();
      syncVisibility(instantInView);
    }
  };
})();

function armReveal() {
  ScrollEngine.refresh(true);
}

function pulseCard(id) {
  const el = $(id);
  if (!el) return;
  el.classList.remove('pulse-update');
  void el.offsetWidth;
  el.classList.add('pulse-update');
}

/* ---- Delegasi klik akordeon 5 langkah ---- */
$('steps').addEventListener('click', e => {
  const btn = e.target.closest('.st-head');
  if (!btn) return;
  const item = btn.parentElement;
  const willOpen = !item.classList.contains('is-open');
  item.classList.toggle('is-open', willOpen);
  btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
});

/* ---- Penundaan Render Langkah 1-5 saat menggeser slider ---- */
let heavyTimer = null;

function runHeavySteps(highlightSol) {
  if (!ST.sol) return;
  const prevOpen = [...document.querySelectorAll('#steps .st')].map(d => d.classList.contains('is-open'));
  $('steps').innerHTML = buildSteps(ST.sol, ST.mask);

  if (prevOpen.length) {
    document.querySelectorAll('#steps .st').forEach((d, i) => {
      const isOpen = !!prevOpen[i];
      d.classList.toggle('is-open', isOpen);
      const btn = d.querySelector('.st-head');
      if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  armReveal();
  if (highlightSol) pulseCard('solusi');
}

function recompute(highlightSol = false, deferSteps = false) {
  const err = checkInputs(ST.P, ST.I);
  const box = $('msg');
  if (err) {
    if (box) {
      box.textContent = '⚠ ' + err;
      box.hidden = false;
    }
    return false;
  }
  if (box) box.hidden = true;

  ST.sol = solveSystem(ST.P, ST.I);
  ST.Tg = clamp((2 * 2 * Math.PI) / ST.sol.w[0], 2, 40);
  buildGraph();
  updateHeaderAndBadge();
  ST.dirty = true;

  clearTimeout(heavyTimer);
  if (deferSteps) {
    heavyTimer = setTimeout(() => runHeavySteps(highlightSol), 110);
  } else {
    runHeavySteps(highlightSol);
  }
  return true;
}

function restart() {
  ST.tA = 0;
  ST.playing = true;
  ST.trail = [];
  ST.dirty = true;
  if ($('play')) $('play').textContent = '⏸ Jeda';
}

/* ---- Listener Kondisi Awal (Slider, Angka, & Scroll Wheel) ---- */
IC.forEach(([k]) => {
  const sl = $('s_' + k);
  const num = $('n_' + k);

  const applyVal = (v, fromSlider, isDragging = false) => {
    const clean = Math.round(v * 1000) / 1000;
    ST.I[k] = clean;
    sl.value = clamp(clean, -3, 3);
    updateSliderFill(sl);
    if (fromSlider || document.activeElement !== num) num.value = clean;
    if (recompute(false, isDragging)) restart();
  };

  sl.addEventListener('input', e => applyVal(+e.target.value, true, true));
  sl.addEventListener('change', e => applyVal(+e.target.value, true, false));
  sl.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const step = parseFloat(sl.step) || 0.05;
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = clamp((parseFloat(sl.value) || 0) + dir * step, parseFloat(sl.min), parseFloat(sl.max));
      applyVal(next, true, false);
    },
    { passive: false }
  );

  num.addEventListener('input', e => {
    const raw = e.target.value.trim();
    const v = raw === '' || raw === '-' ? NaN : +raw;
    if (Number.isFinite(v)) {
      applyVal(v, false, false);
    } else if (raw !== '' && raw !== '-') {
      if ($('msg')) {
        $('msg').textContent = '⚠ Isi kondisi awal dengan angka yang valid.';
        $('msg').hidden = false;
      }
    }
  });
});

/* ---- Listener Massa & Konstanta Pegas (k1, k2 hingga N) ---- */
PAR.forEach(([k, , , min, max]) => {
  const sl = $('sp_' + k);
  const num = $('p_' + k);

  const applyPar = (v, fromSlider, isDragging = false) => {
    const clean = Math.round(v * 1000) / 1000;
    ST.P[k] = clean;
    sl.value = clamp(clean, min, max);
    updateSliderFill(sl);
    if (fromSlider || document.activeElement !== num) num.value = clean;
    if (clean > 0) {
      if (recompute(false, isDragging)) restart();
    } else if ($('msg')) {
      $('msg').textContent = `⚠ Parameter ${k} harus berupa angka positif (> 0).`;
      $('msg').hidden = false;
    }
  };

  sl.addEventListener('input', e => applyPar(+e.target.value, true, true));
  sl.addEventListener('change', e => applyPar(+e.target.value, true, false));
  sl.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const step = parseFloat(sl.step) || 0.1;
      const dir = e.deltaY < 0 ? 1 : -1;
      const next = clamp((parseFloat(sl.value) || min) + dir * step, min, max);
      applyPar(next, true, false);
    },
    { passive: false }
  );

  num.addEventListener('input', e => {
    const raw = e.target.value.trim();
    const v = raw === '' ? NaN : +raw;
    ST.P[k] = v;
    if (Number.isFinite(v) && v > 0) {
      applyPar(v, false, false);
    } else if ($('msg')) {
      $('msg').textContent = `⚠ Parameter ${k} harus berupa angka positif (> 0).`;
      $('msg').hidden = false;
    }
  });
});

/* ---- Preset Kasus 1, Kasus 2, Campuran, & Reset Bawaan ---- */
document.querySelectorAll('[data-p]').forEach(b => {
  b.onclick = () => {
    ST.P = { ...ORIG };
    ST.I = { ...PRESET[b.dataset.p] };
    ST.mask = [1, 1];
    setModeUI('t');
    syncInputs();
    if (recompute(true, false)) {
      restart();
      ringBoth(true);
      pulseCard('ctrl');
      buzz(10);
    }
  };
});

$('orig').onclick = () => {
  ST.P = { ...ORIG };
  syncInputs();
  if (recompute(true, false)) {
    restart();
    ringBoth(false);
    pulseCard('ctrl');
  }
};

/* ---- Kontrol Ragam Getar & Jenis Grafik ---- */
function setModeUI(m) {
  const btns = [...document.querySelectorAll('#modes button')];
  const idx = btns.findIndex(b => b.dataset.m === m);
  btns.forEach((b, i) => b.classList.toggle('on', i === idx));
  const pill = $('seg-pill');
  if (pill && idx >= 0) pill.style.transform = `translateX(${idx * 100}%)`;
}

document.querySelectorAll('#modes button').forEach(b => {
  b.onclick = () => {
    const m = b.dataset.m;
    ST.mask = m === 't' ? [1, 1] : m === '1' ? [1, 0] : [0, 1];
    setModeUI(m);
    if (recompute(true, false)) {
      restart();
      ringBoth(false);
    }
  };
});

document.querySelectorAll('#gmode button').forEach((b, idx) => {
  b.onclick = () => {
    ST.graphMode = b.dataset.gm;
    document.querySelectorAll('#gmode button').forEach((btn, i) => btn.classList.toggle('on', i === idx));
    const pill = $('gmode-pill');
    if (pill) pill.style.transform = `translateX(${idx * 100}%)`;

    const leg = $('gr-legend');
    if (leg) {
      leg.innerHTML =
        ST.graphMode === 'dl'
          ? `<span><i style="background:var(--m1)"></i>ΔL₁(t) = u₁ (pegas atas)</span>
             <span><i style="background:var(--m2)"></i>ΔL₂(t) = u₂ − u₁ (pegas bawah)</span>`
          : `<span><i style="background:var(--m1)"></i>u₁(t)</span>
             <span><i style="background:var(--m2)"></i>u₂(t)</span>`;
    }
    ST.grCache = null;
    ST.dirty = true;
    drawGraph();
  };
});

function ringBoth(c) {
  const P = pal();
  const COL = [P.m1, P.m2];
  [0, 1].forEach(i => {
    const [x, y] = massXY(i);
    fxRing(x, y, COL[i], 76);
    if (c) fxBurst(x, y, COL[i], 8);
  });
  ST.pulse = [1, 1];
  ST.dirty = true;
}

$('play').onclick = () => {
  ST.playing = !ST.playing;
  $('play').textContent = ST.playing ? '⏸ Jeda' : '▶ Lanjutkan';
  ST.dirty = true;
};
$('rst').onclick = () => {
  restart();
  ringBoth(true);
};
$('spd').onchange = e => { ST.speed = +e.target.value; };
$('vv').onchange = () => { ST.dirty = true; };
$('tr').onchange = e => { ST.trailOn = e.target.checked; ST.trail = []; ST.dirty = true; };

$('openAll').onclick = () => {
  document.querySelectorAll('#steps .st').forEach(d => {
    d.classList.add('is-open');
    const btn = d.querySelector('.st-head');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  });
};
$('closeAll').onclick = () => {
  document.querySelectorAll('#steps .st').forEach(d => {
    d.classList.remove('is-open');
    const btn = d.querySelector('.st-head');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });
};

/* ---- Tarik massa langsung di canvas (Live Update) ---- */
function pos(e) {
  const r = $('cv').getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * CW,
    y: ((e.clientY - r.top) / r.height) * CH
  };
}

let lastDragRender = 0;
function down(e) {
  if (!ST.sol) return;
  const p = pos(e);
  const cur = currentState();
  const P = pal();
  const COL = [P.m1, P.m2];
  let hit = -1, best = 1e9;

  if (Math.abs(p.x - CX) <= BW / 2 + 34) {
    for (let i = 0; i < 2; i++) {
      const dy = Math.abs(p.y - (EQ[i] + PX * cur[i]));
      if (dy < BH / 2 + 16 && dy < best) {
        best = dy;
        hit = i;
      }
    }
  }

  if (hit < 0) {
    fxRing(p.x, p.y, P.m2, 42);
    ST.dirty = true;
    return;
  }

  if (e.cancelable) e.preventDefault();
  if ($('cv').setPointerCapture && e.pointerId != null) {
    try { $('cv').setPointerCapture(e.pointerId); } catch (_) {}
  }

  ST.touched = true;
  ST.mask = [1, 1];
  setModeUI('t');
  ST.drag = { i: hit, u: [cur[0], cur[1]] };
  $('cv').classList.add('drag');
  fxRing(CX, EQ[hit] + PX * cur[hit], COL[hit], 54);
  ST.pulse[hit] = 1;
  ST.dirty = true;
  buzz(8);
}

function move(e) {
  if (!ST.drag) return;
  if (e.cancelable) e.preventDefault();
  const i = ST.drag.i;
  const u = ST.drag.u;
  const p = pos(e);
  let v = clamp((p.y - EQ[i]) / PX, -2.5, 2.5);
  const gap = (EQ[1] - EQ[0] - BH - 8) / PX;
  if (i === 0) v = Math.min(v, u[1] + gap);
  else v = Math.max(v, u[0] - gap);
  u[i] = v;

  const rounded = Math.round(v * 100) / 100;
  ST.I['u' + (i + 1)] = rounded;
  const sl = $('s_u' + (i + 1));
  if (sl) {
    sl.value = rounded;
    updateSliderFill(sl);
  }
  if ($('n_u' + (i + 1))) $('n_u' + (i + 1)).value = rounded;
  ST.dirty = true;

  const now = performance.now();
  if (now - lastDragRender > 60) {
    lastDragRender = now;
    recompute(false, true);
  }
}

function up() {
  if (!ST.drag) return;
  const i = ST.drag.i;
  const u = ST.drag.u.map(x => Math.round(x * 100) / 100);
  const P = pal();
  const COL = [P.m1, P.m2];
  ST.drag = null;
  $('cv').classList.remove('drag');
  ST.I = { u1: u[0], v1: 0, u2: u[1], v2: 0 };
  syncInputs();
  if (recompute(true, false)) restart();

  fxRing(CX, EQ[i] + PX * u[i], COL[i], 88);
  fxBurst(CX, EQ[i] + PX * u[i], COL[i], 10);
  ST.pulse[i] = 1;
  ST.dirty = true;
  buzz(12);
}

const cv = $('cv');
cv.addEventListener('pointerdown', down);
window.addEventListener('pointermove', move);
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);

/* ---- Navigasi aktif saat scroll ---- */
if ('IntersectionObserver' in window) {
  const links = [...document.querySelectorAll('#nav a')];
  const secs = links.map(a => $(a.getAttribute('href').slice(1)));
  const vis = new Map();
  const nio = new IntersectionObserver(
    es => {
      es.forEach(en => vis.set(en.target.id, en.intersectionRatio));
      let best = null, bv = 0;
      vis.forEach((v, k) => {
        if (v > bv) {
          bv = v;
          best = k;
        }
      });
      if (best) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + best));
    },
    { threshold: [0, 0.15, 0.4, 0.7] }
  );
  secs.forEach(s => s && nio.observe(s));
}

/* ---- Loop animasi 60fps (Hemat daya & Zero-Reflow) ---- */
let last = null;
function tick(ts) {
  if (last === null) last = ts;
  const dt = Math.min((ts - last) / 1000, 0.1);
  last = ts;
  ST.dt = dt;

  if (ST.sol) {
    const isAnimating = ST.playing && !ST.drag;
    const hasFx =
      FX.length > 0 ||
      ST.pulse[0] > 0.001 ||
      ST.pulse[1] > 0.001 ||
      Math.abs(ST.massScale[0] - (ST.drag?.i === 0 ? 1.055 : 1)) > 0.001 ||
      Math.abs(ST.massScale[1] - (ST.drag?.i === 1 ? 1.055 : 1)) > 0.001;

    if (isAnimating || ST.drag || hasFx || ST.dirty) {
      if (isAnimating) ST.tA += dt * ST.speed;
      stepFX(dt);
      drawScene();
      drawGraph();
      ST.dirty = false;
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  if (typeof updateCanvasMetrics === 'function') updateCanvasMetrics();
  ST.grCache = null;
  ST.sceneBgCache = null;
  ST.dirty = true;
  if (ST.sol) {
    drawScene();
    drawGraph();
  }
  ScrollEngine.refresh(true);
});

/* ---- Luxury Cursor Glow (Desktop Only) ---- */
(() => {
  if (REDUCED || IS_MOBILE) return;

  let glowEl = $('cursor-glow');
  if (!glowEl) {
    glowEl = document.createElement('div');
    glowEl.id = 'cursor-glow';
    glowEl.className = 'cursor-glow';
    glowEl.setAttribute('aria-hidden', 'true');
    document.body.prepend(glowEl);
  }

  const cards = [...document.querySelectorAll('.card')];
  let targetX = window.innerWidth / 2;
  let targetY = window.innerHeight / 2;
  let curX = targetX;
  let curY = targetY;
  let visible = false;

  window.addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        visible = true;
        curX = targetX;
        curY = targetY;
        glowEl.style.opacity = '1';
      }

      for (let i = 0; i < cards.length; i++) {
        const rect = cards[i].getBoundingClientRect();
        cards[i].style.setProperty('--mx', `${e.clientX - rect.left}px`);
        cards[i].style.setProperty('--my', `${e.clientY - rect.top}px`);
      }
    },
    { passive: true }
  );

  document.addEventListener('pointerleave', () => {
    visible = false;
    glowEl.style.opacity = '0';
  });

  function renderCursorGlow() {
    curX += (targetX - curX) * 0.14;
    curY += (targetY - curY) * 0.14;
    glowEl.style.transform = `translate3d(${curX - 270}px, ${curY - 270}px, 0)`;
    requestAnimationFrame(renderCursorGlow);
  }

  requestAnimationFrame(renderCursorGlow);
})();

if (typeof updateCanvasMetrics === 'function') updateCanvasMetrics();
syncInputs();
setModeUI('t');
recompute(false, false);
ScrollEngine.refresh(true);
requestAnimationFrame(tick);
