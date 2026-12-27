// src/lib/game/playerCareer/agents.ts
// Os empresários: nove pessoas inventadas. Cada um chega de um jeito, ajuda em uma coisa e tem um defeito que às vezes
// aparece. O defeito é sempre de jeito de trabalhar (esquece, exagera, briga), nunca crime. Ninguém aqui sobe overall.
// Quem já te procurou continua disponível (`seen` na carteira), mesmo que você caia de tier.
import { createSeededRng } from '../simulation';
import { applyEffects, type AgendaEffects } from './agenda';
import { orgOf, trophyShelf, type PlayerCareerState, type TournamentResult } from './engine';
import { myFluency } from './language';
import { lifeOf } from './life';
import { AGENT_CUTS, dollars, moveMoney, SPONSOR, walletOf, type AgentKind, type Wallet } from './purse';

export interface Agent { name: string; style: string; /** O que ele faz de bom. */ good: string; /** O defeito, dito antes de contratar. */ bad: string; /** Como ele chega em você. */ came: string; /** Desenho de mulher no ícone. */ woman?: boolean; /** O que falta para ele aparecer. */ need: string }
export const AGENTS: Record<AgentKind, Agent> = {
  amigo: { name: 'Duda Ferraz', woman: true, style: 'De casa, desde a lan', good: 'Caiu cedo no campeonato, segura a sua moral', bad: 'Não sabe cobrar: os pedidos passam menos', came: 'Está com você desde a lan house', need: 'Assine com o seu primeiro time' },
  calmo: { name: 'Otto Brandt', style: 'O calmo', good: 'Consegue multa menor e contrato mais curto', bad: 'Não traz proposta nem patrocínio', came: 'Te procurou porque você ficou conhecido', need: '20 mil fãs ou um time de Tier A' },
  ambicioso: { name: 'Caio Severo', style: 'O ambicioso', good: 'Mais proposta de time de cima e salário maior', bad: 'Só pensa em subir: não ajuda em multa nem em prazo', came: 'Te procurou porque você ficou conhecido', need: '20 mil fãs ou um time de Tier A' },
  midia: { name: 'Lia Monteiro', woman: true, style: 'A de mídia', good: `Patrocínio certo a cada campeonato, até ${dollars(SPONSOR.max)}, e bônus melhor`, bad: 'Sem fã não tem patrocínio', came: 'Te procurou porque você ficou conhecido', need: '20 mil fãs ou um time de Tier A' },
  exjogador: { name: 'Marcus Lindh', style: 'O ex-jogador', good: 'Caiu cedo, ele acerta a sua cabeça. Contrato mais curto também', bad: 'Tem vergonha de falar de salário', came: 'Viu você jogar dois anos inteiros', need: 'Complete duas temporadas' },
  enrolado: { name: 'Raul Pimenta', style: 'O enrolado', good: 'Cobra pouco e às vezes arruma um patrocínio', bad: 'Às vezes esquece um prazo e quem paga é você', came: 'Te achou jogando de Tier B para cima', need: 'Jogue num time de Tier B' },
  festas: { name: 'Nico Ramallo', style: 'O das festas', good: 'Patrocínio alto, mas não é todo campeonato', bad: 'Às vezes te leva em evento demais: cansaço e cabeça', came: 'Viu a sua torcida crescer', need: '10 mil fãs' },
  gringo: { name: 'Hannah Keller', woman: true, style: 'A das ligas de fora', good: 'Mais proposta de time de outra região e salário melhor', bad: 'Morando fora, a saudade cresce mais rápido', came: 'Gostou do seu inglês', need: 'Inglês muito bom e um time de Tier B' },
  tubarao: { name: 'Viktor Halász', style: 'O tubarão', good: 'Todo pedido tem mais chance de passar', bad: 'Se o time disser não, a proposta cai 8%. E ele briga com o coach', came: 'Ligou no dia seguinte ao seu título grande', need: 'Ganhe um Major ou um Tier S' }
};
export const AGENT_KINDS = Object.keys(AGENTS) as AgentKind[];
export const AGENT_FANS = 20000;
const PARTY_FANS = 10000;

const known = (state: PlayerCareerState) => (state.fame ?? 0) >= AGENT_FANS || orgOf(state.orgId, state).level <= 2;
const ARRIVES: Record<AgentKind, (state: PlayerCareerState) => boolean> = {
  amigo: () => true,
  calmo: known, ambicioso: known, midia: known,
  exjogador: (state) => state.history.length >= 2,
  enrolado: (state) => orgOf(state.orgId, state).level <= 3,
  festas: (state) => (state.fame ?? 0) >= PARTY_FANS,
  gringo: (state) => myFluency(state, 'en') >= 70 && orgOf(state.orgId, state).level <= 3,
  tubarao: (state) => trophyShelf(state).some((item) => item.kind === 'major' || item.kind === 's')
};
/** Quem você pode contratar hoje. */
export function agentsFor(state: PlayerCareerState): AgentKind[] {
  if (state.orgId === 'lan-house') return [];
  const wallet = walletOf(state);
  return AGENT_KINDS.filter((kind) => wallet.agent?.kind === kind || wallet.agentsSeen?.includes(kind) || ARRIVES[kind](state));
}
/** Quem te procurou e você ainda não viu: é o aviso na Central. */
export const agentsCalling = (state: PlayerCareerState): AgentKind[] =>
  agentsFor(state).filter((kind) => kind !== walletOf(state).agent?.kind && !walletOf(state).agentsSeen?.includes(kind));
export function seeAgents(state: PlayerCareerState): PlayerCareerState {
  const calling = agentsCalling(state);
  return calling.length ? { ...state, wallet: { ...walletOf(state), agentsSeen: [...(walletOf(state).agentsSeen ?? []), ...calling] } } : state;
}

export const agentReady = (state: PlayerCareerState): boolean => agentsFor(state).length > 0;
/** Contratar ou trocar, só uma vez por ano. */
export const canSwapAgent = (state: PlayerCareerState): boolean => agentReady(state) && (walletOf(state).agentYear ?? walletOf(state).agent?.since) !== state.seasonNumber;
export const agentPercent = (kind: AgentKind): string => `${Math.round(AGENT_CUTS[kind] * 100)}%`;
export function signAgent(state: PlayerCareerState, kind: AgentKind): { state: PlayerCareerState; line: string } | null {
  if (!canSwapAgent(state) || walletOf(state).agent?.kind === kind || !agentsFor(state).includes(kind)) return null;
  return {
    state: { ...state, wallet: { ...walletOf(seeAgents(state)), agent: { kind, since: state.seasonNumber }, agentYear: state.seasonNumber } },
    line: `${AGENTS[kind].name} cuida da sua carreira. A comissão é de ${agentPercent(kind)} do salário dos próximos contratos.`
  };
}
/** Dispensar pode a qualquer hora; contratar outro, só se ainda não contratou neste ano. */
export function dropAgent(state: PlayerCareerState): { state: PlayerCareerState; line: string } | null {
  const { agent, ...wallet } = walletOf(state);
  if (!agent) return null;
  const next: Wallet = { ...wallet, agentYear: wallet.agentYear ?? agent.since, agentsSeen: [...new Set([...(wallet.agentsSeen ?? []), agent.kind])] };
  return { state: { ...state, wallet: next }, line: `${AGENTS[agent.kind].name} não cuida mais da sua carreira. Contrato já assinado segue com a comissão combinada.` };
}

const EARLY = (result: TournamentResult) => !['Quartas', 'Semis', 'Vice', 'Campeão'].includes(result.placement);
const hundreds = (value: number) => Math.round(value / 100) * 100;
export const AGENT_LATE_FEE = 2000;
/** O que o empresário aprontou neste campeonato, de bom ou de ruim. O sorteio é fixo pela carreira: recarregar não muda. */
export function settleAgent(state: PlayerCareerState, index: number, result: TournamentResult): { state: PlayerCareerState; note: string | null } {
  const kind = walletOf(state).agent?.kind;
  const same = { state, note: null };
  if (!kind || result.skipped || result.benched) return same;
  const roll = createSeededRng(`${state.seed}:empresario:${state.seasonNumber}:${index}`)();
  const { name } = AGENTS[kind];
  const feel = (effects: AgendaEffects, note: string) => ({ state: applyEffects(state, effects, []), note });
  const paid = (usd: number) => ({ state: moveMoney(state, [{ label: `Patrocínio de ${name}`, usd }]), note: `${name} fechou um patrocínio: ${dollars(usd)}.` });
  const fans = state.fame ?? 0;
  if (kind === 'amigo' && EARLY(result)) return feel({ morale: 2 }, `${name} te buscou no aeroporto e falou de tudo, menos do jogo. Moral +2.`);
  if (kind === 'exjogador' && EARLY(result)) return feel({ mind: 3 }, `${name} já perdeu assim e soube o que dizer. Fase mental +3.`);
  if (kind === 'enrolado') {
    if (roll < 0.4) return paid(hundreds(Math.min(9000, 1200 + fans * 0.05)));
    const fee = Math.min(AGENT_LATE_FEE, state.money ?? 0);
    if (roll >= 0.78 && fee > 0) return { state: moveMoney(state, [{ label: `Prazo que ${name} esqueceu`, usd: -fee }]), note: `${name} esqueceu um prazo e você pagou ${dollars(fee)} de atraso.` };
  }
  if (kind === 'festas') {
    if (roll < 0.5) return paid(hundreds(Math.min(45000, fans * 0.09)));
    if (roll >= 0.72) return feel({ fatigue: 5, mind: -3 }, `${name} marcou três eventos na mesma semana. Cansaço +5, fase mental −3.`);
  }
  if (kind === 'tubarao' && roll < 0.15) {
    const life = lifeOf(state);
    return { state: { ...state, life: { ...life, coachTrust: Math.max(0, life.coachTrust - 4) } }, note: `${name} discutiu com o coach por causa do seu espaço no time. Confiança do coach −4.` };
  }
  if (kind === 'gringo') {
    const life = lifeOf(state);
    if (life.abroadWeeks > 0) return { state: { ...state, life: { ...life, homesick: Math.min(100, life.homesick + 2) } }, note: null };
  }
  return same;
}
