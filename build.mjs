import { build } from 'esbuild';
import QRCode from 'qrcode';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
const repo = process.env.GITHUB_REPOSITORY || '';
const qr = repo ? await QRCode.toString(`https://github.com/${repo}/releases/latest`, { type: 'svg', margin: 4 }) : '';
const o = { bundle: true, minify: true, format: 'iife', logLevel: 'warning',
  define: { REPO: JSON.stringify(repo), QR: JSON.stringify(qr), VERSION: String(+process.env.GITHUB_RUN_NUMBER || 0) } };
await build({ ...o, entryPoints: ['src/app.js'], outfile: 'www/app.js', target: ['chrome80', 'safari15'] });
await build({ ...o, entryPoints: ['src/runner.js'], outfile: 'www/runner.js', target: 'es2019' });
for (const f of ['index.html', 'style.css']) cpSync('src/' + f, 'www/' + f);
const font = 'node_modules/@fontsource-variable/archivo/files/archivo-';
cpSync(font + 'latin-wdth-normal.woff2', 'www/archivo.woff2');
cpSync(font + 'latin-ext-wdth-normal.woff2', 'www/archivo-ext.woff2');
