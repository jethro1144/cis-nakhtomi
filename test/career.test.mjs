import test from 'node:test';
import assert from 'node:assert/strict';
import { Career, MISSIONS, LIC, KEEP } from '../src/career.js';
import { PLACES, WEATHER, isWing } from '../src/data.js';

const mem = (v) => { const m = new Map(v ? [['skydive-career', v]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, x) => m.set(k, x) }; };
// a jump that is good at everything on the map of the mission
const perfect = (m) => ({ place: m.env.place, wx: m.env.weather || 'clear', night: (m.env.time ?? 14) > 20, can: m.env.can || 'std', tgt: m.env.tgt || 0, alt: 4000, grade: 0, d: 1, deck: true, score: 20000, gates: 40, streak: 40, kinds: 4, open: 250, lift: 500, swoop: 800, v: 400, arch: 9, cable: 9, hard: 9, birds: 9, ball: 9, nerve: 99 });
// only just good enough
const plain = (m) => ({ ...perfect(m), grade: m.c.g, ball: m.c.ball ? 9 : 0 });

test('thirty missions in four levels, every id once, every place exists', () => {
  assert.equal(MISSIONS.length, 30); assert.deepEqual([0, 1, 2, 3].map((l) => MISSIONS.filter((m) => m.l === l).length), [8, 8, 7, 7]); assert.equal(new Set(MISSIONS.map((m) => m.id)).size, 30);
  for (const m of MISSIONS) { assert.ok(PLACES[m.env.place], m.id); assert.ok(m.n && m.d, m.id); if (m.env.weather) assert.ok(WEATHER[m.env.weather], m.id); if (m.env.tgt) assert.ok(PLACES[m.env.place].mv, m.id + ' needs a moving target'); for (const k in m.env) assert.ok(KEEP.includes(k), m.id + ' sets ' + k); for (const k in m.c) if (['lift', 'swoop', 'open', 'ball'].includes(k)) assert.ok(!isWing(m.env.place), m.id); for (const k in m.c) if (['arch', 'cable', 'hard', 'nerve', 'v'].includes(k)) assert.ok(isWing(m.env.place), m.id); }
});
test('a licence comes after enough missions, and only then the next level opens', () => {
  const c = new Career(mem()); assert.equal(c.level, 0); const A = MISSIONS.filter((m) => m.l === 0); let lic = -1;
  A.slice(0, LIC[0].need).forEach((m, i) => { assert.equal(c.level, 0); const j = c.judge(plain(m)); assert.ok(j.done.some((x) => x.id === m.id), m.id); lic = j.lic; void i; });
  assert.equal(lic, 0); assert.equal(c.level, 1); assert.ok(c.open(MISSIONS.find((m) => m.l === 1))); assert.ok(!c.open(MISSIONS.find((m) => m.l === 2)));
});
test('every mission can be done, one after another, up to the last licence', () => { const c = new Career(mem()); for (const m of MISSIONS) c.judge(perfect(m)); assert.equal(c.count, 30); assert.equal(c.level, 4); assert.equal(c.next(), undefined); });
test('a mission of a closed level is not counted', () => { const c = new Career(mem()), m = MISSIONS.find((x) => x.l === 3); assert.equal(c.judge(perfect(m)).done.length, 0); });
test('a crash never completes a mission, the wrong map neither', () => { const c = new Career(mem()); for (const m of MISSIONS.filter((x) => x.l === 0)) { assert.equal(c.judge({ ...perfect(m), grade: 4 }).done.length, 0, m.id); assert.ok(!c.ok(m, { ...perfect(m), place: (m.env.place + 1) % 15 })); } });
const first = plain(MISSIONS[0]);
test('the same mission counts once, one jump may finish two', () => { const c = new Career(mem()); assert.equal(c.judge(first).done.length, 1); assert.equal(c.judge(first).done.length, 0); assert.equal(c.count, 1); assert.deepEqual(new Career(mem()).judge(perfect(MISSIONS[0])).done.map((m) => m.id), ['a1', 'a2', 'a7']); });
test('progress is kept, broken storage is ignored', () => {
  const s = mem(), c = new Career(s); c.judge(first); assert.ok(new Career(s).has(MISSIONS[0].id)); assert.equal(new Career(mem('{broken')).count, 0); assert.equal(new Career(mem('{"done":["zz",5,"a1","a1"]}')).count, 1);
  const no = { getItem() { throw new Error('private'); }, setItem() { throw new Error('private'); } }; const p = new Career(no); p.judge(first); assert.equal(p.count, 1);
});
test('live progress lists what can be seen in the air', () => { const c = new Career(mem()), m = MISSIONS.find((x) => x.c.gates); const L = c.live(m, { ...perfect(m), gates: 2 }); assert.ok(L.some((x) => x.t.includes('2 / ' + m.c.gates) && !x.ok)); assert.ok(c.live(m, perfect(m)).every((x) => x.ok || x.end)); });
