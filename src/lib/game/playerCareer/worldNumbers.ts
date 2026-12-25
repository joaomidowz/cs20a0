// src/lib/game/playerCareer/worldNumbers.ts
// Os números do ano no mundo (Major, Tier S e Tier A): soma as linhas completas dos campeonatos (eventStats.ts), monta
// os líderes, os recordes e os seus números. Só lê o que o circuito já jogou até o relógio da carreira.
import { worldResultsUntil } from './circuit';
import type { PlayerCareerState } from './engine';
import { emptyStats, statOf, sumStats, type PackedStats, type StatKey } from './eventStats';

export interface PlayerTotals { nick: string; orgId: string; rating: number; s: PackedStats }

/** A soma de cada jogador na temporada até o mês (ou só entre dois meses), pelo nick. O time é o do último campeonato. */
export function seasonTotals(state: PlayerCareerState, season: number, month = 12, from = 1): PlayerTotals[] {
  const totals = new Map<string, PlayerTotals & { weight: number }>();
  for (const result of worldResultsUntil(state, season, month)) for (const line of result.month >= from ? result.lines ?? [] : []) {
    if (!line.s) continue;
    const key = line.nick.toLowerCase();
    const entry = totals.get(key) ?? { nick: line.nick, orgId: line.orgId, rating: 0, s: emptyStats(), weight: 0 };
    entry.rating += line.rating * line.rounds;
    entry.weight += line.rounds;
    entry.s = sumStats(entry.s, line.s);
    entry.orgId = line.orgId;
    totals.set(key, entry);
  }
  return [...totals.values()].map(({ weight, rating, ...entry }) => ({ ...entry, rating: weight ? Math.round((rating / weight) * 100) / 100 : 0 }));
}

const sum = (s: PackedStats, ...keys: StatKey[]) => keys.reduce((total, key) => total + statOf(s, key), 0);
const per = (value: number, base: number) => (base > 0 ? value / base : 0);
export const clutchesWon = (s: PackedStats) => sum(s, 'won1', 'won2', 'won3', 'won4', 'won5');
export const clutchesLost = (s: PackedStats) => sum(s, 'lost1', 'lost2', 'lost3', 'lost4', 'lost5');
export const openKills = (s: PackedStats) => sum(s, 'openKillsCt', 'openKillsT');
export const openDeaths = (s: PackedStats) => sum(s, 'openDeathsCt', 'openDeathsT');
/** O impacto da mesma conta do Rating 3.0 (rating.ts impactOf). */
export const impactFrom = (s: PackedStats) => 2.13 * per(statOf(s, 'kills'), statOf(s, 'rounds')) + 0.42 * per(statOf(s, 'assists'), statOf(s, 'rounds')) - 0.41;

export type LeaderKey = 'rating' | 'kpr' | 'adr' | 'kast' | 'impact' | 'hs' | 'opening' | 'awp' | 'clutch';
interface LeaderMeta { label: string; value: (entry: PlayerTotals) => number; format: (value: number) => string }
const two = (value: number) => value.toFixed(2);
const percent = (value: number) => `${Math.round(value * 100)}%`;
export const LEADERS: Record<LeaderKey, LeaderMeta> = {
  rating: { label: 'Rating', value: (entry) => entry.rating, format: two },
  kpr: { label: 'Kills por round', value: ({ s }) => per(statOf(s, 'kills'), statOf(s, 'rounds')), format: two },
  adr: { label: 'ADR', value: ({ s }) => per(statOf(s, 'damage'), statOf(s, 'rounds')), format: (value) => value.toFixed(1) },
  kast: { label: 'KAST', value: ({ s }) => per(statOf(s, 'kastRounds'), statOf(s, 'rounds')), format: percent },
  impact: { label: 'Impacto', value: ({ s }) => impactFrom(s), format: two },
  hs: { label: 'Headshot', value: ({ s }) => per(statOf(s, 'headshots'), statOf(s, 'kills')), format: percent },
  opening: { label: 'Aberturas por round', value: ({ s }) => per(openKills(s), statOf(s, 'rounds')), format: two },
  awp: { label: 'Kills de AWP por round', value: ({ s }) => per(statOf(s, 'awpKills'), statOf(s, 'rounds')), format: two },
  clutch: { label: 'Clutches ganhos', value: ({ s }) => clutchesWon(s), format: (value) => String(Math.round(value)) }
};
export const LEADER_KEYS = Object.keys(LEADERS) as LeaderKey[];

/** Só entra quem jogou pelo menos esta parte dos rounds de quem mais jogou: um campeonato bom não lidera o ano. */
export const LEADER_SHARE = 0.35;
export const regulars = (totals: PlayerTotals[], share = LEADER_SHARE): PlayerTotals[] => {
  const most = Math.max(0, ...totals.map((entry) => statOf(entry.s, 'rounds')));
  return totals.filter((entry) => statOf(entry.s, 'rounds') >= most * share);
};
export function leadersOf(totals: PlayerTotals[], key: LeaderKey, limit = 5): Array<PlayerTotals & { value: number }> {
  const { value } = LEADERS[key];
  return regulars(totals).map((entry) => ({ ...entry, value: value(entry) }))
    .sort((a, b) => b.value - a.value || a.nick.localeCompare(b.nick)).slice(0, limit);
}

/** Os seus números na temporada: todos os seus campeonatos com a linha guardada, inclusive os regionais. */
export function myTotals(state: PlayerCareerState, season = state.seasonNumber): PackedStats | null {
  const results = season === state.seasonNumber
    ? (state.calendar ?? []).flatMap((entry) => (entry.result && entry.kind !== 'qualifier' ? [entry.result] : []))
    : state.history.find((log) => log.seasonNumber === season)?.tournaments ?? [];
  const lines = results.flatMap((result) => (result.me ? [result.me] : []));
  return lines.length ? lines.reduce(sumStats) : null;
}

export interface MyNumbers {
  basics: Array<[string, string]>;
  awp: Array<[string, string]>;
  /** Duelo de abertura por lado e clutch por tamanho: ganhos, perdidos e aproveitamento (null: nenhum). */
  opening: DuelRow[];
  clutches: DuelRow[];
}
export interface DuelRow { label: string; won: number; lost: number; share: number | null }
const duel = (label: string, won: number, lost: number): DuelRow => ({ label, won, lost, share: won + lost ? Math.round((won / (won + lost)) * 100) : null });

/** O que a aba Números mostra de você; null sem campeonato com a linha guardada. */
export function myNumbersOf(state: PlayerCareerState): MyNumbers | null {
  const s = myTotals(state);
  if (!s) return null;
  const rounds = statOf(s, 'rounds');
  return {
    basics: [
      ['Mapas', String(statOf(s, 'maps'))], ['K/D', two(per(statOf(s, 'kills'), Math.max(1, statOf(s, 'deaths'))))], ['Kills por round', two(per(statOf(s, 'kills'), rounds))],
      ['ADR', per(statOf(s, 'damage'), rounds).toFixed(1)], ['KAST', percent(per(statOf(s, 'kastRounds'), rounds))], ['Impacto', two(impactFrom(s))], ['Headshot', percent(per(statOf(s, 'headshots'), statOf(s, 'kills')))]
    ],
    awp: [['Kills de AWP por round', two(per(statOf(s, 'awpKills'), rounds))], ['Aberturas com AWP', String(statOf(s, 'awpOpenings'))], ['Noscopes', String(statOf(s, 'noscopes'))]],
    opening: [duel('CT', statOf(s, 'openKillsCt'), statOf(s, 'openDeathsCt')), duel('TR', statOf(s, 'openKillsT'), statOf(s, 'openDeathsT'))],
    clutches: ([1, 2, 3, 4, 5] as const).map((size) => duel(`1v${size}`, statOf(s, `won${size}`), statOf(s, `lost${size}`)))
  };
}
