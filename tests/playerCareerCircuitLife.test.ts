// tests/playerCareerCircuitLife.test.ts
// O circuito de cada carreira: campeonato grande muda de cidade ou dá lugar a um novo, sempre com notícia. Major não muda.
import { describe, expect, it } from 'vitest';
import { worldCircuitOf } from '../src/lib/game/playerCareer/calendar';
import { circuitClock, worldEventByName, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { circuitChanges, NEW_EVENTS, registerCircuitLife, worldCircuitIn } from '../src/lib/game/playerCareer/circuitLife';
import { hostCountry } from '../src/lib/game/playerCareer/crowd';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { mainEntryOf } from '../src/lib/game/playerCareer/qualifiers';
import { registerWorldGates } from '../src/lib/game/playerCareer/squad';

const SEEDS = Array.from({ length: 30 }, (_, index) => `sede-${index}`);
const YEARS = [2027, 2028, 2029, 2030, 2031, 2032];
for (const seed of SEEDS) registerCircuitLife(seed, 2027);
const all = SEEDS.flatMap((seed) => YEARS.flatMap((year) => circuitChanges(seed, year).map((change) => ({ seed, change }))));

describe('o circuito muda de ano para ano', () => {
  it('a vaga continua a mesma: mês, tier, formato e ordem', () => {
    for (const seed of SEEDS) for (const year of YEARS) {
      const shape = (events: ReturnType<typeof worldCircuitOf>) => events.map((event) => [event.month, event.tier, event.format, event.finalBestOf]);
      expect(shape(worldCircuitIn(seed, year))).toEqual(shape(worldCircuitOf(year)));
      expect(new Set(worldCircuitIn(seed, year).map((event) => event.name)).size).toBe(worldCircuitOf(year).length);
    }
  });

  it('Major nunca é cancelado nem muda por aqui', () => {
    for (const seed of SEEDS) for (const year of YEARS) expect(worldCircuitIn(seed, year).filter((event) => event.tier === 'Major')).toEqual(worldCircuitOf(year).filter((event) => event.tier === 'Major'));
  });

  it('uma ou duas trocas de cidade por ano, e um campeonato novo a cada dois ou três anos', () => {
    const years = SEEDS.length * YEARS.length;
    const moves = all.filter(({ change }) => change.kind === 'cidade').length / years;
    const born = all.filter(({ change }) => change.kind === 'novo').length / years;
    expect(moves).toBeGreaterThanOrEqual(1);
    expect(moves).toBeLessThan(2);
    expect(born).toBeGreaterThan(0.25);
    expect(born).toBeLessThan(0.55);
  });

  it('o campeonato novo tem nome inventado, e a sede é uma cidade que o jogo conhece', () => {
    const real = new Set(YEARS.flatMap((year) => worldCircuitOf(year).map((event) => event.name)));
    expect(NEW_EVENTS.filter((name) => real.has(name))).toEqual([]);
    for (const { change } of all) {
      expect(hostCountry(change.now.location), change.now.location).not.toBeNull();
      expect(change.now.location).not.toBe(change.before.location);
      if (change.kind === 'novo') expect(NEW_EVENTS).toContain(change.now.name);
    }
  });

  it('o nome com a cidade acompanha a sede', () => {
    const renamed = all.filter(({ change }) => change.kind === 'cidade' && /^(Intel Extreme Masters|PGL) /.test(change.before.name));
    expect(renamed.length).toBeGreaterThan(0);
    for (const { change } of renamed) expect(change.now.name.endsWith(change.now.location.split(',')[0])).toBe(true);
  });

  it('save antigo, sem a trava, joga o circuito de sempre', () => {
    expect(worldCircuitIn('sede-antiga', 2030)).toBe(worldCircuitOf(2030));
  });
});

describe('na carreira', () => {
  // Uma carreira com campeonato novo na 2ª temporada.
  const seed = SEEDS.find((one) => circuitChanges(one, 2027).some((change) => change.kind === 'novo'))!;
  const changes = circuitChanges(seed, 2027);
  const start = createPlayerCareer({ seed, nick: 'zz', country: 'Brazil', role: 'rifler' });
  registerWorldGates(start);

  it('o calendário, o mundo e a qualificatória usam o nome e a sede do ano', () => {
    const born = changes.find((change) => change.kind === 'novo')!;
    const event = worldEventByName(start, 2, `${born.now.name} 2027`)!;
    expect(event).not.toBeNull();
    expect(worldEventByName(start, 2, `${born.before.name} 2027`)).toBeNull();
    expect(mainEntryOf(start, event)).toMatchObject({ name: `${born.now.name} 2027`, location: born.now.location });
    expect(worldEventsOf(start, 1).map((one) => one.name)).toEqual(worldCircuitOf(2026).map((one) => one.name));
    const season = startSeason({ ...start, seasonNumber: 2, year: 2027, orgId: 'vitality-2026', pendingDraw: null, drawDone: true } as PlayerCareerState);
    const names = new Set(worldEventsOf(start, 2).map((one) => `${one.name} 2027`));
    const events = season.calendar!.filter((entry) => (entry.kind ?? 'event') === 'event');
    expect(events.length).toBeGreaterThan(5);
    expect(events.filter((entry) => !names.has(entry.name)).map((entry) => entry.name)).toEqual([]);
  });

  it('toda mudança vira notícia em janeiro', () => {
    const season = startSeason({ ...start, seasonNumber: 2, year: 2027, orgId: 'vitality-2026', pendingDraw: null, drawDone: true } as PlayerCareerState);
    const state = { ...season, calendar: season.calendar!.map((entry) => ((entry.month ?? 12) <= 2 ? { ...entry, status: 'PLAYED' as const } : entry)) } as PlayerCareerState;
    expect(circuitClock(state).month).toBeGreaterThanOrEqual(1);
    const news = careerNews(state, null, true).filter((item) => item.key.startsWith('sede:2:'));
    expect(news).toHaveLength(changes.length);
    for (const change of changes) {
      const item = news.find((one) => one.key.endsWith(change.slot))!;
      expect(item.month).toBe(1);
      expect(`${item.title} ${item.text}`).toContain(change.now.location.split(',')[0]);
      expect(`${item.title} ${item.text}`).not.toMatch(/—|undefined/);
    }
  });
});
