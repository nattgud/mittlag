// node build.mjs       bygger till www/ för Android och iPhone (Capacitor)
// node build.mjs web   bygger webbversionen till web/
import { build } from 'esbuild';
import QRCode from 'qrcode';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const web = process.argv[2] === 'web', out = web ? 'web' : 'www';
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
const repo = process.env.GITHUB_REPOSITORY || '';
const site = repo ? `https://${repo.split('/')[0].toLowerCase()}.github.io/${repo.split('/')[1]}/` : '';
const qr = site ? await QRCode.toString(site, { type: 'svg', margin: 4 }) : '';
const o = { bundle: true, minify: true, format: 'iife', logLevel: 'warning', define: { REPO: JSON.stringify(repo), SITE: JSON.stringify(site),
  QR: JSON.stringify(qr), WEB: String(web), VERSION: web ? '0' : String(+process.env.GITHUB_RUN_NUMBER || 0) } };
await build({ ...o, entryPoints: ['src/app.js'], outfile: out + '/app.js', target: ['chrome80', 'safari15'] });
if (!web) await build({ ...o, entryPoints: ['src/runner.js'], outfile: out + '/runner.js', target: 'es2019' });
cpSync('src/style.css', out + '/style.css');
const font = 'node_modules/@fontsource-variable/archivo/files/archivo-';
cpSync(font + 'latin-wdth-normal.woff2', out + '/archivo.woff2');
cpSync(font + 'latin-ext-wdth-normal.woff2', out + '/archivo-ext.woff2');
let html = readFileSync('src/index.html', 'utf8');
if (web) {
  // Webbläsaren stoppar allt annat än appens egna filer, matchdatan och klubbmärkena.
  html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https://a.espncdn.com; connect-src 'self' https://site.api.espn.com https://site.web.api.espn.com; form-action 'none'; base-uri 'none'">
<meta name="referrer" content="no-referrer">`);
  html = html.replace('</head>', `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="ikon-180.png">
<link rel="icon" href="ikon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Mitt Lag">
<meta name="description" content="Allt om ditt favoritlag">
<meta name="robots" content="noindex">
</head>`);
  for (const f of ['ikon-180.png', 'ikon-192.png', 'ikon-512.png', 'manifest.webmanifest']) cpSync('src/web/' + f, out + '/' + f);
  const h = createHash('sha256').update(html);
  for (const f of ['app.js', 'style.css', 'manifest.webmanifest']) h.update(readFileSync(`${out}/${f}`));
  writeFileSync(out + '/sw.js', readFileSync('src/web/sw.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 12)));
  writeFileSync(out + '/.nojekyll', '');
}
writeFileSync(out + '/index.html', html);
