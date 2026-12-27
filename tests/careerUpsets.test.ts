// tests/careerUpsets.test.ts
// Notícia de quem derrubou quem: o seu time contra os primeiros do mundo, durante e depois do campeonato.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { flopsOf, ownUpsets } from '../src/lib/game/playerCareer/upsets';
import { career, match, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
const order = ['um', 'dois', 'tres', 'quatro', 'cinco', 'eu', ...Array.from({ length: 20 }, (_, index) => `t${index}`)];
const rank = (orgId: string) => order.indexOf(orgId) + 1 || 999;
const game = (opponent: string, won: boolean, phase = 'semifinal') => ({ opponent, won, phase, score: won ? '2-1' : '0-2' });

describe('quem derrubou quem', () => {
  it('6º que vence o 1º vira notícia; vencer o 5º, não', () => {
    expect(ownUpsets([game('um', true)], 'eu', rank)).toMatchObject([{ kind: 'venceu', mine: 6, theirs: 1 }]);
    expect(ownUpsets([game('cinco', true), game('um', false)], 'eu', rank)).toEqual([]);
  });
  it('o top 5 que cai para um time bem abaixo também', () => {
    expect(ownUpsets([game('t9', false)], 'dois', rank)).toMatchObject([{ kind: 'caiu', mine: 2 }]);
    expect(ownUpsets([game('eu', false)], 'dois', rank)).toEqual([]);
    expect(ownUpsets([game('t3', false)], 'um', rank)).toEqual([]);
  });
  it('favorito que sai cedo do Major', () => {
    const places = [{ orgId: 'um', place: 9 }, { orgId: 'cinco', place: 17 }, { orgId: 'eu', place: 9 }, { orgId: 'dois', place: 1 }];
    expect(flopsOf('Major', 32, places, rank).map((flop) => flop.orgId)).toEqual(['um', 'cinco']);
    expect(flopsOf('A', 16, places, rank)).toEqual([]);
  });
  it('sai com o campeonato ainda rolando, só com a série terminada', () => {
    const base = career('upset-live', 3);
    const entry = base.calendar!.find((item) => item.status === 'UPCOMING')!;
    const ranking = ['um', 'dois', 'tres', 'quatro', 'cinco', base.orgId];
    const top = rankOrderAt(base, { season: 1, month: 0 }).find((orgId) => orgId !== base.orgId)!;
    ranking[0] = top;
    const series = (winnerId: string) => ({ teamA: { id: 'user' }, teamB: { id: top }, winnerId, scoreA: 2, scoreB: 1, phase: 'semifinal' });
    const news = (winnerId: string) => careerNews({ ...base, liveEvent: { eventIndex: entry.index, ranking, played: { s: series(winnerId) } } } as never).filter((item) => item.key.startsWith('gigante:'));
    expect(news('user')).toHaveLength(1);
    expect(news('user')[0].title).toContain('derruba o número 1');
    expect(news('user')[0].text).toContain('Vitória por 2 a 1');
    expect(news('')).toEqual([]);
  });
  it('o número 1 eliminado por outro time também sai', () => {
    const state = career('upset-world', 2);
    const event = worldEventsOf(state, 1)[0];
    const ranks = rankOrderAt(state, { season: 1, month: 0 });
    played(state, event, ranks[1], { facts: { matches: [match(ranks[10], ranks[0])], maps: {} } });
    expect(careerNews(state).filter((item) => item.key.startsWith('gigante:')).map((item) => item.orgId)).toEqual([ranks[10]]);
  });
});
