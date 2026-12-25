// tests/helpers/careerMap.ts
// Um mapa da carreira jogado sem tela, com a mesa do lado A: usado pelos testes da escolha no meio do round.
import { autoDecide, createMapState, pendingDecision, playNextRound, type MapState } from '../../src/lib/game/rounds';
import { calculateHistoricalTeamPower, createSeededRng } from '../../src/lib/game/simulation';
import type { HistoricalTeam, MapId, Roster, RoundDetail } from '../../src/lib/game/types';
import type { PlayerRole } from '../../src/lib/game/playerCareer/engine';
import { enginePlayer, SLOTS } from '../../src/lib/game/playerCareer/live';
import { CareerDesk, type DeskMoment } from '../../src/lib/game/playerCareer/midround/desk';
import { plainProfile } from '../../src/lib/game/playerCareer/midround/odds';

const MAPS: MapId[] = ['mirage', 'inferno', 'nuke', 'ancient', 'anubis', 'dust2'];

export function squad(id: string, overall: number, seed: string, mine: PlayerRole | null) {
  const roles = [...SLOTS] as PlayerRole[];
  if (mine && !roles.includes(mine)) roles[4] = mine;
  const players = roles.map((role) => {
    const mineNow = role === mine;
    return enginePlayer(mineNow ? `${id}:me` : `${id}:${role}`, mineNow ? 'eu' : `${id}-${role}`, overall, role, createSeededRng(`${seed}:${id}:${role}`));
  });
  const base: HistoricalTeam = { id, name: id, year: null, players: players.map((player) => player.id), tier: 'contender', teamPowerPreview: overall, style: null } as never;
  const roster: Roster = { players, roles: new Map(players.map((player) => [player.id, player.role])) } as never;
  return { combat: calculateHistoricalTeamPower(base, players), players, roster };
}

/** Um mapa da carreira com a mesa do lado A. */
export function table(seed: string, role: PlayerRole, overall = 80, gap = 0) {
  const a = squad('A', overall, seed, role);
  const b = squad('B', overall + gap, seed, null);
  const state = createMapState(a.combat, b.combat, {
    rng: createSeededRng(seed), mapId: MAPS[Math.floor(createSeededRng(`${seed}:m`)() * MAPS.length)], mode: 'premier',
    rosterA: a.roster, rosterB: b.roster, controllers: { a: 'human', b: 'bot' }
  } as never);
  const desk = new CareerDesk(seed, 'a', 'A:me', { a: a.roster, b: b.roster });
  state.rules = desk;
  return { state, desk, ids: { a: a.players.map((player) => player.id), b: b.players.map((player) => player.id) } };
}

export type Table = ReturnType<typeof table>;
export type Pick3 = (moment: DeskMoment) => 0 | 1 | 2;
export const dice: Pick3 = (moment) => Math.floor(createSeededRng(`${moment.seed}:p`)() * moment.options.length) as 0 | 1 | 2;
export const ranked = (moment: DeskMoment) => moment.options.map((_, index) => index as 0 | 1 | 2).sort((x, y) => moment.options[y].fit - moment.options[x].fit);

/** Joga o mapa inteiro. Sem `pick`, ninguém para. */
export function playMap({ state, desk }: Table, role: PlayerRole, pick: Pick3 | null, on: { moment?: (moment: DeskMoment) => void; round?: (detail: RoundDetail, moment: DeskMoment | null) => void; coach?: number } = {}): MapState {
  const used: string[] = [];
  const context = { role, me: { ...plainProfile(80, 80, 60, role === 'igl'), ...(on.coach ? { coach: on.coach } : {}) }, usedSituationIds: used };
  while (!state.finished) {
    if (pendingDecision(state)) { autoDecide(state); continue; }
    const moment = desk.advance(state, { context: pick ? context : null, comeback: 0, autoPause: role !== 'igl' });
    if (!moment || !pick) {
      const detail = playNextRound(state);
      on.round?.(detail, null);
      continue;
    }
    on.moment?.(moment);
    used.push(moment.situation.id);
    const { detail } = desk.play(state, pick(moment), () => { playNextRound(state); })!;
    on.round?.(detail!, moment);
  }
  return state;
}
