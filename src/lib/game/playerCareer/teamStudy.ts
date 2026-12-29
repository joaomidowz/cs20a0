// src/lib/game/playerCareer/teamStudy.ts
// Estudar um time com o coach: você escolhe um time da chave. Caiu contra ele, o time entra melhor e o coach mostra o que
// achou (mapa forte, mapa fraco, quem abre os rounds). Não caiu, o estudo se perde quando o campeonato fecha.
import { mapProfile } from './careerMaps';
import { memberNick, memberRoles } from './data';
import type { PlayerCareerState, TournamentResult } from './engine';
import { sceneOrgEnginePlayers } from './live';
import { careerMonth, careerPool } from './mapRotation';
import { orgIn } from './world';
import { playedEvents } from './milestones';
import type { MapId } from '../types';

export interface TeamStudy { orgId: string; name: string; season: number; eventIndex: number }
/** O que o coach achou nas demos: só fatos do jogo. */
export interface StudyFinding { strong: MapId; weak: MapId; opener: string }

/** Força de time que o estudo vale na série contra ele; no dia do jogo dá tempo de ver menos. */
export const STUDY_EDGE = 1;
export const LATE_STUDY_EDGE = 0.4;
/** Freguês: depois de `from` derrotas seguidas para o mesmo time, estudar esse time vale mais (`step` por derrota, até `max`);
 *  no dia do jogo, metade. Sem estudar, nada muda. */
export const SKID = { from: 4, step: 0.5, max: 1 };
export const skidEdge = (losses: number): number => (losses < SKID.from ? 0 : Math.min(SKID.max, (losses - SKID.from + 1) * SKID.step));

/** Quantas séries seguidas você perdeu para este time, da última para trás, nos campeonatos já fechados. */
export function lossStreak(state: PlayerCareerState, team: string): number {
  const games = playedEvents(state).flatMap(({ result }) => (result.opponents ?? []).filter((game) => game.team === team));
  const won = games.findLastIndex((game) => game.won);
  return games.length - 1 - won;
}

/** Quantos times cabem num campeonato. */
export const MAX_STUDIES = 2;

export const studiesOf = (state: PlayerCareerState, eventIndex: number): TeamStudy[] =>
  (state.studies ?? []).filter((study) => study.season === state.seasonNumber && study.eventIndex === eventIndex);
export const studiedTeam = (state: PlayerCareerState, eventIndex: number, orgId: string): TeamStudy | null =>
  studiesOf(state, eventIndex).find((study) => study.orgId === orgId) ?? null;

export const canStudy = (state: PlayerCareerState, eventIndex: number, orgId: string): boolean =>
  state.orgId !== 'lan-house' && orgId !== state.orgId && studiesOf(state, eventIndex).length < MAX_STUDIES && !studiedTeam(state, eventIndex, orgId);

export function studyTeam(state: PlayerCareerState, eventIndex: number, team: { orgId: string; name: string }): PlayerCareerState {
  if (!canStudy(state, eventIndex, team.orgId)) return state;
  return { ...state, studies: [...studiesOf(state, eventIndex), { orgId: team.orgId, name: team.name, season: state.seasonNumber, eventIndex }] };
}

/** Quem abre os rounds do time: o maior atributo de entrada entre os cinco. */
export function studyFinding(state: PlayerCareerState, eventIndex: number, orgId: string): StudyFinding | null {
  const month = state.calendar?.[eventIndex]?.month ?? careerMonth(state);
  const org = orgIn(state.seed, state.seasonNumber, orgId, month);
  if (!org) return null;
  const pool = careerPool(state, state.year, month);
  const maps = mapProfile(orgId, state.year, pool.maps, {}, pool.fresh);
  const players = sceneOrgEnginePlayers(org, `${state.seed}:season:${state.seasonNumber}`);
  const entry = org.roster.find((member) => memberRoles(member)[0] === 'entry');
  const opener = entry ? memberNick(entry) : [...players].sort((a, b) => Number(b.entry ?? 0) - Number(a.entry ?? 0))[0]?.nickname;
  return maps.length && opener ? { strong: maps[0].mapId, weak: maps.at(-1)!.mapId, opener } : null;
}

/** O campeonato fechou: o estudo acaba, e a linha diz se valeu. */
export function settleStudies(state: PlayerCareerState, eventIndex: number, result: TournamentResult): { state: PlayerCareerState; lines: string[] } {
  if (!state.studies?.length) return { state, lines: [] };
  const mine = studiesOf(state, eventIndex);
  const met = new Set((result.opponents ?? []).map((game) => game.team));
  const missed = mine.filter((study) => !met.has(study.name));
  return {
    state: { ...state, studies: state.studies.filter((study) => study.season === state.seasonNumber && study.eventIndex > eventIndex) },
    lines: missed.length ? [`Vocês não caíram contra ${missed.map((study) => study.name).join(' nem ')}: o estudo se perdeu.`] : []
  };
}
