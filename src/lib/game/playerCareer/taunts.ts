// src/lib/game/playerCareer/taunts.ts
// Provocar no meio da partida, depois de 3 kills ou mais, ace ou clutch. Não para o jogo. Três saídas: só moral e torcida,
// o adversário sente, ou ele acorda. Eles também provocam. O efeito são alguns rounds um pouco mais leves ou pesados.
import { createSeededRng } from '../simulation';
import type { RoundDetail, TeamSide } from '../types';
import { tauntWeight, type TauntResult } from './dayEvents';
import type { PlayerCareerState } from './engine';

export const MAX_TAUNTS = 2;
/** Quanto a chance do round anda, e por quantos rounds. */
export const TAUNT_LIFT = 0.025;
export const TAUNT_ROUNDS = 4;
/** Chance de eles provocarem depois de uma jogada grande deles (uma vez por mapa). */
export const THEIR_TAUNT = 0.35;

export interface Feat { kind: '3k' | '4k' | 'ace' | 'clutch'; playerId: string; name: string; side: TeamSide }
/** A jogada grande do round, de quem ganhou ele: 3 kills ou mais, ou o último vivo que virou contra 2 ou mais. */
export function featOf(detail: RoundDetail, only?: string): Feat | null {
  const count = new Map<string, { name: string; side: TeamSide; kills: number }>();
  for (const kill of detail.kills) {
    const entry = count.get(kill.killerId) ?? { name: kill.killerName, side: kill.killerSide, kills: 0 };
    count.set(kill.killerId, { ...entry, kills: entry.kills + 1 });
  }
  const down = { a: 0, b: 0 };
  let last: { side: TeamSide; at: number; enemies: number } | null = null;
  detail.kills.forEach((kill, index) => {
    const side: TeamSide = kill.killerSide === 'a' ? 'b' : 'a';
    down[side] += 1;
    if (down[side] === 4 && !last) last = { side, at: index, enemies: 5 - down[kill.killerSide] };
  });
  const alone = last as { side: TeamSide; at: number; enemies: number } | null;
  if (alone && alone.side === detail.winner && alone.enemies >= 2) {
    const after = detail.kills.slice(alone.at + 1).find((kill) => kill.killerSide === alone.side);
    if (after && (!only || after.killerId === only)) return { kind: 'clutch', playerId: after.killerId, name: after.killerName, side: alone.side };
  }
  const best = [...count].filter(([id, entry]) => entry.kills >= 3 && (!only || id === only)).sort((a, b) => b[1].kills - a[1].kills)[0];
  return best ? { kind: best[1].kills >= 5 ? 'ace' : best[1].kills === 4 ? '4k' : '3k', playerId: best[0], name: best[1].name, side: best[1].side } : null;
}

export interface TauntOutcome { result: TauntResult; /** Quanto a chance dos seus próximos rounds muda. */ lift: number; rival: string | null; friend: string | null }
/** A sua provocação: metade das vezes fica na moral; no resto, eles sentem ou acordam. */
export function tauntNow(state: PlayerCareerState, orgId: string, seed: string): TauntOutcome {
  const { weight, rival, friend } = tauntWeight(state, orgId);
  const roll = createSeededRng(`${seed}:provoca`)();
  const result: TauntResult = roll < 0.5 ? 'crowd' : roll < 0.75 ? 'hurt' : 'woke';
  return { result, lift: result === 'crowd' ? 0 : (result === 'hurt' ? 1 : -1) * TAUNT_LIFT * weight, rival, friend };
}

/** Eles provocam você (só depois de uma jogada grande deles). null: ficaram na deles. */
export function theirTaunt(state: PlayerCareerState, orgId: string, seed: string): TauntOutcome | null {
  const rng = createSeededRng(`${seed}:provocam`);
  const { weight, rival, friend } = tauntWeight(state, orgId);
  if (rng() >= THEIR_TAUNT * weight) return null;
  const roll = rng();
  // Aqui "hurt" é o seu time sentindo e "woke" é ele acordando.
  const result: TauntResult = roll < 0.5 ? 'crowd' : roll < 0.75 ? 'hurt' : 'woke';
  return { result, lift: result === 'crowd' ? 0 : (result === 'hurt' ? -1 : 1) * TAUNT_LIFT * weight, rival, friend };
}
