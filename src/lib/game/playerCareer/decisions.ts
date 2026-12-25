// src/lib/game/playerCareer/decisions.ts
// A matriz de decisões do CS2: as 10 situações originais de cada função (trazidas pelo dono do jogo), mais 35
// extras por função e 60 gerais (situations.ts). Cada função tem mais de 100 situações.
// Quando cada uma aparece está em midround/plays.ts; quanto cada opção pesa, em midround/odds.ts. Os textos são da
// matriz, verbatim.
import type { ClutchIntent } from '../types';
import type { PlayerRole } from './engine';
import { situationIntents, type SituationSide } from './intents';
import { EXTRA_ROWS, SHARED_ROWS, type SituationRow } from './situations';

/** O estilo de cada opção: disciplinada, leitura de jogo, aposta ou jogo de time. */
export type ClutchProfile = 'solid' | 'read' | 'gamble' | 'team';

export interface ClutchAlternative {
  text: string;
  profile: ClutchProfile;
  /** O que a escolha manda você fazer no round, e o motor obriga a acontecer (intents.ts). */
  intent: ClutchIntent;
  /** Só para 'kill': quantas kills a escolha garante. */
  kills?: number;
  /** Só nas situações novas (midround/generator.ts): os fatos da cena que pesam nesta opção, no lugar do sorteio fixo. */
  factors?: Array<{ value: number; text: string }>;
  /** O IGL mandou todo mundo guardar a arma. */
  saveAll?: boolean;
  /** Só nas situações de tática (midround/tactics.ts): encaixe fixo da opção, o quanto o domínio da jogada muda o acerto
   *  e a hora, a jogada que ela chama e o fato que aparece embaixo do nome. */
  offset?: number;
  boost?: { impact: number; timing: number };
  tactic?: { kind: 'call' | 'prefer'; id: string };
  note?: string;
}

export interface ClutchSituation {
  id: string;
  /** Função dona da situação ('any' nas gerais; o sorteio devolve com a função de quem joga). */
  role: PlayerRole | 'any';
  /** Lado que a tabela de intenções exige (intents.ts): só cai quando você está nele no round ('any' cai sempre). */
  side: SituationSide;
  text: string;
  /** Três; no gap (arrisca ou não), duas. */
  alternatives: ClutchAlternative[];
}

const build = (role: PlayerRole | 'any', rows: SituationRow[], offset = 0): ClutchSituation[] =>
  rows.map(([text, a, b, c], index) => {
    const id = `${role === 'any' ? 'all' : role}-${offset + index + 1}`;
    const { side, alternatives: [ia, ib, ic] } = situationIntents(id);
    return {
      id,
      role,
      side,
      text,
      alternatives: [
        { text: a[0], profile: a[1], ...ia },
        { text: b[0], profile: b[1], ...ib },
        { text: c[0], profile: c[1], ...ic }
      ]
    };
  });

const BASE_MATRIX: Record<PlayerRole, ClutchSituation[]> = {
  awper: build('awper', [
    ['Errou o primeiro tiro de AWP', ['Recuar e reposicionar', 'solid'], ['Reabrir o mesmo ângulo', 'read'], ['Trocar para pistola e lutar', 'gamble']],
    ['Conseguiu a primeira kill', ['Avançar e conquistar espaço', 'gamble'], ['Reposicionar e segurar outro ângulo', 'solid'], ['Continuar na mesma posição', 'read']],
    ['Uma smoke bloqueou sua visão', ['Aguardar a smoke acabar', 'solid'], ['Rotacionar para outro ângulo', 'team'], ['Atravessar com flash e apoio', 'read']],
    ['Seu time está perdendo por 3v5', ['Buscar uma pick agressiva', 'gamble'], ['Jogar defensivamente', 'solid'], ['Agrupar com um companheiro', 'team']],
    ['Três inimigos estão entrando no bombsite', ['Buscar uma kill e recuar', 'read'], ['Segurar o bombsite', 'solid'], ['Abandonar e jogar retake', 'team']],
    ['Uma AWP inimiga domina o meio', ['Desafiar o duelo com flash', 'read'], ['Usar smoke para bloquear', 'team'], ['Buscar outro ângulo', 'solid']],
    ['Sua equipe está entrando no bombsite', ['Cobrir o entry', 'team'], ['Buscar uma pick antes da entrada', 'read'], ['Avançar junto com o grupo', 'solid']],
    ['Você está em clutch 1v2', ['Isolar duelos individuais', 'read'], ['Jogar pelo tempo', 'solid'], ['Reposicionar silenciosamente', 'gamble']],
    ['Faltam 20 segundos para entrar', ['Cobrir a execução', 'team'], ['Avançar junto com o entry', 'solid'], ['Procurar outra pick', 'gamble']],
    ['Round perdido e AWP muito cara', ['Salvar a arma', 'solid'], ['Tentar recuperar o round', 'gamble'], ['Buscar eliminações de saída', 'read']]
  ]),
  lurker: build('lurker', [
    ['Está sozinho no lado oposto ao time', ['Segurar o flanco', 'solid'], ['Avançar silenciosamente', 'read'], ['Fazer barulho para atrair CTs', 'gamble']],
    ['Escuta dois CTs rotacionando', ['Seguir e eliminar um deles', 'read'], ['Avançar para o espaço vazio', 'solid'], ['Avisar e aguardar outra rotação', 'team']],
    ['Um CT está bloqueando sua passagem', ['Esperar distração', 'solid'], ['Usar flash e enfrentar', 'read'], ['Abandonar a rota', 'team']],
    ['Seu time executa A e você está B', ['Segurar a rotação pelo meio', 'solid'], ['Entrar pelas costas do A', 'read'], ['Fingir pressão em B', 'gamble']],
    ['Encontrou um inimigo de costas', ['Eliminar imediatamente', 'solid'], ['Esperar outro inimigo aparecer', 'read'], ['Ignorar e buscar posição melhor', 'team']],
    ['Seu time perdeu dois jogadores', ['Agrupar com os sobreviventes', 'team'], ['Continuar lurkando', 'read'], ['Avançar para tentar compensar', 'gamble']],
    ['Bomba plantada do lado oposto', ['Cortar a rotação', 'read'], ['Reagrupar no bombsite', 'team'], ['Ficar escondido para punir retake', 'gamble']],
    ['Sua posição foi descoberta', ['Reposicionar', 'solid'], ['Recuar completamente', 'team'], ['Enfrentar o CT', 'gamble']],
    ['Você está sozinho em 1v3', ['Buscar eliminações isoladas', 'read'], ['Rotacionar silenciosamente', 'solid'], ['Criar distrações', 'gamble']],
    ['Inimigos pressionam constantemente o meio', ['Esperar e punir avanço', 'read'], ['Pedir apoio para dominar o meio', 'team'], ['Explorar outra região', 'solid']]
  ]),
  entry: build('entry', [
    ['Vai entrar no bombsite', ['Entrar com flash', 'team'], ['Abrir em contato silencioso', 'read'], ['Pedir utilitário para limpar posições', 'solid']],
    ['Encontrou dois CTs durante a entrada', ['Focar ameaça imediata', 'read'], ['Buscar cobertura para receber trade', 'team'], ['Continuar movimentando para criar espaço', 'gamble']],
    ['Recebeu flash inimiga', ['Virar e continuar quando possível', 'read'], ['Recuar e esperar', 'solid'], ['Buscar cobertura e pedir contra-flash', 'team']],
    ['O segundo jogador está distante', ['Esperar o companheiro', 'solid'], ['Entrar sozinho', 'gamble'], ['Cancelar a execução', 'team']],
    ['Eliminou o primeiro defensor', ['Continuar avançando', 'read'], ['Segurar espaço conquistado', 'solid'], ['Deixar o segundo jogador ultrapassar', 'team']],
    ['Há uma smoke na entrada', ['Esperar desaparecer', 'solid'], ['Atravessar com flash', 'read'], ['Trocar a rota', 'team']],
    ['Seu time chamou rush', ['Entrar imediatamente', 'gamble'], ['Abrir espaço para o segundo entry', 'team'], ['Usar flash rápida antes do contato', 'read']],
    ['Está com 15 HP antes da execução', ['Continuar como primeiro contato', 'gamble'], ['Virar support', 'solid'], ['Fazer distração', 'team']],
    ['Está defendendo e recebe pressão', ['Buscar kill e recuar', 'read'], ['Atrasar com utilitários', 'team'], ['Preparar crossfire', 'solid']],
    ['Entrou em um bombsite vazio', ['Limpar posições escondidas', 'read'], ['Avançar para cortar rotações', 'solid'], ['Proteger o plant', 'team']]
  ]),
  support: build('support', [
    ['Entry prepara entrada', ['Jogar flash', 'team'], ['Jogar smoke', 'solid'], ['Acompanhar para trade', 'read']],
    ['Entry morreu entrando', ['Tentar trade imediato', 'read'], ['Usar utilitário para bloquear CT', 'team'], ['Reagrupar o ataque', 'solid']],
    ['Você tem uma flash restante', ['Guardar para pós-plant', 'solid'], ['Usar na execução', 'read'], ['Guardar para salvar companheiro', 'team']],
    ['Bomba plantada', ['Guardar molotov para defuse', 'solid'], ['Segurar crossfire', 'team'], ['Usar utilitário para atrasar retake', 'read']],
    ['Companheiro está preso', ['Flash para ajudar a sair', 'solid'], ['Smoke de proteção', 'team'], ['Avançar para dividir atenção', 'gamble']],
    ['Time prepara retake', ['Flash coordenada', 'team'], ['Smoke ou molotov para isolar posições', 'solid'], ['Entrar garantindo trade', 'read']],
    ['Está sozinho no bombsite CT', ['Molotov para atrasar', 'solid'], ['Smoke e pedir rotação', 'team'], ['Segurar posição segura', 'read']],
    ['Perderam controle do meio', ['Usar utilitários para recuperar', 'team'], ['Ajudar companheiro a disputar', 'solid'], ['Reforçar outro bombsite', 'read']],
    ['AWPer deseja disputar ângulo', ['Flash para ele', 'team'], ['Smoke para facilitar recuo', 'solid'], ['Acompanhar para trade', 'read']],
    ['Inimigos fazem rush', ['Molotov para parar', 'solid'], ['Smoke para bloquear', 'team'], ['Flash de contra-ataque', 'read']]
  ]),
  rifler: build('rifler', [
    ['Encontrou inimigo a média distância', ['Parar e buscar headshot', 'read'], ['Atirar em rajadas curtas', 'gamble'], ['Recuar para outro duelo', 'solid']],
    ['Está em 2v2 pós-plant', ['Jogar próximo para trade', 'team'], ['Criar crossfire', 'solid'], ['Avançar para surpreender', 'gamble']],
    ['Entry morreu', ['Buscar trade', 'read'], ['Assumir entry', 'gamble'], ['Recuar e reorganizar', 'solid']],
    ['Escutou passos defendendo', ['Segurar ângulo', 'solid'], ['Usar utilitário', 'read'], ['Pedir apoio e formar crossfire', 'team']],
    ['Ganhou duelo mas ficou com 10 HP', ['Recuar', 'solid'], ['Continuar pressionando', 'gamble'], ['Jogar de apoio', 'team']],
    ['Surgiu oportunidade de flanco', ['Flanquear imediatamente', 'gamble'], ['Esperar distração', 'read'], ['Continuar protegendo região', 'solid']],
    ['Está em clutch 1v2', ['Buscar duelos isolados', 'read'], ['Criar espaço com utilitário', 'team'], ['Jogar pelo objetivo e tempo', 'solid']],
    ['Seu time prepara retake', ['Entrar com companheiros', 'team'], ['Limpar acesso lateral', 'read'], ['Usar utilitário para expulsar os TRs', 'solid']],
    ['Encontrou AWP inimiga', ['Enfrentar com flash', 'read'], ['Buscar outra rota', 'solid'], ['Aproximar usando smoke', 'team']],
    ['Defende bombsite sozinho', ['Segurar posição segura', 'solid'], ['Atrasar entrada', 'team'], ['Buscar kill e recuar', 'read']]
  ]),
  igl: build('igl', [
    ['Perderam três rounds consecutivos', ['Mudar estratégia', 'read'], ['Repetir com ajustes', 'solid'], ['Fazer round econômico', 'team']],
    ['CT concentra jogadores no A', ['Atacar B', 'solid'], ['Fazer fake A e terminar B', 'read'], ['Dominar meio e dividir defesa', 'team']],
    ['Time conseguiu primeira kill', ['Jogar pela vantagem', 'solid'], ['Acelerar execução', 'gamble'], ['Manter default para informação', 'team']],
    ['Time perdeu primeira kill', ['Buscar compensação', 'gamble'], ['Agrupar e executar', 'team'], ['Fazer distração e atacar outro lado', 'read']],
    ['Restam 35 segundos no default', ['Executar no bombsite próximo', 'solid'], ['Rotacionar imediatamente', 'team'], ['Entrada de contato com utilitários', 'read']],
    ['CT está fazendo rush frequentemente', ['Preparar anti-rush', 'read'], ['Jogar default recuado', 'solid'], ['Executar rapidamente outro lado', 'team']],
    ['Economia do time está ruim', ['Eco completo', 'solid'], ['Force buy', 'gamble'], ['Compra parcial', 'team']],
    ['Adversário repete a mesma defesa', ['Criar execução específica', 'read'], ['Fazer fake para provocar rotação', 'gamble'], ['Atacar outra região', 'solid']],
    ['Seu time está em 3v3 pós-plant', ['Organizar crossfire', 'team'], ['Controlar rotações', 'solid'], ['Jogar em duplas para trocas', 'read']],
    ['Último round do half', ['Executar estratégia preparada', 'solid'], ['Fazer rush surpresa', 'gamble'], ['Jogar default controlado', 'team']]
  ])
};

/** As situações de cada função: as 10 originais (ids preservados) + as 35 extras, numeradas em sequência. */
export const DECISION_MATRIX = Object.fromEntries(
  (Object.entries(BASE_MATRIX) as Array<[PlayerRole, ClutchSituation[]]>).map(([role, base]) => [role, [...base, ...build(role, EXTRA_ROWS[role], base.length)]])
) as Record<PlayerRole, ClutchSituation[]>;

/** As 60 situações que servem a qualquer função. */
export const SHARED_SITUATIONS: ClutchSituation[] = build('any', SHARED_ROWS);

/** Tudo o que pode cair para uma função: as dela + as gerais. */
export const situationsFor = (role: PlayerRole): ClutchSituation[] => [...DECISION_MATRIX[role], ...SHARED_SITUATIONS];

/** O momento do mapa na hora da call: round, placar, sequência e dinheiro (por jogador) dos dois lados. */
export interface RoundContext {
  round: number;
  us: number;
  them: number;
  winStreak: number;
  lossStreak: number;
  /** O seu time ganhou o round anterior (null no round 1). */
  lastWon: boolean | null;
  money: number | null;
  theirMoney: number | null;
}

/** Abaixo disso o time está no eco/dinheiro curto; abaixo da compra cheia, força. */
const LOW_MONEY = 2400;
const FULL_BUY = 3600;
/** Rounds para fechar o mapa: 13 no tempo normal; na prorrogação, 16, 19, 22… */
export const mapTarget = (us: number, them: number) => (Math.min(us, them) >= 12 ? 16 + 3 * Math.floor((Math.min(us, them) - 12) / 3) : 13);

/** A situação só cai quando o que ela diz é verdade no mapa: "perderam três seguidos" só depois de três derrotas,
 *  "último round do half" só no 12, eco só com o dinheiro curto. Sem regra, serve a qualquer momento. */
const CONTEXT_RULES: Array<[RegExp, (ctx: RoundContext) => boolean, string]> = [
  [/perde(ram|u) (três|3) rounds/, (ctx) => ctx.lossStreak >= 3, 'depois de perder 3 rounds seguidos'],
  [/ganhou dois rounds seguidos/, (ctx) => ctx.winStreak >= 2, 'depois de ganhar 2 rounds seguidos'],
  [/perdeu o pistol/, (ctx) => (ctx.round === 2 || ctx.round === 14) && ctx.lastWon === false, 'round 2 ou 14, depois de perder o pistol'],
  [/ganhou o pistol/, (ctx) => (ctx.round === 2 || ctx.round === 14) && ctx.lastWon === true, 'round 2 ou 14, depois de ganhar o pistol'],
  [/depois do pistol/, (ctx) => ctx.round === 2 || ctx.round === 14, 'round 2 ou 14'],
  [/pistol round|pistola no round 1/, (ctx) => ctx.round === 1 || ctx.round === 13, 'round de pistol (1 ou 13)'],
  [/último round do half|decisivo para o half/, (ctx) => ctx.round === 12, 'round 12 (último do half)'],
  [/empatado em 12 a 12/, (ctx) => ctx.us === 12 && ctx.them === 12, 'placar 12 a 12'],
  [/primeiro round da prorrogação/, (ctx) => ctx.round >= 25 && (ctx.round - 25) % 6 === 0, 'primeiro round de cada prorrogação'],
  [/(último round|última entrada) para (fechar|ganhar) o mapa|último round do mapa/, (ctx) => mapTarget(ctx.us, ctx.them) - ctx.us === 1, 'match point a favor'],
  [/fim do mapa/, (ctx) => mapTarget(ctx.us, ctx.them) - Math.max(ctx.us, ctx.them) <= 2, 'fim do mapa (alguém a 2 rounds de fechar)'],
  [/cinco rounds atrás/, (ctx) => ctx.them - ctx.us >= 5, '5 ou mais rounds atrás'],
  [/perdendo e sem energia/, (ctx) => ctx.them - ctx.us >= 3, '3 ou mais rounds atrás'],
  [/placar apertado/, (ctx) => Math.abs(ctx.us - ctx.them) <= 2 && ctx.us + ctx.them >= 11, 'placar com até 2 de diferença do round 12 em diante'],
  [/eco round|está no eco|economia do time|economia apertada|dinheiro curto|sem dinheiro|pouco dinheiro/, (ctx) => ctx.money !== null && ctx.money < LOW_MONEY, 'seu time com menos de US$ 2.400 por jogador'],
  [/round de força/, (ctx) => ctx.money !== null && ctx.money < FULL_BUY, 'seu time abaixo da compra cheia (US$ 3.600)'],
  [/anti-eco|contra eco|economia quebrada/, (ctx) => ctx.theirMoney !== null && ctx.theirMoney < LOW_MONEY, 'adversário com menos de US$ 2.400 por jogador'],
  [/contra força|fez força/, (ctx) => ctx.theirMoney !== null && ctx.theirMoney < FULL_BUY, 'adversário abaixo da compra cheia (US$ 3.600)']
];

/** O placar ou o dinheiro que o texto cita, em português: para a planilha e a especificação. */
export const situationNeeds = (situation: Pick<ClutchSituation, 'text'>): string[] =>
  CONTEXT_RULES.filter(([pattern]) => pattern.test(situation.text.toLowerCase())).map(([, , label]) => label);

export function situationFits(situation: Pick<ClutchSituation, 'text'>, ctx: RoundContext | null): boolean {
  const text = situation.text.toLowerCase();
  const rules = CONTEXT_RULES.filter(([pattern]) => pattern.test(text));
  if (!rules.length) return true;
  return Boolean(ctx) && rules.every(([, fits]) => fits(ctx!));
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export type ReadQuality = 'good' | 'ok' | 'bad';

/** Quantos pontos acima da média dos parceiros você começa a carregar o time (fator craque > 0). */
export const STAR_GAP_START = 4;
/** Quantos pontos acima da média dos parceiros você é o craque por inteiro (fator craque 1). */
export const STAR_GAP_FULL = 12;

/** Fator craque: 0 até 4 pontos acima dos parceiros, 1 a partir de 12 acima. */
export const starFactor = (playerOverall: number, matesOverall: number): number =>
  clamp((playerOverall - matesOverall - STAR_GAP_START) / (STAR_GAP_FULL - STAR_GAP_START), 0, 1);

/** O histórico das suas calls: quantas, quantas leituras certas e quantos rounds ganhos, por estilo. */
export interface DecisionLog {
  calls: number;
  good: number;
  ok: number;
  bad: number;
  roundsWon: number;
  byProfile: Partial<Record<ClutchProfile, { calls: number; good: number; won: number }>>;
  /** As últimas 12 calls: campeonato (temporada:índice), se ganhou o round e se era match point de alguém. */
  recent?: Array<{ key: string; won: boolean; matchPoint: boolean }>;
}

export const EMPTY_DECISIONS: DecisionLog = { calls: 0, good: 0, ok: 0, bad: 0, roundsWon: 0, byProfile: {} };

export function logDecision(log: DecisionLog | undefined, profile: ClutchProfile, quality: ReadQuality, won: boolean, call?: { key: string; matchPoint: boolean }): DecisionLog {
  const base = log ?? EMPTY_DECISIONS;
  const mine = base.byProfile[profile] ?? { calls: 0, good: 0, won: 0 };
  return {
    ...(call ? { recent: [...(base.recent ?? []), { key: call.key, won, matchPoint: call.matchPoint }].slice(-12) } : base.recent ? { recent: base.recent } : {}),
    calls: base.calls + 1,
    good: base.good + (quality === 'good' ? 1 : 0),
    ok: base.ok + (quality === 'ok' ? 1 : 0),
    bad: base.bad + (quality === 'bad' ? 1 : 0),
    roundsWon: base.roundsWon + (won ? 1 : 0),
    byProfile: { ...base.byProfile, [profile]: { calls: mine.calls + 1, good: mine.good + (quality === 'good' ? 1 : 0), won: mine.won + (won ? 1 : 0) } }
  };
}
