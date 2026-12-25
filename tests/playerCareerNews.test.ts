// tests/playerCareerNews.test.ts
// As notícias (news.ts): só o que aconteceu, até o relógio, sem travessão, sem aspas e sem nada do futuro.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { sceneOrgById, sceneOrgs } from '../src/lib/game/playerCareer/data';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import type { EventMatch } from '../src/lib/game/playerCareer/eventStats';
import { fiveOf } from '../src/lib/game/playerCareer/honors';
import { MARKET_KEPT, NEWS_MONTHS, careerNews, coverOf, filterNews } from '../src/lib/game/playerCareer/news';
import { rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { career, line, log, match, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());

describe('notícias do mundo', () => {
  it('zebra: fora do top 20 elimina um do top 5, e só ela', () => {
    const state = career('news-upset', 2);
    const event = worldEventsOf(state, 1)[0];
    const order = rankOrderAt(state, { season: 1, month: 0 });
    played(state, event, order[0], { facts: { matches: [match(order[30], order[2]), match(order[10], order[1])], maps: {} } });
    const upsets = careerNews(state).filter((item) => item.kind === 'zebra');
    expect(upsets).toHaveLength(1);
    expect(upsets[0].text).toBe('O 31º do mundo tirou o 3º nas quartas: 2 a 1.');
    expect(upsets[0].orgId).toBe(order[30]);
  });

  it('virada comum só na final; a histórica, em qualquer fase', () => {
    const state = career('news-comeback', 2);
    const event = worldEventsOf(state, 1)[0];
    const [a, b] = rankOrderAt(state, { season: 1, month: 0 });
    const back = (from: string): EventMatch['back'] => ({ orgId: a, map: 'mirage', from, to: '13-11' });
    const titles = (matches: EventMatch[]) => {
      played(state, event, a, { facts: { matches, maps: {} } });
      return careerNews({ ...state }).filter((item) => item.kind === 'virada').map((item) => item.title);
    };
    expect(titles([match(a, b, { back: back('4-10') })])).toEqual([]);
    expect(titles([match(a, b, { phase: 'final', back: back('4-10') })])).toEqual([`Virada: ${sceneOrgById.get(a)!.name} sai de 4-10`]);
    expect(titles([match(a, b, { back: back('1-10') })])).toEqual([`Virada histórica: ${sceneOrgById.get(a)!.name} sai de 1-10`]);
  });

  it('sequência de mapas atravessa campeonatos e zera na derrota', () => {
    const state = career('news-streak', 3);
    const events = worldEventsOf(state, 1).filter((event) => event.month <= 3);
    const top = rankOrderAt(state, { season: 1, month: 0 })[0];
    played(state, events[0], top, { facts: { matches: [], maps: { [top]: 'WWWWWWWW' } } });
    played(state, events[1], top, { facts: { matches: [], maps: { [top]: 'WWWWWWWW' } } });
    expect(careerNews(state).filter((item) => item.kind === 'sequencia').map((item) => item.title)).toEqual([`${sceneOrgById.get(top)!.name} não perde há 16 mapas`]);
    played(state, events[1], top, { facts: { matches: [], maps: { [top]: 'LWWWWWWW' } } });
    expect(careerNews({ ...state }).filter((item) => item.kind === 'sequencia')).toEqual([]);
  });

  it('nada do futuro, nada mais velho que a janela, e o cache antigo sem fatos abre', () => {
    const state = career('news-window', 3);
    const events = worldEventsOf(state, 1);
    const top = rankOrderAt(state, { season: 1, month: 0 })[0];
    for (const event of events) played(state, event, top);
    const now = careerNews(state);
    expect(now.length).toBeGreaterThan(0);
    expect(Math.max(...now.map((item) => item.month))).toBeLessThanOrEqual(3);
    const late = careerNews(career('news-window', 11));
    expect(Math.min(...late.map((item) => item.month))).toBeGreaterThan(11 - NEWS_MONTHS);
  });

  it('o resumo do mês junta os títulos do mesmo time e usa o nome do mês', () => {
    const state = career('news-month', 12);
    const top = rankOrderAt(state, { season: 1, month: 0 })[0];
    const events = worldEventsOf(state, 1);
    const month = events.find((event) => event.month > 6 && events.filter((other) => other.month === event.month).length > 1)!.month;
    const names = events.filter((event) => event.month === month).map((event) => event.name);
    for (const event of events) played(state, event, top);
    const summary = careerNews(state).find((item) => item.kind === 'mes' && item.month === month)!;
    expect(summary.title).toMatch(/^(Julho|Agosto|Setembro|Outubro|Novembro|Dezembro) em resumo$/);
    expect(summary.text.match(new RegExp(sceneOrgById.get(top)!.name, 'g'))!.length).toBeLessThanOrEqual(2);
    for (const name of names) expect(summary.text).toContain(name);
    // Mês sem campeonato no mundo também tem notícia: nenhum dos 6 fica vazio.
    expect(new Set(careerNews(state).map((item) => item.month))).toEqual(new Set([7, 8, 9, 10, 11, 12]));
  });

  it('o mercado da virada: as mais pesadas, até o limite', () => {
    const state = career('news-market', 0, { seasonNumber: 2, year: 2027, history: [log(1, [])] });
    const market = careerNews(state).filter((item) => item.kind === 'mercado');
    expect(market.length).toBeGreaterThan(0);
    expect(market.filter((item) => !item.filters.includes('time')).length).toBeLessThanOrEqual(MARKET_KEPT);
  });

  it('texto direto: sem travessão e sem aspas; a capa é a mais pesada das novas; o filtro separa', () => {
    const state = career('news-text', 6);
    const order = rankOrderAt(state, { season: 1, month: 0 });
    for (const event of worldEventsOf(state, 1)) played(state, event, order[event.index % 3], { mvp: { nick: 'donk', orgId: order[0], rating: 1.3 } });
    const items = careerNews(state);
    for (const item of items) for (const text of [item.title, item.text, ...item.numbers.flat()]) expect(text).not.toMatch(/—|--|["“”«»]|undefined|NaN/);
    expect(coverOf(items)!.title).toBe(`${sceneOrgById.get(order[worldEventsOf(state, 1).find((event) => event.tier === 'Major')!.index % 3])!.name} é campeão`);
    expect(filterNews(items, 'premios').every((item) => item.filters.includes('premios'))).toBe(true);
    expect(filterNews(items, 'tudo')).toBe(items);
    expect(coverOf([])).toBeNull();
  });
});

describe('notícias sobre você', () => {
  it('estreia e primeiro título, sem contar qualificatória nem banco', () => {
    const calendar: PlayerCareerState['calendar'] = [
      { index: 0, name: 'Seletiva', status: 'PLAYED', kind: 'qualifier', month: 1, result: mine('Seletiva', { month: 1 }) },
      { index: 1, name: 'Copa A', status: 'PLAYED', month: 2, result: mine('Copa A', { month: 2, benched: true, skipped: true }) },
      { index: 2, name: 'Copa B', status: 'PLAYED', month: 3, result: mine('Copa B', { placement: 'Campeão', rating: 1.2 }) },
      { index: 3, name: 'Copa C', status: 'UPCOMING', month: 5 }
    ];
    const items = careerNews(career('news-me', 4, { calendar }));
    const titles = items.filter((item) => item.kind === 'voce').map((item) => item.title);
    expect(titles).toEqual(expect.arrayContaining(['A sua estreia', 'O seu primeiro título']));
    expect(items.find((item) => item.title === 'A sua estreia')!.text).toContain('Copa B');
    expect(items.every((item) => item.kind !== 'voce' || item.filters.includes('time'))).toBe(true);
  });

  it('reencontro com o ex-time vira notícia, e o time de agora nunca é ex', () => {
    const state = career('news-ex', 4, { seasonNumber: 2, year: 2027 });
    const [old, now] = [sceneOrgs[0], sceneOrgById.get(state.orgId)!];
    const calendar: PlayerCareerState['calendar'] = [
      { index: 0, name: 'Copa D', status: 'PLAYED', month: 2, result: mine('Copa D', { month: 2, orgId: now.id, opponents: [{ team: old.name, won: true, score: '2-1' }, { team: sceneOrgs[2].name, won: true, score: '2-0' }] }) },
      { index: 1, name: 'Copa E', status: 'UPCOMING', month: 5 }
    ];
    const items = careerNews({ ...state, calendar, history: [log(1, [mine('Copa A', { orgId: old.id })])] }).filter((item) => item.key.startsWith('voce:ex'));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: `Você vence o ${old.name}, seu ex-time`, text: 'Vitória por 2 a 1 contra o time em que você já jogou, no Copa D.' });
  });
});

describe('prêmios e rivalidade', () => {
  it('uma notícia por mês fechado e uma para cada prêmio seu', () => {
    const state = career('news-award', 3, { role: 'awper' });
    for (const event of worldEventsOf(state, 1).filter((item) => item.month === 3)) {
      const teams = rankOrderAt(state, { season: 1, month: 0 }).filter((orgId) => orgId !== state.orgId).slice(0, 4);
      const lines = teams.flatMap((orgId) => fiveOf(state, 1, orgId).map((nick) => ({ nick, orgId, rating: 1, rounds: 200, s: line({ rounds: 200, kills: 130 }) })));
      played(state, event, teams[0], { userPlayed: true, lines: [...lines, { nick: state.nick, orgId: state.orgId, rating: 1.5, rounds: 200, s: line({ rounds: 200, kills: 200, awpKills: 120 }) }] });
    }
    const items = careerNews(state).filter((item) => item.kind === 'premio');
    expect(items.map((item) => item.title)).toEqual(expect.arrayContaining(['Você é o jogador de março', 'Você é o AWPer de março']));
    expect(items.every((item) => item.filters.includes('premios') && !/[—"“]/.test(item.title + item.text))).toBe(true);
    expect(items[0].numbers.length).toBeGreaterThan(3);
  });

  it('carrasco só na terceira eliminação do ano', () => {
    const state = career('news-nemesis', 12);
    const [a, b, c] = rankOrderAt(state, { season: 1, month: 0 });
    const events = worldEventsOf(state, 1).slice(-4);
    events.forEach((event) => played(state, event, a, { facts: { matches: [match(a, b), match(a, c)], maps: {} } }));
    const items = careerNews(state).filter((item) => item.kind === 'carrasco');
    expect(items).toHaveLength(1);
    expect(items[0].title).toBe(`${sceneOrgById.get(a)!.name} é o carrasco de ${sceneOrgById.get(b)!.name}`);
  });
});
