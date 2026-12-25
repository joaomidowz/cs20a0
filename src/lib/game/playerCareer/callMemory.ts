// src/lib/game/playerCareer/callMemory.ts
// O que a carreira guarda das suas escolhas: quantas você quer decidir na mão, o seu estilo, as situações que já caíram
// (para não repetir) e as jogadas que cada rival já viu. Vai no save, num campo opcional: save antigo abre sem ele.
import type { CallStory } from './callStory';
import type { ClutchProfile } from './decisions';
import type { PlayerCareerState } from './engine';
import { isGenerated, REST } from './midround/generator';

/** Todas, só a decisiva do mapa ou nenhuma. As outras saem sozinhas, no seu estilo. */
export type CallMode = 'all' | 'decisive' | 'none';
export const CALL_MODES: Array<{ value: CallMode; label: string }> = [
  { value: 'all', label: 'Todas' }, { value: 'decisive', label: 'Só a decisiva' }, { value: 'none', label: 'Nenhuma' }
];

export interface CallMemory {
  mode?: CallMode;
  style?: ClutchProfile;
  /** Da mais antiga para a mais nova. */
  used?: string[];
  /** rival|mapa|jogada, da mais antiga para a mais nova. */
  habits?: string[];
  /** O round seu que rende assunto fora do jogo (callStory.ts). */
  story?: CallStory;
}

/** Quantas jogadas suas os rivais lembram, somando todos. */
const HABITS_KEPT = 90;

export const callModeOf = (state: Pick<PlayerCareerState, 'calls'>): CallMode => state.calls?.mode ?? 'all';
export const callStyleOf = (state: Pick<PlayerCareerState, 'calls'>): ClutchProfile => state.calls?.style ?? 'solid';

/** Esta escolha para na tela? */
export const stopsForYou = (mode: CallMode, moment: { deciding: boolean }): boolean => mode === 'all' || (mode === 'decisive' && moment.deciding);

const trimUsed = (used: string[]): string[] => {
  const fresh = new Set(used.filter(isGenerated).slice(-REST.same));
  const last = new Map(used.map((id, index) => [id, index]));
  return used.filter((id, index) => last.get(id) === index && (!isGenerated(id) || fresh.has(id)));
};

/** Guarda uma escolha feita (ou pulada, sem `habit`). */
export function rememberCall(memory: CallMemory | undefined, call: { situationId: string; habit?: string | null; style?: ClutchProfile }): CallMemory {
  return {
    ...memory,
    used: trimUsed([...(memory?.used ?? []), call.situationId]),
    ...(call.habit ? { habits: [...(memory?.habits ?? []), call.habit].slice(-HABITS_KEPT) } : {}),
    ...(call.style ? { style: call.style } : {})
  };
}

/** A lista que antes ficava só no navegador entra no save uma vez. */
export const adoptUsed = (state: PlayerCareerState, legacy: readonly string[]): PlayerCareerState =>
  state.calls?.used || !legacy.length ? state : { ...state, calls: { ...state.calls, used: trimUsed([...legacy]) } };
