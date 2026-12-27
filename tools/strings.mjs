// Every piece of Georgian text in the source: string literals (template holes become {}) and the text and labels of the page.
import { readdirSync, readFileSync } from 'node:fs';
const KA = /[\u10D0-\u10FF]/;
export function literals(src) {
  const out = []; let i = 0; const n = src.length; const str = (q) => { let s = ''; i++; while (i < n && src[i] !== q) { if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else s += src[i++]; } i++; return s; };
  const tpl = () => { let s = ''; i++; while (i < n && src[i] !== '`') { if (src[i] === '\\') { s += src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { i += 2; code('}'); s += '{}'; } else s += src[i++]; } i++; out.push(s); };
  const code = (end) => { let prev = ''; while (i < n) { const c = src[i]; if (end && c === end) { i++; return; } if (c === '{') { i++; code('}'); prev = '}'; continue; } if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; } if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; } if (c === "'" || c === '"') { out.push(str(c)); prev = 'x'; continue; } if (c === '`') { tpl(); prev = 'x'; continue; } if (c === '/' && !/[\w)\]}x]/.test(prev)) { i++; let k = false; while (i < n && (src[i] !== '/' || k)) { if (src[i] === '\\') i++; else if (src[i] === '[') k = true; else if (src[i] === ']') k = false; i++; } i++; prev = 'x'; continue; } if (/\S/.test(c)) prev = c; i++; } };
  code(); return out.filter((s) => KA.test(s));
}
// pieces of a literal that end up as separate texts on the screen
export const pieces = (s) => s.split(/<[^>]*>/).map((x) => x.trim()).filter((x) => KA.test(x));
export function all(dir = 'src') {
  const S = new Map(); const add = (s, f) => { for (const p of pieces(s)) if (!S.has(p)) S.set(p, f); }; for (const f of readdirSync(dir)) if (f.endsWith('.js') && f !== 'i18n.js' && f !== 'en.js') for (const s of literals(readFileSync(`${dir}/${f}`, 'utf8'))) { add(s, f); for (const m of s.matchAll(/(?:aria-label|title|placeholder)="([^"]*)"/g)) add(m[1], f); }
  const h = readFileSync(`${dir}/index.html`, 'utf8').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, ''); add(h.replace(/<script[\s\S]*?<\/script>/g, ''), 'index.html'); for (const m of h.matchAll(/(?:aria-label|title|placeholder|data-n|content)="([^"]*)"/g)) add(m[1], 'index.html'); return S;
}
if (process.argv[1]?.endsWith('strings.mjs')) for (const [s, f] of all()) console.log(f + '\t' + s.replace(/\n/g, '\\n'));
