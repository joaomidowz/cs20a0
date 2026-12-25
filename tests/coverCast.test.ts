// Quem pode aparecer na capa de cada modo: os níveis são regra do dono e os fatos saem do catálogo.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COVER_CARDS, COVER_MVP, COVER_POOL, cutoutOf, drawCoverCast } from '../src/lib/game/coverCast';
import { playerById } from '../src/lib/game/data';
import type { HomeChoice } from '../src/lib/game/homeCopy';

const LEVEL: Partial<Record<HomeChoice, [number, number]>> = { premier: [90, 91], faceit: [92, 94], pro: [95, 98], room: [99, 99], account: [98, 99] };

describe('capas dos modos', () => {
  it('toda carta existe e tem o recorte no disco', () => {
    for (const id of Object.values(COVER_POOL).flat()) {
      expect(playerById.has(id), id).toBe(true);
      expect(existsSync(`static${cutoutOf(id)}`), id).toBe(true);
    }
  });
  it('cada modo só chama o nível dele', () => {
    for (const [choice, [low, high]] of Object.entries(LEVEL) as Array<[HomeChoice, [number, number]]>)
      for (const id of COVER_POOL[choice]) {
        expect(playerById.get(id)!.overall, `${choice} ${id}`).toBeGreaterThanOrEqual(low);
        expect(playerById.get(id)!.overall, `${choice} ${id}`).toBeLessThanOrEqual(high);
      }
    for (const id of COVER_CARDS) expect(playerById.get(id)!.overall, id).toBeGreaterThanOrEqual(98);
  });
  it('no Player, todos foram MVP do Major escrito na capa', () => {
    expect(Object.keys(COVER_MVP).sort()).toEqual([...COVER_POOL.player].sort());
    for (const [id, event] of Object.entries(COVER_MVP)) expect(JSON.stringify(playerById.get(id)), id).toContain(`${event} MVP`);
  });
  it('sorteia sem repetir ninguém entre os modos e sempre com o escudo e as duas cartas', () => {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const seen = new Set<string>();
    for (let round = 0; round < 300; round += 1) {
      const cast = drawCoverCast(random);
      const nicks = Object.values(cast.stars).map((star) => star.nick.toLowerCase());
      expect(new Set(nicks).size, nicks.join(' ')).toBe(7);
      expect(existsSync(`static${cast.crest}`), cast.crest).toBe(true);
      expect(cast.cards).toHaveLength(2);
      expect(cast.code).toMatch(/^[A-Z0-9]{8}$/);
      seen.add(nicks.join(' '));
    }
    expect(seen.size).toBeGreaterThan(250);
  });
});
