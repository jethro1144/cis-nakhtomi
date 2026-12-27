// The sights of the Georgian maps: the church above Gergeti and the towers of night Batumi.
import * as THREE from 'three';
import { mat, merge, M4 } from './mat.js';
import { PLACES } from './data.js';
import { rng } from './lib.js';

const V = THREE.Vector3, C = (r, g, b) => new THREE.Color().setRGB(r, g, b), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
export const CHURCH = [-2100, -1100];

function church() { // Gergeti Trinity: a cross of gables, a drum with a pointed cap, a bell tower and a low wall
  const s = C(.4, .345, .27), d = C(.31, .265, .2), rf = C(.27, .235, .19), dk = C(.03, .027, .022), L = []; const gable = (w, dp, h, rh, m) => { const S = new THREE.Shape([[-w / 2 - .35, 0], [w / 2 + .35, 0], [0, rh]].map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(S, { depth: dp + .7, bevelEnabled: false }); L.push({ g: box(w, h + 5, dp), m: m.clone().multiply(M4(0, h / 2 - 2.5)), c: s }, { g, m: m.clone().multiply(M4(0, h, -dp / 2 - .35)), c: rf }); };
  gable(6.4, 17, 9.4, 3, M4(0, 0, 0)); gable(6, 12.5, 9.4, 3, M4(0, 0, 0, 0, Math.PI / 2)); gable(12, 16, 5.6, 1.6, M4(0, 0, 0)); L.push({ g: cyl(2.75, 2.75, 7.2, 12), m: M4(0, 14.4), c: s }, { g: cyl(3.05, 3.05, .5, 12), m: M4(0, 17.8), c: d }, { g: new THREE.ConeGeometry(3.35, 5.4, 12), m: M4(0, 20.7), c: rf }, { g: box(.12, 1.7, .12), m: M4(0, 24), c: C(.7, .55, .2) }, { g: box(.8, .12, .12), m: M4(0, 24.2), c: C(.7, .55, .2) });
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; L.push({ g: box(.55, 4.2, .3), m: M4(Math.sin(a) * 2.72, 14.4, Math.cos(a) * 2.72, 0, a), c: dk }); }
  for (const z of [8.52, -8.52]) L.push({ g: box(.7, 2.6, .1), m: M4(0, 6.6, z), c: dk }, { g: box(1.8, .3, .2), m: M4(0, 8.3, z), c: d }); L.push({ g: box(1.5, 2.7, .12), m: M4(0, 1.3, 8.55), c: dk });
  gable(5.6, 5.6, 8.6, .1, M4(-13, 0, 7)); L.push({ g: new THREE.ConeGeometry(4.5, 3.4, 4), m: M4(-13, 10.3, 7, 0, Math.PI / 4), c: rf }); for (const [a, b, r] of [[2.82, 0, 1], [-2.82, 0, 1], [0, 2.82, 0], [0, -2.82, 0]]) L.push({ g: box(r ? .1 : 2.2, 2.6, r ? 2.2 : .1), m: M4(-13 + a, 6.6, 7 + b), c: dk });
  const W = [[-19, 13], [15, 14], [17, -13], [-14, -14]]; W.forEach((p, i) => { const q = W[(i + 1) % 4], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); L.push({ g: box(.9, 5.4, l), m: M4((p[0] + q[0]) / 2, -.7, (p[1] + q[1]) / 2, 0, Math.atan2(dx, dz)), c: d }); });
  return merge(L);
}

const glass = () => mat({ vertexColors: true, roughness: .22, metalness: .35 }, { far: true, head: 'float gL=0.;vec3 gC=vec3(0.);',
  color: `{vec3 wn=abs(normalize(cross(dFdx(vWP),dFdy(vWP))));if(wn.y<.35&&vColor.b>=vColor.r&&vColor.r<.4){float u=wn.x>wn.z?vWP.z:vWP.x;vec2 c=vec2(u/3.1,vWP.y/3.4),f=abs(fract(c)-.5),id=floor(c);float w=max(fwidth(c.x),fwidth(c.y));float in_=smoothstep(.44,.40,f.x)*smoothstep(.42,.36,f.y);in_=mix(in_,.72,smoothstep(.25,.7,w));float r=hash12(id+3.),fl=step(.35,hash12(vec2(id.y,7.)))*.6+.4,k=mix(step(.58,r),.13+.12*n2(vec2(vWP.y*.05,u*.03)),smoothstep(.25,.7,w));gL=in_*k*fl*(.5+.9*hash12(id+9.));gC=mix(vec3(1.,.68,.34),vec3(.8,.9,1.),step(.86,hash12(id+5.)));diffuseColor.rgb=mix(vec3(.5,.51,.52),diffuseColor.rgb*1.9+vec3(.02,.05,.08),in_);}}`,
  emis: 'totalEmissiveRadiance+=gC*gL*uNight*.75;if(max(vColor.r,max(vColor.g,vColor.b))>.93)totalEmissiveRadiance+=vColor.rgb*vColor.rgb*(.12+2.4*uNight);' });

export class Sights {
  constructor(scene, sol) { this.sol = sol; this.root = new THREE.Group(); scene.add(this.root); this.mv = []; }
  put(g, m, x = 0, y = 0, z = 0, r = 0, s = 1) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.layers.enable(1); this.root.add(o); return o; }
  build(ter, place) {
    this.root.traverse((o) => o.geometry?.dispose()); this.root.clear(); this.sol.clear('sight'); this.mv = []; const k = PLACES[place].see; if (k) this[k](ter);
  }
  gergeti(ter) {
    this.stone ||= mat({ vertexColors: true, roughness: .92 }, { far: true, color: 'diffuseColor.rgb*=.72+.3*n2(vOb.xy*vec2(.9,1.9)+vOb.z)+.22*n2(vOb.zy*3.1+vOb.x)*step(.05,vColor.r);', emis: 'if(vColor.r<.04)totalEmissiveRadiance+=vec3(1.,.55,.2)*uNight*.8;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.4)*uNight*.35*smoothstep(26.,2.,vOb.y);' });
    const [x, z] = CHURCH, y = ter.height(x, z) - .3, s = 2.3; this.put(church(), this.stone, x, y, z, .5, s); this.sol.add(new V(x, y, z), new V(x, y + 14 * s, z), 7.5 * s, 'sight'); this.sol.add(new V(x, y + 15 * s, z), new V(x, y + 24 * s, z), 2.8 * s, 'sight');
  }
  batumi(ter) {
    this.glass ||= glass(); const L = [], r = rng(77), coast = (z) => { let x = -900; for (; x > -3600 && ter.height(x, z) > 3; x -= 8); return x; }, sol = (x, y, z, h, R) => this.sol.add(new V(x, y, z), new V(x, y + h, z), R, 'sight'), G = [C(.1, .15, .2), C(.14, .17, .2), C(.08, .12, .13), C(.2, .22, .25)];
    const led = (x, y, z, w, d, c) => { for (const [a, b, e, f] of [[0, d / 2, w, .5], [0, -d / 2, w, .5], [w / 2, 0, .5, d], [-w / 2, 0, .5, d]]) L.push({ g: box(e + .5, .9, f + .5), m: M4(x + a, y, z + b), c }); };
    const LED = [C(1, .25, .55), C(.2, .75, 1), C(1, .75, .25), C(.45, .35, 1), C(.3, 1, .7)];
    for (let i = 0; i < 26; i++) { // the hotel strip behind the boulevard, tallest in the middle
      const z = -2350 + i * 176 + (r() - .5) * 60; if (z > -240 && z < 260 && r() < .5) continue; const x = coast(z) + 150 + r() * 260, y = ter.height(x, z) - 2, h = 46 + 120 * Math.exp(-(((z + 700) / 900) ** 2)) * (.5 + r()) + r() * 34, w = 20 + r() * 14, d = 18 + r() * 12, c = G[Math.floor(r() * 4)], q = LED[Math.floor(r() * 5)], k = r();
      if (k < .3) { L.push({ g: cyl(w * .5, w * .55, h, 28), m: M4(x, y + h / 2, z), c }, { g: cyl(w * .52, w * .52, 1, 28), m: M4(x, y + h, z), c: q }); } else if (k < .6) { L.push({ g: box(w, h * .7, d), m: M4(x, y + h * .35, z), c }, { g: box(w * .7, h * .3, d * .7), m: M4(x, y + h * .85, z), c }); led(x, y + h * .7, z, w, d, q); led(x, y + h, z, w * .7, d * .7, q); } else { L.push({ g: box(w, h, d), m: M4(x, y + h / 2, z), c }); led(x, y + h, z, w, d, q); }
      sol(x, y, z, h, Math.max(w, d) * .55);
    }
    { // the tall tower with its needle
      const z = -760, x = coast(z) + 210, y = ter.height(x, z) - 2; for (let i = 0; i < 6; i++) { const w = 38 - i * 4.4, h = 30; L.push({ g: cyl(w * .5, w * .52, h, 8), m: M4(x, y + i * h + h / 2, z, 0, i * .13), c: G[i % 3] }); L.push({ g: cyl(w * .515, w * .515, .8, 8), m: M4(x, y + i * h + h, z, 0, i * .13), c: LED[2] }); } L.push({ g: cyl(.4, 2.2, 52, 10), m: M4(x, y + 206, z), c: C(.55, .57, .6) }, { g: new THREE.SphereGeometry(1.4, 10, 8), m: M4(x, y + 233, z), c: C(1, .12, .08) }); sol(x, y, z, 180, 17); sol(x, y + 180, z, 52, 2);
    }
    { // Alphabet Tower: a double helix carrying the letters, with a silver ball
      const z = -1560, x = coast(z) + 60, y = ter.height(x, z) - 1, H = 118, P = (k, a) => new V(x + Math.sin(k * 9.4 + a) * 11 * (1 - .25 * k), y + k * H, z + Math.cos(k * 9.4 + a) * 11 * (1 - .25 * k)); for (const a of [0, Math.PI]) { L.push({ g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => P(i / 39, a))), 120, .75, 6), c: C(.95, .95, 1) }); for (let i = 1; i < 34; i++) { const p = P(i / 34, a); L.push({ g: box(3, 3.4, .5), m: M4(p.x, p.y + 2.4, p.z, 0, i / 34 * 9.4 + a), c: a ? C(.98, .7, .2) : C(.3, .8, 1) }); } } L.push({ g: cyl(1.6, 2.4, H, 12), m: M4(x, y + H / 2, z), c: C(.6, .62, .66) }, { g: new THREE.SphereGeometry(9.5, 28, 18), m: M4(x, y + H + 7, z), c: C(.22, .26, .3) }, { g: cyl(9.8, 9.8, .7, 28), m: M4(x, y + H + 7, z), c: LED[1] }); sol(x, y, z, H + 8, 9);
    }
    this.put(merge(L), this.glass);
    { // Ferris wheel on the boulevard
      const z = -1260, x = coast(z) + 70, y = ter.height(x, z), R = 30, W = [], F = []; W.push({ g: new THREE.TorusGeometry(R, .35, 6, 64), c: C(.95, .95, 1) }, { g: new THREE.TorusGeometry(R * .82, .25, 5, 48), c: LED[0] }, { g: cyl(1.4, 1.4, 4, 12), m: M4(0, 0, 0, Math.PI / 2), c: C(.6, .6, .62) }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; W.push({ g: box(.22, R, .22), m: M4(Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0, 0, 0, -a), c: i % 2 ? LED[1] : LED[3] }, { g: new THREE.SphereGeometry(1.5, 8, 6), m: M4(Math.sin(a) * (R + 1.6), Math.cos(a) * (R + 1.6), 0), c: [C(.95, .3, .2), C(.95, .85, .3), C(.3, .95, .5)][i % 3] }); } for (const q of [-1, 1]) for (const b of [-1, 1]) F.push({ g: box(.9, R + 6, .9), m: M4(b * 8, (R + 5) / 2, q * 3, 0, 0, b * .46), c: C(.7, .72, .75) });
      const o = this.put(merge(W), this.glass, x, y + R + 5, z, Math.PI / 2); this.put(merge(F), this.glass, x, y, z, Math.PI / 2); this.mv.push((t) => { o.rotation.set(0, Math.PI / 2, 0); o.rotateZ(t * .06); }); sol(x, y + 4, z, R * 1.6, 9);
    }
    { // Ali and Nino: two figures of rings that walk through each other
      const z = -1480, x = coast(z) + 22, y = ter.height(x, z), fig = (sh) => { const G2 = []; for (let i = 0; i < 26; i++) { const k = i / 25, w = sh(k); G2.push({ g: cyl(w, w * 1.04, .34, 20), m: M4(0, .5 + k * 15.4), c: C(.62, .64, .68) }); } return merge(G2); }, body = (hip) => (k) => 2 * (k > .87 ? .52 * Math.sqrt(Math.max(.02, 1 - ((k - .935) / .068) ** 2)) : k > .82 ? .24 : k > .5 ? .55 + .42 * Math.sin((k - .5) / .32 * Math.PI) : hip ? 1.25 - k * 1.35 : .72 - k * .35); const a = this.put(fig(body(0)), this.glass), b = this.put(fig(body(1)), this.glass, 0, 0, 0, 0, .93); this.mv.push((t) => { const q = Math.sin(t * .22) * 9; a.position.set(x, y, z + q); b.position.set(x, y, z - q); });
    }
  }
  update(t) { for (const f of this.mv) f(t); }
}
