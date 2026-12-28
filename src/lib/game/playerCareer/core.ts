// src/lib/game/playerCareer/core.ts
// O core de um time: os nomes em volta de quem o elenco é montado. Elite e Tier S seguram os deles (world.ts); do Tier A para
// baixo o clube também tem o seu, mas vende se a proposta for boa: o dinheiro mantém o time de pé. Você também pode virar um: com
// tempo de casa, entre os melhores do time e com a confiança do coach, ou no meio de uma dinastia.
import { eraNow } from './cohesion';
import type { PlayerCareerState } from './engine';
import { lifeOf } from './life';
import { matesOf } from './squad';
import { memberCatalogOverall } from './data';
import { CORE_LIMIT, coreNicksIn, loansIn, worldRosterIn } from './world';
import { baseLevelOf, currentLevelOf } from './tiers';
import { teamNameOf } from './startScene';

export const CORE_YOU = { seasons: 2, top: 3, trust: 60 };
/** O que muda para você: a folga a mais antes de rescindirem, e o peso na conversa sobre o elenco. */
export const CORE_PERKS = { margin: 0.06, voice: 0.12, mate: 0.2 };

/** Quantos nomes tem o core de um clube que vende, por nível (Tier A, B e daí para baixo). */
const SMALL_CORE: Record<number, number> = { 2: 2, 3: 2, 4: 1, 5: 1 };
/** O clube segura o core (Elite e Tier S do catálogo) ou vende se a proposta for boa? */
export const holdsCore = (orgId: string): boolean => Boolean(CORE_LIMIT[baseLevelOf(orgId)]);

/** O core do time na temporada (nicks). No clube que vende são os mais fortes que já estavam lá no ano passado: o mercado
 *  leva qualquer um deles como sempre levou. */
export function coreOf(state: Pick<PlayerCareerState, 'seed' | 'seasonNumber' | 'basesFrom'>, orgId: string, month?: number): string[] {
  const { seed, seasonNumber: season } = state;
  if (holdsCore(orgId)) return coreNicksIn(seed, season, orgId, month);
  if (orgId === 'lan-house' || state.basesFrom === undefined || state.basesFrom > season + 1) return [];
  const before = new Set(worldRosterIn(seed, Math.max(1, season - 1), orgId).map((member) => member.nick.toLowerCase()));
  return worldRosterIn(seed, season, orgId, month).filter((member) => !member.careerMade && before.has(member.nick.toLowerCase()))
    .map((member) => ({ nick: member.nick, overall: member.overall ?? memberCatalogOverall(member) ?? 0 }))
    .sort((a, b) => b.overall - a.overall).slice(0, SMALL_CORE[baseLevelOf(orgId)] ?? 1).map((member) => member.nick);
}

const seasonsHere = (state: PlayerCareerState): number => {
  let season = state.seasonNumber;
  while (state.history.find((log) => log.seasonNumber === season - 1)?.orgId === state.orgId) season -= 1;
  return state.seasonNumber - season + 1;
};

export interface CoreStatus {
  on: boolean;
  /** O clube te segura (time grande) ou ainda pode te vender. */
  held: boolean;
  /** O que já tem e o que falta, para a tela. */
  steps: Array<{ label: string; done: boolean }>;
}

/** Você é intocável no seu time? null: a regra não vale aqui (sem time ou save que ainda não virou o ano). */
export function yourCore(state: PlayerCareerState): CoreStatus | null {
  if (state.orgId === 'lan-house' || state.basesFrom === undefined || state.basesFrom > state.seasonNumber) return null;
  const mates = matesOf(state).map((mate) => Number(mate.player.overall ?? 70));
  const place = mates.filter((overall) => overall > state.overall).length + 1;
  const steps = [
    { label: `No time pela ${CORE_YOU.seasons}ª temporada`, done: seasonsHere(state) >= CORE_YOU.seasons },
    { label: `Entre os ${CORE_YOU.top} melhores do elenco`, done: place <= CORE_YOU.top },
    { label: `Confiança do coach em ${CORE_YOU.trust}`, done: lifeOf(state).coachTrust >= CORE_YOU.trust }
  ];
  return { on: steps.every((step) => step.done) || eraNow(state)?.orgId === state.orgId, held: Boolean(CORE_LIMIT[currentLevelOf(state, state.orgId)]), steps };
}
export const youAreCore = (state: PlayerCareerState): boolean => yourCore(state)?.on ?? false;
/** Só o clube grande se recusa a te vender. */
export const clubKeepsYou = (state: PlayerCareerState): boolean => { const core = yourCore(state); return Boolean(core?.on && core.held); };

export interface TeamTag { nick: string; tag: 'Intocável' | 'Emprestado'; text: string }

/** As etiquetas de um time: os intocáveis (você também, se for) e quem joga emprestado, com o dono. */
export function teamTags(state: PlayerCareerState, orgId: string, month?: number): TeamTag[] {
  const own = orgId === state.orgId;
  // No seu time só conta quem joga com você: a sua vaga era de alguém que pode ter sido um deles.
  const mates = own ? new Set(matesOf(state).map((mate) => mate.player.nickname)) : null;
  const core = coreOf(state, orgId, month).filter((nick) => !mates || mates.has(nick));
  const loans = loansIn(state.seed, state.seasonNumber).filter((loan) => loan.toId === orgId && (!mates || mates.has(loan.nick)));
  return [
    ...(own && youAreCore(state) ? [{ nick: state.nick, tag: 'Intocável' as const, text: 'O time é montado em volta de você.' }] : []),
    ...core.map((nick) => ({ nick, tag: 'Intocável' as const, text: 'O time é montado em volta dele.' })),
    ...loans.map((loan) => ({ nick: loan.nick, tag: 'Emprestado' as const, text: `É da ${teamNameOf(loan.academyId, { seed: state.seed, season: state.seasonNumber, month: 1 }) ?? 'base de outro time'} e joga aqui até o fim do ano.` }))
  ];
}

/** Os ícones das cartas: quem é a estrela, quem é do core, quem chama, quem joga de AWP e quem está emprestado. */
export type Mark = 'estrela' | 'core' | 'igl' | 'awp' | 'emprestado';
export const MARKS: Record<Mark, { label: string; text: string }> = {
  estrela: { label: 'Estrela', text: 'O maior overall do time.' },
  core: { label: 'Core', text: 'O clube monta o time em volta.' },
  igl: { label: 'IGL', text: 'Quem chama as jogadas.' },
  awp: { label: 'AWPer', text: 'Quem joga de AWP.' },
  emprestado: { label: 'Emprestado', text: 'Volta para o time dele no fim do ano.' }
};

/** Os ícones de cada um dos cinco, pelo nick em minúsculas, sempre na mesma ordem. */
export function squadMarks(state: PlayerCareerState, orgId: string, five: Array<{ nickname?: string | null; overall?: number | null; firepower?: number | null; role?: string | null }>): Record<string, Mark[]> {
  const tags = teamTags(state, orgId);
  const tagged = (tag: TeamTag['tag'], nick: string) => tags.some((entry) => entry.tag === tag && entry.nick.toLowerCase() === nick);
  const best = [...five].sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0) || (b.firepower ?? 0) - (a.firepower ?? 0));
  const star = best[0];
  // Quem era do core de outro time e chegou no meio do ano ainda conta lá: aqui aparecem no máximo os três mais fortes.
  const core = new Set(best.filter((player) => tagged('Intocável', (player.nickname ?? '').toLowerCase())).slice(0, CORE_LIMIT[0]));
  return Object.fromEntries(five.filter((player) => player.nickname).map((player) => {
    const nick = player.nickname!.toLowerCase();
    return [nick, [
      ...(player === star ? ['estrela' as const] : []),
      ...(core.has(player) ? ['core' as const] : []),
      ...(player.role === 'igl' ? ['igl' as const] : []),
      ...(player.role === 'awper' ? ['awp' as const] : []),
      ...(tagged('Emprestado', nick) ? ['emprestado' as const] : [])
    ]];
  }));
}
