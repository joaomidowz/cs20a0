// src/lib/game/playerCareer/midround/pause.ts
// A pausa é do coach: cada um aguenta um número de rounds perdidos em sequência antes de pedir. Uns param no primeiro,
// a maioria espera 2 ou 3, outros deixam jogar 5 ou 6. Time em má fase pausa antes, em boa fase espera mais, e o mesmo
// coach não repete a conta em todo half.
import { createSeededRng } from '../../simulation';
import { PAUSE_HABIT, PAUSE_SHIFT } from '../tuning';

export type TeamMood = -1 | 0 | 1;
const LONGEST = PAUSE_HABIT[PAUSE_HABIT.length - 1].after;
const within = (value: number) => Math.max(1, Math.min(LONGEST, value));

/** O costume do coach nesta carreira: é o mesmo em qualquer time e em qualquer ano (outra carreira, outro costume). */
export function pauseHabitOf(careerSeed: string, coach: { id: string; discipline: number; aggression: number } | null): number {
  if (!coach) return 3;
  // Coach agressivo deixa jogar; o disciplinado para antes.
  const lean = Math.max(-0.15, Math.min(0.15, (coach.aggression - coach.discipline) / 100));
  const draw = Math.max(0, Math.min(0.999, createSeededRng(`${careerSeed}:pausa:${coach.id.replace(/^coach:([^:]+:)?/, '')}`)() + lean));
  let left = draw * PAUSE_HABIT.reduce((sum, item) => sum + item.weight, 0);
  for (const { after, weight } of PAUSE_HABIT) { if (left < weight) return after; left -= weight; }
  return LONGEST;
}

/** O costume com a fase do time no campeonato. */
export const pauseAfterFor = (habit: number, mood: TeamMood): number => within(habit + mood);

/** A conta deste half: quase sempre a de costume, às vezes um round antes ou depois. */
export function pauseThisHalf(after: number, roll: number): number {
  return within(after + (roll < PAUSE_SHIFT ? -1 : roll >= 1 - PAUSE_SHIFT ? 1 : 0));
}
