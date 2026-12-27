// Career: thirty missions in four levels. Enough missions of a level give its licence; a licence opens the next level and a gift.
// A mission counts on any jump that meets its conditions on its map, also on an ordinary one.
const KEY = 'skydive-career';
export const KEEP = ['place', 'weather', 'time', 'alt', 'wind', 'start', 'tgt', 'can', 'game']; // what a mission may set; given back afterwards
export const LIC = [
  { k: 'A', need: 6, gift: 'ბოლის კვალი' }, { k: 'B', need: 6, gift: 'ბორჯღალიანი გუმბათი' },
  { k: 'C', need: 5, gift: 'ფერადი ბოლი' }, { k: 'D', need: 5, gift: 'ორფერი ბოლი' },
];
export const GRADES = ['იდეალური', 'კარგი', 'უხეში', 'ტრავმა', 'დაჯახება', 'წყალში', 'ხეზე ან შენობაზე'];
const min = (t, u = '') => ({ ok: (r, v, k) => r[k] >= v, say: (r, v, k) => `${t} ${Math.min(Math.floor(r[k]), v)} / ${v}${u}` });
// how every condition is checked and shown; end: known only after the landing
const COND = {
  g: { end: 1, ok: (r, v) => r.grade <= v, say: (r) => 'დაფრენა: ' + GRADES[r.grade].toLowerCase(), aim: (v) => ['იდეალური დაფრენა', 'კარგი დაფრენა', 'მშვიდობიანი დაფრენა'][v] },
  d: { end: 1, ok: (r, v) => r.d <= v, say: (r, v) => `სამიზნემდე ${r.d < 1000 ? r.d.toFixed(1) + ' მ' : (r.d / 1000).toFixed(1) + ' კმ'}, საჭიროა ${v} მ`, aim: (v) => `სამიზნემდე ${v} მ` },
  deck: { end: 1, ok: (r) => !!r.deck, say: (r) => (r.deck ? 'მოძრავ სამიზნეზე დაფრინდი' : 'მოძრავ სამიზნეს ასცდი'), aim: () => 'დაფრენა მოძრავ სამიზნეზე' },
  score: min('ქულა'), gates: min('რგოლი'), streak: min('რგოლი ზედიზედ'), kinds: min('სხვადასხვა ილეთი'), lift: min('აღმავალი ნაკადი', ' ქულა'), swoop: min('სრიალი მიწასთან', ' ქულა'), v: min('სიჩქარე', ' კმ/სთ'), arch: min('თაღი'), cable: min('საბაგირო'), hard: min('იისფერი რგოლი'), nerve: min('აჩქარება', ' წმ'), birds: min('ჩიტების გუნდი'), ball: min('საჰაერო ბურთი'),
  open: { ok: (r) => r.open >= 250, say: (r) => (r.open >= 250 ? 'გახსნა ზუსტ სიმაღლეზე' : 'გახსენი 740–950 მეტრზე') },
  night: { ok: (r) => !!r.night, say: () => 'ღამე' }, wx: { ok: (r, v) => r.wx === v, say: () => 'ამინდი უცვლელად' }, can: { ok: (r, v) => r.can === v, say: () => 'სწრაფი გუმბათი' }, tgt: { ok: (r, v) => r.tgt === v, say: () => 'მოძრავი სამიზნე' },
};
const HIDE = ['night', 'wx', 'can', 'tgt']; // shown only when broken
export const MISSIONS = [
  { id: 'a1', l: 0, n: 'პირველი ხტომა', d: 'გადახტი 2500 მეტრიდან და მშვიდობით დაფრინდი.', env: { place: 0, alt: 2500 }, c: { g: 2 } },
  { id: 'a2', l: 0, n: 'რბილი ფეხი', d: 'დაფრინდი კარგად ან იდეალურად: S ბოლომდე მიწიდან 3 მეტრზე ჩამოსწიე.', env: { place: 0, alt: 2000 }, c: { g: 1 } },
  { id: 'a3', l: 0, n: 'წრეში', d: 'დაფრინდი სამიზნიდან 40 მეტრში.', env: { place: 13, alt: 2500 }, c: { g: 2, d: 40 } },
  { id: 'a4', l: 0, n: 'ხუთი რგოლი', d: 'ერთ ხტომაში ხუთ რგოლში გაიარე.', env: { place: 1, alt: 4000 }, c: { gates: 5, g: 2 } },
  { id: 'a5', l: 0, n: 'ზუსტი გახსნა', d: 'პარაშუტი მიწიდან 740–950 მეტრზე გახსენი.', env: { place: 3, alt: 3000 }, c: { open: 1, g: 2 } },
  { id: 'a6', l: 0, n: 'სალტო და კასრი', d: 'თავისუფალ ვარდნაში სამი სხვადასხვა ილეთი გააკეთე: Q, E, R, F.', env: { place: 5, alt: 4000 }, c: { kinds: 3, g: 2 } },
  { id: 'a7', l: 0, n: 'ბურთზე', d: 'გუმბათით საჰაერო ბურთს შეეხე და შემდეგ მშვიდობით დაფრინდი.', env: { place: 0, alt: 2500 }, c: { ball: 1, g: 2 } },
  { id: 'a8', l: 0, n: 'ხეობის კარი', d: 'პირველი ვინგსუტი: გაიარე ხუთი რგოლი და პარაშუტით დაფრინდი.', env: { place: 6 }, c: { gates: 5, g: 2 } },

  { id: 'b1', l: 1, n: 'აღმავალი ნაკადი', d: 'გუმბათით თბილ ნაკადში იტრიალე და 200 ქულა მოაგროვე.', env: { place: 3, alt: 2500, time: 14.2 }, c: { lift: 200, g: 2 } },
  { id: 'b2', l: 1, n: 'ოთხივე ილეთი', d: 'ერთ ხტომაში ორივე კასრი და ორივე სალტო გააკეთე.', env: { place: 4, alt: 5000 }, c: { kinds: 4, g: 2 } },
  { id: 'b3', l: 1, n: '300 კმ/სთ', d: 'ვინგსუტით 300 კმ/სთ-ს გადააჭარბე და ცოცხალი დაფრინდი.', env: { place: 7 }, c: { v: 300, g: 2 } },
  { id: 'b4', l: 1, n: 'თაღის ქვეშ', d: 'ალპურ ხეობაში კლდის თაღში გაძვერი.', env: { place: 6 }, c: { arch: 1, g: 2 } },
  { id: 'b5', l: 1, n: 'ათი ზედიზედ', d: 'ათ რგოლში ზედიზედ გაიარე, არცერთი გამოტოვებით.', env: { place: 9 }, c: { streak: 10, g: 2 } },
  { id: 'b6', l: 1, n: 'ოცი მეტრი', d: 'დაფრინდი სამიზნიდან 20 მეტრში.', env: { place: 2, alt: 3000 }, c: { g: 2, d: 20 } },
  { id: 'b7', l: 1, n: 'ღამის ბათუმი', d: 'ღამით დაფრინდი ბულვართან, სამიზნიდან 60 მეტრში.', env: { place: 14, time: 22.4, alt: 2500 }, c: { night: 1, g: 2, d: 60 } },
  { id: 'b8', l: 1, n: 'ჩიტებთან ერთად', d: 'ხეობაში ჩიტების გუნდს ჩაუფრინე.', env: { place: 6 }, c: { birds: 1, g: 2 } },

  { id: 'c1', l: 2, n: 'ჭიათურის საბაგირო', d: 'სამი მოძრავი საბაგიროს ქვეშ გაიარე.', env: { place: 11 }, c: { cable: 3, g: 2 } },
  { id: 'c2', l: 2, n: 'გემბანი', d: 'დაფრინდი მოძრავ გემზე.', env: { place: 1, alt: 2500, tgt: 1 }, c: { tgt: 1, deck: 1, g: 2 } },
  { id: 'c3', l: 2, n: 'აისბერგი', d: 'დაფრინდი მოცურავე აისბერგზე.', env: { place: 4, alt: 2500, tgt: 1 }, c: { tgt: 1, deck: 1, g: 2 } },
  { id: 'c4', l: 2, n: 'სრიალი', d: 'სწრაფი გუმბათით მიწასთან სრიალში 150 ქულა მოაგროვე და ფეხზე დაფრინდი.', env: { place: 0, alt: 2000, can: 'fast' }, c: { can: 'fast', swoop: 150, g: 2 } },
  { id: 'c5', l: 2, n: 'ნერვი', d: 'კლდესთან ახლოს ფრენით ზოლი შეავსე და F-ით სულ 4 წამი იჩქარე.', env: { place: 9 }, c: { nerve: 4, g: 2 } },
  { id: 'c6', l: 2, n: 'ვარძია', d: 'კლდის ქალაქთან 15 რგოლში გაიარე და დაფრინდი.', env: { place: 12 }, c: { gates: 15, g: 2 } },
  { id: 'c7', l: 2, n: 'ქარიშხალი', d: 'ჭექა-ქუხილში დაფრინდი სამიზნიდან 60 მეტრში.', env: { place: 0, alt: 3000, weather: 'storm' }, c: { wx: 'storm', g: 2, d: 60 } },

  { id: 'd1', l: 3, n: 'უშბა', d: 'სვანეთის ხეობაში 17 რგოლში გაიარე და დაფრინდი.', env: { place: 10 }, c: { gates: 17, g: 2 } },
  { id: 'd2', l: 3, n: 'ვიწრო გზა', d: 'ფიორდში ვიწრო გზა აირჩიე: სამივე იისფერი რგოლი.', env: { place: 9 }, c: { hard: 3, g: 2 } },
  { id: 'd3', l: 3, n: 'ათი მეტრი', d: 'დაფრინდი სამიზნიდან 10 მეტრში, კარგად ან იდეალურად.', env: { place: 5, alt: 3000 }, c: { g: 1, d: 10 } },
  { id: 'd4', l: 3, n: 'სამების ტაძართან', d: 'გერგეტზე ერთ ხტომაში 3500 ქულა მოაგროვე.', env: { place: 13, alt: 4000 }, c: { score: 3500, g: 2 } },
  { id: 'd5', l: 3, n: 'ღამის ხეობა', d: 'ღამით ვინგსუტით 12 რგოლში გაიარე და დაფრინდი.', env: { place: 7, time: 23.6 }, c: { night: 1, gates: 12, g: 2 } },
  { id: 'd6', l: 3, n: 'წითელი ხეობა', d: 'ყველაზე ვიწრო ხეობაში 6000 ქულა მოაგროვე.', env: { place: 8 }, c: { score: 6000, g: 2 } },
  { id: 'd7', l: 3, n: 'ოსტატი', d: 'პარაშუტით ერთ ხტომაში 5000 ქულა მოაგროვე.', env: { place: 0, alt: 5000 }, c: { score: 5000, g: 2 } },
];
const FREE = { weather: 'clear', time: 14.2, alt: 4000, start: 'cliff', tgt: 0, game: 'free' };
export const envOf = (m) => ({ ...FREE, ...m.env });

export class Career {
  constructor(store) { this.store = store; let d = []; try { d = JSON.parse(store.getItem(KEY) || '{}').done; } catch { /* private mode or broken */ } this.d = new Set((Array.isArray(d) ? d : []).filter((x) => MISSIONS.some((m) => m.id === x))); }
  save() { try { this.store.setItem(KEY, JSON.stringify({ done: [...this.d] })); } catch { /* ignore */ } }
  get count() { return this.d.size; }
  has(id) { return this.d.has(id); }
  of(l) { return MISSIONS.filter((m) => m.l === l); }
  got(l) { return this.of(l).filter((m) => this.d.has(m.id)).length; }
  // licences held: 0 none … 4 all; each one needs the one before
  get level() { let l = 0; while (l < LIC.length && this.got(l) >= LIC[l].need) l++; return l; }
  open(m) { return m.l <= this.level; }
  next(after) { const L = MISSIONS.filter((m) => this.open(m) && !this.d.has(m.id)), i = MISSIONS.indexOf(after); return L.find((m) => MISSIONS.indexOf(m) > i) || L[0]; }
  ok(m, r) { return r.place === m.env.place && r.grade !== 4 && Object.keys(m.c).every((k) => COND[k].ok(r, m.c[k], k)); }
  judge(r) { const was = this.level, done = MISSIONS.filter((m) => this.open(m) && !this.d.has(m.id) && this.ok(m, r)); done.forEach((m) => this.d.add(m.id)); if (done.length) this.save(); return { done, lic: this.level > was ? this.level - 1 : -1 }; }
  // every condition as text, for the screen in flight and after the landing
  live(m, r, end) { return Object.keys(m.c).map((k) => { const q = COND[k], v = m.c[k], ok = (!q.end || !!end) && q.ok(r, v, k); return { ok, end: !!q.end, t: q.end && !end ? q.aim(v) : q.say(r, v, k), hide: HIDE.includes(k) && ok }; }).filter((x) => !x.hide); }
}
