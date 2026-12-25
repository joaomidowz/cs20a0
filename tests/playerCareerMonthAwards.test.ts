// tests/playerCareerMonthAwards.test.ts
// Prêmios do mês e do ano por função (monthAwards.ts): saem só dos números, cada função compara com a própria função, e
// nada aparece antes do mês fechar.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf, type WorldEvent } from '../src/lib/game/playerCareer/circuit';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { fiveOf } from '../src/lib/game/playerCareer/honors';
import { AWARD_WINDOWS, awardsBetween, monthAwardsOf, myAwardCount, yearAwardsOf, type Award, type AwardKey } from '../src/lib/game/playerCareer/monthAwards';
import { rankOrderAt } from '../src/lib/game/playerCareer/ranking';
import { worldYearOf } from '../src/lib/game/playerCareer/worldLog';
import { career, line, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());

/** 8 times jogam o campeonato, todos com rating 1.00; `patch` muda quem o teste quer. */
function play(state: PlayerCareerState, event: WorldEvent, patch: Record<string, { rating?: number; s?: Parameters<typeof line>[0] }> = {}) {
  const teams = rankOrderAt(state, { season: 1, month: 0 }).slice(0, 8);
  const lines = teams.flatMap((orgId) => fiveOf(state, 1, orgId).map((nick) => ({ nick, orgId, rating: patch[nick]?.rating ?? 1, rounds: 200, s: line({ rounds: 200, kills: 140, damage: 15000, ...patch[nick]?.s }) })));
  played(state, event, teams[0], { placements: teams.map((orgId, index) => ({ orgId, place: [1, 2, 3, 3, 5, 5, 5, 5][index] })), lines });
}
const inMonths = (state: PlayerCareerState, from: number, to: number) => worldEventsOf(state, 1).filter((event) => event.month >= from && event.month <= to);
const winner = (awards: Award[], key: AwardKey) => awards.find((award) => award.key === key)!.nominees[0];

describe('prêmios do mês', () => {
  it('cada função ganha pelo que ela faz, e não só pelo rating', () => {
    const state = career('awards-role', 3);
    const [igl, awper, entry, , support] = fiveOf(state, 1, rankOrderAt(state, { season: 1, month: 0 })[1]);
    for (const event of inMonths(state, 3, 3)) play(state, event, {
      [awper]: { rating: 1.02, s: { awpKills: 90, awpOpenings: 25 } }, [entry]: { rating: 1.02, s: { openKillsT: 40, openDeathsT: 12 } },
      [support]: { s: { flashAssists: 40, utilityDamage: 2400, tradeKills: 40 } }, [igl]: { rating: 1.4 }
    });
    const window = monthAwardsOf(state, 1).find((item) => item.from === 3)!;
    expect(winner(window.awards, 'awper')).toMatchObject({ nick: awper, why: '0.45 kills de AWP por round, rating 1.02' });
    expect(winner(window.awards, 'jogador').nick).toBe(igl);
    for (const { key, nominees } of window.awards) {
      expect(nominees.length, key).toBeLessThanOrEqual(3);
      expect(new Set(nominees.map((nominee) => nominee.nick)).size).toBe(nominees.length);
      for (const nominee of nominees) expect(nominee.why).not.toMatch(/undefined|NaN|—/);
    }
    expect(window.team).toHaveLength(5);
    expect(new Set(window.team.map((member) => member.nick)).size).toBe(5);
  });

  it('o clutcher é quem ganhou o clutch mais difícil, e a promessa tem até 21 anos', () => {
    const state = career('awards-clutch', 3);
    const nicks = rankOrderAt(state, { season: 1, month: 0 }).slice(0, 8).flatMap((orgId) => fiveOf(state, 1, orgId));
    for (const event of inMonths(state, 3, 3).slice(0, 1)) play(state, event, { [nicks[7]]: { s: { won4: 1, won1: 1 } }, [nicks[9]]: { s: { won1: 6 } } });
    for (const event of inMonths(state, 3, 3).slice(1)) play(state, event);
    const { awards } = monthAwardsOf(state, 1).find((item) => item.from === 3)!;
    expect(winner(awards, 'clutcher')).toMatchObject({ nick: nicks[7], why: '2 clutches ganhos, 1 em 1v4 ou 1v5' });
    const prospect = awards.find((award) => award.key === 'promessa');
    for (const nominee of prospect?.nominees ?? []) expect(Number(nominee.why.split(' ')[0])).toBeLessThanOrEqual(21);
  });

  it('rating altíssimo em poucos rounds não passa quem jogou o mês inteiro', () => {
    const state = career('awards-small', 5);
    const events = inMonths(state, 5, 5);
    const [first, second] = rankOrderAt(state, { season: 1, month: 0 }).map((orgId) => fiveOf(state, 1, orgId)[1]);
    events.forEach((event, index) => play(state, event, { [first]: { rating: 1.35 }, ...(index === 0 ? { [second]: { rating: 1.6 } } : { [second]: { rating: 1 } }) }));
    expect(winner(monthAwardsOf(state, 1).find((item) => item.from === 5)!.awards, 'jogador').nick).toBe(first);
  });

  it('nada antes do mês fechar, nem com campeonato ainda calculando', () => {
    const state = career('awards-wait', 2);
    for (const event of inMonths(state, 1, 3)) play(state, event);
    expect(monthAwardsOf(state, 1).map((window) => window.from)).toEqual([1]);
    clearWorldCache();
    const half = career('awards-half', 3);
    for (const event of inMonths(half, 1, 3).slice(1)) play(half, event);
    expect(awardsBetween(half, 1, 1, 2, 'x')).toBeNull();
  });

  it('save de antes da atualização: mês com campeonato sem números não premia', () => {
    const state = career('awards-old', 3);
    const [first, ...rest] = inMonths(state, 3, 3);
    played(state, first, rankOrderAt(state, { season: 1, month: 0 })[0]);
    for (const event of rest) play(state, event);
    expect(monthAwardsOf(state, 1).some((window) => window.from === 3)).toBe(false);
  });

  it('todo campeonato do mundo cai em um período, e só em um', () => {
    const state = career('awards-months', 12);
    for (const season of [1, 2, 3, 4]) for (const event of worldEventsOf(state, season)) expect(AWARD_WINDOWS.filter(([from, to]) => event.month >= from && event.month <= to), event.name).toHaveLength(1);
  });
});

describe('noite de prêmios e contagem da carreira', () => {
  it('só com o ano fechado, e o diário guarda quem ganhou', () => {
    const state = career('awards-year', 12);
    for (const event of worldEventsOf(state, 1)) play(state, event);
    expect(yearAwardsOf(career('awards-year', 8), 1)).toBeNull();
    const year = yearAwardsOf(state, 1)!;
    expect(year.label).toBe('2026');
    expect(year.awards.some((award) => award.key === 'jogador')).toBe(false); // é o 1º do Top 20
    const log = worldYearOf(state, 1);
    expect(log.awards!.map((award) => award.nick)).toEqual(year.awards.map((award) => award.nominees[0].nick));
    expect(log.mine).toEqual([]);
  });

  it('conta os seus prêmios dos anos guardados, e save antigo sem o campo abre', () => {
    const base = { ranking: [], tops: [], leaders: [], records: [] };
    const state = career('awards-count', 0, { seasonNumber: 3, year: 2028, worldLog: [{ ...base, season: 1, year: 2026 }, { ...base, season: 2, year: 2027, mine: [['awper', 3], ['awper', 8], ['jogador', 3]] }] });
    expect(myAwardCount(state)).toEqual([{ key: 'jogador', times: 1 }, { key: 'awper', times: 2 }]);
  });
});
