import test from 'node:test'; import assert from 'node:assert/strict';
import { axis, mix, nearest, keyOf, padNames } from '../src/pad.js';

const P = (o = {}) => ({ x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0, ...o }), I = (o = {}) => ({ turn: 0, pitch: 0, dive: 0, boost: 0, turn2: 0, brake: 0, riser: 0, ...o });
test('a resting stick does nothing, a full one gives everything', () => {
  assert.equal(axis(.1), 0); assert.equal(axis(-.12), 0); assert.equal(axis(1), 1); assert.equal(axis(-1), -1); assert.ok(axis(.5) > .1 && axis(.5) < .5); assert.equal(axis(NaN), 0); assert.equal(axis(undefined), 0);
});
test('in the air the stick turns and the triggers dive and slow down', () => {
  let i = I(); mix(i, P({ x: 1, y: -1 }), 'wing'); assert.equal(i.turn, 1); assert.equal(i.pitch, 1);
  i = I(); mix(i, P({ rt: 1 }), 'free'); assert.equal(i.dive, 1); i = I(); mix(i, P({ lt: 1 }), 'free'); assert.equal(i.pitch, -1);
  i = I({ turn: 1 }); mix(i, P({ x: 1 }), 'wing'); assert.equal(i.turn, 1, 'the keyboard and the stick together stay within the limit');
});
test('under the canopy each trigger is one brake line', () => {
  const pull = (o) => { const i = I(); mix(i, P(o), 'canopy'); const c = (v) => Math.max(0, Math.min(1, v)); return [c(i.brake + Math.max(0, i.turn2)), c(i.brake + Math.max(0, -i.turn2))]; };
  assert.deepEqual(pull({ lt: 1 }), [1, 0]); assert.deepEqual(pull({ rt: 1 }), [0, 1]); assert.deepEqual(pull({ lt: 1, rt: 1 }), [1, 1]); assert.deepEqual(pull({ x: -1 }), [1, 0]); assert.deepEqual(pull({ y: 1 }), [1, 1]);
});
test('the menu moves to the nearest button in that direction', () => {
  const R = [[0, 0, 100, 40], [0, 60, 100, 100], [140, 0, 240, 40], [500, 300, 600, 340]];
  assert.equal(nearest(R[0], R, 1, 0), 2); assert.equal(nearest(R[0], R, 0, 1), 1); assert.equal(nearest(R[1], R, 0, -1), 0); assert.equal(nearest(R[0], R, -1, 0), -1); assert.equal(nearest(R[2], R, 0, 1), 1);
});
test('one button means what the moment needs', () => {
  assert.equal(keyOf(0, 'free'), 'Space'); assert.equal(keyOf(1, 'wing'), 'KeyC'); assert.equal(keyOf(1, 'free'), 'KeyG'); assert.equal(keyOf(0, 'done'), 'Enter'); assert.equal(keyOf(1, 'done'), 'Escape'); assert.equal(keyOf(99, 'free'), null);
});
test('the help shows the buttons of the gamepad', () => {
  assert.deepEqual(padNames([['Space', 'x'], ['A D', 'y'], ['თაგვი', 'z'], ['1–8', 'w']]), [['A', 'x'], ['L ↔', 'y'], ['R', 'z']]);
});
