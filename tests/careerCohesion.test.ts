import { describe, expect, it } from 'vitest';
import { rollCalibrationSeason, scenarioState } from '../src/lib/game/playerCareer/calibration';
import { BOND, bondPhase, bondPower, ERA, eraNow, eraProgress, erasOf, orgBondMonths, pairMonths, squadBond } from '../src/lib/game/playerCareer/cohesion';
import { arcPowerOf, eventArcOf } from '../src/lib/game/playerCareer/form';
import type { PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { startSceneEvent } from '../src/lib/game/playerCareer/live';
import { newsOfYear } from '../src/lib/game/playerCareer/news';
import { ensureSquad } from '../src/lib/game/playerCareer/squad';

const start = (relationship = 60) => scenarioState({ orgName: 'FURIA', overall: 90, relationship, tier: 'S', seeds: 1, policy: 'random', seedPrefix: 'bond' }, 0)!;
/** Dá `count` títulos grandes à temporada em curso. */
const winning = (state: PlayerCareerState, count: number): PlayerCareerState => {
  let left = count;
  return { ...state, calendar: state.calendar!.map((entry, index) => {
    const win = left > 0; if (win) left -= 1;
    return { ...entry, status: 'PLAYED' as const, result: { name: `Evento ${index}`, tier: 'S', month: entry.month, placement: win ? 'Campeão' : 'Quartas', rating: 1.1, seriesWins: 3, seriesLosses: 0 } as never };
  }) };
};

describe('entrosamento', () => {
  it('primeiro ano encaixa, segundo e terceiro são o auge, depois desgasta', () => {
    expect(bondPower(0)).toBe(BOND.low);
    expect(bondPower(BOND.even)).toBe(0);
    expect(bondPower(24)).toBe(BOND.peak);
    expect(bondPower(36)).toBe(BOND.peak);
    expect(bondPower(48)).toBeLessThan(BOND.peak);
    expect(bondPower(90)).toBe(BOND.worn);
    expect([2, 14, 30, 50].map((months) => bondPhase(months))).toEqual(['encaixe', 'crescendo', 'auge', 'desgaste']);
  });

  it('cuidar do grupo acelera e segura o auge; elenco afastado desgasta antes', () => {
    expect(bondPower(15, 1)).toBeGreaterThan(bondPower(15, -1));
    expect(bondPhase(40, 1)).toBe('auge');
    expect(bondPhase(30, -1)).toBe('desgaste');
  });

  it('trocar um refaz 4 das 10 duplas; trocar três refaz 9', () => {
    expect(pairMonths([20, 20, 20, 20, 20])).toBe(20);
    expect(pairMonths([20, 20, 20, 20, 0])).toBe(12);
    expect(pairMonths([20, 20, 0, 0, 0])).toBe(2);
  });

  it('cresce de um ano para o outro com o mesmo elenco, e perder alguém derruba', () => {
    const first = start();
    const next = rollCalibrationSeason(first);
    expect(squadBond(next).months).toBeGreaterThan(squadBond(first).months);
    expect(squadBond(next, undefined, squadBond(next).mates.reduce((a, b) => (b.months > a.months ? b : a)).id).months).toBeLessThan(squadBond(next).months);
    expect(squadBond(next)).toEqual(squadBond(next));
  });

  it('ninguém começa a carreira do zero, e os outros times também contam', () => {
    const state = start();
    expect(orgBondMonths(state.seed, state.orgId, 1, 1)).toBe(BOND.start);
    const arc = eventArcOf(state, 0);
    expect(arc.bond).toBe(squadBond(state, state.calendar![0].month).power);
    expect(arcPowerOf(arc) - arcPowerOf({ ...arc, bond: undefined })).toBeCloseTo(arc.bond!);
  });

  it('campeonato começado antes da atualização segue com as forças de antes', () => {
    const state = start();
    const { bond: _, ...old } = eventArcOf(state, 0);
    const rival = (arc: typeof old) => { const { campaign } = startSceneEvent(state, 0, undefined, null, arc); return [...campaign.engine.byId.values()].filter((org) => org.id !== campaign.userTeamId).map((org) => org.team.power); };
    expect(rival(old)).toEqual(rival(old));
    expect(rival({ ...old, bond: 0 } as never)).not.toEqual(rival(old));
  });

  it('save antigo: o mundo dos outros só muda na próxima temporada', () => {
    const old = { ...start(), bondsFrom: undefined };
    expect(ensureSquad(old).bondsFrom).toBe(old.seasonNumber + 1);
  });
});

describe('dinastia', () => {
  it('dois anos ganhando muito com o elenco mantido viram dinastia, com notícia e rivais mordidos', () => {
    const one = winning(start(), 5);
    expect(eraNow(one)).toBeNull();
    expect(eraProgress(one)).toMatchObject({ titles: 5, needed: ERA.titles });
    const second = rollCalibrationSeason(one);
    const almost = winning(second, 1);
    expect(erasOf(almost)).toHaveLength(0);
    const done = winning(second, 2);
    expect(eraNow(done)).toMatchObject({ from: 1, to: 2, titles: 7, open: true });
    expect(newsOfYear(done, 2).some((item) => item.key.startsWith('era:'))).toBe(true);
  });

  it('a dinastia fechada fica na história mesmo com o ano seguinte ruim', () => {
    const two = rollCalibrationSeason(winning(rollCalibrationSeason(winning(start(), 7)), 1));
    expect(erasOf(two)).toHaveLength(1);
    expect(erasOf(two)[0]).toMatchObject({ from: 1, titles: 8 });
  });

  it('um ano só, por melhor que seja, não é dinastia', () => {
    expect(erasOf(winning(start(), 9))).toHaveLength(0);
  });
});
