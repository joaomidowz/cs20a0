// src/lib/game/playerCareer/pickem.ts
// Palpites do Major e os autógrafos. O palpite vale só medalha (nunca dinheiro): antes do Major você escolhe os quatro
// semifinalistas e o campeão. O autógrafo é a lembrança de cada Major que você jogou, e sai do histórico, sem save.
import { circuitClock, worldEventByKey, worldEventsOf, worldResultsUntil, type WorldEvent } from './circuit';
import { sceneOrgById } from './data';
import { teamNameOf } from './startScene';
import type { PlayerCareerState } from './engine';
import { playedEvents } from './milestones';
import { teamRanking } from './ranking';
import { yearOfSeason } from './world';

export type PickMedal = 'ouro' | 'prata' | 'bronze';
export const MEDAL_LABEL: Record<PickMedal, string> = { ouro: 'Ouro', prata: 'Prata', bronze: 'Bronze' };
export const PICKS = 4;
export interface MajorPick {
  key: string; event: string; season: number; month: number;
  /** Os quatro semifinalistas; o campeão é um deles. */
  semis: string[]; champion: string;
  /** Sem o campo: o Major ainda não terminou. null: não deu medalha. */
  medal?: PickMedal | null; hits?: number; champ?: boolean;
}
const KEPT = 40;

export interface PickTeam { orgId: string; name: string; rank: number; mine: boolean }
export interface PickBoard { key: string; event: string; year: number; month: number; teams: PickTeam[]; pick: MajorPick | null }

const nextMajor = (state: PlayerCareerState): WorldEvent | null => {
  const clock = circuitClock(state);
  if (!state.calendar || clock.season !== state.seasonNumber) return null;
  const event = worldEventsOf(state, clock.season).find((item) => item.format === 'major' && item.month > clock.month);
  if (!event) return null;
  // Com o seu Major já rolando não dá mais: você já viu parte dele.
  const running = state.liveEvent ? state.calendar[state.liveEvent.eventIndex] : null;
  return running?.format === 'major' ? null : event;
};

/** O quadro aberto: os convidados pelo ranking de hoje e o palpite já feito. null quando não há Major pela frente. */
export function pickBoard(state: PlayerCareerState): PickBoard | null {
  const event = nextMajor(state);
  if (!event) return null;
  const mine = sceneOrgById.get(state.orgId)?.id ?? null;
  const teams = teamRanking(state, circuitClock(state)).slice(0, event.invites).map((team, index) => ({ orgId: team.orgId, name: team.name, rank: index + 1, mine: team.orgId === mine }));
  const pick = state.pickem?.find((item) => item.key === event.key) ?? null;
  // Quem você escolheu e saiu dos convidados continua no quadro, para dar para trocar.
  for (const orgId of pick?.semis ?? []) if (!teams.some((team) => team.orgId === orgId)) teams.push({ orgId, name: teamNameOf(orgId) ?? orgId, rank: 0, mine: orgId === mine });
  return { key: event.key, event: event.name, year: yearOfSeason(event.season), month: event.month, teams, pick };
}

/** Guarda (ou troca) o palpite do próximo Major. Palpite incompleto não entra. */
export function savePick(state: PlayerCareerState, semis: string[], champion: string): PlayerCareerState {
  const event = nextMajor(state);
  if (!event || new Set(semis).size !== PICKS || semis.length !== PICKS || !semis.includes(champion)) return state;
  const pick: MajorPick = { key: event.key, event: `${event.name} ${yearOfSeason(event.season)}`, season: event.season, month: event.month, semis: [...semis], champion };
  return { ...state, pickem: [...(state.pickem ?? []).filter((item) => item.key !== event.key), pick].slice(-KEPT) };
}

/** Ouro: o campeão e mais dois semifinalistas. Prata: o campeão, ou três semifinalistas. Bronze: dois semifinalistas. */
export const medalOf = (hits: number, champ: boolean): PickMedal | null => (champ && hits >= 3 ? 'ouro' : champ || hits >= 3 ? 'prata' : hits >= 2 ? 'bronze' : null);

/** Confere os palpites de Major que já terminaram. Sem nada para conferir, devolve o mesmo estado. */
export function settlePicks(state: PlayerCareerState): PlayerCareerState {
  const open = (state.pickem ?? []).filter((pick) => pick.medal === undefined);
  if (!open.length) return state;
  let changed = false;
  const pickem = state.pickem!.map((pick) => {
    if (pick.medal !== undefined) return pick;
    const event = worldEventByKey(state, pick.key);
    const result = event && worldResultsUntil(state, pick.season, 12).find((item) => item.key === pick.key);
    if (!result?.champion) return pick;
    const four = new Set(result.placements.filter((entry) => entry.place <= PICKS).map((entry) => entry.orgId));
    const hits = pick.semis.filter((orgId) => four.has(orgId)).length;
    const champ = result.champion === pick.champion;
    changed = true;
    return { ...pick, hits, champ, medal: medalOf(hits, champ) };
  });
  return changed ? { ...state, pickem } : state;
}

export const medalCount = (state: PlayerCareerState): Record<PickMedal, number> => {
  const count = { ouro: 0, prata: 0, bronze: 0 };
  for (const pick of state.pickem ?? []) if (pick.medal) count[pick.medal] += 1;
  return count;
};

export interface MajorSticker { key: string; event: string; year: number; orgId: string; team: string; placement: string; champion: boolean }
/** Um adesivo por Major que você jogou, do mais novo para o mais velho. */
export function majorStickers(state: PlayerCareerState): MajorSticker[] {
  return playedEvents(state).filter(({ result }) => result.tier === 'Major' && result.placement !== 'Não classificado').map(({ season, orgId, result }) => {
    const team = result.orgId ?? orgId;
    return { key: `${season}:${result.name}`, event: result.name.replace(/ \d{4}$/, ''), year: yearOfSeason(season), orgId: team, team: teamNameOf(team, { seed: state.seed, season, month: result.month ?? 12 }) ?? '', placement: result.placement, champion: result.placement === 'Campeão' };
  }).reverse();
}
