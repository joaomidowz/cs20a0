// tests/playerCareerMajorSlots.test.ts
// O Major só pelo ranking: corte por região, vagas do Stage 2 e 3 pelo Major anterior, saves antigos e quem corre atrás.
import { afterEach, describe, expect, it } from 'vitest';
import { sceneOrgById, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { chaseMajor, createPlayerCareer, startSeason, type CalendarEntry, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { OLD_MAJOR_INVITES, circuitClock, clearWorldCache, skipsEvent, storeWorldResult, worldEventsOf, worldFieldOf, worldInvites, type WorldEvent } from '../src/lib/game/playerCareer/circuit';
import { CHASE_DEPTH, MAJOR_REGIONS, majorInvited, majorRegionOf, majorSlotsOf, regionStanding, regionTotal, upcomingMajor } from '../src/lib/game/playerCareer/majorSlots';
import { majorEntryStage } from '../src/lib/game/playerCareer/live';
import { dropMajorQualifiers, resolveInvitedQualifier } from '../src/lib/game/playerCareer/qualifiers';
import { freezeRanking, rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { career } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
const regionOf = (orgId: string) => majorRegionOf(sceneOrgById.get(orgId)!.region);
const count = (ids: string[]) => Object.fromEntries(MAJOR_REGIONS.map((region) => [region, ids.filter((id) => regionOf(id) === region).length]));
const majors = (state: PlayerCareerState) => worldEventsOf(state, 1).filter((event) => event.format === 'major');
function seasonAt(seed: string, orgId: string): PlayerCareerState {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  return startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [] });
}
const order = rankOrderAt(career('slots', 0), { season: 1, month: 0 });
/** O time na posição `place` da região no começo de 2026. */
const inRegion = (region: string, place: number) => order.filter((id) => regionOf(id) === region)[place - 1];
/** A qualificatória de Major como um save antigo guardava. */
const oldQualifier = (event: WorldEvent, index: number): CalendarEntry => ({ index, name: `${event.name} 2026 · qualificatória Europa`, status: 'UPCOMING', month: event.month, tier: 'B', format: 'bracket8', finalBestOf: 3, kind: 'qualifier', qualifiesFor: event.key });

describe('vagas por região', () => {
  it('primeiro Major de 2026: 17 da Europa, 10 das Américas e 5 da Ásia, cada stage com as vagas dele', () => {
    const state = career('slots', 0);
    const field = worldFieldOf(state, majors(state)[0]).map((slot) => slot.orgId);
    expect(new Set(field).size).toBe(32);
    expect(count(field.slice(0, 8))).toEqual({ eu: 6, am: 1, asia: 1 });
    expect(count(field.slice(8, 16))).toEqual({ eu: 5, am: 3, asia: 0 });
    expect(count(field.slice(16))).toEqual({ eu: 6, am: 6, asia: 4 });
    // Dentro da região, ninguém passa na frente de quem está acima no ranking.
    const ranking = worldInvites(state, majors(state)[0], false).order;
    for (const region of MAJOR_REGIONS) expect(field.filter((id) => regionOf(id) === region)).toEqual(ranking.filter((id) => regionOf(id) === region).slice(0, count(field)[region]));
  });

  it('o Major seguinte dá as vagas pelo resultado do anterior: playoffs valem Stage 3, quem caiu no Stage 3 vale Stage 2', () => {
    const state = career('slots-next', 9);
    const [first, second] = majors(state);
    const pick = (region: string, from: number, amount: number) => order.filter((id) => regionOf(id) === region).slice(from, from + amount);
    const ids = [...pick('eu', 0, 4), ...pick('am', 0, 3), ...pick('asia', 0, 1), ...pick('eu', 4, 6), ...pick('am', 3, 2), ...pick('eu', 10, 16)];
    storeWorldResult(state.seed, {
      key: first.key, season: 1, name: first.name, tier: 'Major', month: first.month, field: [], champion: ids[0], runnerUp: ids[1], mvp: null, topPlayers: [], userPlayed: false,
      placements: ids.map((orgId, index) => ({ orgId, place: index < 1 ? 1 : index < 2 ? 2 : index < 4 ? 3 : index < 8 ? 5 : index < 16 ? 9 : 25 }))
    });
    expect(majorSlotsOf(state, second)).toMatchObject({ stage3: { eu: 4, am: 3, asia: 1 }, stage2: { eu: 6, am: 2, asia: 0 }, stage1: { eu: 6, am: 6, asia: 4 } });
  });

  it('região sem time suficiente passa a vaga para o próximo do ranking geral, sem repetir ninguém', () => {
    const few = order.filter((id) => regionOf(id) !== 'asia').concat(order.filter((id) => regionOf(id) === 'asia').slice(0, 2));
    const field = majorInvited(few, majorSlotsOf(career('slots', 0), majors(career('slots', 0))[0]));
    expect(field).toHaveLength(32);
    expect(new Set(field).size).toBe(32);
  });
});

describe('o seu time', () => {
  it('dentro do corte entra no stage da vaga; fora, não joga', () => {
    const inside = seasonAt('slots-in', inRegion('am', 9));
    const major = inside.calendar!.findIndex((entry) => entry.format === 'major');
    expect(majorEntryStage(inside, major)).toBe('stage1');
    const outside = seasonAt('slots-out', inRegion('am', 14));
    expect(majorEntryStage(outside, outside.calendar!.findIndex((entry) => entry.format === 'major'))).toBeNull();
  });

  it('save antigo: a qualificatória que não começou vira o Major no mesmo lugar; a que está em andamento fica', () => {
    const base = seasonAt('slots-old', inRegion('eu', 24));
    const event = majors(base)[0];
    const at = base.calendar!.findIndex((entry) => entry.name === `${event.name} 2026`);
    const old = { ...base, calendar: base.calendar!.map((entry, index) => (index === at ? oldQualifier(event, at) : entry)) };
    const now = dropMajorQualifiers(old);
    expect(now.calendar![at]).toMatchObject({ index: at, name: `${event.name} 2026`, format: 'major', status: 'UPCOMING' });
    expect(dropMajorQualifiers(now)).toBe(now);
    const running = { ...old, liveEvent: { eventIndex: at, played: {} } };
    expect(dropMajorQualifiers(running)).toBe(running);
    expect(resolveInvitedQualifier(running)).toBe(running);
  });

  it('save antigo: a vaga já ganha na qualificatória continua valendo, no Stage 1', () => {
    const base = seasonAt('slots-won', inRegion('eu', 24));
    const event = majors(base)[0];
    const at = base.calendar!.findIndex((entry) => entry.name === `${event.name} 2026`);
    const won: CalendarEntry = { ...oldQualifier(event, at), status: 'PLAYED', result: { name: 'q', placement: 'Classificado', rating: 1, seriesWins: 2, seriesLosses: 1, skipped: true, orgId: base.orgId } };
    const state = { ...base, calendar: [...base.calendar!.slice(0, at), won, ...base.calendar!.slice(at)].map((entry, index) => ({ ...entry, index })) };
    expect(majorEntryStage(base, at)).toBeNull();
    expect(majorEntryStage(state, at + 1)).toBe('stage1');
    expect(worldFieldOf(state, event)).toHaveLength(32);
  });

  it('save antigo no meio de um Major: a chave segue a regra com que ele começou', () => {
    const base = seasonAt('slots-live', inRegion('eu', 3));
    const event = majors(base)[0];
    const at = base.calendar!.findIndex((entry) => entry.name === `${event.name} 2026`);
    const ranking = rankOrderAt(base, circuitClock(base));
    const old = { ...base, liveEvent: { eventIndex: at, played: {}, ranking } };
    const field = worldFieldOf(old, event);
    expect(field.filter((slot) => slot.via === 'invite').map((slot) => slot.orgId)).toEqual(ranking.slice(0, OLD_MAJOR_INVITES));
    expect(field.filter((slot) => slot.via === 'qualifier')).toHaveLength(8);
    const fresh = freezeRanking(base, at);
    expect(fresh.liveEvent!.vrs).toBe(true);
    expect(worldFieldOf(fresh, event).every((slot) => slot.via === 'invite')).toBe(true);
  });
});

describe('quem está fora joga mais', () => {
  it('time logo abaixo do corte da região não pula campeonato antes do Major; quem está garantido pode pular', () => {
    const state = career('slots-chase', 0);
    const event = worldEventsOf(state, 1).find((item) => item.format !== 'major' && item.month >= 2 && item.month < 6)!;
    const { chasers, order: ranking } = worldInvites(state, event, false);
    const slots = majorSlotsOf(state, majors(state)[0]);
    for (const region of MAJOR_REGIONS) {
      const local = ranking.filter((id) => regionOf(id) === region);
      const cut = regionTotal(slots, region);
      expect(local.filter((id) => chasers.has(id))).toEqual(local.slice(cut, cut + CHASE_DEPTH[region]));
    }
    for (const id of chasers) expect(skipsEvent(state, event, id, 0, chasers)).toBe(false);
    expect(ranking.slice(0, 8).some((id) => chasers.has(id))).toBe(false);
  });

  it('o seu clube, fora do corte e com a vaga ao alcance, marca um campeonato a mais antes do Major, uma vez', () => {
    const base = seasonAt('slots-extra-7', inRegion('am', 13));
    // O calendário já andou até fevereiro.
    const state = { ...base, calendar: base.calendar!.map((entry) => ((entry.month ?? 0) <= 1 ? { ...entry, status: 'PLAYED' as const, result: { name: entry.name, placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1, tier: entry.tier, orgId: base.orgId, month: entry.month } } : entry)) };
    const major = upcomingMajor(state)!;
    const standing = regionStanding(state, major, rankOrderAt(state, circuitClock(state)), state.orgId)!;
    expect(standing.in).toBe(false);
    const next = state.calendar!.find((entry) => entry.status === 'UPCOMING')!;
    const chase = chaseMajor(state);
    expect(chase.name).not.toBeNull();
    const added = chase.state.calendar!.find((entry) => entry.name === chase.name)!;
    expect(added.month!).toBeLessThan(major.month);
    expect(chase.state.calendar).toHaveLength(state.calendar!.length + 1);
    expect(chase.state.calendar!.map((entry) => entry.index)).toEqual(chase.state.calendar!.map((_, index) => index));
    // O próximo do calendário não muda, e os meses seguem em ordem.
    expect(chase.state.calendar![next.index]).toEqual(next);
    const months = chase.state.calendar!.map((entry) => entry.month ?? 0);
    expect(months).toEqual([...months].sort((a, b) => a - b));
    expect(chaseMajor(chase.state).name).toBeNull();
    // Com o Major como a sua meta do ano, cabe mais um.
    const goal = { season: 1, kind: 'major' as const, level: 'puxada' as const, target: 1, text: '', status: 'aberta' as const };
    expect(chaseMajor({ ...chase.state, personalGoal: goal }).name).not.toBeNull();
  });

  it('dentro do corte o clube não marca nada', () => {
    const state = seasonAt('slots-safe', inRegion('am', 2));
    expect(chaseMajor(state).name).toBeNull();
  });
});

describe('país dos times', () => {
  it('BORRACHEIROS e os outros brasileiros sem país na coleta contam como Brasil, nas Américas', () => {
    for (const name of ['BORRACHEIROS', 'Sementes do Mal', 'Underworld']) expect(sceneOrgs.find((org) => org.name === name)).toMatchObject({ country: 'Brazil', region: 'sa' });
  });
});
