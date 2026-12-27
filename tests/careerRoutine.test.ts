// Treino e rotina: o dia de treino, a lição de casa, o ritmo antes de campeonato grande, as férias e a noite de véspera.
import { describe, expect, it } from 'vitest';
import { blocksLeft } from '../src/lib/game/playerCareer/agenda';
import { pickSleep, sleepEffect, type DayLog } from '../src/lib/game/playerCareer/dayEvents';
import { createPlayerCareer, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import { playbookOf } from '../src/lib/game/playerCareer/playbook';
import { answerHome, breakReady, choosePace, coachReview, dayNow, dayReady, paceReady, pickBlock, routineDoors, startDay, takeBreak } from '../src/lib/game/playerCareer/routine';

function career(seed: string, over: Partial<PlayerCareerState> = {}): PlayerCareerState {
  const base = createPlayerCareer({ seed, nick: 'Neo', country: 'Brazil', role: 'rifler', archetype: 'prodigio', age: 20 });
  return { ...startSeason({ ...base, orgId: 'furia-2026', drawDone: true, pendingDraw: null, overall: 88 }), fatigue: 30, form: 0, ...over };
}
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));
/** Pula para o primeiro campeonato que serve. */
const jump = (state: PlayerCareerState, ok: (entry: NonNullable<PlayerCareerState['calendar']>[number]) => boolean): PlayerCareerState => {
  const at = state.calendar!.findIndex(ok);
  return { ...state, calendar: state.calendar!.map((entry, index) => (index < at ? { ...entry, status: 'PLAYED' as const } : entry)) };
};

describe('dia de treino', () => {
  it('uma vez por campeonato, sem gastar bloco, e igual ao recarregar', () => {
    const state = career('treino-1');
    expect(dayReady(state)).toBe(true);
    const day = startDay(state, 'testar');
    expect(blocksLeft(day.state)).toBe(blocksLeft(state));
    expect(dayNow(day.state)!.scrims).toHaveLength(2);
    expect(dayNow(startDay(copy(state), 'testar').state)).toEqual(dayNow(day.state));
    expect(startDay(day.state, 'valer').state).toBe(day.state);
    expect(day.state.fatigue).toBe(33);
  });
  it('testar melhora a jogada mesmo perdendo; jogar para valer só dá forma com os dois mapas', () => {
    let formed = 0;
    let bad = 0;
    for (let i = 0; i < 40; i += 1) {
      const state = career(`treino-${i}`);
      const test = startDay(state, 'testar').state;
      const id = dayNow(test)!.tactic!;
      expect(playbookOf(test).tactics[id].p).toBeGreaterThan(playbookOf(state).tactics[id]?.p ?? 0);
      const real = startDay(state, 'valer').state;
      const won = dayNow(real)!.scrims.filter((scrim) => scrim.us > scrim.them).length;
      expect(real.form).toBe(won === 2 ? 1 : 0);
      expect(dayNow(real)!.home).toBe(won === 0 ? 'espera' : undefined);
      if (won === 2) formed += 1;
      if (won === 0) {
        bad += 1;
        expect(answerHome(real, true).state.form).toBe(1);
        const later = answerHome(real, false).state;
        expect([later.form, later.fatigue, later.morale]).toEqual([real.form, real.fatigue, real.morale]);
      }
    }
    expect(formed).toBeGreaterThan(3);
    expect(bad).toBeGreaterThan(3);
  });
  it('o seu horário vale uma vez', () => {
    const day = startDay(career('treino-3'), 'valer').state;
    expect(pickBlock(day, 'cedo').state.fatigue).toBe(27);
    const demo = pickBlock(day, 'demo').state;
    expect(lifeOf(demo).coachTrust).toBe(lifeOf(day).coachTrust + 3);
    expect(pickBlock(demo, 'cedo').state).toBe(demo);
    expect(Object.values(pickBlock(day, 'sozinho').state.trained ?? {}).reduce((sum, value) => sum + value, 0)).toBe(1);
  });
  it('a revisão só conta o que está na ficha da última partida', () => {
    const state = career('treino-4');
    expect(coachReview(state)).toMatch(/Sem partida/);
    const sheet = { m: [['nuke', 4, 13]], u: [['Neo', 15, 14, 2, 70, 110, 1]], t: [] };
    const done = { ...state, calendar: state.calendar!.map((entry, index) => (index ? entry : { ...entry, status: 'PLAYED', result: { name: 'x', placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1, opponents: [{ team: 'Rival', won: false, sheet }] } })) } as never;
    expect(coachReview(done)).toBe('Contra Rival, Nuke acabou 4 a 13. O coach refez o começo dos rounds.');
  });
  it('lan house não tem dia de treino nem ritmo', () => {
    const state = career('treino-5', { orgId: 'lan-house' });
    expect(dayReady(state)).toBe(false);
    expect(paceReady(state)).toBe(false);
  });
});

describe('ritmo da semana', () => {
  it('só antes de Major ou Tier S; o IGL decide e o resto depende do coach', () => {
    const before = jump(career('ritmo-1'), (entry) => entry.tier === 'S' && entry.kind !== 'qualifier');
    expect(paceReady(before)).toBe(true);
    const small = { ...before, calendar: before.calendar!.map((entry) => ({ ...entry, tier: 'B' as const, format: 'bracket8' as const })) };
    expect(paceReady(small)).toBe(false);
    const igl = choosePace({ ...before, role: 'igl' }, 'pesado').state;
    expect(igl.fatigue).toBe(38);
    expect(paceReady(igl)).toBe(false);
    expect(blocksLeft(igl)).toBe(blocksLeft(before));
    const got = Array.from({ length: 30 }, (_, i) => choosePace({ ...before, seed: `coach-${i}`, life: { ...lifeOf(before), coachTrust: 20 } }, 'leve').state.routine!.pace!.got);
    expect(new Set(got)).toEqual(new Set(['leve', 'normal']));
  });
});

describe('férias', () => {
  it('uma vez por ano, na pausa do meio', () => {
    const start = career('ferias-1', { fatigue: 50 });
    expect(breakReady(start)).toBe(false);
    const mid = jump(start, (entry) => (entry.month ?? 0) >= 7);
    expect(breakReady(mid)).toBe(true);
    const home = takeBreak({ ...mid, life: { ...lifeOf(mid), homesick: 60 } }, 'casa').state;
    expect(home.fatigue).toBe(30);
    expect(lifeOf(home).homesick).toBe(20);
    expect(breakReady(home)).toBe(false);
    expect(takeBreak(mid, 'treino').state.fatigue).toBe(62);
    expect(routineDoors(mid).map((door) => door.view)).toContain('ferias');
  });
});

describe('a noite de véspera', () => {
  it('jogo cedo premia quem dormiu; à noite ninguém perde força', () => {
    expect(sleepEffect('cedo', 11 * 60).us).toBeGreaterThan(0);
    expect(sleepEffect('servidor', 11 * 60).us).toBeLessThan(0);
    expect((['cedo', 'normal', 'servidor'] as const).map((kind) => sleepEffect(kind, 20 * 60).us)).toEqual([0, 0, 0]);
    const log: DayLog = { against: 'x', eve: true };
    const slept = pickSleep(log, 'cedo', 11 * 60);
    expect(slept.later?.fatigue).toBe(-2);
    expect(pickSleep(slept, 'servidor', 11 * 60)).toBe(slept);
    expect(pickSleep({ against: 'x' }, 'cedo', 0)).toEqual({ against: 'x' });
  });
});
