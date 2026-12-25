// Hämtar nyhetsrubriker till webbversionen: node feeds.mjs <mapp> [tidigare news.json]
// Bara rubrik, länk, tid och bildadress sparas.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BUILTIN_SOURCES, parseFeed } from './src/core.js';

const [dir, prev] = process.argv.slice(2);
let old = {};
try { if (prev && existsSync(prev)) old = JSON.parse(readFileSync(prev, 'utf8')); } catch { /* börja om */ }
const out = {}, limit = Date.now() - 14 * 864e5;
await Promise.all(BUILTIN_SOURCES.filter(s => s.url).map(async s => {
  let fresh = [];
  try {
    const r = await fetch(s.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'MittLag/1.0 RSS reader' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    fresh = parseFeed(await r.text(), s).map(n => ({ ...n, text: '' }));
    console.log(s.name, fresh.length);
  } catch (e) { console.log(`::warning::${s.name}: ${e.message}`); }
  const by = new Map([...(old[s.id] || []), ...fresh].map(n => [n.id, n]));
  out[s.id] = [...by.values()].filter(n => n.at > limit).sort((a, b) => b.at - a.at).slice(0, 250);
}));
writeFileSync(`${dir}/news.json`, JSON.stringify(out));
