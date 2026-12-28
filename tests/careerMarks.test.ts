import { describe, expect, it } from 'vitest';
import { hasCore, squadMarks } from '../src/lib/game/playerCareer/core';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { matesOf, myPlayerOf, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { orgIn } from '../src/lib/game/playerCareer/world';

const career = (name: string): PlayerCareerState => {
  const state = startSeason({ ...createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed: 'selos' }), orgId: sceneOrgs.find((org) => org.name === name)!.id, pendingDraw: null, drawDone: true, overall: 70, seasonNumber: 2, year: 2027 });
  registerCareerWorld(state);
  return state;
};
describe('os ícones de quem é quem', () => {
  it('cada time tem uma estrela só, a de maior overall, e o core nunca passa de três', () => {
    const state = career('FURIA');
    for (const org of sceneOrgs.filter((item) => item.level <= 2)) {
      const five = orgIn(state.seed, 2, org.id)!.roster.map((member) => ({ nickname: member.nick, overall: member.overall }));
      const marks = squadMarks(state, org.id, org.id === state.orgId ? [myPlayerOf(state), ...matesOf(state).map((mate) => mate.player)] : five);
      const stars = Object.entries(marks).filter(([, list]) => list.includes('estrela'));
      expect(stars).toHaveLength(1);
      if (org.id !== state.orgId) expect(five.find((member) => member.nickname.toLowerCase() === stars[0][0])!.overall).toBe(Math.max(...five.map((member) => member.overall ?? 0)));
      const core = Object.values(marks).filter((list) => list.includes('core')).length;
      expect(core).toBeLessThanOrEqual(hasCore(org.id) ? 3 : 0);
    }
  });
  it('quem joga de AWP e quem chama levam o ícone', () => {
    const state = career('FURIA');
    const marks = squadMarks(state, 'spirit-2026', [{ nickname: 'a', overall: 90, role: 'awper' }, { nickname: 'b', overall: 80, role: 'igl' }, { nickname: 'c', overall: 80, role: 'rifler' }]);
    expect(marks).toEqual({ a: ['estrela', 'awp'], b: ['igl'], c: [] });
  });
  it('você também pode ser a estrela', () => {
    const state = { ...career('FURIA'), overall: 99 };
    expect(squadMarks(state, state.orgId, [myPlayerOf(state), ...matesOf(state).map((mate) => mate.player)]).agora).toContain('estrela');
  });
});
