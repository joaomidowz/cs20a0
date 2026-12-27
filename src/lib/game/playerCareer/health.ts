// src/lib/game/playerCareer/health.ts
// O corpo avisa antes: bem, incômodo e dor. Só acende com cansaço alto seguido, e quem trata ou alivia não chega na dor.
// Aqui também moram o tratamento de quatro semanas, o campeonato que o staff tira de você e o parceiro que cansou.
// Campo novo e opcional (`body`): save antigo abre com o corpo bem.
import { createSeededRng } from '../simulation';
import { blocksLeft, spendBlocks } from './agenda';
import type { BodyState, PlanKind } from './bodyState';
import type { PlayerCareerState, TournamentResult } from './engine';
import { DEFAULT_LIFE, lifeOf } from './life';
import { entryKind } from './qualifiers';
import { comfortOf } from './money';
import { matesOf, relationshipOf, trainingWindowOf } from './squad';
import { STAFF, staffMember, staffOf } from './staff';

export const BODY = {
  /** Cansaço no começo do campeonato que o corpo sente; com o fisio fechado, aguenta mais. */
  tired: 60, tiredPlus: 72,
  /** Daqui para cima o incômodo vem de uma vez. */
  hard: 80,
  /** O staff entra com dor ou com este cansaço. */
  staff: 85,
  knock: -2, plead: 0.35, rest: 20
} as const;
export const PLAN_WEEKS = 4;
export const PAIN_LABEL = ['Bem', 'Incômodo', 'Dor'] as const;
export const KNOCK = `Dor no punho: forma −${Math.abs(BODY.knock)} no próximo campeonato.`;

export const PLANS: Record<PlanKind, { label: string; week: string; plus: string }> = {
  psicologo: { label: 'Psicólogo', week: 'Pressão −6, cabeça +2', plus: 'Cabeça +1 a cada campeonato até o fim do ano' },
  fisio: { label: 'Fisio', week: 'Cansaço −8, corpo +6', plus: 'O corpo aguenta mais antes de doer até o fim do ano' },
  sono: { label: 'Sono', week: 'Cansaço −10', plus: 'O cansaço cai mais 3 a cada campeonato até o fim do ano' }
};

const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
export const bodyOf = (state: PlayerCareerState): BodyState => state.body ?? {};
const put = (state: PlayerCareerState, patch: Partial<BodyState>): PlayerCareerState => ({ ...state, body: { ...bodyOf(state), ...patch } });
const tire = (state: PlayerCareerState, by: number): PlayerCareerState => ({ ...state, fatigue: clamp((state.fatigue ?? 0) + by) });
const plusNow = (state: PlayerCareerState, kind: PlanKind) => bodyOf(state).plus?.kind === kind && bodyOf(state).plus?.season === state.seasonNumber;

// ── O incômodo ──────────────────────────────────────────────────────────────────────────────────────────────────
export type PainChoice = 'tratar' | 'diminuir' | 'seguir';
export interface BodyOption { key: PainChoice; text: string; hint: string; cost: number; off: boolean }

export const painAsk = (state: PlayerCareerState): boolean => Boolean(bodyOf(state).pain && bodyOf(state).ask && bodyOf(state).ask === trainingWindowOf(state));
export function painOptions(state: PlayerCareerState): BodyOption[] {
  const left = blocksLeft(state);
  const sore = bodyOf(state).pain === 2;
  return ([
    { key: 'tratar', text: 'Tratar já', hint: `Cansaço −10 e a dor passa${sore ? ', com a forma de volta' : ''}`, cost: 2 },
    { key: 'diminuir', text: 'Diminuir o treino', hint: sore ? 'Cansaço −6. A dor baixa para incômodo' : 'Cansaço −6. O incômodo não vira dor', cost: 1 },
    { key: 'seguir', text: 'Seguir assim', hint: sore ? 'A dor continua se você jogar cansado' : 'Vira dor se você jogar cansado de novo', cost: 0 }
  ] as const).map((option) => ({ ...option, off: option.cost > left }));
}

export function answerPain(state: PlayerCareerState, key: PainChoice): { state: PlayerCareerState; line: string } {
  const window = trainingWindowOf(state);
  const option = painOptions(state).find((item) => item.key === key);
  const { pain = 0 } = bodyOf(state);
  if (!window || !pain || !option || option.off) return { state, line: 'Não cabe na semana.' };
  if (key === 'seguir') return { state: put(state, { ask: undefined }), line: pain === 2 ? 'Você joga com dor.' : 'Você segue o ritmo. O corpo ficou de olho.' };
  const spent = spendBlocks(state, window, `corpo-${key}`, option.cost);
  if (key === 'diminuir') return { state: put(tire(spent, -6), { ask: undefined, light: window, pain: pain === 2 ? 1 : pain }), line: 'Menos treino nesta semana. O punho agradece.' };
  const healed = spent.knock ? { ...spent, knock: null, form: Math.min(3, (spent.form ?? 0) - BODY.knock) } : spent;
  return { state: put(tire(healed, -10), { ask: undefined, pain: 0, strain: 0 }), line: 'Tratou cedo e passou.' };
}

// ── O tratamento ────────────────────────────────────────────────────────────────────────────────────────────────
export const planReady = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  // Fechou as quatro semanas: o bônus já é seu, e o próximo tratamento fica para o ano que vem.
  return Boolean(window) && blocksLeft(state) >= 1 && bodyOf(state).plan?.window !== window && bodyOf(state).plus?.season !== state.seasonNumber;
};
/** Uma semana de tratamento (1 bloco, uma por semana). Faltou uma, ele espera. Trocar de tipo começa de novo. */
export function treatWeek(state: PlayerCareerState, kind: PlanKind): { state: PlayerCareerState; line: string } {
  const window = trainingWindowOf(state);
  if (!window || !planReady(state)) return { state, line: 'O tratamento já teve a semana dele.' };
  const plan = bodyOf(state).plan;
  const done = (plan?.kind === kind ? plan.done : 0) + 1;
  const life = lifeOf(state);
  let next = spendBlocks(state, window, `tratamento-${kind}`, 1);
  if (kind === 'psicologo') next = { ...next, life: { ...life, pressure: clamp(life.pressure - 6), mind: clamp(life.mind + 2) } };
  else if (kind === 'fisio') next = tire({ ...next, life: { ...life, condition: clamp(life.condition + 6) } }, -8);
  else next = tire(next, -10);
  if (done < PLAN_WEEKS) return { state: put(next, { plan: { kind, done, window } }), line: `${PLANS[kind].label}: semana ${done} de ${PLAN_WEEKS}.` };
  return { state: put(next, { plan: undefined, plus: { kind, season: state.seasonNumber } }), line: `Tratamento fechado. ${PLANS[kind].plus}.` };
}

// ── O staff tira você de um campeonato ──────────────────────────────────────────────────────────────────────────
const nextEvent = (state: PlayerCareerState) => (state.calendar ?? []).find((entry) => entry.status === 'UPCOMING');
/** O campeonato que o staff tirou de você e ainda não começou. */
export function restNow(state: PlayerCareerState): { index: number; name: string; ask: boolean; who: string } | null {
  const { rest } = bodyOf(state);
  const next = nextEvent(state);
  if (!rest || rest.season !== state.seasonNumber || !next || next.index !== rest.index || (state.benchedEvents ?? 0) < 1) return null;
  const who = staffMember(state, 'preparador') ?? staffMember(state, 'psicologo') ?? staffOf(state)[0];
  return { index: rest.index, name: next.name, ask: Boolean(rest.ask), who: who?.name ?? 'O staff' };
}
export function answerRest(state: PlayerCareerState, plead: boolean): { state: PlayerCareerState; line: string } {
  const now = restNow(state);
  const { rest } = bodyOf(state);
  if (!now?.ask || !rest) return { state, line: '' };
  if (!plead) return { state: put(state, { rest: { ...rest, ask: undefined } }), line: 'Você descansa este. A vaga continua sua.' };
  const ok = createSeededRng(`${state.seed}:pedir-para-jogar:${rest.season}:${rest.index}`)() < BODY.plead;
  if (!ok) return { state: put(state, { rest: { ...rest, ask: undefined, plead: 'nao' } }), line: 'Eles ouviram, mas não mudou nada. Você descansa este.' };
  return { state: put({ ...state, benchedEvents: Math.max(0, (state.benchedEvents ?? 0) - 1) }, { rest: { ...rest, ask: undefined, plead: 'sim' } }), line: 'Deixaram você jogar.' };
}
/** Este campeonato foi o descanso que o staff mandou? */
export const staffRested = (state: PlayerCareerState, index: number): boolean => {
  const { rest } = bodyOf(state);
  return Boolean(rest && rest.season === state.seasonNumber && rest.index === index && rest.plead !== 'sim');
};

// ── O parceiro cansado ──────────────────────────────────────────────────────────────────────────────────────────
export type CareKind = 'jantar' | 'folga' | 'espaco';
export const CARE: Record<CareKind, { text: string; hint: string; cost: number; odds: number; bond: number; all: number }> = {
  jantar: { text: 'Chamar para jantar', hint: 'Relação +5, 80% de ajudar', cost: 0, odds: 0.8, bond: 5, all: 0 },
  folga: { text: 'Pedir folga para o time', hint: 'Resolve, e o elenco todo ganha +2', cost: 1, odds: 1, bond: 2, all: 2 },
  espaco: { text: 'Dar espaço', hint: '50% de passar sozinho', cost: 0, odds: 0.5, bond: 0, all: 0 }
};
export function tiredMate(state: PlayerCareerState): { id: string; nick: string; done: boolean } | null {
  const { mate } = bodyOf(state);
  return mate && mate.window === trainingWindowOf(state) && matesOf(state).some((entry) => entry.player.id === mate.id) ? { id: mate.id, nick: mate.nick, done: Boolean(mate.did) } : null;
}
export function careMate(state: PlayerCareerState, kind: CareKind): { state: PlayerCareerState; line: string } {
  const now = tiredMate(state);
  const window = trainingWindowOf(state);
  const care = CARE[kind];
  const { mate } = bodyOf(state);
  if (!now || now.done || !window || !mate || care.cost > blocksLeft(state)) return { state, line: 'Agora não dá.' };
  const ok = createSeededRng(`${state.seed}:parceiro-cansado:${window}:${kind}`)() < care.odds;
  const relationships = { ...(state.relationships ?? {}) };
  for (const entry of matesOf(state)) {
    const by = entry.player.id === now.id ? care.bond : care.all;
    if (by) relationships[entry.player.id] = clamp(relationshipOf(state, entry.player.id) + by);
  }
  const spent = care.cost ? spendBlocks(state, window, `parceiro-${kind}`, care.cost) : state;
  return { state: put({ ...spent, relationships }, { mate: { ...mate, did: kind, ok } }), line: ok ? `${now.nick} chega inteiro no próximo.` : `${now.nick} ainda está cansado.` };
}

// ── O campeonato fechou ─────────────────────────────────────────────────────────────────────────────────────────
/** `before`: a carreira como entrou no campeonato (o cansaço que o corpo sentiu). `after`: já com o resultado fechado. */
export function settleBody(before: PlayerCareerState, after: PlayerCareerState, index: number, result: TournamentResult, qualifier: boolean): { state: PlayerCareerState; notes: string[] } {
  const notes: string[] = [];
  let state = after;
  // Dia de qualificatória é a mesma semana: o corpo só conta o campeonato.
  if (qualifier || state.status !== 'ACTIVE') return { state, notes };
  const body = bodyOf(state);
  if (staffRested(before, index) && result.benched) {
    state = put(tire({ ...state, morale: Math.min(100, (state.morale ?? 60) + 3) }, -BODY.rest), { pain: 0, strain: 0, ask: undefined, light: undefined, warned: undefined, mate: undefined });
    return { state, notes: [`Descanso do staff: cansaço −${BODY.rest + 10} e a vaga continua sua.`] };
  }
  // Staff e tratamento fechado aceleram a volta.
  const recovery = (staffMember(before, 'preparador') ? STAFF.recovery : 0) + (plusNow(before, 'sono') ? 3 : 0) + comfortOf(before);
  if (recovery) state = tire(state, -recovery);
  if (staffMember(before, 'psicologo') || plusNow(before, 'psicologo')) {
    const life = lifeOf(state);
    state = { ...state, life: { ...DEFAULT_LIFE, ...life, pressure: clamp(life.pressure - (staffMember(before, 'psicologo') ? STAFF.pressure : 0)), mind: clamp(life.mind + (staffMember(before, 'psicologo') ? STAFF.mind : 0) + (plusNow(before, 'psicologo') ? 1 : 0)) } };
  }
  const window = trainingWindowOf(state);
  const load = result.benched || result.skipped ? 0 : before.fatigue ?? 0;
  const tired = load >= (plusNow(before, 'fisio') ? BODY.tiredPlus : BODY.tired);
  const strain = tired ? (body.strain ?? 0) + 1 : 0;
  const was = body.pain ?? 0;
  const eased = Boolean(body.light);
  const pain = (!tired ? Math.max(0, was - 1) : was === 0 ? (strain >= 2 || load >= BODY.hard ? 1 : 0) : eased ? was : 2) as 0 | 1 | 2;
  const worse = pain > was;
  state = put(state, { pain, strain, light: undefined, ask: pain && (worse || pain === 2) && window ? window : undefined, mate: undefined });
  if (pain === 2) {
    state = { ...state, form: Math.max(-3, (state.form ?? 0) + BODY.knock), knock: KNOCK };
    notes.push(KNOCK);
  } else if (worse) notes.push('Incômodo no punho: dá para tratar antes de virar dor.');
  else if (was && !pain) notes.push('O punho melhorou.');

  // O staff avisa num campeonato e tira no seguinte. Uma vez por ano, nunca em Major, e só em time com staff.
  const danger = pain === 2 || load >= BODY.staff;
  const next = nextEvent(state);
  const free = body.rest?.season !== state.seasonNumber;
  const warned = body.warned?.season === state.seasonNumber;
  const upcoming = next && entryKind(next) === 'event' && next.format !== 'major' && next.tier !== 'Major' ? next : null;
  if (danger && free && staffOf(state).length && state.orgId === before.orgId) {
    if (warned && upcoming) {
      state = put({ ...state, benchedEvents: Math.max(1, state.benchedEvents ?? 0) }, { warned: undefined, rest: { season: state.seasonNumber, index: upcoming.index, ask: true } });
      notes.push(`O staff tirou você do ${upcoming.name} para descansar.`);
    } else if (!warned && next) {
      state = put(state, { warned: { season: state.seasonNumber, index } });
      notes.push('O staff avisou: jogar o próximo desse jeito custa um campeonato no descanso.');
    }
  } else if (!danger && body.warned) state = put(state, { warned: undefined });

  // Um parceiro cansa quando o calendário aperta: três campeonatos seguidos sem folga.
  const played = (state.calendar ?? []).filter((entry) => entry.result && entryKind(entry) === 'event');
  if (window && next && played.length >= 3 && played.slice(-3).every((entry) => !entry.result!.skipped)) {
    const rng = createSeededRng(`${state.seed}:cansado:${window}`);
    const mates = matesOf(state);
    if (mates.length && rng() < (staffOf(state).length ? 0.22 : 0.3)) {
      const mate = mates[Math.floor(rng() * mates.length)];
      state = put(state, { mate: { id: mate.player.id, nick: mate.player.nickname ?? '', window } });
    }
  }
  return { state, notes };
}
