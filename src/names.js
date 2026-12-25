// Känner igen lagets namn i rubriker.
const NICK = {
  'ifk göteborg': ['Blåvitt', 'Blåvita'], 'malmö ff': ['MFF'], 'hammarby if': ['Bajen'],
  'djurgården': ['DIF'], 'manchester united': ['Man United', 'Man Utd'],
  'manchester city': ['Man City'], 'tottenham hotspur': ['Tottenham', 'Spurs'],
  'paris saint-germain': ['PSG'], 'bayern munich': ['Bayern München'], 'internazionale': ['Inter'],
  'ac milan': ['Milan'], 'sweden': ['Sverige', 'Blågult', 'landslaget'],
};
const AFFIX = ['fc', 'ff', 'if', 'ifk', 'bk', 'ik', 'aif', 'is', 'sk', 'cf', 'afc', 'ac', 'sc'];

const isWord = c => !!c && (c.toLowerCase() !== c.toUpperCase() || (c >= '0' && c <= '9'));

export function aliases(team) {
  const base = team.name.replace(/ dam$/, '');
  const out = [base];
  if (team.en) out.push(team.en);
  const parts = base.split(' ');
  const core = parts.filter(p => AFFIX.indexOf(p.toLowerCase()) < 0).join(' ');
  if (core.length >= 4 && parts.length > 1) out.push(core);
  (NICK[(team.en || base).toLowerCase()] || []).forEach(n => out.push(n));
  return out.filter((v, i) => v && out.indexOf(v) === i);
}

// Helordsträff, men tillåter genitiv: "Djurgårdens", "AIK:s".
export function mentions(text, words) {
  const t = text.toLowerCase();
  return words.some(w => {
    const n = w.trim().toLowerCase();
    if (!n) return false;
    for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) {
      if (isWord(t[i - 1])) continue;
      let e = i + n.length;
      if (t[e] === 's') e++;
      if (!isWord(t[e])) return true;
    }
    return false;
  });
}

