import { describe, expect, it } from 'vitest';
import { crowdOf, fansByCountry, lovedIn } from '../src/lib/game/playerCareer/crowd';
import { dayKey, openDay, pickSign, waitingSeries, type DayLog } from '../src/lib/game/playerCareer/dayEvents';
import { createPlayerCareer, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { deskFor, deskUpsets, queueAt } from '../src/lib/game/playerCareer/fanDay';
import { startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { answerFan, answerStorm, farewell, settleFans, stormAnswers, topCountries } from '../src/lib/game/playerCareer/fans';
import { routineDoors } from '../src/lib/game/playerCareer/routine';

const base = (patch: Partial<PlayerCareerState> = {}): PlayerCareerState => ({
  ...startSeason({ ...createPlayerCareer({ nick: 'Bolso', country: 'Brazil', role: 'rifler', seed: 'torcida' } as never), pendingDraw: null, orgId: 'furia-2026', overall: 84 } as PlayerCareerState), fame: 40000, ...patch
});
const result = (placement: string, patch: Partial<TournamentResult> = {}) => ({ name: 'Teste', tier: 'S', placement, rating: 0.8, overallDelta: 0, ...patch }) as TournamentResult;
/** Põe o próximo campeonato num lugar e tier. */
const at = (state: PlayerCareerState, location: string, tier = 'S') => {
  const index = state.calendar!.find((entry) => entry.status === 'UPCOMING' && entry.kind !== 'qualifier')!.index;
  return { index, state: { ...state, calendar: state.calendar!.map((entry) => (entry.index === index ? { ...entry, location, tier, format: 'swiss' } : entry)) } as PlayerCareerState };
};

describe('fãs por país', () => {
  it('save antigo começa em casa e a soma sempre bate com os fãs', () => {
    const { state, index } = at(base(), 'Colônia, Alemanha');
    expect(topCountries(state)).toEqual([{ country: 'Brazil', fans: 40000 }]);
    const { state: next } = settleFans(state, { ...state, fame: 60000 }, index, result('Campeão'));
    expect(Object.values(fansByCountry(next)).reduce((sum, value) => sum + value, 0)).toBeCloseTo(60000, 0);
    expect(fansByCountry(next).Germany).toBeCloseTo(10000, 0);
    const lost = settleFans(next, { ...next, fame: 30000 }, index, result('Quartas')).state;
    expect(fansByCountry(lost).Germany).toBeCloseTo(5000, 0);
  });
  it('país com muito fã deixa a arena a favor, e sem fã nada muda', () => {
    const { state, index } = at(base(), 'Colônia, Alemanha');
    expect(crowdOf(state, index)).toBeNull();
    const loved = { ...state, fans: { by: { Brazil: 25000, Germany: 15000 } } };
    expect(lovedIn(loved, 'Germany')).toBe(true);
    expect(crowdOf(loved, index)).toBe('casa');
  });
});

describe('fila de autógrafos', () => {
  it('só na arena, no primeiro dia do mata-mata, e a escolha vale uma vez', () => {
    const { state, index } = at(base(), 'Colônia, Alemanha');
    expect(queueAt(state, index, 'quarterfinal')).toBe(true);
    expect(queueAt(state, index, 'quarterfinal', true)).toBe(false);
    expect(queueAt(state, index, 'semifinal')).toBe(true);
    const live = { ...state, liveEvent: { eventIndex: index, days: { a: { against: 'x', queue: true } } } } as unknown as PlayerCareerState;
    expect(queueAt(live, index, 'semifinal')).toBe(false);
    expect(queueAt(state, index, 'stage3')).toBe(false);
    expect(queueAt({ ...state, fame: 100 }, index, 'quarterfinal')).toBe(false);
    const log: DayLog = { against: 'x', queue: true };
    const done = pickSign(state, log, 'todos');
    expect(done.later!.fatigue).toBe(5);
    expect(done.later!.fame).toBeGreaterThan(0);
    expect(pickSign(state, done, 'elenco')).toBe(done);
  });
});

describe('mesa de análise', () => {
  it('só usa dado do jogo e conta quem venceu contra a aposta', () => {
    const { state, index } = at(base(), 'Colônia, Alemanha');
    const desk = deskFor(state, index, { id: 'vitality-2026', name: 'Vitality' }, [2, 1, 3, 0], { us: [{ overall: 80 }], them: [{ overall: 90 }] })!;
    expect(desk.fav).toBe('them');
    expect(deskFor(state, index, { id: 'vitality-2026', name: 'Vitality' }, [0, 0, 0, 0], { us: [{ overall: 90 }], them: [{ overall: 90.3 }] })!.fav).toBeNull();
    expect(desk.form).toEqual([2, 1, 3, 0]);
    expect(desk.met).toEqual([0, 0]);
    const days = { a: { against: 'v', desk: { ...desk, fav: 'them' as const } }, b: { against: 'w', desk: { ...desk, team: 'Falcons', fav: 'us' as const } } };
    const opponents = [{ team: 'Vitality', won: true }, { team: 'Falcons', won: true }];
    expect(deskUpsets(days, result('Semis', { opponents }))).toEqual(['Vitality']);
    expect(deskUpsets(days, result('Semis', { opponents: [{ team: 'Vitality', won: false }] }))).toEqual([]);
  });
});

it('no jogo seguinte a mesa diz se acertou o anterior', () => {
  let told = 0;
  for (let seed = 0; seed < 8; seed += 1) {
    const { state, index } = at(base({ seed: `mesa${seed}` }), 'Colônia, Alemanha');
    let live = startSceneEvent(state, index).campaign;
    const days: Record<string, DayLog> = {};
    for (let step = 0; step < 9000 && !live.engine.finished; step += 1) {
      const waiting = waitingSeries(live);
      const key = waiting && dayKey(null, waiting.series.config.id);
      if (key && !days[key]) {
        const log = openDay({ ...state, liveEvent: { eventIndex: index, played: {}, stage: null, days } } as unknown as PlayerCareerState, index, live, null)!;
        const before = Object.values(days).at(-1);
        if (before?.desk?.fav) {
          const last = live.engine.rounds.flatMap((round) => round.series).filter((item) => item.phase === 'finished' && [item.config.teamA.id, item.config.teamB.id].includes(live.userTeamId)).at(-1)!;
          expect(log.deskLast).toEqual({ team: before.desk.team, right: (before.desk.fav === 'us') === (last.winnerId === live.userTeamId) });
          told += 1;
        } else expect(log.deskLast).toBeUndefined();
        days[key] = log;
      }
      live = stepSceneEvent(live).campaign;
    }
  }
  expect(told).toBeGreaterThan(2);
}, 30000);

describe('fã de carteirinha', () => {
  it('se despede no fim da carreira, e save sem fã não mostra nada', () => {
    expect(farewell(base())).toBeNull();
    expect(farewell(base({ fans: { by: {}, hard: { name: 'Duda', city: 'Natal', since: 2026, log: [] } } }))).toBe('Duda, de Natal, acompanhou você desde 2026 e estava lá no último dia.');
  });
  it('é sempre a mesma pessoa, volta em momento de verdade e some da lista ao responder', () => {
    const { state, index } = at(base(), 'Colônia, Alemanha');
    const first = settleFans(state, state, index, result('Semis')).state;
    expect(first.fans!.hard!.open).toBe('estreia');
    expect(settleFans(state, state, index, result('Semis')).state).toEqual(first);
    expect(routineDoors(first).some((door) => door.view === 'fa')).toBe(true);
    const done = answerFan(first, 'camisa').state;
    expect(routineDoors(done).some((door) => door.view === 'fa')).toBe(false);
    const quiet = settleFans(done, done, index, result('Semis')).state;
    expect(quiet.fans!.hard!.open).toBeUndefined();
    const final = settleFans(quiet, quiet, index, result('Vice')).state;
    expect(final.fans!.hard!).toMatchObject({ name: first.fans!.hard!.name, open: 'final' });
    expect(settleFans(final, { ...final, orgId: 'mibr-2026' }, index, result('Vice')).state.fans!.hard!.open).toBeUndefined();
  });
});

describe('comentários pesados', () => {
  it('só com muitos fãs, queda cedo e campeonato grande', () => {
    const open = (patch: Partial<PlayerCareerState>, placement = 'Fase suíça', tier = 'S') => Array.from({ length: 30 }, (_, i) => {
      const { state, index } = at(base({ ...patch, seed: `c${i}` }), 'Colônia, Alemanha', tier);
      return Boolean(settleFans(state, state, index, result(placement)).state.fans!.storm?.open);
    }).filter(Boolean).length;
    expect(open({})).toBeGreaterThan(8);
    expect(open({ fame: 5000 })).toBe(0);
    expect(open({}, 'Semis')).toBe(0);
    expect(open({}, 'Fase suíça', 'B')).toBe(0);
  });
  it('responde uma vez, e defender só existe com um parceiro no assunto', () => {
    const state = base({ fans: { by: {}, storm: { season: 1, index: 0, open: true } } });
    expect(stormAnswers(state)).toEqual(['fechar', 'equipe', 'ler']);
    const done = answerStorm(state, 'fechar').state;
    expect(done.fame).toBe(39600);
    expect(done.fans!.storm!.open).toBe(false);
    expect(answerStorm(done, 'ler').state).toBe(done);
  });
});
