// Barnläget är permanent. De här testerna stoppar publiceringen om något av det tas bort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { safe } from '../src/core.js';

const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
test('inga länkar ut, inga egna flöden och inga bilder i nyheter', () => {
  const app = src('app.js'), all = app + src('core.js') + src('lagnytt.js') + src('names.js') + src('filter.js');
  assert.ok(!/window\.open|Browser\.open|location\.href|<iframe|target="_blank"/.test(all));
  assert.ok(!/href="?(\$|http)/.test(all)); assert.ok(!/type="url"/.test(all)); assert.ok(!/parseFeed|\/rss/.test(all));
  const row = app.slice(app.indexOf('const headRow'), app.indexOf('function tableRows(')); assert.ok(!/<img|<a |<button|data-a/.test(row));
});
test('rubriker filtreras både vid hämtning och i appen', () => {
  assert.ok(/okHeadline\(n\.title, n\.text, names\)/.test(readFileSync(new URL('../feeds.mjs', import.meta.url), 'utf8')));
  assert.ok(/l\.filter\(n => n && okHeadline\(n\.title\)/.test(src('app.js')));
});
test('data hämtas bara från godkända adresser', () => {
  const hosts = new Set((src('app.js') + src('core.js') + src('tv.js') + src('runner.js')).match(/https:\/\/[a-z0-9.-]+/g));
  const ok = ['https://site.api.espn.com', 'https://site.web.api.espn.com', 'https://raw.githubusercontent.com', 'https://api.github.com', 'https://'];
  hosts.forEach(h => assert.ok(ok.includes(h), h));
});
test('spelbolag tas bort ur namn', () => {
  assert.equal(safe('Sky Bet Championship'), 'Championship'); assert.equal(safe('bet365 Stadium'), 'Stadium'); assert.equal(safe('Betsson Liga 1'), 'Liga 1');
  assert.equal(safe('Eleda Stadion'), 'Eleda Stadion'); assert.equal(safe('Elisabet Arena'), 'Elisabet Arena');
});
test('spärren körs före publicering', () => {
  const y = readFileSync(new URL('../.github/workflows/web.yml', import.meta.url), 'utf8');
  const a = y.indexOf('node feeds.mjs'), v = y.indexOf('node verify.mjs web'), p = y.indexOf('git push'); assert.ok(a > 0 && v > a && p > v);
});
