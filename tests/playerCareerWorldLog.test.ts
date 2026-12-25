// tests/playerCareerWorldLog.test.ts
// O diário do ano (worldLog.ts) e os números (worldNumbers.ts): soma por nick, líder só com volume, anotado uma vez.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { RANKING_KEPT, withWorldYear, worldYearOf } from '../src/lib/game/playerCareer/worldLog';
import { leadersOf, myNumbersOf, seasonTotals } from '../src/lib/game/playerCareer/worldNumbers';
import { career, line, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());

describe('o diário e os números do ano', () => {
  const lines = (orgId: string) => [
    { nick: 'donk', orgId, rating: 1.4, rounds: 200, s: line({ rounds: 200, kills: 190, awpKills: 1, openKillsCt: 20, won2: 3 }) },
    { nick: 'raro', orgId, rating: 2, rounds: 20, s: line({ rounds: 20, kills: 40 }) }
  ];
  it('soma por nick, e quem jogou pouco não lidera', () => {
    const state = career('log-totals', 12);
    const top = rankOrderAt(state, { season: 1, month: 0 })[0];
    for (const event of worldEventsOf(state, 1).slice(0, 2)) played(state, event, top, { lines: lines(top) });
    const totals = seasonTotals(state, 1);
    expect(totals.find((entry) => entry.nick === 'donk')).toMatchObject({ rating: 1.4 });
    expect(leadersOf(totals, 'rating').map((entry) => entry.nick)).toEqual(['donk']);
  });

  it('anota uma vez, e o que foi anotado não muda quando o cache some', () => {
    const state = career('log-once', 12);
    const top = rankOrderAt(state, { season: 1, month: 0 })[0];
    played(state, worldEventsOf(state, 1)[0], top, { lines: lines(top) });
    const saved = withWorldYear(state);
    expect(saved.worldLog![0]).toMatchObject({ season: 1, year: 2026 });
    expect(saved.worldLog![0].ranking).toHaveLength(RANKING_KEPT);
    expect(saved.worldLog![0].tops).toHaveLength(12);
    clearWorldCache();
    expect(withWorldYear(saved)).toBe(saved);
    expect(JSON.stringify(worldYearOf(state)).length).toBeLessThan(4000);
  });

  it('os seus números: duelo de abertura por lado e clutch com aproveitamento', () => {
    const me = line({ rounds: 100, maps: 4, kills: 80, deaths: 60, damage: 8000, openKillsCt: 6, openDeathsCt: 2, won1: 3, lost1: 1 });
    const numbers = myNumbersOf(career('me-numbers', 4, { calendar: [{ index: 0, name: 'Copa', status: 'PLAYED', month: 2, result: mine('Copa', { me }) }] }))!;
    expect(numbers.opening[0]).toEqual({ label: 'CT', won: 6, lost: 2, share: 75 });
    expect(numbers.clutches[0].share).toBe(75);
    expect(numbers.clutches[4].share).toBeNull();
    expect(Object.fromEntries(numbers.basics)).toMatchObject({ Mapas: '4', 'K/D': '1.33', ADR: '80.0' });
    expect(myNumbersOf(career('me-none', 4))).toBeNull();
  });
});
