// tests/careerHelp.test.ts
// As dicas da Carreira (src/lib/components/career/careerHelp.ts): cada número que o coach diz tem de ser o que o motor
// aplica, e a dica mais urgente vem primeiro.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GENERAL_TIPS, HELP_KEY, coachTip, readHelp, saveHelp, trainTip, type TipInput } from '../src/lib/components/career/careerHelp';
import { COACH_TALKS_PER_SEASON, TIRED_AT } from '../src/lib/game/playerCareer/agenda';
import { fatiguePenalty, synergyBump } from '../src/lib/game/playerCareer/squad';

const calm: TipInput = { talksLeft: 2, weekOpen: true, asked: [], trained: false, fatigue: 0, morale: 60, goalOpen: false, mates: [{ nick: 'Fulano', relationship: 60 }], turn: 0 };

describe('a dica do coach', () => {
  it('o cansaço vem antes de tudo e diz o desconto do motor', () => {
    for (let fatigue = 0; fatigue <= 100; fatigue += 5) {
      const tip = coachTip({ ...calm, talksLeft: 3, fatigue });
      if (fatiguePenalty(fatigue)) expect(tip).toContain(`joga com ${fatiguePenalty(fatigue)} a menos`);
      else expect(tip).toContain('Fale comigo antes de treinar');
    }
  });

  it('manda conversar só enquanto a primeira conversa não aconteceu', () => {
    expect(COACH_TALKS_PER_SEASON).toBe(3);
    expect(coachTip({ ...calm, talksLeft: 3 })).toContain('2 pontos fracos');
    expect(coachTip({ ...calm, talksLeft: 3, trained: true })).not.toContain('pontos fracos');
    expect(coachTip({ ...calm, talksLeft: 3, weekOpen: false })).not.toContain('antes de treinar');
  });

  it('depois da conversa repete o que ele pediu até você treinar', () => {
    const asked = ['Entrada', 'Clutch'];
    expect(coachTip({ ...calm, asked })).toBe('Treine Entrada e Clutch. Marquei os dois para você.');
    expect(coachTip({ ...calm, asked, trained: true })).not.toContain('Treine Entrada');
  });

  it('a relação fria diz o desconto que a carta do parceiro leva', () => {
    for (let relationship = 0; relationship <= 100; relationship += 5) {
      const tip = coachTip({ ...calm, mates: [{ nick: 'Fulano', relationship }, { nick: 'Beltrano', relationship: 90 }] });
      const bump = synergyBump(relationship);
      if (bump < 0) expect(tip).toContain(`joga com ${-bump} a menos`);
      else expect(GENERAL_TIPS).toContain(tip);
    }
    expect(synergyBump(70)).toBe(1);
    expect(synergyBump(69)).toBe(0);
  });

  it('as gerais giram por campeonato, sem repetir seguidas e sem travessão', () => {
    const shown = GENERAL_TIPS.map((_, turn) => coachTip({ ...calm, turn }));
    expect(new Set(shown).size).toBe(GENERAL_TIPS.length);
    for (const tip of [...shown, trainTip(0), trainTip(50), trainTip(90)]) expect(tip).not.toMatch(/—|–/);
  });
});

describe('a dica do treino', () => {
  it('só promete metade do treino a partir do cansaço do motor', () => {
    expect(trainTip(TIRED_AT)).toContain('rende metade');
    expect(trainTip(TIRED_AT - 1)).not.toContain('metade');
    expect(fatiguePenalty(60)).toBe(1);
    expect(fatiguePenalty(80)).toBe(2);
  });
});

describe('ligar, desligar e lembrar', () => {
  const box = new Map<string, string>();
  beforeEach(() => {
    box.clear();
    vi.stubGlobal('localStorage', { getItem: (key: string) => box.get(key) ?? null, setItem: (key: string, value: string) => void box.set(key, value) });
  });
  it('nasce com dicas ligadas e o tutorial por ver', () => { expect(readHelp()).toEqual({ tips: true, tutorialSeen: false }); });
  it('guarda a escolha', () => {
    saveHelp({ tips: false, tutorialSeen: true });
    expect(readHelp()).toEqual({ tips: false, tutorialSeen: true });
  });
  it('dado estragado não derruba a Central', () => {
    box.set(HELP_KEY, '{quebrado');
    expect(readHelp()).toEqual({ tips: true, tutorialSeen: false });
  });
});
