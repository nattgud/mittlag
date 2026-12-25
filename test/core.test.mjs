import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
import { fake, api, T0 } from './fake.mjs';

const team = { id: '2720', name: 'Malmö FF', short: 'Malmö FF', slug: 'swe.1' };
const cfg = { teams: [team], notify: { ...C.DEFAULT_NOTIFY, on: true, half: true }, off: [], feeds: [], block: [] };

test('namn hittas som helord, även i genitiv', () => {
  const w = C.aliases(team);
  assert.ok(C.mentions('Malmös nya anfallare', w)); assert.ok(C.mentions('MFF klart för final', w));
  assert.ok(!C.mentions('Smalmöjlighet', w)); assert.ok(C.mentions('AIK:s tränare', ['AIK'])); assert.ok(!C.mentions('Haiki', ['AIK']));
  assert.ok(C.mentions('Djurgårdens back', ['Djurgården']));
});
test('RSS och Atom tolkas', () => {
  const [a] = C.parseFeed('<rss><item><title><![CDATA[A &amp; B]]></title><link>http://x.se/1</link><pubDate>Fri, 25 Dec 2026 10:00:00 +0000</pubDate><description>&lt;p&gt;Hej&lt;/p&gt;</description><media:thumbnail url="https://x.se/a.jpg"/></item></rss>', { id: 'x', name: 'X' });
  assert.deepEqual([a.title, a.url, a.text, a.img], ['A & B', 'https://x.se/1', 'Hej', 'https://x.se/a.jpg']); assert.ok(a.at);
  const [b] = C.parseFeed('<feed><entry><title>T</title><link rel="alternate" href="https://x.se/2"/><updated>2026-12-25T10:00:00Z</updated></entry></feed>', { id: 'x', name: 'X' });
  assert.equal(b.url, 'https://x.se/2');
  assert.equal(C.parseFeed('<item><title>x</title><link>javascript:alert(1)</link></item>', { id: 'x', name: 'x' }).length, 0);
});
test('spelschema, tabell och trupp', async () => {
  const m = await C.loadMatches(api, team);
  assert.equal(m.length, 11); assert.ok(m.every((x, i) => !i || m[i - 1].at <= x.at));
  assert.equal(m[0].slug, 'uefa.europa');
  const t = await C.loadTable(api, 'swe.1'); assert.equal(t[0].rows[0].pts, 61);
  assert.equal((await C.loadSquad(api, team)).find(p => p.name === 'Bo Ek').st.totalGoals, 9);
});
test('bakgrundskontroll: tyst först, sedan mål, rött kort, slut och nyhet, utan dubbletter', async () => {
  const w = fake(); const get = w.get; const real = Date.now; let now = T0; Date.now = () => now;
  try {
    let r = await C.check(get, cfg, {}, now); assert.deepEqual(r.notes, []);
    const step = async dt => { now += dt; r = await C.check(get, cfg, JSON.parse(JSON.stringify(r.state)), now); return r.notes.map(n => n.title); };
    now += 65 * 60e3; assert.deepEqual(await step(0), []); w.xi = 1; assert.deepEqual(await step(60e3), ['Startelvan är klar: Malmö FF']); assert.match(r.notes[0].body, /^Alm, Berg/); assert.deepEqual(await step(60e3), []); now -= 67 * 60e3;
    w.live = { state: 'in', name: 'STATUS_FIRST_HALF', h: 0, a: 0 }; assert.deepEqual(await step(2 * 3600e3), ['Avspark: Malmö FF – AIK']);
    w.live = { ...w.live, h: 1, goal: 'Bo Ek' }; assert.deepEqual(await step(15 * 60e3), ['Mål! Malmö FF 1–0 AIK']); assert.equal(r.notes[0].body, "Bo Ek 31'");
    assert.deepEqual(await step(60e3), []);
    w.live = { ...w.live, red: 'Per Al' }; assert.deepEqual(await step(60e3), ['Rött kort']);
    w.live = { ...w.live, h: 0, goal: '' }; assert.deepEqual(await step(60e3), ['Bortdömt: Malmö FF 0–0 AIK']);
    w.live = { ...w.live, name: 'STATUS_HALFTIME' }; assert.deepEqual(await step(60e3), ['Halvtid: Malmö FF 0–0 AIK']); assert.deepEqual(await step(60e3), []);
    w.live = { state: 'post', name: 'STATUS_FULL_TIME', h: 2, a: 1 }; assert.deepEqual(await step(40 * 60e3), ['Slut: Malmö FF 2–1 AIK']);
    assert.deepEqual(await step(60e3), []);
    w.extra = 'MFF värvar ny back'; assert.deepEqual(await step(60e3), ['Malmö FF']); assert.match(r.notes[0].body, /värvar/);
    assert.deepEqual(await step(60e3), []);
    w.moved = 3600e3; const t = await step(4 * 3600e3); assert.deepEqual(t, ['Ny matchtid']);
    w.down = true; assert.deepEqual(await step(4 * 3600e3), []); w.down = false; assert.deepEqual(await step(60e3), []);
  } finally { Date.now = real; }
});
test('avstängda notiser ger inget', () => {
  const m = C.parseMatch(fake().match('x', T0, 'MFF', 'AIK', 2, 0, 'post'), 'swe.1');
  assert.equal(C.diffMatch({ s: 'in', h: 0, a: 0, t: T0, r: 0 }, m, { ...C.DEFAULT_NOTIFY, final: false }, T0).out.length, 0);
});
test('landslag och sökning på svenska', async () => {
  const r = await C.searchTeams(api, 'sverige'); assert.deepEqual([r[0].name, r[0].id, r[0].nat], ['Sverige', '466', true]);
  const t = await C.loadTeam(api, r[0]); assert.deepEqual([t.slug, t.color], ['uefa.nations', '1c4f9c']);
  const w = C.aliases(t); assert.ok(C.mentions('Sveriges nya kapten', w)); assert.ok(C.mentions('Sweden name squad', w));
  assert.equal((await C.searchTeams(api, 'arsen'))[0].slug, 'eng.1');
});
test('matchdetaljer', async () => {
  const m = (await C.loadMatches(api, team)).find(x => x.id === '90'); m.home.id = '994';
  const x = await C.loadSummary(api, m);
  assert.deepEqual(x.stats[0], ['Bollinnehav', 43.6, 56.4, '%']); assert.equal(x.lineups.home.length, 13); assert.equal(x.h2h.length, 4); assert.deepEqual(x.last.away.map(f => f.r).join(''), 'VVFOV');
  assert.deepEqual(x.events.map(e => e.kind), ['goal', 'yellow', 'sub']); assert.equal(x.events[0].by, 'Nils Holm');
});
test('lagstatistik', async () => {
  const s = C.teamStats(await C.loadMatches(api, team), '2720');
  assert.deepEqual([s.all.n, s.all.w, s.all.d, s.all.l, s.all.gf, s.all.ga], [7, 4, 2, 1, 13, 7]); assert.equal(s.home.n + s.away.n, 7);
  assert.equal(s.unbeaten, 2); assert.equal(s.win, 1); assert.equal(s.best.diff, 3); assert.equal(s.clean, 3);
});
test('ligalistan har inga dubbletter och landslag känns igen', async () => {
  const { GROUPS, isNat, isWomen } = await import('../src/leagues.js');
  const l = GROUPS.flatMap(g => g[1].map(x => x[0])); assert.equal(new Set(l).size, l.length); console.log('tävlingar:', l.length);
  GROUPS.forEach(g => g[1].forEach(x => { assert.equal(isNat(x[0]), g[0].startsWith('Landslag'), x[0]); assert.equal(isWomen(x[0]), /dam$|^Damer/.test(g[0]), x[0]); }));
});
test('var matchen visas', async () => {
  const { build } = await import('esbuild');
  await build({ entryPoints: ['src/tv.js'], bundle: true, format: 'esm', outfile: '/tmp/tv-test.mjs', logLevel: 'error' });
  const { whereToWatch: w, useRights, valid } = await import('/tmp/tv-test.mjs?' + Date.now());
  const m = (slug, day, h = '1', a = '2') => ({ slug, at: Date.parse(day), home: { id: h }, away: { id: a } });
  assert.equal(w(m('uefa.w.nations', '2027-04-01', '2764')).free, 'all'); assert.equal(w(m('uefa.w.nations', '2027-04-01')).free, '');
  assert.deepEqual([w(m('swe.1', '2027-04-05')).free, w(m('eng.1', '2026-12-27')).free], ['some', 'none']);
  assert.equal(w(m('uefa.champions', '2027-02-10')).on[0].name, 'Viaplay'); assert.equal(w(m('uefa.champions', '2027-10-10')).on[0].name, 'Disney+');
  assert.equal(w(m('eng.1', '2030-01-01')).free, ''); assert.equal(w(m('ned.1', '2027-01-01')).on[0].name, 'FIFA+ hos DAZN');
  assert.ok(!valid({ checked: '2027-01-01', services: { x: ['X', 'javascript:1'] }, rules: [], fallback: { on: [] } })); assert.ok(!useRights({ checked: '2020-01-01' }));
});
test('landskällor hämtas bara för rätt land', async () => {
  const urls = []; const g = async u => { urls.push(u); return u.includes('/news') ? '{}' : '<rss></rss>'; };
  await C.loadNews(g, { id: '1', name: 'Juventus', slug: 'ita.1' }, {}); assert.ok(urls.some(u => u.includes('italia'))); assert.ok(!urls.some(u => u.includes('espana')));
});
test('kalenderfil', () => {
  const m = C.parseMatch(fake().match('77', T0, 'MFF', 'AIK'), 'swe.1'); const s = C.makeCalendar([{ m, where: 'TV4 Play; gratis' }], 60, T0);
  assert.match(s, /DTSTART:20261225T163000Z\r\n/); assert.match(s, /TRIGGER:-PT60M/); assert.match(s, /TV4 Play\\; gratis/); assert.ok(!/undefined/.test(s));
});
test('färdighämtade nyheter filtreras på laget', async () => {
  const n = x => ({ id: x, title: x, url: 'https://x.se/' + x, text: '', at: Date.now(), src: 'FD', sid: 'fd' });
  const r = await C.loadNews(async () => { throw new Error(); }, team, { off: ['espn', 'sky', 'ft'], prefetched: { fd: [n('MFF vinner'), n('GAIS vinner')] } });
  assert.deepEqual(r.items.map(x => x.title), ['MFF vinner']);
});
test('förra säsongen visas när den nya inte har börjat', async () => {
  const w = fake(Date.now()), old = Date.now() - 30 * 864e5;
  const g = async u => {
    if (/season=/.test(u) && /schedule/.test(u)) return JSON.stringify({ events: [1, 2, 3, 4, 5, 6].map(i => w.match('g' + i, old - i * 6048e5, 'MFF', 'AIK', 2, 1, 'post')) });
    if (/schedule/.test(u)) return '{}';
    const s = JSON.parse(await w.get(u)); if (!/season=/.test(u)) s.children[0].standings.entries.forEach(e => e.stats.forEach(x => { if (x.name === 'gamesPlayed') x.value = 0; })); return JSON.stringify(s);
  };
  const m = await C.loadMatches(g, team); assert.equal(m.length, 6); assert.ok(m.every(x => x.old));
  const t = await C.loadTable(g, 'swe.1'); assert.equal(t[0].old, new Date().getFullYear()); assert.equal(t[0].rows[0].p, 29);
});
