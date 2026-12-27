// tests/careerRise.test.ts
// O núcleo de um Tier A que sobe com você: quem fica evolui, quem chega pega parte, e há teto.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { nextRise, RISE, risen, risenBy } from '../src/lib/game/playerCareer/rise';
import { matesOf } from '../src/lib/game/playerCareer/squad';

const career = (level: number): PlayerCareerState => startSeason({ ...createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed: 'sobe' }), orgId: sceneOrgs.find((org) => org.level === level)!.id, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 94, age: 22 });
const small = career(2);

describe('o Tier A que sobe com você', () => {
  it('cada ano bom soma para quem ficou, e quem chega pega metade do que o núcleo já fez', () => {
    const one = nextRise(small, ['Ana', 'Bia'], 1.4)!;
    expect(one).toEqual({ orgId: small.orgId, points: { ana: RISE.fast, bia: RISE.fast } });
    const two = nextRise({ ...small, rise: one }, ['Ana', 'Caio'], 1.15)!;
    expect(two.points).toEqual({ ana: RISE.fast + RISE.slow, caio: Math.floor(RISE.fast * RISE.join) + RISE.slow });
    expect(risenBy({ ...small, rise: one }, two)).toEqual(['ana', 'caio']);
    expect(nextRise({ ...small, rise: two }, ['Ana'], 0.95)!.points.ana).toBe(two.points.ana);
  });

  it('tem teto, nunca piora ninguém e não vale para a elite do catálogo', () => {
    let state = small;
    for (let year = 0; year < 10; year += 1) state = { ...state, rise: nextRise(state, ['Ana'], 1.5) };
    expect(state.rise!.points.ana).toBe(RISE.max);
    expect(risen(state, 'ANA', 70)).toBe(70 + RISE.max);
    expect(risen(state, 'Ana', 86)).toBe(RISE.cap);
    expect(risen(state, 'Ana', 93)).toBe(93);
    expect(nextRise(career(0), ['Ana'], 1.5)).toBeUndefined();
    expect(risen({ ...state, orgId: 'outro' }, 'Ana', 75)).toBe(75);
  });

  it('entra no overall de quem joga com você, e save antigo segue igual', () => {
    const before = matesOf(small);
    const nick = before[0].player.nickname!;
    const after = matesOf({ ...small, rise: { orgId: small.orgId, points: { [nick.toLowerCase()]: 5 } } });
    expect(after[0].player.overall! - before[0].player.overall!).toBe(Math.min(5, Math.max(0, RISE.cap - before[0].player.overall!)));
    expect(after.slice(1).map((mate) => mate.player.overall)).toEqual(before.slice(1).map((mate) => mate.player.overall));
  });
});
