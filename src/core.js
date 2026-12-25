// Delad logik för appen och bakgrundskontrollen.
// Körs även i en miljö utan DOM, Intl och URL, så använd bara ren JavaScript här.

import { isFriendly, isNat, isWomen, svName, leagueName, enQuery } from './leagues.js';

export { leagueName };

const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer/';

export const BUILTIN_SOURCES = [
  { id: 'fd', name: 'FotbollDirekt', note: 'Svenska', url: 'https://fotbolldirekt.se/feed/' },
  { id: 'ft', name: 'Fotbolltransfers', note: 'Svenska, övergångar och rykten', url: 'https://fotbolltransfers.com/rss/nyheter/alla' },
  { id: 'espn', name: 'ESPN', note: 'Engelska' },
  { id: 'sky', name: 'Sky Sports', note: 'Engelska', url: 'https://www.skysports.com/rss/11095' },
  // Landskällorna hämtas bara för lag från det landet.
  { id: 'fi', name: 'Football Italia', note: 'Engelska, för italienska lag', url: 'https://football-italia.net/feed/', only: 'ita.' },
  { id: 'fe', name: 'Football España', note: 'Engelska, för spanska lag', url: 'https://www.football-espana.net/feed', only: 'esp.' },
  { id: 'gff', name: 'Get French Football News', note: 'Engelska, för franska lag', url: 'https://www.getfootballnewsfrance.com/feed/', only: 'fra.' },
  { id: 'ggf', name: 'Get German Football News', note: 'Engelska, för tyska lag', url: 'https://www.getfootballnewsgermany.com/feed/', only: 'ger.' },
];

export const DEFAULT_NOTIFY = {
  on: false, reminder: 60, lineup: true, start: true, goal: true, half: false, red: true, final: true, change: true, news: true,
};

const NICK = {
  'ifk göteborg': ['Blåvitt', 'Blåvita'], 'malmö ff': ['MFF'], 'hammarby if': ['Bajen'],
  'djurgården': ['DIF'], 'manchester united': ['Man United', 'Man Utd'],
  'manchester city': ['Man City'], 'tottenham hotspur': ['Tottenham', 'Spurs'],
  'paris saint-germain': ['PSG'], 'bayern munich': ['Bayern München'], 'internazionale': ['Inter'],
  'ac milan': ['Milan'], 'sweden': ['Sverige', 'Blågult', 'landslaget'],
};
const AFFIX = ['fc', 'ff', 'if', 'ifk', 'bk', 'ik', 'aif', 'is', 'sk', 'cf', 'afc', 'ac', 'sc'];

/* ---------- Hjälpare ---------- */

const isWord = c => !!c && (c.toLowerCase() !== c.toUpperCase() || (c >= '0' && c <= '9'));

export function aliases(team) {
  const base = team.name.replace(/ dam$/, '');
  const out = [base];
  if (team.en) out.push(team.en);
  const parts = base.split(' ');
  const core = parts.filter(p => AFFIX.indexOf(p.toLowerCase()) < 0).join(' ');
  if (core.length >= 4 && parts.length > 1) out.push(core);
  (NICK[(team.en || base).toLowerCase()] || []).forEach(n => out.push(n));
  return out.filter((v, i) => v && out.indexOf(v) === i);
}

// Helordsträff, men tillåter genitiv: "Djurgårdens", "AIK:s".
export function mentions(text, words) {
  const t = text.toLowerCase();
  return words.some(w => {
    const n = w.trim().toLowerCase();
    if (!n) return false;
    for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) {
      if (isWord(t[i - 1])) continue;
      let e = i + n.length;
      if (t[e] === 's') e++;
      if (!isWord(t[e])) return true;
    }
    return false;
  });
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—',
  aring: 'å', auml: 'ä', ouml: 'ö', Aring: 'Å', Auml: 'Ä', Ouml: 'Ö', eacute: 'é', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘' };
export function decode(s) {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e] !== undefined ? ENT[e] : m;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}
const clean = s => decode(decode(String(s || '')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

export function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h % 2000000000);
}

const pad = n => (n < 10 ? '0' : '') + n;
const DAYS = ['sön', 'mån', 'tis', 'ons', 'tors', 'fre', 'lör'];
const MONTHS = ['jan', 'feb', 'mars', 'apr', 'maj', 'juni', 'juli', 'aug', 'sep', 'okt', 'nov', 'dec'];
export const fmtTime = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export const fmtDay = ms => { const d = new Date(ms); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };

/* ---------- Tolkning ---------- */

const list = x => (Array.isArray(x) ? x : []);

export function parseTeams(json, slug) {
  const lg = list(list(json.sports)[0] && json.sports[0].leagues)[0] || {};
  return list(lg.teams).map(x => mkTeam(x.team, slug));
}
function mkTeam(t, slug) {
  const nat = isNat(slug), en = t.displayName || t.name || '';
  const dam = isWomen(slug) && !/women|dam|fem|feminin|\bW\b|WFC/i.test(en) ? ' dam' : '';
  const sv = nat ? svName(en) : en;
  return {
    id: String(t.id), name: sv + dam, short: nat ? sv : t.shortDisplayName || t.abbreviation || en, en: sv !== en ? en : '', nat, women: isWomen(slug),
    abbr: t.abbreviation || '', color: t.color || '', alt: t.alternateColor || '', logo: logoOf(t), slug,
  };
}
function logoOf(t) {
  const l = list(t.logos);
  const d = l.filter(x => list(x.rel).indexOf('default') >= 0)[0] || l[0];
  return (d && d.href) || t.logo || '';
}

const scoreOf = s => {
  if (s === null || s === undefined || s === '') return null;
  const v = parseInt(typeof s === 'object' ? (s.displayValue !== undefined ? s.displayValue : s.value) : s, 10);
  return isNaN(v) ? null : v;
};

export function parseMatch(ev, slug) {
  const c = list(ev.competitions)[0];
  if (!c) return null;
  const side = w => {
    const x = list(c.competitors).filter(y => y.homeAway === w)[0];
    if (!x || !x.team) return null;
    return { id: String(x.team.id), name: x.team.shortDisplayName || x.team.displayName || x.team.name,
      abbr: x.team.abbreviation || '', logo: logoOf(x.team), score: scoreOf(x.score), pens: scoreOf(x.shootoutScore) };
  };
  const home = side('home'), away = side('away');
  if (!home || !away) return null;
  const st = c.status || ev.status || {}, ty = st.type || {};
  const lg = ev.league || {}, code = lg.slug || slug || '';
  if (isNat(code)) [home, away].forEach(x => { x.name = svName(x.name); });
  return {
    id: String(ev.id), at: Date.parse(ev.date), timeSet: ev.timeValid !== false && c.timeValid !== false,
    slug: code, league: leagueName(code, lg.shortName || lg.abbreviation || lg.name),
    state: ty.state || 'pre', status: ty.name || '', clock: st.displayClock || '',
    venue: (c.venue && c.venue.fullName) || '', home, away,
    events: list(c.details).filter(d => d.scoringPlay || d.redCard || d.yellowCard).map(d => ({
      kind: d.redCard ? 'red' : d.yellowCard ? 'yellow' : 'goal', own: !!d.ownGoal, pen: !!d.penaltyKick, so: !!d.shootout,
      min: (d.clock && d.clock.displayValue) || '', team: d.team ? String(d.team.id) : '',
      who: list(d.athletesInvolved).map(a => a.displayName)[0] || '',
    })),
  };
}

const ZONES = [[/champions league.*(qual|play)/i, 'Champions League-kval'], [/champions league/i, 'Champions League'], [/europa league.*(qual|play)/i, 'Europa League-kval'], [/europa league/i, 'Europa League'],
  [/conference league/i, 'Conference League'], [/relegation.*(play|round)/i, 'Nedflyttningskval'], [/relegat/i, 'Nedflyttning'], [/promotion.*play/i, 'Uppflyttningskval'], [/promot/i, 'Uppflyttning'], [/playoff|knockout/i, 'Slutspel']];
const zoneName = t => { const z = ZONES.filter(x => x[0].test(t || ''))[0]; return z ? z[1] : t || ''; };

export function parseTable(json, slug) {
  const nat = isNat(slug);
  const groups = list(json.children).length ? json.children : [json];
  return groups.map(g => ({
    name: (g.name || '').replace('Group', 'Grupp'),
    rows: list(g.standings && g.standings.entries).map((e, i) => {
      const s = {};
      list(e.stats).forEach(x => { s[x.name] = x.value; });
      return { id: String(e.team.id), name: nat ? svName(e.team.displayName) : e.team.shortDisplayName || e.team.displayName, logo: logoOf(e.team),
        rank: s.rank || i + 1, p: s.gamesPlayed || 0, w: s.wins || 0, d: s.ties || 0, l: s.losses || 0,
        gf: s.pointsFor || 0, ga: s.pointsAgainst || 0, gd: s.pointDifferential || 0, pts: s.points || 0,
        zone: (e.note && e.note.color) || '', zoneText: zoneName(e.note && e.note.description) };
    }).sort((a, b) => a.rank - b.rank),
  })).filter(g => g.rows.length);
}

const POS = { G: 'Målvakt', D: 'Försvarare', M: 'Mittfältare', F: 'Anfallare' };
export const posName = p => POS[(p || '')[0]] || '';

export function parseSquad(json) {
  return list(json.athletes).map(a => {
    const st = {};
    const cats = a.statistics && a.statistics.splits ? list(a.statistics.splits.categories) : [];
    cats.forEach(c => list(c.stats).forEach(s => { st[s.name] = s.value || 0; }));
    return { id: String(a.id), name: a.displayName || a.fullName || '', no: a.jersey || '',
      pos: (a.position && a.position.abbreviation) || '', age: a.age || 0, nat: svName(a.citizenship || ''),
      cm: a.height ? Math.round(a.height * 2.54) : 0, kg: a.weight ? Math.round(a.weight * 0.4536) : 0, born: (a.dateOfBirth || '').slice(0, 10), st, has: cats.length > 0,
      out: list(a.injuries).length > 0 };
  });
}

// Matchens detaljer: händelser, statistik, startelvor, inbördes möten och form.
export function parseSummary(json, match) {
  const nat = isNat(match.slug), nm = t => (nat ? svName(t.displayName) : t.displayName) || '';
  const bySide = (arr, w) => { const id = match[w].id; return list(arr).filter(x => x.team && String(x.team.id) === id)[0]; };
  const box = w => { const o = {}; const b = bySide(json.boxscore && json.boxscore.teams, w); list(b && b.statistics).forEach(x => { const v = parseFloat(x.displayValue); if (!isNaN(v)) o[x.name] = v; }); return o; };
  const h = box('home'), a = box('away');
  const stats = [];
  const row = (label, k, f) => { if (h[k] === undefined || a[k] === undefined) return; const x = f ? f(h) : h[k], y = f ? f(a) : a[k]; if (x + y > 0) stats.push([label, x, y, f || k === 'possessionPct' ? '%' : '']); };
  const pct = (n, d) => o => (o[d] ? Math.round(100 * o[n] / o[d]) : 0);
  row('Bollinnehav', 'possessionPct'); row('Skott', 'totalShots'); row('Skott på mål', 'shotsOnTarget'); row('Blockerade skott', 'blockedShots');
  row('Hörnor', 'wonCorners'); row('Offside', 'offsides'); row('Räddningar', 'saves'); row('Passningar', 'totalPasses'); row('Lyckade passningar', 'accuratePasses', pct('accuratePasses', 'totalPasses'));
  row('Inlägg', 'totalCrosses'); row('Långbollar', 'totalLongBalls'); row('Tacklingar', 'totalTackles'); row('Brytningar', 'interceptions'); row('Rensningar', 'totalClearance');
  row('Regelbrott', 'foulsCommitted'); row('Gula kort', 'yellowCards'); row('Röda kort', 'redCards');

  const events = list(json.keyEvents).map(e => {
    const t = (e.type && e.type.type) || '';
    const kind = e.scoringPlay ? 'goal' : /red-card/.test(t) ? 'red' : /yellow-card/.test(t) ? 'yellow' : t === 'substitution' ? 'sub' : /penalty.*(miss|saved)/.test(t) ? 'miss' : '';
    const p = list(e.participants).map(x => (x.athlete && x.athlete.displayName) || '');
    return { kind, own: /own-goal/.test(t), pen: /penalty/.test(t), so: !!e.shootout, min: (e.clock && e.clock.displayValue) || '', team: e.team ? String(e.team.id) : '', who: p[0] || '', by: p[1] || '' };
  }).filter(e => e.kind);

  const line = w => { const r = bySide(json.rosters, w); return list(r && r.roster).map(x => {
    const st = {}; list(x.stats).forEach(s => { st[s.name] = s.value || 0; });
    return { name: (x.athlete && x.athlete.displayName) || '', no: x.jersey || '', pos: (x.position && x.position.abbreviation) || '', start: !!x.starter, on: !!x.subbedIn, off: !!x.subbedOut, g: st.totalGoals || 0, y: st.yellowCards || 0, r: st.redCards || 0 };
  }); };
  const lineups = { home: line('home'), away: line('away') };
  const hasXI = ['home', 'away'].some(w => lineups[w].filter(p => p.start).length >= 11);

  const series = list(json.seasonseries).filter(x => x.type === 'head-to-head')[0] || list(json.seasonseries)[0];
  const h2h = list(series && series.events).map(e => {
    const s = w => { const c = list(e.competitors).filter(x => x.homeAway === w)[0]; return c && c.team ? { id: String(c.team.id), name: nm(c.team), score: scoreOf(c.score) } : null; };
    return { id: String(e.id), at: Date.parse(e.date), comp: e.competitionName || '', home: s('home'), away: s('away') };
  }).filter(e => e.at && e.id !== match.id && e.home && e.away && e.home.score !== null).sort((x, y) => y.at - x.at).slice(0, 10);

  const last = w => { const l = bySide(json.lastFiveGames, w); return list(l && l.events).map(e => ({ at: Date.parse(e.gameDate) || 0, r: { W: 'V', D: 'O', L: 'F' }[e.gameResult] || '', score: String(e.score || '').replace('-', '–'), vs: e.opponent ? nm(e.opponent) : '' }))
    .filter(e => e.r).sort((x, y) => x.at - y.at); };
  const gi = json.gameInfo || {}, v = gi.venue || {};
  return { stats, events, lineups: hasXI ? lineups : null, h2h, last: { home: last('home'), away: last('away') }, crowd: gi.attendance || 0, venue: v.fullName || '', city: (v.address && v.address.city) || '' };
}

/* ---------- Beräknad lagstatistik ---------- */

export function teamStats(matches, id) {
  const zero = () => ({ n: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0 });
  const o = { all: zero(), home: zero(), away: zero(), clean: 0, blank: 0, over: 0, both: 0, best: null, worst: null, win: 0, unbeaten: 0, trend: [] };
  let winOn = true, unOn = true;
  matches.filter(m => m.state === 'post' && !isOff(m) && m.home.score !== null && m.away.score !== null).sort((a, b) => b.at - a.at).forEach(m => {
    const w = m.home.id === id ? 'home' : 'away', f = m[w].score, a = m[w === 'home' ? 'away' : 'home'].score;
    [o.all, o[w]].forEach(x => { x.n++; x.gf += f; x.ga += a; x[f > a ? 'w' : f < a ? 'l' : 'd']++; });
    if (!a) o.clean++; if (!f) o.blank++; if (f + a > 2) o.over++; if (f && a) o.both++;
    if (f > a && (!o.best || f - a > o.best.diff)) o.best = { m, diff: f - a };
    if (f < a && (!o.worst || a - f > o.worst.diff)) o.worst = { m, diff: a - f };
    if (f <= a) winOn = false; if (f < a) unOn = false;
    if (winOn) o.win++; if (unOn) o.unbeaten++;
    if (o.trend.length < 12) o.trend.unshift({ m, diff: f - a });
  });
  return o;
}

function tag(xml, name) {
  const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1') : '';
}
const attr = (s, n) => { const m = s && s.match(new RegExp('\\s' + n + '=["\']([^"\']+)["\']', 'i')); return m ? decode(m[1]) : ''; };
const https = u => (/^https:\/\//i.test(u) ? u : /^http:\/\//i.test(u) ? 'https://' + u.slice(7) : '');

export function parseFeed(xml, source) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return items.map(x => {
    const linkTag = (x.match(/<link\s[^>]*>/gi) || []).filter(l => !/rel=["'](?!alternate)/i.test(l))[0];
    const url = https(clean(tag(x, 'link')) || attr(linkTag, 'href'));
    const media = (x.match(/<(?:media:thumbnail|media:content|enclosure)\s[^>]*>/gi) || [])
      .filter(m => !/type=["'](audio|video)/i.test(m))[0];
    return { id: 'n' + hash(url), title: clean(tag(x, 'title')), url,
      text: clean(tag(x, 'description') || tag(x, 'summary')).slice(0, 300),
      at: Date.parse(clean(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'dc:date'))) || 0,
      img: https(attr(media, 'url')), src: source.name, sid: source.id };
  }).filter(n => n.title && n.url);
}

export function parseEspnNews(json) {
  return list(json.articles).map(a => {
    const url = https((a.links && a.links.web && a.links.web.href) || '');
    return { id: 'n' + hash(url), title: clean(a.headline), url, text: clean(a.description).slice(0, 300),
      at: Date.parse(a.published) || 0, img: https((list(a.images)[0] || {}).url || ''), src: 'ESPN', sid: 'espn' };
  }).filter(n => n.title && n.url);
}

/* ---------- Hämtning ---------- */
// get(url) ska ge svaret som text, eller kasta fel.

const j = async (get, url) => JSON.parse(await get(url));

export async function loadTeams(get, slug) {
  const teams = parseTeams(await j(get, BASE + slug + '/teams?limit=200'), slug);
  return teams.sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

// Lagets egen sida ger klubbfärger och hemmaliga, även när laget valdes via en cup eller sökning.
export async function loadTeam(get, team) {
  const t = (await j(get, BASE + team.slug + '/teams/' + team.id)).team;
  if (!t || !t.id) return team;
  const slug = (t.defaultLeague && t.defaultLeague.slug) || team.slug;
  const x = mkTeam(t, isFriendly(slug) ? team.slug : slug);
  return Object.assign({}, team, x, { logo: x.logo || team.logo, words: team.words });
}

export async function searchTeams(get, q) {
  const run = async s => {
    const r = await j(get, 'https://site.web.api.espn.com/apis/search/v2?type=team&limit=30&query=' + encodeURIComponent(s));
    return [].concat.apply([], list(r.results).filter(g => g.type === 'team').map(g => list(g.contents))).map(c => {
      const id = (/^s:600~t:(\d+)$/.exec(c.uid || '') || [])[1];
      if (!id || !c.defaultLeagueSlug) return null;
      const t = mkTeam({ id, displayName: c.displayName, logo: (c.image && c.image.default) || '' }, c.defaultLeagueSlug);
      t.sub = leagueName(c.defaultLeagueSlug, c.subtitle);
      return t;
    }).filter(Boolean);
  };
  const en = enQuery(q);
  const r = await Promise.all([q].concat(en && en.toLowerCase() !== q.toLowerCase() ? en : []).map(x => run(x).then(v => ({ v }), e => ({ e }))));
  if (r.every(x => x.e)) throw r[0].e;
  const seen = {};
  return [].concat.apply([], r.reverse().map(x => x.v || [])).filter(t => !seen[t.id] && (seen[t.id] = 1));
}

export const loadSummary = async (get, m) => parseSummary(await j(get, BASE + m.slug + '/summary?event=' + m.id), m);

export async function loadMatches(get, team) {
  const u = BASE + 'all/teams/' + team.id + '/schedule';
  const r = await Promise.all([u, u + '?fixture=true'].map(x => j(get, x).then(v => ({ v }), e => ({ e }))));
  if (r[0].e && r[1].e) throw r[0].e;
  const by = {};
  r.forEach(x => x.v && list(x.v.events).forEach(ev => {
    const m = parseMatch(ev, team.slug);
    if (m && m.at) { delete m.events; by[m.id] = m; }
  }));
  // Mellan säsonger är schemat nästan tomt. Fyll då på med förra säsongen.
  const played = () => Object.keys(by).filter(k => by[k].state === 'post').length;
  const year = new Date().getFullYear();
  for (let y = year; y >= year - 1 && played() < 5; y--) {
    try {
      list((await j(get, u + '?season=' + y)).events).forEach(ev => {
        const m = parseMatch(ev, team.slug);
        if (m && m.at && !by[m.id]) { delete m.events; m.old = 1; by[m.id] = m; }
      });
    } catch (e) { /* visa det som finns */ }
  }
  return Object.keys(by).map(k => by[k]).sort((a, b) => a.at - b.at);
}

// ESPN:s matchdag följer amerikansk östkusttid.
export async function loadLive(get, match) {
  const d = new Date(match.at - 5 * 3600e3);
  const day = '' + d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate());
  const r = await j(get, BASE + match.slug + '/scoreboard?limit=200&dates=' + day);
  const ev = list(r.events).filter(e => String(e.id) === match.id)[0];
  const m = ev && parseMatch(ev, match.slug);
  if (!m) return null;
  m.league = match.league || m.league;
  m.home.logo = m.home.logo || match.home.logo;
  m.away.logo = m.away.logo || match.away.logo;
  return m;
}

export async function loadTable(get, slug) {
  const url = STANDINGS + slug + '/standings', now = parseTable(await j(get, url), slug);
  const started = t => t.some(g => g.rows.some(r => r.p > 0));
  if (!now.length || started(now)) return now;
  // Ny säsong som inte har börjat: visa förra säsongens tabell.
  const year = new Date().getFullYear();
  for (let y = year; y >= year - 1; y--) {
    try {
      const t = parseTable(await j(get, url + '?season=' + y), slug);
      if (started(t)) return t.map(g => Object.assign(g, { old: y }));
    } catch (e) { /* visa den nya, tomma tabellen */ }
  }
  return now;
}
export const loadSquad = async (get, team) => parseSquad(await j(get, BASE + team.slug + '/teams/' + team.id + '/roster'));

export async function loadNews(get, team, cfg) {
  const words = aliases(team).concat(team.words || []);
  const block = cfg.block || [];
  const src = BUILTIN_SOURCES.concat(cfg.feeds || []).filter(s => (cfg.off || []).indexOf(s.id) < 0 && (!s.only || team.slug.indexOf(s.only) === 0));
  const failed = [];
  const all = await Promise.all(src.map(async s => {
    try {
      if (s.id === 'espn') return parseEspnNews(await j(get, BASE + team.slug + '/news?limit=20&team=' + team.id));
      const pre = cfg.prefetched && s.id in cfg.prefetched;
      const n = pre ? cfg.prefetched[s.id] : parseFeed(await get(s.url), s);
      return s.all ? n : n.filter(x => mentions(team.nat ? x.title : x.title + ' ' + x.text, words) && (!team.women || /dam|women|wsl|kvinn/i.test(x.title + ' ' + x.text)));
    } catch (e) { failed.push(s.name); return []; }
  }));
  const minAt = Date.now() - 60 * 864e5;
  const items = mergeNews([], [].concat.apply([], all)).filter(n => n.at > minAt && !(block.length && mentions(n.title, block)));
  return { items, failed, none: src.length > 0 && failed.length === src.length };
}

export function mergeNews(old, fresh) {
  const by = {};
  old.concat(fresh).forEach(n => { by[n.id] = n; });
  return Object.keys(by).map(k => by[k]).sort((a, b) => b.at - a.at).slice(0, 150);
}

export function makeCalendar(list, lead, now) {
  const t = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const e = s => String(s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mitt Lag//SV', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  list.forEach(({ m, where }) => {
    const name = m.home.name + ' – ' + m.away.name;
    out.push('BEGIN:VEVENT', 'UID:' + m.id + '@mittlag', 'DTSTAMP:' + t(now), 'DTSTART:' + t(m.at), 'DTEND:' + t(m.at + 2 * 3600e3), 'SUMMARY:' + e(name), 'LOCATION:' + e(m.venue), 'DESCRIPTION:' + e([m.league, where].filter(Boolean).join(' · ')));
    if (lead) out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(name), 'TRIGGER:-PT' + lead + 'M', 'END:VALARM');
    out.push('END:VEVENT');
  });
  return out.concat('END:VCALENDAR', '').join('\r\n');
}

/* ---------- Matchlogik ---------- */

export const LIVE_WINDOW = 3.5 * 3600e3;
export const isOff = m => /POSTPONED|CANCEL|ABANDON|SUSPEND/.test(m.status);
export const mayBeLive = (m, now) => !isOff(m) && (m.state === 'in' || (m.state === 'pre' && m.at - 5 * 60e3 < now && now < m.at + LIVE_WINDOW));

const snap = m => ({ s: m.state, h: m.home.score || 0, a: m.away.score || 0, t: m.at, x: isOff(m) ? 1 : 0, ts: m.timeSet ? 1 : 0, ht: /HALFTIME/.test(m.status) ? 1 : 0,
  r: (m.events || []).filter(e => e.kind === 'red').length });

// Jämför mot förra kontrollen och ger de notiser som ska visas.
export function diffMatch(prev, m, notify, now) {
  const n = snap(m);
  const vs = m.home.name + ' – ' + m.away.name;
  const res = m.home.name + ' ' + n.h + '–' + n.a + ' ' + m.away.name;
  const out = [];
  const add = (k, title, body) => out.push({ id: hash(m.id + k), title, body });
  if (prev) {
    if (n.s === 'post' && prev.s !== 'post') {
      if (notify.final && !n.x && now - m.at < 24 * 3600e3) add('final', 'Slut: ' + res, m.league);
    } else if (n.s === 'in') {
      if (prev.s === 'in' && (n.h < prev.h || n.a < prev.a)) {
        if (notify.goal) add('var' + n.h + n.a, 'Bortdömt: ' + res, 'Ställningen har ändrats');
      } else if (notify.goal && (n.h > prev.h || n.a > prev.a)) {
        const g = (m.events || []).filter(e => e.kind === 'goal').pop();
        add('goal' + n.h + '-' + n.a, 'Mål! ' + res, g && g.who ? g.who + ' ' + g.min : m.clock);
      } else if (prev.s === 'pre' && notify.start) add('start', 'Avspark: ' + vs, m.league);
      if (notify.half && n.ht && !prev.ht) add('half', 'Halvtid: ' + res, m.league);
      if (notify.red && m.events && n.r > prev.r) {
        const r = m.events.filter(e => e.kind === 'red').pop();
        add('red' + n.r, 'Rött kort', (r.who ? r.who + ' ' + r.min + ' · ' : '') + res);
      }
    }
    if (notify.change && n.s === 'pre' && m.at > now) {
      if (n.x && !prev.x) add('off', 'Matchen är framflyttad', vs);
      else if (!n.x && n.ts && (Math.abs(n.t - prev.t) > 60e3 || !prev.ts)) add('move' + n.t, prev.ts ? 'Ny matchtid' : 'Matchtid klar', vs + ', ' + fmtDay(n.t) + ' ' + fmtTime(n.t));
    }
  }
  if (!m.events && prev) n.r = prev.r;
  if (prev && prev.lu) n.lu = 1;
  return { snap: n, out };
}

// En bakgrundskontroll. state muteras inte; ny state returneras.
export async function check(get, cfg, state, now) {
  const next = { teams: {}, at: now };
  const notes = [];
  for (const team of cfg.teams) {
    const old = (state.teams || {})[team.id] || {};
    const cur = { matches: {}, seen: old.seen || null, news: old.news || [], list: old.list || [], listAt: old.listAt || 0 };
    // Schemat är stort, så det hämtas högst var tredje timme.
    if (now - cur.listAt > 3 * 3600e3 || !cur.list.length) {
      try {
        const l = await loadMatches(get, team);
        cur.list = l.filter(m => Math.abs(m.at - now) < 45 * 864e5).slice(0, 40);
        cur.listAt = now;
      } catch (e) { /* behåll det gamla schemat */ }
    }
    const prevSnaps = old.matches || {};
    for (let i = 0; i < cur.list.length; i++) {
      let m = cur.list[i];
      const p = prevSnaps[m.id];
      if (mayBeLive(m, now)) {
        try { m = (await loadLive(get, m)) || m; } catch (e) { /* försök igen nästa gång */ }
        cur.list[i] = Object.assign({}, m, { events: undefined });
      }
      const d = diffMatch(p, m, cfg.notify, now);
      if (p && !p.lu && cfg.notify.lineup && m.state === 'pre' && !isOff(m) && m.at > now && m.at - now < 75 * 60e3) {
        try {
          const xi = ((await loadSummary(get, m)).lineups || {})[m.home.id === team.id ? 'home' : 'away'];
          if (xi && xi.filter(x => x.start).length >= 11) {
            d.snap.lu = 1;
            notes.push({ id: hash(m.id + 'xi'), title: 'Startelvan är klar: ' + team.short, body: xi.filter(x => x.start).map(x => x.name.split(' ').pop()).join(', ') });
          }
        } catch (e) { /* kommer vid nästa kontroll */ }
      }
      cur.matches[m.id] = d.snap;
      d.out.forEach(x => notes.push(x));
    }
    try {
      const r = await loadNews(get, team, cfg);
      if (!r.none) {
        const seen = cur.seen;
        const fresh = seen ? r.items.filter(n => seen.indexOf(n.id) < 0 && now - n.at < 2 * 864e5) : [];
        if (cfg.notify.news && fresh.length) {
          const many = fresh.length > 3;
          (many ? [fresh[0]] : fresh).forEach(n => notes.push({ id: hash(n.id), title: team.short,
            body: n.title + (many ? ' (och ' + (fresh.length - 1) + ' nyheter till)' : '') }));
        }
        cur.seen = r.items.map(n => n.id).concat(seen || []).filter((v, i, a) => a.indexOf(v) === i).slice(0, 400);
        cur.news = mergeNews(cur.news, r.items).slice(0, 40);
      }
    } catch (e) { /* nyheter får misslyckas utan att stoppa resultaten */ }
    next.teams[team.id] = cur;
  }
  // Två följda lag i samma match ska inte ge dubbla notiser.
  const ids = {};
  return { state: next, notes: cfg.notify.on ? notes.filter(n => !ids[n.id] && (ids[n.id] = 1)) : [] };
}
