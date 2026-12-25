// Hämtar rubriker och filtrerar dem: node feeds.mjs <mapp> [tidigare news.json]
// Bara godkända rubriker, källa och tid sparas. Länkar, bilder och artikeltext lämnar aldrig det här steget.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { hash, loadSquad, loadTeams } from './src/core.js';
import { nameWords, okHeadline } from './src/filter.js';
import { GROUPS, svName } from './src/leagues.js';

const SOURCES = [
  { id: 'fd', name: 'FotbollDirekt', url: 'https://fotbolldirekt.se/feed/' },
  { id: 'ft', name: 'Fotbolltransfers', url: 'https://fotbolltransfers.com/rss/nyheter/alla' },
  { id: 'sky', name: 'Sky Sports', url: 'https://www.skysports.com/rss/11095' },
  { id: 'fi', name: 'Football Italia', url: 'https://football-italia.net/feed/' },
  { id: 'fe', name: 'Football España', url: 'https://www.football-espana.net/feed' },
  { id: 'gff', name: 'Get French Football News', url: 'https://www.getfootballnewsfrance.com/feed/' },
  { id: 'ggf', name: 'Get German Football News', url: 'https://www.getfootballnewsgermany.com/feed/' },
];
const list = x => (Array.isArray(x) ? x : []);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—',
  aring: 'å', auml: 'ä', ouml: 'ö', Aring: 'Å', Auml: 'Ä', Ouml: 'Ö', eacute: 'é', rdquo: '”', ldquo: '“', rsquo: '’', lsquo: '‘' };
function decode(s) {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e] !== undefined ? ENT[e] : m;
    const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}
const clean = s => decode(decode(String(s || '')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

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
      text: clean(tag(x, 'description') || tag(x, 'summary')).slice(0, 4000),
      at: Date.parse(clean(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'dc:date'))) || 0,
      img: https(attr(media, 'url')), src: source.name, sid: source.id };
  }).filter(n => n.title && n.url);
}


// Namn som nämns i ingressen, så att rätt lag hittas även när rubriken inte skriver ut det.
const nameTags = text => [...new Set(text.match(/\p{Lu}[\p{L}\d.'’-]+(?: \p{Lu}[\p{L}\d.'’-]+)*/gu) || [])].slice(0, 20);

// En rubrik utan ingress går inte att bedöma och stoppas.
export const clear = (items, names) => items.filter(n => names && n.text.length > 20 && okHeadline(n.title, n.text, names))
  .map(n => ({ id: n.id, title: n.title, src: n.src, at: n.at, tags: nameTags(n.text.slice(0, 300)) }));

// Bekräftade namn: lag i alla ligor, spelare i de ligor som källorna skriver mest om. Förnyas en gång per dygn.
const PLAYERS = ['swe.1', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'ned.1', 'por.1', 'eng.2'];
const MIN_NAMES = 3000;
async function get(url) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); } catch (e) { if (i) throw e; }
  }
}
async function pool(list, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) { const x = list[i++]; try { out.push(...await fn(x)); } catch { /* hoppa över */ } } }));
  return out;
}
export async function collectNames() {
  const teams = await pool(GROUPS.flatMap(g => g[1].map(l => l[0])), slug => loadTeams(get, slug));
  const main = teams.filter(t => PLAYERS.includes(t.slug));
  const players = await pool(main, t => loadSquad(get, t));
  return [...nameWords([...teams.flatMap(t => [t.name, t.en, svName(t.name)]), ...players.map(p => p.name)].filter(Boolean))];
}
async function loadNames(file) {
  let old; try { old = JSON.parse(readFileSync(file, 'utf8')); } catch { /* saknas */ }
  if (old && old.at > Date.now() - 864e5 && old.names.length >= MIN_NAMES) return old;
  const names = await collectNames();
  if (names.length >= MIN_NAMES) return { at: Date.now(), names };
  return old && list(old.names).length >= MIN_NAMES ? old : { at: 0, names: [] };
}

async function main(dir, prev, prevNames) {
  const saved = await loadNames(prevNames), names = new Set(saved.names);
  console.log(`${names.size} bekräftade namn`);
  writeFileSync(`${dir}/names.json`, JSON.stringify(saved));
  // Utan namnlista kan inget bekräftas: då publiceras inga rubriker alls.
  if (!names.size) { console.log('::warning::Namnlistan saknas, inga rubriker publiceras'); writeFileSync(`${dir}/news.json`, '[]'); return; }
  let old = [];
  try { if (prev && existsSync(prev)) old = list(JSON.parse(readFileSync(prev, 'utf8'))); } catch { /* börja om */ }
  const fresh = await Promise.all(SOURCES.map(async s => {
    try {
      const r = await fetch(s.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'MittLag/1.0 RSS reader' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const all = parseFeed(await r.text(), s), ok = clear(all, names);
      console.log(`${s.name}: ${ok.length} av ${all.length} godkända`);
      return ok;
    } catch (e) { console.log(`::warning::${s.name}: ${e.message}`); return []; }
  }));
  const by = new Map();
  // Gamla rubriker prövas igen, så att ett skärpt filter gäller direkt.
  old.filter(n => okHeadline(n.title, '', names)).concat(...fresh).forEach(n => by.set(n.id, { id: n.id, title: n.title, src: n.src, at: n.at, tags: list(n.tags) }));
  const limit = Date.now() - 45 * 864e5;
  const out = [...by.values()].filter(n => n.at > limit && n.at < Date.now() + 864e5).sort((a, b) => b.at - a.at).slice(0, 900);
  writeFileSync(`${dir}/news.json`, JSON.stringify(out));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(...process.argv.slice(2));
