// tests/careerElite.test.ts
// Anos de elite (rating e top 5 da HLTV) sobem o teto em degraus, e o estudo vale mais contra quem só ganha de você.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, finishSeason, recordEventResult, startSeason, type PlayerCareerState, type SeasonLog, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { careerGrowth, eliteTotal, PROVEN, provenDefaults, provenPoints, provenYear, trainingOutlook, type CareerGrowthInput } from '../src/lib/game/playerCareer/growth';
import { ensureSquad } from '../src/lib/game/playerCareer/squad';
import { lossStreak, SKID, skidEdge, STUDY_EDGE, LATE_STUDY_EDGE, studyTeam } from '../src/lib/game/playerCareer/teamStudy';
import { dayEdges, openDay, waitingSeries } from '../src/lib/game/playerCareer/dayEvents';
import { startSceneEvent } from '../src/lib/game/playerCareer/live';

const TOP = sceneOrgs.find((org) => org.name === 'Vitality')!.id;
const grow = (patch: Partial<CareerGrowthInput>) => careerGrowth({ seed: 'elite', seasonNumber: 5, age: 23, overall: 89, truePotential: 85, ceilingBonus: 4, seasonRating: 1.47, injured: false, hltvRank: 3, provenYears: 0, ...patch });
const past = (patch: Partial<SeasonLog>): SeasonLog => ({ seasonNumber: 1, year: 2026, orgId: TOP, orgName: 'Vitality', orgLevel: 1, tournaments: [], seasonRating: 1.47, overallBefore: 86, overallAfter: 87, titles: 0, injury: null, agingNote: '', age: 23, hltvRank: 3, ...patch } as SeasonLog);
const career = (patch: Partial<PlayerCareerState> = {}): PlayerCareerState => ({ ...createPlayerCareer({ nick: 't', country: 'Brazil', role: 'rifler', seed: 'elite' }), orgId: TOP, pendingDraw: null, drawDone: true, seatsTaken: [], age: 23, overall: 87, truePotential: 85, ceilingBonus: 4, ...patch });

describe('ano de elite', () => {
  it('sobe o teto e o overall no mesmo fechamento, com o teto do treino no máximo', () => {
    expect(grow({})).toMatchObject({ proven: true, provenGain: 1, overall: 90, ceilingBonus: 4 });
    expect(grow({ seasonRating: PROVEN.rating, hltvRank: PROVEN.rank }).overall).toBe(90);
  });

  it('pede as duas coisas, até os 34, e nunca passa de 99', () => {
    for (const patch of [{ seasonRating: 1.29 }, { hltvRank: 6 }, { hltvRank: null }, { hltvRank: undefined }]) expect(grow(patch)).toMatchObject({ proven: false, provenGain: 0, overall: 89 });
    expect(grow({ age: 33 }).provenGain).toBe(1);
    expect(grow({ age: 34 }).provenGain).toBe(0);
    expect(grow({ truePotential: 95, overall: 99 })).toMatchObject({ provenGain: 0, overall: 99 });
    expect(provenYear(1.5, 1, 35)).toBe(false);
  });

  it('para em 97: 98 e 99 só para quem nasce com teto quase máximo', () => {
    expect(grow({ truePotential: 92, overall: 96 })).toMatchObject({ provenGain: 1, overall: 97 });
    for (const [truePotential, overall] of [[93, 97], [94, 98]]) expect(grow({ truePotential, overall })).toMatchObject({ proven: true, provenGain: 0, overall });
    // O treino que ainda falta entra na conta: o ponto cedo não vira 98 depois.
    expect(grow({ truePotential: 93, overall: 90, ceilingBonus: 0 }).provenGain).toBe(0);
    expect(trainingOutlook(career({ overall: 97, truePotential: 93 })).elite).toBe(0);
    const { provenYears: _none, ...old } = career({ truePotential: 92, overall: 96, history: [1, 2, 3].map((seasonNumber) => past({ seasonNumber })) });
    expect(provenDefaults(old as PlayerCareerState)).toEqual({ provenYears: 3, crowns: 0, truePotential: 93, ceilingBonus: 4 });
  });

  it('cada ponto pede mais anos de elite', () => {
    const years = Array.from({ length: 12 }, (_, index) => grow({ provenYears: index }).provenGain);
    expect(years.flatMap((gain, index) => (gain ? [index + 1] : []))).toEqual(PROVEN.years);
    expect(provenPoints(0)).toBe(0);
    expect(provenPoints(99)).toBe(PROVEN.years.length);
  });

  it('save antigo conta os anos que já passaram uma vez só: sobe o teto, não o overall', () => {
    const { provenYears: _none, ...old } = career({ history: [past({}), past({ seasonNumber: 2, hltvRank: 9 }), past({ seasonNumber: 3, hltvRank: undefined }), past({ seasonNumber: 4, seasonRating: 1.2 })] });
    const open = ensureSquad(old as PlayerCareerState);
    expect(open).toMatchObject({ overall: 87, truePotential: 86, provenYears: 1, ceilingBonus: 4 });
    expect(ensureSquad(open)).toMatchObject({ truePotential: 86, provenYears: 1 });
    // Sem o teto do treino guardado: ele sai do teto antigo, não do que acabou de subir.
    const { ceilingBonus: _bonus, ...older } = old;
    expect(provenDefaults({ ...older, overall: 88 } as PlayerCareerState)).toEqual({ provenYears: 1, crowns: 0, truePotential: 86, ceilingBonus: 3 });
  });

  it('top 1 do mundo sobe o teto em 1 todo ano, com o rating de elite, e só até 97', () => {
    for (let years = 0; years < 12; years += 1) expect(grow({ hltvRank: 1, provenYears: years, crowns: 0 })).toMatchObject({ proven: true, crowned: true, provenGain: 1, overall: 90 });
    expect(grow({ hltvRank: 1, seasonRating: 1.29 })).toMatchObject({ proven: false, crowned: false, provenGain: 0 });
    expect(grow({ hltvRank: 1, age: 34 })).toMatchObject({ crowned: false, provenGain: 0 });
    expect(grow({ hltvRank: 1, truePotential: 93, overall: 97 })).toMatchObject({ crowned: true, provenGain: 0, overall: 97 });
    // O ano de top 1 não gasta a escada dos outros anos de elite, e a conta nova nunca dá menos que a antiga.
    expect(grow({ provenYears: 3, crowns: 1 }).provenGain).toBe(1);
    for (let years = 0; years <= 15; years += 1) for (let crowns = 0; crowns <= years; crowns += 1) expect(eliteTotal(years, crowns)).toBeGreaterThanOrEqual(provenPoints(years));
  });

  it('carreira de antes da regra recebe o ponto do top 1 uma vez só', () => {
    // O caso do dono: teto 91, 5 anos de elite (2 pontos já pagos), o último como top 1.
    const { crowns: _none, ...old } = career({ overall: 91, truePotential: 87, provenYears: 5, history: [3, 2, 4, 2, 1].map((hltvRank, index) => past({ seasonNumber: index + 1, hltvRank })) });
    const open = ensureSquad(old as PlayerCareerState);
    expect(open).toMatchObject({ overall: 91, truePotential: 88, provenYears: 5, crowns: 1 });
    expect(ensureSquad(open)).toMatchObject({ truePotential: 88, provenYears: 5, crowns: 1 });
    expect(trainingOutlook(open)).toMatchObject({ top: 92, crown: true, elite: 2 });
  });

  it('a temporada fechada grava o ano e o degrau', () => {
    let state = startSeason(career());
    for (const entry of state.calendar!) state = recordEventResult(state, entry.index, { name: entry.name, placement: 'Vice', rating: 1.47, seriesWins: 2, seriesLosses: 1, tier: entry.tier } as TournamentResult);
    const top = [{ nick: 'a', team: 'A', score: 3 }, { nick: 't', team: 'Vitality', score: 2, you: true }];
    const done = finishSeason({ ...state, overall: 89, fatigue: 0 }, null, top);
    expect(done).toMatchObject({ provenYears: 1, truePotential: 86, overall: 90 });
    expect(done.history.at(-1)).toMatchObject({ proven: true, provenGain: 1, hltvRank: 2 });
  });

  it('o treino diz o teto e quantos anos de elite faltam', () => {
    expect(trainingOutlook(career({ overall: 89 }))).toMatchObject({ stage: 'maximo', top: 89, elite: 1 });
    expect(trainingOutlook(career({ overall: 91, truePotential: 87, provenYears: 1 }))).toMatchObject({ top: 91, elite: 2 });
    expect(trainingOutlook(career({ overall: 89, age: 34 })).elite).toBe(0);
    expect(trainingOutlook(career({ overall: 99, truePotential: 97 })).elite).toBe(0);
  });
});

describe('freguês', () => {
  const games = (...won: boolean[]) => past({ tournaments: won.map((win, index) => ({ name: `E${index}`, placement: 'Vice', rating: 1, seriesWins: 1, seriesLosses: 1, opponents: [{ team: 'NAVI', won: win }, { team: 'Outro', won: true }] })) as TournamentResult[] });

  it('conta as derrotas seguidas da última para trás', () => {
    expect(lossStreak(career({ history: [games(true, false, false)] }), 'NAVI')).toBe(2);
    expect(lossStreak(career({ history: [games(false, false), games(false, false)] }), 'NAVI')).toBe(4);
    expect(lossStreak(career({ history: [games(false, true)] }), 'NAVI')).toBe(0);
    expect(lossStreak(career(), 'NAVI')).toBe(0);
  });

  it('só vale para quem estuda, a partir de 4 e com teto', () => {
    expect([3, 4, 5, 20].map(skidEdge)).toEqual([0, 0.5, SKID.max, SKID.max]);
    const state = { ...startSeason(career()), calendar: [{ index: 0, name: 'Etapa 1', status: 'UPCOMING', month: 3, tier: 'S', format: 'bracket8', finalBestOf: 3 }] } as unknown as PlayerCareerState;
    const rival = waitingSeries(startSceneEvent(state, 0).campaign)!.against;
    const lost = { ...state, history: [past({ tournaments: Array.from({ length: 5 }, () => ({ name: 'E', placement: 'Vice', rating: 1, seriesWins: 1, seriesLosses: 1, opponents: [{ team: rival.name, won: false }] })) as TournamentResult[] })] };
    const day = openDay(lost, 0, startSceneEvent(state, 0).campaign, null)!;
    expect(day.skid).toBe(5);
    expect(openDay(state, 0, startSceneEvent(state, 0).campaign, null)!.skid).toBeUndefined();
    const plain = { against: rival.id };
    const base = dayEdges(lost, plain).us;
    expect(dayEdges(lost, { ...plain, skid: 5 }).us).toBe(base);
    expect(dayEdges(lost, { ...plain, skid: 5, studied: true }).us - base).toBeCloseTo(STUDY_EDGE + 1);
    expect(dayEdges(lost, { ...plain, skid: 5, act: { kind: 'study', orgId: rival.id } }).us - base).toBeCloseTo(LATE_STUDY_EDGE + 0.5);
    expect(openDay(studyTeam(lost, 0, { orgId: rival.id, name: rival.name }), 0, startSceneEvent(state, 0).campaign, null)).toMatchObject({ studied: true, skid: 5 });
  });
});
