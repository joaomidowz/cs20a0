// O que acontece dentro da arena: PC, pausa técnica, intervalo, barulho, mídia e o jogo de antes que atrasa.
import { describe, expect, it } from 'vitest';
import { arenaSpent, bestInPause, momentNow, noiseEdge, planOf, playMoment, reactionOf, NOISE, PAUSE_CHANCE, PC_CHANCE } from '../src/lib/game/playerCareer/arena';
import { dayEdges, pickMedia, pickNoise, type DayLog } from '../src/lib/game/playerCareer/dayEvents';
import { kickoffs, pushedBack } from '../src/lib/game/playerCareer/eventDay';
import { deskOf, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { createPlayerCareer, startSeason } from '../src/lib/game/playerCareer/engine';

const rounds = (wins: string) => { let a = 0; let b = 0; return [...wins].map((side) => (side === 'a' ? (a += 1) : (b += 1), { a, b })); };
const table = (wins: string, run: unknown = null) => {
  const moods: Array<[number, number]> = [];
  const desk = { mine: 'a', meId: 'x:me', run, setMood: (_: unknown, lift: number, count: number) => moods.push([lift, count]) };
  return { moods, desk, map: { rounds: rounds(wins), finished: false, draft: null } } as never as Parameters<typeof playMoment>[0] & { moods: Array<[number, number]> };
};
const series = (index: number) => ({ phase: 'live', current: { index } }) as never;

describe('dentro da arena', () => {
  it('é raro, sempre no meio do mapa, e o mesmo mapa repete o mesmo momento', () => {
    const plans = Array.from({ length: 6000 }, (_, index) => planOf(`s${index}`, 0));
    const hits = plans.filter(Boolean);
    expect(hits.length / plans.length).toBeGreaterThan((PC_CHANCE + PAUSE_CHANCE) * 0.75);
    expect(hits.length / plans.length).toBeLessThan((PC_CHANCE + PAUSE_CHANCE) * 1.25);
    for (const plan of hits) { expect(plan!.round).toBeGreaterThanOrEqual(4); expect(plan!.round).toBeLessThanOrEqual(18); }
    expect(planOf('s1', 0)).toEqual(planOf('s1', 0));
  });
  it('só uma vez por campeonato, e recarregar traz a resposta de volta', () => {
    const seed = Array.from({ length: 900 }, (_, index) => `s${index}`).find((key) => planOf(key, 0)?.kind === 'pc')!;
    const plan = planOf(seed, 0)!;
    const at = table('ab'.repeat(10).slice(0, plan.round));
    const found = momentNow(series(0), at, seed, undefined, false)!;
    expect(found.answered).toBeNull();
    expect(momentNow(series(0), at, seed, undefined, true)).toBeNull();
    expect(momentNow(series(0), at, seed, { picks: { [found.moment.key]: 'pausa' } }, true)?.answered).toBe('pausa');
    expect(arenaSpent([{ arena: { picks: { 'break:1': 'comer' } } }])).toBe(false);
    expect(arenaSpent([{ arena: { picks: { [found.moment.key]: '-' } } }])).toBe(true);
    expect(arenaSpent([{ occ: { kind: 'gear' } }])).toBe(true);
  });
  it('cada problema tem um jeito certo, e não reagir é o pior', () => {
    expect(reactionOf('mouse', 'trocar')).toBe('good');
    expect(reactionOf('tela', 'pausa')).toBe('good');
    expect(reactionOf('aviso', 'seguir')).toBe('good');
    expect(reactionOf('fone', '-')).toBe('slow');
    const lift = (pick: string) => { const at = table('ab'); playMoment(at, { kind: 'pc', key: 'k', map: 0, round: 2, problem: 'mouse' }, pick); return at.moods[0][0]; };
    expect(lift('trocar')).toBeGreaterThan(lift('pausa'));
    expect(lift('pausa')).toBeGreaterThan(lift('seguir'));
    expect(lift('seguir')).toBeGreaterThan(lift('-'));
  });
  it('a pausa técnica esfria o embalo, menos o seu se você manteve o time aquecido', () => {
    expect(bestInPause(table('baaa').map, 'a')).toBe('aquecido');
    expect(bestInPause(table('abbb').map, 'a')).toBe('leve');
    expect(bestInPause(table('abab').map, 'a')).toBe('round');
    const moment = { kind: 'pause', key: 'k', map: 0, round: 4, best: 'aquecido' } as const;
    const kept = table('baaa', { side: 'a', left: 2 }); playMoment(kept, moment, 'aquecido'); expect(kept.desk.run).not.toBeNull();
    const lost = table('baaa', { side: 'a', left: 2 }); playMoment(lost, moment, 'leve'); expect(lost.desk.run).toBeNull();
    const theirs = table('abbb', { side: 'b', left: 2 }); playMoment(theirs, moment, 'aquecido'); expect(theirs.desk.run).toBeNull();
  });
  it('o intervalo só existe do segundo mapa em diante', () => {
    expect(momentNow(series(0), table(''), 'x', undefined, false)).toBeNull();
    expect(momentNow(series(1), table(''), 'x', undefined, false)?.moment.kind).toBe('break');
  });
  it('o fone corta a torcida: bom fora, ruim em casa', () => {
    expect(NOISE.alto.contra).toBeGreaterThan(0); expect(NOISE.alto.casa).toBeLessThan(0); expect(NOISE.baixo.casa).toBeGreaterThan(0);
    expect(noiseEdge(undefined, 'alto')).toBe(0);
    const state = createPlayerCareer({ seed: 'arena', nick: 'teste', country: 'Brazil', role: 'rifler' });
    const log: DayLog = { against: 'x', noise: 'casa' };
    expect(dayEdges(state, pickNoise(log, 'baixo')).us).toBeGreaterThan(dayEdges(state, log).us);
    expect(pickNoise(pickNoise(log, 'baixo'), 'alto').arena?.noise).toBe('baixo');
    const media = pickMedia(state, { against: 'x', mediaDay: true }, 'provocador', 'time');
    expect(media.later?.fame).toBeGreaterThan(0); expect(media.later?.bond).toBe(1);
    expect(pickMedia(state, media, 'serio', 'bracos')).toBe(media);
  });
  it('jogo longo no mesmo palco empurra o seu, e nunca adianta ninguém', () => {
    const map = (count: number) => ({ rounds: Array.from({ length: count }, () => ({ a: 0, b: 0 })) });
    const make = (id: string, counts: number[]) => ({ id, maps: counts.map(map) }) as never;
    const ids = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const planned = kickoffs(ids, 'h');
    const [first, , third] = [...planned.keys()];
    const quick = pushedBack(ids.map(({ id }) => make(id, [20, 20])), planned, third, 0);
    expect([...quick]).toEqual([...planned]);
    const long = pushedBack(ids.map(({ id }) => make(id, id === first ? [30, 36, 30] : [20, 20])), planned, third, 0);
    expect(long.get(third)! - planned.get(third)!).toBe(45);
    expect(pushedBack(ids.map(({ id }) => make(id, [20, 20])), planned, third, 0, 40).get(third)! - planned.get(third)!).toBe(40);
  });
  it('no campeonato de verdade o intervalo aparece em todo mapa depois do primeiro, uma vez', () => {
    const base = createPlayerCareer({ seed: 'arena2', nick: 'Neo', country: 'Brazil', role: 'rifler', age: 20 });
    const state = startSeason({ ...base, orgId: 'furia-2026', drawDone: true, pendingDraw: null, overall: 88 });
    const index = state.calendar!.findIndex((entry) => entry.tier === 'S' && entry.kind !== 'qualifier');
    let live = startSceneEvent(state, index).campaign;
    const breaks = new Set<string>();
    const stops = new Set<string>();
    for (let step = 0; step < 6000 && !live.engine.finished; step += 1) {
      const mine = live.engine.rounds.at(-1)?.series.find((item) => item.config.teamA.id === live.userTeamId || item.config.teamB.id === live.userTeamId);
      const found = mine && momentNow(mine, deskOf(live), mine.config.id, undefined, false);
      if (found) (found.moment.kind === 'break' ? breaks : stops).add(`${mine.config.id}:${found.moment.key}`);
      const next = stepSceneEvent(live).campaign;
      if (next === live && !mine) break;
      live = next;
    }
    const maps = live.engine.rounds.flatMap((round) => round.series).filter((item) => item.config.teamA.id === live.userTeamId || item.config.teamB.id === live.userTeamId);
    expect(maps.length).toBeGreaterThan(0);
    expect(breaks.size).toBe(maps.reduce((sum, item) => sum + Math.max(0, item.maps.length - 1), 0));
    expect(breaks.size).toBeGreaterThan(0);
  });
});
