// tests/playerCareerCallStory.test.ts
// O round que você jogou vira assunto: na entrevista, na conversa com o time e na live. Só fato, uma vez em cada lugar.
import { describe, expect, it } from 'vitest';
import { applyAgenda } from '../src/lib/game/playerCareer/agenda';
import { betterStory, STREAM_LINES, storyFor, storyOf, TALK_ANSWERS, TALK_LINES, type CallStory, type StoryCall, type StoryKind } from '../src/lib/game/playerCareer/callStory';
import { chooseStartingOrg, createPlayerCareer, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { interviewView, rollInterview, SCRIPTS, SCRIPTS_IN } from '../src/lib/game/playerCareer/interviews';
import { answerTalk, momentTalk, withTalk } from '../src/lib/game/playerCareer/talks';
import type { Language } from '../src/lib/game/types';

const KINDS: StoryKind[] = ['lance', 'risco', 'erro'];
const LANGUAGES: Language[] = ['pt-BR', 'en', 'es'];
const call = (patch: Partial<StoryCall> = {}): StoryCall => ({
  key: '1:0', situationId: 'all-1', choice: 0, facts: { us: 1, them: 3, alive: true, kind: 'planted' }, won: true, quality: 'good', deciding: false, mapId: 'mirage', round: 19, team: 'Rival', ...patch
});
const story = (kind: StoryKind, key = '1:0'): CallStory => ({ key, kind, map: 'Mirage', round: 19, alive: '1x3', team: 'Rival' });
function career(seed: string): PlayerCareerState {
  const start = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  return startSeason(chooseStartingOrg(start, start.pendingDraw!.find((option) => option.kind === 'real')!.orgId));
}
const withStory = (state: PlayerCareerState, kind: StoryKind): PlayerCareerState => ({ ...state, calls: { story: story(kind, `${state.seasonNumber}:0`) } });

describe('que round vira assunto', () => {
  it('clutch ganho, risco que decidiu e erro que custou; o resto não', () => {
    expect(storyOf(call())).toEqual({ key: '1:0', kind: 'lance', map: 'Mirage', round: 19, alive: '1x3', team: 'Rival' });
    expect(storyOf(call({ won: false }))).toBeNull();
    const five = { us: 4, them: 4, alive: true, kind: 'open' as const };
    expect(storyOf(call({ facts: five, situationId: 'g:gap:mirage.L:arrisca+naoarrisca:0', deciding: true }))?.kind).toBe('risco');
    expect(storyOf(call({ facts: five, situationId: 'g:gap:mirage.L:naoarrisca+arrisca:0', deciding: true }))).toBeNull();
    expect(storyOf(call({ facts: five, won: false, quality: 'bad', deciding: true }))?.kind).toBe('erro');
    expect(storyOf(call({ facts: five, won: false, quality: 'bad' }))).toBeNull();
    // Morto, a jogada não foi sua.
    expect(storyOf(call({ facts: { us: 1, them: 3, alive: false, kind: 'planted' } }))).toBeNull();
  });

  it('fica o mais forte do campeonato, e campeonato novo começa do zero', () => {
    const big = { ...story('lance'), alive: '1x4' };
    expect(betterStory(story('erro'), story('lance'))?.kind).toBe('lance');
    expect(betterStory(big, story('lance'))).toBe(big);
    expect(betterStory(big, story('risco', '1:1'))?.kind).toBe('risco');
    expect(betterStory(big, null)).toBe(big);
  });
});

describe('os textos', () => {
  it('existem nas 3 línguas, com os mesmos espaços e sem fala inventada', () => {
    const slots = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))].sort();
    for (const language of LANGUAGES) for (const kind of KINDS) {
      TALK_LINES[language][kind].forEach((line, index) => {
        expect(slots(line), line).toEqual(slots(TALK_LINES['pt-BR'][kind][index]));
        expect(line).toContain('{who}');
        expect(line).not.toMatch(/["“”—]/);
      });
      STREAM_LINES[language][kind].forEach((line, index) => expect(slots(line)).toEqual(slots(STREAM_LINES['pt-BR'][kind][index])));
      for (const side of ['boa', 'ruim'] as const) for (const list of Object.values(TALK_ANSWERS[language][side])) expect(list).toHaveLength(2);
      if (language === 'pt-BR') continue;
      const [mine, base] = [SCRIPTS_IN[language][kind]!, SCRIPTS[kind]];
      expect(mine.questions.map(slots)).toEqual(base.questions.map(slots));
      expect(mine.answers.map((answer) => [answer.tone, answer.quotes.length])).toEqual(base.answers.map((answer) => [answer.tone, answer.quotes.length]));
      const view = interviewView({ topic: kind, moment: 'post', eventIndex: 0, event: 'Copa', team: 'Rival', detail: '1x3', map: 'Mirage', round: 19, pick: 0 }, language);
      for (const text of [view.question, ...view.answers.map((answer) => answer.quote)]) expect(text).not.toMatch(/[{}"“”—]|undefined/);
    }
  });
});

describe('onde vira assunto', () => {
  const result = (state: PlayerCareerState): TournamentResult => ({ name: state.calendar![0].name, placement: 'Fase suíça', rating: 1, opponents: [], orgId: state.orgId } as unknown as TournamentResult);

  it('alguém do time puxa o round, sem aspas, e não volta nele', () => {
    let talked = 0;
    for (let index = 0; index < 24; index += 1) {
      const state = withStory(career(`assunto-${index % 4}`), KINDS[index % 3]);
      const seeded = { ...state, seed: `${state.seed}-${index}` };
      const talk = momentTalk(seeded, 'post', 0);
      if (!talk?.told) continue;
      talked += 1;
      expect(talk.line).toContain(talk.speaker.name);
      expect(talk.line).toMatch(/19|1x3/);
      expect(talk.options.map((option) => option.key).sort()).toEqual(['firme', 'ouvir', 'propor']);
      const waiting = withTalk(seeded, talk);
      expect(storyFor(waiting, 'talk')).toBeNull();
      expect(storyFor(waiting, 'press')).not.toBeNull();
      expect(momentTalk({ ...waiting, pendingTalk: null }, 'post', 0)?.told).toBeUndefined();
      expect(answerTalk(waiting, 'ouvir').state.pendingTalk).toBeNull();
    }
    expect(talked).toBeGreaterThan(6);
  });

  it('o repórter pergunta do seu round, uma vez', () => {
    let asked = 0;
    for (let index = 0; index < 8; index += 1) {
      const state = withStory({ ...career(`press-${index}`), pendingTalk: null, pendingDilemma: null } as PlayerCareerState, 'lance');
      const next = rollInterview(state, 'post', 0, result(state));
      if (next.pendingInterview?.topic !== 'lance') continue;
      asked += 1;
      expect(interviewView(next.pendingInterview).question).toContain('Mirage');
      expect(storyFor(next, 'press')).toBeNull();
    }
    expect(asked).toBeGreaterThan(4);
  });

  it('a live fala do round e traz mais gente; sem round, tudo como antes', () => {
    const state = career('live-1');
    const plain = applyAgenda(state, 'stream-ranked');
    const told = applyAgenda(withStory(state, 'lance'), 'stream-ranked');
    expect(plain.line).toContain('Chat cheio');
    expect(told.line).toMatch(/1x3 na Mirage/);
    expect(told.state.fame ?? 0).toBeGreaterThan(plain.state.fame ?? 0);
    expect(storyFor(told.state, 'stream')).toBeNull();
    expect(applyAgenda(withStory(state, 'lance'), 'stream-ranked', 'en').line).toMatch(/1x3/);
  });
});
