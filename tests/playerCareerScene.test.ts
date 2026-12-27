// tests/playerCareerScene.test.ts
// A cena do round e as situações novas: só dizem o que é verdade, nas 3 línguas, com três jogadas possíveis de tipos
// diferentes; não mudam quem ganha; descansam antes de voltar; e a carreira guarda quantas escolhas são suas.
import { describe, expect, it } from 'vitest';
import { adoptUsed, callModeOf, rememberCall, stopsForYou } from '../src/lib/game/playerCareer/callMemory';
import type { PlayerCareerState, PlayerRole } from '../src/lib/game/playerCareer/engine';
import { enginePlayer, SLOTS } from '../src/lib/game/playerCareer/live';
import { ADVERSITIES, adversityOf, type AdversityId } from '../src/lib/game/playerCareer/midround/adversities';
import { CareerDesk, habitOf, type DeskMoment } from '../src/lib/game/playerCareer/midround/desk';
import { isGenerated, partsOf, REST } from '../src/lib/game/playerCareer/midround/generator';
import { MOVES, moveOf, type MoveId } from '../src/lib/game/playerCareer/midround/moves';
import { plainProfile } from '../src/lib/game/playerCareer/midround/odds';
import { flagOf, PLACES, placesFor, placeText } from '../src/lib/game/playerCareer/midround/places';
import { sceneAllows } from '../src/lib/game/playerCareer/midround/sceneRules';
import { MOMENTS_BIG_MATCH, MOMENTS_PER_MAP } from '../src/lib/game/playerCareer/tuning';
import { autoDecide, createMapState, pendingDecision, playNextRound } from '../src/lib/game/rounds';
import { calculateHistoricalTeamPower, createSeededRng } from '../src/lib/game/simulation';
import type { HistoricalTeam, Language, MapId, Roster } from '../src/lib/game/types';

const ROLES: PlayerRole[] = ['awper', 'rifler', 'entry', 'support', 'lurker', 'igl'];
const MAPS = Object.keys(PLACES) as MapId[];
const LANGUAGES: Language[] = ['pt-BR', 'en', 'es'];

function squad(id: string, seed: string, mine: PlayerRole | null) {
  const roles = [...SLOTS] as PlayerRole[];
  if (mine && !roles.includes(mine)) roles[4] = mine;
  const players = roles.map((role) => enginePlayer(role === mine ? `${id}:me` : `${id}:${role}`, role === mine ? 'eu' : `${id}-${role}`, 80, role, createSeededRng(`${seed}:${id}:${role}`)));
  const team = { id, name: id, year: null, players: players.map((player) => player.id), tier: 'contender', teamPowerPreview: 80, style: null } as unknown as HistoricalTeam;
  return { combat: calculateHistoricalTeamPower(team, players), roster: { players, roles: new Map(players.map((player) => [player.id, player.role])) } as unknown as Roster };
}

interface Options { language?: Language; big?: boolean; habits?: string[]; used?: string[]; stop?: boolean; map?: MapId; free?: boolean }
/** Joga um mapa escolhendo ao acaso; devolve os momentos e o placar. */
function playMap(seed: string, role: PlayerRole, options: Options = {}) {
  const a = squad('A', seed, role);
  const b = squad('B', seed, null);
  const map = options.map ?? MAPS[Math.floor(createSeededRng(`${seed}:m`)() * MAPS.length)];
  const state = createMapState(a.combat, b.combat, { rng: createSeededRng(seed), mapId: map, mode: 'premier', rosterA: a.roster, rosterB: b.roster, controllers: { a: 'human', b: 'bot' } } as never);
  const desk = new CareerDesk(seed, 'a', 'A:me', { a: a.roster, b: b.roster });
  state.rules = desk;
  const used = options.used ?? [];
  const context = { role, me: plainProfile(80, 80, 60, role === 'igl'), usedSituationIds: used, language: options.language, big: options.big, habits: options.habits };
  const moments: DeskMoment[] = [];
  while (!state.finished) {
    if (pendingDecision(state)) { autoDecide(state); continue; }
    if (options.free) desk.used = 0;
    const moment = desk.advance(state, { context: options.stop === false ? null : context, comeback: 0, autoPause: role !== 'igl' });
    if (!moment) { playNextRound(state); continue; }
    moments.push(moment);
    used.push(moment.situation.id);
    desk.play(state, Math.floor(createSeededRng(`${moment.seed}:p`)() * moment.options.length) as 0 | 1 | 2, () => { playNextRound(state); });
  }
  return { moments, state };
}
const fresh = (moments: DeskMoment[]) => moments.filter((moment) => isGenerated(moment.situation.id));
/** Muitos momentos novos, de todas as funções. */
const sample = (maps: number, options: Options = {}) => ROLES.flatMap((role) => Array.from({ length: maps }, (_, index) => fresh(playMap(`cena-${role}-${index}`, role, { free: true, ...options, used: [] }).moments)).flat());

describe('as posições', () => {
  it('11 mapas, nomes nas 3 línguas, e os dois lados sempre têm onde estar nos dois bombs', () => {
    expect([...MAPS].sort()).toEqual(['ancient', 'anubis', 'cache', 'cobblestone', 'dust2', 'inferno', 'mirage', 'nuke', 'overpass', 'train', 'vertigo']);
    for (const map of MAPS) {
      const places = PLACES[map]!;
      expect(new Set(places.map((place) => place.id)).size).toBe(places.length);
      for (const place of places) {
        expect(place.who, place.id).toMatch(/^[tcpr]+$/);
        expect(place.zones.length, place.id).toBeGreaterThan(0);
        for (const language of LANGUAGES) for (const form of [undefined, 'em', 'de', 'por', 'o']) expect(placeText(place, language, form).trim(), place.id).not.toBe('');
      }
      for (const site of ['A', 'B'] as const) for (const side of ['t', 'ct'] as const) for (const planted of [false, true]) expect(placesFor(map, side, planted, site).length, `${map} ${site} ${side} ${planted}`).toBeGreaterThan(0);
    }
  });
});

describe('os nomes que o dono escolheu', () => {
  it('em português: céu, e não heaven; na Nuke, fora sem artigo', () => {
    for (const places of Object.values(PLACES)) for (const place of places!) expect(place.pt).not.toMatch(/heaven|hell/i);
    const outside = PLACES.nuke!.find((place) => place.pt === 'fora')!;
    expect(['em', 'de', 'por', 'o'].map((form) => placeText(outside, 'pt-BR', form))).toEqual(['lá fora', 'lá de fora', 'por fora', 'lá fora']);
    expect(placeText(outside, 'en', 'em')).toBe('outside');
    const under = PLACES.cache!.find((place) => place.en === 'hell')!;
    expect(['em', 'de', 'por', 'o'].map((form) => placeText(under, 'pt-BR', form))).toEqual(['debaixo do céu', 'debaixo do céu', 'por debaixo do céu', 'debaixo do céu']);
  });
});

describe('as peças', () => {
  it('toda frase existe nas 3 línguas, com os mesmos espaços para preencher', () => {
    const slots = (text: string) => [...new Set([...text.matchAll(/\{(\w+)/g)].map((match) => match[1]))].sort();
    const rows = [...Object.values(ADVERSITIES).flatMap((entry) => [...entry.say, ...('dead' in entry ? entry.dead ?? [] : [])]), ...(Object.keys(MOVES) as MoveId[]).flatMap((id) => [...moveOf(id).say, ...(moveOf(id).order ?? [])])];
    for (const row of rows) {
      expect(row).toHaveLength(3);
      for (const text of row) { expect(text.trim()).not.toBe(''); expect(text).not.toMatch(/[—–]/); }
      expect(slots(row[1]), row[1]).toEqual(slots(row[0]));
      expect(slots(row[2]), row[2]).toEqual(slots(row[0]));
    }
  });
});

describe('as situações novas', () => {
  it('só dizem o que é verdade e só oferecem o que dá para fazer', () => {
    const moments = sample(25);
    expect(moments.length).toBeGreaterThan(400);
    const kinds = new Set<string>();
    for (const { situation, facts, options } of moments) {
      const parts = partsOf(situation.id)!;
      const scene = facts.scene!;
      const moves = parts.moves.split('+') as MoveId[];
      kinds.add(parts.adversity);
      const { must } = adversityOf(parts.adversity as AdversityId);
      if (must) expect(moves, situation.id).toContain(must);
      const where = `${situation.id} ${situation.text}`;
      if (parts.adversity === 'gap') expect(options.map((option) => option.type).sort(), where).toEqual(['duel', 'safe']);
      else if (parts.adversity === 'onde_pickar' || parts.adversity === 'pick_awp') {
        // Dois lugares diferentes, que existem no mapa, e só cravar.
        const spots = moves.filter((move) => move.startsWith('pick@')).map((move) => move.slice(5));
        expect(new Set(spots).size, where).toBe(2);
        for (const spot of spots) expect(PLACES[scene.map!]!.some((place) => place.id === spot), where).toBe(true);
        expect(facts.awp, where).toBe(parts.adversity === 'pick_awp');
        expect(options.map((option) => option.type).sort(), where).toEqual(['duel', 'duel', 'safe']);
      } else expect(new Set(options.map((option) => option.type)).size, where).toBe(3);
      expect(scene.place!.who, where).toContain(flagOf(facts.side, facts.planted));
      if (!facts.alive) { expect(situation.role).toBe('igl'); for (const move of moves) expect(moveOf(move).order, where).toBeTruthy(); }
      if (facts.us === 1 && facts.alive) expect(options.some((option) => option.type === 'team'), where).toBe(false);
      for (const move of moves) {
        const { nades, shared, intent } = moveOf(move);
        if (nades) expect(nades.some((nade) => (shared ? scene.team : scene.mine).includes(nade)), `${where} ${move}`).toBe(true);
        if (intent === 'defuse') expect(facts.side === 'ct' && facts.planted && facts.left >= (facts.defuser ? 5 : 10), where).toBe(true);
        if (intent === 'plant') expect(facts.side === 't' && !facts.planted && scene.bomb === 'me', where).toBe(true);
        if (intent === 'save') expect(facts.noTomorrow, where).toBe(false);
        if (move === 'salvaTodos') expect(situation.role).toBe('igl');
      }
      for (const text of [situation.text, ...situation.alternatives.map((alternative) => alternative.text)]) expect(text, where).not.toMatch(/[{}]|undefined|null| {2}/);
    }
    expect(kinds.size).toBeGreaterThan(40);
    for (const kind of ['onde_pickar', 'pick_awp', 'flash_pick', 'flash_pedida', 'repick', 'gap']) expect(kinds.has(kind), kind).toBe(true);
  }, 30_000);

  it('a língua muda o texto, não a situação', () => {
    const [pt, en, es] = LANGUAGES.map((language) => sample(4, { language }));
    expect(en.map((moment) => moment.situation.id)).toEqual(pt.map((moment) => moment.situation.id));
    expect(es.map((moment) => moment.situation.id)).toEqual(pt.map((moment) => moment.situation.id));
    expect(en.some((moment, index) => moment.situation.text === pt[index].situation.text)).toBe(false);
  });

  it('mesma seed, mesma cena; e a cena não muda quem ganha', () => {
    const ids = () => playMap('igual', 'rifler').moments.map((moment) => [moment.situation.id, moment.facts.scene]);
    expect(ids()).toEqual(ids());
    for (let index = 0; index < 20; index += 1) {
      const scores = [playMap(`calada-${index}`, 'entry', { stop: false }), playMap(`calada-${index}`, 'entry', { stop: false, language: 'es' })].map(({ state }) => [state.scoreA, state.scoreB]);
      expect(scores[0]).toEqual(scores[1]);
    }
  });

  it('mapa sem posições escritas joga com as antigas', () => {
    for (let index = 0; index < 8; index += 1) expect(fresh(playMap(`fora-${index}`, 'rifler', { map: 'mapa-novo' as MapId, free: true }).moments)).toEqual([]);
  });

  it('a mesma situação, no mesmo lugar, quase nunca volta antes do descanso', () => {
    const used: string[] = [];
    for (let index = 0; index < 60; index += 1) playMap(`descanso-${index}`, ROLES[index % 6], { used, free: true });
    const list = used.map(partsOf);
    let soon = 0;
    list.forEach((parts, index) => { if (parts && list.slice(Math.max(0, index - 8), index).some((past) => past?.adversity === parts.adversity)) soon += 1; });
    expect(soon / list.filter(Boolean).length).toBeLessThan(0.12);
  });
});

describe('as antigas conferidas com a cena', () => {
  it('sem a granada, sem a situação', () => {
    const [moment] = sample(1);
    const facts = (mine: Array<'S' | 'F' | 'M'>, team = mine) => ({ ...moment.facts, theirAwp: true, scene: { ...moment.facts.scene!, mine, team } });
    expect(sceneAllows('all-28', facts(['S']))).toBe(true);
    expect(sceneAllows('all-28', facts(['S'], ['S', 'S']))).toBe(false);
    expect(sceneAllows('all-28', facts([]))).toBe(false);
    expect(sceneAllows('support-4', facts(['F']))).toBe(false);
    expect(sceneAllows('support-4', facts(['M']))).toBe(true);
    expect(sceneAllows('all-13', facts([]))).toBe(true);
  });
});

describe('quantas escolhas, e quem escolhe', () => {
  it('3 no mapa normal e até 5 na final, cada uma pesando menos', () => {
    let most = 0;
    for (let index = 0; index < 60; index += 1) {
      const normal = playMap(`conta-${index}`, 'rifler');
      const big = playMap(`conta-${index}`, 'rifler', { big: true });
      if (normal.state.rounds.length <= 24) expect(normal.moments.length).toBeLessThanOrEqual(MOMENTS_PER_MAP);
      if (big.state.rounds.length <= 24) { expect(big.moments.length).toBeLessThanOrEqual(MOMENTS_BIG_MATCH); most = Math.max(most, big.moments.length); }
      for (const { moments } of [normal, big]) expect(moments.filter((moment) => moment.deciding).length).toBeLessThanOrEqual(1);
    }
    expect(most).toBe(MOMENTS_BIG_MATCH);
  });

  it('todas, só a decisiva ou nenhuma', () => {
    expect([true, false].map((deciding) => stopsForYou('all', { deciding }))).toEqual([true, true]);
    expect([true, false].map((deciding) => stopsForYou('decisive', { deciding }))).toEqual([true, false]);
    expect([true, false].map((deciding) => stopsForYou('none', { deciding }))).toEqual([false, false]);
  });

  it('save antigo abre com todas na mão, e a lista do navegador entra no save', () => {
    const old = {} as PlayerCareerState;
    expect(callModeOf(old)).toBe('all');
    expect(adoptUsed(old, ['all-1', 'all-2']).calls?.used).toEqual(['all-1', 'all-2']);
    const kept = { calls: { used: ['all-9'] } } as PlayerCareerState;
    expect(adoptUsed(kept, ['all-1'])).toBe(kept);
  });

  it('a memória não cresce sem fim', () => {
    let memory = rememberCall({ mode: 'decisive' }, { situationId: 'all-1', style: 'team' });
    for (let index = 0; index < 400; index += 1) memory = rememberCall(memory, { situationId: index % 2 ? `all-${index % 60}` : `g:rush:mirage.van:abre+rota+molo:${index}`, habit: `B|mirage|abre` });
    expect(memory.used!.filter(isGenerated)).toHaveLength(REST.same);
    expect(memory.used!.length).toBeLessThan(100);
    expect(memory.habits!.length).toBeLessThanOrEqual(90);
    expect(memory.mode).toBe('decisive');
    expect(memory.style).toBe('team');
  });

  it('o rival que já viu a sua jogada três vezes espera por ela', () => {
    const moment = sample(3).find((entry) => entry.facts.alive)!;
    const line = habitOf(moment.rivalId, moment.mapId, moment.situation.id, 0)!;
    expect(line).toContain(`${moment.rivalId}|${moment.mapId}|`);
    expect(habitOf('B', 'mirage', 'all-1', 0)).toBeNull();
    const move = partsOf(moment.situation.id)!.moves.split('+')[0];
    const every = MAPS.flatMap((map) => Array.from({ length: 3 }, () => `B|${map}|${move}`));
    const texts = sample(6, { habits: every }).flatMap((entry) => { const at = partsOf(entry.situation.id)!.moves.split('+').indexOf(move); return at < 0 ? [] : [entry.situation.alternatives[at].factors!]; });
    expect(texts.length).toBeGreaterThan(0);
    for (const factors of texts) expect(factors.some((factor) => factor.value < 0 && factor.text.includes('esperavam'))).toBe(true);
  });
});
