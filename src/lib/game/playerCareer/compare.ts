// src/lib/game/playerCareer/compare.ts
// Dois jogadores lado a lado e a evolução do seu rating por mês e por temporada. Só leitura: mundo até o relógio e save.
import { MONTH_LABEL } from './calendar';
import { sceneOrgById } from './data';
import type { PlayerCareerState, TournamentResult } from './engine';
import { playedEvents } from './milestones';
import { SHEET_NOTES, sheetField } from './playerSheet';
import { LEADERS, LEADER_KEYS, myTotals, regulars, type PlayerTotals } from './worldNumbers';
import { yearOfSeason } from './world';

const mean = (results: TournamentResult[]) => Math.round((results.reduce((sum, result) => sum + result.rating, 0) / Math.max(1, results.length)) * 100) / 100;

/** Quem dá para comparar: os regulares do circuito, do maior rating para o menor, e você na frente. */
function pool(state: PlayerCareerState): { season: number; players: PlayerTotals[]; field: PlayerTotals[] } | null {
  const found = sheetField(state);
  if (!found) return null;
  const mine = found.season === state.seasonNumber ? myTotals(state) : null;
  const me = mine ? [{ nick: state.nick, orgId: state.orgId, rating: mean(playedEvents(state).filter((event) => event.season === state.seasonNumber).map((event) => event.result)), s: mine }] : [];
  return { season: found.season, field: found.field, players: [...me, ...regulars(found.field).sort((a, b) => b.rating - a.rating || a.nick.localeCompare(b.nick))] };
}

export interface CompareSide { nick: string; orgId: string; orgName: string; you: boolean }
export interface CompareRow { label: string; about?: string; values: [string, string]; /** 0 ou 1: quem leva a melhor; null no empate. */ best: 0 | 1 | null }
export interface CompareView { year: number; options: string[]; sides: [CompareSide, CompareSide]; numbers: CompareRow[]; notes: CompareRow[] }

/** A comparação entre dois nicks; quem não está na lista vira o primeiro livre dela. null sem mundo para comparar. */
export function comparePlayers(state: PlayerCareerState, left: string | null, right: string | null): CompareView | null {
  const found = pool(state);
  if (!found || found.players.length < 2) return null;
  const { players } = found;
  const find = (nick: string | null) => players.find((player) => player.nick.toLowerCase() === nick?.toLowerCase());
  const a = find(left) ?? players.find((player) => player !== find(right))!;
  const chosen = find(right);
  const b = chosen && chosen !== a ? chosen : players.find((player) => player !== a)!;
  const row = (label: string, x: number, y: number, format: (value: number) => string, about?: string): CompareRow => {
    const values: [string, string] = [format(x), format(y)];
    return { label, ...(about ? { about } : {}), values, best: values[0] === values[1] ? null : x > y ? 0 : 1 };
  };
  const side = (player: PlayerTotals): CompareSide => ({ nick: player.nick, orgId: player.orgId, orgName: sceneOrgById.get(player.orgId)?.name ?? '', you: player.nick.toLowerCase() === state.nick.toLowerCase() });
  const score = sheetField(state)!.score;
  const [noteA, noteB] = [score(a.s), score(b.s)];
  return {
    year: yearOfSeason(found.season), options: players.map((player) => player.nick), sides: [side(a), side(b)],
    numbers: LEADER_KEYS.map((key) => row(LEADERS[key].label, LEADERS[key].value(a), LEADERS[key].value(b), LEADERS[key].format)),
    notes: SHEET_NOTES.map(({ key, label, about }) => row(label, noteA[key], noteB[key], String, about))
  };
}

export interface CurvePoint { label: string; rating: number; events: number }
export interface RatingCurve { months: CurvePoint[]; seasons: CurvePoint[] }
/** Quantos meses com campeonato cabem no gráfico. */
export const CURVE_MONTHS = 18;

/** O seu rating por mês (os últimos com campeonato) e por temporada. */
export function ratingCurve(state: PlayerCareerState): RatingCurve {
  const group = (keyOf: (season: number, month: number) => string, labelOf: (season: number, month: number) => string): CurvePoint[] => {
    const groups = new Map<string, { label: string; results: TournamentResult[] }>();
    for (const { season, result } of playedEvents(state)) {
      const month = result.month ?? 0;
      const key = keyOf(season, month);
      const entry = groups.get(key) ?? { label: labelOf(season, month), results: [] };
      entry.results.push(result);
      groups.set(key, entry);
    }
    return [...groups.values()].map(({ label, results }) => ({ label, rating: mean(results), events: results.length }));
  };
  const dated = playedEvents(state).some(({ result }) => result.month);
  return {
    months: dated ? group((season, month) => `${season}:${month}`, (season, month) => (month ? `${MONTH_LABEL[month - 1]} ${yearOfSeason(season)}` : String(yearOfSeason(season)))).slice(-CURVE_MONTHS) : [],
    seasons: group((season) => String(season), (season) => String(yearOfSeason(season)))
  };
}
