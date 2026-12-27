// Flight model: ISA atmosphere, sheared wind with turbulence, anisotropic body drag in freefall,
// staged canopy inflation and a lift/drag point-mass canopy whose flare emerges from the forces.
import * as THREE from 'three';
import { clamp, damp, lerp, sstep } from './lib.js';

const V = THREE.Vector3, G = 9.80665, UP = new V(0, 1, 0);
export const MASS = 95, S_CAN = 19.5; // jumper with gear (kg), canopy area (m²)
export const CANS = { std: [19.5, 1], fast: [11.5, 1.5], acc: [25, .85] }; // area, how briskly it banks

export const density = (h) => 1.225 * Math.pow(Math.max(.05, 1 - 2.25577e-5 * h), 4.25588);
export const temperature = (h) => 15 - .0065 * h;

export class Wind {
  constructor() { this.speed = 4; this.dir = .6; this.turb = .2; this.t = 0; this.out = new V(); this.lift = null; }
  at(agl, t, pos) {
    const h = Math.max(agl, 1), s = this.speed * Math.min(3.2, Math.pow(h / 10, .12) + h / 5200), a = this.dir + h * .00012;
    const o = this.out.set(Math.cos(a) * s, 0, Math.sin(a) * s), k = this.turb * (.35 + this.speed * .13) * (h < 400 ? 1 : .75);
    const n = (f, p) => Math.sin(t * f + p + pos.x * .011) * .6 + Math.sin(t * f * 2.17 + p * 1.7 + pos.z * .013) * .3 + Math.sin(t * f * 4.9 + p * 2.3) * .16;
    o.x += n(.71, 1) * k; o.z += n(.63, 4) * k; o.y += n(.83, 7) * k * .8; if (this.lift && t) o.y += this.lift.at(pos); return o;
  }
}

export class Jumper {
  constructor(wind) { this.wind = wind; this.pos = new V(); this.vel = new V(); this.q = new THREE.Quaternion(); this.S = S_CAN; this.brisk = 1; this.reset(); }
  reset() {
    this.agl = 1e4; // not the height of the last landing
    Object.assign(this, { mode: 'plane', heading: 0, yawRate: 0, pitch: 0, roll: 0, trick: null, spin: 0, flips: 0, depT: 0, line: 0, open: 0, bl: 0, br: 0, fr: 0, bank: 0, stall: 0, g: 1, gMax: 1, air: 0, dens: 1.2, t: 0, ffT: 0, canT: 0, maxV: 0, up: new V(0, 1, 0), aad: false, terminal: 0, twist: 0, ca: .5, phi: 0, gam: 0, wT: 0, wing: false, nerve: 0, bst: 0 });
    this.lastA = new V(); this.airV = new V();
  }
  exit(pos, vel, heading) { this.pos.copy(pos); this.vel.copy(vel); this.heading = heading; this.mode = this.wing ? 'wing' : 'free'; this.ffT = this.wT = 0; }
  deploy(auto) { if (this.mode !== 'free' && this.mode !== 'wing') return false; this.mode = 'deploy'; this.depT = 0; this.line = 0; this.open = 0; this.aad = !!auto; this.depAlt = this.agl; this.twist = clamp(this.yawRate * .5 + this.trickRate() * .4, -1.6, 1.6); return true; }
  trickRate() { return this.trick ? 1 : 0; }

  step(dt, inp, agl, time) {
    this.agl = agl; this.t += dt; const w = this.wind.at(agl, time, this.pos), va = this.airV.copy(this.vel).sub(w), sp = this.air = va.length(), rho = this.dens = density(this.pos.y);
    const F = new V(), vh = sp > .1 ? va.clone().divideScalar(sp) : new V(0, -1, 0), q = .5 * rho * sp * sp;
    if (this.mode === 'free') {
      this.ffT += dt; const auth = clamp(q / 700, 0, 1); // control authority grows with dynamic pressure
      this.yawRate = damp(this.yawRate, inp.turn * 2.4 * auth, 3.2, dt); this.heading -= this.yawRate * dt;
      const tp = inp.dive ? 1.42 : inp.pitch > 0 ? inp.pitch * .82 : inp.pitch * .2; this.pitch = damp(this.pitch, tp, 1.5 + auth, dt); this.roll = damp(this.roll, inp.turn * .42 * auth, 3, dt);
      if (this.trick) { const T = this.trick; T.t += dt / T.d; if (T.t >= 1) { this.trick = null; this.flips++; } }
      const rel = new V(Math.sin(this.heading), 0, Math.cos(this.heading)), left = new V().crossVectors(UP, rel).normalize();
      // body frame relative to the airflow: belly into the wind, head toward the heading
      const zb = vh.clone(), xb = left.clone().addScaledVector(zb, -left.dot(zb)).normalize(), yb = new V().crossVectors(zb, xb); 
      const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xb, yb, zb)); const loc = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch + (this.trick?.a === 'x' ? this.trick.s * this.ease(this.trick.t) * 6.2832 : 0), this.trick?.a === 'y' ? this.trick.s * this.ease(this.trick.t) * 6.2832 : 0, 0, 'YXZ'));
      const tgt = base.multiply(loc).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -this.roll)); this.q.slerp(tgt, 1 - Math.exp(-dt * (this.trick ? 22 : 7)));
      // anisotropic drag: belly, side and head areas (CdA, m²)
      const trk = sstep(.25, .8, this.pitch), dv = sstep(.9, 1.4, this.pitch), sl = sstep(0, -.2, this.pitch); const A = [lerp(.5, .3, dv), lerp(lerp(.34, .13, trk), .245, dv), lerp(lerp(.625, .44, trk), .5, dv) + sl * .13], iq = this.q.clone().invert(), lv = va.clone().applyQuaternion(iq);
      F.set(-A[0] * lv.x, -A[1] * lv.y, -A[2] * lv.z).multiplyScalar(.5 * rho * sp).applyQuaternion(this.q);
      F.addScaledVector(rel, .11 * trk * (1 - dv) * q); // cambered tracking body adds lift
      this.terminal = Math.sqrt(2 * MASS * G / (rho * lerp(A[2], A[1], Math.sin(clamp(this.pitch, 0, 1.5)) ** 2)));
    } else if (this.mode === 'wing') {
      // wingsuit: the keys command a turn rate and a glide angle, the lift bends the path there within a g limit, and speed comes only from height and drag
      this.wT += dt; const dive = inp.dive ? 1 : 0, br = Math.max(0, -inp.pitch) * (1 - dive), ctl = sstep(15, 34, sp), cap = 58 / Math.max(sp, 24);
      this.yawRate = damp(this.yawRate, inp.turn * Math.min(1.15, cap) * (1 + .3 * br), 12, dt); this.phi = damp(this.phi, clamp(Math.atan(this.yawRate * sp / G) * .88, -1.2, 1.2) * ctl, 11, dt); this.pitch = damp(this.pitch, dive ? 1 : inp.pitch, 7, dt);
      const act = Math.asin(clamp(-vh.y, -1, 1)), glide = lerp(.95, .25, sstep(20, 48, sp)), hv = Math.hypot(va.x, va.z);
      const gt = dive ? 1.02 : inp.pitch > 0 ? lerp(glide, .64, inp.pitch) : lerp(glide, lerp(.5, -.24, sstep(36, 62, sp)), br); this.gam += clamp((gt - this.gam) * 5, -cap * .62, cap * .62) * dt; this.gam += (act - this.gam) * (1 - ctl) * Math.min(1, dt * 12);
      this.heading -= this.yawRate * ctl * dt; if (hv > 2) { const d = Math.atan2(va.x, va.z) - this.heading; this.heading += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - ctl) * (1 - Math.exp(-dt * 9)); }
      this.ca = damp(this.ca, inp.pitch > 0 || dive ? .15 : lerp(.5, 1.1, br), 6, dt); this.roll = -this.phi;
      if (this.trick) { const T = this.trick; T.t += dt / T.d; const k = T.s * 27 * Math.sin(Math.PI * Math.min(1, T.t)) * dt; this.pos.x += Math.cos(this.heading) * k; this.pos.z -= Math.sin(this.heading) * k; if (T.t >= 1) { this.trick = null; this.flips++; } } // a barrel roll also side-steps
      const kd = 4.9e-4 * rho / 1.05 * (1 + (sp / 150) ** 2) * (1 + .45 * (this.yawRate / cap) ** 2 + .5 * br), nv = va.clone().multiplyScalar(1 - kd * sp * dt); nv.y -= G * dt; let s1 = nv.length();
      { const on = inp.boost && this.nerve > 0 ? 1 : 0; this.bst = damp(this.bst, on, on ? 7 : 3, dt); if (on) this.nerve = Math.max(0, this.nerve - dt * .3); s1 += this.bst * 10.5 * dt; } // nerve collected near the rock turns into speed
      const cg = Math.cos(this.gam), D = new V(Math.sin(this.heading) * cg, -Math.sin(this.gam), Math.cos(this.heading) * cg); nv.lerp(D.multiplyScalar(s1), 1 - Math.exp(-dt * 16 * ctl)); nv.setLength(s1); F.copy(nv).sub(va).divideScalar(dt); F.y += G; F.multiplyScalar(MASS);
      const f = new V(Math.sin(this.heading), 0, Math.cos(this.heading)), side = new V().crossVectors(UP, f); side.addScaledVector(vh, -side.dot(vh)).normalize(); const ld = new V().crossVectors(vh, side).applyAxisAngle(vh, this.phi), roll = this.trick ? this.trick.s * this.ease(this.trick.t) * 6.2832 : 0;
      const al = lerp(1.3, .1 + .3 * this.ca, sstep(9, 34, sp)), y = vh.clone().multiplyScalar(Math.cos(al)).addScaledVector(ld, Math.sin(al)), z = vh.clone().multiplyScalar(Math.sin(al)).addScaledVector(ld, -Math.cos(al)); if (roll) z.applyAxisAngle(y, roll);
      const x = new V().crossVectors(y, z); this.q.slerp(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), 1 - Math.exp(-dt * (this.trick ? 24 : lerp(2.4, 14, sstep(.3, 2.2, this.wT)))));
    } else if (this.mode === 'deploy' || this.mode === 'canopy') {
      this.depT += dt; const inflating = this.mode === 'deploy';
      if (inflating) {
        this.line = sstep(.35, 1.25, this.depT); // pilot chute, bag lift-off, line stretch
        if (this.depT > 1.2) this.open = Math.min(1, this.open + dt * lerp(.2, .55, this.open) * clamp(sp / 30, .5, 1.4) * clamp(1.35 - (this.g - 2.4) * .42, .08, 1));
        if (this.open >= 1) { this.mode = 'canopy'; }
      } else this.canT += dt;
      const o = this.open, ctl = sstep(.75, 1, o);
      const tl = clamp(inp.brake + Math.max(0, inp.turn2), 0, 1), tr = clamp(inp.brake + Math.max(0, -inp.turn2), 0, 1);
      this.bl = damp(this.bl, tl * ctl, 5.5, dt); this.br = damp(this.br, tr * ctl, 5.5, dt); this.fr = damp(this.fr, inp.riser * ctl * (1 - Math.min(1, inp.brake * 2)), 3, dt);
      const bk = Math.min(this.bl, this.br), bm = (this.bl + this.br) / 2, df = this.bl - this.br;
      this.stall = damp(this.stall, bk > .93 && sp < 7.4 * Math.sqrt(S_CAN / this.S) ? 1 : 0, bk > .93 ? 1.1 : 2.5, dt);
      const fwd = new V(Math.sin(this.heading), 0, Math.cos(this.heading)), side = new V().crossVectors(UP, fwd);
      this.bank = damp(this.bank, clamp(df * .95 * this.brisk ** .6, -1.05 * this.brisk ** .35, 1.05 * this.brisk ** .35) * clamp(sp / 11 * Math.sqrt(this.S / S_CAN), .3, 1.35), 1.75 * this.brisk, dt);
      let ld = new V().crossVectors(vh, side); if (ld.lengthSq() < .01) ld.copy(fwd); ld.normalize(); ld.applyAxisAngle(vh, -this.bank);
      const CL = (.445 + .5 * bm - .15 * this.fr) * (1 - .65 * this.stall), CD = .118 + .06 * bm + .24 * bm * bm + .5 * this.stall + .01 * this.fr, S = this.S;
      const drogue = this.depT > .3 ? .32 : 0, reef = .75 * o ** 1.7 * S * (1 - sstep(.62, 1, o)); // round-parachute behaviour while reefed
      const fly = sstep(.45, 1, o); F.addScaledVector(vh, -q * (CD * S * fly + reef + drogue + lerp(.6, .42, fly))).addScaledVector(ld, q * CL * S * fly);
      // heading follows the airflow; toggles add direct yaw when slow
      const hv = Math.hypot(va.x, va.z); if (fly > .1 && hv > 1.5) { const a = Math.atan2(va.x, va.z); let d = a - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); this.heading += d * (1 - Math.exp(-dt * 3.2 * fly)); } this.heading += df * .32 * dt * ctl;
      this.yawRate = 0; if (this.twist && o > .8) this.twist = damp(this.twist, 0, .8, dt);
    }
    const a = F.divideScalar(MASS); this.gNow = a.length() / G; this.g = damp(this.g, this.gNow, 14, dt); this.gMax = Math.max(this.gMax, this.g);
    if (this.mode === 'deploy' || this.mode === 'canopy') { // hang along the specific force: pendulum response
      const d = a.lengthSq() > .5 ? a.clone().normalize() : UP; this.up.lerp(d, 1 - Math.exp(-dt * lerp(2.2, 4.2, this.open))).normalize();
      const f = new V(Math.sin(this.heading), 0, Math.cos(this.heading)), x = new V().crossVectors(this.up, f).normalize(), z = new V().crossVectors(x, this.up); const tq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, this.up, z)); this.q.slerp(tq, 1 - Math.exp(-dt * lerp(2.5, 9, this.open)));
    }
    a.y -= G; this.vel.addScaledVector(a, dt); this.pos.addScaledVector(this.vel, dt); this.maxV = Math.max(this.maxV, this.vel.length());
  }
  ease(t) { return t * t * (3 - 2 * t); }
  doTrick(a, s) { if (this.mode === 'wing') { if (this.trick || this.air < 32) return false; this.trick = { a: 'y', s, t: 0, d: .8 }; return true; } if (this.mode === 'free' && !this.trick && this.air > 32) { this.trick = { a, s, t: 0, d: a === 'x' ? 1.35 : .95 }; return true; } return false; }
}

// Upwind release point so that a mid-range deployment drifts back over the target.
export function spot(wind, agl, open, planeV, dir) {
  const p = new V(), v = planeV.clone(); let h = agl, t = 0; const dt = .1, save = wind.turb; wind.turb = 0;
  while (h > open && t < 260) { const w = wind.at(h, 0, p), a = v.clone().sub(w), s = a.length(); a.multiplyScalar(-.5 * density(h) * s * .62 / MASS); a.y -= G; v.addScaledVector(a, dt); p.addScaledVector(v, dt); h += v.y * dt; t += dt; }
  while (h > 0) { const w = wind.at(h, 0, p); p.x += w.x * .5; p.z += w.z * .5; h -= 2.3; } wind.turb = save;
  return p.multiplyScalar(-1).setY(0).addScaledVector(dir, 0);
}
