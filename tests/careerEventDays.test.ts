// tests/careerEventDays.test.ts
// O dia de cada série sua: ocorrência, escolha, estudo e provocação. Tudo fixo pela seed, com efeito pequeno nos dois lados.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type CalendarEntry, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { advanceSceneRound } from './careerDayHelp';
import { actDay, applyDay, choicesOf, DAY_CHOICES, dayEdges, dayStops, openDay, DAY_TRAIN, loadOf, loadToday, OUT_CHANCE, TAUNT_TRAIT, pickDay, settleDays, waitingSeries, type DayLog } from '../src/lib/game/playerCareer/dayEvents';
import { finishSceneEvent, sceneEventResult, simulateSceneEvent, startSceneEvent } from '../src/lib/game/playerCareer/live';
import { TRAIN_CAP } from '../src/lib/game/playerCareer/squad';
import { settleEvent } from '../src/lib/game/playerCareer/eventClose';
import { settleStudies, studyFinding, studyTeam } from '../src/lib/game/playerCareer/teamStudy';
import { studyWeek } from '../src/lib/game/playerCareer/agenda';
import { MAX_TAUNTS, tauntNow, theirTaunt } from '../src/lib/game/playerCareer/taunts';

function career(seed: string, tier: 'S' | 'B' = 'S'): PlayerCareerState {
  const orgId = sceneOrgs.find((org) => org.name === 'Vitality')!.id;
  const base = createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed });
  const season = startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 90, age: 24 });
  const calendar = [{ index: 0, name: 'Etapa 1', status: 'UPCOMING', month: 3, tier, format: 'bracket8', finalBestOf: 3 }] as unknown as CalendarEntry[];
  return { ...season, calendar };
}
const state = career('dias-1');
const powers = (campaign: ReturnType<typeof startSceneEvent>['campaign']) => {
  const { series, mine } = waitingSeries(campaign)!;
  return mine === 'a' ? [series.config.teamA.power, series.config.teamB.power] : [series.config.teamB.power, series.config.teamA.power];
};
const against = waitingSeries(startSceneEvent(state, 0).campaign)!.against;

describe('o dia da série', () => {
  it('sai da seed: abrir de novo dá o mesmo dia, e no Tier S a tela sempre para', () => {
    const { campaign } = startSceneEvent(state, 0);
    const log = openDay(state, 0, campaign, null)!;
    expect(openDay(state, 0, startSceneEvent(state, 0).campaign, null)).toEqual(log);
    expect(dayStops(state, 0, log)).toBe(true);
    expect(dayStops(state, 0, { ...log, gone: true })).toBe(false);
    const small = { ...state, calendar: [{ ...state.calendar![0], tier: 'B' as const }] };
    expect(dayStops(small, 0, { against: against.id })).toBe(false);
    expect(dayStops(small, 0, { against: against.id, occ: { kind: 'trip', side: 'us' } })).toBe(true);
  });

  it('sem estudo e sem dia jogado, simular é o mesmo campeonato de antes; save sem os campos novos abre igual', () => {
    const plain = finishSceneEvent(startSceneEvent(state, 0).campaign);
    expect(simulateSceneEvent(state, 0).result).toEqual(sceneEventResult(state, 0, plain).result);
    const old = JSON.parse(JSON.stringify(state)) as PlayerCareerState;
    for (const key of ['friends', 'studies', 'duoMoves'] as const) delete (old as unknown as Record<string, unknown>)[key];
    expect(simulateSceneEvent(old, 0).result).toEqual(simulateSceneEvent(state, 0).result);
  }, 30000);

  it('ocorrência aparece às vezes, tira alguém em perto de 1 a cada 20, e nunca o seu player', () => {
    const { campaign } = startSceneEvent(state, 0);
    const logs = Array.from({ length: 3000 }, (_, index) => openDay({ ...state, seed: `sorteio-${index}` }, 0, campaign, null)!);
    const occ = logs.filter((log) => log.occ);
    expect(occ.length / logs.length).toBeGreaterThan(0.4);
    expect(occ.length / logs.length).toBeLessThan(0.5);
    const out = occ.filter((log) => log.occ!.kind === 'out');
    expect(out.length / occ.length).toBeGreaterThan(OUT_CHANCE * 0.4);
    expect(out.length / occ.length).toBeLessThan(OUT_CHANCE * 1.6);
    for (const log of occ) {
      expect(log.occ!.nick ?? log.occ!.sub?.nick).not.toBe('agora');
      expect(log.occ!.sub?.id.endsWith(':me') ?? false).toBe(false);
    }
  });

  it('a força anda pouco, só na série do dia, e aplicar duas vezes é igual a uma', () => {
    const { campaign } = startSceneEvent(state, 0);
    const [us, them] = powers(campaign);
    const log: DayLog = { against: against.id, occ: { kind: 'trip', side: 'us' }, pick: 'dormir', studied: true };
    expect(applyDay(state, campaign, log)).toBe(true);
    expect(powers(campaign)[0]).toBeCloseTo(us + 0.6, 5);
    expect(powers(campaign)[1]).toBeCloseTo(them, 5);
    expect(applyDay(state, campaign, log)).toBe(true);
    expect(powers(campaign)[0]).toBeCloseTo(us + 0.6, 5);
    for (const list of Object.values(DAY_CHOICES)) for (const choice of list) for (const value of [choice.us, choice.miss ?? 0]) expect(Math.abs(value)).toBeLessThanOrEqual(1);
    expect(advanceSceneRound(campaign)).toBe(true);
    expect(applyDay(state, campaign, log)).toBe(false);
  });

  it('com desfalque o reserva entra na escalação e o time perde força', () => {
    const { campaign } = startSceneEvent(state, 0);
    const [us] = powers(campaign);
    const { series, mine } = waitingSeries(campaign)!;
    const out = series.config.rosters![mine]!.players.find((player) => !player.id.endsWith(':me'))!;
    applyDay(state, campaign, { against: against.id, occ: { kind: 'out', side: 'us', sub: { id: out.id, nick: out.nickname!, sub: 'reserva', overall: 70 } }, pick: 'simples' });
    const nicks = series.config.rosters![mine]!.players.map((player) => player.nickname);
    expect(nicks).toContain('reserva');
    expect(nicks).not.toContain(out.nickname);
    expect(nicks).toHaveLength(5);
    expect(powers(campaign)[0]).toBeLessThan(us);
  });

  it('uma escolha e uma ação por dia; cansaço e moral só entram quando o campeonato fecha', () => {
    let log: DayLog = { against: against.id, occ: { kind: 'trip', side: 'us' } };
    log = pickDay(state, 'k', log, choicesOf(log)[1].key);
    expect(pickDay(state, 'k', log, choicesOf(log)[0].key)).toBe(log);
    const rested = actDay(state, 0, 'k', log, 'rest');
    expect(rested.state).toBe(state);
    expect(actDay(state, 0, 'k', rested.log, 'taunt').log).toBe(rested.log);
    const closed = settleDays({ ...state, fatigue: 20 }, { k: rested.log });
    expect(closed.state.fatigue).toBe(22);
    expect(settleDays(state, undefined).state).toBe(state);
  });

  it('treinar no dia afia a sua carta só naquela série, cansa pouco e deixa +1 quando fecha', () => {
    const { campaign } = startSceneEvent(state, 0);
    const [us] = powers(campaign);
    const { series, mine } = waitingSeries(campaign)!;
    const mineNow = () => series.config.rosters![mine]!.players.find((player) => player.id.endsWith(':me'))!;
    const before = Number(mineNow().clutch);
    expect(actDay(state, 0, 'k', { against: against.id }, 'train').log.act).toBeUndefined();
    const { log } = actDay(state, 0, 'k', { against: against.id }, 'train', { skill: 'clutch' });
    expect(log.later?.fatigue).toBe(DAY_TRAIN.fatigue);
    applyDay(state, campaign, log);
    applyDay(state, campaign, log);
    expect(Number(mineNow().clutch)).toBe(Math.min(99, before + DAY_TRAIN.sharp));
    expect(powers(campaign)[0]).toBeGreaterThan(us);
    const closed = settleDays({ ...state, trained: {} }, { a: log, b: log });
    expect(closed.state.trained.clutch).toBe(1);
    expect(settleDays({ ...state, trained: { clutch: TRAIN_CAP } }, { a: log }).state.trained.clutch).toBe(TRAIN_CAP);
  });

  it('provocar puxa o hexágono para o arrogante, uma vez por série e com limite no campeonato', () => {
    const taunted: DayLog = { against: 'x', act: { kind: 'taunt', result: 'crowd' }, later: { morale: 1 }, taunts: { '0:3': 'crowd', '0:9': 'hurt' } };
    expect(settleDays(state, { a: taunted }).cocky).toBe(TAUNT_TRAIT.step);
    const many = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((key) => [key, taunted]));
    expect(settleDays(state, many).cocky).toBe(TAUNT_TRAIT.step * TAUNT_TRAIT.max);
    const result = simulateSceneEvent(state, 0).result;
    const closed = (days: Record<string, DayLog>) => settleEvent({ ...state, liveEvent: { ...state.liveEvent, eventIndex: 0, days } } as PlayerCareerState, 0, result).state.traits?.arrogante ?? 0;
    expect(closed(many) - closed({})).toBe(TAUNT_TRAIT.step * TAUNT_TRAIT.max);
  });

  it('campeonato longo pesa e descansar resolve', () => {
    const day = (fatigue = 0): DayLog => ({ against: 'x', gone: true, ...(fatigue ? { later: { fatigue } } : {}) });
    const five = { a: day(), b: day(), c: day(), d: day(), e: day() };
    expect(loadOf(five)).toBe(10);
    const today: DayLog = { against: against.id, load: loadOf(five) };
    expect(dayEdges(state, today).us).toBeLessThan(0);
    expect(dayEdges(state, actDay(state, 0, 'k', today, 'rest').log).us).toBeGreaterThan(0);
    expect(loadOf({ a: day(-6), b: day() })).toBe(2);
    expect(loadToday({ against: 'x' }).us).toBe(0);
  });

  it('provocar antes do jogo tem os três desfechos, sem favorecer ninguém na média', () => {
    const seen = Array.from({ length: 400 }, (_, index) => actDay({ ...state, seed: `prov-${index}` }, 0, 'k', { against: against.id }, 'taunt').log);
    expect(new Set(seen.map((log) => log.act!.result))).toEqual(new Set(['crowd', 'hurt', 'woke']));
    const mean = seen.reduce((sum, log) => sum + dayEdges(state, log).them, 0) / seen.length;
    expect(Math.abs(mean)).toBeLessThan(0.1);
  });
});

describe('estudar um time com o coach', () => {
  it('caiu contra ele: vantagem e o que o coach achou; não caiu: o estudo se perde', () => {
    const studied = studyTeam(state, 0, { orgId: against.id, name: against.name });
    expect(openDay(studied, 0, startSceneEvent(studied, 0).campaign, null)!.studied).toBe(true);
    const finding = studyFinding(studied, 0, against.id)!;
    expect(finding.strong).not.toBe(finding.weak);
    expect(finding.opener.length).toBeGreaterThan(1);
    const { result } = simulateSceneEvent(studied, 0);
    expect(settleStudies(studied, 0, result)).toMatchObject({ lines: [], state: { studies: [] } });
    const lost = settleStudies(studied, 0, { ...result, opponents: [] });
    expect(lost.lines[0]).toContain(against.name);
    expect(lost.state.studies).toEqual([]);
  });

  it('na semana custa 1 bloco e vale uma vez', () => {
    const once = studyWeek(state, 0, { orgId: against.id, name: against.name });
    expect(once.state.week?.used).toBe(1);
    expect(once.state.studies).toHaveLength(1);
    const again = studyWeek(once.state, 0, { orgId: 'outro', name: 'Outro' });
    expect(again.state).toBe(once.state);
  });
});

describe('provocação na partida', () => {
  it('metade fica na moral, o resto se divide, e eles nem sempre provocam', () => {
    const mine = Array.from({ length: 600 }, (_, index) => tauntNow(state, against.id, `m-${index}`));
    const share = (result: string) => mine.filter((item) => item.result === result).length / mine.length;
    expect(share('crowd')).toBeGreaterThan(0.42);
    expect(Math.abs(mine.reduce((sum, item) => sum + item.lift, 0) / mine.length)).toBeLessThan(0.004);
    const theirs = Array.from({ length: 600 }, (_, index) => theirTaunt(state, against.id, `t-${index}`));
    expect(theirs.filter(Boolean).length / 600).toBeLessThan(0.45);
    expect(MAX_TAUNTS).toBe(2);
  });
});
