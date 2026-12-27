import { describe, expect, it } from 'vitest';
import { currentCampaignSeries } from '../src/lib/game/campaign-major';
import { buildBracket, revealRounds } from '../src/lib/game/majorOverview';
import { hasThirdPlace } from '../src/lib/game/playerCareer/calendar';
import { createPlayerCareer, placeOf, prizeShare, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { eventHeadlines } from '../src/lib/game/playerCareer/eventNews';
import { finishSceneEvent, sceneEventResult, serializeSceneEvent, startSceneEvent, userBracketPath, userOut } from '../src/lib/game/playerCareer/live';
import { stepSceneEvent } from '../src/lib/game/playerCareer/live';

const NAME = 'FISSURE Playground 2026';
const career = (seed: number, name = NAME): PlayerCareerState => {
  const state = startSeason({ ...createPlayerCareer({ nick: 'Bronze', country: 'BR', role: 'rifler', seed: `terceiro-${seed}` } as never), pendingDraw: null, orgId: 'furia-2026', overall: 84 } as PlayerCareerState);
  return { ...state, calendar: state.calendar!.map((entry, index) => (index === 0 ? { ...entry, name, kind: 'event' as const, format: 'bracket8' as const, tier: 'A' as const, finalBestOf: 3 as const, status: 'UPCOMING' as const } : entry)) };
};
const play = (state: PlayerCareerState) => finishSceneEvent(startSceneEvent(state, state.calendar![0].index).campaign);

describe('disputa de 3º lugar', () => {
  it('só nos campeonatos que têm na vida real', () => {
    for (const name of ['PGL Bucharest', 'PGL Major Singapore 2026', 'Esports World Cup 2027', 'Intel Extreme Masters Beijing', NAME]) expect(hasThirdPlace({ name })).toBe(true);
    for (const name of ['IEM Cologne Major', 'BLAST Open Spring', 'Intel Extreme Masters Rio', 'FISSURE Playground · qualificatória']) expect(hasThirdPlace({ name })).toBe(false);
    expect(hasThirdPlace({ name: NAME, kind: 'qualifier' })).toBe(false);
  });

  it('quem perde a semi joga pelo 3º, a colocação separa 3º de 4º e quem está na final não joga ela', () => {
    const seen = { third: 0, fourth: 0, final: 0 };
    for (let seed = 0; seed < 40 && !(seen.third && seen.fourth && seen.final); seed += 1) {
      const state = career(seed);
      const index = state.calendar![0].index;
      const campaign = play(state);
      const { result } = sceneEventResult(state, index, campaign);
      const phases = result.opponents!.map((game) => game.phase);
      const match = result.bracket!.find((line) => line.phase === 'thirdPlace')!;
      const semis = result.bracket!.filter((line) => line.phase === 'semifinal');
      expect([match.a, match.b].sort()).toEqual(semis.map((line) => (line.aWon ? line.b : line.a)).sort());
      expect(result.placements!.slice(0, 5).map((entry) => entry.place)).toEqual([1, 2, 3, 4, 5]);
      const place = placeOf(result);
      if (result.placement === 'Semis') {
        expect(phases.slice(-2)).toEqual(['semifinal', 'thirdPlace']);
        expect(place).toBe(result.opponents!.at(-1)!.won ? '3º lugar' : '4º lugar');
        expect(result.placements!.find((entry) => entry.orgId === state.orgId)!.place).toBe(place === '3º lugar' ? 3 : 4);
        expect(userBracketPath(campaign).map((step) => step.stage)).toContain('thirdPlace');
        seen[place === '3º lugar' ? 'third' : 'fourth'] += 1;
      } else expect(phases).not.toContain('thirdPlace');
      if (['Vice', 'Campeão'].includes(result.placement)) seen.final += 1;
    }
    expect(Math.min(seen.third, seen.fourth, seen.final)).toBeGreaterThan(0);
  });

  it('recarregar depois da semi volta para a disputa, e você ainda não está fora', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const state = career(seed);
      const index = state.calendar![0].index;
      let campaign = startSceneEvent(state, index).campaign;
      while (!campaign.finished && currentCampaignSeries(campaign)?.config.phase !== 'thirdPlace') campaign = stepSceneEvent(campaign).campaign;
      if (campaign.finished) continue;
      expect(userOut(campaign)).toBe(false);
      const again = startSceneEvent(state, index, serializeSceneEvent(campaign)).campaign;
      expect(currentCampaignSeries(again)!.config.id).toBe(currentCampaignSeries(campaign)!.config.id);
      return;
    }
    throw new Error('ninguém caiu na semi');
  });

  it('campeonato sem a disputa segue igual, e o prêmio soma o mesmo', () => {
    const state = career(1, 'Intel Extreme Masters Rio 2026');
    const { result } = sceneEventResult(state, state.calendar![0].index, play(state));
    expect(result.bracket!.some((line) => line.phase === 'thirdPlace')).toBe(false);
    expect(placeOf(result)).toBe(result.placement);
    const entry = { prizePool: 1000000, tier: 'A' as const };
    expect(prizeShare(entry, '3º lugar', 'x') + prizeShare(entry, '4º lugar', 'x')).toBe(2 * prizeShare(entry, 'Semis', 'x'));
  });
});

describe('notícias no meio do campeonato', () => {
  it('conta quem caiu e quem passou só até onde o campeonato foi, sem falar da final', () => {
    const state = career(3);
    const tournament = play(state).run.tournament!;
    const options = { rankOf: () => 40, myId: 'user', myName: 'FURIA', third: true };
    const all = eventHeadlines(tournament, options);
    expect(all.filter((item) => item.kind === 'fora')).toHaveLength(4);
    expect(all.filter((item) => item.kind === 'passou')).toHaveLength(2);
    expect(all.filter((item) => item.kind === 'terceiro')).toHaveLength(1);
    expect(all.map((item) => item.day)).toEqual([...all.map((item) => item.day)].sort((a, b) => b - a));
    const first = eventHeadlines({ rounds: tournament.rounds.slice(0, 1).map((round) => ({ ...round, series: round.series.map((series, index) => (index ? series : { ...series, winnerId: '' })) })) }, options);
    expect(first).toHaveLength(3);
    for (const language of ['en', 'es'] as const) expect(eventHeadlines(tournament, { ...options, language }).every((item) => item.title && !/undefined/.test(item.title + item.text))).toBe(true);
  });

  it('na suíça a terceira derrota elimina e a terceira vitória classifica; azarão vira zebra', () => {
    const team = (id: string) => ({ id, name: id });
    const game = (number: number, winner: string, loser: string) => ({ number, phase: 'swiss', series: [{ id: `${number}`, bestOf: 3, teamA: team(winner), teamB: team(loser), winnerId: winner, scoreA: 2, scoreB: 1, maps: [] }] });
    const rounds = [game(1, 'azarao', 'gigante'), game(2, 'azarao', 'gigante'), game(3, 'azarao', 'gigante')] as never;
    const list = eventHeadlines({ rounds }, { rankOf: (id) => (id === 'gigante' ? 2 : 30), myId: 'user', myName: 'eu' });
    expect(list.map((item) => item.kind)).toEqual(['zebra']);
    expect(list[0].day).toBe(3);
    expect(list[0].text).toContain('que se classifica');
    const through = eventHeadlines({ rounds: [game(1, 'a', 'b'), game(2, 'a', 'c'), game(3, 'a', 'd')] as never }, { rankOf: () => 40, myId: 'user', myName: 'eu' });
    expect(through.map((item) => item.kind)).toEqual(['passou']);
  });

  it('a chave mostra o 3º lugar com quem perdeu a semi', () => {
    const tournament = play(career(3)).run.tournament!;
    const columns = buildBracket(revealRounds(tournament.rounds.filter((round) => round.phase !== 'thirdPlace' && round.phase !== 'final'), { liveSeriesId: null, complete: true }), { thirdPlace: true });
    const third = columns.find((column) => column.phase === 'thirdPlace')!.matches[0];
    const losers = tournament.rounds.find((round) => round.phase === 'semifinal')!.series.map((series) => (series.winnerId === series.teamA.id ? series.teamB.id : series.teamA.id));
    expect([third.a.id, third.b.id]).toEqual(losers);
    expect(buildBracket([]).some((column) => column.phase === 'thirdPlace')).toBe(false);
  });
});
