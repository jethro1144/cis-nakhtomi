import test from 'node:test'; import assert from 'node:assert/strict';
import { Tape, HD, PB, best, reel, span, seekAt } from '../src/tape.js';

// a wingsuit jump: 2 s on the edge, 60 s of flight with one close pass at 40 s, 50 s of canopy, 4.6 s on the ground
function jump({ fly = 60, can = 50, step = 1 / 30, hot = 40 } = {}) {
  const T = new Tape(); T.reset(true); let score = 0; const end = 2 + fly + can + 4.6; for (let t = 0; t < end; t += step) {
    const F = new Float32Array(HD + PB), m = t < 2 ? 0 : t < 2 + fly ? 2 : can && t < 2 + fly + 2 ? 3 : t < 2 + fly + can ? 4 : 5, near = Math.abs(t - hot) < 1.5 ? 8 : 90; if (near < 60 && m === 2) score += 20; F[0] = t; F[2] = score; F[3] = near; F[4] = m; F[HD] = 1; F[HD + 3] = t * 50; F[HD + 7] = 1; for (let i = 0; i < 17; i++) F[HD + 8 + i * 4 + 3] = 1; F[HD + 90] = 1; T.push(F);
  } return T;
}
const seq = (L) => { for (let i = 0; i < L.length; i++) { assert.ok(L[i].b > L[i].a, 'every shot has a length'); if (i) assert.ok(L[i].a >= L[i - 1].b - 1e-6, `shot ${i} starts before the last one ended`); } };
test('the tape gives the moment between two frames', () => {
  const T = jump(), o = T.at(30.017); assert.ok(Math.abs(o[HD + 3] - 30.017 * 50) < .02); assert.ok(Math.abs(Math.hypot(o[HD + 4], o[HD + 5], o[HD + 6], o[HD + 7]) - 1) < 1e-5); assert.ok(T.at(-5)[HD] === 1); assert.ok(T.at(1e4)[0] > 110);
});
test('two opposite signs of one rotation are the same rotation', () => {
  const T = new Tape(); T.reset(false); for (const [t, s] of [[0, 1], [1, -1]]) { const F = new Float32Array(HD + PB); F[0] = t; F[4] = 1; F[HD] = 1; F[HD + 7] = s; T.push(F); } assert.ok(Math.abs(Math.abs(T.at(.5)[HD + 7]) - 1) < 1e-6);
});
test('a jump of the position is not smoothed over, and a friend who is not there yet stays hidden', () => {
  const T = new Tape(); T.reset(true); const A = new Float32Array(HD + PB), B = new Float32Array(HD + PB * 2); A[4] = B[4] = 2; A[HD] = B[HD] = 1; B[0] = 1; B[HD + 1] = 500; B[HD + PB] = 1; B[HD + PB + 1] = 7; T.push(A); T.push(B); assert.equal(T.at(.4)[HD + 1], 0); assert.equal(T.at(.6)[HD + 1], 500); assert.equal(T.at(.4)[HD + PB], 0); assert.equal(T.at(.6)[HD + PB + 1], 7);
});
test('only the last seconds before the jump are kept, and a long jump does not fill the memory', () => {
  const T = new Tape(); T.reset(true); for (let i = 0; i < 9000; i++) { const F = new Float32Array(HD + PB); F[0] = i / 30; T.push(F); } assert.ok(T.f.length < 100, String(T.f.length)); const L = jump({ fly: 200, can: 700 }); assert.ok(L.f.length <= 14000); assert.ok(Math.abs(L.at(500)[HD + 3] - 25000) < 1);
});
test('the video lasts 15 seconds and has the exit, the closest pass, the opening and the landing', () => {
  for (const o of [{}, { fly: 90, can: 120, hot: 70 }, { fly: 20, can: 20, hot: 12 }]) { const T = jump(o), L = best(T, 15), m = T.marks(); seq(L); assert.ok(Math.abs(span(L) - 15) < .11, `${span(L)}`); const has = (t) => L.some((s) => s.a <= t && s.b >= t); assert.ok(has(m.exit + .5)); assert.ok(has(o.hot || 40), 'the close pass'); assert.ok(has(m.open + .5)); assert.ok(has(m.land)); }
});
test('a crash after a few seconds still gives a video', () => { for (const fly of [3, 6, 11]) { const T = jump({ fly, can: 0, hot: 4 }), L = best(T, 15); seq(L); assert.ok(span(L) > 6 && span(L) <= 15.1, `${fly}: ${span(L)}`); assert.ok(L.every((s) => s.v >= .5)); assert.ok(L.at(-1).b > T.marks().land); } assert.deepEqual(best(new Tape(), 15), []); });
test('the whole jump is shown without gaps and the calm part is sped up', () => {
  const T = jump({ can: 200 }), L = reel(T), m = T.marks(); seq(L); for (let i = 1; i < L.length; i++) assert.ok(L[i].a - L[i - 1].b < .01, 'no gap'); assert.ok(L[0].a <= m.exit); assert.ok(L.at(-1).b >= m.end - .05); assert.ok(L.some((s) => s.v > 3)); assert.ok(span(L) < 130, `${span(L)}`); assert.ok(L.filter((s) => s.a < m.open).every((s) => s.v === 1));
});
test('a place on the slider is a moment of the jump', () => { const L = [{ a: 0, b: 4, v: 1 }, { a: 10, b: 20, v: 5 }]; assert.deepEqual(seekAt(L, 2), { i: 0, t: 2 }); assert.deepEqual(seekAt(L, 5), { i: 1, t: 15 }); assert.deepEqual(seekAt(L, 99), { i: 1, t: 20 }); });
