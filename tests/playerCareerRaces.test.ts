// tests/playerCareerRaces.test.ts
// A corrida para o Major, o tempo no topo, o retrospecto contra cada time e a ficha de 7 notas.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import type { PlayerCareerState, TournamentResult } from '../src/lib/game/playerCareer/engine';
import { bigGames, formerTeams, headToHead } from '../src/lib/game/playerCareer/headToHead';
import { fiveOf } from '../src/lib/game/playerCareer/honors';
import { mySheet, SHEET_NOTES } from '../src/lib/game/playerCareer/playerSheet';
import { majorRace, titleThatCovers, topStreak } from '../src/lib/game/playerCareer/races';
import { rankOrderAt, teamRanking } from '../src/lib/game/playerCareer/ranking';
import { career, line, log, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
/** Os seus campeonatos da temporada de agora, já jogados, e um por jogar. */
const year = (...results: TournamentResult[]): PlayerCareerState['calendar'] => [
  ...results.map((result, index) => ({ index, name: result.name, status: 'PLAYED' as const, month: result.month, result })), { index: results.length, name: 'Copa do teste', status: 'UPCOMING' as const, month: 4 }
];
const orgAt = (seed: string, position: number) => rankOrderAt(career(seed, 0), { season: 1, month: 0 })[position - 1];

describe('corrida para o Major', () => {
  it('a linha de corte é a dos convites do próprio Major, com o líder e os vizinhos', () => {
    const state = career('race-cut', 2, { orgId: orgAt('race-cut', 10) });
    const race = majorRace(state)!;
    const event = worldEventsOf(state, 1).find((item) => item.format === 'major')!;
    expect(race).toMatchObject({ event: event.name, month: event.month, invites: event.invites, qualifierSlots: event.qualifierSlots, year: 2026 });
    expect(race.rows[0].rank).toBe(1);
    expect(race.rows.filter((row) => row.in).at(-1)!.rank).toBe(event.invites);
    expect(race.rows.find((row) => !row.in)!.rank).toBe(event.invites + 1);
    expect(race.rows.filter((row) => row.mine).map((row) => row.rank)).toEqual([10]);
    expect(race.mine).toMatchObject({ rank: 10, in: true });
  });

  it('fora da linha diz quantos pontos passam o último convidado', () => {
    const state = career('race-out', 2, { orgId: orgAt('race-out', 40) });
    const race = majorRace(state)!;
    const ranking = teamRanking(state, { season: 1, month: 2 });
    expect(race.mine!.in).toBe(false);
    expect(ranking[race.mine!.rank - 1].points + race.mine!.points).toBeGreaterThan(ranking[race.invites - 1].points);
    expect(race.rows.at(-1)).toMatchObject({ mine: true, gap: true });
  });

  it('depois do último Major do ano a corrida é a do ano que vem, e a lan house não tem linha', () => {
    const state = career('race-next', 12, { orgId: 'lan-house' });
    expect(majorRace(state)).toMatchObject({ year: 2027, mine: null });
  });

  it('o título mais barato que cobre a diferença', () => {
    expect(titleThatCovers(1)).toContain('Tier C');
    expect(titleThatCovers(9e9)).toBeNull();
  });
});

describe('número 1', () => {
  it('conta os meses no topo e avisa quando a conta já começou com ele lá', () => {
    const state = career('top-months', 3);
    expect(topStreak(state)).toMatchObject({ orgId: orgAt('top-months', 1), months: 3, atLeast: true });
    expect(topStreak(state)!.lead).toBeGreaterThanOrEqual(0);
  });

  it('usa os topos guardados no diário', () => {
    const [first, second] = [orgAt('top-log', 1), orgAt('top-log', 2)];
    const state = career('top-log', 2, { seasonNumber: 2, year: 2027 });
    const now = topStreak(state)!;
    const other = now.orgId === first ? second : first;
    const tops = [...Array(10).fill(other), now.orgId, now.orgId];
    expect(topStreak({ ...state, worldLog: [{ season: 1, year: 2026, ranking: [], tops, leaders: [], records: [] }] })).toMatchObject({ months: 4, atLeast: false });
  });
});

describe('retrospecto', () => {
  const old = sceneOrgs[0];
  const rival = sceneOrgs[1];
  const state = career('h2h', 4, {
    seasonNumber: 2, year: 2027, history: [log(1, [mine('A', { opponents: [{ team: rival.name, won: true, score: '2-0' }, { team: rival.name, won: false, score: '1-2' }] })])],
    calendar: year(mine('B', { opponents: [{ team: rival.name, won: true, score: '2-1' }, { team: old.name, won: false, score: '0-2' }] }))
  });

  it('soma vitórias e derrotas, guarda a última série e marca o ex-time', () => {
    const [first, second] = headToHead(state);
    expect(first).toEqual({ team: rival.name, won: 2, lost: 1, last: { event: 'B', year: 2027, won: true, score: '2-1' }, former: false });
    expect(second).toMatchObject({ team: old.name, won: 0, lost: 1, former: true });
    expect([...formerTeams(state)]).toEqual([old.name]);
  });

  it('jogo grande pesa pelos rounds e some em save antigo', () => {
    expect(bigGames(state)).toEqual([]);
    const with2 = { ...state, calendar: year(mine('B', { big: { all: [100, 1], playoff: [50, 1.2] } }), mine('C', { big: { all: [300, 1.2] } })) };
    expect(bigGames(with2)).toEqual([{ label: 'Todos os jogos', rounds: 400, rating: 1.15 }, { label: 'Mata-mata', rounds: 50, rating: 1.2 }]);
  });
});

describe('ficha de 7 notas', () => {
  const world = (seed: string, me: Parameters<typeof line>[0]) => {
    const state = career(seed, 3, { calendar: year(mine('A', { me: line({ rounds: 200, ...me }) })) });
    const teams = rankOrderAt(state, { season: 1, month: 0 }).slice(0, 16);
    const lines = teams.flatMap((orgId, team) => fiveOf(state, 1, orgId).map((nick, seat) => ({
      nick, orgId, rating: 1, rounds: 200, s: line({ rounds: 200, kills: 100 + team * 5 + seat, damage: 14000 + team * 100, tradeKills: 10 + seat, awpKills: seat === 1 ? 60 : 0 })
    })));
    played(state, worldEventsOf(state, 1)[0], teams[0], { lines });
    return state;
  };

  it('nota alta para quem passa o mundo, baixa para quem fica atrás, com a média da função', () => {
    const top = mySheet(world('sheet-top', { kills: 300, damage: 30000, triples: 30, tradeKills: 40 }))!;
    expect(top.notes.map((note) => note.key)).toEqual(SHEET_NOTES.map((note) => note.key));
    const value = (key: string) => top.notes.find((note) => note.key === key)!;
    expect(value('fogo').value).toBe(100);
    expect(value('troca').value).toBe(100);
    for (const note of top.notes) { expect(note.value).toBeGreaterThanOrEqual(0); expect(note.value).toBeLessThanOrEqual(100); }
    clearWorldCache();
    expect(mySheet(world('sheet-low', { kills: 40, damage: 5000, tradeKills: 1 }))!.notes.find((note) => note.key === 'fogo')!.value).toBeLessThan(20);
  });

  it('sem rounds ou sem mundo para comparar não inventa nota', () => {
    expect(mySheet(world('sheet-few', { rounds: 40 }))).toBeNull();
    expect(mySheet(career('sheet-none', 3, { calendar: year(mine('A', { me: line({ rounds: 300, kills: 200 }) })) }))).toBeNull();
  });
});
