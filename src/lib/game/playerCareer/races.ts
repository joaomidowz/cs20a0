// src/lib/game/playerCareer/races.ts
// As corridas do ano: quem entraria no próximo Major se os convites saíssem hoje, quanto falta para você e há quanto
// tempo o número 1 está no topo. Lê o ranking de times (ranking.ts) no relógio da carreira; nada aqui muda resultado.
import { circuitClock, worldEventsOf, type CircuitClock, type WorldEvent } from './circuit';
import { sceneOrgById } from './data';
import type { PlayerCareerState } from './engine';
import { rankOrderAt, teamRanking, TIER_POINTS } from './ranking';
import { yearOfSeason } from './world';

export interface RaceRow { rank: number; orgId: string; name: string; points: number; mine: boolean; in: boolean; /** Pulou posições desde a linha de cima. */ gap: boolean }
export interface MajorRace {
  event: string;
  year: number;
  month: number;
  invites: number;
  qualifierSlots: number;
  /** Perto da linha de corte, o líder e você. */
  rows: RaceRow[];
  /** Você: dentro, `points` é a folga sobre o primeiro de fora; fora, é o que falta. null na lan house. */
  mine: { rank: number; in: boolean; points: number } | null;
}
const AROUND = 3;

const nextMajorOf = (state: PlayerCareerState, clock: CircuitClock): WorldEvent | null =>
  worldEventsOf(state, clock.season).find((event) => event.format === 'major' && event.month > clock.month) ?? worldEventsOf(state, clock.season + 1).find((event) => event.format === 'major') ?? null;

export function majorRace(state: PlayerCareerState): MajorRace | null {
  const clock = circuitClock(state);
  const event = nextMajorOf(state, clock);
  if (!event) return null;
  const ranking = teamRanking(state, clock);
  const cut = event.invites;
  if (ranking.length <= cut) return null;
  const mineId = sceneOrgById.get(state.orgId)?.id ?? null;
  const at = mineId ? ranking.findIndex((team) => team.orgId === mineId) : -1;
  const shown = ranking.map((_, index) => index).filter((index) => index === 0 || Math.abs(index + 0.5 - cut) < AROUND || index === at);
  return {
    event: event.name, year: yearOfSeason(event.season), month: event.month, invites: cut, qualifierSlots: event.qualifierSlots,
    rows: shown.map((index, position) => ({
      rank: index + 1, orgId: ranking[index].orgId, name: ranking[index].name, points: ranking[index].points, mine: index === at, in: index < cut, gap: position > 0 && shown[position - 1] !== index - 1
    })),
    mine: at < 0 ? null : { rank: at + 1, in: at < cut, points: at < cut ? ranking[at].points - ranking[cut].points : ranking[cut - 1].points - ranking[at].points + 1 }
  };
}

/** Quanto vale o que falta: o título mais barato que cobre a diferença, ou null quando nem um Major cobre. */
export function titleThatCovers(points: number): string | null {
  const found = ([['C', 'Tier C'], ['B', 'Tier B'], ['A', 'Tier A'], ['S', 'Tier S'], ['Major', 'Major']] as const).find(([tier]) => TIER_POINTS[tier] >= points);
  return found ? `Um título de ${found[1]} vale ${TIER_POINTS[found[0]].toLocaleString('pt-BR')} pontos.` : null;
}

export interface TopStreak { orgId: string; name: string; months: number; /** A conta começou com ele já no topo: pode ser mais. */ atLeast: boolean; lead: number; second: string }
/** O número 1 de hoje e há quantos meses ele está lá. Os anos que o cache já largou vêm do diário (worldLog.ts). */
export function topStreak(state: PlayerCareerState): TopStreak | null {
  const clock = circuitClock(state);
  const [first, second] = teamRanking(state, clock);
  if (!first || !second) return null;
  let months = 0;
  let atLeast = true;
  const start = state.circuitFrom ?? 1;
  for (let season = clock.season; season >= start && atLeast; season -= 1) {
    const kept = state.worldLog?.find((year) => year.season === season)?.tops;
    for (let month = season === clock.season ? clock.month : 12; month >= 1; month -= 1) {
      if ((kept?.[month - 1] ?? rankOrderAt(state, { season, month })[0]) !== first.orgId) { atLeast = false; break; }
      months += 1;
    }
  }
  return { orgId: first.orgId, name: first.name, months, atLeast, lead: first.points - second.points, second: second.name };
}
