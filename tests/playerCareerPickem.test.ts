// tests/playerCareerPickem.test.ts
// Palpites do Major (só medalha), autógrafos, comparação e evolução: leitura do que aconteceu, nada do futuro.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { comparePlayers, CURVE_MONTHS, ratingCurve } from '../src/lib/game/playerCareer/compare';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { majorStickers, medalCount, medalOf, pickBoard, savePick, settlePicks } from '../src/lib/game/playerCareer/pickem';
import { career, line, log, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
const majorOf = (state: PlayerCareerState) => worldEventsOf(state, 1).find((event) => event.format === 'major')!;
const at = (state: PlayerCareerState, month: number): PlayerCareerState => ({ ...state, calendar: [{ index: 0, name: 'Copa do teste', status: 'UPCOMING', month: month + 1 }] });

describe('palpites do Major', () => {
  it('abre antes do Major, com os convidados de hoje, e fecha depois dele', () => {
    const state = career('pick', 1);
    const board = pickBoard(state)!;
    expect(board.event).toBe(majorOf(state).name);
    expect(board.teams).toHaveLength(majorOf(state).invites);
    expect(pickBoard(career('pick', 12))).toBeNull();
    expect(pickBoard({ ...state, calendar: null })).toBeNull();
    const live = { ...state, calendar: [{ index: 0, name: 'Major', status: 'UPCOMING', format: 'major', month: majorOf(state).month }], liveEvent: { eventIndex: 0 } } as unknown as PlayerCareerState;
    expect(pickBoard(live)).toBeNull();
  });

  it('só guarda palpite completo, e trocar não duplica', () => {
    const state = career('pick-save', 1);
    const ids = pickBoard(state)!.teams.map((team) => team.orgId);
    expect(savePick(state, ids.slice(0, 3), ids[0])).toBe(state);
    expect(savePick(state, ids.slice(0, 4), ids[7])).toBe(state);
    expect(savePick(state, [ids[0], ids[0], ids[1], ids[2]], ids[0])).toBe(state);
    const twice = savePick(savePick(state, ids.slice(0, 4), ids[0]), ids.slice(1, 5), ids[1]);
    expect(twice.pickem).toHaveLength(1);
    expect(pickBoard(twice)!.pick!.champion).toBe(ids[1]);
  });

  it('confere só quando o Major termina, dá a medalha uma vez e ela vira notícia', () => {
    const state = career('pick-settle', 1);
    const event = majorOf(state);
    const ids = pickBoard(state)!.teams.map((team) => team.orgId);
    const picked = savePick(state, ids.slice(0, 4), ids[0]);
    expect(settlePicks(picked)).toBe(picked);
    const later = at(picked, event.month);
    played(later, event, ids[0], { placements: [ids[0], ids[1], ids[2], ids[9]].map((orgId, index) => ({ orgId, place: Math.min(3, index + 1) })) });
    // O resultado já calculado do mundo não vaza: no mês de antes o palpite continua em aberto.
    expect(settlePicks(at(picked, event.month - 1)).pickem![0].medal).toBeUndefined();
    const done = settlePicks(later);
    expect([done.pickem![0].hits, done.pickem![0].champ, done.pickem![0].medal]).toEqual([3, true, 'ouro']);
    expect(settlePicks(done)).toBe(done);
    expect(medalCount(done)).toEqual({ ouro: 1, prata: 0, bronze: 0 });
    expect([done.money, done.fame, done.morale]).toEqual([picked.money, picked.fame, picked.morale]);
    const item = careerNews(done).find((news) => news.kind === 'palpite')!;
    expect(item.text).toBe(`Você acertou 3 dos 4 semifinalistas do ${event.name} 2026, e o campeão.`);
  });

  it('as medalhas', () => {
    expect([medalOf(4, true), medalOf(3, true), medalOf(1, true), medalOf(3, false), medalOf(2, false), medalOf(1, false)]).toEqual(['ouro', 'ouro', 'prata', 'prata', 'bronze', null]);
  });
});

describe('autógrafos', () => {
  it('um por Major jogado, do mais novo ao mais velho; quem não se classificou não tem', () => {
    const past = log(1, [mine('Major A 2026', { tier: 'Major', placement: 'Stage 2' }), mine('Major B 2026', { tier: 'Major', placement: 'Não classificado', skipped: true }), mine('Copa', { tier: 'S' })]);
    const state = career('sticker', 6, { seasonNumber: 2, history: [past], calendar: [{ index: 0, name: 'Major C 2027', status: 'PLAYED', month: 6, result: mine('Major C 2027', { tier: 'Major', placement: 'Campeão' }) }] });
    expect(majorStickers(state).map((item) => [item.event, item.year, item.champion])).toEqual([['Major C', 2027, true], ['Major A', 2026, false]]);
  });
});

describe('comparação e evolução', () => {
  const world = () => {
    const state = career('compare', 3, { calendar: [
      { index: 0, name: 'Copa A', status: 'PLAYED', month: 2, result: mine('Copa A', { month: 2, rating: 1.2, me: line({ rounds: 200, kills: 150, deaths: 120, damage: 16000, kastRounds: 150, maps: 8 }) }) },
      { index: 1, name: 'Copa B', status: 'UPCOMING', month: 4 }
    ] });
    const lines = Array.from({ length: 60 }, (_, index) => ({ nick: `p${index}`, orgId: sceneOrgs[index % 12].id, rating: 0.8 + index / 100, rounds: 200, s: line({ rounds: 200, kills: 100 + index, deaths: 130, damage: 12000 + index * 60, kastRounds: 130, maps: 8 }) }));
    played(state, worldEventsOf(state, 1)[0], sceneOrgs[0].id, { lines: lines as never });
    return state;
  };

  it('abre com você contra o maior rating, e trocar os lados inverte quem leva a melhor', () => {
    const state = world();
    const view = comparePlayers(state, null, null)!;
    expect([view.sides[0].nick, view.sides[0].you, view.sides[1].nick]).toEqual(['tester', true, 'p59']);
    expect(view.numbers[0]).toMatchObject({ label: 'Rating', values: ['1.20', '1.39'], best: 1 });
    expect(view.notes).toHaveLength(7);
    const swapped = comparePlayers(state, 'p59', 'tester')!;
    expect(swapped.numbers[0].best).toBe(0);
    expect(comparePlayers(state, 'p3', 'p3')!.sides[1].nick).not.toBe('p3');
    expect(comparePlayers(career('empty', 1), null, null)).toBeNull();
  });

  it('o gráfico junta o mês, separa as temporadas e não conta banco nem qualificatória', () => {
    const many = Array.from({ length: 12 }, (_, index) => mine(`Copa ${index}`, { month: index + 1, rating: 1 }));
    const state = career('curve', 3, { seasonNumber: 2, year: 2027, history: [log(1, many)], calendar: [
      { index: 0, name: 'A', status: 'PLAYED', month: 2, result: mine('A', { month: 2, rating: 1.1 }) }, { index: 1, name: 'B', status: 'PLAYED', month: 2, result: mine('B', { month: 2, rating: 1.3 }) },
      { index: 2, name: 'C', status: 'PLAYED', month: 3, result: mine('C', { month: 3, benched: true, rating: 0.2 }) }, { index: 3, name: 'Q', status: 'PLAYED', kind: 'qualifier', month: 3, result: mine('Q', { month: 3, rating: 0.3 }) }
    ] });
    const curve = ratingCurve(state);
    expect(curve.months.at(-1)).toEqual({ label: 'Fev 2027', rating: 1.2, events: 2 });
    expect(curve.months.length).toBeLessThanOrEqual(CURVE_MONTHS);
    expect(curve.seasons.map((point) => [point.label, point.rating, point.events])).toEqual([['2026', 1, 12], ['2027', 1.2, 2]]);
    expect(ratingCurve(career('new', 1))).toEqual({ months: [], seasons: [] });
  });
});
