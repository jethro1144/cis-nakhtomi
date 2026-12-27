// Shows the jump again from new cameras. The tape moves everybody; the world around them is moved by its own clock.
import * as THREE from 'three';
import { clamp, damp, lerp, sstep } from './lib.js';
import { Tape, HD, PB, best, reel, span, seekAt } from './tape.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), NAMES = ['რეჟისორის კამერა', 'თავისუფალი კამერა', 'კამერა ჩაფხუტიდან'];
export class Replay {
  // h: the game's own objects, see main.js
  constructor(h) { this.h = h; this.tape = new Tape(); this.on = false; this.acc = 0; this.vel = new V(); this.p = new V(); this.o = 0; this.L = []; this.dur = 0; }
  get ready() { return !this.on && this.tape.long > 3 && this.tape.marks().exit > 0; }
  reset(wing) { this.stop(); this.tape.reset(wing); this.acc = 1; this.t = 0; this.win = 0; }
  // ---------------- recording ----------------
  rec(dt, s) {
    const { hero, can, plane, coop } = this.h; this.t += dt; this.acc += dt; if (this.acc < (s.mode === 4 && s.agl > 60 ? .066 : .033)) return; this.acc = 0; const T = this.tape, M = []; for (const m of coop.list) if (m.live && m.hero) { let i = T.who.indexOf(m.id); if (i < 0 && T.who.length < 4) i = T.who.push(m.id) - 1; if (i >= 0) M[i] = m; }
    const F = new Float32Array(HD + PB * (1 + T.who.length)), P = plane.group; F.set([this.t, s.clk, s.score, s.near, s.mode, P.visible && P.position.distanceTo(hero.group.position) < 2500 ? 1 : 0, P.position.x, P.position.y, P.position.z, P.quaternion.x, P.quaternion.y, P.quaternion.z, P.quaternion.w, s.av[0], s.av[1], s.agl]); this.put(F, HD, hero, can); M.forEach((m, i) => this.put(F, HD + PB * (i + 1), m.hero, m.can)); T.push(F);
  }
  put(F, o, H, C) {
    const g = H.group; F[o] = 1; g.position.toArray(F, o + 1); g.quaternion.toArray(F, o + 4); let i = o + 8; for (const n in H.cur) { H.b[n].quaternion.toArray(F, i); i += 4; } F[o + 76] = H.col.uFlap.value; if (!C.group.visible) return; F[o + 77] = 1; const s = C.s; F.set([s.line, s.open, s.bl, s.br, s.fr, s.dead], o + 78); C.group.position.toArray(F, o + 84); C.group.quaternion.toArray(F, o + 87);
  }
  // ---------------- playing ----------------
  start(short) {
    if (!this.ready) return false; this.L = short ? best(this.tape, 15) : reel(this.tape); if (!this.L.length) return false; const h = this.h; this.short = !!short; this.dur = span(this.L); this.o = 0; this.i = -1; this.mode = 0; this.pause = false; this.wait = short ? .5 : 0; this.keep = [h.hero.group, h.can.group].map((g) => [g, g.visible]); this.wasP = h.plane.group.visible; this.on = true; this.jump = true; h.smoke.clear(); return true;
  }
  stop() {
    if (!this.on) return; const h = this.h; this.on = false; for (const [g, v] of this.keep) { h.near.add(g); g.visible = v; } h.plane.group.visible = this.wasP; h.hero.helmet.visible = true; h.smoke.clear(); h.play.av.reset(); for (const m of h.coop.list) if (m.hero) m.hide(); h.cut();
  }
  seek(o) { this.o = clamp(o, 0, this.dur - .01); this.jump = true; }
  camera() { this.mode = (this.mode + 1) % 3; this.h.cut(); return NAMES[this.mode]; }
  person(o, F, H, C, wing, t) {
    const g = H.group; g.visible = !!F[o]; if (!F[o]) { C.group.visible = false; return false; } g.position.fromArray(F, o + 1); g.quaternion.fromArray(F, o + 4); let i = o + 8; for (const n in H.cur) { H.b[n].quaternion.fromArray(F, i); i += 4; } H.col.uFlap.value = F[o + 76]; const c = !!F[o + 77]; C.group.visible = c; H.col.uDrop.value = c ? 1 : 0; H.suitUp(wing, !c); g.updateMatrixWorld(true);
    if (c) { const s = C.s; [s.line, s.open, s.bl, s.br, s.fr, s.dead] = F.subarray(o + 78, o + 84); C.group.position.fromArray(F, o + 84); C.group.quaternion.fromArray(F, o + 87); C.group.updateMatrixWorld(true); s.hp = C.group.worldToLocal(g.position.clone()).toArray(); C.update(t, H.hands(C.group)); } return true;
  }
  // everybody and everything at the moment t of the tape
  set(t, dt, time) {
    const h = this.h, T = this.tape, F = this.F = T.at(t), c = F[1]; h.gates.update(c); h.see.update(c); h.tgt.update(c); const P = h.plane.group; P.visible = !!F[5]; if (F[5]) { P.position.fromArray(F, 6); P.quaternion.fromArray(F, 9); }
    this.person(HD, F, h.hero, h.can, T.wing, time); for (const m of h.coop.list) { const i = T.who.indexOf(m.id); if (!m.hero) continue; if (i < 0 || !this.person(HD + PB * (i + 1), F, m.hero, m.can, T.wing, time)) { m.hide(); continue; } m.live = true; }
    const A = this.a1 ||= new Float32Array(HD + PB * 5), a = Math.max(T.f[0][0], t - .06), b = Math.min(T.f.at(-1)[0], t + .06); T.at(a, A); this.vel.fromArray(A, HD + 1); T.at(b, A); this.vel.sub(this.p.fromArray(A, HD + 1)).multiplyScalar(-1 / Math.max(.02, b - a)); if (this.vel.length() > 130) this.vel.setLength(130); this.p.fromArray(F, HD + 1); this.air = this.vel.length(); this.fly = F[4] > .5 && F[4] < 4.5; this.kind = ['plane', 'free', 'wing', 'canopy', 'canopy', 'done'][Math.round(F[4])]; void dt;
    if (this.vel.x ** 2 + this.vel.z ** 2 > 4) { const w = Math.atan2(this.vel.x, this.vel.z); this.hd = this.jump || this.hd === undefined ? w : this.hd + Math.atan2(Math.sin(w - this.hd), Math.cos(w - this.hd)) * (1 - Math.exp(-dt * 4)); } else if (this.hd === undefined) this.hd = 0; return F;
  }
  // smoke and snow need a few seconds of the past after a cut
  past(t) { const h = this.h; h.smoke.clear(); if (this.tape.f.some((F) => F[14] > 0)) h.play.av.reset(h.ter, h.place()); const a = Math.max(this.tape.f[0][0], t - 5), hot = h.smoky() || this.tape.f[0][14] > 0 || this.tape.at(t)[14] > 0; if (hot) for (let s = a; s < t; s += .07) { this.set(s, .07, s); h.trails(.07); this.snow(.07); } }
  snow(dt) { const F = this.F; if (F[14] > 0) this.h.play.av.update(dt, F[13], F[14], -F[HD + 3], this.h.play.h.quality()); }
  // one frame; gives the time that passed on the tape, or -1 at the end
  step(dt, time) {
    if (this.wait > 0) { this.wait -= dt; dt = 0; } if (this.pause) dt = 0; this.o += dt; if (this.o >= this.dur) return -1; const q = seekAt(this.L, this.o), s = this.L[q.i], nu = q.i !== this.i; const cont = nu && !this.jump && q.i === this.i + 1 && Math.abs(this.L[this.i].b - s.a) < .05; if (this.jump || nu && !cont) { this.jump = true; this.past(q.t); } this.i = q.i; this.s = s; const d = dt * s.v; this.set(q.t, d, time); if (!cont && nu) this.hd = Math.atan2(this.vel.x, this.vel.z); this.snow(d); this.view(s, q.t, d, nu || this.jump); this.jump = false;
    for (const [H, C] of [[this.h.hero, this.h.can], ...this.h.coop.list.filter((m) => m.live && m.hero).map((m) => [m.hero, m.can])]) { const sc = this.h.close(H.group.position, C.group.visible) ? this.h.near : this.h.far; for (const g of [H.group, C.group]) if (g.parent !== sc) sc.add(g); } const P = this.h.plane.group, ps = P.position.distanceTo(this.h.cam.position) > 320 ? this.h.far : this.h.near; if (P.parent !== ps) ps.add(P); return d;
  }
  // ---------------- cameras ----------------
  clear(c, p) { const { tgt, sol } = this.h, q = new V(); if (c.y < tgt.floor(c.x, c.z, c.y) + 1) return false; for (let i = 0; i < 14; i++) { q.lerpVectors(c, p, i / 14); if (q.y < tgt.floor(q.x, q.z, q.y) + .4 || sol.near(q) < .4) return false; } return true; }
  // a place beside the way, from where the whole shot can be seen
  stand(s, i) {
    const T = this.tape, A = new Float32Array(HD + PB * 5), P = (t) => new V().fromArray(T.at(t, A), HD + 1), g = s.k === 'ground', at = g ? T.marks().land : lerp(s.a, s.b, .56), p = P(at), v = P(Math.min(at + .3, s.b)).sub(P(at - .3)), h = Math.atan2(v.x, v.z), S = [s.a + .05, lerp(s.a, s.b, .3), at, lerp(s.a, s.b, .85)].map(P); let sg = i % 2 ? 1 : -1;
    for (const [r, u, f] of g ? [[7, 1.6, 6], [6, 2.4, 3], [9, 3.5, 5], [12, 6, 0]] : [[9, 1.5, 0], [13, 5, 0], [8, 8, 0], [22, 9, 0], [30, 20, 0]]) for (let k = 0; k < 2; k++, sg = -sg) { const c = p.clone().add(new V(Math.cos(h) * r * sg + Math.sin(h) * f, 0, -Math.sin(h) * r * sg + Math.cos(h) * f)); c.y = g ? this.h.tgt.floor(c.x, c.z, p.y + 3) + u : Math.max(c.y + u, this.h.tgt.floor(c.x, c.z, c.y) + 1.6); if (S.every((q) => this.clear(c, q))) return c; } return null;
  }
  view(s, t, dt, nu) {
    const h = this.h, { cam, hero, cs } = h, F = this.F, p = this.p, cn = F[HD + 77] ? sstep(.2, 1, F[HD + 79]) * (1 - F[HD + 83]) : 0, sg = this.i % 2 ? 1 : -1, u = clamp((t - s.a) / (s.b - s.a), 0, 1), q = p.clone(); q.y += .15 + cn * 2.6; let k = this.mode === 1 ? 'free' : this.mode === 2 ? 'helmet' : s.k, fov = 50; if (nu) { this.sp = null; if (k === 'pass' || k === 'ground') this.sp = this.stand(s, this.i); h.cut(); } if ((k === 'pass' || k === 'ground') && !this.sp) k = k === 'pass' ? 'chase' : 'front'; if (k === 'helmet' && (F[4] < .5 || F[4] > 4.5)) k = 'front';
    hero.helmet.visible = k !== 'helmet'; cam.up.set(0, 1, 0); if (k === 'helmet') { const e = new V(0, 1.675, .2).add(hero.helmet.position).applyMatrix4(hero.b.head.matrixWorld), f = this.vel.clone().normalize(), hz = new V(Math.sin(this.hd), 0, Math.cos(this.hd)); if (F[4] < 1.5) f.multiplyScalar(.6).add(hz); else if (F[4] > 2.5) f.copy(hz).addScaledVector(UP, -.25); else f.addScaledVector(UP, .2); cam.position.copy(e); cam.lookAt(f.add(e)); const x = new V(1, 0, 0).applyQuaternion(hero.group.quaternion); cam.rotateZ(clamp(-Math.asin(clamp(x.y, -1, 1)) * .75, -1.1, 1.1)); const Q = cam.quaternion.clone(); if (nu || !this.hq) this.hq = Q; else this.hq.slerp(Q, 1 - Math.exp(-Math.max(dt, 1e-4) * 12)); cam.quaternion.copy(this.hq); fov = 84; }
    else if (k === 'pass' || k === 'ground') { cam.position.copy(this.sp); const d = cam.position.distanceTo(q), size = k === 'ground' ? 2.5 + cn * 8.4 : 5.5; fov = clamp(2 * Math.atan(size / Math.max(d, 1)) * 57.3, k === 'ground' ? 15 : 9, 62); }
    else if (k === 'exit') { const P = h.plane.group, c = new V(4.4 + u * 1.2, h.plane.kind === 'plane' ? .3 : 1.7, 2.9 * sg); P.updateMatrixWorld(true); if (F[5]) this.pe = c.applyMatrix4(P.matrixWorld); if (this.pe) cam.position.copy(this.pe); else cam.position.copy(q).add(new V(3, 1, 3)); fov = 54; }
    else {
      const w = F[4] < 2.5 && this.tape.wing, H = this.hd; let [a, e, r] = { front: [H + sg * (.5 + .4 * u), .1, 4], orbit: [H + sg * (1 + u * 1.4), .3 - .35 * u, 4.6], side: [H + sg * (1.65 - .4 * u), .04, 4.4], chase: [H + Math.PI + sg * .2 * (1 - u), w ? .3 : .24, 4.8], open: [H + Math.PI - sg * (.7 - .5 * u), .16, 6 + 5 * cn], free: [H + Math.PI + cs.az, cs.el, 4.8 * cs.d] }[k] || [H, .1, 5]; if (k !== 'open') r *= 1 + cn * 1.7; const D = new V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); if (w && k !== 'free') D.y -= clamp(this.vel.y / Math.max(this.air, 1), -.7, .7) * -Math.cos(a - H) * .9;
      D.normalize(); let c; for (let j = 0; j < 5; j++) { c = q.clone().addScaledVector(D, r); if (this.clear(c, q)) break; r *= .82; D.y += .12; D.normalize(); } const fl = h.tgt.floor(c.x, c.z, c.y) + .7; if (c.y < fl) c.y = fl; if (nu || !this.off) this.off = c.sub(q); else this.off.lerp(c.sub(q), 1 - Math.exp(-Math.max(dt, 1e-4) * 5)); cam.position.copy(q).add(this.off); fov = w ? 66 : cn > .5 ? 52 : 56;
    }
    if (k !== 'helmet') { const l = q.clone(); if (cam.aspect < 1) l.y += 0; cam.lookAt(l); const j = this.fly && k !== 'ground' && k !== 'pass' ? .0016 * clamp(this.air / 60, 0, 1.4) : .0006; cam.rotateX(Math.sin(t * 29) * Math.sin(t * 7.3) * j); cam.rotateY(Math.sin(t * 23 + 1) * Math.sin(t * 5.9) * j); } if (cam.aspect < 1) fov *= 1.18; cs.fov = nu ? fov : damp(cs.fov, fov, 6, Math.max(dt, 1e-4)); cam.fov = cs.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
