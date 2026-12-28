// src/lib/game/playerCareer/friends.ts
// Amigos do cenário: nascem de parceiro com relação alta ou de quem você treina e conversa fora do time. Continuam depois
// da troca de time. Um deles pode ser a sua dupla: dá para pedir que ele vá junto numa proposta (o time aceita se tem vaga
// da função dele e se ele tem nível), e jogando juntos vocês rendem um pouco mais.
import { createSeededRng } from '../simulation';
import { memberCatalogOverall, memberNick, memberRoles, openSeatsOf } from './data';
import { acceptMove, acceptOffer, levelIn, seatToTake, type CareerOffer, type PlayerCareerState, type PlayerRole, type TournamentResult } from './engine';
import { overallNeeded } from './offers';
import { matesOf, membersAt, registerCareerWorld, relationshipOf, trainingWindowOf } from './squad';
import { orgIn, slotOfNick, topFive, worldOrgOfNick } from './world';

export interface Friend {
  nick: string; role: string;
  /** 0 a 100. */
  bond: number;
  since: number;
  origin: 'mate' | 'outside';
  duo?: boolean;
  /** Séries entre os times quando vocês estavam em lados diferentes: suas vitórias e as dele. */
  wins: number; losses: number;
  /** Semana em que vocês jogaram juntos pela última vez. */
  played?: string;
}
/** A dupla no lugar de `standIn`, que vai para o time de onde ela saiu. */
export interface DuoMove {
  season: number; nick: string; standIn: string; fromId: string; toId: string; late?: boolean;
  /** Não é a dupla: a estrela que veio, ou o parceiro que um grande levou (squadTurn.ts), com o que ele evoluiu do seu lado. */
  why?: 'estrela' | 'grande'; rise?: number;
}
/** A resposta do time quando você pede para a dupla ir junto. */
export interface OfferDuo { nick: string; ok: boolean; standIn?: string; why?: 'vaga' | 'nivel' | 'recusou' | 'identidade' }

export const MAX_FRIENDS = 6;
/** Relação que faz de um parceiro um amigo, e a amizade que permite escolher a dupla. */
export const FRIEND_AT = 80;
export const DUO_AT = 70;
/** Chance de quem você treinou ou conversou virar amigo. */
export const CONTACT_FRIEND = 0.4;
/** Força de time que a dupla dá jogando junto. */
export const DUO_EDGE = 0.4;
const PLAY = { bond: 4, morale: 2, fatigue: 3 };
const LOW_MORALE = 45;
const LIFT = 4;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const clamp = (value: number) => Math.max(0, Math.min(100, value));

export const friendsOf = (state: PlayerCareerState): Friend[] => state.friends ?? [];
export const friendOf = (state: PlayerCareerState, nick: string): Friend | null => friendsOf(state).find((friend) => same(friend.nick, nick)) ?? null;
export const duoOf = (state: PlayerCareerState): Friend | null => friendsOf(state).find((friend) => friend.duo) ?? null;

/** Entra na lista; cheia, sai o mais distante (nunca a dupla). */
function withFriend(state: PlayerCareerState, friend: Friend): PlayerCareerState {
  const others = friendsOf(state).filter((other) => !same(other.nick, friend.nick)).sort((a, b) => Number(b.duo ?? false) - Number(a.duo ?? false) || b.bond - a.bond).slice(0, MAX_FRIENDS - 1);
  return { ...state, friends: [...others, friend] };
}

const isRival = (state: PlayerCareerState, nick: string) => (state.rivalries ?? []).some((rivalry) => !rivalry.over && same(rivalry.nick, nick));

/** Treino ou conversa com alguém de fora: pode virar amizade, e com quem já é amigo ela cresce. */
export function meetContact(state: PlayerCareerState, nick: string, role: string, window: string): { state: PlayerCareerState; line: string | null } {
  const known = friendOf(state, nick);
  if (known) return { state: withFriend(state, { ...known, bond: clamp(known.bond + 6) }), line: null };
  if (isRival(state, nick) || createSeededRng(`${state.seed}:amigo:${window}:${nick.toLowerCase()}`)() >= CONTACT_FRIEND) return { state, line: null };
  return { state: withFriend(state, { nick, role, bond: 50, since: state.year, origin: 'outside', wins: 0, losses: 0 }), line: `${nick} virou seu amigo.` };
}

/** Uma vez por semana, com um amigo: moral, amizade e um pouco de cansaço. */
export const canPlayTogether = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  return Boolean(window && !friendsOf(state).some((friend) => friend.played === window));
};
export function playTogether(state: PlayerCareerState, nick: string): { state: PlayerCareerState; line: string } {
  const friend = friendOf(state, nick);
  const window = trainingWindowOf(state);
  if (!friend || !window || !canPlayTogether(state)) return { state, line: 'Vocês já jogaram juntos nesta semana.' };
  const next = withFriend(state, { ...friend, bond: clamp(friend.bond + PLAY.bond), played: window });
  return {
    state: { ...next, morale: clamp((state.morale ?? 60) + PLAY.morale), fatigue: clamp((state.fatigue ?? 0) + PLAY.fatigue) },
    line: `Noite de FACEIT com ${friend.nick}: moral +${PLAY.morale}, amizade +${PLAY.bond}, cansaço +${PLAY.fatigue}.`
  };
}

/** Escolhe (ou desfaz) a dupla. Uma de cada vez. */
export function chooseDuo(state: PlayerCareerState, nick: string): PlayerCareerState {
  const friend = friendOf(state, nick);
  if (!friend || (!friend.duo && friend.bond < DUO_AT)) return state;
  return { ...state, friends: friendsOf(state).map((other) => ({ ...other, duo: same(other.nick, nick) && !friend.duo ? true : undefined })) };
}

/** A dupla está no seu time agora? */
export const duoTogether = (state: PlayerCareerState): boolean => {
  const duo = duoOf(state);
  return Boolean(duo && matesOf(state).some((mate) => same(mate.player.nickname ?? '', duo.nick)));
};

/** Amigo que chegou ao time já chega próximo: a relação nasce da amizade, não do sorteio. */
export function placeFriends(state: PlayerCareerState): PlayerCareerState {
  if (!friendsOf(state).length) return state;
  const relationships = { ...(state.relationships ?? {}) };
  let changed = false;
  for (const mate of matesOf(state)) {
    const friend = friendOf(state, mate.player.nickname ?? '');
    if (!friend || relationships[mate.player.id] !== undefined) continue;
    relationships[mate.player.id] = Math.max(friend.bond, relationshipOf(state, mate.player.id));
    changed = true;
  }
  return changed ? { ...state, relationships } : state;
}

/** Depois do campeonato: parceiro muito próximo vira amigo, o amigo do outro lado entra no placar e, na fase ruim, um deles liga. */
export function trackFriends(state: PlayerCareerState, result: TournamentResult): { state: PlayerCareerState; lines: string[] } {
  const lines: string[] = [];
  let next = state;
  const mates = matesOf(state);
  for (const friend of friendsOf(state)) {
    const mate = mates.find((item) => same(item.player.nickname ?? '', friend.nick));
    if (mate) { next = withFriend(next, { ...friend, bond: clamp(Math.round((friend.bond + Math.max(friend.bond, mate.relationship)) / 2)) }); continue; }
    const orgId = worldOrgOfNick(state.seed, state.seasonNumber, friend.nick);
    const name = orgId ? orgIn(state.seed, state.seasonNumber, orgId)?.name : null;
    const games = name ? (result.opponents ?? []).filter((game) => game.team === name) : [];
    const wins = games.filter((game) => game.won).length;
    if (games.length) next = withFriend(next, { ...friend, wins: friend.wins + wins, losses: friend.losses + games.length - wins, bond: clamp(friend.bond + 2) });
  }
  if (!result.benched && !result.skipped && state.orgId !== 'lan-house') {
    const close = mates.filter((mate) => mate.relationship >= FRIEND_AT && mate.player.nickname && !friendOf(next, mate.player.nickname) && !isRival(state, mate.player.nickname))
      .sort((a, b) => b.relationship - a.relationship)[0];
    if (close) {
      next = withFriend(next, { nick: close.player.nickname!, role: close.player.role ?? '', bond: Math.min(75, close.relationship - 10), since: state.year, origin: 'mate', wins: 0, losses: 0 });
      lines.push(`${close.player.nickname} virou seu amigo.`);
    }
  }
  const best = [...friendsOf(next)].sort((a, b) => b.bond - a.bond)[0];
  if (best && (next.morale ?? 60) < LOW_MORALE) {
    next = { ...next, morale: clamp((next.morale ?? 60) + LIFT) };
    lines.push(`${best.nick} ligou na fase ruim: moral +${LIFT}.`);
  }
  return { state: next, lines };
}

// ── A dupla numa proposta ───────────────────────────────────────────────────────────────────────────────────────────
const offersOn = (state: PlayerCareerState): CareerOffer[] => state.pendingOffers ?? state.pendingMove?.offers ?? [];
const movable = (offer: CareerOffer) => !['renewal', 'promotion', 'return', 'loan'].includes(offer.kind ?? '');

/** Dá para pedir a dupla nesta proposta? Uma resposta por proposta; se ele já joga lá, não precisa. */
export function canAskDuo(state: PlayerCareerState, orgId: string): boolean {
  const duo = duoOf(state);
  const offer = offersOn(state).find((item) => item.orgId === orgId);
  return Boolean(duo && offer && !offer.duo && movable(offer) && worldOrgOfNick(state.seed, state.seasonNumber, duo.nick) !== orgId);
}

/** O nível da dupla e de onde ela sai. */
function duoNow(state: PlayerCareerState, nick: string): { overall: number; fromId: string; role: PlayerRole } | null {
  const mate = matesOf(state).find((item) => same(item.player.nickname ?? '', nick));
  if (mate) return { overall: Number(mate.player.overall ?? 70), fromId: state.orgId, role: (mate.player.role ?? 'rifler') as PlayerRole };
  const fromId = worldOrgOfNick(state.seed, state.seasonNumber, nick);
  const member = fromId ? orgIn(state.seed, state.seasonNumber, fromId, 12)?.roster.find((item) => same(memberNick(item), nick)) : null;
  return fromId && member ? { overall: member.overall ?? memberCatalogOverall(member) ?? 70, fromId, role: (memberRoles(member)[0] ?? 'rifler') as PlayerRole } : null;
}

function answerDuo(state: PlayerCareerState, orgId: string): OfferDuo | null {
  const duo = duoOf(state);
  const target = orgIn(state.seed, state.seasonNumber, orgId, 12);
  const now = duo && duoNow(state, duo.nick);
  if (!duo || !target || !now) return duo ? { nick: duo.nick, ok: false, why: 'recusou' } : null;
  const no = (why: OfferDuo['why']): OfferDuo => ({ nick: duo.nick, ok: false, why });
  const level = levelIn(state, target);
  const from = orgIn(state.seed, state.seasonNumber, now.fromId);
  // Ele desce no máximo um degrau por você.
  if (from && level - levelIn(state, from) > 1) return no('recusou');
  const mine = seatToTake(target, state.role).nick;
  const seat = openSeatsOf(target).filter((member) => !same(memberNick(member), mine)).find((member) => memberRoles(member).includes(now.role));
  if (!seat) return no('vaga');
  const need = overallNeeded(state, target, level) ?? Math.round((topFive(target.roster, target) ?? 0) - 10);
  if (now.overall < need) return no('nivel');
  return { nick: duo.nick, ok: true, standIn: memberNick(seat) };
}

const withAnswer = (state: PlayerCareerState, orgId: string, duo: OfferDuo): PlayerCareerState => {
  const mark = (offers: CareerOffer[]) => offers.map((offer) => (offer.orgId === orgId && movable(offer) ? { ...offer, duo } : offer));
  return state.pendingOffers ? { ...state, pendingOffers: mark(state.pendingOffers) } : state.pendingMove ? { ...state, pendingMove: { ...state.pendingMove, offers: mark(state.pendingMove.offers) } } : state;
};

/** Você pede: o time responde na hora, e a resposta fica na proposta. */
export function askDuo(state: PlayerCareerState, orgId: string): PlayerCareerState {
  if (!canAskDuo(state, orgId)) return state;
  let answer = answerDuo(state, orgId);
  if (!answer) return state;
  const asked = withAnswer(state, orgId, answer);
  if (answer.ok) {
    // Ensaio: assina de mentira e vê se ele fica mesmo no time (identidade do elenco dos dois lados).
    const signed = acceptWithDuo(asked, orgId);
    if (!duoTogether(signed)) answer = { nick: answer.nick, ok: false, why: 'identidade' };
    registerCareerWorld(state);
  }
  return withAnswer(state, orgId, answer);
}

/** Assina a proposta e, se o time topou, leva a dupla. */
export function acceptWithDuo(state: PlayerCareerState, orgId: string): PlayerCareerState {
  const offer = offersOn(state).find((item) => item.orgId === orgId);
  const moved = state.pendingOffers ? acceptOffer(state, orgId) : acceptMove(state, orgId);
  const duo = offer?.duo;
  const now = duo?.ok ? duoNow(state, duo.nick) : null;
  if (moved === state || !duo?.ok || !duo.standIn || !now) return moved;
  registerCareerWorld(moved);
  const season = state.seasonNumber;
  const own = membersAt(state, now.fromId).find((member) => same(member.nick, duo.nick));
  const slot = own ? slotOfNick(state.seed, season, orgId, duo.standIn) : -1;
  const next: PlayerCareerState = own && slot >= 0
    ? { ...moved, careerMembers: [...(moved.careerMembers ?? []).filter((member) => !same(member.nick, duo.nick) && !(member.orgId === orgId && member.slot === slot)), { ...own, orgId, slot, since: season }] }
    : { ...moved, duoMoves: [...(moved.duoMoves ?? []), { season, nick: duo.nick, standIn: duo.standIn, fromId: now.fromId, toId: orgId, ...(moved.seatsTaken.at(-1)?.late ? { late: true } : {}) }] };
  registerCareerWorld(next);
  return placeFriends(next);
}

export interface FriendView { nick: string; role: string; bond: number; duo: boolean; canDuo: boolean; mate: boolean; org: { id: string; name: string } | null; score: [number, number]; next: boolean }
/** Os amigos para a tela, a dupla primeiro. `field`: os times do próximo campeonato. */
export function friendViews(state: PlayerCareerState, field: ReadonlySet<string>): FriendView[] {
  const mates = new Set(matesOf(state).map((mate) => (mate.player.nickname ?? '').toLowerCase()));
  return [...friendsOf(state)].sort((a, b) => Number(b.duo ?? false) - Number(a.duo ?? false) || b.bond - a.bond).map((friend) => {
    const mate = mates.has(friend.nick.toLowerCase());
    const orgId = mate ? state.orgId : worldOrgOfNick(state.seed, state.seasonNumber, friend.nick);
    const org = orgId ? orgIn(state.seed, state.seasonNumber, orgId) : null;
    return { nick: friend.nick, role: friend.role, bond: friend.bond, duo: Boolean(friend.duo), canDuo: friend.bond >= DUO_AT, mate, org: org ? { id: org.id, name: org.name } : null, score: [friend.wins, friend.losses], next: Boolean(org && !mate && field.has(org.id)) };
  });
}
/** Os amigos que jogam num time (para a proposta dizer quem já está lá). */
export const friendsAt = (state: PlayerCareerState, orgId: string): string[] =>
  friendsOf(state).filter((friend) => worldOrgOfNick(state.seed, state.seasonNumber, friend.nick) === orgId).map((friend) => friend.nick);
