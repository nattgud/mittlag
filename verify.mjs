// Sista spärren före publicering: node verify.mjs <mapp>. Fel stoppar publiceringen och förra versionen ligger kvar.
import { readFileSync } from 'node:fs';
import { okHeadline } from './src/filter.js';

const dir = process.argv[2], names = new Set(JSON.parse(readFileSync(`${dir}/names.json`, 'utf8')).names);
const news = JSON.parse(readFileSync(`${dir}/news.json`, 'utf8')), KEYS = 'at,id,src,tags,title';
const bad = news.filter(n => Object.keys(n).sort().join() !== KEYS || !okHeadline(n.title, '', names) || /https?:|www\.|<|>/.test(JSON.stringify(n)));
if (!Array.isArray(news) || bad.length) { console.error('::error::Otillåtet innehåll i news.json', bad.length); process.exit(1); }
console.log(`${news.length} rubriker kontrollerade`);
