// tests/careerTides.test.ts
// Os altos e baixos de todo time, o estudo que pode falhar, o peso das finais de Major perdidas, o ranking cs13a0.org e a
// tela de empréstimos e contratos.
import { afterEach, describe, expect, it } from 'vitest';
import { clearWorldCache, worldEventsOf } from '../src/lib/game/playerCareer/circuit';
import { applyAgenda, costOf, countsForOverall, drawAgenda, shortWeek, weekBlocks } from '../src/lib/game/playerCareer/agenda';
import { acceptOffer, createPlayerCareer, startSeason, titlesToTop, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { clubCutOf } from '../src/lib/game/playerCareer/purse';
import type { DiaryEntry } from '../src/lib/game/playerCareer/diary';
import { peakStudyOf } from '../src/lib/game/playerCareer/form';
import { marketView } from '../src/lib/game/playerCareer/marketView';
import { majorScar, scarEdge, SCAR } from '../src/lib/game/playerCareer/push';
import { eventSwings, rankOrderAt, teamRanking, vrsActive } from '../src/lib/game/playerCareer/ranking';
import { titleThatCovers } from '../src/lib/game/playerCareer/races';
import { ensureSquad, matesOf, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { hitEdge, studyHit, studyOdds, STUDY } from '../src/lib/game/playerCareer/teamStudy';
import { FIT, teamFitOf } from '../src/lib/game/playerCareer/teamFit';
import { myReadOf, READ_EDGE, teamReadOf } from '../src/lib/game/playerCareer/teamRead';
import { readTides, TIDE_POWER } from '../src/lib/game/playerCareer/tides';
import { PEAK_YEAR } from '../src/lib/game/playerCareer/tuning';
import { deedWeight, paperPoints, vrsTable, type VrsEvent } from '../src/lib/game/playerCareer/vrs';
import { loansIn, tidesActive, worldRosterIn } from '../src/lib/game/playerCareer/world';
import { career, log, mine, played } from './helpers/careerWorld';

afterEach(() => clearWorldCache());
const SPIRIT = 'spirit-2026';
const ahead = (seed: string, patch: Partial<PlayerCareerState> = {}): PlayerCareerState => {
  const state = { ...career(seed, 5), seasonNumber: 3, year: 2028, orgId: 'furia-2026', ...patch } as PlayerCareerState;
  registerCareerWorld(state);
  return state;
};

describe('a fase de cada time', () => {
  const entries: DiaryEntry[] = [
    { s: 2, m: 3, k: 'queda', o: SPIRIT, u: 30 }, { s: 2, m: 3, k: 'lido', o: SPIRIT, p: -1.2, u: 28 }, { s: 2, m: 3, k: 'forte', o: 'mouz-2026', u: 30 }, { s: 2, m: 3, k: 'reinventa', o: 'mouz-2026', u: 30 }
  ];
  it('vale do mês seguinte até o fim do trimestre, e o estudo dos rivais só um mês', () => {
    expect(readTides(entries, 27).size).toBe(0);
    expect(readTides(entries, 28).get(SPIRIT)).toMatchObject({ phase: 'baixa', power: -TIDE_POWER, study: 1.2 });
    expect(readTides(entries, 29).get(SPIRIT)).toMatchObject({ phase: 'baixa', study: 0 });
    expect(readTides(entries, 28).get('mouz-2026')).toMatchObject({ phase: 'alta', power: TIDE_POWER, fresh: true });
    expect(readTides(entries, 31).size).toBe(0);
  });
  it('só liga a partir da temporada marcada no save, e save antigo entra na temporada seguinte', () => {
    const fresh = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed: 'mares' });
    registerCareerWorld(fresh);
    expect([tidesActive('mares', 1), tidesActive('mares', 2)]).toEqual([false, true]);
    const { tidesFrom, vrsFrom, ...old } = { ...fresh, seasonNumber: 8 };
    expect([tidesFrom, vrsFrom]).toEqual([2, 1]);
    const opened = ensureSquad(old as PlayerCareerState);
    registerCareerWorld(opened);
    expect([tidesActive('mares', 8), tidesActive('mares', 9)]).toEqual([false, true]);
    expect([vrsActive(opened, 8), vrsActive(opened, 9)]).toEqual([false, true]);
  });
});

describe('estudar um rival', () => {
  const many = (patch: Partial<PlayerCareerState> = {}) => { const state = ahead('estudo', patch); return Array.from({ length: 400 }, (_, at) => studyHit(state, 100 + at, SPIRIT)); };
  const share = (list: unknown[], hit: string) => list.filter((one) => one === hit).length / list.length;
  it('no dia vale um terço da semana', () => {
    expect([hitEdge('full'), hitEdge('part'), hitEdge('miss'), hitEdge('changed')]).toEqual([2.5, 1, 0, 0]);
    expect(hitEdge('full', true)).toBeCloseTo(2.5 / 3, 1);
  });
  it('pega em cheio na maioria, às vezes em parte, às vezes nada, e é fixo pela seed', () => {
    const list = many();
    expect(share(list, 'full')).toBeGreaterThan(STUDY.odds.full - 0.1);
    expect(share(list, 'part')).toBeGreaterThan(0.15);
    expect(share(list, 'miss')).toBeGreaterThan(0.03);
    expect(share(list, 'changed')).toBeLessThan(READ_EDGE.dodge + 0.04);
    expect(many().slice(0, 20)).toEqual(list.slice(0, 20));
  });
  it('quem perdeu de vocês estudado pode ter mudado o jogo', () => {
    const changed = share(many({ burned: [SPIRIT] }), 'changed');
    expect(changed).toBeGreaterThan(STUDY.beaten - 0.1);
    expect(changed).toBeLessThan(STUDY.beaten + READ_EDGE.dodge + 0.1);
  });
});

it('cada final de Major perdida em seguida dá força na próxima, com teto, e o título zera', () => {
  const lost = mine('Major', { tier: 'Major', placement: 'Vice' });
  const won = mine('Major', { tier: 'Major', placement: 'Campeão' });
  const at = (list: Array<typeof lost>) => majorScar({ ...career('cicatriz', 2), seasonNumber: 2, history: [log(1, list)] } as PlayerCareerState);
  expect([at([]), at([lost]), at([lost, lost]), at([lost, won]), at([lost, won, lost])]).toEqual([0, 1, 2, 0, 1]);
  expect(scarEdge(1)).toBe(SCAR.step);
  expect(scarEdge(9)).toBe(SCAR.max);
});

it('o ano de recorde: livre até passar o auge da Astralis, depois cada título custa mais, sem nunca travar', () => {
  /** Ano de 10 campeonatos com `titles` já ganhos, um depois do outro. */
  const year = (titles: number, patch: Partial<PlayerCareerState> = {}) => ahead('recorde', {
    calendar: Array.from({ length: 10 }, (_, index) => ({ index, name: `Copa ${index}`, month: index + 1, status: index < titles ? 'PLAYED' : 'UPCOMING', ...(index < titles ? { result: mine(`Copa ${index}`, { placement: 'Campeão' }) } : {}) })) as PlayerCareerState['calendar'], ...patch
  });
  const study = [0, 5, 6, 7, 8, 9].map((titles) => peakStudyOf(year(titles), titles));
  expect(study.slice(0, 2)).toEqual([0, 0]);
  for (let at = 2; at < study.length; at += 1) expect(study[at]).toBeGreaterThan(study[at - 1]);
  expect(study.at(-1)).toBeLessThanOrEqual(PEAK_YEAR.max);
  expect(peakStudyOf(year(9, { tidesFrom: 9 }), 9)).toBe(0);
});

describe('a leitura de jogo: IGL, coach e você', () => {
  it('IGL e coach bons leem melhor, e time sem IGL de ofício fica para trás', () => {
    const state = ahead('leitura', { seasonNumber: 2, year: 2027 });
    const [vitality, parivision] = ['vitality-2026', 'parivision-2026'].map((id) => teamReadOf(state.seed, 1, id, 1));
    expect(vitality).toMatchObject({ igl: 'apEX', iglValue: 98 });
    expect(vitality.edge).toBeGreaterThan(0.5);
    expect(parivision.igl).toBeNull();
    expect(parivision.edge).toBe(-1);
  });
  it('no seu time você ajuda: treinar a leitura aumenta a chance de o estudo pegar', () => {
    const state = ahead('ajuda', { overall: 80, trained: {} });
    const trained = { ...state, trained: { igl: 10 } } as PlayerCareerState;
    expect(myReadOf(trained).score - myReadOf(state).score).toBeCloseTo(2, 5);
    expect(studyOdds(trained, 0, SPIRIT).full).toBeGreaterThan(studyOdds(state, 0, SPIRIT).full);
    const caller = { ...state, role: 'igl' } as PlayerCareerState;
    expect(myReadOf(caller)).toMatchObject({ igl: state.nick, iglValue: 88 });
  });
});

describe('o encaixe no time novo', () => {
  const offerAt = (state: PlayerCareerState, orgId: string) => ({ ...state, pendingOffers: [{ orgId, orgName: orgId, orgLevel: 0, salaryUsd: 1, years: 2 }] }) as unknown as PlayerCareerState;
  it('gente do seu país ajuda, língua estranha atrapalha, e um amigo lá pesa', () => {
    const state = ahead('encaixe');
    const [home, abroad] = ['furia-2026', SPIRIT].map((id) => teamFitOf({ ...state, orgId: 'mouz-2026' }, id)!);
    expect(home.known).toBeGreaterThan(abroad.known);
    expect(abroad.level).toBe('dificil');
    const inside = worldRosterIn(state.seed, state.seasonNumber, SPIRIT)[0];
    const friend = { nick: inside.nick, role: 'awper', bond: 70, since: 2027, origin: 'outside', wins: 0, losses: 0 };
    expect(teamFitOf({ ...state, friends: [friend] } as unknown as PlayerCareerState, SPIRIT)!.known).toBeCloseTo(abroad.known + FIT.friend, 5);
  });
  it('mexe na relação com que você começa com todo mundo, e só na regra nova', () => {
    const state = ahead('chegada', { orgId: 'mouz-2026' });
    const moved = acceptOffer(offerAt(state, SPIRIT), SPIRIT);
    expect(moved.arrival).toEqual({ orgId: SPIRIT, value: teamFitOf(state, SPIRIT)!.value });
    registerCareerWorld(moved);
    const mean = (career: PlayerCareerState) => matesOf(career).reduce((sum, mate) => sum + mate.relationship, 0) / 4;
    expect(mean(moved) - mean({ ...moved, arrival: undefined })).toBeCloseTo(moved.arrival!.value, 0);
    const old = { ...career('chegada-antiga', 2), tidesFrom: 9, orgId: 'mouz-2026' } as PlayerCareerState;
    registerCareerWorld(old);
    expect(acceptOffer(offerAt(old, SPIRIT), SPIRIT).arrival).toBeUndefined();
  });
});

describe('o ano cheio da elite', () => {
  const season = (seed: string, patch: Partial<PlayerCareerState> = {}) => startSeason(ahead(seed, { calendar: null, drawDone: true, ...patch } as Partial<PlayerCareerState>));
  it('são 14 a 17 campeonatos na elite, sem repetir, e save antigo só entra no ano seguinte', () => {
    for (let at = 0; at < 12; at += 1) {
      const calendar = season(`cheio-${at}`).calendar!;
      expect(calendar.length).toBeGreaterThanOrEqual(14);
      expect(calendar.length).toBeLessThanOrEqual(17);
      expect(new Set(calendar.map((entry) => entry.name)).size).toBe(calendar.length);
      expect(calendar.filter((entry) => entry.tier === 'Major')).toHaveLength(2);
    }
    const old = season('cheio-antigo', { vrsFrom: 4 });
    expect(old.calendar!.length).toBeLessThanOrEqual(12);
    expect(season('cheio-antigo', { vrsFrom: 4, seasonNumber: 4 }).calendar!.length).toBeGreaterThanOrEqual(14);
  });
  it('dois campeonatos no mesmo mês: semana de 1 bloco, só com carta que cabe, e o treino do ano não cresce', () => {
    for (let at = 0; at < 6; at += 1) {
      let state = season(`curta-${at}`);
      let full = 0;
      for (const entry of state.calendar!) {
        if (shortWeek(state)) {
          expect(weekBlocks(state)).toBe(1);
          expect(drawAgenda(state).every((card) => costOf(card) === 1)).toBe(true);
          const trainer = drawAgenda(state).find((card) => countsForOverall(card));
          if (trainer) expect(applyAgenda(state, trainer.id).state.week?.trainStepped).toBe(false);
        } else full += 1;
        state = { ...state, calendar: state.calendar!.map((one) => (one.index === entry.index ? { ...one, status: 'PLAYED' as const, result: mine(one.name) } : one)) };
      }
      expect(full).toBeGreaterThanOrEqual(8);
      expect(full).toBeLessThanOrEqual(12);
    }
  });
  it('subir para o Tier S pede 6 títulos no ano cheio, e o prêmio deixa 15% a mais com o clube', () => {
    expect([titlesToTop(10), titlesToTop(16)]).toEqual([4, 6]);
    const state = season('premio', { wallet: {} });
    expect(clubCutOf(state)).toBe(0.15);
    expect(clubCutOf({ ...state, wallet: { split: true } } as PlayerCareerState)).toBe(0.35);
    expect(clubCutOf({ ...state, vrsFrom: 9 })).toBe(0);
  });
});

describe('o ranking cs13a0.org', () => {
  const teams = Array.from({ length: 30 }, (_, index) => `t${index + 1}`);
  const paper = new Map(teams.map((id, index) => [id, paperPoints(index + 1)]));
  const cup = (duels: Array<[string, string]>, places: Array<[string, number]>, final?: number): VrsEvent => ({ age: 0, points: 1000, duels, places: places.map(([orgId, share]) => ({ orgId, share })), ...(final === undefined ? {} : { final }) });
  const change = (event: VrsEvent, id: string) => vrsTable([event], paper, 1000).points.get(id)! - vrsTable([], paper, 1000).points.get(id)!;
  it('perder para o primeiro custa bem menos que perder para o 16º', () => {
    // Só o preço da série: o mesmo campeonato com e sem ela.
    const price = (winner: string, loser: string) => { const places: Array<[string, number]> = [[winner, 0.2], [loser, 0.2]]; return change(cup([[winner, loser]], places), loser) - change(cup([], places), loser); };
    expect(price('t1', 't8')).toBeLessThan(0);
    expect(price('t16', 't8')).toBeLessThan(price('t1', 't8') * 1.3);
    expect(price('t16', 't1')).toBeLessThan(price('t16', 't8'));
  });
  it('quem perde a final não paga por ela', () => {
    const duels: Array<[string, string]> = [['t5', 't9'], ['t2', 't5']];
    const places: Array<[string, number]> = [['t2', 1], ['t5', 0.6]];
    expect(change(cup(duels, places, 1), 't5')).toBeGreaterThan(change(cup(duels, places), 't5'));
  });
  it('conquista perde metade do peso a cada quatro meses e some em doze', () => {
    expect(deedWeight(8) / deedWeight(4)).toBeCloseTo(0.5, 5);
    expect([deedWeight(12), deedWeight(-1)]).toEqual([0, 0]);
  });
  it('o topo começa apertado, e um título mostra quantos pontos deu', () => {
    const state = career('pontos', 4);
    const table = teamRanking(state, { season: 1, month: 0 });
    expect(table[0].points - table[1].points).toBeLessThan(250);
    expect(table[0].points - table[9].points).toBeLessThan(700);
    const event = worldEventsOf(state, 1).find((one) => one.month === 2)!;
    const champion = rankOrderAt(state, { season: 1, month: 0 })[11];
    played(state, event, champion);
    const swings = eventSwings(state, event);
    expect(swings.find((line) => line.orgId === champion)!.points).toBeGreaterThan(0);
    expect(eventSwings({ ...state, vrsFrom: 2 }, event)).toEqual([]);
    expect(titleThatCovers(1, state)).toContain('ganhou');
    expect(titleThatCovers(9e9, state)).toBeNull();
  });
});

describe('empréstimos e contratos', () => {
  it('seguem existindo anos depois, e em save antigo também', () => {
    for (const [seasonNumber, from] of [[9, 2], [12, 10]]) {
      const state = ahead('mercado', { seasonNumber, year: 2025 + seasonNumber, tidesFrom: from });
      expect(loansIn(state.seed, seasonNumber).length, `temporada ${seasonNumber}`).toBeGreaterThan(3);
    }
  });
  it('mostra de quem é, onde joga e até quando, e bate com os elencos', () => {
    const state = ahead('mercado');
    const view = marketView(state);
    expect(view.year).toBe(2028);
    expect(view.loans).toHaveLength(loansIn(state.seed, 3).length);
    expect(view.loans.length).toBeGreaterThan(5);
    for (const loan of view.loans) {
      expect(loan.toId).not.toBe(loan.ownerId);
      expect(loan.until).toBeGreaterThanOrEqual(view.year);
      expect(worldRosterIn(state.seed, 3, loan.toId).some((member) => member.nick === loan.nick), loan.nick).toBe(true);
    }
    expect(view.teams[0]).toMatchObject({ mine: true, orgId: 'furia-2026' });
    for (const team of view.teams) {
      expect(team.ending).toBe(team.players.filter((player) => player.last).length);
      for (const player of team.players) if (player.until !== null) expect(player.until).toBeGreaterThanOrEqual(view.year);
    }
    expect(view.teams.some((team) => team.ending > 0)).toBe(true);
    expect(view.teams.flatMap((team) => team.players).some((player) => player.renewed)).toBe(true);
  });
});
