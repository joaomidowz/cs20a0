// tests/careerSquadTurn.test.ts
// A virada do elenco de um Tier A que cresce, e a vitória de azarão.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, finishSeason, seatToTake, startSeason, type PlayerCareerState, type SeasonLog, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { matesOf, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { answerWanted, seeTurn, stayChance, turnSquad, turnWaiting, STAR } from '../src/lib/game/playerCareer/squadTurn';
import { GIANT_KILL, settleGiants } from '../src/lib/game/playerCareer/giants';
import { pushEdges, PUSH_CAP } from '../src/lib/game/playerCareer/push';
import { orgIn, worldRosterIn } from '../src/lib/game/playerCareer/world';
import { ownUpsets } from '../src/lib/game/playerCareer/upsets';

const log = (orgId: string, seasonNumber: number, rating: number): SeasonLog => ({ seasonNumber, year: 2025 + seasonNumber, orgId, orgName: orgId, orgLevel: 2, tournaments: [], seasonRating: rating, overallBefore: 88, overallAfter: 88, titles: 2, injury: null, agingNote: '', age: 22 }) as never;
/** Terceira temporada num Tier A que evoluiu com você. */
function grown(seed: string, at: number, rating = 1.3, points = 8): PlayerCareerState {
  const orgs = sceneOrgs.filter((org) => org.level === 2);
  const org = orgs[at % orgs.length];
  const start = createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed, age: 20 });
  const state = { ...start, orgId: org.id, pendingDraw: null, drawDone: true, overall: 89, seatsTaken: [{ ...seatToTake(org, 'rifler'), season: 1 }], seasonNumber: 4, year: 2029, history: [1, 2, 3].map((season) => log(org.id, season, rating)) } as PlayerCareerState;
  registerCareerWorld(state);
  const nicks = matesOf(state).map((mate) => mate.player.nickname!.toLowerCase());
  return startSeason({ ...state, rise: { orgId: org.id, points: Object.fromEntries(nicks.map((nick) => [nick, points])) } });
}
const turned = Array.from({ length: 60 }, (_, index) => { const before = grown(`virada-${index}`, index); return { before, after: turnSquad(before) }; });
const nicksOf = (state: PlayerCareerState) => { registerCareerWorld(state); return matesOf(state).map((mate) => mate.player.nickname); };

describe('a virada do elenco', () => {
  it('a estrela às vezes vem, melhor que quem saiu e dentro do teto, e nem todo ano', () => {
    const stars = turned.filter(({ after }) => after.squadTurn?.star);
    expect(stars.length).toBeGreaterThan(0);
    expect(stars.length).toBeLessThan(turned.length * 0.7);
    for (const { before, after } of stars) {
      const star = after.squadTurn!.star!;
      expect(star.overall).toBeLessThanOrEqual(STAR.cap);
      expect(nicksOf(before)).toContain(star.out);
      expect(nicksOf(after)).toContain(star.nick);
      expect(nicksOf(after)).not.toContain(star.out);
      expect(nicksOf(after)).toHaveLength(4);
      expect(worldRosterIn(after.seed, 4, star.fromId).some((member) => member.nick === star.out)).toBe(true);
    }
  });

  it('o grande quer quem evoluiu, e deixar ir troca os dois de time com o overall que ele ganhou', () => {
    const asked = turned.filter(({ after }) => after.squadTurn?.wanted);
    expect(asked.length).toBeGreaterThan(0);
    for (const { after } of asked) {
      const wanted = after.squadTurn!.wanted!;
      const seen = after.squadTurn!.star ? seeTurn(after) : after;
      expect(turnWaiting(seen)).toBe('grande');
      expect(nicksOf(seen)).toContain(wanted.nick);
      const gone = answerWanted(seen, false);
      expect(nicksOf(gone)).not.toContain(wanted.nick);
      expect(nicksOf(gone)).toContain(wanted.standIn);
      const there = orgIn(gone.seed, 4, wanted.toId)!.roster.find((member) => member.nick === wanted.nick)!;
      expect(there.overall!).toBeGreaterThanOrEqual(wanted.overall - 1);
      expect(turnWaiting(gone)).toBe('fim');
      expect(turnWaiting(seeTurn(gone))).toBeNull();
      expect(answerWanted(gone, true)).toBe(gone);
      // A venda ajuda quem fica, com teto.
      for (const [nick, points] of Object.entries(gone.rise!.points)) expect(points).toBe(Math.min(12, seen.rise!.points[nick] + (nick === wanted.nick.toLowerCase() ? 0 : 1)));
    }
  });

  it('pedir para ficar depende da relação, vale uma vez e recarregar dá o mesmo', () => {
    const { after } = turned.find(({ after: state }) => state.squadTurn?.wanted)!;
    const state = after.squadTurn!.star ? seeTurn(after) : after;
    registerCareerWorld(state);
    const mate = matesOf(state).find((item) => item.player.nickname === state.squadTurn!.wanted!.nick)!;
    const close = { ...state, relationships: { ...state.relationships, [mate.player.id]: 95 } };
    const far = { ...state, relationships: { ...state.relationships, [mate.player.id]: 5 } };
    expect(stayChance(close)).toBeGreaterThan(stayChance(far));
    expect(answerWanted(JSON.parse(JSON.stringify(state)), true)).toEqual(answerWanted(state, true));
  });

  it('roda uma vez por ano, e não roda para quem acabou de chegar, foi mal ou não cresceu', () => {
    for (const { after } of turned.slice(0, 12)) if (after.squadTurn) expect(turnSquad(after)).toBe(after);
    for (let index = 0; index < 12; index += 1) {
      const state = grown(`virada-${index}`, index);
      expect(turnSquad({ ...state, history: [log('outro', 3, 1.4)] }).squadTurn).toBeUndefined();
      expect(turnSquad({ ...state, rise: undefined }).squadTurn).toBeUndefined();
      expect(turnSquad(grown(`virada-${index}`, index, 0.95, 2)).squadTurn).toBeUndefined();
    }
  });

  it('a troca continua valendo no ano seguinte', () => {
    const { after } = turned.find(({ after: state }) => state.squadTurn?.star)!;
    const star = after.squadTurn!.star!.nick;
    registerCareerWorld(after);
    const next = finishSeason({ ...after, calendar: after.calendar!.map((entry) => ({ ...entry, status: 'PLAYED' as const })) });
    registerCareerWorld(next);
    expect(next.seasonNumber).toBe(5);
    expect(nicksOf(next)).toContain(star);
  });
});

describe('derrubar um gigante', () => {
  const result = (giants: string[]) => ({ name: 'Teste', tier: 'S', placement: 'Quartas', rating: 1.2, opponents: [...giants.map((team) => ({ team, won: true, giant: true })), { team: 'Outro', won: true }] }) as unknown as TournamentResult;
  it('rende fã e moral com teto, e vitória comum não rende nada', () => {
    const state = grown('gigante', 0);
    expect(settleGiants(state, result([])).state).toBe(state);
    const one = settleGiants(state, result(['Vitality']));
    expect(one.state.fame!).toBeGreaterThan(state.fame ?? 0);
    expect(one.state.morale! - (state.morale ?? 60)).toBe(GIANT_KILL.morale);
    expect(one.note).toContain('Vitality');
    expect(settleGiants(state, result(['A', 'B', 'C', 'D'])).state.morale! - (state.morale ?? 60)).toBe(GIANT_KILL.max);
  });
  it('o embalo não soma com o de time embalado nem passa do teto', () => {
    const giant = pushEdges({ giant: 'Vitality' }, 'x', false).us;
    expect(giant).toBeGreaterThan(0);
    expect(pushEdges({ giant: 'Vitality', hot: ['me'] }, 'x', false).us).toBe(giant);
    expect(pushEdges({ giant: 'Vitality', drive: 1.5, under: true }, 'x', true).us).toBe(PUSH_CAP.us);
  });
  it('vira notícia mesmo quando o time batido não é do top 3', () => {
    const games = [{ opponent: 'b', won: true, phase: 'final', score: '2-1', giant: true }];
    expect(ownUpsets(games, 'a', (id) => (id === 'a' ? 30 : 8))).toHaveLength(1);
    expect(ownUpsets([{ ...games[0], giant: undefined }], 'a', (id) => (id === 'a' ? 30 : 8))).toHaveLength(0);
  });
});
