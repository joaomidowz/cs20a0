// tests/playerCareerQualifierField.test.ts
// As vagas de qualificatória do circuito do mundo saem das qualificatórias regionais (plano 04), sem
// convidados; o Major não tem qualificatória (majorSlots.ts); save antigo sem `kind` é campeonato.
import { afterEach, describe, expect, it } from 'vitest';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { QUALIFIER_SLOTS, clearWorldCache, worldEventsOf, worldFieldOf } from '../src/lib/game/playerCareer/circuit';
import { entryKind, qualifierRegionOf, qualifierRegions } from '../src/lib/game/playerCareer/qualifiers';

function seasonAt(seed: string, find: (org: (typeof sceneOrgs)[number]) => boolean): PlayerCareerState {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  const org = sceneOrgs.find(find)!;
  return startSeason({ ...base, orgId: org.id, pendingDraw: null, drawDone: true, seatsTaken: [] });
}

afterEach(() => clearWorldCache());

describe('vagas de qualificatória por região', () => {
  it('as vagas de cada campeonato somam o qualifierSlots dele, e a Europa sempre tem uma', () => {
    for (const event of worldEventsOf(seasonAt('qual-slots', (org) => org.level === 4), 1)) {
      if (event.format === 'major') { expect(event.qualifierSlots).toBe(0); continue; }
      const regions = qualifierRegions(event);
      expect(Object.values(regions).reduce((sum, value) => sum + (value ?? 0), 0)).toBe(QUALIFIER_SLOTS[event.format]);
      expect(regions.eu).toBeGreaterThan(0);
    }
    expect(qualifierRegionOf('oce')).toBe('apac');
    expect(qualifierRegionOf('asia')).toBe('apac');
    expect(qualifierRegionOf('sa')).toBe('sa');
  });

  it('as vagas de quem não jogou saem das qualificatórias regionais simuladas: suíça de 16 com 1 por região', () => {
    const state = seasonAt('qual-bots', (org) => org.level === 4);
    const event = worldEventsOf(state, 1).find((item) => item.format === 'swiss16')!;
    const field = worldFieldOf(state, event);
    const invited = field.filter((slot) => slot.via === 'invite').map((slot) => slot.orgId);
    const qualified = field.filter((slot) => slot.via === 'qualifier').map((slot) => slot.orgId);
    expect(qualified.some((orgId) => invited.includes(orgId))).toBe(false);
    expect(qualified.map((orgId) => qualifierRegionOf(sceneOrgs.find((org) => org.id === orgId)!.region)).sort()).toEqual(['apac', 'eu', 'na', 'sa']);
    expect(worldFieldOf(state, event)).toEqual(field);
  });

  it('entrada sem kind (save antigo) é campeonato', () => {
    expect(entryKind({})).toBe('event');
    expect(entryKind({ kind: 'qualifier' })).toBe('qualifier');
  });
});
