// src/lib/game/playerCareer/mapRotation.ts
// Os mapas do competitivo na Carreira: sempre 7. Depois de um Major a Valve pode tirar um e pôr outro. 2026 é o que
// aconteceu (Cache no lugar da Overpass depois do Major de Colônia); dali em diante sai da seed: um dos dois Majors do
// ano sempre traz troca, o outro só às vezes. O circuito do mundo, os seus campeonatos e o treino leem daqui.
import { createSeededRng } from '../simulation';
import { ACTIVE_DUTY_MAPS, ACTIVE_DUTY_POOLS_BY_YEAR, getActiveDutyMapsForYear, MAP_NAMES } from '../maps';
import type { MapId } from '../types';
import { majorsOf } from './calendar';
import type { PlayerCareerState } from './engine';

export const POOL_SIZE = 7;
/** Chance de o outro Major do ano também mexer nos mapas. */
export const EXTRA_CHANGE_CHANCE = 0.35;
/** Quantos meses antes do Major a troca é anunciada. */
export const ANNOUNCE_MONTHS = 3;
/** Quem entrou ou saiu fica parado por este número de trocas. */
const REST_CHANGES = 2;
const FIRST_YEAR = 2026;
const FIRST_POOL: readonly MapId[] = ['ancient', 'anubis', 'dust2', 'inferno', 'mirage', 'nuke', 'overpass'];

/** A troca que vale a partir do mês seguinte ao Major (`month` é o mês do Major). */
export interface MapChange { year: number; month: number; major: string; out: MapId; in: MapId }
export interface CareerPool { maps: readonly MapId[]; /** Entrou na última troca, há menos de um ano: ninguém joga bem ainda. */ fresh: MapId | null }

const changesCache = new Map<string, MapChange[]>();

/** As trocas desde 2026 até o fim de `year`, em ordem. */
export function mapChanges(seed: string, year: number): MapChange[] {
  if (year < FIRST_YEAR) return [];
  const key = `${seed}:${year}`;
  const cached = changesCache.get(key);
  if (cached) return cached;
  const before = mapChanges(seed, year - 1);
  const changes = [...before];
  const rng = createSeededRng(`${seed}:maps:${year}`);
  const sure = Math.floor(rng() * 2);
  majorsOf(year).forEach((major, index) => {
    // 2026 já tem a troca de julho: o Major de Singapura entra como o segundo do ano.
    const real = year === FIRST_YEAR && index === 0;
    const roll = rng();
    if (!real && !(index === sure && year !== FIRST_YEAR) && roll >= EXTRA_CHANGE_CHANCE) return;
    const pool = applyChanges(changes);
    const rested = changes.slice(-REST_CHANGES);
    const leaving = pool.filter((map) => !rested.some((change) => change.in === map));
    const waiting = ACTIVE_DUTY_MAPS.filter((map) => !pool.includes(map) && !rested.some((change) => change.out === map));
    changes.push({
      year, month: major.month, major: `${major.name} ${year}`,
      out: real ? 'overpass' : leaving[Math.floor(rng() * leaving.length)],
      in: real ? 'cache' : waiting[Math.floor(rng() * waiting.length)]
    });
  });
  if (changesCache.size > 400) changesCache.clear();
  changesCache.set(key, changes);
  return changes;
}

const applyChanges = (changes: readonly MapChange[]): MapId[] =>
  changes.reduce<MapId[]>((pool, change) => [...pool.filter((map) => map !== change.out), change.in], [...FIRST_POOL]).sort();

const inForce = (change: MapChange, year: number, month: number) => change.year < year || (change.year === year && change.month < month);

/** Os 7 mapas do mês. No mês do Major ainda valem os de antes. */
export function rotationAt(seed: string, year: number, month: number): CareerPool {
  const done = mapChanges(seed, year).filter((change) => inForce(change, year, month));
  const last = done.at(-1);
  const recent = last && (year - last.year) * 12 + month - last.month <= 12;
  return { maps: applyChanges(done), fresh: recent ? last.in : null };
}

const LATEST_POOL_YEAR = Math.max(...Object.keys(ACTIVE_DUTY_POOLS_BY_YEAR).map(Number));
/** A regra antiga: todo mapa que passou pelo competitivo no ano. Vale nas temporadas de antes do rodízio. */
export const legacyMapPool = (year: number) => getActiveDutyMapsForYear(Math.min(year, LATEST_POOL_YEAR));

type MapState = Pick<PlayerCareerState, 'seed' | 'year' | 'seasonNumber' | 'calendar' | 'mapsFrom'>;

/** O mês em que a carreira está: o do próximo campeonato; tudo jogado, o fim do ano; sem calendário, janeiro. */
export function careerMonth(state: Pick<PlayerCareerState, 'calendar'>): number {
  if (!state.calendar?.length) return 1;
  const months = state.calendar.filter((entry) => entry.status === 'UPCOMING').map((entry) => entry.month ?? 1);
  return months.length ? Math.min(...months) : 12;
}

/** O rodízio vale neste ano da carreira? (save de antes: só da temporada `mapsFrom` em diante) */
export const rotates = (state: Pick<MapState, 'mapsFrom'>, year: number): boolean =>
  state.mapsFrom !== undefined && year - FIRST_YEAR + 1 >= state.mapsFrom;

/** Os mapas da carreira num mês (por padrão, agora). */
export function careerPool(state: MapState, year = state.year, month = careerMonth(state)): CareerPool {
  return rotates(state, year) ? rotationAt(state.seed, year, month) : { maps: legacyMapPool(year), fresh: null };
}

/** A troca que o Major daquele mês trouxe; null, os mapas ficaram; undefined, o rodízio ainda não valia. */
export function changeAfterMajor(state: Pick<MapState, 'seed' | 'mapsFrom'>, year: number, month: number): MapChange | null | undefined {
  if (!rotates(state, year)) return undefined;
  return mapChanges(state.seed, year).find((change) => change.year === year && change.month === month) ?? null;
}

/** A troca já anunciada que ainda não vale. */
export function announcedChange(state: MapState): MapChange | null {
  if (!rotates(state, state.year)) return null;
  const month = careerMonth(state);
  return mapChanges(state.seed, state.year).find((change) => change.year === state.year && change.month >= month && change.month - month <= ANNOUNCE_MONTHS) ?? null;
}

/** A troca que acabou de valer (até `months` meses depois do Major). */
export function recentChange(state: MapState, months = 3): MapChange | null {
  const month = careerMonth(state);
  const last = mapChanges(state.seed, state.year).filter((change) => rotates(state, change.year) && inForce(change, state.year, month)).at(-1);
  return last && (state.year - last.year) * 12 + month - last.month <= months ? last : null;
}

export interface MapNotice { kind: 'vem' | 'mudou' | 'sete'; title: string; detail: string; /** O mapa que vai sair. */ leaving?: MapId }

/** O recado dos mapas para quem vai escolher o treino. A troca que vem fala mais alto que a que já foi. */
export function mapNotice(state: MapState): MapNotice | null {
  const next = announcedChange(state);
  if (next) return {
    kind: 'vem', leaving: next.out, title: `Depois do ${next.major}: sai ${MAP_NAMES[next.out]}, entra ${MAP_NAMES[next.in]}.`,
    detail: `O treino em ${MAP_NAMES[next.out]} só vale até lá.`
  };
  const last = recentChange(state);
  if (last) return {
    kind: 'mudou', title: `Mapa novo: saiu ${MAP_NAMES[last.out]}, entrou ${MAP_NAMES[last.in]}.`,
    detail: `Todo time começa fraco em ${MAP_NAMES[last.in]}. Quem treinar primeiro sai na frente.`
  };
  if (state.mapsFrom === state.seasonNumber && state.seasonNumber > 1 && careerMonth(state) <= 3) return {
    kind: 'sete', title: 'O competitivo agora tem 7 mapas.', detail: 'Depois de um Major, um pode sair e outro entrar.'
  };
  return null;
}

/** Mapa que saiu do competitivo: o treino que você tinha nele se perde (se voltar, começa do zero). */
export function forgetOldMaps(state: PlayerCareerState): PlayerCareerState {
  if (!state.mapTraining || !rotates(state, state.year)) return state;
  const { maps } = careerPool(state);
  const trained = Object.entries(state.mapTraining);
  const kept = trained.filter(([map]) => maps.includes(map as MapId));
  return kept.length === trained.length ? state : { ...state, mapTraining: Object.fromEntries(kept) };
}
