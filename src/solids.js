// Things with an overhang (arches, bridges, cables, cabins, balloons) do not fit into the height field.
// They are drawn as meshes and collide as capsules: a segment with a radius. A sphere is a capsule of length zero.
import * as THREE from 'three';
const V = THREE.Vector3, d = new V(), w = new V();
export class Solids {
  constructor() { this.l = []; }
  clear(tag) { this.l = tag ? this.l.filter((c) => c.tag !== tag) : []; }
  add(a, b, r, tag, o = {}) { const c = { a, b, r, tag, ...o }; this.l.push(c); return c; }
  // distance from p to the surface of one capsule; the nearest point of its axis is left in w
  dist(c, p) { d.subVectors(c.b, c.a); const l = d.lengthSq(), k = l > 1e-6 ? Math.min(1, Math.max(0, w.subVectors(p, c.a).dot(d) / l)) : 0; w.copy(c.a).addScaledVector(d, k); return w.distanceTo(p) - c.r; }
  hit(p, r) { for (const c of this.l) { if (Math.abs(p.y - (c.a.y + c.b.y) / 2) > Math.abs(c.a.y - c.b.y) / 2 + c.r + r) continue; if (this.dist(c, p) < r) { const n = p.clone().sub(w); return { c, n: n.lengthSq() > 1e-6 ? n.normalize() : n.set(0, 1, 0), at: w.clone() }; } } return null; }
  near(p, tag) { let m = 1e4; for (const c of this.l) if (!tag || c.tag === tag) m = Math.min(m, this.dist(c, p)); return Math.max(0, m); }
}
