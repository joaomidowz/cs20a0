// src/lib/game/playerCareer/engine.ts
// Motor do modo Carreira de Jogador (RPG): criação, temporadas na pirâmide real (lan house → GC/CCT → tier 2 →
// Major), mercado de ofertas, envelhecimento pelo motor calibrado (career/aging.ts) e veredito de aposentadoria.
// Assimetrias de função seguem o desenho do artifact (AWPer rating alto/oscila; IGL rating menor mas time mais
// forte) e os pesos do worldGen. Tudo determinístico por seed da carreira.
import type { CallMemory } from './callMemory';
import type { EventFacts, PackedStats } from './eventStats';
import { createSeededRng } from '../simulation';
import { applyAging, type AgingEntity } from '../career/aging';
import { orgIn, rosterIn, seatMovesOf, seatSlotOf, MID_YEAR_MONTH, windowActive, type SquadHold } from './world';
import { arrivalAt, type Arrival } from './teamFit';
import { eventCount, eventRange, fullYear, PACKED_OVER, regionOf, seasonEvents, type EventFormat, type EventTier, type Region } from './calendar';
import { eventNow } from './circuitLife';
import { academiesOf, academyParentOf, calibration, memberCatalogOverall, memberNick, memberRoles, nationFits, openSeatsOf, ORG_BASE_POWER, orgLanguage, REAL_ONLY_LEVEL, sceneOrgById, sceneOrgs, type SceneOrg } from './data';
import { randomNick } from './extraTeams';
import { seasonAwards } from './awards';
import { bodyNextYear, injuryShift } from './bodyState';
import { PHENOM, hypeBar, isPhenom, underHype } from './phenom';
import { ageDecline, careerGrowth, ceilingBonusOf, GROWTH_LAST_AGE, mediaHeavy, provenDefaults, seasonTrainOf, sessionsPerOverall, teamCeilingOf } from './growth';
import { crewNextYear, type CrewTraining } from './crew';
import { nextRise, risenBy, type SquadRise } from './rise';
import { matesOf } from './squad';
import { baseLevelOf, currentLevelOf, homeLevelOf, legacyEventTier } from './tiers';
import { nextOrgTiers } from './orgLife';
import { teamNameOf, type SceneLevels } from './startScene';
import { circuitClock } from './circuit';
import { CHASE_DEPTH, CHASE_MONTHS, regionStanding, upcomingMajor } from './majorSlots';
import { rankOrderAt } from './ranking';
import { entryKind, needsQualifierFor, withQualifiers } from './qualifiers';
import { trophyArt } from './trophyArt';
import { myFluency, type Language } from './language';
import { pickOffers, PROJECT_OVERALL_MID, projectOffer, rememberOffers, seatKeepsIdentity, type BlockedOffer, type OfferGroup, type RecentOffer } from './offers';
import { agentCutOf, moveMoney, payday, type Wallet } from './purse';
import { buyoutFor, buyoutOf, softBuyout, contractFrom, contractYears, coversNext, monthlySalary, projectOf, RENEW_MARGIN, RESCIND_MARGIN, SALE_CHANCE, yearSalary, yearsLeft, type CareerContract, type CareerProject } from './contracts';
import type { Rival, Rivalry } from './rivals';
import type { DayLog } from './dayEvents';
import type { Heat } from './push';
import type { Scouted } from './finalScout';
import type { TeamStudy } from './teamStudy';
import type { DuoMove, Friend, OfferDuo } from './friends';
import { closePersonalGoal, type PersonalGoal } from './personalGoals';
import { forgetOldMaps } from './mapRotation';
import type { DecisionLog } from './decisions';
import { diaryAt, type WorldDiary } from './diary';
import { catchUpDiary, closeDiaryYear, settleYourRumour, yourRumourOf } from './living';
import { lifeOf, type CareerLife } from './life';
import { clubKeepsYou, CORE_PERKS, youAreCore } from './core';
import type { Talk, TalkMemory } from './talks';
import type { MapId } from '../types';
import type { EventArc, StudyCut } from './form';

export type PlayerRole = 'awper' | 'rifler' | 'entry' | 'igl' | 'lurker' | 'support';

/** Origem do jogador criado: define idade de entrada, começo, teto e ritmo — a distribuição de desfechos
 *  (flop no C/B, salto pro tier 1, pico GOAT) é medida por simulação em playerCareerSimulation.test.ts. */
export type PlayerArchetype = 'prodigio' | 'talento-bruto' | 'solido' | 'tardio' | 'fenomeno';

export interface ArchetypeMeta {
  label: string;
  blurb: string;
  /** Idade sorteada quando ninguém escolhe. */
  entryAge: [number, number];
  /** Idades em que a criação oferece esta origem (toda idade tem pelo menos duas). */
  pickAge: [number, number];
  startOverall: [number, number];
  potential: [number, number];
  /** Poucos nascem com um teto bem acima dos outros da mesma origem: a chance e a faixa deles. */
  rare?: { chance: number; potential: [number, number] };
  devRate: [number, number];
  /** Só por sorte (phenom.ts): a criação não oferece. */
  luck?: boolean;
}

export const ARCHETYPES: Record<PlayerArchetype, ArchetypeMeta> = {
  prodigio: {
    label: 'Prodígio',
    blurb: 'Chama atenção cedo. Teto de estrela, mas é quem mais trava se não entregar.',
    entryAge: [16, 16], pickAge: [16, 17], startOverall: [65, 70], potential: [80, 97], devRate: [0.85, 1.3]
  },
  'talento-bruto': {
    label: 'Talento bruto',
    blurb: 'Chega cru e longe do topo. Pode explodir mais tarde.',
    entryAge: [16, 17], pickAge: [16, 18], startOverall: [57, 62], potential: [76, 94], devRate: [0.85, 1.25]
  },
  solido: {
    label: 'Player sólido',
    blurb: 'Carreira estável no circuito. Passar de 90 é raro, mas dá.',
    entryAge: [17, 18], pickAge: [17, 20], startOverall: [64, 69], potential: [70, 82], rare: { chance: 0.1, potential: [86, 88] }, devRate: [0.9, 1.05]
  },
  tardio: {
    label: 'Estreia tardia',
    blurb: 'Chega mais velho e pronto. Janela curta: sobe logo ou fica no Tier B.',
    entryAge: [19, 20], pickAge: [19, 20], startOverall: [68, 73], potential: [74, 89], devRate: [1.0, 1.15]
  },
  fenomeno: {
    label: 'Fenômeno',
    blurb: 'Nasce pronto e já na mira de time grande. Difícil é manter: dois anos de cobrança em dobro.',
    entryAge: [16, 17], pickAge: [16, 17], startOverall: [82, 85], potential: [93, 99], devRate: [1.0, 1.3], luck: true
  }
};

/** As origens que a criação oferece (o Fenômeno só vem no sorteio). */
export const PICKABLE_ORIGINS = (Object.keys(ARCHETYPES) as PlayerArchetype[]).filter((key) => !ARCHETYPES[key].luck);

/** O maior teto que a origem pode sortear. */
export const topPotential = (archetype: PlayerArchetype): number => Math.max(ARCHETYPES[archetype].potential[1], ARCHETYPES[archetype].rare?.potential[1] ?? 0);

/** O teto de um sorteio de 0 a 1. Com `rare`, a ponta de cima do sorteio é dos poucos que nascem com teto alto. */
export function potentialFor({ potential, rare }: ArchetypeMeta, roll: number): number {
  const at = ([low, high]: [number, number], share: number) => low + Math.floor(share * (high - low + 1));
  if (!rare) return at(potential, roll);
  const common = 1 - rare.chance;
  return roll < common ? at(potential, roll / common) : at(rare.potential, (roll - common) / rare.chance);
}

/** As idades que a criação deixa escolher. */
export const START_AGES = [16, 17, 18, 19, 20] as const;
/** As origens possíveis para quem começa com esta idade. */
export const originsFor = (age: number): PlayerArchetype[] =>
  PICKABLE_ORIGINS.filter((key) => age >= ARCHETYPES[key].pickAge[0] && age <= ARCHETYPES[key].pickAge[1]);

/** Trade-offs de função: viés de rating, oscilação e o quanto carrega o time (filosofia do artifact + ROLE_WEIGHTS). */
export const ROLE_META: Record<PlayerRole, { label: string; ratingBias: number; variance: number; teamImpact: number; blurb: string }> = {
  awper: { label: 'AWPer', ratingBias: 0.08, variance: 0.16, teamImpact: 0, blurb: 'Rating alto, oscila mais. Carrega o time nos dias bons.' },
  rifler: { label: 'Rifler', ratingBias: 0.02, variance: 0.08, teamImpact: 0, blurb: 'Duelo em qualquer distância. Joga onde o time precisar.' },
  entry: { label: 'Entry fragger', ratingBias: -0.05, variance: 0.10, teamImpact: 0, blurb: 'Abre os bombs. Morre primeiro, rating mais baixo.' },
  igl: { label: 'IGL', ratingBias: -0.10, variance: 0.07, teamImpact: 3, blurb: 'Faz a call. Rating menor, time bem mais forte.' },
  lurker: { label: 'Lurker', ratingBias: 0.0, variance: 0.05, teamImpact: 0, blurb: 'Joga sozinho no outro lado do mapa. Consistente.' },
  support: { label: 'Suporte', ratingBias: -0.04, variance: 0.06, teamImpact: 1, blurb: 'Flash, smoke e trade. Pouco holofote, muito título.' }
};


export interface TournamentResult {
  name: string;
  /** Não classificado · Stage 1 · Stage 2 · Fase suíça · Quartas · Semis · Vice · Campeão */
  placement: string;
  rating: number; // rating do kill feed real do motor (Rating 3.0)
  seriesWins: number;
  seriesLosses: number;
  /** Não jogou (não se classificou para o Major): não conta na média, nem no corte. */
  skipped?: boolean;
  /** Tier do evento (Major, S, A, B, C), para o histórico de títulos. */
  tier?: EventTier;
  /** Você ficou no banco: o time jogou com o substituto (não conta no seu rating nem no HLTV). */
  benched?: boolean;
  /** Campeão do evento e o MVP (pelo kill feed de todas as séries, como no modo online). */
  champion?: string;
  mvp?: EventMvp;
  /** Suas jogadas no evento (ace, quad, clutch): viram fãs e marcam o histórico. */
  plays?: EventPlays;
  /** O mata-mata inteiro: quem passou, quem caiu e os placares. */
  bracket?: BracketLine[];
  /** Todos os times que você enfrentou no evento, a fase, o placar (seu lado primeiro) e se ganhou a série. */
  opponents?: Array<{ team: string; won: boolean; phase?: string; score?: string; /** Vitória de azarão (push.ts). */ giant?: boolean; /** Mapas e números dos dez (matchSheet.ts). Só na temporada em curso e na anterior; save antigo: sem. */ sheet?: import('./matchSheet').PackedMatch }>;
  /** Major: a tabela final de cada stage (time, campanha e se passou). */
  stages?: Array<{ stage: string; standings: Array<{ name: string; wins: number; losses: number; status: string; you?: boolean }> }>;
  /** Suas jogadas do evento com mapa, round e adversário (as melhores, até 8). */
  highlights?: PlayHighlight[];
  /** Colocação de cada time do campeonato (1 = campeão, 2 = vice, 3 = semis, 5 = quartas, 9/17/25 = caiu na suíça ou
   *  num stage do Major); o seu time com o id da sua org. Alimenta o ranking. Saves antigos: sem. */
  placements?: Array<{ orgId: string; place: number }>;
  /** Todas as séries do campeonato, pela posição em `placements` (eventStats.ts duelsOf): o ranking lê a força de cada adversário. */
  duels?: number[];
  /** O time pelo qual você jogou (troca no meio da temporada) e o mês do campeonato. Saves antigos: sem. */
  orgId?: string;
  month?: number;
  /** Onde foi (travel.ts): o ano em viagens. Saves antigos: sem. */
  location?: string;
  /** Os melhores do campeonato pelo kill feed (até 8), como no circuito do mundo. */
  topPlayers?: Array<{ nick: string; orgId: string; rating: number }>;
  /** A linha de todos que jogaram (rating e rounds): o rating da temporada no ranking. Saves antigos: sem; o histórico
   *  guarda só o da última temporada (é o que o ranking ainda lê). */
  lines?: EventLine[];
  /** Eliminações, viradas e mapas em ordem (eventStats.ts): só na temporada atual e na última, como `lines`. */
  facts?: EventFacts;
  /** A sua linha completa no campeonato: fica para sempre no histórico (marcos e números da carreira). */
  me?: PackedStats;
  /** Jogo grande: [rounds, rating] seus no campeonato inteiro, no mata-mata e contra o top 5 (headToHead.ts). */
  big?: { all: [number, number]; playoff?: [number, number]; top5?: [number, number] };
}

/** A linha de um jogador no campeonato, na mesma régua de rating do MVP (Rating 3.0 contra o campeonato inteiro). */
export interface EventLine { nick: string; orgId: string; rating: number; rounds: number; /** Os números completos (eventStats.ts STAT_KEYS). Linha antiga: sem. */ s?: PackedStats }

export interface PlayHighlight { kind: 'ace' | 'quad' | 'triple' | 'clutch' | 'comeback'; kills: number; against?: number; /** Virada: o pior placar do mapa, o seu primeiro ("3-10"). */ from?: string; map: string; round: number; opponent: string }

/** Tier de um resultado antigo (antes do calendário real): pelo nível do time na temporada. */

export interface TrophyCase { byTier: Record<EventTier, number>; /** Vices (final perdida) por tier. */ runnerUpByTier: Record<EventTier, number>; runnerUps: number; mvps: number; /** MVPs de Major (já contados em `mvps`). */ majorMvps: number; evps: number; aces: number; total: number; clutches: number; hltvBest: number | null; hltvTop1: number; hltvTop20: number; rookie: boolean }

/** A temporada sem as linhas de todos os jogadores dos campeonatos (o resto do resultado fica). */
function withoutLines(log: SeasonLog): SeasonLog {
  if (!log.tournaments.some((result) => result.lines || result.facts || result.duels || result.opponents?.some((game) => game.sheet))) return log;
  return { ...log, tournaments: log.tournaments.map(({ lines: _lines, facts: _facts, duels: _duels, ...result }) => (result.opponents ? { ...result, opponents: result.opponents.map(({ sheet: _sheet, ...game }) => game) } : result)) };
}

/** EVP: os 4 melhores do campeonato depois do MVP (pelo rating de quadra), no seu campeonato e no circuito do mundo. */
export const EVPS_PER_EVENT = 4;

/** Os EVPs de um campeonato: os melhores pelo rating tirando o MVP (empate pelo nick), do maior para o menor. */
export function evpsOf<T extends { nick: string; rating: number }>(topPlayers: ReadonlyArray<T> | undefined, mvpNick: string | undefined): T[] {
  const mvp = mvpNick?.toLowerCase();
  return [...(topPlayers ?? [])]
    .filter((player) => player.nick.toLowerCase() !== mvp)
    .sort((a, b) => b.rating - a.rating || (a.nick < b.nick ? -1 : a.nick > b.nick ? 1 : 0))
    .slice(0, EVPS_PER_EVENT);
}

/** Os EVPs de um campeonato, em minúsculas. */
export const evpNicksOf = (topPlayers: ReadonlyArray<{ nick: string; rating: number }> | undefined, mvpNick: string | undefined): string[] =>
  evpsOf(topPlayers, mvpNick).map((player) => player.nick.toLowerCase());

/** Você foi EVP do campeonato (o nick da carreira está entre os EVPs do topPlayers dele). */
export const isYourEvp = (result: TournamentResult, nick: string): boolean =>
  !result.skipped && !result.mvp?.you && evpNicksOf(result.topPlayers, result.mvp?.nick).includes(nick.toLowerCase());

/** Sala de troféus: títulos e vices por tier (Major, S, A, B, C), MVPs e EVPs de evento e aces da carreira (inclui a
 *  temporada em curso). */
export function trophyCase(state: PlayerCareerState): TrophyCase {
  const byTier: Record<EventTier, number> = { Major: 0, S: 0, A: 0, B: 0, C: 0 };
  const runnerUpByTier: Record<EventTier, number> = { Major: 0, S: 0, A: 0, B: 0, C: 0 };
  let mvps = 0;
  let majorMvps = 0;
  let evps = 0;
  let aces = 0;
  const count = (result: TournamentResult, orgLevel: number) => {
    if (result.placement === 'Campeão') byTier[result.tier ?? legacyEventTier(orgLevel)] += 1;
    if (result.placement === 'Vice' && !result.skipped) runnerUpByTier[result.tier ?? legacyEventTier(orgLevel)] += 1;
    if (result.mvp?.you) mvps += 1;
    if (result.mvp?.you && result.tier === 'Major') majorMvps += 1;
    if (isYourEvp(result, state.nick)) evps += 1;
    aces += result.plays?.aces ?? 0;
  };
  let clutches = 0;
  for (const log of state.history) for (const result of log.tournaments) { count(result, log.orgLevel); clutches += result.plays?.clutches ?? 0; }
  // A temporada em curso é jogada no nível de hoje (a promoção só vale na virada).
  const level = currentLevelOf(state, state.orgId);
  for (const entry of state.calendar ?? []) if (entry.result && entryKind(entry) === 'event') { count(entry.result, level); clutches += entry.result.plays?.clutches ?? 0; }
  const ranks = state.history.flatMap((log) => (log.hltvRank ? [log.hltvRank] : []));
  return {
    byTier, runnerUpByTier, runnerUps: Object.values(runnerUpByTier).reduce((sum, value) => sum + value, 0),
    mvps, majorMvps, evps, aces, clutches, total: Object.values(byTier).reduce((sum, value) => sum + value, 0),
    hltvBest: ranks.length ? Math.min(...ranks) : null,
    hltvTop1: ranks.filter((rank) => rank === 1).length,
    hltvTop20: ranks.filter((rank) => rank <= 20).length,
    rookie: state.history.some((log) => log.rookie?.you)
  };
}

/** Um troféu da estante: título de Major ou Tier S, e medalha de MVP ou EVP nos campeonatos grandes (Major e Tier S).
 *  `art` é a folha de sprite (o troféu do organizador, trophyArt.ts) e `height`, a altura do quadro dela. */
export interface ShelfTrophy { kind: 'major' | 's' | 'mvp' | 'evp'; name: string; year: number; tier: EventTier; art: string; height: number }

/** A estante da carreira (inclui a temporada em curso), na ordem em que foram ganhos. */
export function trophyShelf(state: PlayerCareerState): ShelfTrophy[] {
  const items: ShelfTrophy[] = [];
  const push = (result: TournamentResult, year: number) => {
    const tier = result.tier;
    if (result.skipped || (tier !== 'Major' && tier !== 'S')) return;
    if (result.placement === 'Campeão') items.push({ kind: tier === 'Major' ? 'major' : 's', name: result.name, year, tier, ...trophyArt('title', tier, result.name) });
    if (result.mvp?.you) items.push({ kind: 'mvp', name: result.name, year, tier, ...trophyArt('mvp', tier, result.name) });
    else if (isYourEvp(result, state.nick)) items.push({ kind: 'evp', name: result.name, year, tier, ...trophyArt('evp', tier, result.name) });
  };
  for (const log of state.history) for (const result of log.tournaments) push(result, log.year);
  for (const entry of state.calendar ?? []) if (entry.result && entryKind(entry) === 'event') push(entry.result, state.year);
  return items;
}

export interface EventMvp { nick: string; team: string; rating: number; you?: boolean }
export interface EventPlays { aces: number; quads: number; clutches: number }
export interface BracketLine { phase: 'quarterfinal' | 'semifinal' | 'thirdPlace' | 'final'; a: string; b: string; scoreA: number; scoreB: number; aWon: boolean; /** Lado do seu time na série, quando é sua. */ you?: 'a' | 'b' }

/** Um campeonato da temporada, disputado um a um no motor de Major. */
export interface CalendarEntry {
  index: number;
  name: string;
  status: 'UPCOMING' | 'PLAYED';
  result?: TournamentResult;
  /** Campeonato real do circuito: mês (1-12), tier do evento, formato e final em MD3/MD5. */
  month?: number;
  tier?: EventTier;
  format?: EventFormat;
  finalBestOf?: 3 | 5;
  organizer?: string;
  location?: string;
  prizePool?: number;
  /** Retorno de campeonato histórico: o formato original e o que o jogo usa no lugar. */
  note?: string;
  /** Campeonato ou qualificatória (saves antigos: sem, é campeonato). A qualificatória vale vaga no campeonato do mundo
   *  `qualifiesFor` (a `key` do WorldEvent, circuit.ts). */
  kind?: 'event' | 'qualifier';
  qualifiesFor?: string;
}

/** O que o save guarda de um evento em andamento: a chave e as séries já fechadas (rebuild determinístico). */
export interface LiveEventSave {
  eventIndex: number;
  played: Record<string, unknown>;
  /** Major: o stage em andamento e as séries dos stages já passados. */
  stage?: 'stage1' | 'stage2' | 'stage3' | null;
  carry?: { wins: number; losses: number };
  /** O ranking (ids em ordem) congelado no começo do campeonato: a chave não muda até o resultado ser gravado. */
  ranking?: string[];
  /** Começou com as vagas do Major só pelo ranking (majorSlots.ts). Save antigo no meio de um Major: sem, a chave fica como era. */
  vrs?: boolean;
  /** Fase do time e estudo dos rivais congelados quando o campeonato começou (form.ts). Save antigo: calcula do estado. */
  arc?: EventArc;
  /** O dia de cada série sua (dayEvents.ts): a ocorrência, o que você fez e a força que isso deu. */
  days?: Record<string, DayLog>;
  /** O embalo com que este campeonato (ou este stage) começou (push.ts). */
  heat?: Heat;
}

/** Atributos que o treino entre campeonatos pode acumular de bônus (efeitos da Dinastia, dynasty/training.ts). */
export type TrainedAttribute = 'firepower' | 'support' | 'clutch' | 'entry' | 'mental' | 'consistency' | 'igl' | 'awp';
export type TrainedBonus = Partial<Record<TrainedAttribute, number>>;

export interface CareerOffer {
  orgId: string;
  orgName: string;
  orgLevel: number;
  salaryUsd: number;
  /** Duração do contrato proposto, em temporadas (1 a 3). */
  years?: number;
  /** renewal: o seu time renovando · buyout: time que paga a sua multa · sale: o seu time te vendeu (não dá para ficar) ·
   *  promotion: o time principal sobe você da base · loan: empréstimo de uma temporada · return: voltar para a base. */
  kind?: 'renewal' | 'buyout' | 'sale' | 'promotion' | 'loan' | 'return';
  /** A multa que o time de lá paga para te tirar (buyout e sale). */
  buyoutUsd?: number;
  /** O time quer formar você ao lado de um veterano. */
  project?: CareerProject;
  /** Você pediu para a dupla ir junto, e a resposta (friends.ts). */
  duo?: OfferDuo;
  /** A sua contraproposta e a resposta (money.ts), e o que ela mudou. */
  talk?: import('./money').OfferTalk;
  bonusUsd?: number;
  buyoutCut?: number;
}

/** Corte ou proposta no meio da temporada, esperando a sua decisão. */
export interface PendingMove {
  /** cut: o time te cortou · poach: um time de cima te chamou · request: você pediu para sair · folded: a organização do
   *  seu time acabou. */
  kind: 'cut' | 'poach' | 'request' | 'folded';
  /** Média de rating dos últimos campeonatos que motivou a mudança. */
  average: number;
  reason: string;
  offers: CareerOffer[];
}

/** A organização do seu time em risco (orgLife.ts): `boato`, o futuro virou assunto; `reuniao`, a diretoria chamou você e espera
 *  resposta; `ficou`, você disse que fica; `junto`, ela acabou e você segue com o elenco, sem salário, até alguém comprar. */
export interface ClubCrisis { orgId: string; stage: 'boato' | 'reuniao' | 'ficou' | 'junto'; season: number; month: number }

export interface SeasonLog {
  /** Cumpriu a meta do clube (clubGoal)? Sem o campo: lan house ou temporada de antes da meta. */
  goalMet?: boolean;
  /** A meta pessoal que você escolheu e se bateu. */
  personalGoal?: { text: string; met: boolean };
  seasonNumber: number;
  year: number;
  orgId: string;
  orgName: string;
  orgLevel: number;
  tournaments: TournamentResult[];
  seasonRating: number;
  overallBefore: number;
  overallAfter: number;
  titles: number;
  injury: string | null;
  agingNote: string | null;
  /** Parceiros que evoluíram com você neste ano (rise.ts). */
  risers?: string[];
  /** Fenômeno: a temporada ficou abaixo do que cobravam, e o teto baixou. */
  hypeMiss?: boolean;
  /** Idade ao fim da temporada e quanto a idade tirou de overall (declínio de veterano). */
  age?: number;
  ageDecline?: number;
  /** O corpo pediu para parar (risco real de aposentadoria pela idade): só um aviso, a decisão é sua. */
  retireHint?: boolean;
  /** Overall que o treino somou durante a temporada (já está em overallBefore) e as sessões que contaram. */
  trainingGain?: number;
  trainingSessions?: number;
  /** Teto conquistado no fechamento: o treino passou do teto e a temporada foi sem lesão. */
  ceilingGain?: number;
  /** Ano de elite (rating e top 5 da HLTV), e se ele subiu o teto em 1 no fechamento. */
  proven?: boolean;
  provenGain?: number;
  /** O treino passou do teto, mas a lesão segurou: não virou teto novo nesta temporada. */
  ceilingBlocked?: boolean;
  /** Trocas de time durante a temporada (cortes, propostas aceitas). */
  moves?: string[];
  /** O seu time subiu ou caiu de tier no fim da temporada. */
  orgChange?: { from: number; to: number };
  /** Salário do ano que caiu no caixa (12 meses do contrato). */
  salaryPaid?: number;
  /** Como o contrato terminou a temporada: renovação oferecida, livre, rescindido ou vendido. */
  contractNote?: string;
  /** Top 20 HLTV da temporada (você incluso, se entrou) e a sua posição (null: jogou pouco para ranquear). */
  hltvTop?: RankedPlayer[];
  hltvRank?: number | null;
  /** Rookie of the Year da temporada (quem estreou em Major) e se foi você. */
  rookie?: RankedPlayer | null;
  rookieEligible?: boolean;
}

/** Por que um jogador tem os pontos do ranking de jogadores (D7b): contagens e pontos de cada parte. */
export interface RankingReasons {
  titles: number;
  mvps: number;
  evps: number;
  /** Pontos de colocação do time (título, final, semifinal e quartas), já com o peso do tempo. */
  placements: number;
  mvpPoints: number;
  evpPoints: number;
  /** Força de quem joga (overall acima de 70). Só nos rankings salvos antes do rating da temporada; hoje é 0. */
  strength: number;
  /** O que ainda sobra do ranking real de partida (some no começo da segunda temporada). */
  base: number;
  /** Rating da temporada (média dos campeonatos pelos rounds jogados) e quantos campeonatos entraram nele. */
  rating?: number;
  events?: number;
  /** Pontos do rating: o rating ajustado pelo tier de cada campeonato, acima do piso. */
  ratingPoints?: number;
}

export interface RankedPlayer { nick: string; team: string; score: number; you?: boolean; /** Rating da temporada (o seu é o real; o da cena, pela força). */ rating?: number; teamId?: string; age?: number | null; /** Ranking de jogadores (D7b): os pontos e o motivo deles. */ points?: number; reasons?: RankingReasons }

export interface CareerVerdict {
  seasons: number;
  titles: number;
  bestOverall: number;
  topOrgName: string | null;
  topOrgLevel: number;
  bestSeasonRating: number;
  line: string;
  /** Chegou aos 40: pendurou o mouse e virou coach. */
  becameCoach?: boolean;
}

/** Um jogador do banco (ou que entrou no lugar de um titular): jovem evolui a cada temporada até o teto. */
export interface BenchPlayer {
  nick: string; role: PlayerRole; overall: number; potential: number; born: number; country: string | null;
  /** Jogador do mundo que você trouxe sem time (recruitFreeAgent): a temporada em que ele assinou. */
  fromWorld?: number;
  /** `born` é estimado (o nascimento real não é conhecido): a tela não mostra a idade como fato. */
  bornEstimated?: boolean;
}

/** Jogador criado na sua carreira (reserva que virou titular, substituto de quem saiu a seu pedido): é membro do time
 *  `orgId` na posição `slot` (índice do elenco do mundo, que as trocas do mundo mantêm) desde a temporada `since`, e
 *  fica lá quando você troca de time. */
export interface CareerMember extends BenchPlayer { orgId: string; slot: number; since: number }

export interface SquadPlan {
  orgId: string;
  /** Saves antigos: quem jogava no lugar de quem (nick do titular original → quem entrou). Vira careerMembers ao
   *  carregar (ensureSquad) e fica vazio. */
  lineup: Record<string, BenchPlayer>;
  /** O reserva no banco (um por time). */
  reserve: BenchPlayer | null;
  /** Funções trocadas a pedido do IGL: nick de quem joga (minúsculo) → função. */
  roles: Record<string, PlayerRole>;
  /** Janela em que o IGL já mexeu nas funções (uma vez por semana). */
  swapWindow?: string | null;
}

export interface SeatTaken {
  orgId: string;
  orgName: string;
  nick: string;
  viaRole: boolean;
  /** Temporada em que você tomou a vaga (saves antigos: sem). */
  season?: number;
  /** Tomada depois da janela de julho: o elenco de onde ela saiu é o de depois das trocas (world.ts, registerSeats). */
  late?: boolean;
  /** Função com que você tomou a vaga (saves antigos: sem). Vaga com função nunca é recalculada ao carregar. */
  role?: PlayerRole;
  /** Chegou para aprender com este veterano (offers.ts, projectOffer). */
  project?: string;
}

export interface StartingOption {
  orgId: string; // 'lan-house' ou id real da cena
  name: string;
  level: number;
  country: string | null;
  density: number;
  rosterPreview: string[];
  seat: SeatTaken | null; // vaga que você toma ao assinar (só nos times reais)
  kind: 'real' | 'lan-house';
  /** Base de um time principal (MOUZ NXT → MOUZ): o nome do time de cima. */
  academyOf?: string;
}

export interface PlayerCareerState {
  version: 1;
  seed: string;
  nick: string;
  country: string;
  role: PlayerRole;
  archetype: PlayerArchetype;
  age: number;
  overall: number;
  truePotential: number;
  developmentRate: number;
  orgId: string; // 'lan-house' até o primeiro contrato
  /** True depois do primeiro sorteio consumido (mesmo quem ficou na lan house) — o sorteio nunca reabre. */
  drawDone: boolean;
  seasonNumber: number;
  year: number;
  history: SeasonLog[];
  calendar: CalendarEntry[] | null;
  liveEvent: LiveEventSave | null;
  pendingDraw: StartingOption[] | null;
  seatsTaken: SeatTaken[];
  pendingOffers: CareerOffer[] | null;
  /** Como jogar a temporada: todos ao vivo, 1 a cada 2 (o outro simulado) ou simular até a final. */
  playMode?: 'all' | 'every2' | 'finals';
  /** Moral 0-100 (60 = normal): puxa o Mental da sua carta pra cima ou pra baixo. */
  morale?: number;
  /** Forma −3..+3: vale só no próximo campeonato (overall em quadra) e zera depois dele. */
  form?: number;
  /** Seguidores (stream, vídeos, entrevistas, títulos e MVPs). */
  fame?: number;
  /** Cansaço 0-100: treino e bootcamp cansam, descanso recupera; cansado rende menos e se machuca mais. */
  fatigue?: number;
  /** O corpo, o tratamento e o descanso do staff (health.ts). Save antigo: sem, corpo bem. */
  body?: import('./bodyState').BodyState;
  /** O dia de treino, o ritmo da semana e as férias (routine.ts). Save antigo: sem. */
  routine?: import('./routine').RoutineState;
  /** Pancada leve por cansaço (vale até o próximo campeonato). */
  knock?: string | null;
  /** Conversas com o coach na janela atual (até 3) e o que ele indicou treinar. */
  coachTalk?: { window: string; count: number; tips: TrainedAttribute[]; /** Semana em que a dica foi dada. */ tipWindow?: string };
  /** Corte ou proposta esperando decisão (entre campeonatos). */
  pendingMove?: PendingMove | null;
  /** A organização do seu time em risco ou já acabada. */
  clubCrisis?: ClubCrisis | null;
  /** Trocas de time da temporada em andamento (vão para o SeasonLog). */
  seasonMoves?: string[];
  /** Fim de temporada ruim: a org não renova (sem "Ficar" na janela de mercado). */
  released?: boolean;
  /** Nível que os times ganharam ou perderam NESTA carreira (você carregou o time para cima, ou ele caiu). */
  orgLevels?: Record<string, number>;
  /** Temporada em que o circuito do mundo começou nesta carreira (1 numa carreira nova; saves antigos: a temporada em
   *  que abriram nesta versão). Antes dela não há campeonato do mundo simulado. */
  circuitFrom?: number;
  /** Treino de mapa do seu time (0-30 por mapa, soma no perfil de mapas da org) e a semana do último treino. */
  mapTraining?: Partial<Record<MapId, number>>;
  mapTrainedWindow?: string | null;
  /** O caderno de táticas do seu time (playbook.ts). Save antigo: sem, nasce da seed na primeira vez que abrir. */
  playbook?: import('./playbook').PlaybookState;
  /** Fluência nos idiomas que não são o seu (0-100); o inglês sem valor parte do nível típico do seu país. */
  languages?: Partial<Record<Language, number>>;
  /** Reputação 0-100 (imagem com times, imprensa e torcida; começa em 50). */
  reputation?: number;
  /** Caixa em US$: a sua parte das premiações, o salário do contrato e o que os acontecimentos dão ou custam. */
  money?: number;
  /** Compras, empresário e o extrato (purse.ts). */
  wallet?: Wallet;
  /** A torcida: países, o fã de carteirinha e a semana dos comentários (fans.ts). */
  fans?: import('./fans').FansState;
  /** Contrato com o time atual (contracts.ts); null na lan house ou livre. */
  contract?: CareerContract | null;
  /** O seu time aceitou a multa de outro e te vendeu: na janela não dá para ficar nem voltar para a lan house. */
  sold?: boolean;
  /** Emprestado pela base (`fromOrgId`) até o fim da temporada `until`; o contrato segue sendo com a base. */
  loan?: { fromOrgId: string; until: number } | null;
  /** Acontecimento esperando a sua escolha (antes do jogo, depois do jogo ou na semana). */
  pendingHappening?: { id: string; trigger: 'pre' | 'post' | 'between'; eventIndex: number; /** Proposta de função (roleOffers.ts): o motivo e a função. */ offer?: import('./roleOffers').RoleOffer } | null;
  /** A última proposta de função e a sua resposta (uma por temporada; recusa não repete a mesma função na seguinte). */
  lastRoleOffer?: import('./roleOffers').RoleOfferRecord | null;
  /** Quando cada acontecimento apareceu (contagem de campeonatos da carreira), para o cooldown. */
  happeningLog?: Record<string, number>;
  /** A semana em curso: blocos usados, o que você fez e se a sessão de treino já contou. */
  week?: { window: string; used: number; picks: string[]; trainStepped: boolean; /** As cartas da mesa desta semana. */ cards?: string[] };
  /** O seu jeito de ser (stance.ts): seis lados de 0 a 100, sem valor é 0. As escolhas fora do treino da semana (até duas), e as últimas 12. */
  traits?: Partial<Record<import('./stance').Trait, number>>;
  stanceWeek?: { window: string; pick: string; second?: string; cards: string[] };
  stanceLog?: string[];
  /** As últimas 24 atividades (campeonato em que foi feita e o tipo): retorno decrescente. */
  weekLog?: Array<{ at: number; group: string }>;
  /** Carta → campeonato em que foi usada (cooldown da carta; não zera no ano novo). */
  agendaUsed?: Record<string, number>;
  /** Cada acontecimento vivido (temporada, mês, gravidade, escolha): limite por ano, cooldown em meses e histórico. */
  happeningHistory?: import('./happenings').HappeningRecord[];
  /** Troca de função: a de antes (o parceiro dela assume a sua antiga), a temporada e como foi a adaptação. */
  roleChange?: { from: PlayerRole; season: number; outcome: 'adapting' | 'good' | 'bad' } | null;
  /** Saves antigos: parceiros que saíram a seu pedido (por org) e o substituto. Vira careerMembers ao carregar. */
  kickedMates?: Record<string, Array<{ nick: string; replacement: string; delta: number }>>;
  /** Jogadores criados na sua carreira que são membros de um time (o seu ou um em que você jogou). */
  careerMembers?: CareerMember[];
  /** Temporada em que você já pediu a saída de alguém (uma vez por temporada). */
  kickRequestedSeason?: number;
  /** As suas calls no round decisivo: leituras certas, razoáveis e erradas, rounds ganhos, por estilo. */
  decisions?: DecisionLog;
  /** As suas escolhas nos rounds: quantas na mão, o estilo e o que já caiu (callMemory.ts). */
  calls?: CallMemory;
  /** Banco e escalação do seu time: o reserva, quem joga no lugar de quem e as funções trocadas pelo IGL. */
  squadPlan?: SquadPlan | null;
  /** O que os parceiros evoluíram ao seu lado num time que está subindo (rise.ts). Save antigo: sem. */
  rise?: SquadRise;
  /** Vida fora do servidor: Mental, saudade, adaptação, pressão, confiança do coach, condição física (saves antigos: padrão). */
  life?: CareerLife;
  /** Memória das conversas fora de partida (últimas 30, quem ficou atravessado, cooldown das falas). */
  talkMemory?: TalkMemory;
  /** Conversa esperando a sua resposta (clique em Conversar, início da temporada, antes ou depois do campeonato). */
  pendingTalk?: Talk | null;
  /** Dilema da semana esperando a sua escolha (career-dilemmas). */
  pendingDilemma?: { id: string; eventIndex: number } | null;
  /** Os seus palpites de Major (pickem.ts): valem medalha. */
  pickem?: import('./pickem').MajorPick[];
  /** Entrevista esperando a sua resposta (interviews.ts). */
  pendingInterview?: import('./interviews').Interview | null;
  /** Quando viajar e se emendou campeonatos (travel.ts), por "temporada:campeonato". */
  trips?: Record<string, import('./travel').Trip>;
  /** O que você já disse à imprensa e a promessa em aberto. */
  press?: import('./interviews').PressMemory;
  /** O diário do mundo (worldLog.ts): um resumo por temporada fechada. Save antigo: sem, começa no próximo fim de ano. */
  worldLog?: import('./worldLog').WorldYear[];
  /** Temporada em que você trocou de time no meio do ano: o time novo não te corta nem te vende até o fim dela. */
  movedSeason?: number;
  /** Campeonatos a mais que o clube já marcou atrás da vaga no Major (`major`: a chave dele no circuito). Save antigo: sem. */
  majorChase?: { major: string; added: number };
  /** Aviso do clube: a média caiu e ele deu um prazo. 'salvo' é quem cumpriu (não avisa de novo na temporada). */
  clubWarning?: ClubWarning | null;
  /** Temporada em que você já pediu para sair (uma vez por temporada). */
  transferRequestedSeason?: number;
  /** Times de call em inglês que te queriam no fim da temporada, mas o seu inglês ficou abaixo do exigido. */
  blockedOffers?: BlockedOffer[];
  /** Quem te fez proposta nesta temporada e na anterior (o sorteio das próximas dá a vez a outras orgs). */
  recentOffers?: RecentOffer[];
  /** Olheiros que gostaram da sua final (finalScout.ts). */
  scouted?: Scouted[];
  /** O último campeonato em que você jogou on fire, "temporada:campeonato": o repórter vem atrás. */
  lit?: string;
  /** Campeonatos que você passa no banco (aceitou perder a vaga num acontecimento): o substituto joga. */
  benchedEvents?: number;
  /** Temporada a partir da qual o banco dos times se mexe no mundo desta carreira (world.ts, registerBenchStart): carreira
   *  nova liga na 2; save de antes do banco liga na seguinte à em que abriu esta versão (nada do que já viu muda). */
  benchFrom?: number;
  /** Temporada a partir da qual o fim de contrato dos jogadores do mundo tira gente dos times (world.ts,
   *  registerContractStart): carreira nova liga na 2; save de antes liga na seguinte à em que abriu esta versão. */
  contractsFrom?: number;
  /** Temporada a partir da qual valem as regras v2 do mundo (world.ts, registerWorldRules). */
  worldRulesFrom?: number;
  /** Temporada a partir da qual cada time do mundo troca em média 2 titulares por ano (world.ts, registerTransferWindow). */
  windowFrom?: number;
  /** Temporada a partir da qual as organizações vivas valem (parte 4: time grande repõe no nível dele): carreira nova na 2;
   *  save de antes, na seguinte à em que abriu esta versão. */
  orgLifeFrom?: number;
  /** Temporada a partir da qual o entrosamento dos times conta nos campeonatos do mundo (circuit.ts): carreira nova na 2;
   *  save de antes, na seguinte à em que abriu esta versão. */
  bondsFrom?: number;
  /** Temporada a partir da qual valem as bases, os empréstimos e os intocáveis (world.ts, registerBases). */
  basesFrom?: number;
  /** Altos e baixos de todo time, estudo que pode falhar e empréstimo de reserva (tides.ts): carreira nova na 2; save antigo, na próxima. */
  tidesFrom?: number;
  /** Temporada a partir da qual o ranking usa a conta nova (vrs.ts). Save antigo: a próxima. */
  vrsFrom?: number;
  /** Temporada a partir da qual vale a zebra dos times de 85 a 88 (zebra.ts). Save antigo: a próxima. */
  zebraFrom?: number;
  /** Times que vocês venceram com o estudo na última vez: podem mudar o jogo (teamStudy.ts). */
  burned?: string[];
  /** Os times que mudaram de nível em cada virada, pelo ranking do fim do ano (orgLife.ts): temporada que começa -> time ->
   *  nível novo. Só entra quem mudou; vale daquela temporada em diante. */
  orgTiers?: SceneLevels;
  /** Temporada a partir da qual o contrato garantido de um elenco inteiro vale (world.ts, registerGuaranteed): carreira nova
   *  desde a 1; save que ainda está em 2026, da 2; quem já passou da virada para 2027 fica como está. */
  guaranteedFrom?: number;
  /** Temporada a partir da qual o mundo vivo vale (living.ts): carreira nova desde a 1; save de antes, da seguinte à em que
   *  abriu esta versão. */
  livingWorldFrom?: number;
  /** A primeira temporada segue 2026 como foi: elencos e notícias mês a mês (real2026.ts). Só carreira nova. */
  realYear?: boolean;
  /** O que aconteceu no mundo mês a mês (diary.ts). Só cresce. */
  diary?: WorldDiary;
  /** O seu time em cada virada (pela temporada que começa) e as posições que a janela não mexe nele: a sua e as de quem
   *  você trouxe. Gravado no fechamento da temporada. */
  squadHolds?: Record<number, SquadHold>;
  /** Temporada a partir da qual o competitivo tem 7 mapas com troca depois do Major (mapRotation.ts). */
  mapsFrom?: number;
  /** Temporada a partir da qual o mundo parte da cena de 21/12/2026 e, do Tier B para cima, só joga gente real (world.ts,
   *  registerRealScene): carreira nova, desde a 1; save de antes, a seguinte à em que abriu esta versão (as temporadas já
   *  jogadas continuam na cena de novembro). */
  realSceneFrom?: number;
  /** Times do Tier C que esta carreira subiu, e desde que temporada: dali em diante neles também só joga gente real. */
  realOrgs?: Record<string, number>;
  /** Temporada em que você já chamou um jogador sem time (uma vez por temporada). */
  recruitRequestedSeason?: number;
  /** Provocação de rival esperando a sua resposta, e o rival do campeonato em curso (depois de responder). */
  pendingRival?: Rival | null;
  rival?: Rival | null;
  /** Quem já te provocou (os últimos 8): a troca de time dele vira manchete. */
  rivalNicks?: string[];
  /** O placar com cada rival (rivals.ts). Save antigo: sem, sai de `rivalNicks`. */
  rivalries?: Rivalry[];
  /** Times que o coach estudou com você para um campeonato (teamStudy.ts). Some quando ele fecha. */
  studies?: TeamStudy[];
  /** Amigos do cenário e a dupla (friends.ts). */
  friends?: Friend[];
  /** Dupla que foi com você para outro time: quem saiu da vaga vai para o lugar dela (world.ts). */
  duoMoves?: DuoMove[];
  /** A estrela que veio e o parceiro que um grande quer, na virada do ano (squadTurn.ts). */
  squadTurn?: import('./squadTurn').SquadTurn;
  /** A meta pessoal da temporada (personalGoals.ts); null ou de outra temporada, você ainda não escolheu. */
  personalGoal?: PersonalGoal | null;
  /** Campeonato que já sorteou o acontecimento de antes do jogo (não sorteia de novo ao continuar). */
  preRolled?: string | null;
  /** Relacionamento (0-100) com cada parceiro, por id estável (org:função) — sinergia do elenco. */
  relationships: Record<string, number>;
  /** Conversas desta janela entre campeonatos (zera quando um evento é jogado). */
  talks: Record<string, number>;
  /** Bônus acumulado de treino por atributo (aplicado por cima da carta derivada do overall). */
  trained: TrainedBonus;
  /** Janela (temporada:evento) do último treino — um treino por janela. */
  trainedWindow: string | null;
  /** Sessões de treino que contaram na carreira (o +1 de overall vem de trainProgress, growth.ts). */
  trainCount: number;
  /** Teto conquistado: quanto o treino sem lesão já furou o teto do arquétipo (0 a 4, nunca volta). Saves antigos: sem. */
  ceilingBonus?: number;
  /** Anos de elite da carreira (growth.ts, provenYear); os pontos que eles deram estão dentro de `truePotential`. Save antigo: conta uma vez ao abrir. */
  provenYears?: number;
  /** Quantos desses anos foram como top 1 do mundo: cada um subiu o teto em 1. Save antigo: conta uma vez ao abrir. */
  crowns?: number;
  /** Sessões de treino desde o último +1 de overall (quantas precisa depende da idade, growth.ts). */
  trainProgress?: number;
  /** O treino da temporada em curso: sessões que contaram e o overall que elas somaram (vai para o SeasonLog). */
  seasonTrain?: { season: number; sessions: number; gained: number } | null;
  /** O que os parceiros evoluíram com o seu treino na lan house e no Tier C (crew.ts). Saves antigos: sem. */
  crew?: CrewTraining;
  /** Blocos de mídia da temporada em curso (growth.ts MEDIA_FREE_BLOCKS). */
  seasonMedia?: { season: number; blocks: number } | null;
  status: 'ACTIVE' | 'RETIRED';
  verdict: CareerVerdict | null;
  /** Corte do estudo dos rivais no bloco do próximo campeonato (cartas Mudar o playbook e Estudar as demos deles). */
  studyCut?: StudyCut | null;
  /** O encaixe com que você chegou no time atual (teamFit.ts). */
  arrival?: Arrival;
}

export const LAN_HOUSE = { id: 'lan-house', name: 'Lan House do Bairro', level: 5 };
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Campeonatos por temporada do nível (o meio da faixa; a temporada sorteia dentro dela). */
export const eventsFor = (orgId: string, state?: PlayerCareerState | null): number => {
  const [min, max] = eventRange(orgOf(orgId, state).level, fullYear(state));
  return Math.round((min + max) / 2);
};

/** A faixa "9-12" para mostrar nas ofertas. */
export const eventsRangeFor = (orgId: string, state?: PlayerCareerState | null): string => {
  const [min, max] = eventRange(orgOf(orgId, state).level, fullYear(state));
  return min === max ? `${min}` : `${min}-${max}`;
};

/** Os campeonatos reais do circuito do time, a partir de um mês (troca no meio da temporada). */
function calendarFor(state: PlayerCareerState, orgId: string, seed: string, count: number, fromIndex = 0, afterMonth = 0): CalendarEntry[] {
  const org = orgOf(orgId, state);
  const orgRegion = 'region' in org ? (org.region as Region | undefined) : undefined;
  const orgCountry = 'country' in org ? (org.country as string | null) : null;
  const region = orgRegion ?? regionOf(orgCountry ?? state.country);
  const events = seasonEvents(org.level, region, count, seed, state.year).filter((event) => event.month > afterMonth).map((event) => eventNow(state.seed, state.year, event));
  return events.map((event, offset) => ({
    index: fromIndex + offset,
    name: `${event.name} ${state.year}`,
    status: 'UPCOMING' as const,
    month: event.month,
    tier: event.tier,
    format: event.format,
    finalBestOf: event.finalBestOf,
    ...(event.organizer ? { organizer: event.organizer } : {}),
    ...(event.location ? { location: event.location } : {}),
    ...(event.prizePool ? { prizePool: event.prizePool } : {}),
    ...(event.note ? { note: event.note } : {})
  }));
}

/** Valor de mercado do jogador pela fórmula de valuation do jogo (dinastia): 50k×1.09^(ovr−60), piso 30k. */
export const marketValueUsd = (overall: number) => Math.max(30_000, Math.round((50_000 * Math.pow(1.09, overall - 60)) / 1000) * 1000);

/** Quem você desloca ao assinar: o jogador da SUA função no elenco real; sem função casada, o primeiro genérico. */
export function seatToTake(org: SceneOrg, role: PlayerRole): SeatTaken {
  // Função da coleta ou, se ela veio vazia, a do catálogo do jogo (ZywOo é AWPer mesmo sem role na Liquipedia).
  // Com um veterano formando gente no time (FalleN na FURIA), a vaga é a de um estrangeiro: nunca a dele nem a do núcleo.
  const open = openSeatsOf(org);
  const byRole = open.find((member) => memberRoles(member)[0] === role) ?? open.find((member) => memberRoles(member).includes(role));
  const generic = open.find((member) => !memberRoles(member).length);
  const chosen = byRole ?? generic ?? open[0];
  return { orgId: org.id, orgName: org.name, nick: chosen ? memberNick(chosen) : 'a definir', viaRole: Boolean(byRole), role };
}

/** Quem chama um Fenômeno: um time de Tier S, um de Tier A e um de Tier B. Do seu país, se der; depois da sua região. */
function drawPhenomOptions(seed: string, country: string, role: PlayerRole): StartingOption[] {
  const rng = createSeededRng(`${seed}:draw-fenomeno`);
  const region = regionOf(country);
  const near = (org: SceneOrg) => (org.country?.toLowerCase() === country.toLowerCase() ? 0 : !nationFits(org.roster, country) ? 3 : (org.region ?? null) === region ? 1 : 2);
  const ranked = (level: number) => sceneOrgs.filter((org) => org.level === level && near(org) < 3)
    .map((org) => ({ org, near: near(org), roll: rng() })).sort((a, b) => a.near - b.near || a.roll - b.roll).map((entry) => entry.org);
  const picked = [1, 2, 3].flatMap((level) => ranked(level).slice(0, 1));
  return picked.map((org) => ({
    orgId: org.id, name: org.name, level: org.level, country: org.country, density: eventsFor(org.id),
    rosterPreview: org.roster.slice(0, 5).map((member) => memberNick(member)), seat: seatToTake(org, role), kind: 'real' as const
  }));
}

/** Sorteio inicial: 3 orgs reais do nível CCT/GC (preferindo o país do jogador) + a opção Lan House. */
/** Até essa idade o sorteio oferece também a base de um time principal. */
export const ACADEMY_MAX_START_AGE = 18;

export function drawStartingOptions(seed: string, country: string, role: PlayerRole, age: number | null = null, phenom = false): StartingOption[] {
  if (phenom) return drawPhenomOptions(seed, country, role);
  const rng = createSeededRng(`${seed}:draw`);
  const level4 = sceneOrgs.filter((org) => org.level === 4);
  const sameCountry = level4.filter((org) => org.country?.toLowerCase() === country.toLowerCase());
  // Sem 3 times do seu país, completa com times mistos (nunca com time nacional de outro país).
  const pool = sameCountry.length >= 3 ? sameCountry : [...sameCountry, ...level4.filter((org) => !sameCountry.includes(org) && nationFits(org.roster, country))];
  const picked: SceneOrg[] = [];
  while (picked.length < 3 && picked.length < pool.length) {
    const candidate = pool[Math.floor(rng() * pool.length)];
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  const options: StartingOption[] = picked.map((org) => ({
    orgId: org.id,
    name: org.name,
    level: org.level,
    country: org.country,
    density: eventsFor(org.id),
    rosterPreview: org.roster.slice(0, 5).map((member) => memberNick(member)),
    seat: seatToTake(org, role),
    kind: 'real'
  }));
  // Jovem: a base de um time principal da sua região entra como opção (sorteio à parte: as outras não mudam).
  if (age !== null && age <= ACADEMY_MAX_START_AGE) {
    const region = regionOf(country);
    const academies = sceneOrgs.filter((org) => academyParentOf(org.id) && !picked.includes(org) && (org.region ?? null) === region);
    const academy = academies[Math.floor(createSeededRng(`${seed}:draw-academy`)() * academies.length)];
    const parent = academy ? sceneOrgById.get(academyParentOf(academy.id)!) : undefined;
    if (academy && parent) {
      options.push({
        orgId: academy.id, name: academy.name, level: academy.level, country: academy.country, density: eventsFor(academy.id),
        rosterPreview: academy.roster.slice(0, 5).map((member) => memberNick(member)), seat: seatToTake(academy, role), kind: 'real', academyOf: parent.name
      });
    }
  }
  options.push({
    orgId: LAN_HOUSE.id,
    name: LAN_HOUSE.name,
    level: LAN_HOUSE.level,
    country: country,
    density: eventsFor(LAN_HOUSE.id),
    rosterPreview: [],
    seat: null,
    kind: 'lan-house'
  });
  return options;
}

export function createPlayerCareer(input: { nick: string; country: string; role: PlayerRole; archetype?: PlayerArchetype; age?: number; seed?: string }): PlayerCareerState {
  const seed = input.seed ?? `pc-${Date.now().toString(36)}`;
  const rng = createSeededRng(`${seed}:create`);
  const archetype = input.archetype ?? 'prodigio';
  const meta = ARCHETYPES[archetype];
  const roll = ([min, max]: [number, number]) => min + Math.floor(rng() * (max - min + 1));
  const rollFraction = ([min, max]: [number, number]) => min + rng() * (max - min);
  // A idade sai primeiro (a mesma ordem de sorteio de antes): o sorteio do começo precisa dela para a base.
  const rolledAge = roll(meta.entryAge);
  // A idade escolhida vale se a origem existe nela; o sorteio acima continua saindo para o resto não mudar.
  const age = input.age !== undefined && input.age >= meta.pickAge[0] && input.age <= meta.pickAge[1] ? input.age : rolledAge;
  return {
    version: 1,
    seed,
    nick: input.nick.trim().slice(0, 16) || randomNick(seed), // campo vazio: um nick sorteado
    country: input.country,
    role: input.role,
    archetype,
    age,
    overall: roll(meta.startOverall), // ninguém nasce pronto; o arquétipo define o começo
    truePotential: potentialFor(meta, rng()), // o teto é oculto e a carreira revela
    developmentRate: Number(rollFraction(meta.devRate).toFixed(2)),
    orgId: LAN_HOUSE.id,
    drawDone: false,
    seasonNumber: 1,
    benchFrom: 2,
    contractsFrom: 2,
    worldRulesFrom: 2,
    windowFrom: 2,
    mapsFrom: 1,
    realSceneFrom: 1,
    livingWorldFrom: 1,
    realYear: true,
    guaranteedFrom: 1,
    orgLifeFrom: 2,
    bondsFrom: 2,
    basesFrom: 2,
    tidesFrom: 2,
    vrsFrom: 1,
    zebraFrom: 1,
    year: 2026,
    history: [],
    calendar: null,
    liveEvent: null,
    pendingDraw: drawStartingOptions(seed, input.country, input.role, age, Boolean(meta.luck)),
    seatsTaken: [],
    relationships: {},
    talks: {},
    trained: {},
    trainedWindow: null,
    trainCount: 0,
    ceilingBonus: 0,
    provenYears: 0,
    crowns: 0,
    trainProgress: 0,
    morale: 60,
    form: 0,
    fame: meta.luck ? PHENOM.fame : 0,
    fatigue: 0,
    wallet: { split: true },
    pendingOffers: null,
    circuitFrom: 1,
    status: 'ACTIVE',
    verdict: null
  };
}

/** Saves de antes do circuito do mundo: o circuito começa na temporada em que a carreira abriu nesta versão (as
 *  temporadas antigas não têm campeonato do mundo simulado; o ranking parte da força dos elencos). */
export function ensureCircuitFrom(state: PlayerCareerState): PlayerCareerState {
  return state.circuitFrom !== undefined ? state : { ...state, circuitFrom: state.seasonNumber };
}

/** Assina com uma das opções do sorteio (ou fica na lan house) e toma a vaga da sua função. */
export function chooseStartingOrg(state: PlayerCareerState, orgId: string): PlayerCareerState {
  const option = state.pendingDraw?.find((candidate) => candidate.orgId === orgId);
  if (!option) return state;
  // O primeiro contrato nasce aqui (a lan house não tem contrato).
  const org = option.kind === 'real' ? orgIn(state.seed, state.seasonNumber, option.orgId) : null;
  return {
    ...state,
    orgId: option.orgId,
    pendingDraw: null,
    drawDone: true,
    seatsTaken: option.seat ? [option.seat] : [],
    contract: org ? signed(state, offerFrom(org, state), state.seasonNumber) : null
  };
}

/** Saves antigos (sem sorteio) voltam ao sorteio apenas se a carreira de fato não começou — assinado,
 *  com temporada aberta ou evento em andamento NUNCA reabre o sorteio (o reload não apaga a escolha). */
export function ensureDraw(state: PlayerCareerState): PlayerCareerState {
  // Sorteio pendente junto de temporada/evento/histórico é resíduo do bug do reload: a escolha já foi feita.
  if (state.pendingDraw && (state.calendar || state.liveEvent || state.history.length)) {
    return { ...state, pendingDraw: null };
  }
  if (state.pendingDraw || state.history.length || state.status !== 'ACTIVE') return state;
  if (state.drawDone || state.calendar || state.liveEvent || state.seatsTaken.length) return state;
  // A carreira começa agora, então já é da cena nova.
  return { ...state, realSceneFrom: state.realSceneFrom ?? 1, pendingDraw: drawStartingOptions(state.seed, state.country, state.role, state.age, isPhenom(state)) };
}

const baseOrgOf = (orgId: string) => {
  const org = orgId === LAN_HOUSE.id ? LAN_HOUSE : sceneOrgById.get(orgId) ?? { id: orgId, name: orgId, level: 5 };
  // A organização pode ter mudado nesta carreira (shirts.ts): a vaga é a mesma, com o nome de hoje.
  const name = teamNameOf(org.id) ?? org.name;
  return name === org.name ? org : { ...org, name };
};

/** A org no nível de hoje (currentLevelOf, tiers.ts): quem está num degrau diferente do catálogo joga o circuito do
 *  degrau novo. Sem estado, o catálogo. */
export function orgOf(orgId: string, state?: PlayerCareerState | null) {
  const base = baseOrgOf(orgId);
  const level = state ? currentLevelOf(state, orgId) : base.level;
  if (level === base.level) return base;
  // A força acompanha o degrau: subiu, pelo menos o piso do nível novo; caiu, no máximo o teto do de baixo.
  const power = 'power' in base && typeof base.power === 'number' ? base.power : ORG_BASE_POWER[base.level] ?? 60;
  const floor = ORG_BASE_POWER[level] ?? power;
  return { ...base, level, power: level < base.level ? Math.max(power, floor) : Math.min(power, floor + 3) };
}

/** O nível de um time da cena nesta carreira (ofertas, rivais, convites): sempre currentLevelOf; sem estado, o catálogo. */
export const levelIn = (state: PlayerCareerState | null | undefined, org: { id: string; level: number }) => (state ? currentLevelOf(state, org.id) : org.level);

/**
 * O time sobe ou cai de tier pela temporada que fez (a Carreira do EA FC com acesso e rebaixamento):
 * CCT/GC sobe com 3 títulos (ou 2 e final em metade dos eventos); Challenger com 3 títulos e final em metade;
 * o Tier 2 precisa de 4 títulos (ou 3 e finais); o Tier 1 só vira Tier S com 4 títulos ou final de Major.
 * Temporada inteira sem semifinal derruba um degrau.
 */
/** Títulos que levam o Tier 1 ao Tier S: 4, ou 6 num ano cheio (calendar.ts FULL_EVENT_RANGE). */
export const titlesToTop = (events: number): number => (events > PACKED_OVER ? 6 : 4);
export function orgLevelChange(level: number, results: TournamentResult[]): number {
  if (level >= 5) return level;
  const played = results.filter((result) => !result.skipped);
  if (played.length < 4) return level;
  const titles = played.filter((result) => result.placement === 'Campeão').length;
  const finals = played.filter((result) => result.placement === 'Campeão' || result.placement === 'Vice').length;
  const majorFinal = played.some((result) => result.tier === 'Major' && (result.placement === 'Campeão' || result.placement === 'Vice'));
  const half = Math.ceil(played.length / 2);
  const up = level === 4 ? titles >= 3 || (titles >= 2 && finals >= half)
    : level === 3 ? titles >= 3 && finals >= half
    : level === 2 ? titles >= 4 || (titles >= 3 && finals >= half)
    : level === 1 ? titles >= titlesToTop(played.length) || majorFinal
    : false;
  if (up) return level - 1;
  const deep = played.filter((result) => ['Campeão', 'Vice', 'Semis'].includes(result.placement)).length;
  if (deep === 0 && level < 4) return level + 1;
  return level;
}

/** Abre a temporada: os campeonatos reais do circuito do nível, em ordem de mês, cada um no motor de Major. */
export function startSeason(state: PlayerCareerState): PlayerCareerState {
  if (state.status !== 'ACTIVE' || state.pendingDraw || state.calendar) return state;
  const seed = `${state.seed}:season:${state.seasonNumber}:${state.orgId}`;
  const count = eventCount(orgOf(state.orgId, state).level, seed, fullYear(state));
  // Os campeonatos do mundo acima do seu nível viram qualificatória (qualifiers.ts), e o seu nível ganha as a mais.
  return forgetOldMaps({ ...state, calendar: withQualifiers(state, calendarFor(state, state.orgId, seed, count)) });
}

/** Registra o resultado de um campeonato jogado no motor (rating vem do kill feed real). */
/** Premiação de referência quando o catálogo não traz a do evento (regionais, qualificatórias, lan house). */
const DEFAULT_POOL: Record<string, number> = { Major: 1250000, S: 1000000, A: 60000, B: 20000, C: 4000 };
const PRIZE_SHARE: Record<string, number> = { 'Campeão': 0.4, Vice: 0.16, Semis: 0.08, '3º lugar': 0.1, '4º lugar': 0.06, Quartas: 0.04, 'Fase suíça': 0.02, 'Stage 1': 0.01, 'Stage 2': 0.015 };

/** A colocação como se fala: quem jogou a disputa de 3º lugar é 3º ou 4º; nos outros campeonatos fica a semi. */
export function placeOf(result: Pick<TournamentResult, 'placement' | 'bracket'>): string {
  const match = result.placement === 'Semis' ? result.bracket?.find((line) => line.phase === 'thirdPlace' && line.you) : undefined;
  return match ? (match.aWon === (match.you === 'a') ? '3º lugar' : '4º lugar') : result.placement;
}

/** A sua parte do prêmio (a do time dividida por 5). Lan house paga só o simbólico. */
export function prizeShare(entry: Pick<CalendarEntry, 'prizePool' | 'tier'> | undefined, placement: string, orgId: string): number {
  const pool = entry?.prizePool ?? DEFAULT_POOL[entry?.tier ?? 'C'] ?? 4000;
  const scaled = orgId === LAN_HOUSE.id ? Math.min(pool, 1000) : pool;
  return Math.round((scaled * (PRIZE_SHARE[placement] ?? 0)) / 5);
}

/** Quantos campeonatos a carreira já jogou (o relógio do cooldown dos acontecimentos). */
export const playedCount = (state: Pick<PlayerCareerState, 'history' | 'calendar'>) =>
  state.history.reduce((sum, log) => sum + log.tournaments.length, 0) + (state.calendar ?? []).filter((entry) => entry.status === 'PLAYED').length;

export function recordEventResult(before: PlayerCareerState, index: number, played: TournamentResult): PlayerCareerState {
  // O diário do mundo fica em dia antes de o relógio andar (na página ele já está).
  const state = catchUpDiary(before);
  if (!state.calendar) return state;
  const entry = state.calendar.find((candidate) => candidate.index === index);
  const result = entry?.location ? { ...played, location: entry.location } : played;
  const calendar = state.calendar.map((candidate) => (candidate.index === index ? { ...candidate, status: 'PLAYED' as const, result } : candidate));
  // Campeonato jogado: a janela de conversas fecha, o treino libera de novo.
  // A forma da semana valia só para este campeonato. A premiação cai no caixa.
  const pay = payday(state, entry, result, result.skipped ? 0 : prizeShare(entry, placeOf(result), state.orgId));
  const paid = moveMoney(state, [{ label: `Prêmio: ${result.name}`, usd: pay.prize }, { label: 'Adesivos do Major', usd: pay.sticker }, { label: 'Bônus por título', usd: pay.bonus }, { label: 'Patrocínio', usd: pay.sponsor }]);
  const benchedEvents = result.benched ? Math.max(0, (state.benchedEvents ?? 0) - 1) : state.benchedEvents;
  // Passou o Major que tirou um mapa: o treino nele se perde.
  return forgetOldMaps({ ...paid, calendar, liveEvent: null, talks: {}, form: 0, knock: null, ...(benchedEvents !== undefined ? { benchedEvents } : {}) });
}

/** Fecha a temporada: lesão, aging calibrado e janela de mercado. */
/** Idade limite de jogador: aos 40, pendura o mouse e vira coach. */
export const MAX_CAREER_AGE = 40;

// A progressão do seu jogador (treino e rating até os 34, teto conquistado pelo treino, declínio depois dos 34) mora em
// growth.ts. Estes nomes continuam saindo daqui para a tela e os testes.
export { ageDecline, trainingCeiling } from './growth';

/** Quanto mais velho, mais lesão: 6% até os 24, +2,5 pontos por ano depois, até 45%. */
export const injuryChance = (age: number): number => Math.min(0.45, 0.06 + Math.max(0, age - 24) * 0.025);

/** Fase da carreira pela idade: o treino rende mais até os 21 e sobe até os 34 (com rating); dali em diante a temporada decide. */
export function agePhase(age: number): { label: string; detail: string } {
  if (age <= 21) return { label: 'Em formação', detail: `Sobe com treino e rating. Treino rende mais: ${sessionsPerOverall(age, false)} semanas = +1. Rating acima de 1,10 dá +1 extra.` };
  if (age <= 26) return { label: 'Auge', detail: 'Ainda sobe com treino e temporada boa.' };
  if (age <= 30) return { label: 'Experiente', detail: 'Sobe devagar. Rating e treino seguram o nível.' };
  if (age < GROWTH_LAST_AGE) return { label: 'Veterano', detail: `Ainda sobe até os ${GROWTH_LAST_AGE}, devagar. Temporada ruim tira overall.` };
  return { label: 'Fim de carreira', detail: `Temporada boa segura (rating 1,09+). Abaixo disso perde ${ageDecline(age + 1)} ou mais por ano. Limite: ${MAX_CAREER_AGE}.` };
}

const INJURIES_YOUNG = ['Tendinite no punho', 'Lombalgia'];
const INJURIES_OLD = ['Tendinite crônica no punho', 'Hérnia de disco', 'Lesão no ombro', 'Dor nas costas'];

/** Na virada da temporada o jovem (até 23) cresce até o teto; quem passou dos 24 fica como está. */
const growPlayer = <T extends BenchPlayer>(player: T, year: number, rng: () => number): T => (year - player.born < 24 && player.overall < player.potential
  ? { ...player, overall: Math.min(player.potential, player.overall + 2 + Math.floor(rng() * 2)) }
  : player);

/** O jovem do banco (ou que entrou no time) cresce na virada. */
function growBench(plan: SquadPlan | null | undefined, year: number, rng: () => number): SquadPlan | null | undefined {
  if (!plan) return plan;
  return { ...plan, reserve: plan.reserve ? growPlayer(plan.reserve, year, rng) : null, lineup: Object.fromEntries(Object.entries(plan.lineup).map(([key, player]) => [key, growPlayer(player, year, rng)])) };
}

/** As posições do seu time que a janela da próxima temporada não mexe: a sua e as de quem você trouxe (os outros parceiros
 *  podem mudar de time, e chega gente nova no lugar deles). */
function squadHoldOf(state: PlayerCareerState, level: number): Pick<PlayerCareerState, 'squadHolds'> {
  const next = state.seasonNumber + 1;
  if (!windowActive(state.seed, next)) return {};
  const hold = holdNow(state, level);
  return hold ? { squadHolds: { ...(state.squadHolds ?? {}), [next]: hold } } : {};
}

/** A virada dos tiers (orgLife.ts). O nível de um time em que você já jogou deixa de ser desta carreira e volta a seguir o
 *  ranking como o dos outros: em `orgLevels` fica só o do seu time de agora. */
function turnedTiers(state: PlayerCareerState, orgId: string, level: number, order: readonly string[]): Pick<PlayerCareerState, 'orgTiers' | 'orgLevels'> {
  const next = state.seasonNumber + 1;
  if (state.orgLifeFrom === undefined || next < state.orgLifeFrom) return {};
  const changed = nextOrgTiers(state, order, orgId === LAN_HOUSE.id ? null : { orgId, level });
  return {
    ...(Object.keys(changed).length ? { orgTiers: { ...(state.orgTiers ?? {}), [next]: changed } } : {}),
    ...(state.orgLevels ? { orgLevels: orgId in state.orgLevels ? { [orgId]: state.orgLevels[orgId] } : {} } : {})
  };
}

/** O seu time agora e as posições dele que nenhuma janela mexe. null: lan house. */
export function holdNow(state: PlayerCareerState, level: number = orgOf(state.orgId, state).level): SquadHold | null {
  if (state.orgId === LAN_HOUSE.id) return null;
  const seat = [...state.seatsTaken].reverse().find((taken) => taken.orgId === state.orgId);
  const slots = new Set((state.careerMembers ?? []).filter((member) => member.orgId === state.orgId && member.since <= state.seasonNumber).map((member) => member.slot));
  if (seat) slots.add(seatSlotOf(state.seed, seat));
  slots.delete(-1);
  const stays = seatMovesOf(state.seed).flatMap((move) => [move.nick.toLowerCase(), move.standIn.toLowerCase()]);
  return { orgId: state.orgId, slots: [...slots].sort((a, b) => a - b), level: Math.min(4, level), ...(stays.length ? { stays } : {}) };
}

/**
 * `playerTop`: o ranking de jogadores do fim do ano (playerRanking.ts, a mesma lista da tela Mundo com todos os blocos
 * fechados). A página passa quando o circuito do mundo fechou a temporada; ele vira o Top 20 HLTV, a sua posição e o
 * Rookie of the Year (o estreante mais bem colocado), para o prêmio bater com o que você acompanhou no ano. Sem ele (testes, saves sem circuito), vale a nota da temporada.
 * `teamOrder`: o ranking de times do fim do ano, de cima a baixo. Decide quem sobe e quem cai de tier na virada (orgLife.ts);
 * sem ele, ninguém muda.
 */
export function finishSeason(open: PlayerCareerState, worldRank: number | null = null, playerTop: RankedPlayer[] | null = null, teamOrder: readonly string[] | null = null): PlayerCareerState {
  if (open.status !== 'ACTIVE' || !open.calendar || open.calendar.some((entry) => entry.status !== 'PLAYED')) return open;
  // O diário do mundo fecha dezembro antes da virada: as trocas de julho e os boatos certos entram nela.
  const closing = closeDiaryYear(open);
  const state: PlayerCareerState = { ...closing, ...provenDefaults(closing) };
  if (!state.calendar) return open;
  const rng = createSeededRng(`${state.seed}:season:${state.seasonNumber}`);
  const org = orgOf(state.orgId, state);
  // Qualificatória não é campeonato: fora do título, da média, do acesso e do histórico.
  const results = state.calendar.flatMap((entry) => (entry.result && !entry.result.skipped && entryKind(entry) === 'event' ? [entry.result] : []));
  const titles = results.filter((result) => result.placement === 'Campeão').length;
  const seasonRating = results.length ? Number((results.reduce((sum, result) => sum + result.rating, 0) / results.length).toFixed(2)) : 0.9;

  // Lesão: a chance e o peso sobem com a idade.
  const injured = rng() < Math.min(0.6, Math.max(0, injuryChance(state.age) + (state.fatigue ?? 0) / 250 + injuryShift(state.body, state.seasonNumber)));
  const injuryPool = state.age >= 30 ? INJURIES_OLD : INJURIES_YOUNG;
  const injury = injured ? injuryPool[Math.floor(rng() * injuryPool.length)] : null;

  // Progressão do seu jogador (growth.ts): teto conquistado pelo treino, desempenho pelo rating (freado no teto) e idade.
  // Nada do que o treino somou na temporada é cortado aqui; só o desempenho, a idade e a lesão tiram.
  const before = state.overall;
  // Prêmios da temporada: Top 20 HLTV e Rookie of the Year (estreia em Major). A posição na HLTV entra no crescimento.
  const awards = seasonAwards(state, org.level, org.name, playerTop);
  const grown = careerGrowth({
    seed: state.seed, seasonNumber: state.seasonNumber, age: state.age, overall: state.overall, truePotential: state.truePotential,
    ceilingBonus: ceilingBonusOf(state), seasonRating, hltvRank: awards.hltvRank, provenYears: state.provenYears, crowns: state.crowns, injured, teamCeiling: teamCeilingOf(state), media: mediaHeavy(state), ...(underHype(state) ? { hype: hypeBar(state.role) } : {})
  });
  // O risco de aposentadoria pela idade vira AVISO (o corpo pede para parar); quem decide é você.
  const retireHint = grown.retireHint;
  const decline = grown.ageDecline;
  const finalOverall = grown.overall;
  const training = seasonTrainOf(state);
  const agingNote = finalOverall > before ? `Evoluiu para ${finalOverall} de overall`
    : finalOverall < before ? `Caiu para ${finalOverall} de overall`
    : 'Manteve o nível';

  const log: SeasonLog = {
    seasonNumber: state.seasonNumber,
    year: state.year,
    orgId: org.id,
    orgName: org.name,
    orgLevel: org.level,
    tournaments: results,
    seasonRating,
    overallBefore: before,
    overallAfter: finalOverall,
    titles,
    injury,
    agingNote,
    age: grown.age,
    ageDecline: decline,
    retireHint,
    ...(training.gained ? { trainingGain: training.gained } : {}),
    ...(training.sessions ? { trainingSessions: training.sessions } : {}),
    ...(grown.ceilingGain ? { ceilingGain: grown.ceilingGain } : {}),
    ...(grown.proven ? { proven: true } : {}),
    ...(grown.provenGain ? { provenGain: grown.provenGain } : {}),
    ...(grown.ceilingBlocked ? { ceilingBlocked: true } : {}),
    ...(grown.potentialLoss ? { hypeMiss: true } : {}),
    ...(state.seasonMoves?.length ? { moves: state.seasonMoves } : {})
  };
  // O núcleo de um time que está subindo melhora com você (rise.ts).
  const rise = nextRise(state, matesOf(state).map((mate) => mate.player.nickname ?? ''), seasonRating);
  const risers = risenBy(state, rise);
  if (risers.length) log.risers = risers;
  log.hltvTop = awards.hltvTop;
  log.hltvRank = awards.hltvRank;
  log.rookie = awards.rookie;
  log.rookieEligible = awards.rookieEligible;
  // Acesso e rebaixamento do seu time pela temporada (quem acabou de chegar por troca também conta).
  const byResults = org.id === LAN_HOUSE.id ? org.level : orgLevelChange(org.level, results);
  // O ranking do fim do ano (a página passa quando o circuito do mundo fechou a temporada) também promove: top 8 vira
  // Elite (nível 0) e top 16 pelo menos Tier S (nível 1). Ele só promove; a queda continua sendo a temporada sem semifinal.
  const newLevel = org.id !== LAN_HOUSE.id && worldRank !== null && worldRank <= 16 ? Math.min(byResults, worldRank <= 8 ? 0 : 1) : byResults;
  if (newLevel !== org.level) log.orgChange = { from: org.level, to: newLevel };
  const orgLevels = newLevel !== org.level ? { ...(state.orgLevels ?? {}), [org.id]: newLevel } : state.orgLevels;
  const promotedState = orgLevels === state.orgLevels ? state : withRealOrgs({ ...state, orgLevels }, state.seasonNumber + 1);

  // O mercado olha a temporada no nível em que ela foi jogada (a promoção vale para a próxima). Com contrato, a janela
  // depende dele (contractWindow): sob contrato só quem paga a multa; no último ano, renovação ou livre.
  const blockedOffers: BlockedOffer[] = [];
  const offers = withProject(state, withRumoured(state, buildOffers(state, seasonRating, titles, rng, blockedOffers)), seasonRating, titles, blockedOffers);
  // Temporada ruim sem título numa org real: rescindem (sob contrato) ou não renovam. Sem "Ficar"; sobram as ofertas ou a Lan House.
  const rescinded = org.id !== LAN_HOUSE.id && !projectOf(state) && titles === 0 && seasonRating < decentRatingFor(state.role, org.level) - rescindMargin(state);
  const market = contractWindow(state, org, offers, seasonRating, titles, rescinded);
  if (market.salaryPaid) log.salaryPaid = market.salaryPaid;
  if (market.note) log.contractNote = market.note;
  // A meta do clube (clubGoal): a mesma régua da renovação. Cumprir ou não pesa na moral da próxima temporada.
  if (org.id !== LAN_HOUSE.id && results.length) log.goalMet = titles >= 1 || seasonRating >= decentRatingFor(state.role, org.level) - RENEW_MARGIN;
  const next: PlayerCareerState = {
    ...promotedState,
    ...(log.goalMet !== undefined ? { morale: Math.max(0, Math.min(100, (state.morale ?? 60) + (log.goalMet ? GOAL_MORALE : -GOAL_MORALE))) } : {}),
    clubWarning: null,
    ...squadHoldOf(state, newLevel),
    ...(teamOrder ? turnedTiers(promotedState, org.id, newLevel, teamOrder) : {}),
    // Férias na virada da temporada: sobra só um quinto do cansaço.
    fatigue: Math.round((state.fatigue ?? 0) * 0.2),
    body: bodyNextYear(state.body),
    squadPlan: growBench(state.squadPlan, state.year + 1, rng),
    ...(rise || state.rise ? { rise } : {}),
    ...crewNextYear(state),
    // Os membros criados na sua carreira crescem também, em qualquer time em que estejam.
    ...(state.careerMembers ? { careerMembers: state.careerMembers.map((member) => growPlayer(member, state.year + 1, rng)) } : {}),
    age: grown.age,
    overall: finalOverall,
    ceilingBonus: grown.ceilingBonus,
    truePotential: state.truePotential + grown.provenGain - grown.potentialLoss,
    provenYears: (state.provenYears ?? 0) + (grown.proven ? 1 : 0),
    crowns: (state.crowns ?? 0) + (grown.crowned ? 1 : 0),
    seasonTrain: null,
    seasonNumber: state.seasonNumber + 1,
    year: state.year + 1,
    // As linhas de todos os jogadores ficam só na última temporada (o ranking lê no máximo 12 meses): o save não cresce.
    history: [...state.history.map(withoutLines), log],
    calendar: null,
    pendingOffers: market.pendingOffers,
    blockedOffers: market.underContract ? blockedOffers.filter((entry) => entry.why === 'project') : blockedOffers,
    recentOffers: rememberOffers(state, market.pendingOffers ?? []),
    pendingMove: null,
    seasonMoves: [],
    released: market.released,
    sold: market.sold,
    // O salário do ano cai no caixa (12 meses do contrato que você jogou).
    money: (promotedState.money ?? 0) + market.salaryPaid,
    contract: market.contract
  };
  // A meta pessoal fecha com a temporada: a média, o Top 20 e a evolução só dão para saber agora.
  if (market.salaryPaid) next.wallet = moveMoney(promotedState, [{ label: `Salário de ${state.year}`, usd: market.salaryPaid }]).wallet;
  const closed = closePersonalGoal(state, log);
  if (closed) {
    log.personalGoal = { text: closed.goal.text, met: closed.goal.status === 'cumprida' };
    next.morale = Math.max(0, Math.min(100, (next.morale ?? 60) + closed.morale));
    next.fame = (next.fame ?? 0) + closed.fame;
    next.reputation = Math.max(0, Math.min(100, (next.reputation ?? 50) + closed.reputation));
  }
  next.personalGoal = null;
  Object.assign(next, settleYourRumour(next, yourRumourOf(state), market.pendingOffers ?? []));
  // Aos 40 a carreira de jogador acaba: pendura o mouse e vira coach.
  return next.age >= MAX_CAREER_AGE ? retire(next, { coach: true }) : next;
}

interface ContractWindow {
  pendingOffers: CareerOffer[] | null;
  released: boolean;
  sold: boolean;
  /** Ainda sob contrato na próxima temporada (sem mercado aberto). */
  underContract: boolean;
  salaryPaid: number;
  contract: CareerContract | null;
  note: string | null;
}

/**
 * A janela do fim da temporada com contrato (contracts.ts). Lan house: o mercado de sempre. Rescisão (temporada muito
 * ruim): livre, com as propostas que vierem. Sob contrato: só time de cima que paga a multa, e numa temporada fraca o
 * seu time pode aceitar a multa de outro e te vender. Último ano: o seu time renova se você foi bem (com título,
 * sempre); senão você fica livre e escolhe entre as propostas ou a lan house.
 */
function contractWindow(state: PlayerCareerState, org: { id: string; name: string; level: number }, offers: CareerOffer[], seasonRating: number, titles: number, rescinded: boolean): ContractWindow {
  const contract = state.contract ?? null;
  const mine = contract && contract.orgId === org.id ? contract : null;
  // Emprestado: quem paga é a base (o contrato é com ela).
  const loan = state.loan ?? null;
  const salaryPaid = mine ? yearSalary(mine, state.seasonNumber) : loan && contract && contract.orgId === loan.fromOrgId ? yearSalary({ ...contract, owed: undefined }, state.seasonNumber) : 0;
  const yearOf = (season: number) => state.year + (season - state.seasonNumber);
  if (org.id === LAN_HOUSE.id) return { pendingOffers: offers.length ? offers : null, released: false, sold: false, underContract: false, salaryPaid, contract: null, note: null };
  if (loan && loan.until <= state.seasonNumber) return loanEndWindow(state, org, loan, contract, seasonRating, titles, salaryPaid);
  if (rescinded) {
    const note = mine && coversNext(mine, org.id, state.seasonNumber) ? `O ${org.name} rescindiu o seu contrato.` : `O ${org.name} não renovou o seu contrato.`;
    return { pendingOffers: offers, released: true, sold: false, underContract: false, salaryPaid, contract: null, note };
  }
  const current = orgIn(state.seed, state.seasonNumber, org.id);
  const level = levelIn(state, org);
  // Na base: o time principal sobe você quando você está pronto; senão, às vezes um empréstimo de uma temporada.
  const promotion = academyPromotion(state, org.id, seasonRating, titles);
  if (mine && coversNext(mine, org.id, state.seasonNumber)) {
    const left = yearsLeft(mine, state.seasonNumber + 1);
    const buyout = buyoutOf(mine, marketValueUsd(state.overall), left);
    // Brilhou: time de cima paga a multa. Só eles; o mesmo nível e os de baixo esperam o contrato acabar.
    const buyers = offers.filter((offer) => (offer.orgLevel < level || (softBuyout(mine) && offer.orgLevel === level)) && offer.orgId !== promotion?.orgId && offer.orgId !== org.id).map((offer) => ({ ...offer, kind: 'buyout' as const, buyoutUsd: buyout }));
    const loanOffer = promotion ? null : academyLoan(state, org.id);
    const youth = [...(promotion ? [promotion] : []), ...(loanOffer ? [loanOffer] : [])];
    if (youth.length || buyers.length) {
      const note = promotion ? `O ${promotion.orgName} quer subir você da base para o time principal.` : loanOffer ? `A base quer te emprestar ao ${loanOffer.orgName} por uma temporada para ganhar minutos.` : `Sob contrato com o ${org.name} até ${yearOf(mine.until)}: só quem paga a multa (US$ ${buyout.toLocaleString('pt-BR')}) te tira.`;
      return { pendingOffers: [...youth, ...buyers], released: false, sold: false, underContract: true, salaryPaid, contract: mine, note };
    }
    // Temporada fraca sob contrato: às vezes o time aceita a multa de alguém do mesmo nível ou de baixo e te vende.
    const weak = !projectOf(state) && !clubKeepsYou(state) && titles === 0 && seasonRating < decentRatingFor(state.role, org.level);
    const saleRng = createSeededRng(`${state.seed}:sale:${state.seasonNumber}`);
    if (weak && saleRng() < SALE_CHANCE) {
      const [buyer] = pickOffers(state, saleRng, [{ levels: [org.level, org.level + 1], count: 1, bump: -0.03 }], { season: state.seasonNumber + 1 }).filter((offer) => offer.orgId !== org.id);
      if (buyer) return { pendingOffers: [{ ...buyer, kind: 'sale', buyoutUsd: buyout }], released: false, sold: true, underContract: false, salaryPaid, contract: null, note: `O ${org.name} aceitou a multa do ${buyer.orgName} e te vendeu.` };
    }
    return { pendingOffers: null, released: false, sold: false, underContract: true, salaryPaid, contract: mine, note: `Sob contrato com o ${org.name} até ${yearOf(mine.until)}.` };
  }
  // Último ano (ou sem contrato): o seu time renova se você foi bem; senão, livre. A base só renova com quem ainda é jovem.
  const youthOk = !academyParentOf(org.id) || state.age <= ACADEMY_MAX_AGE;
  const renews = youthOk && (titles >= 1 || seasonRating >= decentRatingFor(state.role, org.level) - RENEW_MARGIN);
  const renewal = renews && current ? { ...offerFrom(current, state, titles >= 1 ? 0.05 : 0), kind: 'renewal' as const } : null;
  const others = offers.filter((offer) => offer.orgId !== org.id && offer.orgId !== promotion?.orgId);
  return {
    pendingOffers: [...(promotion ? [promotion] : []), ...(renewal ? [renewal] : []), ...others],
    released: !renewal && !promotion,
    sold: false,
    underContract: false,
    salaryPaid,
    contract: mine,
    note: renewal ? `O contrato com o ${org.name} acabou e eles querem renovar por ${renewal.years} ${renewal.years === 1 ? 'temporada' : 'temporadas'}.` : `O contrato com o ${org.name} acabou e eles não renovaram: você está livre (free agent).`
  };
}

/** A base renova (e empresta) até essa idade; depois disso, ou sobe, ou procura time. */
export const ACADEMY_MAX_AGE = 21;
/** Até essa idade a base empresta para dar minutos. */
export const LOAN_MAX_AGE = 20;
/** Chance por temporada de a base te emprestar (quando você não sobe). */
export const LOAN_CHANCE = 0.5;

/** O titular da sua função no time principal: é ele que você precisa igualar para subir. */
function seatOverallIn(state: PlayerCareerState, orgId: string): number | null {
  const org = orgIn(state.seed, state.seasonNumber, orgId, 12);
  if (!org) return null;
  const seat = seatToTake(org, state.role);
  const member = org.roster.find((candidate) => memberNick(candidate).toLowerCase() === seat.nick.toLowerCase());
  return member ? member.overall ?? memberCatalogOverall(member) : null;
}

/**
 * Promoção da base: o time principal sobe você quando você está pronto, rendendo como estrela no nível de cima (ou 2+
 * títulos) ou já tão bom quanto o titular da sua função lá (até 2 abaixo). Null se você não está numa base ou não está pronto.
 */
function academyPromotion(state: PlayerCareerState, orgId: string, seasonRating: number, titles: number): CareerOffer | null {
  const parentId = academyParentOf(orgId);
  const parent = parentId ? orgIn(state.seed, state.seasonNumber, parentId) : null;
  if (!parent) return null;
  const level = orgOf(orgId, state).level;
  const seatOverall = seatOverallIn(state, parent.id);
  const ready = seasonRating >= starRatingFor(state.role, Math.max(0, level - 1)) || titles >= 2 || (seatOverall !== null && state.overall >= seatOverall - 2);
  return ready ? { ...offerFrom(parent, state, 0.05), kind: 'promotion' } : null;
}

/** Empréstimo da base: uma temporada num time Tier B (que não seja base de ninguém) para ganhar minutos. */
function academyLoan(state: PlayerCareerState, orgId: string): CareerOffer | null {
  if (!academyParentOf(orgId) || state.age > LOAN_MAX_AGE) return null;
  const rng = createSeededRng(`${state.seed}:loan:${state.seasonNumber}`);
  if (rng() >= LOAN_CHANCE) return null;
  const [loan] = pickOffers(state, rng, [{ levels: [3], count: 1, bump: 0 }], { season: state.seasonNumber + 1, exclude: (org) => Boolean(academyParentOf(org.id)) });
  return loan ? { ...loan, kind: 'loan', years: 1, salaryUsd: state.contract?.salaryUsd ?? loan.salaryUsd } : null;
}

/**
 * Fim do empréstimo: volta para a base (seguindo o contrato com ela), sobe para o time principal se você brilhou, ou o time
 * do empréstimo te compra de vez (paga a multa da base) se você foi bem lá.
 */
function loanEndWindow(state: PlayerCareerState, org: { id: string; name: string; level: number }, loan: { fromOrgId: string; until: number }, contract: CareerContract | null, seasonRating: number, titles: number, salaryPaid: number): ContractWindow {
  const academy = orgIn(state.seed, state.seasonNumber, loan.fromOrgId);
  const promotion = academyPromotion(state, loan.fromOrgId, seasonRating, titles);
  const covered = contract && contract.orgId === loan.fromOrgId && contract.until > state.seasonNumber;
  const back = academy && (covered || state.age <= ACADEMY_MAX_AGE)
    ? { ...offerFrom(academy, state), kind: 'return' as const, ...(covered ? { salaryUsd: contract!.salaryUsd, years: yearsLeft(contract!, state.seasonNumber + 1) } : {}) }
    : null;
  const here = orgIn(state.seed, state.seasonNumber, org.id);
  const good = titles >= 1 || seasonRating >= decentRatingFor(state.role, org.level);
  const buyout = covered ? buyoutFor(marketValueUsd(state.overall), yearsLeft(contract!, state.seasonNumber + 1)) : undefined;
  const keep = good && here ? { ...offerFrom(here, state), kind: 'buyout' as const, ...(buyout ? { buyoutUsd: buyout } : {}) } : null;
  const pendingOffers = [...(promotion ? [promotion] : []), ...(back ? [back] : []), ...(keep ? [keep] : [])];
  const note = `O empréstimo ao ${org.name} acabou${promotion ? `: o ${promotion.orgName} quer subir você` : back ? ': a base te chama de volta' : ''}${keep ? `, e o ${org.name} quer te contratar de vez` : ''}.`;
  return { pendingOffers, released: !pendingOffers.length, sold: false, underContract: false, salaryPaid, contract: covered ? contract : null, note };
}

export function offerFrom(candidate: SceneOrg, state: PlayerCareerState, bump = 0): CareerOffer {
  const level = levelIn(state, candidate);
  return {
    orgId: candidate.id,
    orgName: candidate.name,
    orgLevel: level,
    salaryUsd: monthlySalary(marketValueUsd(state.overall), level, bump),
    years: contractYears(state.seed, candidate.id, state.seasonNumber, state.age, level)
  };
}

/** Contrato da assinatura: começa em `from` (a temporada em que você joga com o time novo). */
const signed = (state: PlayerCareerState, offer: CareerOffer, from: number): CareerContract => contractFrom(offer, from, marketValueUsd(state.overall), agentCutOf(state));

/** Saves de antes dos contratos: o contrato acaba no fim da temporada atual (a primeira virada é como era: mercado aberto). */
export function ensureContract(state: PlayerCareerState): PlayerCareerState {
  if (state.contract !== undefined) return state;
  const org = state.orgId === LAN_HOUSE.id ? null : orgIn(state.seed, state.seasonNumber, state.orgId);
  if (!org) return { ...state, contract: null };
  return { ...state, contract: { ...signed(state, { ...offerFrom(org, state), years: 1 }, state.seasonNumber) } };
}

/** Rating esperado no nível: sobe com o circuito e acompanha o viés da função (entry/IGL rendem menos). */
export const decentRatingFor = (role: PlayerRole, level: number) => (({ 0: 0.98, 1: 0.97, 2: 0.95, 3: 0.93, 4: 0.90, 5: 0.90 })[level] ?? 0.93) + ROLE_META[role].ratingBias;
/** Régua de estrela para subir ao nível: degrau por degrau, a porta do tier 1 é a mais dura. */
export const starRatingFor = (role: PlayerRole, targetLevel: number) => (({ 4: 1.0, 3: 1.06, 2: 1.12, 1: 1.18, 0: 1.25 })[targetLevel] ?? 1.12) + ROLE_META[role].ratingBias;

/** Fluência mínima na língua da call para assinar (offers.ts languageGate): nível 0 55, nível 1 50, Tier A 40 (abaixo, ninguém exige). */
export const ENGLISH_REQUIRED: Record<number, number> = { 0: 55, 1: 50, 2: 40 };

/** Quanto de inglês o time exige de você (null: não exige ou você já tem). */
export function englishGate(state: PlayerCareerState, candidate: SceneOrg): number | null {
  const need = ENGLISH_REQUIRED[levelIn(state, candidate)];
  if (!need || orgLanguage(candidate) !== 'en') return null;
  return myFluency(state, 'en') >= need ? null : need;
}

/** O boato certo sobre você vira proposta: o time dele entra na janela, se ainda te quer. */
function withRumoured(state: PlayerCareerState, offers: CareerOffer[]): CareerOffer[] {
  const rumour = yourRumourOf(state);
  if (!rumour || rumour.y !== 1 || rumour.t === state.orgId || offers.some((offer) => offer.orgId === rumour.t)) return offers;
  const org = orgIn(state.seed, state.seasonNumber + 1, rumour.t!);
  return org && seatKeepsIdentity(state, org) ? [offerFrom(org, state), ...offers].slice(0, 4) : offers;
}

/** O time que quer formar você ao lado do veterano entra na frente das outras propostas. */
function withProject(state: PlayerCareerState, offers: CareerOffer[], rating: number, titles: number, blocked: BlockedOffer[]): CareerOffer[] {
  const project = projectOffer(state, state.seasonNumber + 1, { rating, titles }, { blocked });
  return project ? [project, ...offers.filter((offer) => offer.orgId !== project.orgId)].slice(0, 4) : offers;
}

function buildOffers(state: PlayerCareerState, seasonRating: number, titles: number, rng: () => number, blocked: BlockedOffer[] = []): CareerOffer[] {
  const org = orgOf(state.orgId, state);
  const decentFor = (level: number) => decentRatingFor(state.role, level);
  const decent = seasonRating >= decentFor(org.level) || titles >= 1;
  // A subida é DEGRAU por degrau e a régua cresce E acompanha a função (1.15 de entry ≠ 1.15 de AWPer).
  const starBarFor = (targetLevel: number) => starRatingFor(state.role, targetLevel);
  // As propostas valem para a próxima temporada: a vaga e a identidade são as do elenco de lá.
  const options = { season: state.seasonNumber + 1, blocked };
  if (org.id === LAN_HOUSE.id) {
    // Caminho pra fora do circuito amador: brilhou na lan house, o Tier C assina.
    return titles >= 1 || seasonRating >= starBarFor(4) ? pickOffers(state, rng, [{ levels: [4], count: 3, bump: 0.04 }], options) : [];
  }
  const target = org.level - 1;
  // Título abre a porta de saída do B/C (campeão chama atenção); acima disso, só a régua de rating.
  const starred = seasonRating >= starBarFor(target) || (org.level >= 3 && titles >= 3);
  // Janela (D11): toda org da faixa pode chamar. Subida no degrau de cima; o mesmo nível e o de baixo para quem jogou
  // bem; ano ruim abre a porta um ou dois degraus abaixo, nunca o circuito inteiro.
  const groups: OfferGroup[] = [];
  if (starred && target >= 0) groups.push({ levels: [target], count: 2, bump: 0.04 });
  if (decent || starred) groups.push({ levels: [org.level, org.level + 1], count: 3, bump: 0 });
  if (seasonRating < decentFor(org.level) - 0.08) groups.push({ levels: [org.level + 1, org.level + 2], count: 2, bump: 0 });
  return pickOffers(state, rng, groups, options);
}

/** Anota os times do Tier C do catálogo que esta carreira pôs no Tier B ou acima: a partir de `from` neles só joga gente
 *  real (world.ts registerPromotedOrgs). Quem já está anotado fica com a temporada dele. */
export function withRealOrgs(state: PlayerCareerState, from: number): PlayerCareerState {
  const missing = Object.entries(state.orgLevels ?? {}).filter(([orgId, level]) => level <= REAL_ONLY_LEVEL && baseLevelOf(orgId) === 4 && state.realOrgs?.[orgId] === undefined);
  return missing.length ? { ...state, realOrgs: { ...state.realOrgs, ...Object.fromEntries(missing.map(([orgId]) => [orgId, from])) } } : state;
}

/** Assinar leva o nível de hoje do time (o da proposta, que vem do ranking): é o circuito que você joga com ele. */
function joinedLevels(state: PlayerCareerState, offer: CareerOffer): PlayerCareerState['orgLevels'] {
  // O nível de catálogo pode ser outro na cena em que a próxima temporada parte (save antigo): fica o da proposta.
  const level = homeLevelOf(state, offer.orgId);
  return offer.orgLevel === level && level === (state.orgLevels?.[offer.orgId] ?? baseLevelOf(offer.orgId)) ? state.orgLevels : { ...(state.orgLevels ?? {}), [offer.orgId]: offer.orgLevel };
}

export function acceptOffer(state: PlayerCareerState, orgId: string): PlayerCareerState {
  const offer = state.pendingOffers?.find((candidate) => candidate.orgId === orgId);
  if (!offer) return state;
  // A vaga é de quem está no time NESTA temporada (o mundo também troca jogadores), no elenco de fim de ano.
  const org = orgIn(state.seed, state.seasonNumber, orgId, 12);
  const seat = org ? { ...seatToTake(org, state.role), season: state.seasonNumber, ...(offer.project ? { project: offer.project.mentor } : {}) } : null;
  const orgLevels = joinedLevels(state, offer);
  const moved = { ...withRealOrgs({ ...state, ...(orgLevels ? { orgLevels } : {}) }, state.seasonNumber + 1), orgId, pendingOffers: null, released: false, sold: false, ...(offer.kind === 'return' || offer.kind === 'renewal' ? {} : arrivalAt(state, orgId)), ...(seat ? { seatsTaken: [...state.seatsTaken, seat] } : {}) };
  // Empréstimo: joga a temporada lá, o contrato segue sendo com a base, e volta no fim.
  if (offer.kind === 'loan') return { ...moved, loan: { fromOrgId: state.orgId, until: state.seasonNumber } };
  // Volta para a base: segue o contrato com ela (ou um novo, se ele acabou).
  if (offer.kind === 'return') {
    const covered = state.contract && state.contract.orgId === orgId && state.contract.until >= state.seasonNumber;
    return { ...moved, loan: null, contract: covered ? state.contract : signed(state, offer, state.seasonNumber) };
  }
  // A renovação é ficar com contrato novo; as outras são assinatura com o time de lá (multa paga por ele, se houver).
  const contract = signed(state, offer, state.seasonNumber);
  if (offer.kind === 'renewal') return { ...state, pendingOffers: null, released: false, sold: false, loan: null, contract };
  return { ...moved, loan: null, contract };
}

/** Ficar: com renovação na mesa, assina o contrato novo; sob contrato, segue nele. Livre ou vendido, não dá para ficar. */
export function stayAtOrg(state: PlayerCareerState): PlayerCareerState {
  if (state.released || state.sold) return state;
  // Ficar: renovar; no fim do empréstimo, voltar para a base.
  const renewal = state.pendingOffers?.find((offer) => offer.kind === 'renewal' || offer.kind === 'return');
  if (renewal) return acceptOffer(state, renewal.orgId);
  return { ...state, pendingOffers: null };
}

/** Dispensado, livre (ou por escolha): volta a grindar na lan house, sem contrato. Vendido não volta: o time já fechou. */
export function goToLanHouse(state: PlayerCareerState): PlayerCareerState {
  if (state.sold) return state;
  const from = orgOf(state.orgId).name;
  return { ...state, orgId: LAN_HOUSE.id, pendingOffers: null, released: false, contract: null, loan: null, seasonMoves: [...(state.seasonMoves ?? []), `${from} → Lan House`] };
}

/** Já trocou de time neste ano: fica nele até o fim da temporada (sem corte, sem proposta e sem pedir para sair). */
export const settledThisSeason = (state: PlayerCareerState): boolean => state.movedSeason === state.seasonNumber;

/** Campeonatos que o clube espera depois do aviso, antes de decidir o corte. */
export const WARNING_EVENTS = 2;
/** O que a meta do clube mexe na moral no fim da temporada. */
export const GOAL_MORALE = 6;

export interface ClubWarning {
  season: number;
  orgId: string;
  status: 'aviso' | 'salvo';
  /** Campeonatos já jogados quando o aviso veio. */
  atPlayed: number;
  /** A média que você precisa fazer nos campeonatos do prazo. */
  target: number;
  /** A média que gerou o aviso. */
  average: number;
}

/** O aviso que ainda vale: o desta temporada, neste time. */
export const activeWarning = (state: PlayerCareerState): ClubWarning | null =>
  state.clubWarning && state.clubWarning.season === state.seasonNumber && state.clubWarning.orgId === state.orgId ? state.clubWarning : null;

export interface ClubGoal {
  /** Média da temporada que segura a sua vaga (um título também vale). */
  target: number;
  /** Abaixo disto, sem título, o clube te dispensa no fim do ano. */
  floor: number;
  average: number | null;
  titles: number;
  played: number;
  status: 'sem-jogo' | 'cumprida' | 'abaixo' | 'risco';
  /** Você está aprendendo com um veterano: a vaga é segura enquanto o projeto dura. */
  project: CareerProject | null;
  /** O prazo do aviso, enquanto corre. */
  warning: { target: number; left: number; average: number | null } | null;
}

/** Intocável aguenta uma fase pior antes de o clube desistir. */
const rescindMargin = (state: PlayerCareerState): number => RESCIND_MARGIN + (youAreCore(state) ? CORE_PERKS.margin : 0);

/** A meta do clube na temporada: os mesmos números que o fim do ano usa para renovar ou dispensar (finishSeason). */
export function clubGoal(state: PlayerCareerState): ClubGoal | null {
  if (state.orgId === LAN_HOUSE.id || !state.calendar) return null;
  const decent = decentRatingFor(state.role, orgOf(state.orgId, state).level);
  const target = Number((decent - RENEW_MARGIN).toFixed(2));
  const floor = Number((decent - rescindMargin(state)).toFixed(2));
  const all = recentRating(state, Infinity);
  const titles = state.calendar.filter((entry) => entry.result && !entry.result.skipped && entryKind(entry) === 'event' && entry.result.placement === 'Campeão').length;
  const average = all?.average ?? null;
  const status = average === null ? 'sem-jogo' : titles >= 1 || average >= target ? 'cumprida' : average < floor && !projectOf(state) ? 'risco' : 'abaixo';
  const notice = activeWarning(state);
  const since = notice?.status === 'aviso' ? (all?.played ?? 0) - notice.atPlayed : 0;
  return {
    target, floor, average, titles, played: all?.played ?? 0, status, project: projectOf(state),
    warning: notice?.status === 'aviso' ? { target: notice.target, left: Math.max(0, WARNING_EVENTS - since), average: since > 0 ? recentRating(state, since)?.average ?? null : null } : null
  };
}

/** Média dos últimos campeonatos jogados na temporada (os mais recentes pesam a decisão do time). */
export function recentRating(state: PlayerCareerState, last = 3): { average: number; played: number } | null {
  const played = (state.calendar ?? []).filter((entry) => entry.result && !entry.result.skipped && entryKind(entry) === 'event');
  if (!played.length) return null;
  const recent = last === Infinity ? played : played.slice(-last);
  return { average: Number((recent.reduce((sum, entry) => sum + (entry.result?.rating ?? 0), 0) / recent.length).toFixed(2)), played: played.length };
}

/**
 * Depois de cada campeonato (com mais pela frente): se a fase está ruim e o clima pesa, o clube avisa e dá
 * WARNING_EVENTS campeonatos para você reagir; só corta quem não reage. Um time de cima pode te chamar se você está
 * voando. Quem já trocou de time no meio do ano fica nele até o fim. Seeded: a mesma carreira, a mesma decisão.
 */
export function midSeasonCheck(state: PlayerCareerState, relationshipAverage = 55): PlayerCareerState {
  const org = orgOf(state.orgId, state);
  if (state.status !== 'ACTIVE' || state.pendingMove || org.id === LAN_HOUSE.id || !state.calendar) return state;
  if (!state.calendar.some((entry) => entry.status === 'UPCOMING')) return state;
  if (settledThisSeason(state)) return state;
  const recent = recentRating(state);
  if (!recent || recent.played < 2) return state;
  const rng = createSeededRng(`${state.seed}:move:${state.seasonNumber}:${recent.played}`);
  const decent = decentRatingFor(state.role, org.level);
  const morale = state.morale ?? 60;
  const slack = youAreCore(state) ? CORE_PERKS.margin : 0;
  const struggling = recent.average < decent - 0.10 - slack;
  const tense = morale < 50 || relationshipAverage < 45 || recent.average < decent - 0.18 - slack;
  const warning = activeWarning(state);
  // Quem chegou para aprender com o veterano tem a vaga segura enquanto o projeto dura.
  // Sem organização não há quem avise nem quem corte.
  const safe = projectOf(state) !== null || crisisOf(state)?.stage === 'junto';
  if (warning?.status === 'aviso' && !safe) {
    const since = recent.played - warning.atPlayed;
    if (since < WARNING_EVENTS) return state;
    const answer = recentRating(state, since)?.average ?? recent.average;
    // Reagiu: a vaga é sua, e o vestiário respira.
    if (answer >= warning.target) return { ...state, clubWarning: { ...warning, status: 'salvo' }, morale: Math.min(100, morale + 5) };
    // Cortado: até três times de um ou dois degraus abaixo (no Tier C, do mesmo nível).
    const lower = org.level >= 4 ? [org.level] : [org.level + 1, org.level + 2];
    const offers = pickOffers(state, rng, [{ levels: lower, count: 3, bump: 0 }], { season: state.seasonNumber });
    return {
      ...state,
      clubWarning: null,
      recentOffers: rememberOffers(state, offers),
      pendingMove: {
        kind: 'cut',
        average: answer,
        reason: `Média ${answer.toFixed(2)} nos ${since} campeonatos do prazo. O ${org.name} pediu ${warning.target.toFixed(2)}.`,
        offers
      }
    };
  }
  if (!safe && !warning && struggling && tense && rng() < 0.55) {
    const goal = Number((decent - RENEW_MARGIN).toFixed(2));
    return { ...state, clubWarning: { season: state.seasonNumber, orgId: org.id, status: 'aviso', atPlayed: recent.played, target: goal, average: recent.average } };
  }
  const project = projectCall(state, recent);
  if (project) return project;
  const target = org.level - 1;
  if (target >= 0 && recent.average >= starRatingFor(state.role, target) && rng() < 0.4) {
    const offers = pickOffers(state, rng, [{ levels: [target], count: 1, bump: 0.06 }], { season: state.seasonNumber });
    if (offers.length) {
      return {
        ...state,
        recentOffers: rememberOffers(state, offers),
        pendingMove: {
          kind: 'poach',
          average: recent.average,
          reason: `Média ${recent.average.toFixed(2)} nos últimos ${Math.min(3, recent.played)} campeonatos chamou atenção.`,
          offers: withBuyout(state, offers)
        }
      };
    }
  }
  return state;
}

/** Campeonatos no ano antes de o veterano poder te chamar no meio dele. */
const PROJECT_EVENTS = 3;
/** Até julho, depois do seu primeiro ano: o time do veterano pode te tirar de onde você está, se você está voando. */
function projectCall(state: PlayerCareerState, recent: { average: number; played: number }): PlayerCareerState | null {
  const done = (state.calendar ?? []).filter((entry) => entry.status === 'PLAYED');
  if (state.seasonNumber < 2 || recent.played < PROJECT_EVENTS || Math.max(0, ...done.map((entry) => entry.month ?? 0)) > MID_YEAR_MONTH) return null;
  const titles = done.filter((entry) => entry.result?.placement === 'Campeão' && entryKind(entry) === 'event').length + (state.history.at(-1)?.titles ?? 0);
  const offer = projectOffer(state, state.seasonNumber, { rating: recent.average, titles }, { overall: PROJECT_OVERALL_MID });
  // Sorteio próprio: não mexe na ordem dos outros sorteios da carreira.
  if (!offer || createSeededRng(`${state.seed}:projeto:${state.seasonNumber}:${recent.played}`)() >= 0.5) return null;
  return {
    ...state,
    recentOffers: rememberOffers(state, [offer]),
    pendingMove: {
      kind: 'poach', average: recent.average, offers: withBuyout(state, [offer]),
      reason: `Média ${recent.average.toFixed(2)} nos últimos ${Math.min(3, recent.played)} campeonatos. A ${offer.orgName} quer formar você ao lado do ${offer.project!.mentor}.`
    }
  };
}

/** Sob contrato, quem te tira no meio do ano paga a multa (o que falta do contrato, contando esta temporada). */
function withBuyout(state: PlayerCareerState, offers: CareerOffer[]): CareerOffer[] {
  const contract = state.contract;
  if (!contract || contract.orgId !== state.orgId) return offers;
  const buyoutUsd = buyoutOf(contract, marketValueUsd(state.overall), yearsLeft(contract, state.seasonNumber));
  return offers.map((offer) => ({ ...offer, kind: 'buyout' as const, buyoutUsd }));
}

/** Troca de time no meio da temporada: os jogados ficam, os que faltam viram o calendário da org nova. */
function moveMidSeason(state: PlayerCareerState, orgId: string, note: string): PlayerCareerState {
  const calendar = state.calendar ?? [];
  const played = calendar.filter((entry) => entry.status === 'PLAYED');
  // O time novo segue o circuito dele dali em diante (só os meses que ainda faltam).
  const lastMonth = Math.max(0, ...played.map((entry) => entry.month ?? 0));
  const seed = `${state.seed}:season:${state.seasonNumber}:${orgId}`;
  // Só os meses que faltam; se a troca é no fim do ano, a temporada acaba com o que já foi jogado (antes, um
  // "campeonato extra" de elite trazia os 2 Majors de novo: a temporada com 4 Majors).
  const playedMajors = played.filter((entry) => entry.format === 'major').length;
  const drawn = calendarFor(state, orgId, seed, eventCount(orgOf(orgId, state).level, seed, fullYear(state)), played.length, lastMonth)
    .filter((entry, index, list) => entry.format !== 'major' || playedMajors + list.slice(0, index + 1).filter((other) => other.format === 'major').length <= 2);
  // As qualificatórias do time novo, só nos meses que faltam.
  const next = withQualifiers({ ...state, orgId }, drawn, played.length, lastMonth);
  const target = orgIn(state.seed, state.seasonNumber, orgId, 12);
  const late = state.diary !== undefined && state.diary.upTo >= diaryAt(state.seasonNumber, MID_YEAR_MONTH);
  // Contrato novo com o time de lá a partir desta temporada (a multa do antigo, se havia, foi paga por ele).
  const offer = state.pendingMove?.offers.find((candidate) => candidate.orgId === orgId);
  const seat = target ? { ...seatToTake(target, state.role), season: state.seasonNumber, ...(late ? { late: true } : {}), ...(offer?.project ? { project: offer.project.mentor } : {}) } : null;
  const contract = orgId === LAN_HOUSE.id ? null : target ? signed(state, offer ?? offerFrom(target, state), state.seasonNumber) : state.contract ?? null;
  return {
    ...state,
    orgId,
    contract,
    loan: null,
    calendar: [...played, ...next],
    liveEvent: null,
    pendingMove: null,
    movedSeason: state.seasonNumber,
    clubWarning: null,
    clubCrisis: null,
    seasonMoves: [...(state.seasonMoves ?? []), note],
    ...(seat ? { seatsTaken: [...state.seatsTaken, seat] } : {})
  };
}

/** Aceita a oferta do corte/proposta (ou 'lan-house' quando cortado). */
export function acceptMove(state: PlayerCareerState, orgId: string): PlayerCareerState {
  const move = state.pendingMove;
  if (!move) return state;
  const from = orgOf(state.orgId).name;
  if (orgId === LAN_HOUSE.id) {
    if (move.kind !== 'cut' && move.kind !== 'folded') return state;
    return moveMidSeason(state, LAN_HOUSE.id, `${move.kind === 'cut' ? 'Cortado do' : 'Saiu do'} ${from} → Lan House`);
  }
  const offer = move.offers.find((candidate) => candidate.orgId === orgId);
  if (!offer) return state;
  const orgLevels = joinedLevels(state, offer);
  return moveMidSeason(withRealOrgs({ ...state, ...arrivalAt(state, orgId), ...(orgLevels ? { orgLevels } : {}) }, state.seasonNumber + 1), orgId, `${move.kind === 'cut' ? 'Cortado do' : 'Saiu do'} ${from} → ${offer.orgName}`);
}

/** Recusa a proposta de um time de cima: o elenco atual gosta (moral +4). Corte não dá pra recusar. */
export function declineMove(state: PlayerCareerState): PlayerCareerState {
  if (!state.pendingMove || state.pendingMove.kind === 'cut') return state;
  if (state.pendingMove.kind === 'folded') return stayTogether(state);
  // Pediu para sair e desistiu: fica, sem o bônus de moral de quem recusou proposta.
  if (state.pendingMove.kind === 'request') return { ...state, pendingMove: null };
  return { ...state, pendingMove: null, morale: Math.min(100, (state.morale ?? 60) + 4) };
}

/** A crise que vale agora: a do time em que você está. */
export const crisisOf = (state: PlayerCareerState): ClubCrisis | null => (state.clubCrisis?.orgId === (sceneOrgById.get(state.orgId)?.id ?? state.orgId) ? state.clubCrisis : null);

/** A situação do clube em uma linha, para o painel de metas (null: nada acontecendo). */
export function crisisLine(state: PlayerCareerState): { short: string; text: string } | null {
  const crisis = crisisOf(state);
  if (!crisis) return null;
  return crisis.stage === 'junto'
    ? { short: 'Sem organização', text: 'O elenco segue sem organização e sem salário até alguém comprar os cinco.' }
    : { short: 'Futuro em dúvida', text: 'A organização estuda deixar o CS.' };
}

/** Quanto o elenco se aproxima de quem fica sem salário para seguir junto. */
export const TOGETHER_BOND = 10;
const closer = (relationships: Record<string, number>, by: number) => Object.fromEntries(Object.entries(relationships).map(([id, value]) => [id, Math.min(100, value + by)]));
/** A organização acabou e você segue com o elenco: sem salário dali em diante, com o vestiário mais unido. */
function stayTogether(state: PlayerCareerState): PlayerCareerState {
  const crisis = crisisOf(state);
  if (!crisis) return { ...state, pendingMove: null };
  return {
    ...state,
    pendingMove: null,
    clubCrisis: { ...crisis, stage: 'junto' },
    relationships: closer(state.relationships, TOGETHER_BOND),
    morale: Math.min(100, (state.morale ?? 60) + 5),
    ...(state.contract?.orgId === state.orgId ? { contract: { ...state.contract, owed: { season: crisis.season, months: crisis.month } } } : {})
  };
}

/** O que muda se você diz na reunião que fica. */
export const MEETING_BOND = 4;
export const MEETING_TRUST = 5;
/** Dá para sair agora? Uma troca por temporada, como em qualquer pedido. */
export const canLeaveCrisis = (state: PlayerCareerState): boolean => crisisOf(state)?.stage === 'reuniao' && !state.pendingMove && !settledThisSeason(state) && Boolean(state.calendar?.some((entry) => entry.status === 'UPCOMING'));
/** A reunião com a diretoria: ficar aproxima o elenco e o coach; pedir para sair põe o agente atrás de time, sem multa. */
export function answerMeeting(state: PlayerCareerState, answer: 'fica' | 'sai'): PlayerCareerState {
  const crisis = crisisOf(state);
  if (crisis?.stage !== 'reuniao') return state;
  const stayed: PlayerCareerState = { ...state, clubCrisis: { ...crisis, stage: 'ficou' } };
  if (answer === 'fica') return { ...stayed, relationships: closer(state.relationships, MEETING_BOND), life: { ...lifeOf(state), coachTrust: Math.min(100, lifeOf(state).coachTrust + MEETING_TRUST) } };
  if (!canLeaveCrisis(state)) return state;
  const offers = foldedOffers(state, `reuniao:${crisis.season}:${crisis.month}`);
  const name = orgOf(state.orgId, state).name;
  return {
    ...stayed,
    transferRequestedSeason: state.seasonNumber,
    recentOffers: rememberOffers(state, offers),
    pendingMove: {
      kind: 'request', average: recentRating(state)?.average ?? 0, offers,
      reason: offers.length ? `O futuro do ${name} é incerto e a diretoria te libera sem multa. O agente achou ${offers.length} interessado${offers.length > 1 ? 's' : ''}.` : `O ${name} te libera sem multa, mas ninguém fez proposta agora.`
    }
  };
}

/** Quem te quer quando o seu time balança ou acaba: até três times do mesmo nível ou de um degrau abaixo. */
export const foldedOffers = (state: PlayerCareerState, topic: string): CareerOffer[] => {
  const level = Math.min(4, orgOf(state.orgId, state).level);
  return pickOffers(state, createSeededRng(`${state.seed}:clube:${topic}`), [{ levels: [level, Math.min(4, level + 1)], count: 3, bump: 0 }], { season: state.seasonNumber });
};

/** Pode pedir para sair agora? (time de verdade, temporada em andamento, uma vez por temporada) */
export function canRequestTransfer(state: PlayerCareerState): boolean {
  return state.status === 'ACTIVE' && state.orgId !== LAN_HOUSE.id && !state.pendingMove && !settledThisSeason(state) && state.transferRequestedSeason !== state.seasonNumber
    && Boolean(state.calendar?.some((entry) => entry.status === 'UPCOMING'));
}

/**
 * Você pede para sair (ambição, querer ser maior): o agente procura times do mesmo nível e, se você está bem,
 * de um acima. O elenco não gosta (moral −4, relação −6 com os parceiros, reputação −2). Sem proposta, você fica
 * com o clima pior. Uma vez por temporada.
 */
export function requestTransfer(state: PlayerCareerState, relationships: Record<string, number> = state.relationships): PlayerCareerState {
  if (!canRequestTransfer(state)) return state;
  const org = orgOf(state.orgId, state);
  const rng = createSeededRng(`${state.seed}:request:${state.seasonNumber}:${playedCount(state)}`);
  const recent = recentRating(state);
  const good = (recent?.average ?? 1) >= decentRatingFor(state.role, org.level) + 0.05 || state.overall >= 80;
  // O agente procura no mesmo nível e no de baixo; se você está bem, também um degrau acima.
  const groups: OfferGroup[] = [];
  if (good && org.level > 0) groups.push({ levels: [org.level - 1], count: 1, bump: 0.04 });
  groups.push({ levels: [org.level, org.level + 1], count: good ? 2 : 1, bump: 0 });
  const offers = pickOffers(state, rng, groups, { season: state.seasonNumber });
  const cooled = Object.fromEntries(Object.entries(relationships).map(([id, value]) => [id, Math.max(0, value - 6)]));
  const base: PlayerCareerState = {
    ...state,
    transferRequestedSeason: state.seasonNumber,
    morale: Math.max(0, (state.morale ?? 60) - 4),
    reputation: Math.max(0, (state.reputation ?? 50) - 2),
    relationships: cooled,
    recentOffers: rememberOffers(state, offers)
  };
  const reason = offers.length
    ? `Você pediu para sair do ${org.name}. O agente achou ${offers.length} interessado${offers.length > 1 ? 's' : ''}.`
    : `Você pediu para sair do ${org.name}, mas ninguém fez proposta agora. O clima no time ficou pesado.`;
  return { ...base, pendingMove: { kind: 'request', average: recent?.average ?? 0, reason, offers: withBuyout(state, offers) } };
}

/** O time abre mão de um campeonato (folga, rodízio, recusa): fica no calendário como "Folga", sem prêmio e sem
 *  contar no rating, e o cansaço cai 25. Major não se pula. `preferIndex`: o campeonato que estava para começar. */
export function skipEvent(state: PlayerCareerState, preferIndex?: number): { state: PlayerCareerState; name: string | null } {
  const calendar = state.calendar ?? [];
  const open = calendar.filter((entry) => entry.status === 'UPCOMING' && entry.format !== 'major' && entry.tier !== 'Major');
  const entry = open.find((candidate) => candidate.index === preferIndex) ?? open[0];
  if (!entry) return { state, name: null };
  const result: TournamentResult = { name: entry.name, placement: 'Folga', rating: 0, seriesWins: 0, seriesLosses: 0, skipped: true, ...(entry.tier ? { tier: entry.tier } : {}) };
  return {
    state: { ...state, calendar: calendar.map((candidate) => (candidate === entry ? { ...candidate, status: 'PLAYED' as const, result } : candidate)), fatigue: Math.max(0, (state.fatigue ?? 0) - 25) },
    name: entry.name
  };
}

/** Mais um campeonato na temporada ("aceitar todos os eventos"): um do circuito do seu nível que ainda não está no
 *  calendário, no fim do ano. Cansa mais, mas é mais uma chance de título. */
export function addExtraEvent(state: PlayerCareerState): { state: PlayerCareerState; name: string | null } {
  const calendar = state.calendar ?? [];
  if (!calendar.length) return { state, name: null };
  const extra = calendarFor(state, state.orgId, `${state.seed}:extra:${state.seasonNumber}:${calendar.length}`, 12, calendar.length)
    .find((entry) => entry.format !== 'major' && entry.tier !== 'Major' && !calendar.some((other) => other.name === entry.name) && !needsQualifierFor(state, entry));
  if (!extra) return { state, name: null };
  const lastMonth = Math.max(0, ...calendar.map((entry) => entry.month ?? 0));
  const entry: CalendarEntry = { ...extra, index: calendar.length, month: Math.min(12, Math.max(lastMonth, extra.month ?? lastMonth)) };
  return { state: { ...state, calendar: [...calendar, entry] }, name: entry.name };
}

/**
 * Fora do corte do próximo Major, o clube marca mais um campeonato antes dele, atrás dos pontos que faltam. Só com a vaga ao
 * alcance (logo abaixo do corte da região) ou com o Major como a sua meta do ano, e então são 2. O campeonato entra depois
 * do próximo do calendário e antes do Major, no mês mais vazio. Sem o que fazer, devolve o mesmo estado e `name` null.
 */
export function chaseMajor(state: PlayerCareerState): { state: PlayerCareerState; name: string | null; major: string | null } {
  const none = { state, name: null, major: null };
  const calendar = state.calendar ?? [];
  const next = calendar.find((entry) => entry.status === 'UPCOMING');
  if (state.status !== 'ACTIVE' || state.liveEvent || !next || next.format === 'major') return none;
  const major = upcomingMajor(state);
  const clock = circuitClock(state);
  if (!major || major.season !== state.seasonNumber || major.month - clock.month > CHASE_MONTHS) return none;
  if (!calendar.some((entry) => entry.format === 'major' && entry.status === 'UPCOMING' && entry.name === `${major.name} ${state.year}`)) return none;
  const goal = state.personalGoal?.season === state.seasonNumber && state.personalGoal.status === 'aberta' && ['major', 'semi-major'].includes(state.personalGoal.kind);
  const added = state.majorChase?.major === major.key ? state.majorChase.added : 0;
  if (added >= (goal ? 2 : 1)) return none;
  const standing = regionStanding(state, major, rankOrderAt(state, clock), sceneOrgById.get(state.orgId)?.id ?? state.orgId);
  if (!standing || standing.in || (!goal && standing.place > standing.slots + CHASE_DEPTH[standing.region])) return none;
  const from = next.month ?? clock.month + 1;
  const busy = (month: number | undefined) => calendar.filter((entry) => entry.month === month).length;
  const extra = calendarFor(state, state.orgId, `${state.seed}:chase:${major.key}:${added}`, 12)
    .filter((entry) => entry.format !== 'major' && (entry.month ?? 0) >= from && (entry.month ?? 13) < major.month && busy(entry.month) < 3
      && !calendar.some((other) => other.name === entry.name) && !needsQualifierFor(state, entry))
    .sort((a, b) => busy(a.month) - busy(b.month) || (a.month ?? 0) - (b.month ?? 0))[0];
  if (!extra) return none;
  // Depois de tudo o que já está marcado até o mês dele: o próximo do calendário nunca muda de lugar.
  const at = calendar.findIndex((entry) => entry.status === 'UPCOMING' && (entry.month ?? 0) > (extra.month ?? 0));
  const place = at < 0 ? calendar.length : at;
  const moved = [...calendar.slice(0, place), extra, ...calendar.slice(place)].map((entry, index) => ({ ...entry, index }));
  return { state: { ...state, calendar: moved, majorChase: { major: major.key, added: added + 1 } }, name: extra.name, major: major.name };
}

/** Existe um time que chamaria você agora? A história que promete proposta só aparece quando ela pode virar oferta. */
export const offerWaiting = (state: PlayerCareerState, kind: 'up' | 'region'): boolean => state.orgId === LAN_HOUSE.id || Boolean(happeningOffers({ ...state, pendingMove: null }, kind, '').pendingMove);

/** Proposta que nasce de um acontecimento ("aceitar a proposta em dólar", "salário recorde", "outra região"): vira
 *  oferta de verdade na tela de mercado, que você aceita ou recusa. `up`: um degrau acima (ou o topo); `region`: mesmo
 *  nível em outra região. */
export function happeningOffers(state: PlayerCareerState, kind: 'up' | 'region', reason: string): PlayerCareerState {
  if (state.status !== 'ACTIVE' || state.pendingMove || state.orgId === LAN_HOUSE.id) return state;
  const org = orgOf(state.orgId, state);
  const region = 'region' in org ? (org as SceneOrg).region : undefined;
  const rng = createSeededRng(`${state.seed}:happening-offer:${state.seasonNumber}:${playedCount(state)}:${kind}`);
  const target = kind === 'up' ? Math.max(0, org.level - 1) : org.level;
  const offers = pickOffers(state, rng, [{ levels: [target], count: 2, bump: kind === 'up' ? 0.04 : 0.02 }], {
    season: state.seasonNumber,
    ...(kind === 'region' ? { exclude: (candidate: SceneOrg) => candidate.region === region } : {})
  });
  if (!offers.length) return state;
  return { ...state, recentOffers: rememberOffers(state, offers), pendingMove: { kind: 'poach', average: recentRating(state)?.average ?? 0, reason, offers: withBuyout(state, offers) } };
}

export function retire(state: PlayerCareerState, options: { coach?: boolean } = {}): PlayerCareerState {
  if (state.status === 'RETIRED') return state;
  const best = state.history.reduce((acc, log) => (log.seasonRating > acc ? log.seasonRating : acc), 0);
  const topLog = state.history.reduce<SeasonLog | null>((acc, log) => (!acc || log.orgLevel < acc.orgLevel ? log : acc), null);
  const titles = state.history.reduce((sum, log) => sum + log.titles, 0);
  const bestOverall = Math.max(state.overall, ...state.history.map((log) => log.overallAfter));
  const career = topLog && topLog.orgLevel <= 1
    ? 'Do lan house ao Major: carreira de filme.'
    : topLog && topLog.orgLevel <= 2 ? 'Chegou ao Tier A e deixou nome.' : topLog && topLog.orgLevel <= 3 ? 'Carreira sólida no Tier B.' : 'Guerreiro do circuito. O bairro se lembra.';
  const line = options.coach ? `Aos ${state.age}, pendurou o mouse e virou coach. ${career}` : career;
  return {
    ...state,
    status: 'RETIRED',
    pendingOffers: null,
    verdict: { seasons: state.history.length, titles, bestOverall, topOrgName: topLog?.orgName ?? null, topOrgLevel: topLog?.orgLevel ?? 9, bestSeasonRating: best, line, ...(options.coach ? { becameCoach: true } : {}) }
  };
}

/** Elenco da org envelhecido deterministicamente até a temporada atual (para exibir o mundo girando). */
export function agedRosterPreview(orgId: string, seasons: number): Array<{ nick: string; age: number | null; overall: number | null }> {
  const org = sceneOrgById.get(orgId);
  if (!org) return [];
  const entities: AgingEntity[] = org.roster
    .filter((member) => member.birthDate)
    .map((member) => ({
      id: member.nick,
      age: 2026 - Number(member.birthDate!.slice(0, 4)),
      overall: ORG_BASE_POWER[org.level] ?? 60
    }));
  let current = entities;
  for (let season = 1; season <= seasons; season += 1) {
    const result = advanceRosterLight(current, `${org.id}:season:${season}`);
    current = result;
  }
  return current.map((entity) => ({ nick: entity.id, age: entity.age, overall: entity.overall }));
}

function advanceRosterLight(entities: AgingEntity[], seasonKey: string): AgingEntity[] {
  return entities.map((entity) => applyAging({ entity, calibration, seasonKey }).entity);
}
