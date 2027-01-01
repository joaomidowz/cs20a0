// src/lib/game/playerCareer/personalGoals.ts
// A meta pessoal da temporada: você escolhe uma de três (segura, puxada, ousada) antes de jogar metade do ano. Bater dá
// moral, fãs e reputação; não bater tira um pouco de moral; não escolher não custa nada. As que se provam em quadra
// (título, MVP, rival…) pagam na hora; média, Top 20 e evolução fecham com a temporada.
import { createSeededRng } from '../simulation';
import { decentRatingFor, isYourEvp, orgOf, recentRating, type PlayerCareerState, type SeasonLog, type TournamentResult } from './engine';
import { packedYear } from './calendar';
import { entryKind } from './qualifiers';
import { trainingCeiling } from './growth';
import { sceneEventField } from './live';
import { FAME_UNIT, heatOf, rivalOrg, rivalriesOf, RIVALRY_AT } from './rivals';

export type GoalKind = 'media' | 'finais' | 'titulo' | 'titulos' | 'jogadas' | 'destaque' | 'mvp' | 'major' | 'semi-major' | 'top20' | 'evolucao' | 'rival';
export type GoalLevel = 'segura' | 'puxada' | 'ousada';

export interface PersonalGoal {
  season: number;
  kind: GoalKind;
  level: GoalLevel;
  target: number;
  text: string;
  /** Overall quando a meta foi escolhida (evolução). */
  from?: number;
  /** O nick do rival (rival). */
  nick?: string;
  status: 'aberta' | 'cumprida' | 'falhou';
}

export interface GoalReward { morale: number; fame: number; reputation: number }

export const GOAL_LEVELS: readonly GoalLevel[] = ['segura', 'puxada', 'ousada'];
export const GOAL_LEVEL_LABEL: Record<GoalLevel, string> = { segura: 'Segura', puxada: 'Puxada', ousada: 'Ousada' };
/** Moral, fãs (vezes a unidade do seu nível) e reputação de cada dificuldade. */
const REWARD: Record<GoalLevel, GoalReward> = {
  segura: { morale: 5, fame: 3, reputation: 1 },
  puxada: { morale: 8, fame: 8, reputation: 3 },
  ousada: { morale: 12, fame: 16, reputation: 5 }
};
export const GOAL_MISS_MORALE = 4;
/** Só fecham no fim do ano: antes disso o número ainda pode cair. */
const AT_SEASON_END: readonly GoalKind[] = ['media', 'top20', 'evolucao'];
const GROWING_AGE = 21;

export const goalReward = (state: PlayerCareerState, level: GoalLevel): GoalReward =>
  ({ ...REWARD[level], fame: REWARD[level].fame * (FAME_UNIT[orgOf(state.orgId, state).level] ?? 100) });

/** Os campeonatos que você jogou nesta temporada (sem qualificatória, sem banco). */
const resultsOf = (state: PlayerCareerState): TournamentResult[] =>
  (state.calendar ?? []).flatMap((entry) => (entry.result && !entry.result.skipped && !entry.result.benched && entryKind(entry) === 'event' ? [entry.result] : []));

const IN_PLAYOFFS = ['Quartas', 'Semis', 'Vice', 'Campeão'];
const count = <T>(items: readonly T[], test: (item: T) => boolean) => items.filter(test).length;

/** Quanto da meta já veio. Média sem jogo nenhum é 0. */
export function valueOf(state: PlayerCareerState, goal: PersonalGoal): number {
  const results = resultsOf(state);
  switch (goal.kind) {
    case 'media': return recentRating(state, Infinity)?.average ?? 0;
    case 'finais': return count(results, (result) => result.placement === 'Campeão' || result.placement === 'Vice');
    case 'titulo': case 'titulos': return count(results, (result) => result.placement === 'Campeão');
    case 'jogadas': return results.reduce((sum, result) => sum + (result.plays?.aces ?? 0) + (result.plays?.clutches ?? 0), 0);
    case 'mvp': return count(results, (result) => Boolean(result.mvp?.you));
    case 'destaque': return count(results, (result) => Boolean(result.mvp?.you) || isYourEvp(result, state.nick));
    case 'major': return count(results, (result) => result.tier === 'Major' && IN_PLAYOFFS.includes(result.placement));
    case 'semi-major': return count(results, (result) => result.tier === 'Major' && IN_PLAYOFFS.slice(1).includes(result.placement));
    case 'evolucao': return state.overall - (goal.from ?? state.overall);
    case 'rival': {
      const org = rivalOrg(state, goal.nick ?? '');
      return org && results.some((result) => result.opponents?.some((game) => game.won && game.team === org.name)) ? 1 : 0;
    }
    case 'top20': return 0;
  }
}

type Draft = Pick<PersonalGoal, 'kind' | 'level' | 'target' | 'text' | 'from' | 'nick'>;

/** Tudo que cabe na sua temporada, por dificuldade. */
export function draftsOf(state: PlayerCareerState): Draft[] {
  const level = orgOf(state.orgId, state).level;
  const decent = decentRatingFor(state.role, level);
  const media = (plus: number) => Number((decent + plus).toFixed(2));
  // Quem já sobra no nível ganha meta maior: a média parte da temporada passada e os títulos também.
  const last = state.history.at(-1);
  const before = last && last.orgLevel === level ? last : null;
  const bar = (plus: number, step: number) => Math.min(1.6, Math.max(media(plus), before ? Number((before.seasonRating + step).toFixed(2)) : 0));
  const titles = before?.titles ?? 0;
  const some = titles > 1 ? titles : 1;
  const many = Math.min(packedYear(state) ? 10 : 6, Math.max(2, titles + 1));
  const wins = (target: number) => (target === 1 ? 'Ganhar um título' : `Ganhar ${target} títulos`);
  const ratingGoal = (goalLevel: GoalLevel, target: number): Draft => ({ kind: 'media', level: goalLevel, target, text: `Fechar o ano com rating ${target.toFixed(2)}` });
  const plays = level <= 1 ? 8 : 5;
  const drafts: Draft[] = [
    ratingGoal('segura', media(0.03)),
    { kind: 'finais', level: 'segura', target: 1, text: 'Jogar uma final' },
    { kind: 'jogadas', level: 'segura', target: plays, text: `Fazer ${plays} aces ou clutches` },
    ratingGoal('puxada', bar(0.1, 0)),
    { kind: 'titulo', level: 'puxada', target: some, text: wins(some) },
    { kind: 'destaque', level: 'puxada', target: 3, text: 'Estar entre os melhores de 3 campeonatos' },
    ratingGoal('ousada', bar(0.18, 0.06)),
    { kind: 'mvp', level: 'ousada', target: 1, text: 'Ser MVP de um campeonato' },
    { kind: 'titulos', level: 'ousada', target: many, text: wins(many) }
  ];
  if (state.age <= GROWING_AGE && trainingCeiling(state) >= state.overall + 4) drafts.push({ kind: 'evolucao', level: 'puxada', target: 4, text: 'Subir 4 de overall no ano', from: state.overall });
  if (level <= 1) {
    drafts.push(level === 0 ? { kind: 'semi-major', level: 'puxada', target: 1, text: 'Chegar à semi de um Major' } : { kind: 'major', level: 'puxada', target: 1, text: 'Chegar aos playoffs de um Major' });
    const rank = last?.hltvRank ?? null;
    const top = rank !== null && rank <= 10 ? 5 : level === 0 || (rank !== null && rank <= 20) ? 10 : 20;
    drafts.push({ kind: 'top20', level: 'ousada', target: top, text: `Entrar no Top ${top} do mundo` });
  }
  return drafts;
}

/** Metade da temporada jogada: já não dá para escolher. */
export function canPickGoal(state: PlayerCareerState): boolean {
  if (state.status !== 'ACTIVE' || state.orgId === 'lan-house' || !state.calendar?.length || state.pendingOffers) return false;
  if (state.personalGoal?.season === state.seasonNumber) return false;
  const events = state.calendar.filter((entry) => entryKind(entry) === 'event');
  return count(events, (entry) => entry.status === 'PLAYED') * 2 < events.length;
}

/** O time está na chave de algum dos seus próximos campeonatos? Meta contra quem você não encontra não vale. */
const crossesPath = (state: PlayerCareerState, orgId: string): boolean =>
  (state.calendar ?? []).some((entry) => entry.status === 'UPCOMING' && sceneEventField(state, entry.index).some((team) => team.orgId === orgId));

/** As três da temporada, uma por dificuldade. O rival mais quente, quando existe, vira a puxada. */
export function goalOptions(state: PlayerCareerState): PersonalGoal[] {
  if (!canPickGoal(state)) return [];
  const rng = createSeededRng(`${state.seed}:personal-goal:${state.seasonNumber}`);
  const open = (draft: Draft): PersonalGoal => ({ ...draft, season: state.seasonNumber, status: 'aberta' });
  // A que você já bateu este ano não vira opção.
  const drafts = draftsOf(state).map(open).filter((goal) => AT_SEASON_END.includes(goal.kind) || valueOf(state, goal) < goal.target);
  const rival = rivalriesOf(state).filter((item) => heatOf(state, item) >= RIVALRY_AT)
    .sort((a, b) => heatOf(state, b) - heatOf(state, a))
    .find((item) => { const org = rivalOrg(state, item.nick); return org && org.id !== state.orgId && crossesPath(state, org.id); });
  const used = new Set<GoalKind>();
  return GOAL_LEVELS.flatMap((level) => {
    const roll = rng();
    const revenge = rival && level === 'puxada' ? open({ kind: 'rival', level, target: 1, nick: rival.nick, text: `Ganhar do time de ${rival.nick}` }) : null;
    const pool = drafts.filter((goal) => goal.level === level && !used.has(goal.kind));
    const picked = revenge && valueOf(state, revenge) < 1 ? revenge : pool[Math.floor(roll * pool.length)];
    if (!picked) return [];
    used.add(picked.kind);
    return [picked];
  });
}

export const pickGoal = (state: PlayerCareerState, goal: PersonalGoal): PlayerCareerState =>
  (goalOptions(state).some((option) => option.kind === goal.kind && option.level === goal.level) ? { ...state, personalGoal: goal } : state);

const cap = (value: number) => Math.max(0, Math.min(100, value));

/** Depois de cada campeonato: a meta que se prova em quadra paga na hora. */
export function checkPersonalGoal(state: PlayerCareerState): { state: PlayerCareerState; line: string | null } {
  const goal = state.personalGoal;
  if (!goal || goal.season !== state.seasonNumber || goal.status !== 'aberta' || AT_SEASON_END.includes(goal.kind)) return { state, line: null };
  if (valueOf(state, goal) < goal.target) return { state, line: null };
  const reward = goalReward(state, goal.level);
  return {
    state: {
      ...state, personalGoal: { ...goal, status: 'cumprida' }, morale: cap((state.morale ?? 60) + reward.morale),
      fame: (state.fame ?? 0) + reward.fame, reputation: cap((state.reputation ?? 50) + reward.reputation)
    },
    line: `${goal.text}. Moral +${reward.morale}, +${reward.fame.toLocaleString('pt-BR')} fãs, reputação +${reward.reputation}.`
  };
}

/** Fecha a meta com a temporada (finishSeason). O que já pagou em quadra não paga de novo. */
export function closePersonalGoal(state: PlayerCareerState, log: SeasonLog): ({ goal: PersonalGoal } & GoalReward) | null {
  const goal = state.personalGoal;
  if (!goal || goal.season !== state.seasonNumber) return null;
  if (goal.status === 'cumprida') return { goal, morale: 0, fame: 0, reputation: 0 };
  const met = goal.kind === 'top20' ? typeof log.hltvRank === 'number' && log.hltvRank <= goal.target
    : goal.kind === 'media' ? log.tournaments.length > 0 && log.seasonRating >= goal.target
    : goal.kind === 'evolucao' ? log.overallAfter - (goal.from ?? log.overallBefore) >= goal.target
    : valueOf(state, goal) >= goal.target;
  return met ? { goal: { ...goal, status: 'cumprida' }, ...goalReward(state, goal.level) } : { goal: { ...goal, status: 'falhou' }, morale: -GOAL_MISS_MORALE, fame: 0, reputation: 0 };
}

export interface GoalProgress { goal: PersonalGoal; /** 0-100. */ fill: number; line: string; tone: 'good' | 'neutral' }

/** O que mostrar da meta escolhida. */
export function goalProgress(state: PlayerCareerState): GoalProgress | null {
  const goal = state.personalGoal;
  if (!goal || goal.season !== state.seasonNumber) return null;
  if (goal.status === 'cumprida') return { goal, fill: 100, line: 'Meta batida. O prêmio já caiu.', tone: 'good' };
  const value = valueOf(state, goal);
  const fill = Math.max(0, Math.min(100, (value / goal.target) * 100));
  if (goal.kind === 'media') {
    const played = resultsOf(state).length > 0;
    const there = played && value >= goal.target;
    return { goal, fill: played ? Math.max(3, Math.min(100, ((value - (goal.target - 0.4)) / 0.4) * 100)) : 0, line: played ? `Você está em ${value.toFixed(2)}. Vale a média no fim do ano.` : 'Vale a média no fim do ano.', tone: there ? 'good' : 'neutral' };
  }
  if (goal.kind === 'top20') return { goal, fill: 0, line: 'O ranking de jogadores fecha no fim do ano.', tone: 'neutral' };
  if (goal.kind === 'evolucao') return { goal, fill, line: `Você subiu ${Math.max(0, value)} de ${goal.target}. Fecha no fim do ano.`, tone: value >= goal.target ? 'good' : 'neutral' };
  if (goal.kind === 'rival') return { goal, fill, line: `Vale qualquer série do ano contra o time de ${goal.nick}.`, tone: 'neutral' };
  return { goal, fill, line: goal.target > 1 ? `${value} de ${goal.target} até agora.` : 'Ainda não veio.', tone: 'neutral' };
}
