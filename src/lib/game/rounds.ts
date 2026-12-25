import { botEcoCall, botShouldTimeout, botSidePick, styleSidePreference } from './bot-policies';
import { MAP_SIDE_BIAS } from './maps';
import { getEligibleSlotRoles } from './roleRules';
import { RAW_WIN_DIVISOR, getWinProbability, type SeededRng } from './simulation';
import {
  CLUTCH_CARRY_MISS_STEP,
  CLUTCH_CARRY_SERIES_SHARE,
  CLUTCH_CARRY_STEP,
  CLUTCH_CARRY_UNDERDOG_STEP,
  MAX_CLUTCH_CARRY,
  MIN_CLUTCH_CARRY,
  STAR_CARRY_CAP_BONUS,
  STAR_CARRY_STEP_BONUS,
  UNDERDOG_CARRY_CAP_BONUS
} from './playerCareer/tuning';
import type {
  BuyType,
  ClutchIntent,
  CombatTeam,
  LineupSlotRole,
  MapId,
  MapResult,
  MapSide,
  OnlineGameMode,
  OrgStyle,
  Player,
  Roster,
  RoundBomb,
  RoundDetail,
  RoundEnding,
  RoundHighlight,
  RoundKill,
  RoundScore,
  RoundTag,
  SeriesDecision,
  TeamEconomy,
  TeamSide,
  TimeoutTiming,
  Weapon
} from './types';

export type Controller = 'human' | 'bot';

export type MapDecision =
  | { type: 'side'; side: MapSide }
  | { type: 'eco-call'; call: 'force' | 'eco' };

export type MapPendingDecision =
  | { type: 'side'; teamId: string; side: TeamSide }
  | { type: 'eco-call'; teamId: string; side: TeamSide; roundNumber: number; money: number };

export interface MapStateOptions {
  rng: SeededRng;
  mapNumber?: number;
  mapId?: MapId;
  powerBonusA?: number;
  powerBonusB?: number;
  rosterA?: Roster;
  rosterB?: Roster;
  /** Team that chooses its starting side. Omit (or pass null) for a coin flip. */
  sidePickerTeamId?: string | null;
  controllers?: { a: Controller; b: Controller };
  pickedBy?: string | null;
  /** Queue the map is played in; the tactical timeout weighs more in PRO and in the Resenha modes. */
  mode?: OnlineGameMode;
  /** Variance scale of the series this map belongs to (1 = always; <1 flattens the map swing). */
  varianceScale?: number;
  /** Embalo das calls (carreira) herdado do mapa anterior da série. */
  clutchCarry?: Record<TeamSide, number>;
}

export interface TeamRuntime {
  team: CombatTeam;
  roster: Roster | null;
  awpers: Player[];
  money: number;
  lossStreak: number;
  /** Rounds lost in a row in the current half (resets on a win and at every half); drives the timeout window. */
  consecutiveLosses: number;
  momentum: number;
  timeoutsRemaining: number;
  maxDeficit: number;
  /** Buy the team committed to for the next round (eco call). */
  plannedBuy: BuyType | null;
  /** After saving on purpose the team buys as soon as it can afford rifles. */
  savedForBuy: boolean;
  /** Player who survived the last round holding the AWP: the rifle stays with them for free. */
  awpHolderId: string | null;
}

export interface MapState {
  mapNumber: number;
  /** Variance scale inherited from the series (<1 flattens the map swing, round noise and pistol luck). */
  varianceScale: number;
  mapId?: MapId;
  mode: OnlineGameMode;
  rng: SeededRng;
  controllers: { a: Controller; b: Controller };
  teams: { a: TeamRuntime; b: TeamRuntime };
  scoreA: number;
  scoreB: number;
  rounds: RoundScore[];
  details: RoundDetail[];
  halves: Array<{ a: number; b: number }>;
  halfStart: { a: number; b: number };
  aStartsCt: boolean | null;
  sidePicker: TeamSide | null;
  pickedBy: string | null;
  pendingSide: TeamSide | null;
  pendingEcoCall: { side: TeamSide; roundNumber: number } | null;
  pendingTimeout: TeamSide | null;
  /** Probability edge the armed timeout gives its caller in the next round, and how well timed it was. */
  pendingTimeoutBonus: number;
  pendingTimeoutTiming: TimeoutTiming | null;
  /** One-round probability edge from a clutch call (player career): shifts the next round, then clears. `followUp` marca o
   *  empurrão do round seguinte à call (live.ts), que não é call e não gera embalo. */
  pendingClutchCall: {
    side: TeamSide;
    edge: number;
    followUp?: boolean;
    /** Fator craque (0-1) de quem chama: amplia o acerto e o teto do medidor das calls. */
    star?: number;
    /** A leitura da call (decisions.ts): acerto e erro do medidor saem dela. Sem ela, vale o sinal do edge. */
    quality?: 'good' | 'ok' | 'bad';
    /** O que a call manda o jogador fazer no round (matar, salvar, plantar…), que o motor obriga a acontecer. */
    script?: ClutchScript;
  } | null;
  /** Clutch calls this map already consumed (the career caps them; OT loosens the cap). */
  clutchCallsUsed: number;
  /** Medidor das calls (carreira, MIN_CLUTCH_CARRY a MAX_CLUTCH_CARRY): acerto inclina o resto do mapa pra quem chamou, erro pro rival. */
  clutchCarry?: Record<TeamSide, number>;
  /** Inclinação da carreira para o round (fôlego de quem está atrás), por `setCareerLift`. */
  careerLift?: { side: TeamSide; edge: number } | null;
  /** O que a carreira liga por cima do motor neste mapa (carteiras, linha do tempo, embalo). Ausente nos outros modos. */
  rules?: RoundRules | null;
  /** Round aberto e ainda não fechado (carreira, decisão no meio do round). Os outros modos abrem e fecham na mesma hora. */
  draft?: RoundDraft | null;
  finished: boolean;
  winner: TeamSide | null;
  comeback: TeamSide | null;
  decisions: SeriesDecision[];
}

export class MapDecisionError extends Error {
  constructor(public readonly code: 'DECISION_NOT_PENDING' | 'INVALID_DECISION' | 'TIMEOUT_UNAVAILABLE' | 'MAP_FINISHED', message: string) {
    super(message);
    this.name = 'MapDecisionError';
  }
}

const START_MONEY = 800;
const MAX_MONEY = 16000;
const OVERTIME_MONEY = 10000;
const LOSS_BONUS = [1400, 1900, 2400, 2900, 3400];
const WIN_REWARD: Record<RoundEnding, number> = { elimination: 3250, bomb: 3500, defuse: 3500, time: 3250 };
const KILL_REWARD: Record<Weapon, number> = {
  ak47: 300, m4a1: 300, famas: 300, galil: 300, awp: 100, usp: 300, glock: 300, deagle: 300,
  fiveseven: 300, p250: 300, tec9: 300, mac10: 600, mp9: 600, knife: 1500
};
const BUY_COST: Record<BuyType, number> = { pistol: 650, eco: 450, force: 2700, full: 4700 };
const SAVE_COST = 200;
const AWP_EXTRA_COST = 450;
const FULL_BUY_MONEY = 3600;
/** Share of a buy the round winner has to replace: utility plus the gear of the players who died. */
const WINNER_REBUY_BASE = 0.2;
const BUY_RANK: Record<BuyType, number> = { eco: 0, pistol: 1, force: 1, full: 2 };
/** Round-win edge of each buy: the difference between the two teams' values is added to the round probability. */
const BUY_EDGE: Record<BuyType, number> = { eco: 0, pistol: 0.112, force: 0.19, full: 0.35 };
/**
 * Kills the losing team gets before the round is decided, as weights for 0..4 kills, indexed by the buy gap
 * (winner rank minus loser rank, -2..2). A full buy that loses to an eco still trades most of its players;
 * an eco that loses to a full buy rarely gets more than one.
 */
const LOSER_KILL_WEIGHTS: number[][] = [
  [1, 3, 12, 48, 36],
  [1, 5, 20, 50, 24],
  [1, 4, 26, 53, 16],
  [13, 23, 33, 25, 6],
  [45, 35, 15, 4, 1]
];
/** Winner kills when the bomb or the clock decides the round instead of a wipe, as weights for 1..5 kills. */
const WINNER_KILL_WEIGHTS: Record<Exclude<RoundEnding, 'elimination'>, number[]> = {
  bomb: [3, 8, 27, 36, 26],
  defuse: [3, 8, 27, 36, 26],
  time: [6, 16, 38, 40, 0]
};
/** Carreira: kills do TR no round que a C4 leva (o resto dos CTs guardou). */
const SAVE_KILL_WEIGHTS = [0, 14, 38, 36, 12];
/** Carreira: um TR foge vivo com a C4 plantada, e o round que acaba no relógio com o TR em vantagem. */
const TS_RUN_CHANCE = 0.08;
const LATE_CLOCK_CHANCE = 0.2;
/** Carreira: com os TRs levando, quanto o CT troca a eliminação por guardar a arma. */
const CT_SAVE_SHARE = 0.25;
/** Carreira: sem round seguinte, o último CT no retake que não chega a tempo na C4. */
const LATE_RETAKE_CHANCE = 0.12;
/**
 * Multiplier on a player's chance of the next kill by the kills it already has in the round: after an opening kill the
 * teammates take the trades, so 3Ks stay uncommon, 4Ks rare and aces an event (about one every four hundred rounds).
 * Stars (95+) keep a hotter hand than role players.
 */
const HOT_HAND = [1, 0.62, 0.22, 0.3, 0.45];
const STAR_HOT_HAND = [1, 0.75, 0.45, 0.6, 1];
const STAR_OVERALL = 95;
export const hotHand = (player: Player, kills: number) => {
  const table = number(player.overall, 75) >= STAR_OVERALL ? STAR_HOT_HAND : HOT_HAND;
  return table[Math.min(table.length - 1, kills)];
};
/**
 * Share of the rounds in which the winner's last survivor beats N enemies alone. Real clutch kings sit around 20% in
 * 1v3s; ordinary players well under 10%. A rejected draw reorders the kills so the round is decided by a trade instead.
 */
const CLUTCH_ACCEPTANCE: Record<number, number> = { 2: 1, 3: 0.35, 4: 0.14, 5: 0.05 };
/** How much each position weighs in the frag split: entries and lurkers create the picks, IGLs and supports set them up. */
const ROLE_KILL_FACTOR: Record<LineupSlotRole, number> = { entry: 1.06, lurker: 1.05, rifler: 1.03, awper: 1, igl: 0.96, support: 0.95 };
const MOMENTUM_STEP = 0.01;
const MAX_MOMENTUM = 5;
// ---------------------------------------------------------------------------------------------------------------
// Caráter SITUACIONAL dos estilos de 2026 (tempo / reativo / resiliente), round a round. Cada um brilha num lugar
// e paga noutro — não existe tabela fixa de counters: o confronto nasce daqui, do economy e do momentum.
// ---------------------------------------------------------------------------------------------------------------
/** Pistol do Tempo: o ritmo alto começa na pistola. */
export const TEMPO_PISTOL_EDGE = 0.015;
/** Sequência de rounds: o momentum positivo do Tempo engata mais forte. */
export const TEMPO_MOMENTUM_GAIN = 1.25;
/** Com 2+ rounds de momentum, o Tempo pressiona o plano tático (que precisa de tempo para executar). */
export const TEMPO_PRESSURE_VS_TACTICAL = 0.02;
/** O Reativo pune o erro do rival: contra eco/force ele converte melhor. */
export const REATIVO_PUNISH = 0.015;
/** E se adapta ao próprio caos: o round quebrado do Reativo dói menos. */
export const REATIVO_ADAPT = 0.015;
/** O Resiliente sente menos a penalidade de momentum negativo (mantém a cabeça fria após derrotas). */
export const RESILIENTE_MOMENTUM_DAMP = 0.6;
/** Janela de timeout do Resiliente: mais larga que a dos outros (2–5 derrotas seguidas valem efeito cheio; era 2–6). */
export const RESILIENTE_TIMEOUT_WINDOW = { from: 2, to: 5 } as const;
/** Aceite de clutch do Resiliente: multiplica a chance de o 1vX ser jogado até o fim (era 1.25; aparado em 2026-09-23). */
export const RESILIENTE_CLUTCH_ACCEPT = 1.15;
/** Série longa: no mapa decididor (3º em diante) a cabeça fria do Resiliente vale por si. */
export const RESILIENTE_DECIDER_EDGE = 0.02;
/** Round-win edge of a well-timed tactical timeout, by queue: barely felt in Normal/Ranked, decisive in PRO and Resenha. */
export const TIMEOUT_BONUS_BY_MODE: Record<OnlineGameMode, number> = { premier: 0.03, faceit: 0.03, pro: 0.08, fun: 0.1, max_fun: 0.1, dynasty: 0.03 };
/** O plano Tático trata a pausa como identidade (2026-09-23): efeito de fila PRO mesmo nas filas comuns. */
export const TACTICAL_TIMEOUT_FLOOR = 0.08;
/** A pistola do Equilibrado (2026-09-23): o plano seguro começa melhor — edge nos rounds de pistola (era 1.5%). */
export const BALANCED_PISTOL_EDGE = 0.025;
/** E converte a começada: cada pistola ganha no mapa vale +1% nos rounds de gun seguintes (as duas = +2%). */
export const BALANCED_PISTOL_CARRY = 0.01;
/** A nevasca conquistada (2026-09-24): Agressivo com 5+ rounds seguidos (momentum no teto) engata o dobro. */
export const AGGRESSIVE_STREAK_MOMENTUM = 2;
/** E carrega a nevasca: mapa vencido por um Agressivo com 6+ rounds seguidos vale bônus no mapa seguinte da série. */
export const MAP_STREAK_CARRY = 0.5;
export const MAP_STREAK_ROUNDS = 6;
/** Straight losses in the half during which a timeout has its full effect; earlier or later it keeps a third of it. */
export const TIMEOUT_WINDOW = { from: 2, to: 4 } as const;
export const TIMEOUT_OFF_WINDOW_FACTOR = 1 / 3;
/** The Resiliente organization keeps its window open for longer: the pause arrives when it still helps. */
export const timeoutWindowFor = (style: OrgStyle | undefined) => (style === 'resiliente' ? RESILIENTE_TIMEOUT_WINDOW : TIMEOUT_WINDOW);
export const timeoutTiming = (consecutiveLosses: number, style?: OrgStyle): TimeoutTiming => {
  const window = timeoutWindowFor(style);
  return consecutiveLosses < window.from ? 'early' : consecutiveLosses <= window.to ? 'window' : 'late';
};
export const timeoutBonus = (mode: OnlineGameMode, timing: TimeoutTiming, style?: OrgStyle) =>
  Math.max(TIMEOUT_BONUS_BY_MODE[mode] ?? TIMEOUT_BONUS_BY_MODE.premier, style === 'tactical' ? TACTICAL_TIMEOUT_FLOOR : 0) *
  (timing === 'window' ? 1 : TIMEOUT_OFF_WINDOW_FACTOR);
const REGULATION_ROUNDS = 24;
const HALF_ROUNDS = 12;
const OVERTIME_HALF_ROUNDS = 3;
const COMEBACK_DEFICIT = 4;

export const HEADSHOT_RATE: Record<Weapon, number> = {
  ak47: 0.45, m4a1: 0.42, famas: 0.4, galil: 0.4, awp: 0.08, usp: 0.52, glock: 0.48, deagle: 0.58,
  fiveseven: 0.5, p250: 0.5, tec9: 0.42, mac10: 0.33, mp9: 0.35, knife: 0
};

const number = (value: number | null | undefined, fallback: number) => (Number.isFinite(value) ? Number(value) : fallback);
const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));
const other = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
const playerName = (player: Player) => player.nickname?.trim() || player.id;

const pick = <T,>(rng: SeededRng, options: Array<[T, number]>): T => {
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = rng() * total;
  for (const [value, weight] of options) {
    cursor -= weight;
    if (cursor <= 0) return value;
  }
  return options[options.length - 1][0];
};

const isAwper = (player: Player, roles?: Map<string, LineupSlotRole>) => {
  const assigned = roles?.get(player.id);
  if (assigned) return assigned === 'awper';
  return getEligibleSlotRoles(player).includes('awper') || (player.awp ?? 0) >= 85;
};

export const roleOf = (player: Player, roster: Roster | null): LineupSlotRole => roster?.roles?.get(player.id) ?? getEligibleSlotRoles(player)[0] ?? 'rifler';

export const killerWeight = (player: Player, holdsAwp: boolean, role: LineupSlotRole) => {
  const base = (player.firepower ?? 70) * 0.6 + (player.entry ?? 65) * 0.25 + (player.overall ?? 75) * 0.15;
  const awpBonus = holdsAwp ? (player.awp ?? 70) * 0.25 : 0;
  // Raised to a power so stars take a bigger share of the frags than role players, without the AWP running away with every round.
  return (Math.max(10, base + awpBonus) * ROLE_KILL_FACTOR[role]) ** 1.3;
};

export const victimWeight = (player: Player) => Math.max(10, 115 - (player.consistency ?? 65) * 0.35 - (player.mental ?? 65) * 0.15);

const rosterAverage = (roster: Roster | null, keys: Array<keyof Player>, fallback: number) => {
  if (!roster?.players.length) return fallback;
  const values = roster.players.flatMap((player) => keys.map((key) => number(player[key] as number, fallback)));
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

/** Steadier lineups swing less: 0 for consistency ≤ 70, 1 for consistency ≥ 100. */
export const stabilityOf = (team: Pick<CombatTeam, 'consistency'>) => clamp((number(team.consistency, 80) - 70) / 30, 0, 1);

function chooseBuy(runtime: TeamRuntime, pistolRound: boolean, rng: SeededRng): TeamEconomy {
  const money = runtime.money;
  const rounded = Math.round(money);
  const hasAwper = runtime.roster ? runtime.awpers.length > 0 : true;
  if (pistolRound) return { buy: 'pistol', awp: false, money: rounded };
  const economy = chooseBuyWithMoney(runtime, money, rounded, hasAwper, rng);
  // A saved AWP comes back for free, whatever the team buys around it.
  return runtime.awpHolderId && !economy.awp ? { ...economy, awpKept: true } : economy;
}

function chooseBuyWithMoney(runtime: TeamRuntime, money: number, rounded: number, hasAwper: boolean, rng: SeededRng): TeamEconomy {
  if (runtime.plannedBuy) {
    const planned = runtime.plannedBuy;
    runtime.plannedBuy = null;
    if (planned === 'eco') {
      runtime.savedForBuy = true;
      return { buy: 'eco', awp: false, money: rounded };
    }
    return { buy: 'force', awp: false, money: rounded };
  }
  if (runtime.savedForBuy && money >= 3200) {
    runtime.savedForBuy = false;
    return { buy: 'full', awp: hasAwper && money >= 5600 && rng() < 0.85, money: rounded };
  }
  if (money < 1900) return { buy: 'eco', awp: false, money: rounded };
  if (money < FULL_BUY_MONEY) {
    // Teams sometimes save with ~3.4k to guarantee a full buy next round.
    if (money >= 3400 && rng() < 0.3) {
      runtime.savedForBuy = true;
      return { buy: 'eco', awp: false, money: rounded };
    }
    return { buy: 'force', awp: false, money: rounded };
  }
  runtime.savedForBuy = false;
  const awp = hasAwper && money >= 5600 && rng() < 0.85;
  return { buy: 'full', awp, money: rounded };
}

function chooseWeapon(buy: TeamEconomy, side: MapSide, holdsAwp: boolean, rng: SeededRng, star = false): Weapon {
  if (rng() < 0.015) return 'knife';
  const sidePistol: Weapon = side === 'ct' ? 'usp' : 'glock';
  // On a force buy the team drops the one rifle it can afford to its star, who then carries the round.
  if (buy.buy === 'force' && star && rng() < 0.6) return side === 'ct' ? 'm4a1' : 'ak47';
  if (holdsAwp && (buy.buy === 'force' || buy.buy === 'eco')) return pick(rng, [['awp', 80], ['deagle', 20]]);
  switch (buy.buy) {
    case 'pistol':
      return pick(rng, [[sidePistol, 88], ['deagle', 12]]);
    case 'eco':
      return pick(rng, [['p250', 40], [side === 'ct' ? 'fiveseven' : 'tec9', 25], ['deagle', 20], [sidePistol, 15]]);
    case 'force':
      return side === 'ct'
        ? pick(rng, [['famas', 45], ['mp9', 25], ['deagle', 20], ['usp', 10]])
        : pick(rng, [['galil', 45], ['mac10', 25], ['deagle', 20], ['glock', 10]]);
    case 'full':
      if (holdsAwp) return pick(rng, [['awp', 85], ['deagle', 15]]);
      return side === 'ct'
        ? pick(rng, [['m4a1', 85], ['deagle', 10], ['usp', 5]])
        : pick(rng, [['ak47', 85], ['deagle', 10], ['glock', 5]]);
  }
}

const halfIndexOf = (roundIndex: number) =>
  roundIndex < REGULATION_ROUNDS ? Math.floor(roundIndex / HALF_ROUNDS) : 2 + Math.floor((roundIndex - REGULATION_ROUNDS) / OVERTIME_HALF_ROUNDS);

function sideAFor(roundIndex: number, aStartsCt: boolean): MapSide {
  const aIsCt = halfIndexOf(roundIndex) % 2 === 0 ? aStartsCt : !aStartsCt;
  return aIsCt ? 'ct' : 't';
}

/** What one point of raw power is worth on the scale this team's power is on (levels are `COURT_SPREAD` times wider). */
const powerUnit = (team: CombatTeam): number => (team.powerDivisor ?? RAW_WIN_DIVISOR) / RAW_WIN_DIVISOR;

const createRuntime = (team: CombatTeam, roster: Roster | undefined, variation: number, bonus: number): TeamRuntime => ({
  // The map swing and the map bonus are raw-power numbers: on the level scale they grow with the ruler, like everything else.
  team: { ...team, power: team.power + (variation + bonus) * powerUnit(team) },
  roster: roster?.players.length ? roster : null,
  awpers: roster?.players.filter((player) => isAwper(player, roster.roles)) ?? [],
  money: START_MONEY,
  lossStreak: 0,
  consecutiveLosses: 0,
  momentum: 0,
  timeoutsRemaining: 1,
  maxDeficit: 0,
  plannedBuy: null,
  savedForBuy: false,
  awpHolderId: null
});

export function createMapState(teamA: CombatTeam, teamB: CombatTeam, options: MapStateOptions): MapState {
  const { rng } = options;
  const varianceScale = options.varianceScale ?? 1;
  const swing = (team: CombatTeam) => (rng() - 0.5) * 4 * (1 - stabilityOf(team) * 0.5) * varianceScale;
  const variationA = swing(teamA);
  const variationB = swing(teamB);
  const sidePicker: TeamSide | null = options.sidePickerTeamId === teamA.id ? 'a' : options.sidePickerTeamId === teamB.id ? 'b' : null;
  const coinFlip = rng() < 0.5;
  return {
    mapNumber: options.mapNumber ?? 1,
    varianceScale,
    mapId: options.mapId,
    mode: options.mode ?? 'premier',
    rng,
    controllers: options.controllers ?? { a: 'bot', b: 'bot' },
    teams: {
      a: createRuntime(teamA, options.rosterA, variationA, options.powerBonusA ?? 0),
      b: createRuntime(teamB, options.rosterB, variationB, options.powerBonusB ?? 0)
    },
    scoreA: 0,
    scoreB: 0,
    rounds: [],
    details: [],
    halves: [],
    halfStart: { a: 0, b: 0 },
    aStartsCt: sidePicker ? null : coinFlip,
    sidePicker,
    pickedBy: options.pickedBy ?? null,
    pendingSide: sidePicker,
    pendingEcoCall: null,
    pendingTimeout: null,
    pendingTimeoutBonus: 0,
    pendingTimeoutTiming: null,
    pendingClutchCall: null,
    clutchCallsUsed: 0,
    clutchCarry: { a: options.clutchCarry?.a ?? 0, b: options.clutchCarry?.b ?? 0 },
    finished: false,
    winner: null,
    comeback: null,
    decisions: []
  };
}

const teamIdOf = (state: MapState, side: TeamSide) => state.teams[side].team.id;

export function pendingDecision(state: MapState): MapPendingDecision | null {
  if (state.finished) return null;
  if (state.pendingSide) return { type: 'side', teamId: teamIdOf(state, state.pendingSide), side: state.pendingSide };
  if (state.pendingEcoCall) {
    return {
      type: 'eco-call',
      teamId: teamIdOf(state, state.pendingEcoCall.side),
      side: state.pendingEcoCall.side,
      roundNumber: state.pendingEcoCall.roundNumber,
      money: Math.round(state.teams[state.pendingEcoCall.side].money)
    };
  }
  return null;
}

export function applyDecision(state: MapState, decision: MapDecision, auto = false): void {
  const pending = pendingDecision(state);
  if (!pending || pending.type !== decision.type) throw new MapDecisionError('DECISION_NOT_PENDING', `No ${decision.type} decision is pending`);
  const mapIndex = state.mapNumber - 1;
  if (decision.type === 'side') {
    if (decision.side !== 'ct' && decision.side !== 't') throw new MapDecisionError('INVALID_DECISION', 'Side must be ct or t');
    const pickerIsCt = decision.side === 'ct';
    state.aStartsCt = pending.side === 'a' ? pickerIsCt : !pickerIsCt;
    state.pendingSide = null;
    state.decisions.push({ kind: 'side', teamId: pending.teamId, mapIndex, side: decision.side, auto });
    return;
  }
  if (pending.type !== 'eco-call') throw new MapDecisionError('DECISION_NOT_PENDING', 'No eco call is pending');
  if (decision.call !== 'force' && decision.call !== 'eco') throw new MapDecisionError('INVALID_DECISION', 'Eco call must be force or eco');
  state.teams[pending.side].plannedBuy = decision.call;
  state.pendingEcoCall = null;
  state.decisions.push({ kind: 'eco-call', teamId: pending.teamId, mapIndex, roundNumber: pending.roundNumber, call: decision.call, auto });
}

/** Resolves the pending decision with the bot policy (used for bots and for humans whose timer expired). */
export function autoDecide(state: MapState): void {
  const pending = pendingDecision(state);
  if (!pending) return;
  const runtime = state.teams[pending.side];
  if (pending.type === 'side') {
    applyDecision(state, { type: 'side', side: botSidePick(runtime.team, state.mapId, state.rng) }, true);
    return;
  }
  applyDecision(state, { type: 'eco-call', call: botEcoCall(runtime.team, runtime.money, state.rng) }, true);
}

/** Rounds a team has lost in a row in the current half (the timeout window opens at two and closes after four). */
export const getConsecutiveLosses = (state: MapState, teamId: string) =>
  teamIdOf(state, 'a') === teamId ? state.teams.a.consecutiveLosses : teamIdOf(state, 'b') === teamId ? state.teams.b.consecutiveLosses : 0;

export const getTimeoutsRemaining = (state: MapState, teamId: string) =>
  teamIdOf(state, 'a') === teamId ? state.teams.a.timeoutsRemaining : teamIdOf(state, 'b') === teamId ? state.teams.b.timeoutsRemaining : 0;

export const getCurrentSideA = (state: MapState): MapSide | null =>
  state.aStartsCt === null || state.finished ? null : sideAFor(state.rounds.length, state.aStartsCt);

export const getMapScore = (state: MapState) => ({ a: state.scoreA, b: state.scoreB, overtime: state.rounds.length >= REGULATION_ROUNDS });

export const getRounds = (state: MapState): RoundDetail[] => state.details;

export const isMapFinished = (state: MapState) => state.finished;

/** Calls a tactical timeout before the next round (one per half). Returns false when none is left. */
export function requestTimeout(state: MapState, teamId: string, auto = false): boolean {
  if (state.finished) throw new MapDecisionError('MAP_FINISHED', 'The map is over');
  const side: TeamSide | null = teamIdOf(state, 'a') === teamId ? 'a' : teamIdOf(state, 'b') === teamId ? 'b' : null;
  if (!side) throw new MapDecisionError('INVALID_DECISION', 'Unknown team');
  if (state.pendingTimeout || state.teams[side].timeoutsRemaining <= 0) return false;
  const timing = timeoutTiming(state.teams[side].consecutiveLosses, state.teams[side].team.style);
  state.teams[side].timeoutsRemaining -= 1;
  state.pendingTimeout = side;
  state.pendingTimeoutBonus = timeoutBonus(state.mode, timing, state.teams[side].team.style) * (state.teams[side].team.timeoutFactor ?? 1);
  state.pendingTimeoutTiming = timing;
  state.decisions.push({ kind: 'timeout', teamId, mapIndex: state.mapNumber - 1, roundNumber: state.rounds.length + 1, auto, timing });
  return true;
}

/** Hard cap of a clutch call's one-round edge: it swings the round, never owns it. */
export const MAX_CLUTCH_EDGE = 0.15;

// Embalo das calls (Carreira): os números moram na tabela de ajuste em playerCareer/tuning.ts e saem daqui com os mesmos
// nomes (o motor usa; os testes e live-series importam de rounds).
export {
  CLUTCH_CARRY_MISS_STEP,
  CLUTCH_CARRY_SERIES_SHARE,
  CLUTCH_CARRY_STEP,
  CLUTCH_CARRY_UNDERDOG_STEP,
  MAX_CLUTCH_CARRY,
  MIN_CLUTCH_CARRY,
  STAR_CARRY_CAP_BONUS,
  STAR_CARRY_STEP_BONUS,
  UNDERDOG_CARRY_CAP_BONUS
};

const clutchCarryOf = (state: MapState, side: TeamSide) => state.clutchCarry?.[side] ?? 0;

/** Teto da inclinação da carreira por round: fôlego, embalo e a call de antes do round somados. */
export const MAX_CAREER_LIFT = 0.25;

/** Inclinação da carreira para o round que vai rolar: empurra `side` em `edge` até ser trocada (0 desliga). */
export function setCareerLift(state: MapState, side: TeamSide, edge: number): void {
  const clamped = clamp(edge, 0, MAX_CAREER_LIFT);
  state.careerLift = clamped > 0 ? { side, edge: clamped } : null;
}

/** O que a call manda o jogador fazer no round. `kills` só vale para 'kill' (1 ou 2). */
export interface ClutchScript {
  playerId: string;
  intent: ClutchIntent;
  kills?: number;
}

/** Salvar a arma vale dinheiro no round seguinte: um rifle guardado, rateado pelos 5 (média por jogador). */
export const SAVED_WEAPON_MONEY = 600;

/** O roteiro que vale neste round: plantar só existe no TR e defusar só no CT (fora do lado, vira segurar). */
function roundScriptOf(call: MapState['pendingClutchCall'], sides: Record<TeamSide, MapSide>): RoundScript | null {
  if (!call?.script || call.followUp) return null;
  const { intent: wanted, playerId, kills } = call.script;
  const side = sides[call.side];
  const intent: ClutchIntent = (wanted === 'plant' && side !== 't') || (wanted === 'defuse' && side !== 'ct') ? 'hold' : wanted;
  return { side: call.side, playerId, intent, kills: intent === 'kill' ? clamp(Math.round(kills ?? 1), 1, 2) : 0 };
}

/** Arms the player-career clutch edge: the caller's next round shifts by ±edge, then the call is spent.
 *  Carreira: `options.star` é o fator craque (amplia acerto e teto do medidor, nunca o erro), `options.quality` a leitura
 *  (acerto e erro saem dela) e `options.script` faz o round obedecer a escolha (matar, salvar, plantar, defusar, apoiar). */
export function armClutchCall(state: MapState, side: TeamSide, edge: number, options: { star?: number; quality?: 'good' | 'ok' | 'bad'; script?: ClutchScript } = {}): void {
  if (state.finished) throw new MapDecisionError('MAP_FINISHED', 'The map is over');
  const clamped = Math.max(-MAX_CLUTCH_EDGE, Math.min(MAX_CLUTCH_EDGE, edge));
  state.pendingClutchCall = {
    side,
    edge: clamped,
    ...(options.star ? { star: clamp(options.star, 0, 1) } : {}),
    ...(options.quality ? { quality: options.quality } : {}),
    ...(options.script ? { script: options.script } : {})
  };
  state.clutchCallsUsed += 1;
}

function roundProbabilityA(state: MapState, roundIndex: number, economy: { a: TeamEconomy; b: TeamEconomy }, sideA: MapSide): number {
  const { a, b } = state.teams;
  const base = getWinProbability(a.team, b.team);
  const pistolRound = roundIndex === 0 || roundIndex === HALF_ROUNDS;
  const overtime = roundIndex >= REGULATION_ROUNDS;
  // Whoever is CT gets the map's CT tilt; each team's style adds its own preference for the side it is playing.
  const sideBias = (sideA === 'ct' ? 1 : -1) * ((state.mapId ? MAP_SIDE_BIAS[state.mapId] : 0) + styleSidePreference(a.team.style) + styleSidePreference(b.team.style) + (a.team.coachSidePreference ?? 0) + (b.team.coachSidePreference ?? 0));
  // Situational style edges, written once and applied A−B (no fixed counter table: the matchup is the situation).
  const tempoPistolEdge = (team: CombatTeam) => (team.style === 'tempo' ? TEMPO_PISTOL_EDGE : 0);
  const balancedPistolEdge = (team: CombatTeam) => (team.style === 'balanced' ? BALANCED_PISTOL_EDGE : 0);
  const broken = (buy: BuyType) => buy === 'eco' || buy === 'force';
  const reativoEdge = (own: TeamEconomy, opp: TeamEconomy, style: OrgStyle | undefined) =>
    style === 'reativo' ? (broken(opp.buy) ? REATIVO_PUNISH : 0) + (broken(own.buy) ? REATIVO_ADAPT : 0) : 0;
  // O antídoto (2026-09-24): contra o Equilibrado, o Resiliente perde os trunfos situacionais — decididor, clutch
  // e damp não disparando, o plano seguro devolve o azarão ao chão (a zebra, idem, em getWinProbability).
  const deciderEdge = (team: CombatTeam, opponent: CombatTeam) => (state.mapNumber >= 3 && team.style === 'resiliente' && opponent.style !== 'balanced' ? RESILIENTE_DECIDER_EDGE : 0);
  // O Equilibrado converte a começada (2026-09-23): cada pistola ganha no mapa vale +1% nos guns seguintes.
  const balancedCarry = (side: 'a' | 'b') => {
    if (state.teams[side].team.style !== 'balanced') return 0;
    const wonPistol = (index: number) => {
      const round = state.rounds[index];
      if (!round) return false;
      return round[side] > (index === 0 ? 0 : state.rounds[index - 1][side]);
    };
    let carry = 0;
    if (roundIndex > 0 && roundIndex < HALF_ROUNDS && wonPistol(0)) carry += BALANCED_PISTOL_CARRY;
    if (roundIndex > HALF_ROUNDS && wonPistol(HALF_ROUNDS)) carry += BALANCED_PISTOL_CARRY;
    return carry;
  };
  let probability: number;
  if (pistolRound) {
    const pistolSkill = (rosterAverage(a.roster, ['firepower', 'entry'], 80) - rosterAverage(b.roster, ['firepower', 'entry'], 80)) * 0.004;
    // A pistola vira menos moeda quando a variância da série está achatada (festa): o skill pesa mais —
    // por isso o fator de achatamento SOBE quando a escala desce (0,3 na escala 1; 0,45 na 0,5).
    probability = 0.5 + (base - 0.5) * (0.3 + 0.3 * (1 - state.varianceScale)) + pistolSkill + sideBias * 0.5 + tempoPistolEdge(a.team) - tempoPistolEdge(b.team) + balancedPistolEdge(a.team) - balancedPistolEdge(b.team);
  } else {
    const economyEdge = state.rules ? state.rules.edge('a') - state.rules.edge('b') : BUY_EDGE[economy.a.buy] - BUY_EDGE[economy.b.buy];
    // Gains scale for the tempo pace and the aggressive full streak; losses are damped for the resilient head
    // UNLESS the balanced plan is asking (o antídoto, 2026-09-24) — momentum cuts both ways.
    const momentumEdge = (team: typeof a, opponent: CombatTeam) => {
      const step = MOMENTUM_STEP
        * (team.team.style === 'tempo' && team.momentum > 0 ? TEMPO_MOMENTUM_GAIN : 1)
        * (team.team.style === 'aggressive' && team.momentum >= MAX_MOMENTUM ? AGGRESSIVE_STREAK_MOMENTUM : 1)
        * (team.team.style === 'resiliente' && team.momentum < 0 && opponent.style !== 'balanced' ? RESILIENTE_MOMENTUM_DAMP : 1);
      return step * team.momentum * (1 - clamp((number(opponent.mental, 80) - 80) / 100, -0.2, 0.2));
    };
    const tempoPressure = (team: typeof a, opponent: CombatTeam) =>
      team.team.style === 'tempo' && team.momentum >= 2 && opponent.style === 'tactical' ? TEMPO_PRESSURE_VS_TACTICAL : 0;
    probability = base + economyEdge + sideBias + balancedCarry('a') - balancedCarry('b')
      + momentumEdge(a, b.team) - momentumEdge(b, a.team)
      + tempoPressure(a, b.team) - tempoPressure(b, a.team)
      + reativoEdge(economy.a, economy.b, a.team.style) - reativoEdge(economy.b, economy.a, b.team.style);
  }
  probability += deciderEdge(a.team, b.team) - deciderEdge(b.team, a.team);
  if (state.pendingTimeout) probability += state.pendingTimeout === 'a' ? state.pendingTimeoutBonus : -state.pendingTimeoutBonus;
  if (state.pendingClutchCall) probability += state.pendingClutchCall.side === 'a' ? state.pendingClutchCall.edge : -state.pendingClutchCall.edge;
  probability += clutchCarryOf(state, 'a') - clutchCarryOf(state, 'b');
  if (state.careerLift) probability += state.careerLift.side === 'a' ? state.careerLift.edge : -state.careerLift.edge;
  if (overtime) {
    // Nerves: mental and clutch decide overtime, and the resilient lineup leans on its clutch a little harder.
    const overtimeHead = (team: CombatTeam) => team.style === 'resiliente'
      ? (number(team.mental, 80) + number(team.clutch, 80) * 1.5) / 2.5
      : (number(team.mental, 80) + number(team.clutch, 80)) / 2;
    probability += (overtimeHead(a.team) - overtimeHead(b.team)) / 550;
  }
  const noise = (state.rng() - 0.5) * 0.06 * state.varianceScale;
  return clamp(probability + noise, 0.03, 0.97);
}

/** Antes disso ninguém chegou no bombsite: quem vai plantar não morre na abertura do round. */
const PLANT_EARLIEST_SECOND = 30;

/** O roteiro da call já resolvido para o round: lado de quem chamou e a intenção que de fato vale aqui. */
export interface RoundScript {
  side: TeamSide;
  playerId: string;
  intent: ClutchIntent;
  kills: number;
}

function buildKills(state: MapState, winner: TeamSide, ending: RoundEnding, economy: { a: TeamEconomy; b: TeamEconomy }, sides: Record<TeamSide, MapSide>, script: RoundScript | null = null, allIn = false) {
  const rng = state.rng;
  const loser = other(winner);
  const gap = BUY_RANK[economy[winner].buy] - BUY_RANK[economy[loser].buy];
  const rosters = { a: state.teams.a.roster, b: state.teams.b.roster };
  const rules = state.rules ?? null;
  const holderFor = (side: TeamSide): string | null => {
    if (rules) return rules.awpHolder(side);
    const runtime = state.teams[side];
    if (economy[side].awpKept && runtime.awpHolderId) return runtime.awpHolderId;
    if (!economy[side].awp || !runtime.awpers.length) return null;
    return runtime.awpHolderId ?? runtime.awpers[Math.floor(rng() * runtime.awpers.length)]?.id ?? null;
  };
  const awpHolder: Record<TeamSide, string | null> = { a: holderFor('a'), b: holderFor('b') };
  const starOf = (side: TeamSide): string | null => {
    const roster = rosters[side];
    if (!roster) return null;
    return [...roster.players].sort((left, right) => killerWeight(right, false, roleOf(right, roster)) - killerWeight(left, false, roleOf(left, roster)))[0]?.id ?? null;
  };
  const star: Record<TeamSide, string | null> = { a: starOf('a'), b: starOf('b') };
  const weighted = (weights: number[], offset: number) => pick(rng, weights.map((weight, index) => [index + offset, weight] as [number, number]));
  // O roteiro da call: quem precisa matar garante as kills do seu lado (sem virar eliminação que o final não tem).
  const scriptedKills = script?.intent === 'kill' ? script.kills : 0;
  let winnerKills = ending === 'elimination' ? 5 : weighted(WINNER_KILL_WEIGHTS[ending], 1);
  let loserKills = weighted(LOSER_KILL_WEIGHTS[clamp(gap, -2, 2) + 2], 0);
  if (rules && script?.intent !== 'save') {
    // Na Carreira o fim do round é o de um jogo de verdade (os outros modos ficam como estão).
    if (ending === 'defuse') {
      // Com a C4 plantada o TR fica: o CT limpa os cinco e desarma. Às vezes sobra um que fugiu, com o CT em vantagem.
      winnerKills = !allIn && rng() < TS_RUN_CHANCE ? 4 : 5;
      if (winnerKills === 4) loserKills = Math.min(loserKills, 3);
    } else if (ending === 'bomb') {
      // CT em desvantagem guarda a arma, e quem guarda é quem está com menos gente.
      winnerKills = allIn ? 4 : weighted(SAVE_KILL_WEIGHTS, 1);
      loserKills = Math.min(loserKills, winnerKills - 1);
    } else if (ending === 'time' && rng() >= LATE_CLOCK_CHANCE) {
      // Sem plant e com mais gente viva, o TR só perde no relógio quando a vantagem chega tarde.
      loserKills = Math.min(loserKills, winnerKills);
    }
  }
  if (script && scriptedKills) {
    if (script.side === winner && ending !== 'elimination') winnerKills = clamp(Math.max(winnerKills, scriptedKills), 1, rules && ending === 'defuse' ? 5 : 4);
    if (script.side === loser) loserKills = clamp(Math.max(loserKills, scriptedKills), 0, 4);
  }
  // Quem salvou a arma está vivo no fim: o vencedor não pode ter derrubado os 5 do seu lado.
  if (script?.intent === 'save' && script.side === loser) winnerKills = Math.min(winnerKills, 4);
  // Every loser kill happens before the final winner kill so an eliminated team never frags after dying out.
  const shuffled = (): TeamSide[] => {
    const draft: TeamSide[] = [...Array<TeamSide>(winnerKills - 1).fill(winner), ...Array<TeamSide>(loserKills).fill(loser)];
    for (let cursor = draft.length - 1; cursor > 0; cursor -= 1) {
      const target = Math.floor(rng() * (cursor + 1));
      [draft[cursor], draft[target]] = [draft[target], draft[cursor]];
    }
    // A call de matar abre o round: as kills garantidas do seu lado vêm primeiro (você não morre antes delas).
    if (script && scriptedKills) {
      const mine: TeamSide[] = [];
      const rest: TeamSide[] = [];
      for (const side of draft) (side === script.side && mine.length < scriptedKills ? mine : rest).push(side);
      draft.splice(0, draft.length, ...mine, ...rest);
    }
    draft.push(winner);
    return draft;
  };
  // Enemies still standing when the winner is down to one player (0 when the round never became a clutch).
  const clutchSize = (draft: TeamSide[]) => {
    let winnerAlive = 5;
    let loserAlive = 5;
    for (const side of draft) {
      if (side === loser) {
        winnerAlive -= 1;
        if (winnerAlive === 1 && loserAlive >= 2) return loserAlive;
      } else loserAlive -= 1;
    }
    return 0;
  };
  let order = shuffled();
  // The Resiliente lineup lives for the 1vX: its acceptance of the clutch is amplified (winning it is still the roll).
  const clutchAcceptance = () => Math.min(1, CLUTCH_ACCEPTANCE[Math.min(5, clutchSize(order))] * (state.teams[winner].team.style === 'resiliente' && state.teams[other(winner)].team.style !== 'balanced' ? RESILIENTE_CLUTCH_ACCEPT : 1));
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const against = clutchSize(order);
    if (against < 3 || rng() < clutchAcceptance()) break;
    order = shuffled();
  }
  const kills: RoundKill[] = [];
  if (!rosters.a || !rosters.b) return { kills, clutch: false, winnerDeaths: loserKills, highlight: null, multiKill: null, bomb: null };
  const alive: Record<TeamSide, Player[]> = { a: [...rosters.a.players], b: [...rosters.b.players] };
  const killsBy = new Map<string, number>();
  const scripted = script && rosters[script.side]?.players.some((player) => player.id === script.playerId) ? script : null;
  // Quem salva sobrevive; quem defusa e ganha também; quem precisa matar não morre antes das kills dele; quem vai
  // plantar chega vivo no bombsite (não cai na abertura do round).
  const mustSurvive = Boolean(scripted && (scripted.intent === 'save' || (scripted.intent === 'defuse' && scripted.side === winner)));
  const protectedNow = () => Boolean(scripted && (mustSurvive || (killsBy.get(scripted.playerId) ?? 0) < scriptedKills || (scripted.intent === 'plant' && second < PLANT_EARLIEST_SECOND)));
  let second = 8 + rng() * 20;
  let clutch: { player: Player; against: number; kills: number } | null = null;
  for (const side of order) {
    const enemy = other(side);
    if (!alive[side].length || !alive[enemy].length) break;
    const scriptedKiller = scripted && side === scripted.side && (killsBy.get(scripted.playerId) ?? 0) < scriptedKills
      ? alive[side].find((player) => player.id === scripted.playerId) ?? null
      : null;
    const killer = scriptedKiller ?? pick(rng, alive[side].map((player) => [player, killerWeight(player, awpHolder[side] === player.id, roleOf(player, rosters[side])) * hotHand(player, killsBy.get(player.id) ?? 0) * (rules ? rules.killFactor(side, player, kills) : 1)] as [Player, number]));
    const shielded = scripted && enemy === scripted.side && protectedNow() ? scripted.playerId : null;
    const targets = alive[enemy].filter((player) => player.id !== shielded);
    const victim = pick(rng, (targets.length ? targets : alive[enemy]).map((player) => [player, victimWeight(player)] as [Player, number]));
    alive[enemy] = alive[enemy].filter((player) => player.id !== victim.id);
    const { weapon, gun } = rules ? rules.weapon(side, killer, kills, rng) : { weapon: chooseWeapon(economy[side], sides[side], awpHolder[side] === killer.id, rng, star[side] === killer.id), gun: undefined };
    kills.push({
      killerId: killer.id, killerName: playerName(killer), killerSide: side,
      victimId: victim.id, victimName: playerName(victim),
      weapon, ...(gun ? { gun } : {}), headshot: rng() < HEADSHOT_RATE[weapon], second: Math.round(Math.min(115, second)),
      ...killFlags(weapon, rng),
      ...assistFor(killer, alive[side], rosters[side], rng)
    });
    if (awpHolder[enemy] === victim.id) awpHolder[enemy] = null;
    killsBy.set(killer.id, (killsBy.get(killer.id) ?? 0) + 1);
    second += 6 + rng() * 18;
    // The winner is down to its last player while two or more enemies still stand: a clutch is on. From here on
    // every kill in the round belongs to that survivor (the loser never frags after the winner's last death).
    if (side === loser && alive[winner].length === 1 && alive[loser].length >= 2 && !clutch) {
      clutch = { player: alive[winner][0], against: alive[loser].length, kills: 0 };
    } else if (clutch && side === winner) clutch.kills += 1;
  }
  for (const side of ['a', 'b'] as TeamSide[]) {
    // The AWP stays with its holder while they survive the round (and the team keeps a use for it).
    const holder = awpHolder[side];
    state.teams[side].awpHolderId = holder && alive[side].some((player) => player.id === holder) ? holder : null;
  }
  if (scripted?.intent === 'support') supportAssist(kills, scripted);
  const bomb = scripted ? scriptedBomb(scripted, winner, ending, sides, rosters, alive, kills, rng) : null;
  return { kills, clutch: clutch !== null, winnerDeaths: loserKills, ...pickHighlight(kills, winner, clutch), bomb };
}

/** Apoiar o time: o seu utilitário abre a primeira kill de um parceiro enquanto você está vivo (assistência de flash). */
function supportAssist(kills: RoundKill[], script: RoundScript): void {
  const death = kills.find((kill) => kill.victimId === script.playerId)?.second ?? Infinity;
  const kill = kills.find((entry) => entry.killerSide === script.side && entry.killerId !== script.playerId && entry.second <= death);
  if (!kill) return;
  const me = kills.find((entry) => entry.killerId === script.playerId)?.killerName ?? kills.find((entry) => entry.victimId === script.playerId)?.victimName;
  kill.flashAssistId = script.playerId;
  if (me) kill.flashAssistName = me;
  if (kill.assistId === script.playerId) {
    delete kill.assistId;
    delete kill.assistName;
  }
}

/**
 * A bomba do round da call. Plantar: você planta antes de morrer; se o seu time perde, um CT vivo desarma. Defusar:
 * um TR planta antes de morrer; se o seu time ganha, quem desarma é você. O resto do round não registra bomba.
 */
function scriptedBomb(script: RoundScript, winner: TeamSide, ending: RoundEnding, sides: Record<TeamSide, MapSide>, rosters: { a: Roster | null; b: Roster | null }, alive: Record<TeamSide, Player[]>, kills: RoundKill[], rng: SeededRng): RoundBomb | null {
  if (script.intent !== 'plant' && script.intent !== 'defuse') return null;
  const tSide: TeamSide = sides.a === 't' ? 'a' : 'b';
  const ctSide = other(tSide);
  const deathOf = (id: string) => kills.find((kill) => kill.victimId === id)?.second;
  const lastKill = kills.at(-1)?.second ?? 60;
  const named = (side: TeamSide, id: string) => rosters[side]?.players.find((player) => player.id === id);
  const planterId = script.intent === 'plant'
    ? script.playerId
    : // O TR que planta é quem viveu mais (ou um sobrevivente): ninguém planta depois de morrer.
      [...(rosters[tSide]?.players ?? [])].sort((left, right) => (deathOf(right.id) ?? Infinity) - (deathOf(left.id) ?? Infinity))[0]?.id;
  if (!planterId) return null;
  const planter = named(tSide, planterId);
  const planterDeath = deathOf(planterId);
  // Ninguém planta morto: com a morte cedo demais, a plantada fica colada nela (antes, nunca depois).
  const plantSecond = planterDeath !== undefined
    ? Math.round(clamp(planterDeath - (2 + rng() * 6), Math.min(PLANT_EARLIEST_SECOND - 8, planterDeath - 1), 80))
    : Math.round(35 + rng() * 35);
  const bomb: RoundBomb = { plantedById: planterId, plantSecond, ...(planter ? { plantedByName: playerName(planter) } : {}) };
  if (ending === 'defuse' && winner === ctSide) {
    const defuserId = script.intent === 'defuse' ? script.playerId : alive[ctSide][Math.floor(rng() * alive[ctSide].length)]?.id;
    const defuser = defuserId ? named(ctSide, defuserId) : undefined;
    if (defuserId) {
      bomb.defusedById = defuserId;
      if (defuser) bomb.defusedByName = playerName(defuser);
      bomb.defuseSecond = Math.round(clamp(Math.max(lastKill + 3, plantSecond + 8), plantSecond + 5, plantSecond + 39));
    }
  }
  return bomb;
}

/** Rates of the CS2 feed events, per kill. Blind and wallbang kills need a gun; no-scopes need the AWP. */
const KILL_FLAG_RATES = { noscope: 0.05, blind: 0.035, wallbang: 0.03, smoke: 0.045, airborne: 0.012 };
export function killFlags(weapon: Weapon, rng: SeededRng): Pick<RoundKill, 'noscope' | 'blind' | 'wallbang' | 'smoke' | 'airborne'> {
  const flags: Pick<RoundKill, 'noscope' | 'blind' | 'wallbang' | 'smoke' | 'airborne'> = {};
  if (weapon === 'awp' && rng() < KILL_FLAG_RATES.noscope) flags.noscope = true;
  if (weapon !== 'knife' && rng() < KILL_FLAG_RATES.blind) flags.blind = true;
  if (weapon !== 'knife' && rng() < KILL_FLAG_RATES.wallbang) flags.wallbang = true;
  if (weapon !== 'knife' && !flags.wallbang && rng() < KILL_FLAG_RATES.smoke) flags.smoke = true;
  if (rng() < KILL_FLAG_RATES.airborne) flags.airborne = true;
  return flags;
}

/** Assists: teammates who traded damage, and the flash that set the kill up. Supports and IGLs do most of the setting up. */
const ASSIST_RATE = 0.36;
const FLASH_ASSIST_RATE = 0.11;
const ASSIST_ROLE_WEIGHT: Record<LineupSlotRole, number> = { support: 1.7, igl: 1.4, rifler: 1, entry: 0.9, lurker: 0.6, awper: 0.7 };
export function assistFor(killer: Player, teammates: Player[], roster: Roster | null, rng: SeededRng): Pick<RoundKill, 'assistId' | 'assistName' | 'flashAssistId' | 'flashAssistName'> {
  const others = teammates.filter((player) => player.id !== killer.id);
  if (!others.length) return {};
  const weight = (player: Player) => ASSIST_ROLE_WEIGHT[roleOf(player, roster)] * (0.5 + number(player.support, 70) / 100);
  const result: Pick<RoundKill, 'assistId' | 'assistName' | 'flashAssistId' | 'flashAssistName'> = {};
  if (rng() < ASSIST_RATE) {
    const helper = pick(rng, others.map((player) => [player, weight(player)] as [Player, number]));
    result.assistId = helper.id;
    result.assistName = playerName(helper);
  }
  if (rng() < FLASH_ASSIST_RATE) {
    const candidates = others.filter((player) => player.id !== result.assistId);
    if (candidates.length) {
      const flasher = pick(rng, candidates.map((player) => [player, weight(player)] as [Player, number]));
      result.flashAssistId = flasher.id;
      result.flashAssistName = playerName(flasher);
    }
  }
  return result;
}

const HIGHLIGHT_RANK: Record<RoundHighlight['kind'], number> = { ace: 5, quad: 3, triple: 1, clutch: 0 };
const highlightRank = (highlight: RoundHighlight) => (highlight.kind === 'clutch' ? ((highlight.against ?? 0) >= 3 ? 4 : 2) : HIGHLIGHT_RANK[highlight.kind]);

/**
 * The single feat worth flashing for the round: ace > 1v3+ clutch > 4k > 1v2 clutch > 3k, the winner's feat first on
 * ties. Also returns the multi-kill tag for the best fragger of the round (either side).
 */
export function pickHighlight(kills: RoundKill[], winner: TeamSide, clutch: { player: Player; against: number; kills: number } | null): { highlight: RoundHighlight | null; multiKill: RoundTag | null } {
  const lines = new Map<string, RoundHighlight>();
  for (const kill of kills) {
    const line = lines.get(kill.killerId) ?? { kind: 'triple', playerId: kill.killerId, playerName: kill.killerName, side: kill.killerSide, kills: 0 };
    line.kills += 1;
    lines.set(kill.killerId, line);
  }
  const candidates: RoundHighlight[] = [...lines.values()]
    .filter((line) => line.kills >= 3)
    .map((line) => ({ ...line, kind: line.kills >= 5 ? 'ace' : line.kills === 4 ? 'quad' : 'triple' }));
  const best = candidates.reduce<RoundHighlight | null>((top, line) => (!top || line.kills > top.kills || (line.kills === top.kills && line.side === winner && top.side !== winner) ? line : top), null);
  const multiKill: RoundTag | null = best ? (best.kind === 'ace' ? 'ace' : best.kind === 'quad' ? '4k' : '3k') : null;
  const clutchHighlight: RoundHighlight | null = clutch
    ? { kind: 'clutch', playerId: clutch.player.id, playerName: playerName(clutch.player), side: winner, kills: clutch.kills, against: clutch.against }
    : null;
  const highlight = [best, clutchHighlight]
    .filter((entry): entry is RoundHighlight => entry !== null)
    .sort((left, right) => highlightRank(right) - highlightRank(left))[0] ?? null;
  return { highlight, multiKill };
}

/**
 * What a mode plugs on top of the engine for one map. Only the player career does it (`playerCareer/midround/desk.ts`):
 * each player's money and gun, the clock of every kill and the momentum. Without rules the engine is the usual one.
 */
export interface RoundRules {
  /** First round of a half (or of an overtime half): everyone's money starts over. */
  startHalf(state: MapState, overtime: boolean): void;
  /** Perder este round acaba o mapa, ou é o último do half: o que se guarda não serve para nada. */
  noTomorrow(state: MapState, side: TeamSide): boolean;
  buy(state: MapState, side: TeamSide, mapSide: MapSide, pistolRound: boolean): TeamEconomy;
  /** Round-win edge of what the team is carrying, in place of the average one of its buy. */
  edge(side: TeamSide): number;
  awpHolder(side: TeamSide): string | null;
  /** How much the gun in hand weighs in the frag split (1 = a rifle). */
  killFactor(side: TeamSide, player: Player, kills: RoundKill[]): number;
  /** The gun of this kill: what the player bought, kept or picked up. `gun` is the exact model for the feed. */
  weapon(side: TeamSide, killer: Player, kills: RoundKill[], rng: SeededRng): { weapon: Weapon; gun?: string };
  /** Whether this side's coach stops the game before the next round. */
  pause(state: MapState, side: TeamSide): boolean;
  /** The round is open: put a clock on it. */
  opened(state: MapState, draft: RoundDraft): void;
  /** Pays the round to each player, in place of the team average. */
  settle(state: MapState, draft: RoundDraft): void;
  /** The round is written down. */
  closed(state: MapState, detail: RoundDetail): void;
}

/** A round that has been played but not written down yet: the player career stops here to let the player choose. */
export interface RoundDraft {
  index: number;
  overtime: boolean;
  pistolRound: boolean;
  sideA: MapSide;
  sides: Record<TeamSide, MapSide>;
  economy: { a: TeamEconomy; b: TeamEconomy };
  momentumBefore: { a: number; b: number };
  timeout: TeamSide | null;
  timeoutTimingUsed: TimeoutTiming | null;
  deficitBefore: { a: number; b: number };
  /** Team A's chance when the winner was drawn. */
  probability: number;
  winner: TeamSide;
  ending: RoundEnding;
  script: RoundScript | null;
  kills: RoundKill[];
  clutch: boolean;
  winnerDeaths: number;
  highlight: RoundHighlight | null;
  multiKill: RoundTag | null;
  bomb: RoundBomb | null;
}

/**
 * Opens the next round: buys, winner and kills, with nothing written to the score yet. Throws when a decision (side or
 * eco call) is still pending: callers resolve it with `applyDecision` (humans) or `autoDecide` (bots and expired timers).
 */
export function openRound(state: MapState): RoundDraft {
  if (state.finished) throw new MapDecisionError('MAP_FINISHED', 'The map is over');
  if (state.draft) throw new MapDecisionError('DECISION_NOT_PENDING', 'The open round must be closed first');
  const pending = pendingDecision(state);
  if (pending) throw new MapDecisionError('DECISION_NOT_PENDING', `A ${pending.type} decision must be resolved first`);
  const rng = state.rng;
  const index = state.rounds.length;
  const overtime = index >= REGULATION_ROUNDS;
  const pistolRound = index === 0 || index === HALF_ROUNDS;
  const { a, b } = state.teams;

  // A new half: fresh timeout, momentum cools down, overtime resets the economy.
  if (index > 0 && halfIndexOf(index) !== halfIndexOf(index - 1)) {
    for (const runtime of [a, b]) {
      runtime.timeoutsRemaining = 1;
      runtime.consecutiveLosses = 0;
      runtime.momentum = Math.floor(runtime.momentum / 2);
      runtime.plannedBuy = null;
      runtime.savedForBuy = false;
      runtime.awpHolderId = null;
    }
    state.halfStart = { a: state.scoreA, b: state.scoreB };
  }
  if (overtime && (index - REGULATION_ROUNDS) % OVERTIME_HALF_ROUNDS === 0) {
    a.money = OVERTIME_MONEY;
    b.money = OVERTIME_MONEY;
    a.lossStreak = 0;
    b.lossStreak = 0;
    a.awpHolderId = null;
    b.awpHolderId = null;
  }

  const sideA = sideAFor(index, state.aStartsCt ?? true);
  const sides: Record<TeamSide, MapSide> = { a: sideA, b: sideA === 'ct' ? 't' : 'ct' };
  const rules = state.rules ?? null;
  if (rules && (index === 0 || halfIndexOf(index) !== halfIndexOf(index - 1))) rules.startHalf(state, overtime);
  const economy = rules
    ? { a: rules.buy(state, 'a', sides.a, pistolRound), b: rules.buy(state, 'b', sides.b, pistolRound) }
    : { a: chooseBuy(a, pistolRound, rng), b: chooseBuy(b, pistolRound, rng) };
  const momentumBefore = { a: a.momentum, b: b.momentum };
  const timeout = state.pendingTimeout;
  const timeoutTimingUsed = state.pendingTimeoutTiming;
  if (timeout) state.teams[other(timeout)].momentum = 0;
  const deficitBefore = { a: state.scoreB - state.scoreA, b: state.scoreA - state.scoreB };

  const probability = roundProbabilityA(state, index, economy, sideA);
  const winner: TeamSide = rng() < probability ? 'a' : 'b';
  const loser = other(winner);

  const gap = BUY_RANK[economy[winner].buy] - BUY_RANK[economy[loser].buy];
  // Most rounds end with a wipe; the bomb and the clock decide the rest, more often when the buys are even.
  const eliminationChance = clamp(0.6 + gap * 0.125, 0.35, 0.92);
  let ending: RoundEnding;
  if (rng() < eliminationChance) ending = 'elimination';
  else if (sides[winner] === 't') ending = 'bomb';
  else ending = rng() < 0.7 ? 'defuse' : 'time';
  if (rules && ending === 'elimination' && sides[winner] === 't' && rng() < CT_SAVE_SHARE) ending = 'bomb';
  // Sem round seguinte (acaba o mapa ou o half), quem está perdendo não guarda: vai no retake, ou entra no bomb, até o fim.
  const allIn = Boolean(rules?.noTomorrow(state, loser));
  if (allIn && (ending === 'time' || (ending === 'bomb' && rng() >= LATE_RETAKE_CHANCE))) ending = 'elimination';
  // O roteiro da call decide COMO o round acaba (o vencedor já saiu da probabilidade): plantar e defusar passam pela
  // bomba, e quem salvou está vivo, então o seu time não pode ter sido eliminado.
  const script = roundScriptOf(state.pendingClutchCall, sides);
  if (script?.intent === 'plant') ending = winner === script.side ? (rng() < 0.65 ? 'bomb' : 'elimination') : 'defuse';
  else if (script?.intent === 'defuse') ending = winner === script.side ? 'defuse' : rng() < 0.65 ? 'bomb' : 'elimination';
  else if (script?.intent === 'save' && winner !== script.side) ending = sides[script.side] === 't' ? 'time' : 'bomb';
  const built = buildKills(state, winner, ending, economy, sides, script, allIn);
  const draft: RoundDraft = { index, overtime, pistolRound, sideA, sides, economy, momentumBefore, timeout, timeoutTimingUsed, deficitBefore, probability, winner, ending, script, ...built };
  rules?.opened(state, draft);
  return draft;
}

/** Writes an opened round down: score, economy, tags, half and map end, and what comes before the next round. */
export function closeRound(state: MapState, draft: RoundDraft): RoundDetail {
  const { index, overtime, pistolRound, sideA, sides, economy, momentumBefore, timeout, timeoutTimingUsed, deficitBefore, winner, ending, script, kills, clutch, winnerDeaths, highlight, multiKill, bomb } = draft;
  const { a, b } = state.teams;
  const loser = other(winner);
  if (state.draft) state.draft = null;

  if (winner === 'a') state.scoreA += 1;
  else state.scoreB += 1;
  state.rounds.push({ a: state.scoreA, b: state.scoreB, overtime });

  // Settle the economy for the next round.
  const spend = (side: TeamSide) => (economy[side].buy === 'eco' && state.teams[side].savedForBuy ? SAVE_COST : BUY_COST[economy[side].buy]) + (economy[side].awp && !economy[side].awpKept ? AWP_EXTRA_COST : 0);
  const killIncome = (side: TeamSide) => kills.filter((kill) => kill.killerSide === side).reduce((sum, kill) => sum + KILL_REWARD[kill.weapon], 0) / 5;
  const winnerRuntime = state.teams[winner];
  const loserRuntime = state.teams[loser];
  if (state.rules) state.rules.settle(state, draft);
  else {
    // Survivors keep their guns: the winner only replaces utility and what its fallen players carried.
    const winnerSpend = spend(winner) * Math.min(1, WINNER_REBUY_BASE + winnerDeaths / 5);
    winnerRuntime.money = Math.min(MAX_MONEY, Math.max(0, winnerRuntime.money - winnerSpend) + WIN_REWARD[ending] + killIncome(winner));
    // The T side losing a pistol round starts on the second loss-bonus step; T survivors of a time-out get nothing.
    const bonusStep = Math.min(pistolRound && sides[loser] === 't' ? Math.max(1, loserRuntime.lossStreak) : loserRuntime.lossStreak, LOSS_BONUS.length - 1);
    const loserDeaths = kills.filter((kill) => kill.killerSide === winner).length;
    const timeOutShare = ending === 'time' && sides[loser] === 't' ? loserDeaths / 5 : 1;
    const bonus = LOSS_BONUS[bonusStep] * timeOutShare;
    const plantBonus = ending === 'defuse' && sides[loser] === 't' ? 800 : 0;
    loserRuntime.money = Math.min(MAX_MONEY, Math.max(0, loserRuntime.money - spend(loser)) + bonus + plantBonus + killIncome(loser));
    // Quem salvou a arma não precisa comprar outra: o time chega mais rico no round seguinte.
    if (script?.intent === 'save' && loser === script.side) loserRuntime.money = Math.min(MAX_MONEY, loserRuntime.money + SAVED_WEAPON_MONEY);
  }
  loserRuntime.lossStreak += 1;
  winnerRuntime.lossStreak = Math.max(0, winnerRuntime.lossStreak - 1);
  loserRuntime.consecutiveLosses += 1;
  winnerRuntime.consecutiveLosses = 0;
  winnerRuntime.momentum = Math.min(MAX_MOMENTUM, winnerRuntime.momentum + 1);
  loserRuntime.momentum = 0;
  a.maxDeficit = Math.max(a.maxDeficit, state.scoreB - state.scoreA);
  b.maxDeficit = Math.max(b.maxDeficit, state.scoreA - state.scoreB);

  // Tags for the presentation layer.
  const tags: RoundTag[] = [];
  if (pistolRound) tags.push('pistol');
  if (!pistolRound && economy[winner].buy === 'full' && economy[loser].buy === 'eco') tags.push('anti-eco');
  if (!pistolRound && economy[winner].buy === 'eco' && economy[loser].buy !== 'eco') tags.push('eco-win');
  if (!pistolRound && economy[winner].buy === 'force' && economy[loser].buy === 'full') tags.push('force-win');
  if (clutch) tags.push('clutch');
  if (multiKill) tags.push(multiKill);
  if (momentumBefore[loser] >= 3) tags.push('streak-break');
  if (index === HALF_ROUNDS - 1 || index === REGULATION_ROUNDS - 1) tags.push('half-end');
  if (deficitBefore[winner] >= COMEBACK_DEFICIT - 3 && winnerRuntime.maxDeficit >= COMEBACK_DEFICIT && winnerRuntime.momentum >= 3) tags.push('comeback-alert');

  // Half bookkeeping and the end of the map.
  const total = state.scoreA + state.scoreB;
  const closeHalf = () => state.halves.push({ a: state.scoreA - state.halfStart.a, b: state.scoreB - state.halfStart.b });
  if (total === HALF_ROUNDS || total === REGULATION_ROUNDS) closeHalf();
  if (!overtime) {
    if (state.scoreA >= 13 || state.scoreB >= 13) finish(state, winner);
    else if ((state.scoreA === 12 && state.scoreB < 12) || (state.scoreB === 12 && state.scoreA < 12)) tags.push('match-point');
  } else {
    const blockStart = REGULATION_ROUNDS + Math.floor((index - REGULATION_ROUNDS) / (OVERTIME_HALF_ROUNDS * 2)) * OVERTIME_HALF_ROUNDS * 2;
    const before = state.rounds[blockStart - 1];
    const blockA = state.scoreA - before.a;
    const blockB = state.scoreB - before.b;
    const blockLength = state.rounds.length - blockStart;
    if (blockA === 4 || blockB === 4) {
      state.halves.push({ a: blockA, b: blockB });
      finish(state, winner);
    } else if (blockLength === OVERTIME_HALF_ROUNDS * 2) {
      // 3-3: another overtime block starts with a fresh economy.
      state.halves.push({ a: blockA, b: blockB });
    } else if ((blockA === 3 && blockB < 3) || (blockB === 3 && blockA < 3)) tags.push('match-point');
  }

  const detail: RoundDetail = {
    number: index + 1,
    winner,
    sideA,
    overtime,
    economy,
    kills,
    ending,
    momentum: momentumBefore,
    ...(timeout ? { timeout } : {}),
    ...(timeout && timeoutTimingUsed ? { timeoutTiming: timeoutTimingUsed } : {}),
    tags,
    ...(highlight ? { highlight } : {}),
    ...(bomb ? { bomb } : {})
  };
  state.details.push(detail);
  state.pendingTimeout = null;
  state.pendingTimeoutBonus = 0;
  state.pendingTimeoutTiming = null;
  // O empurrão do round seguinte (followUp) não é call: não mexe no medidor.
  const call = state.pendingClutchCall && !state.pendingClutchCall.followUp ? state.pendingClutchCall : null;
  // O medidor das calls: leitura certa que ganhou o round é acerto e soma; leitura errada que perdeu é erro e tira. Leitura
  // certa que perdeu no detalhe e errada que deu sorte não mexem: o rival não ganha virada de graça quando você decidiu
  // certo. Sem a leitura (outros chamadores), vale o sinal do edge.
  const good = call ? (call.quality ? call.quality === 'good' : call.edge > 0) : false;
  const bad = call ? (call.quality ? call.quality === 'bad' : call.edge < 0) : false;
  const verdict: -1 | 0 | 1 = !call ? 0 : call.side === winner ? (good ? 1 : 0) : bad ? -1 : 0;
  if (call && verdict !== 0) {
    // O acerto do azarão vale mais: parelho ou favorito soma o passo mínimo; com ~33% de chance por round (adversário bem
    // mais forte) chega ao passo cheio. O craque que acerta soma mais e tem teto maior; o erro custa igual para todos.
    const callerBase = call.side === 'a' ? getWinProbability(a.team, b.team) : 1 - getWinProbability(a.team, b.team);
    const underdog = clamp((0.5 - callerBase) * 6, 0, 1);
    const star = call.star ?? 0;
    const hit = (CLUTCH_CARRY_STEP + (CLUTCH_CARRY_UNDERDOG_STEP - CLUTCH_CARRY_STEP) * underdog) * (1 + STAR_CARRY_STEP_BONUS * star);
    const cap = MAX_CLUTCH_CARRY + STAR_CARRY_CAP_BONUS * star + UNDERDOG_CARRY_CAP_BONUS * underdog;
    // Um medidor só, do ponto de vista de quem chama: positivo fica no lado dele, negativo vira embalo do rival.
    const carry = state.clutchCarry ?? { a: 0, b: 0 };
    const rival = other(call.side);
    const net = clamp(carry[call.side] - carry[rival] + (verdict > 0 ? hit : -CLUTCH_CARRY_MISS_STEP), MIN_CLUTCH_CARRY, cap);
    carry[call.side] = Math.max(0, net);
    carry[rival] = Math.max(0, -net);
    state.clutchCarry = carry;
  }
  if (call) detail.call = { side: call.side, intent: script?.intent ?? 'hold', verdict, star: call.star ?? 0, ...(call.script ? { playerId: call.script.playerId } : {}) };
  state.pendingClutchCall = null;

  if (!state.finished) {
    // The pistol loser decides how to play the second round: humans get a prompt, bots decide now.
    if (pistolRound) {
      if (state.controllers[loser] === 'human') state.pendingEcoCall = { side: loser, roundNumber: index + 2 };
      else {
        state.pendingEcoCall = { side: loser, roundNumber: index + 2 };
        autoDecide(state);
      }
    }
    const loserRuntimeAfterRound = state.teams[loser];
    const wantsTimeout = state.rules
      ? state.rules.pause(state, loser)
      : botShouldTimeout(loserRuntimeAfterRound.consecutiveLosses, loserRuntimeAfterRound.timeoutsRemaining, loserRuntimeAfterRound.team.timeoutAfter);
    if (state.controllers[loser] === 'bot' && wantsTimeout) {
      requestTimeout(state, loserRuntimeAfterRound.team.id, true);
    }
  }
  state.rules?.closed(state, detail);
  return detail;
}

/** Plays the next round from start to end, or finishes the one that is open. */
export function playNextRound(state: MapState): RoundDetail {
  return closeRound(state, state.draft ?? openRound(state));
}

function finish(state: MapState, winner: TeamSide) {
  state.finished = true;
  if (state.rounds.length <= REGULATION_ROUNDS && state.halves.length < 2) {
    state.halves.push({ a: state.scoreA - state.halfStart.a, b: state.scoreB - state.halfStart.b });
  }
  state.winner = winner;
  state.pendingEcoCall = null;
  state.pendingTimeout = null;
  state.pendingTimeoutBonus = 0;
  state.pendingTimeoutTiming = null;
  const runtime = state.teams[winner];
  const firstHalf = state.halves[0];
  const lostFirstHalfBadly = firstHalf ? (winner === 'a' ? firstHalf.b - firstHalf.a : firstHalf.a - firstHalf.b) >= COMEBACK_DEFICIT : false;
  if (runtime.maxDeficit >= COMEBACK_DEFICIT || lostFirstHalfBadly) state.comeback = winner;
}

export function toMapResult(state: MapState): MapResult {
  const winnerId = state.finished && state.winner ? teamIdOf(state, state.winner) : '';
  return {
    map: state.mapNumber,
    ...(state.mapId ? { mapId: state.mapId } : {}),
    scoreA: state.scoreA,
    scoreB: state.scoreB,
    winnerId,
    rounds: [...state.rounds],
    overtime: state.rounds.some((round) => round.overtime),
    details: [...state.details],
    ...(state.aStartsCt === null ? {} : { aStartsCt: state.aStartsCt }),
    halves: state.halves.map((half) => ({ ...half })),
    ...(state.comeback ? { comeback: state.comeback } : {}),
    pickedBy: state.pickedBy,
    ...(state.sidePicker ? { sidePickerId: teamIdOf(state, state.sidePicker) } : {}),
    ...(state.decisions.length ? { decisions: state.decisions.map((decision) => ({ ...decision })) } : {})
  };
}

/** Runs a whole map with bot policies for every decision. */
export function playMapToEnd(state: MapState): MapResult {
  while (!state.finished) {
    if (pendingDecision(state)) autoDecide(state);
    else playNextRound(state);
  }
  return toMapResult(state);
}

/** Mirrors a round detail so team B becomes team A. */
export function flipRoundDetail(detail: RoundDetail): RoundDetail {
  return {
    ...detail,
    winner: other(detail.winner),
    sideA: detail.sideA === 'ct' ? 't' : 'ct',
    economy: { a: detail.economy.b, b: detail.economy.a },
    kills: detail.kills.map((kill) => ({ ...kill, killerSide: other(kill.killerSide) })),
    ...(detail.momentum ? { momentum: { a: detail.momentum.b, b: detail.momentum.a } } : {}),
    ...(detail.timeout ? { timeout: other(detail.timeout) } : {}),
    ...(detail.highlight ? { highlight: { ...detail.highlight, side: other(detail.highlight.side) } } : {}),
    ...(detail.call ? { call: { ...detail.call, side: other(detail.call.side) } } : {})
  };
}

/** Mirrors a map result (scores, rounds, details, halves) so team B becomes team A. */
export function flipMapResult(map: MapResult): MapResult {
  return {
    ...map,
    scoreA: map.scoreB,
    scoreB: map.scoreA,
    rounds: map.rounds.map((round) => ({ ...round, a: round.b, b: round.a })),
    ...(map.details ? { details: map.details.map(flipRoundDetail) } : {}),
    ...(map.aStartsCt === undefined ? {} : { aStartsCt: !map.aStartsCt }),
    ...(map.halves ? { halves: map.halves.map((half) => ({ a: half.b, b: half.a })) } : {}),
    ...(map.comeback ? { comeback: other(map.comeback) } : {})
  };
}

export interface FragLine {
  playerId: string;
  name: string;
  side: TeamSide;
  kills: number;
  deaths: number;
  headshots: number;
}

/** Sums kills/deaths per player across the given rounds (optionally only the first `upToRound` rounds). */
export function aggregateKills(details: RoundDetail[], upToRound = details.length): FragLine[] {
  const lines = new Map<string, FragLine>();
  const line = (id: string, name: string, side: TeamSide) => {
    let entry = lines.get(id);
    if (!entry) {
      entry = { playerId: id, name, side, kills: 0, deaths: 0, headshots: 0 };
      lines.set(id, entry);
    }
    return entry;
  };
  for (const round of details.slice(0, Math.max(0, upToRound))) {
    for (const kill of round.kills) {
      const killer = line(kill.killerId, kill.killerName, kill.killerSide);
      killer.kills += 1;
      if (kill.headshot) killer.headshots += 1;
      line(kill.victimId, kill.victimName, other(kill.killerSide)).deaths += 1;
    }
  }
  return [...lines.values()].sort((left, right) => right.kills - left.kills || left.deaths - right.deaths || left.name.localeCompare(right.name));
}

/** Pistol rounds won by each team in a map (rounds 1 and 13). */
export function countPistolWins(details: RoundDetail[]): { a: number; b: number } {
  return details
    .filter((round) => round.number === 1 || round.number === HALF_ROUNDS + 1)
    .reduce((acc, round) => ({ ...acc, [round.winner]: acc[round.winner] + 1 }), { a: 0, b: 0 });
}
