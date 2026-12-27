// tests/careerPush.test.ts
// O embalo do campeonato: azarão, on fire, time embalado, o olheiro da final e o que só acontece em campeonato pequeno.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type CalendarEntry, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { applyDay, dayEdges, kindsFor, dropLateTrip, openDay, settleDays, waitingSeries, type DayLog } from '../src/lib/game/playerCareer/dayEvents';
import { averagesOf, DRIVE, FIRE, heatAfter, hotTeams, MINE, onFire, PUSH_CAP, pushEdges, pushFor, pushNow, startHeat, TEAM_HOT, type Heat } from '../src/lib/game/playerCareer/push';
import { scoutAt, SCOUT_CHANCE, settleScout } from '../src/lib/game/playerCareer/finalScout';
import { offerWeight, SCOUTED_WEIGHT } from '../src/lib/game/playerCareer/offers';
import { startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { sceneOrgById } from '../src/lib/game/playerCareer/data';

function career(name: string, event: Partial<CalendarEntry> = {}, seed = 'embalo-1'): PlayerCareerState {
  const orgId = sceneOrgs.find((org) => org.name === name)!.id;
  const season = startSeason({ ...createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed }), orgId, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 90, age: 24 });
  return { ...season, calendar: [{ index: 0, name: 'Etapa 1', status: 'UPCOMING', month: 3, tier: 'S', format: 'bracket8', finalBestOf: 3, ...event }] as unknown as CalendarEntry[] };
}
const state = career('Vitality');
const empty: Heat = { drive: 0, teams: {}, players: {} };
const field = startSceneEvent(state, 0).campaign;
const waiting = waitingSeries(field)!;
/** A mesma chave com a força do seu time mexida: `gap` acima de zero é adversário mais forte. */
const at = (heat: Heat, gap: number, sides: { behind?: number; rank?: number; run?: boolean } = {}) => {
  const { campaign } = startSceneEvent(state, 0);
  const mine = campaign.engine.byId.get(campaign.userTeamId)!;
  const them = campaign.engine.byId.get(waiting.against.id)!.team;
  mine.team = { ...mine.team, power: them.power - gap };
  // As médias saem dos elencos em quadra, como no jogo: 90 do lado deles e `behind` a menos do seu.
  const { series, mine: side } = waitingSeries(campaign)!;
  const five = (team: 'a' | 'b', overall: number) => ({ ...series.config.rosters![team]!, players: series.config.rosters![team]!.players.map((player) => ({ ...player, overall })) });
  const other = side === 'a' ? 'b' : 'a';
  series.config.rosters = { [side]: five(side, 90 - (sides.behind ?? 12)), [other]: five(other, 90) };
  return pushFor(campaign, heat, empty, { mine: campaign.userTeamId, against: waiting.against.id, us: [`${state.seed}:me`, 'm1'], them: ['f1', 'f2'], rank: () => sides.rank ?? 18, run: () => Boolean(sides.run) });
};

describe('embalo do azarão', () => {
  it('só empurra contra time mais forte, fecha só parte da distância e tem teto', () => {
    const full = { ...empty, drive: DRIVE.max, rating: 1.38 };
    expect(at(full, -2).drive).toBeUndefined();
    expect(at(full, 0.2).drive).toBeUndefined();
    expect(at(full, 2).drive).toBeCloseTo(2 * DRIVE.share, 1);
    expect(at(full, 2).drive!).toBeLessThan(2);
    expect(at(full, 30).drive).toBe(DRIVE.max);
    expect(at(empty, 5).drive).toBeUndefined();
  });

  it('azarão é média mais de 10 abaixo e fora do top 10, ou enfrentar quem ganhou três seguidos', () => {
    expect(at(empty, 3)).toEqual({ under: true });
    expect(at(empty, 3, { behind: 2 }).under).toBeUndefined();
    expect(at(empty, 3, { behind: 10 }).under).toBeUndefined();
    expect(at(empty, 3, { rank: 10 }).under).toBeUndefined();
    expect(at(empty, 3, { behind: 2, rank: 5, run: true })).toEqual({ under: true, run: true });
    expect(at(empty, 0.2, { run: true }).under).toBeUndefined();
  });

  it('a média de cada time sai dos cinco em quadra: todo time da rodada tem a sua', () => {
    const average = averagesOf(field);
    for (const { config } of field.engine.rounds[0].series) for (const team of [config.teamA, config.teamB]) expect(average(team.id)).toBeGreaterThan(50);
    expect(average('ninguem')).toBeNull();
  });

  it('estudar pesa mais quando o time de lá é mais forte, e a soma nunca passa do teto', () => {
    const push = at({ ...empty, drive: 0.8 }, 4);
    expect(pushEdges(push, waiting.against.id, true).us - pushEdges(push, waiting.against.id, false).us).toBeCloseTo(DRIVE.study);
    const all = { under: true, drive: DRIVE.max, fire: { us: ['x:me', 'a', 'b', 'c', 'd'], them: ['1', '2', '3', '4', '5'] }, hot: [MINE, waiting.against.id] };
    expect(pushEdges(all, waiting.against.id, true)).toEqual({ us: PUSH_CAP.us, them: PUSH_CAP.them });
  });

  it('vem um pouco do campeonato anterior, só se você jogou bem nele', () => {
    const after = (rating: number) => startHeat({ ...state, calendar: [{ ...state.calendar![0], status: 'PLAYED', result: { name: 'E', placement: 'Quartas', rating, seriesWins: 0, seriesLosses: 1 } as TournamentResult }] });
    expect(after(1.4)).toMatchObject({ drive: DRIVE.last, rating: 1.4, last: true });
    expect(after(1.2).drive).toBe(0);
  });
});

describe('on fire e time embalado', () => {
  it('sai só das séries que já acabaram: nada antes do primeiro jogo, e a mesma chave dá o mesmo embalo', () => {
    expect(heatAfter(state, startSceneEvent(state, 0).campaign, empty)).toEqual(empty);
    const play = () => {
      let campaign = startSceneEvent(state, 0).campaign;
      for (let step = 0; step < 4000 && !campaign.finished; step += 1) campaign = stepSceneEvent(campaign).campaign;
      return heatAfter(state, campaign, empty);
    };
    const heat = play();
    expect(play()).toEqual(heat);
    // Mata-mata de oito: só o campeão segue com sequência.
    expect(Object.values(heat.teams).filter((points) => points > 0)).toHaveLength(1);
    expect(Math.max(...Object.values(heat.players))).toBeLessThanOrEqual(FIRE.games);
  }, 30000);

  it('duas séries boas acendem, e o selo some da chave quando o time perde', () => {
    const start: Heat = { ...empty, teams: { [waiting.against.id]: TEAM_HOT } };
    const mine = startSceneEvent(state, 0).campaign;
    const sides = { mine: mine.userTeamId, against: waiting.against.id, us: [`${state.seed}:me`], them: ['f1'] };
    const lit = pushFor(mine, { ...start, players: { [`${state.seed}:me`]: FIRE.games, f1: 1 } }, start, sides);
    expect(onFire(lit)).toBe(true);
    expect(lit.fire!.them).toEqual([]);
    expect(lit.hot).toContain(waiting.against.id);
    const lost = pushFor(mine, { ...start, teams: { [waiting.against.id]: 0 } }, start, sides);
    expect(lost.hot).toBeUndefined();
    expect(lost.cold).toEqual([waiting.against.id]);
    expect(hotTeams(state, lost).has(waiting.against.id)).toBe(false);
    expect(hotTeams(state, { hot: [MINE] }).has(state.orgId)).toBe(true);
  });

  it('o dia guarda o embalo, ele entra na força, e aplicar duas vezes não soma dobrado', () => {
    const { campaign } = startSceneEvent(state, 0);
    const heat: Heat = { ...empty, teams: { [MINE]: TEAM_HOT }, players: { [`${state.seed}:me`]: FIRE.games } };
    const log = openDay(state, 0, campaign, null, heat)!;
    expect(pushNow({ a: { push: undefined }, b: log })).toEqual(log.push);
    const bare: DayLog = { against: log.against };
    expect(dayEdges(state, { ...bare, push: log.push }).us).toBeGreaterThan(dayEdges(state, bare).us);
    const { series, mine } = waitingSeries(campaign)!;
    const power = () => (mine === 'a' ? series.config.teamA : series.config.teamB).power;
    applyDay(state, campaign, log);
    const once = power();
    applyDay(state, campaign, log);
    expect(power()).toBe(once);
  });

  it('jogar on fire traz fã e deixa marcado para o repórter', () => {
    const push = { fire: { us: [`${state.seed}:me`], them: [] } };
    const done = settleDays(state, { a: { against: 'x', push } }, 3);
    expect(done.state.fame!).toBeGreaterThan(state.fame ?? 0);
    expect(done.state.lit).toBe(`${state.seasonNumber}:3`);
    expect(settleDays(state, { a: { against: 'x' } }, 3).state.lit).toBeUndefined();
  });
});

describe('campeonato pequeno', () => {
  const small = (location?: string) => career('Vitality', { tier: 'B', location } as Partial<CalendarEntry>);
  it('ninguém viaja para campeonato online, e internet só cai em campeonato online', () => {
    const online = kindsFor(small('Barcelona, Espanha (online)'), 0, 'us');
    expect(online).toContain('net');
    for (const kind of ['bus', 'trip', 'delay', 'stage', 'borrow'] as const) expect(online).not.toContain(kind);
    const lan = kindsFor(small('Guangzhou, China'), 0, 'us');
    for (const kind of ['bus', 'borrow', 'stage'] as const) expect(lan).toContain(kind);
    expect(lan).not.toContain('net');
    expect(kindsFor(state, 0, 'us')).not.toContain('bus');
  });

  it('voo e viagem só antes do primeiro jogo: depois é a programação que atrasa, e raramente a van', () => {
    for (const event of [state, small('Guangzhou, China')]) for (const side of ['us', 'them'] as const) {
      const later = kindsFor(event, 0, side, false);
      for (const kind of ['trip', 'delay', 'bus'] as const) expect(later).not.toContain(kind);
      const share = (kind: string) => later.filter((entry) => entry === kind).length / later.length;
      expect(share('late')).toBeGreaterThan(share('van'));
      expect(share('van')).toBeLessThan(0.15);
      expect(kindsFor(event, 0, side)).not.toContain('van');
    }
  });

  it('quem já jogou um stage do Major não chega de viagem no próximo', () => {
    const campaign = startSceneEvent(state, 0).campaign;
    const kinds = (event: PlayerCareerState) => new Set(Array.from({ length: 800 }, (_, index) => openDay({ ...event, seed: `voo-${index}` }, 0, campaign, 'stage2')?.occ).flatMap((occ) => (occ?.side === 'us' ? [occ.kind] : [])));
    expect(kinds(state).has('delay')).toBe(true);
    const after = kinds({ ...state, liveEvent: { eventIndex: 0, played: {}, stage: 'stage2', days: { 'stage1:r1': { against: 'x' } } } });
    for (const kind of ['trip', 'delay', 'bus'] as const) expect(after.has(kind)).toBe(false);
    expect(after.has('late')).toBe(true);
  });

  it('voo já sorteado no meio do campeonato some do dia salvo, menos se você já escolheu', () => {
    const campaign = startSceneEvent(state, 0).campaign;
    const middle: PlayerCareerState = { ...state, liveEvent: { eventIndex: 0, played: {}, stage: 'stage2', days: { 'stage1:r1': { against: 'x' } } } };
    const flight = { against: 'x', occ: { kind: 'delay', side: 'us' } } as const;
    expect(dropLateTrip(middle, 0, campaign, 'stage2', flight)).toEqual({ against: 'x' });
    expect(dropLateTrip(state, 0, campaign, 'stage2', flight)).toBe(flight);
    const chosen = { ...flight, pick: 'ir' };
    expect(dropLateTrip(middle, 0, campaign, 'stage2', chosen)).toBe(chosen);
    const van = { against: 'x', occ: { kind: 'van', side: 'us' } } as const;
    expect(dropLateTrip(middle, 0, campaign, 'stage2', van)).toBe(van);
  });

  it('o olheiro vem às vezes, é sempre de um time que poderia chamar você, e só gosta de final bem jogada', () => {
    const me = career('Gaimin Gladiators');
    const seen = Array.from({ length: 200 }, (_, index) => scoutAt(me, `k${index}`));
    const came = seen.filter(Boolean);
    expect(came.length / seen.length).toBeGreaterThan(SCOUT_CHANCE - 0.15);
    expect(came.length / seen.length).toBeLessThan(SCOUT_CHANCE + 0.15);
    expect(came.every((scout) => scout!.orgId !== me.orgId)).toBe(true);
    const scout = came[0]!;
    const final = (rating: number) => ({ name: 'E', placement: 'Vice', rating: 1, seriesWins: 2, seriesLosses: 1, opponents: [{ team: 'X', won: false, phase: 'final', score: '1-2', sheet: { m: [], u: [['agora', 40, 30, 5, 90, rating * 100, 1]], t: [] } }] }) as unknown as TournamentResult;
    const liked = settleScout(me, { a: { scout } }, final(1.3));
    expect(liked.state.scouted).toEqual([{ ...scout, season: me.seasonNumber }]);
    const org = sceneOrgById.get(scout.orgId)!;
    expect(offerWeight(liked.state, org, true)).toBeCloseTo(offerWeight(me, org, true) * SCOUTED_WEIGHT);
    expect(settleScout(me, { a: { scout } }, final(0.9)).state.scouted).toBeUndefined();
    expect(settleScout(me, {}, final(1.3)).note).toBeNull();
  });
});
