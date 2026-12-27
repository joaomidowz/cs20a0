// tests/playerCareerBroadcast.test.ts
// A partida como transmissão e a tela do fim: os números da tela são os do motor, e "o que você leva" é o que fechar dá.
import { afterEach, describe, expect, it } from 'vitest';
import { castCells, castLines, coachCastLine, coachOverLine, comebackLabel, comebackOf, comebackWeight, ECO_MONEY, mapFacts, mySideOf, streakOf } from '../src/lib/game/playerCareer/broadcast';
import { clearWorldCache } from '../src/lib/game/playerCareer/circuit';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { payday } from '../src/lib/game/playerCareer/purse';
import { createPlayerCareer, prizeShare, startSeason, trophyCase, type CalendarEntry, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { eventGains, settleEvent } from '../src/lib/game/playerCareer/eventClose';
import { advancedFromSwiss, eventDone, eventSetup, finishSceneEvent, majorEntryStage, sceneEventResult, serializeSceneEvent, simulateSceneEvent, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { entryKind } from '../src/lib/game/playerCareer/qualifiers';
import { aggregateKills, createMapState, playMapToEnd } from '../src/lib/game/rounds';
import { getTeamPlayers, teams } from '../src/lib/game/data';
import { createSeededRng } from '../src/lib/game/simulation';
import type { CombatTeam, MapResult, RoundDetail } from '../src/lib/game/types';

const side = (id: string): CombatTeam => ({ id, name: id, power: 90, mental: 85, clutch: 85, experience: 85, consistency: 85, style: 'balanced' });
const squads = teams.filter((item) => getTeamPlayers(item).length >= 5).slice(-40);
const maps: MapResult[] = Array.from({ length: 60 }, (_, index) => playMapToEnd(createMapState(side('a'), side('b'), {
  rng: createSeededRng(`transmissao-${index}`), rosterA: { players: getTeamPlayers(squads[index % squads.length]) }, rosterB: { players: getTeamPlayers(squads[(index * 7 + 3) % squads.length]) }
})));
const detailsOf = (map: MapResult) => (map.details ?? []) as RoundDetail[];

function seasonAt(seed: string, level: number, overall?: number): PlayerCareerState {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed });
  const org = sceneOrgs.find((item) => item.level === level && item.region === 'eu')!;
  return startSeason({ ...base, orgId: org.id, pendingDraw: null, drawDone: true, seatsTaken: [], ...(overall ? { overall } : {}) });
}
function nextIs(state: PlayerCareerState, index: number): PlayerCareerState {
  const folga = (entry: CalendarEntry): TournamentResult => ({ name: entry.name, placement: 'Folga', rating: 0, seriesWins: 0, seriesLosses: 0, skipped: true });
  return { ...state, calendar: state.calendar!.map((entry) => (entry.index < index ? { ...entry, status: 'PLAYED' as const, result: folga(entry) } : entry)) };
}
afterEach(() => clearWorldCache());

describe('a partida como transmissão', () => {
  it('kills e mortes de cada um são as do motor, e o placar nunca passa na frente do feed', () => {
    for (const map of maps) {
      const details = detailsOf(map);
      const lines = castLines(details, details.length, null, 0);
      for (const frag of aggregateKills(details)) expect([lines.get(frag.playerId)?.kills ?? 0, lines.get(frag.playerId)?.deaths ?? 0]).toEqual([frag.kills, frag.deaths]);
      expect([...lines.values()].every((line) => !line.dead && line.round === 0)).toBe(true);
      const live = details[4];
      const before = [...castLines(details, 4, null, 0).values()].reduce((sum, line) => sum + line.kills, 0);
      for (let shown = 0; shown <= live.kills.length; shown += 1) {
        const now = [...castLines(details, 4, live, shown).values()];
        expect(now.reduce((sum, line) => sum + line.kills, 0)).toBe(before + shown);
        expect(now.filter((line) => line.dead)).toHaveLength(new Set(live.kills.slice(0, shown).map((kill) => kill.victimId)).size);
      }
      // O round que já entrou no placar não conta duas vezes quando ainda está na tela.
      const again = castLines(details, 5, live, live.kills.length);
      expect([...again.values()].reduce((sum, line) => sum + line.kills, 0)).toBe(before + live.kills.length);
    }
  });

  it('a faixa tem 24 lugares desde o começo e só a prorrogação abre mais 6', () => {
    let extra = 0;
    for (const map of maps) {
      const details = detailsOf(map);
      expect(castCells(map.rounds, details, 0, 1, 'a')).toHaveLength(24);
      const cells = castCells(map.rounds, details, map.rounds.length, null, 'a');
      expect(cells).toHaveLength(map.rounds.length <= 24 ? 24 : 24 + Math.ceil((map.rounds.length - 24) / 6) * 6);
      if (map.rounds.length > 24) extra += 1;
      expect(cells.filter((cell) => cell.state === 'won')).toHaveLength(map.scoreA);
      expect(cells.filter((cell) => cell.state === 'lost')).toHaveLength(map.scoreB);
      expect(castCells(map.rounds, details, 3, 4, 'b')[3].state).toBe('live');
    }
    expect(extra).toBeGreaterThan(0);
  });

  it('os fatos do mapa fecham com o placar dos dois lados', () => {
    for (const map of maps) {
      const details = detailsOf(map);
      const [us, them] = [mapFacts(details, details.length, 'a'), mapFacts(details, details.length, 'b')];
      expect([us.rounds, us.won, them.won]).toEqual([map.rounds.length, map.scoreA, map.scoreB]);
      expect(us.ct[1] + us.t[1]).toBe(us.rounds);
      expect([us.ct[1], us.t[1]]).toEqual([them.t[1], them.ct[1]]);
      expect(us.pistols[1]).toBe(2);
      expect(us.opening[1] + them.opening[1]).toBe(details.filter((detail) => detail.kills.length).length);
      expect(Math.abs(streakOf(details, details.length, 'a'))).toBeGreaterThan(0);
      expect(streakOf(details, details.length, 'a')).toBe(-streakOf(details, details.length, 'b'));
    }
  });

  it('o coach fala o que aconteceu, muda só de 6 em 6 rounds e nunca diz qual é a call certa', () => {
    for (const map of maps) {
      const details = detailsOf(map);
      const say = (committed: number, money: { ours: number; theirs: number } | null = null) => coachCastLine({ details, committed, mine: 'a', side: details[committed] ? mySideOf(details[committed], 'a') : null, money, over: false });
      expect(say(0)).toContain('Mapa começando');
      expect(say(7)).toBe(coachCastLine({ details, committed: 6, mine: 'a', side: details[7] ? mySideOf(details[7], 'a') : null, money: null, over: false }));
      for (let round = 1; round < details.length; round += 1) for (const money of [null, { ours: 800, theirs: 9000 }, { ours: 9000, theirs: 800 }, { ours: 9000, theirs: 9000 }]) {
        const line = say(round, money)!;
        expect(line.length).toBeLessThan(130);
        expect(line).not.toMatch(/undefined|NaN|—|\bcoletivo\b|\bseguro\b|all-in|leitura/i);
        for (const [, won, played] of line.matchAll(/(\d+) de (\d+)/g)) expect(Number(won)).toBeLessThanOrEqual(Number(played));
      }
      expect(say(8, { ours: ECO_MONEY - 1, theirs: ECO_MONEY })).toContain('Estamos sem dinheiro para comprar.');
      expect(say(8, { ours: ECO_MONEY, theirs: ECO_MONEY - 1 })).toContain('Eles estão sem dinheiro para comprar.');
    }
  });

  it('a virada só aparece quando houve virada', () => {
    const at = (list: string) => list.split(' ').map((pair) => { const [a, b] = pair.split('-').map(Number); return { a, b, overtime: false }; });
    expect(comebackOf(at('0-1 0-4 0-5 1-5 5-5 13-5'), 'a')).toEqual([0, 5]);
    expect(comebackOf(at('0-1 0-2 0-3 0-4 1-4 13-4'), 'a')).toBeNull();
    expect(comebackOf(at('0-1 0-5 1-13'), 'a')).toBeNull();
    expect(comebackOf(at('5-0 5-13'), 'b')).toEqual([0, 5]);
    // De 9 para cima é histórica, e pesa mais que um clutch 1v4.
    expect(['3-9', '2-10', '5-12'].map(comebackLabel)).toEqual(['Virada 3-9', 'Virada 2-10', 'Virada 5-12']);
    expect(['0-9', '1-12'].map(comebackLabel)).toEqual(['Virada histórica 0-9', 'Virada histórica 1-12']);
    expect(comebackWeight('1-12')).toBeGreaterThan(88);
    expect(comebackWeight('3-9')).toBeLessThan(76);
  });

  it('no fim o coach aponta o mapa perdido e só manda treinar quando dá', () => {
    const facts = { pistols: [2, 4] as [number, number], opening: [10, 14] as [number, number] };
    expect(coachOverLine({ ...facts, maps: [{ name: 'Nuke', us: 4, them: 13, trainable: true }, { name: 'Dust II', us: 11, them: 13, trainable: true }] })).toBe('Nuke foi o mapa que mais pesou: 4-13. Dá para treinar esse mapa na semana.');
    expect(coachOverLine({ ...facts, maps: [{ name: 'Nuke', us: 4, them: 13, trainable: false }] })).toBe('Nuke foi o mapa que mais pesou: 4-13.');
    expect(coachOverLine({ maps: [{ name: 'Nuke', us: 13, them: 4, trainable: true }], pistols: [0, 0], opening: [0, 0] })).toBeNull();
  });
});

describe('o que você leva', () => {
  it('é o mesmo que fechar o campeonato dá, e olhar não muda a carreira', () => {
    const seen = new Set<string>();
    for (const [seed, level, overall] of [['leva-1', 2, 99], ['leva-2', 2, 60], ['leva-3', 3, 99], ['leva-4', 3, 70]] as const) {
      const base = seasonAt(seed, level, overall);
      const next = base.calendar!.find((entry) => entryKind(entry) !== 'qualifier' && entry.format !== 'major')!;
      const state = nextIs(base, next.index);
      const { result } = simulateSceneEvent(state, next.index);
      const frozen = JSON.stringify(state);
      const gains = new Map(eventGains(state, next.index, result).map((gain) => [gain.key, gain]));
      expect(JSON.stringify(state)).toBe(frozen);
      const closed = settleEvent(state, next.index, result).state;
      const digits = (text = '') => Number(text.replace(/[^\d]/g, ''));
      expect(digits(gains.get('fas')?.value)).toBe(Math.abs((closed.fame ?? 0) - (state.fame ?? 0)));
      const { prize } = payday(state, next, result, prizeShare(next, result.placement, state.orgId));
      if (prize < 10_000) expect(digits(gains.get('premio')?.value)).toBe(prize);
      expect(gains.get('titulos')?.value).toBe(result.placement === 'Campeão' ? `${trophyCase(state).total} → ${trophyCase(closed).total}` : String(trophyCase(closed).total));
      expect(gains.get('mvp')?.value).toBe(result.mvp?.you ? 'Você, o primeiro' : result.mvp?.nick);
      expect(gains.has('vaga')).toBe(false);
      seen.add(result.placement === 'Campeão' ? 'título' : 'sem título');
    }
    expect([...seen].sort()).toEqual(['sem título', 'título']);
  });

  it('na qualificatória é a vaga, sem prêmio nem título', () => {
    const base = seasonAt('qual-engine', 2);
    const entry = base.calendar!.find((item) => entryKind(item) === 'qualifier')!;
    const state = nextIs(base, entry.index);
    const { result } = simulateSceneEvent(state, entry.index);
    const gains = eventGains(state, entry.index, result);
    expect(gains[0]).toMatchObject({ key: 'vaga', value: result.placement === 'Classificado' ? 'Conquistada' : 'Não veio' });
    for (const key of ['premio', 'titulos', 'mvp']) expect(gains.some((gain) => gain.key === key)).toBe(false);
  });

  it('cair no meio do Major: a conta feita na cópia do save é a mesma de fechar o campeonato de verdade', () => {
    let checked = 0;
    for (const seed of ['copia-2', 'copia-3', 'copia-5']) {
      const base = seasonAt(seed, 1, 60);
      const major = base.calendar!.find((entry) => entry.format === 'major');
      if (!major) continue;
      const state = nextIs(base, major.index);
      const stage = majorEntryStage(state, major.index);
      if (!stage) continue;
      const setup = eventSetup(state, major.index, stage);
      let campaign = startSceneEvent(state, major.index, undefined, stage).campaign;
      for (let guard = 0; guard < 9000 && !eventDone(campaign, setup); guard += 1) campaign = stepSceneEvent(campaign).campaign;
      if (campaign.finished || (setup.swissOnly && advancedFromSwiss(campaign))) continue;
      const copy = finishSceneEvent(startSceneEvent(state, major.index, JSON.parse(JSON.stringify(serializeSceneEvent(campaign))), stage).campaign);
      const shown = sceneEventResult(state, major.index, copy, stage).result;
      const real = sceneEventResult(state, major.index, finishSceneEvent(campaign), stage).result;
      expect(shown).toEqual(real);
      expect(eventGains(state, major.index, shown)).toEqual(eventGains(state, major.index, real));
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  }, 30_000);
});
