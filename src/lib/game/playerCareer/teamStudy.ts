// src/lib/game/playerCareer/teamStudy.ts
// Estudar um time com o coach: você escolhe um time da chave. Caiu contra ele, o time entra melhor e o coach mostra o que
// achou (mapa forte, mapa fraco, quem abre os rounds). Não caiu, o estudo se perde quando o campeonato fecha.
// Com os altos e baixos ligados (tides.ts) o estudo da semana pesa de verdade, mas nem sempre pega: pode pegar em cheio, em
// parte ou não pegar, e quem vocês venceram estudando pode ter mudado o jogo. Durante o campeonato vale um terço. Quem lê é o
// seu IGL, com o coach e você (teamRead.ts): com gente boa nisso, pega mais.
import { mapProfile } from './careerMaps';
import { memberNick, memberRoles } from './data';
import type { PlayerCareerState, TournamentResult } from './engine';
import { sceneOrgEnginePlayers } from './live';
import { careerMonth, careerPool } from './mapRotation';
import { createSeededRng } from '../simulation';
import { canonicalOrgId } from './circuit';
import { ruleOf } from './tideTurn';
import { tideOf } from './tides';
import { myReadOf, READ_EDGE, teamReadOf } from './teamRead';
import { orgIn, tidesActive } from './world';
import { playedEvents } from './milestones';
import type { MapId } from '../types';

export interface TeamStudy { orgId: string; name: string; season: number; eventIndex: number; /** Estudado já com o campeonato rolando: vale menos. */ late?: boolean }
/** O que o coach achou nas demos: só fatos do jogo. */
export interface StudyFinding { strong: MapId; weak: MapId; opener: string }

/** Força de time que o estudo vale na série contra ele; no dia do jogo dá tempo de ver menos. */
export const STUDY_EDGE = 1;
export const LATE_STUDY_EDGE = 0.4;
/** No que o estudo deu: em cheio, em parte, não pegou, ou eles mudaram o jogo desde a última vez. */
export type StudyHit = 'full' | 'part' | 'miss' | 'changed';
/** `known`: as chances contra quem dominou o último ano (demo de sobra, mais fácil de ler). `beaten`: a chance de o time que
 *  vocês venceram estudando ter mudado o jogo; `fresh`: a mesma, com ele de jogo novo há pouco. */
export const STUDY = { full: 2.5, part: 1, late: 1 / 3, odds: { full: 0.6, part: 0.3 }, known: { full: 0.75, part: 0.2, rule: 0.5 }, beaten: 0.3, fresh: 0.35 };
/** A força de time que o estudo valeu hoje. */
export const hitEdge = (hit: StudyHit, late = false): number => Math.round((hit === 'full' ? STUDY.full : hit === 'part' ? STUDY.part : 0) * (late ? STUDY.late : 1) * 10) / 10;

/** As chances de estudar este time para este campeonato: em cheio, em parte, e a de ele ter mudado o jogo. */
export function studyOdds(state: PlayerCareerState, eventIndex: number, orgId: string): { full: number; part: number; changed: number } {
  const season = state.seasonNumber;
  const id = canonicalOrgId(orgId);
  const month = state.calendar?.[eventIndex]?.month ?? careerMonth(state);
  const known = Math.min(1, ruleOf(state, id, season, month) / STUDY.known.rule);
  const full = Math.min(0.9, STUDY.odds.full + (STUDY.known.full - STUDY.odds.full) * known + READ_EDGE.hit * myReadOf(state).edge);
  const part = Math.min(0.95 - full, STUDY.odds.part + (STUDY.known.part - STUDY.odds.part) * known);
  const changed = (state.burned?.includes(id) ? STUDY.beaten : 0) + (tideOf(state.seed, id, season, month).fresh ? STUDY.fresh : 0) + READ_EDGE.dodge * Math.max(0, teamReadOf(state.seed, season, id, month).edge);
  return { full, part, changed };
}

/** No que deu estudar este time para este campeonato. A mesma carreira dá sempre a mesma resposta. Sem a regra nova: null. */
export function studyHit(state: PlayerCareerState, eventIndex: number, orgId: string): StudyHit | null {
  const season = state.seasonNumber;
  if (!tidesActive(state.seed, season)) return null;
  const id = canonicalOrgId(orgId);
  const odds = studyOdds(state, eventIndex, id);
  const rng = createSeededRng(`${state.seed}:estudo:${season}:${eventIndex}:${id}`);
  const [roll, shift] = [rng(), rng()];
  if (shift < odds.changed) return 'changed';
  return roll < odds.full ? 'full' : roll < odds.full + odds.part ? 'part' : 'miss';
}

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

export function studyTeam(state: PlayerCareerState, eventIndex: number, team: { orgId: string; name: string }, late = false): PlayerCareerState {
  if (!canStudy(state, eventIndex, team.orgId)) return state;
  return { ...state, studies: [...studiesOf(state, eventIndex), { orgId: team.orgId, name: team.name, season: state.seasonNumber, eventIndex, ...(late ? { late } : {}) }] };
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

/** O campeonato fechou: o estudo acaba, e a linha diz se valeu. Quem perdeu de vocês estudado fica avisado (`burned`). */
export function settleStudies(state: PlayerCareerState, eventIndex: number, result: TournamentResult): { state: PlayerCareerState; lines: string[] } {
  if (!state.studies?.length) return { state, lines: [] };
  const mine = studiesOf(state, eventIndex);
  const met = new Set((result.opponents ?? []).map((game) => game.team));
  const missed = mine.filter((study) => !met.has(study.name));
  const beat = (study: TeamStudy) => { const games = (result.opponents ?? []).filter((game) => game.team === study.name); return games.length ? games.every((game) => game.won) : null; };
  const burned = new Set(state.burned ?? []);
  for (const study of mine) { const won = beat(study); if (won) burned.add(canonicalOrgId(study.orgId)); else if (won === false) burned.delete(canonicalOrgId(study.orgId)); }
  return {
    state: { ...state, ...(burned.size || state.burned ? { burned: [...burned] } : {}), studies: state.studies.filter((study) => study.season === state.seasonNumber && study.eventIndex > eventIndex) },
    lines: missed.length ? [`Vocês não caíram contra ${missed.map((study) => study.name).join(' nem ')}: o estudo se perdeu.`] : []
  };
}
