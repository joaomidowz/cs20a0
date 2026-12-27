// src/lib/game/playerCareer/finalScout.ts
// O olheiro na final de campeonato pequeno: às vezes um time de um nível acima está vendo. Jogou bem a final, a chance de
// proposta dele cresce até a virada da temporada seguinte. Só vem de time que poderia mesmo chamar você.
import { createSeededRng } from '../simulation';
import { levelIn, type PlayerCareerState, type TournamentResult } from './engine';
import { sceneOrgs } from './data';
import { canCall } from './offers';
import { orgIn } from './world';

export interface Scouted { orgId: string; name: string; season: number }
export const SCOUT_CHANCE = 0.6;
/** O rating na final que o olheiro leva para casa. */
export const SCOUT_RATING = 1.15;

export function scoutAt(state: PlayerCareerState, key: string): { orgId: string; name: string } | null {
  if (state.orgId === 'lan-house') return null;
  const rng = createSeededRng(`${state.seed}:olheiro:${state.seasonNumber}:${key}`);
  if (rng() >= SCOUT_CHANCE) return null;
  const target = levelIn(state, { id: state.orgId, level: 4 }) - 1;
  const open = sceneOrgs.flatMap((base) => {
    if (base.id === state.orgId || levelIn(state, base) !== target) return [];
    const org = orgIn(state.seed, state.seasonNumber, base.id, 12) ?? base;
    return canCall(state, org, target) ? [{ orgId: org.id, name: org.name }] : [];
  });
  return open.length ? open[Math.floor(rng() * open.length)] : null;
}

/** O campeonato fechou: o olheiro gostou do que viu na final? */
export function settleScout(state: PlayerCareerState, days: Record<string, { scout?: { orgId: string; name: string } }> | undefined, result: TournamentResult): { state: PlayerCareerState; note: string | null } {
  const scout = Object.values(days ?? {}).find((log) => log.scout)?.scout;
  const final = result.opponents?.find((game) => game.phase === 'final');
  const rating = (final?.sheet?.u.find((line) => line[6] === 1)?.[5] ?? 0) / 100;
  if (!scout || !final) return { state, note: null };
  if (rating < SCOUT_RATING) return { state, note: `O olheiro da ${scout.name} viu a final e foi embora sem falar com ninguém.` };
  const kept = (state.scouted ?? []).filter((entry) => entry.orgId !== scout.orgId && entry.season >= state.seasonNumber - 1);
  return { state: { ...state, scouted: [...kept, { ...scout, season: state.seasonNumber }] }, note: `O olheiro da ${scout.name} gostou da sua final (${rating.toFixed(2).replace('.', ',')}): a chance de proposta de lá cresceu.` };
}
