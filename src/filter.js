// Barnfilter för rubriker. Används både när rubrikerna hämtas (feeds.mjs) och en gång till i appen.
// Hellre för strängt än för släppt: en rubrik visas bara om den handlar om fotboll OCH inte innehåller något stoppord.

// å, ä, ö och accenter blir a och o, så att listorna kan skrivas utan dem.
const plain = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff\u00ad]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/æ/g, 'a').replace(/ß/g, 'ss');

// Stoppas var de än står i ett ord, så att även sammansatta ord fångas.
const ANYWHERE = [
  // våld, brott och olyckor
  'vald', 'misshand', 'slagsmal', 'brak', 'mord', 'dodad', 'dodlig', 'dodsf', 'dodsh', 'dodso', 'avlid', 'omkom', 'murder', 'killed', 'killer', 'killing', 'stabb', 'kniv', 'knife', 'skjutn', 'ihjal', 'shooting', 'gunman', 'pistol', 'vapen', 'weapon', 'bomb', 'terror', 'explosion',
  'polis', 'police', 'arrest', 'gripen', 'gripna', 'haktad', 'haktn', 'atalad', 'atalas', 'aklag', 'domstol', 'rattega', 'fangels', 'prison', 'jailed', 'brottsl', 'brottm', 'kriminal', 'criminal', 'crime', 'bedrag', 'fraud', 'burglar', 'robbed', 'robber', 'stold', 'kidnap', 'gisslan', 'hostage', 'utpress', 'blackmail', 'dodshot', 'threat', 'hotad', 'hotas', 'lawsuit', 'stamning', 'korrupt', 'corrupt', 'mutor', 'briber',
  'olyck', 'accident', 'crash', 'tragi', 'tragedy', 'begravn', 'funeral', 'cancer', 'tumor', 'hjartat', 'hjartst', 'cardiac', 'collapse', 'kollaps', 'blood', 'mourn', 'grief', 'dementia', 'demens',
  // sex och övergrepp
  'sexu', 'sexis', 'sexbr', 'valdta', 'raped', 'rapist', 'porn', 'naken', 'nakna', 'naked', 'prostitu', 'bordell', 'brothel', 'escort', 'trakasser', 'harass', 'overgrepp', 'abuse', 'assault', 'groomin', 'pedof', 'paedo', 'otrohet', 'otrogen', 'affair', 'mistress', 'onlyfans',
  // droger, alkohol och tobak
  'narkot', 'drogpa', 'droger', 'knark', 'cocaine', 'kokain', 'cannabis', 'marijuana', 'heroin', 'doping', 'dopad', 'steroid', 'lustgas', 'nitrous', 'alkohol', 'alcohol', 'berusad', 'drunk', 'rattfyll', 'champagne', 'whisky', 'vodka', 'cigar', 'tobak', 'tobacco', 'smoking', 'rokning', 'vaping',
  // spel om pengar
  'betting', 'bettin', 'gambl', 'casino', 'kasino', 'oddset', 'spelbolag', 'speltips', 'stryktips', 'jackpot', 'bookmak', 'lotter', 'poker', 'sportsbook', 'accumulator', 'spelmissbruk', 'best bets',
  // hat, krig och läktarvåld
  'rasis', 'racis', 'homofob', 'homophob', 'transfob', 'transphob', 'nazis', 'fascis', 'hitler', 'antisemit', 'islamofob', 'islamophob', 'xenophob', 'diskrimin', 'discriminat', 'hatbrott', 'hatred', 'extremis', 'apljud', 'monkey', 'invasion', 'massak', 'massacre', 'genocid', 'folkmord', 'hamas', 'riot', 'upplopp', 'hooligan', 'huligan', 'ultras', 'pyrotek', 'bengaler', 'protest',
  // psykisk ohälsa
  'sjalvm', 'sjalvsk', 'suicid', 'self-harm', 'depress', 'angest', 'anxiety', 'mental health', 'psykisk', 'atstorn', 'eating disorder', 'missbruk', 'addict',
  // svordomar och skandaler
  'javl', 'javla', 'helvete', 'skitsn', 'knull', 'fuck', 'bullshit', 'bitch', 'bastard', 'asshole', 'wanker', 'idiot', 'skandal', 'scandal', 'skilsm', 'divorce', 'rasande', 'furious', 'utskald', 'forned', 'humiliat', 'disgust', 'vidrig', 'viagra',
];
// Stoppas bara som hela ord.
const WORDS = ['dod', 'doda', 'dog', 'dor', 'dodde', 'dead', 'death', 'deaths', 'die', 'dies', 'died', 'dying', 'kill', 'kills', 'stab', 'gun', 'guns', 'shot', 'krig', 'kriget', 'war', 'wars', 'hot', 'hat', 'hate', 'hated', 'hates', 'court', 'trial', 'charged', 'charges', 'jail', 'guilty', 'skyldig', 'domd', 'domda', 'doms', 'grips', 'greps', 'brott', 'ran', 'ranad', 'rob', 'theft', 'stolen', 'sued', 'sues', 'suing', 'missing', 'forsvunnen',
  'sex', 'sexy', 'rape', 'nude', 'nudes', 'nudist', 'strip', 'stripper', 'drug', 'drugs', 'drog', 'weed', 'ol', 'olen', 'beer', 'beers', 'vin', 'vinet', 'wine', 'gin', 'rom', 'pub', 'booze', 'drink', 'drinks', 'drinking', 'full', 'bakfull', 'rok', 'roker', 'roka', 'smoke', 'snus', 'vape', 'vapes',
  'bet', 'bets', 'odds', 'tippa', 'spelar bort', 'stake', 'trav', 'atg', 'slur', 'slurs', 'kiss', 'nazi', 'gaza', 'isis',
  'skit', 'fitta', 'fittor', 'kuk', 'hora', 'horor', 'bog', 'shit', 'crap', 'ass', 'arse', 'arsehole', 'piss', 'pissed', 'hell', 'damn', 'bloody', 'dick', 'cock', 'pussy', 'slut', 'whore', 'boobs', 'tits', 'penis', 'vagina', 'tarta', 'attacked', 'attackerad', 'attackerades', 'fight', 'fights', 'fighting', 'brawl', 'punch', 'punched', 'slog till', 'spit', 'spat', 'spottade', 'blod', 'sorg', 'sorgen', 'forlust i familjen', 'tears', 'tarar', 'fury', 'rage', 'boycott', 'bojkott', 'politik', 'trump', 'putin'];

// Minst ett av de här fotbollsorden måste finnas med.
const TOPIC = new RegExp('(?:^|[^a-z0-9])(?:' + [
  'match', 'mal(?:et|en|vakt\\w*|skytt\\w*|lost|kung\\w*)?(?![a-z])', 'vann', 'vinner', 'vinst\\w*', 'seger\\w*', 'segrar', 'forlor\\w*', 'forlust\\w*', 'oavgjor\\w*', 'kryss\\w*', 'derby\\w*', 'final\\w*', 'semifinal\\w*', 'kvartsfinal\\w*', 'cup\\w*', 'liga\\w*', 'allsvensk\\w*', 'superettan', 'landslag\\w*', 'turnering\\w*', 'grupp\\w*', 'lott\\w*', 'premiar\\w*', 'sasong\\w*', 'traning\\w*', 'trana\\w*', 'tranar\\w*', 'huvudtranar\\w*', 'sportchef\\w*', 'kapten\\w*', 'startelva\\w*', 'trupp\\w*', 'uttag\\w*', 'debut\\w*', 'comeback\\w*', 'tillbaka',
  'varva\\w*', 'varvn\\w*', 'forlang\\w*', 'kontrakt\\w*', 'overgang\\w*', 'lana\\w*', 'utlanad\\w*', 'lamna\\w*', 'klar for', 'klart', 'klara', 'nyforvarv\\w*', 'bud', 'budat', 'jaga\\w*', 'intress\\w*', 'aktuell\\w*', 'anslut\\w*', 'presenter\\w*', 'officiellt', 'tar over', 'forsvarar\\w*', 'mittfalt\\w*', 'anfallar\\w*', 'ytter\\w*', 'back(?:en|ar)?(?![a-z])', 'talang\\w*', 'skada\\w*', 'rehab\\w*', 'arena\\w*', 'matchtroj\\w*', 'troja\\w*', 'tabell\\w*', 'poang\\w*', 'frispark\\w*', 'horn\\w*', 'straff(?:en|ar)?(?![a-z])',
  'goal\\w*', 'win', 'wins', 'winning', 'won', 'beat', 'beats', 'victory', 'draw', 'draws', 'loss', 'defeat\\w*', 'league\\w*', 'season\\w*', 'squad\\w*', 'line-?up\\w*', 'coach\\w*', 'manager\\w*', 'captain\\w*', 'keeper\\w*', 'goalkeeper\\w*', 'midfield\\w*', 'striker\\w*', 'forward\\w*', 'winger\\w*', 'defen[cd]e\\w*', 'transfer\\w*', 'sign', 'signs', 'signed', 'signing\\w*', 'loan\\w*', 'contract\\w*', 'extend\\w*', 'deal\\w*', 'join\\w*', 'move', 'target\\w*', 'clean sheet\\w*', 'table', 'points', 'penalt\\w*', 'title race', 'title', 'fixture\\w*', 'preview\\w*', 'profile', 'training', 'stadium', 'kit', 'player\\w*', 'injur\\w*', 'return\\w*',
].join('|') + ')');

const esc = s => s.replace(/[-.*+?^${}()|[\]\\]/g, '\\$&');
const WORD_RE = new RegExp('(?:^|[^a-z0-9])(?:' + WORDS.map(esc).join('|') + ')(?![a-z0-9])');

export function blocked(text) {
  const t = plain(text);
  // "k.n.i.v" och "f*ck" ska inte gå att smyga förbi.
  const tight = t.replace(/\b\w(?:[.*_-]\w)+\b/g, m => m.replace(/[.*_-]/g, ''));
  return ANYWHERE.some(w => t.indexOf(w) >= 0 || tight.indexOf(w) >= 0) || WORD_RE.test(t) || WORD_RE.test(tight) || /\w[*$@#]+\w/.test(t);
}
// context är artikelns ingress. Den visas aldrig, men får rubriken att stoppas om den tar upp något olämpligt.
export function okHeadline(title, context = '') {
  if (typeof title !== 'string' || title.length < 12 || title.length > 150) return false;
  // Citat, länkar, taggar och emojier släpps inte igenom.
  if (/["”“»«<>{}@#\\]|https?:|www\.|\d\+|[\u{1F000}-\u{1FAFF}\u2600-\u27bf]/u.test(title)) return false;
  if (!/^[\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}|+£€$]+$/u.test(title)) return false;
  return !blocked(title) && !blocked(context) && TOPIC.test(plain(title));
}
