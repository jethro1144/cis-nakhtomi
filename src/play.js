// Runs the chosen game mode during one jump: computer players, the avalanche, the figures, the rescue, and what the screen says about them.
import * as THREE from 'three';
import { fit, FINISH, PRIZE, HOOP_NERVE, standings, A0, A_END, pace, edge, CAUGHT, SAFE, figure, slotOf, HOLD, BREAK, figPts, LATE, REACH, SOFT, victim, catchPts } from './modes.js';
import { isWing, laneX, PLACES } from './data.js';
import { Avalanche, stuff } from './avalanche.js';
import { Bot } from './bots.js';
import { density, MASS } from './physics.js';
import { clamp, damp, lerp, sstep } from './lib.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), dir = (h) => new V(Math.sin(h), 0, Math.cos(h)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), BELLY = new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), Math.PI / 2);
const at = (m) => (m.bot ? m.p : m.hero.group.position); // where another player is right now
const HANG = new V(0, -.04, .33); // where the rescued one hangs, in the frame of the rescuer
export const mt = (s) => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0').replace('.', ',');
export class Play {
  // h: {set, coop, J, score, course, ter, tgt, wind, snd, near, far, toast, say, phase(), hero, area(S), caught(), touch(), pull(), groundY(), quality()}
  constructor(h) { this.h = h; this.av = new Avalanche(h.near, h.far); this.m = 'free'; const g = new THREE.TorusGeometry(.78, .035, 10, 48); g.rotateX(Math.PI / 2); this.marks = [0, 1, 2, 3, 4].map(() => { const m = h.course.ring(g); h.near.add(m); return m; }); this.clean(); }
  get k() { return fit(this.h.set.game, isWing(this.h.set.place)); }
  get solo() { return !this.h.coop.paired; }
  get bots() { return this.h.coop.bots; }
  clean() { const { coop } = this.h; coop.setBots([]); coop.grips = null; Object.assign(this, { m: 'free', fin: 0, out: 0, f: { s: A0, v: 0 }, gap: 1e4, pow: 0, shk: 0, rum: 0, idx: -1, hold: 0, ft: 0, fig: 0, b: null, rv: new V(), brk: 0, role: '', took: 0, got: null, lost: 0, last: new V(), place: 0, safe: 0, by: '' }); this.av.reset(); for (const m of this.marks) m.visible = false; }
  begin() {
    this.clean(); this.m = this.k; const n = { race: 3, form: 3, resc: 1 }[this.m]; if (n && this.solo) this.h.coop.setBots(Array.from({ length: n }, (_, i) => { const b = new Bot(this.h.coop, i, i); b.seat = isWing(this.h.set.place) && this.h.set.start !== 'heli' ? { stand: 1 } : { door: 1 }; if (this.m === 'race') b.info.sm = 2; return b; }));
    if (this.m === 'aval') this.av.reset(this.h.ter, this.h.set.place); if (this.m === 'resc') { const n1 = this.h.coop.real.length + 1, v = this.solo ? 1 : victim(this.h.coop.run, n1); this.vo = v; this.role = v === this.h.coop.order ? 'vic' : 'res'; }
  }
  // seconds this player jumps after the count
  get late() { return this.m === 'resc' && this.role === 'res' ? LATE : 0; }
  get count() { return this.m === 'free' ? 0 : 3; } // the count before a jump alone
  get noChute() { return this.m === 'resc' && this.role === 'vic'; }
  intro() { return { race: 'ხტომა ერთდროულად იწყება. Space იწყებს ათვლას', aval: 'ზვავი უკვე იძვრის. Space და გაფრინდი', form: 'Space იწყებს ათვლას, ყველა ერთად ხტება', resc: this.role === 'vic' ? 'შენ უპარაშუტოდ ხტები! მეგობარი დაგეწევა' : (this.solo ? this.bots[0]?.info.name : this.vict()?.info?.name || 'მეგობარი') + ' უპარაშუტოდ ხტება. დაეწიე!' }[this.m]; }
  vict() { return this.h.coop.list.find((m) => m.order === this.vo); }
  // still in the plane: the one without a parachute goes first
  plane(runT, door, v) { const { coop } = this.h, b = this.bots[0]; if (this.m === 'resc' && b && coop.jumpAt && runT >= coop.jumpAt && b.st.ph === 'plane') { b.jump(door, v, Math.atan2(v.x, v.z)); this.h.say(b.info.name + ' უპარაშუტოდ გადახტა!', 2, 1); this.h.snd.tone(990, .2, .08); } }
  exit(p, v) {
    const { J, course, ter, coop, set } = this.h, surf = (x, z) => ter.surface(x, z); if (this.m === 'free') return '';
    if (this.m === 'race') {
      const P = course.main.map((o) => o.pos), w = PLACES[set.place].w; this.bots.forEach((b, i) => { b.jump(p.clone().add(new V((i - 1) * 2.4 + (i > 0 ? 1.4 : -1.4), 0, .3 * i)), v.clone(), 0); b.race(P, surf, [.46, .28, .12][i]); });
      const x = laneX(w, FINISH), g = surf(x, -FINISH) + 52; course.add(new V(x, g, -FINISH), new V((laneX(w, FINISH - 8) - laneX(w, FINISH + 8)) / 16, 0, 1).normalize(), 26, 'fin'); Object.assign(course.list.at(-1), { opt: 1, low: 500 }); this.gate = course.list.at(-1).pos; return 'რბოლა! რგოლი ნერვს გიმატებს, F აჩქარებს';
    }
    if (this.m === 'aval') return stuff(set.place).n + ' მოდის! იფრინე ქვემოთ და არ გაჩერდე';
    course.clear(); if (this.m === 'form') { const h = J.heading; this.b = { p: p.clone(), v: v.clone(), h }; this.bots.forEach((b, i) => { b.jump(p.clone().add(new V((i - 1) * .8, .2 + i * .3, i * .5)), v.clone(), h); b.rv = new V(Math.sin(i * 2.1) * 2, 0, Math.cos(i * 2.1) * 2); }); return 'დაიკავე ყვითელი რგოლი: W A S D'; }
    if (this.role === 'vic') return 'პარაშუტი არ გაქვს! S გაანელებს ვარდნას, დაელოდე'; const q = this.vict(); if (q) { const d = (q.bot ? q.p : q.hero?.group.position || p).clone().sub(p); J.heading = Math.atan2(d.x, d.z); } return 'დაეწიე! Shift ყვინთავს, W წინ მიდის, S ათანაბრებს, ახლოს G დაიჭირე';
  }
  // ---- before the physics: may take the controls over; true: skip the physics of this player ----
  before(dt, inp, keys) {
    const { J } = this.h; if (this.m === 'form' && this.b && !this.brk && J.mode === 'free' && J.t > 1.6) this.steerFig(dt, inp); if (this.m === 'resc' && J.mode === 'free') return this.rescue(dt, inp, keys); return false;
  }
  crew() { const { coop, phase } = this.h, L = coop.list.filter((m) => m.live && m.st.ph === 'fly' && !m.st.c && !m.gl).map((m) => ({ o: m.order, m })); if (phase() === 'fly' && this.h.J.mode === 'free') L.push({ o: coop.order, me: 1 }); return L.sort((a, b) => a.o - b.o); }
  slot(who, n) { const b = this.b, [r, f, a] = figure(this.idx, this.seed).p(slotOf(this.idx, who, n), n), d = dir(b.h); return { p: b.p.clone().addScaledVector(d, f).add(new V(-d.z * r, 0, d.x * r)), h: b.h - a, k: slotOf(this.idx, who, n) }; }
  steerFig(dt, inp) { // flying against the others instead of against the air: the group is the frame
    const { J } = this.h, b = this.b, d = dir(b.h), c = new V().addScaledVector(d, inp.pitch).add(new V(d.z * -inp.turn, 0, d.x * inp.turn)), rv = this.rv.copy(J.vel).sub(b.v), L = this.crew(), me = L.findIndex((x) => x.me), s = this.idx >= 0 && L.length > 1 ? this.slot(me, L.length) : null, blend = sstep(1.6, 3.2, J.t); if (c.length() > 1) c.normalize();
    rv.addScaledVector(c, dt * 10); if (s) { const e = s.p.clone().sub(J.pos).setY(0), l = e.length(); if (l < 2.2) rv.addScaledVector(e, dt * (c.length() ? 2 : 6)); const q = wrap(s.h - J.heading); J.heading += q * (1 - Math.exp(-dt * 3)); } const y = clamp((b.p.y - J.pos.y) * 1.6, -9, 9); rv.y = damp(rv.y, y, 4 * blend, dt); const k = Math.exp(-dt * (c.length() ? .9 : 2.2)); rv.x *= k; rv.z *= k; const hs = Math.hypot(rv.x, rv.z); if (hs > 8) { rv.x *= 8 / hs; rv.z *= 8 / hs; }
    for (const x of L) if (!x.me) { const e = J.pos.clone().sub(at(x.m)), l = e.length(); if (l < 1.15 && l > .01) rv.addScaledVector(e.setY(0).normalize(), (1.15 - l) * dt * 40); }
    J.vel.copy(b.v).add(rv); J.yawRate = 0; J.lean = [inp.turn, inp.pitch]; inp.turn = 0; inp.pitch = clamp(inp.pitch * .1, -.1, .1); inp.dive = 0;
  }
  rescue(dt, inp, keys) {
    const { J, coop } = this.h;
    if (this.role === 'vic') {
      const m = coop.real.find((x) => x.live && x.st.gm && x.st.gm[0] === coop.order + 1); if (!m) { this.got = null; if (J.agl < 420 && J.t > 5) { this.lost = 1; this.h.pull(true); this.h.say('ვერ მოასწრეს: საიდუმლო სათადარიგომ გიშველა', 4, 1); } return false; }
      if (!this.got) { this.got = m; this.caught(m.st.gm[1], m.info.name + ' დაგეწია!'); } if (m.st.ph === 'fly') { this.last.copy(m.st.v); this.pose(m.hero.group, J.pos, J.q); J.pos.addScaledVector(m.st.v, dt); J.vel.copy(m.st.v); J.air = J.vel.length(); J.t += dt; J.heading = m.st.h; J.agl = J.pos.y - this.h.tgt.floor(J.pos.x, J.pos.z, J.pos.y); return true; }
      J.mode = 'canopy'; J.vel.copy(this.last); this.h.touch(this.h.tgt.floor(J.pos.x, J.pos.z, J.pos.y)); return true;
    }
    const q = this.vict(); if (this.took || !q || !q.live) return false; const other = coop.real.find((x) => x.st?.gm && x.st.gm[0] === this.vo + 1); if (other) { if (!this.by) { this.by = other.info.name; this.h.say(this.by + ' პირველი დაეწია', 3); } return false; } if (q.st.c || q.st.ph !== 'fly') { if (!this.lost) { this.lost = 1; this.h.say(q.info.name + ' ვერ დაიჭირე: სათადარიგო გაიხსნა', 3, 1); } return false; }
    const u = at(q).clone().sub(J.pos), d = u.length(), rel = J.vel.clone().sub(q.st.v).length(); this.dist = d; this.rel = rel; { // the friend is the frame: W glides the way you look, S takes the speed of the friend, Shift dives
      const r = J.vel.clone().sub(q.st.v), f = dir(J.heading), W = Math.max(0, inp.pitch), S = Math.max(0, -inp.pitch), on = sstep(.6, 2.5, J.t), k = Math.exp(-dt * on * (S ? 1.9 : .5)); r.x *= k; r.z *= k; if (!inp.dive) r.addScaledVector(f, dt * on * W * 15); const h = Math.hypot(r.x, r.z), top = lerp(28, 9, sstep(70, 12, d)); if (on > .9 && h > top) { const c = damp(h, top, 3, dt) / h; r.x *= c; r.z *= c; }
      if (S) r.y = damp(r.y, clamp(u.y * .9, -4, 7), 1.7 * on, dt); else if (!inp.dive && Math.abs(u.y) < 30) r.y = damp(r.y, clamp(u.y * .5, -5, 5), .8 * on, dt); J.vel.copy(q.st.v).add(r); if (inp.pitch > 0) inp.pitch *= .3;
    } if (keys.has('KeyG')) {
      if (d < REACH && rel < SOFT) { this.took = this.vo + 1; this.at = J.pos.y - this.h.groundY(); this.h.area(14.5); this.caught(this.at, 'დაიჭირე!'); this.h.say(q.info.name + ' ხელში გყავს! გახსენი 950 მეტრზე', 4, 1); }
      else if (d < 26) { u.multiplyScalar(1 / Math.max(d, .01)); J.vel.lerp(u.multiplyScalar(Math.min(14, 2 + d * 1.1)).add(q.st.v), 1 - Math.exp(-dt * 2.6)); inp.dive = 0; inp.pitch *= .2; }
    } return false;
  }
  caught(agl, t) { const x = catchPts(agl); this.at = agl; this.h.score.p.mode += x; this.h.toast(t, x); for (const [i, f] of [523, 659, 784].entries()) this.h.snd.tone(f, .2, .09, i * .1); }
  pose(g, p, q) { q.copy(g.quaternion); p.copy(HANG).applyQuaternion(g.quaternion).add(g.position); }
  hoop() { if (this.m === 'race') this.h.J.nerve = Math.min(1, this.h.J.nerve + HOOP_NERVE); }
  // ---- every frame of the jump, after the physics ----
  tick(dt) {
    if (this.m === 'free') return; this.seed = this.h.seed(); const { J, phase } = this.h, fly = phase() === 'fly'; this[this.m](dt, J, fly); for (const b of this.bots) { b.t += dt; const S = (x, z) => this.h.tgt.floor(x, z, 1e5); if (b.gl && b.st.ph === 'fly') b.glide(dt, this.aim(b), S, this.h.wind); else if (b.st.ph === 'land' || b.st.ph === 'done') b.stand(dt, S, 1); }
  }
  aim(b) { const t = this.h.tgt.pos, a = b.k * 2.3 + 1; return (this.o ||= new V()).set(t.x + Math.sin(a) * (14 + b.k * 9), 0, t.z + Math.cos(a) * (14 + b.k * 9)); }
  // race: time to the finish line
  race(dt, J, fly) {
    for (const b of this.bots) if (b.st.ph === 'fly' && !b.gl) b.fly(dt, this.out ? 0 : -b.p.z - -J.pos.z); const s = -J.pos.z; if (this.fin || this.out) return; if (fly && s <= FINISH) {
      this.fin = J.t - (FINISH - s) / Math.max(20, Math.abs(J.vel.z)); const L = this.rows(), i = L.findIndex((x) => x.me); this.place = i + 1; const x = L.length > 1 ? PRIZE[i] || 100 : 500; this.h.score.p.mode += x; this.h.toast(L.length > 1 ? 'ფინიში: ადგილი ' + (i + 1) : 'ფინიში', x); this.h.say(mt(this.fin) + (i ? '' : ', პირველი ხარ!'), 3); for (const [k, f] of (i ? [523, 659] : [523, 659, 784, 1047]).entries()) this.h.snd.tone(f, .2, .09, k * .11);
    } else if (!fly) this.out = 1;
  }
  rows() { // the race as it stands
    const { J, coop } = this.h, L = [{ me: 1, n: coop.name || 'შენ', t: this.fin, s: -J.pos.z, out: this.out }]; for (const m of coop.list) if (m.live && m.info && m.st.ph !== 'plane' && m.st.ph !== 'menu') L.push({ n: m.info.name, t: m.bot ? m.fin || 0 : m.st.gm?.[0] || 0, s: -at(m).z, out: !m.bot && !!m.st.gm?.[1] }); return standings(L);
  }
  // avalanche: the first player in the list drives it, the others follow
  aval(dt, J, fly) {
    const { coop, ter } = this.h, f = this.f, up = coop.real.filter((m) => m.live && m.fresh && m.st.ph === 'fly' && m.st.gm), boss = up.sort((a, b) => a.order - b.order)[0], me = -J.pos.z, wing = fly && J.mode === 'wing'; if (boss && (!fly || boss.order < coop.order)) { const e = boss.st.gm[1] - boss.st.gm[2] * boss.age(); f.s = Math.abs(f.s - e) > 60 ? e : damp(f.s, e, 5, dt) - boss.st.gm[2] * dt; f.v = boss.st.gm[2]; }
    else { let g = 1e4; for (const d of [wing ? f.s - me : 1e4, ...up.map((m) => (m.st.c ? 1e4 : f.s + m.hero.group.position.z))]) if (d > -25) g = Math.min(g, d); // whoever it has already passed no longer holds it back
      f.v = pace(g > 9e3 ? 260 : g, J.t, f.s); f.s -= f.v * dt; }
    this.av.update(dt, f.s, f.v, me, this.h.quality()); const gap = this.gap = f.s - me, agl = J.pos.y - ter.surface(J.pos.x, J.pos.z); this.high = J.t > 22 && agl > 170; if (fly && !this.out && f.v > 0) {
      if (gap < CAUGHT && agl < 170) { this.out = 1; this.h.caught(); this.pow = 1; f.s = me - 28; f.v = Math.max(f.v, 45); return; } if (J.t > 7 && !this.safe) { const p = this.h.score.p, a = Math.floor(p.mode / 250); p.mode = Math.min(2500, p.mode + edge(gap) * dt * (wing ? 1 - sstep(90, 170, agl) : 0)); if (Math.floor(p.mode / 250) > a) this.h.toast(stuff(this.h.set.place).n + ' ახლოს', 250); }
      if (J.mode === 'canopy' && !this.safe) { this.safe = 1; this.h.score.p.mode += SAFE; this.h.toast('გადარჩი', SAFE); }
    } const near = fly && !this.out ? clamp(1 - (gap - 15) / 130, 0, 1) * sstep(4, 9, J.t) : 0; this.pow = damp(this.pow, this.out ? .9 : near ** 1.5 * .75 * (stuff(this.h.set.place).snow ? 1 : 0), 3, dt); this.shk = near * .7;
    this.rum -= dt; if (this.rum < 0 && f.v > 5) { this.rum = .34; const k = clamp(1.15 - Math.abs(gap) / 520, .06, 1) * clamp(f.v / 40, 0, 1); this.h.snd.burst(.9, 95, 48, 1.5 * k, 'lowpass', 0, .2); this.h.snd.burst(.6, 420 * k + 80, 120, .35 * k * k, 'lowpass', 0, .15); }
  }
  // figures: everybody has a place around a falling centre; the first player keeps the centre and counts
  form(dt, J, fly) {
    const { coop, wind, ter } = this.h, b = this.b; if (!b) return; const L = this.crew(), n = L.length, me = L.findIndex((x) => x.me), boss = L.find((x) => x.me || !x.m.bot);
    { const agl = b.p.y - ter.surface(b.p.x, b.p.z), tb = wind.turb; wind.turb = 0; const q = b.v.clone().sub(wind.at(agl, 0, b.p)), s = q.length(); wind.turb = tb; q.multiplyScalar(-.5 * density(b.p.y) * s * .62 / MASS); q.y -= 9.80665; b.v.addScaledVector(q, dt); b.p.addScaledVector(b.v, dt); this.agl = agl; }
    if (boss && !boss.me && boss.m.st.gm) { const g = boss.m.st.gm, e = boss.m.hero.group.position.clone().add(new V(g[3], g[4], g[5])); if (b.p.distanceTo(e) > 25) b.p.copy(e); else b.p.lerp(e, 1 - Math.exp(-dt * 4)); this.hold = g[1]; if (g[0] > this.idx && !this.brk) this.next(g[0]); }
    if (!this.brk && this.agl < BREAK) { this.brk = 1; coop.grips = null; if (fly && J.mode === 'free') this.h.say('დაშორდით და გახსენით 950 მეტრზე', 4, 1); } if (this.idx < 0 && fly && J.t > 2.8 && boss?.me && !this.brk) this.next(0);
    for (const m of this.marks) m.visible = false; const play = !this.brk && this.idx >= 0 && n > 1; let all = play && fly; coop.grips = null; if (play) {
      this.ft += dt; const S = L.map((_, i) => this.slot(i, n)); L.forEach((x, i) => { const P = x.me ? J.pos : at(x.m), d = Math.hypot(S[i].p.x - P.x, S[i].p.z - P.z), ok = d < (x.me || x.m.bot ? .55 : 1.2) && Math.abs(S[i].p.y - P.y) < (x.me || x.m.bot ? 1 : 2.5); x.ok = ok; all &&= ok; if (x.me) this.d = d; const m = this.marks[i]; if (m) { m.visible = fly && J.mode === 'free'; m.position.copy(S[i].p); m.position.y += .02; m.u.uC.value.set(ok ? 0x2fbf5a : x.me ? 0xffd400 : 0xc9d2d6); m.u.uNext.value = x.me && !ok ? 1 : 0; m.scale.setScalar(x.me ? 1 : .82); } });
      const g = figure(this.idx, this.seed).g; if (g) { const by = []; L.forEach((x, i) => { by[S[i].k] = x.o; }); const E = []; for (let k = 0; k < (g === 1 ? n : n - 1); k++) E.push(g === 1 ? [by[k], 'L', by[(k + 1) % n], 'R'] : [by[k], 'R', by[k + 1], 'L']); coop.grips = E; }
      if (boss?.me) { this.hold = all ? this.hold + dt : Math.max(0, this.hold - dt * 2); if (this.hold >= HOLD) this.next(this.idx + 1); }
      L.forEach((x, i) => { if (x.m?.bot) this.hover(x.m, S[i], L, dt); });
    } else for (const x of L) if (x.m?.bot) { const q = x.m; if (this.brk) { const o = q.p.clone().sub(b.p).setY(0); if (o.length() < .1) o.set(1, 0, 0); q.h += wrap(Math.atan2(o.x, o.z) - q.h) * (1 - Math.exp(-dt * 2)); q.rv.lerp(o.normalize().multiplyScalar(13), 1 - Math.exp(-dt * .7)); if (q.p.y - ter.surface(q.p.x, q.p.z) < 1050 - q.k * 90) q.pull(); this.drift(q, dt); } else this.drift(q, dt); }
  }
  next(i) { const done = this.idx >= 0; if (done && this.h.J.mode === 'free' && this.h.phase() === 'fly') { const x = figPts(this.ft); this.fig++; this.h.score.p.mode += x; this.h.toast(figure(this.idx, this.seed).n, x); this.h.snd.tone(660, .12, .09); this.h.snd.tone(990, .2, .08, .1); } this.idx = i; this.hold = 0; this.ft = 0; this.bots.forEach((b) => { b.wait = .35 + Math.random() * 1.1; b.err = Math.random() * 6.28; }); }
  hover(b, s, L, dt) { // a computer player on the way to its place
    b.wait -= dt; const e = s.p.clone().sub(b.p); if (b.wait < 0) { const l = Math.hypot(e.x, e.z), v = Math.min(5.2, l * 1.7), w = new V(e.x, 0, e.z).multiplyScalar(l > .01 ? v / l : 0); b.rv.lerp(w, 1 - Math.exp(-dt * 2.8)); const q = wrap(s.h - b.h); b.h += q * (1 - Math.exp(-dt * 2.6)); } else b.rv.multiplyScalar(Math.exp(-dt * 1.2));
    for (const x of L) if (x.m !== b) { const p = x.me ? this.h.J.pos : at(x.m), o = b.p.clone().sub(p), l = o.length(); if (l < 1.3 && l > .01) b.rv.addScaledVector(o.setY(0).normalize(), (1.3 - l) * dt * 22); } this.drift(b, dt);
  }
  drift(b, dt) { const c = this.b; b.v.copy(c.v).add(b.rv); b.v.y += clamp((c.p.y + Math.sin(b.t * 1.3 + b.k * 2) * .1 - b.p.y) * 1.6, -9, 9) * (this.brk ? 0 : 1); b.p.addScaledVector(b.v, dt); const d = dir(b.h), f = b.rv.dot(d), r = b.rv.x * d.z - b.rv.z * d.x; b.q.slerp(new THREE.Quaternion().setFromAxisAngle(UP, b.h).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), clamp(-r * .06, -.35, .35))).multiply(BELLY).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), clamp(f * .05, -.3, .4))), 1 - Math.exp(-dt * 6)); b.belly(dt, clamp(r * .05, -.3, .3)); }
  // rescue
  resc(dt, J, fly) {
    const b = this.bots[0], { ter, hero, tgt } = this.h; if (!b || b.st.ph !== 'fly') return; if (this.took) { this.pose(hero.group, b.p, b.q); b.v.copy(J.vel); b.h = J.heading; const op = J.mode === 'free' ? 0 : 1; b.W = op ? { stand: .4, box: .6 } : { box: 1 }; b.X = op ? { thL: [-.5, 0, 0], thR: [-.5, 0, 0], shL: [.5, 0, 0], shR: [.5, 0, 0] } : {}; b.st.fl = op ? .1 : 1.1; if (!fly) { b.st.ph = 'land'; b.lt = 0; b.p.copy(J.pos).addScaledVector(dir(J.heading), 1.1); b.q.setFromAxisAngle(UP, J.heading); b.v.set(0, 0, 0); } return; }
    if (b.gl) return; const agl = b.p.y - ter.surface(b.p.x, b.p.z); b.fall(dt, this.h.wind, agl, { turn: Math.sin(b.t * .7) * .3, pitch: .1 + .12 * Math.sin(b.t * .43), dive: 0, brake: 0, riser: 0, turn2: 0 }); b.belly(dt); const x = Math.sin(b.t * 7); b.X.uaL[2] += x * .35; b.X.uaR[2] += x * .35; if (agl < 420) b.pull(); void tgt;
  }
  // ---- what everybody else is told, and what this player sees ----
  gm() { const J = this.h.J; return { race: () => [this.fin, this.out, 0, 0, 0, 0], aval: () => [this.out, this.f.s, this.f.v, 0, 0, 0], form: () => (this.b ? [this.idx, this.hold, 0, this.b.p.x - J.pos.x, this.b.p.y - J.pos.y, this.b.p.z - J.pos.z].map((x) => clamp(x, -9e5, 9e5)) : null), resc: () => [this.took, this.at || 0, 0, 0, 0, 0] }[this.m]?.() || null; }
  // one line under the score: [text, 1 warning | 2 good]
  line() {
    const { J, phase, set } = this.h; if (this.m === 'free' || phase() !== 'fly') return null; const M = (x) => Math.round(x) + ' მ';
    if (this.m === 'race') { const L = this.rows(), i = L.findIndex((x) => x.me); if (this.fin) return [`ადგილი ${i + 1} / ${L.length}, ${mt(this.fin)}`, 2]; if (L.length < 2) return [mt(J.t)]; const a = L[i - 1], b = L[i + 1]; return [`${i + 1} / ${L.length}  ` + (a ? (a.t ? a.n + ' ფინიშზეა' : `${a.n} ${M(L[i].s - a.s)} წინ`) : `${b.n} ${M(b.s - L[0].s)} უკან`), i ? 0 : 2]; }
    if (this.m === 'aval') { const n = stuff(set.place).n; return J.mode === 'canopy' ? [this.f.v > 2 ? n + ' ჩერდება' : n + ' გაჩერდა', 2] : this.f.v < 1 ? [n + ' იძვრის'] : this.high ? [n + ' ქვემოთაა: ქულა მხოლოდ დაბლა ფრენისას'] : [`${n} ${M(Math.max(0, this.gap))} უკან`, this.gap < 70 ? 1 : 0]; }
    if (this.m === 'form') return this.brk ? [this.fig + ' ფიგურა'] : this.idx < 0 ? ['მოემზადე'] : [`${figure(this.idx, this.seed).n}: ` + (this.d < .55 ? (this.hold > .05 ? 'გააჩერეთ!' : 'ადგილზე ხარ') : `შენს ადგილამდე ${this.d < 10 ? this.d.toFixed(1).replace('.', ',') : Math.round(this.d)} მ`), this.d < .55 ? 2 : 0];
    if (this.role === 'vic') return this.got ? [this.got.info.name + ' გიჭერს', 2] : ['პარაშუტი არ გაქვს', 1]; const q = this.vict(); if (this.took) return [(q?.info.name || 'მეგობარი') + ' ხელში გყავს', 2]; if (this.by || !q) return null; if (this.lost || J.mode !== 'free') return [q.info.name + ' ვერ დაიჭირე', 1]; return [`${q.info.name}: ${M(this.dist || 0)}` + (this.dist < 26 ? (this.rel < SOFT ? ', G დაიჭირე' : ', შეანელე') : ''), this.dist < 26 ? 2 : 0];
  }
  // labels in the world
  tags() { if (this.m === 'race' && !this.fin && this.gate && this.h.phase() === 'fly' && this.gate.distanceTo(this.h.J.pos) < 1500) return [[this.gate, 'ფინიში ' + Math.round(this.gate.distanceTo(this.h.J.pos)) + ' მ', 'gold']]; if (this.m === 'form' && !this.brk && this.idx >= 0 && this.d > 1.6 && this.h.phase() === 'fly' && this.h.J.mode === 'free') { const L = this.crew(), i = L.findIndex((x) => x.me); if (i >= 0 && L.length > 1) return [[this.slot(i, L.length).p, 'შენი ადგილი', 'gold']]; } return []; }
  // the table on the left: rows with a text instead of points, or null for the usual one
  league() { if (this.m !== 'race') return this.m === 'free' ? null : this.solo ? [] : null; const L = this.rows(), f = L[0]; return L.map((x, i) => ({ n: x.n, me: x.me, s: 100 - i, v: x.out ? 'გავიდა' : x.t ? mt(x.t) : i === 0 ? 'ლიდერი' : f.t ? '−' + Math.round(Math.max(0, x.s - FINISH)) + ' მ' : '−' + Math.round(x.s - f.s) + ' მ' })); }
  // carried under the canopy of the friend: how far it is open
  get ride() { return this.got?.st?.c ? sstep(.2, 1, this.got.st.c[1]) : 0; }
  // form: the camera looks along the fixed direction of the group
  get view() { return this.m === 'form' && this.b && !this.brk && this.h.J.mode === 'free' && this.h.phase() === 'fly' ? this.b.h : null; }
  // ---- result: {head, list: [[name, value, me]], rows: [[label, value]]} ----
  end(grade, practice) {
    if (this.m === 'free') return null; const p = this.h.set.place, K = 'skydive-best-' + this.m + (this.m === 'race' ? '-' + p : ''), P = Math.round(this.h.score.p.mode); let b = 0; try { b = +localStorage.getItem(K) || 0; } catch { /* private mode */ } const keep = (x, less) => { const nb = !practice && x > 0 && (!b || (less ? x < b : x > b)); if (nb) { b = x; try { localStorage.setItem(K, x); } catch { /* ignore */ } } return nb; };
    if (this.m === 'race') { const L = this.rows(), nb = keep(this.fin, 1), i = L.findIndex((x) => x.me); return { head: this.fin ? (i === 0 && L.length > 1 ? 'რბოლა მოიგე!' : `რბოლა: ადგილი ${i + 1} / ${L.length}`) : 'ფინიშამდე ვერ მიაღწიე', ok: this.fin && i === 0, list: L.map((x) => [x.n, x.t ? mt(x.t) : x.out ? 'ვერ მიაღწია' : 'ჯერ ფრინავს', x.me]), rows: [['საუკეთესო დრო ამ ხეობაში', b ? mt(b) + (nb ? ', ახალი' : '') : 'ჯერ არ არის'], ['ქულები: რბოლა', P]] }; }
    if (this.m === 'aval') { const n = stuff(p).n, nb = keep(this.out || grade === 4 ? 0 : P); return { head: this.out ? n + ' დაგეწია' : grade === 4 ? 'ვერ გადარჩი' : n + ' ვერ დაგეწია', ok: !this.out && grade !== 4, list: [], rows: [['ქულები: ' + n, P], ['საუკეთესო', (b || 0) + (nb ? ', ახალი' : '')]] }; }
    if (this.m === 'form') { const nb = keep(this.fig); return { head: this.fig + ' ფიგურა', ok: this.fig >= 4, list: [], rows: [['ქულები: ფიგურები', P], ['საუკეთესო', b + ' ფიგურა' + (nb ? ', ახალი' : '')]] }; }
    const ok = !!(this.took || this.got), nb = keep(ok && grade < 3 ? Math.round(this.at) : 0), q = this.vict()?.info?.name || 'მეგობარი'; return { head: this.role === 'vic' ? (ok ? this.got.info.name + ' დაგეწია' : 'ვერავინ დაგეწია') : ok ? `${q} გადაარჩინე` : this.by ? this.by + ' პირველი დაეწია' : q + ' ვერ დაიჭირე', ok, list: [], rows: [['დაჭერის სიმაღლე', ok ? Math.round(this.at) + ' მ' : 'ვერ მოხერხდა'], ['ყველაზე მაღლა დაჭერა', b ? b + ' მ' + (nb ? ', ახალი' : '') : 'ჯერ არ არის'], ['ქულები: დაჭერა', P]] };
  }
}
void A_END;
