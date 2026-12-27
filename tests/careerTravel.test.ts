// Viagem e fuso (travel.ts): cidade, fusos, quanto o corpo sente, as escolhas e o ano em viagens.
import { describe, expect, it } from 'vitest';
import { majorsOf, worldCircuitOf } from '../src/lib/game/playerCareer/calendar';
import { createPlayerCareer, recordEventResult, startSeason, type CalendarEntry, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { blocksLeft } from '../src/lib/game/playerCareer/agenda';
import { dayEdges, dayStops } from '../src/lib/game/playerCareer/dayEvents';
import { chooseLink, chooseWhen, linkReady, whenReady } from '../src/lib/game/playerCareer/tripChoice';
import { baseOf, cityOf, flightHours, homeClock, jetCost, jetLeft, journeyOf, leavesFrom, travelText, travelYear, tripFor, TRAVEL, venueOf, zonesBetween } from '../src/lib/game/playerCareer/travel';

const city = (name: string) => cityOf(name)!;
const season = (): PlayerCareerState => {
  const base = createPlayerCareer({ seed: 'viagem', nick: 'Neo', country: 'Brazil', role: 'rifler', archetype: 'prodigio', age: 20 });
  const state = startSeason({ ...base, orgId: 'furia-2026', drawDone: true, pendingDraw: null, overall: 88 });
  const event = (index: number, name: string, month: number, location: string): CalendarEntry => ({ index, name, month, location, status: 'UPCOMING', tier: 'S', format: 'swiss16', finalBestOf: 5 });
  return { ...state, calendar: [event(0, 'Colônia Cup', 3, 'Colônia, Alemanha'), event(1, 'Xangai Cup', 4, 'Xangai, China'), event(2, 'Rio Cup', 8, 'Rio de Janeiro, Brasil'), event(3, 'Rede Cup', 9, 'Barcelona, Espanha (online)')] };
};
const deep = { name: 'Colônia Cup', placement: 'Vice', rating: 1.2, seriesWins: 5, seriesLosses: 1, orgId: 'furia-2026' };

describe('viagem e fuso', () => {
  it('toda sede do circuito tem cidade; online, híbrido e rotativo não viajam', () => {
    for (let year = 2026; year < 2046; year++) for (const event of [...worldCircuitOf(year), ...majorsOf(year)]) {
      if (event.location && !/online|híbrid|rotativ/i.test(event.location)) expect(cityOf(event.location), event.location).not.toBeNull();
    }
    for (const place of ['Barcelona, Espanha (online)', 'Malta (híbrido)', 'Local rotativo', 'Europe', undefined]) expect(cityOf(place)).toBeNull();
  });

  it('calendário antigo, sem o local escrito, acha a cidade pelo nome', () => {
    expect(venueOf({ name: 'Intel Extreme Masters Rio 2026' })?.name).toBe('Rio de Janeiro');
    expect(venueOf({ name: 'Intel Extreme Masters Rio 2029', location: 'Lisboa, Portugal' })?.name).toBe('Lisboa');
    expect(venueOf({ name: 'BLAST Bounty Winter 2026' })).toBeNull();
  });

  it('conta os fusos para o lado certo, com horário de verão', () => {
    expect(zonesBetween(baseOf('furia-2026'), city('Colônia'), 2026, 6)).toBe(5);
    expect(zonesBetween(baseOf('furia-2026'), city('Colônia'), 2026, 1)).toBe(4);
    expect(zonesBetween(city('Paris'), city('Atlanta'), 2026, 6)).toBe(-6);
    expect(Math.abs(zonesBetween(city('Sydney'), city('São Paulo'), 2026, 6))).toBeLessThanOrEqual(12);
  });

  it('para leste demora mais, e os dias curam', () => {
    // 6 fusos: mais de 8 dias para leste, uns 5 para oeste. 9 fusos: mais de 12 e menos de 8.
    expect(jetLeft(6, 8)).toBeGreaterThan(0); expect(jetLeft(-6, 6)).toBe(0);
    expect(jetLeft(9, 12)).toBeGreaterThan(0); expect(jetLeft(-9, 8)).toBe(0);
    for (let day = 0; day < 14; day++) expect(jetCost(9, day + 1)).toBeLessThanOrEqual(jetCost(9, day));
    for (let zones = -12; zones <= 12; zones++) for (let day = 0; day < 20; day++) { expect(jetCost(zones, day)).toBeGreaterThanOrEqual(0); expect(jetCost(zones, day)).toBeLessThanOrEqual(TRAVEL.max); }
    expect(jetCost(2, 0)).toBe(0);
  });

  it('o fuso entra na força do dia, dos dois lados', () => {
    const state = season();
    expect(dayEdges(state, { against: 'x', jet: { us: 0.5 } }).us).toBeCloseTo(dayEdges(state, { against: 'x' }).us - 0.5);
    expect(dayEdges(state, { against: 'x', jet: { them: 0.4 } }).them).toBeCloseTo(-0.4);
  });

  it('fuso forte abre a tela do dia até em campeonato pequeno', () => {
    const state = season();
    const small = { ...state, calendar: state.calendar!.map((entry) => ({ ...entry, tier: 'A' as const })) };
    expect(dayStops(small, 0, { against: 'x' })).toBe(false);
    expect(dayStops(small, 0, { against: 'x', jet: { us: 0.2 } })).toBe(false);
    expect(dayStops(small, 0, { against: 'x', jet: { us: 0.4 } })).toBe(true);
  });

  it('em casa são outras horas; online não mostra', () => {
    const state = season();
    expect(homeClock(state, state.calendar![0], 11 * 60)).toBe(7 * 60);
    expect(homeClock(state, state.calendar![1], 8 * 60)).toBe(21 * 60);
    expect(homeClock(state, state.calendar![2], 11 * 60)).toBeNull();
    expect(homeClock(state, state.calendar![3], 11 * 60)).toBeNull();
  });

  it('quando viajar: uma vez, só para longe, e ir antes gasta bloco', () => {
    const state = season();
    expect(whenReady(state)?.zones).toBe(4);
    const early = chooseWhen(state, 'cedo').state;
    expect(blocksLeft(early)).toBe(blocksLeft(state) - 1);
    expect(tripFor(early, state.calendar![0]).when).toBe('cedo');
    expect(whenReady(early)).toBeNull();
    expect(chooseWhen(early, 'casa').state).toBe(early);
    const near = { ...state, calendar: state.calendar!.slice(2) };
    expect(whenReady(near)).toBeNull();
  });

  it('emendar: só depois de ir longe, e sai da cidade do campeonato', () => {
    const state = season();
    const played = recordEventResult(state, 0, deep);
    expect(played.calendar![0].result!.location).toBe('Colônia, Alemanha');
    expect(linkReady(recordEventResult(state, 0, { ...deep, placement: 'Fase suíça' }))).toBeNull();
    expect(linkReady(played)?.to.name).toBe('Xangai');
    const straight = chooseLink(played, 'direto').state;
    expect(leavesFrom(straight, straight.calendar![1]).name).toBe('Colônia');
    expect(journeyOf(straight, straight.calendar![1])!.zones).toBe(6);
    expect(linkReady(straight)).toBeNull();
    const home = chooseLink(played, 'casa');
    expect(leavesFrom(home.state, home.state.calendar![1]).name).toBe('São Paulo');
    expect(home.state.fatigue).toBe((played.fatigue ?? 0) + 4);
    // Quatro meses depois não dá para emendar.
    expect(linkReady(recordEventResult({ ...straight, liveEvent: null }, 1, { ...deep, name: 'Xangai Cup' }))).toBeNull();
  });

  it('o ano em viagens soma ida e volta, e emendar encurta', () => {
    const state = season();
    const results = [{ ...deep, location: 'Colônia, Alemanha' }, { ...deep, name: 'Xangai Cup', location: 'Xangai, China' }, { ...deep, name: 'Rede Cup', location: 'Barcelona, Espanha (online)' }];
    const year = travelYear(state, 1, results, 'furia-2026');
    expect(year).toMatchObject({ cities: 2, countries: 2, longest: { city: 'Xangai' } });
    expect(year.hours).toBe(Math.round(2 * flightHours(city('São Paulo'), city('Colônia')) + 2 * flightHours(city('São Paulo'), city('Xangai'))));
    expect(travelYear({ ...state, trips: { '1:Xangai Cup': { link: 'direto' } } }, 1, results, 'furia-2026').hours).toBeLessThan(year.hours);
    expect(travelText(year)).toContain('2 cidades em 2 países');
    expect(travelText(travelYear(state, 1, [deep], 'furia-2026'))).toBeNull();
  });
});
