// src/lib/game/playerCareer/monthAwards.ts
// Prêmios do mês e do ano por função, no circuito que o mundo inteiro joga (Major, Tier S e Tier A). Tudo sai dos números
// dos campeonatos já terminados (eventStats.ts): nada é sorteado e nada muda resultado. Cada prêmio compara só quem tem a
// mesma função, e o motivo em números vai junto.
import { worldEventsOf, worldResultsUntil, circuitClock, canonicalOrgId, type WorldEventResult } from './circuit';
import { memberBirthYear, memberNick, memberRoles } from './data';
import type { PlayerCareerState, PlayerRole } from './engine';
import { statOf, type PackedStats, type StatKey } from './eventStats';
import { fiveOf } from './honors';
import { SLOTS } from './live';
import { placeShare, TIER_POINTS } from './ranking';
import { matesOf } from './squad';
import { rosterIn, yearOfSeason } from './world';
import { clutchesWon, openDeaths, openKills, regulars, seasonTotals, type PlayerTotals } from './worldNumbers';

export type AwardKey = 'jogador' | 'awper' | 'entry' | 'rifler' | 'lurker' | 'suporte' | 'igl' | 'clutcher' | 'promessa';
export interface Nominee { nick: string; orgId: string; you: boolean; why: string }
/** O primeiro indicado é quem ganhou. */
export interface Award { key: AwardKey; nominees: Nominee[] }
export interface AwardWindow { season: number; from: number; to: number; label: string; awards: Award[]; team: Array<Nominee & { role: AwardKey }> }

export const AWARD_LABEL: Record<AwardKey, string> = {
  jogador: 'Jogador', awper: 'AWPer', entry: 'Entry', rifler: 'Rifler', lurker: 'Lurker', suporte: 'Suporte', igl: 'IGL', clutcher: 'Clutcher', promessa: 'Promessa'
};
export const AWARD_KEYS = Object.keys(AWARD_LABEL) as AwardKey[];
/** Janeiro junta com fevereiro, e junho com julho: nesses meses o mundo costuma ter um campeonato só. Dezembro não tem. */
export const AWARD_WINDOWS: ReadonlyArray<readonly [number, number, string]> = [
  [1, 2, 'janeiro e fevereiro'], [3, 3, 'março'], [4, 4, 'abril'], [5, 5, 'maio'], [6, 7, 'junho e julho'], [8, 8, 'agosto'], [9, 9, 'setembro'], [10, 10, 'outubro'], [11, 11, 'novembro']
];
export const PROSPECT_AGE = 21;
const NOMINEES = 3;
/** Só concorre quem jogou metade dos rounds de quem mais jogou no período. */
const AWARD_SHARE = 0.5;
/** Rating alto em poucos rounds vale menos: com 240 rounds conta metade do que passa (ou falta) de 1.00. */
const TRUST_ROUNDS = 240;
/** Título e MVP desempatam a favor de quem decidiu campeonato, sem passar por cima de um rating muito melhor. */
const TITLE_EDGE = 0.03;
const MVP_EDGE = 0.04;
/** Quanto vale cada clutch, do 1v1 ao 1v5. */
const CLUTCH_POINTS = [1, 2, 4, 7, 11];

interface Entry extends PlayerTotals { role: PlayerRole | null; age: number | null; you: boolean; titles: number; mvps: number; events: number; teamPoints: number }
type Metric = (entry: Entry) => number;
const perRound = (...keys: StatKey[]): Metric => ({ s }) => keys.reduce((sum, key) => sum + statOf(s, key), 0) / Math.max(1, statOf(s, 'rounds'));
const trusted: Metric = ({ rating, s }) => 1 + ((rating - 1) * statOf(s, 'rounds')) / (statOf(s, 'rounds') + TRUST_ROUNDS);
const form: Metric = (entry) => trusted(entry) + entry.titles * TITLE_EDGE + entry.mvps * MVP_EDGE;
export const clutchPoints = (s: PackedStats): number => ([1, 2, 3, 4, 5] as const).reduce((sum, size) => sum + statOf(s, `won${size}`) * CLUTCH_POINTS[size - 1], 0);
const openDiff: Metric = ({ s }) => (openKills(s) - openDeaths(s)) / Math.max(1, statOf(s, 'rounds'));
const openTries: Metric = ({ s }) => (openKills(s) + openDeaths(s)) / Math.max(1, statOf(s, 'rounds'));

const two = (value: number) => value.toFixed(2);
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;
const honours = (entry: Entry) => [entry.titles ? count(entry.titles, 'título', 'títulos') : '', entry.mvps ? count(entry.mvps, 'MVP', 'MVPs') : ''];
const line = (...parts: string[]) => parts.filter(Boolean).join(', ');

interface Rule { pool: (entry: Entry) => boolean; parts: Array<[Metric, number]>; why: (entry: Entry) => string }
const role = (key: PlayerRole) => (entry: Entry) => entry.role === key;
const RULES: Record<AwardKey, Rule> = {
  jogador: { pool: () => true, parts: [[form, 1]], why: (entry) => line(`rating ${two(entry.rating)}`, ...honours(entry)) },
  awper: { pool: role('awper'), parts: [[form, 1], [perRound('awpKills'), 0.6], [perRound('awpOpenings'), 0.3]], why: (entry) => line(`${two(perRound('awpKills')(entry))} kills de AWP por round`, `rating ${two(entry.rating)}`) },
  entry: { pool: role('entry'), parts: [[form, 0.7], [openDiff, 0.6], [openTries, 0.4], [perRound('tradedDeaths'), 0.3]], why: (entry) => line(`${openKills(entry.s)} aberturas ganhas e ${openDeaths(entry.s)} perdidas`, `rating ${two(entry.rating)}`) },
  rifler: { pool: role('rifler'), parts: [[form, 1], [perRound('damage'), 0.4], [perRound('triples', 'quads', 'aces'), 0.2]], why: (entry) => line(`ADR ${perRound('damage')(entry).toFixed(1)}`, `rating ${two(entry.rating)}`) },
  lurker: { pool: role('lurker'), parts: [[form, 0.8], [({ s }) => clutchPoints(s) / Math.max(1, statOf(s, 'rounds')), 0.6]], why: (entry) => line(count(clutchesWon(entry.s), 'clutch', 'clutches'), `rating ${two(entry.rating)}`) },
  suporte: {
    pool: role('support'), parts: [[form, 0.5], [perRound('flashAssists'), 0.6], [perRound('utilityDamage'), 0.5], [perRound('tradeKills'), 0.4], [perRound('kastRounds'), 0.3]],
    why: (entry) => line(count(statOf(entry.s, 'flashAssists'), 'assistência de flash', 'assistências de flash'), `${count(statOf(entry.s, 'tradeKills'), 'troca feita', 'trocas feitas')}`)
  },
  igl: { pool: role('igl'), parts: [[(entry) => entry.teamPoints, 1], [form, 0.4]], why: (entry) => line(entry.titles ? count(entry.titles, 'título como IGL', 'títulos como IGL') : 'melhor campanha com o time', `rating ${two(entry.rating)}`) },
  clutcher: { pool: () => true, parts: [[({ s }) => clutchPoints(s), 1]], why: ({ s }) => line(count(clutchesWon(s), 'clutch ganho', 'clutches ganhos'), biggestClutch(s)) },
  promessa: { pool: (entry) => entry.age !== null && entry.age <= PROSPECT_AGE, parts: [[form, 1]], why: (entry) => line(`${entry.age} anos`, `rating ${two(entry.rating)}`) }
};
/** O que fez a diferença na conta: os clutches difíceis. */
const biggestClutch = (s: PackedStats): string => {
  const hard = statOf(s, 'won4') + statOf(s, 'won5');
  return hard ? `${hard} em 1v4 ou 1v5` : statOf(s, 'won3') ? `${statOf(s, 'won3')} em 1v3` : '';
};

/** A nota do prêmio: cada número vira "quanto acima da média de quem tem a mesma função", e os pesos somam. */
function rankBy(pool: Entry[], parts: Rule['parts']): Entry[] {
  const total = new Map<Entry, number>(pool.map((entry) => [entry, 0]));
  for (const [metric, weight] of parts) {
    const values = pool.map(metric);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const spread = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length) || 1;
    pool.forEach((entry, index) => total.set(entry, total.get(entry)! + (weight * (values[index] - mean)) / spread));
  }
  return [...pool].sort((a, b) => total.get(b)! - total.get(a)! || b.rating - a.rating || a.nick.localeCompare(b.nick));
}

/** A função de cada titular na temporada. No seu time valem a sua e a dos parceiros daquele ano; nos outros, a posição em
 *  que o motor escala, trocada pela função de origem quando o jogador só completa a vaga. */
export function rolesIn(state: PlayerCareerState, season: number, orgId: string, month?: number): Map<string, PlayerRole> {
  const yours = season === state.seasonNumber ? state.orgId : state.history.find((log) => log.seasonNumber === season)?.orgId;
  if (yours && canonicalOrgId(yours) === orgId) {
    const then = season === state.seasonNumber ? state : { ...state, orgId: yours, seasonNumber: season };
    return new Map([[state.nick, state.role] as const, ...matesOf(then, month).map((mate) => [mate.player.nickname ?? '', mate.player.role as PlayerRole] as const)].map(([nick, value]) => [nick.toLowerCase(), value]));
  }
  const members = new Map(rosterIn(state.seed, season, orgId, month).map((member) => [memberNick(member).toLowerCase(), member]));
  return new Map(fiveOf(state, season, orgId, month).map((nick, index) => {
    const known = memberRoles(members.get(nick.toLowerCase())!);
    return [nick.toLowerCase(), known.length && !known.includes(SLOTS[index]) ? known[0] : SLOTS[index]];
  }));
}

function entriesOf(state: PlayerCareerState, season: number, from: number, to: number, results: WorldEventResult[]): Entry[] {
  const roles = new Map<string, Map<string, PlayerRole>>();
  const year = yearOfSeason(season);
  const me = state.nick.toLowerCase();
  return regulars(seasonTotals(state, season, to, from), AWARD_SHARE).map((total) => {
    const key = total.nick.toLowerCase();
    // Quem trocou de time em julho aparece no time de antes ou no de depois, conforme o mês.
    if (!roles.has(total.orgId)) roles.set(total.orgId, new Map([...rolesIn(state, season, total.orgId, from), ...rolesIn(state, season, total.orgId, to)]));
    const you = key === me && results.some((result) => result.userPlayed);
    const member = you ? undefined : [from, to].flatMap((month) => rosterIn(state.seed, season, total.orgId, month)).find((candidate) => memberNick(candidate).toLowerCase() === key);
    const born = member ? memberBirthYear(member) : null;
    const played = results.filter((result) => result.lines?.some((entry) => entry.nick.toLowerCase() === key));
    const places = played.flatMap((result) => { const at = result.placements.find((entry) => entry.orgId === total.orgId); return at ? [{ tier: result.tier, place: at.place }] : []; });
    return {
      ...total, you, role: you ? state.role : roles.get(total.orgId)!.get(key) ?? null, age: you ? state.age - (state.year - year) : born === null ? null : year - born, events: played.length,
      titles: places.filter((entry) => entry.place === 1).length, mvps: played.filter((result) => result.mvp?.nick.toLowerCase() === key).length,
      teamPoints: places.reduce((sum, entry) => sum + TIER_POINTS[entry.tier] * placeShare(entry.place), 0)
    };
  });
}

const finished = new WeakMap<PlayerCareerState, Map<string, AwardWindow | null>>();
/** Os prêmios entre dois meses; null enquanto o período não terminou ou o mundo ainda calcula algum campeonato dele. */
export function awardsBetween(state: PlayerCareerState, season: number, from: number, to: number, label: string): AwardWindow | null {
  const clock = circuitClock(state);
  if (season > clock.season || (season === clock.season && to > clock.month)) return null;
  const known = finished.get(state) ?? new Map<string, AwardWindow | null>();
  finished.set(state, known);
  const id = `${season}:${from}:${to}`;
  if (known.get(id)) return known.get(id)!;
  const events = worldEventsOf(state, season).filter((event) => event.month >= from && event.month <= to);
  const results = worldResultsUntil(state, season, to).filter((result) => result.month >= from);
  if (!events.length || results.length < events.length) return null;
  // Save de antes da atualização: um campeonato sem os números deixaria o prêmio pela metade.
  if (!results.every((result) => result.lines?.some((entry) => entry.s))) return null;
  const entries = entriesOf(state, season, from, to, results);
  const awards = AWARD_KEYS.flatMap((key): Award[] => {
    const { pool, parts, why } = RULES[key];
    const field = entries.filter(pool);
    if (!field.length) return [];
    return [{ key, nominees: rankBy(field, parts).slice(0, NOMINEES).map((entry) => ({ nick: entry.nick, orgId: entry.orgId, you: entry.you, why: why(entry) })) }];
  });
  if (!awards.length) return null;
  const best = (...keys: AwardKey[]): AwardWindow['team'] => {
    const found = keys.flatMap((key) => awards.filter((award) => award.key === key).map((award) => ({ ...award.nominees[0], role: key })));
    const ratingOf = (nick: string) => entries.find((entry) => entry.nick === nick)?.rating ?? 0;
    return found.sort((a, b) => ratingOf(b.nick) - ratingOf(a.nick)).slice(0, 1);
  };
  const window = { season, from, to, label, awards, team: [...best('igl'), ...best('awper'), ...best('entry'), ...best('rifler', 'lurker'), ...best('suporte')] };
  known.set(id, window);
  return window;
}

/** Os prêmios de cada mês já fechado da temporada. */
export const monthAwardsOf = (state: PlayerCareerState, season: number): AwardWindow[] =>
  AWARD_WINDOWS.flatMap(([from, to, label]) => { const window = awardsBetween(state, season, from, to, label); return window ? [window] : []; });

/** A noite de prêmios: o ano inteiro, com os indicados. Só com a temporada fechada. O melhor jogador do ano não sai daqui:
 *  é o 1º do Top 20, para a noite nunca dizer um nome e o Top 20 dizer outro. */
export function yearAwardsOf(state: PlayerCareerState, season: number): AwardWindow | null {
  const year = awardsBetween(state, season, 1, 12, String(yearOfSeason(season)));
  return year && { ...year, awards: year.awards.filter((award) => award.key !== 'jogador') };
}

/** Quantas vezes você ganhou cada prêmio do mês na carreira: as temporadas guardadas no diário e a de agora. */
export function myAwardCount(state: PlayerCareerState): Array<{ key: AwardKey; times: number }> {
  const times = new Map<AwardKey, number>();
  const add = (key: AwardKey) => times.set(key, (times.get(key) ?? 0) + 1);
  for (const year of state.worldLog ?? []) for (const [key] of year.mine ?? []) add(key);
  if (!state.worldLog?.some((year) => year.season === circuitClock(state).season)) for (const window of monthAwardsOf(state, circuitClock(state).season)) for (const award of window.awards) if (award.nominees[0].you) add(award.key);
  return AWARD_KEYS.flatMap((key) => (times.has(key) ? [{ key, times: times.get(key)! }] : []));
}
