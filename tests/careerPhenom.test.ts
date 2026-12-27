// tests/careerPhenom.test.ts: o Fenômeno (phenom.ts), a origem que só vem no sorteio.
import { describe, expect, it } from 'vitest';
import { ARCHETYPES, START_AGES, chooseStartingOrg, createPlayerCareer, drawStartingOptions, originsFor, startSeason } from '../src/lib/game/playerCareer/engine';
import { careerGrowth, mediaFreeOf, MEDIA_FREE_BLOCKS } from '../src/lib/game/playerCareer/growth';
import { rawRivalStudyWith } from '../src/lib/game/playerCareer/form';
import { ARC_TUNING } from '../src/lib/game/playerCareer/tuning';
import { PHENOM, bornPhenom, hypeBar, underHype } from '../src/lib/game/playerCareer/phenom';

const born = (seed: string, country = 'Brazil', age = 17) => createPlayerCareer({ nick: 'f', country, role: 'awper', archetype: 'fenomeno', age, seed });
const close = (patch: object) => careerGrowth({ seed: 'x', seasonNumber: 1, age: 17, overall: 84, truePotential: 96, ceilingBonus: 0, seasonRating: 1, injured: false, ...patch });

describe('Fenômeno', () => {
  it('ninguém escolhe: só sai no sorteio, perto de 1 em 20, e só aos 16 ou 17', () => {
    for (const age of START_AGES) expect(originsFor(age)).not.toContain('fenomeno');
    const rate = Array.from({ length: 6000 }, (_, index) => bornPhenom(`sorte-${index}`, 16)).filter(Boolean).length / 6000;
    expect(rate).toBeGreaterThan(0.04);
    expect(rate).toBeLessThan(0.06);
    for (let index = 0; index < 500; index += 1) expect(bornPhenom(`sorte-${index}`, 18)).toBe(false);
  });

  it('começa entre 82 e 85, com teto acima de todo mundo e fama', () => {
    for (let index = 0; index < 60; index += 1) {
      const career = born(`f-${index}`, 'Brazil', 16 + (index % 2));
      expect(career.age).toBe(16 + (index % 2));
      expect(career.overall).toBeGreaterThanOrEqual(82);
      expect(career.overall).toBeLessThanOrEqual(85);
      expect(career.truePotential).toBeGreaterThanOrEqual(ARCHETYPES.fenomeno.potential[0]);
      expect(career.fame).toBe(PHENOM.fame);
    }
  });

  it('quem chama é um time de Tier S, um de A e um de B, em qualquer país; o sorteio dos outros não muda', () => {
    for (const country of ['Brazil', 'France', 'Russia', 'Mongolia', 'Australia', 'United States', 'Japan']) for (let index = 0; index < 8; index += 1) {
      const options = born(`time-${index}`, country).pendingDraw!;
      expect(options).toHaveLength(3);
      expect(new Set(options.map((option) => option.orgId)).size).toBe(3);
      expect(options.map((option) => option.level)).toEqual([1, 2, 3]);
      for (const option of options) expect(startSeason(chooseStartingOrg(born(`time-${index}`, country), option.orgId)).calendar!.length).toBeGreaterThan(0);
    }
    expect(drawStartingOptions('igual', 'Brazil', 'awper', 17)).toEqual(drawStartingOptions('igual', 'Brazil', 'awper', 17, false));
  });

  it('na cobrança, temporada abaixo do esperado custa o dobro e baixa o teto; boa temporada não perde nada', () => {
    expect(close({ hype: 1.05, seasonRating: 1.04 })).toMatchObject({ overall: 82, potentialLoss: PHENOM.ceilingLoss });
    expect(close({ hype: 1.05, seasonRating: 0.8 }).overall).toBe(82);
    expect(close({ hype: 1.05, seasonRating: 0.7 }).overall).toBe(80);
    expect(close({ hype: 1.05, seasonRating: 1.15 })).toEqual(close({ seasonRating: 1.15 }));
    expect(close({ seasonRating: 1.04 }).potentialLoss).toBe(0);
    expect(hypeBar('awper')).toBeGreaterThan(hypeBar('rifler'));
    expect(hypeBar('igl')).toBeLessThan(hypeBar('support'));
  });

  it('a cobrança dura dois anos: menos mídia e rivais já com as suas demos; depois é um jogador como os outros', () => {
    const career = startSeason(chooseStartingOrg(born('dois-anos'), born('dois-anos').pendingDraw![0].orgId));
    expect(underHype(career)).toBe(true);
    expect(mediaFreeOf(career)).toBe(PHENOM.media);
    expect(rawRivalStudyWith(career, 0, ARC_TUNING)).toBeGreaterThanOrEqual(PHENOM.study);
    const later = { ...career, seasonNumber: PHENOM.seasons + 1 };
    expect(underHype(later)).toBe(false);
    expect(mediaFreeOf(later)).toBe(MEDIA_FREE_BLOCKS);
    expect(underHype({ archetype: 'prodigio', seasonNumber: 1 })).toBe(false);
  });
});
