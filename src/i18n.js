// The game speaks Georgian. In English every text on the page is translated the moment it appears, so the rest of the code does not have to know.
import { EN } from './en.js';
const KA = /[\u10D0-\u10FF]/, D = new Map(), P = [], esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const l of EN.trim().split('\n')) { const i = l.indexOf(' = '), k = l.slice(0, i), v = l.slice(i + 3); if (/\{n?\}/.test(k)) P.push([new RegExp('^' + k.split(/(\{n?\})/).map((x) => (x === '{}' ? '(.+?)' : x === '{n}' ? '(\\d+(?:\u00a0\\d{3})*(?:[.,]\\d+)?)' : esc(x).replace(/ /g, '[ \u00a0]+'))).join('') + '$', 's'), v, k.replace(/\{n?\}/g, '').length + (k.includes('{n}') ? 3 : 0)]); else D.set(k, v); }
P.sort((a, b) => b[2] - a[2]); // the most exact sentence first
const cache = new Map();
function part(s, n) {
  if (!KA.test(s)) return s; const a = /^\s*/.exec(s)[0], z = /\s*$/.exec(s.slice(a.length))[0], t = s.slice(a.length, s.length - z.length); if (!t) return s; const w = D.get(t.replace(/\u00a0/g, ' ')); if (w) return a + w + z; if (n > 6) return s;
  let b = ''; const good = (x) => { b ||= x; return !KA.test(x); }; // the first way that leaves nothing in Georgian wins; a player's name may stay
  for (const [r, v] of P) { const m = r.exec(t); if (m) { let i = 1; const x = a + v.replace(/\{[_n]?\}/g, (h) => { const e = part(m[i++], n + 1); return h === '{_}' ? e[0].toLowerCase() + e.slice(1) : e; }) + z; if (good(x)) return x; } }
  for (const q of [': ', '. ', ', ', ' + ', ' · ']) for (let i = t.indexOf(q); i > 0; i = t.indexOf(q, i + 1)) { const k = q === '. ' ? 1 : 0, x = a + part(t.slice(0, i + k), n + 1) + q.slice(k) + part(t.slice(i + q.length), n + 1) + z; if (good(x)) return x; }
  if (b) return b;
  let m = /^([^\u10D0-\u10FF]+)([\u10D0-\u10FF].*)$/s.exec(t); if (m) return a + m[1] + part(m[2], n + 1) + z; m = /^(.*[\u10D0-\u10FF])([^\u10D0-\u10FF]+)$/s.exec(t); if (m) return a + part(m[1], n + 1) + m[2] + z; return s;
}
const NUM = /^[\s\d:.,+−–×-]*\d,\d[\s\d:.,+−–×-]*$/, dot = (s) => s.replace(/(\d),(\d)/g, '$1.$2'); // 4,6 is written 4.6 in English
export function english(s) { if (!KA.test(s)) return NUM.test(s) ? dot(s) : s; let r = cache.get(s); if (r === undefined) { if (cache.size > 4000) cache.clear(); cache.set(s, r = dot(part(s, 0))); } return r; }
let on = false; export const isEn = () => on, tr = (s) => (on ? english(s) : s);
const was = new WeakMap(), AT = ['aria-label', 'title', 'placeholder'], KEY = 'skydive-lang'; let obs = null;
function node(x) { if (x.nodeType === 3) { const p = x.parentNode?.nodeName; if (p === 'SCRIPT' || p === 'STYLE') return; const e = english(x.data); if (e !== x.data) { was.set(x, x.data); x.data = e; } } else if (x.nodeType === 1) { attrs(x); for (const c of x.childNodes) node(c); } }
function attrs(x, k) { for (const n of k ? [k] : AT) { const v = x.getAttribute(n); if (v && KA.test(v)) { const e = english(v); if (e === v) continue; let w = was.get(x); if (!w) was.set(x, w = {}); w[n] = v; x.setAttribute(n, e); } } }
function back(x) { if (x.nodeType === 3) { const o = was.get(x); if (o !== undefined && x.data === english(o)) x.data = o; } else if (x.nodeType === 1) { const w = was.get(x); if (w) for (const n in w) if (x.getAttribute(n) === english(w[n])) x.setAttribute(n, w[n]); for (const c of x.childNodes) back(c); } }
let title = ''; export function setEn(v, keep = true) {
  if (v === on) return; on = v; document.documentElement.lang = v ? 'en' : 'ka'; title ||= document.title; document.title = tr(title);
  if (v) { node(document.body); obs = new MutationObserver((L) => { for (const m of L) if (m.type === 'attributes') attrs(m.target, m.attributeName); else if (m.type === 'characterData') node(m.target); else for (const x of m.addedNodes) node(x); }); obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: AT }); } else { obs?.disconnect(); obs = null; back(document.body); }
  const b = document.getElementById('lang'); if (b) { b.textContent = v ? 'ქარ' : 'EN'; b.setAttribute('aria-label', v ? 'ქართული' : 'English'); b.title = v ? 'ქართული' : 'English'; } if (keep) try { localStorage.setItem(KEY, v ? 'en' : 'ka'); } catch { /* ignore */ }
  const u = new URL(location.href); if (v) u.searchParams.set('en', ''); else u.searchParams.delete('en'); try { history.replaceState(null, '', u.href.replace(/([?&]en)=(?=&|#|$)/, '$1')); } catch { /* a page opened from the disk */ }
}
export function startLang() { let v = null; try { v = localStorage.getItem(KEY); } catch { /* ignore */ } if (/[?&]en\b/.test(location.search) || v === 'en') setEn(true, false); document.getElementById('lang')?.addEventListener('click', () => setEn(!on)); }
