// Direct browser-to-browser session for the copy hosted on an ordinary site. Same calls as a named
// room of the artifact platform. The PeerJS broker only introduces the two browsers to each other.
import { Peer } from 'peerjs';

const HOST = 'cis-nakhtomi-', TIMEOUT = 12000;
export const codeFromUrl = () => /^#j-([a-z0-9]{10})$/.exec(location.hash)?.[1] || '';
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((x) => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('');

export class P2P {
  constructor(code, onNote) { this.code = code; this.note = onNote; this.me = newCode(); this.mine = {}; this.n = 0; this.other = null; this.hs = []; this.beat = setInterval(() => this.pulse(), 2000); this.claim(); }
  // whoever arrives first holds the code; if it is taken, connect to its holder
  claim() {
    if (this.closed) return; this.kill(); const p = this.peer = new Peer(HOST + this.code); p.on('connection', (c) => { if (this.conn?.open) { c.on('open', () => { c.send({ full: 1 }); setTimeout(() => c.close(), 500); }); return; } this.bind(c); });
    p.on('error', (e) => { if (p !== this.peer) return; if (e.type === 'unavailable-id') this.call(); else this.fail(e); }); p.on('open', () => { if (p === this.peer) this.note('waiting'); }); p.on('disconnected', () => { if (p === this.peer && !p.destroyed && !this.closed) setTimeout(() => { if (p === this.peer && p.disconnected && !p.destroyed) p.reconnect(); }, 1500); });
  }
  call() {
    if (this.closed) return; this.kill(); const p = this.peer = new Peer(); p.on('open', () => { if (p === this.peer) { this.bind(p.connect(HOST + this.code, { serialization: 'json', reliable: false })); this.again(9000); } }); p.on('error', (e) => { if (p === this.peer) this.fail(e); });
  }
  bind(c) {
    this.conn = c; this.last = 0; this.heard = Date.now();
    c.on('open', () => { if (c !== this.conn) return; clearTimeout(this.tm); this.send(); });
    c.on('data', (d) => { if (c !== this.conn || !d || typeof d !== 'object') return; if (d.full) { this.note('full'); this.conn = null; return this.again(6000); } if (typeof d.n !== 'number' || d.n <= this.last || !d.m || typeof d.m !== 'object' || typeof d.id !== 'string') return; this.last = d.n; this.heard = Date.now(); this.other = { peer: d.id.slice(0, 16), sameTab: false, kind: 'viewer', presence: d.m }; this.fire(); });
    c.on('close', () => { if (c === this.conn) this.lost(); }); c.on('error', () => { if (c === this.conn) this.lost(); });
  }
  lost() { this.conn = null; this.other = null; this.fire(); this.again(1200); }
  fail(e) { if (e.type !== 'peer-unavailable') this.note('error'); this.again(e.type === 'peer-unavailable' ? 1500 : 5000); }
  again(ms) { clearTimeout(this.tm); if (!this.closed) this.tm = setTimeout(() => { if (!this.conn?.open) this.claim(); }, ms + Math.random() * 800); }
  kill() { const p = this.peer; this.peer = null; this.conn = null; p?.destroy(); }
  pulse() { if (this.conn?.open) { if (Date.now() - this.heard > TIMEOUT) { const c = this.conn; this.lost(); c.close(); } else this.send(); } }
  send() { if (this.pend) return; this.pend = setTimeout(() => { this.pend = 0; const c = this.conn; if (c?.open && (c.dataChannel?.bufferedAmount || 0) < 16000) c.send({ n: ++this.n, id: this.me, m: this.mine }); }, 33); }
  async presence(patch) { this.mine = { ...this.mine, ...patch }; this.send(); if (patch.i) this.fire(); }
  fire() { const peers = [{ peer: this.me, sameTab: true, kind: 'viewer', presence: this.mine }]; if (this.other) peers.push(this.other); for (const h of this.hs) queueMicrotask(() => this.closed || h({ peers })); }
  onPeers(h) { this.hs.push(h); this.fire(); }
  async leave() { this.closed = true; clearInterval(this.beat); clearTimeout(this.tm); this.kill(); }
}
