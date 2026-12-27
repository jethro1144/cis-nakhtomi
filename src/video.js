// Records what the canvas shows, with the title, the speed and the score drawn over it, and the sound of the game.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const TYPES = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const pickType = (ok) => TYPES.find(ok) || '';
// the size of the video and the part of the picture that goes into it: at most 1280 long, not narrower than 9:16 and not wider than 16:9; even numbers for the encoder
export function fit(W, H) { const a = clamp(W / H, 9 / 16, 16 / 9), w = a < 1 ? 720 : a > 1.77 ? 1280 : Math.round(720 * a / 2) * 2, h = a < 1 ? Math.min(1280, Math.round(720 / a / 2) * 2) : 720, sw = Math.min(W, H * a), sh = Math.min(H, W / a); return { w, h, sx: (W - sw) / 2, sy: (H - sh) / 2, sw, sh }; }
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!pickType((t) => MediaRecorder.isTypeSupported(t));
export class Video {
  constructor(src, audio) {
    const f = this.f = fit(src.width, src.height), c = this.c = document.createElement('canvas'); this.src = src; c.width = f.w; c.height = f.h; this.x = c.getContext('2d', { alpha: false }); this.type = pickType((t) => MediaRecorder.isTypeSupported(t)); this.parts = []; const st = c.captureStream(30); for (const a of audio?.getAudioTracks() || []) st.addTrack(a); this.st = st; this.r = new MediaRecorder(st, { mimeType: this.type, videoBitsPerSecond: 6.5e6, audioBitsPerSecond: 128e3 }); this.r.ondataavailable = (e) => { if (e.data.size) this.parts.push(e.data); }; this.hide = () => { if (this.r.state === 'recording' && document.hidden) this.r.pause(); else if (this.r.state === 'paused' && !document.hidden) this.r.resume(); }; document.addEventListener('visibilitychange', this.hide);
  }
  start() { if (this.r.state === 'inactive') this.r.start(500); }
  // o: how long the video has been running, d: its length, i: the words
  draw(o, d, i) {
    const { x, f, src } = this, S = Math.min(f.w, f.h) / 720, F = '"Noto Sans Georgian",sans-serif', T = (s, X, Y, z, w = 700, al = 'left', a = 1, col = '#fff') => { x.font = `${w} ${Math.round(z * S)}px ${F}`; x.textAlign = al; x.globalAlpha = a; x.lineWidth = 5 * S; x.strokeStyle = 'rgba(9,15,20,.55)'; x.lineJoin = 'round'; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y); x.globalAlpha = 1; }, m = 34 * S, fd = (a, b) => clamp((o - a) / .3, 0, 1) * clamp((b - o) / .3, 0, 1); x.drawImage(src, f.sx, f.sy, f.sw, f.sh, 0, 0, f.w, f.h);
    const g = x.createLinearGradient(0, f.h * .72, 0, f.h); g.addColorStop(0, 'rgba(9,15,20,0)'); g.addColorStop(1, 'rgba(9,15,20,.55)'); x.fillStyle = g; x.fillRect(0, f.h * .72, f.w, f.h * .28);
    T(i.title, m, f.h - m - 30 * S, 34, 850); T(i.place, m, f.h - m, 22, 600); if (i.speed) { T(i.speed, f.w - m, f.h - m - 30 * S, 34, 850, 'right'); T(i.height, f.w - m, f.h - m, 22, 600, 'right'); } if (i.near) T(i.near, f.w / 2, f.h * .2, 30, 750, 'center', 1, '#ffdf1b'); const a = fd(d - 2.7, d + 1); if (a > 0) { T(i.score, f.w / 2, f.h * .2, 92, 850, 'center', a); T(i.word, f.w / 2, f.h * .2 + 40 * S, 28, 650, 'center', a); if (i.url) T(i.url, f.w / 2, f.h * .2 + 80 * S, 21, 600, 'center', a, '#ffdf1b'); }
  }
  end() { document.removeEventListener('visibilitychange', this.hide); return new Promise((ok) => { const f = () => { for (const t of this.st.getVideoTracks()) t.stop(); ok(this.parts.length ? new Blob(this.parts, { type: this.type.split(';')[0] }) : null); }; if (this.r.state === 'inactive') return f(); this.r.onstop = f; this.r.stop(); }); }
}
