// Påhittad testdata med samma struktur som källornas svar.
export const T0 = Date.parse('2026-12-25T16:30:00Z');
const H = 3600e3, DAY = 24 * H;
const TEAMS = { MFF: ['2720', 'Malmö FF', '7ab8e6', '1f4e8c'], AIK: ['994', 'AIK', 'c9ad00', '003155'], HIF: ['2495', 'Hammarby IF', '1b7a43', 'ffffff'], ELF: ['529', 'IF Elfsborg', 'f4d000', '111111'], GBG: ['2556', 'IFK Göteborg', '1d5fc4', 'ffffff'], DIF: ['2339', 'Djurgården', '4aa3df', '0b2a5b'], BKH: ['7834', 'BK Häcken', 'f2c500', '111111'] };
const tm = k => ({ id: TEAMS[k][0], displayName: TEAMS[k][1], shortDisplayName: TEAMS[k][1], abbreviation: k, color: TEAMS[k][2], alternateColor: TEAMS[k][3], logos: [{ href: `https://a.espncdn.com/i/teamlogos/soccer/500/${TEAMS[k][0]}.png`, rel: ['full', 'default'] }] });
function match(id, at, h, a, hs, as, state = 'pre', name) {
  const c = (k, w, s) => ({ homeAway: w, team: tm(k), score: state === 'pre' ? undefined : { value: s, displayValue: String(s) } });
  const n = name || { pre: 'STATUS_SCHEDULED', in: 'STATUS_FIRST_HALF', post: 'STATUS_FULL_TIME' }[state];
  return { id, date: new Date(at).toISOString(), timeValid: true, league: { slug: 'swe.1', shortName: 'Allsvenskan' }, competitions: [{ venue: { fullName: 'Eleda Stadion' }, competitors: [c(h, 'home', hs), c(a, 'away', as)], status: { displayClock: state === 'in' ? "34'" : '', type: { name: n, state, completed: state === 'post' } } }] };
}
const cup = m => ({ ...m, league: { slug: 'uefa.europa', shortName: 'Europa League' } });
function summary(id, main, t, w) {
  const st = (a) => Object.entries({ possessionPct: a, totalShots: a / 4 | 0, shotsOnTarget: a / 9 | 0, wonCorners: a / 10 | 0, accuratePasses: a * 7, totalPasses: a * 9, foulsCommitted: 60 - a, yellowCards: 2, redCards: 0 }).map(([name, v]) => ({ name, displayValue: String(v) }));
  const pl = (n, i, start) => ({ starter: start, jersey: String(i + 1), athlete: { displayName: n + ' ' + 'Alm Berg Dahl Ek Frid Gran Holm Isak Juhl Kvist Lund Moe Norr'.split(' ')[i] }, position: { abbreviation: 'M' }, subbedIn: i === 11, subbedOut: i === 8, stats: [{ name: 'totalGoals', value: i === 9 ? 1 : 0 }, { name: 'yellowCards', value: i === 4 ? 1 : 0 }] });
  const pre = main.competitions[0].status.type.state === 'pre' && id === '100';
  const T2 = { id: '2720', displayName: 'Malmö FF' }, A = { id: '994', displayName: 'AIK' };
  const old = (n, d, h, a) => ({ id: 'h' + n, date: new Date(t - d * DAY).toISOString(), competitors: [{ homeAway: 'home', team: n % 2 ? T2 : A, score: String(h) }, { homeAway: 'away', team: n % 2 ? A : T2, score: String(a) }] });
  const f = r => r.split('').map((x, i) => ({ gameResult: x, gameDate: new Date(t - (6 - i) * 7 * DAY).toISOString(), score: '1-0', opponent: { displayName: 'X' } }));
  return { boxscore: { teams: [{ team: T2, statistics: pre ? [] : st(56.4) }, { team: A, statistics: pre ? [] : st(43.6) }] }, gameInfo: { venue: { fullName: 'Eleda Stadion', address: { city: 'Malmö' } }, attendance: pre ? 0 : 20415 },
    rosters: [[T2, 'Bo'], [A, 'Per']].map(([team, n]) => ({ team, roster: pre && !w.xi ? undefined : Array.from({ length: 13 }, (_, i) => pl(n, i, i < 11)) })),
    keyEvents: pre ? [] : [{ type: { type: 'kickoff' } }, { type: { type: 'goal' }, scoringPlay: true, clock: { displayValue: "31'" }, team: T2, participants: [{ athlete: { displayName: 'Bo Ek' } }, { athlete: { displayName: 'Nils Holm' } }] }, { type: { type: 'yellow-card' }, clock: { displayValue: "33'" }, team: A, participants: [{ athlete: { displayName: 'Per Frid' } }] }, { type: { type: 'substitution' }, clock: { displayValue: "34'" }, team: A, participants: [{ athlete: { displayName: 'Per Moe' } }, { athlete: { displayName: 'Per Juhl' } }] }],
    seasonseries: [{ type: 'head-to-head', events: [old(1, 200, 2, 0), old(2, 400, 1, 1), old(3, 600, 0, 1), old(4, 800, 1, 3)] }], lastFiveGames: [{ team: T2, events: f('WWLDW') }, { team: A, events: f('LDWWL') }] };
}
export function fake(t = T0) {
  const w = { live: null, extra: '', moved: 0, down: false, match };
  w.get = async url => {
    if (w.down) throw new Error('nere');
    const J = o => JSON.stringify(o);
    const l = w.live || { state: 'pre', h: 0, a: 0 };
    const main = match('100', t + 2 * H, 'MFF', 'AIK', l.h, l.a, l.state, l.name);
    if (/fixture=true/.test(url)) return J({ events: [main, match('101', t + 9 * DAY + w.moved, 'HIF', 'MFF'), match('102', t + 16 * DAY, 'MFF', 'ELF'), match('103', t + 40 * DAY, 'GBG', 'MFF')] });
    if (/\/schedule$/.test(url)) return J({ events: [match('90', t - 7 * DAY, 'BKH', 'MFF', 0, 2, 'post'), match('91', t - 14 * DAY, 'MFF', 'DIF', 1, 1, 'post'), match('92', t - 21 * DAY, 'GBG', 'MFF', 3, 1, 'post'), match('93', t - 28 * DAY, 'MFF', 'HIF', 2, 0, 'post'), match('94', t - 35 * DAY, 'ELF', 'MFF', 0, 1, 'post'), cup(match('95', t - 38 * DAY, 'MFF', 'AIK', 4, 1, 'post')), cup(match('96', t - 44 * DAY, 'DIF', 'MFF', 2, 2, 'post'))] });
    if (/\/summary/.test(url)) return J(summary(/event=(\w+)/.exec(url)[1], main, t, w));
    if (/search\/v2/.test(url)) { const q = decodeURIComponent(url.split('query=')[1]).toLowerCase(); const all = [['466', 'Sweden', 'fifa.world', 'FIFA World Cup'], ['2720', 'Malmö FF', 'swe.1', 'Swedish Allsvenskan'], ['359', 'Arsenal', 'eng.1', 'English Premier League']];
      return J({ results: [{ type: 'team', contents: all.filter(x => x[1].toLowerCase().includes(q)).map(x => ({ uid: 's:600~t:' + x[0], displayName: x[1], subtitle: x[3], defaultLeagueSlug: x[2], image: { default: '' } })) }] }); }
    if (/\/teams\/\d+$/.test(url)) { const id = url.split('/').pop(); const k = Object.keys(TEAMS).find(x => TEAMS[x][0] === id); return J({ team: k ? { ...tm(k), defaultLeague: { slug: 'swe.1' } } : { id, displayName: 'Sweden', abbreviation: 'SWE', color: '1c4f9c', defaultLeague: { slug: 'uefa.nations' } } }); }
    if (/scoreboard/.test(url)) {
      const d = [], add = (text, who, f) => d.push({ type: { text }, clock: { displayValue: "31'" }, team: { id: '2720' }, scoringPlay: false, redCard: false, yellowCard: false, athletesInvolved: [{ displayName: who }], ...f });
      if (l.goal) add('Goal', l.goal, { scoringPlay: true }); if (l.red) add('Red Card', l.red, { redCard: true, team: { id: '994' } });
      const m = main; m.competitions[0].details = d; m.competitions[0].competitors.forEach((c, i) => { c.score = String(i ? l.a : l.h); });
      const old = match('90', t - 7 * DAY, 'BKH', 'MFF', 0, 2, 'post');
      old.competitions[0].details = [{ clock: { displayValue: "12'" }, team: { id: '7834' }, yellowCard: true }, { clock: { displayValue: "31'" }, team: { id: '2720' }, scoringPlay: true, athletesInvolved: [{ displayName: 'Bo Ek' }] }, { clock: { displayValue: "78'" }, team: { id: '2720' }, scoringPlay: true, penaltyKick: true, athletesInvolved: [{ displayName: 'Nils Holm' }] }];
      return J({ events: [m, old] });
    }
    if (/\/standings/.test(url)) return J({ children: [{ name: 'Allsvenskan', standings: { entries: ['HIF', 'MFF', 'AIK', 'DIF', 'ELF', 'GBG', 'BKH'].map((k, i) => ({ team: tm(k), note: i < 1 ? { color: '#2a66d9', description: 'Champions League-kval' } : i > 5 ? { color: '#d13b30', description: 'Nedflyttning' } : undefined, stats: Object.entries({ rank: i + 1, gamesPlayed: 29, wins: 19 - i, ties: 4, losses: 6 + i, pointsFor: 63 - 4 * i, pointsAgainst: 24 + 3 * i, pointDifferential: 39 - 7 * i, points: 61 - 3 * i }).map(([name, value]) => ({ name, value })) })) } }] });
    if (/\/roster/.test(url)) return J({ athletes: [['Olle Berg', 'G', '1', 0], ['Karl Lund', 'D', '4', 2], ['Nils Holm', 'M', '8', 5], ['Bo Ek', 'F', '9', 9]].map(([n, p, no, g], i) => ({ id: i, displayName: n, jersey: no, age: 21 + i, height: 72 + i, weight: 170, dateOfBirth: '2003-05-0' + (i + 1) + 'T08:00Z', injuries: i === 1 ? [{}] : [], citizenship: 'Sverige', position: { abbreviation: p }, statistics: { splits: { categories: [{ name: 'offensive', stats: Object.entries({ totalGoals: g, goalAssists: 4 - i, totalShots: g * 5, shotsOnTarget: g * 2, appearances: 28 - i, subIns: i, yellowCards: i, redCards: 0, foulsCommitted: 9, saves: i ? 0 : 71 }).map(([name, value]) => ({ name, value })) }] } } })) });
    if (/\/news/.test(url)) return J({ articles: [{ headline: 'Malmö midfielder linked with summer move', description: '', published: new Date(t - 5 * H).toISOString(), links: { web: { href: 'https://www.espn.com/a/1' } }, images: [] }] });
    if (/fotbolldirekt/.test(url)) return `<rss>${[['Malmö FF förlänger med mittfältaren', 1], ['Uppgifter: Malmös anfallare lockar italiensk klubb', 7], ['Så startar MFF mot AIK', 20], ['GAIS värvar från Norge', 3], ...(w.extra ? [[w.extra, -4]] : [])].map(([x, h]) => `<item><title>${x}</title><link>https://fotbolldirekt.se/${encodeURIComponent(x)}</link><pubDate>${new Date(t - h * H).toUTCString()}</pubDate><category><![CDATA[Nyheter]]></category><description><![CDATA[<p>Text.</p>]]></description></item>`).join('')}</rss>`;
    if (/fotbolltransfers|skysports/.test(url)) return '<rss></rss>';
    if (/\/teams\?/.test(url)) return J({ sports: [{ leagues: [{ teams: /swe\.1/.test(url) ? Object.keys(TEAMS).map(k => ({ team: tm(k) })) : [] }] }] });
    throw new Error('okänd: ' + url);
  };
  return w;
}
export const api = fake().get;
