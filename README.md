# Mitt Lag

App för Android och iPhone med matcher, resultat, tabeller, statistik, startelvor, trupp och nyheter om dina favoritlag, både klubbar och landslag. Du väljer själv hur mycket som visas. Den har ingen egen server och samlar inte in något. Inställningarna sparas på telefonen.

## Installera

**Enklast:** skanna `QR-kod.png` från [senaste versionen](../../releases/latest), eller be någon som har appen visa koden under lagnamnet > **Dela appen med QR-kod**. Koden slutar inte gälla när en ny version släpps.

**Android:** ladda ner `MittLag.apk` från [senaste versionen](../../releases/latest), öppna filen och tillåt installation från webbläsaren. Nya versioner installeras ovanpå den gamla och inställningarna behålls.

**iPhone:** Apple kräver att appen signeras.
- Gratis: installera via AltStore (källans adress står på releasesidan) eller med `MittLag.ipa` i Sideloadly och ditt Apple-ID. Signeringen måste förnyas var sjunde dag.
- Apple Developer Program: öppna `ios/App/App.xcodeproj` i Xcode och släpp via TestFlight eller App Store.

## Släpp en ny version

Varje push till `main` bygger appen och skapar en release. Appen visar en ruta när en ny version finns, om repot är publikt.

Lägg in två hemligheter under **Settings > Secrets and variables > Actions**: `KEYSTORE_BASE64` och `KEYSTORE_PASSWORD`. Utan dem byggs bara en testversion som måste avinstalleras före nästa version. Spara nyckeln på ett säkert ställe. Utan samma nyckel går befintliga installationer inte att uppdatera.

## Var matcher visas

`src/rights.json` anger vilka lagliga tjänster som visar varje tävling i Sverige. Ändra filen i repot och sätt ett nytt datum i `checked`, så hämtar apparna den inom ett dygn utan ny version (kräver publikt repo).

## Notiser

Avsparkspåminnelser schemaläggs på telefonen. Övriga notiser kommer när telefonen låter appen kontrollera i bakgrunden: tidigast var 15:e minut på Android, och när iOS själv väljer på iPhone. Vissa Android-telefoner kräver att batterioptimeringen stängs av för appen.

## Utveckling

Kräver Node 24.

```
npm install
npm test
npm run build
```

| Fil | Innehåll |
|---|---|
| `src/core.js` | Hämtning, tolkning och notislogik |
| `src/leagues.js` | Ligor, tävlingar och svenska landsnamn |
| `src/runner.js` | Bakgrundskontrollen |
| `src/app.js`, `src/style.css` | Gränssnittet |

## Datakällor

Matcher, tabell och trupp kommer från ESPN:s öppna men odokumenterade API, som kan ändras utan förvarning. Nyheter kommer från ESPN, RSS-flöden (FotbollDirekt, Fotbolltransfers, Sky Sports och landsspecifika sidor) och de flöden du själv lägger till. Appen har ingen koppling till källorna eller klubbarna.
