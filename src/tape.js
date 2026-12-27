// What happened in the jump, thirty times a second, and which parts of it are worth seeing again.
// header:  0 time, 1 world clock, 2 score, 3 nearest rock, 4 mode (0 plane, 1 free fall, 2 wingsuit, 3 opening, 4 canopy, 5 ground), 5 plane there, 6–8 its place, 9–12 its rotation, 13 front of the avalanche, 14 its speed, 15 height above the ground
// a person: 0 there, 1–3 place, 4–7 rotation, 8–75 seventeen bones, 76 cloth, 77 canopy there, 78–83 its state, 84–86 its place, 87–90 its rotation
export const HD = 16, PB = 91; const MAX = 14000, QP = [4, 87]; for (let i = 0; i < 17; i++) QP.push(8 + i * 4); const isQ = new Uint8Array(PB); for (const q of QP) isQ.fill(1, q, q + 4);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function qmix(A, B, k, o, i) { let d = 0, l = 0; for (let j = 0; j < 4; j++) d += A[i + j] * B[i + j]; const s = d < 0 ? -1 : 1; for (let j = 0; j < 4; j++) { const v = o[i + j] = A[i + j] + (B[i + j] * s - A[i + j]) * k; l += v * v; } l = Math.sqrt(l); if (l > 1e-6) for (let j = 0; j < 4; j++) o[i + j] /= l; else for (let j = 0; j < 4; j++) o[i + j] = A[i + j]; }
export class Tape {
  constructor() { this.reset(false); }
  reset(wing) { this.f = []; this.wing = wing; this.who = []; this.i = 0; this._m = null; }
  get long() { return this.f.length ? this.f.at(-1)[0] - this.f[0][0] : 0; }
  push(F) { const f = this.f; f.push(F); this._m = null; if (F[4] < .5) while (F[0] - f[0][0] > 2.5) f.shift(); if (f.length > MAX) this.f = f.filter((_, i) => i % 2 === 0); }
  at(t, o = this.o ||= new Float32Array(HD + PB * 5)) {
    const f = this.f, n = f.length; if (!n) return null; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (f[m][0] <= t) a = m; else b = m; } const A = f[a], B = f[b], k = a === b ? 0 : clamp((t - A[0]) / Math.max(1e-6, B[0] - A[0]), 0, 1), N = k < .5 ? A : B; o.fill(0);
    for (let i = 0; i < HD; i++) o[i] = i > 8 && i < 13 ? 0 : i === 4 || i === 5 ? N[i] : A[i] + (B[i] - A[i]) * k; qmix(A, B, k, o, 9);
    for (let p = HD; p < o.length && (p < A.length || p < B.length); p += PB) {
      const x = A[p] && p < A.length, y = B[p] && p < B.length, far = !x || !y || Math.hypot(B[p + 1] - A[p + 1], B[p + 2] - A[p + 2], B[p + 3] - A[p + 3]) > 60; if (far) { if (N[p] && p < N.length) for (let i = 0; i < PB; i++) o[p + i] = N[p + i]; continue; }
      for (let i = 0; i < PB; i++) if (!isQ[i]) o[p + i] = i === 77 || !A[p + 77] !== !B[p + 77] && i > 76 && i < 87 ? N[p + i] : A[p + i] + (B[p + i] - A[p + i]) * k; for (const q of QP) qmix(A, B, k, o, p + q);
    } return o;
  }
  // when the jumper left, opened the canopy and touched the ground
  marks() { if (this._m) return this._m; const f = this.f, first = (g) => f.find(g)?.[0], end = f.at(-1)?.[0] ?? 0, land = first((F) => F[4] > 4.5) ?? end; return this._m = { start: f[0]?.[0] ?? 0, exit: first((F) => F[4] > .5) ?? 0, open: first((F) => F[4] > 2.5 && F[4] < 4.5) ?? null, land, end }; }
  near(a, b) { let m = 1e4; for (const F of this.f) if (F[0] >= a && F[0] <= b) m = Math.min(m, F[3]); return m; }
  gain(a, b) { const s = (t) => { const f = this.f; let l = 0, h = f.length - 1; while (h - l > 1) { const m = (l + h) >> 1; if (f[m][0] <= t) l = m; else h = m; } return f[l][2]; }; return s(b) - s(a); }
}
// a shot: from a to b on the tape, v: how fast, k: which camera
export const span = (L) => L.reduce((s, x) => s + (x.b - x.a) / x.v, 0);
export function seekAt(L, o) { for (let i = 0; i < L.length; i++) { const d = (L[i].b - L[i].a) / L[i].v; if (o < d || i === L.length - 1) return { i, t: Math.min(L[i].b, L[i].a + o * L[i].v) }; o -= d; } return { i: 0, t: 0 }; }
const AIR = { true: ['pass', 'chase', 'front', 'pass', 'helmet', 'side'], false: ['front', 'orbit', 'side', 'chase'] };
// the most exciting parts, total seconds together
export function best(T, total = 15) {
  if (T.f.length < 10) return []; const m = T.marks(), L = [], add = (a, b, k) => { a = Math.max(a, m.start); b = Math.min(b, m.end); if (b - a > .2) L.push({ a, b, k, v: 1, near: T.near(a, Math.min(b, m.land)) }); }, len = m.end - m.start; if (len <= total) { const v = Math.max(.5, Math.min(1, len / total)), n = Math.max(1, Math.round(len / 3)), W = AIR[T.wing]; for (let i = 0; i < n; i++) { add(m.start + len * i / n, m.start + len * (i + 1) / n, i === 0 ? 'exit' : i === n - 1 ? 'ground' : W[i % W.length]); } for (const s of L) s.v = v; return L; }
  add(m.exit - .4, m.exit + 2.1, 'exit'); add(m.land - 1.9, m.land + 1.3, 'ground'); if (m.open !== null && m.open > m.exit + 2.6 && m.open < m.land - 4.5) add(m.open - .3, m.open + 1.8, 'open');
  // the rest goes to the moments with the most points and the nearest rock
  let left = total - span(L); const n = Math.max(1, Math.round(left / 2.4)), w = left / n, C = []; for (let a = m.exit + 2.1; a + w < m.land - 1.9; a += .25) { const near = T.near(a, a + w); C.push({ a, b: a + w, s: T.gain(a, a + w) + (T.wing ? Math.max(0, 1 - near / 45) * 260 : 0) + (m.open === null || a < m.open ? 25 : 0) }); }
  C.sort((x, y) => y.s - x.s || x.a - y.a); const free = (c) => L.every((s) => c.b <= s.a + 1e-6 || c.a >= s.b - 1e-6); let i = 0; for (const c of C) { if (left < w - .01) break; if (!free(c)) continue; const can = m.open !== null && c.a > m.open; add(c.a, c.b, can ? ['front', 'orbit'][i % 2] : AIR[T.wing][i % AIR[T.wing].length]); left -= w; i++; }
  L.sort((x, y) => x.a - y.a); if (left > .1) { const v = Math.max(.5, span(L) / total); for (const s of L) s.v = v; } return L;
}
// the whole jump: the canopy part, where little happens, is sped up
export function reel(T) {
  if (T.f.length < 10) return []; const m = T.marks(), L = []; let c = 0; const cut = (a, b, d, K, v = 1) => { if (b - a < .3) { if (L.length && b > a) L.at(-1).b = b; return; } const D = []; let s = 0; do { const k = K[c++ % K.length], w = k === 'pass' ? d * .55 : k === 'helmet' ? d * .75 : d; D.push([k, w]); s += w; } while (s < (b - a) / v - d * .4); let t = a; for (const [k, w] of D) { const e = t + w / s * (b - a); L.push({ a: t, b: e, k, v }); t = e; } L.at(-1).b = b; };
  const l0 = Math.max(m.exit, m.land - 6), e1 = Math.min(m.exit + 2.2, l0), op = m.open !== null && m.open < l0 - 3 ? m.open : null; cut(Math.max(m.start, m.exit - 1.4), e1, 9, ['exit']); cut(e1, op === null ? l0 : op - .3, 4.6, AIR[T.wing]); if (op !== null) { cut(op - .3, op + 2.6, 9, ['open']); c = 0; const d = l0 - op - 2.6; cut(op + 2.6, l0, 6, ['orbit', 'front', 'chase', 'side'], clamp(d / 24, 1, 8)); } cut(l0, m.end, 99, ['ground']); return L;
}
