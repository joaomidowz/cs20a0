import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HAIR, HAIR_WOMAN, playerIcon } from '../src/lib/game/visuals/playerIcon';

describe('ícone de jogador sem foto', () => {
  it('o mesmo nick dá sempre o mesmo ícone, sem ligar para maiúscula', () => {
    expect(playerIcon('Flick01')).toEqual(playerIcon(' flick01 '));
    expect(playerIcon(null)).toEqual(playerIcon(''));
  });

  it('mulher tem busto e cabelos próprios, sem barba', () => {
    const looks = Array.from({ length: 300 }, (_, index) => playerIcon(`nome${index}`, true));
    expect([...new Set(looks.map((look) => look.hair))].sort()).toEqual([...HAIR_WOMAN].sort());
    expect(looks.some((look) => look.beard)).toBe(false);
  });

  it('elencos ficam variados: todos os cabelos aparecem e nenhum domina', () => {
    const count = new Map<string, number>();
    for (let index = 0; index < 800; index += 1) { const { hair } = playerIcon(`nick${index}`); count.set(hair, (count.get(hair) ?? 0) + 1); }
    expect([...count.keys()].sort()).toEqual([...HAIR].sort());
    expect(Math.max(...count.values())).toBeLessThan(160);
  });

  it('a Carreira não mostra mais as duas letras do nick no lugar do rosto', () => {
    for (const name of ['CareerCard', 'CareerEventReport', 'CareerEventStars', 'MajorAwardsPanel', 'career/EventOver', 'career/FileHero', 'live/LiveCast']) {
      const text = readFileSync(`src/lib/components/${name}.svelte`, 'utf8');
      expect(text, name).toContain('<PlayerIcon');
      expect(text, name).not.toContain('slice(0, 2).toUpperCase()');
    }
  });
});
