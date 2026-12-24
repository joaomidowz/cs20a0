// tests/playerCareerResume.test.ts
// Fechar o jogo no meio do campeonato e voltar: a chave é a mesma e nenhuma série jogada se perde. Antes, da terceira
// série de uma suíça em diante, os jogos dos outros eram refeitos com a força crua dos times e a chave mudava.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache } from '../src/lib/game/playerCareer/circuit';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { eventDone, eventSetup, finishSceneEvent, majorEntryStage, sceneEventResult, serializeSceneEvent, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';

function seasonAt(seed: string): PlayerCareerState {
  const org = sceneOrgs.find((item) => item.level === 1 && item.region === 'eu')!;
  return startSeason({ ...createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed }), orgId: org.id, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 88 });
}
const copyOf = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
afterEach(() => clearWorldCache());

describe('retomar o campeonato', () => {
  for (const format of ['swiss16', 'major'] as const) {
    it(`${format}: em qualquer ponto a chave volta igual e termina igual`, () => {
      let deepest = 0;
      for (const seed of ['volta-1', 'volta-2']) {
        const state = seasonAt(seed);
        const entry = state.calendar!.find((item) => item.format === format);
        if (!entry) continue;
        const stage = format === 'major' ? majorEntryStage(state, entry.index) : null;
        if (format === 'major' && !stage) continue;
        const setup = eventSetup(state, entry.index, stage);
        let campaign = startSceneEvent(state, entry.index, undefined, stage).campaign;
        const saves: Array<Record<string, unknown>> = [];
        for (let guard = 0; guard < 4000 && !eventDone(campaign, setup); guard += 1) {
          campaign = stepSceneEvent(campaign).campaign;
          const played = serializeSceneEvent(campaign);
          if (Object.keys(played).length > saves.length) saves.push(copyOf(played));
        }
        for (const [index, played] of saves.entries()) {
          const back = startSceneEvent(state, entry.index, copyOf(played), stage).campaign;
          expect([...back.restoredSeriesIds].sort(), `${seed}, ${index + 1} séries`).toEqual(Object.keys(played).sort());
        }
        const last = startSceneEvent(state, entry.index, copyOf(saves.at(-1)!), stage).campaign;
        expect(sceneEventResult(state, entry.index, finishSceneEvent(last), stage).result).toEqual(sceneEventResult(state, entry.index, finishSceneEvent(campaign), stage).result);
        deepest = Math.max(deepest, saves.length);
      }
      expect(deepest).toBeGreaterThanOrEqual(3);
    }, 40_000);
  }

  it('save que não encaixa inteiro abre com o que der, sem quebrar', () => {
    const state = seasonAt('volta-1');
    const entry = state.calendar!.find((item) => item.format === 'swiss16')!;
    let campaign = startSceneEvent(state, entry.index).campaign;
    for (let guard = 0; guard < 400 && !Object.keys(serializeSceneEvent(campaign)).length; guard += 1) campaign = stepSceneEvent(campaign).campaign;
    const played = copyOf(serializeSceneEvent(campaign));
    const [id] = Object.keys(played);
    const back = startSceneEvent(state, entry.index, { ...played, 'swiss-r9-m9-user-ninguem': played[id] }).campaign;
    expect(back.restoredSeriesIds).toEqual([id]);
    expect(back.finished).toBe(false);
  });
});
