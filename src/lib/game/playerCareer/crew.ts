// src/lib/game/playerCareer/crew.ts
// Na lan house e no Tier C o time cresce com o seu treino: cada semana de treino que conta também melhora os quatro
// parceiros, e a relação decide quanto disso entra em quadra. Quem não treina fica com o time de sempre. Do Tier B para
// cima ninguém ganha nada aqui (lá o núcleo melhora pela sua temporada, rise.ts).
import type { PlayerCareerState } from './engine';
import { homeLevelOf } from './tiers';

/** O que os parceiros já evoluíram treinando com você neste time. Trocou de time, começa de novo. */
export interface CrewTraining { orgId: string; points: number }

/** Por nível do time: pontos de overall por semana de treino e o máximo. */
export const CREW: Record<number, { step: number; max: number }> = { 5: { step: 3, max: 14 }, 4: { step: 1, max: 5 } };
/** Quanto do que o time evoluiu continua no ano seguinte. */
export const CREW_KEEP = 0.5;

type CrewFields = Pick<PlayerCareerState, 'crew' | 'orgId'>;
const pointsOf = (state: CrewFields): number => (state.crew?.orgId === state.orgId ? state.crew.points : 0);

/** Overall a mais do parceiro em quadra: relação 60 ou melhor leva tudo; abaixo disso, a parte dela (no mínimo metade). */
export const crewBump = (state: CrewFields, relationship: number): number =>
  Math.round(pointsOf(state) * Math.max(0.5, Math.min(1, relationship / 60)));

/** Uma semana de treino que contou: o time treina junto. */
export function crewTrained(state: PlayerCareerState): Pick<PlayerCareerState, 'crew'> {
  const rule = CREW[homeLevelOf(state, state.orgId)];
  if (!rule) return {};
  const points = pointsOf(state);
  return { crew: { orgId: state.orgId, points: Math.max(points, Math.min(rule.max, points + rule.step)) } };
}

/** A virada do ano: sem o ritmo do treino, parte do que o time ganhou se perde. */
export const crewNextYear = (state: CrewFields): Pick<PlayerCareerState, 'crew'> =>
  pointsOf(state) ? { crew: { orgId: state.orgId, points: pointsOf(state) * CREW_KEEP } } : {};

/** O aviso da semana: quanto cada parceiro subiu treinando com você. */
export function crewNote(before: CrewFields, after: CrewFields): string | null {
  const gain = crewBump(after, 60) - crewBump(before, 60);
  return gain > 0 ? `Os parceiros treinaram junto: +${gain} de overall para cada um.` : null;
}
