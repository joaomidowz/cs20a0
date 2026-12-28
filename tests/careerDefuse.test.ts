import { describe, expect, it } from 'vitest';
import { scenarioState } from '../src/lib/game/playerCareer/calibration';
import { finishSceneEvent, startSceneEvent } from '../src/lib/game/playerCareer/live';
import { BOMB_SECONDS, DEFUSE_SECONDS, defuseNow, feedEvents, timeDefuse } from '../src/lib/game/playerCareer/midround/clock';
import type { RoundDetail } from '../src/lib/game/types';

const bomb = () => ({ defusedById: 'a', defusedByName: 'A', plantSecond: 60, defuseSecond: 75 });

describe('defuse com e sem kit', () => {
  it('sem kit leva 10 s, com kit 5 s, e quem tem kit vai na frente', () => {
    const bare = bomb(); timeDefuse(bare, [{ id: 'a', nick: 'A', kit: false }], []);
    expect(bare).toMatchObject({ defusedById: 'a', defuseKit: false, defuseStart: 65, defuseSecond: 75 });
    const kit = bomb(); timeDefuse(kit, [{ id: 'a', nick: 'A', kit: false }, { id: 'b', nick: 'B', kit: true }], []);
    expect(kit).toMatchObject({ defusedById: 'b', defusedByName: 'B', defuseKit: true, defuseStart: 70 });
  });

  it('o clique só vem depois da última kill, e sem kit ainda cabe nos 40 s', () => {
    const late = { defusedById: 'a', defusedByName: 'A', plantSecond: 60, defuseSecond: 94 };
    timeDefuse(late, [{ id: 'a', nick: 'A', kit: false }], [{ killerId: 'b', second: 88 } as never]);
    expect(late).toMatchObject({ defuseKit: false, defuseStart: 89, defuseSecond: 99 });
  });

  it('se foi você que clicou, continua sendo você', () => {
    const mine = { ...bomb(), defusedById: 'x:me' };
    timeDefuse(mine, [{ id: 'x:me', nick: 'eu', kit: false }, { id: 'b', nick: 'B', kit: true }], []);
    expect(mine).toMatchObject({ defusedById: 'x:me', defuseKit: false });
  });

  it('numa série de verdade o clique vem depois do plant, cabe nos 40 s e aparece antes de desarmar', () => {
    const state = scenarioState({ orgName: 'FURIA', overall: 88, relationship: 60, tier: 'S', seeds: 1, policy: 'random', seedPrefix: 'kit' }, 0)!;
    const mates = 88;
    const end = finishSceneEvent(startSceneEvent(state, 0).campaign, 8000, { policy: 'random', role: state.role, seed: state.seed, playerOverall: mates, matesOverall: mates, chemistry: 60 } as never);
    const rounds = (end.run.matches as Array<{ maps: Array<{ details?: RoundDetail[] }> }>).flatMap((series) => series.maps.flatMap((map) => map.details ?? [])).filter((round) => round.ending === 'defuse');
    expect(rounds.length).toBeGreaterThan(3);
    for (const round of rounds) {
      const { plantSecond, defuseStart, defuseSecond, defuseKit } = round.bomb!;
      expect(defuseSecond! - defuseStart!).toBe(defuseKit ? DEFUSE_SECONDS.kit : DEFUSE_SECONDS.bare);
      expect(defuseSecond!).toBeLessThan(plantSecond! + BOMB_SECONDS);
      expect(defuseStart!).toBeGreaterThanOrEqual(plantSecond!);
      expect(defuseStart!).toBeGreaterThan(round.kills.at(-1)?.second ?? 0);
      const marks = feedEvents(round, true).map((event) => event.mark).filter(Boolean);
      expect(marks).toEqual(['plant', 'defusing', 'defuse']);
      expect(defuseNow(round.bomb, defuseStart! - 1)).toBeNull();
      expect(defuseNow(round.bomb, defuseSecond!)!.done).toBe(1);
      expect(round.kills.some((kill) => kill.victimId === round.bomb!.defusedById)).toBe(false);
    }
    expect(new Set(rounds.map((round) => round.bomb!.defuseKit)).size).toBe(2);
  });
});
