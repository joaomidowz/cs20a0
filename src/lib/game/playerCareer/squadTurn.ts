// src/lib/game/playerCareer/squadTurn.ts
// A virada do elenco de um Tier A que cresce: um player de time maior pode topar vir, e um time do topo pode vir atrás do
// parceiro que evoluiu do seu lado. No máximo um de cada por ano, sorteado pela seed: recarregar não muda. A troca é a mesma
// da dupla (friends.ts): quem chega ocupa a vaga de quem vai.
import { createSeededRng } from '../simulation';
import { canonicalOrgId, circuitClock } from './circuit';
import { memberBornFor, memberCatalogOverall, memberNick, memberRoles, orgLanguage, type SceneOrg, type SceneRosterMember } from './data';
import { marketValueUsd, orgOf, type PlayerCareerState } from './engine';
import { duoOf, friendOf, type DuoMove } from './friends';
import { rankOrderAt } from './ranking';
import { RISE } from './rise';
import { coreNicksIn, orgIn, swapFits, unmovableIn, worldRosterIn } from './world';
import { matesOf, membersAt, naturalRoleOf, registerCareerWorld, relationshipOf, synergyBump, teamOrgOf, type SquadMate } from './squad';
import { currentLevelOf } from './tiers';

export interface TurnStar { nick: string; fromId: string; fromName: string; out: string; overall: number; seen?: boolean }
export interface TurnWanted { nick: string; toId: string; toName: string; standIn: string; overall: number; usd: number; points: number; /** O que aconteceu depois da sua resposta. */ end?: 'ficou' | 'saiu' | 'liberado'; seen?: boolean }
export interface SquadTurn { season: number; star?: TurnStar; wanted?: TurnWanted }

/** A estrela só vem para um núcleo que já cresceu (`grown` pontos em média) depois de um ano bom. */
export const STAR = { grown: 3, good: 0.3, great: 0.45, title: 0.1, better: 3, cap: 88, over: 3, age: 31 };
/** O grande só olha para quem evoluiu bastante (`points`) e melhora o time dele em pelo menos `better`. */
export const WANTED = { points: 6, chance: 0.5, top: 10, better: 1 };
/** A venda paga as contas e vira estrutura: quanto cada um que fica evolui. */
export const SALE_GROWTH = 1;
export const STAY = { base: 0.2, bond: 0.4, friend: 0.15, duo: 0.25, max: 0.9 };

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const clamp = (value: number, max = 100) => Math.max(0, Math.min(max, value));
const power = (member: SceneRosterMember) => member.overall ?? memberCatalogOverall(member) ?? 70;
const nickOf = (mate: SquadMate) => mate.player.nickname ?? '';
const rawOf = (mate: SquadMate) => Number(mate.player.overall ?? 70) - synergyBump(mate.relationship);

const withMove = (state: PlayerCareerState, move: DuoMove): PlayerCareerState => ({ ...state, duoMoves: [...(state.duoMoves ?? []), move] });
/** Faz a troca de mentira e confere se ela vale mesmo nos dois times; se não, tudo volta como estava. */
function tryMove(state: PlayerCareerState, move: DuoMove, ok: (next: PlayerCareerState) => boolean): PlayerCareerState | null {
  const next = withMove(state, move);
  registerCareerWorld(next);
  if (ok(next)) return next;
  registerCareerWorld(state);
  return null;
}
const playsHere = (state: PlayerCareerState, nick: string) => matesOf(state).some((mate) => same(nickOf(mate), nick));

/** Os parceiros que o mundo pode mexer: nem quem você trouxe, nem intocável, emprestado ou com elenco garantido. */
function openMates(state: PlayerCareerState, fixed: ReadonlySet<string>): SquadMate[] {
  const own = new Set(membersAt(state).map((member) => member.nick.toLowerCase()));
  return matesOf(state).filter((mate) => nickOf(mate) && !own.has(nickOf(mate).toLowerCase()) && !fixed.has(nickOf(mate).toLowerCase()));
}

function starFor(state: PlayerCareerState, fixed: ReadonlySet<string>): { state: PlayerCareerState; star: TurnStar } | null {
  const last = state.history.at(-1)!;
  const points = Object.values(state.rise?.points ?? {});
  const grown = points.length ? points.reduce((sum, value) => sum + value, 0) / points.length : 0;
  const climbed = Boolean(last.orgChange && last.orgChange.to < last.orgChange.from);
  if (grown < STAR.grown || last.seasonRating < RISE.good || !(last.titles || climbed || last.seasonRating >= RISE.star)) return null;
  const rng = createSeededRng(`${state.seed}:estrela:${state.seasonNumber}:${state.orgId}`);
  if (rng() >= (last.seasonRating >= RISE.star ? STAR.great : STAR.good) + (last.titles ? STAR.title : 0)) return null;
  const { seed, seasonNumber: season } = state;
  const mine = orgOf(state.orgId, state).level;
  const team = teamOrgOf(state);
  const language = team ? orgLanguage(team) : null;
  const order = rankOrderAt(state, circuitClock(state)).filter((id) => canonicalOrgId(id) !== canonicalOrgId(state.orgId)).slice(0, 40)
    .filter((id) => currentLevelOf(state, id) <= Math.max(1, mine - 1));
  // Sai o mais fraco, e nunca um amigo seu.
  const leaving = openMates(state, fixed).filter((mate) => !friendOf(state, nickOf(mate))).sort((a, b) => rawOf(a) - rawOf(b)).slice(0, 2);
  for (const mate of leaving) {
    const role = naturalRoleOf(state, mate);
    const options = order.flatMap((orgId) => {
      const org = orgIn(seed, season, orgId);
      if (!org) return [];
      return worldRosterIn(seed, season, orgId).flatMap((member) => {
        const overall = power(member);
        const born = memberBornFor(member);
        if (!memberRoles(member).includes(role) || fixed.has(memberNick(member).toLowerCase()) || overall < rawOf(mate) + STAR.better || overall > Math.min(STAR.cap, state.overall + STAR.over)) return [];
        if (born === null || state.year - born > STAR.age || !swapFits(seed, season, orgId, memberNick(member), state.orgId, nickOf(mate))) return [];
        // Quem fala o idioma da call vem mais fácil.
        return [{ org, member, overall, pull: rng() + (language && orgLanguage(org as SceneOrg) === language ? 0.5 : 0) }];
      });
    }).sort((a, b) => b.pull - a.pull);
    for (const { org, member, overall } of options.slice(0, 4)) {
      const nick = memberNick(member);
      const next = tryMove(state, { season, nick, standIn: nickOf(mate), fromId: org.id, toId: state.orgId, why: 'estrela' }, (after) => playsHere(after, nick));
      if (next) return { state: next, star: { nick, fromId: org.id, fromName: org.name, out: nickOf(mate), overall } };
    }
  }
  return null;
}

function wantedFor(state: PlayerCareerState, fixed: ReadonlySet<string>, arrived: string | undefined): TurnWanted | null {
  const { seed, seasonNumber: season } = state;
  // Quem escolheu ficar no ano passado tem um ano de sossego.
  if (state.squadTurn?.season === season - 1 && state.squadTurn.wanted?.end === 'ficou') return null;
  const target = openMates(state, fixed).map((mate) => ({ mate, points: state.rise?.points[nickOf(mate).toLowerCase()] ?? 0 }))
    .filter(({ mate, points }) => points >= WANTED.points && !(arrived && same(nickOf(mate), arrived))).sort((a, b) => rawOf(b.mate) - rawOf(a.mate))[0];
  const rng = createSeededRng(`${seed}:assedio-grande:${season}:${state.orgId}`);
  if (!target || rng() >= WANTED.chance) return null;
  const nick = nickOf(target.mate);
  const role = naturalRoleOf(state, target.mate);
  const order = rankOrderAt(state, circuitClock(state));
  const mine = order.findIndex((id) => canonicalOrgId(id) === canonicalOrgId(state.orgId));
  // Só time que está na frente do seu.
  for (const orgId of order.slice(0, Math.min(WANTED.top, mine < 0 ? WANTED.top : mine))) {
    const org = orgIn(seed, season, orgId);
    const weak = org && worldRosterIn(seed, season, orgId).filter((member) => memberRoles(member).includes(role) && !fixed.has(memberNick(member).toLowerCase())).sort((a, b) => power(a) - power(b))[0];
    if (!org || !weak || rawOf(target.mate) < power(weak) + WANTED.better || !swapFits(seed, season, state.orgId, nick, orgId, memberNick(weak))) continue;
    const overall = Math.round(rawOf(target.mate));
    const move = leaveMove(state, { nick, toId: org.id, standIn: memberNick(weak), points: target.points });
    if (!tryMove(state, move, (after) => !playsHere(after, nick) && playsHere(after, move.standIn))) continue;
    registerCareerWorld(state);
    return { nick, toId: org.id, toName: org.name, standIn: move.standIn, overall, usd: marketValueUsd(overall), points: target.points };
  }
  return null;
}
/** Quem sai leva o que evoluiu do seu lado. */
const leaveMove = (state: PlayerCareerState, wanted: Pick<TurnWanted, 'nick' | 'toId' | 'standIn' | 'points'>): DuoMove =>
  ({ season: state.seasonNumber, nick: wanted.nick, standIn: wanted.standIn, fromId: state.orgId, toId: wanted.toId, why: 'grande', rise: wanted.points });

/** Roda uma vez, com a temporada recém-aberta. Só vale num time que subiu com você no ano passado. */
export function turnSquad(state: PlayerCareerState): PlayerCareerState {
  const last = state.history.at(-1);
  if (state.status !== 'ACTIVE' || !state.calendar || state.squadTurn?.season === state.seasonNumber || state.rise?.orgId !== state.orgId || last?.orgId !== state.orgId) return state;
  registerCareerWorld(state);
  const fixed = new Set([...unmovableIn(state.seed, state.seasonNumber), ...coreNicksIn(state.seed, state.seasonNumber, state.orgId).map((nick) => nick.toLowerCase())]);
  const came = starFor(state, fixed);
  const base = came?.state ?? state;
  const wanted = wantedFor(base, fixed, came?.star.nick);
  return came || wanted ? { ...base, squadTurn: { season: state.seasonNumber, ...(came ? { star: came.star } : {}), ...(wanted ? { wanted } : {}) } } : state;
}

/** O que a tela mostra agora: a proposta sem resposta, ou a novidade que você ainda não viu. */
export function turnWaiting(state: PlayerCareerState): 'estrela' | 'grande' | 'fim' | null {
  const turn = state.squadTurn;
  if (!turn || turn.season !== state.seasonNumber || !state.calendar) return null;
  if (turn.star && !turn.star.seen) return 'estrela';
  if (turn.wanted && !turn.wanted.seen) return turn.wanted.end ? 'fim' : 'grande';
  return null;
}
export function seeTurn(state: PlayerCareerState): PlayerCareerState {
  const what = turnWaiting(state);
  const turn = state.squadTurn!;
  if (what === 'estrela') return { ...state, squadTurn: { ...turn, star: { ...turn.star!, seen: true } } };
  return what === 'fim' ? { ...state, squadTurn: { ...turn, wanted: { ...turn.wanted!, seen: true } } } : state;
}

const mateNamed = (state: PlayerCareerState, nick: string) => matesOf(state).find((mate) => same(nickOf(mate), nick));
/** Quanto ele tende a te ouvir: a relação, a amizade e a dupla. */
export function stayChance(state: PlayerCareerState): number {
  const nick = state.squadTurn?.wanted?.nick ?? '';
  const mate = mateNamed(state, nick);
  if (!mate) return 0;
  const duo = duoOf(state);
  const close = duo && same(duo.nick, nick) ? STAY.duo : friendOf(state, nick) ? STAY.friend : 0;
  return Math.min(STAY.max, STAY.base + (relationshipOf(state, mate.player.id) / 100) * STAY.bond + close);
}
/** Você pede para ele ficar, ou deixa ir. Uma resposta só. */
export function answerWanted(state: PlayerCareerState, ask: boolean): PlayerCareerState {
  const wanted = state.squadTurn?.wanted;
  if (turnWaiting(state) !== 'grande' || !wanted) return state;
  const end = (value: NonNullable<TurnWanted['end']>) => ({ squadTurn: { ...state.squadTurn!, wanted: { ...wanted, end: value } } });
  const mate = mateNamed(state, wanted.nick);
  if (ask && mate && createSeededRng(`${state.seed}:fica:${state.seasonNumber}:${wanted.nick.toLowerCase()}`)() < stayChance(state)) {
    return { ...state, ...end('ficou'), morale: clamp((state.morale ?? 60) + 3), relationships: { ...state.relationships, [mate.player.id]: clamp(relationshipOf(state, mate.player.id) + 5) } };
  }
  // Liberado por você, ele sai grato: a amizade cresce.
  const friends = ask || !state.friends ? state.friends : state.friends.map((friend) => (same(friend.nick, wanted.nick) ? { ...friend, bond: clamp(friend.bond + 8) } : friend));
  const rise = state.rise && { ...state.rise, points: Object.fromEntries(Object.entries(state.rise.points).map(([nick, points]) => [nick, same(nick, wanted.nick) ? points : Math.min(RISE.max, points + SALE_GROWTH)])) };
  const next = withMove({ ...state, ...(rise ? { rise } : {}), ...end(ask ? 'saiu' : 'liberado'), ...(friends ? { friends } : {}), morale: clamp((state.morale ?? 60) - (ask ? 3 : 0)) }, leaveMove(state, wanted));
  registerCareerWorld(next);
  return next;
}
