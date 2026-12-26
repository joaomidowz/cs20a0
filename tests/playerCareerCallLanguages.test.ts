// tests/playerCareerCallLanguages.test.ts
// As escolhas de round em inglês e espanhol: toda frase tem tradução, e só o texto muda.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DECISIVE_LINES } from '../src/lib/game/playerCareer/talks';
import { CALL_MODES } from '../src/lib/game/playerCareer/callMemory';
import { DECISION_MATRIX, SHARED_SITUATIONS } from '../src/lib/game/playerCareer/decisions';
import type { PlayerRole } from '../src/lib/game/playerCareer/engine';
import { FIXED, loadCallTexts, say, saySituation } from '../src/lib/game/playerCareer/midround/lang';
import { PLAY_LABEL } from '../src/lib/game/playerCareer/midround/odds';
import { forRole } from '../src/lib/game/playerCareer/midround/plays';
import { withRealHp } from '../src/lib/game/playerCareer/midround/sceneRules';
import { CHOICE_LABEL, verdictLine } from '../src/lib/game/playerCareer/midround/story';
import { LATE_LINE } from '../src/lib/game/playerCareer/midround/timing';
import en from '../src/lib/game/playerCareer/midround/situations.en.json';
import es from '../src/lib/game/playerCareer/midround/situations.es.json';

const BOOKS: Record<string, Record<string, string>> = { en, es };
const roles = Object.keys(DECISION_MATRIX) as PlayerRole[];
const all = [...roles.flatMap((role) => DECISION_MATRIX[role].map((situation) => forRole(situation, role))), ...roles.flatMap((role) => SHARED_SITUATIONS.map((situation) => forRole(situation, role)))];

describe('escolhas de round nas três línguas', () => {
  beforeAll(async () => { await Promise.all([loadCallTexts('en'), loadCallTexts('es')]); });

  it('toda situação e toda opção têm inglês e espanhol', () => {
    const texts = [...new Set([...Object.values(DECISION_MATRIX).flat(), ...SHARED_SITUATIONS, ...all].flatMap((situation) => [situation.text, ...situation.alternatives.map((option) => option.text)]).concat(DECISIVE_LINES.map((line) => line.text)))];
    for (const book of Object.values(BOOKS)) expect(texts.filter((text) => !book[text]?.trim())).toEqual([]);
  });

  it('as opções de uma situação continuam diferentes entre si, com os mesmos números', () => {
    for (const language of ['en', 'es'] as const) for (const situation of all) {
      const told = saySituation(situation, language);
      expect(new Set(told.alternatives.map((option) => option.text)).size, `${language} ${situation.id}`).toBe(told.alternatives.length);
      expect({ ...told, text: '', alternatives: told.alternatives.map((option) => ({ ...option, text: '' })) }).toEqual({ ...situation, text: '', alternatives: situation.alternatives.map((option) => ({ ...option, text: '' })) });
      for (const number of situation.text.match(/\d+/g) ?? []) expect(told.text).toContain(number);
    }
    expect(saySituation(all[0], 'pt-BR')).toBe(all[0]);
  });

  it('a vida da cena entra também no texto traduzido', () => {
    const entry = all.find((situation) => /15 HP/.test(situation.text))!;
    for (const language of ['en', 'es'] as const) expect(withRealHp(saySituation(entry, language).text, { hp: 37 } as never)).toContain('37 HP');
  });

  it('motivos, rótulos e pausa: nada fica só em português', () => {
    const source = ['odds', 'desk'].map((file) => readFileSync(`src/lib/game/playerCareer/midround/${file}.ts`, 'utf8')).join('\n');
    const reasons = [...source.matchAll(/(?:good|bad): (?:[^'\n{}]*\? )?'([^']+)'/g), ...source.matchAll(/\? '([^']{12,})' : '([^']{12,})'/g), ...source.matchAll(/\{ text: '([^']+)', good/g)].flatMap((match) => match.slice(1)).filter(Boolean);
    expect(reasons.length).toBeGreaterThan(60);
    expect([...new Set([...reasons, ...Object.values(PLAY_LABEL), ...Object.values(CHOICE_LABEL), ...Object.values(LATE_LINE), ...CALL_MODES.map((mode) => mode.label)])].filter((text) => !FIXED[text])).toEqual([]);
  });

  it('o resultado sai inteiro na língua de quem joga', () => {
    const view = (good: string, bad?: string) => ({ type: 'duel' as const, fit: 0, reasons: [{ text: say(good, 'en'), good: true }, ...(bad ? [{ text: say(bad, 'en'), good: false }] : [])] });
    expect(verdictLine('bad', view('Você está em boa fase', 'Você está cansado'), { text: 'AWP hold', view: view('O tempo joga por vocês') }, 'off', 'en'))
      .toBe('You are tired. The best one was AWP hold: time is on your side. And you peeked too late.');
  });

  it('nenhum texto usa travessão', () => {
    expect([...Object.values(en), ...Object.values(es), ...Object.values(FIXED).flat()].filter((text) => text.includes('—'))).toEqual([]);
  });
});
