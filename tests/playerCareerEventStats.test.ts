// tests/playerCareerEventStats.test.ts
// Os números completos de cada campeonato (eventStats.ts): contas do kill feed, clutch, virada, eliminação e a certeza
// de que gravar mais não muda nenhum resultado do mundo.
import { afterEach, describe, expect, it } from 'vitest';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { clearWorldCache, computeWorldResult, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { createPlayerCareer, recordEventResult, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { STAT_KEYS, emptyStats, eventFactsOf, packStats, statOf, sumStats } from '../src/lib/game/playerCareer/eventStats';
import { simulateSceneEvent } from '../src/lib/game/playerCareer/live';
import { aggregatePlayerLines } from '../src/lib/game/majorAwards';
import type { RoundDetail, RoundKill, SeriesResult } from '../src/lib/game/types';

const A = ['a1', 'a2', 'a3', 'a4', 'a5'];
const B = ['b1', 'b2', 'b3', 'b4', 'b5'];
const kill = (killer: string, victim: string, second: number, extra: Partial<RoundKill> = {}): RoundKill => ({
  killerId: killer, killerName: killer, killerSide: killer[0] as 'a' | 'b', victimId: victim, victimName: victim, weapon: 'ak47', headshot: false, second, ...extra
});
const round = (number: number, winner: 'a' | 'b', kills: RoundKill[]): RoundDetail => ({
  number, winner, sideA: 'ct', overtime: false, economy: { a: 'full', b: 'full' } as unknown as RoundDetail['economy'], kills, ending: 'elimination', tags: []
});
const team = (id: string) => ({ id, name: id }) as unknown as SeriesResult['teamA'];
function series(patch: Partial<SeriesResult>, details: RoundDetail[] = [], rounds: Array<[number, number]> = [[1, 0]], winnerId = 'A'): SeriesResult {
  return {
    id: 's1', phase: 'quarterfinal', bestOf: 1, teamA: team('A'), teamB: team('B'), scoreA: winnerId === 'A' ? 1 : 0, scoreB: winnerId === 'A' ? 0 : 1, winnerId, userMatch: false,
    maps: [{ map: 1, mapId: 'mirage', scoreA: rounds.at(-1)![0], scoreB: rounds.at(-1)![1], winnerId, rounds: rounds.map(([a, b]) => ({ a, b, overtime: false })), overtime: false, details }],
    ...patch
  } as SeriesResult;
}

function career(seed: string, level: number): PlayerCareerState {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  return { ...base, orgId: sceneOrgs.find((org) => org.level === level)!.id, pendingDraw: null, drawDone: true, seatsTaken: [] };
}

afterEach(() => clearWorldCache());

describe('a linha de números', () => {
  // Round 1: a1 abre de AWP noscope; caem a2 a a5 e a1 ganha o 1v3 (sobraram b3, b4 e b5). Round 2: todos aparecem.
  const clutchRound = round(1, 'a', [
    kill('a1', 'b1', 5, { weapon: 'awp', noscope: true }), kill('a2', 'b2', 8), kill('b3', 'a2', 10), kill('b4', 'a3', 12), kill('b5', 'a4', 14), kill('b3', 'a5', 16),
    kill('a1', 'b3', 20, { weapon: 'awp' }), kill('a1', 'b4', 22), kill('a1', 'b5', 25)
  ]);
  const secondRound = round(2, 'b', [kill('b1', 'a1', 5), kill('b2', 'a2', 6), kill('b3', 'a3', 7), kill('b4', 'a4', 8), kill('a5', 'b1', 9), kill('b5', 'a5', 10)]);
  const played = [series({}, [clutchRound, secondRound], [[1, 0], [1, 1]])];
  const awards = aggregatePlayerLines(played);
  const packed = packStats(played, awards);
  const line = (id: string) => packed(awards.find((award) => award.playerId === id)!);

  it('abertura por lado, AWP e noscope', () => {
    expect(statOf(line('a1'), 'openKillsCt')).toBe(1);
    expect(statOf(line('b1'), 'openDeathsT')).toBe(1);
    expect(statOf(line('b1'), 'openKillsT')).toBe(1);
    expect(statOf(line('a1'), 'openDeathsCt')).toBe(1);
    expect(statOf(line('a1'), 'awpKills')).toBe(2);
    expect(statOf(line('a1'), 'awpOpenings')).toBe(1);
    expect(statOf(line('a1'), 'noscopes')).toBe(1);
  });

  it('troca é vingar o parceiro na kill seguinte, sem olhar o relógio', () => {
    expect(statOf(line('b3'), 'tradeKills')).toBe(1); // round 1: a2 matou b2, b3 matou a2
    expect(statOf(line('b2'), 'tradedDeaths')).toBe(1);
    expect(statOf(line('a1'), 'tradeKills')).toBe(1); // b3 matou a5, a1 matou b3
    expect(statOf(line('a5'), 'tradedDeaths')).toBe(1);
    expect(statOf(line('b5'), 'tradeKills')).toBe(1); // round 2: a5 matou b1, b5 matou a5
    expect(statOf(line('b2'), 'tradeKills')).toBe(0);
  });

  it('clutch ganho e perdido pelo tamanho', () => {
    expect(statOf(line('a1'), 'won3')).toBe(1);
    expect(statOf(line('b5'), 'lost1')).toBe(1);
    expect(statOf(line('a5'), 'lost5')).toBe(1);
  });

  it('soma campo a campo e lê linha antiga como zero', () => {
    const twice = sumStats(line('a1'), line('a1'));
    expect(statOf(twice, 'kills')).toBe(statOf(line('a1'), 'kills') * 2);
    expect(statOf(undefined, 'kills')).toBe(0);
    expect(emptyStats()).toHaveLength(STAT_KEYS.length);
    expect(line('a1').every(Number.isInteger)).toBe(true);
  });
});

describe('os fatos das séries', () => {
  it('mata-mata sempre elimina; virada de 5 ou mais guarda o pior placar', () => {
    const facts = eventFactsOf([series({}, [], [[0, 1], [3, 12], [13, 12]])]);
    expect(facts.matches).toEqual([{ phase: 'quarterfinal', winner: 'A', loser: 'B', score: '1-0', out: true, back: { orgId: 'A', map: 'mirage', from: '3-12', to: '13-12' } }]);
    expect(facts.maps).toEqual({ A: 'W', B: 'L' });
  });

  it('na suíça só a terceira derrota elimina, e o id do time passa pelo orgOf', () => {
    const swiss = [1, 2, 3].map((index) => series({ id: `s${index}`, phase: 'stage3' }));
    const facts = eventFactsOf(swiss, (id) => (id === 'A' ? 'furia' : id));
    expect(facts.matches).toHaveLength(1);
    expect(facts.matches[0]).toMatchObject({ winner: 'furia', loser: 'B', out: true });
    expect(facts.maps).toEqual({ furia: 'WWW', B: 'LLL' });
  });
});

describe('gravado no mundo e no seu campeonato', () => {
  it('todo jogador do mundo tem a linha completa, coerente com os rounds', () => {
    const state = startSeason(career('stats-world', 4));
    const result = computeWorldResult(state, worldEventsOf(state, 1)[0]);
    for (const line of result.lines!) {
      expect(line.s).toHaveLength(STAT_KEYS.length);
      expect(statOf(line.s, 'rounds')).toBe(line.rounds);
    }
    const total = (key: (typeof STAT_KEYS)[number]) => result.lines!.reduce((sum, line) => sum + statOf(line.s, key), 0);
    expect(total('kills')).toBe(total('deaths'));
    expect(total('openKillsCt')).toBe(total('openDeathsT'));
    expect(total('openKillsT')).toBe(total('openDeathsCt'));
    expect(total('won1')).toBeGreaterThan(0);
    const final = result.facts!.matches.find((match) => match.phase === 'final')!;
    expect(final).toMatchObject({ winner: result.champion, loser: result.runnerUp, out: true });
  });

  it('o seu campeonato guarda a sua linha, e ela fica quando a temporada fecha', () => {
    const state = startSeason(career('stats-me', 4));
    const index = state.calendar!.find((entry) => entry.kind !== 'qualifier')!.index;
    const { result } = simulateSceneEvent(state, index);
    expect(statOf(result.me, 'rounds')).toBeGreaterThan(0);
    expect(result.lines!.find((line) => line.nick === state.nick)!.s).toEqual(result.me);
    // O rating de jogo grande usa a mesma régua e nunca soma mais rounds do que o campeonato inteiro.
    expect(result.big!.all).toEqual([statOf(result.me, 'rounds'), result.lines!.find((line) => line.nick === state.nick)!.rating]);
    for (const part of [result.big!.playoff, result.big!.top5]) if (part) expect(part[0]).toBeLessThanOrEqual(result.big!.all[0]);
    expect(recordEventResult(state, index, result).calendar!.find((entry) => entry.index === index)!.result!.me).toEqual(result.me);
  });
});
