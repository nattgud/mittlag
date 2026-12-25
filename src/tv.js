// Var en match visas lagligt i Sverige. Uppgifterna ligger i rights.json och kan uppdateras i repot utan ny app.
import bundled from './rights.json';

let R = bundled;
export const FREE = { all: 'Gratis', some: 'Vissa matcher gratis', none: 'Kräver abonnemang', check: 'Kan kosta', '': 'Ej bekräftat' };

export function valid(r) {
  try {
    return typeof r.checked === 'string' && Object.keys(r.services).every(k => /^https:\/\//.test(r.services[k][1])) &&
      r.rules.every(x => Array.isArray(x.in) && x.free in FREE && x.until && x.on.every(k => r.services[k])) && r.fallback.on.every(k => r.services[k]);
  } catch (e) { return false; }
}
// Bara nyare uppgifter än de inbyggda används.
export function useRights(r) { if (valid(r) && r.checked >= bundled.checked) { R = r; return true; } return false; }

export function whereToWatch(m) {
  const day = new Date(m.at).toISOString().slice(0, 10);
  const hit = R.rules.filter(x => x.in.indexOf(m.slug) >= 0 && (!x.team || x.team === m.home.id || x.team === m.away.id) && (!x.from || day >= x.from) && day <= x.until)[0];
  const x = hit || R.fallback;
  return { free: hit ? hit.free : '', label: FREE[hit ? hit.free : ''], note: x.note || '', on: x.on.map(k => ({ name: R.services[k][0], url: R.services[k][1] })), checked: R.checked, country: R.country };
}
