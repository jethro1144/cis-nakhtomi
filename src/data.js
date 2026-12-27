export const WEATHER = {
  clear:  { n: 'მოწმენდილი', cov: .16, base: 1900, top: 2700, dens: .8, er: .42, anv: 0, mie: .34, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 2.5, turb: .15, over: 0 },
  cumulus:{ n: 'ღრუბლიანი', cov: .47, base: 1400, top: 2500, dens: 1, er: .36, anv: 0, mie: .45, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 4, turb: .35, over: .04 },
  overcast:{ n: 'მოღრუბლული', cov: .84, base: 1300, top: 2500, dens: .8, er: .3, anv: .5, mie: 1.7, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: .1, storm: 0, wind: 5.5, turb: .4, over: .78 },
  fog:    { n: 'ნისლი', cov: .8, base: 170, top: 470, dens: .75, er: .3, anv: .9, mie: 1.5, fog: .0062, fh: 95, rain: 0, snow: 0, gs: 0, wet: .25, storm: 0, wind: 1, turb: .05, over: .45 },
  rain:   { n: 'წვიმა', cov: .9, base: 900, top: 3400, dens: 1, er: .3, anv: .6, mie: 4, fog: .00016, fh: 700, rain: .75, snow: 0, gs: 0, wet: 1, storm: 0, wind: 7, turb: .6, over: .9 },
  storm:  { n: 'ჭექა-ქუხილი', cov: .86, base: 800, top: 5600, dens: 1.25, er: .34, anv: .55, mie: 4.5, fog: .00018, fh: 700, rain: 1, snow: 0, gs: 0, wet: 1, storm: 1, wind: 10, turb: 1, over: .95 },
  snow:   { n: 'თოვლი', cov: .84, base: 900, top: 2600, dens: .8, er: .3, anv: .5, mie: 3, fog: .0003, fh: 500, rain: 0, snow: .85, gs: 1, wet: 0, storm: 0, wind: 3.5, turb: .3, over: .8 },
  windy:  { n: 'ქარიანი', cov: .5, base: 1700, top: 2900, dens: .9, er: .5, anv: 0, mie: .5, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 9.5, turb: .9, over: .06 },
};
// st: ground style (0 temperate, 1 tropical, 2 red rock, 3 sand), sn: how much lower the snow line sits (m), top: highest ground.
// mv: moving target, rel: relief function, see: buildings in sights.js, nt: hour the map opens with, tw: houses in a valley [from s, to s, how many, kind]
// w: wingsuit map. The valley follows x = a·sin(z/la+pa) + b·sin(z/lb+pb) from the exit (z = -5300) down to the target at the origin.
export const PLACES = [
  { n: 'კავკასიონი', d: 'თოვლიანი მწვერვალები, ტბა და სვანური კოშკები', st: 0, sn: 0, top: 4600 },
  { n: 'კუნძულები', d: 'ლაგუნები, რიფები და ვულკანი ოკეანეში', st: 1, sn: 0, top: 1700, mv: { k: 'ship', r: 260, v: 4.5 } },
  { n: 'კანიონი', d: 'წითელი კლდეები და მდინარის ხეობა', st: 2, sn: 0, top: 3400 },
  { n: 'უდაბნო', d: 'ქვიშის დიუნები, კლდის კუნძულები და ოაზისი', st: 3, sn: 0, top: 1300 },
  { n: 'არქტიკა', d: 'ყინულოვანი ზღვა, აისბერგები და თეთრი მთები', st: 0, sn: 2600, top: 2900, mv: { k: 'berg', r: 90, v: 1.6 } },
  { n: 'ვულკანი', d: 'მარტოსული კონუსი კრატერით, ტბები და ტყე', st: 0, sn: -350, top: 4300 },
  { n: 'ალპური ხეობა', d: 'მაღალი კლდეები, თოვლი და მწვანე მდელო ბოლოში', st: 0, sn: -100, top: 5400, w: { a: 215, la: 225, pa: .4, b: 150, lb: 980, pb: 1.9, hw: 135, steep: 230, slope: .36, lip: 190, lz: 640, H: 720, pil: 0, step: 0, sea: 0, mt: 900, sp: [[3380, 700, 175, 62], [1440, 640, 165, -56]], hr: [['arch', 2815], ['bridge', 2300, { h: 84 }], ['arch', 3730, { hard: 1 }], ['bridge', 1760, { hard: 1, h: 58 }], ['bridge', 1080, { h: 74 }]] } },
  { n: 'ქვის სვეტები', d: 'ნისლიანი ტროპიკული ტყე და ასობით კლდის სვეტი', st: 1, sn: 0, top: 4000, w: { a: 170, la: 250, pa: 2.2, b: 180, lb: 1100, pb: .2, hw: 270, steep: 150, slope: .36, lip: 170, lz: 330, H: 560, pil: 1, step: 0, sea: 0, mt: 420, hr: [['arch', 3225], ['bridge', 2700, { h: 96 }], ['arch', 2200], ['bridge', 1480, { h: 82 }]] } },
  { n: 'წითელი ხეობა', d: 'ყველაზე ვიწრო და დაკლაკნილი, ყველაზე რთული', st: 2, sn: 0, top: 4300, w: { a: 230, la: 195, pa: 1.1, b: 130, lb: 830, pb: 3.4, hw: 82, steep: 170, slope: .36, lip: 190, lz: 820, H: 470, pil: 0, step: 1, sea: 0, mt: 260, sp: [[3300, 640, 146, -56], [1480, 620, 146, 58]], hr: [['arch', 2815], ['arch', 2405], ['arch', 3620, { hard: 1 }], ['arch', 1790, { hard: 1 }], ['bridge', 1180, { h: 72 }]] } },
  { n: 'ფიორდი', d: 'კლდიდან პირდაპირ ზღვის პირას', st: 0, sn: 850, top: 4400, w: { a: 230, la: 285, pa: 3.1, b: 190, lb: 1250, pb: .9, hw: 175, steep: 210, slope: .36, lip: 200, lz: 11, H: 640, pil: 0, step: 0, sea: 1, mt: 800, sp: [[3350, 740, 205, 64]], hr: [['arch', 2610], ['bridge', 2100, { h: 88 }], ['arch', 3720, { hard: 1 }], ['bridge', 1380, { h: 76 }]] } },
  { n: 'უშბა', d: 'სვანეთის ორთავა მწვერვალი ხეობის ბოლოში', st: 0, sn: 350, top: 5200, tw: [[-480, 420, 46, 'svan'], [900, 2400, 26, 'svan']], w: { a: 190, la: 268, pa: 1.7, b: 170, lb: 1050, pb: 2.6, hw: 132, steep: 250, slope: .36, lip: 195, lz: 900, H: 780, pil: 0, step: 0, sea: 0, mt: 720, sp: [[3420, 700, 176, -62], [1500, 660, 172, 62]], hr: [['arch', 2780], ['bridge', 2380, { h: 86 }], ['arch', 3770, { hard: 1 }], ['arch', 1820, { hard: 1 }], ['bridge', 1120, { h: 72 }]] } },
  { n: 'ჭიათურა', d: 'კირქვის კანიონი, საიდანაც მოძრავი საბაგიროები გადადის', st: 0, sn: -1500, top: 3600, tw: [[-520, 420, 60, 'town'], [760, 3900, 230, 'town']], w: { a: 165, la: 275, pa: .9, b: 170, lb: 900, pb: 1.2, hw: 165, steep: 105, slope: .36, lip: 170, lz: 260, H: 400, pil: 0, step: .75, sea: 0, mt: 190, hr: [['cable', 3560, { h: 128, tilt: 30 }], ['bridge', 3130, { h: 80 }], ['cable', 2730, { h: 116, tilt: -44 }], ['cable', 2330, { h: 98 }], ['arch', 1960], ['cable', 1620, { h: 108, tilt: 36 }], ['cable', 1330, { h: 90 }], ['cable', 1020, { h: 100, tilt: -26 }]] } },
  { n: 'ვარძია', d: 'კლდეში ნაკვეთი გამოქვაბულების ქალაქი', st: 2, sn: 0, top: 3900, w: { a: 195, la: 235, pa: 2.7, b: 150, lb: 940, pb: 4.1, hw: 118, steep: 130, slope: .36, lip: 180, lz: 430, H: 450, pil: 0, step: .35, sea: 0, mt: 210, sp: [[2620, 640, 158, 58]], hr: [['bridge', 3820, { h: 88 }], ['arch', 3420], ['arch', 2940, { hard: 1 }], ['bridge', 2200, { h: 78 }], ['arch', 1740], ['bridge', 1150, { h: 70 }]] } },
  { n: 'გერგეტი', d: 'სამების ტაძარი გორაზე და მის უკან მყინვარწვერი', st: 0, sn: 150, top: 4700, rel: 'gergeti', see: 'gergeti' },
  { n: 'ღამის ბათუმი', d: 'განათებული ცათამბჯენები, ბულვარი და ზღვა', st: 1, sn: 0, top: 3000, rel: 'batumi', see: 'batumi', nt: 22.4, mv: { k: 'ship', r: 230, v: 4 } },
];
export const EXIT_S = 5300; // where the exit cliff stands along the valley
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const midX = (w, z) => ss(-450, -1300, z) * ss(-5330, -4600, z) * (w.a * Math.sin(z / w.la + w.pa + .9 * Math.sin(z / (w.la * 3.7))) + w.b * Math.sin(z / w.lb + w.pb)); // same curve as cx() in terrain.js
// Forks (w.sp = [[from s, length, half width, narrow lane], …]): the valley opens to the half width and an island of rock leaves a narrow lane,
// on the negative side when its width is positive, and a wide one. The same shape is cut into the height field by valley() in terrain.js.
export const fork = (w, s) => { for (const q of w.sp || []) { const u = (s - q[0]) / q[1]; if (u > 0 && u < 1) return { k: Math.sin(Math.PI * u) ** .6, hw: q[2], nw: Math.abs(q[3]), sg: Math.sign(q[3]) }; } return null; };
export const laneX = (w, s, hard) => { const m = midX(w, -s), f = fork(w, s); if (!f) return m; const cv = (midX(w, 4 - s) - midX(w, -4 - s)) / 8, isl = .28 * f.hw, o = hard ? f.nw / 2 - f.hw : (f.nw + 2 * isl) / 2; return m + f.sg * o * f.k * Math.sqrt(1 + cv * cv); };
export const isWing = (i) => !!PLACES[i]?.w;
export const TIMES = [['გარიჟრაჟი', 5.55], ['დღე', 14.2], ['მზის ჩასვლა', 18.35], ['ღამე', 23.6]];
export const SW = ['#d3261c', '#f06a1a', '#f3c11c', '#7fb52a', '#0f8a4b', '#0fa3a3', '#1f6fe0', '#16254f', '#6c35b8', '#e0418f', '#f2f1ec', '#8b9094', '#15181b'];
export const PATS = ['ზოლები', 'ტალღა', 'ჭადრაკი', 'ხუთჯვრიანი', 'ბორჯღალი']; // the last one is a gift of the B licence
export const MODES = [['auto', 'ავტო'], ['1', 'სრული'], ['.67', 'ხარისხი'], ['.5', 'ბალანსი'], ['.4', 'სიჩქარე']];
// graphics: every preset is only a set of the individual switches below
export const GFX = {
  low: { rt: 0, refl: 0, shq: 0, clq: 0, veg: 0, bloom: 0 }, med: { rt: 0, refl: 1, shq: 1, clq: 0, veg: 1, bloom: 1 }, high: { rt: 1, refl: 1, shq: 1, clq: 1, veg: 1, bloom: 1 }, ultra: { rt: 2, refl: 1, shq: 2, clq: 2, veg: 2, bloom: 1 },
};
export const GFXUI = [
  ['mus', 'მუსიკა', [[0, 'გამორთული'], [1, 'ჩართული']], 'მუსიკა თამაშში იქმნება და ხტომას მიჰყვება: ვინგსუტით ხორუმის 5/8 ზომაა, გუმბათის ქვეშ წყნარდება. M ყველა ხმას თიშავს.'],
  ['q', 'გრაფიკის ხარისხი', [['low', 'დაბალი'], ['med', 'საშუალო'], ['high', 'მაღალი'], ['ultra', 'ულტრა']]],
  ['mode', 'აპსკეილინგი', null, 'კადრი დაბალი გარჩევადობით იხატება და წინა კადრების მონაცემებით სრულამდე აღდგება. პრინციპი DLSS-ს ჰგავს, მაგრამ თამაშის საკუთარი ალგორითმია და ნებისმიერ ვიდეობარათზე მუშაობს.'],
  ['rt', 'სხივებით განათება', [[0, 'გამორთული'], [1, 'ჩართული'], [2, 'ულტრა']], 'სხივები ითვლის ზედაპირებიდან არეკლილ სინათლესა და რბილ ჩრდილებს, შუმს კი დროისა და სივრცის ფილტრი აცილებს.'],
  ['refl', 'სხივებით ანარეკლი', [[0, 'გამორთული'], [1, 'ჩართული']]],
  ['shq', 'ჩრდილები', [[0, 'დაბალი'], [1, 'მაღალი'], [2, 'ულტრა']]], ['clq', 'ღრუბლები', [[0, 'დაბალი'], [1, 'მაღალი'], [2, 'ულტრა']]], ['veg', 'ტყე და ბალახი', [[0, 'ახლოს'], [1, 'შორს'], [2, 'ულტრა']]],
  ['mblur', 'მოძრაობის ბუნდოვანება', [[0, 'გამორთული'], [1, 'ჩართული']], 'ვინგსუტით ფრენისას ახლო კლდეები და მიწა სიჩქარის მიხედვით იბუნდება.'], ['bloom', 'ნათება და ლინზა', [[0, 'გამორთული'], [1, 'ჩართული']]], ['grain', 'ფირის მარცვალი', [[0, 'გამორთული'], [1, 'ჩართული']]], ['fps', 'კადრების მრიცხველი', [[0, 'დამალული'], [1, 'ჩანს']]],
];
export const TIPS = ['კლდესთან ახლოს ფრენა ქულას გაძლევს: 60 მეტრზე ახლოს ითვლება.', 'დაფრენისას მიწიდან 3 მეტრზე ორივე სამართავი ბოლომდე ჩამოსწიე (S).', 'ყოველი მეოთხე რგოლი ოქროსია და ორჯერ მეტს იძლევა.', 'ღამით და ქარიშხალში ქულა მრავლდება, თუ პირობები ბოლომდე არ შეცვალე.', 'ვინგსუტში S სიჩქარეს სიმაღლედ აქცევს, მაგრამ მალე იწურება.', 'პარაშუტი 740–950 მეტრზე გახსენი: +250 ქულა.', 'მეგობარს ბმული გაუგზავნე და ერთად გადახტით, ხუთამდე ადამიანი.', 'F გუმბათის ქვეშ დროს აჩქარებს.', 'Backspace ხტომას თავიდან იწყებს.', 'ყველა ახალი ილეთი მეტს იძლევა, ვიდრე ერთი და იმავეს გამეორება.'];
export const SCENES = [
  { suit: '#d3261c', suit2: '#15181b', trim: '#f2f1ec', helmet: '#f2f1ec', c1: '#d3261c', c2: '#f2f1ec', c3: '#16254f' },
];
