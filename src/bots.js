// Computer players for the modes when nobody else is in the game. They are drawn like the other players,
// but their state comes from here instead of the network.
import * as THREE from 'three';
import { Mate } from './coop.js';
import { Jumper, CANS } from './physics.js';
import { FINISH } from './modes.js';
import { clamp, damp, lerp, sstep } from './lib.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), G = 9.80665, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), yawQ = (h) => new THREE.Quaternion().setFromAxisAngle(UP, h);
const LOOK = [ // name, suit, second colour, trim, helmet, canopy
  ['ქორი', '#1f6fe0', '#15181b', '#f2f1ec', '#f2f1ec', '#1f6fe0', '#f2f1ec', '#f3c11c'], ['მერცხალი', '#f3c11c', '#16254f', '#f2f1ec', '#16254f', '#f3c11c', '#16254f', '#f2f1ec'],
  ['არწივი', '#0f8a4b', '#15181b', '#f3c11c', '#f3c11c', '#0f8a4b', '#f2f1ec', '#d3261c'], ['ყანჩა', '#e0418f', '#f2f1ec', '#15181b', '#f2f1ec', '#e0418f', '#f2f1ec', '#6c35b8'],
];
export class Bot extends Mate {
  constructor(co, i, slot) {
    super(co, 'bot' + i, slot); this.bot = true; this.order = i + 1; const [n, ...g] = LOOK[i % LOOK.length]; this.info = { name: n, g, pat: i % 4, cs: 'std', sm: 0, smc: g[0] }; this.k = i; this.t = 0; this.v = new V(); this.p = new V(); this.q = new THREE.Quaternion(); this.h = 0; this.open = 0; this.dead = 0; this.W = { box: 1 }; this.X = {}; this.bankv = 0;
    this.st = { t: 0, at: 0, ph: 'plane', p: this.p, v: this.v, q: this.q, b: null, c: null, cp: null, cq: null, rt: 0, fl: .5, sc: -1, a: 0, w: false, hd: '', h: 0, fm: false, inp: [0, 0], gm: null };
  }
  age() { return 0; }
  get fresh() { return true; }
  jump(p, v, h) { this.p.copy(p); this.v.copy(v); this.h = h; this.q.copy(yawQ(h)); this.st.ph = 'fly'; this.t = 0; }
  // ---- wingsuit: along the hoops, with the drag and the weight of the real flight model ----
  race(P, surf, skill) { // P: hoop centres
    const r = 1 + this.k * 2.4, off = (i, a) => Math.sin(i * 1.9 + r) * a, L = [this.p.clone(), this.p.clone().add(new V(0, -14, 9)), this.p.clone().add(new V(0, -150, 120))]; P.forEach((p, i) => L.push(p.clone().add(new V(off(i, 7), off(i + 3, 3.5) + this.k, 0)))); const e = P.at(-1); L.push(new V(e.x * .5 + off(9, 30), Math.max(surf(e.x * .5, -560) + 150, e.y - 60), -560), new V(off(4, 60), Math.max(surf(0, -330) + 120, e.y - 160), -330));
    const c = new THREE.CatmullRomCurve3(L, false, 'centripetal'), n = 700; c.arcLengthDivisions = 1400; const Q = c.getSpacedPoints(n); this.len = c.getLength(); for (const q of Q) q.y = Math.max(q.y, surf(q.x, q.z) + (q.z < -5000 ? 0 : 17)); for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) if (Q[i].z > -5000) Q[i].y = (Q[i - 1].y + Q[i].y * 2 + Q[i + 1].y) / 4; this.Q = Q; this.d = 0; this.sp = 4; this.skill = skill; this.fin = 0; this.bst = 0; this.at0 = P[0];
  }
  fly(dt, lead) { // lead: how far the player is ahead, in metres
    const Q = this.Q, n = Q.length - 1, at = (d, o) => { const u = clamp(d / this.len, 0, 1) * n, i = Math.min(n - 1, u | 0); return o.lerpVectors(Q[i], Q[i + 1], u - i); }, a = at(this.d, this.a1 ||= new V()), b = at(this.d + 9, this.b1 ||= new V()), T = (this.dir ||= new V()).subVectors(b, a).normalize(), rho = 1.225 * Math.max(.05, 1 - 2.25577e-5 * a.y) ** 4.25588;
    this.bst = damp(this.bst, Math.sin(this.t * .55 + this.k * 2) > 1 - this.skill ? 1 : 0, 3, dt); const kd = 4.9e-4 * rho / 1.05 * (1 + (this.sp / 150) ** 2) * 1.1; this.sp = Math.max(4, this.sp + (-G * T.y * lerp(.7, .98, sstep(5, 15, this.t)) - kd * this.sp * this.sp + this.bst * 10.5 + clamp(lead / 350, -1, 1) * .55) * dt); this.d += this.sp * dt;
    const h = Math.atan2(T.x, T.z), w = wrap(h - this.h) / Math.max(dt, .001); this.h = h; this.bankv = damp(this.bankv, clamp(Math.atan(-w * this.sp / G) * .88, -1.2, 1.2), 5, dt); at(this.d, this.p); this.v.copy(T).multiplyScalar(this.sp); const s = -this.p.z; if (!this.fin && s <= FINISH) this.fin = this.t - (FINISH - s) / Math.max(20, Math.abs(this.v.z));
    // the body lies along the path, turned by the bank
    const al = lerp(1.3, .16, sstep(9, 34, this.sp)), side = new V().crossVectors(UP, T).normalize(), ld = new V().crossVectors(T, side).applyAxisAngle(T, this.bankv), y = T.clone().multiplyScalar(Math.cos(al)).addScaledVector(ld, Math.sin(al)), z = T.clone().multiplyScalar(Math.sin(al)).addScaledVector(ld, -Math.cos(al)), x = new V().crossVectors(y, z); this.q.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), 1 - Math.exp(-dt * lerp(2.4, 12, sstep(.3, 2.2, this.t))));
    const k = sstep(.15, 1.3, this.t), dv = sstep(.5, .85, -T.y); this.W = { wing: k * (1 - dv), wingDive: k * dv, stand: (1 - k) * .4, cheer: (1 - k) * .6 }; this.st.fl = clamp((this.sp / 55) ** 1.4 * .55, .04, 1.5); if (this.d > this.len - 30 || this.fin && this.t > this.fin + 2.2 + this.k * .6) this.pull();
  }
  // ---- free fall ----
  fall(dt, wind, agl, inp) { const J = this.J ||= new Jumper(wind); if (!this.jf) { this.jf = 1; J.exit(this.p, this.v, this.h); J.q.copy(this.q); } J.step(dt, inp, agl, this.t + 50 * this.k); this.p.copy(J.pos); this.v.copy(J.vel); this.q.copy(J.q); this.h = J.heading; }
  belly(dt, lean = 0) { const x = (a) => Math.sin(this.t * 13 * a + this.k) * .02; this.W = { box: 1 }; this.X = { uaL: [x(1.1), 0, x(1.3) + lean], uaR: [x(.9), 0, x(1.2) + lean], shL: [x(1.2), 0, 0], shR: [x(1.6), 0, 0] }; this.st.fl = 1.1; }
  // ---- a simple canopy that finds its way to the target ----
  pull() { if (this.gl) return; this.gl = 1; this.op = 0; }
  glide(dt, goal, surf, wind) {
    const S = CANS.std[0], x0 = this.open; this.op += dt; this.open = sstep(.9, 3.4, this.op); void S; void x0; const P = this.p, fl = surf(P.x, P.z), agl = P.y - fl; let e = Math.atan2(goal.x - P.x, goal.z - P.z), d = Math.hypot(goal.x - P.x, goal.z - P.z); if (d < 90 && agl > 40) e += 1.35; this.h += clamp(wrap(e - this.h), -.42, .42) * dt * this.open; const fr = sstep(6, 1.5, agl), hv = lerp(10.4, 3.4, fr), w = wind.at(Math.max(agl, 5), 0, P);
    const vt = new V(Math.sin(this.h) * hv + w.x, -lerp(4.8, 1.3, fr), Math.cos(this.h) * hv + w.z); this.v.lerp(vt, 1 - Math.exp(-dt * lerp(.12, 2.6, this.open))); P.addScaledVector(this.v, dt); this.q.slerp(yawQ(this.h), 1 - Math.exp(-dt * lerp(.8, 5, this.open)));
    this.W = { opening: 1 - this.open, toggles: this.open * (1 - fr), brakes: fr }; this.X = {}; this.st.fl = .1; if (P.y < fl + .95) { P.y = fl + .95; this.st.ph = 'land'; this.v.set(0, 0, 0); this.lt = 0; }
  }
  stand(dt, surf, happy) { this.lt += dt; this.dead = clamp((this.lt - .4) / 2.6, 0, 1); this.p.y = surf(this.p.x, this.p.z) + .945; const u = happy ? sstep(1, 1.6, this.lt) * (.6 + .4 * Math.sin(this.lt * 3)) : 0; this.W = { stand: 1 - u, cheer: u }; if (this.lt > 4) this.st.ph = 'done'; if (!this.cp) { this.cp = this.p.clone(); this.cq = this.q.clone(); } }
  // called by Coop.draw(): puts the figure where the state says
  show(dt, first, inP) { const H = this.hero; if (inP) this.W = this.seat || { door: 1 }; H.pose(this.W, first ? 1 : dt, 7, this.X); this.st.h = this.h; this.st.c = this.gl ? [sstep(.35, 1.1, this.op), this.open, this.W.brakes || 0, this.W.brakes || 0, 0, 0, this.dead] : null; this.st.cp = this.cp || null; this.st.cq = this.cq || null; }
}
