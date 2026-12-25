import { Capacitor, SystemBars } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { LocalNotifications } from '@capacitor/local-notifications';
import { BackgroundRunner } from '@capacitor/background-runner';
import * as C from './core.js';
import { GROUPS, isFriendly } from './leagues.js';
import { useRights, whereToWatch } from './tv.js';

/* global WEB, SITE */
const NATIVE = Capacitor.isNativePlatform();
const RUNNER = 'se.mittlag.app.check';
const $ = s => document.querySelector(s);
const esc = s => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/* ---------- Inställningar och lagring ---------- */

const HOME = { hero: 'Nästa match', tv: 'Var visas matchen?', last: 'Senaste resultat', form: 'Form', pre: 'Inför matchen', next: 'Kommande matcher', news: 'Nyheter', table: 'Tabell', season: 'Säsongen i siffror',
  trend: 'Målskillnad per match', squad: 'Bästa målskyttar', assists: 'Flest assist', cards: 'Flest kort', out: 'Skadade spelare' };
const TABS = { home: 'Hem', matches: 'Matcher', news: 'Nyheter', table: 'Tabell', squad: 'Laget' };
const MATCH = { tv: 'Var visas matchen?', events: 'Mål och kort', subs: 'Byten', stats: 'Matchstatistik', lineups: 'Startelvor', h2h: 'Inbördes möten', form: 'Lagens form' };
const TEAM = { season: 'Säsongen i siffror', split: 'Hemma och borta', trend: 'Målskillnad per match', records: 'Rekord och sviter', comps: 'Per tävling', tops: 'Topplistor', squad: 'Trupp' };
// Färdiga nivåer. Allt kan sedan ändras var för sig.
const LEVELS = {
  lite: { home: ['hero', 'tv', 'last', 'next', 'news'], tabs: ['matches', 'news'], hide: ['m:subs', 'm:stats', 'm:lineups', 'm:h2h', 'm:form', 't:split', 't:trend', 't:records', 't:comps', 't:tops'] },
  lagom: { home: ['hero', 'tv', 'last', 'form', 'next', 'news', 'table', 'squad'], tabs: ['matches', 'news', 'table', 'squad'], hide: ['m:subs', 'm:form', 't:trend', 't:records', 't:comps'] },
  allt: { home: Object.keys(HOME), tabs: ['matches', 'news', 'table', 'squad'], hide: [] },
};
const DEFAULTS = {
  teams: [], current: '', mode: 'auto', accent: 'club', hero: 'club', size: 'm', dense: false, shape: 'round', images: true,
  home: Object.keys(HOME).map(k => [k, true]), tabs: LEVELS.allt.tabs, hide: [], start: 'home',
  notify: C.DEFAULT_NOTIFY, off: [], feeds: [], block: [],
};
const same = (a, b) => a.length === b.length && a.every(x => b.indexOf(x) >= 0);
const level = () => Object.keys(LEVELS).filter(k => same(S.home.filter(h => h[1]).map(h => h[0]), LEVELS[k].home) && same(S.tabs, LEVELS[k].tabs) && same(S.hide, LEVELS[k].hide))[0] || '';
function setLevel(k) {
  const l = LEVELS[k];
  S.home = S.home.map(h => [h[0], l.home.indexOf(h[0]) >= 0]); S.tabs = l.tabs; S.hide = l.hide;
  if (S.start !== 'home' && S.tabs.indexOf(S.start) < 0) S.start = 'home';
}
const show = k => S.hide.indexOf(k) < 0;
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* fullt minne: fortsätt utan cache */ } },
};
const withDefaults = s => {
  const o = Object.assign({}, DEFAULTS, s);
  o.notify = Object.assign({}, C.DEFAULT_NOTIFY, o.notify);
  o.home = o.home.filter(h => HOME[h[0]]).concat(DEFAULTS.home.filter(h => !o.home.some(x => x[0] === h[0])));
  return o;
};
let S = withDefaults(store.get('settings'));
let D = store.get('data') || {};           // Hämtad info per lag-id
const ui = { tab: S.start, sheet: null, busy: false, matchTab: '', live: {}, q: '', group: 'Norden', league: 'swe.1', teams: {}, hits: null, extra: {}, comp: '', part: 'stats', mpart: '', set: 'info', seenBefore: null };

const team = () => S.teams.filter(t => t.id === S.current)[0] || S.teams[0];
const data = () => D[(team() || {}).id] || {};
const cfg = () => ({ teams: S.teams, notify: S.notify, off: S.off, feeds: S.feeds, block: S.block });

async function get(url) {
  try { return await getOnce(url); } catch (e) { await new Promise(r => setTimeout(r, 900)); return getOnce(url); }
}
async function getOnce(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}

function save(render = true) {
  store.set('settings', S);
  theme();
  if (render) draw();
  syncRunner();
}

// Bakgrundskontrollen får samma bild som användaren redan har sett, så att inget notifieras två gånger.
let syncTimer;
function syncRunner() {
  if (!NATIVE) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    const st = { teams: {}, at: Date.now() };
    S.teams.forEach(t => {
      const d = D[t.id];
      if (!d || !d.matches) return;
      const near = d.matches.filter(m => Math.abs(m.at - Date.now()) < 45 * 864e5).slice(0, 40).map(m => ui.live[m.id] || m);
      const matches = {};
      near.forEach(m => { matches[m.id] = C.diffMatch(null, m, S.notify, Date.now()).snap; if (ui.extra[m.id] && ui.extra[m.id].lineups) matches[m.id].lu = 1; });
      st.teams[t.id] = { matches, seen: d.newsAt ? d.news.map(n => n.id) : null, news: [], list: near.map(m => Object.assign({}, m, { events: undefined })), listAt: d.at || 0 };
    });
    try {
      await BackgroundRunner.dispatchEvent({ label: RUNNER, event: 'save', details: { cfg: JSON.stringify(cfg()), settings: JSON.stringify(S), state: JSON.stringify(st) } });
    } catch (e) { console.warn('Bakgrund:', e); }
  }, 600);
}
async function pullRunner() {
  if (!NATIVE) return;
  try {
    const r = await BackgroundRunner.dispatchEvent({ label: RUNNER, event: 'pull', details: {} });
    const old = r && r.settings && JSON.parse(r.settings);
    if (!S.teams.length && old && old.teams && old.teams.length) { S = withDefaults(old); store.set('settings', S); theme(); }
    const st = r && r.state && JSON.parse(r.state);
    if (st && st.teams) S.teams.forEach(t => {
      const b = st.teams[t.id];
      if (b && b.news && b.news.length) { const d = D[t.id] = D[t.id] || {}; d.news = C.mergeNews(d.news || [], b.news); }
    });
  } catch (e) { console.warn('Bakgrund:', e); }
}

/* ---------- Tema ---------- */

const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const c = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return x.map((v, i) => ('0' + Math.round(v + (y[i] - v) * p).toString(16)).slice(-2)).join(''); };
const inkOn = h => (contrast(h, 'ffffff') >= 4.5 || contrast(h, 'ffffff') > contrast(h, '101416') ? 'ffffff' : '101416');
const hex = h => (/^#?[0-9a-f]{6}$/i.test(h || '') ? h.replace('#', '').toLowerCase() : '');
function clubColor(t) {
  const a = hex(t && t.color), b = hex(t && t.alt);
  if (a && lum(a) < .8) return a;
  return b && lum(b) < .8 ? b : '1f7a4d';
}
const sysDark = matchMedia('(prefers-color-scheme: dark)');
function theme() {
  const mode = S.mode === 'auto' ? (sysDark.matches ? 'dark' : 'light') : S.mode;
  const r = document.documentElement, st = r.style;
  r.dataset.mode = mode; r.dataset.dense = S.dense ? 1 : 0; r.dataset.shape = S.shape;
  const card = { light: 'ffffff', dark: '1a2023', black: '0e1112' }[mode];
  const club = clubColor(team());
  let acc = S.accent === 'club' ? club : hex(S.accent) || club;
  const hero = S.hero === 'club' ? (S.accent === 'club' ? club : acc) : S.hero === 'dark' ? '20282c' : card;
  // Justera accentfärgen tills den går att läsa mot bakgrunden.
  for (let i = 0; i < 20 && contrast(acc, card) < 4.5; i++) acc = mix(acc, mode === 'light' ? '000000' : 'ffffff', .1);
  st.setProperty('--accent', '#' + acc); st.setProperty('--on-accent', '#' + inkOn(acc));
  st.setProperty('--club', '#' + hero); st.setProperty('--on-club', '#' + inkOn(hero));
  st.setProperty('--fs', { s: '15px', m: '16px', l: '18.5px' }[S.size]);
  if (NATIVE) SystemBars.setStyle({ style: mode === 'light' ? 'LIGHT' : 'DARK' }).catch(() => {});
}
sysDark.addEventListener('change', theme);

/* ---------- Hämta ---------- */

let run = 0;
async function refresh(manual) {
  const t = team();
  if (!t) return;
  if (ui.fix) { ui.busy = true; draw(); await ui.fix; ui.fix = null; return refresh(manual); }
  const id = ++run;
  ui.busy = true; draw();
  const d = Object.assign({}, D[t.id]);
  const errs = [];
  const part = async (name, f) => { try { await f(); } catch (e) { errs.push(name); } };
  await Promise.all([
    part('matcher', async () => {
      d.matches = await C.loadMatches(get, t);
      const now = Date.now();
      const nx = d.matches.filter(m => m.state !== 'post' && !C.isOff(m) && m.at > now - C.LIVE_WINDOW)[0];
      if (nx) try { d.pre = { id: nx.id, x: await C.loadSummary(get, nx) }; ui.extra[nx.id] = d.pre.x; } catch (e) { /* visas utan förhandsinfo */ }
    }),
    part('nyheter', async () => {
      // Webbläsare får inte läsa RSS från andra sidor, så webbversionen har en färdig fil bredvid sig.
      let pre = null;
      if (WEB) try { pre = JSON.parse(await get('news.json')); } catch (e) { pre = {}; }
      const r = await C.loadNews(get, t, pre ? Object.assign({}, S, { prefetched: pre }) : S);
      if (r.none) throw new Error();
      const block = S.block, offs = S.off;
      d.news = C.mergeNews((d.news || []).filter(n => offs.indexOf(n.sid) < 0 && !(block.length && C.mentions(n.title, block))), r.items);
      d.newsAt = Date.now(); d.newsFail = r.failed;
    }),
    part('tabell', async () => { d.tables = Object.assign({}, d.tables, { [t.slug]: await C.loadTable(get, t.slug) }); }),
    part('trupp', async () => { d.squad = await C.loadSquad(get, t); }),
  ]);
  // Tabeller för lagets övriga tävlingar. Cuper utan tabell hoppas över.
  if (errs.length < 4) {
    const near = {};
    (d.matches || []).forEach(m => { if (Math.abs(m.at - Date.now()) < 200 * 864e5 && !isFriendly(m.slug)) near[m.slug] = 1; });
    await Promise.all(Object.keys(near).filter(k => k !== t.slug).slice(0, 5).map(async k => { try { d.tables = Object.assign({}, d.tables, { [k]: await C.loadTable(get, k) }); } catch (e) { /* ingen tabell */ } }));
    Object.keys(d.tables || {}).forEach(k => { if (!d.tables[k].length) delete d.tables[k]; });
    if (Object.keys(d.tables || {}).length) { const n = errs.indexOf('tabell'); if (n >= 0) errs.splice(n, 1); }
  }
  if (errs.length < 4) d.at = Date.now();
  d.errs = errs;
  if (S.teams.some(x => x.id === t.id)) { D[t.id] = d; store.set('data', D); }
  if (id !== run) return;
  ui.busy = false;
  await live(false);
  draw();
  if (manual) toast(errs.length === 4 ? 'Ingen anslutning. Visar sparad info.' : errs.length ? 'Kunde inte hämta: ' + errs.join(', ') : 'Uppdaterat');
  syncRunner(); reminders();
}

async function live(render = true) {
  const now = Date.now();
  const ms = (data().matches || []).filter(m => C.mayBeLive(ui.live[m.id] || m, now) || (m.state !== 'post' && ui.live[m.id] && ui.live[m.id].state !== 'post' && now > m.at && now < m.at + C.LIVE_WINDOW));
  await Promise.all(ms.slice(0, 2).map(async m => { try { const l = await C.loadLive(get, m); if (l) ui.live[m.id] = l; } catch (e) { /* nästa varv */ } }));
  if (ms.length && render) { draw(); if (ui.sheet && ui.sheet.k === 'match') sheet(); syncRunner(); }
}

// Avsparkspåminnelser läggs in i telefonens eget schema och fungerar utan nät.
let remBusy = Promise.resolve();
function reminders() {
  if (!NATIVE) return;
  remBusy = remBusy.then(async () => {
    const p = await LocalNotifications.getPending();
    if (p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
    if (!S.notify.on || !S.notify.reminder) return;
    const now = Date.now(), lead = S.notify.reminder * 60e3, out = {};
    S.teams.forEach(t => ((D[t.id] || {}).matches || []).forEach(m => {
      if (m.state !== 'pre' || !m.timeSet || C.isOff(m) || m.at - lead < now) return;
      out[m.id] = { id: C.hash(m.id + 'rem'), title: m.home.name + ' – ' + m.away.name, body: 'Avspark ' + C.fmtDay(m.at) + ' ' + C.fmtTime(m.at) + ' · ' + m.league + tvShort(m),
        schedule: { at: new Date(m.at - lead), allowWhileIdle: true } };
    }));
    const l = Object.keys(out).map(k => out[k]).sort((a, b) => a.schedule.at - b.schedule.at).slice(0, 40);
    if (l.length) await LocalNotifications.schedule({ notifications: l });
  }).catch(e => console.warn('Påminnelser:', e));
}

// Ny version? Fungerar när repot är publikt. REPO och VERSION sätts när appen byggs.
/* global REPO, VERSION, QR */
async function checkRights() {
  const saved = store.get('rights');
  if (saved) useRights(saved);
  if (!NATIVE || !REPO || Date.now() - (store.get('rightsAt') || 0) < 24 * 3600e3) return;
  try {
    const r = JSON.parse(await get('https://raw.githubusercontent.com/' + REPO + '/HEAD/src/rights.json'));
    store.set('rightsAt', Date.now());
    if (useRights(r)) { store.set('rights', r); draw(); }
  } catch (e) { /* de inbyggda uppgifterna gäller */ }
}
async function checkUpdate() {
  if (!NATIVE || !REPO || Date.now() - (store.get('updAt') || 0) < 12 * 3600e3) return;
  try {
    const r = JSON.parse(await get('https://api.github.com/repos/' + REPO + '/releases/latest'));
    store.set('updAt', Date.now());
    store.set('upd', { v: parseInt(String(r.tag_name).replace(/\D/g, ''), 10) || 0, url: 'https://github.com/' + REPO + '/releases/latest' + (Capacitor.getPlatform() === 'android' ? '/download/MittLag.apk' : '') });
    draw();
  } catch (e) { /* privat repo eller offline */ }
}
const update = () => { const u = store.get('upd'); return REPO && u && u.v > VERSION ? `<div class="card"><div class="set"><span class="grow"><b>Ny version finns</b><br><span class="small mute">Dina inställningar behålls.</span></span><button class="btn" data-a="open" data-v="${esc(u.url)}">Hämta</button></div></div>` : ''; };

/* ---------- Byggstenar ---------- */

const P = {
  home: '<path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8"/>', matches: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  news: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/>', table: '<path d="M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10"/>',
  squad: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.800a3.5 3.5 0 0 1 0 6.400M18 14.500c2.2.8 3.5 2.7 3.5 5.5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', sync: '<path d="M20 12a8 8 0 1 1-2.4-5.700M20 3.500V8h-4.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>', down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m6 15 6-6 6 6"/>', go: '<path d="m9 6 6 6-6 6"/>', back: '<path d="m15 6-6 6 6 6"/>',
};
const ic = (n, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
const logo = (t, s = 28) => `<span class="logo" style="--s:${s}px" aria-hidden="true">${esc((t.abbr || t.name || '').slice(0, 3))}${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy">` : ''}</span>`;
const mine = m => (m.home.id === (team() || {}).id ? 'home' : 'away');
const result = m => { const u = mine(m), o = u === 'home' ? 'away' : 'home', a = m[u], b = m[o];
  const x = a.score === b.score && a.pens !== null && b.pens !== null ? a.pens - b.pens : a.score - b.score; return x > 0 ? 'V' : x < 0 ? 'F' : 'O'; };
const RES = { V: 'Vinst', O: 'Oavgjort', F: 'Förlust' };
const all = () => (data().matches || []).map(m => ui.live[m.id] || m);
const played = () => all().filter(m => m.state === 'post' && !C.isOff(m) && m.home.score !== null).reverse();
const coming = () => all().filter(m => m.state !== 'post' && !C.isOff(m) && m.at > Date.now() - C.LIVE_WINDOW);
const dayDiff = at => { const a = new Date(at), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 864e5); };
const relDay = at => { const d = dayDiff(at); return d === 0 ? 'Idag' : d === 1 ? 'Imorgon' : d === -1 ? 'Igår' : cap(C.fmtDay(at)); };
const cap = s => s[0].toUpperCase() + s.slice(1);
function ago(at) {
  const m = Math.round((Date.now() - at) / 60e3);
  return m < 1 ? 'nu' : m < 60 ? m + ' min sedan' : m < 1440 ? Math.floor(m / 60) + ' tim sedan' : m < 2880 ? 'igår' : C.fmtDay(at);
}
const clock = m => (/HALFTIME/.test(m.status) ? 'Halvtid' : m.clock || 'Pågår');

const tvShort = m => { const w = whereToWatch(m); return w.free ? ' · ' + w.on.map(x => x.name).join(' eller ') + (w.free === 'all' ? ' (gratis)' : '') : ''; };
function tvCard(m) {
  const w = whereToWatch(m);
  return card('Var visas matchen?', `<div class="tvl"><span class="tag ${w.free === 'all' ? 'ok' : ''}">${w.label}</span>${w.note ? `<p>${esc(w.note)}</p>` : ''}</div>
    ${w.on.map(x => `<button class="set" data-a="open" data-v="${esc(x.url)}"><span class="grow">${esc(x.name)}</span><span class="more">Öppna</span></button>`).join('')}
    <p class="note small">Gäller ${esc(w.country)}. Kontrollerat ${esc(w.checked)}, kan ändras.</p>`);
}
function hero(m) {
  if (!m) return '';
  const pre = m.state === 'pre', on = m.state === 'in', d = dayDiff(m.at);
  const mid = pre ? `<div class="big time num">${m.timeSet ? C.fmtTime(m.at) : '–'}</div><div class="under">${esc(relDay(m.at))}</div>`
    : `<div class="big num">${m.home.score}–${m.away.score}</div><div class="under">${on ? `<span class="livedot">${esc(clock(m))}</span>` : m.home.pens !== null && m.away.pens !== null ? `Straffar ${m.home.pens}–${m.away.pens}` : 'Slut'}</div>`;
  const side = x => `<div class="side"><span class="plate">${logo(x, 50)}</span>${esc(x.name)}</div>`;
  return `<button class="hero" data-a="match" data-v="${m.id}">
    <span class="meta"><span class="cut">${esc(m.league)}</span><span>${pre ? (d > 1 ? 'Om ' + d + ' dagar' : m.timeSet ? '' : 'Tid ej satt') : on ? 'Live' : esc(relDay(m.at))}</span></span>
    <span class="board">${side(m.home)}<span>${mid}</span>${side(m.away)}</span></button>`;
}
function matchRow(m) {
  const u = mine(m), pre = m.state === 'pre', off = C.isOff(m);
  const line = w => `<div class="${u === w ? 'us' : ''}">${logo(m[w], 20)}<span class="cut">${esc(m[w].name)}</span></div>`;
  const r = !pre && !off && m.state === 'post' && m.home.score !== null ? result(m) : '';
  return `<button class="row" data-a="match" data-v="${m.id}"><span class="when">${esc(relDay(m.at))}<br>${off ? 'Uppskjuten' : pre ? (m.timeSet ? C.fmtTime(m.at) : 'Tid ej satt') : m.state === 'in' ? esc(clock(m)) : 'Slut'}${pre && !off && whereToWatch(m).free === 'all' ? '<br><b class="free">Gratis</b>' : ''}</span>
    <span class="pair">${line('home')}${line('away')}</span>
    ${pre || off || m.home.score === null ? '' : `<span class="pts num"><span>${m.home.score}</span><span>${m.away.score}</span></span>`}
    ${r ? `<span class="pill ${r}" aria-label="${RES[r]}">${r}</span>` : ''}</button>`;
}
const other = m => m[mine(m) === 'home' ? 'away' : 'home'];
// Alla tävlingar laget spelar i, hemmaligan först.
function comps() {
  const o = {};
  all().forEach(m => { if (m.slug) o[m.slug] = m.league; });
  return Object.keys(o).map(k => [k, o[k]]).sort((a, b) => (b[0] === team().slug) - (a[0] === team().slug));
}
const chips = (a, opts, cur) => (opts.length > 1 ? `<div class="chips">${opts.map(o => `<button class="chip" data-a="${a}" data-v="${esc(o[0])}" aria-pressed="${o[0] === cur}">${esc(o[1])}</button>`).join('')}</div>` : '');
const facts = l => `<div class="facts">${l.map(x => `<div class="fact"><b class="num">${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>`;
const per = (a, n) => (n ? (a / n).toFixed(1).replace('.', ',') : '0');
const plus = n => (n > 0 ? '+' : '') + String(n).replace('-', '−');
const league = () => all().filter(m => !isFriendly(m.slug));
const seasonName = l => { const p = l.filter(m => m.state === 'post'), o = p.filter(m => m.old).length; return !o ? 'Säsongen i siffror' : o === p.length ? 'Förra säsongen i siffror' : 'Förra och nya säsongen'; };
const seasonFacts = st => { const a = st.all; return facts([['Matcher', a.n], ['Vinster', a.w], ['Oavgjorda', a.d], ['Förluster', a.l], ['Mål per match', per(a.gf, a.n)], ['Insläppta per match', per(a.ga, a.n)], ['Hållna nollor', st.clean], ['Vinstprocent', Math.round(100 * a.w / a.n) + ' %'], ['Målskillnad', plus(a.gf - a.ga)]]); };
function trend(st) {
  const mx = Math.max(1, ...st.trend.map(x => Math.abs(x.diff)));
  return `<div class="trend">${st.trend.map(x => { const r = result(x.m), h = Math.round(34 * Math.abs(x.diff) / mx) || 3;
    return `<button data-a="match" data-v="${x.m.id}" aria-label="${esc(other(x.m).name)}: ${plus(x.diff)}"><span class="up">${x.diff >= 0 ? `<small class="num">${plus(x.diff)}</small><i class="${r}" style="height:${h}px"></i>` : ''}</span><span class="dn">${x.diff < 0 ? `<i class="${r}" style="height:${h}px"></i><small class="num">${plus(x.diff)}</small>` : ''}</span></button>`; }).join('')}</div>`;
}
const top = (key, unit, n = 5) => (data().squad || []).filter(p => key(p)).sort((a, b) => key(b) - key(a)).slice(0, n).map(p => player(p, key(p) + ' ' + unit)).join('');
const T = { goals: p => p.st.totalGoals || 0, assists: p => p.st.goalAssists || 0, cards: p => (p.st.yellowCards || 0) + (p.st.redCards || 0), apps: p => p.st.appearances || 0, shots: p => p.st.shotsOnTarget || 0 };
const formPills = l => `<span class="pills">${l.map(x => `<span class="pill ${x.r}" title="${esc(x.vs)} ${esc(x.score)}">${x.r}</span>`).join('')}</span>`;
const h2hRows = l => l.map(e => `<div class="row"><span class="when num">${esc(C.fmtDay(e.at).replace(/^\S+ /, ''))}<br>${new Date(e.at).getFullYear()}</span><span class="pair"><div class="${e.home.id === team().id ? 'us' : ''}"><span class="cut">${esc(e.home.name)}</span></div><div class="${e.away.id === team().id ? 'us' : ''}"><span class="cut">${esc(e.away.name)}</span></div></span><span class="pts num"><span>${e.home.score}</span><span>${e.away.score}</span></span></div>`).join('');
function h2hSum(l) {
  const o = { V: 0, O: 0, F: 0 };
  l.forEach(e => { const w = mine(e), a = e[w].score, b = other(e).score; o[a > b ? 'V' : a < b ? 'F' : 'O']++; });
  return `${o.V} ${o.V === 1 ? 'vinst' : 'vinster'}, ${o.O} oavgjorda, ${o.F} ${o.F === 1 ? 'förlust' : 'förluster'}`;
}

const newsRow = n => `<button class="row news ${ui.seenBefore && !ui.seenBefore[n.id] ? 'new' : ''}" data-a="open" data-v="${esc(n.url)}"><span class="grow"><h3>${esc(n.title)}</h3><p>${esc(n.src)} · ${ago(n.at)}</p></span>
  ${S.images && n.img ? `<img class="thumb" src="${esc(n.img)}" alt="" loading="lazy">` : ''}</button>`;
function tableRows(g, short) {
  const me = team().id;
  let rows = g.rows;
  if (short && rows.length > 5) { const i = Math.max(0, rows.findIndex(r => r.id === me)); const s = Math.min(Math.max(0, i - 2), rows.length - 5); rows = rows.slice(s, s + 5); }
  const c = short ? 'tr short' : 'tr';
  return `<div class="${c} hd"><span></span><span>Lag</span><span>S</span>${short ? '' : '<span>Mål</span>'}<span>+/–</span><span>P</span></div>` +
    rows.map(r => `<div class="${c} num ${r.id === me ? 'me' : ''}">${r.zone && r.id !== me ? `<i style="background:${esc(r.zone)}"></i>` : ''}<span>${r.rank}</span><span class="t">${logo(r, 20)}<span class="cut">${esc(r.name)}</span></span><span>${r.p}</span>${short ? '' : `<span>${r.gf}–${r.ga}</span>`}<span>${r.gd > 0 ? '+' : ''}${r.gd}</span><span><b>${r.pts}</b></span></div>`).join('');
}
const card = (title, body, tab) => `<section class="card"><div class="head"><h2>${title}</h2>${tab && S.tabs.indexOf(tab) >= 0 ? `<button class="more" data-a="tab" data-v="${tab}">Visa alla</button>` : ''}</div>${body}</section>`;
const empty = (h, p) => `<div class="empty"><h3>${h}</h3><p class="mute">${p}</p></div>`;
const tables = () => data().tables || {};
const inGroup = l => (l || []).filter(g => g.rows.some(r => r.id === team().id))[0];
const myGroup = () => { const t = tables(), k = [team().slug].concat(comps().map(c => c[0])).filter(x => inGroup(t[x]))[0]; return k && inGroup(t[k]); };

/* ---------- Vyer ---------- */

const V = {
  home() {
    const next = coming(), last = played(), d = data();
    const main = next[0] || last[0];
    const parts = {
      hero: () => hero(main),
      last: () => (last[0] && last[0] !== main ? card('Senaste resultat', matchRow(last[0])) : ''),
      form: () => (last.length ? card('Form', `<div class="form">${last.slice(0, 5).reverse().map(m => { const o = m[mine(m) === 'home' ? 'away' : 'home']; const r = result(m);
        return `<button data-a="match" data-v="${m.id}" aria-label="${RES[r]} mot ${esc(o.name)}"><span class="pill ${r}">${r}</span>${logo(o, 24)}<span class="num">${m.home.score}–${m.away.score}</span></button>`; }).join('')}</div>`) : ''),
      next: () => { const l = next.filter(m => m !== main).slice(0, 3); return l.length ? card('Kommande', l.map(matchRow).join(''), 'matches') : ''; },
      news: () => ((d.news || []).length ? card('Nyheter', d.news.slice(0, 4).map(newsRow).join(''), 'news') : ''),
      table: () => { const g = myGroup(); return g ? card(g.old ? 'Tabell ' + g.old : 'Tabell', tableRows(g, true), 'table') : ''; },
      squad: () => { const l = top(T.goals, 'mål'); return l && card('Bästa målskyttar', l, 'squad'); },
      assists: () => { const l = top(T.assists, 'assist'); return l && card('Flest assist', l, 'squad'); },
      cards: () => { const l = top(T.cards, 'kort'); return l && card('Flest kort', l, 'squad'); },
      out: () => { const l = (d.squad || []).filter(p => p.out).map(p => player(p)).join(''); return l && card('Skadade spelare', l, 'squad'); },
      season: () => { const st = C.teamStats(league(), team().id); return st.all.n ? card(seasonName(league()), seasonFacts(st), 'squad') : ''; },
      trend: () => { const st = C.teamStats(league(), team().id); return st.trend.length > 2 ? card('Målskillnad per match', trend(st)) : ''; },
      tv: () => (next[0] ? tvCard(next[0]) : ''),
      pre: () => {
        const m = next[0], x = m && d.pre && d.pre.id === m.id && d.pre.x;
        if (!x || m.state !== 'pre') return '';
        const w = mine(m), o = other(m), g = inGroup(tables()[m.slug]), r = g && g.rows.filter(y => y.id === o.id)[0], f = x.last[w === 'home' ? 'away' : 'home'];
        const b = (r ? `<div class="set"><span class="grow mute">Tabellplats</span><b>${r.rank}</b></div>` : '') + (f.length ? `<div class="set"><span class="grow mute">Form</span>${formPills(f)}</div>` : '') + (x.h2h.length ? `<div class="set"><span class="grow mute">Senaste ${x.h2h.length} mötena</span><span class="small" style="text-align:right">${h2hSum(x.h2h)}</span></div>` : '');
        return b ? `<section class="card"><div class="head"><h2 class="cut">Inför ${esc(o.name)}</h2><button class="more" data-a="match" data-v="${m.id}">Mer</button></div>${b}</section>` : '';
      },
    };
    const html = S.home.filter(h => h[1]).map(h => parts[h[0]]()).join('');
    return html || (S.home.some(h => h[1]) ? nothing() : `<div class="card">${empty('Startsidan är tom', 'Välj vad som ska visas under Anpassa.')}<div class="note"><button class="btn" data-a="settings">Anpassa</button></div></div>`);
  },
  matches() {
    const next = coming().concat(all().filter(m => C.isOff(m) && m.at > Date.now())).sort((a, b) => a.at - b.at), last = played();
    if (!next.length && !last.length) return nothing();
    const k = ui.matchTab || (next.length ? 'next' : 'last'), cs = comps(), c = cs.some(x => x[0] === ui.comp) ? ui.comp : '';
    const l = (k === 'next' ? next : last).filter(m => !c || m.slug === c);
    let mon = '', out = '', open = false;
    l.forEach(m => { const x = new Date(m.at).toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' });
      if (x !== mon) { out += (open ? '</section>' : '') + `<section class="card"><h2 class="month">${cap(x)}</h2>`; mon = x; open = true; } out += matchRow(m); });
    return seg('mtab', [['next', 'Kommande'], ['last', 'Resultat']], k) + (cs.length > 1 ? chips('comp', [['', 'Alla']].concat(cs), c) : '') + (l.length ? out + '</section>' : `<div class="card">${k === 'next' ? empty('Inga matcher inlagda', 'De visas här när spelschemat är klart.') : empty('Inga resultat ännu', 'De visas här efter första matchen.')}</div>`);
  },
  news() {
    const d = data(), l = d.news || [];
    if (!l.length && !d.newsAt) return nothing();
    const fail = (d.newsFail || []).length ? `<p class="stale">Kunde inte hämta från ${esc(d.newsFail.join(', '))}.</p>` : '';
    return fail + `<div class="card">${l.length ? l.map(newsRow).join('') : empty('Inga nyheter om ' + esc(team().name) + ' just nu', 'Lägg till fler källor eller sökord under Anpassa.')}</div>` + (l.length ? '' : '<button class="btn plain" data-a="newsset">Anpassa nyheter</button>');
  },
  table() {
    const t = tables(), cs = [[team().slug, C.leagueName(team().slug, 'Liga')]].concat(comps()).filter((x, i, a) => t[x[0]] && a.findIndex(y => y[0] === x[0]) === i);
    if (!cs.length) return data().at && !ui.busy ? `<div class="card">${empty('Ingen tabell', 'Källan har ingen tabell för lagets tävlingar just nu.')}</div>` : nothing();
    const c = cs.some(x => x[0] === ui.comp) ? ui.comp : (cs.filter(x => inGroup(t[x[0]]))[0] || cs[0])[0];
    const gs = t[c].slice().sort((a, b) => !!inGroup([b]) - !!inGroup([a]));
    return chips('comp', cs, c) + (gs[0].old ? `<p class="stale">Säsongen ${gs[0].old}. Den nya har inte börjat.</p>` : '') + gs.map(g => { const z = {}; g.rows.forEach(r => { if (r.zone && r.zoneText) z[r.zoneText] = r.zone; });
      return `<section class="card">${gs.length > 1 ? `<h2 class="month">${esc(g.name)}</h2>` : ''}${tableRows(g)}${Object.keys(z).length ? `<div class="legend">${Object.keys(z).map(k => `<span><i style="background:${esc(z[k])}"></i>${esc(k)}</span>`).join('')}</div>` : ''}</section>`; }).join('');
  },
  squad() {
    const l = data().squad || [], ms = all();
    if (!l.length && !ms.length) return nothing();
    const parts = [['stats', 'Statistik'], show('t:tops') && ['tops', 'Topplistor'], show('t:squad') && ['squad', 'Trupp']].filter(Boolean);
    const p = parts.some(x => x[0] === ui.part) ? ui.part : 'stats';
    return (parts.length > 1 ? seg('part', parts, p) : '') + { stats: teamPage, tops: topPage, squad: squadPage }[p](l, ms);
  },
};
function teamPage(l, ms) {
  const cs = comps(), c = cs.some(x => x[0] === ui.comp) ? ui.comp : '';
  const st = C.teamStats(ms.filter(m => (c ? m.slug === c : !isFriendly(m.slug))), team().id), a = st.all;
  const filter = cs.length > 1 ? chips('comp', [['', 'Alla tävlingar']].concat(cs), c) : '';
  if (!a.n) return filter + `<div class="card">${empty('Ingen statistik ännu', 'Den räknas fram när laget har spelat.')}</div>`;
  const hd = '<div class="tr spl hd"><span></span><span>S</span><span>V</span><span>O</span><span>F</span><span>Mål</span></div>';
  const spl = (h, x) => `<div class="tr spl num"><span>${h}</span><span>${x.n}</span><span>${x.w}</span><span>${x.d}</span><span>${x.l}</span><span>${x.gf}–${x.ga}</span></div>`;
  const rec = (h, x) => (x ? `<button class="set" data-a="match" data-v="${x.m.id}"><span class="grow"><span class="mute small">${h}</span><br>${esc(x.m.home.name)} – ${esc(x.m.away.name)}</span><b class="num">${x.m.home.score}–${x.m.away.score}</b></button>` : '');
  const line = (h, v) => `<div class="set"><span class="grow mute">${h}</span><b class="num">${v}</b></div>`;
  const body = [
    show('t:season') && card(seasonName(ms.filter(m => (c ? m.slug === c : !isFriendly(m.slug)))), seasonFacts(st)),
    show('t:split') && card('Hemma och borta', hd + spl('Hemma', st.home) + spl('Borta', st.away)),
    show('t:trend') && st.trend.length > 2 && card('Målskillnad per match', trend(st)),
    show('t:records') && card('Rekord och sviter', rec('Största vinst', st.best) + rec('Största förlust', st.worst) + line('Vinster i rad just nu', st.win) + line('Matcher i rad utan förlust', st.unbeaten) + line('Matcher utan gjort mål', st.blank) + line('Fler än 2 mål i matchen', st.over + ' av ' + a.n) + line('Båda lagen gjorde mål', st.both + ' av ' + a.n)),
    show('t:comps') && !c && cs.length > 1 && card('Per tävling', hd + cs.map(x => [x, C.teamStats(ms.filter(m => m.slug === x[0]), team().id).all]).filter(x => x[1].n).map(x => spl(esc(x[0][1]), x[1])).join('')),
  ].filter(Boolean).join('');
  return filter + (body ? body + `<p class="stale">Räknat på ${a.n} spelade matcher i källans spelschema${c ? '' : ', utan vänskapsmatcher'}.</p>` : `<div class="card">${empty('Statistiken är dold', 'Välj vad som ska visas under Anpassa.')}</div>`);
}
const topPage = () => [['Mål', T.goals, 'mål'], ['Assist', T.assists, 'assist'], ['Matcher', T.apps, 'matcher'], ['Skott på mål', T.shots, 'skott'], ['Kort', T.cards, 'kort'], ['Räddningar', p => p.st.saves || 0, 'räddningar']]
  .map(x => { const r = top(x[1], x[2], 10); return r && card(x[0], r); }).join('') || `<div class="card">${empty('Inga topplistor', 'Spelarstatistik saknas hos källan för det här laget.')}</div>`;
function squadPage(l) {
  if (!l.length) return `<div class="card">${empty('Ingen trupp', 'Truppen saknas hos källan för det här laget.')}</div>`;
  const G = { G: 'Målvakter', D: 'Försvarare', M: 'Mittfältare', F: 'Anfallare' };
  return Object.keys(G).concat('').map(k => { const p = l.filter(x => (k ? x.pos[0] === k : !G[x.pos[0]])).sort((a, b) => (+a.no || 999) - (+b.no || 999));
    return p.length ? `<section class="card"><div class="head"><h2>${G[k] || 'Övriga'}</h2></div>${p.map(x => player(x)).join('')}</section>` : ''; }).join('');
}
const player = (p, val = '') => `<button class="row" data-a="player" data-v="${esc(p.id)}"><span class="num mute" style="width:1.8rem">${esc(p.no)}</span><span class="grow"><span class="cut" style="display:block">${esc(p.name)}</span><span class="small mute">${[p.nat, p.age ? p.age + ' år' : '', p.out ? 'Skadad' : ''].filter(Boolean).map(esc).join(' · ')}</span></span>${val ? `<b class="num">${esc(val)}</b>` : ''}</button>`;
const nothing = () => (ui.busy ? '<div class="skel" style="height:200px"></div><div class="skel"></div><div class="skel"></div>' : `<div class="card">${empty('Kunde inte hämta info', 'Kontrollera anslutningen och försök igen.')}<div class="note"><button class="btn" data-a="refresh">Försök igen</button></div></div>`);
const seg = (a, opts, cur) => `<div class="seg">${opts.map(o => `<button data-a="${a}" data-v="${o[0]}" aria-pressed="${o[0] === cur}">${o[1]}</button>`).join('')}</div>`;

function draw() {
  if (WEB && ui.install) { $('#app').innerHTML = installPage(); return; }
  const t = team();
  if (!t) { $('#app').innerHTML = `<main><div class="welcome"><h1>Vilket lag håller du på?</h1><p>Välj lag, så samlas matcher, resultat och nyheter här.</p></div>${picker()}</main>`; loadPicker(); return; }
  const tabs = ['home'].concat(['matches', 'news', 'table', 'squad'].filter(x => S.tabs.indexOf(x) >= 0));
  if (tabs.indexOf(ui.tab) < 0) ui.tab = 'home';
  const d = data(), old = d.at && Date.now() - d.at > 3600e3 && !ui.busy;
  $('#app').innerHTML = `<main><header class="top"><button class="club" data-a="teams" aria-label="Byt lag, nu ${esc(t.name)}">${logo(t, 34)}<b class="cut">${esc(t.name)}</b>${ic('down', 18)}</button>
    <button class="icon ${ui.busy ? 'spin' : ''}" data-a="refresh" aria-label="Uppdatera">${ic('sync')}</button><button class="icon" data-a="settings" aria-label="Anpassa">${ic('gear')}</button></header>
    ${old ? `<p class="stale">Senast uppdaterat ${ago(d.at)}</p>` : ''}${ui.tab === 'home' ? update() : ''}${V[ui.tab]()}</main>
    ${tabs.length > 1 ? `<nav><div>${tabs.map(x => `<button class="tab" data-a="tab" data-v="${x}" ${x === ui.tab ? 'aria-current="page"' : ''}>${ic(x)}${TABS[x]}</button>`).join('')}</div></nav>` : ''}`;
}

/* ---------- Paneler ---------- */

const teamRow = x => `<button class="row" data-a="pick" data-v="${x.id}" data-l="${esc(x.slug)}">${logo(x, 30)}<span class="grow"><span class="cut" style="display:block">${esc(x.name)}</span>${x.sub ? `<span class="small mute">${esc(x.sub)}</span>` : ''}</span>${S.teams.some(y => y.id === x.id) ? '<span class="small mute">Följer</span>' : ''}</button>`;
const loaded = () => Object.keys(ui.teams).reduce((a, k) => a.concat(Array.isArray(ui.teams[k]) ? ui.teams[k].map(t => Object.assign({ sub: C.leagueName(k) }, t)) : []), []);
function pickHits() {
  const q = ui.q.trim().toLowerCase(), l = ui.teams[ui.league];
  if (q.length > 1) {
    const seen = {};
    const near = loaded().filter(x => (x.name + ' ' + (x.en || '')).toLowerCase().indexOf(q) >= 0).concat(ui.hits && ui.hits.q === q && ui.hits.l ? ui.hits.l : []).filter(x => !seen[x.id] && (seen[x.id] = 1));
    if (near.length) return `<div class="card">${near.slice(0, 60).map(teamRow).join('')}</div>`;
    if (!ui.hits || ui.hits.q !== q) return '<div class="skel"></div>';
    return `<div class="card">${ui.hits.err ? empty('Sökningen fungerade inte', 'Kontrollera anslutningen eller bläddra i listan.') : empty('Inga lag hittades', 'Prova en annan stavning eller bläddra per område.')}</div>`;
  }
  if (!l || l === 'wait') return '<div class="skel"></div>';
  if (l === 'err') return `<div class="card">${empty('Kunde inte hämta lagen', 'Kontrollera anslutningen.')}<div class="note"><button class="btn" data-a="league" data-v="${ui.league}">Försök igen</button></div></div>`;
  return `<div class="card">${l.length ? l.map(teamRow).join('') : empty('Inga lag', 'Källan har inga lag i den här tävlingen just nu.')}</div>`;
}
function picker() {
  const g = GROUPS.filter(x => x[0] === ui.group)[0];
  return `<input type="search" id="q" placeholder="Sök klubb eller land" aria-label="Sök klubb eller land" value="${esc(ui.q)}" autocomplete="off">
    <div id="browse" ${ui.q.trim().length > 1 ? 'hidden' : ''}><div class="chips">${GROUPS.map(x => `<button class="chip" data-a="group" data-v="${x[0]}" aria-pressed="${x[0] === ui.group}">${x[0]}</button>`).join('')}</div>
    <div class="chips sub">${g[1].map(x => `<button class="chip" data-a="league" data-v="${x[0]}" aria-pressed="${x[0] === ui.league}">${x[1]}</button>`).join('')}</div></div>
    <div id="hits">${pickHits()}</div>`;
}
const paintHits = () => { const h = $('#hits'); if (h) h.innerHTML = pickHits(); };
async function loadPicker(slug = ui.league) {
  if (ui.teams[slug] && ui.teams[slug] !== 'err') return;
  ui.teams[slug] = 'wait'; paintHits();
  try { ui.teams[slug] = await C.loadTeams(get, slug); } catch (e) { ui.teams[slug] = 'err'; }
  paintHits();
}
let searchT;
function search() {
  clearTimeout(searchT); paintHits();
  const q = ui.q.trim().toLowerCase();
  $('#browse').hidden = q.length > 1;
  if (q.length < 2) return;
  searchT = setTimeout(async () => {
    let r; try { r = { q, l: await C.searchTeams(get, q) }; } catch (e) { r = { q, err: true }; }
    if (ui.q.trim().toLowerCase() === q) { ui.hits = r; paintHits(); }
  }, 300);
}

const sw = (label, key, on, sub = '', dis = false) => `<button class="set ${dis ? 'off' : ''}" role="switch" aria-checked="${!!on}" data-a="sw" data-v="${key}" ${dis ? 'disabled' : ''}><span class="grow">${label}${sub ? `<br><span class="small mute">${sub}</span>` : ''}</span><span class="sw"></span></button>`;
const pick = (label, key, opts, cur) => `<div class="set col"><span>${label}</span>${seg('set:' + key, opts, cur)}</div>`;
const wordBox = (id, label, ph, words) => `<div class="set col"><span>${label}</span>${words.length ? `<div class="words">${words.map(w => `<button data-a="unword" data-k="${id}" data-v="${esc(w)}" aria-label="Ta bort ${esc(w)}">${esc(w)} ×</button>`).join('')}</div>` : ''}<form class="addrow" data-f="${id}"><input type="text" placeholder="${ph}" aria-label="${ph}" autocomplete="off"><button class="btn plain">Lägg till</button></form></div>`;

const SHEETS = {
  teams: () => ['Mina lag', `<div class="card">${S.teams.map(t => `<button class="row" data-a="use" data-v="${t.id}">${logo(t, 32)}<span class="grow cut">${esc(t.name)}</span>${t.id === team().id ? '<span class="small mute">Visas nu</span>' : ''}</button>`).join('')}</div><button class="btn" data-a="add">Lägg till lag</button>${QR ? '<button class="btn plain" data-a="share">Dela appen med QR-kod</button>' : ''}<button class="btn plain" data-a="drop">Sluta följa ${esc(team().name)}</button>`],
  share: () => ['Dela appen', `<div class="card share"><div class="qr" role="img" aria-label="QR-kod till appens installationssida">${QR}</div><p>Skanna med mobilkameran för att installera. Fungerar på iPhone och Android.</p><p class="small mute">${esc(SITE.replace('https://', ''))}</p></div>`],
  level: () => ['Hur mycket info vill du ha?', `<p class="mute">Du kan ändra allt senare under Anpassa.</p>${[['lite', 'Lite', 'Matcher, resultat och nyheter'], ['lagom', 'Lagom', 'Även form, tabell, trupp och matchstatistik'], ['allt', 'Allt', 'All statistik, startelvor, inbördes möten, sviter och topplistor']].map(x => `<button class="card pickl" data-a="level" data-v="${x[0]}"><b>${x[1]}</b><span class="mute">${x[2]}</span></button>`).join('')}`],
  player(id) {
    const p = (data().squad || []).filter(x => x.id === id)[0];
    if (!p) return ['Spelare', ''];
    const s = p.st, bio = [['Position', C.posName(p.pos)], ['Nummer', p.no], ['Land', p.nat], ['Ålder', p.age && p.age + ' år'], ['Född', p.born], ['Längd', p.cm && p.cm + ' cm'], ['Vikt', p.kg && p.kg + ' kg'], ['Status', p.out && 'Skadad']].filter(x => x[1]);
    const gk = p.pos[0] === 'G';
    const f = [['Matcher', s.appearances], ['Inhopp', s.subIns], ['Mål', s.totalGoals], ['Assist', s.goalAssists], ['Skott', s.totalShots], ['Skott på mål', s.shotsOnTarget]].concat(gk ? [['Räddningar', s.saves], ['Insläppta mål', s.goalsConceded]] : [], [['Gula kort', s.yellowCards], ['Röda kort', s.redCards], ['Offside', s.offsides], ['Regelbrott', s.foulsCommitted], ['Blivit fälld', s.foulsSuffered]]).filter(x => x[1] !== undefined);
    return [p.name, (p.has ? card('Säsongen', facts(f)) : '') + `<div class="card">${bio.map(x => `<div class="set"><span class="grow mute">${x[0]}</span>${esc(x[1])}</div>`).join('')}</div>`];
  },
  add: () => ['Välj lag', picker()],
  settings() {
    const n = S.notify, acc = S.accent === 'club' ? '' : hex(S.accent);
    const colors = ['1f7a4d', '1d5fc4', '7a3fc0', 'c2185b', 'c8372d', 'd9730d', '0f7c86', '3d4a50'];
    const parts = {
      info: () => `<section class="card"><div class="head"><h2>Hur mycket info?</h2></div><div class="set col">${seg('level', [['lite', 'Lite'], ['lagom', 'Lagom'], ['allt', 'Allt']], level())}<span class="small mute">${level() ? 'Finjustera nedanför om du vill.' : 'Egen blandning. Välj en nivå för att börja om.'}</span></div></section>
    <section class="card"><div class="head"><h2>Startsidan</h2></div>
      ${S.home.map((h, i) => `<div class="set" style="padding-right:4px"><button class="grow" role="switch" aria-checked="${h[1]}" data-a="home" data-v="${h[0]}" style="display:flex;align-items:center;gap:12px;min-height:44px"><span class="sw"></span>${HOME[h[0]]}</button>
        <button class="icon ${i ? '' : 'off'}" data-a="move" data-v="${i}" data-k="-1" ${i ? '' : 'disabled'} aria-label="Flytta upp ${HOME[h[0]]}">${ic('up', 20)}</button><button class="icon ${i < S.home.length - 1 ? '' : 'off'}" data-a="move" data-v="${i}" data-k="1" ${i < S.home.length - 1 ? '' : 'disabled'} aria-label="Flytta ner ${HOME[h[0]]}">${ic('down', 20)}</button></div>`).join('')}</section>
    <section class="card"><div class="head"><h2>Matchsidan</h2></div>${Object.keys(MATCH).map(k => sw(MATCH[k], 'm:' + k, show('m:' + k))).join('')}</section>
    <section class="card"><div class="head"><h2>Lagsidan</h2></div>${Object.keys(TEAM).map(k => sw(TEAM[k], 't:' + k, show('t:' + k))).join('')}</section>
    <section class="card"><div class="head"><h2>Flikar</h2></div>${['matches', 'news', 'table', 'squad'].map(x => sw(TABS[x], 'tab:' + x, S.tabs.indexOf(x) >= 0)).join('')}
      <div class="set col"><label for="start">Öppna appen på</label><select id="start">${['home'].concat(S.tabs).map(x => `<option value="${x}" ${x === S.start ? 'selected' : ''}>${TABS[x]}</option>`).join('')}</select></div></section>`,
      look: () => `<section class="card"><div class="head"><h2>Utseende</h2></div>
      ${pick('Tema', 'mode', [['auto', 'Auto'], ['light', 'Ljust'], ['dark', 'Mörkt'], ['black', 'Svart']], S.mode)}
      <div class="set col"><span>Färg</span><div class="dots"><button class="dot" style="background:#${clubColor(team())};color:#${inkOn(clubColor(team()))}" data-a="set:accent" data-v="club" aria-pressed="${!acc}" aria-label="Klubbens färg">Klubb</button>
        ${colors.map(c => `<button class="dot" style="background:#${c}" data-a="set:accent" data-v="${c}" aria-pressed="${acc === c}" aria-label="Färg ${c}"></button>`).join('')}
        <label class="dot" style="position:relative;${acc && colors.indexOf(acc) < 0 ? `background:#${acc};color:#${inkOn(acc)}` : 'background:var(--press)'}" ${acc && colors.indexOf(acc) < 0 ? 'aria-pressed="true"' : ''}>Egen<input type="color" id="color" value="#${acc || clubColor(team())}" aria-label="Egen färg"></label></div></div>
      ${pick('Matchtavla', 'hero', [['club', 'Färg'], ['dark', 'Mörk'], ['card', 'Neutral']], S.hero)}
      ${pick('Textstorlek', 'size', [['s', 'Liten'], ['m', 'Normal'], ['l', 'Stor']], S.size)}
      ${pick('Form', 'shape', [['round', 'Rundad'], ['sharp', 'Kantig']], S.shape)}
      ${sw('Kompakt layout', 'dense', S.dense)}${sw('Bilder i nyheter', 'images', S.images)}</section><section class="card"><div class="set"><span class="grow">Återställ utseende och info</span><button class="btn warn" data-a="reset">Återställ</button></div>${VERSION ? `<div class="set"><span class="grow mute">Version</span>${VERSION}</div>` : ''}</section>`,
      notis: () => WEB ? calendarSettings() : `<section class="card"><div class="head"><h2>Notiser</h2></div>${sw('Notiser', 'n:on', n.on, 'För alla lag du följer')}
      <div class="set col ${n.on ? '' : 'off'}"><label for="rem">Påminn före avspark</label><select id="rem" ${n.on ? '' : 'disabled'}>${[[0, 'Aldrig'], [15, '15 minuter'], [30, '30 minuter'], [60, '1 timme'], [180, '3 timmar'], [1440, '1 dag']].map(o => `<option value="${o[0]}" ${o[0] === n.reminder ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
      ${[['lineup', 'Startelvan klar'], ['start', 'Avspark'], ['goal', 'Mål'], ['half', 'Halvtid'], ['red', 'Röda kort'], ['final', 'Slutresultat'], ['change', 'Ändrade matchtider'], ['news', 'Nyheter']].map(x => sw(x[1], 'n:' + x[0], n[x[0]], '', !n.on)).join('')}
      <p class="note">Påminnelser kommer i tid. Övriga notiser kan dröja 15 minuter eller mer, eftersom telefonen bestämmer när appen får kontrollera i bakgrunden.</p></section>`,
      news: () => `<section class="card"><div class="head"><h2>Nyheter</h2></div>
      ${C.BUILTIN_SOURCES.filter(s => !s.only || S.teams.some(t => t.slug.indexOf(s.only) === 0)).map(s => sw(s.name, 'src:' + s.id, S.off.indexOf(s.id) < 0, s.note)).join('')}
      ${S.feeds.map(f => `<div class="set"><span class="grow cut">${esc(f.name)}<br><span class="small mute">${f.all ? 'Visar alla nyheter' : 'Visar bara nyheter om laget'}</span></span><button class="btn warn" data-a="unfeed" data-v="${f.id}">Ta bort</button></div>`).join('')}
      <div class="set col"><span>Lägg till RSS-flöde</span><form data-f="feed" class="addrow"><input type="url" placeholder="https://…" aria-label="Adress till RSS-flöde" autocomplete="off"><button class="btn plain">Lägg till</button></form>
        <label class="small" style="display:flex;gap:8px;align-items:center;min-height:32px"><input type="checkbox" id="feedall" style="width:20px;height:20px">Visa allt, till exempel från klubbens egen sida</label></div>
      ${wordBox('words', 'Extra sökord för ' + esc(team().name), 'Smeknamn eller spelare', team().words || [])}
      ${wordBox('block', 'Dölj nyheter som innehåller', 'Ord', S.block)}</section>`,
    };
    return ['Anpassa', seg('setpart', [['info', 'Info'], ['look', 'Utseende'], ['notis', 'Notiser'], ['news', 'Nyheter']], ui.set) + parts[ui.set]()];
  },
  match(id) {
    const m = ui.live[id] || all().filter(x => x.id === id)[0];
    if (!m) return ['Match', ''];
    const x = ui.extra[id] || {};
    const ev = ((x.events || []).length ? x.events : m.events || []).filter(e => !e.so && (e.kind === 'sub' ? show('m:subs') : show('m:events')));
    const info = [['Tävling', m.league], ['Datum', cap(C.fmtDay(m.at)) + (m.timeSet ? ' ' + C.fmtTime(m.at) : '')], ['Arena', x.venue || m.venue], ['Ort', x.city], ['Publik', x.crowd && x.crowd.toLocaleString('sv-SE')], ['Status', C.isOff(m) && 'Uppskjuten eller inställd']].filter(y => y[1]);
    const evRow = e => {
      const r = e.team !== m.home.id, mk = e.kind === 'goal' ? '<span class="boll"></span>' : e.kind === 'sub' ? '<span class="byte">⇄</span>' : e.kind === 'miss' ? '<span class="byte">×</span>' : `<span class="kort ${e.kind}"></span>`;
      const sub = e.kind === 'goal' ? (e.own ? 'självmål' : e.pen ? 'straff' : e.by ? 'assist ' + e.by : 'mål') : e.kind === 'sub' ? (e.by ? 'in för ' + e.by : 'byte') : { red: 'rött kort', yellow: 'gult kort', miss: 'missad straff' }[e.kind];
      const nm = `<span><b>${esc(e.who || 'Okänd spelare')}</b><br><span class="small mute">${esc(sub)}</span></span>`, mi = `<span class="m num mute">${esc(e.min)}</span>`;
      return `<div class="ev ${r ? 'r' : ''}">${r ? nm + mk + mi : mi + mk + nm}</div>`;
    };
    const val = (n, u) => String(Math.round(n * 10) / 10).replace('.', ',') + (u && ' ' + u);
    const statRow = r => `<div class="cmp"><div><b class="num">${val(r[1], r[3])}</b><span>${r[0]}</span><b class="num">${val(r[2], r[3])}</b></div><div class="bar"><i style="flex:${r[1]}"></i><i style="flex:${r[2]}"></i></div></div>`;
    const squadList = w => {
      const l = x.lineups[w], li = p => `<div class="lp"><span class="num mute">${esc(p.no)}</span><span class="grow">${esc(p.name)}${' <span class="boll in"></span>'.repeat(p.g)}${p.y ? ' <span class="kort yellow in"></span>' : ''}${p.r ? ' <span class="kort red in"></span>' : ''}</span>${p.off ? '<span class="small mute">utbytt</span>' : p.on ? '<span class="small mute">inbytt</span>' : ''}</div>`;
      return l.length ? `<section class="card"><div class="head"><h2>${esc(m[w].name)}</h2></div>${l.filter(p => p.start).map(li).join('')}<h3 class="subh">Avbytare</h3>${l.filter(p => !p.start).map(li).join('')}</section>` : '';
    };
    const last = x.last && show('m:form') ? ['home', 'away'].filter(w => x.last[w].length).map(w => `<div class="set"><span class="grow cut">${esc(m[w].name)}</span>${formPills(x.last[w])}</div>`).join('') : '';
    const tabs = [['over', 'Översikt'], show('m:stats') && (x.stats || []).length && ['stats', 'Statistik'], show('m:lineups') && x.lineups && ['xi', 'Elvor'], show('m:h2h') && (x.h2h || []).length && ['h2h', 'Möten']].filter(Boolean);
    const p = tabs.some(y => y[0] === ui.mpart) ? ui.mpart : 'over';
    const body = {
      over: () => (show('m:tv') && m.state !== 'post' && !C.isOff(m) ? tvCard(m) : '') + (ev.length ? card('Händelser', ev.map(evRow).join('')) : ui.sheet.load ? '<div class="skel"></div>' : '') + (last ? card('Form', last) : '') + `<div class="card">${info.map(y => `<div class="set"><span class="grow mute">${y[0]}</span><span style="text-align:right">${esc(y[1])}</span></div>`).join('')}</div>`,
      stats: () => `<div class="card">${x.stats.map(statRow).join('')}</div>`,
      xi: () => squadList(mine(m)) + squadList(mine(m) === 'home' ? 'away' : 'home'),
      h2h: () => `<section class="card"><div class="head"><h2>Tidigare möten</h2></div><p class="note" style="padding-top:0">${esc(team().name)}: ${h2hSum(x.h2h)}</p>${h2hRows(x.h2h)}</section>`,
    };
    return [m.league || 'Match', hero(m).replace('<button class="hero" data-a="match"', '<div class="hero"').replace('</button>', '</div>') + (tabs.length > 1 ? seg('mpart', tabs, p) : '') + body[p]()];
  },
};
function sheet(k, v) {
  const fresh = k !== undefined;
  if (fresh) ui.sheet = k ? { k, v, from: document.activeElement } : null;
  const el = $('#sheet');
  if (!ui.sheet) { el.innerHTML = ''; document.body.style.overflow = ''; $('#app').inert = false; return; }
  const y = el.firstChild ? el.firstChild.scrollTop : 0;
  const s = SHEETS[ui.sheet.k](ui.sheet.v);
  document.body.style.overflow = 'hidden'; $('#app').inert = true;
  el.innerHTML = `<div class="panel ${fresh ? '' : 'still'}" role="dialog" aria-modal="true" aria-label="${esc(s[0])}"><main><header class="top"><h1 class="cut">${esc(s[0])}</h1><button class="icon" data-a="close" aria-label="Stäng">${ic('close')}</button></header>${s[1]}</main></div>`;
  if (fresh) $('#sheet [data-a=close]').focus({ preventScroll: true }); else el.firstChild.scrollTop = y;
}
function back() { const b = ui.sheet && ui.sheet.back; if (b) { ui.sheet = b; sheet(); } else sheet(null); }
const redo = again => { save(); sheet(); if (again) refresh(); };

let toastT;
function toast(s) { const t = $('#toast'); t.textContent = s; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { t.className = ''; }, 3200); }

/* ---------- Webbversionen (iPhone) ---------- */

const UA = navigator.userAgent;
const IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(UA);
function startWeb() {
  const alone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let skip = false; try { skip = !!sessionStorage.getItem('skip'); } catch (e) { /* visa guiden */ }
  ui.install = !alone && !skip;
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline:', e));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ui.prompt = e; if (ui.install) draw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && team() && !ui.busy && !ui.install && Date.now() - (data().at || 0) > 120e3) refresh(); });
}
const SHARE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.5l4-4 4 4M7 10H5v11h14V10h-2"/></svg>';
const PLUS = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
function installPage() {
  const step = (n, icon, h, p) => `<li class="step"><span class="stepn">${n}</span><span class="grow"><b>${h}</b>${p ? `<br><span class="small mute">${p}</span>` : ''}</span>${icon}</li>`;
  const apk = 'https://github.com/' + REPO + '/releases/latest/download/MittLag.apk';
  const body = IOS ? `<ol class="card steps">${step(1, SHARE, 'Tryck på Dela', 'Syns inte knappen? Tryck på ••• först.')}${step(2, PLUS, 'Välj Lägg till på hemskärmen', 'Skrolla ner i listan om den inte syns.')}${step(3, '', 'Tryck på Lägg till', 'Öppna sedan Mitt Lag från hemskärmen.')}</ol>`
    : ANDROID ? `<a class="btn big1" href="${esc(apk)}">Installera appen</a><p class="small mute">Öppna filen när den är hämtad. Tillåt installation om telefonen frågar.</p>${ui.prompt ? '<button class="btn plain" data-a="pwa">Snabbinstallera utan notiser</button>' : ''}`
    : `<div class="card share"><div class="qr" role="img" aria-label="QR-kod">${QR}</div><p>Skanna med mobilen för att installera.</p></div>`;
  return `<main class="inst"><img src="ikon-192.png" width="84" height="84" alt=""><h1>Mitt Lag</h1><p class="mute">Allt om ditt favoritlag. Gratis och utan konto.</p>${body}<button class="link" data-a="skip">Fortsätt i webbläsaren</button></main>`;
}
const upcoming = () => S.teams.reduce((a, t) => a.concat((D[t.id] || {}).matches || []), []).filter((m, i, a) => m.state === 'pre' && m.timeSet && !C.isOff(m) && m.at > Date.now() && a.findIndex(x => x.id === m.id) === i);
function calendarSettings() {
  const n = upcoming().length;
  return `<section class="card"><div class="head"><h2>Påminnelser</h2></div><p class="note" style="padding-top:0">På iPhone kan appen inte skicka notiser när den är stängd. Lägg in matcherna i kalendern, så påminner den dig före avspark.</p>
    <div class="set col"><label for="rem">Påminn före avspark</label><select id="rem">${[[0, 'Ingen påminnelse'], [15, '15 minuter'], [30, '30 minuter'], [60, '1 timme'], [180, '3 timmar'], [1440, '1 dag']].map(o => `<option value="${o[0]}" ${o[0] === S.notify.reminder ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
    <div class="note">${n ? `<button class="btn" data-a="cal">Lägg till ${n} ${n === 1 ? 'match' : 'matcher'} i kalendern</button>` : 'Inga kommande matcher med klar tid.'}</div><p class="note">Gör om det när nya matcher har tillkommit eller flyttats.</p></section>`;
}
async function calendar() {
  const text = C.makeCalendar(upcoming().map(m => ({ m, where: tvShort(m).replace(/^ · /, '') })), S.notify.reminder, Date.now());
  const file = new File([text], 'mitt-lag.ics', { type: 'text/calendar' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) return await navigator.share({ files: [file] });
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}

/* ---------- Händelser ---------- */

function markSeen() { const s = {}; (data().news || []).forEach(n => { s[n.id] = 1; }); ui.seenBefore = Object.keys(s).length ? s : null; }
function useTeam(id) { S.current = id; ui.matchTab = ''; ui.comp = ''; markSeen(); sheet(null); save(); scrollTo(0, 0); refresh(); }

const A = {
  tab(v) { ui.tab = v; draw(); scrollTo(0, 0); },
  mtab(v) { ui.matchTab = v; draw(); },
  refresh() { if (!ui.busy) refresh(true); },
  settings() { sheet('settings'); }, skip() { ui.install = false; try { sessionStorage.setItem('skip', '1'); } catch (e) { /* frågar igen nästa gång */ } draw(); if (team()) refresh(); },
  async pwa() { if (ui.prompt) { ui.prompt.prompt(); const r = await ui.prompt.userChoice; ui.prompt = null; if (r.outcome === 'accepted') toast('Mitt Lag läggs på hemskärmen'); draw(); } },
  cal: calendar, share() { sheet('share'); }, newsset() { ui.set = 'news'; sheet('settings'); }, teams() { sheet('teams'); }, close() { back(); },
  add() { ui.q = ''; sheet('add'); loadPicker(); },
  use: useTeam,
  open(v) { if (/^https:\/\//.test(v)) { if (NATIVE) Browser.open({ url: v }); else window.open(v, '_blank', 'noopener'); } },
  group(v) { ui.group = v; A.league(GROUPS.filter(g => g[0] === v)[0][1][0][0]); },
  league(v) {
    ui.league = v; if (ui.teams[v] === 'err') delete ui.teams[v];
    const pos = Array.from(document.querySelectorAll('#browse .chips')).map(x => x.scrollLeft);
    if (ui.sheet) sheet(); else draw();
    const c = document.querySelectorAll('#browse .chips');
    c[0].scrollLeft = pos[0] || 0; c[1].scrollLeft = c[1].querySelector('[aria-pressed=true]').previousElementSibling ? pos[1] || 0 : 0;
    loadPicker();
  },
  comp(v) { ui.comp = v; draw(); }, part(v) { ui.part = v; draw(); scrollTo(0, 0); }, mpart(v) { ui.mpart = v; sheet(); }, setpart(v) { ui.set = v; sheet(); $('.panel').scrollTop = 0; },
  player(v) { const b = ui.sheet; sheet('player', v); ui.sheet.back = b; },
  level(v) { setLevel(v); if (ui.sheet.k === 'level') { sheet(null); save(); } else redo(); },
  pick(v, el) {
    const t = loaded().concat((ui.hits && ui.hits.l) || []).filter(x => x.id === v).sort((a, b) => (b.slug === el.dataset.l) - (a.slug === el.dataset.l))[0];
    const first = !S.teams.length;
    if (!S.teams.some(x => x.id === v)) { const n = Object.assign({}, t); delete n.sub; S.teams = S.teams.concat(n); }
    ui.q = ''; ui.tab = 'home';
    ui.fix = C.loadTeam(get, S.teams.filter(x => x.id === v)[0]).then(n => { S.teams = S.teams.map(x => (x.id === v ? Object.assign(n, { words: x.words }) : x)); save(); }, () => {});
    useTeam(v);
    if (first) sheet('level');
  },
  async match(id) {
    const m = all().filter(x => x.id === id)[0];
    sheet('match', id);
    ui.mpart = '';
    if (!m) return;
    ui.sheet.load = true; sheet();
    await Promise.all([
      m.state !== 'pre' && C.loadLive(get, m).then(l => { if (l) ui.live[id] = l; }, () => {}),
      C.loadSummary(get, m).then(x => { ui.extra[id] = x; }, () => {}),
    ]);
    if (ui.sheet && ui.sheet.k === 'match' && ui.sheet.v === id) { ui.sheet.load = false; sheet(); }
  },
  home(v) { S.home = S.home.map(h => (h[0] === v ? [v, !h[1]] : h)); redo(); },
  move(v, el) { const i = +v, j = i + +el.dataset.k, h = S.home.slice(); [h[i], h[j]] = [h[j], h[i]]; S.home = h; redo(); },
  async sw(v) {
    let [a, b] = v.split(':');
    const flip = l => (l.indexOf(b) >= 0 ? l.filter(x => x !== b) : l.concat(b));
    if (!b) S[a] = !S[a];
    if (a === 'm' || a === 't') { b = a + ':' + b; S.hide = flip(S.hide); }
    if (a === 'tab') { S.tabs = flip(S.tabs); if (S.start !== 'home' && S.tabs.indexOf(S.start) < 0) S.start = 'home'; }
    if (a === 'src') { S.off = flip(S.off); return redo(true); }
    if (a === 'n') {
      if (b === 'on' && !S.notify.on && NATIVE) {
        const p = await LocalNotifications.requestPermissions();
        if (p.display !== 'granted') return toast('Tillåt notiser för Mitt Lag i telefonens inställningar.');
      }
      S.notify = Object.assign({}, S.notify, { [b]: !S.notify[b] });
      reminders();
    }
    redo();
  },
  unfeed(v) { S.feeds = S.feeds.filter(f => f.id !== v); Object.keys(D).forEach(k => { D[k].news = (D[k].news || []).filter(n => n.sid !== v); }); redo(); },
  unword(v, el) { const k = el.dataset.k; if (k === 'block') S.block = S.block.filter(w => w !== v); else setWords((team().words || []).filter(w => w !== v)); redo(true); },
  drop() {
    const t = team();
    if (!confirm('Sluta följa ' + t.name + '?')) return;
    S.teams = S.teams.filter(x => x.id !== t.id); delete D[t.id]; store.set('data', D); reminders();
    if (S.teams.length) useTeam(S.teams[0].id); else { S.current = ''; sheet(null); save(); }
  },
  reset() {
    if (!confirm('Återställa utseende, startsida och flikar?')) return;
    ['mode', 'accent', 'hero', 'size', 'dense', 'shape', 'images', 'home', 'tabs', 'hide', 'start'].forEach(k => { S[k] = DEFAULTS[k]; }); redo();
  },
};
const setWords = w => { const id = team().id; S.teams = S.teams.map(t => (t.id === id ? Object.assign({}, t, { words: w }) : t)); };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const a = el.dataset.a, v = el.dataset.v;
  if (a.indexOf('set:') === 0) { S[a.slice(4)] = v; redo(); } else A[a](v, el);
  if (ui.sheet && document.activeElement === document.body) { const s = `[data-a="${a}"][data-v="${CSS.escape(v || '')}"]`; const n = $('#sheet ' + s); if (n) n.focus({ preventScroll: true }); }
});
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; search(); } });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'color') { S.accent = t.value.slice(1); redo(); }
  if (t.id === 'start') { S.start = t.value; save(false); }
  if (t.id === 'rem') { S.notify = Object.assign({}, S.notify, { reminder: +t.value }); save(false); reminders(); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const k = e.target.dataset.f, inp = e.target.querySelector('input'), v = inp.value.trim();
  if (!v) return;
  if (k === 'block') { if (S.block.indexOf(v) < 0) S.block = S.block.concat(v); return redo(true); }
  if (k === 'words') { const w = team().words || []; if (w.indexOf(v) < 0) setWords(w.concat(v)); return redo(true); }
  if (k === 'feed') {
    if (!/^https:\/\/\S+\.\S+/.test(v)) return toast('Adressen ska börja med https://');
    if (S.feeds.some(f => f.url === v)) return toast('Flödet finns redan.');
    const showAll = $('#feedall').checked;
    toast('Kontrollerar flödet …');
    try {
      const xml = await get(v), host = v.replace(/^https:\/\/(www\.)?/, '').split('/')[0];
      if (!C.parseFeed(xml, { id: 'x', name: 'x' }).length) return toast('Inga nyheter hittades på adressen.');
      S.feeds = S.feeds.concat({ id: 'f' + C.hash(v), name: host, url: v, all: showAll });
      toast('Tillagt'); redo(true);
    } catch (err) { toast(WEB ? 'Flödet går inte att läsa i webbversionen.' : 'Flödet kunde inte hämtas.'); }
  }
});
// Bilder som inte kan hämtas ersätts av lagets förkortning.
document.addEventListener('load', e => { if (e.target.parentNode && e.target.parentNode.classList && e.target.parentNode.classList.contains('logo')) e.target.parentNode.classList.add('ok'); }, true);
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && ui.sheet) back(); });

let y0 = null;
document.addEventListener('touchstart', e => { y0 = !ui.sheet && scrollY <= 0 ? e.touches[0].clientY : null; }, { passive: true });
document.addEventListener('touchend', e => { if (y0 !== null && scrollY <= 0 && e.changedTouches[0].clientY - y0 > 110 && team()) A.refresh(); y0 = null; }, { passive: true });

if (NATIVE) {
  App.addListener('backButton', () => { if (ui.sheet) back(); else if (ui.tab !== 'home' && team()) A.tab('home'); else App.minimizeApp(); });
  App.addListener('resume', async () => { markSeen(); await pullRunner(); refresh(); });
}
setInterval(() => { if (!document.hidden && team() && !ui.busy) live(); }, 30000);

if (WEB) startWeb();
theme(); markSeen(); draw();
pullRunner().then(() => { draw(); if (team() && !ui.install) refresh(); checkUpdate(); });
checkRights();
