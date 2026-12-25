import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nameWords, okHeadline } from '../src/filter.js';
import { clear, parseFeed } from '../feeds.mjs';
import { aliases, mentions } from '../src/names.js';
import { teamNews } from '../src/lagnytt.js';
import * as C from '../src/core.js';
import { api, fake, T0 } from './fake.mjs';

const STOP = ['Spelare misstänkt för misshandel efter matchen', 'Anfallaren gripen av polis före derbyt', 'Mittfältaren häktad för våldtäkt', 'Målvakten åtalas för rattfylleri', 'Knivattack utanför arenan före matchen', 'Huliganbråk stoppade derbyt', 'Player arrested after nightclub incident before match',
  'Striker charged with sexual assault ahead of season', 'Former captain dies aged 45', 'Tränaren död efter olycka', 'Bästa speltipsen inför derbyt', 'Best bets for the Premier League season', 'Oddset: så blir matchen', 'Mittfältaren avstängd för doping', 'Racism mot spelare i cupmatchen', 'Racist abuse aimed at winger after defeat',
  'Anfallaren: "Det här är skit"', 'Spelaren avslöjar spelmissbruk efter säsongen', 'Coach furious after defeat', 'Fans drunk at the stadium after win', 'K.n.i.v på matchen i helgen', 'Mål! Läs mer på www.exempel.se om matchen', 'Fuck off: tränaren efter matchen', 'F*ck off says coach after the match', 'Självmordsförsök av tidigare landslagsspelare',
  'Sexskandal skakar ligan före premiären', 'Goalkeeper diagnosed with cancer before season', 'Bengaler stoppade matchen i Göteborg', 'Terrordåd nära arenan före matchen', 'Matchen flyttas på grund av kriget', 'Spelaren tog kokain före matchen', 'Player sues club over contract', 'Så blir vädret i helgen', 'Kändisparet har gjort slut', '🔥 Matchen du inte får missa'];
const OK = ['Klart: Häcken förlänger med Väisänen', 'Uppgifter: Jagas av AIK - så hög är prislappen', 'Malmö FF värvar ny målvakt', 'Real Madrid win 3-0 at Deportivo', 'Arsenal sign midfielder on long contract', 'Sverige klara för VM – trots förlust', 'IFK Göteborg vann derbyt med 2–0', 'Serie A clean sheets: Who leads the race at the Winter break?'];
const NAMES = nameWords(['Malmö FF', 'BK Häcken', 'Halmstads BK', 'IFK Göteborg', 'AIK', 'Sverige', 'Real Madrid', 'Deportivo La Coruña', 'Arsenal', 'Otso Väisänen', 'Manchester United']);
const MANY = readFileSync(new URL('./olampligt.txt', import.meta.url), 'utf8').trim().split('\n');
test('alla rubriker i olampligt.txt stoppas', () => { assert.ok(MANY.length > 170); assert.deepEqual(MANY.filter(t => okHeadline(t, '', NAMES)), []); });
test('okända ord och okända namn stoppas', () => ['Malmö FF värvar blurpig målvakt', 'Malmö FF värvar Xyzabc till säsongen', 'Malmö FF värvar XYZ till säsongen'].forEach(t => assert.equal(okHeadline(t, '', NAMES), false, t)));
test('olämpliga rubriker stoppas', () => STOP.forEach(t => assert.equal(okHeadline(t), false, t)));
test('vanliga fotbollsrubriker släpps igenom', () => OK.forEach(t => assert.equal(okHeadline(t, '', NAMES), true, t)));
test('ofarlig rubrik stoppas om ingressen är olämplig', () => assert.equal(okHeadline('Klart: han lämnar klubben efter säsongen', 'Spelaren är dömd för misshandel.'), false));
test('tomma och trasiga värden stoppas', () => [null, undefined, 1, {}, '', 'Mål', 'x'.repeat(200)].forEach(t => assert.equal(okHeadline(t), false)));
test('utan namnlista eller ingress släpps inget igenom', () => {
  const n = { id: 'a', title: 'Malmö FF värvar ny målvakt', text: 'Malmö FF har värvat en målvakt.', at: 1, src: 'X' };
  assert.equal(clear([n], NAMES).length, 1); assert.equal(clear([n]).length, 0); assert.equal(clear([{ ...n, text: '' }], NAMES).length, 0);
});
test('länkar, bilder och text sparas inte', () => {
  const xml = '<rss><item><title>Klart: ny målvakt på plats</title><link>https://x.se/1</link><description>Malmö FF har värvat från Halmstads BK.</description><media:thumbnail url="https://x.se/a.jpg"/><pubDate>Fri, 25 Dec 2026 10:00:00 +0000</pubDate></item><item><title>Knivdåd efter matchen</title><link>https://x.se/2</link></item></rss>';
  const l = clear(parseFeed(xml, { id: 'x', name: 'X' }), NAMES); assert.equal(l.length, 1); assert.ok(!/https|värvat/.test(JSON.stringify(l)));
  assert.ok(mentions([l[0].title].concat(l[0].tags).join(' | '), aliases({ name: 'Malmö FF' })));
});
test('lagnamn hittas som helord, även i genitiv', () => {
  const w = aliases({ name: 'Malmö FF' }); assert.ok(mentions('Malmös nya anfallare', w)); assert.ok(!mentions('Smalmöjlighet', w)); assert.ok(mentions('AIK:s tränare', ['AIK']));
  assert.ok(mentions('Sveriges nya kapten', aliases({ name: 'Sverige', en: 'Sweden', nat: true })));
});
test('lagnytt skrivs av matchdatan', async () => {
  const team = { id: '2720', name: 'Malmö FF', short: 'Malmö FF', slug: 'swe.1' };
  const n = teamNews({ team, matches: await C.loadMatches(api, team), group: (await C.loadTable(api, 'swe.1'))[0], squad: await C.loadSquad(api, team), now: T0 }), t = n.map(x => x.title);
  ['Malmö FF vann med 2–0 mot BK Häcken', 'IFK Göteborg vann med 3–1 mot Malmö FF', 'Malmö FF och Djurgården spelade 1–1', 'Malmö FF är 2:a i tabellen', '3 poäng upp till Hammarby IF', 'Bo Ek har gjort flest mål i laget'].forEach(x => assert.ok(t.includes(x), x + '\n' + t.join('\n')));
  assert.ok(t.some(x => /^Malmö FF möter AIK i dag$/.test(x))); assert.ok(!/undefined|NaN|null/.test(JSON.stringify(n))); assert.equal(new Set(n.map(x => x.id)).size, n.length);
});
test('lagnytt klarar ett lag utan data', () => assert.deepEqual(teamNews({ team: { id: '1', name: 'X' }, matches: [], group: undefined, squad: [], now: T0 }), []));
