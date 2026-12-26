// tests/playerCareerStance.test.ts
// Fora do treino: três escolhas por semana, sem gastar bloco nem cansar, que formam o seu jeito de ser num hexágono de seis
// lados. Os dois mais fortes viram o perfil ("Influencer arrogante"), e ele muda um pouco o que o campeonato deixa.
import { describe, expect, it } from 'vitest';
import { applyAgenda, blocksLeft, drawAgenda } from '../src/lib/game/playerCareer/agenda';
import { chooseStartingOrg, createPlayerCareer, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { settleEvent } from '../src/lib/game/playerCareer/eventClose';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import { trainingWindowOf } from '../src/lib/game/playerCareer/squad';
import { applyStance, drawStance, oppositeOf, profileOf, pullTrait, stanceAfterEvent, stanceChips, stancesPicked, traitsOf, STANCE_BY_ID, STANCE_CARDS, TRAITS, type Trait } from '../src/lib/game/playerCareer/stance';

function seasonAt(seed: string, real = true): PlayerCareerState {
  const career = createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'awper', seed });
  const option = career.pendingDraw!.find((candidate) => candidate.kind === (real ? 'real' : 'lan-house'))!;
  return startSeason(chooseStartingOrg(career, option.orgId));
}
/** A mesma carreira na semana seguinte (tudo antes do próximo campeonato aberto vira jogado). */
function nextWeek(state: PlayerCareerState): PlayerCareerState {
  const index = Number(trainingWindowOf(state)!.split(':')[1]);
  return { ...state, calendar: state.calendar!.map((entry) => (entry.index <= index ? { ...entry, status: 'PLAYED' as const } : entry)) };
}
const withTraits = (state: PlayerCareerState, traits: Partial<Record<Trait, number>>): PlayerCareerState => ({ ...state, traits });

describe('catálogo das escolhas', () => {
  it('cobre os seis lados, com textos curtos e nenhum efeito de habilidade, forma ou cansaço', () => {
    expect(STANCE_BY_ID.size).toBe(STANCE_CARDS.length);
    for (const trait of TRAITS) expect(STANCE_CARDS.filter((card) => card.trait === trait).length).toBeGreaterThanOrEqual(8);
    for (const card of STANCE_CARDS) {
      expect(stanceChips(card).length).toBeGreaterThan(0);
      expect(card.title.length).toBeLessThanOrEqual(26);
      for (const key of ['attrs', 'form', 'fatigue', 'trainStep']) expect(card.effects).not.toHaveProperty(key);
      for (const text of [card.title, card.line]) expect(text).not.toMatch(/—|--/);
    }
  });
  it('família só faz bem', () => {
    for (const card of STANCE_CARDS.filter((entry) => entry.trait === 'caseiro')) {
      for (const value of Object.values(card.effects)) expect(value as number).toBeGreaterThan(0);
      expect(card.homesick ?? 0).toBeLessThanOrEqual(0);
    }
  });
});

describe('a mesa da semana', () => {
  it('três cartas fixas na janela, uma de cada par de opostos, e as 5 atividades continuam as mesmas', () => {
    const state = seasonAt('perfil-mesa');
    const before = drawAgenda(state).map((card) => card.id);
    const cards = drawStance(state);
    expect(cards).toHaveLength(3);
    expect(drawStance(state)).toEqual(cards);
    for (const card of cards) expect(cards.map((other) => other.trait)).not.toContain(oppositeOf(card.trait));
    const after = applyStance(state, cards[0].id).state;
    expect(drawAgenda(after).map((card) => card.id)).toEqual(before);
    expect(drawStance(after)).toEqual(cards);
  });
  it('em duas semanas seguidas os seis lados aparecem', () => {
    for (const seed of ['perfil-par-1', 'perfil-par-2', 'perfil-par-3']) {
      const first = seasonAt(seed);
      const both = [...drawStance(first), ...drawStance(nextWeek(first))].map((card) => card.trait);
      expect(new Set(both).size).toBe(6);
    }
  });
  it('não gasta bloco, não cansa, não conta como treino e vale duas por semana', () => {
    const state = seasonAt('perfil-uma');
    const [first, second, third] = drawStance(state);
    const done = applyStance(state, first.id).state;
    expect(blocksLeft(done)).toBe(blocksLeft(state));
    expect(done.fatigue ?? 0).toBe(state.fatigue ?? 0);
    expect(done.trained).toEqual(state.trained ?? {});
    expect(done.week).toEqual(state.week);
    expect(stancesPicked(done)).toEqual([first.id]);
    expect(applyStance(done, first.id).state).toBe(done);
    const both = applyStance(done, second.id).state;
    expect(stancesPicked(both)).toEqual([first.id, second.id]);
    expect(drawStance(both)).toEqual(drawStance(state));
    expect(applyStance(both, third.id).state).toBe(both);
  });
  it('ainda dá para escolher com os blocos da semana já gastos, e a semana seguinte abre de novo', () => {
    let state = seasonAt('perfil-semana');
    for (const card of drawAgenda(state)) state = applyAgenda(state, card.id).state;
    const done = applyStance(state, drawStance(state)[1].id).state;
    expect(stancesPicked(done)).toHaveLength(1);
    expect(stancesPicked(nextWeek(done))).toEqual([]);
  });
  it('não repete a carta feita nas semanas seguintes', () => {
    let state = seasonAt('perfil-repete');
    const seen: string[] = [];
    while (trainingWindowOf(state) && seen.length < 8) {
      const card = drawStance(state)[0];
      seen.push(card.id);
      state = nextWeek(applyStance(state, card.id).state);
    }
    expect(seen.length).toBeGreaterThan(3);
    expect(new Set(seen).size).toBe(seen.length);
  });
  it('na lan house não aparece carta que fala de um time de verdade', () => {
    for (let index = 0; index < 12; index += 1) for (const card of drawStance(seasonAt(`perfil-lan-${index}`, false))) expect(card.needs?.org).toBeFalsy();
  });
});

describe('o hexágono e o perfil', () => {
  it('uma escolha soma 20, tira 10 do oposto e 2 dos outros, entre 0 e 100', () => {
    const state = withTraits(seasonAt('perfil-passo'), { estudioso: 95, festeiro: 4, arrogante: 30, parceiro: 1 });
    expect(traitsOf(pullTrait(state, 'estudioso'))).toEqual({ estudioso: 100, arrogante: 28, influencer: 0, festeiro: 0, parceiro: 0, caseiro: 0 });
  });
  it('o perfil junta os dois lados mais fortes, na ordem', () => {
    const base = seasonAt('perfil-nome');
    const label = (traits: Partial<Record<Trait, number>>) => profileOf(withTraits(base, traits)).label;
    expect(label({})).toBe('Sem perfil ainda');
    expect(label({ caseiro: 24 })).toBe('Sem perfil ainda');
    expect(label({ caseiro: 25 })).toBe('Caseiro');
    expect(label({ arrogante: 50, estudioso: 40 })).toBe('Arrogante estudioso');
    expect(label({ influencer: 70, arrogante: 60, festeiro: 50 })).toBe('Influencer arrogante');
  });
  it('a segunda escolha do mesmo lado já põe ele no perfil, e a quarta deixa forte', () => {
    let state = seasonAt('perfil-ritmo');
    state = pullTrait(state, 'parceiro');
    expect(profileOf(state).label).toBe('Sem perfil ainda');
    state = pullTrait(state, 'parceiro');
    expect(profileOf(state).label).toBe('Parceiro');
    state = pullTrait(pullTrait(state, 'parceiro'), 'parceiro');
    expect(traitsOf(state).parceiro).toBe(80);
  });
  it('dá para ser arrogante e estudioso ao mesmo tempo, alternando as escolhas', () => {
    let state = seasonAt('perfil-dois');
    for (let week = 0; week < 12; week += 1) state = pullTrait(state, week % 2 ? 'arrogante' : 'estudioso');
    expect(profileOf(state).traits.sort()).toEqual(['arrogante', 'estudioso']);
    expect(Math.min(traitsOf(state).arrogante, traitsOf(state).estudioso)).toBeGreaterThanOrEqual(50);
  });
  it('avisa quando o perfil muda de nome', () => {
    const state = seasonAt('perfil-aviso');
    const card = drawStance(state)[0];
    const near = withTraits(state, { [card.trait]: 20 });
    expect(applyStance(near, card.id).line).toContain('Seu perfil agora');
    expect(applyStance(state, card.id).line).toBe(card.line);
  });
  it('no fim do campeonato o perfil muda fãs, coach, moral, cabeça e pressão, em dobro quando é forte', () => {
    const before = { ...seasonAt('perfil-fim'), life: { ...lifeOf(seasonAt('perfil-fim')), homesick: 20 } };
    const close = (traits: Partial<Record<Trait, number>>) => stanceAfterEvent(before, withTraits({ ...before, fame: (before.fame ?? 0) + 1000 }, traits));
    const fans = (traits: Partial<Record<Trait, number>>) => close(traits).fame! - (before.fame ?? 0);
    expect([fans({}), fans({ arrogante: 30 }), fans({ influencer: 30 }), fans({ influencer: 80, arrogante: 70 })]).toEqual([1000, 1100, 1150, 1500]);
    const life = (traits: Partial<Record<Trait, number>>) => lifeOf(close(traits));
    expect(life({ estudioso: 80 }).coachTrust - lifeOf(before).coachTrust).toBe(2);
    expect(life({ arrogante: 30, estudioso: 30 }).coachTrust).toBe(lifeOf(before).coachTrust);
    expect(life({ parceiro: 30 }).pressure - lifeOf(before).pressure).toBe(-2);
    expect([life({ caseiro: 80 }).mind - lifeOf(before).mind, life({ caseiro: 80 }).homesick]).toEqual([2, 16]);
    expect(close({ festeiro: 30 }).morale! - (before.morale ?? 60)).toBe(1);
    expect(profileOf(withTraits(before, { influencer: 80, arrogante: 70 })).text).toBe('Por campeonato: +50% de fãs novos, −2 de confiança do coach, +2 de pressão.');
  });
  it('save antigo, sem o hexágono, fecha o campeonato igual a antes', () => {
    const state = seasonAt('perfil-antigo');
    const index = state.calendar!.find((entry) => entry.status === 'UPCOMING')!.index;
    const result = { placement: 'Campeão', rating: 1.2, kills: 60, deaths: 40, maps: 3 } as unknown as TournamentResult;
    const closed = settleEvent(state, index, result).state;
    expect(closed).not.toHaveProperty('traits');
    expect(settleEvent({ ...state, traits: {} }, index, result).state).toEqual({ ...closed, traits: {} });
  });
});
