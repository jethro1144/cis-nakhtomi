import test from 'node:test'; import assert from 'node:assert/strict';
import { parcels } from '../src/parcel.js';

const row = (i) => ['abcdefghijkl' + (i % 90 + 10), 'შშშშშშშშშშშშშშშშ', 29999, 14, 'cumulus', 9000, 199.99, 99999.99, 60, 5, 1798300000000], state = { t: 99999999.9, b: Array(51).fill(-12.34), p: [-99999.99, 9999.99, -99999.99] };
const player = (slow) => ({ id: 'abcdefghjk', n: 1, m: slow ? { s: state, i: { n: 'შშშშშშშშშშშშშშშშ' }, r: Array.from({ length: 32 }, (_, i) => row(i)) } : { s: state } }), size = (d) => new TextEncoder().encode(JSON.stringify(d)).length;

test('full record tables of five players fit the message limit', () => {
  const ps = Array.from({ length: 5 }, () => player(true)), ids = ps.map((q) => q.id); assert.ok(size({ ps, ids }) > 16300, 'together they are too big');
  const L = parcels(ps, ids); assert.equal(L.length, 5); assert.deepEqual(L.flatMap((d) => d.ps), ps); for (const d of L) { assert.ok(size(d) < 16300, size(d)); assert.deepEqual(d.ids, ids); }
});
test('ordinary state of everybody goes in one message', () => {
  const ps = Array.from({ length: 5 }, () => player(false)), L = parcels(ps, []); assert.equal(L.length, 1); assert.ok(size(L[0]) < 16300);
});
