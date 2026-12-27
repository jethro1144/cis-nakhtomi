// Music made on the spot, no files: a three-voice choir over a drone, a plucked lute and a drum. The metre follows the jump: 6/8 in free fall, 5/8 (3 + 2, as in a khorumi) in the wingsuit, slow 3/4 under the canopy. The tunes are original.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const SCALE = [0, 2, 3, 5, 7, 9, 10]; // Dorian on D, semitones
// three voices the way Georgian songs stack them: fourths, fifths and seconds
const CH = { a: [0, 7, 12], b: [0, 5, 7], c: [-2, 5, 10], d: [-2, 5, 12], e: [-4 + 2, 3, 10], f: [-7, 0, 9], g: [-5, 2, 9] };
export const MODES = {
  menu: { n: 6, step: .36, ch: 'aacbafda'.split(''), hold: 2 }, plane: { n: 6, step: .27, ch: 'aabb'.split(''), hold: 2 },
  free: { n: 6, step: .162, ch: 'aacafcda'.split(''), hold: 2 }, wing: { n: 5, step: .152, ch: 'aaccffda'.split(''), hold: 2 },
  canopy: { n: 6, step: .31, ch: 'afcdagba'.split(''), hold: 1 }, done: { n: 6, step: .3, ch: 'fcda'.split(''), hold: 1 },
};
const rnd = (a) => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const near = (x) => { const o = Math.floor(x / 12), r = x - o * 12; return o * 12 + SCALE.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a)); };
// notes of bar i: {s: step, k: kind, f: semitones above D3, d: length in steps, g: loudness}; heat 0–1: how wild the flight is
export function bar(mode, i, heat = 0) {
  const M = MODES[mode] || MODES.menu, n = M.n, c = CH[M.ch[Math.floor(i / M.hold) % M.ch.length]], L = [], h = clamp(heat, 0, 1), fast = mode === 'free' || mode === 'wing'; const add = (s, k, f, d, g) => L.push({ s, k, f, d, g });
  if (i % M.hold === 0) c.forEach((f, v) => add(0, 'choir', f, n * M.hold, (fast ? .5 : .8) * (v ? 1 : .8))); add(0, 'bass', c[0] - 12, fast ? 2 : n, fast ? .9 : .6); if (fast) add(3, 'bass', (h > .5 ? c[1] - 12 : c[0] - 12), 2, .7);
  if (mode === 'wing') { add(0, 'dum', 0, 1, 1); add(3, 'dum', 0, 1, .8); if (h > .2) add(2, 'tek', 0, 1, .5); if (h > .45) { add(1, 'tek', 0, 1, .3); add(4, 'tek', 0, 1, .55); } if (h > .75 && i % 2) add(4.5, 'tek', 0, .5, .5); }
  if (mode === 'free') { add(0, 'dum', 0, 1, 1); add(2, 'tek', 0, 1, .4); add(3, 'dum', 0, 1, .7); add(5, 'tek', 0, 1, .5); if (h > .5) { add(1, 'tek', 0, 1, .25); add(4, 'tek', 0, 1, .3); } if (h > .8 && i % 4 === 3) add(5.5, 'tek', 0, .5, .5); }
  if (mode === 'plane') { add(0, 'dum', 0, 1, .55); if (i > 2) add(3, 'dum', 0, 1, .4); if (i > 4) add(5, 'tek', 0, 1, .25); }
  const den = { menu: .42, plane: .35, free: .6 + .3 * h, wing: .55 + .4 * h, canopy: .7, done: .75 }[mode] ?? .4, A = [c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 12, c[2] + 14, c[2] + 12];
  for (let s = 0; s < n; s++) { const r = rnd(i * 7.3 + s * 3.1 + n), q = rnd(i * 1.7 + s * 11.9); if (s % 3 && r > den) continue; if (!(s % 3) && r > den + .3) continue; add(s, 'pluck', near(A[(s + (q > .7 ? 2 : 0)) % A.length] + (q < .16 ? 2 : 0)), 2, .55 + .35 * (s % 3 === 0) + .1 * q); }
  return L;
}
const LOUD = { free: .66, wing: .7, plane: .5 }; // the wind is loud there
export class Music {
  constructor(snd) { this.snd = snd; this.on = true; this.mode = 'menu'; this.next = 0; this.i = 0; this.heat = 0; this.bufs = {}; }
  set(on) { this.on = !!on; if (this.g) this.g.gain.setTargetAtTime(on ? LOUD[this.mode] || .42 : 0, this.c.currentTime, .3); }
  open() {
    const s = this.snd, c = this.c = s.c, F = (type, f, q, g, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = c.createGain(); a.gain.value = g; b.connect(a).connect(to); return b; };
    const out = this.g = c.createGain(); out.gain.value = this.on ? .42 : 0; out.connect(s.m); const len = c.sampleRate * 2.4, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; } const rv = c.createConvolver(); rv.buffer = ir; const wet = this.wet = c.createGain(); wet.gain.value = .32; wet.connect(rv).connect(out);
    const ch = this.choir = c.createGain(); for (const [f, q, g] of [[420, 1.2, .55], [680, 5, .8], [1080, 7, .55], [2650, 8, .16]]) { const p = F('bandpass', f, q, g, out); ch.connect(p); const w = c.createGain(); w.gain.value = g; p.connect(w).connect(wet); } this.dry = out;
  }
  hz(f) { return 146.83 * 2 ** (f / 12); }
  // one plucked string per fourth, computed once; the pitches between them change the playing speed
  string(f) {
    const k = Math.round(f / 5) * 5; let b = this.bufs[k]; if (!b) { const c = this.c, R = c.sampleRate, N = Math.round(R / this.hz(k)), n = R * 1.3 | 0; b = this.bufs[k] = c.createBuffer(1, n, R); const d = b.getChannelData(0); let lp = 0; for (let i = 0; i < N; i++) { lp += ((Math.random() * 2 - 1) - lp) * .55; d[i] = lp; } for (let i = N; i < n; i++) d[i] = .996 * (.52 * d[i - N] + .48 * d[i - N + (i > N ? -1 : 0)]); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= (1 - i / n) / m; } return [b, 2 ** ((f - k) / 12)];
  }
  note(o, t, st) {
    const c = this.c, g = c.createGain(), end = t + o.d * st; g.connect(o.k === 'choir' ? this.choir : this.dry); if (o.k === 'pluck') g.connect(this.wet);
    if (o.k === 'choir') { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1 * o.g, t + Math.min(.5, o.d * st * .3)); g.gain.setValueAtTime(.1 * o.g, end - .15); g.gain.linearRampToValueAtTime(0, end + .45); for (const dt of [-7, 6]) { const v = c.createOscillator(); v.type = 'sawtooth'; v.frequency.value = this.hz(o.f); v.detune.value = dt; const l = c.createOscillator(), a = c.createGain(); l.frequency.value = 4.6 + dt * .05; a.gain.value = 9; l.connect(a).connect(v.detune); v.connect(g); v.start(t); l.start(t); v.stop(end + .5); l.stop(end + .5); } }
    else if (o.k === 'bass') { const v = c.createOscillator(); v.type = 'triangle'; v.frequency.value = this.hz(o.f); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * o.g, t + .02); g.gain.exponentialRampToValueAtTime(.004, end + .1); v.connect(g); v.start(t); v.stop(end + .15); }
    else if (o.k === 'pluck') { const [b, r] = this.string(o.f), v = c.createBufferSource(); v.buffer = b; v.playbackRate.value = r; g.gain.value = .26 * o.g; v.connect(g); v.start(t); }
    else { const low = o.k === 'dum', v = c.createOscillator(); v.frequency.setValueAtTime(low ? 150 : 340, t); v.frequency.exponentialRampToValueAtTime(low ? 58 : 230, t + .09); g.gain.setValueAtTime((low ? .62 : .16) * o.g, t); g.gain.exponentialRampToValueAtTime(.001, t + (low ? .34 : .09)); v.connect(g); v.start(t); v.stop(t + .36); const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.snd.nb; f.type = 'bandpass'; f.frequency.value = low ? 420 : 2100; f.Q.value = 1.1; a.gain.setValueAtTime((low ? .22 : .3) * o.g, t); a.gain.exponentialRampToValueAtTime(.001, t + (low ? .05 : .06)); s.connect(f).connect(a).connect(this.dry); s.start(t, Math.random() * 3); s.stop(t + .08); }
  }
  // once a frame; the bars are planned a moment ahead, and a new mode starts with the next bar
  update(mode, heat = 0) {
    const s = this.snd; if (!s.c || s.c.state !== 'running') return; if (!this.g) this.open(); const t = this.c.currentTime; this.heat += (clamp(heat, 0, 1) - this.heat) * .02; if (!this.on) { this.next = 0; return; }
    if (mode !== this.mode) { this.mode = mode; this.i = 0; this.g.gain.setTargetAtTime(LOUD[mode] || .42, t, .4); } if (this.next < t - .3) this.next = t + .06; while (this.next < t + .22) { const M = MODES[this.mode] || MODES.menu; for (const o of bar(this.mode, this.i, this.heat)) this.note(o, this.next + o.s * M.step, M.step); this.next += M.n * M.step; this.i++; }
  }
}
