// src/lib/game/playerCareer/calendar.ts
// O calendário da temporada com campeonatos REAIS: o guia de campeonatos CS2 por tier e região (base de estudo
// do usuário, 2026: Tier S, Tier A internacional e as tabelas regionais A/B/C de SA, EU, NA e Ásia/Oceania) e o
// catálogo de eventos (circuit-events.game.json: organizador, premiação, local). Cada nível joga o seu circuito,
// com mês, tier do evento e formato (mata-mata de 8, suíça de 16 ou Major com stages).
import circuitEventsJson from '$lib/data/cs/circuit-events.game.json';
import revivalsJson from '$lib/data/cs/career-revivals.game.json';
import { createSeededRng } from '../simulation';

export type EventTier = 'Major' | 'S' | 'A' | 'B' | 'C';
export type EventFormat = 'bracket8' | 'swiss16' | 'major';

export interface EventTemplate {
  name: string;
  tier: EventTier;
  month: number;
  format: EventFormat;
  finalBestOf: 3 | 5;
  organizer?: string;
  location?: string;
  prizePool?: number;
  /** Retorno de campeonato histórico: o formato original e o que o jogo usa no lugar. */
  note?: string;
}

interface RealCircuitEvent { year: number; name: string; organizer: string; tier: 'elite' | 'open'; teams: number; prizePool: number; location: string }
const REAL = circuitEventsJson as RealCircuitEvent[];

/** Os eventos reais mais recentes do catálogo (2025-2026), sem o ano no nome: o ano entra pela temporada. */
const catalog = (name: string): Partial<EventTemplate> => {
  const found = [...REAL].reverse().find((event) => event.name.replace(/\s*20\d\d\s*/, ' ').trim().startsWith(name));
  return found ? { organizer: found.organizer, location: found.location, prizePool: found.prizePool } : {};
};

interface EventExtra { location?: string; prizePool?: number; organizer?: string }

/** Um evento: o que o guia de campeonatos traz (local, premiação) vence o catálogo. */
const E = (name: string, tier: EventTier, month: number, format: EventFormat = 'bracket8', finalBestOf: 3 | 5 = 3, extra: EventExtra = {}): EventTemplate =>
  ({ name, tier, month, format, finalBestOf, ...catalog(name), ...extra });

/**
 * Os dois Majors do ano (Stage 1, 2 e 3 pelo VRS, final MD5). Datas reais: 2026 IEM Cologne (junho) e PGL
 * Singapore (24/11 a 13/12); 2027 FiReSPORTS Buenos Aires (31/05 a 20/06, o primeiro Major na Argentina) e
 * Perfect World Xangai (22/11 a 12/12). Daí em diante, sedes sorteadas por ano entre as que já receberam Major e
 * algumas novas (dá para repetir cidade).
 */
const MAJOR_HOSTS: Array<[string, string]> = [
  ['IEM Katowice Major', 'Katowice, Polônia'],
  ['BLAST Paris Major', 'Paris, França'],
  ['PGL Major Copenhagen', 'Copenhague, Dinamarca'],
  ['StarLadder Budapest Major', 'Budapeste, Hungria'],
  ['IEM Rio Major', 'Rio de Janeiro, Brasil'],
  ['BLAST.tv Austin Major', 'Austin, Estados Unidos'],
  ['IEM Cologne Major', 'Colônia, Alemanha'],
  ['PGL Major Antwerp', 'Antuérpia, Bélgica'],
  ['Perfect World Shanghai Major', 'Xangai, China'],
  ['FiReSPORTS Major Buenos Aires', 'Buenos Aires, Argentina'],
  ['ESL Major Sydney', 'Sydney, Austrália'],
  ['BLAST Major Londres', 'Londres, Reino Unido'],
  ['PGL Major Bucareste', 'Bucareste, Romênia'],
  ['IEM Major São Paulo', 'São Paulo, Brasil'],
  ['StarLadder Major Kyiv', 'Kyiv, Ucrânia'],
  ['Perfect World Major Pequim', 'Pequim, China']
];

export const MAJOR_LOCATIONS = [...MAJOR_HOSTS.map(([, location]) => location), 'Singapura'];

export function majorsOf(year: number): EventTemplate[] {
  const major = (name: string, month: number, location: string) => E(name, 'Major', month, 'major', 5, { location, prizePool: 1250000 });
  if (year <= 2026) return [E('IEM Cologne Major', 'Major', 6, 'major', 5, { location: 'Colônia, Alemanha' }), major('PGL Major Singapore', 11, 'Singapura')];
  if (year === 2027) return [major('FiReSPORTS Major Buenos Aires', 6, 'Buenos Aires, Argentina'), major('Perfect World Shanghai Major', 11, 'Xangai, China')];
  const rng = createSeededRng(`majors:${year}`);
  const first = Math.floor(rng() * MAJOR_HOSTS.length);
  let second = Math.floor(rng() * MAJOR_HOSTS.length);
  if (second === first) second = (second + 1) % MAJOR_HOSTS.length;
  return [major(MAJOR_HOSTS[first][0], 6, MAJOR_HOSTS[first][1]), major(MAJOR_HOSTS[second][0], 11, MAJOR_HOSTS[second][1])];
}

/** Elite mundial (Tier S e Tier A internacional) do guia, com local e premiação. */
function elitePool(year: number): EventTemplate[] {
  return [
    E('BLAST Bounty Winter', 'A', 1),
    E('Intel Extreme Masters Kraków', 'S', 2, 'swiss16', 5, { location: 'Cracóvia, Polônia' }),
    E('BLAST Open Spring', 'S', 3, 'swiss16', 5),
    E('ESL Pro League', 'S', 3, 'swiss16', 5, { location: 'Katowice, Polônia', prizePool: 1000000, organizer: 'ESL' }),
    E('PGL Bucharest', 'A', 4),
    E('Intel Extreme Masters Rio', 'A', 4, 'bracket8', 3, { location: 'Rio de Janeiro, Brasil' }),
    E('Stake Ranked', 'A', 5, 'bracket8', 5, { location: 'Barcelona, Espanha (online)', prizePool: 100000, organizer: 'Stake' }),
    E('Intel Extreme Masters Atlanta', 'A', 5, 'bracket8', 3, { location: 'Atlanta, EUA' }),
    E('XSE Pro League', 'A', 7, 'bracket8', 5, { location: 'Guangzhou, China', prizePool: 1000000 }),
    E('Esports World Cup', 'S', 8, 'swiss16', 5, { location: 'Paris, França', prizePool: 2000000 }),
    // Colônia é o Major de 2026; dali em diante volta a ser IEM Tier S em agosto (guia).
    ...(year >= 2027 ? [E('Intel Extreme Masters Cologne', 'S', 8, 'swiss16', 5, { location: 'Colônia, Alemanha', prizePool: 1000000, organizer: 'ESL' })] : []),
    E('CS Asia Championships', 'S', 9, 'bracket8', 5, { location: 'Xangai, China', prizePool: 1000000 }),
    E('FISSURE Playground', 'A', 9, 'bracket8', 5, { location: 'Suzhou, China', prizePool: 1000000 }),
    E('StarLadder StarSeries Fall', 'S', 10, 'bracket8', 5, { location: 'Barcelona, Espanha', prizePool: 500000 }),
    E('Intel Extreme Masters Beijing', 'S', 10, 'swiss16', 5, { location: 'Pequim, China', prizePool: 1250000 }),
    E('Thunderpick World Championship', 'A', 11, 'bracket8', 5, { location: 'Malta (híbrido)', prizePool: 1000000, organizer: 'Thunderpick' }),
    E('BLAST Rivals Fall', 'S', 11, 'bracket8', 5, { location: 'Chek Lap Kok, Hong Kong', prizePool: 350000, organizer: 'BLAST' }),
    E('BLAST Bounty Fall', 'A', 11)
  ];
}

/** Quem perde a semi joga pelo 3º lugar, como na vida real: PGL (inclusive o Major), Esports World Cup, IEM Beijing e FISSURE Playground. */
const THIRD_PLACE = /^(PGL |Esports World Cup|Intel Extreme Masters Beijing|FISSURE Playground)/;
export const hasThirdPlace = (event: { name: string; kind?: string } | null | undefined): boolean => Boolean(event && event.kind !== 'qualifier' && !event.name.includes('·') && THIRD_PLACE.test(event.name));

export type Region = 'sa' | 'na' | 'eu' | 'asia' | 'oce';
const REGION_OF: Record<string, Region> = {
  Brazil: 'sa', Argentina: 'sa', Chile: 'sa', Uruguay: 'sa', Peru: 'sa', Colombia: 'sa', Paraguay: 'sa', Bolivia: 'sa', Venezuela: 'sa', Ecuador: 'sa',
  'United States': 'na', USA: 'na', Canada: 'na', Mexico: 'na', Guatemala: 'na',
  China: 'asia', Mongolia: 'asia', Japan: 'asia', 'South Korea': 'asia', Korea: 'asia', India: 'asia', Indonesia: 'asia', Philippines: 'asia', Thailand: 'asia', Vietnam: 'asia', Malaysia: 'asia', Singapore: 'asia', Kazakhstan: 'asia', Uzbekistan: 'asia', 'Hong Kong': 'asia', Taiwan: 'asia',
  Australia: 'oce', 'New Zealand': 'oce'
};
export const regionOf = (country: string | null | undefined): Region => (country ? REGION_OF[country] ?? 'eu' : 'eu');

/** Nome da região no guia (Ásia e Oceania são uma macrorregião só). */
type GuideRegion = 'sa' | 'eu' | 'na' | 'apac';
const guideRegion = (region: Region): GuideRegion => (region === 'asia' || region === 'oce' ? 'apac' : region);
const REGION_PLACE: Record<GuideRegion, string> = { sa: 'América do Sul', eu: 'Europa', na: 'América do Norte', apac: 'Ásia e Oceania' };

/** Espalha uma tabela do guia pelo ano (jan a nov), na ordem em que o guia lista. */
const spread = (names: string[], tier: EventTier, region: GuideRegion, finals: string[] = []): EventTemplate[] =>
  names.map((name, index) => E(name, tier, 1 + Math.round((index * 10) / Math.max(1, names.length - 1)), 'bracket8', finals.includes(name) ? 5 : 3, { location: REGION_PLACE[region] }));

/** As tabelas regionais do guia: Tier A (Tier 2 do jogo), Tier B (Challenger) e Tier C (CCT/GC). */
const REGIONAL: Record<GuideRegion, Record<'A' | 'B' | 'C', string[]>> = {
  sa: {
    A: ['CBCS Masters', 'FiReLEAGUE Global Finals · qualificatória SA', 'ESL Challenger · qualificatória SA', 'Thunderpick SA Series', 'CCT South America Series · playoffs', 'BetBoom Dacha · qualificatória SA', 'EPL World Series SA', 'TG Talent Cup Masters', 'KaBuM! Legends Open', 'CBCS Invitational'],
    B: ['CBCS Season 4', 'Circuito Gamers Club Masters', 'CCT South America · fase suíça', 'Liga Gamers Club Série S', 'Desafio dos Gigantes SA', 'BGS Esports · qualificatória SA', 'EPL SA Season · fase de grupos', 'RedZone PRO League', 'CBCS Retake Series', 'Gamergy Argentina Cup', 'CBCS Season 5'],
    C: ['Liga Gamers Club Série B', 'Seletiva aberta do CBCS', 'Seletiva aberta CCT SA', 'Liga Gamers Club Série A', 'Liga TyC Sports SA', 'RedZone Academy Cup', 'Gamers Club Academy League', 'Aorus League', 'Copa Sul-Americana de CS', 'Qualificatória aberta ESL Challenger SA', 'Liga Gamers Club Série A · Copa', 'Seletiva aberta CCT SA · 2']
  },
  eu: {
    A: ['ESL Challenger Europe', 'BLAST Bounty · qualificatória', '1win Private Club Cup', 'BetBoom Dacha Europe', 'Roobet Cup Europe', 'Thunderpick World Championship · qualificatória Europa', 'FISSURE Playground · qualificatória', 'StarLadder StarSeries Fall · qualificatória', 'CCT European Finals', 'Stake Ranked · qualificatória'],
    B: ['CCT Europe Series', 'European Pro League (EPL)', 'RES Regional Series Europe', 'YaLLa Compass', 'BLAST Risings Europe', 'Exemplar European League', 'United21 League Europe', 'ESEA Advanced Europe', 'Thunderpick · seletiva Europa', 'Gamegune European Open', 'CCT Europe Series · finais'],
    C: ['WePlay Academy League', 'ESL Meisterschaft', 'ESEA Main Europe', 'Mistgames Heroes League', 'Seletiva aberta CCT Europe', 'Svenska Elitserien', 'Mistrzostwa Polski', 'Liga Portuguesa de CS (LPCS)', 'UKIC Beyond League', 'Elisa Open Suomi', 'ESEA Intermediate Europe', 'Seletiva aberta CCT Europe · 2']
  },
  na: {
    A: ['ESL Challenger NA', 'ACE North American Masters', 'CCT North America Finals', 'FiReLEAGUE · qualificatória NA', 'Thunderpick NA Series', 'BetBoom Dacha · qualificatória NA', 'EPL World Series NA', 'ECL NA Finals', 'fragster League NA', 'NACS Cup Series'],
    B: ['ESL Challenger League NA', 'CCT North America Series', 'EPL NA · fase de grupos', 'Fragadelphia Main Event', 'BLAST Risings NA', 'NCT Season NA', 'EAGLE NA Cup', 'Mythic Cup', 'Cash Cup NA', 'EAGLE Masters NA', 'CCT North America Series · finais'],
    C: ['ESEA Advanced NA', 'Fragadelphia · qualificatórias LAN', 'NACE Starleague', 'ESEA Open NA', 'Seletiva aberta CCT NA', 'ESEA Main NA', 'College CS Open', 'LANXperience Open', 'GamerzArena NA Cup', "Bally's Esports Open", 'ESEA Intermediate NA', 'Seletiva aberta CCT NA · 2']
  },
  apac: {
    A: ['Asian Champions League', 'eXTREMESLAND Asia', 'ESL Challenger Asia-Pacific', 'ESL Challenger League Asia · playoffs', 'CS Asia Championships · qualificatória', 'BetBoom Dacha · qualificatória Ásia', 'FiReLEAGUE Asia Series', 'XSE Pro League · etapa asiática', 'Perfect World Asia League', 'Skyesports Masters Asia'],
    B: ['ESL Challenger League Asia', 'LPL Pro Oceania', 'Perfect World Arena Premier', 'MESA Pro Series', 'BLAST Risings Asia', 'Skyesports Souvenir Asia', 'EPL Asia Series', '5E Arena Asia Cup', 'OCE Cash Cup Series', 'LPL Challenger Oceania', 'ESL Challenger League Asia · finais'],
    C: ['ESEA Main Asia-Pacific', '5E Play · qualificatórias abertas', 'MESA National Championship', 'LPL Open League Oceania', 'Skyesports Open India', 'Oriente Médio · qualificatórias abertas', 'Sudeste Asiático · qualificatórias abertas', '5E Arena Beginner Series', 'eXTREMESLAND · seletivas abertas', 'ESEA Open Asia-Pacific', 'MESA National Championship · finais', '5E Play · qualificatórias abertas 2']
  }
};

/** Todo o circuito do ano, para a planilha de conteúdo: elite mundial, Majors e as tabelas regionais por tier. */
export function circuitCatalog(year = 2027): Array<EventTemplate & { circuit: string; region: string }> {
  const regional = (Object.entries(REGIONAL) as Array<[GuideRegion, Record<'A' | 'B' | 'C', string[]>]>).flatMap(([region, tiers]) => [
    ...spread(tiers.A, 'B', region, REGIONAL_BO5).map((event) => ({ ...event, circuit: 'Tier 2 do jogo (topo regional)', region: REGION_PLACE[region] })),
    ...spread(tiers.B, 'C', region).map((event) => ({ ...event, circuit: 'Challenger (ligas regionais)', region: REGION_PLACE[region] })),
    ...spread(tiers.C, 'C', region).map((event) => ({ ...event, circuit: 'CCT/GC (base regional)', region: REGION_PLACE[region] }))
  ]);
  return [
    ...majorsOf(year).map((event) => ({ ...event, circuit: 'Major', region: 'Mundo' })),
    ...elitePool(year).map((event) => ({ ...event, circuit: 'Elite mundial (Tier S e 1)', region: 'Mundo' })),
    ...regional
  ];
}

/** Finais MD5 dos regionais grandes (os que o guia mostra decididos em 3-x). */
const REGIONAL_BO5 = ['CBCS Masters', 'Asian Champions League', 'ESL Challenger Europe', 'ESL Challenger NA', 'ESL Challenger Asia-Pacific'];

// ---------------------------------------------------------------------------------------------------------------
// Campeonatos históricos que voltam (planilha de campeonatos com retornos): cada um a cada N anos (com um deslocamento
// fixo pelo nome, igual em todo save, como um calendário de verdade), no máximo um por grupo de rotação no ano, no
// circuito e na região certos. O formato que o jogo não tem vira o mais próximo, com o original dito na tela.
interface Revival { name: string; circuit: string; region: string; tier: EventTier; month: number; formatOriginal: string; format: EventFormat; finalBestOf: 3 | 5; organizer: string; location: string; prizePool: number; teams: number; periodYears: number; rotationGroup: string; note: string }
const REVIVALS = (revivalsJson as unknown as { revivals: Revival[] }).revivals;
const FORMAT_LABEL: Record<EventFormat, string> = { bracket8: 'mata-mata de 8', swiss16: 'suíça de 16 + mata-mata', major: 'Major' };
const PLACE_REGION: Record<string, GuideRegion | 'world'> = { Mundo: 'world', 'América do Sul': 'sa', Europa: 'eu', 'América do Norte': 'na', 'Ásia e Oceania': 'apac' };
const CIRCUIT_LEVEL: Record<string, number[]> = { 'Elite mundial (Tier S e 1)': [0, 1], 'Tier 2 do jogo (topo regional)': [2], 'Challenger (ligas regionais)': [3] };
const nameOffset = (name: string, period: number) => Math.floor(createSeededRng(`revival:${name}`)() * period);

/** Os retornos que acontecem no ano para o nível e a região (um por grupo de rotação). */
export function revivalsOf(year: number, level: number, region: Region): EventTemplate[] {
  const guide = guideRegion(region);
  const due = REVIVALS.filter((revival) => (CIRCUIT_LEVEL[revival.circuit] ?? []).includes(level)
    && (PLACE_REGION[revival.region] === 'world' || PLACE_REGION[revival.region] === guide)
    && (year + nameOffset(revival.name, revival.periodYears)) % revival.periodYears === 0);
  const byGroup = new Map<string, Revival>();
  for (const revival of due) {
    const current = byGroup.get(revival.rotationGroup);
    // Dois do mesmo grupo no mesmo ano: fica um (sorteio fixo pelo ano).
    if (!current || createSeededRng(`revival-group:${revival.rotationGroup}:${year}:${revival.name}`)() > 0.5) byGroup.set(revival.rotationGroup, revival);
  }
  // Premiação anda um pouco por ano (até 10% para cada lado), sem sair do patamar.
  return [...byGroup.values()].map((revival) => {
    const drift = 1 + (createSeededRng(`revival-prize:${revival.name}:${year}`)() - 0.5) * 0.2;
    // O jogo tem mata-mata de 8 e suíça de 16: só a suíça original fica igual.
    const changed = !(revival.format === 'swiss16' && /suíço/i.test(revival.formatOriginal));
    return {
      // "Revival" sai do nome: a ficha mostra o selo Retorno e a nota de que é um retorno fictício.
      name: revival.name.replace(/\s+Revival$/i, ''), tier: revival.tier, month: Math.min(11, revival.month), format: revival.format, finalBestOf: revival.finalBestOf,
      organizer: revival.organizer, location: revival.location, prizePool: Math.round((revival.prizePool * drift) / 1000) * 1000,
      note: `Retorno fictício de um campeonato histórico. Formato original: ${revival.formatOriginal}${changed ? `; aqui: ${FORMAT_LABEL[revival.format]}` : ''}.`
    };
  });
}

const circuitByYear = new Map<number, EventTemplate[]>();
/**
 * O circuito mundial do ano: os 2 Majors, a elite (Tier S e Tier A internacional) e os retornos de elite. É o mesmo
 * para todas as carreiras (os retornos de elite são do "Mundo", não de uma região), em ordem de mês e de nome. O
 * circuito do mundo (circuit.ts) joga cada um deles, com ou sem você.
 */
export function worldCircuitOf(year: number): EventTemplate[] {
  const cached = circuitByYear.get(year);
  if (cached) return cached;
  const events = [...majorsOf(year), ...elitePool(year), ...revivalsOf(year, 0, 'eu')]
    .sort((a, b) => a.month - b.month || a.name.localeCompare(b.name));
  circuitByYear.set(year, events);
  return events;
}

/** No máximo 6 Tier S (fora os Majors), 8 no ano cheio, e 2 campeonatos no mesmo mês. */
export const S_TIER_CAP = 6;
export const FULL_S_TIER_CAP = 8;
const MONTH_CAP = 2;

const lanPool = (): EventTemplate[] => Array.from({ length: 12 }, (_, index) => E(`Circuito amador da lan house · Etapa ${index + 1}`, 'C', index + 1));

/** Quantos campeonatos cada nível joga por temporada (sorteado pela seed): Tier S e 1 8-12, Tier 2 8-10,
 *  Challenger 8-11, CCT/GC 9-12, lan house 6. */
export const EVENT_RANGE: Record<number, [number, number]> = { 0: [8, 12], 1: [8, 12], 2: [8, 10], 3: [8, 11], 4: [9, 12], 5: [6, 6] };

/** O ano cheio da elite e do Tier S (decisão do dono, 2027-01-01): time de topo joga uns 16 por ano na vida real (a Vitality
 *  jogou 16 em 2025). Os outros níveis seguem com EVENT_RANGE. Vale da temporada `vrsFrom` em diante, como o ranking novo. */
export const FULL_EVENT_RANGE: Record<number, [number, number]> = { 0: [14, 17], 1: [14, 17] };
export const eventRange = (level: number, full: boolean): [number, number] => (full ? FULL_EVENT_RANGE[level] : undefined) ?? EVENT_RANGE[level] ?? [8, 10];
/** Mais que isto na temporada é ano cheio. */
export const PACKED_OVER = 12;
interface YearOf { vrsFrom?: number; seasonNumber: number; calendar?: ReadonlyArray<{ kind?: string; tier?: EventTier }> | null }
/** Esta temporada já pode ter o ano cheio? Sem estado (carreira que vai começar), sim. */
export const fullYear = (state?: YearOf | null): boolean => !state || (state.vrsFrom !== undefined && state.seasonNumber >= state.vrsFrom);
/** O calendário desta temporada é de ano cheio: mais de PACKED_OVER campeonatos de elite. */
export const packedYear = (state: YearOf): boolean => fullYear(state)
  && (state.calendar ?? []).filter((entry) => entry.kind !== 'qualifier' && ['Major', 'S', 'A'].includes(entry.tier ?? '')).length > PACKED_OVER;

export function eventCount(level: number, seed: string, full = false): number {
  const [min, max] = eventRange(level, full);
  return min + Math.floor(createSeededRng(`${seed}:count`)() * (max - min + 1));
}

/**
 * Sorteia `count` campeonatos do circuito do nível (sem repetir), em ordem de mês. Tier S e 1 jogam a elite
 * mundial e os 2 Majors; Tier 2 joga o topo regional do guia (tier B); Challenger e CCT/GC as ligas regionais
 * (tier C). Os Majors que faltarem entram depois (qualifiers.ts), e a vaga neles sai só do ranking (VRS).
 */
export function seasonEvents(level: number, region: Region, count: number, seed: string, year = 2026): EventTemplate[] {
  const rng = createSeededRng(`${seed}:events`);
  const majors = majorsOf(year);
  const topCap = count > PACKED_OVER && level <= 1 ? FULL_S_TIER_CAP : S_TIER_CAP;
  // Sorteio sem repetir, respeitando o teto de Tier S e o de campeonatos no mesmo mês (contando o que já está dentro).
  const pick = (pool: EventTemplate[], amount: number, already: EventTemplate[] = []) => {
    const copy = [...pool];
    const chosen: EventTemplate[] = [];
    const fits = (event: EventTemplate) => [...already, ...chosen].filter((other) => other.month === event.month).length < MONTH_CAP
      && (event.tier !== 'S' || [...already, ...chosen].filter((other) => other.tier === 'S').length < topCap);
    while (chosen.length < amount && copy.length) {
      const candidate = copy.splice(Math.floor(rng() * copy.length), 1)[0];
      if (fits(candidate)) chosen.push(candidate);
    }
    return chosen;
  };
  const guide = guideRegion(region);
  const revivals = revivalsOf(year, level, region);
  let events: EventTemplate[];
  // Pedido de poucos eventos (troca no fim do ano): nunca enfia os 2 Majors à força.
  if (level <= 1) events = count >= 3 ? [...majors, ...pick([...elitePool(year), ...revivals], count - 2, majors)] : pick([...elitePool(year), ...revivals], count);
  // Regional não é tier A do mundo: o topo regional (CBCS Masters, ESL Challenger SA…) é tier B, e as ligas e
  // temporadas regionais (CBCS Season, Gamers Club Série S…) são tier C, como no guia (CBCS = Tier 3/B/C).
  else if (level === 2) events = [...pick([...spread(REGIONAL[guide].A, 'B', guide, REGIONAL_BO5), ...revivals], count - 1, [majors[0]]), majors[0]];
  else if (level === 3) events = [...pick([...spread(REGIONAL[guide].B, 'C', guide), ...revivals], count - 1, [majors[0]]), majors[0]];
  else if (level === 4) events = pick(spread(REGIONAL[guide].C, 'C', guide), count);
  else events = lanPool().slice(0, count);
  return events.sort((a, b) => a.month - b.month);
}

export const MONTH_LABEL = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const TIER_LABEL: Record<EventTier, string> = { Major: 'Major', S: 'Tier S', A: 'Tier A', B: 'Tier B', C: 'Tier C' };
