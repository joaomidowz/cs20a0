// tests/careerZebra.test.ts
// A zebra dos times de 85 a 88: quem pode ser, com que chance, e que nada do que você já viu muda.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, startWorldRun, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { createPlayerCareer, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { startSceneEvent } from '../src/lib/game/playerCareer/live';
import { eventArcOf } from '../src/lib/game/playerCareer/form';
import { ensureSquad, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { ZEBRA } from '../src/lib/game/playerCareer/tuning';
import { zebraActive, zebraPower, zebraWeight } from '../src/lib/game/playerCareer/zebra';
import { career } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
const five = (overall: number) => Array.from({ length: 5 }, () => ({ overall }));
const share = (overall: number, tier: string) => Array.from({ length: 4000 }, (_, at) => zebraPower(`camp-${at}`, 'time', five(overall), tier)).filter(Boolean).length / 4000;

describe('quem pode ser a zebra', () => {
  it('a faixa de 85 a 88 tem a chance inteira, e os gigantes e os pequenos nenhuma', () => {
    expect([85, 86, 87, 88].map(zebraWeight)).toEqual([1, 1, 1, 1]);
    expect([70, 82, 91, 95].map(zebraWeight)).toEqual([0, 0, 0, 0]);
    expect(zebraWeight(89)).toBeGreaterThan(zebraWeight(90));
  });
  it('a chance é a do tier do campeonato, e tier menor não tem', () => {
    for (const [tier, chance] of Object.entries(ZEBRA.chance)) expect(Math.abs(share(87, tier) - chance)).toBeLessThan(0.03);
    expect([share(87, 'B'), share(87, 'C'), share(94, 'S')]).toEqual([0, 0, 0]);
  });
  it('o mesmo campeonato dá sempre a mesma zebra', () => {
    const roll = () => Array.from({ length: 50 }, (_, at) => zebraPower(`camp-${at}`, 'time', five(86), 'S'));
    expect(roll()).toEqual(roll());
  });
});

describe('quando ela começa', () => {
  it('carreira nova já nasce com ela, e save antigo entra na temporada seguinte', () => {
    const fresh = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed: 'zebra' });
    expect(zebraActive(fresh, 1)).toBe(true);
    const { zebraFrom, ...old } = { ...fresh, seasonNumber: 8 };
    expect(zebraFrom).toBe(1);
    const opened = ensureSquad(old as PlayerCareerState);
    expect([zebraActive(old as PlayerCareerState, 8), zebraActive(opened, 8), zebraActive(opened, 9)]).toEqual([false, false, true]);
  });
  it('antes dela, a força de todo time no campeonato do mundo é a de sempre; depois, só sobe quem foi sorteado', () => {
    const base = career('zebra-mundo', 5);
    registerCareerWorld(base);
    const powers = (zebraFrom: number | undefined) => worldEventsOf(base, 1).filter((event) => event.tier === 'S')
      .flatMap((event) => [...startWorldRun({ ...base, zebraFrom }, event).engine.byId.values()].map((org) => org.team.power));
    const before = powers(undefined);
    expect(powers(2)).toEqual(before);
    const gains = powers(1).map((power, at) => Math.round((power - before[at]) * 100) / 100);
    expect(new Set(gains)).toEqual(new Set([0, ZEBRA.power]));
    expect(gains.filter(Boolean).length / gains.length).toBeLessThan(0.25);
  });
  it('nos seus campeonatos vale a mesma regra', () => {
    const base = { ...career('zebra-meu', 5), orgId: 'furia-2026' } as PlayerCareerState;
    registerCareerWorld(base);
    const powers = (zebraFrom: number | undefined) => base.calendar!.filter((entry) => entry.format !== 'major')
      .flatMap((entry) => [...startSceneEvent({ ...base, zebraFrom }, entry.index, undefined, null, eventArcOf(base, entry.index)).campaign.engine.byId.values()].map((org) => org.team.power));
    const before = powers(undefined);
    const gains = powers(1).map((power, at) => Math.round((power - before[at]) * 100) / 100);
    expect(powers(2)).toEqual(before);
    expect([...new Set(gains)].every((gain) => gain === 0 || gain === ZEBRA.power)).toBe(true);
  });
});
