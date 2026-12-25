// Skapar QR-kod, versionstext och AltStore-källa för en release. Körs av GitHub Actions: node release.mjs <mapp>
import QRCode from 'qrcode';
import { existsSync, statSync, writeFileSync, copyFileSync } from 'node:fs';

const dir = process.argv[2] || 'out', repo = process.env.GITHUB_REPOSITORY, run = process.env.GITHUB_RUN_NUMBER;
if (!repo || !run) throw new Error('GITHUB_REPOSITORY och GITHUB_RUN_NUMBER krävs');
const page = `https://github.com/${repo}/releases/latest`, dl = page + '/download/';
await QRCode.toFile(`${dir}/QR-kod.png`, page, { width: 1200, margin: 4, errorCorrectionLevel: 'M' });

const ipa = existsSync(`${dir}/MittLag.ipa`);
let notes = `## Installera på Android\n\n### [➡️ Tryck här för att ladda ner](${dl}MittLag.apk)\n\n1. Öppna filen när den är nedladdad.\n2. Tillåt installation från webbläsaren om telefonen frågar.\n3. Tryck på Installera.\n`;
if (process.env.TEST_KEY) notes += '\n> **Testversion.** Avinstallera den innan du installerar nästa version. Inställningarna försvinner då.\n';
if (ipa) {
  copyFileSync('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', `${dir}/ikon.png`);
  writeFileSync(`${dir}/altstore.json`, JSON.stringify({
    name: 'Mitt Lag', identifier: 'se.mittlag.kalla', apps: [{
      name: 'Mitt Lag', bundleIdentifier: 'se.mittlag.app', developerName: repo.split('/')[0], subtitle: 'Allt om ditt favoritlag',
      localizedDescription: 'Matcher, resultat, statistik och nyheter om dina favoritlag.', iconURL: dl + 'ikon.png', tintColor: '1F7A4D',
      versions: [{ version: `1.0.${run}`, buildVersion: run, date: new Date().toISOString(), localizedDescription: `Version ${run}`, downloadURL: `https://github.com/${repo}/releases/download/v${run}/MittLag.ipa`, size: statSync(`${dir}/MittLag.ipa`).size, minOSVersion: '16.0' }],
      appPermissions: { entitlements: [], privacy: {} },
    }], news: [],
  }, null, 2));
  notes += `\n## Installera på iPhone\n\nApple tillåter inte installation direkt från en länk. Du behöver [AltStore](https://altstore.io) på telefonen först. Lägg sedan till den här källan i AltStore:\n\n\`${dl}altstore.json\`\n\nMed ett gratis Apple-ID måste appen förnyas var sjunde dag. AltStore sköter det när telefonen når datorn med AltServer.\n`;
}
notes += '\n---\nDela appen med `QR-kod.png`. Den leder alltid till den senaste versionen.\n';
writeFileSync('notes.md', notes);
