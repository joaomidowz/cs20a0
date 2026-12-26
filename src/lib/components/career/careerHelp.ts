// src/lib/components/career/careerHelp.ts
// A ajuda da Carreira: a dica do coach, a dica do treino e o que o jogador já viu ou desligou. Cada número aqui sai da
// regra do motor (squad.ts, agenda.ts); o teste careerHelp.test.ts confere um contra o outro.
import { TIRED_AT } from '$lib/game/playerCareer/agenda';
import { STANCE_PICKS } from '$lib/game/playerCareer/stance';
import { fatiguePenalty, synergyBump } from '$lib/game/playerCareer/squad';

export interface HelpPrefs {
  /** Dicas na Central. Nascem ligadas. */
  tips: boolean;
  /** O tutorial já foi visto ou pulado: não abre mais sozinho. */
  tutorialSeen: boolean;
}

export const HELP_KEY = 'cs13a0-career-help-v1';
const FRESH: HelpPrefs = { tips: true, tutorialSeen: false };

export function readHelp(): HelpPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(HELP_KEY) ?? '{}') as Partial<HelpPrefs>;
    return { tips: saved.tips !== false, tutorialSeen: saved.tutorialSeen === true };
  } catch {
    return { ...FRESH };
  }
}

export function saveHelp(prefs: HelpPrefs): void {
  try { localStorage.setItem(HELP_KEY, JSON.stringify(prefs)); } catch { /* navegador sem armazenamento: vale só agora */ }
}

export interface TipInput {
  /** Conversas que ainda dá para ter com o coach nesta temporada (3 no começo). */
  talksLeft: number;
  /** Há blocos livres antes do próximo campeonato. */
  weekOpen: boolean;
  /** As habilidades que o coach pediu nesta semana, já com o nome. */
  asked: string[];
  /** O treino livre desta semana já foi feito. */
  trained: boolean;
  fatigue: number;
  morale: number;
  /** Falta escolher a meta do ano. */
  goalOpen: boolean;
  mates: Array<{ nick: string; relationship: number }>;
  /** Posição do próximo campeonato no ano: gira as dicas gerais. */
  turn: number;
}

/** O que serve em qualquer semana, uma por campeonato. */
export const GENERAL_TIPS = [
  'Relação 70 ou mais com um parceiro dá +1 de overall para a carta dele.',
  'Treine um mapa por semana. Isso não gasta bloco.',
  'Quem te tira de uma semi ou final pode virar seu rival.',
  'Com pressa? Em Como jogar a temporada dá para escolher Só as finais.',
  'Repetir a mesma atividade em semanas seguidas rende menos. Varie.',
  `Fora do treino você faz até ${STANCE_PICKS} escolhas por semana. Elas não gastam bloco nem cansam.`,
  'Toque num time do ranking para ver o elenco dele.',
  'Com 2 semis seguidas, ou melhor, o +1 do treino pede menos semanas.'
] as const;

/** A dica mais urgente agora, na voz do coach. */
export function coachTip(input: TipInput): string {
  const cut = fatiguePenalty(input.fatigue);
  if (cut) return `Com ${input.fatigue} de cansaço você joga com ${cut} a menos. Descanse antes de treinar mais.`;
  if (input.talksLeft >= 3 && input.weekOpen && !input.trained) return 'Fale comigo antes de treinar. Eu digo os seus 2 pontos fracos.';
  if (input.asked.length && input.weekOpen && !input.trained) return `Treine ${input.asked.join(' e ')}. Marquei ${input.asked.length > 1 ? 'os dois' : 'isso'} para você.`;
  if (input.goalOpen) return 'Escolha a sua meta do ano. Se bater, ganha moral e fãs.';
  if (input.talksLeft === 2 && input.morale < 45) return 'Você está com a moral baixa. Uma conversa comigo ajuda.';
  const cold = [...input.mates].sort((a, b) => a.relationship - b.relationship)[0];
  if (cold && synergyBump(cold.relationship) < 0) return `Converse com ${cold.nick}. Com relação ${cold.relationship}, a carta joga com ${Math.abs(synergyBump(cold.relationship))} a menos.`;
  return GENERAL_TIPS[Math.abs(input.turn) % GENERAL_TIPS.length];
}

/** Embaixo da semana de treino: o preço do cansaço, com o número de hoje quando ele já pesa. */
export function trainTip(fatigue: number): string {
  if (fatigue >= TIRED_AT) return `Com ${fatigue} de cansaço o treino rende metade. Descansar vem primeiro.`;
  if (fatigue >= 40) return `Você está com ${fatigue} de cansaço. Com 60, joga com 1 a menos de overall.`;
  return 'Com 60 de cansaço você joga com 1 a menos de overall. Com 80, 2 a menos.';
}

export const RIVAL_TIP = 'Quem te tira de uma semi ou final pode virar seu rival.';
