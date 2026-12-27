// src/lib/game/playerCareer/fanDay.ts
// A torcida no dia do jogo: a fila de autógrafos e a mesa de análise. A mesa só mostra dado do jogo, sem nome de gente
// real, sem fala e sem cotação.
import { hostCountry } from './crowd';
import { mapProfile } from './careerMaps';
import type { DayLog } from './dayEvents';
import { orgOf, type PlayerCareerState, type TournamentResult } from './engine';
import { careerMonth, careerPool } from './mapRotation';
import { FAME_UNIT } from './rivals';
import type { MapId } from '../types';

type Text = readonly [pt: string, en: string, es: string];
export const unitOf = (state: PlayerCareerState): number => FAME_UNIT[orgOf(state.orgId, state).level] ?? 100;

// ── Fila de autógrafos ──────────────────────────────────────────────────────────────────────────────────────────
export type SignPick = 'todos' | 'horario' | 'elenco';
export const SIGN_FANS = 2000;
export const SIGN: Record<SignPick, { text: Text; fame: number; fatigue: number; bond: number }> = {
  todos: { text: ['Atender todo mundo', 'Sign for everyone', 'Atender a todos'], fame: 2, fatigue: 5, bond: 0 },
  horario: { text: ['Só o horário marcado', 'Only the scheduled time', 'Solo el horario fijado'], fame: 0.8, fatigue: 0, bond: 0 },
  elenco: { text: ['Chamar o elenco junto', 'Bring the team along', 'Llamar a todo el equipo'], fame: 0.5, fatigue: 1, bond: 1 }
};
export const SIGN_PICKS = Object.keys(SIGN) as SignPick[];
/** Uma sessão por campeonato grande, nas quartas; se lá já tem dia de mídia, passa para a semi. */
export const queueAt = (state: PlayerCareerState, eventIndex: number, phase: string, busy = false): boolean => {
  const entry = state.calendar?.[eventIndex];
  const had = state.liveEvent?.eventIndex === eventIndex && Object.values(state.liveEvent.days ?? {}).some((log) => log.queue);
  return (phase === 'quarterfinal' || (phase === 'semifinal' && !had)) && !busy && (state.fame ?? 0) >= SIGN_FANS && Boolean(hostCountry(entry?.location));
};
/** O que a escolha deixa, já em número de fãs do nível do seu time. */
export const signGain = (state: PlayerCareerState, pick: SignPick): { fame: number; fatigue: number; bond: number } => ({ ...SIGN[pick], fame: Math.round(unitOf(state) * SIGN[pick].fame) });

// ── Mesa de análise ─────────────────────────────────────────────────────────────────────────────────────────────
/** Só dado do jogo: quem é o favorito, o que cada um fez neste campeonato, o melhor mapa e o retrospecto. */
export interface DeskView { team: string; fav: 'us' | 'them' | null; form: [number, number, number, number]; best: [MapId, MapId] | null; met: [number, number] }
/** Diferença de overall médio para a mesa cravar um favorito. */
const DESK_GAP = 0.5;
export function deskFor(state: PlayerCareerState, eventIndex: number, them: { id: string; name: string }, form: DeskView['form'], lineups: { us: Array<{ overall?: unknown }>; them: Array<{ overall?: unknown }> }): DeskView | null {
  if (!lineups.us.length || !lineups.them.length) return null;
  const mean = (list: Array<{ overall?: unknown }>) => list.reduce((sum, player) => sum + Number(player.overall ?? 70), 0) / list.length;
  const gap = mean(lineups.us) - mean(lineups.them);
  const month = state.calendar?.[eventIndex]?.month ?? careerMonth(state);
  const pool = careerPool(state, state.year, month);
  const mine = mapProfile(state.orgId, state.year, pool.maps, state.mapTraining ?? {}, pool.fresh)[0]?.mapId;
  const theirs = mapProfile(them.id, state.year, pool.maps, {}, pool.fresh)[0]?.mapId;
  const games = [...state.history.flatMap((log) => log.tournaments), ...(state.calendar ?? []).flatMap((entry) => (entry.result ? [entry.result] : []))]
    .flatMap((result) => (result.benched ? [] : result.opponents ?? [])).filter((game) => game.team === them.name);
  const won = games.filter((game) => game.won).length;
  return { team: them.name, fav: Math.abs(gap) < DESK_GAP ? null : gap > 0 ? 'us' : 'them', form, best: mine && theirs ? [mine, theirs] : null, met: [won, games.length - won] };
}
/** O campeonato fechou: quantas vezes você ganhou com a mesa apostando no outro lado. */
export function deskUpsets(days: Record<string, DayLog> | undefined, result: TournamentResult): string[] {
  const left = [...(result.opponents ?? [])];
  return Object.values(days ?? {}).flatMap((log) => {
    if (log.desk?.fav !== 'them') return [];
    const at = left.findIndex((game) => game.team === log.desk!.team && game.won);
    return at < 0 ? [] : [left.splice(at, 1)[0].team];
  });
}
