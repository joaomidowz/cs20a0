// src/lib/game/playerCareer/majorSlots.ts
// As vagas do Major como a Valve faz desde 2026: não existe qualificatória, os 32 times saem do ranking (VRS), com o
// corte por região. O Stage 1 tem sempre 6 da Europa, 6 das Américas e 4 da Ásia (com Oceania). O Stage 2 e o Stage 3
// têm 8 cada, e a região ganha as vagas que os times dela conquistaram no Major anterior: quem chegou aos playoffs vale
// vaga no Stage 3; quem caiu no Stage 3, vaga no Stage 2.
import { circuitClock, worldEventsOf, worldResultsUntil, type WorldEvent } from './circuit';
import type { Region } from './calendar';
import { sceneOrgById } from './data';
import type { PlayerCareerState } from './engine';

export type MajorRegion = 'eu' | 'am' | 'asia';
/** Também a ordem do desempate. */
export const MAJOR_REGIONS: readonly MajorRegion[] = ['eu', 'am', 'asia'];
export const MAJOR_REGION_LABEL: Record<MajorRegion, string> = { eu: 'Europa', am: 'Américas', asia: 'Ásia' };
export const majorRegionOf = (region: Region | undefined): MajorRegion => (region === 'sa' || region === 'na' ? 'am' : region === 'asia' || region === 'oce' ? 'asia' : 'eu');
const regionOfOrg = (orgId: string): MajorRegion => majorRegionOf(sceneOrgById.get(orgId)?.region);

export interface MajorSlots { stage3: Record<MajorRegion, number>; stage2: Record<MajorRegion, number>; stage1: Record<MajorRegion, number> }
const STAGE1: Record<MajorRegion, number> = { eu: 6, am: 6, asia: 4 };
/** A distribuição real do IEM Cologne 2026: o primeiro Major da carreira e quando falta o resultado do anterior. */
const COLOGNE_2026: MajorSlots = { stage3: { eu: 6, am: 1, asia: 1 }, stage2: { eu: 5, am: 3, asia: 0 }, stage1: STAGE1 };

const majorsOfSeason = (state: PlayerCareerState, season: number) => worldEventsOf(state, season).filter((event) => event.format === 'major');

/** As vagas por região deste Major, pelo resultado do anterior nesta carreira. */
export function majorSlotsOf(state: PlayerCareerState, event: WorldEvent): MajorSlots {
  const previous = majorsOfSeason(state, event.season).filter((other) => other.month < event.month).at(-1) ?? (event.season > 1 ? majorsOfSeason(state, event.season - 1).at(-1) : undefined);
  const result = previous ? worldResultsUntil(state, previous.season, previous.month).find((entry) => entry.key === previous.key) : undefined;
  const count = (low: number, high: number) => {
    const slots: Record<MajorRegion, number> = { eu: 0, am: 0, asia: 0 };
    for (const { orgId, place } of result?.placements ?? []) if (place >= low && place <= high) slots[regionOfOrg(orgId)] += 1;
    return slots;
  };
  const [stage3, stage2] = [count(1, 8), count(9, 16)];
  const sum = (slots: Record<MajorRegion, number>) => slots.eu + slots.am + slots.asia;
  // Save antigo guarda só parte das colocações: sem os 16 do Stage 3, vale a distribuição de Cologne.
  return sum(stage3) === 8 && sum(stage2) === 8 ? { stage3, stage2, stage1: STAGE1 } : COLOGNE_2026;
}

export const regionTotal = (slots: MajorSlots, region: MajorRegion): number => slots.stage3[region] + slots.stage2[region] + slots.stage1[region];

/** Os 32 do Major a partir do ranking (`order`): primeiro os 8 do Stage 3, depois os 8 do Stage 2 e os 16 do Stage 1,
 *  cada grupo na ordem do ranking geral. Região sem time que chegue passa a vaga ao próximo do geral. */
export function majorInvited(order: readonly string[], slots: MajorSlots): string[] {
  const taken = new Set<string>();
  const queues: Record<MajorRegion, string[]> = { eu: [], am: [], asia: [] };
  for (const orgId of order) queues[regionOfOrg(orgId)].push(orgId);
  const rank = new Map(order.map((orgId, index) => [orgId, index]));
  return (['stage3', 'stage2', 'stage1'] as const).flatMap((stage) => {
    const group = MAJOR_REGIONS.flatMap((region) => queues[region].splice(0, slots[stage][region]));
    for (const orgId of group) taken.add(orgId);
    const size = stage === 'stage1' ? 16 : 8;
    for (const orgId of order) {
      if (group.length >= size) break;
      if (taken.has(orgId)) continue;
      group.push(orgId);
      taken.add(orgId);
      queues[regionOfOrg(orgId)] = queues[regionOfOrg(orgId)].filter((other) => other !== orgId);
    }
    return group.sort((a, b) => rank.get(a)! - rank.get(b)!);
  });
}

/** Quantos times logo abaixo do corte da região ainda correm atrás da vaga. */
export const CHASE_DEPTH: Record<MajorRegion, number> = { eu: 8, am: 6, asia: 4 };
/** A corrida vale nos 5 meses antes do Major. */
export const CHASE_MONTHS = 5;

/** O próximo Major a partir de um mês (o que ainda vem, neste ano ou no seguinte). */
export const nextMajorAfter = (state: PlayerCareerState, season: number, month: number): WorldEvent | null =>
  majorsOfSeason(state, season).find((event) => event.month > month) ?? majorsOfSeason(state, season + 1)[0] ?? null;

/** Quem está logo abaixo do corte da região para o próximo Major: são os times que não pulam campeonato e jogam mais. */
export function majorChasers(state: PlayerCareerState, event: WorldEvent, order: readonly string[]): Set<string> {
  const major = event.format === 'major' ? null : nextMajorAfter(state, event.season, event.month);
  if (!major || (major.season - event.season) * 12 + major.month - event.month > CHASE_MONTHS) return new Set();
  return new Set(chasersOf(order, majorSlotsOf(state, major)));
}
function chasersOf(order: readonly string[], slots: MajorSlots): string[] {
  const seen: Record<MajorRegion, number> = { eu: 0, am: 0, asia: 0 };
  return order.filter((orgId) => {
    const region = regionOfOrg(orgId);
    const place = (seen[region] += 1);
    return place > regionTotal(slots, region) && place <= regionTotal(slots, region) + CHASE_DEPTH[region];
  });
}

/** Onde um time está na corrida: posição na região, vagas dela e se está dentro. null fora da cena. */
export function regionStanding(state: PlayerCareerState, major: WorldEvent, order: readonly string[], orgId: string): { region: MajorRegion; place: number; slots: number; in: boolean } | null {
  if (!sceneOrgById.get(orgId) || !order.includes(orgId)) return null;
  const region = regionOfOrg(orgId);
  const place = order.filter((other) => regionOfOrg(other) === region).indexOf(orgId) + 1;
  const slots = regionTotal(majorSlotsOf(state, major), region);
  return { region, place, slots, in: place <= slots };
}

/** O próximo Major da carreira, contado do relógio de agora. */
export const upcomingMajor = (state: PlayerCareerState): WorldEvent | null => {
  const clock = circuitClock(state);
  return nextMajorAfter(state, clock.season, clock.month);
};
