// src/lib/game/playerCareer/rise.ts
// O Tier A que sobe com você: num time que não é da elite do catálogo, o núcleo que passa a temporada ao seu lado melhora
// a cada ano em que você joga bem. Cada parceiro tem a conta dele, então segurar o núcleo vale mais que trocar todo ano,
// e quem chega pega só parte do que o núcleo já fez. Tem teto: o time chega perto dos grandes, nunca vira melhor que eles de graça.
import type { PlayerCareerState } from './engine';
import { baseLevelOf } from './tiers';

/** O que o núcleo do seu time já evoluiu com você, por nick em minúsculas. Trocou de time, começa de novo. */
export interface SquadRise { orgId: string; points: Record<string, number> }

/** Pontos por ano (`star` e `good` são o seu rating na temporada), o máximo de cada um, o overall em que para e a parte da média
 *  do núcleo com que o reforço já chega: time em alta atrai gente melhor. */
export const RISE = { star: 1.25, good: 1.1, fast: 4, slow: 2, max: 12, cap: 90, join: 0.5 };

const canRise = (orgId: string): boolean => { const level = baseLevelOf(orgId); return level >= 1 && level < 5; };

/** O overall do parceiro com o que ele evoluiu ao seu lado. */
export function risen(state: PlayerCareerState, nick: string, overall: number): number {
  const points = state.rise?.orgId === state.orgId ? state.rise.points[nick.toLowerCase()] ?? 0 : 0;
  return points ? Math.max(overall, Math.min(RISE.cap, overall + points)) : overall;
}

/** A virada do ano: quem terminou a temporada com você ganha a parte dele, e quem saiu deixa a conta. */
export function nextRise(state: PlayerCareerState, mates: string[], rating: number): SquadRise | undefined {
  const nicks = mates.filter(Boolean);
  if (!canRise(state.orgId) || !nicks.length) return undefined;
  const before = state.rise?.orgId === state.orgId ? state.rise.points : {};
  const gain = rating >= RISE.star ? RISE.fast : rating >= RISE.good ? RISE.slow : 0;
  const kept = nicks.map((nick) => before[nick.toLowerCase()]).filter((points) => points !== undefined);
  const join = kept.length ? Math.floor((kept.reduce((sum, points) => sum + points, 0) / kept.length) * RISE.join) : 0;
  return { orgId: state.orgId, points: Object.fromEntries(nicks.map((nick) => nick.toLowerCase()).map((nick) => [nick, Math.min(RISE.max, (before[nick] ?? join) + gain)])) };
}

/** Quem evoluiu neste ano, com o nick como está no save (minúsculas). */
export const risenBy = (state: PlayerCareerState, rise: SquadRise | undefined): string[] =>
  Object.keys(rise?.points ?? {}).filter((nick) => rise!.points[nick] > ((state.rise?.orgId === state.orgId ? state.rise.points[nick] : 0) ?? 0));
