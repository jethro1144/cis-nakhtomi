export const WEATHER = {
  clear:  { n: 'მოწმენდილი', cov: .16, base: 1900, top: 2700, dens: .8, er: .42, anv: 0, mie: .55, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 2.5, turb: .15, over: 0 },
  cumulus:{ n: 'ღრუბლიანი', cov: .47, base: 1400, top: 2500, dens: 1, er: .36, anv: 0, mie: .75, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 4, turb: .35, over: .04 },
  overcast:{ n: 'მოღრუბლული', cov: .84, base: 1300, top: 2500, dens: .8, er: .3, anv: .5, mie: 1.7, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: .1, storm: 0, wind: 5.5, turb: .4, over: .78 },
  fog:    { n: 'ნისლი', cov: .8, base: 170, top: 470, dens: .75, er: .3, anv: .9, mie: 1.5, fog: .0062, fh: 95, rain: 0, snow: 0, gs: 0, wet: .25, storm: 0, wind: 1, turb: .05, over: .45 },
  rain:   { n: 'წვიმა', cov: .9, base: 900, top: 3400, dens: 1, er: .3, anv: .6, mie: 4, fog: .00016, fh: 700, rain: .75, snow: 0, gs: 0, wet: 1, storm: 0, wind: 7, turb: .6, over: .9 },
  storm:  { n: 'ჭექა-ქუხილი', cov: .86, base: 800, top: 5600, dens: 1.25, er: .34, anv: .55, mie: 4.5, fog: .00018, fh: 700, rain: 1, snow: 0, gs: 0, wet: 1, storm: 1, wind: 10, turb: 1, over: .95 },
  snow:   { n: 'თოვლი', cov: .84, base: 900, top: 2600, dens: .8, er: .3, anv: .5, mie: 3, fog: .0003, fh: 500, rain: 0, snow: .85, gs: 1, wet: 0, storm: 0, wind: 3.5, turb: .3, over: .8 },
  windy:  { n: 'ქარიანი', cov: .5, base: 1700, top: 2900, dens: .9, er: .5, anv: 0, mie: .7, fog: 0, fh: 100, rain: 0, snow: 0, gs: 0, wet: 0, storm: 0, wind: 9.5, turb: .9, over: .06 },
};
export const PLACES = [{ n: 'კავკასიონი', d: 'თოვლიანი მწვერვალები, ტბა და სვანური კოშკები' }, { n: 'კუნძულები', d: 'ლაგუნები, რიფები და ვულკანი ოკეანეში' }, { n: 'კანიონი', d: 'წითელი კლდეები და მდინარის ხეობა' }];
export const TIMES = [['გარიჟრაჟი', 5.55], ['დღე', 14.2], ['მზის ჩასვლა', 18.35], ['ღამე', 23.6]];
export const SW = ['#d3261c', '#f06a1a', '#f3c11c', '#7fb52a', '#0f8a4b', '#0fa3a3', '#1f6fe0', '#16254f', '#6c35b8', '#e0418f', '#f2f1ec', '#8b9094', '#15181b'];
export const PATS = ['ზოლები', 'ტალღა', 'ჭადრაკი', 'ხუთჯვრიანი'];
export const MODES = [['auto', 'ავტო'], ['1', 'სრული'], ['.67', 'ხარისხი'], ['.5', 'ბალანსი'], ['.4', 'სიჩქარე']];
export const SCENES = [
  { suit: '#d3261c', suit2: '#15181b', trim: '#f2f1ec', helmet: '#f2f1ec', c1: '#d3261c', c2: '#f2f1ec', c3: '#16254f' },
];
