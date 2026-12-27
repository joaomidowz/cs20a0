// src/lib/game/playerCareer/routine.ts
// A rotina do time entre um campeonato e outro: o dia de treino (scrims e o seu bloco), o ritmo da semana antes de
// campeonato grande e as férias do meio do ano. Nada disso gasta bloco, e quem pula não perde nada. Tudo sai da seed e
// fica guardado: recarregar não muda placar. Campo novo e opcional (`routine`): save antigo abre sem.
import { createSeededRng } from '../simulation';
import { MAP_NAMES } from '../maps';
import type { MapId } from '../types';
import { applyEffects, coachTipsOf, ROLE_SKILLS, type AgendaChip, type AgendaEffects } from './agenda';
import type { PlayerCareerState, TrainedAttribute } from './engine';
import { lifeOf } from './life';
import { careerPool } from './mapRotation';
import { assignedTactic, playbookOf, tacticById, trainTactic } from './playbook';
import { entryKind } from './qualifiers';
import { hasSetup } from './money';
import { linkReady, whenReady } from './tripChoice';
import { matesOf, relationshipOf, trainingWindowOf, TRAIN_CAP } from './squad';
import { sceneFor } from './startScene';
import { currentLevelOf } from './tiers';

export type ScrimGoal = 'testar' | 'valer';
export type OwnBlock = 'sozinho' | 'demo' | 'cedo';
export type Pace = 'pesado' | 'normal' | 'leve';
export type BreakKind = 'casa' | 'amigos' | 'treino';
export interface Scrim { team: string; map: MapId; us: number; them: number }
export interface PracticeDay {
  window: string; goal: ScrimGoal; scrims: Scrim[]; coach: string;
  /** A jogada testada. */
  tactic?: string;
  block?: OwnBlock;
  /** Treino ruim: a lição de casa espera resposta, foi feita ou ficou para amanhã. */
  home?: 'espera' | 'feita' | 'amanha';
}
export interface RoutineState {
  day?: PracticeDay;
  pace?: { window: string; asked: Pace; got: Pace };
  rest?: { season: number; kind: BreakKind };
}
export interface RoutineResult { state: PlayerCareerState; line: string; chips: AgendaChip[] }

export const ROUTINE = {
  day: 3, win: 0.5, test: 0.4, tired: 0.12, homework: 5, trust: 3, early: -6, alone: 4, aloneSetup: 2,
  pace: { pesado: 8, normal: 0, leve: -6 },
  /** Confiança do coach para ele topar o ritmo que você sugeriu. */
  listen: 55
};
export const GOALS: Record<ScrimGoal, { text: string; hint: string }> = {
  testar: { text: 'Testar jogada nova', hint: 'A jogada do caderno melhora. Perder faz parte' },
  valer: { text: 'Jogar para valer', hint: 'Ganhar os dois mapas dá forma +1' }
};
export const BLOCKS: Record<OwnBlock, { text: string; hint: string }> = {
  sozinho: { text: 'Treinar sozinho', hint: 'Afia uma habilidade, cansaço +4' },
  demo: { text: 'Rever demo com o coach', hint: 'Confiança do coach +3, fase mental +1' },
  cedo: { text: 'Encerrar mais cedo', hint: 'Cansaço −6' }
};
export const PACES: Record<Pace, { text: string; hint: string }> = {
  pesado: { text: 'Pesado', hint: 'Duas jogadas melhoram, cansaço +8' },
  normal: { text: 'Normal', hint: 'Fica tudo como está' },
  leve: { text: 'Leve', hint: 'Cansaço −6, uma jogada enferruja' }
};
export const BREAKS: Record<BreakKind, { text: string; hint: string; effects: AgendaEffects; homesick: number }> = {
  casa: { text: 'Ir para casa', hint: 'Cansaço −20, a saudade passa', effects: { fatigue: -20, morale: 3 }, homesick: -40 },
  amigos: { text: 'Viajar com amigos', hint: 'Cansaço −14, moral +5, elenco +2', effects: { fatigue: -14, morale: 5, team: 2 }, homesick: -12 },
  treino: { text: 'Ficar treinando', hint: 'Duas habilidades sobem, cansaço +12', effects: { fatigue: 12 }, homesick: 0 }
};

const routineOf = (state: PlayerCareerState): RoutineState => state.routine ?? {};
const put = (state: PlayerCareerState, patch: Partial<RoutineState>): PlayerCareerState => ({ ...state, routine: { ...routineOf(state), ...patch } });
const realTeam = (state: PlayerCareerState) => state.status === 'ACTIVE' && state.orgId !== 'lan-house';
const nextEvent = (state: PlayerCareerState) => (state.calendar ?? []).find((entry) => entry.status === 'UPCOMING' && entryKind(entry) === 'event');
const refused = (state: PlayerCareerState): RoutineResult => ({ state, line: 'Agora não dá.', chips: [] });

// ── O dia de treino ─────────────────────────────────────────────────────────────────────────────────────────────
/** O dia de treino desta semana, já feito ou no meio. */
export const dayNow = (state: PlayerCareerState): PracticeDay | null => {
  const { day } = routineOf(state);
  return day && day.window === trainingWindowOf(state) ? day : null;
};
export const dayReady = (state: PlayerCareerState): boolean => Boolean(realTeam(state) && trainingWindowOf(state) && !dayNow(state));

/** Times de verdade do seu nível, os que topariam um scrim (faltou, os de um degrau ao lado). */
function sparring(state: PlayerCareerState): string[] {
  const level = currentLevelOf(state, state.orgId);
  const near = sceneFor(state.seed, state.seasonNumber).orgs.filter((org) => org.id !== state.orgId)
    .map((org) => ({ name: org.name, gap: Math.abs(currentLevelOf(state, org.id) - level) }));
  const same = near.filter((org) => org.gap === 0);
  return (same.length >= 2 ? same : near.filter((org) => org.gap <= 1)).map((org) => org.name);
}

/** O que o coach tira da sua última partida: só o que está na ficha dela. */
export function coachReview(state: PlayerCareerState): string {
  const last = [...(state.calendar ?? [])].reverse().find((entry) => entry.result && !entry.result.skipped && !entry.result.benched && entry.result.opponents?.length);
  const match = last?.result?.opponents?.at(-1);
  if (!match) return 'Sem partida recente para rever: o coach ficou no básico.';
  const maps = match.sheet?.m ?? [];
  const me = match.sheet?.u.find((line) => line[6] === 1);
  const name = (id: string) => MAP_NAMES[id as MapId] ?? id;
  const rout = maps.find(([, us, them]) => them - us >= 6);
  const close = maps.find(([, us, them]) => them > us && them - us <= 3);
  if (me && me[2] - me[1] >= 5) return `Contra ${match.team} você matou ${me[1]} e morreu ${me[2]}. O coach quer você vivo por mais tempo.`;
  if (rout) return `Contra ${match.team}, ${name(rout[0])} acabou ${rout[1]} a ${rout[2]}. O coach refez o começo dos rounds.`;
  if (close) return `Contra ${match.team}, ${name(close[0])} escapou por ${close[2]} a ${close[1]}. O coach treinou os rounds finais.`;
  if (me && match.sheet!.u.every((line) => line === me || line[5] <= me[5])) return `Contra ${match.team} você foi o melhor do time, com ${me[1]} kills. O coach quer repetir isso.`;
  return match.won ? `Vocês passaram por ${match.team}. O coach repetiu o que funcionou.` : `${match.team} levou a última. O coach mostrou onde a partida virou.`;
}

export function startDay(state: PlayerCareerState, goal: ScrimGoal): RoutineResult {
  const window = trainingWindowOf(state);
  if (!window || !dayReady(state)) return refused(state);
  const rng = createSeededRng(`${state.seed}:dia-de-treino:${window}`);
  const teams = sparring(state);
  const maps = careerPool(state).maps;
  const mates = matesOf(state);
  const bond = mates.reduce((sum, mate) => sum + relationshipOf(state, mate.player.id), 0) / Math.max(1, mates.length);
  const chance = (goal === 'testar' ? ROUTINE.test : ROUTINE.win) + (bond - 60) / 400 - ((state.fatigue ?? 0) >= 60 ? ROUTINE.tired : 0);
  const first = Math.floor(rng() * maps.length);
  const rival = Math.floor(rng() * Math.max(1, teams.length));
  const scrims = [0, 1].map((index): Scrim => {
    const won = rng() < chance;
    const low = 4 + Math.floor(rng() * 8);
    return { team: teams[(rival + index) % Math.max(1, teams.length)] ?? 'Mix', map: maps[(first + index) % maps.length], us: won ? 13 : low, them: won ? low : 13 };
  });
  const won = scrims.filter((scrim) => scrim.us > scrim.them).length;
  const chips: AgendaChip[] = [];
  let next = applyEffects(state, { fatigue: ROUTINE.day, ...(goal === 'valer' && won === 2 ? { form: 1 } : {}) }, chips);
  const tactic = goal === 'testar' ? assignedTactic(state, scrims[0].map) : null;
  if (tactic) next = trainTactic(next, tactic.id);
  const day: PracticeDay = { window, goal, scrims, coach: coachReview(state), ...(tactic ? { tactic: tactic.id } : {}), ...(won === 0 ? { home: 'espera' as const } : {}) };
  const line = tactic ? `${tactic.name['pt-BR']} (${MAP_NAMES[tactic.map]}) melhorou.`
    : won === 2 ? 'Dois mapas ganhos: o time chega em forma.' : won === 1 ? 'Um mapa para cada lado.' : 'Dois mapas perdidos.';
  return { state: put(next, { day }), line, chips };
}

/** A habilidade do treino sozinho: a que o coach pediu, ou a da sua função que está mais atrás no treino. */
export function aloneSkill(state: PlayerCareerState): TrainedAttribute | null {
  const room = (skill: TrainedAttribute) => (state.trained?.[skill] ?? 0) < TRAIN_CAP;
  return coachTipsOf(state).find(room) ?? ROLE_SKILLS[state.role].filter(room).sort((a, b) => (state.trained?.[a] ?? 0) - (state.trained?.[b] ?? 0))[0] ?? null;
}

export function pickBlock(state: PlayerCareerState, block: OwnBlock): RoutineResult {
  const day = dayNow(state);
  if (!day || day.block) return refused(state);
  const chips: AgendaChip[] = [];
  let next = state;
  let line = 'Você saiu mais cedo e descansou.';
  if (block === 'cedo') next = applyEffects(next, { fatigue: ROUTINE.early }, chips);
  else if (block === 'sozinho') {
    const skill = aloneSkill(state);
    next = applyEffects(next, { fatigue: hasSetup(state) ? ROUTINE.aloneSetup : ROUTINE.alone, ...(skill ? { attrs: { [skill]: 1 } } : {}) }, chips);
    line = skill ? 'Você ficou mais uma hora no servidor.' : 'Você ficou no servidor, mas o treino já está no teto.';
  } else {
    next = applyEffects(next, { mind: 1 }, chips);
    const life = lifeOf(next);
    const coachTrust = Math.min(100, life.coachTrust + ROUTINE.trust);
    if (coachTrust !== life.coachTrust) chips.push({ label: 'Confiança do coach', value: coachTrust - life.coachTrust, kind: 'team' });
    next = { ...next, life: { ...life, coachTrust } };
    line = 'Você reviu a demo com o coach.';
  }
  return { state: put(next, { day: { ...day, block } }), line, chips };
}

/** A lição de casa do treino ruim. Deixar para amanhã não pune. */
export function answerHome(state: PlayerCareerState, now: boolean): RoutineResult {
  const day = dayNow(state);
  if (!day || day.home !== 'espera') return refused(state);
  if (!now) return { state: put(state, { day: { ...day, home: 'amanha' } }), line: 'Ficou para amanhã. Sem problema.', chips: [] };
  const chips: AgendaChip[] = [];
  let next = applyEffects(state, { fatigue: ROUTINE.homework, ...(day.goal === 'valer' ? { form: 1 } : {}) }, chips);
  if (day.tactic) next = trainTactic(next, day.tactic);
  return { state: put(next, { day: { ...day, home: 'feita' } }), line: day.tactic ? 'Você corrigiu os erros e a jogada melhorou de novo.' : 'Você corrigiu os erros e recuperou a forma.', chips };
}

// ── O ritmo da semana ───────────────────────────────────────────────────────────────────────────────────────────
export const paceNow = (state: PlayerCareerState) => {
  const { pace } = routineOf(state);
  return pace && pace.window === trainingWindowOf(state) ? pace : null;
};
/** Só antes de Major ou Tier S, em time de verdade. */
export function paceReady(state: PlayerCareerState): boolean {
  const next = nextEvent(state);
  return Boolean(realTeam(state) && next && (next.format === 'major' || next.tier === 'Major' || next.tier === 'S') && trainingWindowOf(state) && !paceNow(state));
}
/** O IGL decide. Nas outras funções você dá opinião, e o coach topa conforme a confiança; se não topar, fica normal. */
export function choosePace(state: PlayerCareerState, asked: Pace): RoutineResult {
  const window = trainingWindowOf(state);
  if (!window || !paceReady(state)) return refused(state);
  const trust = lifeOf(state).coachTrust;
  const heard = state.role === 'igl' || asked === 'normal' || trust >= ROUTINE.listen || createSeededRng(`${state.seed}:ritmo:${window}`)() < 0.5;
  const got: Pace = heard ? asked : 'normal';
  const chips: AgendaChip[] = [];
  let next = ROUTINE.pace[got] ? applyEffects(state, { fatigue: ROUTINE.pace[got] }, chips) : state;
  let line = heard ? 'Semana normal.' : 'O coach ouviu, mas preferiu a semana normal.';
  if (got === 'pesado') {
    const names: string[] = [];
    for (const map of careerPool(state).maps) {
      const tactic = names.length < 2 ? assignedTactic(next, map) : null;
      if (tactic && (playbookOf(next).tactics[tactic.id]?.p ?? 0) < 5) { next = trainTactic(next, tactic.id); names.push(tactic.name['pt-BR']); }
    }
    line = names.length ? `Semana pesada: ${names.join(' e ')} melhoraram.` : 'Semana pesada, mas o caderno já estava decorado.';
  } else if (got === 'leve') {
    const book = playbookOf(next);
    const top = Object.entries(book.tactics).filter(([id, record]) => record.p >= 1 && tacticById(id)).sort((a, b) => b[1].p - a[1].p || a[0].localeCompare(b[0]))[0];
    if (top) next = { ...next, playbook: { ...book, tactics: { ...book.tactics, [top[0]]: { ...top[1], p: top[1].p - 1 } } } };
    line = top ? `Semana leve. ${tacticById(top[0])!.name['pt-BR']} perdeu um pouco do treino.` : 'Semana leve para chegar inteiro.';
  }
  return { state: put(next, { pace: { window, asked, got } }), line, chips };
}

// ── As férias ───────────────────────────────────────────────────────────────────────────────────────────────────
/** A pausa do meio do ano: antes do primeiro campeonato de julho em diante, uma vez por ano. */
export function breakReady(state: PlayerCareerState): boolean {
  const next = nextEvent(state);
  if (state.status !== 'ACTIVE' || !next || (next.month ?? 0) < 7 || routineOf(state).rest?.season === state.seasonNumber) return false;
  const events = (state.calendar ?? []).filter((entry) => entryKind(entry) === 'event');
  return events.some((entry) => (entry.month ?? 0) < 7) && !events.some((entry) => (entry.month ?? 0) >= 7 && entry.status !== 'UPCOMING');
}
export function takeBreak(state: PlayerCareerState, kind: BreakKind): RoutineResult {
  if (!breakReady(state)) return refused(state);
  const chips: AgendaChip[] = [];
  const plan = BREAKS[kind];
  const skills = kind === 'treino' ? ROLE_SKILLS[state.role].filter((skill) => (state.trained?.[skill] ?? 0) < TRAIN_CAP).slice(0, 2) : [];
  let next = applyEffects(state, { ...plan.effects, ...(skills.length ? { attrs: Object.fromEntries(skills.map((skill) => [skill, 1])) } : {}) }, chips);
  if (plan.homesick) {
    const life = lifeOf(next);
    const homesick = Math.max(0, life.homesick + plan.homesick);
    if (homesick !== life.homesick) chips.push({ label: 'Saudade', value: homesick - life.homesick, kind: 'fatigue' });
    next = { ...next, life: { ...life, homesick, ...(kind === 'casa' ? { weeksSinceVisit: 0 } : {}) } };
  }
  const line = kind === 'casa' ? 'Você voltou de casa com a cabeça leve.' : kind === 'amigos' ? 'Você voltou da viagem descansado.' : 'Você treinou enquanto os outros descansavam.';
  return { state: put(next, { rest: { season: state.seasonNumber, kind } }), line, chips };
}

/** O que a rotina tem para mostrar agora, na ordem em que aparece. */
export type RoutineView = 'dia' | 'ritmo' | 'ferias' | 'emenda' | 'viagem' | 'fa' | 'comentarios';
export const ROUTINE_TITLE: Record<RoutineView, string> = { dia: 'Dia de treino', ritmo: 'Ritmo da semana', ferias: 'Férias do meio do ano', emenda: 'Entre dois campeonatos', viagem: 'Quando viajar', fa: 'Fã de carteirinha', comentarios: 'Comentários pesados' };
export function routineDoors(state: PlayerCareerState): Array<{ view: RoutineView; label: string; open: boolean }> {
  const day = dayNow(state);
  return [
    ...(state.fans?.storm?.open ? [{ view: 'comentarios' as const, label: 'Comentários', open: true }] : []),
    ...(state.fans?.hard?.open ? [{ view: 'fa' as const, label: 'Seu fã', open: true }] : []),
    ...(breakReady(state) ? [{ view: 'ferias' as const, label: 'Férias', open: true }] : []),
    // Primeiro de onde o time sai; depois, se ainda for longe, quando ele viaja.
    ...(linkReady(state) ? [{ view: 'emenda' as const, label: 'Emendar', open: true }] : whenReady(state) ? [{ view: 'viagem' as const, label: 'Viagem', open: true }] : []),
    ...(paceReady(state) ? [{ view: 'ritmo' as const, label: 'Ritmo', open: true }] : []),
    ...(day || dayReady(state) ? [{ view: 'dia' as const, label: day?.block && day.home !== 'espera' ? 'Ver o treino' : 'Dia de treino', open: !day?.block || day.home === 'espera' }] : [])
  ];
}
