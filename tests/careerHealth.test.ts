// Staff e saúde: quem tem staff, o incômodo antes da dor, o tratamento, o descanso mandado e o parceiro cansado.
import { describe, expect, it } from 'vitest';
import { blocksLeft } from '../src/lib/game/playerCareer/agenda';
import { bodyNextYear, injuryShift } from '../src/lib/game/playerCareer/bodyState';
import { createPlayerCareer, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { settleEvent } from '../src/lib/game/playerCareer/eventClose';
import { answerPain, answerRest, bodyOf, careMate, painAsk, painOptions, PLAN_WEEKS, planReady, restNow, settleBody, tiredMate, treatWeek } from '../src/lib/game/playerCareer/health';
import { matesOf, relationshipOf, trainingWindowOf } from '../src/lib/game/playerCareer/squad';
import { staffLine, staffOf } from '../src/lib/game/playerCareer/staff';
import { sceneFor } from '../src/lib/game/playerCareer/startScene';
import { homeLevelOf } from '../src/lib/game/playerCareer/tiers';

function career(seed: string, orgId = 'furia-2026'): PlayerCareerState {
  const base = createPlayerCareer({ seed, nick: 'Neo', country: 'Brazil', role: 'rifler', archetype: 'prodigio', age: 20 });
  return startSeason({ ...base, orgId, drawDone: true, pendingDraw: null, overall: 88 });
}
const played = (over: Partial<TournamentResult> = {}): TournamentResult => ({ name: 'Copa', placement: 'Quartas', rating: 1.1, seriesWins: 1, seriesLosses: 1, tier: 'S', ...over });
const eventAt = (state: PlayerCareerState) => state.calendar!.find((entry) => entry.status === 'UPCOMING')!.index;
const close = (state: PlayerCareerState, fatigue: number, over: Partial<TournamentResult> = {}) => settleEvent({ ...state, fatigue }, eventAt(state), played(over));
/** Um campeonato que não é qualificatória nem Major em seguida, para o staff poder tirar. */
function calm(state: PlayerCareerState): PlayerCareerState {
  return { ...state, calendar: state.calendar!.map((entry) => ({ ...entry, tier: 'S' as const, format: entry.format === 'major' ? 'playoff8' as never : entry.format, kind: undefined })) as never };
}

describe('staff', () => {
  it('no topo quase todo mundo tem, embaixo quase ninguém, e não muda ao recarregar', () => {
    const state = career('staff-1');
    const rate = (level: number) => {
      const orgs = sceneFor(state.seed, 1).orgs.filter((org) => homeLevelOf(state, org.id) === level);
      return orgs.filter((org) => staffOf(state, org.id).length === 4).length / Math.max(1, orgs.length);
    };
    expect(rate(1)).toBeGreaterThan(0.7);
    expect(rate(4)).toBeLessThan(0.1);
    expect(staffOf(state)).toEqual(staffOf(JSON.parse(JSON.stringify(state))));
    expect(staffLine(state, 'lan-house')).toBe('Sem staff');
  });
});

describe('o corpo avisa antes', () => {
  it('descansado não sente nada; cansado duas vezes vem o incômodo e só depois a dor', () => {
    const start = calm(career('corpo-1'));
    expect(bodyOf(close(start, 30).state).pain).toBe(0);
    const one = close(start, 65).state;
    expect(bodyOf(one).pain).toBe(0);
    const two = close(one, 65);
    expect(bodyOf(two.state).pain).toBe(1);
    expect(two.state.knock ?? null).toBeNull();
    expect(painAsk(two.state)).toBe(true);
    const on = answerPain(two.state, 'seguir').state;
    expect(painAsk(on)).toBe(false);
    const hurt = close(on, 65);
    expect(bodyOf(hurt.state).pain).toBe(2);
    expect(hurt.state.form).toBe(-2);
  });

  it('tratar cura e gasta blocos; diminuir segura o incômodo; descansar melhora sozinho', () => {
    const sore = close(calm(career('corpo-2')), 82).state;
    expect(bodyOf(sore).pain).toBe(1);
    const left = blocksLeft(sore);
    const treated = answerPain(sore, 'tratar').state;
    expect([bodyOf(treated).pain, blocksLeft(treated)]).toEqual([0, left - 2]);
    const eased = answerPain(sore, 'diminuir').state;
    expect(bodyOf(close(eased, 65).state).pain).toBe(1);
    expect(bodyOf(close(sore, 30).state).pain).toBe(0);
    expect(painOptions({ ...sore, trainedWindow: trainingWindowOf(sore), week: undefined }).filter((option) => option.off).map((option) => option.key)).toEqual(['tratar', 'diminuir']);
  });

  it('o tratamento conta quatro semanas, espera quando falta uma e deixa bônus no ano', () => {
    let state = calm(career('corpo-3'));
    for (let week = 1; week <= PLAN_WEEKS; week += 1) {
      state = treatWeek(state, 'fisio').state;
      expect(planReady(state)).toBe(false);
      if (week < PLAN_WEEKS) expect(bodyOf(state).plan?.done).toBe(week);
      state = close(state, 20).state;
      if (week === 2) state = close(state, 20).state;
    }
    expect(bodyOf(state).plus).toEqual({ kind: 'fisio', season: 1 });
    expect(injuryShift(bodyOf(state), 1)).toBeLessThan(0);
    expect(injuryShift({ pain: 2 }, 1)).toBeGreaterThan(0);
    expect(bodyNextYear({ pain: 2, plan: { kind: 'sono', done: 2, window: '1:3' } })).toEqual({ plan: { kind: 'sono', done: 2 } });
  });
});

describe('o staff tira do campeonato', () => {
  const setup = (seed: string) => { const state = calm(career(seed)); return staffOf(state).length ? state : null; };
  const seeds = Array.from({ length: 12 }, (_, index) => `descanso-${index}`);

  it('avisa num campeonato, tira no seguinte, uma vez por ano, e você volta descansado', () => {
    const start = seeds.map(setup).find(Boolean)!;
    const warned = close(start, 90);
    expect(warned.notes.join(' ')).toContain('O staff avisou');
    expect(warned.state.benchedEvents ?? 0).toBe(0);
    const out = close(warned.state, 90);
    expect(out.state.benchedEvents).toBe(1);
    expect(restNow(out.state)?.ask).toBe(true);
    const accepted = answerRest(out.state, false).state;
    const back = close(accepted, 80, { benched: true, skipped: true });
    expect(back.state.benchedEvents).toBe(0);
    expect(back.state.fatigue).toBeLessThanOrEqual(50);
    expect(bodyOf(back.state).pain).toBe(0);
    const again = close(close(back.state, 90).state, 90);
    expect(again.state.benchedEvents).toBe(0);
  });

  it('melhorou depois do aviso: ninguém tira', () => {
    const start = seeds.map(setup).find(Boolean)!;
    const rested = close(close(start, 90).state, 40).state;
    expect(rested.benchedEvents ?? 0).toBe(0);
    expect(bodyOf(rested).warned).toBeUndefined();
  });

  it('pedir para jogar às vezes funciona, e Major nunca entra', () => {
    const answers = seeds.flatMap((seed) => {
      const start = setup(seed);
      if (!start) return [];
      const out = close(close(start, 90).state, 90).state;
      return restNow(out) ? [answerRest(out, true).state.benchedEvents ?? 0] : [];
    });
    expect(new Set(answers)).toEqual(new Set([0, 1]));
    const start = seeds.map(setup).find(Boolean)!;
    const warned = close(start, 90).state;
    const major = { ...warned, calendar: warned.calendar!.map((entry) => (entry.status === 'UPCOMING' && entry.index !== eventAt(warned) ? { ...entry, tier: 'Major' as const } : entry)) } as PlayerCareerState;
    expect(close(major, 90).state.benchedEvents ?? 0).toBe(0);
  });

  it('time sem staff nunca tira', () => {
    const start = calm({ ...career('sem-staff'), orgId: 'lan-house' });
    const result = settleBody({ ...start, fatigue: 95, body: { warned: { season: 1, index: 0 } } }, { ...start, body: { warned: { season: 1, index: 0 } } }, 0, played(), false);
    expect(result.state.benchedEvents ?? 0).toBe(0);
  });
});

describe('parceiro cansado', () => {
  it('só depois de três campeonatos seguidos, e ajudar melhora a relação uma vez', () => {
    let found: PlayerCareerState | null = null;
    for (let index = 0; index < 30 && !found; index += 1) {
      let state = calm(career(`parceiro-${index}`));
      for (let event = 0; event < 3; event += 1) {
        expect(tiredMate(state)).toBeNull();
        state = close(state, 20).state;
      }
      if (tiredMate(state)) found = state;
    }
    const mate = tiredMate(found!)!;
    const before = relationshipOf(found!, mate.id);
    const helped = careMate(found!, 'jantar').state;
    expect(relationshipOf(helped, mate.id)).toBe(Math.min(100, before + 5));
    expect(careMate(helped, 'jantar').state).toBe(helped);
    expect(matesOf(helped).some((entry) => entry.player.id === mate.id)).toBe(true);
  });
});
