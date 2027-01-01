// src/lib/game/playerCareer/zebra.ts
// A zebra: o time bom que não é dos gigantes e, num campeonato, joga acima do nível dele. Quem sorteia é a seed do
// campeonato, então reabrir a carreira dá sempre a mesma zebra. Vale para qualquer time da faixa, o seu também, e nos
// dois lados do jogo: o mundo (circuit.ts) e os seus campeonatos (live.ts). Os números ficam em tuning.ts (ZEBRA).
import { createSeededRng } from '../simulation';
import type { Player } from '../types';
import type { PlayerCareerState } from './engine';
import { ZEBRA } from './tuning';

/** A zebra já vale nesta temporada da carreira? Save antigo entra na seguinte: o que você já viu não muda. */
export const zebraActive = (state: Pick<PlayerCareerState, 'zebraFrom'>, season: number): boolean => state.zebraFrom !== undefined && season >= state.zebraFrom;

/** Quanto da chance o time tem pela média do elenco: inteira de 85 a 88, caindo até sumir fora dali. */
export function zebraWeight(average: number): number {
  if (average <= ZEBRA.low || average >= ZEBRA.high) return 0;
  if (average < ZEBRA.from) return (average - ZEBRA.low) / (ZEBRA.from - ZEBRA.low);
  return average <= ZEBRA.to ? 1 : (ZEBRA.high - average) / (ZEBRA.high - ZEBRA.to);
}

/** A força a mais do time neste campeonato: 0 quase sempre, `ZEBRA.power` quando ele chega iluminado. */
export function zebraPower(eventSeed: string, orgId: string, roster: ReadonlyArray<Pick<Player, 'overall'>>, tier: string | undefined): number {
  const chance = ZEBRA.chance[tier as keyof typeof ZEBRA.chance] ?? 0;
  if (!chance || !roster.length) return 0;
  const average = roster.reduce((sum, player) => sum + (player.overall ?? 60), 0) / roster.length;
  return createSeededRng(`${eventSeed}:zebra:${orgId}`)() < chance * zebraWeight(average) ? ZEBRA.power : 0;
}
