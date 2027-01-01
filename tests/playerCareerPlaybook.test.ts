// tests/playerCareerPlaybook.test.ts
// O caderno de táticas da Carreira: os dados das 56 jogadas nas 3 línguas, o save (novo e antigo), treino, estudo,
// troca, uso, manjada, coach, parceiro e time novos, e a função que o round vai ler.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, recordEventResult, startSeason, type PlayerCareerState, type PlayerRole } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { applyAgenda, drawAgenda } from '../src/lib/game/playerCareer/agenda';
import { careerPool } from '../src/lib/game/playerCareer/mapRotation';
import { ensureSquad, trainMap, trainingWindowOf } from '../src/lib/game/playerCareer/squad';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import { callProfileOf } from '../src/lib/game/playerCareer/midround/profile';
import { TACTIC_PLACES, TACTICS, type Localized } from '../src/lib/game/playerCareer/playbookData';
import type { MapId } from '../src/lib/game/types';
import {
  MAP_SWAP_DROP, applyNewCoach, applyNewMates, canDrillPart, canSwapTactic, changePlaybook, drillPart, isBurned, knownFrom, levelOfPoints, markBurned, partPoints, playbookOf, progressLine, registerTacticUse, reworkedNow, rivalFavorite, sawDemos,
  assignedTactic, studyDemos, studyTactic, swapMap, swapTactic, syncPlaybook, tacticCall, tacticsOf, trainTactic
} from '../src/lib/game/playerCareer/playbook';

const LANGUAGES = ['pt-BR', 'en', 'es'] as const;
const ROLES: PlayerRole[] = ['entry', 'support', 'rifler', 'awper', 'lurker', 'igl'];
const EXEC_B = 'inferno-tr-exec-b';

const at = (seed: string, role: PlayerRole = 'support'): PlayerCareerState => {
  const base = createPlayerCareer({ nick: 'tester', country: 'Brazil', role, seed });
  return startSeason({ ...base, orgId: sceneOrgs.find((org) => org.level === 1)!.id, pendingDraw: null, drawDone: true, seatsTaken: [] });
};
const ready = (seed: string, role: PlayerRole = 'support') => syncPlaybook(at(seed, role));
const play = (state: PlayerCareerState) => recordEventResult(state, state.calendar!.find((entry) => entry.status === 'UPCOMING')!.index, { name: 'x', placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1 });
const setPoints = (state: PlayerCareerState, id: string, p: number): PlayerCareerState => ({ ...state, playbook: { ...state.playbook!, tactics: { ...state.playbook!.tactics, [id]: { p } } } });
const points = (state: PlayerCareerState, id: string) => state.playbook!.tactics[id]?.p ?? 0;

describe('as 77 táticas', () => {
  it('11 mapas, 4 de TR e 3 de CT, com id único', () => {
    expect(TACTICS).toHaveLength(77);
    expect(new Set(TACTICS.map((tactic) => tactic.id)).size).toBe(77);
    for (const map of ['mirage', 'inferno', 'dust2', 'nuke', 'cache', 'ancient', 'anubis', 'overpass', 'train', 'vertigo', 'cobblestone'] as const) {
      expect(tacticsOf(map, 'tr')).toHaveLength(4);
      expect(tacticsOf(map, 'ct')).toHaveLength(3);
    }
  });

  it('todo texto existe nas 3 línguas, sem travessão, e cada função tem a sua parte', () => {
    for (const tactic of TACTICS) {
      const texts: Localized[] = [tactic.name, ...tactic.steps, ...ROLES.map((role) => tactic.parts[role])];
      expect(tactic.steps.length, tactic.id).toBeGreaterThanOrEqual(3);
      expect(tactic.steps.length, tactic.id).toBeLessThanOrEqual(4);
      for (const text of texts) for (const language of LANGUAGES) {
        expect(text[language], `${tactic.id} ${JSON.stringify(text)}`).toBeTruthy();
        expect(text[language]).not.toMatch(/[—–|]/);
      }
    }
    for (const places of Object.values(TACTIC_PLACES)) for (const place of Object.values(places)) for (const language of LANGUAGES) expect(place.name[language]).toBeTruthy();
  });

  it('o desenho só usa posição que existe no mapa, e nunca passa de 5 jogadores', () => {
    for (const tactic of TACTICS) {
      const places = TACTIC_PLACES[tactic.map]!;
      for (const key of [...tactic.routes.flatMap((route) => route.path), ...tactic.nades.map((nade) => nade.at)]) expect(places[key], `${tactic.id}: ${key}`).toBeDefined();
      for (const nade of tactic.nades) expect(nade.kind).toBeDefined();
      expect(tactic.routes.reduce((sum, route) => sum + route.players, 0), tactic.id).toBe(5);
    }
  });

  it('cada língua usa o nome dela para a posição', () => {
    for (const tactic of TACTICS) {
      const lines = [...tactic.steps, ...Object.values(tactic.parts)];
      const places = Object.entries(TACTIC_PLACES[tactic.map]!).filter(([key]) => !['T', 'CT', 'A', 'B'].includes(key)).map(([, place]) => place.name);
      for (const place of places) for (const line of lines) {
        const has = (language: (typeof LANGUAGES)[number], name: string) => new RegExp(`(^|[^\\p{L}])${name}($|[^\\p{L}])`, 'iu').test(line[language]);
        const shared = (name: string, language: (typeof LANGUAGES)[number]) => places.some((other) => other[language].toLowerCase().includes(name.toLowerCase()));
        if (!shared(place.en, 'pt-BR')) expect(has('pt-BR', place.en), `${tactic.id}: ${line['pt-BR']}`).toBe(false);
        if (!shared(place['pt-BR'], 'en')) expect(has('en', place['pt-BR']), `${tactic.id}: ${line.en}`).toBe(false);
        if (!shared(place['pt-BR'], 'es')) expect(has('es', place['pt-BR']), `${tactic.id}: ${line.es}`).toBe(false);
      }
    }
  });
});

describe('o caderno no save', () => {
  it('nasce da seed, igual toda vez, e só entra no save quando a temporada está aberta', () => {
    const state = at('book-1');
    expect(playbookOf(state)).toEqual(playbookOf(at('book-1')));
    const synced = syncPlaybook(state);
    expect(synced.playbook).toEqual(playbookOf(state));
    expect(syncPlaybook(synced)).toBe(synced);
    expect(JSON.parse(JSON.stringify(synced.playbook))).toEqual(synced.playbook);
    expect(syncPlaybook({ ...state, calendar: null }).playbook).toBeUndefined();
  });

  it('save antigo abre: sem o campo tudo funciona, e mapa já treinado começa com táticas treinadas', () => {
    const played = play(at('book-old'));
    const [first, second] = careerPool(played).maps.filter((map) => tacticsOf(map).length);
    const saved = JSON.parse(JSON.stringify({ ...played, mapTraining: { [first]: 24 } })) as PlayerCareerState;
    expect('playbook' in saved).toBe(false);
    const state = syncPlaybook(ensureSquad(saved));
    const trained = (map: typeof first) => tacticsOf(map).filter((tactic) => levelOfPoints(points(state, tactic.id)) !== 'nova').length;
    expect(trained(first)).toBeGreaterThanOrEqual(4);
    expect(trained(first)).toBeGreaterThan(trained(second));
    expect(tacticCall(saved, first, 'tr')).not.toBeNull();
    expect(() => drawAgenda(state)).not.toThrow();
    expect(state.mapTraining).toEqual({ [first]: 24 });
    expect(play(state).playbook).toEqual(state.playbook);
  });
});

describe('treinar, estudar e trocar', () => {
  it('nova, treinada com 2 treinos, decorada com 5 treinos ou 10 usos', () => {
    let state = setPoints(ready('train-1'), EXEC_B, 0);
    state = trainTactic(state, EXEC_B);
    expect(levelOfPoints(points(state, EXEC_B))).toBe('nova');
    expect(progressLine(points(state, EXEC_B))).toBe('nova, falta 1 treino para treinada');
    state = trainTactic(state, EXEC_B);
    expect(levelOfPoints(points(state, EXEC_B))).toBe('treinada');
    for (let index = 0; index < 3; index += 1) state = trainTactic(state, EXEC_B);
    expect(levelOfPoints(points(state, EXEC_B))).toBe('decorada');
    let used = setPoints(state, EXEC_B, 0);
    for (let index = 0; index < 10; index += 1) used = registerTacticUse(used, EXEC_B, index % 2 === 0, `serie:${index}`);
    expect(used.playbook!.tactics[EXEC_B]).toMatchObject({ p: 5, uses: 10, wins: 5 });
  });

  it('o treino de mapa também treina a jogada que o IGL escolheu; de outro mapa, não', () => {
    const state = setPoints(ready('train-2', 'igl'), EXEC_B, 1);
    const result = trainMap(state, 'inferno', EXEC_B);
    expect(points(result.state, EXEC_B)).toBe(2);
    expect(result.state.mapTraining?.inferno).toBe(8);
    expect(result.line).toContain('Exec B: treinada');
    expect(trainMap(state, 'nuke', EXEC_B).state.playbook).toBe(state.playbook);
    expect(trainMap(result.state, 'inferno', EXEC_B).state).toBe(result.state);
  });

  it('quem não é IGL treina a jogada que o IGL passou, aprende a parte dele junto e não estuda por conta', () => {
    const state = ready('train-3');
    const passed = assignedTactic(state, 'inferno')!;
    expect(passed.map).toBe('inferno');
    expect(assignedTactic(state, 'inferno')).toBe(passed);
    const other = tacticsOf('inferno').find((tactic) => tactic.id !== passed.id)!;
    const result = trainMap(state, 'inferno', other.id).state;
    expect(points(result, passed.id)).toBe(points(state, passed.id) + 1);
    expect(points(result, other.id)).toBe(points(state, other.id));
    expect(partPoints(result.playbook!, 'support', passed.id)).toBe(1);
    expect(studyTactic(state, EXEC_B)).toBe(state);
  });

  it('o IGL passa a que está mais perto de decorar e pula a já decorada e a manjada', () => {
    let state = ready('train-4');
    const [first, second, third] = tacticsOf('inferno');
    for (const tactic of tacticsOf('inferno')) state = setPoints(state, tactic.id, 0);
    state = setPoints(setPoints(setPoints(state, first.id, 5), second.id, 4), third.id, 3);
    expect(assignedTactic(state, 'inferno')!.id).toBe(second.id);
    expect(assignedTactic(markBurned(state, second.id), 'inferno')!.id).toBe(third.id);
  });

  it('o IGL estuda uma vez por semana: rende o dobro na parte dele e sobe a jogada do time', () => {
    const studied = studyTactic(setPoints(ready('study-1', 'igl'), EXEC_B, 0), EXEC_B);
    expect(partPoints(studied.playbook!, 'igl', EXEC_B)).toBe(2);
    expect(points(studied, EXEC_B)).toBe(2);
    expect(studyTactic(studied, EXEC_B)).toBe(studied);
    expect(partPoints(studyTactic(play(studied), EXEC_B).playbook!, 'igl', EXEC_B)).toBe(4);
  });

  it('IGL troca direto; nas outras funções a confiança do coach decide, e a recusa gasta a semana', () => {
    const trust = (state: PlayerCareerState, coachTrust: number) => ({ ...state, life: { ...lifeOf(state), coachTrust } });
    const igl = swapTactic(trust(setPoints(ready('swap-1', 'igl'), EXEC_B, 5), 10), EXEC_B);
    expect(igl.result).toBe('trocada');
    expect(igl.state.playbook!.tactics[EXEC_B]).toEqual({ p: 0, v: 1 });
    const base = setPoints(ready('swap-1'), EXEC_B, 5);
    expect(swapTactic(trust(base, 60), EXEC_B).result).toBe('trocada');
    const refused = swapTactic(trust(base, 59), EXEC_B);
    expect(refused.result).toBe('recusada');
    expect(points(refused.state, EXEC_B)).toBe(5);
    expect(swapTactic(refused.state, EXEC_B)).toEqual({ state: refused.state, result: 'fechada' });
  });

  it('mapa inteiro: tira a marca das 7, cada uma desce um nível, o treino do mapa cai e os outros mapas ficam iguais', () => {
    let state: PlayerCareerState = { ...ready('swap-mapa', 'igl'), mapTraining: { inferno: 30, mirage: 24 } };
    const [first, second, third] = tacticsOf('inferno');
    const other = tacticsOf('mirage')[0];
    for (const [tactic, p] of [[first, 5], [second, 3], [third, 0], [other, 5]] as const) state = markBurned(setPoints(state, tactic.id, p), tactic.id);
    const mine = { ...state, playbook: { ...state.playbook!, part: { [`igl:${first.id}`]: 4 } } };
    const { state: next, result } = swapMap(mine, 'inferno');
    expect(result).toBe('trocada');
    expect(tacticsOf('inferno').some((tactic) => isBurned(next, tactic.id))).toBe(false);
    expect([first, second, third].map((tactic) => next.playbook!.tactics[tactic.id])).toEqual([{ p: 2, v: 1 }, { p: 0, v: 1 }, { p: 0, v: 1 }]);
    expect(next.mapTraining).toEqual({ inferno: 30 - MAP_SWAP_DROP, mirage: 24 });
    expect(next.playbook!.tactics[other.id]).toEqual(mine.playbook.tactics[other.id]);
    expect(partPoints(next.playbook!, 'igl', first.id)).toBe(4);
    // Uma troca por semana, de jogada ou de mapa; na seguinte abre de novo, e o treino do mapa nunca fica negativo.
    expect(swapMap(next, 'mirage')).toEqual({ state: next, result: 'fechada' });
    expect(swapTactic(next, EXEC_B).result).toBe('fechada');
    expect(swapMap(play(next), 'inferno').state.mapTraining!.inferno).toBe(0);
  });

  it('mapa inteiro: o coach que não confia recusa, e o mapa fica como estava', () => {
    const base = setPoints(ready('swap-mapa-2'), EXEC_B, 5);
    const low = { ...base, mapTraining: { inferno: 16 }, life: { ...lifeOf(base), coachTrust: 59 } } as PlayerCareerState;
    const refused = swapMap(low, 'inferno');
    expect(refused.result).toBe('recusada');
    expect(points(refused.state, EXEC_B)).toBe(5);
    expect(refused.state.mapTraining).toEqual({ inferno: 16 });
    expect(swapMap(refused.state, 'inferno').result).toBe('fechada');
  });
});

describe('manjada', () => {
  it('3 usos no mesmo mapa jogado marcam; mapas diferentes não; descansa em 2 campeonatos', () => {
    let state = ready('burn-1');
    for (const match of ['a', 'b', 'c', 'c']) state = registerTacticUse(state, EXEC_B, true, match);
    expect(isBurned(state, EXEC_B)).toBe(false);
    state = registerTacticUse(state, EXEC_B, false, 'c');
    expect(isBurned(state, EXEC_B)).toBe(true);
    expect(isBurned(play(state), EXEC_B)).toBe(true);
    expect(isBurned(play(play(state)), EXEC_B)).toBe(false);
  });

  it('quem não é IGL não cuida disso: o IGL e o coach refazem por semana as decoradas do mapa mais marcado', () => {
    const marked = (role: PlayerRole): PlayerCareerState => {
      let state: PlayerCareerState = { ...ready('burn-time', role), mapTraining: { inferno: 24 } };
      const [a, b, c] = tacticsOf('inferno');
      for (const [id, p] of [[a.id, 5], [b.id, 5], [c.id, 3], [tacticsOf('mirage')[0].id, 5]] as const) state = markBurned(setPoints(state, id, p), id);
      return state;
    };
    const [a, b, c] = tacticsOf('inferno').map((tactic) => tactic.id);
    const other = tacticsOf('mirage')[0].id;
    for (const role of ['entry', 'awper'] as const) {
      const next = syncPlaybook(marked(role));
      expect(reworkedNow(next).map((tactic) => tactic.id)).toEqual([a, b]);
      expect([a, b, c, other].map((id) => isBurned(next, id))).toEqual([false, false, true, true]);
      expect([a, b, c, other].map((id) => points(next, id))).toEqual([2, 2, 3, 5]);
      expect(next.mapTraining).toEqual({ inferno: 24 });
      // Um mapa por semana, e a sugestão da semana continua livre. Na semana seguinte vai o próximo mapa.
      expect(syncPlaybook(next)).toBe(next);
      expect(canSwapTactic(next)).toBe(true);
      expect(reworkedNow(syncPlaybook(play(next))).map((tactic) => tactic.id)).toEqual([other]);
    }
    const igl = marked('igl');
    expect(syncPlaybook(igl)).toBe(igl);
  });

  it('o ensaio da semana é de quem não é IGL: a sua parte sobe 2, vale só no campeonato da semana, e o time fica igual', () => {
    for (const role of ROLES.filter((one) => one !== 'igl')) {
      const state = ready('ensaio', role);
      expect(callProfileOf(state, null).drilled).toBe(false);
      const next = drillPart(state, EXEC_B);
      expect(partPoints(next.playbook!, role, EXEC_B)).toBe(2);
      expect(points(next, EXEC_B)).toBe(points(state, EXEC_B));
      expect(next.week).toEqual(state.week);
      expect(callProfileOf(next, null).drilled).toBe(true);
      expect(drillPart(next, EXEC_B)).toBe(next);
      const after = play(next);
      expect(callProfileOf(after, null).drilled).toBe(false);
      expect(canDrillPart(after)).toBe(true);
      // Trocou de função na mesma semana: o ensaio era da outra, e a vez da semana já foi.
      expect(callProfileOf({ ...next, role: 'igl' }, null).drilled).toBe(false);
    }
    const igl = ready('ensaio', 'igl');
    expect(drillPart(igl, EXEC_B)).toBe(igl);
  });

  it('as cartas da semana: mudar o playbook refaz a manjada, as demos tiram a marca e abrem as preferidas dos rivais', () => {
    const state = markBurned(setPoints(ready('burn-2'), EXEC_B, 4), EXEC_B);
    const changed = changePlaybook(state);
    expect(changed.changed).toHaveLength(2);
    expect(changed.changed[0].id).toBe(EXEC_B);
    expect(changed.state.playbook!.tactics[EXEC_B]).toEqual({ p: 0, v: 1 });
    const demos = studyDemos(state);
    expect(demos.freed?.id).toBe(EXEC_B);
    expect(isBurned(demos.state, EXEC_B)).toBe(false);
    expect(points(demos.state, EXEC_B)).toBe(4);
    expect(sawDemos(demos.state)).toBe(true);
    expect(sawDemos(play(demos.state))).toBe(false);
    expect(rivalFavorite(state, 'vitality-2026', 'nuke', 'ct')?.side).toBe('ct');
  });

  it('a carta de verdade mexe no caderno e conta no recado', () => {
    // Fase dominante em time de elite: os rivais estudam vocês e as cartas aparecem.
    // Ano normal: na semana curta do ano cheio, mudar o playbook (2 blocos) não cabe.
    let state: PlayerCareerState = { ...ready('burn-3'), vrsFrom: 99 };
    for (let index = 0; index < 5; index += 1) state = recordEventResult(state, state.calendar!.find((entry) => entry.status === 'UPCOMING')!.index, { name: 'x', placement: 'Campeão', rating: 1.2, seriesWins: 3, seriesLosses: 0 });
    state = markBurned(syncPlaybook(state), EXEC_B);
    const result = applyAgenda(state, 'mudar-playbook');
    expect(result.state).not.toBe(state);
    expect(result.line).toContain('Jogadas refeitas: Exec B (Inferno)');
    expect(result.state.playbook!.tactics[EXEC_B].p).toBe(0);
    expect(applyAgenda(state, 'demos-rivais').state.playbook!.demos).toBe(trainingWindowOf(state));
  });
});

describe('coach, parceiro e time novos', () => {
  it('coach novo refaz 2 ou 3 das 7 de cada mapa e o resto desce um nível; a sua parte fica', () => {
    let state = ready('coach-1');
    const maps = careerPool(state).maps.filter((map) => tacticsOf(map).length);
    for (const map of maps) for (const tactic of tacticsOf(map)) state = setPoints(state, tactic.id, 5);
    state = trainTactic(state, EXEC_B);
    const next = applyNewCoach(state, 'coach:novo', 'Fulano');
    for (const map of maps) {
      const redone = tacticsOf(map).filter((tactic) => next.playbook!.tactics[tactic.id].v === 1);
      expect([2, 3]).toContain(redone.length);
      for (const tactic of tacticsOf(map)) expect(points(next, tactic.id)).toBe(redone.includes(tactic) ? 0 : 2);
    }
    expect(partPoints(next.playbook!, 'support', EXEC_B)).toBe(1);
    expect(next.playbook!.news).toMatchObject({ kind: 'coach', name: 'Fulano' });
  });

  it('o sync percebe o coach que mudou', () => {
    const state = ready('coach-2');
    const other = { ...state, playbook: { ...state.playbook!, coach: 'coach:antigo' } };
    const next = syncPlaybook(other);
    expect(next.playbook!.coach).toBe(state.playbook!.coach);
    expect(next.playbook!.news?.kind).toBe('coach');
    expect(syncPlaybook(next)).toBe(next);
  });

  it('parceiro novo tira um ponto de domínio do time, e o sync percebe', () => {
    const state = setPoints(ready('mate-1'), EXEC_B, 5);
    const mates = state.playbook!.mates;
    const next = applyNewMates(state, ['caranova', ...mates.slice(1)]);
    expect(points(next, EXEC_B)).toBe(4);
    const back = syncPlaybook(next);
    expect(back.playbook!.mates).toEqual(mates);
    expect(points(back, EXEC_B)).toBe(3);
  });

  it('você trocou de time: caderno novo, e o que era decorado vira leitura contra o antigo', () => {
    const state = setPoints(ready('move-1'), EXEC_B, 5);
    const other = sceneOrgs.filter((org) => org.level === 1)[1];
    const next = syncPlaybook({ ...state, orgId: other.id });
    expect(next.playbook!.orgId).toBe(other.id);
    expect(next.playbook!.part).toEqual({});
    expect(points(next, EXEC_B)).toBeLessThan(5);
    expect(knownFrom(next, state.orgId).map((tactic) => tactic.id)).toEqual([EXEC_B]);
  });

  it('mapa fora da rotação guarda o placar e volta como nova', () => {
    let state = ready('rotation-1');
    const out = TACTICS.find((tactic) => !careerPool(state).maps.includes(tactic.map))!;
    state = { ...state, playbook: { ...state.playbook!, tactics: { ...state.playbook!.tactics, [out.id]: { p: 5, uses: 4, wins: 3 } } } };
    expect(syncPlaybook(state).playbook!.tactics[out.id]).toEqual({ p: 0, uses: 4, wins: 3 });
  });
});

describe('a call para o round', () => {
  it('diz a tática e a parte da função, igual para o mesmo round, e varia entre rounds', () => {
    const state = ready('call-1');
    const call = tacticCall(state, 'inferno', 'tr', 'support', { salt: 'm1:r5' })!;
    expect(call.tactic.map).toBe('inferno');
    expect(call.tactic.side).toBe('tr');
    expect(call.part).toBe(call.tactic.parts.support);
    expect(tacticCall(state, 'inferno', 'tr', 'support', { salt: 'm1:r5' })).toEqual(call);
    expect(new Set(Array.from({ length: 40 }, (_, round) => tacticCall(state, 'inferno', 'tr', 'support', { salt: `r${round}` })!.tactic.id)).size).toBe(4);
    expect(tacticCall(state, 'inferno', 'tr', 'igl', { tacticId: EXEC_B })!.tactic.id).toBe(EXEC_B);
  });

  it('sem round, é a de mais domínio, e a manjada perde a vez; mapa sem táticas dá null', () => {
    const state = setPoints({ ...ready('call-2'), playbook: { ...ready('call-2').playbook!, tactics: {} } }, EXEC_B, 5);
    expect(tacticCall(state, 'inferno', 'tr')!.tactic.id).toBe(EXEC_B);
    expect(tacticCall(markBurned(state, EXEC_B), 'inferno', 'tr')!.tactic.id).not.toBe(EXEC_B);
    expect(tacticCall(state, 'mapa-novo' as MapId, 'tr')).toBeNull();
  });
});
