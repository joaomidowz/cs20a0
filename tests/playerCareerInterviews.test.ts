// tests/playerCareerInterviews.test.ts
// Entrevistas: uma antes e uma depois do campeonato, sem atropelar outra janela (MVP, título e final esperam a vez), só sobre o que aconteceu. A frase é sua e a promessa é cobrada.
import { describe, expect, it } from 'vitest';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import type { PlayerCareerState, TournamentResult } from '../src/lib/game/playerCareer/engine';
import { settleEvent } from '../src/lib/game/playerCareer/eventClose';
import {
  answerInterview, interviewView, rollInterview, SCRIPTS, settlePromise, skipInterview, type Interview, type InterviewTone, type InterviewTopic, type PressPromise
} from '../src/lib/game/playerCareer/interviews';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import { sceneEventField } from '../src/lib/game/playerCareer/live';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { matesOf, relationshipOf } from '../src/lib/game/playerCareer/squad';
import { REMATCH_TALK, rivalriesOf, TRASH_TALK } from '../src/lib/game/playerCareer/rivals';
import { career, match, mine } from './helpers/careerWorld';

const EVENT = 'Copa do teste 2026';
type Calendar = NonNullable<PlayerCareerState['calendar']>;
/** Uma carreira com um campeonato fechado (`result`) e outro pela frente. */
const after = (seed: string, result: TournamentResult, patch: Partial<PlayerCareerState> = {}) => career(seed, 3, {
  calendar: [
    { index: 0, name: result.name, status: 'PLAYED', month: 3, tier: 'B', result }, { index: 1, name: EVENT, status: 'UPCOMING', month: 4, tier: 'B' }
  ] as unknown as Calendar, ...patch
});
const asked = (make: (seed: string) => PlayerCareerState, tries = 40) => {
  for (let index = 0; index < tries; index += 1) { const next = make(`press-${index}`); if (next.pendingInterview) return next; }
  throw new Error(`nenhuma entrevista em ${tries} seeds`);
};
const topicsOf = (make: (seed: string) => PlayerCareerState, tries = 40) =>
  new Set(Array.from({ length: tries }, (_, index) => make(`press-${index}`).pendingInterview?.topic).filter(Boolean));
const holding = (topic: InterviewTopic, patch: Partial<Interview> = {}, state = after('hold', mine('Copa A'))): PlayerCareerState =>
  ({ ...state, pendingInterview: { topic, moment: 'post', eventIndex: 0, event: 'Copa A', pick: 0, ...patch } });

describe('quando o repórter aparece', () => {
  it('título, final perdida e fase ruim viram pergunta; sair no meio também rende uma', () => {
    const roll = (result: TournamentResult) => (seed: string) => rollInterview(after(seed, result), 'post', 0, result);
    expect([...topicsOf(roll(mine('Copa A', { placement: 'Campeão' })))]).toEqual(['titulo']);
    expect([...topicsOf(roll(mine('Copa A', { placement: 'Vice' })))]).toEqual(['final']);
    const lost = ['X', 'Y', 'Z'].map((team) => ({ team, won: false, score: '0-2' }));
    expect([...topicsOf(roll(mine('Copa A', { opponents: lost })))]).toEqual(['sequencia']);
    expect([...topicsOf(roll(mine('Copa A')))]).toEqual(['campanha']);
    expect([...topicsOf(roll(mine('Copa A', { placement: 'Não classificado' })))]).toEqual([]);
  });

  it('virada só vira assunto quando decidiu a série, com o placar certo dos dois lados', () => {
    const me = career('x', 3).orgId;
    const other = sceneOrgs.find((org) => org.id !== me)!;
    const roll = (won: boolean, backOf: string) => (seed: string) => {
      const facts = { matches: [match(won ? me : other.id, won ? other.id : me, { back: { orgId: backOf, map: 'mirage', from: '3-11', to: '13-11' } })], maps: {} };
      const result = mine('Copa A', { orgId: me, facts });
      return rollInterview(after(seed, result), 'post', 0, result);
    };
    const did = asked(roll(true, me)).pendingInterview!;
    expect([did.topic, did.detail, did.team]).toEqual(['virada', '11 a 3', other.name]);
    expect(asked(roll(false, other.id)).pendingInterview!.topic).toBe('apagao');
    expect([...topicsOf(roll(false, me))]).toEqual(['campanha']);
  });

  it('uma depois do campeonato; com outra janela esperando, só MVP, título e final perdida seguram a vez', () => {
    const result = mine('Copa A', { placement: 'Campeão' });
    const first = asked((seed) => rollInterview(after(seed, result), 'post', 0, result));
    const closed = answerInterview(first, 'time').state;
    expect(rollInterview(closed, 'post', 0, result).pendingInterview).toBeNull();
    const busy: Array<Partial<PlayerCareerState>> = [
      { pendingDilemma: { id: 'dilema-001', eventIndex: 0 } }, { pendingHappening: { id: 'E001', trigger: 'post', eventIndex: 0 } }, { pendingTalk: {} as never }, { pendingRival: {} as never }
    ];
    for (const patch of busy) {
      expect([...topicsOf((seed) => rollInterview(after(seed, result, patch), 'post', 0, result))]).toEqual(['titulo']);
      expect([...topicsOf((seed) => rollInterview(after(seed, mine('Copa A'), patch), 'post', 0, mine('Copa A')))]).toEqual([]);
    }
    expect([...topicsOf((seed) => rollInterview(after(seed, result, { pendingMove: {} as never }), 'post', 0, result))]).toEqual([]);
    expect([...topicsOf((seed) => rollInterview(after(seed, { ...result, benched: true }), 'post', 0, { ...result, benched: true }))]).toEqual([]);
  });

  it('falar na chegada não tira a entrevista do título, e o MVP sempre fala', () => {
    const result = mine('Copa A', { placement: 'Campeão' });
    const talked = (seed: string) => rollInterview(after(seed, result, { press: { last: 'Copa A', log: [] } }), 'post', 0, result).pendingInterview;
    expect(Array.from({ length: 60 }, (_, index) => talked(`press-${index}`)).filter(Boolean).length).toBeGreaterThan(50);
    const best = mine('Copa A', { placement: 'Semis', mvp: { nick: 'x', team: 'y', rating: 1.4, you: true } });
    for (let index = 0; index < 40; index += 1) expect(rollInterview(after(`press-${index}`, best), 'post', 0, best).pendingInterview?.topic).toBe('mvp');
  });

  it('antes do campeonato: ex-time na chave vira pergunta', () => {
    const make = (seed: string) => {
      const base = after(seed, mine('Copa A'));
      const old = sceneEventField(base, 1).find((team) => !team.isUser)!;
      return rollInterview(after(seed, mine('Copa A', { orgId: old.orgId })), 'pre', 1);
    };
    const { pendingInterview } = asked(make);
    expect(pendingInterview!.topic).toBe('ex');
    expect(interviewView(pendingInterview!).question).toContain(pendingInterview!.team!);
  });

  it('a mesma pergunta só volta depois de passar por todas as versões', () => {
    const result = mine('Copa A', { placement: 'Campeão' });
    const picks: number[] = [];
    let state = asked((seed) => rollInterview(after(seed, result), 'post', 0, result));
    for (let index = 0; index < 4; index += 1) {
      picks.push(state.pendingInterview!.pick);
      state = answerInterview(state, 'time').state;
      state = rollInterview({ ...state, press: { ...state.press!, last: '' } }, 'post', 0, result);
    }
    expect(picks[1]).not.toBe(picks[0]);
    expect(picks.slice(2)).toEqual(picks.slice(0, 2));
  });

  it('save antigo, sem o campo novo, abre e não perde nada', () => {
    const state = after('old', mine('Copa A'));
    expect(state.press).toBeUndefined();
    expect(settlePromise(state, 0, mine('Copa A'))).toEqual({ state, line: null });
    expect(careerNews(state).some((item) => item.kind === 'entrevista')).toBe(false);
  });
});

describe('o tom da resposta', () => {
  it('cada tom mexe no que promete', () => {
    const base = holding('titulo');
    const bond = (state: PlayerCareerState) => relationshipOf(state, matesOf(state)[0].player.id);
    const answer = (tone: InterviewTone, state = base) => answerInterview(state, tone).state;
    expect(lifeOf(answer('humilde')).coachTrust).toBeGreaterThan(lifeOf(base).coachTrust);
    expect(answer('confiante').fame!).toBeGreaterThan(base.fame ?? 0);
    expect(lifeOf(answer('confiante')).pressure).toBeGreaterThan(lifeOf(base).pressure);
    expect(answer('provocador').fame!).toBeGreaterThan(answer('confiante').fame!);
    expect(answer('provocador').reputation!).toBeLessThan(base.reputation ?? 50);
    expect(bond(answer('time'))).toBeGreaterThan(bond(base));
    const loss = holding('final');
    expect(bond(answer('cobra', loss))).toBeLessThan(bond(loss));
  });

  it('cobrar o time: o coach só respeita quem jogou bem', () => {
    const trust = (rating: number) => {
      const state = holding('final', {}, after('charge', mine('Copa A', { rating })));
      return lifeOf(answerInterview(state, 'cobra').state).coachTrust - lifeOf(state).coachTrust;
    };
    expect(trust(1.2)).toBeGreaterThan(0);
    expect(trust(0.85)).toBeLessThan(0);
  });

  it('provocar esquenta a rivalidade de quem já é rival', () => {
    const rivalry = { nick: 'fulano', role: 'IGL', orgName: 'Time', wins: 1, losses: 1, duelsWon: 0, duelsLost: 0, heat: 50, since: 2026, lastSeason: 1, last: 'won' as const, lastEvent: 'Copa' };
    const state = holding('rival', { rival: 'fulano', team: 'Time' }, after('heat', mine('Copa A'), { rivalries: [rivalry] }));
    expect(rivalriesOf(answerInterview(state, 'provocador').state)[0].heat).toBe(70);
    expect(rivalriesOf(answerInterview(state, 'humilde').state)[0].heat).toBe(50);
  });

  it('passar sem falar não muda nada na carreira', () => {
    const state = holding('titulo');
    const { pendingInterview: _gone, ...rest } = skipInterview(state);
    const { pendingInterview: _old, ...before } = state;
    expect(rest).toEqual(before);
  });
});

describe('promessa', () => {
  const promise: PressPromise = { kind: 'titulo', season: 1, event: EVENT };
  const owing = (patch: Partial<PressPromise> = {}) => after('owe', mine('Copa A'), { press: { last: '', log: [], promise: { ...promise, ...patch } } });

  it('prometer ganhar o Major fica anotado; as outras respostas não prometem', () => {
    const state = holding('major', { moment: 'pre', eventIndex: 1, event: EVENT });
    expect(answerInterview(state, 'confiante').state.press!.promise).toEqual(promise);
    expect(answerInterview(state, 'humilde').state.press!.promise).toBeNull();
    expect(interviewView(state.pendingInterview!).answers.map((item) => item.hint.includes('promessa'))).toEqual([true, false, false]);
  });

  it('cumpriu: mais fãs. Falhou: a próxima entrevista começa por ela, uma vez só', () => {
    const kept = settlePromise(owing(), 1, mine(EVENT, { placement: 'Campeão' }));
    expect(kept.line).toContain('Promessa cumprida');
    expect(kept.state.fame!).toBeGreaterThan(0);
    expect(kept.state.press!.promise).toBeNull();
    const broken = settlePromise(owing(), 1, mine(EVENT));
    expect(broken.state.press!.broken).toEqual(promise);
    const next = rollInterview(broken.state, 'post', 1, mine(EVENT));
    expect(next.pendingInterview!.topic).toBe('promessa');
    expect(interviewView(next.pendingInterview!).question).toContain('o título');
    expect(answerInterview(next, 'humilde').state.press!.broken).toBeNull();
  });

  it('prometeu ganhar de um time: sem cruzar com ele, não deve nada', () => {
    const state = owing({ kind: 'time', team: 'Rival FC' });
    const against = (won: boolean) => mine(EVENT, { opponents: [{ team: 'Rival FC', won, score: '2-1' }] } as Partial<TournamentResult>);
    expect(settlePromise(state, 1, mine(EVENT)).line).toBeNull();
    expect(settlePromise(state, 1, against(true)).line).toContain('cumprida');
    expect(settlePromise(state, 1, against(false)).state.press!.broken?.team).toBe('Rival FC');
  });

  it('espera o campeonato certo, e fechar o campeonato conta o que aconteceu', () => {
    expect(settlePromise(owing(), 0, mine('Copa A')).state.press!.promise).toEqual(promise);
    expect(settleEvent(owing(), 1, mine(EVENT, { month: 4 })).notes.join(' ')).toContain('Você prometeu o título');
  });
});

describe('textos', () => {
  it('a sua frase vira notícia com o filtro do seu time', () => {
    const { state, quote } = answerInterview(holding('titulo'), 'time');
    const item = careerNews(state).find((news) => news.kind === 'entrevista')!;
    expect(item.title).toBe(`“${quote}”`);
    expect(item.you).toBe(true);
    expect(item.filters).toContain('time');
  });

  it('sem travessão, sem campo sobrando, e só você fala entre aspas', () => {
    for (const topic of Object.keys(SCRIPTS) as InterviewTopic[]) for (const pick of SCRIPTS[topic].questions.keys()) {
      const view = interviewView({ topic, moment: 'pre', eventIndex: 0, event: 'Major', team: 'Time', rival: 'fulano', detail: '3', pick });
      for (const text of [view.question, ...view.answers.flatMap((item) => [item.quote, item.hint, item.label])]) expect(text).not.toMatch(/—|--|[{}"“”]|undefined/);
      expect(new Set(view.answers.map((item) => item.tone)).size).toBe(view.answers.length);
    }
    for (const line of [...TRASH_TALK, ...REMATCH_TALK.won, ...REMATCH_TALK.lost]) expect(line('fulano', 'tester')).not.toMatch(/["“”—]/);
  });
});
