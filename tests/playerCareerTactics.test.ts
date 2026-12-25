// tests/playerCareerTactics.test.ts
// A tática dentro do round: a call aparece, a sua parte está entre as opções, estudar vale, sair sem motivo custa, e o IGL
// escolhe a jogada e faz o veto.
import { describe, expect, it } from 'vitest';
import { chooseStartingOrg, createPlayerCareer, startSeason, type PlayerCareerState, type PlayerRole } from '../src/lib/game/playerCareer/engine';
import { playSceneVeto, sceneVetoOf, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import type { DeskMoment } from '../src/lib/game/playerCareer/midround/desk';
import { judgeCall, plainProfile } from '../src/lib/game/playerCareer/midround/odds';
import { tacticChoice, type TacticBook } from '../src/lib/game/playerCareer/midround/tactics';
import { VETO_TRUST, afterTacticChoice, canVetoMaps, playbookOf, registerTacticUse, tacticBookOf, tacticById } from '../src/lib/game/playerCareer/playbook';
import { TACTICS } from '../src/lib/game/playerCareer/playbookData';
import { autoDecide, pendingDecision, playNextRound } from '../src/lib/game/rounds';
import type { Language, MapId } from '../src/lib/game/types';
import { dice, table } from './helpers/careerMap';

function career(role: PlayerRole, points = 0): PlayerCareerState {
  const start = createPlayerCareer({ nick: 'tester', country: 'Brazil', role, seed: `taticas-${role}` });
  const state = startSeason(chooseStartingOrg(start, start.pendingDraw!.find((option) => option.kind === 'real')!.orgId));
  const all = Object.fromEntries(TACTICS.map((tactic) => [tactic.id, { p: points }]));
  return { ...state, playbook: { ...playbookOf(state), tactics: all, part: Object.fromEntries(TACTICS.map((tactic) => [`${role}:${tactic.id}`, points])) } };
}

/** Joga mapas com o caderno do time e devolve todas as paradas. */
function play(role: PlayerRole, maps: number, points = 0, language: Language = 'pt-BR', from = 0, map?: MapId) {
  const moments: DeskMoment[] = [];
  let now = career(role, points);
  const perMap: Array<{ stops: number; uses: number }> = [];
  for (let index = from; index < from + maps; index += 1) {
    const { state, desk } = table(`tatica-${index}`, role);
    if (map) state.mapId = map;
    const used: string[] = [];
    let uses = 0;
    const real = tacticBookOf(() => now, (next) => { now = next; });
    const book: TacticBook = { ...real, used: (...args) => { uses += 1; real.used(...args); } };
    let stops = 0;
    while (!state.finished) {
      if (pendingDecision(state)) { autoDecide(state); continue; }
      const moment = desk.advance(state, { context: { role, me: plainProfile(80, 80, 60, role === 'igl'), usedSituationIds: used, language, tactics: book }, comeback: 0, autoPause: role !== 'igl' });
      if (!moment) { playNextRound(state); continue; }
      moments.push(moment);
      used.push(moment.situation.id);
      if (!moment.free) stops += 1;
      desk.play(state, dice(moment), () => { playNextRound(state); });
    }
    perMap.push({ stops, uses });
  }
  return { moments, perMap, state: now };
}
const kindOf = (moment: DeskMoment) => moment.situation.id.split(':')[1];
const movesOf = (moment: DeskMoment) => moment.situation.id.split(':')[3].split('+');

describe('a call do time no round', () => {
  it.each(['rifler', 'awper', 'support', 'igl'] as PlayerRole[])('%s: aparece de verdade, com a sua parte e a granada na mão', (role) => {
    const { moments, perMap } = play(role, 60);
    const calls = moments.filter((moment) => kindOf(moment) === 'tatica');
    expect(calls.length).toBeGreaterThan(8);
    for (const { situation, facts, options } of calls) {
      const at = movesOf({ situation } as DeskMoment).findIndex((move) => move.startsWith('parte@'));
      const tactic = tacticById(movesOf({ situation } as DeskMoment)[at].split('@')[1])!;
      expect(tactic.side).toBe(facts.side === 't' ? 'tr' : 'ct');
      expect(tactic.map).toBe(facts.scene!.map);
      expect(situation.alternatives[at].text).toBe(tactic.parts[role]['pt-BR']);
      expect(options).toHaveLength(3);
      expect(new Set(situation.alternatives.map((option) => option.text)).size).toBe(3);
      expect([facts.alive, facts.planted]).toEqual([true, false]);
      for (const { text } of situation.alternatives) {
        if (/smok/i.test(text)) expect(facts.scene!.mine).toContain('S');
        if (/bang/i.test(text)) expect(facts.scene!.mine).toContain('F');
        if (/molo/i.test(text)) expect(facts.scene!.mine).toContain('M');
      }
      if (situation.text.includes('entry caiu')) expect(facts.entryDown).toBe(true);
      if (/já são/.test(situation.text)) expect(facts.us).toBeLessThan(facts.them);
    }
    // A tática ocupa uma das escolhas do mapa, não vira uma a mais (a prorrogação tem as dela).
    expect(perMap.reduce((sum, map) => sum + map.stops, 0) / perMap.length).toBeLessThan(3.8);
    expect(perMap.some((map) => map.uses > 3)).toBe(true);
  });

  it('Overpass: as 7 jogadas entram no round, com os lugares do mapa', () => {
    const calls = (['rifler', 'support', 'lurker'] as PlayerRole[]).flatMap((role) => play(role, 45, 0, 'pt-BR', 0, 'overpass').moments).filter((moment) => kindOf(moment) === 'tatica');
    const ids = calls.map((moment) => movesOf(moment).find((move) => move.startsWith('parte@'))!.split('@')[1]);
    expect(new Set(ids)).toEqual(new Set(TACTICS.filter((tactic) => tactic.map === 'overpass').map((tactic) => tactic.id)));
    for (const { facts } of calls) expect(facts.scene!.map).toBe('overpass');
  });

  it('sem travessão nem espaço vazio nas 3 línguas', () => {
    for (const language of ['pt-BR', 'en', 'es'] as Language[]) for (const role of ['igl', 'lurker'] as PlayerRole[]) {
      const texts = play(role, 25, 2, language).moments.filter((moment) => ['tatica', 'jogada', 'intervalo'].includes(kindOf(moment)))
        .flatMap(({ situation }) => [situation.text, ...situation.alternatives.flatMap((option) => [option.text, option.note ?? 'ok', ...(option.factors ?? []).map((factor) => factor.text)])]);
      expect(texts.length).toBeGreaterThan(20);
      for (const text of texts) expect(text).not.toMatch(/[{}—“”]|undefined|null/);
    }
  });

  it('mesma seed e mesmo caderno, mesmas paradas', () => {
    expect(play('entry', 8).moments.map((moment) => moment.situation)).toEqual(play('entry', 8).moments.map((moment) => moment.situation));
  });
});

/** Quanto cada caminho muda a chance do round, em média. */
function worth(moments: DeskMoment[], role: PlayerRole, group: (move: string) => string | null) {
  const sum: Record<string, number[]> = {};
  for (const moment of moments.filter((entry) => kindOf(entry) === 'tatica')) movesOf(moment).forEach((move, choice) => {
    const key = group(move);
    if (!key) return;
    for (let roll = 0; roll < 12; roll += 1) {
      const { before, after } = judgeCall({ options: moment.options, choice: choice as 0 | 1 | 2, me: { ...plainProfile(80, 80, 60, role === 'igl'), role }, facts: moment.facts, rival: 0, seed: `${moment.seed}:${roll}`, money: false, givesUp: false, timed: true });
      (sum[key] ??= []).push(after - before);
    }
  });
  return Object.fromEntries(Object.entries(sum).map(([key, list]) => [key, list.reduce((total, value) => total + value, 0) / list.length]));
}

describe('estudar e seguir', () => {
  const group = (move: string) => (move.startsWith('parte@') ? 'seguir' : move.startsWith('outra@') ? 'trocar' : move === 'cancela' ? null : 'sair');
  it('jogada decorada rende mais que nova; a parte errada e sair à toa custam', () => {
    // O bônus de decorar é pequeno (perto de meio ponto na média): com 90 mapas ele se confundia com o sorteio.
    const fresh = worth(play('support', 270).moments, 'support', group);
    const known = worth(play('support', 270, 5).moments, 'support', group);
    expect(known.seguir).toBeGreaterThan(fresh.seguir + 0.002);
    for (const value of [fresh, known]) {
      expect(value.seguir).toBeGreaterThan(value.sair);
      expect(value.trocar).toBeLessThan(0);
    }
  }, 60_000);
});

describe('o IGL', () => {
  it('escolhe entre três jogadas, e ela fica registrada no caderno', () => {
    const { moments, state } = play('igl', 40, 2);
    const calls = moments.filter((moment) => kindOf(moment) === 'jogada');
    expect(calls.length).toBeGreaterThan(8);
    for (const { situation, cut } of calls) {
      expect(cut).toBeNull();
      expect(new Set(situation.alternatives.map((option) => option.tactic!.id)).size).toBe(3);
      // Estudou a jogada: vê o que ela já fez.
      expect(situation.alternatives.every((option) => option.note)).toBe(true);
    }
    expect(Object.values(state.playbook!.tactics).some((record) => (record.uses ?? 0) > 0)).toBe(true);
    expect(play('igl', 6, 0).moments.filter((moment) => kindOf(moment) === 'jogada').every(({ situation }) => situation.alternatives.every((option) => !option.note || /usaram [1-9]|ainda/.test(option.note)))).toBe(true);
  });

  it('conversa no intervalo só atrás no placar, no começo do segundo half', () => {
    const talks = play('igl', 80, 2).moments.filter((moment) => kindOf(moment) === 'intervalo');
    expect(talks.length).toBeGreaterThan(3);
    for (const { facts, roundNumber } of talks) {
      expect(roundNumber).toBe(13);
      expect(facts.score.them - facts.score.us).toBeGreaterThanOrEqual(3);
    }
    expect(play('rifler', 30).moments.some((moment) => ['intervalo', 'jogada'].includes(kindOf(moment)))).toBe(false);
  });

  it('só veta com confiança alta do coach; nos outros casos o veto é do coach', () => {
    const trust = (role: PlayerRole, coachTrust: number) => { const state = career(role); return { ...state, life: { ...lifeOf(state), coachTrust } }; };
    expect(canVetoMaps(trust('igl', VETO_TRUST))).toBe(true);
    expect(canVetoMaps(trust('igl', VETO_TRUST - 1))).toBe(false);
    // Carreira nova começa com 50: o coach veta.
    expect(canVetoMaps(career('igl'))).toBe(false);
    for (const role of ['entry', 'support', 'rifler', 'awper', 'lurker'] as PlayerRole[]) expect(canVetoMaps(trust(role, 100))).toBe(false);
    expect(canVetoMaps({ ...trust('igl', 100), orgId: 'lan-house' })).toBe(false);
  });

  it('faz o veto da série, e o campeonato segue', () => {
    const state = career('igl');
    const ctx = { role: 'igl' as const, seed: state.seed, usedSituationIds: [], veto: true };
    let { campaign } = startSceneEvent(state, 0);
    let turns = 0;
    for (let guard = 0; guard < 400 && turns < 1; guard += 1) {
      const step = stepSceneEvent(campaign, ctx);
      campaign = step.campaign;
      if (!step.veto) continue;
      while (sceneVetoOf(campaign)) {
        const veto = sceneVetoOf(campaign)!;
        const mapId = veto.available.at(-1)!;
        campaign = playSceneVeto(campaign, veto, mapId);
        turns += 1;
        expect(sceneVetoOf(campaign)?.available ?? []).not.toContain(mapId);
      }
    }
    expect(turns).toBeGreaterThan(0);
    expect(stepSceneEvent(campaign, ctx).veto).toBeUndefined();
    // Sem pedir o veto, tudo corre como antes.
    expect(stepSceneEvent(startSceneEvent(state, 0).campaign, { ...ctx, veto: false }).veto).toBeUndefined();
  });
});

describe('depois da escolha', () => {
  const id = 'g:tatica:mirage.L:parte@mirage-tr-b-rapido+sozinho+cancela:0';
  it('sair da call mexe com o coach, e repetir cansa o time', () => {
    const state = career('rifler');
    expect([tacticChoice(id, 0), tacticChoice(id, 1), tacticChoice(id, 2), tacticChoice('all-1', 0)]).toEqual(['seguiu', 'saiu', null, null]);
    expect(afterTacticChoice(state, id, 0, false)).toEqual({ state, line: null });
    const trust = lifeOf(state).coachTrust;
    const lost = afterTacticChoice(state, id, 1, false);
    expect(lost.line).toBeTruthy();
    expect(lifeOf(lost.state).coachTrust).toBeLessThanOrEqual(trust);
    const habits = ['x|mirage|sozinho', 'x|mirage|atras', 'x|mirage|crava'];
    expect(afterTacticChoice({ ...state, calls: { habits } }, id, 1, false).line).toContain('o time sentiu');
  });

  it('o mesmo round jogado de novo não conta dobrado', () => {
    const once = registerTacticUse(career('rifler'), 'mirage-tr-b-rapido', true, 'm', 4);
    expect(registerTacticUse(once, 'mirage-tr-b-rapido', true, 'm', 4)).toBe(once);
    expect(registerTacticUse(once, 'mirage-tr-b-rapido', false, 'm', 7).playbook!.tactics['mirage-tr-b-rapido']).toMatchObject({ uses: 2, wins: 1 });
  });
});
