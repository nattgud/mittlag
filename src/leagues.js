// Ligor och tävlingar per område. Koderna är datakällans egna.
export const GROUPS = [
  ['Landslag', [['uefa.nations', 'Europa'], ['fifa.worldq.conmebol', 'Sydamerika'], ['concacaf.nations.league', 'Nord- och Centralamerika'], ['fifa.worldq.caf', 'Afrika'], ['fifa.worldq.afc', 'Asien'], ['fifa.worldq.ofc', 'Oceanien'], ['fifa.world', 'VM'], ['uefa.euro', 'EM'], ['conmebol.america', 'Copa América'], ['caf.nations', 'Afrikanska mästerskapet'], ['afc.asian.cup', 'Asiatiska mästerskapet'], ['concacaf.gold', 'Gold Cup']]],
  ['Landslag dam', [['uefa.w.nations', 'Europa'], ['fifa.wwc', 'VM'], ['uefa.weuro', 'EM'], ['conmebol.america.femenina', 'Sydamerika'], ['concacaf.w.gold', 'Nord- och Centralamerika'], ['caf.w.nations', 'Afrika'], ['afc.w.asian.cup', 'Asien']]],
  ['Norden', [['swe.1', 'Allsvenskan'], ['nor.1', 'Eliteserien'], ['den.1', 'Superligaen']]],
  ['England', [['eng.1', 'Premier League'], ['eng.2', 'Championship'], ['eng.3', 'League One'], ['eng.4', 'League Two'], ['eng.5', 'National League'], ['eng.fa', 'FA-cupen'], ['eng.league_cup', 'Ligacupen']]],
  ['Spanien', [['esp.1', 'La Liga'], ['esp.2', 'La Liga 2'], ['esp.copa_del_rey', 'Copa del Rey']]],
  ['Italien', [['ita.1', 'Serie A'], ['ita.2', 'Serie B'], ['ita.coppa_italia', 'Coppa Italia']]],
  ['Tyskland', [['ger.1', 'Bundesliga'], ['ger.2', '2. Bundesliga'], ['ger.dfb_pokal', 'DFB-Pokal']]],
  ['Frankrike', [['fra.1', 'Ligue 1'], ['fra.2', 'Ligue 2'], ['fra.coupe_de_france', 'Franska cupen']]],
  ['Övriga Europa', [['ned.1', 'Eredivisie'], ['ned.2', 'Eerste Divisie'], ['por.1', 'Primeira Liga'], ['bel.1', 'Belgien'], ['sco.1', 'Skottland'], ['sco.2', 'Skottland 2'], ['tur.1', 'Turkiet'], ['gre.1', 'Grekland'], ['aut.1', 'Österrike'], ['rus.1', 'Ryssland']]],
  ['Europacuper', [['uefa.champions', 'Champions League'], ['uefa.europa', 'Europa League'], ['uefa.europa.conf', 'Conference League'], ['uefa.champions_qual', 'Champions League-kval'], ['uefa.europa_qual', 'Europa League-kval'], ['uefa.europa.conf_qual', 'Conference League-kval']]],
  ['Nordamerika', [['usa.1', 'MLS'], ['usa.usl.1', 'USL Championship'], ['usa.usl.l1', 'USL League One'], ['mex.1', 'Liga MX'], ['mex.2', 'Mexiko 2'], ['crc.1', 'Costa Rica'], ['hon.1', 'Honduras'], ['gua.1', 'Guatemala'], ['slv.1', 'El Salvador'], ['concacaf.champions', 'Concacaf Champions Cup'], ['concacaf.leagues.cup', 'Leagues Cup']]],
  ['Sydamerika', [['bra.1', 'Brasilien'], ['bra.2', 'Brasilien 2'], ['arg.1', 'Argentina'], ['arg.2', 'Argentina 2'], ['arg.3', 'Argentina 3'], ['col.1', 'Colombia'], ['chi.1', 'Chile'], ['uru.1', 'Uruguay'], ['uru.2', 'Uruguay 2'], ['par.1', 'Paraguay'], ['per.1', 'Peru'], ['ecu.1', 'Ecuador'], ['bol.1', 'Bolivia'], ['ven.1', 'Venezuela'], ['conmebol.libertadores', 'Copa Libertadores'], ['conmebol.sudamericana', 'Copa Sudamericana']]],
  ['Asien och Oceanien', [['ksa.1', 'Saudi Pro League'], ['jpn.1', 'J-League'], ['chn.1', 'Kina'], ['aus.1', 'A-League'], ['ind.1', 'Indien'], ['ind.2', 'Indien 2'], ['afc.champions', 'AFC Champions League'], ['afc.cup', 'AFC Champions League Two']]],
  ['Afrika', [['rsa.1', 'Sydafrika'], ['caf.champions', 'CAF Champions League'], ['caf.confed', 'CAF Confederation Cup']]],
  ['Damer', [['eng.w.1', "Women's Super League"], ['esp.w.1', 'Liga F'], ['fra.w.1', 'Première Ligue'], ['ned.w.1', 'Eredivisie dam'], ['usa.nwsl', 'NWSL'], ['usa.w.usl.1', 'USL Super League'], ['mex.w.1', 'Liga MX dam'], ['can.w.nsl', 'Northern Super League'], ['aus.w.1', 'A-League dam'], ['uefa.wchampions', 'Champions League dam'], ['uefa.w.europa', 'Women’s Europa Cup']]],
];
const NAMES = { 'fifa.friendly': 'Vänskapsmatch', 'club.friendly': 'Vänskapsmatch', 'fifa.friendly.w': 'Vänskapsmatch', 'uefa.nations': 'Nations League', 'uefa.w.nations': 'Nations League dam',
  'fifa.worldq.uefa': 'VM-kval', 'fifa.worldq.conmebol': 'VM-kval', 'fifa.worldq.caf': 'VM-kval', 'fifa.worldq.afc': 'VM-kval', 'fifa.worldq.ofc': 'VM-kval', 'fifa.worldq.concacaf': 'VM-kval', 'fifa.wworldq.uefa': 'VM-kval dam',
  'uefa.euroq': 'EM-kval', 'concacaf.nations.league': 'Concacaf Nations League', 'fifa.wwc': 'VM dam', 'uefa.weuro': 'EM dam', 'conmebol.america.femenina': 'Copa América dam', 'concacaf.w.gold': 'Gold Cup dam', 'caf.w.nations': 'Afrikanska mästerskapet dam', 'afc.w.asian.cup': 'Asiatiska mästerskapet dam' };
const FLAT = {};
GROUPS.forEach(g => g[1].forEach(l => { FLAT[l[0]] = l[1]; }));
export const leagueName = (slug, fallback) => NAMES[slug] || FLAT[slug] || fallback || '';

export const isFriendly = slug => /friendly|emirates_cup|gamper|world_challenge|pinatar/.test(slug);
export const isNat = slug => /^(fifa\.(?!cwc|intercontinental|w\.champions)|uefa\.(w\.)?nations|uefa\.w?euro(?!pa)|concacaf\.(nations|gold|w\.gold|womens)|conmebol\.america|caf\.(w\.)?nations|afc\.(w\.)?asian|afc\.cupq|aff\.|global\.(w\.)?finalissima)/.test(slug || '');
export const isWomen = slug => /\.w\.|\.w$|wwc|wworld|wchampions|womens|weuro|femenina|nwsl|shebelieves|reina/.test(slug || '');

// Landsnamn som skiljer sig mellan källan och svenska.
const SV = 'Sweden:Sverige|Norway:Norge|Denmark:Danmark|Iceland:Island|Faroe Islands:Färöarna|Germany:Tyskland|France:Frankrike|Spain:Spanien|Italy:Italien|Netherlands:Nederländerna|Belgium:Belgien|Switzerland:Schweiz|Austria:Österrike|Poland:Polen|Czechia:Tjeckien|Czech Republic:Tjeckien|Slovakia:Slovakien|Slovenia:Slovenien|Croatia:Kroatien|Serbia:Serbien|Bosnia-Herzegovina:Bosnien och Hercegovina|Bosnia and Herzegovina:Bosnien och Hercegovina|North Macedonia:Nordmakedonien|Albania:Albanien|Greece:Grekland|Türkiye:Turkiet|Turkey:Turkiet|Romania:Rumänien|Bulgaria:Bulgarien|Hungary:Ungern|Ukraine:Ukraina|Russia:Ryssland|Belarus:Belarus|Estonia:Estland|Latvia:Lettland|Lithuania:Litauen|Scotland:Skottland|Northern Ireland:Nordirland|Republic of Ireland:Irland|Ireland:Irland|Luxembourg:Luxemburg|Moldova:Moldavien|Georgia:Georgien|Armenia:Armenien|Azerbaijan:Azerbajdzjan|Kazakhstan:Kazakstan|Cyprus:Cypern|Brazil:Brasilien|Bolivia:Bolivia|United States:USA|Mexico:Mexiko|Dominican Republic:Dominikanska republiken|Trinidad and Tobago:Trinidad och Tobago|Cuba:Kuba|Morocco:Marocko|Algeria:Algeriet|Tunisia:Tunisien|Egypt:Egypten|Libya:Libyen|Cameroon:Kamerun|Ivory Coast:Elfenbenskusten|South Africa:Sydafrika|Cape Verde:Kap Verde|Congo DR:DR Kongo|Congo:Kongo|Ethiopia:Etiopien|Mauritania:Mauretanien|Madagascar:Madagaskar|Mozambique:Moçambique|Central African Republic:Centralafrikanska republiken|Equatorial Guinea:Ekvatorialguinea|Chad:Tchad|Japan:Japan|South Korea:Sydkorea|North Korea:Nordkorea|China:Kina|India:Indien|Iraq:Irak|Saudi Arabia:Saudiarabien|United Arab Emirates:Förenade Arabemiraten|Jordan:Jordanien|Syria:Syrien|Lebanon:Libanon|Palestine:Palestina|Philippines:Filippinerna|Indonesia:Indonesien|Cambodia:Kambodja|Mongolia:Mongoliet|Maldives:Maldiverna|Tajikistan:Tadzjikistan|Kyrgyzstan:Kirgizistan|Australia:Australien|New Zealand:Nya Zeeland|New Caledonia:Nya Kaledonien|Fiji:Fiji|Solomon Islands:Salomonöarna|Papua New Guinea:Papua Nya Guinea|Yemen:Jemen';
const TO_SV = {}, TO_EN = {};
SV.split('|').forEach(p => { const [en, sv] = p.split(':'); TO_SV[en.toLowerCase()] = sv; if (!TO_EN[sv.toLowerCase()]) TO_EN[sv.toLowerCase()] = en; });
export const svName = en => TO_SV[(en || '').toLowerCase()] || en;
// "sver" räcker för att hitta Sweden.
export function enQuery(q) {
  const k = q.toLowerCase();
  if (TO_EN[k]) return TO_EN[k];
  const hit = k.length > 2 && Object.keys(TO_EN).filter(s => s.indexOf(k) === 0)[0];
  return hit ? TO_EN[hit] : '';
}
