// Where accuracy is measured: the painted circle at the origin, or a ship / an iceberg that keeps moving along a circle of open water.
import * as THREE from 'three';
import { mat, merge, M4 } from './mat.js';
import { PLACES } from './data.js';
import { rng, clamp } from './lib.js';

const V = THREE.Vector3, C = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const RING = (x) => `{float d=length(vOb.xz-vec2(${x},0.));if(vN0.y>.9&&d<15.){vec3 w=vec3(.86,.85,.82),r=vec3(.72,.045,.03);diffuseColor.rgb=d<1.6?vec3(.95,.72,.08):d<5.?r:d<8.5?w:d<12.?r:w;}}`;
export class Target {
  constructor(far, sol) {
    this.far = far; this.sol = sol; this.g = new THREE.Group(); this.g.visible = false; far.add(this.g); this.pos = new V(); this.vel = new V(); this.kind = ''; this.y = 0; this.ry = 0; this.c = new V(); this.d = new V(); this.t0 = 0;
  }
  get name() { return { ship: 'გემი', berg: 'აისბერგი' }[this.kind] || 'სამიზნე'; }
  // the nearest circle of deep water that is big enough
  water(ter, r, lim) { // lim: how high the bottom may come (thin ice floes do not stop an iceberg)
    for (let d = 900; d < 5600; d += 150) for (let i = 0; i < 24; i++) { const a = i * .2618 + d, x = Math.cos(a) * d, z = Math.sin(a) * d; let ok = true; for (let j = 0; j < 20 && ok; j++) { const b = j * .31416; for (const q of [-75, 0, 75]) if (ter.height(x + Math.cos(b) * (r + q), z + Math.sin(b) * (r + q)) > lim) { ok = false; break; } } if (ok) return new V(x, 0, z); } return null;
  }
  build(ter, place, on) {
    this.ter = ter; this.sol.clear('deck'); this.g.traverse((o) => o.geometry?.dispose()); this.g.clear(); this.g.visible = false; this.kind = ''; this.pos.set(0, ter.surface(0, 0), 0); this.c.set(0, 0, 0); this.vel.set(0, 0, 0); this.off = 0; const m = PLACES[place].mv; if (!on || !m) return;
    const c = this.water(ter, m.r, m.k === 'ship' ? -4 : 3); if (!c) return; this.c.copy(c); this.r = m.r; this.v = m.v; this.kind = m.k; this.g.visible = true; m.k === 'ship' ? this.ship() : this.berg(place); this.at(0); this.d.set(0, 0, 0);
  }
  add(g, m) { const o = new THREE.Mesh(g, m); o.layers.enable(1); this.g.add(o); return o; }
  ship() {
    this.off = -22; this.y = 10.4; const L = 78, W = 15, N = 26, P = [], I = [], half = (x) => W * clamp((L - x) / 34, 0, 1) ** .55 * (x < -L + 8 ? .86 + .14 * (x + L) / 8 : 1);
    // hull: sections from stern to bow, flared above the waterline
    for (let i = 0; i <= N; i++) { const x = -L + 2 * L * i / N, w = half(x), up = 10.4 + Math.max(0, (x - 48) / 30) ** 2 * 3.4; for (const [y, k] of [[-3, .55], [0, .84], [3.4, .95], [up, 1]]) P.push(x + (y > 0 ? 0 : -Math.max(0, x - 50) * .09), y, w * k, x + (y > 0 ? 0 : -Math.max(0, x - 50) * .09), y, -w * k); }
    for (let i = 0; i < N; i++) for (let r = 0; r < 3; r++) { const a = i * 8 + r * 2, b = a + 8; I.push(a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3); } for (let i = 0; i < N; i++) { const a = i * 8 + 6, b = a + 8; I.push(a, b, a + 1, b, b + 1, a + 1); } I.push(0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setIndex(I); const hull = h.toNonIndexed(); hull.computeVertexNormals();
    this.hm ||= mat({ roughness: .55, metalness: .1, side: THREE.DoubleSide }, { far: true, vHead: 'varying vec3 vN0;', vert: 'vN0=normal;', head: 'varying vec3 vN0;', color: `{float up=step(.9,vN0.y);vec3 c=vOb.y<.9?vec3(.33,.035,.025):vOb.y<1.3?vec3(.7):vec3(.045,.09,.17);c*=.85+.25*n2(vOb.xy*.35);diffuseColor.rgb=mix(c,vec3(.11,.2,.15)*(.85+.3*n2(vOb.xz*.6)),up);if(up>.5&&abs(abs(vOb.z)-12.5)<.18&&vOb.x<38.)diffuseColor.rgb=vec3(.8);}${RING('-22.')}` });
    this.add(hull, this.hm); const w = C(.8, .79, .76), dk = C(.03, .04, .05), or = C(.75, .2, .03), G = [{ g: new THREE.BoxGeometry(18, 7, 22), m: M4(50, 13.9), c: w }, { g: new THREE.BoxGeometry(14, 5, 19), m: M4(51, 19.9), c: w }, { g: new THREE.BoxGeometry(10, 3.6, 25), m: M4(49, 24.2), c: w }, { g: new THREE.BoxGeometry(.4, 1.6, 24), m: M4(43.9, 24.6), c: dk }, { g: new THREE.BoxGeometry(.3, 1.2, 17), m: M4(43.9, 20.4), c: dk }, { g: new THREE.CylinderGeometry(2.1, 2.5, 7, 14), m: M4(55, 27.5), c: or }, { g: new THREE.CylinderGeometry(2.15, 2.15, 1.4, 14), m: M4(55, 30.4), c: dk }, { g: new THREE.CylinderGeometry(.16, .3, 11, 6), m: M4(48, 31), c: w }, { g: new THREE.BoxGeometry(.3, .3, 6), m: M4(48, 33), c: w }];
    for (const q of [-1, 1]) { G.push({ g: new THREE.CapsuleGeometry(1.1, 4, 4, 8), m: M4(56, 15.6, q * 12.4, 0, 0, Math.PI / 2), c: or }); for (let i = 0; i < 30; i++) { const x = -76 + i * 4; if (x > 40) break; G.push({ g: new THREE.CylinderGeometry(.05, .05, 1.1, 4), m: M4(x, 10.95, q * half(x) * .985), c: w }); } G.push({ g: new THREE.BoxGeometry(112, .07, .07), m: M4(-20, 11.5, q * 14.7), c: w }); }
    for (let i = 0; i < 8; i++) G.push({ g: new THREE.BoxGeometry(.1, 1.1, 1.3), m: M4(40.9, 12.2 + (i > 3 ? 2.7 : 0), -8 + (i % 4) * 5.3), c: C(.95, .85, .55) });
    this.sm ||= mat({ vertexColors: true, roughness: .5 }, { far: true, color: '{vec3 gn=normalize(cross(dFdx(vWP),dFdy(vWP)));if(vColor.g>.72&&vColor.b>.7&&abs(gn.y)<.4&&vOb.y>12.&&vOb.y<22.&&vOb.x>40.){float y=fract((vOb.y-10.9)/2.7),x=fract((vOb.x+vOb.z)/1.9);if(y>.38&&y<.74&&x>.32)diffuseColor.rgb=vec3(.03,.045,.06);}}', emis: 'if(vColor.r>.9&&vColor.b<.6)totalEmissiveRadiance+=vec3(1.,.78,.42)*(uNight*2.5+.02);' }); this.add(merge(G), this.sm); this.wake();
    this.fl = (x, z) => (x > -L && x < 40 && Math.abs(z) < half(x) ? this.y : -1); this.caps = [[50, 14, 9], [50, 23, 8], [55, 30, 2.4]].map(([x, y, r]) => ({ l: new V(x, y, 0), s: this.sol.add(new V(), new V(), r, 'deck') }));
  }
  wake() { const g = new THREE.PlaneGeometry(210, 46, 1, 1); g.rotateX(-Math.PI / 2); this.wm ||= mat({ transparent: true, roughness: .9, color: 0xffffff }, { far: true, color: `{float x=(-55.-vOb.x),w=6.+x*.14;float e=smoothstep(w,w*.55,abs(vOb.z))*smoothstep(-6.,10.,x)*smoothstep(150.,30.,x);float n=n2(vec2(vOb.x*.35+uTime*1.4,vOb.z*.7))*.6+n2(vec2(vOb.x*.9+uTime*2.,vOb.z*1.7))*.4;float s=smoothstep(3.,1.2,abs(abs(vOb.z)-15.-(60.-vOb.x)*.02))*step(vOb.x,66.)*step(-75.,vOb.x);diffuseColor=vec4(vec3(.85,.9,.92),max(e*smoothstep(.3,.75,n),s*smoothstep(.4,.7,n)*.8)*.75);}` }); const o = new THREE.Mesh(g, this.wm); o.position.set(-25, .35, 0); o.renderOrder = 2; this.g.add(o); }
  berg(place) {
    this.y = 14; const r = rng(place * 7 + 3), ph = [r() * 6, r() * 6, r() * 6], R = (a) => 62 + 9 * Math.sin(a * 2 + ph[0]) + 6 * Math.sin(a * 3 + ph[1]) + 4 * Math.sin(a * 7 + ph[2]), N = 72, P = [], I = [], rows = [[-9, 1.05], [0, 1.02], [2, .97], [7, 1], [12.4, .985], [14, .95], [14, .5], [14, 0]];
    for (const [y, k] of rows) for (let i = 0; i < N; i++) { const a = i / N * 6.2832, q = R(a) * k * (y > 0 && y < 13 ? 1 + .05 * Math.sin(a * 23 + y) + .03 * Math.sin(a * 41 - y * .6) : 1); P.push(Math.cos(a) * q, y + (y > 3 && y < 13 ? Math.sin(a * 17) * 1.1 : 0), Math.sin(a) * q); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; I.push(a, a + N, b, b, a + N, b + N); }
    const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g0.setIndex(I); const g = g0.toNonIndexed(); g.computeVertexNormals();
    this.im ||= mat({ roughness: .5 }, { far: true, vHead: 'varying vec3 vN0;', vert: 'vN0=normal;', head: 'varying vec3 vN0;', color: `{float s=n2(vec2(atan(vOb.z,vOb.x)*26.,vOb.y*.32));vec3 ice=mix(vec3(.16,.46,.6),vec3(.62,.8,.88),smoothstep(-1.,12.,vOb.y)*.7+.3*s);diffuseColor.rgb=mix(ice,vec3(.84,.88,.93)*(.93+.1*n2(vOb.xz*.35)),smoothstep(.75,.95,vN0.y));}${RING('0.')}`, emis: 'totalEmissiveRadiance+=diffuseColor.rgb*ambUp()*.12;' }); this.add(g, this.im);
    const G = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832 + .2, x = Math.cos(a) * 19, z = Math.sin(a) * 19; G.push({ g: new THREE.CylinderGeometry(.05, .05, 3, 5), m: M4(x, 15.5, z), c: C(.15, .15, .16) }, { g: new THREE.BoxGeometry(1.1, .7, .04), m: M4(x + .55, 16.6, z), c: C(.85, .2, .03) }); } this.fm ||= mat({ vertexColors: true, roughness: .8 }, { far: true }); this.add(merge(G), this.fm);
    this.fl = (x, z) => (Math.hypot(x, z) < R(Math.atan2(z, x)) * .97 ? this.y : -1); this.caps = [];
  }
  // state on the shared clock: every player sees the same place at the same moment
  put(t, o) { const w = this.v / this.r, a = t * w; const x = this.c.x + Math.cos(a) * this.r, z = this.c.z + Math.sin(a) * this.r, ry = -a - Math.PI / 2; return { x, z, ry, px: x + Math.cos(ry) * this.off, pz: z - Math.sin(ry) * this.off, o }; }
  at(t) { if (!this.kind) return; const q = this.put(t); this.g.position.set(q.x, this.kind === 'ship' ? Math.sin(t * .5) * .12 : 0, q.z); this.ry = q.ry; this.g.rotation.y = q.ry; this.d.set(q.px - this.pos.x, 0, q.pz - this.pos.z); this.pos.set(q.px, this.y, q.pz); this.vel.set(Math.cos(q.ry), 0, -Math.sin(q.ry)).multiplyScalar(this.v); this.g.updateMatrixWorld(true); for (const c of this.caps) { c.s.a.copy(c.l).applyMatrix4(this.g.matrixWorld); c.s.b.copy(c.s.a); } }
  update(t) { this.at(t); if (this.d.lengthSq() > 900) this.d.set(0, 0, 0); }
  ahead(dt, t, out) { if (!this.kind) return out.copy(this.pos); const q = this.put(t + dt); return out.set(q.px, this.y, q.pz); }
  local(x, z) { const p = this.g.position, c = Math.cos(this.ry), s = Math.sin(this.ry), dx = x - p.x, dz = z - p.z; return [dx * c - dz * s, dx * s + dz * c]; }
  deck(x, z) { if (!this.kind) return -1; const q = this.local(x, z); return this.fl(q[0], q[1]); }
  // height of whatever carries a person at this point; beside a hull it is the water
  floor(x, z, y = 1e9) { const s = this.ter.surface(x, z), d = this.deck(x, z); return d > 0 && y > d - 2.6 ? d : s; }
}
