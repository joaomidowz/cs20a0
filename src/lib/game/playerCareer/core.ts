// src/lib/game/playerCareer/core.ts
// Os intocáveis de um time: até três nomes em volta de quem o elenco é montado (world.ts). Você também pode virar um: com
// tempo de casa, entre os melhores do time e com a confiança do coach, ou no meio de uma dinastia.
import { eraNow } from './cohesion';
import type { PlayerCareerState } from './engine';
import { lifeOf } from './life';
import { matesOf } from './squad';
import { CORE_LIMIT, coreNicksIn, loansIn } from './world';
import { currentLevelOf } from './tiers';
import { teamNameOf } from './startScene';

export const CORE_YOU = { seasons: 2, top: 3, trust: 60 };
/** O que muda para você: a folga a mais antes de rescindirem, e o peso na conversa sobre o elenco. */
export const CORE_PERKS = { margin: 0.06, voice: 0.12, mate: 0.2 };

const seasonsHere = (state: PlayerCareerState): number => {
  let season = state.seasonNumber;
  while (state.history.find((log) => log.seasonNumber === season - 1)?.orgId === state.orgId) season -= 1;
  return state.seasonNumber - season + 1;
};

export interface CoreStatus {
  on: boolean;
  /** O que já tem e o que falta, para a tela. */
  steps: Array<{ label: string; done: boolean }>;
}

/** Você é intocável no seu time? null: a regra não vale aqui (sem time, save que ainda não virou o ano ou time menor). */
export function yourCore(state: PlayerCareerState): CoreStatus | null {
  if (state.orgId === 'lan-house' || state.basesFrom === undefined || state.basesFrom > state.seasonNumber || !CORE_LIMIT[currentLevelOf(state, state.orgId)]) return null;
  const mates = matesOf(state).map((mate) => Number(mate.player.overall ?? 70));
  const place = mates.filter((overall) => overall > state.overall).length + 1;
  const steps = [
    { label: `No time pela ${CORE_YOU.seasons}ª temporada`, done: seasonsHere(state) >= CORE_YOU.seasons },
    { label: `Entre os ${CORE_YOU.top} melhores do elenco`, done: place <= CORE_YOU.top },
    { label: `Confiança do coach em ${CORE_YOU.trust}`, done: lifeOf(state).coachTrust >= CORE_YOU.trust }
  ];
  return { on: steps.every((step) => step.done) || eraNow(state)?.orgId === state.orgId, steps };
}
export const youAreCore = (state: PlayerCareerState): boolean => yourCore(state)?.on ?? false;

export interface TeamTag { nick: string; tag: 'Intocável' | 'Emprestado'; text: string }

/** As etiquetas de um time: os intocáveis (você também, se for) e quem joga emprestado, com o dono. */
export function teamTags(state: PlayerCareerState, orgId: string, month?: number): TeamTag[] {
  const own = orgId === state.orgId;
  // No seu time só conta quem joga com você: a sua vaga era de alguém que pode ter sido um deles.
  const mates = own ? new Set(matesOf(state).map((mate) => mate.player.nickname)) : null;
  const core = coreNicksIn(state.seed, state.seasonNumber, orgId, month).filter((nick) => !mates || mates.has(nick));
  const loans = loansIn(state.seed, state.seasonNumber).filter((loan) => loan.toId === orgId && (!mates || mates.has(loan.nick)));
  return [
    ...(own && youAreCore(state) ? [{ nick: state.nick, tag: 'Intocável' as const, text: 'O time é montado em volta de você.' }] : []),
    ...core.map((nick) => ({ nick, tag: 'Intocável' as const, text: 'O time é montado em volta dele.' })),
    ...loans.map((loan) => ({ nick: loan.nick, tag: 'Emprestado' as const, text: `É da ${teamNameOf(loan.academyId, { seed: state.seed, season: state.seasonNumber, month: 1 }) ?? 'base de outro time'} e joga aqui até o fim do ano.` }))
  ];
}
