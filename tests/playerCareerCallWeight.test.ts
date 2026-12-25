// tests/playerCareerCallWeight.test.ts
// Quanto as escolhas pesam no mapa. Fica à parte porque precisa de muitos mapas.
import { describe, expect, it } from 'vitest';
import { dice, playMap, ranked, table, type Pick3 } from './helpers/careerMap';

describe('o peso das escolhas', () => {
  it('acertar tudo ganha mais mapas que chutar, e chutar ganha mais que errar tudo', () => {
    // A diferença de verdade é de 3 a 5 pontos: com menos mapas que isto, o acaso esconde.
    const MAPS_PLAYED = 2000;
    const wins = (pick: Pick3) => Array.from({ length: MAPS_PLAYED }, (_, index) => playMap(table(`peso-${index}`, 'rifler'), 'rifler', pick).winner === 'a').filter(Boolean).length / MAPS_PLAYED;
    const [best, random, worst] = [wins((moment) => ranked(moment)[0]), wins(dice), wins((moment) => ranked(moment).at(-1)!)];
    expect(best).toBeGreaterThan(random + 0.01);
    expect(random).toBeGreaterThan(worst + 0.02);
    expect(best).toBeLessThan(0.62);
    expect(worst).toBeGreaterThan(0.38);
  }, 60_000);
});
