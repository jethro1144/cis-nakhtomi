import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, fit, standings, pace, wantGap, edge, A0, A_END, FIGS, figure, slotOf, figPts, victim, catchPts, CAUGHT } from '../src/modes.js';

test('a mode must fit the map; junk from other pages becomes a free jump', () => {
  assert.equal(fit('race', true), 'race'); assert.equal(fit('race', false), 'free'); assert.equal(fit('form', false), 'form'); assert.equal(fit('resc', true), 'free');
  for (const x of ['zz', '__proto__', 'constructor', null, 5, {}, undefined]) assert.equal(fit(x, true), 'free'); for (const k in GAMES) assert.ok(GAMES[k].n);
});
test('race order: finished by time, then the one who is further down, the crashed last', () => {
  const L = [{ id: 'a', t: 0, s: 900 }, { id: 'b', t: 80, s: 100 }, { id: 'c', t: 75, s: 300 }, { id: 'd', t: 0, s: 400 }, { id: 'e', t: 0, s: 50, out: 1 }];
  assert.deepEqual(standings(L).map((x) => x.id), ['c', 'b', 'd', 'a', 'e']); assert.equal(L[0].id, 'a');
});
// flies away from the avalanche at a constant speed, like a real flight: slow in the first seconds
const chase = (speed) => { let s = A0, p = 5290, t = 0, min = 1e9, pts = 0; const dt = .05; while (p > 620 && t < 200) { t += dt; p -= dt * speed * Math.min(1, t / 12); const g = s - p; if (t > 8) min = Math.min(min, g); pts += edge(g) * dt; if (g < CAUGHT) return { caught: 1, t, p }; s -= pace(g, t, s) * dt; } return { min, pts, t, s }; };
test('avalanche: an ordinary flight survives with the front close behind, a slow one does not', () => {
  for (const v of [50, 58, 66, 74]) { const r = chase(v); assert.ok(!r.caught, v + ' m/s should get away'); assert.ok(r.min < 180 && r.min > 20, `${v}: ${r.min}`); } assert.ok(chase(50).pts > chase(58).pts && chase(58).pts > chase(70).pts, 'the edge pays more');
  assert.ok(chase(37).caught, '37 m/s is too slow'); assert.ok(chase(30).caught);
});
test('avalanche: it stops before the landing field and never runs backwards', () => { let s = A0; for (let t = 0; t < 400; t += .05) { const v = pace(500, t, s); assert.ok(v >= 0 && v <= 82); s -= v * .05; } assert.ok(s >= A_END - 1 && s < A_END + 40, String(s)); assert.ok(wantGap(0) > wantGap(80)); });
test('figures: nobody shares a place, and there is room for everyone', () => {
  for (const f of FIGS) for (let n = 2; n <= 5; n++) { const P = Array.from({ length: n }, (_, k) => f.p(k, n)); for (let a = 0; a < n; a++) { assert.ok(P[a].every(Number.isFinite), f.n); assert.ok(Math.hypot(P[a][0], P[a][1]) < 4.5, f.n + n); for (let b = 0; b < a; b++) assert.ok(Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) > 1.2, `${f.n} n=${n}: ${a},${b}`); } }
});
test('figures: every player gets a different place, and a new one next time', () => { for (let n = 2; n <= 5; n++) for (let i = 0; i < 9; i++) { assert.equal(new Set(Array.from({ length: n }, (_, k) => slotOf(i, k, n))).size, n); assert.notEqual(slotOf(i, 0, n), slotOf(i + 1, 0, n)); } assert.notEqual(figure(0, 3).n, figure(1, 3).n); assert.ok(figure(2, -7).n); assert.ok(figPts(1) > figPts(6) && figPts(60) > 0); });
test('rescue: the turn goes round, an early catch pays more', () => { assert.deepEqual([0, 1, 2, 3].map((r) => victim(r, 3)), [0, 1, 2, 0]); assert.equal(victim(4, 1), -1); assert.ok(catchPts(3000) > catchPts(900)); assert.equal(catchPts(100), 700); });
