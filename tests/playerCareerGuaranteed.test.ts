// tests/playerCareerGuaranteed.test.ts
// Contrato garantido: a FURIA segue com os cinco até o fim de 2027, com FalleN e tudo. Save que já passou da virada não muda.
import { describe, expect, it } from 'vitest';
import { memberNick } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { ensureSquad, registerWorldGates } from '../src/lib/game/playerCareer/squad';
import { midYearWindow, npcContractIn, possibleMove, rosterIn, sceneWorld } from '../src/lib/game/playerCareer/world';

const FURIA = 'furia-2026';
const FIVE = ['FalleN', 'KSCERATO', 'YEKINDAR', 'molodoy', 'yuurih'];
const SEEDS = Array.from({ length: 14 }, (_, index) => `garantia-${index}`);
const fresh = (seed: string) => createPlayerCareer({ seed, nick: 'zz', country: 'Brazil', role: 'rifler' });
const open = (state: PlayerCareerState) => { registerWorldGates(state); return state; };
const five = (seed: string, season: number) => rosterIn(seed, season, FURIA).map(memberNick).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
const same = [...FIVE].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));

describe('contrato garantido da FURIA', () => {
  it('carreira nova: os cinco seguem em 2027, ninguém para e ninguém é trocado', () => {
    for (const seed of SEEDS) {
      open(fresh(seed));
      expect(five(seed, 2), seed).toEqual(same);
      const world = sceneWorld(seed, 2);
      expect(world.retirements.some((entry) => FIVE.includes(entry.nick))).toBe(false);
      expect(world.transfers.some((move) => move.fromId === FURIA || move.toId === FURIA)).toBe(false);
      for (const member of sceneWorld(seed, 1).rosters.get(FURIA)!) expect(npcContractIn(seed, 1, member)!.until).toBeGreaterThanOrEqual(2);
      // Ninguém fica em dois times.
      for (const nick of FIVE) expect([...world.rosters.values()].flat().filter((member) => memberNick(member) === nick)).toHaveLength(1);
    }
  });

  it('em julho de 2026 e de 2027 ninguém tira um deles, nem em boato', () => {
    const all = [{ orgId: FURIA, chance: 1 }, { orgId: 'vitality-2026', chance: 1 }, { orgId: 'spirit-2026', chance: 1 }];
    for (const seed of SEEDS.slice(0, 5)) {
      open(fresh(seed));
      for (const season of [1, 2]) {
        const moves = midYearWindow(seed, season, { orgs: all, wishes: [{ season, nick: 'molodoy', fromId: FURIA, toId: 'vitality-2026', with: 'ZywOo' }], limit: 6, mine: null });
        expect(moves.filter((move) => move.fromId === FURIA || move.toId === FURIA)).toEqual([]);
        for (const nick of FIVE) expect(possibleMove(seed, season, 3, FURIA, nick, null, 't')).toBeNull();
      }
    }
  });

  it('depois de 2027 a FURIA volta à regra de todo mundo', () => {
    const changed = SEEDS.filter((seed) => { open(fresh(seed)); return five(seed, 3).join() !== same.join(); });
    expect(changed.length).toBeGreaterThan(SEEDS.length / 2);
  });

  it('save em 2026 ganha a regra na virada; save que já virou o ano fica como está', () => {
    const { guaranteedFrom: _none, ...before } = fresh('garantia-save');
    expect(ensureSquad(before as PlayerCareerState).guaranteedFrom).toBe(2);
    expect(ensureSquad({ ...before, seasonNumber: 2, year: 2027 } as PlayerCareerState).guaranteedFrom).toBeUndefined();
    expect(ensureSquad(fresh('garantia-novo')).guaranteedFrom).toBe(1);
  });
});
