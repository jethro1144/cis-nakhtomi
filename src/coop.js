// Two-player jump over the artifact's `room` capability. Every player simulates only themselves and
// shares absolute state; the partner is drawn from that state, extrapolated by the measured latency.
import * as THREE from 'three';
import { MATID } from './mat.js';
import { Character } from './character.js';
import { Canopy } from './canopy.js';
import { P2P, codeFromUrl, newCode } from './p2p.js';
import { WEATHER, PLACES } from './data.js';
import { clamp, damp } from './lib.js';

const V = THREE.Vector3, ENV = ['place', 'weather', 'time', 'alt', 'wind'], GEAR = ['suit', 'suit2', 'trim', 'helmet', 'c1', 'c2', 'c3'];
const r2 = (x) => Math.round(x * 100) / 100, r4 = (x) => Math.round(x * 1e4) / 1e4;
// everything below comes from another person's page, so nothing is trusted
const num = (x, lo, hi, d = 0) => (typeof x === 'number' && isFinite(x) ? clamp(x, lo, hi) : d), arr = (a, n, lim) => (Array.isArray(a) && a.length === n && a.every((x) => typeof x === 'number' && isFinite(x) && Math.abs(x) <= lim) ? a : null);
export const cleanName = (s) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 16) : '');

export class Coop {
  // h: {set, applyEnv(env), start(), state(), sceneNear, sceneFar, changed()}
  constructor(h) {
    this.h = h; this.p2p = !window.claude?.use && /^https?:$/.test(location.protocol); this.link = ''; this.status = this.p2p ? 'off' : window.claude?.use ? 'connecting' : 'none'; this.rev = 0; this.run = 0; this.acc = 0; this.info = null; this.st = null; this.others = 0; this.gone = '';
    try { this.name = cleanName(localStorage.getItem('skydive-name') || ''); } catch { this.name = ''; }
    if (this.status === 'connecting') this.connect();
  }
  async connect() {
    let room = null; try { room = await window.claude.use('room'); } catch { /* same as unavailable */ }
    if (!room) return this.setS('none'); this.room = room;
    const dead = () => { this.end(); this.setS('none'); };
    room.onConnection((on) => { if (on && this.status === 'connecting') this.setS('off'); }, dead);
    room.onPeers(({ peers }) => { const n = peers.filter((p) => !p.sameTab && p.kind === 'viewer').length; if (n !== this.others) { this.others = n; this.h.changed(); } }, dead);
  }
  setS(s) { if (this.status !== s) { this.status = s; this.h.changed(); } }
  get on() { return !!this.sess; }
  get paired() { return this.status === 'paired'; }
  setName(n) { this.name = cleanName(n); try { localStorage.setItem('skydive-name', this.name); } catch { /* private mode */ } this.pushInfo(); }
  async toggle() {
    if (this.busy) return; if (this.sess) { this.end(); return this.setS('off'); }
    if (!this.room && !this.p2p || this.status === 'none') return; this.busy = true; this.setS('joining');
    try {
      const s = this.p2p ? this.direct() : await this.room.join('jump'); this.sess = s; this.joined = Date.now(); this.rev = 0; this.run = 0; this.first = true; this.setS('waiting'); this.pushInfo();
      s.onPeers(({ peers }) => this.peers(peers), () => { this.end(); this.setS('off'); });
    } catch { this.setS('error'); } this.busy = false;
  }
  direct() {
    const code = codeFromUrl() || newCode(); history.replaceState(null, '', '#j-' + code); this.link = location.href;
    return new P2P(code, (n) => { if (this.sess && !this.paired) this.setS(n); });
  }
  auto() { if (this.p2p && codeFromUrl() && !this.sess) this.toggle(); }
  end() { if (this.link) { this.link = ''; history.replaceState(null, '', location.pathname + location.search); } const s = this.sess; this.sess = null; this.drop(); s?.leave?.().catch(() => {}); }
  drop() { this.rawI = this.rawS = null; if (this.info) this.gone = this.info.name; this.peer = null; this.info = null; this.st = null; this.off = null; this.rtt = null; if (this.hero) { this.hero.group.visible = this.can.group.visible = false; } }
  pushInfo() {
    if (!this.sess) return; const s = this.h.set; const env = Object.fromEntries(ENV.map((k) => [k, s[k]]));
    this.sess.presence({ i: { t: this.joined, n: this.name, env, rev: this.rev, run: this.run, g: GEAR.map((k) => s[k]), pat: s.pat } }).catch(() => {});
  }
  envChanged() { if (!this.sess) return; this.rev++; this.pushInfo(); }
  peers(list) {
    if (!this.sess) return;
    const act = list.filter((p) => p.kind === 'viewer' && p.presence.i && typeof p.presence.i === 'object').map((p) => ({ p, t: num(p.presence.i.t, 0, 1e15, 1e15) })).sort((a, b) => a.t - b.t || (a.p.peer < b.p.peer ? -1 : 1));
    const me = act.findIndex((x) => x.p.sameTab); if (me < 0) return; // the two earliest arrivals are the pair on every page
    if (me > 1) { this.drop(); return this.setS('full'); }
    const o = act[1 - me]?.p; if (!o) { if (this.info) this.drop(); return this.p2p && ['full', 'error'].includes(this.status) ? undefined : this.setS('waiting'); }
    if (this.peer !== o.peer) { this.drop(); this.peer = o.peer; this.gone = ''; this.runSeen = null; }
    this.host = me === 0; const ri = JSON.stringify(o.presence.i); if (ri !== this.rawI) { this.rawI = ri; this.readInfo(o.presence.i); }
    if (o.presence.s && o.presence.s !== this.rawS) { this.rawS = o.presence.s; this.readState(o.presence.s); }
    this.setS('paired');
  }
  readInfo(i) {
    const g = Array.isArray(i.g) ? i.g : []; this.info = { name: cleanName(i.n) || 'პარტნიორი', g: GEAR.map((_, k) => (/^#[0-9a-f]{6}$/i.test(g[k]) ? g[k] : '#f06a1a')), pat: num(i.pat, 0, 3) | 0 }; this.paint();
    const rev = num(i.rev, 0, 1e9) | 0, e = i.env || {}; if (rev > this.rev || (rev === this.rev && !this.host)) {
      const env = { place: clamp(num(e.place, 0, PLACES.length - 1) | 0, 0, PLACES.length - 1), weather: typeof e.weather === 'string' && Object.hasOwn(WEATHER, e.weather) ? e.weather : 'cumulus', time: num(e.time, 0, 24, 14), alt: num(e.alt, 1000, 9000, 4000), wind: num(e.wind, 0, 14, 4) };
      this.rev = rev; const s = this.h.set; if (ENV.some((k) => s[k] !== env[k])) { this.h.applyEnv(env); this.pushInfo(); }
    }
    const run = num(i.run, 0, 1e9) | 0, fresh = this.runSeen !== null && run > this.runSeen; this.runSeen = run; if (run > this.run) { this.run = run; this.pushInfo(); if (fresh) this.h.start(); }
    this.h.changed();
  }
  readState(s) {
    const now = performance.now(), t = num(s.t, 0, 1e12, -1); if (t < 0 || (this.st && t <= this.st.t)) return;
    const p = arr(s.p, 3, 5e5), v = arr(s.v, 3, 900), q = arr(s.q, 4, 1.01), b = arr(s.b, 51, 20); if (!p || !v || !q || !b) return;
    const c = arr(s.c, 7, 10), cp = arr(s.cp, 3, 5e5), cq = arr(s.cq, 4, 1.01);
    // clock offset from the fastest packet, one-way delay from the echoed stamp
    const off = now - t; this.off = this.off === null || this.off === undefined ? off : Math.min(this.off + .15, off);
    const e = arr(s.e, 2, 1e12); if (e && e[0] > 0) { const r = now - e[0] - e[1]; if (r >= 0 && r < 3000) this.rtt = this.rtt === null || this.rtt === undefined ? r : r < this.rtt ? r : this.rtt + (r - this.rtt) * .04; }
    this.st = { t, at: now, ph: ['menu', 'plane', 'fly', 'land', 'done'].includes(s.ph) ? s.ph : 'menu', p: new V(...p), v: new V(...v), q: new THREE.Quaternion(...q).normalize(), b, c, cp: cp && new V(...cp), cq: cq && new THREE.Quaternion(...cq).normalize(), rt: num(s.rt, 0, 600), fl: num(s.fl, 0, 2), sc: num(s.sc, -1, 1e6, -1), w: !!s.w };
    if (this.st.sc !== this.sc) { this.sc = this.st.sc; this.h.changed(); }
  }
  age() { const s = this.st, now = performance.now(); return clamp((now - (s.t + this.off - (this.rtt || 0) / 2)) / 1000, 0, .8); }
  // called when this player boards: joins the partner's plane if it is already on its run-in
  board() { if (!this.sess) return 0; const s = this.st; if (this.paired && s?.ph === 'plane' && performance.now() - s.at < 1500 && s.rt < 45) { this.run = Math.max(this.run, this.runSeen || 0); return s.rt + this.age(); } return 0; }
  announce() { if (!this.sess) return; if (this.paired && this.st?.ph === 'plane') return; this.run = Math.max(this.run, this.runSeen || 0) + 1; this.pushInfo(); }
  build() {
    MATID.v = 3; this.hero = new Character(); this.can = new Canopy(); MATID.v = 0; this.group = [this.hero.group, this.can.group]; this.h.sceneNear.add(...this.group); this.hero.group.visible = false; this.prev = false; this.paint();
  }
  paint() { if (!this.hero || !this.info) return; const { g, pat } = this.info, H = this.hero.col, C = this.can.col; H.uA.value.set(g[0]); H.uB.value.set(g[1]); H.uC.value.set(g[2]); H.uH.value.set(g[3]); C.uA.value.set(g[4]); C.uB.value.set(g[5]); C.uC.value.set(g[6]); C.uPat.value = pat; }
  update(dt, t, L) { // L: {phase, plane, door, cam}
    this.acc += dt; if (this.sess && this.acc > .045) {
      this.acc = 0; const s = this.h.state(), o = { t: Math.round(performance.now() * 10) / 10, ph: s.ph, p: s.p.toArray().map(r2), v: s.v.toArray().map(r2), q: s.q.toArray().map(r4), b: s.b.map(r2), rt: r2(s.rt), fl: r2(s.fl), sc: s.sc, w: s.w ? 1 : 0 };
      if (s.c) { o.c = s.c.map(r2); if (s.cp) { o.cp = s.cp.toArray().map(r2); o.cq = s.cq.toArray().map(r4); } } if (this.st) o.e = [this.st.t, Math.round((performance.now() - this.st.at) * 10) / 10];
      this.sess.presence({ s: o }).catch(() => {});
    }
    const s = this.st, inP = s && (s.ph === 'plane' || s.ph === 'menu'); let vis = this.paired && !!s && (inP ? (s.ph === L.phase || (s.ph === 'plane' && L.phase !== 'menu')) && L.plane.visible : L.phase !== 'menu');
    if (!vis) { if (this.hero) this.hero.group.visible = this.can.group.visible = false; this.live = false; return; }
    if (!this.hero) this.build(); const H = this.hero, G = H.group, first = !this.live; this.live = true; G.visible = true;
    if (inP) { L.plane.updateMatrixWorld(true); const l = L.door.clone(); l.y = .81; l.x -= .34; l.z -= .4; G.position.copy(l.applyMatrix4(L.plane.matrixWorld)); G.quaternion.copy(L.plane.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.PI / 2)); }
    else {
      const stale = performance.now() - s.at > 1500, tg = s.p.clone().addScaledVector(s.v, this.age()); if (!stale) G.position.addScaledVector(s.v, dt);
      if (first || this.wasP || G.position.distanceTo(tg) > 40) { G.position.copy(tg); G.quaternion.copy(s.q); } else { G.position.lerp(tg, 1 - Math.exp(-dt * 6)); G.quaternion.slerp(s.q, 1 - Math.exp(-dt * 14)); }
    }
    this.wasP = inP; let i = 0; for (const n in H.cur) { const c = H.cur[n]; for (let k = 0; k < 3; k++) c[k] = first ? s.b[i++] : damp(c[k], s.b[i++], 16, dt); H.b[n].rotation.set(c[0], c[1], c[2]); }
    H.col.uFlap.value = s.fl; const C = this.can, c = !inP && s.c; C.group.visible = !!c; H.col.uDrop.value = c ? 1 : 0;
    if (c) {
      const z = C.s, k = first || !this.hadC ? 1 : 1 - Math.exp(-dt * 14); this.hadC = true; ['line', 'open', 'bl', 'br', 'fr'].forEach((n, j) => { z[n] += (clamp(c[j], 0, 1) - z[n]) * k; }); z.dead += (clamp(c[6], 0, 1) - z.dead) * k;
      if (s.cp && s.cq) { C.group.position.copy(s.cp); C.group.quaternion.copy(s.cq); } else { C.group.position.copy(G.position); C.group.quaternion.copy(G.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), c[5])); }
    } else this.hadC = false;
    // beyond arm's length the partner lives in the world pass, so hills and trees can hide them
    const sc = inP ? L.plane.parent : G.position.distanceTo(L.cam) < 28 ? this.h.sceneNear : this.h.sceneFar; for (const g of this.group) if (g.parent !== sc) sc.add(g);
    G.updateMatrixWorld(true); if (c) { C.group.updateMatrixWorld(true); C.s.hp = C.group.worldToLocal(G.position.clone()).toArray(); C.update(t, H.hands(C.group)); }
  }
}
