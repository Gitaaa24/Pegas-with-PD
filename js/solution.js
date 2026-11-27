/* =====================================================================
 * solution.js — PENYELESAIAN ANALITIK + VERIFIKASI NUMERIK (tanpa DOM)
 * ===================================================================== */
function checkInputs(P, I) {
  for (const [k, v] of Object.entries(P)) {
    if (!Number.isFinite(v) || v <= 0) return `Parameter ${k} harus berupa angka positif (> 0).`;
  }
  for (const [k, v] of Object.entries(I)) {
    if (!Number.isFinite(v)) return `Kondisi awal ${k} harus berupa angka yang valid.`;
  }
  return null;
}

function solveSystem(P, I) {
  const { m1, m2, k1, k2 } = P;
  const K = k1 + k2;
  const a = m1 * m2;
  const b = m2 * K + m1 * k2;
  const c = k1 * k2;
  const D = b * b - 4 * a * c;
  const sq = Math.sqrt(D);

  const s = [(b - sq) / (2 * a), (b + sq) / (2 * a)]; // s_i = w_i^2
  const w = s.map(Math.sqrt);
  const rho = s.map(si => (K - m1 * si) / k2); // u2 = rho * u1 pada tiap ragam

  const u1pp = (-K * I.u1 + k2 * I.u2) / m1;
  const u1ppp = (-K * I.v1 + k2 * I.v2) / m1;

  const A1 = (-u1pp - s[1] * I.u1) / (s[0] - s[1]);
  const A2 = I.u1 - A1;
  const det = w[0] * w[1] ** 3 - w[1] * w[0] ** 3;
  const B1 = (I.v1 * w[1] ** 3 + w[1] * u1ppp) / det;
  const B2 = (-w[0] * u1ppp - w[0] ** 3 * I.v1) / det;

  return { P, I, a, b, c, D, s, w, rho, A: [A1, A2], B: [B1, B2], u1pp, u1ppp };
}

function evalSol(S, t, mask = [1, 1]) {
  let u1 = 0, u2 = 0, v1 = 0, v2 = 0;
  for (let i = 0; i < 2; i++) {
    if (!mask[i]) continue;
    const w = S.w[i];
    const c = Math.cos(w * t);
    const n = Math.sin(w * t);
    const x = S.A[i] * c + S.B[i] * n;
    const v = w * (-S.A[i] * n + S.B[i] * c);
    u1 += x;
    v1 += v;
    u2 += S.rho[i] * x;
    v2 += S.rho[i] * v;
  }
  return { u1, u2, v1, v2 };
}

function rk4Check(S, T, dt = 0.002) {
  const { m1, m2, k1, k2 } = S.P;
  const K = k1 + k2;
  const f = y => [y[2], y[3], (-K * y[0] + k2 * y[1]) / m1, (-k2 * (y[1] - y[0])) / m2];
  let y = [S.I.u1, S.I.u2, S.I.v1, S.I.v2];
  let err = 0;
  const n = Math.ceil(T / dt);
  const h = T / n;
  const add = (p, q, c) => p.map((x, i) => x + c * q[i]);

  for (let j = 0; j < n; j++) {
    const k1_ = f(y);
    const k2_ = f(add(y, k1_, h / 2));
    const k3_ = f(add(y, k2_, h / 2));
    const k4_ = f(add(y, k3_, h));
    y = y.map((x, i) => x + (h / 6) * (k1_[i] + 2 * k2_[i] + 2 * k3_[i] + k4_[i]));
    const e = evalSol(S, (j + 1) * h);
    err = Math.max(err, Math.abs(e.u1 - y[0]), Math.abs(e.u2 - y[1]));
  }
  return err;
}