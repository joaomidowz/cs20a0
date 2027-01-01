// src/lib/game/playerCareer/ranking.ts
// O ranking de times (D7). Da temporada `vrsFrom` em diante vale a conta do vrs.ts (um pouco da HLTV e um pouco da Valve);
// antes dela, a primeira conta: os resultados dos últimos 12 meses (temporada atual e a anterior, com peso caindo mês a mês),
// ponderados pelo tier do campeonato e pela colocação, mais uma base pequena pela força do elenco. Na primeira temporada
// do circuito, uma base de partida pelos pontos do ranking real da HLTV (21/12/2026) some ao longo do ano. O tier de
// cada time sai daqui (tiers.ts levelFromRank): 1 a 16 Tier S (1 a 8 com o selo Elite), abaixo o nível de casa. Tudo é leitura:
// nada daqui volta para a evolução do mundo (sceneWorld), e nada daqui pergunta currentLevelOf, orgOf ou levelIn
// (eles leem este ranking: seria recursão).
import type { EventTier, Region } from './calendar';
import type { EventFacts } from './eventStats';
import { ORG_BASE_POWER, sceneOrgById } from './data';
import { sceneFor, sceneOrgIn, teamNameOf } from './startScene';
import type { PlayerCareerState, TournamentResult } from './engine';
import { TEAM_TIER_BY_LEVEL, homeLevelOf, levelFromRank, type TeamTier } from './tiers';
import { canonicalOrgId, circuitClock, circuitFromOf, circuitGeneration, clockValue, placementsOf, worldEventByName, worldResultsUntil, type CircuitClock } from './circuit';
import { paperPoints, VRS, vrsPoints, vrsTable } from './vrs';
import { MID_YEAR_MONTH, worldOrgIn, worldStamp } from './world';

/** `level`: o nível do time agora (0 = Tier S com o selo Elite; tiers.ts), de onde sai `tier`. */
export interface RankedTeam { orgId: string; name: string; rank: number; points: number; delta: number; /** Pontos ganhos ou perdidos desde a leitura anterior (só na conta nova). */ swing?: number; tier: TeamTier; level: number; region: Region }

/** Pontos do campeão por tier de campeonato; as outras colocações levam uma fração (PLACE_SHARE). */
export const TIER_POINTS: Record<EventTier, number> = { Major: 1000, S: 600, A: 300, B: 100, C: 30 };
/** Fração dos pontos pela colocação: 1º, 2º, 3º-4º, 5º-8º, 9º-16º, 17º-24º e 25º-32º. */
export const PLACE_SHARE: ReadonlyArray<readonly [number, number]> = [[1, 1], [2, 0.6], [3, 0.4], [5, 0.2], [9, 0.1], [17, 0.05], [25, 0.03]];
export function placeShare(place: number): number {
  let share = 0;
  for (const [from, value] of PLACE_SHARE) if (place >= from) share = value;
  return share;
}
/** Peso do resultado pela idade em meses: cheio no mês, some em 12 meses. */
export const resultWeight = (age: number): number => (age < 0 || age >= 12 ? 0 : (12 - age) / 12);
/** Base de partida (o ranking real antes da carreira): forte no topo, nada abaixo do Tier B. */
export const priorPoints = (power: number): number => Math.round(Math.max(0, power - 76) ** 2 * 9);
/** Base de partida do ranking real (HLTV de 21/12/2026, D12) na escala de `priorPoints`: os 944 pontos da FURIA
 *  valem o mesmo que um time de força 92. Quem não está entre os 250 da HLTV não tem base real. */
export const REAL_PRIOR_SCALE = 2.5;
export const realPriorPoints = (points: number | null | undefined): number => Math.round((points ?? 0) * REAL_PRIOR_SCALE);
/** Base pequena pela força do elenco: ordena quem não tem resultado. */
export const basePoints = (power: number): number => Math.max(0, Math.round((power - 60) * 4));

interface RankedResult { season: number; month: number; tier: EventTier; placements: Array<{ orgId: string; place: number }>; name?: string; duels?: number[]; facts?: EventFacts }
interface Computed { order: string[]; points: Map<string, number>; index: Map<string, number>; ruler?: number }

/** Os seus campeonatos fora do circuito do mundo (regionais, lan house), com as colocações gravadas. */
function ownResultsOf(state: PlayerCareerState, season: number): RankedResult[] {
  const log = season === state.seasonNumber ? undefined : state.history.find((entry) => entry.seasonNumber === season);
  const source: Array<{ result: TournamentResult; month?: number }> = season === state.seasonNumber
    ? (state.calendar ?? []).flatMap((entry) => (entry.status === 'PLAYED' && entry.result ? [{ result: entry.result, month: entry.month }] : []))
    : (log?.tournaments ?? []).map((result) => ({ result }));
  const fallbackOrg = canonicalOrgId(log?.orgId ?? state.orgId);
  return source.flatMap(({ result, month }) => {
    if ((result.skipped && !result.benched) || !result.tier || worldEventByName(state, season, result.name)) return [];
    return [{ season, month: result.month ?? month ?? 6, tier: result.tier, name: result.name, placements: placementsOf(result, canonicalOrgId(result.orgId ?? fallbackOrg)), ...(result.placements?.length && result.duels ? { duels: result.duels } : {}), ...(result.facts ? { facts: result.facts } : {}) }];
  });
}

/** Tudo que conta no ranking até `at`: o circuito do mundo (com os seus campeonatos de lá) e os seus regionais. */
export function rankingInputs(state: PlayerCareerState, at: CircuitClock): RankedResult[] {
  const list: RankedResult[] = [];
  for (const season of [at.season - 1, at.season]) {
    if (season < 1) continue;
    list.push(...worldResultsUntil(state, season, season === at.season ? at.month : 12));
    for (const result of ownResultsOf(state, season)) if (season < at.season || result.month <= at.month) list.push(result);
  }
  return list;
}

const FNV_OFFSET = 2166136261;
function hash(text: string): string {
  let value = FNV_OFFSET;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0).toString(36);
}

const digests = new WeakMap<object, string>();
/** A assinatura do que o ranking lê do save (resultados, time, temporada): estados iguais reaproveitam a conta. */
function digest(state: PlayerCareerState): string {
  const cached = digests.get(state);
  if (cached) return cached;
  const result = (entry: TournamentResult | undefined) => (entry ? `${entry.name}=${entry.placement}/${entry.tier ?? ''}/${entry.skipped ? 1 : 0}${entry.benched ? 1 : 0}/${entry.orgId ?? ''}/${entry.month ?? ''}/${(entry.placements ?? []).map((place) => `${place.orgId}@${place.place}`).join('.')}` : '');
  const parts = [state.seed, String(circuitFromOf(state)), String(state.vrsFrom ?? ''), String(state.seasonNumber), state.orgId];
  for (const log of state.history) parts.push(`${log.seasonNumber}:${log.orgId}:${log.tournaments.map(result).join(',')}`);
  for (const entry of state.calendar ?? []) parts.push(`${entry.index}:${entry.name}:${entry.month ?? ''}:${entry.status}:${result(entry.result)}`);
  const value = hash(parts.join('|'));
  digests.set(state, value);
  return value;
}

const powers = new Map<string, Map<string, number>>();
/** A força de cada time na temporada (elenco da seed, sem as suas vagas), antes ou depois das trocas de julho. */
function powerOf(seed: string, season: number, month: number): Map<string, number> {
  const key = `${seed}:${season}:${month > MID_YEAR_MONTH ? 'fim' : 'começo'}:${worldStamp(seed)}`;
  const cached = powers.get(key);
  if (cached) return cached;
  const map = new Map(sceneFor(seed, season).orgs.map((org) => [org.id, worldOrgIn(seed, season, org.id, month)?.power ?? ORG_BASE_POWER[org.level] ?? 60]));
  powers.set(key, map);
  if (powers.size > 16) powers.delete(powers.keys().next().value!);
  return map;
}

const computedCache = new Map<string, Computed>();
const COMPUTED_LIMIT = 64;

/** A conta nova vale nesta temporada desta carreira? */
export const vrsActive = (state: Pick<PlayerCareerState, 'vrsFrom'>, season: number): boolean => state.vrsFrom !== undefined && season >= state.vrsFrom;

/** As séries do campeonato (todas ou, em resultado antigo, as que eliminaram alguém) e qual delas foi a final. */
function duelsIn(result: RankedResult): { duels: Array<readonly [string, string]>; final: number } {
  const duels = seriesIn(result);
  const [first, second] = [1, 2].map((place) => canonicalOrgId(result.placements.find((entry) => entry.place === place)?.orgId ?? ''));
  return { duels, final: duels.findLastIndex(([winner, loser]) => winner === first && loser === second) };
}
function seriesIn(result: RankedResult): Array<readonly [string, string]> {
  const idAt = (index: number) => canonicalOrgId(result.placements[index]?.orgId ?? '');
  if (result.duels) return Array.from({ length: result.duels.length / 2 }, (_, index) => [idAt(result.duels![index * 2]), idAt(result.duels![index * 2 + 1])] as const);
  return (result.facts?.matches ?? []).filter((match) => match.out).map((match) => [canonicalOrgId(match.winner), canonicalOrgId(match.loser)] as const);
}

/** De onde cada time parte na conta nova: o que o elenco pede e, no começo da carreira, o ranking real da HLTV. */
function startingPoints(state: PlayerCareerState, orgs: ReadonlyArray<{ id: string; worldPoints?: number | null }>, now: Map<string, number>, realWeight: number): Map<string, number> {
  const byPower = [...orgs].sort((a, b) => (now.get(b.id) ?? 0) - (now.get(a.id) ?? 0) || a.id.localeCompare(b.id));
  const best = Math.max(1, ...orgs.map((org) => org.worldPoints ?? 0));
  return new Map(byPower.map((org, index) => {
    const paper = paperPoints(index + 1);
    const real = org.worldPoints ? vrsPoints(org.worldPoints / best) : VRS.low;
    return [org.id, paper + (real - paper) * realWeight];
  }));
}

/** `without`: a mesma tabela sem um campeonato, na régua da tabela com ele (eventSwings). */
function computed(state: PlayerCareerState, at: CircuitClock, without?: { id: string; ruler?: number }): Computed {
  const key = `${digest(state)}|${without?.id ?? ''}|${at.season}:${at.month}|${circuitGeneration()}|${worldStamp(state.seed)}`;
  const hit = computedCache.get(key);
  if (hit) return hit;
  const modern = vrsActive(state, at.season);
  let points = new Map<string, number>();
  let ruler: number | undefined;
  const add = (orgId: string, value: number) => { if (value) points.set(orgId, (points.get(orgId) ?? 0) + value); };
  if (!modern) for (const result of rankingInputs(state, at)) {
    const weight = resultWeight((at.season - result.season) * 12 + (at.month - result.month));
    if (!weight) continue;
    for (const entry of result.placements) add(canonicalOrgId(entry.orgId), TIER_POINTS[result.tier] * placeShare(entry.place) * weight);
  }
  const from = circuitFromOf(state);
  const priorWeight = at.season < from ? 1 : at.season === from ? (12 - at.month) / 12 : 0;
  const now = powerOf(state.seed, Math.max(1, at.season), at.month);
  const start = priorWeight && from > 1 ? powerOf(state.seed, from, 1) : null;
  // Os times da cena daquela temporada (um save antigo segue com os dele até a virada para a cena de agora).
  const { orgs } = sceneFor(state.seed, Math.max(1, at.season));
  if (modern) {
    const events = rankingInputs(state, at).filter((result) => !without || eventId(result) !== without.id).map((result) => ({ ...duelsIn(result),
      age: (at.season - result.season) * 12 + (at.month - result.month), points: TIER_POINTS[result.tier],
      places: result.placements.map((entry) => ({ orgId: canonicalOrgId(entry.orgId), share: placeShare(entry.place) }))
    }));
    ({ points, ruler } = vrsTable(events, startingPoints(state, orgs, now, from <= 1 ? priorWeight : 0), without?.ruler));
  } else for (const org of orgs) {
    add(org.id, basePoints(now.get(org.id) ?? 60));
    if (!priorWeight) continue;
    // Circuito desde a 1ª temporada: a base é o ranking real. Começou depois (save antigo): a força do mundo naquela temporada.
    add(org.id, (from <= 1 ? realPriorPoints(org.worldPoints) : priorPoints(start!.get(org.id) ?? 60)) * priorWeight);
  }
  const order = orgs.map((org) => org.id).sort((a, b) =>
    (points.get(b) ?? 0) - (points.get(a) ?? 0) || (now.get(b) ?? 0) - (now.get(a) ?? 0) || (sceneOrgById.get(a)?.name ?? a).localeCompare(sceneOrgById.get(b)?.name ?? b));
  const value: Computed = { order, points, ruler, index: new Map(order.map((orgId, position) => [orgId, position])) };
  computedCache.set(key, value);
  if (computedCache.size > COMPUTED_LIMIT) computedCache.delete(computedCache.keys().next().value!);
  return value;
}

const eventId = (event: { season: number; month: number; name?: string }): string => `${event.season}:${event.month}:${(event.name ?? '').replace(/ \d{4}$/, '')}`;
export interface PointSwing { orgId: string; place: number; /** O que o campeonato valeu em pontos no ranking. */ points: number }
/** O que um campeonato fechado deu e tirou de cada time no ranking do mês dele: a tabela com ele menos a tabela sem ele. */
export function eventSwings(state: PlayerCareerState, event: { season: number; month: number; name: string }): PointSwing[] {
  if (!vrsActive(state, event.season)) return [];
  const at = upToNow(state, event);
  const id = eventId(event);
  const result = rankingInputs(state, at).find((candidate) => eventId(candidate) === id);
  if (!result) return [];
  const after = computed(state, at);
  const before = computed(state, at, { id, ruler: after.ruler });
  return result.placements.map(({ orgId: raw, place }) => {
    const orgId = canonicalOrgId(raw);
    return { orgId, place, points: Math.round((after.points.get(orgId) ?? 0) - (before.points.get(orgId) ?? 0)) };
  });
}

/** Nunca depois do relógio: o ranking de um mês que ainda não aconteceu é o de hoje. */
function upToNow(state: PlayerCareerState, at: CircuitClock): CircuitClock {
  const now = circuitClock(state);
  return clockValue(at) > clockValue(now) ? now : at;
}

/** O mês anterior ao último mês com resultado: o ranking contra o qual o delta é medido. */
function previousClock(state: PlayerCareerState, at: CircuitClock): CircuitClock | null {
  let latest: CircuitClock | null = null;
  for (const result of rankingInputs(state, at)) {
    const clock = { season: result.season, month: result.month };
    if (clockValue(clock) <= clockValue(at) && (!latest || clockValue(clock) > clockValue(latest))) latest = clock;
  }
  return latest ? { season: latest.season, month: latest.month - 1 } : null;
}

/** O ranking de times no instante (padrão: agora). O seu time aparece com o tier da temporada (acesso no fim do ano). */
export function teamRanking(state: PlayerCareerState, at?: { season: number; month: number }): RankedTeam[] {
  const now = upToNow(state, at ?? circuitClock(state));
  const current = computed(state, now);
  const previous = previousClock(state, now);
  const before = previous ? computed(state, previous) : null;
  const userOrg = canonicalOrgId(state.orgId);
  return current.order.map((orgId, position) => {
    const org = sceneOrgIn(state.seed, now.season, orgId)!;
    const rank = position + 1;
    // Nunca currentLevelOf aqui: ele pergunta ao ranking (recursão). O seu time mostra o nível de temporada.
    const level = orgId === userOrg ? homeLevelOf(state, state.orgId) : levelFromRank(rank, homeLevelOf(state, orgId));
    return {
      // O mês já fechou: vale o nome que saiu dele.
      orgId, name: teamNameOf(orgId, { seed: state.seed, season: now.season, month: now.month + 1 })!, rank, points: Math.round(current.points.get(orgId) ?? 0),
      delta: before ? (before.index.get(orgId) ?? position) - position : 0,
      ...(before && previous && vrsActive(state, previous.season) ? { swing: Math.round(current.points.get(orgId) ?? 0) - Math.round(before.points.get(orgId) ?? 0) } : {}),
      tier: TEAM_TIER_BY_LEVEL[level] ?? 'LAN', level, region: org.region ?? 'eu'
    };
  });
}

/** A ordem do ranking (ids) no instante. Com um campeonato seu em andamento, a de agora é a congelada no começo dele. */
export function rankOrderAt(state: PlayerCareerState, at: CircuitClock): string[] {
  const frozen = state.liveEvent?.ranking;
  if (frozen?.length && clockValue(at) >= clockValue(circuitClock(state))) return frozen;
  return computed(state, upToNow(state, at)).order;
}

const positions = new WeakMap<string[], Map<string, number>>();
/** A posição de um time no ranking de agora (null para a lan house e times fora da cena). */
export function teamRankOf(state: PlayerCareerState, orgId: string): number | null {
  const id = sceneOrgById.get(orgId)?.id;
  if (!id) return null;
  const order = rankOrderAt(state, circuitClock(state));
  let index = positions.get(order);
  if (!index) {
    index = new Map(order.map((entry, position) => [entry, position]));
    positions.set(order, index);
  }
  const position = index.get(id);
  return position === undefined ? null : position + 1;
}

/** Congela o ranking no começo do seu campeonato: a chave, os convites e os tiers ficam iguais até o resultado ser
 *  gravado (o save refaz o campeonato a partir das séries já jogadas e precisa da mesma chave). */
export function freezeRanking(state: PlayerCareerState, eventIndex: number): PlayerCareerState {
  if (state.liveEvent?.eventIndex === eventIndex && state.liveEvent.ranking?.length) return state;
  const ranking = [...computed(state, circuitClock(state)).order];
  const base = state.liveEvent?.eventIndex === eventIndex ? state.liveEvent : { eventIndex, played: {} };
  return { ...state, liveEvent: { ...base, ranking, vrs: true } };
}
