import test from 'node:test'; import assert from 'node:assert/strict';
import { fit, pickType } from '../src/video.js';
test('the video is wide on a computer and tall on a phone', () => {
  assert.deepEqual(fit(1920, 1080), { w: 1280, h: 720, sx: 0, sy: 0, sw: 1920, sh: 1080 }); const p = fit(750, 1624); assert.equal(p.w, 720); assert.equal(p.h, 1280); assert.ok(p.sy > 100 && p.sx === 0); const u = fit(3440, 1440); assert.equal(u.w, 1280); assert.ok(u.sx > 400);
  for (const [w, h] of [[1000, 1000], [820, 1180], [1024, 768], [1366, 641]]) { const f = fit(w, h); assert.ok(f.w % 2 === 0 && f.h % 2 === 0 && f.w <= 1280 && f.h <= 1280, JSON.stringify(f)); assert.ok(Math.abs(f.sw / f.sh - f.w / f.h) < .01); }
});
test('mp4 comes first, webm is the fallback', () => { assert.match(pickType(() => true), /mp4/); assert.match(pickType((t) => /webm/.test(t)), /webm/); assert.equal(pickType(() => false), ''); });
