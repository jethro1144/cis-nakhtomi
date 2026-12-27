// Direct browser-to-browser session for the copy hosted on an ordinary site, for up to five players.
// Same calls as a named room of the artifact platform. The PeerJS broker only introduces the browsers;
// whoever holds the invite code relays between the others, and somebody else takes over if they leave.
import { Peer } from 'peerjs';
import { SLOW, parcels } from './parcel.js';

// the number goes up when maps or modes change, so that an old page never meets a new one
const HOST = 'cis-nakhtomi-v6-', TIMEOUT = 12000;
// only finds the public address of each player; the relays PeerJS has by default no longer exist
const NET = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
export const MAXP = 5;
export const codeFromUrl = () => /^#j-([a-z0-9]{10})$/.exec(location.hash)?.[1] || '';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');

export class P2P {
  constructor(code, onNote) {
    this.code = code; this.note = onNote; this.me = newCode(); this.own = { n: 0, m: {}, ch: 0 }; this.all = new Map(); this.conns = new Map(); this.hs = []; this.slowT = 0; this.miss = 0;
    this.beat = setInterval(() => this.pulse(), 1000); this.claim();
  }
  // whoever arrives first holds the code; if it is taken, connect to its holder
  claim() {
    if (this.closed) return; this.kill(); this.host = true; const p = this.peer = new Peer(HOST + this.code, NET), mine = () => p === this.peer;
    p.on('connection', (c) => { if (!mine()) return; if (this.conns.size >= MAXP - 1) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 500); }); return; } this.bind(c); });
    p.on('error', (e) => { if (!mine()) return; if (e.type === 'unavailable-id') this.call(); else if (!this.conns.size) this.fail(e); }); p.on('open', () => { if (mine()) this.note('waiting'); });
    p.on('disconnected', () => { if (mine() && !p.destroyed && !this.closed) setTimeout(() => { if (mine() && p.disconnected && !p.destroyed) p.reconnect(); }, 1500); });
  }
  call() {
    if (this.closed) return; this.kill(); this.host = false; const p = this.peer = new Peer(NET);
    p.on('open', () => { if (p === this.peer) { this.bind(p.connect(HOST + this.code, { serialization: 'json', reliable: false })); this.again(9000); } }); p.on('error', (e) => { if (p === this.peer) this.fail(e); });
  }
  bind(c) {
    const st = { ids: new Set(), heard: Date.now() }; this.conns.set(c, st); const live = () => this.conns.get(c) === st;
    c.on('open', () => { if (!live()) return; st.open = true; this.miss = 0; if (!this.host) clearTimeout(this.tm); this.own.ch = Date.now(); for (const e of this.all.values()) e.ch = Date.now(); this.send(); });
    c.on('data', (d) => {
      if (!live() || !d || typeof d !== 'object') return; if (d.full) { this.note('full'); this.conns.delete(c); return this.again(6000); }
      if (!Array.isArray(d.ps) || d.ps.length > MAXP) return; st.heard = Date.now();
      for (const q of d.ps) {
        if (!q || typeof q.id !== 'string' || !/^[a-z0-9]{10}$/.test(q.id) || q.id === this.me || typeof q.n !== 'number' || !q.m || typeof q.m !== 'object') continue;
        let e = this.all.get(q.id); if (this.host && e && e.c !== c || this.host && !e && st.ids.size) continue; // a guest may speak only for itself
        if (!e) { if (this.all.size >= MAXP - 1) continue; this.all.set(q.id, e = { n: 0, m: {}, ch: 0, c }); st.ids.add(q.id); }
        if (q.n <= e.n) continue; e.n = q.n; for (const k of ['s', ...SLOW]) if (k in q.m) { if (k !== 's' && JSON.stringify(e.m[k]) !== JSON.stringify(q.m[k])) e.ch = Date.now(); e.m[k] = q.m[k]; }
      }
      if (!this.host && Array.isArray(d.ids)) for (const id of this.all.keys()) if (!d.ids.includes(id)) this.all.delete(id);
      this.fire(); if (this.host) this.send();
    });
    const gone = () => { if (live()) this.lost(c); }; c.on('close', gone); c.on('error', (e) => { if (e?.type !== 'message-too-big') gone(); });
  }
  // the other side answers but no direct path opens between the two networks
  missed() { this.missT = Date.now(); if (++this.miss > 1) this.note('blocked'); }
  lost(c) { const st = this.conns.get(c); this.conns.delete(c); if (!st.open) this.missed(); for (const id of st.ids) this.all.delete(id); if (!this.host) this.all.clear(); this.fire(); if (!this.host) this.again(700); }
  fail(e) { if (e.type !== 'peer-unavailable') this.note('error'); this.again(e.type === 'peer-unavailable' ? 1500 : 5000); }
  again(ms) { clearTimeout(this.tm); if (!this.closed) this.tm = setTimeout(() => { if ([...this.conns.keys()].some((c) => c.open)) return; if (!this.host && this.conns.size) this.missed(); this.claim(); }, ms + Math.random() * 900); }
  kill() { const p = this.peer; this.peer = null; this.conns.clear(); this.all.clear(); p?.destroy(); }
  pulse() { for (const [c, st] of this.conns) if ((c.open || this.host) && Date.now() - st.heard > TIMEOUT) { this.lost(c); c.close(); } if (this.host && this.miss && !this.conns.size && Date.now() - this.missT > 20000) { this.miss = 0; this.note('waiting'); } this.send(); }
  send() {
    if (this.pend || !this.conns.size) return; this.pend = setTimeout(() => {
      this.pend = 0; const now = Date.now(), slow = now - this.slowT > 1100; if (slow) this.slowT = now;
      const pack = (id, e) => { const m = {}; if (e.m.s) m.s = e.m.s; if (slow || now - e.ch < 500) for (const k of SLOW) if (k in e.m) m[k] = e.m[k]; return { id, n: e.n, m }; };
      this.own.n++; const me = pack(this.me, this.own), rest = this.host ? [...this.all].map(([id, e]) => pack(id, e)) : [];
      for (const [c, st] of this.conns) if (c.open && (c.dataChannel?.bufferedAmount || 0) < 24000) for (const d of this.host ? parcels([me, ...rest.filter((q) => !st.ids.has(q.id))], [this.me, ...this.all.keys()]) : [{ ps: [me] }]) c.send(d);
    }, 30);
  }
  async presence(patch) { Object.assign(this.own.m, patch); if (SLOW.some((k) => k in patch)) this.own.ch = Date.now(); this.send(); if (patch.i) this.fire(); }
  fire() { const peers = [{ peer: this.me, sameTab: true, kind: 'viewer', presence: this.own.m }]; for (const [id, e] of this.all) if (e.m.i) peers.push({ peer: id, sameTab: false, kind: 'viewer', presence: { ...e.m } }); for (const h of this.hs) queueMicrotask(() => this.closed || h({ peers })); }
  onPeers(h) { this.hs.push(h); this.fire(); }
  async leave() { this.closed = true; clearInterval(this.beat); clearTimeout(this.tm); this.kill(); }
}
