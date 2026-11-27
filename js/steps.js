/* =====================================================================
 * steps.js — PENYELESAIAN 5 LANGKAH TERPADU (Penomoran 1, 2, 3, 4, 5)
 * ===================================================================== */
const nf = x => (Math.abs(x) < 1e-9 ? '0' : String(+x.toPrecision(4)).replace('-', '−'));
const co = x => (Math.abs(x - 1) < 1e-12 ? '' : nf(x));
const V = (s, i) => `<i>${s}</i><sub>${i}</sub>`;

function wTxt(s) {
  const w = Math.sqrt(s), r = Math.round(w), q = Math.round(s);
  return Math.abs(w - r) < 1e-8 ? String(r) : Math.abs(s - q) < 1e-8 ? '√' + q : nf(w);
}
const wt = s => {
  const x = wTxt(s);
  return x === '1' ? 't' : x + 't';
};
const cube = s => {
  const x = wTxt(s);
  return x === '1' ? '1' : nf(s) + '·' + x;
};

function expr(terms) {
  let out = '';
  terms.forEach(([c, f]) => {
    if (Math.abs(c) < 1e-9) return;
    const a = Math.abs(c);
    const k = Math.abs(a - 1) < 1e-9 ? '' : nf(a);
    out += (out ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : '') + k + f;
  });
  return out || '0';
}

const eq = (h, cls) => `<div class="eq${cls ? ' ' + cls : ''}">${h}</div>`;

const step = (n, tag, dep, title, body, open) =>
  `<div class="st${open ? ' is-open' : ''}">
    <button type="button" class="st-head" aria-expanded="${open ? 'true' : 'false'}">
      <span class="no">${n}</span>
      <span class="tag">${tag}</span>
      <span>${title}</span>
      <span class="dep">${dep}</span>
    </button>
    <div class="st-collapse">
      <div class="st-inner">
        <div class="body">${body}</div>
      </div>
    </div>
  </div>`;

function buildSteps(S, rkErr, mask = [1, 1]) {
  const { P, I, a, b, c, D, s, w, rho, A, B, u1pp, u1ppp } = S;
  const { m1, m2, k1, k2 } = P;
  const K = k1 + k2;
  const u1 = V('u', 1), u2 = V('u', 2);
  const cs = [V('c', 1), V('c', 2), V('c', 3), V('c', 4)];
  const cf = x => (x === '1' ? '' : x);
  const t1 = wt(s[0]), t2 = wt(s[1]);
  const W = [wTxt(s[0]), wTxt(s[1])];

  const gen = `${u1}(t) = ${cs[0]}cos ${t1} + ${cs[1]}sin ${t1} + ${cs[2]}cos ${t2} + ${cs[3]}sin ${t2}`;
  const U1t = expr([[A[0], 'cos ' + t1], [B[0], 'sin ' + t1], [A[1], 'cos ' + t2], [B[1], 'sin ' + t2]]);
  const U2t = expr([
    [rho[0] * A[0], 'cos ' + t1],
    [rho[0] * B[0], 'sin ' + t1],
    [rho[1] * A[1], 'cos ' + t2],
    [rho[1] * B[1], 'sin ' + t2]
  ]);

  const active = [0, 1].filter(i => Math.hypot(A[i], B[i]) > 1e-9);
  const e0 = evalSol(S, 0);
  const singleMode = mask[0] !== mask[1];
  const mIdx = mask[0] ? 0 : 1;
  const dl1_0 = I.u1;
  const dl2_0 = I.u2 - I.u1;

  const step1 = `
    <p>Ambil ${u1} dan ${u2} sebagai simpangan tiap massa dari posisi setimbang (positif ke bawah). Pertambahan panjang masing-masing pegas adalah <b>Δ<i>L</i><sub>1</sub> = ${u1}</b> (pegas atas) dan <b>Δ<i>L</i><sub>2</sub> = ${u2} − ${u1}</b> (pegas bawah). Berdasarkan Hukum II Newton dan Hukum Hooke:</p>
    ${eq(`${V('m', 1)}${u1}″ = −${V('k', 1)}Δ<i>L</i><sub>1</sub> + ${V('k', 2)}Δ<i>L</i><sub>2</sub> = −${V('k', 1)}${u1} + ${V('k', 2)}(${u2} − ${u1})`)}
    ${eq(`${V('m', 2)}${u2}″ = −${V('k', 2)}Δ<i>L</i><sub>2</sub> = −${V('k', 2)}(${u2} − ${u1})`)}
    <p>Substitusikan indikator parameter aktif <i>m</i><sub>1</sub> = ${nf(m1)}, <i>m</i><sub>2</sub> = ${nf(m2)}, <i>k</i><sub>1</sub> = ${nf(k1)}, <i>k</i><sub>2</sub> = ${nf(k2)} ke sistem terkopel:</p>
    ${eq(`(1) &nbsp; ${co(m1)}${u1}″ + ${nf(K)}${u1} = ${nf(k2)}${u2}`, 'key')}
    ${eq(`(2) &nbsp; ${co(m2)}${u2}″ + ${nf(k2)}${u2} = ${nf(k2)}${u1}`, 'key')}`;

  const step2 = `
    <p class="sub-h">2.1 Eliminasi ${u2} menjadi persamaan orde empat</p>
    <p>Nyatakan ${u2} dari persamaan (1): ${u2} = (${co(m1)}${u1}″ + ${nf(K)}${u1}) / ${nf(k2)}. Turunkan dua kali untuk memperoleh ${u2}″, lalu substitusikan ke persamaan (2):</p>
    ${eq(`${co(a)}${u1}<sup>(4)</sup> + ${nf(b)}${u1}″ + ${nf(c)}${u1} = 0`, 'key')}
    <p>dengan koefisien <i>a</i> = <i>m</i><sub>1</sub><i>m</i><sub>2</sub> = ${nf(a)}, &nbsp;<i>b</i> = <i>m</i><sub>2</sub>(<i>k</i><sub>1</sub> + <i>k</i><sub>2</sub>) + <i>m</i><sub>1</sub><i>k</i><sub>2</sub> = ${nf(b)}, &nbsp;dan <i>c</i> = <i>k</i><sub>1</sub><i>k</i><sub>2</sub> = ${nf(c)}.</p>
    <p class="sub-h">2.2 Persamaan karakteristik &amp; frekuensi alami</p>
    <p>Substitusi ${u1} = <i>e<sup>rt</sup></i> menghasilkan persamaan bikuadrat dalam <i>r</i>:</p>
    ${eq(`${co(a)}<i>r</i>⁴ + ${nf(b)}<i>r</i>² + ${nf(c)} = 0`)}
    ${eq(`<i>D</i> = <i>b</i>² − 4<i>ac</i> = ${nf(b)}² − 4·${nf(a)}·${nf(c)} = ${nf(D)}, &nbsp; √<i>D</i> = ${nf(Math.sqrt(D))}`)}
    ${eq(`<i>r</i>² = (−<i>b</i> ± √<i>D</i>) / 2<i>a</i> &nbsp;⇒&nbsp; <i>r</i>² = −${nf(s[0])} &nbsp;atau&nbsp; <i>r</i>² = −${nf(s[1])}`)}
    <p>Akar-akar imajiner murni memberikan dua frekuensi sudut alami sistem:</p>
    ${eq(`<i>r</i> = ± <i>i</i>${cf(W[0])}, &nbsp;± <i>i</i>${W[1]} &nbsp;&nbsp;(ω<sub>1</sub> = ${W[0]} rad/s, &nbsp;ω<sub>2</sub> = ${W[1]} rad/s)`, 'key')}`;

  const step3 = `
    <p>Setiap pasangan akar imajiner ±<i>i</i>ω menghasilkan suku harmonik cos ω<i>t</i> dan sin ω<i>t</i>, sehingga solusi umum untuk ${u1}(<i>t</i>) adalah:</p>
    ${eq(gen, 'key')}
    <p>Untuk memperoleh ${u2}(<i>t</i>), substitusikan ${u1}(<i>t</i>) dan ${u1}″(<i>t</i>) ke relasi ${u2} = (<i>m</i><sub>1</sub>${u1}″ + (<i>k</i><sub>1</sub> + <i>k</i><sub>2</sub>)${u1}) / <i>k</i><sub>2</sub>. Rasio amplitudo antar massa ρ<sub><i>i</i></sub> = (<i>k</i><sub>1</sub> + <i>k</i><sub>2</sub> − <i>m</i><sub>1</sub>ω<sub><i>i</i></sub>²) / <i>k</i><sub>2</sub> bernilai:</p>
    ${eq(`ρ<sub>1</sub> = (${nf(K)} − ${nf(m1)}·${nf(s[0])}) / ${nf(k2)} = ${nf(rho[0])}, &nbsp;&nbsp; ρ<sub>2</sub> = (${nf(K)} − ${nf(m1)}·${nf(s[1])}) / ${nf(k2)} = ${nf(rho[1])}`)}
    ${eq(`${u2}(t) = ${nf(rho[0])}(${cs[0]}cos ${t1} + ${cs[1]}sin ${t1}) + (${nf(rho[1])})(${cs[2]}cos ${t2} + ${cs[3]}sin ${t2})`, 'key')}`;

  const U1mode = expr([[A[mIdx], 'cos ' + wt(s[mIdx])], [B[mIdx], 'sin ' + wt(s[mIdx])]]);
  const U2mode = expr([[rho[mIdx] * A[mIdx], 'cos ' + wt(s[mIdx])], [rho[mIdx] * B[mIdx], 'sin ' + wt(s[mIdx])]]);
  const modeHighlight = singleMode
    ? `<p class="sub-h">4.4 Isolasi Ragam ${mIdx + 1} (Filter Tampilan Aktif)</p>
       <p>Karena tombol <b>Ragam ${mIdx + 1}</b> sedang dipilih, gelombang yang dijalankan pada animasi dan grafik adalah:</p>
       ${eq(`${u1}<sub>,ragam ${mIdx + 1}</sub>(t) = ${U1mode}`, 'mode-focus')}
       ${eq(`${u2}<sub>,ragam ${mIdx + 1}</sub>(t) = ${U2mode}`, 'mode-focus')}`
    : '';

  const step4 = `
    <p class="sub-h">4.1 Indikator awal &amp; pertambahan panjang pegas di <i>t</i> = 0</p>
    <p>Kondisi awal aktif: ${u1}(0) = ${nf(I.u1)}, &nbsp;${u1}′(0) = ${nf(I.v1)}, &nbsp;${u2}(0) = ${nf(I.u2)}, &nbsp;${u2}′(0) = ${nf(I.v2)} (pertambahan pegas awal: Δ<i>L</i><sub>1</sub>(0) = ${nf(dl1_0)} m, Δ<i>L</i><sub>2</sub>(0) = ${nf(dl2_0)} m). Dari persamaan (1) di <i>t</i> = 0 diperoleh:</p>
    ${eq(`${u1}″(0) = (−${nf(K)}·${nf(I.u1)} + ${nf(k2)}·${nf(I.u2)}) / ${nf(m1)} = ${nf(u1pp)} &nbsp;&nbsp;|&nbsp;&nbsp; ${u1}‴(0) = (−${nf(K)}·${nf(I.v1)} + ${nf(k2)}·${nf(I.v2)}) / ${nf(m1)} = ${nf(u1ppp)}`)}
    <p class="sub-h">4.2 Menentukan konstanta integrasi <i>c</i><sub>1</sub>, <i>c</i><sub>2</sub>, <i>c</i><sub>3</sub>, <i>c</i><sub>4</sub></p>
    <p>Substitusi keempat syarat awal membentuk sistem linear terpisah untuk (<i>c</i><sub>1</sub>, <i>c</i><sub>3</sub>) dan (<i>c</i><sub>2</sub>, <i>c</i><sub>4</sub>):</p>
    ${eq(`${cs[0]} + ${cs[2]} = ${nf(I.u1)}, &nbsp;&nbsp; −${cf(nf(s[0]))}${cs[0]} − ${nf(s[1])}${cs[2]} = ${nf(u1pp)} &nbsp;⇒&nbsp; ${cs[0]} = ${nf(A[0])}, &nbsp;${cs[2]} = ${nf(A[1])}`)}
    ${eq(`${cf(W[0])}${cs[1]} + ${W[1]}${cs[3]} = ${nf(I.v1)}, &nbsp;&nbsp; −${cf(cube(s[0]))}${cs[1]} − ${cube(s[1])}${cs[3]} = ${nf(u1ppp)} &nbsp;⇒&nbsp; ${cs[1]} = ${nf(B[0])}, &nbsp;${cs[3]} = ${nf(B[1])}`)}
    <p class="sub-h">4.3 Persamaan solusi khusus</p>
    ${eq(`${u1}(t) = ${U1t}`, 'fin')}
    ${eq(`${u2}(t) = ${U2t}`, 'fin')}
    <p>Verifikasi di <i>t</i> = 0: ${u1}(0) = ${nf(e0.u1)}, ${u1}′(0) = ${nf(e0.v1)}, ${u2}(0) = ${nf(e0.u2)}, ${u2}′(0) = ${nf(e0.v2)}.</p>
    ${modeHighlight}`;

  const rows = [0, 1]
    .map(i => {
      const dim = singleMode && !mask[i] ? ' class="dim"' : '';
      return `<tr${dim}>
        <td><b>Ragam ${i + 1}</b></td>
        <td>${W[i]}${W[i].startsWith('√') ? ' ≈ ' + nf(w[i]) : ''}</td>
        <td>${nf(w[i] / (2 * Math.PI))}</td>
        <td>${nf((2 * Math.PI) / w[i])}</td>
        <td>${nf(rho[i])}</td>
        <td>${rho[i] > 0 ? 'Sefase (searah)' : 'Berlawanan fase'}</td>
      </tr>`;
    })
    .join('');

  const modeDesc = i =>
    rho[i] > 0
      ? `kedua massa bergerak searah (sefase) dengan simpangan <i>m</i><sub>2</sub> sebesar ${nf(Math.abs(rho[i]))}× simpangan <i>m</i><sub>1</sub>.`
      : `kedua massa bergerak berlawanan arah (satu naik, satu turun) dengan simpangan <i>m</i><sub>1</sub> sebesar ${nf(1 / Math.abs(rho[i]))}× simpangan <i>m</i><sub>2</sub>.`;

  const statusText =
    active.length === 1
      ? `Pada indikator awal saat ini, hanya <b>Ragam ${active[0] + 1}</b> yang aktif sehingga sistem berosilasi harmonik tunggal dengan ω = ${W[active[0]]} rad/s.`
      : active.length === 2
      ? 'Pada indikator awal saat ini, <b>kedua ragam aktif bersamaan</b> sehingga gerak massa merupakan superposisi dua frekuensi alami berbeda.'
      : 'Semua indikator awal bernilai nol sehingga sistem diam di posisi setimbang.';

  const step5 = `
    <table class="modes">
      <tr><th>Ragam</th><th>ω (rad/s)</th><th>f (Hz)</th><th>T (s)</th><th>u₂ / u₁ = ρ</th><th>Hubungan Fase</th></tr>
      ${rows}
    </table>
    <p><b>1. Ragam 1 (ω<sub>1</sub> = ${W[0]} rad/s):</b> ${modeDesc(0)}</p>
    <p><b>2. Ragam 2 (ω<sub>2</sub> = ${W[1]} rad/s):</b> ${modeDesc(1)}</p>
    <p>${statusText}</p>
    <p class="sub-h">Verifikasi Numerik (Metode Runge-Kutta Orde 4)</p>
    <p>Perbandingan solusi analitik di atas terhadap integrasi numerik RK4 langsung dari sistem persamaan diferensial (Δ<i>t</i> = 0,002 s selama ${ST.Tg.toFixed(1)} s) menghasilkan galat maksimum:</p>
    ${eq(`max |u<sub>analitik</sub> − u<sub>RK4</sub>| = ${rkErr.toExponential(1)} m`)}`;

  return (
    step(1, 'Langkah 1', 'Dipengaruhi: m, k', 'Model Matematika & Persamaan Gerak', step1, true) +
    step(2, 'Langkah 2', 'Dipengaruhi: m, k', 'Eliminasi & Persamaan Karakteristik', step2, false) +
    step(3, 'Langkah 3', 'Dipengaruhi: m, k', 'Solusi Umum Sistem', step3, false) +
    step(4, 'Langkah 4', 'Dipengaruhi: kondisi awal & ragam', 'Kondisi Awal & Solusi Khusus', step4, true) +
    step(5, 'Langkah 5', 'Dipengaruhi: semua indikator', 'Analisis Ragam Getar & Verifikasi Numerik', step5, false)
  );
}