// src/lib/game/playerCareer/midround/clock.ts
// O relógio do round e o round que parou no meio, sem puxar o motor: a transmissão (LiveCast) usa isto em todos os modos.
import type { MapSide, RoundEnding, RoundKill, TeamEconomy } from '../../types';

export const ROUND_SECONDS = 115;
export const BOMB_SECONDS = 40;

/** O round que parou para você: só o que já aconteceu. */
export interface OpenRound {
  number: number;
  sideA: MapSide;
  economy: { a: TeamEconomy; b: TeamEconomy };
  kills: RoundKill[];
  /** Segundo em que ele parou. */
  second: number;
  bomb?: { plantedByName: string; plantSecond: number };
  ending?: undefined;
}

/** "1:12" no relógio, "0:31" para a C4 explodir. */
export const clockText = (seconds: number): string => {
  const left = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};

/** O que o relógio marca neste segundo do round. */
export function clockAt(second: number, plantSecond?: number | null): { planted: boolean; left: number } {
  const planted = typeof plantSecond === 'number' && second >= plantSecond;
  return { planted, left: Math.max(0, planted ? plantSecond + BOMB_SECONDS - second : ROUND_SECONDS - second) };
}

export type FeedEvent = { second: number; kill: RoundKill; mark?: undefined } | { second: number; kill?: undefined; mark: 'plant' | 'bomb' | 'defuse' | 'time' };

interface FeedRound { kills: RoundKill[]; ending?: RoundEnding; bomb?: { plantSecond?: number; defuseSecond?: number } }

/** O que entra no feed, na ordem do round. Sem relógio de verdade (os outros modos), só as kills. */
export function feedEvents(round: FeedRound, timed: boolean): FeedEvent[] {
  const events: FeedEvent[] = round.kills.map((kill) => ({ second: kill.second, kill }));
  if (!timed) return events;
  const plant = round.bomb?.plantSecond;
  if (plant !== undefined) {
    const at = events.findIndex((event) => event.second > plant);
    events.splice(at < 0 ? events.length : at, 0, { second: plant, mark: 'plant' });
  }
  if (round.ending === 'bomb' && plant !== undefined) events.push({ second: plant + BOMB_SECONDS, mark: 'bomb' });
  if (round.ending === 'defuse') events.push({ second: round.bomb?.defuseSecond ?? ROUND_SECONDS, mark: 'defuse' });
  if (round.ending === 'time') events.push({ second: ROUND_SECONDS, mark: 'time' });
  return events;
}
