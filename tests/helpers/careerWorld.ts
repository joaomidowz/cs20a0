// tests/helpers/careerWorld.ts
// O mundo de mentira dos testes de notícias, marcos e diário: uma carreira parada num mês e campeonatos já jogados.
import { storeWorldResult, type WorldEvent, type WorldEventResult } from '../../src/lib/game/playerCareer/circuit';
import { sceneOrgs } from '../../src/lib/game/playerCareer/data';
import { createPlayerCareer, type PlayerCareerState, type SeasonLog, type TournamentResult } from '../../src/lib/game/playerCareer/engine';
import { STAT_KEYS, type EventMatch, type PackedStats, type StatKey } from '../../src/lib/game/playerCareer/eventStats';
import { rankOrderAt } from '../../src/lib/game/playerCareer/ranking';

export const line = (patch: Partial<Record<StatKey, number>>): PackedStats => STAT_KEYS.map((key) => patch[key] ?? 0);
export function career(seed: string, month: number, patch: Partial<PlayerCareerState> = {}): PlayerCareerState {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  return {
    ...base, orgId: sceneOrgs.find((org) => org.level === 4)!.id, pendingDraw: null, drawDone: true, seatsTaken: [],
    calendar: month >= 12 ? [{ index: 0, name: 'Folga do teste', status: 'PLAYED' }] : [{ index: 0, name: 'Copa do teste', status: 'UPCOMING', month: month + 1 }], ...patch
  };
}
/** Um campeonato do mundo já jogado, com o campeão e os fatos pedidos. */
export function played(state: PlayerCareerState, event: WorldEvent, champion: string, patch: Partial<WorldEventResult> = {}): void {
  const runnerUp = rankOrderAt(state, { season: 1, month: 0 }).find((orgId) => orgId !== champion)!;
  storeWorldResult(state.seed, {
    key: event.key, season: event.season, name: event.name, tier: event.tier, month: event.month, field: [], placements: [{ orgId: champion, place: 1 }, { orgId: runnerUp, place: 2 }],
    champion, runnerUp, mvp: null, topPlayers: [], userPlayed: false, ...patch
  });
}
export const match = (winner: string, loser: string, patch: Partial<EventMatch> = {}): EventMatch => ({ phase: 'quarterfinal', winner, loser, score: '2-1', out: true, ...patch });
export const mine = (name: string, patch: Partial<TournamentResult> = {}): TournamentResult => ({ name, placement: 'Quartas', rating: 1.05, seriesWins: 1, seriesLosses: 1, tier: 'B', month: 3, ...patch });
export const log = (seasonNumber: number, tournaments: TournamentResult[]): SeasonLog => ({
  seasonNumber, year: 2025 + seasonNumber, orgId: sceneOrgs[0].id, orgName: sceneOrgs[0].name, orgLevel: 4, tournaments, seasonRating: 1.02, overallBefore: 70, overallAfter: 71, titles: 0, injury: null, agingNote: null
});
