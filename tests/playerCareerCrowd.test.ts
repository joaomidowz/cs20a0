// tests/playerCareerCrowd.test.ts
// A arena: em casa empurra pouco, reputação no chão vaia, e só conta em campeonato presencial com sede conhecida.
import { describe, expect, it } from 'vitest';
import { MAJOR_LOCATIONS } from '../src/lib/game/playerCareer/calendar';
import { CROWD_POWER, crowdOf, hostCountry } from '../src/lib/game/playerCareer/crowd';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { arcPowerOf, eventArcOf } from '../src/lib/game/playerCareer/form';
import { career } from './helpers/careerWorld';

const at = (location: string | undefined, patch: Partial<PlayerCareerState> = {}, tier = 'Major') => career('crowd', 3, {
  orgId: 'lan-house', calendar: [{ index: 0, name: 'Major do teste', status: 'UPCOMING', month: 4, tier, ...(location ? { location } : {}) }] as unknown as PlayerCareerState['calendar'], ...patch
});

describe('arena', () => {
  it('em casa pelo seu país; fora, online ou regional, nada', () => {
    expect(crowdOf(at('Rio de Janeiro, Brasil'), 0)).toBe('casa');
    expect(crowdOf(at('Paris, França'), 0)).toBeNull();
    expect(crowdOf(at('Barcelona, Espanha (online)', { country: 'Spain' }), 0)).toBeNull();
    expect(crowdOf(at('América do Sul'), 0)).toBeNull();
    expect(crowdOf(at(undefined), 0)).toBeNull();
    expect(crowdOf(at('Rio de Janeiro, Brasil', {}, 'C'), 0)).toBeNull();
  });

  it('reputação no chão vira vaia, até em casa', () => {
    expect(crowdOf(at('Rio de Janeiro, Brasil', { reputation: 10 }), 0)).toBe('vaia');
    expect(crowdOf(at('Paris, França', { reputation: 10 }), 0)).toBe('vaia');
  });

  it('toda sede de Major tem país conhecido', () => {
    for (const location of MAJOR_LOCATIONS) expect(hostCountry(location), location).not.toBeNull();
  });

  it('entra no arco congelado; campeonato começado antes disto não muda', () => {
    const arc = eventArcOf(at('Rio de Janeiro, Brasil'), 0);
    expect(arc.crowd).toBe(CROWD_POWER.casa);
    const { crowd: _crowd, ...old } = arc;
    expect(arcPowerOf(arc) - arcPowerOf(old)).toBeCloseTo(0.5);
    expect('crowd' in eventArcOf(at('Paris, França'), 0)).toBe(false);
  });
});
