// src/lib/game/playerCareer/tripChoice.ts
// As suas escolhas de viagem: quando ir para um campeonato longe e o que fazer entre dois campeonatos seguidos. Fica fora
// de travel.ts porque mexe na agenda, e a força do dia (dayEvents.ts) só precisa da conta de fuso.
import { applyEffects, blocksLeft, spendBlocks, type AgendaChip } from './agenda';
import { sceneOrgById } from './data';
import type { CalendarEntry, PlayerCareerState } from './engine';
import { lifeOf, livesAbroad } from './life';
import { careerPool } from './mapRotation';
import { assignedTactic, trainTactic } from './playbook';
import { entryKind } from './qualifiers';
import { trainingWindowOf } from './squad';
import { baseOf, before, journeyOf, TRAVEL, tripFor, tripKey, venueOf, type City, type Journey, type Trip, type TripLink, type TripWhen } from './travel';

export const WHEN: Record<TripWhen, { text: string; hint: string }> = {
  cedo: { text: 'Ir uma semana antes', hint: 'O corpo chega ajustado, ou quase. Gasta 1 bloco' },
  normal: { text: 'Ir na data normal', hint: 'Três dias para se acostumar. Não gasta nada' },
  casa: { text: 'Treinar em casa até o fim', hint: 'Uma jogada melhora, mas você chega sentindo o fuso' }
};
export const LINKS: Record<TripLink, { text: string; hint: string }> = {
  casa: { text: 'Voltar para casa', hint: 'Mata a saudade. Cansaço +4' },
  direto: { text: 'Ir direto', hint: 'O corpo já sai de lá. A saudade aumenta um pouco' },
  livre: { text: 'Dois dias livres na cidade', hint: 'Moral +4 e segue direto. Gasta 1 bloco' }
};
const upNext = (state: PlayerCareerState) => (state.calendar ?? []).find((entry) => entry.status === 'UPCOMING' && entryKind(entry) === 'event');
const free = (state: PlayerCareerState) => state.status === 'ACTIVE' && state.orgId !== 'lan-house' && Boolean(trainingWindowOf(state)) && (state.benchedEvents ?? 0) === 0;
const DEEP = ['Semis', 'Vice', 'Campeão'];
/** Foi longe num campeonato e o próximo já é logo depois: dá para emendar. */
export function linkReady(state: PlayerCareerState): { last: CalendarEntry; next: CalendarEntry; from: City; to: City } | null {
  const next = upNext(state);
  if (!free(state) || !next || tripFor(state, next).link || tripFor(state, next).when) return null;
  const last = before(state, next);
  const [from, to] = [venueOf(last), venueOf(next)];
  if (!last?.result || !from || !to || from === to || last.result.benched || last.result.skipped || !DEEP.includes(last.result.placement)) return null;
  if ((next.month ?? 0) - (last.month ?? 0) > 1 || from.name === baseOf(state.orgId).name) return null;
  return { last, next, from, to };
}
export function whenReady(state: PlayerCareerState): (Journey & { next: CalendarEntry }) | null {
  const next = upNext(state);
  const trip = journeyOf(state, next);
  return free(state) && next && trip && Math.abs(trip.zones) >= TRAVEL.choose && !tripFor(state, next).when ? { ...trip, next } : null;
}
export interface TripResult { state: PlayerCareerState; line: string; chips: AgendaChip[] }
const refused = (state: PlayerCareerState): TripResult => ({ state, line: 'Agora não dá.', chips: [] });
const save = (state: PlayerCareerState, entry: CalendarEntry, patch: Trip): PlayerCareerState => {
  const key = tripKey(state.seasonNumber, entry.name);
  return { ...state, trips: { ...state.trips, [key]: { ...state.trips?.[key], ...patch } } };
};

export function chooseWhen(state: PlayerCareerState, when: TripWhen): TripResult {
  const ready = whenReady(state);
  if (!ready || (when === 'cedo' && blocksLeft(state) < TRAVEL.cost.cedo)) return refused(state);
  const place = ready.to.name;
  if (when === 'cedo') return { state: save(spendBlocks(state, trainingWindowOf(state)!, 'viagem-cedo', TRAVEL.cost.cedo), ready.next, { when }), line: `Passagem marcada: uma semana a mais em ${place}.`, chips: [] };
  if (when === 'normal') return { state: save(state, ready.next, { when }), line: `Vocês chegam em ${place} três dias antes.`, chips: [] };
  const tactic = careerPool(state).maps.map((map) => assignedTactic(state, map)).find((one) => one && (state.playbook?.tactics[one.id]?.p ?? 0) < 5) ?? null;
  return { state: save(tactic ? trainTactic(state, tactic.id) : state, ready.next, { when }), line: tactic ? `Treino até o fim: ${tactic.name['pt-BR']} melhorou. O voo é na véspera.` : 'Treino até o fim. O voo é na véspera.', chips: [] };
}

export function chooseLink(state: PlayerCareerState, link: TripLink): TripResult {
  const ready = linkReady(state);
  if (!ready || (link === 'livre' && blocksLeft(state) < TRAVEL.cost.livre)) return refused(state);
  const chips: AgendaChip[] = [];
  const homesick = (by: number, now: PlayerCareerState): PlayerCareerState => {
    if (!livesAbroad(now, sceneOrgById.get(now.orgId)?.region)) return now;
    const life = lifeOf(now);
    const value = Math.max(0, Math.min(100, life.homesick + by));
    if (value !== life.homesick) chips.push({ label: 'Saudade', value: value - life.homesick, kind: 'fatigue' });
    return { ...now, life: { ...life, homesick: value, ...(by < 0 ? { weeksSinceVisit: 0 } : {}) } };
  };
  const plan = TRAVEL.link;
  if (link === 'casa') return { state: save(homesick(plan.casa.homesick, applyEffects(state, { fatigue: plan.casa.fatigue }, chips)), ready.next, { link }), line: 'Uns dias em casa antes do próximo voo.', chips };
  if (link === 'direto') return { state: save(homesick(plan.direto.homesick, state), ready.next, { link }), line: `De ${ready.from.name} direto para ${ready.to.name}.`, chips };
  return { state: save(applyEffects(spendBlocks(state, trainingWindowOf(state)!, 'viagem-livre', TRAVEL.cost.livre), { morale: plan.livre.morale }, chips), ready.next, { link }), line: `Dois dias sem mouse em ${ready.from.name}.`, chips };
}
