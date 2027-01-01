// src/lib/game/playerCareer/purse.ts
// O que entra e sai do seu bolso: a sua parte do prêmio, o adesivo do Major, o bônus por título do contrato e o
// patrocínio que o empresário traz. Só guarda e soma; as compras e a conversa de contrato ficam em money.ts. Campo novo e
// opcional (`wallet`): save antigo abre sem, e quem já estava jogando segue recebendo o prêmio sem desconto do clube.
import { packedYear } from './calendar';
import type { CalendarEntry, PlayerCareerState, TournamentResult } from './engine';

export type AgentKind = 'amigo' | 'calmo' | 'ambicioso' | 'midia' | 'exjogador' | 'enrolado' | 'festas' | 'gringo' | 'tubarao';
export const dollars = (value: number): string => `US$ ${Math.abs(Math.round(value)).toLocaleString('pt-BR')}`;
export interface MoneyLine { season: number; label: string; usd: number }
export interface Wallet {
  /** Carreira começada depois da divisão do prêmio: o clube fica com a parte dele. */
  split?: boolean;
  /** Até que temporada cada compra vale (inclusive). */
  setup?: number;
  physio?: number;
  flat?: { orgId: string; until: number };
  /** Casa para os pais: a temporada em que você comprou. */
  house?: number;
  /** A família vai ver este campeonato da arena. */
  family?: { season: number; index: number };
  agent?: { kind: AgentKind; since: number };
  /** A temporada em que você contratou alguém pela última vez, e quem já te procurou (agents.ts). */
  agentYear?: number;
  agentsSeen?: AgentKind[];
  /** A vitrine desta janela e o que você já comprou nela (shop.ts). */
  shelf?: import('./shop').Shelf;
  things?: import('./shop').Thing[];
  /** As últimas entradas e saídas. */
  log?: MoneyLine[];
}

/** A parte do clube no prêmio, nas carreiras novas. */
export const CLUB_CUT = 0.2;
/** No ano cheio (calendar.ts) a viagem e o staff dos campeonatos a mais também saem do prêmio, em qualquer carreira. */
export const PACKED_CUT = 0.15;
export const clubCutOf = (state: PlayerCareerState): number =>
  state.orgId === 'lan-house' ? 0 : Math.round(((walletOf(state).split ? CLUB_CUT : 0) + (packedYear(state) ? PACKED_CUT : 0)) * 100) / 100;
/** A comissão do empresário no salário dos contratos assinados com ele. */
export const AGENT_CUT = 0.05;
export const AGENT_CUTS: Record<AgentKind, number> = { amigo: 0.02, calmo: AGENT_CUT, ambicioso: AGENT_CUT, midia: AGENT_CUT, exjogador: AGENT_CUT, enrolado: 0.03, festas: 0.06, gringo: 0.07, tubarao: 0.1 };
export const agentCutOf = (state: Pick<PlayerCareerState, 'wallet'>): number => (state.wallet?.agent ? AGENT_CUTS[state.wallet.agent.kind] ?? AGENT_CUT : 0);
export const SPONSOR = { perFan: 0.05, max: 30000 };
/** A parte de cada jogador na receita de adesivos do Major: cair cedo já paga bem. */
export const STICKERS: Record<string, number> = { 'Stage 1': 28000, 'Stage 2': 34000, 'Fase suíça': 42000, Quartas: 55000, Semis: 70000, Vice: 90000, 'Campeão': 120000 };
const LOG_SIZE = 12;

export const walletOf = (state: Pick<PlayerCareerState, 'wallet'>): Wallet => state.wallet ?? {};
/** Mexe no caixa e anota de onde veio. */
export function moveMoney(state: PlayerCareerState, lines: Array<{ label: string; usd: number }>): PlayerCareerState {
  const real = lines.filter((line) => line.usd);
  if (!real.length) return state;
  const wallet = walletOf(state);
  return { ...state, money: (state.money ?? 0) + real.reduce((sum, line) => sum + line.usd, 0), wallet: { ...wallet, log: [...(wallet.log ?? []), ...real.map((line) => ({ season: state.seasonNumber, ...line }))].slice(-LOG_SIZE) } };
}

export interface Payday { /** O que era dos jogadores e ficou com o clube. */ club: number; prize: number; sticker: number; bonus: number; sponsor: number }
/** O que este campeonato põe no seu bolso. `share`: a parte cheia de um jogador (prizeShare). */
export function payday(state: PlayerCareerState, entry: Partial<CalendarEntry> | undefined, result: TournamentResult, share: number): Payday {
  const wallet = walletOf(state);
  const event = entry?.kind !== 'qualifier' && !result.skipped;
  const club = Math.round(share * clubCutOf(state));
  const contract = state.contract?.orgId === state.orgId ? state.contract : null;
  return {
    club, prize: share - club,
    sticker: event && !result.benched && (entry?.format === 'major' || entry?.tier === 'Major') ? STICKERS[result.placement] ?? 0 : 0,
    bonus: event && !result.benched && result.placement === 'Campeão' && ['Major', 'S', 'A', 'B'].includes(entry?.tier ?? '') ? contract?.bonusUsd ?? 0 : 0,
    sponsor: event && wallet.agent?.kind === 'midia' ? Math.min(SPONSOR.max, Math.round(((state.fame ?? 0) * SPONSOR.perFan) / 100) * 100) : 0
  };
}
