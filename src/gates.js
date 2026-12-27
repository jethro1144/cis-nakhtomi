// The hard ways through a valley: rock arches, rope bridges and moving cable cars.
import * as THREE from 'three';
import { mat, merge, M4 } from './mat.js';
import { PLACES, laneX, midX } from './data.js';
import { rng, clamp } from './lib.js';

const V = THREE.Vector3, C = (r, g, b) => new THREE.Color().setRGB(r, g, b);
export const PTS = { arch: 300, bridge: 200, cable: 200 };
export const SAY = { arch: 'თაღში გაძვერი', bridge: 'ხიდის ქვეშ', cable: 'საბაგიროს ქვეშ' };

// rock in the colours of the map, from the same texture as the cliffs
const rockMat = () => mat({ roughness: .95 }, { far: true, head: 'uniform sampler2DArray tMat;uniform float uSnowL;vec4 rkA(vec3 p,vec3 n,float s){vec3 k=pow(abs(n),vec3(4.));k/=k.x+k.y+k.z;return texture(tMat,vec3(p.zy/s,1.))*k.x+texture(tMat,vec3(p.xy/s,1.))*k.z+texture(tMat,vec3(p.xz/s,1.))*k.y;}',
  color: `{vec3 gn=normalize(cross(dFdx(vWP),dFdy(vWP)));gn*=sign(dot(gn,cameraPosition-vWP));vec4 r1=rkA(vWP,gn,27.),r2=rkA(vWP,gn,120.);float b=r1.b*.55+r2.b*.45,ly=n2(vec2(vWP.y*.13+r2.a*4.,2.));vec3 c;
   if(uBiome<.5)c=mix(vec3(.11,.115,.12),vec3(.36,.36,.355),b*1.2-.1)*(.8+.35*ly);else if(uBiome<1.5)c=mix(mix(vec3(.09,.08,.07),vec3(.36,.33,.28),b*1.2-.1),vec3(.055,.09,.022),smoothstep(.5,.3,r2.a)*.8);
   else if(uBiome>2.5)c=mix(vec3(.33,.18,.1),vec3(.56,.36,.21),ly)*(.5+.8*b);else{float q=n2(vec2(vWP.y*.21+r2.a*1.5,7.));c=mix(vec3(.4,.13,.06),vec3(.78,.5,.31),smoothstep(.35,.75,ly))*(.6+.7*b);c=mix(c,vec3(.95,.78,.6),smoothstep(.72,.86,q)*.7);c=mix(c,vec3(.2,.06,.035),smoothstep(.3,.18,q)*.6);if(uMap>11.5&&uMap<12.5)c=mix(c,vec3(1.42,1.42,1.36)*dot(c,vec3(.36,.38,.3)),.95);}
   float up=smoothstep(.45,.8,gn.y);if(uBiome<1.5)c=mix(c,vec3(.07,.1,.028)*(.6+.8*r1.b),up*.8);float sn=max(uSnow,step(uBiome,.5)*smoothstep(1900.,2500.,vWP.y+uSnowL));c=mix(c,vec3(.8,.84,.9),sn*smoothstep(.3,.6,gn.y));diffuseColor.rgb=c*.6;}`,
  normal: '{vec3 gn=normalize(cross(dFdx(vWP),dFdy(vWP)));gn*=sign(dot(gn,cameraPosition-vWP));vec4 r1=rkA(vWP,gn,27.);normal=normalize(normal+(viewMatrix*vec4((r1.x-.5)*.9,(r1.y-.5)*.5,(r1.y-.5)*.9,0.)).xyz);}' });

function archGeo(a, b, r, foot, seed) { // half ring in the xy plane, feet long enough to reach the ground
  const rn = rng(seed), ph = Array.from({ length: 12 }, () => rn() * 6.28), N = 64, M = 20, P = [], I = [], hump = (x, y, z) => Math.sin(x * .11 + ph[0]) * Math.sin(y * .13 + ph[1]) * Math.sin(z * .17 + ph[2]) * .5 + Math.sin(x * .29 + ph[3]) * Math.sin(y * .31 + ph[4]) * Math.sin(z * .37 + ph[5]) * .28 + Math.sin(x * .71 + ph[6]) * Math.sin(y * .67 + ph[7]) * .2 + .22 * Math.abs(Math.sin(y * .19 + x * .05 + ph[9])) - .1;
  for (let i = 0; i <= N; i++) {
    const t = i / N, e = .13, f = t < e ? -(1 - t / e) : t > 1 - e ? 1 - (1 - t) / e : 0, an = clamp((t - e) / (1 - 2 * e), 0, 1) * Math.PI, cx = -Math.cos(an) * (a + r), cy = f ? f * (f < 0 ? foot[0] : -foot[1]) : Math.sin(an) * (b + r), nx = f ? Math.sign(cx) : -Math.cos(an), ny = f ? 0 : Math.sin(an);
    const k = r * (1 + .28 * Math.sin(t * 9 + ph[8]) + (f ? .45 * Math.abs(f) : 0));
    for (let j = 0; j < M; j++) { const q = j / M * 6.2832, c = Math.cos(q), s = Math.sin(q); let x = cx + nx * c * k, y = cy + ny * c * k, z = s * k * 1.15; const h = 1 + .8 * hump(x, y, z); x = cx + nx * c * k * (c < 0 ? Math.min(h, 1.02) : h); y = cy + ny * c * k * (c < 0 ? Math.min(h, 1.02) : h); z *= h; P.push(x, y, z); }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const p = i * M + j, q = i * M + (j + 1) % M; I.push(p, p + M, q, q, p + M, q + M); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const tube = (pts, r, n = 40, s = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, s);

export class Gates {
  constructor(scene, solids) { this.sol = solids; this.root = new THREE.Group(); scene.add(this.root); this.list = []; this.cabs = []; }
  put(g, m, f) { const o = new THREE.Mesh(g, m); o.layers.enable(1); if (f) f(o); this.root.add(o); return o; }
  clear() { this.root.traverse((o) => o.geometry?.dispose()); this.root.clear(); this.sol.clear('gate'); this.list = []; this.cabs = []; }
  build(ter, place) {
    this.clear(); const w = PLACES[place].w; if (!w) return; this.rock ||= rockMat(); this.wood ||= mat({ vertexColors: true, roughness: .85 }, { far: true, color: 'diffuseColor.rgb*=.75+.5*n2(vOb.xz*.9+vOb.y);' }); this.steel ||= mat({ vertexColors: true, roughness: .45, metalness: .25 }, { far: true, emis: 'if(vColor.r>.85&&vColor.g>.75&&vColor.b<.7)totalEmissiveRadiance+=vec3(1.,.75,.4)*uNight*2.;' });
    for (const [kind, s, o = {}] of w.hr || []) {
      const x = laneX(w, s, o.hard), z = -s, sl = (laneX(w, s - 5, o.hard) - laneX(w, s + 5, o.hard)) / 10, n = new V(sl, 0, 1).normalize(), side = new V(n.z, 0, -n.x), H = (p) => ter.surface(p.x, p.z), at = (q) => new V(x, 0, z).addScaledVector(side, q);
      this[kind](s, o, { x, z, n, side, H, at, seed: place * 31 + Math.round(s) });
    }
  }
  // where a level line across the valley meets the two walls
  walls(at, H, y, max = 420) { const f = (d) => { for (let q = 14; q < max; q += 3) if (H(at(q * d)) > y) return q; return max; }; return [-f(-1), f(1)]; }
  arch(s, o, { x, z, n, side, H, at, seed }) {
    const a = o.a || (o.hard ? 27 : 58), b = o.b || (o.hard ? 66 : 96), r = o.r || (o.hard ? 9 : 15), y = H(at(0)), foot = [-1, 1].map((d) => Math.max(8, y - Math.min(H(at(d * (a + r))), H(at(d * (a + 2 * r)))) + 14)), g = archGeo(a, b, r, foot, seed);
    this.put(g, this.rock, (m) => { m.position.set(x, y, z); m.rotation.y = Math.atan2(n.x, n.z); });
    const P = [at(-(a + r)).setY(y - foot[0])]; for (let i = 0; i <= 12; i++) { const q = i / 12 * Math.PI; P.push(at(-Math.cos(q) * (a + r)).setY(y + Math.sin(q) * (b + r))); } P.push(at(a + r).setY(y - foot[1])); for (let i = 1; i < P.length; i++) this.sol.add(P[i - 1], P[i], r * .97, 'gate', { rock: 1 });
    this.list.push({ kind: 'arch', p: at(0).setY(y), n, side, in: (u, h) => h > 0 && (u / a) ** 2 + (h / b) ** 2 < 1 });
  }
  bridge(s, o, { n, side, H, at, seed }) {
    const y0 = H(at(0)) + (o.h || 78), [l, r] = this.walls(at, H, y0), L = r - l, sag = clamp(L * .055, 3, 16), rn = rng(seed), P = (k) => at(l - 4 + (L + 8) * k).setY(y0 + sag - 4 * sag * k * (1 - k)), G = [], wo = [C(.2, .13, .07), C(.27, .18, .1), C(.16, .11, .07)], n0 = Math.floor(L / 1.15), yaw = Math.atan2(n.x, n.z);
    for (let i = 0; i < n0; i++) if (rn() > .06) { const p = P((i + .5) / n0); G.push({ g: new THREE.BoxGeometry(.85, .1, 2.3), m: M4(p.x, p.y + (rn() - .5) * .08, p.z, 0, yaw + (rn() - .5) * .07, 0), c: wo[Math.floor(rn() * 3)] }); }
    const rail = (dz, dy, rd) => tube(Array.from({ length: 21 }, (_, i) => P(i / 20).addScaledVector(n, dz).add(new V(0, dy, 0))), rd); for (const q of [1.15, -1.15]) { G.push({ g: rail(q, 1.25, .07), c: C(.22, .18, .12) }, { g: rail(q, -.05, .09), c: C(.2, .16, .11) }); for (let i = 1; i < L / 5; i++) { const p = P(i / (L / 5)).addScaledVector(n, q); G.push({ g: new THREE.CylinderGeometry(.03, .03, 1.3, 4), m: M4(p.x, p.y + .6, p.z), c: C(.2, .16, .11) }); } }
    for (const k of [.004, .996]) for (const q of [1.4, -1.4]) { const p = P(k).addScaledVector(n, q); G.push({ g: new THREE.CylinderGeometry(.22, .3, 6, 7), m: M4(p.x, p.y + .4, p.z), c: C(.17, .11, .06) }); }
    this.put(merge(G), this.wood); for (let i = 0; i < 14; i++) { const a = P(i / 14), b = P((i + 1) / 14); a.y += .5; b.y += .5; this.sol.add(a, b, 1.1, 'gate'); }
    this.list.push({ kind: 'bridge', p: at(0).setY(H(at(0))), n, side, in: (u, h) => u > l && u < r && h < P(clamp((u - l + 4) / (L + 8), 0, 1)).y - H(at(0)) });
  }
  // a cable from wall to wall with one or two cabins shuttling along it
  cable(s, o, { n, side, H, at, seed }) {
    const y0 = H(at(0)) + (o.h || 95), [l, r] = this.walls(at, H, y0, 520), L = r - l, sag = L * .06, P = (k, q = 0) => at(l - 6 + (L + 12) * k).setY(y0 + (o.tilt || 0) * (k - .5) + sag * .4 - 4 * sag * k * (1 - k)).addScaledVector(n, q), G = [], yaw = Math.atan2(n.x, n.z);
    for (const q of [2.2, -2.2]) { G.push({ g: tube(Array.from({ length: 21 }, (_, i) => P(i / 20, q)), .09, 40, 4), c: C(.05, .05, .055) }); for (let i = 0; i < 12; i++) this.sol.add(P(i / 12, q), P((i + 1) / 12, q), .12, 'gate', { wire: 1 }); }
    for (const k of [0, 1]) { const p = P(k), d = k ? 1 : -1; G.push({ g: new THREE.BoxGeometry(9, 9, 11), m: M4(p.x + side.x * d * 4, p.y - 2.5, p.z + side.z * d * 4, 0, yaw), c: C(.46, .44, .4) }, { g: new THREE.BoxGeometry(10, .8, 12), m: M4(p.x + side.x * d * 4, p.y + 2.4, p.z + side.z * d * 4, 0, yaw), c: C(.3, .13, .08) }, { g: new THREE.BoxGeometry(.3, 3.4, 7), m: M4(p.x - side.x * d * .7, p.y - 2.6, p.z - side.z * d * .7, 0, yaw), c: C(.95, .85, .55) }); this.sol.add(p.clone().addScaledVector(side, d * 5), p.clone().addScaledVector(side, d * 9), 6, 'gate'); }
    this.put(merge(G), this.steel);
    const rn = rng(seed), cols = [C(.5, .06, .04), C(.05, .2, .42), C(.7, .5, .06), C(.1, .33, .2)]; for (let i = 0; i < 2; i++) {
      const c = cols[Math.floor(rn() * 4)], K = [{ g: new THREE.BoxGeometry(2.6, 1.25, 2.1), m: M4(0, -3.9), c }, { g: new THREE.BoxGeometry(2.5, .95, 2), m: M4(0, -2.85), c: C(.03, .04, .05) }, { g: new THREE.BoxGeometry(2.75, .2, 2.25), m: M4(0, -2.3), c: C(.75, .74, .7) }, { g: new THREE.BoxGeometry(.12, 2.2, .12), m: M4(0, -1.2), c: C(.2, .2, .2) }, { g: new THREE.BoxGeometry(1.5, .22, .3), m: M4(0, .06), c: C(.12, .12, .12) }]; for (const a of [-1.27, 1.27]) for (const b of [-1.02, 1.02]) K.push({ g: new THREE.BoxGeometry(.1, 1, .1), m: M4(a, -2.85, b), c: C(.75, .74, .7) });
      const m = this.put(merge(K), this.steel); m.rotation.y = yaw; m.scale.setScalar(1.9); const S = this.sol.add(new V(), new V(), 2.7, 'gate', { cab: 1 }); this.cabs.push({ m, S, P: (k) => P(k, i ? -2.2 : 2.2), f: (.028 + rn() * .012) * (260 / Math.max(200, L)), ph: i * Math.PI + rn() });
    }
    this.list.push({ kind: 'cable', p: at(0).setY(H(at(0))), n, side, in: (u, h) => u > l && u < r && h < P(clamp((u - l + 6) / (L + 12), 0, 1)).y - H(at(0)) });
  }
  reset() { for (const g of this.list) { g.k = null; g.done = false; } }
  update(t) { for (const c of this.cabs) { const p = c.P(.5 + .47 * Math.sin(t * c.f * 6.2832 + c.ph)); c.m.position.copy(p); c.m.rotation.x = Math.sin(t * .9 + c.ph) * .035; c.S.a.copy(p).y -= 5; c.S.b.copy(p).y -= 7.2; } }
  // structures the flyer has just passed through
  cross(p) { const out = []; for (const g of this.list) { if (g.done) continue; const dx = p.x - g.p.x, dz = p.z - g.p.z, k = dx * g.n.x + dz * g.n.z; if (g.k !== null && g.k !== undefined && g.k < 0 && k >= 0) { g.done = true; if (g.in(dx * g.side.x + dz * g.side.z, p.y - g.p.y)) out.push(g); } g.k = k; } return out; }
}
