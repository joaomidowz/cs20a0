// src/lib/game/playerCareer/giants.ts
// Vitória de azarão: quem derruba um gigante ganha fã e moral quando o campeonato fecha. O embalo dela vale só na série
// seguinte (push.ts), dentro do mesmo teto de sempre.
import { orgOf, type PlayerCareerState, type TournamentResult } from './engine';
import { FAME_UNIT } from './rivals';

export const GIANT_KILL = { fans: 3, morale: 4, max: 8 };

export function settleGiants(state: PlayerCareerState, result: TournamentResult): { state: PlayerCareerState; note: string | null } {
  const beaten = [...new Set((result.opponents ?? []).filter((game) => game.won && game.giant).map((game) => game.team))];
  if (!beaten.length) return { state, note: null };
  const morale = Math.min(GIANT_KILL.max, beaten.length * GIANT_KILL.morale);
  const fans = beaten.length * GIANT_KILL.fans * (FAME_UNIT[orgOf(state.orgId, state).level] ?? 100);
  const names = beaten.length > 1 ? `${beaten.slice(0, -1).join(', ')} e ${beaten.at(-1)}` : beaten[0];
  return {
    state: { ...state, morale: Math.min(100, (state.morale ?? 60) + morale), fame: (state.fame ?? 0) + fans },
    note: `Azarão que derrubou ${names}: moral +${morale}, fãs +${fans.toLocaleString('pt-BR')}.`
  };
}
