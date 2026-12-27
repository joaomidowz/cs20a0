// src/lib/game/playerCareer/money.ts
// O que dá para fazer com o seu dinheiro: as compras, a contraproposta no fim do ano e o empresário. Nada aqui compra
// overall: é descanso, moral, saudade e contrato melhor. Não tem aposta nem investimento, e não conversa com as coins do site.
import { createSeededRng } from '../simulation';
import { applyEffects, type AgendaChip } from './agenda';
import { orgOf, type CareerOffer, type PlayerCareerState, type TournamentResult } from './engine';
import { lifeOf } from './life';
import { AGENT_CUT, moveMoney, SPONSOR, walletOf, type AgentKind, type Wallet } from './purse';
import { entryKind } from './qualifiers';

const put = (state: PlayerCareerState, patch: Partial<Wallet>): PlayerCareerState => ({ ...state, wallet: { ...walletOf(state), ...patch } });
export const dollars = (value: number): string => `US$ ${Math.abs(Math.round(value)).toLocaleString('pt-BR')}`;

// ── As compras ──────────────────────────────────────────────────────────────────────────────────────────────────
export type BuyKey = 'setup' | 'fisio' | 'familia' | 'apartamento' | 'casa';
export const BUYS: Record<BuyKey, { text: string; hint: string; usd: number }> = {
  setup: { text: 'Setup novo', hint: 'Mouse e fone não falham na partida, treino sozinho cansa menos. Dura 2 anos', usd: 6000 },
  fisio: { text: 'Fisio particular', hint: 'Cansaço −3 a cada campeonato, até o fim do ano', usd: 18000 },
  familia: { text: 'Levar a família', hint: 'Chegou às quartas, moral +6 e a saudade passa', usd: 9000 },
  apartamento: { text: 'Apartamento perto do treino', hint: 'Cansaço −2 a cada campeonato, até o fim do ano neste time', usd: 30000 },
  casa: { text: 'Casa para os pais', hint: 'Moral +10 e cabeça +8. Uma vez na vida', usd: 250000 }
};
export const COMFORT = { fisio: 3, flat: 2, family: { morale: 6, homesick: -25 }, early: { morale: 2, homesick: -10 } };
/** O próximo campeonato grande, se for o próximo do calendário: é para ele que a família viaja. */
const bigNext = (state: PlayerCareerState) => {
  const next = (state.calendar ?? []).find((entry) => entry.status === 'UPCOMING' && entryKind(entry) === 'event');
  return next && (next.format === 'major' || next.tier === 'Major' || next.tier === 'S') && !/online/i.test(next.location ?? '') ? next : null;
};
export const hasSetup = (state: PlayerCareerState): boolean => (walletOf(state).setup ?? 0) >= state.seasonNumber;

export interface BuyView { key: BuyKey; text: string; hint: string; usd: number; /** Já é seu: o que aparece no lugar do botão. */ owned: string | null; off: string | null }
export function buyViews(state: PlayerCareerState): BuyView[] {
  const wallet = walletOf(state);
  const yearOf = (season: number) => state.year + season - state.seasonNumber;
  const next = bigNext(state);
  const owned: Record<BuyKey, string | null> = {
    setup: hasSetup(state) ? `Seu até ${yearOf(wallet.setup!)}` : null,
    fisio: (wallet.physio ?? 0) >= state.seasonNumber ? 'Contratado' : null,
    familia: next && wallet.family?.season === state.seasonNumber && wallet.family.index === next.index ? 'Passagem comprada' : null,
    apartamento: wallet.flat?.orgId === state.orgId && wallet.flat.until >= state.seasonNumber ? 'Alugado' : null,
    casa: wallet.house ? 'Comprada' : null
  };
  return (Object.keys(BUYS) as BuyKey[]).filter((key) => (key !== 'familia' || next) && (key !== 'apartamento' || state.orgId !== 'lan-house')).map((key) => ({
    key, ...BUYS[key], ...(key === 'familia' && next ? { text: `Levar a família ao ${next.name}` } : {}), owned: owned[key],
    off: (state.money ?? 0) < BUYS[key].usd ? `Faltam ${dollars(BUYS[key].usd - (state.money ?? 0))}` : null
  }));
}

export interface MoneyResult { state: PlayerCareerState; line: string; chips: AgendaChip[] }
export function buy(state: PlayerCareerState, key: BuyKey): MoneyResult {
  const view = buyViews(state).find((item) => item.key === key);
  if (state.status !== 'ACTIVE' || !view || view.owned || view.off) return { state, line: 'Agora não dá.', chips: [] };
  const chips: AgendaChip[] = [];
  let next = moveMoney(state, [{ label: BUYS[key].text, usd: -view.usd }]);
  if (key === 'setup') next = put(next, { setup: state.seasonNumber + 1 });
  if (key === 'fisio') next = put(next, { physio: state.seasonNumber });
  if (key === 'familia') next = put(next, { family: { season: state.seasonNumber, index: bigNext(state)!.index } });
  if (key === 'apartamento') next = put(next, { flat: { orgId: state.orgId, until: state.seasonNumber } });
  if (key === 'casa') next = applyEffects(put(next, { house: state.seasonNumber }), { morale: 10, mind: 8 }, chips);
  const line = { setup: 'Setup montado do seu jeito.', fisio: 'O fisio começa nesta semana.', familia: 'Eles já têm passagem e ingresso.', apartamento: 'Dez minutos a pé do treino.', casa: 'Você entregou a chave para eles.' }[key];
  return { state: next, line, chips };
}

/** O descanso a mais de cada campeonato, por conta do que você comprou. */
export function comfortOf(state: PlayerCareerState): number {
  const wallet = walletOf(state);
  return ((wallet.physio ?? 0) >= state.seasonNumber ? COMFORT.fisio : 0) + (wallet.flat?.orgId === state.orgId && wallet.flat.until >= state.seasonNumber ? COMFORT.flat : 0);
}

const ARENA_PLACES = ['Quartas', 'Semis', 'Vice', 'Campeão'];
/** A família foi ver o campeonato: na arena do mata-mata é outra coisa. */
export function settleFamily(state: PlayerCareerState, index: number, result: TournamentResult): { state: PlayerCareerState; note: string | null } {
  const { family } = walletOf(state);
  if (!family || family.season !== state.seasonNumber || family.index !== index) return { state, note: null };
  const arena = ARENA_PLACES.includes(result.placement) && !result.skipped && !result.benched;
  const gain = arena ? COMFORT.family : COMFORT.early;
  const life = lifeOf(state);
  const { family: _, ...wallet } = walletOf(state);
  return {
    state: { ...state, wallet, morale: Math.min(100, (state.morale ?? 60) + gain.morale), life: { ...life, homesick: Math.max(0, life.homesick + gain.homesick), weeksSinceVisit: 0 } },
    note: arena ? 'Sua família viu tudo da arena.' : 'Sua família veio, mas o time caiu antes da arena.'
  };
}

// ── O empresário ────────────────────────────────────────────────────────────────────────────────────────────────
/** Pessoas inventadas. */
export const AGENTS: Record<AgentKind, { name: string; style: string; hint: string }> = {
  calmo: { name: 'Otto Brandt', style: 'O calmo', hint: 'Negocia melhor multa e duração' },
  ambicioso: { name: 'Caio Severo', style: 'O ambicioso', hint: 'Mais proposta de time de cima, negocia melhor salário' },
  midia: { name: 'Lia Monteiro', style: 'O de mídia', hint: `Patrocínio a cada campeonato: US$ 5 por 100 fãs, até ${dollars(SPONSOR.max)}. Negocia melhor o bônus` }
};
export const AGENT_FANS = 20000;
/** Empresário procura quem já é conhecido: Tier A para cima ou 20 mil fãs. */
export const agentReady = (state: PlayerCareerState): boolean => Boolean(walletOf(state).agent) || (state.orgId !== 'lan-house' && ((state.fame ?? 0) >= AGENT_FANS || orgOf(state.orgId, state).level <= 2));
/** Trocar, só uma vez por ano. */
export const canSwapAgent = (state: PlayerCareerState): boolean => agentReady(state) && walletOf(state).agent?.since !== state.seasonNumber;
export function hireAgent(state: PlayerCareerState, kind: AgentKind): MoneyResult {
  if (!canSwapAgent(state) || walletOf(state).agent?.kind === kind) return { state, line: 'Agora não dá.', chips: [] };
  return { state: put(state, { agent: { kind, since: state.seasonNumber } }), line: `${AGENTS[kind].name} cuida da sua carreira. A comissão é de ${Math.round(AGENT_CUT * 100)}% do salário dos próximos contratos.`, chips: [] };
}

// ── A contraproposta ────────────────────────────────────────────────────────────────────────────────────────────
export type AskKind = 'salario' | 'multa' | 'bonus' | 'curto';
export interface OfferTalk { ask: AskKind; got: 'sim' | 'meio' | 'nao' }
export const ASKS: Record<AskKind, { text: string; hint: string }> = {
  salario: { text: 'Mais salário', hint: 'Pede 12% a mais' },
  multa: { text: 'Multa menor', hint: 'Pede 40% a menos: time do mesmo nível também pode te tirar' },
  bonus: { text: 'Bônus por título', hint: 'Pede um salário por título, do Tier B para cima' },
  curto: { text: 'Contrato mais curto', hint: 'Pede um ano a menos' }
};
const SPECIALTY: Record<AgentKind, AskKind[]> = { calmo: ['multa', 'curto'], ambicioso: ['salario'], midia: ['bonus'] };
/** Empréstimo e volta para a base seguem o contrato que já existe; vendido não escolhe. */
export const canAsk = (offer: CareerOffer): boolean => !offer.talk && offer.kind !== 'loan' && offer.kind !== 'return' && offer.kind !== 'sale';
export const asksFor = (offer: CareerOffer): AskKind[] => (Object.keys(ASKS) as AskKind[]).filter((kind) => kind !== 'curto' || (offer.years ?? 1) > 1);
/** Quanto você pode exigir: o ano que você fez e o empresário certo para o assunto. */
export function askChance(state: PlayerCareerState, kind: AskKind): number {
  const last = state.history.at(-1);
  const agent = walletOf(state).agent;
  const chance = 0.35 + ((last?.seasonRating ?? 1) - 1) * 0.9 + Math.min(3, last?.titles ?? 0) * 0.05 + (agent && SPECIALTY[agent.kind].includes(kind) ? 0.2 : 0);
  return Math.max(0.1, Math.min(0.85, chance));
}
/** Uma conversa por proposta. O pior que acontece é ela ficar como estava. */
export function askOffer(state: PlayerCareerState, orgId: string, kind: AskKind): PlayerCareerState {
  const offer = state.pendingOffers?.find((item) => item.orgId === orgId);
  if (!offer || !canAsk(offer) || !asksFor(offer).includes(kind)) return state;
  const chance = askChance(state, kind);
  const roll = createSeededRng(`${state.seed}:contraproposta:${state.seasonNumber}:${orgId}`)();
  const got: OfferTalk['got'] = roll < chance ? 'sim' : roll < chance + 0.3 && kind !== 'curto' ? 'meio' : 'nao';
  const full = got === 'sim';
  const change: Partial<CareerOffer> = got === 'nao' ? {}
    : kind === 'salario' ? { salaryUsd: Math.round(offer.salaryUsd * (full ? 1.12 : 1.06)) }
    : kind === 'multa' ? { buyoutCut: full ? 0.4 : 0.2 }
    : kind === 'bonus' ? { bonusUsd: Math.round(offer.salaryUsd * (full ? 1 : 0.5)) }
    : { years: Math.max(1, (offer.years ?? 1) - 1) };
  return { ...state, pendingOffers: state.pendingOffers!.map((item) => (item === offer ? { ...item, ...change, talk: { ask: kind, got } } : item)) };
}
const TALK_WORD: Record<AskKind, string> = { salario: 'Salário', multa: 'Multa', bonus: 'Bônus', curto: 'Duração' };
export const talkLine = (talk: OfferTalk): string => `${TALK_WORD[talk.ask]}: ${talk.got === 'sim' ? 'toparam' : talk.got === 'meio' ? 'metade' : 'não toparam'}`;
