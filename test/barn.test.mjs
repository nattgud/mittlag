// Barnläget är permanent. De här testerna stoppar publiceringen om något av det tas bort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { safe } from '../src/core.js';

const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
test('inga nyheter, egna flöden eller länkar ut', () => {
  const app = src('app.js'), core = src('core.js');
  assert.ok(!/window\.open|Browser\.open|location\.href|<iframe|target="_blank"/.test(app));
  assert.ok(!/href="?(\$|http)/.test(app)); assert.ok(!/type="url"/.test(app));
  assert.ok(!/\/news|\/rss|parseFeed|<item|articles|headline|data-a="open"/i.test(app + core)); assert.ok(!existsSync(new URL('../feeds.mjs', import.meta.url)));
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
