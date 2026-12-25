// Hämtar rubriker och filtrerar dem: node feeds.mjs <mapp> [tidigare news.json]
// Bara godkända rubriker, källa och tid sparas. Länkar, bilder och artikeltext lämnar aldrig det här steget.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { hash } from './src/core.js';
import { okHeadline } from './src/filter.js';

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
export const clear = items => items.filter(n => n.text.length > 20 && okHeadline(n.title, n.text))
  .map(n => ({ id: n.id, title: n.title, src: n.src, at: n.at, tags: nameTags(n.text.slice(0, 300)) }));

async function main(dir, prev) {
  let old = [];
  try { if (prev && existsSync(prev)) old = list(JSON.parse(readFileSync(prev, 'utf8'))); } catch { /* börja om */ }
  const fresh = await Promise.all(SOURCES.map(async s => {
    try {
      const r = await fetch(s.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'MittLag/1.0 RSS reader' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const all = parseFeed(await r.text(), s), ok = clear(all);
      console.log(`${s.name}: ${ok.length} av ${all.length} godkända`);
      return ok;
    } catch (e) { console.log(`::warning::${s.name}: ${e.message}`); return []; }
  }));
  const by = new Map();
  // Gamla rubriker prövas igen, så att ett skärpt filter gäller direkt.
  old.filter(n => okHeadline(n.title)).concat(...fresh).forEach(n => by.set(n.id, { id: n.id, title: n.title, src: n.src, at: n.at, tags: list(n.tags) }));
  const limit = Date.now() - 45 * 864e5;
  const out = [...by.values()].filter(n => n.at > limit && n.at < Date.now() + 864e5).sort((a, b) => b.at - a.at).slice(0, 900);
  writeFileSync(`${dir}/news.json`, JSON.stringify(out));
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(...process.argv.slice(2));
