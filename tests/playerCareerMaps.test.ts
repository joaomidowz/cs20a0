// tests/playerCareerMaps.test.ts
// Perfil de mapas na Carreira: cada time tem os seus 3 mapas fortes; o seu soma o treino; o campeonato usa isso
// no veto e no bônus de força.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { MAP_TRAIN_CAP, mapProfile } from '../src/lib/game/playerCareer/careerMaps';
import { startSceneEvent } from '../src/lib/game/playerCareer/live';
import { announcedChange, careerPool, changeAfterMajor, forgetOldMaps, legacyMapPool, mapChanges, mapNotice, POOL_SIZE, rotationAt } from '../src/lib/game/playerCareer/mapRotation';
import { ensureSquad } from '../src/lib/game/playerCareer/squad';
import { recordEventResult } from '../src/lib/game/playerCareer/engine';
import { trainMap } from '../src/lib/game/playerCareer/squad';

const at = (seed: string): PlayerCareerState => {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'awper', seed });
  return startSeason({ ...base, orgId: sceneOrgs.find((org) => org.level === 1)!.id, pendingDraw: null, drawDone: true, seatsTaken: [] });
};

describe('perfil de mapas', () => {
  it('fixo por time e ano, com o pool do ano; times diferentes têm mapas diferentes', () => {
    const pool = rotationAt('x', 2026, 1).maps;
    const vitality = mapProfile('vitality-2026', 2026, pool);
    expect(vitality).toEqual(mapProfile('vitality-2026', 2026, pool));
    expect(vitality.map((map) => map.mapId).sort()).toEqual([...pool].sort());
    expect(vitality[0].score).toBeGreaterThanOrEqual(vitality.at(-1)!.score);
    const tops = new Set(sceneOrgs.slice(0, 20).map((org) => mapProfile(org.id, 2026, pool)[0].mapId));
    expect(tops.size).toBeGreaterThan(3);
  });

  it('treinar um mapa: +8 por semana, uma vez por semana, até +30; o mapa sobe no seu perfil', () => {
    let career = at('maps-1');
    const pool = careerPool(career).maps;
    const worst = mapProfile(career.orgId, career.year, pool).at(-1)!;
    const first = trainMap(career, worst.mapId);
    expect(first.state.mapTraining?.[worst.mapId]).toBe(8);
    expect(trainMap(first.state, worst.mapId).state).toBe(first.state);
    career = first.state;
    // Só até o Major de junho: depois dele o mapa treinado pode sair.
    for (let index = 0; index < 6 && career.calendar![index + 1]; index += 1) {
      career = recordEventResult(career, index, { name: 'x', placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1 });
      career = trainMap(career, worst.mapId).state;
    }
    expect(career.mapTraining?.[worst.mapId]).toBe(MAP_TRAIN_CAP);
    const after = mapProfile(career.orgId, career.year, pool, career.mapTraining);
    expect(after.findIndex((map) => map.mapId === worst.mapId)).toBeLessThan(pool.length - 1);
  });

  it('o campeonato usa os perfis: os 3 mapas escolhidos de cada time são os fortes dele', () => {
    const career = { ...at('maps-2'), mapTraining: {} };
    const { campaign } = startSceneEvent(career, 0);
    const strategies = campaign.engine.options.mapContext!.strategies;
    const pool = careerPool(career).maps;
    for (const [teamId, strategy] of strategies) {
      const profile = mapProfile(teamId === campaign.userTeamId ? career.orgId : teamId, career.year, pool);
      expect(strategy.selectedMaps).toEqual(profile.slice(0, 3).map((map) => map.mapId));
    }
  });
});

describe('7 mapas no competitivo, com troca depois do Major', () => {
  const seeds = Array.from({ length: 40 }, (_, index) => `rodizio-${index}`);
  it('sempre 7, sem repetir; quem entra vinha de fora e quem sai estava dentro', () => {
    for (const seed of seeds) for (let year = 2026; year <= 2045; year += 1) for (const month of [1, 6, 7, 11, 12]) {
      const { maps } = rotationAt(seed, year, month);
      expect(maps).toHaveLength(POOL_SIZE);
      expect(new Set(maps).size).toBe(POOL_SIZE);
    }
  });
  it('2026 é o real: Overpass até o Major de junho, Cache dali em diante', () => {
    for (const seed of seeds) {
      expect(rotationAt(seed, 2026, 6).maps).toContain('overpass');
      expect(rotationAt(seed, 2026, 6).maps).not.toContain('cache');
      expect(rotationAt(seed, 2026, 7).maps).toContain('cache');
      expect(rotationAt(seed, 2026, 7).maps).not.toContain('overpass');
    }
  });
  it('uma troca por ano no mínimo, duas às vezes; quem acabou de sair não volta na troca seguinte', () => {
    let two = 0;
    for (const seed of seeds) {
      const changes = mapChanges(seed, 2045);
      for (let year = 2026; year <= 2045; year += 1) {
        const count = changes.filter((change) => change.year === year).length;
        expect(count).toBeGreaterThanOrEqual(1);
        expect(count).toBeLessThanOrEqual(2);
        if (count === 2) two += 1;
      }
      changes.slice(1).forEach((change, index) => {
        expect(change.in).not.toBe(changes[index].out);
        expect(change.out).not.toBe(changes[index].in);
      });
    }
    expect(two / (40 * 20)).toBeGreaterThan(0.25);
    expect(two / (40 * 20)).toBeLessThan(0.45);
  });
  it('a troca é anunciada antes, não vale durante o Major e tira o treino do mapa que saiu', () => {
    const base = at('maps-3');
    const entry = (month: number, status: 'UPCOMING' | 'PLAYED' = 'UPCOMING') => ({ ...base.calendar![0], month, status });
    const trained = { ...base, mapTraining: { overpass: 30, nuke: 8 } };
    expect(mapNotice({ ...trained, calendar: [entry(2)] })).toBeNull();
    expect(announcedChange({ ...trained, calendar: [entry(4)] })).toMatchObject({ out: 'overpass', in: 'cache' });
    expect(mapNotice({ ...trained, calendar: [entry(6)] })?.title).toContain('sai Overpass, entra Cache');
    expect(forgetOldMaps({ ...trained, calendar: [entry(6)] }).mapTraining).toEqual({ overpass: 30, nuke: 8 });
    const after = forgetOldMaps({ ...trained, calendar: [entry(6, 'PLAYED'), entry(8)] });
    expect(after.mapTraining).toEqual({ nuke: 8 });
    expect(mapNotice(after)?.kind).toBe('mudou');
    expect(changeAfterMajor(after, 2026, 6)).toMatchObject({ in: 'cache' });
  });
  it('no mapa novo ninguém passa de 54 sem treino', () => {
    const { maps, fresh } = rotationAt('x', 2026, 8);
    expect(fresh).toBe('cache');
    for (const org of sceneOrgs) expect(mapProfile(org.id, 2026, maps, {}, fresh).find((map) => map.mapId === 'cache')!.score).toBeLessThanOrEqual(54);
  });
  it('save de antes: a temporada em curso segue com os mapas antigos e a próxima entra nos 7', () => {
    const { mapsFrom: _drop, ...old } = at('maps-4');
    const saved = ensureSquad(old as PlayerCareerState);
    expect(saved.mapsFrom).toBe(2);
    expect(careerPool(saved).maps).toEqual(legacyMapPool(2026));
    expect(careerPool(saved, 2027).maps).toHaveLength(7);
    expect(mapNotice(saved)).toBeNull();
    expect(mapNotice({ ...saved, seasonNumber: 2, year: 2027, calendar: null })?.kind).toBe('sete');
  });
});
