import test from 'node:test'; import assert from 'node:assert/strict';
import { bar, MODES, SCALE } from '../src/music.js';
const inScale = (f) => SCALE.includes(((f % 12) + 12) % 12);
test('every bar stays inside its metre and in the scale', () => {
  for (const m in MODES) for (let i = 0; i < 40; i++) for (const h of [0, .5, 1]) for (const o of bar(m, i, h)) { assert.ok(o.s >= 0 && o.s < MODES[m].n, m); assert.ok(o.g > 0 && o.g <= 1.05, `${m} ${o.k} ${o.g}`); if (o.k !== 'dum' && o.k !== 'tek') assert.ok(inScale(o.f), `${m} bar ${i}: ${o.k} ${o.f}`); }
});
test('a wilder flight has more notes, the canopy has no drum', () => {
  const n = (m, h) => { let k = 0; for (let i = 0; i < 16; i++) k += bar(m, i, h).length; return k; };
  assert.ok(n('wing', 1) > n('wing', 0) * 1.3); assert.ok(n('free', 1) > n('free', 0)); for (let i = 0; i < 20; i++) assert.ok(!bar('canopy', i, 1).some((o) => o.k === 'dum'));
});
test('the same bar is always the same, so the friends hear one tune', () => { assert.deepEqual(bar('wing', 7, .4), bar('wing', 7, .4)); assert.notDeepEqual(bar('wing', 7, .4), bar('wing', 8, .4)); });
test('an unknown mode plays the menu tune', () => assert.deepEqual(bar('nothing', 3, 0).filter((o) => o.k === 'choir'), bar('menu', 3, 0).filter((o) => o.k === 'choir')));
