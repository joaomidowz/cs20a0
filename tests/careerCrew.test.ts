// O time da lan house e do Tier C cresce com o seu treino (crew.ts).
import { describe, expect, it } from 'vitest';
import { applyCustomTraining } from '../src/lib/game/playerCareer/agenda';
import { CREW, crewBump } from '../src/lib/game/playerCareer/crew';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { countTrainingSession } from '../src/lib/game/playerCareer/growth';
import { matesOf } from '../src/lib/game/playerCareer/squad';

const at = (orgId: string, relationship = 60): PlayerCareerState => {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'entry', seed: 'crew-1' });
  const state = startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [], age: 18 });
  return { ...state, relationships: Object.fromEntries(matesOf(state).map((mate) => [mate.player.id, relationship])) };
};
const orgAt = (level: number) => sceneOrgs.find((org) => org.level === level && org.region === 'sa')!.id;
const levels = (state: PlayerCareerState) => matesOf(state).map((mate) => mate.player.overall ?? 0);
const train = (state: PlayerCareerState, weeks: number) => { for (let week = 0; week < weeks; week += 1) state = countTrainingSession(state).state; return state; };

describe('o time cresce com o seu treino', () => {
  it('na lan house a semana de treino melhora os quatro, até o máximo, e a tela conta', () => {
    const start = at('lan-house');
    const week = applyCustomTraining(start, ['firepower', 'entry']);
    expect(levels(week.state)).toEqual(levels(start).map((overall) => overall + CREW[5].step));
    expect(week.line).toContain(`Os parceiros treinaram junto: +${CREW[5].step}`);
    expect(levels(train(start, 40))).toEqual(levels(start).map((overall) => overall + CREW[5].max));
  });

  it('no Tier C sobe menos; do Tier B para cima o treino não mexe em ninguém', () => {
    const c = at(orgAt(4));
    expect(crewBump(train(c, 40), 60)).toBe(CREW[4].max);
    for (const level of [3, 2, 1]) {
      const state = at(orgAt(level));
      const after = train(state, 10);
      expect(after.crew).toBeUndefined();
      expect(levels(after)).toEqual(levels(state));
    }
  });

  it('sem treino nada muda, relação ruim corta pela metade e trocar de time zera', () => {
    const start = at('lan-house');
    expect(crewBump(start, 100)).toBe(0);
    const trained = train(start, 4);
    expect(crewBump(trained, 20)).toBe(CREW[5].step * 2);
    expect(crewBump({ ...trained, orgId: orgAt(4) }, 60)).toBe(0);
  });

  it('save antigo, sem o campo, joga com os parceiros de sempre', () => {
    const old = { ...at('lan-house') };
    delete old.crew;
    expect(levels(old)).toEqual(levels(at('lan-house')));
  });
});
