// Barnfilter för rubriker. Används både när rubrikerna hämtas (feeds.mjs) och en gång till i appen.
// En rubrik visas om den handlar om fotboll och varken rubriken eller artikelns ingress innehåller ett förbjudet ord.

import { GROVA } from './grova.js';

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
  // övrigt som läckte i test
  'skottloss', 'gunfire', 'missil', 'drone', 'dronar', 'teargas', 'targas', 'benpipa', 'benbrott', 'horror', 'ruskig', 'blodig', 'seizure', 'drown', 'drunkn', 'stortad', 'krasch', 'livlos', 'passes away', 'passed away', 'goes down', 'hospital', 'sjukhus', 'alleg', 'investigat', 'misconduct', 'utnyttj', 'utsatt', 'anmal', 'misstank', 'anklag', 'suspected', 'accus', 'banned sub', 'cartel', 'kartell', 'gangster', 'gangkrim', 'violen', 'headbutt', 'beaten up', 'nightclub', 'nattklubb', 'krogk', 'krogb', 'party', 'festade', 'pilsner', 'booze', 'bikini', 'underklad', 'lingerie', 'dating', 'dejt', 'flickvan', 'girlfriend', 'rokte pa', 'matchfix', 'match-fix', 'predict', 'odds', 'bonus', 'krypto', 'crypto', 'bitcoin', 'gossip', 'papers:', 'quiz', 'moron', 'loser', 'sexig', 'skitm', 'inbrott', 'gravid', 'pregnan', 'fjoll', 'mongo ', 'retard', 'stunts', 'zigen', 'hakkors', 'swastik', 'koma ', 'tortyr', 'torter', 'tortur', 'svalt', 'krakt', 'vomit', 'corpse', 'begravt', 'massage', 'kukig', 'fvck', 'phuck', 'shit', 'n-ord', 'flares', 'boo ', 'wtf',
  'pakord', 'brande ', 'burgl', 'burnt', 'on fire', 'set fire', 'slapped', 'slaps ', 'skjuten', 'till dods', 'jailbreak', 'hanad', 'mocked', 'hurl', 'fick stryk', 'fick en small', 'behead', 'feud', 'lurad', 'lurade', 'shisha', 'topless', 'stripp', 'cheat', 'snusk', 'deported', 'deportation', 'gassed', 'skattehar', 'skattebrott', 'unconscious', 'medvetslos', 'gatt bort', 'gick bort', 'somnat in', 'illness', 'sjukdom', 'tuppade', 'svimma', 'trampled', 'win big', 'gratisspel', 'free bet', 'vadslag', 'ansvarsfullt', 'tillbaka om laget', 'ratt rad', 'rumpa', 'groin', 'soldat', 'soldier', 'militar', 'military', 'missile', 'attentat', 'earthquake', 'jordbavning', 'urinat', 'flashes', 'fortkor', 'speeding', 'slaktar', 'on the run', 'steamy', 'kvavas', 'choke', 'throat', 'bitten', 'grishuvud', 'execut', 'avratt', 'framfor taget', 'raided', 'masked m', 'roulette', 'hunger strike', 'weight loss', 'het sang', 'clown', 'cunning', 'ape gest', 'hanged', 'hangd', 'hepatit', 'kondom', 'condom', 'satanis', 'milf', 'fans clash', 'clashes', 'life support', 'amput', 'loses finger', 'loses leg', 'effigy', 'beaten after', 'been beaten by', 'referee beaten', 'domaren slagen', 'slagen blodig', 'livshot', 'overdos', 'drugg', 'hiv ', 'abort', 'miscarr', 'missfall', 'toalett', 'bajs', 'porr', 'erotik', 'erotic', 'orgasm', 'kissing', 'romp', 'taliban', 'migrant', 'refugee', 'flykting',
  'attacke', 'spottade', 'rokte', 'satsade pengar', 'spelar du pa', 'experternas tips', 'tips and', 'i bonus', 'party night', 'krogkval', 'domestic v', 'fans injured', 'benet av', 'breaks leg', 'broken leg', 'minute\'s silence', 'tyst minut', 'utsatt av', 'barn dog', 'sjukt', 'i ratten', 'frias', 'fired after', 'sacked over', 'model after',
  // våld och skador, bredare
  'glassed', 'mugged', 'mugging', 'electrocut', 'lightning', 'blixtned', 'crushed by', 'slain', 'strangl', 'strypt', 'strypgrepp', 'mauled', 'machete', 'svard', ' sword', 'blade', 'skallade', 'skallning', 'kastade stol', 'slangde glas', 'kastade flask', 'throw bottles', 'bottles', 'glasflask', 'slog mig', 'slog henne', 'slog honom', 'sparkade ner', 'ihjal', 'slagen', 'nedslagen', 'nerslagen', 'misshandl', 'ranforsok', 'ranad', 'rador', 'tjuv', 'thief', 'thieves', 'thug', 'mobb', 'bully', 'bullied', 'maffia', 'mafia', 'gangst', 'gangkrig', 'gangmed', 'beskjut', 'skott mot', 'skots', 'granat', 'grenade', 'dynamit', 'arson', 'mordbrand', 'brann ner', 'eldade', 'eldsv', 'inferno', 'mowed down', 'run over', 'pakor', 'overkor', 'bilol', 'stung by', 'bled ', 'bleeding', 'bloder', 'bloded', 'pulp', 'perish', 'fatal', 'livsfar', 'livlos', 'livet av', 'dodshj', 'euthan', 'dodad', 'dodar', 'dodsk', 'dodsb', 'doende', 'deceased', 'late father', 'orphan', 'morgue', 'coffin', 'kista', 'obduk', 'autopsy', 'corpse', ' lik ', 'skelett', 'overfall', 'ambush', 'bakhall', 'hooded', 'storm training', 'foll fran', 'fell from', 'electric shock', 'fire at', 'torched', 'poison', 'forgift', 'snatched', 'bortrov', 'trafficking', 'manniskohand', 'slavery', 'slaveri', 'war crime', 'krigsf', 'airstrike', 'flyganfall', 'shelling', 'troops', 'hostil', 'coup ', 'execution', 'lynch', 'whipped', 'piska', 'scuffle', 'handgem', 'tumult', 'kaos pa laktar', 'fan violence', 'crowd trouble', 'disorder',
  // rättsväsende
  'detained', 'custody', 'anhall', 'facing jail', 'behind bars', 'sentenc', 'convict', 'brottsutred', 'forundersok', 'husrannsak', 'razzia', 'handboj', 'handcuff', 'bail', 'tax evas', 'over tax', 'skattefus', 'smuggl', 'stulen', 'stulna', 'stulit', 'steal', 'scam', 'svindl', 'penningtv', 'launder', 'perjur', 'vittne', 'witness', 'offender', 'forovare', 'inmate', 'intern pa', 'restraining', 'kontaktforbud',
  // sex och kropp, bredare
  'samlag', 'intimate', 'intima bild', 'nakenc', 'blottade', 'blottar', 'exposed himself', 'indecent', 'lewd', 'tafs', 'grope', 'antast', 'ofreda', 'valdfor', 'vardslos ovarsam', 'consent', 'samtycke', 'cleavage', 'undress', 'love child', 'love rat', 'affar med', 'seduc', 'forfor', 'hooker', 'glamour model', 'sexting', 'nakenbild', 'brost', 'breast', 'genital', 'konsorg', 'testik', 'testicl', 'underw', 'kalsong', 'trosor', 'swinger', 'fetish', 'threesome', 'one-night', 'engangsl', 'steamy', 'raunchy', 'sleazy', 'saucy', 'fleshlight', 'escorts',
  // droger och alkohol, bredare
  'snort', 'sniff', 'hasch', 'hash ', 'amfetamin', 'amphetamin', 'ecstasy', 'ketamin', 'opioid', 'fentanyl', 'tramadol', 'laughing gas', 'smelling salt', 'booz', 'drack', 'dricka sig', 'redlos', 'aspack', 'onykter', 'nykter', 'sober', 'hungover', 'hangover', 'baksmall', 'bender', 'boozing', 'tequila', ' sprit', 'starksprit', 'snaps', 'cognac', 'brewer', 'bryggeri', 'nikotin', 'nicotine', 'joint ', 'overdos', 'dealer', 'langare', 'langning',
  // pengaspel, bredare
  'dubbla pengarna', 'spela 1', 'spela 2', 'spela 5', 'insattning', 'deposit', 'wager', 'punter', 'tipster', 'free spins', 'freespins', 'bankid', 'spelpaus', 'stodlinjen', 'gamble', 'handicap', 'storvinst pa', 'miljonvinst', 'trisslott', 'bingo', 'roulett', 'blackjack', 'bandit',
  // äckligt
  'vomer', 'kraks', 'spyr', 'spydde', 'spytt', 'puke', 'diarr', 'pissa', 'kissade', 'kissat', 'urine', 'feces', 'avforing',
  // psykisk ohälsa
  'sjalvm', 'sjalvsk', 'suicid', 'self-harm', 'depress', 'angest', 'anxiety', 'mental health', 'psykisk', 'atstorn', 'eating disorder', 'missbruk', 'addict',
  // svordomar och skandaler
  'javl', 'javla', 'helvete', 'skitsn', 'knull', 'fuck', 'bullshit', 'bitch', 'bastard', 'rasist', 'bogar', 'bogjav', 'cp-', 'horunge', 'kukhuv', 'faggot', 'nigg', 'svartskall', 'blatte', 'tjock', 'fatso', 'ugly', 'asshole', 'wanker', 'idiot', 'skandal', 'scandal', 'skilsm', 'divorce', 'rasande', 'furious', 'utskald', 'forned', 'humiliat', 'disgust', 'vidrig', 'viagra',
];
// Stoppas bara som hela ord.
const WORDS = [...GROVA, 'for as', 'ett as', 'raid', 'raids', 'ransom', 'gun', 'blade', 'blast', 'blasts', 'exploded', 'slave', 'devil', 'djavul', 'djavla', 'djavulen', 'demon','rant', 'vikt', 'neger', 'lover', 'lovers', 'bet motstandare', 'coma', 'koma', 'cp', 'mongo', 'ape', 'apa', 'fight', 'coup', 'kupp', 'kuppen', 'escort', 'fan', 'fanken', 'satan', 'sexiest', 'dod', 'doda', 'dog', 'dor', 'dodde', 'dead', 'death', 'deaths', 'die', 'dies', 'died', 'dying', 'kill', 'kills', 'stab', 'gun', 'guns', 'shot', 'krig', 'kriget', 'war', 'wars', 'hot', 'hat', 'hate', 'hated', 'hates', 'court', 'trial', 'charged', 'charges', 'jail', 'guilty', 'skyldig', 'domd', 'domda', 'doms', 'grips', 'greps', 'brott', 'ran', 'ranad', 'rob', 'theft', 'stolen', 'sued', 'sues', 'suing', 'forsvunnen',
  'sex', 'sexy', 'rape', 'nude', 'nudes', 'nudist', 'strip', 'stripper', 'drug', 'drugs', 'drog', 'weed', 'ol', 'olen', 'beer', 'beers', 'vin', 'vinet', 'wine', 'gin', 'rom', 'pub', 'booze', 'drink', 'drinks', 'drinking', 'full', 'bakfull', 'rok', 'roker', 'roka', 'smoke', 'snus', 'vape', 'vapes',
  'bet', 'bets', 'odds', 'tippa', 'spelar bort', 'stake', 'trav', 'atg', 'slur', 'slurs', 'kiss', 'nazi', 'gaza', 'isis',
  'skit', 'fitta', 'fittor', 'kuk', 'hora', 'horor', 'bog', 'shit', 'crap', 'ass', 'arse', 'arsehole', 'piss', 'pissed', 'hell', 'damn', 'bloody', 'dick', 'cock', 'pussy', 'slut', 'whore', 'boobs', 'tits', 'penis', 'vagina', 'tarta', 'attacked', 'attackerad', 'attackerades', 'fights', 'brawl', 'punch', 'punched', 'slog till', 'spit', 'spat', 'spottade', 'blod', 'sorg', 'sorgen', 'forlust i familjen', 'tears', 'tarar', 'fury', 'rage', 'boycott', 'bojkott', 'politik', 'trump', 'putin'];

// Minst ett av de här fotbollsorden måste finnas med.
const TOPIC = new RegExp('(?:^|[^a-z0-9])(?:' + [
  'match\\w*', 'hat-?trick\\w*', 'ledning\\w*', 'slutminut\\w*', 'premier league', 'uppgifter', 'framtid\\w*', 'spelare\\w*', 'laget', 'lagets', 'klubb\\w*', 'storklubb\\w*', 'games?', 'relegation', 'offer\\w*', 'last 16', 'serie a', 'bundesliga', 'premier league', 'la ?liga', 'ligue 1', 'copa', 'sporting director', 'scor\\w*', 'konkurrens', 'mal(?:et|en|vakt\\w*|skytt\\w*|lost|kung\\w*)?(?![a-z])', 'vann', 'vinner', 'vinst\\w*', 'seger\\w*', 'segrar', 'forlor\\w*', 'forlust\\w*', 'oavgjor\\w*', 'kryss\\w*', 'derby\\w*', 'final\\w*', 'semifinal\\w*', 'kvartsfinal\\w*', 'cup\\w*', 'liga\\w*', 'allsvensk\\w*', 'superettan', 'landslag\\w*', 'turnering\\w*', 'grupp\\w*', 'lott\\w*', 'premiar\\w*', 'sasong\\w*', 'traning\\w*', 'trana\\w*', 'tranar\\w*', 'huvudtranar\\w*', 'sportchef\\w*', 'kapten\\w*', 'startelva\\w*', 'trupp\\w*', 'uttag\\w*', 'debut\\w*', 'comeback\\w*', 'tillbaka',
  'varva\\w*', 'varvn\\w*', 'forlang\\w*', 'kontrakt\\w*', 'overgang\\w*', 'lana\\w*', 'utlanad\\w*', 'lamna\\w*', 'klar for', 'klart', 'klara', 'nyforvarv\\w*', 'bud', 'budat', 'jaga\\w*', 'intress\\w*', 'aktuell\\w*', 'anslut\\w*', 'presenter\\w*', 'officiellt', 'tar over', 'forsvarar\\w*', 'mittfalt\\w*', 'anfallar\\w*', 'ytter\\w*', 'back(?:en|ar)?(?![a-z])', 'talang\\w*', 'skada\\w*', 'rehab\\w*', 'arena\\w*', 'matchtroj\\w*', 'troja\\w*', 'tabell\\w*', 'poang\\w*', 'frispark\\w*', 'horn\\w*', 'straff(?:en|ar)?(?![a-z])',
  'goal\\w*', 'win', 'wins', 'winning', 'won', 'beat', 'beats', 'victory', 'draw', 'draws', 'loss', 'defeat\\w*', 'league\\w*', 'season\\w*', 'squad\\w*', 'line-?up\\w*', 'coach\\w*', 'manager\\w*', 'captain\\w*', 'keeper\\w*', 'goalkeeper\\w*', 'midfield\\w*', 'striker\\w*', 'forward\\w*', 'winger\\w*', 'defen[cd]e\\w*', 'transfer\\w*', 'sign', 'signs', 'signed', 'signing\\w*', 'loan\\w*', 'contract\\w*', 'extend\\w*', 'deal\\w*', 'join\\w*', 'move', 'target\\w*', 'clean sheet\\w*', 'table', 'points', 'penalt\\w*', 'title race', 'title', 'fixture\\w*', 'preview\\w*', 'profile', 'training', 'stadium', 'kit', 'player\\w*', 'injur\\w*', 'return\\w*',
].join('|') + ')');

const esc = s => s.replace(/[-.*+?^${}()|[\]\\]/g, '\\$&');
const WORD_RE = new RegExp('(?:^|[^a-z0-9])(?:' + WORDS.map(esc).join('|') + ')(?![a-z0-9])');

// Riktiga lag- och spelarnamn som råkar innehålla en förbjuden ordstam. Undantas bara som hela ord.
const NAMES = /(?:^|[^a-z0-9])(?:uzbekistan|bahamas|pakistan|tadzjikistan|tajikistan|granada|valderas|maccabi|urquiza|agropecuario|polissya|diarra|evald|pukelis|gustafss?on|thordarson|granath|bogarde|ghislain|valdimarsson|bettinelli|morishita|porro|bailey|bombino|bombito|pearson|schlotterbeck|kastriot|chrislain|scamacca|maccaroni|valdepenas|zaccagni|obrador|nibombe|limbombe|bingourou|descamps|vivaldo|pavlidis|valdemar|thorvaldsen|sigurdarson)(?:s|['’]s)?(?![a-z0-9])/g;

export function blocked(text) {
  // Vanliga fotbollsuttryck som annars skulle krocka med listan.
  const t = plain(text).replace(NAMES, ' ').replace(/hat-?\s?tricks?|full[- ]?(?:backs?|time|debuts?|season|squad|fit)|(?:title|relegation|promotion) fight|fight for|penalty shoot-?out|(?:red|roda) (?:devils|djavlarna)|falling (?:behind|short)/g, ' ');
  // "k.n.i.v" och "f*ck" ska inte gå att smyga förbi.
  const tight = t.replace(/\b\w(?:[.*_-]\w)+\b/g, m => m.replace(/[.*_-]/g, ''));
  // "sh1t" och "s3x" läses som bokstäver, "s e x" läses ihop.
  const leet = tight.replace(/[a-z0-9]*[a-z][a-z0-9]*/g, m => m.replace(/1/g, 'i').replace(/0/g, 'o').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's'));
  const joined = t.replace(/(?:^|\s)\w(?:\s\w){2,}(?=\s|$)/g, m => ' ' + m.replace(/\s/g, ''));
  return [t, tight, leet, joined].some(x => ANYWHERE.some(w => x.indexOf(w) >= 0) || WORD_RE.test(x)) || /\w[*$@#]+\w/.test(t);
}

// context är artikelns ingress. Den visas aldrig, men får rubriken att stoppas om den tar upp något olämpligt.
export function okHeadline(title, context = '') {
  if (typeof title !== 'string' || title.length < 12 || title.length > 150) return false;
  // Länkar, taggar och emojier släpps inte igenom.
  if (/[<>{}@#\\=]|https?:|www\.|\d\+|[\u{1F000}-\u{1FAFF}\u2600-\u27bf]/u.test(title)) return false;
  if (!/^[\p{Script=Latin}\p{M}\p{N}\p{P}\p{Zs}|+£€$]+$/u.test(title)) return false;
  return !blocked(title) && !blocked(context) && TOPIC.test(plain(title));
}
