// src/lib/game/playerCareer/teamRead.ts
// A leitura de jogo de um time: quem estuda o adversário e prepara o plano. O IGL pesa mais, depois o coach; no seu time você
// também ajuda. É ela que decide se o estudo de vocês pega, e se um time sai da fase ruim e muda o jogo quando fica lido.
// Por isso o melhor time do mundo muda de mão: troca o IGL ou o coach, e a leitura vai junto.
import { coachOfOrg } from './coaches';
import { callingOf, memberCalling, memberNick, memberRoles, rosterBySlot, type SceneRosterMember } from './data';
import type { PlayerCareerState, PlayerRole } from './engine';
import { careerMonth } from './mapRotation';
import { careerCoachOf, matesOf, teamOrgOf } from './squad';
import { orgIn } from './world';

/** `weight`: o peso do IGL e do coach num time da cena; `mine`: o do IGL, do coach e o seu no seu time. `center` e `span`: a
 *  nota de um time comum do topo, e quanto acima ou abaixo dela o efeito fica inteiro. */
export const READ = { weight: { igl: 0.6, coach: 0.4 }, mine: { igl: 0.5, coach: 0.3, you: 0.2 }, center: 89, span: 9, noIgl: 72, noCoach: 70 };
/** O que a leitura muda. `phase`: a chance que passa da baixa para a alta (ou o contrário) na troca de fase. `fresh`: quanto a
 *  chance de mudar o jogo cresce. `study`: quanto do estudo dos outros o time desvia. `hit`: a chance a mais de o estudo de
 *  vocês pegar em cheio. `dodge`: a chance a mais de o rival bem lido ter mudado o jogo. */
export const READ_EDGE = { phase: 0.12, fresh: 0.6, study: 0.2, hit: 0.15, dodge: 0.08 };
export interface TeamRead { igl: string | null; iglValue: number; coach: string | null; coachValue: number; /** Só no seu time. */ you?: number; score: number; /** De -1 (mal lido) a 1. */ edge: number }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const edgeOf = (score: number): number => clamp((score - READ.center) / READ.span, -1, 1);

const SLOT: readonly PlayerRole[] = ['igl', 'awper', 'entry', 'lurker', 'support'];
const callerOf = (roster: SceneRosterMember[] | undefined, org: Parameters<typeof rosterBySlot>[0] | null): SceneRosterMember | null => {
  const member = org && roster?.length ? rosterBySlot(org, SLOT)[0] : undefined;
  return member && memberRoles(member).includes('igl') ? member : null;
};

/** A leitura de um time da cena naquele mês. */
export function teamReadOf(seed: string, season: number, orgId: string, month: number): TeamRead {
  const org = orgIn(seed, season, orgId, month) ?? null;
  const caller = callerOf(org?.roster, org);
  const coach = coachOfOrg(seed, season, org?.id ?? orgId);
  const iglValue = caller ? memberCalling(caller) : READ.noIgl;
  const coachValue = coach?.tactics ?? READ.noCoach;
  const score = iglValue * READ.weight.igl + coachValue * READ.weight.coach;
  return { igl: caller ? memberNick(caller) : null, iglValue, coach: coach?.name ?? null, coachValue, score, edge: edgeOf(score) };
}

/** A leitura do seu time: o IGL, o coach e você. Sendo o IGL, a sua parte soma com a dele. */
export function myReadOf(state: PlayerCareerState): TeamRead {
  const you = clamp(state.overall + (state.role === 'igl' ? 8 : -4) + (state.trained?.igl ?? 0), 40, 99);
  const coach = careerCoachOf(state);
  const coachValue = coach?.tactics ?? READ.noCoach;
  const mate = state.role === 'igl' ? null : matesOf(state).find(({ player }) => player.role === 'igl')?.player ?? null;
  const nick = mate?.nickname ?? null;
  const known = nick !== null && ((teamOrgOf(state, careerMonth(state))?.roster ?? []).some((member) => memberNick(member) === nick && memberRoles(member).includes('igl'))
    || (state.careerMembers ?? []).some((member) => member.nick === nick && member.role === 'igl'));
  const iglValue = state.role === 'igl' ? you : known ? callingOf(mate!.baseId, Number(mate!.overall ?? 70)) : READ.noIgl;
  const score = iglValue * READ.mine.igl + coachValue * READ.mine.coach + you * READ.mine.you;
  return { igl: state.role === 'igl' ? state.nick : known ? nick : null, iglValue, coach: coach?.name ?? null, coachValue, you, score, edge: edgeOf(score) };
}
