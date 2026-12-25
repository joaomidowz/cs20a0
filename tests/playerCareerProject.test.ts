// tests/playerCareerProject.test.ts
// Aprender com o FalleN: com o elenco da FURIA garantido, ainda dá para entrar. A vaga é a de um estrangeiro, e um AWPer
// ou entry brasileiro que se destaca muito é chamado direto, com a vaga segura e o treino rendendo mais.
import { describe, expect, it } from 'vitest';
import { memberNick } from '../src/lib/game/playerCareer/data';
import { acceptMove, acceptOffer, clubGoal, createPlayerCareer, finishSeason, midSeasonCheck, seatToTake, startSeason, type PlayerCareerState, type PlayerRole } from '../src/lib/game/playerCareer/engine';
import { projectOf } from '../src/lib/game/playerCareer/contracts';
import { TRAINING_SEASON_CAP, trainingCapOf } from '../src/lib/game/playerCareer/growth';
import { careerNews } from '../src/lib/game/playerCareer/news';
import { pickOffers, projectOffer, projectRating, type BlockedOffer } from '../src/lib/game/playerCareer/offers';
import { matesOf, registerCareerWorld, registerWorldGates } from '../src/lib/game/playerCareer/squad';
import { orgIn, sceneWorld } from '../src/lib/game/playerCareer/world';

const FURIA = 'furia-2026';
const HOME = 'legacy-2025';
const career = (role: PlayerRole, patch: Partial<PlayerCareerState> = {}): PlayerCareerState => {
  const base = createPlayerCareer({ seed: 'projeto-1', nick: 'zz', country: 'Brazil', role });
  const small = [...sceneWorld('projeto-1', 1).rosters.keys()].find((id) => orgIn('projeto-1', 1, id)!.level === 3 && id !== HOME)!;
  const state = { ...base, orgId: small, pendingDraw: null, drawDone: true, seatsTaken: [], age: 17, overall: 76, truePotential: 90, ...patch } as PlayerCareerState;
  registerWorldGates(state);
  return state;
};
const star = (role: PlayerRole, titles = 1) => ({ rating: projectRating(role), titles });
/** A temporada jogada com esse rating em todos os campeonatos (o primeiro com título, se pedido). */
const played = (state: PlayerCareerState, rating: number, title: boolean, count = Infinity): PlayerCareerState => {
  const open = startSeason(state);
  registerCareerWorld(open);
  return { ...open, calendar: open.calendar!.map((entry, index) => (index < count ? { ...entry, status: 'PLAYED' as const, result: { name: entry.name, placement: title && index === 0 ? 'Campeão' : 'Quartas', rating, seriesWins: 1, seriesLosses: 1, month: entry.month } } : entry)) } as PlayerCareerState;
};

describe('a vaga na FURIA com o FalleN no time', () => {
  it('é sempre a de um estrangeiro: o AWPer entra no molodoy, o resto no YEKINDAR', () => {
    career('awper');
    const furia = orgIn('projeto-1', 2, FURIA)!;
    expect(seatToTake(furia, 'awper').nick).toBe('molodoy');
    for (const role of ['entry', 'rifler', 'lurker', 'support', 'igl'] as const) expect(seatToTake(furia, role).nick, role).toBe('YEKINDAR');
  });

  it('sem ele no elenco a vaga volta a ser pela função', () => {
    const furia = orgIn('projeto-1', 2, FURIA)!;
    const without = { ...furia, roster: furia.roster.filter((member) => memberNick(member) !== 'FalleN') };
    expect(seatToTake(without, 'lurker').nick).toBe('KSCERATO');
  });

  it('a FURIA não chama outro IGL enquanto a call é dele', () => {
    const only = (role: PlayerRole) => pickOffers(career(role, { overall: 95, languages: { en: 95, pt: 100 } as never }), () => 0.5, [{ levels: [0], count: 1, bump: 0 }], { season: 2, exclude: (org) => org.id !== FURIA });
    expect(only('igl')).toEqual([]);
    expect(only('awper').map((offer) => offer.orgId)).toEqual([FURIA]);
  });
});

describe('a chamada para aprender com o FalleN', () => {
  it('chama AWPer e entry brasileiros que se destacam, até 23 anos', () => {
    for (const role of ['awper', 'entry'] as const) {
      expect(projectOffer(career(role), 2, star(role))).toMatchObject({ orgId: FURIA, project: { mentor: 'FalleN', until: 2 } });
    }
    expect(projectOffer(career('rifler'), 2, star('rifler'))).toBeNull();
    expect(projectOffer(career('awper', { country: 'Poland' }), 2, star('awper'))).toBeNull();
    expect(projectOffer(career('awper', { age: 24 }), 2, star('awper'))).toBeNull();
  });

  it('sem overall, média ou título não chama, e diz o que falta', () => {
    const tries: Array<[Partial<PlayerCareerState>, { rating: number; titles: number }]> = [[{ overall: 75 }, star('awper')], [{}, { rating: projectRating('awper') - 0.01, titles: 1 }], [{}, star('awper', 0)]];
    for (const [patch, form] of tries) {
      const blocked: BlockedOffer[] = [];
      expect(projectOffer(career('awper', patch), 2, form, { blocked })).toBeNull();
      expect(blocked).toEqual([{ orgName: 'FURIA', need: 76, why: 'project', mentor: 'FalleN', rating: projectRating('awper') }]);
    }
  });

  it('não chama para uma temporada em que o FalleN já saiu', () => {
    const state = career('awper');
    const gone = [3, 4, 5, 6, 7, 8].find((season) => !orgIn(state.seed, season, FURIA)!.roster.some((member) => memberNick(member) === 'FalleN'))!;
    expect(gone).toBeGreaterThanOrEqual(3);
    expect(projectOffer(state, gone, star('awper'))).toBeNull();
  });

  it('no fim de 2026: a proposta aparece, você joga 2027 com o FalleN e a notícia conta de quem era a vaga', () => {
    const closed = finishSeason(played(career('awper'), 1.4, true));
    const offer = closed.pendingOffers!.find((entry) => entry.orgId === FURIA)!;
    expect(offer.project).toEqual({ mentor: 'FalleN', until: 2 });
    const signed = acceptOffer(closed, FURIA);
    registerCareerWorld(signed);
    expect(projectOf(signed)).toEqual(offer.project);
    const mates = matesOf(signed).map((mate) => mate.player.nickname);
    expect(mates).toEqual(expect.arrayContaining(['FalleN', 'yuurih', 'KSCERATO', 'YEKINDAR']));
    expect(mates).not.toContain('molodoy');
    expect(trainingCapOf(signed)).toBeGreaterThan(TRAINING_SEASON_CAP);
    const debut = careerNews(played(signed, 1.0, false, 1), null, true).find((item) => item.title === 'Camisa nova: FURIA')!;
    expect(debut.text).toContain('A FURIA apostou em você para aprender com o FalleN. A vaga era de molodoy');
  });

  it('a vaga é segura no projeto: ano ruim não dá aviso, corte nem dispensa', () => {
    const signed = acceptOffer(finishSeason(played(career('awper'), 1.4, true)), FURIA);
    const bad = { ...played(signed, 0.7, false, 5), morale: 20 };
    for (let count = 2; count <= 5; count += 1) {
      const checked = midSeasonCheck({ ...bad, ...{ calendar: bad.calendar!.map((entry, index) => (index < count ? entry : { ...entry, status: 'UPCOMING' as const, result: undefined })) } } as PlayerCareerState, 20);
      expect(checked.pendingMove ?? null).toBeNull();
      expect(checked.clubWarning ?? null).toBeNull();
    }
    expect(clubGoal(bad)).toMatchObject({ status: 'abaixo', project: { mentor: 'FalleN' } });
    const end = finishSeason(played(signed, 0.7, false));
    expect(end.released).toBe(false);
    expect(end.contract?.orgId).toBe(FURIA);
    // Acabou o projeto: dali em diante vale a régua de todo mundo.
    expect(projectOf(end)).toBeNull();
  });

  it('no meio de 2027, até julho, também pode chamar quem está voando', () => {
    let called = 0;
    for (let index = 0; index < 12; index += 1) {
      const base = career('entry', { seasonNumber: 2, year: 2027, overall: 80, age: 18, contract: null });
      const state = played({ ...base, seed: 'projeto-1', history: [] }, 1.5, true, 3 + (index % 3));
      const early = { ...state, calendar: state.calendar!.map((entry) => ({ ...entry, month: entry.status === 'PLAYED' ? 5 : 9 })) } as PlayerCareerState;
      const checked = midSeasonCheck(early, 60);
      if (!checked.pendingMove?.offers.some((offer) => offer.project)) continue;
      called += 1;
      const moved = acceptMove(checked, FURIA);
      expect(moved.orgId).toBe(FURIA);
      expect(moved.contract?.project?.mentor).toBe('FalleN');
      expect(moved.seatsTaken.at(-1)).toMatchObject({ nick: 'YEKINDAR', project: 'FalleN' });
      const late = { ...early, calendar: early.calendar!.map((entry) => ({ ...entry, month: 9 })) } as PlayerCareerState;
      expect(midSeasonCheck(late, 60).pendingMove?.offers.some((offer) => offer.project) ?? false).toBe(false);
    }
    expect(called).toBeGreaterThan(0);
  });
});
