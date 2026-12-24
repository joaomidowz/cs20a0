// tests/playerCareerTransfers.test.ts
// Mercado durante a temporada: corte por fase ruim, proposta de time de cima por fase boa, calendário refeito
// na troca e dispensa no fim de uma temporada ruim.
import { describe, expect, it } from 'vitest';
import {
  GOAL_MORALE, WARNING_EVENTS, acceptMove, canRequestTransfer, chooseStartingOrg, clubGoal, createPlayerCareer, decentRatingFor, declineMove, finishSeason, goToLanHouse, midSeasonCheck,
  orgOf, recordEventResult, startSeason, starRatingFor, stayAtOrg, type PlayerCareerState
} from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';

function seasonAt(seed: string): PlayerCareerState {
  const career = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  return startSeason(chooseStartingOrg(career, career.pendingDraw!.find((option) => option.kind === 'real')!.orgId));
}

const playN = (state: PlayerCareerState, count: number, rating: number) => {
  let next = state;
  for (let index = 0; index < count; index += 1) {
    const entry = next.calendar!.find((candidate) => candidate.status === 'UPCOMING')!;
    next = recordEventResult(next, entry.index, { name: entry.name, placement: 'Quartas', rating, seriesWins: 0, seriesLosses: 1 });
  }
  return next;
};

describe('corte no meio da temporada', () => {
  /** Fase ruim até o aviso e, depois, os campeonatos do prazo com `answer` de rating. */
  const warnedThen = (seed: string, answer: (target: number) => number) => {
    const base = seasonAt(seed);
    const decent = decentRatingFor('rifler', orgOf(base.orgId).level);
    const warned = midSeasonCheck({ ...playN(base, 2, decent - 0.25), morale: 35 }, 40);
    if (warned.clubWarning?.status !== 'aviso' || warned.calendar!.length < 5) return null;
    let state = warned;
    // O prazo conta campeonatos; qualificatória no meio dele não gasta o prazo.
    while (state.clubWarning?.status === 'aviso' && state.calendar!.filter((entry) => entry.status === 'UPCOMING').length > 1) state = midSeasonCheck(playN(state, 1, answer(warned.clubWarning.target)), 40);
    return state.clubWarning?.status === 'aviso' ? null : { warned, state };
  };

  it('fase ruim com clima pesado: o clube avisa e dá prazo; só corta quem não reage', () => {
    let warnings = 0;
    for (let index = 0; index < 12; index += 1) {
      const failed = warnedThen(`cut-${index}`, (target) => target - 0.1);
      if (!failed) continue;
      warnings += 1;
      expect(failed.warned.pendingMove ?? null).toBeNull();
      expect(clubGoal(failed.warned)?.warning?.left).toBe(WARNING_EVENTS);
      expect(failed.state.pendingMove?.kind).toBe('cut');
      expect(failed.state.pendingMove?.reason).toContain('prazo');
      expect(failed.state.pendingMove?.reason).not.toMatch(/—/);
      const level = orgOf(failed.warned.orgId, failed.warned).level;
      for (const offer of failed.state.pendingMove!.offers) expect(offer.orgLevel).toBeGreaterThanOrEqual(Math.min(4, level + 1));
    }
    expect(warnings).toBeGreaterThan(2);
  });

  it('quem reage no prazo fica, ganha moral e não é avisado de novo na temporada', () => {
    let saved = 0;
    for (let index = 0; index < 12; index += 1) {
      const answered = warnedThen(`cut-${index}`, (target) => target);
      if (!answered) continue;
      saved += 1;
      expect(answered.state.pendingMove?.kind).not.toBe('cut');
      expect(answered.state.clubWarning?.status).toBe('salvo');
      expect(answered.state.morale).toBe(answered.warned.morale! + 5);
      const again = midSeasonCheck({ ...playN(answered.state, 1, 0.5), morale: 20 }, 20);
      expect(again.pendingMove?.kind).not.toBe('cut');
      expect(again.clubWarning?.status).toBe('salvo');
    }
    expect(saved).toBeGreaterThan(2);
  });

  it('a meta mostrada é a régua do fim do ano: cumprida renova e dá moral, no risco dispensa', () => {
    for (let index = 0; index < 6; index += 1) {
      const base = seasonAt(`meta-${index}`);
      const total = base.calendar!.length;
      const good = playN(base, total, clubGoal(base)!.target);
      expect(clubGoal(good)?.status).toBe('cumprida');
      const kept = finishSeason(good);
      expect(kept.released).toBe(false);
      expect(kept.history.at(-1)?.goalMet).toBe(true);
      expect(kept.morale).toBe(Math.min(100, (good.morale ?? 60) + GOAL_MORALE));
      const bad = playN(base, total, clubGoal(base)!.floor - 0.02);
      expect(clubGoal(bad)?.status).toBe('risco');
      expect(finishSeason(bad).released).toBe(true);
    }
  });

  it('fase normal não mexe em nada', () => {
    for (let index = 0; index < 8; index += 1) {
      const base = seasonAt(`calm-${index}`);
      const decent = decentRatingFor('rifler', orgOf(base.orgId).level);
      const state = playN(base, 3, decent + 0.02);
      expect(midSeasonCheck(state)).toBe(state);
    }
  });

  it('aceitar refaz só os campeonatos que faltam e registra a troca', () => {
    let state: PlayerCareerState | null = null;
    for (let index = 0; index < 20 && !state; index += 1) {
      const base = seasonAt(`move-${index}`);
      let moved = midSeasonCheck({ ...playN(base, 1, 0.6), morale: 30 }, 30);
      for (let event = 0; event < 8 && !moved.pendingMove && moved.calendar!.some((entry) => entry.status === 'UPCOMING'); event += 1) moved = midSeasonCheck({ ...playN(moved, 1, 0.6), morale: 30 }, 30);
      if (moved.pendingMove?.kind === 'cut' && moved.pendingMove.offers.length) state = moved;
    }
    expect(state).not.toBeNull();
    const move = state!.pendingMove!;
    const done = state!.calendar!.filter((entry) => entry.status === 'PLAYED').length;
    const accepted = acceptMove(state!, move.offers[0].orgId);
    expect(accepted.orgId).toBe(move.offers[0].orgId);
    expect(accepted.pendingMove).toBeNull();
    expect(accepted.calendar!.slice(0, done)).toEqual(state!.calendar!.slice(0, done));
    expect(accepted.calendar!.slice(done).every((entry) => entry.status === 'UPCOMING')).toBe(true);
    expect(accepted.calendar!.map((entry) => entry.index)).toEqual(accepted.calendar!.map((_, index) => index));
    expect(accepted.seasonMoves?.[0]).toContain('Cortado do');
    // Uma troca por ano: no time novo, nem aviso nem corte até a temporada fechar.
    const settled = { ...accepted, morale: 10 };
    expect(midSeasonCheck(settled, 10)).toBe(settled);
    expect(canRequestTransfer(settled)).toBe(false);
    expect(declineMove(state!)).toBe(state);
    const lan = acceptMove(state!, 'lan-house');
    expect(lan.orgId).toBe('lan-house');
  });
});

describe('proposta de um time de cima', () => {
  it('fase de estrela: em algum seed chega uma oferta do nível acima; recusar dá moral', () => {
    let seen = 0;
    for (let index = 0; index < 24; index += 1) {
      const base = seasonAt(`poach-${index}`);
      const level = orgOf(base.orgId).level;
      const state = midSeasonCheck(playN(base, 3, starRatingFor('rifler', level - 1) + 0.05));
      if (state.pendingMove?.kind !== 'poach') continue;
      seen += 1;
      const offer = state.pendingMove.offers[0];
      expect(sceneOrgs.find((org) => org.id === offer.orgId)?.level).toBe(level - 1);
      expect(declineMove(state).morale).toBe((state.morale ?? 60) + 4);
      expect(acceptMove(state, offer.orgId).seasonMoves?.[0]).toContain('Saiu do');
    }
    expect(seen).toBeGreaterThan(1);
  });
});

describe('fim de temporada', () => {
  it('temporada ruim sem título: dispensado, sem renovar; trocas vão para o log', () => {
    let state = seasonAt('released-1');
    const count = state.calendar!.length;
    state = { ...playN(state, count, 0.6), seasonMoves: ['teste → outro'] };
    const done = finishSeason(state);
    expect(done.released).toBe(true);
    expect(done.pendingOffers).not.toBeNull();
    expect(stayAtOrg(done)).toBe(done);
    expect(done.history.at(-1)?.moves).toEqual(['teste → outro']);
    expect(goToLanHouse(done).orgId).toBe('lan-house');
  });

  it('temporada boa renova normalmente', () => {
    let state = seasonAt('released-2');
    state = playN(state, state.calendar!.length, 1.1);
    const done = finishSeason(state);
    expect(done.released).toBe(false);
  });
});

describe('pedir para sair', () => {
  it('uma vez por temporada: o agente acha time (ou não), o elenco esfria e dá para desistir', async () => {
    const { requestTransfer } = await import('../src/lib/game/playerCareer/engine');
    let withOffers = 0;
    for (let index = 0; index < 10; index += 1) {
      const base = { ...seasonAt(`request-${index}`), morale: 60, reputation: 50 };
      expect(canRequestTransfer(base)).toBe(true);
      const mateId = Object.keys(base.relationships)[0];
      const asked = requestTransfer(base, { 'mate-x': 70 });
      expect(asked.pendingMove?.kind).toBe('request');
      expect(asked.morale).toBe(56);
      expect(asked.reputation).toBe(48);
      expect(asked.relationships['mate-x']).toBe(64);
      expect(canRequestTransfer({ ...asked, pendingMove: null })).toBe(false);
      if (asked.pendingMove!.offers.length) {
        withOffers += 1;
        const offer = asked.pendingMove!.offers[0];
        expect(acceptMove(asked, offer.orgId).orgId).toBe(offer.orgId);
      }
      expect(declineMove(asked).pendingMove).toBeNull();
      expect(declineMove(asked).morale).toBe(asked.morale);
      void mateId;
    }
    expect(withOffers).toBeGreaterThan(3);
  });
});
