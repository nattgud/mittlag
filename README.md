# Mitt Lag

App för Android och iPhone med matcher, resultat, tabeller, statistik, startelvor och trupp för dina favoritlag, både klubbar och landslag. Du väljer själv hur mycket som visas. Den har ingen egen server och samlar inte in något. Inställningarna sparas på telefonen.

## Barnsäker

Appen är alltid i barnläge och det finns ingen inställning för att stänga av det. Den har inga annonser, chattar, egna flöden eller länkar ut. **Lagnytt** skrivs av appen själv utifrån matchdatan. **Rubriker** från nyhetssajter visas som ren text och måste klara `src/filter.js` två gånger: när de hämtas och i appen. Inget filter är helt felfritt, så rubrikerna går att slå av under Anpassa > Info. Webbläsaren stoppar dessutom allt som inte kommer från appen själv, matchkällan eller klubbmärkena. `test/barn.test.mjs` stoppar publiceringen om något av detta ändras.

## Installera

Skanna `QR-kod.png` från [senaste versionen](../../releases/latest) eller öppna webbadressen i koden.

- **iPhone:** tryck på **Dela** och sedan **Lägg till på hemskärmen**.
- **Android:** tryck på **Installera**.

Appen startar offline och visar det som hämtades senast. Den kan inte skicka notiser när den är stängd, men kan lägga in matcherna i kalendern med påminnelser. För Android finns också en APK med notiser på releasesidan.

## Släpp en ny version

Varje push till `main` bygger appen och skapar en release. Appen visar en ruta när en ny version finns, om repot är publikt.

Lägg in två hemligheter under **Settings > Secrets and variables > Actions**: `KEYSTORE_BASE64` och `KEYSTORE_PASSWORD`. Utan dem byggs bara en testversion som måste avinstalleras före nästa version. Spara nyckeln på ett säkert ställe. Utan samma nyckel går befintliga installationer inte att uppdatera.

## Var matcher visas

`src/rights.json` anger vilka lagliga tjänster som visar varje tävling i Sverige. Ändra filen i repot och sätt ett nytt datum i `checked`, så hämtar apparna den inom ett dygn utan ny version (kräver publikt repo).

## Webbversionen

`web.yml` bygger webbversionen och hämtar rubriker var 30:e minut till grenen `gh-pages`, som visas med GitHub Pages. GitHub kan pausa schemat om repot är orört i 60 dagar. Starta det då igen under **Actions**.

## Notiser på Android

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

Matcher, tabell och trupp kommer från ESPN:s öppna men odokumenterade API, som kan ändras utan förvarning.  Appen har ingen koppling till källorna eller klubbarna.
