// src/lib/game/playerCareer/races.ts
// As corridas do ano: quem entraria no próximo Major se os convites saíssem hoje, quanto falta para você e há quanto
// tempo o número 1 está no topo. Lê o ranking de times (ranking.ts) no relógio da carreira; nada aqui muda resultado.
import { cachedWorldResults, circuitClock } from './circuit';
import { sceneOrgById } from './data';
import type { PlayerCareerState } from './engine';
import { userRegion } from './live';
import { MAJOR_REGIONS, majorRegionOf, majorSlotsOf, regionTotal, upcomingMajor, type MajorRegion } from './majorSlots';
import { eventSwings, rankOrderAt, teamRanking, TIER_POINTS, vrsActive } from './ranking';
import { yearOfSeason } from './world';

export interface RaceRow { /** Posição na região. */ rank: number; /** Posição no ranking geral. */ world: number; orgId: string; name: string; points: number; mine: boolean; in: boolean; /** Pulou posições desde a linha de cima. */ gap: boolean }
export interface MajorRace {
  event: string;
  year: number;
  month: number;
  invites: number;
  /** A região da tabela (a sua; na lan house, a do seu país) e as vagas dela neste Major. */
  region: MajorRegion;
  slots: number;
  /** As vagas de cada região, por stage. */
  regions: Array<{ region: MajorRegion; stage1: number; stage2: number; stage3: number; total: number }>;
  /** Quem ocuparia hoje cada vaga da região, da melhor para a última. */
  seats: Array<{ rank: number; orgId: string; name: string; stage: 1 | 2 | 3; mine: boolean }>;
  /** Perto da linha de corte da região, o líder dela e você. */
  rows: RaceRow[];
  /** Você: dentro, `points` é a folga sobre o primeiro de fora da região; fora, é o que falta. `stage`: onde entraria hoje. null na lan house. */
  mine: { rank: number; world: number; in: boolean; points: number; stage: 1 | 2 | 3 | null } | null;
}
const AROUND = 3;

export function majorRace(state: PlayerCareerState): MajorRace | null {
  const clock = circuitClock(state);
  const event = upcomingMajor(state);
  if (!event) return null;
  const slots = majorSlotsOf(state, event);
  const region = majorRegionOf(userRegion(state));
  const all = teamRanking(state, clock);
  const ranking = all.flatMap((team, index) => (majorRegionOf(team.region) === region ? [{ ...team, world: index + 1 }] : []));
  const cut = regionTotal(slots, region);
  if (ranking.length <= cut) return null;
  const mineId = sceneOrgById.get(state.orgId)?.id ?? null;
  const at = mineId ? ranking.findIndex((team) => team.orgId === mineId) : -1;
  const stageAt = (index: number): 1 | 2 | 3 => (index < slots.stage3[region] ? 3 : index < slots.stage3[region] + slots.stage2[region] ? 2 : 1);
  const shown = ranking.map((_, index) => index).filter((index) => index === 0 || Math.abs(index + 0.5 - cut) < AROUND || index === at);
  return {
    event: event.name, year: yearOfSeason(event.season), month: event.month, invites: event.invites, region, slots: cut,
    regions: MAJOR_REGIONS.map((item) => ({ region: item, stage1: slots.stage1[item], stage2: slots.stage2[item], stage3: slots.stage3[item], total: regionTotal(slots, item) })),
    seats: ranking.slice(0, cut).map((team, index) => ({ rank: index + 1, orgId: team.orgId, name: team.name, stage: stageAt(index), mine: index === at })),
    rows: shown.map((index, position) => ({
      rank: index + 1, world: ranking[index].world, orgId: ranking[index].orgId, name: ranking[index].name, points: ranking[index].points, mine: index === at, in: index < cut, gap: position > 0 && shown[position - 1] !== index - 1
    })),
    mine: at < 0 ? null : {
      rank: at + 1, world: ranking[at].world, in: at < cut, points: at < cut ? ranking[at].points - ranking[cut].points : ranking[cut - 1].points - ranking[at].points + 1,
      stage: at >= cut ? null : stageAt(at)
    }
  };
}

/**
 * Quanto vale o que falta: o título mais barato que cobre a diferença, ou null quando nem um Major cobre. No ranking novo
 * (vrs.ts) o título não tem preço fixo: a conta é o que o último campeão de cada nível ganhou de verdade.
 */
export function titleThatCovers(points: number, state: PlayerCareerState | null = null): string | null {
  if (state && vrsActive(state, state.seasonNumber)) {
    const clock = circuitClock(state);
    for (const tier of ['C', 'B', 'A', 'S', 'Major'] as const) {
      const last = cachedWorldResults(state.seed).filter((result) => result.tier === tier && vrsActive(state, result.season) && result.season * 12 + result.month <= clock.season * 12 + clock.month && result.season * 12 + result.month > (clock.season - 1) * 12 + clock.month)
        .sort((a, b) => b.season - a.season || b.month - a.month)[0];
      const won = last && eventSwings(state, last).find((line) => line.place === 1)?.points;
      if (won && won >= points) return `O último campeão de ${tier === 'Major' ? 'Major' : `Tier ${tier}`} ganhou ${won.toLocaleString('pt-BR')} pontos.`;
    }
    return null;
  }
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
