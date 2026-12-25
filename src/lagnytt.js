// Lagnytt: korta nyheter som appen skriver själv utifrån matchdatan. Inget hämtas från nyhetssajter.
import { fmtDay, fmtTime, isOff, teamStats } from './core.js';
import { isFriendly } from './leagues.js';

const DAY = 864e5;
const WEEKDAY = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
const NUM = ['noll', 'en', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv'];
const Num = n => { const s = NUM[n] || String(n); return s[0].toUpperCase() + s.slice(1); };
const nth = n => n + ((n % 10 === 1 || n % 10 === 2) && n % 100 !== 11 && n % 100 !== 12 ? ':a' : ':e');
const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const days = (t, now) => Math.round((midnight(t) - midnight(now)) / DAY);
const when = (t, now) => { const d = days(t, now); return d === 0 ? 'i dag' : d === 1 ? 'i morgon' : d < 7 ? 'på ' + WEEKDAY[new Date(t).getDay()] : fmtDay(t).replace(/^\S+ /, 'den '); };

export function teamNews({ team, matches, group, squad, now }) {
  const out = [], me = team.short || team.name, id = team.id;
  const add = (key, title, text = '', at = 0, match = '') => out.push({ id: 'l' + key, title, text, at, match });
  const side = m => { const w = m.home.id === id ? 'home' : 'away'; return { w, us: m[w], them: m[w === 'home' ? 'away' : 'home'] }; };
  const done = matches.filter(m => m.state === 'post' && !isOff(m) && m.home.score !== null && m.away.score !== null).sort((a, b) => b.at - a.at);
  const next = matches.filter(m => m.state === 'pre' && !isOff(m) && m.at > now).sort((a, b) => a.at - b.at);

  // Pågående och kommande
  matches.filter(m => m.state === 'in').forEach(m => add('live' + m.id, m.home.name + ' – ' + m.away.name + ' spelas just nu', 'Ställningen är ' + m.home.score + '–' + m.away.score + '.', now, m.id));
  next.slice(0, 3).forEach((m, i) => {
    const s = side(m), d = days(m.at, now);
    if (i && d > 21) return;
    add('next' + m.id, me + ' möter ' + s.them.name + ' ' + when(m.at, now), [m.league, s.w === 'home' ? 'hemma' : 'borta', m.timeSet ? 'kl. ' + fmtTime(m.at) : 'tid inte klar', d > 1 ? 'om ' + d + ' dagar' : ''].filter(Boolean).join(' · '), 0, m.id);
  });
  matches.filter(m => isOff(m) && Math.abs(m.at - now) < 30 * DAY).forEach(m => add('off' + m.id, 'Matchen mot ' + side(m).them.name + ' är uppskjuten', m.league, 0, m.id));

  // Resultat
  done.slice(0, 10).forEach(m => {
    const s = side(m), a = s.us.score, b = s.them.score, pens = a === b && s.us.pens !== null && s.them.pens !== null && s.us.pens !== s.them.pens;
    const title = pens ? me + (s.us.pens > s.them.pens ? ' vann' : ' förlorade') + ' på straffar mot ' + s.them.name
      : a > b ? me + ' vann med ' + a + '–' + b + ' mot ' + s.them.name : a < b ? s.them.name + ' vann med ' + b + '–' + a + ' mot ' + me : me + ' och ' + s.them.name + ' spelade ' + a + '–' + b;
    add('res' + m.id, title, [m.league, s.w === 'home' ? 'hemma' : 'borta', a - b >= 3 ? 'storseger' : '', b === 0 && a > 0 ? 'nollan hölls' : ''].filter(Boolean).join(' · '), m.at + 2 * 3600e3, m.id);
  });

  // Form och sviter
  const comp = done.filter(m => !isFriendly(m.slug)), st = teamStats(comp, id), n = st.all.n;
  const old = comp.length > 0 && comp.every(m => m.old), season = old ? 'förra säsongen' : 'den här säsongen';
  if (st.win >= 2) add('win', Num(st.win) + ' vinster i rad', me + ' har vunnit de ' + (NUM[st.win] || st.win) + ' senaste tävlingsmatcherna.');
  if (st.unbeaten >= 3 && st.unbeaten > st.win) add('unb', Num(st.unbeaten) + ' matcher i rad utan förlust', 'Gäller tävlingsmatcher.');
  if (n >= 5) {
    const h = st.home, a = st.away, pts = x => (x.w * 3 + x.d) / x.n;
    add('goals', me + ' har gjort ' + st.all.gf + ' mål ' + season, 'Det är ' + (st.all.gf / n).toFixed(1).replace('.', ',') + ' per match på ' + n + ' matcher.');
    if (st.clean) add('clean', me + ' har hållit nollan i ' + pl(st.clean, 'match', 'matcher'), 'Av ' + n + ' spelade ' + season + '.');
    if (h.n > 2 && a.n > 2 && Math.abs(pts(h) - pts(a)) >= 0.3) add('ha', me + ' har varit bäst på ' + (pts(h) > pts(a) ? 'hemmaplan' : 'bortaplan'), 'Hemma: ' + pl(h.w, 'vinst', 'vinster') + ' på ' + h.n + '. Borta: ' + pl(a.w, 'vinst', 'vinster') + ' på ' + a.n + '.');
    if (st.best && st.best.diff >= 2) { const s = side(st.best.m); add('best', 'Största segern: ' + s.us.score + '–' + s.them.score + ' mot ' + s.them.name, fmtDay(st.best.m.at).replace(/^\S+ /, '') + ' · ' + st.best.m.league, 0, st.best.m.id); }
  }

  // Tabell
  const rows = group ? group.rows : [], i = rows.findIndex(r => r.id === id), r = rows[i];
  if (r && r.p > 0) {
    const up = rows[i - 1], down = rows[i + 1];
    add('table', group.old ? me + ' slutade ' + nth(r.rank) + ' i tabellen ' + group.old : me + ' är ' + nth(r.rank) + ' i tabellen', pl(r.pts, 'poäng', 'poäng') + ' på ' + pl(r.p, 'match', 'matcher') + '.');
    if (!group.old && up) add('up', up.pts === r.pts ? me + ' har lika många poäng som ' + up.name : pl(up.pts - r.pts, 'poäng', 'poäng') + ' upp till ' + up.name, 'Laget närmast före i tabellen.');
    if (!group.old && !up && down) add('top', me + ' leder tabellen', pl(r.pts - down.pts, 'poäng', 'poäng') + ' före ' + down.name + '.');
    if (r.zoneText && !/nedflytt/i.test(r.zoneText)) add('zone', 'Platsen ' + (group.old ? 'gav' : 'ger just nu') + ' ' + r.zoneText, '');
  }

  // Spelare
  const best = k => squad.filter(p => p.st[k] > 0).sort((a, b) => b.st[k] - a.st[k])[0];
  const g = best('totalGoals'), as = best('goalAssists'), ap = best('appearances'), sv = best('saves');
  if (g) add('scorer', g.name + ' har gjort flest mål i laget', pl(g.st.totalGoals, 'mål', 'mål') + (g.st.appearances ? ' på ' + pl(g.st.appearances, 'match', 'matcher') : '') + '.');
  if (as) add('assist', as.name + ' har flest målpassningar', pl(as.st.goalAssists, 'assist', 'assist') + '.');
  if (ap && ap.st.appearances > 3) add('apps', ap.name + ' har spelat flest matcher', pl(ap.st.appearances, 'match', 'matcher') + '.');
  if (sv && sv.st.saves > 5) add('saves', sv.name + ' har gjort ' + sv.st.saves + ' räddningar', '');
  squad.filter(p => /^\d{4}-\d\d-\d\d$/.test(p.born)).forEach(p => {
    const [y, mo, d] = p.born.split('-').map(Number), t = new Date(now);
    let b = new Date(t.getFullYear(), mo - 1, d); if (days(b, now) < 0) b = new Date(t.getFullYear() + 1, mo - 1, d);
    const left = days(b, now);
    if (left <= 10) add('bday' + p.id, p.name + ' fyller ' + (b.getFullYear() - y) + ' år ' + when(b.getTime(), now), 'Grattis!');
  });
  const aged = squad.filter(p => p.age > 14).sort((a, b) => a.age - b.age);
  if (aged.length > 8) {
    add('young', aged[0].name + ' är yngst i truppen', aged[0].age + ' år.');
    add('old', aged[aged.length - 1].name + ' är äldst i truppen', aged[aged.length - 1].age + ' år.');
    add('avg', 'Truppens medelålder är ' + (aged.reduce((s, p) => s + p.age, 0) / aged.length).toFixed(1).replace('.', ',') + ' år', squad.length + ' spelare.');
    const nat = new Set(squad.map(p => p.nat).filter(Boolean)); if (nat.size > 2) add('nat', 'Spelare från ' + nat.size + ' länder i truppen', '');
  }
  return out;
}
