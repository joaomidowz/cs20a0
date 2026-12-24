// tests/playerCareerPersonalGoals.test.ts
// Meta pessoal: três opções por temporada, prêmio uma vez só, e a rivalidade com placar.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, finishSeason, recordEventResult, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { memberNick, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { sceneEventField } from '../src/lib/game/playerCareer/live';
import { GOAL_LEVELS, GOAL_MISS_MORALE, canPickGoal, checkPersonalGoal, closePersonalGoal, goalOptions, goalProgress, pickGoal, type PersonalGoal } from '../src/lib/game/playerCareer/personalGoals';
import { CLASSIC_AT, RIVALRY_AT, heatOf, rivalOrg, rivalViews, rivalriesOf, rollRival, trackRivalries, type Rivalry } from '../src/lib/game/playerCareer/rivals';
import { orgIn } from '../src/lib/game/playerCareer/world';

const at = (seed: string, level = 1): PlayerCareerState => {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'awper', seed });
  return startSeason({ ...base, orgId: sceneOrgs.find((org) => org.level === level)!.id, pendingDraw: null, drawDone: true, seatsTaken: [] });
};
const result = (extra: Partial<TournamentResult> = {}): TournamentResult => ({ name: 'Copa', placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1, ...extra });
const goal = (state: PlayerCareerState, extra: Partial<PersonalGoal>): PersonalGoal => ({ season: state.seasonNumber, kind: 'titulo', level: 'puxada', target: 1, text: 'Ganhar um título', status: 'aberta', ...extra });
const playAll = (state: PlayerCareerState, make: (index: number) => TournamentResult) =>
  (state.calendar ?? []).reduce((next, entry) => recordEventResult(next, entry.index, make(entry.index)), state);

describe('meta pessoal', () => {
  it('oferece uma por dificuldade, sem repetir o tipo, e a mesma sempre', () => {
    for (const level of [0, 1, 2, 3, 4]) for (let seed = 0; seed < 8; seed += 1) {
      const state = at(`goal-${level}-${seed}`, level);
      const options = goalOptions(state);
      expect(options.map((option) => option.level)).toEqual(GOAL_LEVELS);
      expect(new Set(options.map((option) => option.kind)).size).toBe(3);
      expect(goalOptions(state)).toEqual(options);
      for (const option of options) expect(option.text).not.toMatch(/—|NaN|undefined/);
    }
  });

  it('só escolhe uma vez, e até a metade da temporada', () => {
    const state = at('pick');
    const picked = pickGoal(state, goalOptions(state)[0]);
    expect(picked.personalGoal?.status).toBe('aberta');
    expect(goalOptions(picked)).toEqual([]);
    expect(canPickGoal(playAll(state, () => result()))).toBe(false);
    expect(canPickGoal({ ...state, orgId: 'lan-house' })).toBe(false);
  });

  it('título paga na hora, uma vez, e não paga de novo no fim do ano', () => {
    const base = at('title');
    const state = { ...base, morale: 60, fame: 0, personalGoal: goal(base, {}) };
    expect(checkPersonalGoal(state).line).toBeNull();
    const won = checkPersonalGoal(recordEventResult(state, 0, result({ placement: 'Campeão' })));
    expect(won.state.personalGoal?.status).toBe('cumprida');
    expect(won.state.morale!).toBeGreaterThan(60);
    expect(won.state.fame!).toBeGreaterThan(0);
    expect(checkPersonalGoal(won.state).line).toBeNull();
    expect(closePersonalGoal(won.state, {} as never)).toMatchObject({ morale: 0, fame: 0 });
    expect(goalProgress(won.state)?.fill).toBe(100);
  });

  it('a média fecha com a temporada: bate com 1.40, falha com 0.80, e a escolha zera', () => {
    const base = at('rating');
    const state = { ...base, personalGoal: goal(base, { kind: 'media', target: 1.1, text: 'Fechar o ano com rating 1.10' }) };
    const good = finishSeason(playAll(state, () => result({ rating: 1.4 })));
    const bad = finishSeason(playAll(state, () => result({ rating: 0.8 })));
    expect(good.history.at(-1)!.personalGoal).toEqual({ text: 'Fechar o ano com rating 1.10', met: true });
    expect(bad.history.at(-1)!.personalGoal?.met).toBe(false);
    expect(good.personalGoal).toBeNull();
    const without = finishSeason(playAll(base, () => result({ rating: 0.8 })));
    expect(without.history.at(-1)!.personalGoal).toBeUndefined();
    expect(without.morale! - bad.morale!).toBe(GOAL_MISS_MORALE);
  });
});

describe('rivalidade com placar', () => {
  /** Um rival de um time que está na chave do primeiro campeonato. */
  const setup = (seed: string, heat = 60) => {
    const state = at(seed);
    const team = sceneEventField(state, 0).find((item) => !item.isUser)!;
    const org = orgIn(state.seed, 1, team.orgId)!;
    const nick = memberNick(org.roster[0]);
    const rivalry: Rivalry = { nick, role: 'IGL', orgName: org.name, wins: 0, losses: 0, duelsWon: 0, duelsLost: 0, heat, since: 2026, lastSeason: 1, last: null, lastEvent: null };
    return { state: { ...state, morale: 60, fame: 0, rivalries: [rivalry] }, org, nick };
  };

  it('o confronto entra no placar e no duelo, e mexe na moral', () => {
    const { state, org, nick } = setup('score');
    const lines = [{ nick, orgId: org.id, rating: 0.9, rounds: 60 }];
    const won = trackRivalries(state, result({ rating: 1.2, opponents: [{ team: org.name, won: true }], lines }));
    expect(rivalriesOf(won.state)[0]).toMatchObject({ wins: 1, losses: 0, duelsWon: 1, last: 'won' });
    expect(won.state.morale!).toBeGreaterThan(60);
    const lost = trackRivalries(won.state, result({ rating: 0.8, opponents: [{ team: org.name, won: false }], lines }));
    expect(rivalriesOf(lost.state)[0]).toMatchObject({ wins: 1, losses: 1, duelsLost: 1, last: 'lost' });
    expect(heatOf(lost.state, rivalriesOf(lost.state)[0])).toBeGreaterThanOrEqual(CLASSIC_AT);
    // Quem já foi premiado pela provocação só entra no placar.
    expect(trackRivalries(state, result({ opponents: [{ team: org.name, won: true }] }), nick)).toMatchObject({ line: null, state: { morale: 60 } });
  });

  it('banco e campeonato sem o rival não contam', () => {
    const { state, org } = setup('bench');
    expect(trackRivalries(state, result({ benched: true, opponents: [{ team: org.name, won: true }] })).state).toBe(state);
    expect(rivalriesOf(trackRivalries(state, result({ opponents: [{ team: 'Outro', won: true }] })).state)[0].wins).toBe(0);
  });

  it('quem te tira de uma final vira rival, com nome do time que ganhou', () => {
    const { state, org } = setup('final');
    const nick = memberNick(org.roster[1]);
    const out = trackRivalries({ ...state, rivalries: [] }, result({ placement: 'Vice', opponents: [{ team: org.name, won: false, phase: 'final' }], lines: [{ nick, orgId: org.id, rating: 1.4, rounds: 70 }] }));
    expect(rivalriesOf(out.state)[0]).toMatchObject({ nick, losses: 1, last: 'lost' });
    expect(out.line).toContain(nick);
  });

  it('só vira clássico com 3 séries', () => {
    const { state } = setup('classic', 100);
    const stage = (wins: number, losses: number) => rivalViews({ ...state, rivalries: [{ ...state.rivalries[0], wins, losses }] }, new Set())[0].stage;
    expect(stage(1, 0)).toBe('Rivalidade');
    expect(stage(2, 1)).toBe('Clássico');
  });

  it('esfria sem confronto e some da lista', () => {
    const { state } = setup('cold');
    expect(heatOf({ seasonNumber: 3 }, rivalriesOf(state)[0])).toBe(20);
    expect(rivalViews({ ...state, seasonNumber: 1 }, new Set())).toHaveLength(1);
    expect(heatOf({ seasonNumber: 6 }, rivalriesOf(state)[0])).toBe(0);
  });

  it('o rival conhecido na chave provoca mais e lembra do último jogo', () => {
    let known = 0; let remembers = 0; let plain = 0;
    for (let index = 0; index < 60; index += 1) {
      const { state, nick } = setup(`re-${index}`);
      const seen = { ...state, rivalries: [{ ...state.rivalries[0], last: 'won' as const, wins: 1 }] };
      const rolled = rollRival(seen, 0);
      if (rolled.pendingRival) known += 1;
      if (rolled.pendingRival?.nick === nick) remembers += 1;
      if (rollRival({ ...state, rivalries: undefined }, 0).pendingRival) plain += 1;
    }
    expect(known).toBeGreaterThan(plain);
    expect(remembers).toBeGreaterThan(known / 2);
  });

  it('o mesmo rival não provoca em campeonatos seguidos', () => {
    for (let index = 0; index < 40; index += 1) {
      const { state, nick } = setup(`quiet-${index}`);
      expect(rollRival({ ...state, rivalries: [{ ...state.rivalries[0], talkedAt: 0 }] }, 0).pendingRival?.nick).not.toBe(nick);
    }
  });

  it('provocar não muda a chave do campeonato (inclusive com rival puxado para ela)', () => {
    for (let index = 0; index < 40; index += 1) {
      const { state } = setup(`stable-${index}`);
      const low = at(`stable-low-${index}`, 3);
      for (const base of [{ ...state, rivalries: state.rivalries.map((item) => ({ ...item, last: 'lost' as const })) }, { ...low, rivalries: low && [] }]) {
        const rolled = rollRival(base, 0);
        expect(sceneEventField(rolled, 0).map((team) => team.orgId)).toEqual(sceneEventField(base, 0).map((team) => team.orgId));
      }
    }
  });

  it('rival do mesmo nível entra na chave sorteada, sem repetir time', () => {
    let drawn = 0; let missing = 0;
    for (let index = 0; index < 40; index += 1) {
      const state = at(`draw-${index}`, 3);
      const event = state.calendar!.find((entry) => entry.kind !== 'qualifier')!.index;
      const field = sceneEventField(state, event);
      const home = orgIn(state.seed, 1, state.orgId)!.region;
      const org = sceneOrgs.find((item) => item.level === 3 && item.region === home && item.id !== state.orgId && !field.some((team) => team.orgId === item.id));
      const nick = org && memberNick(orgIn(state.seed, 1, org.id)!.roster[0]);
      if (!org || !nick || rivalOrg(state, nick)?.id !== org.id) continue;
      missing += 1;
      const after = sceneEventField({ ...state, rivalries: [{ nick, role: '', orgName: org.name, wins: 0, losses: 1, duelsWon: 0, duelsLost: 0, heat: 60, since: 2026, lastSeason: 1, last: 'lost', lastEvent: 'Copa' }] }, event);
      expect(new Set(after.map((team) => team.orgId)).size).toBe(field.length);
      if (after.some((team) => team.orgId === org.id)) drawn += 1;
    }
    expect(missing).toBeGreaterThan(5);
    expect(drawn).toBeGreaterThan(missing * 0.2);
  });

  it('save antigo: quem já provocou entra com 0 a 0', () => {
    const state = { ...at('old'), rivalNicks: ['karrigan'] };
    expect(rivalriesOf(state)[0]).toMatchObject({ nick: 'karrigan', wins: 0, losses: 0 });
    expect(RIVALRY_AT).toBeGreaterThan(rivalriesOf(state)[0].heat);
  });
});
