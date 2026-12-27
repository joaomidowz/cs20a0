// src/lib/game/playerCareer/offers.ts
// Quem faz proposta para você (D11): toda org da cena, de qualquer região, desde que esteja na faixa de nível da
// janela, continue com a cara dela com você na vaga (D3) e passe na régua de idioma da call. O sorteio tem peso e não
// repete: o nível principal da janela pesa mais, quem tem a vaga da sua função pesa mais, call que você não fala pesa
// menos e quem já te fez proposta nesta temporada ou na anterior pesa bem menos. O nível é o de hoje (levelIn, que lê
// currentLevelOf e o ranking); o sorteio usa o rng da carreira (createSeededRng), então a mesma carreira tem as
// mesmas propostas.
import { ENGLISH_REQUIRED, LAN_HOUSE, levelIn, offerFrom, seatToTake, starRatingFor, type CareerOffer, type PlayerCareerState, type PlayerRole } from './engine';
import { guaranteedUntil, keepsIdentity, MENTOR_ORGS, memberNick, memberRoles, mentorIn, orgIdentity, orgLanguage, sceneOrgs, type SceneOrg, type SceneRosterMember } from './data';
import { orgIn, topFive, yearOfSeason } from './world';
import { currentLevelOf } from './tiers';
import { myFluency, type Language } from './language';
import { duoOf, friendsAt } from './friends';
import { regionOf } from './calendar';

/** Um pedaço da janela: os níveis (o primeiro é o principal), quantas propostas no máximo e o ajuste de salário. */
export interface OfferGroup { levels: number[]; count: number; bump: number }
/** Quem te queria e não fez proposta: pelo idioma da call (`need` de inglês), pelo overall (`why: 'overall'`) ou porque
 *  procura alguém da sua função para formar e você ainda não chegou lá (`why: 'project'`: overall em `need` e média em `rating`). */
export interface BlockedOffer { orgName: string; need: number; why?: 'overall' | 'project'; mentor?: string; rating?: number }
export interface RecentOffer { orgId: string; season: number }

/** Peso de quem está no segundo nível da janela (um degrau abaixo do principal). */
export const SECOND_LEVEL_WEIGHT = 0.5;
/** Peso de time sem jogador da sua função (você entra no lugar de outro e alguém muda de função). */
export const OFF_ROLE_WEIGHT = 0.6;
/** Peso de time de call numa língua que você não fala bem (abaixo de 70) e que não é o inglês. */
export const FOREIGN_CALL_WEIGHT = 0.4;
/** Peso de quem já te fez proposta nesta temporada ou na anterior. */
export const RECENT_OFFER_WEIGHT = 0.25;
/** Quantas propostas a memória guarda. */
const RECENT_OFFER_LIMIT = 24;

/** A régua de idioma da call (D3 e ENGLISH_REQUIRED): no Tier S e no Tier A o time exige a língua da call dele, seja
 *  ela qual for. null: não exige ou você já fala o bastante. */
export function languageGate(state: PlayerCareerState, org: SceneOrg): { language: Language; need: number } | null {
  const need = ENGLISH_REQUIRED[levelIn(state, org)];
  if (!need) return null;
  const language = orgLanguage(org);
  return myFluency(state, language) >= need ? null : { language, need };
}

/** Quanto abaixo da média dos 5 titulares o Tier S e o Tier A ainda chamam alguém: abaixo disso, nem com rating alto. O
 *  jovem ganha um desconto, porque o clube compra o futuro. O time que VOCÊ leva para cima pelo ranking não passa por aqui. */
export const CALL_MARGIN: Record<number, number> = { 0: 6, 1: 6, 2: 7 };
export const CALL_YOUTH_AGE = 20;
export const CALL_YOUTH_MARGIN = 3;

/** O overall que o time pede para chamar você (null: do Tier B para baixo o clube olha só o rating e os títulos). */
export function overallNeeded(state: Pick<PlayerCareerState, 'age'>, org: SceneOrg, level: number): number | null {
  const margin = CALL_MARGIN[level];
  const five = margin === undefined ? null : topFive(org.roster, org);
  return five === null ? null : Math.ceil(five - margin - (state.age <= CALL_YOUTH_AGE ? CALL_YOUTH_MARGIN : 0));
}

/** O time continua com a cara dele (D3) com você no lugar de quem perde a vaga (seatToTake)? */
export function seatKeepsIdentity(state: Pick<PlayerCareerState, 'nick' | 'country' | 'role'>, org: SceneOrg): boolean {
  const seat = seatToTake(org, state.role);
  const me: SceneRosterMember = { nick: state.nick, country: state.country, birthDate: null, roles: [state.role], catalogBaseId: null, prospect: null };
  const index = org.roster.findIndex((member) => memberNick(member) === seat.nick);
  const after = index < 0 ? [...org.roster, me] : org.roster.map((member, position) => (position === index ? me : member));
  return keepsIdentity(org.id, org.roster, after);
}

/** As funções que o projeto forma: AWPer e entry. */
export const PROJECT_ROLES: readonly PlayerRole[] = ['awper', 'entry'];
/** Até que idade alguém é projeto. */
export const PROJECT_MAX_AGE = 23;
/** Overall que o projeto pede no fim do ano e no meio dele. É para ser raro: quem treina toda semana fecha 2026 com 74 na
 *  mediana, e só o quarto de cima chega a 76. */
export const PROJECT_OVERALL = 76;
export const PROJECT_OVERALL_MID = 80;

/** A média que o projeto pede: a régua de estrela do Tier S na sua função, seja qual for o circuito em que você joga. */
export const projectRating = (role: PlayerRole): number => Number(starRatingFor(role, 1).toFixed(2));

/** O time que procura alguém como você para formar ao lado do veterano, na temporada em que você entraria. */
function projectOrg(state: PlayerCareerState, season: number): { org: SceneOrg; mentor: string } | null {
  if (!PROJECT_ROLES.includes(state.role) || state.age > PROJECT_MAX_AGE || state.orgId === LAN_HOUSE.id) return null;
  for (const orgId of MENTOR_ORGS) {
    const org = orgId === state.orgId ? null : orgIn(state.seed, season, orgId, 12);
    const mentor = org && mentorIn(org);
    if (org && mentor && orgIdentity(org.id).nation === state.country && seatKeepsIdentity(state, org)) return { org, mentor: memberNick(mentor) };
  }
  return null;
}

/**
 * A chamada para aprender com o veterano: um AWPer ou entry jovem do país do time que se destaca muito pula os degraus e
 * entra na vaga de um estrangeiro. Não pede o idioma da call (o núcleo fala o seu), mas a call continua sendo a do time.
 * Quem ficou perto entra em `blocked`: a tela diz o que falta.
 */
export function projectOffer(state: PlayerCareerState, season: number, form: { rating: number; titles: number }, options: { overall?: number; blocked?: BlockedOffer[] } = {}): CareerOffer | null {
  const found = projectOrg(state, season);
  if (!found) return null;
  const need = options.overall ?? PROJECT_OVERALL;
  const rating = projectRating(state.role);
  if (state.overall < need || form.rating < rating || form.titles < 1) {
    options.blocked?.push({ orgName: found.org.name, need, why: 'project', mentor: found.mentor, rating });
    return null;
  }
  // O elenco garantido diz até quando o veterano fica; sem garantia, vale a temporada em que você chega.
  const held = state.guaranteedFrom !== undefined && season >= state.guaranteedFrom ? guaranteedUntil(found.org.id) : null;
  let until = season;
  while (held !== null && yearOfSeason(until + 1) <= held) until += 1;
  return { ...offerFrom(found.org, state), project: { mentor: found.mentor, until } };
}

/** O time tem um veterano que faz a call: não chama outro IGL enquanto ele está lá. */
const callTaken = (state: PlayerCareerState, org: SceneOrg): boolean => {
  const mentor = state.role === 'igl' ? mentorIn(org) : null;
  return Boolean(mentor && memberRoles(mentor)[0] === 'igl');
};

/** Quem já te fez proposta nesta temporada ou na anterior. */
const offeredRecently = (state: PlayerCareerState, orgId: string): boolean =>
  (state.recentOffers ?? []).some((entry) => entry.orgId === orgId && entry.season >= state.seasonNumber - 1);

/** Amigo no time indica você: a dupla mais, os outros um pouco. */
export const REFERRAL = { duo: 3, friend: 1.6 };
const referralWeight = (state: PlayerCareerState, orgId: string): number => {
  if (!state.friends?.length) return 1;
  const there = friendsAt(state, orgId);
  const duo = duoOf(state)?.nick;
  return !there.length ? 1 : duo && there.includes(duo) ? REFERRAL.duo : REFERRAL.friend;
};

/** O olheiro que gostou da sua final pesa nesta temporada e na seguinte. */
export const SCOUTED_WEIGHT = 5;
const scoutedWeight = (state: PlayerCareerState, orgId: string): number => (state.scouted?.some((entry) => entry.orgId === orgId && entry.season >= state.seasonNumber - 1) ? SCOUTED_WEIGHT : 1);
/** Este time poderia chamar você hoje: vaga, identidade, idioma e overall. */
export const canCall = (state: PlayerCareerState, org: SceneOrg, level: number): boolean => {
  const need = overallNeeded(state, org, level);
  return !callTaken(state, org) && seatKeepsIdentity(state, org) && !languageGate(state, org) && (need === null || state.overall >= need);
};

/** O empresário ambicioso puxa quem está acima do seu time. */
export const AGENT_PUSH = 1.8;
/** A das ligas de fora puxa time de outra região. */
const abroadPush = (state: PlayerCareerState, org: SceneOrg): number => (state.wallet?.agent?.kind === 'gringo' && Boolean(org.region) && org.region !== regionOf(state.country) ? AGENT_PUSH : 1);
/** O peso de uma org no sorteio da janela. */
export function offerWeight(state: PlayerCareerState, org: SceneOrg, primary: boolean): number {
  const language = orgLanguage(org);
  const speaks = language === 'en' || myFluency(state, language) >= 70;
  return (primary ? 1 : SECOND_LEVEL_WEIGHT)
    * (seatToTake(org, state.role).viaRole ? 1 : OFF_ROLE_WEIGHT)
    * (speaks ? 1 : FOREIGN_CALL_WEIGHT)
    * (offeredRecently(state, org.id) ? RECENT_OFFER_WEIGHT : 1)
    * referralWeight(state, org.id)
    * scoutedWeight(state, org.id)
    * abroadPush(state, org)
    * (state.wallet?.agent?.kind === 'ambicioso' && levelIn(state, org) < currentLevelOf(state, state.orgId) ? AGENT_PUSH : 1);
}

/**
 * Sorteia as propostas da janela, grupo por grupo, sem repetir org e no máximo `max` (3). `season` é a temporada do
 * elenco em que você entraria (a vaga e a identidade são as de lá). Time de call em inglês que te barra pelo idioma
 * entra em `blocked` (a tela avisa); os de outra língua só não fazem proposta. Do degrau de cima, quem te barra pelo
 * overall entra também, só o que pede menos (é o seu próximo alvo).
 */
export function pickOffers(
  state: PlayerCareerState,
  rng: () => number,
  groups: OfferGroup[],
  options: { season: number; max?: number; exclude?: (org: SceneOrg) => boolean; blocked?: BlockedOffer[] }
): CareerOffer[] {
  const max = options.max ?? 3;
  const offers: CareerOffer[] = [];
  for (const group of groups) {
    const levels = group.levels.filter((level) => level >= 0 && level <= 4);
    if (!levels.length || offers.length >= max) continue;
    const entries: Array<{ org: SceneOrg; weight: number }> = [];
    let short: BlockedOffer | null = null;
    for (const base of sceneOrgs) {
      if (base.id === state.orgId || offers.some((offer) => offer.orgId === base.id) || options.exclude?.(base)) continue;
      const level = levelIn(state, base);
      if (!levels.includes(level)) continue;
      const org = orgIn(state.seed, options.season, base.id, 12) ?? base;
      if (callTaken(state, org) || !seatKeepsIdentity(state, org)) continue;
      const gate = languageGate(state, org);
      if (gate) {
        if (gate.language === 'en' && options.blocked && !options.blocked.some((entry) => entry.orgName === org.name)) options.blocked.push({ orgName: org.name, need: gate.need });
        continue;
      }
      const need = overallNeeded(state, org, level);
      if (need !== null && state.overall < need) {
        if (group.levels.length === 1 && (!short || need < short.need)) short = { orgName: org.name, need, why: 'overall' };
        continue;
      }
      entries.push({ org, weight: offerWeight(state, org, level === levels[0]) });
    }
    if (short && !entries.length) options.blocked?.push(short);
    for (let taken = 0; taken < group.count && offers.length < max && entries.length; taken += 1) {
      const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
      let roll = rng() * total;
      let index = entries.findIndex((entry) => (roll -= entry.weight) < 0);
      if (index < 0) index = entries.length - 1;
      offers.push(offerFrom(entries[index].org, state, group.bump));
      entries.splice(index, 1);
    }
  }
  return offers;
}

/** A memória de propostas depois desta janela: as desta temporada e da anterior, mais as novas. */
export function rememberOffers(state: PlayerCareerState, offers: CareerOffer[]): RecentOffer[] {
  const kept = (state.recentOffers ?? []).filter((entry) => entry.season >= state.seasonNumber - 1);
  return [...kept, ...offers.map((offer) => ({ orgId: offer.orgId, season: state.seasonNumber }))].slice(-RECENT_OFFER_LIMIT);
}
