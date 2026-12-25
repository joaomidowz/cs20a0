// src/lib/game/playerCareer/worldLog.ts
// O diário do mundo no save da carreira. O cache do circuito guarda 2 temporadas e pode ser apagado; aqui fica, para
// sempre, o que o mundo precisa lembrar: um resumo por ano. A parte 3 (mercado vivo) acrescenta os fatos do mês aqui.
// O que foi anotado nunca é recalculado.
import { monthAwardsOf, yearAwardsOf, type AwardKey } from './monthAwards';
import { worldResultsUntil } from './circuit';
import type { PlayerCareerState } from './engine';
import { statOf } from './eventStats';
import { rankOrderAt } from './ranking';
import { LEADER_KEYS, leadersOf, seasonTotals, type LeaderKey } from './worldNumbers';
import { yearOfSeason } from './world';

export interface YearLeader { key: LeaderKey; nick: string; orgId: string; value: number }
export type RecordKey = 'rating' | 'kills';
export interface YearRecord { key: RecordKey; nick: string; orgId: string; value: number; event: string }
export interface WorldYear {
  season: number;
  year: number;
  /** A posição final dos times (ids, do 1º em diante). A regra dos gigantes lê daqui. */
  ranking: string[];
  /** O número 1 no fim de cada mês, de janeiro a dezembro. */
  tops: string[];
  leaders: YearLeader[];
  records: YearRecord[];
  /** Quem levou cada prêmio do ano (monthAwards.ts) e os prêmios do mês que foram seus: [prêmio, primeiro mês]. */
  awards?: Array<{ key: AwardKey; nick: string; orgId: string }>;
  mine?: Array<[AwardKey, number]>;
}

/** O Tier A vai até a 60ª posição; 80 guarda uma folga para a zona de queda. */
export const RANKING_KEPT = 80;
/** O recorde de um campeonato só vale para quem jogou de verdade (uns 4 mapas). */
export const RECORD_ROUNDS = 80;
const round2 = (value: number) => Math.round(value * 100) / 100;

function recordsOf(state: PlayerCareerState, season: number): YearRecord[] {
  const best = new Map<RecordKey, YearRecord>();
  for (const result of worldResultsUntil(state, season, 12)) for (const line of result.lines ?? []) {
    if (line.rounds < RECORD_ROUNDS) continue;
    for (const [key, value] of [['rating', line.rating], ['kills', statOf(line.s, 'kills')]] as Array<[RecordKey, number]>) {
      if (value > (best.get(key)?.value ?? 0)) best.set(key, { key, nick: line.nick, orgId: line.orgId, value, event: result.name });
    }
  }
  return [...best.values()];
}

/** O resumo do ano que acabou de fechar. */
export function worldYearOf(state: PlayerCareerState, season = state.seasonNumber): WorldYear {
  const totals = seasonTotals(state, season);
  return {
    season, year: yearOfSeason(season),
    ranking: rankOrderAt(state, { season, month: 12 }).slice(0, RANKING_KEPT),
    tops: Array.from({ length: 12 }, (_, index) => rankOrderAt(state, { season, month: index + 1 })[0]),
    leaders: LEADER_KEYS.flatMap((key) => leadersOf(totals, key, 1).map((entry) => ({ key, nick: entry.nick, orgId: entry.orgId, value: round2(entry.value) }))),
    records: recordsOf(state, season),
    awards: (yearAwardsOf(state, season)?.awards ?? []).map(({ key, nominees: [{ nick, orgId }] }) => ({ key, nick, orgId })),
    mine: monthAwardsOf(state, season).flatMap((window) => window.awards.filter((award) => award.nominees[0].you).map((award): [AwardKey, number] => [award.key, window.from]))
  };
}

/** Anota o ano no save, uma vez só. Chamado quando a temporada vai fechar e o circuito já jogou tudo. */
export function withWorldYear(state: PlayerCareerState): PlayerCareerState {
  const log = state.worldLog ?? [];
  if (log.some((entry) => entry.season === state.seasonNumber)) return state;
  return { ...state, worldLog: [...log, worldYearOf(state)] };
}
