// Temporada 2026 completa: elencos finais do PGL Major Singapore, overalls pelo ano inteiro e destino das cartas antigas.
//   node scripts/apply-season-2026.mjs <dir-com-os-*.game.json> [--write]
// Pode rodar de novo sem duplicar nada: overall, atributos e elenco são valores absolutos.
// Fontes: docs/superpowers/specs/hltv-2026-12/{premios,ranking}.json (HLTV) e
//   https://en.wikipedia.org/wiki/PGL_Major_Singapore_2026 (elencos e colocações).
// Régua: a do apply-overall-review (EVP de Major piso 90, IGL campeão de Major com IGL 99, dois atributos no máximo em 99)
// mais o ano: títulos, prêmios por evento e função. FURIA > Vitality > Falcons é decisão do dono.
// Destino da carta: mudou de time, segue; sem time com menos de 34 anos vira free agent; 34 ou mais, aposentada.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [dir, flag] = process.argv.slice(2);
const EVENT = 'PGL Major Singapore 2026';
const SOURCE = { label: `${EVENT} roster table`, url: 'https://en.wikipedia.org/wiki/PGL_Major_Singapore_2026' };

// time: [nome, poder, colocação em Singapura, [nick, função, overall, méritos, funções extras]...]
// méritos: fire (poder de fogo), clutch, closer (fecha mapa), igl (chamada decisiva), sup (sacrifício), open (abre espaço)
const TEAMS = {
  'furia-2026': ['FURIA', 96, 'champion', ['FalleN', 'igl', 95, 'igl sup', 'support'], ['yuurih', 'rifler', 91, 'clutch', 'support'], ['YEKINDAR', 'entry', 91, 'open', 'rifler'], ['KSCERATO', 'lurker', 94, 'closer', 'rifler'], ['molodoy', 'awper', 97, 'fire']],
  'vitality-2026': ['Vitality', 95, 'top8', ['apEX', 'igl', 92, 'igl open', 'entry'], ['ropz', 'lurker', 93, 'closer', 'rifler'], ['ZywOo', 'awper', 97, 'fire', 'rifler'], ['flameZ', 'entry', 92, 'open', 'rifler'], ['mezii', 'support', 90, 'sup', 'rifler']],
  'falcons-2026': ['Falcons', 91, 'stage3', ['karrigan', 'igl', 90, 'igl', 'support'], ['NiKo', 'rifler', 92, 'fire', 'entry'], ['TeSeS', 'entry', 86, 'open', 'support'], ['m0NESY', 'awper', 96, 'fire'], ['kyousuke', 'rifler', 91, 'fire', 'lurker']],
  'natus-vincere-2026': ['Natus Vincere', 90, 'finalist', ['Aleksib', 'igl', 89, 'igl', 'support'], ['iM', 'entry', 85, 'open', 'rifler'], ['b1t', 'rifler', 90, 'clutch', 'support'], ['w0nderful', 'awper', 93, 'closer'], ['makazze', 'rifler', 91, 'fire', 'lurker']],
  'spirit-2026': ['Spirit', 90, 'top8', ['sh1ro', 'awper', 92, 'closer'], ['magixx', 'igl', 86, 'sup', 'support'], ['tN1R', 'rifler', 87, 'clutch', 'support'], ['zont1x', 'lurker', 84, 'clutch', 'rifler'], ['donk', 'entry', 96, 'fire', 'rifler']],
  'mouz-2026': ['MOUZ', 89, 'stage3', ['PR', 'support', 84, 'sup', 'rifler'], ['torzsi', 'awper', 89, 'fire'], ['Spinx', 'lurker', 90, 'closer', 'rifler'], ['xertioN', 'igl', 90, 'open', 'entry'], ['xelex', 'rifler', 86, 'fire', 'entry']],
  'g2-2026': ['G2', 88, 'semifinal', ['huNter-', 'igl', 86, 'igl', 'rifler'], ['NertZ', 'rifler', 87, 'fire', 'lurker'], ['r1nkle', 'awper', 85, 'fire'], ['HeavyGod', 'rifler', 91, 'clutch', 'support'], ['MATYS', 'entry', 84, 'open', 'rifler']],
  'fut-2026': ['FUT', 87, 'top8', ['dem0n', 'rifler', 90, 'fire', 'lurker'], ['xfl0ud', 'support', 90, 'sup', 'rifler'], ['Krabeni', 'igl', 85, 'igl', 'entry'], ['SunPayus', 'awper', 87, 'closer'], ['dziugss', 'entry', 84, 'open', 'rifler']],
  'aurora-2026': ['Aurora', 87, 'stage3', ['kyxsan', 'igl', 85, 'igl', 'support'], ['XANTARES', 'entry', 88, 'open', 'rifler'], ['woxic', 'awper', 86, 'fire'], ['Jimpphat', 'lurker', 88, 'clutch', 'rifler'], ['Wicadia', 'rifler', 90, 'fire', 'entry']],
  '1win-2026': ['1win', 86, 'semifinal', ['nafany', 'igl', 85, 'igl', 'entry'], ['Ax1Le', 'rifler', 85, 'closer', 'lurker'], ['fame', 'lurker', 84, 'clutch', 'rifler'], ['ArtFr0st', 'awper', 85, 'fire'], ['BELCHONOKK', 'entry', 84, 'open', 'rifler']],
  'betboom-2026': ['BetBoom', 85, 'stage3', ['Boombl4', 'igl', 85, 'igl', 'entry'], ['zorte', 'awper', 87, 'closer'], ['d1Ledez', 'lurker', 82, 'clutch', 'rifler'], ['S1ren', 'support', 82, 'sup', 'rifler'], ['Magnojez', 'rifler', 84, 'fire', 'entry']],
  'legacy-2026': ['Legacy', 85, 'stage3', ['arT', 'igl', 84, 'open', 'entry'], ['dumau', 'rifler', 85, 'clutch', 'support'], ['latto', 'rifler', 89, 'fire', 'lurker'], ['try', 'awper', 86, 'fire'], ['ksloks', 'support', 78, 'sup', 'rifler']],
  'ninjas-in-pyjamas-2026': ['Ninjas in Pyjamas', 85, 'top8', ['Krimbo', 'igl', 90, 'clutch', 'rifler'], ['stavn', 'awper', 86, 'closer', 'rifler'], ['adamb', 'entry', 81, 'open', 'rifler'], ['xKacpersky', 'rifler', 82, 'fire', 'lurker'], ['sjuush', 'support', 83, 'sup', 'rifler']],
  'the-mongolz-2026': ['The MongolZ', 84, 'stage2', ['bLitz', 'igl', 84, 'igl', 'rifler'], ['Techno', 'entry', 85, 'open', 'rifler'], ['nin9', 'lurker', 80, 'clutch', 'rifler'], ['910', 'awper', 86, 'fire'], ['cobrazera', 'rifler', 82, 'fire', 'support']],
  'nemiga-2026': ['Nemiga', 83, 'stage3', ['robo', 'igl', 81, 'igl', 'rifler'], ['khaN', 'awper', 82, 'fire'], ['Xant3r', 'entry', 81, 'open', 'rifler'], ['syph0', 'rifler', 85, 'fire', 'support'], ['KaiR0N-', 'lurker', 82, 'clutch', 'rifler']],
  'parivision-2026': ['PARIVISION', 83, 'stage2', ['Jame', 'awper', 84, 'closer igl', 'igl'], ['HObbit', 'rifler', 82, 'sup', 'lurker'], ['xiELO', 'entry', 81, 'open', 'rifler'], ['FL1T', 'rifler', 82, 'clutch', 'lurker'], ['zweih', 'rifler', 84, 'fire', 'support']],
  'liquid-2026': ['Liquid', 82, 'stage2', ['NAF', 'lurker', 82, 'closer', 'rifler'], ['EliGE', 'rifler', 83, 'fire', 'entry'], ['malbsMd', 'entry', 82, 'open', 'rifler'], ['JT', 'igl', 82, 'igl', 'support'], ['Jorko', 'awper', 81, 'fire']],
  'mibr-2026': ['MIBR', 82, 'stage2', ['LNZ', 'support', 81, 'sup', 'rifler'], ['nqz', 'awper', 84, 'fire'], ['insani', 'entry', 85, 'open', 'rifler'], ['venomzera', 'igl', 81, 'igl', 'rifler'], ['tomaszin', 'rifler', 79, 'fire', 'lurker']],
  '100-thieves-2026': ['100 Thieves', 82, 'stage3', ['Gizmy', 'igl', 82, 'igl', 'rifler'], ['rain', 'support', 82, 'clutch', 'entry'], ['device', 'awper', 84, 'closer'], ['poiii', 'rifler', 81, 'fire', 'lurker'], ['sirah', 'entry', 81, 'open', 'rifler']],
  '9z-2026': ['9z', 83, 'stage1', ['max', 'igl', 83, 'igl', 'entry'], ['dgt', 'lurker', 85, 'clutch', 'rifler'], ['luchov', 'entry', 84, 'open', 'rifler'], ['HUASOPEEK', 'rifler', 85, 'fire', 'support'], ['history', 'awper', 79, 'fire']],
  'astralis-2026': ['Astralis', 82, 'stage3', ['siuhy', 'igl', 81, 'igl', 'entry'], ['phzy', 'awper', 83, 'fire'], ['Staehr', 'entry', 82, 'open', 'rifler'], ['ryu', 'support', 79, 'sup', 'rifler'], ['Anlelele', 'rifler', 79, 'fire', 'lurker']],
  'faze-2026': ['FaZe', 82, 'stage1', ['Neityu', 'igl', 80, 'igl', 'rifler'], ['frozen', 'rifler', 87, 'closer', 'lurker'], ['Twistzz', 'rifler', 85, 'fire', 'support'], ['jcobbb', 'entry', 81, 'open', 'rifler'], ['JBOEN', 'awper', 79, 'fire']],
  'eternal-fire-2026': ['Eternal Fire', 81, 'stage2', ['MisteM', 'igl', 80, 'igl', 'rifler'], ['regali', 'awper', 81, 'fire'], ['soulfly', 'rifler', 82, 'fire', 'lurker'], ['jottAAA', 'support', 80, 'sup', 'rifler'], ['Kvem', 'entry', 81, 'open', 'rifler']],
  'heroic-2026': ['HEROIC', 80, 'stage1', ['Chr1zN', 'igl', 80, 'igl', 'rifler'], ['Brollan', 'entry', 83, 'open', 'rifler'], ['nilo', 'rifler', 79, 'fire', 'lurker'], ['susp', 'support', 78, 'sup', 'rifler'], ['MartinezSa', 'awper', 80, 'fire']],
  'bc-game-2026': ['BC.Game', 80, 'stage1', ['Magisk', 'igl', 81, 'igl', 'support'], ['s1mple', 'awper', 85, 'fire', 'rifler'], ['Senzu', 'rifler', 84, 'fire', 'lurker'], ['mzinho', 'support', 80, 'sup', 'rifler'], ['asap', 'entry', 76, 'open', 'rifler']],
  'flyquest-2026': ['FlyQuest', 79, 'stage2', ['INS', 'igl', 79, 'igl', 'rifler'], ['jks', 'support', 80, 'clutch', 'rifler'], ['aliStair', 'awper', 79, 'fire'], ['Vexite', 'entry', 78, 'open', 'rifler'], ['nettik', 'rifler', 77, 'fire', 'lurker']],
  'm80-2026': ['M80', 78, 'stage1', ['s1n', 'igl', 78, 'igl', 'rifler'], ['slaxz-', 'awper', 80, 'fire'], ['Swisher', 'entry', 78, 'open', 'rifler'], ['JBa', 'rifler', 77, 'fire', 'lurker'], ['Lake', 'support', 77, 'sup', 'rifler']],
  'imperial-2026': ['Imperial', 78, 'stage2', ['VINI', 'igl', 79, 'igl', 'support'], ['chelo', 'entry', 79, 'open', 'rifler'], ['noway', 'rifler', 78, 'fire', 'support'], ['decenty', 'lurker', 78, 'clutch', 'rifler'], ['saadzin', 'awper', 79, 'fire']],
  'wildcard-2026': ['Wildcard', 77, 'stage1', ['nEMANHA', 'igl', 77, 'igl', 'rifler'], ['fr3nd', 'awper', 77, 'fire'], ['HexT', 'entry', 77, 'open', 'rifler'], ['Cxzi', 'lurker', 77, 'clutch', 'rifler'], ['reck', 'rifler', 77, 'fire', 'support']],
  'dendele-2026': ['DENDELE', 77, 'stage1', ['rdnzao', 'igl', 77, 'igl', 'rifler'], ['gafolo', 'awper', 78, 'fire'], ['koala', 'entry', 77, 'open', 'rifler'], ['maxxkor', 'rifler', 77, 'fire', 'lurker'], ['doc', 'support', 77, 'sup', 'rifler']],
  'lynn-vision-2026': ['Lynn Vision', 78, 'stage2', ['Westmelon', 'igl', 78, 'igl', 'rifler'], ['EmiliaQAQ', 'awper', 78, 'fire'], ['Starry', 'entry', 78, 'open', 'rifler'], ['z4KR', 'rifler', 77, 'fire', 'lurker'], ['C4LLM3SU3', 'support', 77, 'sup', 'rifler']],
  'chinggis-warriors-2026': ['Chinggis Warriors', 75, 'stage1', ['ROUX', 'igl', 75, 'igl', 'rifler'], ['tikuak', 'awper', 75, 'fire'], ['sk0R', 'entry', 76, 'open', 'rifler'], ['cool4st', 'support', 75, 'sup', 'rifler'], ['fury5k', 'rifler', 74, 'fire', 'lurker']]
};
/** Só jogou Colônia, mas perdeu titular para outro elenco do Major: joga com a escalação atual do ranking. */
const REFILLED = { 'gamerlegion-2026': [['shalfey', 'igl', 77, 'igl', 'support'], ['REZ', 'rifler', 78, 'clutch', 'lurker'], ['Tauson', 'rifler', 77, 'fire', 'support'], ['FL4MUS', 'entry', 80, 'open', 'rifler'], ['hypex', 'awper', 78, 'fire']] };
/** Elencos de Colônia desfeitos, com cartas que seguiram para outro time: a line-up fica como histórico, fora dos sorteios. */
const DISSOLVED = ['passion-ua-2026', 'monte-2026', 'sharks-2026', 'thunder-downunder-2026'];
/** Clube atual (ranking de 21/12) de quem ficou sem vaga e joga num time que não foi a Major em 2026. */
const CLUB = { story: 'SAW', ewjerkz: 'SAW', yxngstxr: 'Luminosity', Rainwaker: 'Luminosity', afro: 'Luminosity', AZUWU: 'Luminosity', nota: 'Rune Eaters', hallzerk: 'NRG', Grim: 'NRG', nicx: 'Marsborne', dexter: 'Off Chops', Liazz: 'Off Chops' };
const BORN = { HooXi: 1995, jabbi: 2003, MAJ3R: 1991, ultimate: 2003, brnz4n: 2003, kl1m: 2005, Snappi: 1990, Snax: 1993, n1ssim: 2001, lauNX: 2005, cmtry: 2007, meyern: 2002, Bymas: 2003, TjP: 2002 };
const COUNTRY = { ksloks: 'br', robo: 'ru', syph0: 'kz', 'kair0n-': 'ru', artfr0st: 'ru', anlelele: 'vn', tomaszin: 'ar', mistem: 'za', jorko: 'bg', jboen: 'dk', poiii: 'se', sirah: 'dk', martinezsa: 'es', neityu: 'fr', reck: 'us', fr3nd: 'pl', nemanha: 'rs', fury5k: 'mn', tikuak: 'mn' };
/** Coach: [nick, tática, disciplina, agressão, desenvolvimento]. Sem nome, mantém a pessoa e só acerta a nota. */
const COACHES = {
  'furia-2026': ['sidde', 92, 89, 90, 89], 'vitality-2026': ['XTQZZZ', 91, 90, 87, 88], 'natus-vincere-2026': ['B1ad3', 91, 89, 82, 86], 'spirit-2026': ['hally', 86, 84, 84, 86],
  'g2-2026': ['sAw', 82, 85, 84, 81], 'mouz-2026': ['sycrone', 85, 82, 81, 84], 'fut-2026': ['coolio', 81, 79, 80, 84], '1win-2026': ['groove', 80, 80, 78, 78], 'ninjas-in-pyjamas-2026': ['Xizt', 79, 80, 76, 77],
  'aurora-2026': ['ash', 80, 79, 78, 79], 'astralis-2026': ['NEO', 78, 80, 75, 79], 'heroic-2026': ['Snappi', 78, 76, 72, 74], 'nemiga-2026': ['boX', 77, 75, 76, 80], '100-thieves-2026': ['gla1ve', 80, 78, 74, 76],
  'imperial-2026': ['tacitus', 73, 74, 73, 72], 'wildcard-2026': ['splawik', 72, 74, 73, 73], 'faze-2026': ['enkay J', 75, 75, 74, 76], 'bc-game-2026': ['TaZ', 75, 78, 77, 74], 'chinggis-warriors-2026': ['Redka', 71, 73, 74, 74]
};
/** O registro não diz se o nome solto é coach ou reserva. */
const COACH_UNSURE = new Set(['splawik', 'Redka']);
/** Cartas de coach que mudaram de time com a pessoa. */
const COACH_MOVES = { 'coach-aurora-2026': 'eternal-fire-2026', 'coach-sharks-2026': 'dendele-2026' };

const ATTRIBUTES = ['firepower', 'clutch', 'entry', 'awp', 'support', 'igl', 'experience', 'consistency', 'mental'];
// Desvio de cada atributo em relação ao overall, por função (média das cartas de 2025).
const SHAPE = {
  awper: [1, 0, -7, 2, -14, null, -2, 0, -1], entry: [0, -1, 6, -12, -4, null, -1, -1, 0], lurker: [2, 3, -4, -14, -6, null, -2, 0, 1],
  support: [-3, 0, -5, -13, 5, null, -2, 0, 0], rifler: [1, 0, 0, -12, -4, null, -1, 0, 0], igl: [-5, -3, -4, -12, 1, 8, 2, -2, 2]
};
const MERIT = { fire: { firepower: 2 }, clutch: { clutch: 3 }, closer: { clutch: 3, mental: 2 }, igl: { igl: 2, mental: 1 }, sup: { support: 3 }, open: { entry: 2, firepower: 1 } };
const rarityFor = (o) => (o >= 97 ? 'goat' : o >= 90 ? 'legend' : o >= 85 ? 'superstar' : o >= 81 ? 'elite' : o >= 78 ? 'rare' : 'common');
const slug = (nick) => nick.toLowerCase();
const add = (list, ...items) => [...new Set([...(list ?? []), ...items])];

const file = (name) => path.join(dir, `${name}.game.json`);
const load = (name) => JSON.parse(readFileSync(file(name), 'utf8'));
const [players, teams, coaches] = ['players', 'teams', 'coaches'].map(load);
const premios = JSON.parse(readFileSync(new URL('../docs/superpowers/specs/hltv-2026-12/premios.json', import.meta.url), 'utf8'));
const ranking = JSON.parse(readFileSync(new URL('../docs/superpowers/specs/hltv-2026-12/ranking.json', import.meta.url), 'utf8'));
const hltvId = new Map(ranking.teams.flatMap((team) => team.players.map((nick, i) => [slug(nick), team.hltvIds[i]])));
const teamById = new Map(teams.map((team) => [team.id, team]));
const cards = players.filter((player) => player.year === 2026);
/** O Grim da Passion UA tem carta própria: quem já está no time certo vem primeiro. */
const cardOf = (nick, teamId) => {
  const same = cards.filter((player) => slug(player.nickname) === slug(nick));
  return same.find((player) => player.teamId === teamId) ?? same[0];
};
const report = [];

function attributesFor(role, overall, merits, extra, champion) {
  const values = Object.fromEntries(ATTRIBUTES.map((key, i) => [key, SHAPE[role][i] === null ? 30 : overall + SHAPE[role][i]]));
  for (const merit of merits) for (const [key, delta] of Object.entries(MERIT[merit])) if (!(key === 'igl' && values.igl === 30)) values[key] += delta;
  if (extra === 'awper') values.awp = Math.max(values.awp, overall - 4);
  if (extra === 'igl') values.igl = Math.max(values.igl, overall + 4);
  if (role === 'igl' && champion) values.igl = 99;
  // 99 é do IGL campeão; o resto para em 98, como na revisão de overall.
  for (const key of ATTRIBUTES) values[key] = Math.max(1, Math.min(key === 'igl' && champion ? 99 : 98, values[key]));
  return values;
}

function seat(team, [nick, role, overall, merits, extra]) {
  let card = cardOf(nick, team.id);
  if (!card) {
    const older = players.filter((player) => slug(player.nickname) === slug(nick) && player.year < 2026).sort((a, b) => b.year - a.year)[0];
    const baseId = older?.baseId ?? slug(nick).replace(/-$/, '');
    card = { id: `${baseId}-2026`, baseId, nickname: older?.nickname ?? nick, title: null, teamId: team.id, year: 2026, game: 'CS2', traits: [], badges: ['major-participant'], awardBadges: [], needsReview: false, roleConfidence: 'medium', identityConfidence: 'high', source: { ...SOURCE }, sourceEvent: EVENT, sourceEvents: [EVENT] };
    if (players.some((player) => player.id === card.id)) throw new Error(`id repetido: ${card.id}`);
    const id = hltvId.get(slug(nick));
    if (id) card.hltvPlayerId = id;
    players.push(card); cards.push(card);
    report.push(`nova ${card.nickname} (${team.id}) ${overall}`);
  } else if (card.overall !== overall || card.teamId !== team.id) report.push(`${card.nickname} ${card.overall}->${overall}${card.teamId !== team.id ? ` ${card.teamId}->${team.id}` : ''}`);
  Object.assign(card, { teamId: team.id, role, eligibleSlotRoles: extra ? [role, extra] : [role], overall, rarity: rarityFor(overall) }, attributesFor(role, overall, merits.split(' '), extra, team.majorSummary.titles > 0));
  delete card.club; delete card.status; delete card.retired;
  return card.id;
}

const REACHED = { champion: ['major-playoff-team', 'major-champion'], finalist: ['major-playoff-team', 'major-semifinalist', 'major-finalist'], semifinal: ['major-playoff-team', 'major-semifinalist'], top8: ['major-playoff-team'], stage3: ['major-stage3'], stage2: ['major-stage2'], stage1: ['major-stage1'] };
const DEPTH = ['stage1', 'stage2', 'stage3', 'top8', 'semifinal', 'finalist', 'champion'];
const depthOf = (placement) => (DEPTH.includes(placement) ? DEPTH.indexOf(placement) : 2);

for (const [id, [name, power, placement, ...roster]] of Object.entries(TEAMS)) {
  let team = teamById.get(id);
  if (!team) {
    team = { id, name, year: 2026, game: 'CS2', rank: null, sourceRank: null, players: [], teamStats: {}, source: { note: 'Elenco final de 2026.', ...SOURCE }, tier: 'underdog', style: 'balanced', styleRating: 74, upsetRating: 72, stompRating: 68, badges: ['major-participant'], majorSummary: { eventsPlayed: 0, bestPlacement: placement, titles: 0, finals: 0, semifinals: 0, top8: 0, stage3Runs: 0 }, needsReview: false };
    teams.push(team); teamById.set(id, team);
  }
  const summary = team.majorSummary;
  if (!summary.notes?.includes(EVENT)) {
    const depth = DEPTH.indexOf(placement);
    summary.eventsPlayed += 1;
    if (!summary.bestPlacement || depth >= depthOf(summary.bestPlacement)) summary.bestPlacement = placement;
    if (depth >= 2) summary.stage3Runs = (summary.stage3Runs ?? 0) + 1;
    if (depth >= 3) summary.top8 = (summary.top8 ?? 0) + 1;
    if (depth >= 4) summary.semifinals = (summary.semifinals ?? 0) + 1;
    if (depth >= 5) summary.finals = (summary.finals ?? 0) + 1;
    if (depth >= 6) summary.titles = (summary.titles ?? 0) + 1;
    summary.notes = `${summary.notes ?? ''} ${EVENT}: ${placement}.`.trim();
    team.badges = add(team.badges, ...REACHED[placement]);
  }
  team.tier = summary.titles ? 'champion' : summary.finals ? 'finalist' : id === 'vitality-2026' ? 'contender' : summary.top8 ? 'playoff-team' : power >= 82 ? 'dangerous-underdog' : 'underdog';
  Object.assign(team, { power, teamPowerPreview: power, players: roster.map((row) => seat(team, row)) });
  for (const [key, gap] of Object.entries({ chemistry: 5, tactics: 6, mapPool: 7, mental: 5, experience: 7, clutch: 6, consistency: 5 })) team.teamStats[key] = Math.max(team.teamStats[key] ?? 0, power - gap);
}
for (const [id, roster] of Object.entries(REFILLED)) { const team = teamById.get(id); team.players = roster.map((row) => seat(team, row)); }
for (const id of DISSOLVED) teamById.get(id).retired = true;

// Prêmios dos dois Majors.
for (const [name, key, label] of [['PGL Major Singapore', 'singapore-2026', 'PGL Singapore 2026'], ['IEM Cologne Major', 'cologne-2026', 'IEM Cologne 2026']]) {
  premios.events.find((event) => event.name === name).players.forEach((entry, index) => {
    const card = cardOf(entry.split('#')[0]);
    if (!card) throw new Error(`premiado sem carta: ${entry}`);
    const kind = index ? 'evp' : 'mvp';
    if ((card.badges ?? []).some((badge) => badge.startsWith(`major-${kind}`) && badge.includes(key.split('-')[0]))) return;
    card.badges = add(card.badges, `major-${kind}-${key}`, ...(index ? [] : ['major-mvp']));
    card.awardBadges = add(card.awardBadges, `${label} ${kind.toUpperCase()}`);
  });
}

// Cartas de 2026 que ficaram fora de qualquer escalação ativa.
const seated = new Set(teams.filter((team) => team.year === 2026 && !team.retired).flatMap((team) => team.players));
for (const card of cards) {
  if (seated.has(card.id)) continue;
  if (CLUB[card.nickname]) card.club = CLUB[card.nickname];
  else if (BORN[card.nickname]) { card.status = 2026 - BORN[card.nickname] >= 34 ? 'retired' : 'free-agent'; if (card.status === 'retired') card.retired = true; }
  else throw new Error(`sem destino: ${card.id}`);
  report.push(`${card.nickname}: ${card.club ?? card.status}`);
}

for (const [id, teamId] of Object.entries(COACH_MOVES)) coaches.find((coach) => coach.id === id).teamId = teamId;
for (const [teamId, [name, tactics, discipline, aggression, development]] of Object.entries(COACHES)) {
  let coach = coaches.find((entry) => entry.teamId === teamId && !entry.retired);
  if (coach && slug(coach.name) !== slug(name)) { coach.retired = true; coach = undefined; }
  if (!coach) {
    const baseId = coaches.find((entry) => slug(entry.name) === slug(name))?.baseId ?? slug(name).replace(/\s/g, '');
    const taken = coaches.some((entry) => entry.id === `coach-${teamId}`);
    coach = { id: taken ? `coach-${teamId}-${baseId}` : `coach-${teamId}`, baseId, name, teamId, year: 2026, game: 'CS2', confidence: COACH_UNSURE.has(name) ? 'low' : 'high', needsReview: COACH_UNSURE.has(name), source: { page: EVENT, url: SOURCE.url, year: 2026, note: 'Card do próprio ano.' } };
    coaches.push(coach);
  }
  const overall = Math.round((tactics + discipline + aggression + development) / 4);
  Object.assign(coach, { tactics, discipline, aggression, development, overall, rarity: rarityFor(overall) });
}

const identities = load('identities');
for (const [baseId, country] of Object.entries(COUNTRY)) { const key = baseId.replace(/-$/, ''); identities.players[key] ??= { country }; }
const semPais = cards.filter((card) => seated.has(card.id) && !identities.players[card.baseId]?.country).map((card) => card.baseId);
console.log(report.join('\n'));
console.log(`cartas ${players.length}, times ${teams.length}, coaches ${coaches.length}; sem país: ${semPais.join(', ') || 'nenhum'}`);
if (flag === '--write') {
  for (const [name, data] of Object.entries({ players, teams, coaches })) writeFileSync(file(name), JSON.stringify(data, null, 2) + '\n');
  writeFileSync(file('identities'), JSON.stringify(identities, null, 2) + '\n');
  console.log('gravado.');
} else console.log('(simulação: nada gravado; use --write)');
