// src/lib/game/playerCareer/milestones.ts
// Os marcos da carreira: mapas, kills e clutches (das linhas guardadas em cada campeonato seu) e temporadas. Numa
// carreira de antes da atualização a conta começa nela, e o texto diz desde quando. Sai em notícia e na sala de troféus.
import type { PlayerCareerState } from './engine';
import { statOf, type PackedStats } from './eventStats';
import { clutchesWon } from './worldNumbers';
import type { CareerResult } from './worldView';
import { yearOfSeason } from './world';

export type MilestoneKind = 'mapas' | 'kills' | 'clutches' | 'temporadas';
export interface Milestone {
  kind: MilestoneKind;
  value: number;
  season: number;
  month: number;
  event: string;
  orgId: string;
  /** Rating médio nos campeonatos contados até ali. */
  rating: number;
  /** Ano em que a conta começou, quando a carreira é de antes dela. */
  since: number | null;
}

const STEPS: Record<Exclude<MilestoneKind, 'temporadas'>, number[]> = {
  mapas: [100, 250, 500, 1000, 1500], kills: [1000, 2500, 5000, 10000, 20000], clutches: [50, 100, 250, 500]
};
/** Temporadas completas que viram marco. */
export const SEASON_STEPS = [5, 10, 15, 20];
const COUNT: Record<keyof typeof STEPS, (line: PackedStats) => number> = {
  mapas: (line) => statOf(line, 'maps'), kills: (line) => statOf(line, 'kills'), clutches: clutchesWon
};

/** Os campeonatos que você jogou de verdade, do primeiro ao último: sem qualificatória, folga nem banco. */
export function playedEvents(state: PlayerCareerState): CareerResult[] {
  return [
    ...state.history.flatMap((log) => log.tournaments.map((result) => ({ season: log.seasonNumber, orgId: log.orgId, result }))),
    ...(state.calendar ?? []).flatMap((entry) => (entry.result && entry.kind !== 'qualifier' ? [{ season: state.seasonNumber, orgId: state.orgId, result: entry.result }] : []))
  ].filter(({ result }) => !result.skipped && !result.benched);
}

export function milestonesOf(state: PlayerCareerState): Milestone[] {
  const played = playedEvents(state);
  const first = played.findIndex(({ result }) => result.me);
  const reached: Milestone[] = [];
  if (first >= 0) {
    const since = first > 0 ? yearOfSeason(played[first].season) : null;
    const total = { mapas: 0, kills: 0, clutches: 0 };
    let ratings = 0;
    played.slice(first).forEach(({ season, orgId, result }, index) => {
      ratings += result.rating;
      if (!result.me) return;
      for (const kind of Object.keys(STEPS) as Array<keyof typeof STEPS>) {
        const before = total[kind];
        total[kind] += COUNT[kind](result.me);
        for (const value of STEPS[kind]) if (before < value && total[kind] >= value) {
          reached.push({ kind, value, season, month: result.month ?? 12, event: result.name, orgId: result.orgId ?? orgId, rating: Math.round((ratings / (index + 1)) * 100) / 100, since });
        }
      }
    });
  }
  for (const value of SEASON_STEPS) {
    const log = state.history[value - 1];
    if (log) reached.push({ kind: 'temporadas', value, season: log.seasonNumber, month: 12, event: '', orgId: log.orgId, rating: log.seasonRating, since: null });
  }
  return reached.sort((a, b) => a.season - b.season || a.month - b.month);
}

const number = (value: number) => value.toLocaleString('pt-BR');
export const milestoneTitle = (mark: Milestone): string => `${number(mark.value)} ${mark.kind}`;
export function milestoneText(mark: Milestone): string {
  const rating = mark.rating.toFixed(2);
  if (mark.kind === 'temporadas') return `Você fechou ${mark.value} temporadas como profissional.`;
  const what = mark.kind === 'clutches' ? 'clutches ganhos' : mark.kind;
  return `Você chegou a ${number(mark.value)} ${what}${mark.since ? `, contados desde ${mark.since}` : ' na carreira'}, com rating médio de ${rating}.`;
}
