// Game modes: the rules that need no screen. Race and avalanche on the wingsuit maps, figures and the rescue with parachutes.
import { clamp, lerp } from './lib.js';

export const GAMES = {
  free: { n: 'თავისუფალი', d: '' },
  race: { w: 1, n: 'რბოლა', d: 'ვინ გაივლის ხეობას პირველი. რგოლი ნერვის ზოლს ავსებს, F აჩქარებს. მარტო სამ მეტოქეს ეჯიბრები.' },
  aval: { w: 1, n: 'ზვავი', d: 'ზვავი უკან მოგდევს. რაც უფრო ახლოს არის, მით მეტ ქულას იღებ, მაგრამ თუ დაგეწია, წაგიღებს.' },
  form: { w: 0, n: 'ფიგურები', d: 'ვარდნისას ყველამ თავისი ყვითელი რგოლი უნდა დაიკავოს. რაც უფრო სწრაფად, მით მეტი ქულა.' },
  resc: { w: 0, n: 'უპარაშუტოდ', d: 'ერთი უპარაშუტოდ ხტება, მეორე ჰაერში ეწევა, ხელს სტაცებს და ერთი გუმბათით დაფრინდებიან.' },
};
// a mode that fits the map; anything else becomes a free jump
export const fit = (g, wing) => (typeof g === 'string' && Object.hasOwn(GAMES, g) && (GAMES[g].w === undefined || GAMES[g].w === +wing) ? g : 'free');

// ---- race ----
export const FINISH = 700, PRIZE = [1500, 900, 500, 300, 200], HOOP_NERVE = .15;
// L: [{t: finish time or 0, s: metres left along the valley, out}] → the same rows, best first
export const standings = (L) => [...L].sort((a, b) => !!a.out - !!b.out || !!b.t - !!a.t || (a.t && b.t ? a.t - b.t : a.s - b.s));

// ---- avalanche ----
export const A0 = 5450, A_END = 610; // where the front starts and where it stops, metres along the valley
export const wantGap = (t) => lerp(220, 70, clamp((t - 8) / 40, 0, 1)); // the pressure grows during the flight
// speed of the front: it hunts the last player who is still flying; gap: metres between the two
export const pace = (gap, t, s) => { if (t < 3 || s <= A_END) return 0; const v = clamp(54 + (gap - wantGap(t)) * .22, 40, 82) * clamp((t - 3) / 5, 0, 1); return Math.min(v, 10 + (s - A_END) * .14); };
export const edge = (gap) => (gap > 8 && gap < 170 ? 42 * (1 - (gap - 8) / 162) : 0); // points a second for flying right in front of it
export const CAUGHT = 9, SAFE = 800;

// ---- figures ----
const mid = (k, n) => k - (n - 1) / 2, R1 = (n) => 1.02 + (n > 2 ? .36 / Math.tan(Math.PI / n) : 0);
const ring = (k, n, r, o) => { const a = k * Math.PI * 2 / n; return [Math.sin(a) * r, Math.cos(a) * r, a + o]; };
// place of player k of n around the centre: [right, ahead, heading]
export const FIGS = [
  { n: 'ვარსკვლავი', p: (k, n) => ring(k, n, R1(n), Math.PI), g: 1 },
  { n: 'ხაზი', p: (k, n) => [mid(k, n) * 1.5, 0, 0], g: 2 },
  { n: 'ისარი', p: (k, n) => { const r = Math.ceil(k / 2), s = k % 2 ? -1 : 1; return [r * 1.55 * s, (n > 2 ? 1.3 : .75) - r * 1.5, 0]; } },
  { n: 'კიბე', p: (k, n) => [mid(k, n) * 1.35, mid(k, n) * 1.35, 0] },
  { n: 'ბრილიანტი', p: (k, n) => (n === 5 && k === 4 ? [0, 0, 0] : ring(k, Math.min(n, 4), n === 5 ? 2.1 : 1.75, -k * Math.PI * 2 / Math.min(n, 4))) },
  { n: 'ყვავილი', p: (k, n) => ring(k, n, 1.5 + n * .3, 0) },
];
export const figure = (i, seed) => FIGS[(((seed | 0) + i) % FIGS.length + FIGS.length) % FIGS.length];
export const slotOf = (i, who, n) => (who + i) % n; // everybody moves on with every new figure
export const HOLD = 1.1, BREAK = 1400, figPts = (sec) => Math.round(clamp(420 - 26 * sec, 160, 400) / 10) * 10;

// ---- rescue ----
export const LATE = 3, REACH = 3.2, SOFT = 11; // the others jump this much later; how near and how slow a catch must be
export const victim = (run, n) => (n > 1 ? ((run | 0) % n + n) % n : -1);
export const catchPts = (agl) => Math.round((700 + 1300 * clamp((agl - 600) / 2400, 0, 1)) / 10) * 10;
