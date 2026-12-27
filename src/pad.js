// Gamepad, standard layout. The buttons press the same keys as the keyboard; the sticks and the triggers are added to them, so half a push is half a turn.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const axis = (v) => { const a = Math.abs(v); return a > .14 ? Math.sign(v) * Math.min(1, (a - .14) / .84) ** 1.5 : 0; }; // NaN and undefined fail the comparison
const KEYS = { 0: 'Space', 1: 'KeyG', 2: 'KeyF', 3: 'KeyV', 4: 'KeyQ', 5: 'KeyE', 8: 'Backspace', 9: 'KeyP', 10: 'KeyT', 11: 'KeyH', 12: 'KeyR', 13: 'KeyF' };
export const keyOf = (i, mode) => (mode === 'replay' ? { 0: 'Space', 1: 'Escape', 3: 'KeyV', 9: 'Space', 14: 'ArrowLeft', 15: 'ArrowRight' }[i] : mode === 'done' ? { 0: 'Enter', 1: 'Escape', 8: 'Backspace' }[i] : mode === 'wing' && i === 1 ? 'KeyC' : KEYS[i]) || null;
export function mix(inp, p, mode) {
  const c = (v) => clamp(v, -1, 1); if (mode === 'canopy' || mode === 'deploy') { const b = Math.max(0, p.y), l = Math.max(p.lt, 0), r = Math.max(p.rt, 0), m = Math.min(l, r); inp.brake = clamp(inp.brake + b + m, 0, 1); inp.turn2 = c(inp.turn2 - p.x + l - r); inp.riser = clamp(inp.riser + Math.max(0, -p.y), 0, 1); return inp; }
  inp.turn = c(inp.turn + p.x); inp.pitch = c(inp.pitch - p.y - p.lt); if (p.rt > .4) inp.dive = 1; return inp;
}
// rectangles [left, top, right, bottom]; which one lies in the direction (dx, dy) and closest; -1: none
export function nearest(from, L, dx, dy) {
  const cx = (from[0] + from[2]) / 2, cy = (from[1] + from[3]) / 2; let b = -1, bd = 1e9; L.forEach((r, i) => {
    if (r === from) return; const x = (r[0] + r[2]) / 2 - cx, y = (r[1] + r[3]) / 2 - cy, a = x * dx + y * dy; if (a < 4) return;
    const gap = dx ? Math.max(0, r[1] - from[3], from[1] - r[3]) : Math.max(0, r[0] - from[2], from[0] - r[2]), d = a + gap * 3 + Math.abs(dx ? y : x) * .4; if (d < bd) { bd = d; b = i; }
  }); return b;
}
const NAMES = { Space: 'A', G: 'B', C: 'B', F: 'X', V: 'Y', 'Q E': 'LB RB', 'Q E R F': 'LB RB X ▲', R: '▲', Shift: 'RT', W: 'L ↑', S: 'L ↓', 'A D': 'L ↔', 'W A S D': 'L', 'თაგვი': 'R', '⌫': '⧉', H: 'R3', T: 'L3' };
export const padNames = (rows) => rows.filter(([k]) => NAMES[k]).map(([k, t]) => [NAMES[k], t]);

export class Pad {
  constructor() { this.was = []; this.used = 0; this.rep = 0; this.s = { x: 0, y: 0, rx: 0, ry: 0, lt: 0, rt: 0 }; this.memo = new Map(); }
  get on() { return this.used > 0; }
  names(rows) { let r = this.memo.get(rows); if (!r) this.memo.set(rows, r = padNames(rows)); return r; }
  // mode: menu | plane | free | wing | deploy | canopy | land | done; once a frame
  poll(dt, mode) {
    const g = [...(navigator.getGamepads?.() || [])].find((x) => x?.connected && x.mapping === 'standard') || [...(navigator.getGamepads?.() || [])].find((x) => x?.connected && x.axes.length > 1 && x.buttons.length > 9), s = this.s; this.g = g; this.used -= dt;
    if (!g) { if (this.was.length) this.off(); s.x = s.y = s.rx = s.ry = s.lt = s.rt = 0; return; }
    const v = (i) => g.buttons[i]?.value || 0; s.x = axis(g.axes[0]); s.y = axis(g.axes[1]); s.rx = axis(g.axes[2]); s.ry = axis(g.axes[3]); s.lt = v(6) > .06 ? v(6) : 0; s.rt = v(7) > .06 ? v(7) : 0;
    const now = g.buttons.map((b) => b.pressed || b.value > .5), menu = mode === 'menu' || mode === 'done'; if (now.some(Boolean) || Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.rx) + Math.abs(s.ry) > .3) this.used = 20;
    if (menu) { const dx = (now[15] || s.x > .5) - (now[14] || s.x < -.5), dy = (now[13] || s.y > .5) - (now[12] || s.y < -.5); if (dx || dy) { this.rep -= dt; if (this.rep <= 0) { this.move(dy ? 0 : dx, dy); this.rep = this.held ? .13 : .38; this.held = 1; } } else { this.rep = 0; this.held = 0; } }
    now.forEach((p, i) => { if (p === !!this.was[i]) return; const D = document.body, k = this.keys?.[i]; if (!p) { if (k) { D.dispatchEvent(new KeyboardEvent('keyup', { code: k, bubbles: true })); this.keys[i] = null; } return; }
      if (menu) { const f = document.activeElement; if (i === 0 && f && f !== D && f.matches('button,input')) { f.click(); return; } if (mode === 'menu') { if (i === 0) document.getElementById('go').click(); if (i === 1) document.getElementById('shx').click(); return; } if (i > 11) return; }
      const c = keyOf(i, mode); if (c) { (this.keys ||= [])[i] = c; D.dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true, cancelable: true })); } }); this.was = now;
  }
  off() { (this.keys || []).forEach((k, i) => { if (k) document.body.dispatchEvent(new KeyboardEvent('keyup', { code: k, bubbles: true })); this.keys[i] = null; }); this.was = []; this.used = 0; }
  // moves the focus between the buttons on the screen; a slider changes its value instead
  move(dx, dy) {
    const f = document.activeElement; if (dx && f?.type === 'range') { dx > 0 ? f.stepUp() : f.stepDown(); f.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const top = document.getElementById('sheet'), box = !top.hidden && top.offsetParent !== null ? top : document.getElementById(document.body.dataset.m === 'result' ? 'res' : 'menu'), E = [...box.querySelectorAll('button,input')].filter((e) => !e.disabled && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden'); if (!E.length) return;
    const R = E.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }), at = E.indexOf(f), i = at < 0 ? Math.max(0, E.findIndex((e) => e.id === 'go' || e.id === 'again')) : nearest(R[at], R, dx, dy); if (i >= 0) { E[i].focus({ focusVisible: true }); E[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  rumble(k, ms = 160) { if (this.on && k > .05) this.g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, k), weakMagnitude: Math.min(1, k * .7) }).catch?.(() => {}); }
}
