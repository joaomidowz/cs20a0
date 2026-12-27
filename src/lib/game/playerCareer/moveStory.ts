// src/lib/game/playerCareer/moveStory.ts
// Por que alguém mudou de time, só com fato desta carreira: o boato que corria, a fase, o contrato e o ranking dos dois
// times. Sem fato, o texto diz que foi uma troca direta: nada é inventado, e nome real nunca ganha motivo pessoal.
import { circuitFromOf, worldResultsUntil, type CircuitClock } from './circuit';
import { flopStage, majorFall } from './upsets';
import { memberBirthYear, memberNick, memberRoles, type SceneRosterMember } from './data';
import { diaryAt, livingAt, monthOfAt, entryAt, SLUMPS } from './diary';
import type { PlayerCareerState } from './engine';
import { rankOrderAt } from './ranking';
import { MID_YEAR_MONTH, npcContractIn, rosterIn, yearOfSeason } from './world';

export interface MoveRef {
  nick: string;
  season: number;
  fromId: string | null;
  toId: string | null;
  /** Quem fez o caminho contrário. */
  with?: string;
  /** Mês da janela do meio do ano (sem: na virada). */
  month?: number;
}
export interface MoveReason { label: string; text: string }
export interface MoveStory { reasons: MoveReason[]; text: string; numbers: Array<[string, string]> }

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const ROLE: Record<string, string> = { awper: 'AWPer', entry: 'Entry', igl: 'IGL', lurker: 'Lurker', rifler: 'Rifler', support: 'Suporte' };
/** Até que posição o ranking serve de motivo: lá embaixo a posição balança sozinha. */
const RANK_MATTERS = 80;
/** Até que posição ficar fora do mata-mata do Major é uma decepção. */
const FALL_MATTERS = 16;
/** Queda ou salto que conta: 6 posições, ou mais quanto mais longe do topo. */
const farApart = (from: number, to: number) => Math.abs(to - from) >= Math.max(6, Math.round(Math.min(from, to) * 0.4));

/** Diferença de overall e de idade entre os dois que já explica a troca. */
const STRONGER = 3;
const YOUNGER = 6;

const ranksCache = new WeakMap<string[], Map<string, number>>();
function rankAt(state: PlayerCareerState, at: CircuitClock, orgId: string): number | null {
  const order = rankOrderAt(state, at);
  let ranks = ranksCache.get(order);
  if (!ranks) ranksCache.set(order, (ranks = new Map(order.map((id, index) => [id, index + 1]))));
  return ranks.get(orgId) ?? null;
}

/** O que se sabia antes do negócio, do motivo mais forte ao mais fraco. */
export function moveReasons(state: PlayerCareerState, move: MoveRef, nameOf: (orgId: string) => string): { reasons: MoveReason[]; member: SceneRosterMember | null; partner: SceneRosterMember | null; ranks: [number | null, number | null] } {
  const july = move.month !== undefined;
  const before: CircuitClock = july ? { season: move.season, month: MID_YEAR_MONTH } : { season: move.season - 1, month: 12 };
  const reasons: MoveReason[] = [];
  const from = move.fromId;
  const to = move.toId;
  if (before.season < 1) return { reasons, member: null, partner: null, ranks: [null, null] };
  const playing = (orgId: string | null, nick: string | undefined) => (orgId && nick ? rosterIn(state.seed, before.season, orgId, before.month).find((entry) => memberNick(entry) === nick) ?? null : null);
  const member = playing(from, move.nick);
  // Só na troca de titular por titular os dois se comparam.
  const partner = to ? playing(to, move.with) : null;
  const log = state.diary?.log ?? [];

  const rumour = log.filter((entry) => entry.k === 'boato' && entry.b === 'troca' && [entry.n, entry.w].includes(move.nick) && [entry.o, entry.t].includes(from ?? '') && [entry.o, entry.t].includes(to ?? '') && entryAt(entry) < diaryAt(move.season, move.month ?? 1)).at(-1);
  if (rumour) reasons.push({ label: 'Boato confirmado', text: `O boato corria desde ${MONTHS[monthOfAt(entryAt(rumour)) - 1]}.` });

  const phase = livingAt(log, diaryAt(before.season, before.month)).players.get(move.nick.toLowerCase());
  if (from && phase && SLUMPS.has(phase.k) && phase.o === from) reasons.push({ label: 'Fase ruim', text: `${move.nick} rendia abaixo do normal na ${nameOf(from)}.` });

  if (from && member && npcContractIn(state.seed, before.season, member)?.until === before.season) reasons.push({ label: 'Contrato no fim', text: `O contrato com a ${nameOf(from)} ${july ? 'acaba neste ano' : 'acabou no fim do ano'}.` });

  // Sem circuito naquela temporada (save antigo) o ranking não sabe voltar no tempo.
  const known = before.season >= circuitFromOf(state);
  const ranks: [number | null, number | null] = known ? [from ? rankAt(state, before, from) : null, to ? rankAt(state, before, to) : null] : [null, null];
  if (known) {
    // A derrota no Major vem antes da queda no ranking: é dela que todo mundo lembra.
    const results = worldResultsUntil(state, before.season, before.month);
    for (const [orgId, now, text] of [[to, ranks[1], 'foi buscar reforço'], [from, ranks[0], 'mexeu no time']] as const) {
      const fall = orgId && now && now <= FALL_MATTERS ? majorFall(results, orgId, before) : null;
      if (fall) { reasons.push({ label: 'Queda no Major', text: `A ${nameOf(orgId!)} parou ${flopStage('Major', fall.place)} do ${fall.name} e ${text}.` }); break; }
    }
    const start: CircuitClock = { season: before.season, month: 0 };
    const fell = (orgId: string | null, now: number | null) => {
      const was = orgId ? rankAt(state, start, orgId) : null;
      return was && now && now > was && was <= RANK_MATTERS && farApart(was, now) ? was : null;
    };
    const since = july ? 'desde janeiro' : 'no ano';
    const fromWas = fell(from, ranks[0]);
    const toWas = fell(to, ranks[1]);
    if (toWas) reasons.push({ label: 'Reforço para reagir', text: `A ${nameOf(to!)} caiu do ${toWas}º para o ${ranks[1]}º lugar ${since} e foi atrás de mudança.` });
    if (fromWas) reasons.push({ label: 'Time em queda', text: `A ${nameOf(from!)} caiu do ${fromWas}º para o ${ranks[0]}º lugar ${since} e mexeu no time.` });
    if (ranks[0] && ranks[1] && Math.min(ranks[0], ranks[1]) <= RANK_MATTERS && farApart(ranks[0], ranks[1])) {
      reasons.push({ label: ranks[1] < ranks[0] ? 'Sobe no ranking' : 'Desce no ranking', text: `Sai do ${ranks[0]}º para o ${ranks[1]}º time do mundo.` });
    }
  }
  if (from && to && member && partner && member.overall !== undefined && partner.overall !== undefined) {
    const gain = Math.round(member.overall) - Math.round(partner.overall);
    const [team, better] = gain > 0 ? [to, move.nick] : [from, move.with!];
    if (Math.abs(gain) >= STRONGER) reasons.push({ label: 'Mais força na função', text: `A ${nameOf(team)} ganha ${Math.abs(gain)} pontos de overall na função com ${better}.` });
  }
  const [born, partnerBorn] = [member && memberBirthYear(member), partner && memberBirthYear(partner)];
  if (from && to && born && partnerBorn && Math.abs(born - partnerBorn) >= YOUNGER) {
    const [team, young, age, former, old] = born > partnerBorn ? [to, move.nick, born, move.with!, partnerBorn] : [from, move.with!, partnerBorn, move.nick, born];
    const year = yearOfSeason(move.season);
    reasons.push({ label: 'Renovação', text: `A ${nameOf(team)} fica mais jovem: ${young}, de ${year - age} anos, no lugar de ${former}, de ${year - old}.` });
  }
  return { reasons, member, partner, ranks };
}

/** A notícia inteira de uma troca: a janela, até dois motivos e quem veio no lugar. */
export function moveStory(state: PlayerCareerState, move: MoveRef, nameOf: (orgId: string) => string): MoveStory {
  const { reasons, member, partner, ranks } = moveReasons(state, move, nameOf);
  const role = member ? ROLE[memberRoles(member)[0]] : undefined;
  const opening = move.month !== undefined ? 'Negócio da janela de julho.' : 'Negócio da virada do ano.';
  const why = reasons.length ? reasons.slice(0, 2).map((reason) => reason.text).join(' ') : 'Foi uma troca direta, um pelo outro na mesma função.';
  return {
    reasons,
    text: [opening, why, ...(move.with ? [`${move.with} faz o caminho contrário.`] : [])].join(' '),
    numbers: [
      ['Motivo', reasons[0]?.label ?? 'Troca direta'],
      ...(move.fromId ? [['Saiu de', nameOf(move.fromId)] as [string, string]] : []),
      ...(move.toId ? [['Foi para', nameOf(move.toId)] as [string, string]] : []),
      ...(move.with ? [['Em troca', move.with] as [string, string]] : []),
      ...(role ? [['Função', role] as [string, string]] : []),
      ...(member?.overall !== undefined ? [['Overall', String(Math.round(member.overall))] as [string, string]] : []),
      ...(partner?.overall !== undefined ? [[`Overall de ${move.with}`, String(Math.round(partner.overall))] as [string, string]] : []),
      ...(ranks[0] && ranks[1] ? [['Ranking dos times', `${ranks[0]}º e ${ranks[1]}º`] as [string, string]] : [])
    ]
  };
}
