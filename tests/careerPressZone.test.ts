// tests/careerPressZone.test.ts
// A entrevista depois de cada jogo: a chance pelos fãs e pela fama no time, o assunto certo e o que ela deixa.
import { describe, expect, it } from 'vitest';
import { settleDays } from '../src/lib/game/playerCareer/dayEvents';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { brazilian, fameSeat, pressChance, rollZone, ZONE_CAP, ZONE_SCRIPTS, zoneTopics, zoneView, type ZoneTalk, type ZoneTone, type ZoneTopic } from '../src/lib/game/playerCareer/pressZone';
import { eventSetup, eventDone, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { career, mine } from './helpers/careerWorld';

const at = (fame: number, patch = {}) => career('zona', 1, { fame, calendar: [{ index: 0, name: 'Copa A', status: 'PLAYED', month: 3, tier: 'S', result: mine('Copa A') }, { index: 1, name: 'Copa B', status: 'UPCOMING', month: 5, tier: 'S' }] as never, ...patch });
const facts = { won: true, maps: [{ won: true, gap: 3 }, { won: true, gap: 4 }], rating: 1, gap: 0, crowd: false };

describe('chance de ser chamado', () => {
  it('sobe com os fãs, com a fama dentro do time e com a torcida brasileira', () => {
    const chances = [500, 6000, 30000, 200000].map((fame) => pressChance(at(fame)));
    expect(chances).toEqual([...chances].sort((a, b) => a - b));
    expect(chances.at(-1)).toBeGreaterThanOrEqual(0.9);
    expect(chances[0]).toBeGreaterThan(0.4);
    expect(fameSeat(at(500000))).toBe(0);
    expect(fameSeat(at(0))).toBeGreaterThan(fameSeat(at(500000)));
    expect(brazilian(at(0, { country: 'Brazil' }))).toBe(true);
    expect(pressChance(at(30000), false)).toBeLessThan(pressChance(at(30000)));
  });
});

describe('assunto', () => {
  it('sai do que aconteceu na série', () => {
    expect(zoneTopics(facts)).toEqual(['vitoria']);
    expect(zoneTopics({ ...facts, gap: 20 })[0]).toBe('zebra');
    expect(zoneTopics({ ...facts, won: false, gap: -20, maps: [{ won: false, gap: 3 }, { won: false, gap: 4 }] })[0]).toBe('susto');
    expect(zoneTopics({ ...facts, maps: [{ won: false, gap: 3 }, { won: true, gap: 4 }, { won: true, gap: 2 }] })[0]).toBe('virada');
    expect(zoneTopics({ ...facts, best: true })).toContain('craque');
    expect(zoneTopics({ ...facts, won: false, maps: [{ won: false, gap: 8 }, { won: false, gap: 9 }] })).toEqual(['surra', 'derrota']);
    expect(zoneTopics({ ...facts, crowd: true })).toContain('galera');
  });
  it('todo texto existe nas três línguas, sem travessão nem marca sobrando', () => {
    for (const topic of Object.keys(ZONE_SCRIPTS) as ZoneTopic[]) for (const pick of ZONE_SCRIPTS[topic].ask.keys()) for (const language of ['pt-BR', 'en', 'es'] as const) {
      const view = zoneView(at(10), { topic, pick, won: true, team: 'Vitality', score: '2 a 1', rating: '1.31' }, language);
      expect(view.answers.length).toBe(3);
      for (const quotes of Object.values(ZONE_SCRIPTS[topic].say)) expect(quotes.length).toBe(ZONE_SCRIPTS[topic].ask.length);
      for (const text of [view.question, ...view.answers.flatMap((one) => [one.quote, one.label, one.hint])]) { expect(text.length).toBeGreaterThan(3); expect(text).not.toMatch(/—|[{}]|undefined/); }
    }
  });
});

describe('dentro do campeonato', () => {
  it('fala do jogo que acabou, com o placar certo, e recarregar dá a mesma pergunta', () => {
    const state = at(300000, { calendar: undefined });
    const base = career('zona-jogo', 1, { fame: 300000 });
    const index = base.calendar!.findIndex((entry) => entry.status === 'UPCOMING' && entry.kind !== 'qualifier');
    expect(state).toBeTruthy();
    let campaign = startSceneEvent(base, index).campaign;
    const setup = eventSetup(base, index);
    expect(rollZone(base, campaign, 'x', [], true, false)).toBeNull();
    let asked = 0; let games = 0; let seen = 0;
    for (let step = 0; step < 9000 && !eventDone(campaign, setup); step += 1) {
      campaign = stepSceneEvent(campaign).campaign;
      const played = campaign.run.matches.filter((series) => series.winnerId && [series.teamA.id, series.teamB.id].includes(campaign.userTeamId));
      if (played.length === seen) continue;
      seen = played.length; games += 1;
      const talk = rollZone(base, campaign, `jogo-${seen}`, [], true, false);
      expect(rollZone(base, campaign, `jogo-${seen}`, [], true, false)).toEqual(talk);
      if (!talk) continue;
      asked += 1;
      const last = played.at(-1)!;
      expect(talk.won).toBe(last.winnerId === campaign.userTeamId);
      expect(talk.team).toBe(last.teamA.id === campaign.userTeamId ? last.teamB.name : last.teamA.name);
      expect(talk.score).toBe(`${Math.max(last.scoreA, last.scoreB)} a ${Math.min(last.scoreA, last.scoreB)}`);
    }
    expect(games).toBeGreaterThan(0);
    expect(asked).toBeGreaterThan(0);
  }, 30_000);

  it('o que você disse entra no fim, com teto, e a última resposta vira uma notícia', () => {
    const state = at(1000);
    const day = (answer?: ZoneTone) => ({ against: 'x', press: { topic: 'vitoria', pick: 0, won: true, team: 'Vitality', score: '2 a 0', ...(answer ? { answer } : {}) } as ZoneTalk, pressDone: true });
    expect(settleDays(state, { a: day() }, 0).state).toBe(state);
    const many = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`d${index}`, day('provocador')]));
    const after = settleDays(state, many, 0).state;
    expect(after.reputation).toBe((state.reputation ?? 50) - ZONE_CAP.rep);
    const kind = settleDays(state, { a: day('time'), b: day('torcida') }, 0);
    expect(kind.state.fame).toBeGreaterThan(state.fame ?? 0);
    const said = careerNews(kind.state).filter((item) => item.kind === 'entrevista');
    expect(said.length).toBe(1);
    expect(said[0].text).toContain('Copa A');
  });
});
