// Körs av telefonen när appen är stängd (var 15:e minut eller mer sällan).
import { check } from './core.js';

const read = key => {
  try { const v = CapacitorKV.get(key); return v && v.value ? JSON.parse(v.value) : null; } catch (e) { return null; }
};
const write = (key, val) => CapacitorKV.set(key, JSON.stringify(val));
const get = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
};

addEventListener('check', async (resolve, reject) => {
  try {
    const cfg = read('cfg');
    if (cfg && cfg.teams && cfg.teams.length) {
      const r = await check(get, cfg, read('state') || {}, Date.now());
      write('state', r.state);
      if (r.notes.length) CapacitorNotifications.schedule(r.notes.slice(0, 8).map(n => ({ id: n.id, title: n.title, body: n.body, autoCancel: true })));
    }
    resolve();
  } catch (e) { reject(e); }
});

// Appen skickar hit sina inställningar och vad användaren redan har sett.
addEventListener('save', (resolve, reject, args) => {
  try {
    if (args.cfg) CapacitorKV.set('cfg', args.cfg);
    if (args.settings) CapacitorKV.set('settings', args.settings);
    if (args.state) CapacitorKV.set('state', args.state);
    resolve();
  } catch (e) { reject(e); }
});

addEventListener('pull', (resolve, reject) => {
  try { resolve({ state: JSON.stringify(read('state')), settings: JSON.stringify(read('settings')) }); } catch (e) { reject(e); }
});
