// src/lib/game/playerCareer/midround/desk.ts
// A mesa do mapa na carreira: liga no motor (RoundRules) a carteira de cada jogador, o relógio do round e o embalo, acha o
// momento em que o round para para você e continua dali. Uma mesa por mapa da sua série; os outros modos não têm mesa.
import { botShouldTimeout, TIMEOUT_LOSS_STREAK } from '../../bot-policies';
import { getCurrentSideA, openRound, requestTimeout, setCareerLift, type MapState, type RoundDraft, type RoundRules } from '../../rounds';
import { createSeededRng, getWinProbability, type SeededRng } from '../../simulation';
import type { ClutchIntent, Language, MapSide, Player, Roster, RoundDetail, RoundKill, TeamEconomy, TeamSide, Weapon } from '../../types';
import { starFactor, type ClutchSituation, type RoundContext } from '../decisions';
import type { PlayerRole } from '../engine';
import { COACH_TIP, FOLLOW_BAD, FOLLOW_GOOD, HABIT_SEEN, MAX_ROUND_PUSH, MOMENTS_BIG_MATCH, MOMENTS_PER_MAP, NEW_SITUATIONS, PICK_STOPS, TACTICS_ROUND } from '../tuning';
import { chanceNow } from './chance';
import { coachTipFor, type CoachTip } from './coachTalk';
import type { MomentFacts, MomentKind } from './facts';
import { adversitiesFor, generate, partsOf, PICKS } from './generator';
import { knownFacts, type Known } from './known';
import { say, saySituation } from './lang';
import { callSituation, halfTalk, tacticFits, tacticSituation, type TacticBook } from './tactics';
import { decisiveFor, pointsToWin, runAfter, runEdge, type MomentumRun } from './momentum';
import { pauseThisHalf } from './pause';
import { duelEdge, judgeCall, plainProfile, weighOptions, type CallProfile, type CallVerdict, type OptionView } from './odds';
import { effectOf, forRole, isMoneyCall, playsFor, playWeight, type PlayEffect } from './plays';
import { sceneOf } from './scene';
import { withRealHp } from './sceneRules';
import { gunName } from './story';
import { aliveAfter, BOMB_SECONDS, layTimeline, resumeRound, ROUND_SECONDS, type Plant, type RoundAct, type RoundCut } from './timeline';
import { timeDefuse } from './clock';
import { awpersOf, buyRound, freshKit, handsAfter, isRifle, kitValue, LOSS_BONUS, OVERTIME_MONEY, PRICE, settleRound, teamEdge, teamMoney, teamWealth, type Kit, type OwnPlan, type TeamPlan } from './wallet';

const other = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const average = (players: Player[]) => players.reduce((sum, player) => sum + (player.overall ?? 75), 0) / Math.max(1, players.length);
const HALF = 12;
const REGULATION = 24;
/** Com menos que isto (na C4 ou no relógio) não há mais o que decidir: nem o defuse com kit cabe com folga. */
const MIN_LEFT = { planted: 12, clock: 8 };

const halfOf = (index: number) => (index < REGULATION ? Math.floor(index / HALF) : 2 + Math.floor((index - REGULATION) / 3));
export const startsHalf = (index: number) => index === 0 || halfOf(index) !== halfOf(index - 1);
const endsHalf = (index: number) => halfOf(index) !== halfOf(index + 1);

/** O momento em que o round parou para você. */
export interface DeskMoment {
  situation: ClutchSituation;
  facts: MomentFacts;
  options: OptionView[];
  /** Os fatos que a tela mostra antes da escolha. */
  known: Known[];
  /** O que o coach indicou na última pausa (null quando não houve pausa há pouco). */
  coach: CoachTip | null;
  /** Null quando a escolha é antes do round (compra e plano). */
  cut: RoundCut | null;
  /** O que já aconteceu no round, para a tela. */
  kills: RoundKill[];
  plantedByName: string | null;
  /** A compra dos dois times (null antes do round). */
  economy: RoundDetail['economy'] | null;
  sideA: MapSide;
  roundNumber: number;
  /** Pergunta de dinheiro do IGL: não gasta uma das 3 escolhas. */
  free: boolean;
  /** A escolha decisiva do mapa: no modo "Só a decisiva", é a única que para. */
  deciding: boolean;
  /** Contra quem e em que mapa: é por aí que o rival lembra das suas jogadas. */
  rivalId: string;
  mapId: string | undefined;
  seed: string;
  context: MomentContext;
}

export interface MomentContext {
  role: PlayerRole;
  /** Você no dia do jogo. Sem ele, sai da sua carta no elenco. */
  me?: CallProfile;
  usedSituationIds: readonly string[];
  /** A língua das situações novas (as 330 só existem em português). */
  language?: Language;
  /** Final ou jogo que classifica ou elimina: mais escolhas, cada uma pesando menos. */
  big?: boolean;
  /** As suas jogadas passadas, uma por linha: rival|mapa|jogada. */
  habits?: readonly string[];
  /** O caderno de táticas do time. Sem ele, ninguém chama jogada. */
  tactics?: TacticBook;
}

/** A linha que a carreira guarda da sua jogada (null nas situações antigas). */
export const habitOf = (rivalId: string, mapId: string | undefined, situationId: string, choice: number): string | null => {
  const move = partsOf(situationId)?.moves.split('+')[choice];
  return move ? `${rivalId}|${mapId ?? ''}|${move}` : null;
};

export interface DeskOutcome {
  detail: RoundDetail | null;
  verdict: CallVerdict;
  effect: PlayEffect | null;
  /** O round virou por causa da escolha (a favor ou contra). */
  flipped: 'won' | 'lost' | null;
  /** O timeout pedido nesta escolha parou o embalo deles. */
  brokeRun: boolean;
}

const ACT: Record<ClutchIntent, RoundAct> = { kill: 'kill', save: 'save', plant: 'plant', defuse: 'defuse', support: 'support', hold: 'hold' };

export class CareerDesk implements RoundRules {
  readonly kits: Record<TeamSide, Kit[]> = { a: [], b: [] };
  run: MomentumRun | null = null;
  /** O momento que está esperando a sua escolha. */
  pending: DeskMoment | null = null;
  /** Escolhas já gastas no mapa. */
  used = 0;
  /** Timeout pedido com o round em andamento: vale no próximo. */
  pauseNext = false;

  private steps: Record<TeamSide, number> = { a: 1, b: 1 };
  private saved: Record<TeamSide, boolean> = { a: false, b: false };
  private rng: SeededRng;
  private round = 0;
  private plant: Plant | null = null;
  private plan: TeamPlan | null = null;
  private own: OwnPlan | null = null;
  private comeback = 0;
  private push = 0;
  private follow = 0;
  private answered = -1;
  private moneyAsked = new Set<number>();
  /** Round da última pausa: é quando o coach fala. */
  private talkedAt: number | null = null;
  private lastCall: { round: number; quality: CallVerdict['quality'] } | null = null;
  private readonly targets: number[];
  private readonly bigTargets: number[];
  /** A escolha decisiva deste mapa já apareceu. */
  private decided = false;
  /** A jogada chamada neste round, a preferida do half, o que cada uma já fez no mapa e se o coach trocou no intervalo. */
  private called: { round: number; id: string } | null = null;
  private prefer: string | null = null;
  private coachSwap = false;
  private readonly tacticLog: Array<{ id: string; won: boolean }> = [];
  private book: TacticBook | null = null;
  private captain = false;

  constructor(readonly seed: string, readonly mine: TeamSide, readonly meId: string | null, private readonly rosters: Record<TeamSide, Roster>) {
    this.rng = createSeededRng(`${seed}:wallet`);
    const spread = createSeededRng(`${seed}:targets`);
    // Os dois momentos livres do mapa caem em horas diferentes; o terceiro espera o round decisivo.
    this.targets = [2 + Math.floor(spread() * 6), 10 + Math.floor(spread() * 7)];
    this.bigTargets = [2 + Math.floor(spread() * 3), 6 + Math.floor(spread() * 3), 11 + Math.floor(spread() * 3), 15 + Math.floor(spread() * 3)];
  }

  // ── O que o motor pergunta ────────────────────────────────────────────────────────────────────────────────────────
  private luck = (key: string) => createSeededRng(`${this.seed}:pick:${this.round}:${key}`)();
  /** O que cada um tem na mão depois destas kills. */
  private hands(kills: RoundKill[]) { return handsAfter(this.kits, kills, this.luck); }

  startHalf(state: MapState, overtime: boolean): void {
    const sideA = getCurrentSideA(state) ?? 'ct';
    for (const side of ['a', 'b'] as const) {
      const mapSide: MapSide = (side === 'a') === (sideA === 'ct') ? 'ct' : 't';
      this.kits[side] = this.rosters[side].players.map((player) => freshKit(player.id, mapSide, overtime ? OVERTIME_MONEY : undefined));
      this.saved[side] = false;
      this.steps[side] = 1;
      state.teams[side].money = teamMoney(this.kits[side]);
    }
  }

  buy(state: MapState, side: TeamSide, mapSide: MapSide, pistolRound: boolean): TeamEconomy {
    this.round = state.rounds.length;
    const runtime = state.teams[side];
    const planned = side === this.mine && this.plan ? this.plan : runtime.plannedBuy === 'eco' || runtime.plannedBuy === 'force' ? runtime.plannedBuy : null;
    runtime.plannedBuy = null;
    const allIn = this.noTomorrow(state, side);
    const { economy, stance } = buyRound(this.kits[side], {
      side: mapSide, pistolRound, allIn, plan: allIn && planned === 'eco' ? 'force' : planned, savedForBuy: this.saved[side],
      awpers: awpersOf(this.rosters[side].players), seed: `${this.seed}:${this.round}`, rng: this.rng,
      own: side === this.mine && this.own && this.meId ? { id: this.meId, plan: this.own } : null
    });
    this.saved[side] = stance === 'eco';
    return economy;
  }

  edge(side: TeamSide): number { return teamEdge(this.kits[side]); }

  awpHolder(side: TeamSide, kills: RoundKill[] = []): string | null {
    const hands = this.hands(kills);
    return this.kits[side].find((kit) => hands.get(kit.id)?.gun === 'awp')?.id ?? null;
  }

  killFactor(_side: TeamSide, player: Player, kills: RoundKill[]): number {
    const hand = this.hands(kills).get(player.id);
    return hand ? 0.72 + 0.3 * Math.min(1, kitValue(hand)) : 1;
  }

  weapon(_side: TeamSide, killer: Player, kills: RoundKill[], rng: SeededRng): { weapon: Weapon; gun?: string } {
    if (rng() < 0.015) return { weapon: 'knife' };
    const hand = this.hands(kills).get(killer.id);
    if (!hand) return { weapon: 'usp' };
    const main = hand.gun !== null && rng() < 0.93;
    const weapon = main ? hand.gun! : hand.pistol;
    const model = main ? hand.model : hand.pistolModel;
    return { weapon, ...(model && model !== weapon ? { gun: model } : {}) };
  }

  opened(_state: MapState, draft: RoundDraft): void {
    this.plan = null;
    this.own = null;
    this.plant = layTimeline(draft, this.rosters, createSeededRng(`${this.seed}:clock:${draft.index}`));
  }

  /** Por que a C4 explodiu com CT vivo: faltou tempo para o defuse ou eles guardaram a arma. */
  private explain(state: MapState, draft: RoundDraft): void {
    const plant = draft.bomb?.plantSecond;
    if (draft.ending !== 'bomb' || !draft.bomb || plant === undefined) return;
    const ct = draft.sides.a === 'ct' ? 'a' : 'b';
    const left = aliveAfter(this.rosters[ct], draft.kills);
    if (!left.length) return;
    if (!aliveAfter(this.rosters[other(ct)], draft.kills).length) {
      const hands = this.hands(draft.kills);
      draft.bomb.short = { left: plant + BOMB_SECONDS - (draft.kills.at(-1)?.second ?? plant), kit: left.some((player) => hands.get(player.id)?.defuser) };
    } else if (!this.noTomorrow(state, ct)) draft.bomb.saved = left.length;
  }

  settle(state: MapState, draft: RoundDraft): void {
    this.explain(state, draft);
    if (draft.ending === 'defuse' && draft.bomb) {
      const ct = draft.sides.a === 'ct' ? 'a' : 'b';
      const hands = this.hands(draft.kills);
      timeDefuse(draft.bomb, aliveAfter(this.rosters[ct], draft.kills).map((player) => ({ id: player.id, nick: player.nickname ?? player.id, kit: Boolean(hands.get(player.id)?.defuser) })), draft.kills);
    }
    this.steps = settleRound(this.kits, this.steps, {
      winner: draft.winner, ending: draft.ending, sides: draft.sides, kills: draft.kills,
      ...(draft.bomb?.plantedById ? { plantedById: draft.bomb.plantedById } : {}), ...(draft.bomb?.defusedById ? { defusedById: draft.bomb.defusedById } : {})
    }, this.luck);
    for (const side of ['a', 'b'] as const) state.teams[side].money = teamMoney(this.kits[side]);
  }

  closed(state: MapState, detail: RoundDetail): void {
    const { winner, number } = detail;
    const gap = state.teams[other(winner)].team.power - state.teams[winner].team.power;
    this.run = runAfter(this.run, state.rounds.slice(0, -1), winner, gap, createSeededRng(`${this.seed}:run:${number}`)());
    if (this.called?.round === number) {
      const won = winner === this.mine;
      this.tacticLog.push({ id: this.called.id, won });
      this.book?.used(this.called.id, won, this.seed, number);
    }
    this.called = null;
    if (this.lastCall?.round !== number) this.follow = 0;
    this.plant = null;
  }

  // ── O round anda ──────────────────────────────────────────────────────────────────────────────────────────────────
  /** Leva o mapa até a sua próxima escolha (devolve o momento) ou deixa um round pronto para fechar (null). Sem `context`
   *  ninguém para: é o campeonato simulado. */
  advance(state: MapState, options: { context: MomentContext | null; comeback: number; autoPause: boolean }): DeskMoment | null {
    if (state.finished) return null;
    const { context } = options;
    if (context) { this.book = context.tactics ?? null; this.captain = context.role === 'igl'; }
    if (this.pending && context) return this.pending;
    if (this.pending) this.skip(state);
    if (!state.draft) {
      this.prepare(state, options.comeback, options.autoPause);
      if (context) this.turnHalf(state, context);
      this.pending = context ? this.beforeRound(state, context) : null;
      if (this.pending) return this.pending;
      state.draft = openRound(state);
    }
    if (context) this.callTactic(state, context);
    this.pending = context ? this.duringRound(state, context) : null;
    return this.pending;
  }

  /** Deixa o round seguir como já ia seguir. */
  skip(state: MapState): void {
    if (!this.pending) return;
    this.spend(state, this.pending);
    this.pending = null;
  }

  private spend(state: MapState, moment: DeskMoment): void {
    this.answered = state.rounds.length;
    if (moment.free) this.moneyAsked.add(halfOf(state.rounds.length));
    else this.used += 1;
    if (moment.deciding) this.decided = true;
    state.clutchCallsUsed = this.used;
  }

  /** O coach deste lado para o jogo agora? Cada um tem a sua conta de rounds perdidos; com o match point deles, ninguém
   *  guarda a pausa no bolso. O half que acabou de virar já teve a conversa. */
  pause(state: MapState, side: TeamSide): boolean {
    const { team, consecutiveLosses, timeoutsRemaining } = state.teams[side];
    const played = state.rounds.length;
    if (startsHalf(played) || !consecutiveLosses) return false;
    if (pointsToWin(state.rounds)[other(side)] === 1) return timeoutsRemaining > 0;
    const after = team.timeoutAfter === undefined ? TIMEOUT_LOSS_STREAK : pauseThisHalf(team.timeoutAfter, createSeededRng(`${this.seed}:pause:${side}:${halfOf(played)}`)());
    return botShouldTimeout(consecutiveLosses, timeoutsRemaining, after);
  }

  /** Timeout, embalo dos dois lados, fôlego de quem está atrás e a escolha passada, num empurrão só. */
  private prepare(state: MapState, comeback: number, autoPause: boolean): void {
    if (startsHalf(state.rounds.length)) this.startHalf(state, state.rounds.length >= REGULATION);
    const team = state.teams[this.mine];
    if (this.pauseNext || (autoPause && this.pause(state, this.mine))) requestTimeout(state, team.team.id, !this.pauseNext);
    // O timeout deles já ocupava este round: o seu continua na fila.
    if (state.pendingTimeout !== other(this.mine)) this.pauseNext = false;
    if (state.pendingTimeout) this.talkedAt = state.rounds.length;
    this.cutRun(state);
    this.comeback = comeback;
    this.push = 0;
    this.lift(state);
  }

  /** Timeout do outro lado corta o embalo. */
  private cutRun(state: MapState): void {
    if (this.run && state.pendingTimeout === other(this.run.side)) this.run = null;
  }

  /** Provocação (taunts.ts): por alguns rounds o seu time joga um pouco mais leve ou mais pesado. */
  mood: { lift: number; from: number; rounds: number } | null = null;
  setMood(state: MapState, lift: number, rounds: number): void { this.mood = lift ? { lift, from: state.rounds.length, rounds } : this.mood; }
  private moodAt(state: MapState): number {
    const { mood } = this;
    return mood && state.rounds.length < mood.from + mood.rounds ? mood.lift : 0;
  }

  private lift(state: MapState): void {
    const carry = (state.clutchCarry?.[this.mine] ?? 0) - (state.clutchCarry?.[other(this.mine)] ?? 0);
    const total = clamp(runEdge(this.run, this.mine) + this.comeback + this.follow + this.moodAt(state) + carry, -MAX_ROUND_PUSH, MAX_ROUND_PUSH) - carry + this.push;
    setCareerLift(state, total >= 0 ? this.mine : other(this.mine), Math.abs(total));
  }

  /** Não existe round seguinte para guardar nada: fim de half ou match point contra. */
  noTomorrow(state: MapState, side: TeamSide): boolean {
    return endsHalf(state.rounds.length) || pointsToWin(state.rounds)[other(side)] === 1;
  }

  // ── Fatos ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  context(state: MapState): RoundContext {
    const { mine } = this;
    const won = state.rounds.map((round, index) => round[mine] > (state.rounds[index - 1]?.[mine] ?? 0));
    const streak = (value: boolean) => { let count = 0; for (let index = won.length - 1; index >= 0 && won[index] === value; index -= 1) count += 1; return count; };
    return {
      round: state.rounds.length + 1, us: mine === 'a' ? state.scoreA : state.scoreB, them: mine === 'a' ? state.scoreB : state.scoreA,
      winStreak: streak(true), lossStreak: streak(false), lastWon: won.length ? won[won.length - 1] : null,
      money: Math.round(state.teams[mine].money), theirMoney: Math.round(state.teams[other(mine)].money)
    };
  }

  /** A sua carteira e a sua mão agora, para a tela. */
  myKit(kills: RoundKill[] = []): Kit | null { return (this.meId ? this.hands(kills).get(this.meId) : null) ?? null; }

  private paceOf(state: MapState, id: string | undefined): number | null {
    if (!id || state.details.length < 5) return null;
    return state.details.reduce((sum, detail) => sum + detail.kills.filter((kill) => kill.killerId === id).length, 0) / state.details.length;
  }

  factsAt(state: MapState, draft: RoundDraft | null, cut: RoundCut | null): MomentFacts {
    const { mine } = this;
    const rival = other(mine);
    const index = state.rounds.length;
    const sideA = getCurrentSideA(state) ?? 'ct';
    const side: MapSide = (mine === 'a') === (sideA === 'ct') ? 'ct' : 't';
    const kills = draft && cut ? draft.kills.slice(0, cut.index) : [];
    const hands = this.hands(kills);
    const ours = aliveAfter(this.rosters[mine], kills);
    const theirs = aliveAfter(this.rosters[rival], kills);
    const me = this.meId ? hands.get(this.meId) : undefined;
    const alive = ours.some((player) => player.id === this.meId);
    const who = (kill: RoundKill | undefined) => (!kill ? null : kill.killerId === this.meId ? 'me' as const : kill.killerSide === mine ? 'us' as const : 'them' as const);
    const gun = me && alive ? me.gun ?? me.pistol : null;
    const awpFell = (team: TeamSide) => kills.some((kill) => kill.killerSide !== team && this.kits[team].find((kit) => kit.id === kill.victimId)?.gun === 'awp');
    const awpIn = (team: Player[]) => team.some((player) => player.id !== this.meId && hands.get(player.id)?.gun === 'awp');
    const goodGuns = ours.flatMap((player) => { const hand = hands.get(player.id); return hand && isRifle(hand.gun) ? [PRICE[hand.gun!]] : []; });
    const wealth = teamWealth(this.kits[mine]);
    const pistol = index === 0 || index === HALF;
    const noTomorrow = this.noTomorrow(state, mine);
    const entry = this.rosters[mine].players.find((player) => player.role === 'entry' && player.id !== this.meId);
    const theirAwper = this.rosters[rival].players.find((player) => player.role === 'awper');
    const left = !cut ? ROUND_SECONDS : cut.planted ? Math.max(1, (cut.plantSecond ?? cut.second) + BOMB_SECONDS - cut.second) : Math.max(1, ROUND_SECONDS - cut.second);
    const kind: MomentKind = !cut ? 'buy' : cut.planted ? 'planted' : left <= 35 ? 'clock' : cut.index <= 2 && ours.length >= 4 && theirs.length >= 4 ? 'open' : 'mid';
    const chanceA = draft ? draft.probability : getWinProbability(state.teams.a.team, state.teams.b.team);
    const before = clamp(mine === 'a' ? chanceA : 1 - chanceA, 0.03, 0.97);
    return {
      kind, side, planted: Boolean(cut?.planted), second: cut?.second ?? 0, left,
      us: ours.length, them: theirs.length, alive,
      myKills: kills.filter((kill) => kill.killerId === this.meId).length, first: who(kills[0]), last: who(kills.at(-1)),
      entryDown: Boolean(entry && !ours.some((player) => player.id === entry.id)),
      gun, gunModel: (me && alive ? (me.gun ? me.model : me.pistolModel) : null) ?? 'usp', gunPrice: gun ? PRICE[gun] : 0,
      teamGuns: goodGuns.reduce((sum, price) => sum + price, 0) / Math.max(1, goodGuns.length),
      armor: Boolean(me?.armor), defuser: Boolean(me?.defuser), money: me?.money ?? 0,
      soloRifle: Boolean(me && isRifle(me.gun) && this.kits[mine].filter((kit) => isRifle(kit.gun)).length === 1),
      dropped: Boolean(me?.dropped), picked: Boolean(me?.picked), poorMate: this.kits[mine].some((kit) => kit.id !== this.meId && !isRifle(kit.gun) && kit.money < 2700),
      awp: me?.gun === 'awp' && alive, mateAwp: awpIn(ours), theirAwp: awpIn(theirs), awpDown: awpFell(mine), theirAwpDown: awpFell(rival),
      ourBuy: draft?.economy[mine].buy ?? null, theirBuy: draft?.economy[rival].buy ?? null,
      score: this.context(state), noTomorrow, decisive: decisiveFor(state.rounds, mine) !== null,
      timeoutLeft: state.teams[mine].timeoutsRemaining > 0 && !state.pendingTimeout, afterTimeout: state.pendingTimeout === mine,
      diedFirst: Boolean(this.meId && state.details.at(-1)?.kills[0]?.victimId === this.meId),
      myPace: this.paceOf(state, this.meId ?? undefined), theirAwpPace: this.paceOf(state, theirAwper?.id), entryPace: this.paceOf(state, entry?.id),
      badCall: this.lastCall?.quality === 'bad' && this.lastCall.round === index,
      doubt: !cut && !pistol && !noTomorrow && wealth >= 1500 && wealth < 3500,
      chance: cut ? chanceNow(before, side, cut.planted, left, ours.length, theirs.length) : before,
      ...(cut && this.meId ? {
        scene: sceneOf({
          seed: this.seed, index, map: state.mapId, role: (this.rosters[mine].players.find((player) => player.id === this.meId)?.role ?? 'rifler') as PlayerRole, side, mine,
          meId: this.meId, cut, plant: this.plant, kills, players: { a: this.rosters.a.players, b: this.rosters.b.players }, kits: this.kits, hands
        })
      } : {})
    };
  }

  // ── O momento ─────────────────────────────────────────────────────────────────────────────────────────────────────
  /** Dá para parar neste round? As duas primeiras escolhas têm hora; a última espera um round decisivo. Na prorrogação,
   *  mais uma por bloco. */
  private canStop(state: MapState, big = false): boolean {
    const index = state.rounds.length;
    const limit = big ? MOMENTS_BIG_MATCH : MOMENTS_PER_MAP;
    if (!this.meId || this.answered === index) return false;
    if (index >= REGULATION) return this.used < limit + 1 + Math.floor((index - REGULATION) / 6);
    if (this.used >= limit) return false;
    // O IGL que está ficando atrás guarda uma escolha para a conversa do intervalo.
    if (this.book && this.captain && index < HALF && this.used === limit - 2) {
      const { us, them } = this.context(state);
      if (them - us >= TACTICS_ROUND.behind - 1) return false;
    }
    const decisive = decisiveFor(state.rounds, this.mine);
    if (this.used === limit - 1) return decisive === 'match-point' || (decisive !== null && index >= 16);
    // Depois da pausa o coach acabou de falar: é uma boa hora para a escolha livre (uma por half).
    const talked = this.talkedAt === index && this.used < (index < HALF ? (limit - 1) / 2 : limit - 1);
    return decisive !== null || talked || index + 1 >= (big ? this.bigTargets : this.targets)[this.used];
  }

  private profileOf(context: MomentContext): CallProfile {
    if (context.me) return { ...context.me, role: context.role };
    const mates = this.rosters[this.mine].players.filter((player) => player.id !== this.meId);
    const me = this.rosters[this.mine].players.find((player) => player.id === this.meId);
    const plain = { ...plainProfile(me?.overall ?? 75, average(mates), null, context.role === 'igl'), role: context.role };
    return me ? { ...plain, aim: me.firepower ?? plain.aim, awp: me.awp ?? plain.awp, clutch: me.clutch ?? plain.clutch, mental: me.mental ?? plain.mental, consistency: me.consistency ?? plain.consistency, igl: me.igl ?? plain.igl, entry: me.entry ?? plain.entry, support: me.support ?? plain.support } : plain;
  }

  private theirs(): number { return average(this.rosters[other(this.mine)].players); }

  private momentOf(state: MapState, context: MomentContext, plays: ClutchSituation[], facts: MomentFacts, cut: RoundCut | null, free: boolean, picking = false): DeskMoment {
    const seed = `${this.seed}:R${state.rounds.length + 1}`;
    const seen = new Set(context.usedSituationIds);
    const weight = (play: ClutchSituation) => playWeight(play.id) * (seen.has(play.id) ? 0.02 : 1);
    let cursor = createSeededRng(`${seed}:situation`)() * plays.reduce((sum, play) => sum + weight(play), 0);
    const picked = plays.find((play) => { cursor -= weight(play); return cursor <= 0; }) ?? plays[plays.length - 1];
    const me = this.profileOf(context);
    const old = picked ? saySituation(forRole(picked, context.role), context.language) : null;
    const ready = this.newSituation(state, context, facts, me, seed, old !== null && !picking, picking)
      ?? { situation: { ...old!, text: withRealHp(old!.text, facts.scene) }, options: this.optionsOf(old!, context, facts) };
    return this.momentWith(state, context, ready, facts, cut, free);
  }

  /** O momento pronto para a tela, com a situação já escolhida. */
  private momentWith(state: MapState, context: MomentContext, { situation, options }: { situation: ClutchSituation; options: OptionView[] }, facts: MomentFacts, cut: RoundCut | null, free: boolean): DeskMoment {
    const seed = `${this.seed}:R${state.rounds.length + 1}`;
    const { draft } = state;
    const me = this.profileOf(context);
    const index = state.rounds.length;
    const stakes = decisiveFor(state.rounds, this.mine);
    const purse = context.role === 'igl' && isMoneyCall(situation.id) ? this.purse() : null;
    const pause = situation.alternatives.some((_, choice) => effectIn(situation, choice as 0 | 1 | 2, context.role)?.kind === 'timeout');
    return {
      situation, facts, options: options.map((option) => ({ ...option, reasons: option.reasons.map((reason) => ({ ...reason, text: say(reason.text, context.language) })) })), cut, free, seed, context, rivalId: state.teams[other(this.mine)].team.id, mapId: state.mapId,
      deciding: !free && !this.decided && (index >= REGULATION || stakes === 'match-point' || (stakes !== null && index >= 16)),
      known: knownFacts(me, facts, this.theirs(), purse, pause, context.language), coach: this.tipFor(state, me, options, seed),
      kills: draft && cut ? draft.kills.slice(0, cut.index) : [], plantedByName: cut?.planted ? draft?.bomb?.plantedByName ?? null : null,
      economy: draft && cut ? draft.economy : null,
      sideA: getCurrentSideA(state) ?? 'ct', roundNumber: state.rounds.length + 1
    };
  }

  /** Uma situação nova, montada com a cena. Metade das vezes, ou sempre que nenhuma das 330 couber. */
  private newSituation(state: MapState, context: MomentContext, facts: MomentFacts, me: CallProfile, seed: string, hasOld: boolean, picking: boolean): { situation: ClutchSituation; options: OptionView[] } | null {
    const { scene } = facts;
    if (!scene || (hasOld && createSeededRng(`${seed}:new?`)() >= NEW_SITUATIONS)) return null;
    const at = `${state.teams[other(this.mine)].team.id}|${state.mapId ?? ''}|`;
    const seen = (context.habits ?? []).filter((line) => line.startsWith(at)).map((line) => line.slice(at.length));
    const expected = [...new Set(seen)].filter((move) => seen.filter((entry) => entry === move).length >= HABIT_SEEN);
    let best: { situation: ClutchSituation; options: OptionView[]; gap: number } | null = null;
    // Uma opção muito melhor que as outras não é escolha: sorteia as jogadas de novo.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const situation = generate({ role: context.role, facts, scene, language: context.language ?? 'pt-BR', gunName: gunName(facts.gunModel), seed, bond: me.bond, used: context.usedSituationIds, expected, ...(picking ? { only: PICKS } : {}) }, attempt);
      if (!situation) break;
      const options = this.optionsOf(situation, context, facts);
      const fits = options.map((option) => option.fit).sort((left, right) => right - left);
      const gap = fits[0] - fits[1];
      if (!best || gap < best.gap) best = { situation, options, gap };
      if (gap <= 0.25) break;
    }
    return best;
  }

  /** O coach falou na pausa há pouco, neste half: ele indica uma das três. */
  private tipFor(state: MapState, me: CallProfile, options: readonly OptionView[], seed: string): CoachTip | null {
    const index = state.rounds.length;
    if (typeof me.coach !== 'number' || this.talkedAt === null || index - this.talkedAt >= COACH_TIP.rounds || halfOf(index) !== halfOf(this.talkedAt)) return null;
    return coachTipFor(options, me.coach, createSeededRng(`${seed}:coach`));
  }

  /** As carteiras por jogador, e a de vocês no round seguinte se perderem este. */
  private purse() {
    const kits = this.kits[this.mine];
    return { ours: teamMoney(kits), theirs: teamMoney(this.kits[other(this.mine)]), next: teamMoney(kits) + LOSS_BONUS[Math.min(LOSS_BONUS.length - 1, this.steps[this.mine])] };
  }

  private optionsOf(situation: ClutchSituation, context: MomentContext, facts: MomentFacts): OptionView[] {
    const effects = situation.alternatives.map((_, choice) => effectIn(situation, choice as 0 | 1 | 2, context.role));
    const options = weighOptions(situation, this.profileOf(context), facts, this.theirs(), effects.map((effect) => effect?.kind === 'save-all' || effect?.kind === 'save-guns'));
    const money = context.role === 'igl' && isMoneyCall(situation.id);
    return options.map((option, index) => {
      const effect = effects[index];
      const reason = money && effect?.kind === 'team' ? this.moneyReason(effect.plan, facts) : effect?.kind === 'timeout' ? pauseReason(facts) : null;
      return reason ? { ...option, ...reason } : option;
    }) as OptionView[];
  }

  /** Eco, força ou compra parcial: o que as carteiras dizem. */
  private moneyReason(plan: TeamPlan, facts: MomentFacts): Pick<OptionView, 'fit' | 'reasons'> {
    const kits = this.kits[this.mine];
    const wealth = teamWealth(kits);
    const next = teamMoney(kits) + LOSS_BONUS[Math.min(LOSS_BONUS.length - 1, this.steps[this.mine])];
    const broke = teamWealth(this.kits[other(this.mine)]) < 3000;
    if (plan === 'eco') {
      const pays = next >= 3900;
      const waste = wealth >= 2700;
      return {
        fit: (pays ? 0.35 : -0.05) + (waste ? -0.3 : 0.1),
        reasons: [pays ? { text: 'Mesmo perdendo, o próximo round é compra cheia', good: true } : { text: 'Mesmo guardando, ainda falta dinheiro', good: false }, ...(waste ? [{ text: 'O dinheiro de agora já dá para brigar', good: false }] : [])]
      };
    }
    if (plan === 'force') {
      const armed = wealth >= 2600;
      return {
        fit: (armed ? 0.25 : -0.2) + (broke ? 0.2 : -0.05) + (facts.score.them - facts.score.us >= 4 ? 0.12 : 0),
        reasons: [...(broke ? [{ text: 'Eles também estão sem dinheiro', good: true }] : armed ? [{ text: 'Dá para comprar armas boas', good: true }] : []), ...(armed ? [] : [{ text: 'O dinheiro não dá para rifles', good: false }])]
      };
    }
    const middle = wealth >= 2000 && wealth < 2800;
    return { fit: middle ? 0.16 : -0.02, reasons: [middle ? { text: 'Dá para brigar sem quebrar o próximo round', good: true } : { text: 'Fica no meio: nem arma boa, nem economia', good: false }] };
  }

  private sideOf(state: MapState): MapSide { return (this.mine === 'a') === ((getCurrentSideA(state) ?? 'ct') === 'ct') ? 'ct' : 't'; }

  /** Em parte dos rounds de compra o time chama uma jogada do caderno. O IGL pode já ter escolhido a deste round. */
  private callTactic(state: MapState, { tactics }: MomentContext): void {
    const number = state.rounds.length + 1;
    if (!tactics || !state.mapId || !state.draft || this.called?.round === number || state.draft.economy[this.mine].buy === 'eco') return;
    const rng = createSeededRng(`${this.seed}:tactic:${number}`);
    if (rng() >= TACTICS_ROUND.called && !(this.coachSwap && startsHalf(number - 1))) return;
    const view = tactics.call(state.mapId, this.sideOf(state), `${this.seed}:${number}`, this.prefer && (this.coachSwap || rng() < TACTICS_ROUND.prefer) ? this.prefer : undefined);
    if (view) this.called = { round: number, id: view.tactic.id };
  }

  /** O half virou: a preferida é outra (o lado mudou). Bem atrás no placar, o coach troca a jogada principal; se o IGL é
   *  você, quem decide é você. */
  private turnHalf(state: MapState, { tactics, role }: MomentContext): void {
    const index = state.rounds.length;
    if (!startsHalf(index) || this.halfAt === index) return;
    this.halfAt = index;
    this.prefer = null;
    this.coachSwap = false;
    if (!tactics || !state.mapId || index !== HALF || role === 'igl') return;
    const { us, them } = this.context(state);
    if (them - us < TACTICS_ROUND.behind) return;
    const first = tactics.call(state.mapId, this.sideOf(state), '', undefined);
    const next = tactics.views(state.mapId, this.sideOf(state)).filter((view) => view.tactic.id !== first?.tactic.id && !view.burned).sort((left, right) => right.points - left.points)[0];
    if (next) { this.prefer = next.tactic.id; this.coachSwap = true; }
  }
  private halfAt = -1;

  /** Uma situação de tática pronta vira o momento, com o mesmo resto das outras. */
  private tacticMoment(state: MapState, context: MomentContext, situation: ClutchSituation, facts: MomentFacts, cut: RoundCut | null): DeskMoment {
    return this.momentWith(state, context, { situation, options: this.optionsOf(situation, context, facts) }, facts, cut, false);
  }

  /** O IGL antes do round: a conversa do intervalo, quando está atrás, ou a jogada que o time vai fazer. */
  private captainCall(state: MapState, context: MomentContext, facts: MomentFacts): DeskMoment | null {
    const { tactics, language = 'pt-BR' } = context;
    const index = state.rounds.length;
    const limit = context.big ? MOMENTS_BIG_MATCH : MOMENTS_PER_MAP;
    if (!tactics || !state.mapId || this.used >= limit || index >= REGULATION) return null;
    const views = tactics.views(state.mapId, facts.side);
    const seed = `${this.seed}:R${index + 1}`;
    const roll = createSeededRng(`${seed}:captain`)();
    // A última escolha do mapa fica guardada para o round decisivo.
    const spare = this.used < limit - 1;
    if (index === HALF && spare && facts.score.them - facts.score.us >= TACTICS_ROUND.behind) {
      const talk = halfTalk({ views, facts, language, seed, me: this.profileOf(context), prefer: this.prefer });
      if (talk) return this.tacticMoment(state, context, talk, facts, null);
    }
    const open = spare && (startsHalf(index) || facts.afterTimeout) && roll < TACTICS_ROUND.iglOpen;
    const stakes = this.canStop(state, context.big) && facts.decisive && roll < TACTICS_ROUND.iglDecisive;
    if (!open && !stakes) return null;
    const call = callSituation({ views, facts, language, seed, log: this.tacticLog });
    return call ? this.tacticMoment(state, context, call, facts, null) : null;
  }

  /** O time chamou uma jogada: o round para na hora da sua parte. */
  private tacticStop(state: MapState, context: MomentContext, cuts: RoundCut[]): DeskMoment | null {
    const { tactics, language = 'pt-BR' } = context;
    const number = state.rounds.length + 1;
    const seed = `${this.seed}:R${number}`;
    if (!tactics || !state.mapId || !state.draft || this.called?.round !== number) return null;
    const rng = createSeededRng(`${seed}:tactic?`);
    if (rng() >= TACTICS_ROUND.stop && !this.coachSwap) return null;
    const side = this.sideOf(state);
    const view = tactics.call(state.mapId, side, '', this.called.id);
    if (!view) return null;
    const spots = cuts.map((cut) => ({ cut, facts: this.factsAt(state, state.draft ?? null, cut), at: rng() })).filter((entry) => tacticFits(entry.facts)).sort((left, right) => left.at - right.at);
    const me = this.profileOf(context);
    for (const { cut, facts } of spots) {
      let best: { situation: ClutchSituation; options: OptionView[]; gap: number } | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const situation = tacticSituation({
          role: context.role, view, views: tactics.views(state.mapId, side), facts, scene: facts.scene!, language, seed, used: context.usedSituationIds, me,
          theirs: this.theirs(), swapped: this.coachSwap, knows: tactics.knows(state.teams[other(this.mine)].team.id)
        }, attempt);
        if (!situation) break;
        const options = this.optionsOf(situation, context, facts);
        const fits = options.map((option) => option.fit).sort((left, right) => right - left);
        if (!best || fits[0] - fits[1] < best.gap) best = { situation, options, gap: fits[0] - fits[1] };
        if (best.gap <= 0.3) break;
      }
      if (best) { this.coachSwap = false; return this.momentWith(state, context, best, facts, cut, false); }
    }
    return null;
  }

  /** Antes do round: a pergunta de dinheiro do IGL ou uma escolha de compra e plano. */
  private beforeRound(state: MapState, context: MomentContext): DeskMoment | null {
    const index = state.rounds.length;
    if (!this.meId || this.answered === index) return null;
    const facts = this.factsAt(state, null, null);
    const plays = playsFor(context.role, facts);
    const captain = context.role === 'igl';
    if (captain && facts.doubt && !this.moneyAsked.has(halfOf(index))) {
      const money = plays.filter((play) => isMoneyCall(play.id));
      if (money.length) return this.momentOf(state, context, money, facts, null, true);
    }
    const call = captain ? this.captainCall(state, context, facts) : null;
    if (call) return call;
    if (!this.canStop(state, context.big)) return null;
    const plain = captain ? plays.filter((play) => !isMoneyCall(play.id)) : plays;
    if (!plain.length) return null;
    // A maior parte das escolhas é dentro do round; depois de uma sequência ruim ou de um timeout, conversar vem antes.
    const odds = facts.score.lossStreak >= 3 || facts.afterTimeout ? 0.3 : captain ? 0.16 : 0.08;
    return createSeededRng(`${this.seed}:R${index + 1}:buy?`)() < odds ? this.momentOf(state, context, plain, facts, null, false) : null;
  }

  /** Com o round aberto: o instante mais importante em que cabe uma escolha sua. */
  private duringRound(state: MapState, context: MomentContext): DeskMoment | null {
    const { draft } = state;
    if (!draft || !this.canStop(state, context.big)) return null;
    const noise = createSeededRng(`${this.seed}:R${state.rounds.length + 1}:cut`);
    let best: { score: number; cut: RoundCut; facts: MomentFacts; plays: ClutchSituation[] } | null = null;
    const cuts = this.cutsOf(draft);
    const tactic = this.tacticStop(state, context, cuts);
    if (tactic) return tactic;
    // De vez em quando o round para logo no começo: onde pickar?
    const opening = this.factsAt(state, draft, cuts[0]);
    if (opening.scene && adversitiesFor(context.role, opening, opening.scene).some((id) => PICKS.includes(id))
      && createSeededRng(`${this.seed}:R${state.rounds.length + 1}:pick?`)() < (opening.awp ? PICK_STOPS.awp : PICK_STOPS.others)) {
      return this.momentOf(state, context, playsFor(context.role, opening), opening, cuts[0], false, true);
    }
    for (const cut of cuts) {
      const luck = noise();
      const facts = this.factsAt(state, draft, cut);
      if (!facts.us || !facts.them || facts.left < (cut.planted ? MIN_LEFT.planted : MIN_LEFT.clock)) continue;
      const plays = playsFor(context.role, facts);
      if (!plays.length && !(facts.scene && adversitiesFor(context.role, facts, facts.scene).length)) continue;
      const score = { planted: 5, clock: 4, mid: 3.7, open: 2.6, buy: 0 }[facts.kind]
        + (facts.us === 1 && facts.alive ? 2 : 0) + (facts.us + facts.them <= 5 ? 0.8 : 0)
        + 6 * facts.chance * (1 - facts.chance) + (facts.alive ? 0 : -2) + luck * 2.4;
      if (!best || score > best.score) best = { score, cut, facts, plays };
    }
    return best ? this.momentOf(state, context, best.plays, best.facts, best.cut, false) : null;
  }

  /** Os instantes em que o round pode parar: no primeiro contato, depois de cada kill, na C4 e com o relógio apertando. */
  private cutsOf(draft: RoundDraft): RoundCut[] {
    const { plant } = this;
    const plantSecond = plant?.second ?? null;
    const cuts: RoundCut[] = [];
    const add = (index: number, second: number, planted: boolean) => cuts.push({ index, second, planted, plantSecond: planted ? plantSecond : null });
    add(0, Math.max(6, Math.min((draft.kills[0]?.second ?? 60) - 2, 20)), false);
    draft.kills.forEach((kill, position) => {
      const index = position + 1;
      add(index, Math.min(kill.second + 1, draft.kills[index]?.second ?? Infinity), Boolean(plant && index > plant.index));
    });
    if (plant) {
      add(plant.index, Math.max((draft.kills[plant.index - 1]?.second ?? 5) + 1, plant.second - 5), false);
      // Depois do plant, a parada é logo antes do próximo contato: o relógio da C4 já andou.
      const next = draft.kills[plant.index]?.second ?? plant.second + 18;
      add(plant.index, Math.max(plant.second + 1, Math.min(next - 1, plant.second + 18)), true);
    }
    for (const second of [88, 100]) {
      if (plantSecond !== null && plantSecond <= second + 3) continue;
      const index = draft.kills.filter((kill) => kill.second <= second).length;
      if (index === draft.kills.length && draft.ending === 'elimination') continue;
      add(index, second, false);
    }
    return cuts;
  }

  // ── A escolha ─────────────────────────────────────────────────────────────────────────────────────────────────────
  /** Você escolheu: o round continua (ou começa) dali e fecha. `step` fecha o round na série. */
  play(state: MapState, choice: 0 | 1 | 2, step: () => void): DeskOutcome | null {
    const moment = this.pending;
    if (!moment) return null;
    const { mine } = this;
    const { situation, facts, options, context, cut } = moment;
    const me = this.profileOf(context);
    const effect = effectIn(situation, choice, context.role);
    const number = moment.roundNumber;
    const intent = situation.alternatives[choice].intent;
    const kills = cut ? state.draft!.kills.slice(0, cut.index) : [];
    const ours = aliveAfter(this.rosters[mine], kills);
    const hands = this.hands(kills);
    const safe = effect?.kind === 'save-all' ? ours.map((player) => player.id)
      : effect?.kind === 'save-guns' ? ours.filter((player) => isRifle(hands.get(player.id)?.gun ?? null)).map((player) => player.id)
        : cut && intent === 'save' && facts.alive ? [this.meId!] : [];
    const { tactic } = situation.alternatives[choice];
    if (tactic?.kind === 'call') this.called = { round: number, id: tactic.id };
    if (tactic) this.prefer = tactic.id;
    const verdict = judgeCall({
      options, choice, me, facts, seed: moment.seed, money: moment.free || (context.role === 'igl' && isMoneyCall(situation.id)),
      rival: state.teams[other(mine)].team.power - state.teams[mine].team.power, givesUp: safe.length >= ours.length,
      timed: !effect, weight: context.big ? MOMENTS_PER_MAP / MOMENTS_BIG_MATCH : 1
    });
    this.spend(state, moment);
    this.pending = null;
    let flipped: DeskOutcome['flipped'] = null;
    let brokeRun = false;
    if (!cut) {
      if (effect?.kind === 'team') this.plan = effect.plan;
      if (effect?.kind === 'own') this.own = effect.plan;
      if (effect?.kind === 'timeout') { const run = this.run; requestTimeout(state, state.teams[mine].team.id); this.talkedAt = state.rounds.length; this.cutRun(state); brokeRun = run !== null && this.run === null; }
      this.push = verdict.after - verdict.before;
      this.lift(state);
      state.draft = openRound(state);
    } else {
      const draft = state.draft!;
      const luck = createSeededRng(`${moment.seed}:${situation.id}:${choice}:turn`)();
      const { before, after } = verdict;
      const won = draft.winner === mine;
      let { winner } = draft;
      if (after > before && !won && luck < (after - before) / (1 - before)) { winner = mine; flipped = 'won'; }
      if (after < before && won && luck < (before - after) / before) { winner = other(mine); flipped = 'lost'; }
      this.plant = resumeRound({
        allIn: this.noTomorrow(state, other(winner)), draft, cut, plant: this.plant, winner, rosters: this.rosters, safe,
        me: this.meId ? { id: this.meId, side: mine, act: facts.alive ? ACT[intent] : 'none' } : null, duel: 0.5 + 0.5 * duelEdge(me, facts, this.theirs()),
        weapon: (side, killer, soFar, rng) => this.weapon(side, killer, soFar, rng), killFactor: (side, player, soFar) => this.killFactor(side, player, soFar),
        awpHolder: (side, soFar) => this.awpHolder(side, soFar),
        kitAlive: (soFar) => { const now = this.hands(soFar); const ct = draft.sides.a === 'ct' ? 'a' : 'b'; return aliveAfter(this.rosters[ct], soFar).some((player) => now.get(player.id)?.defuser); }, rng: createSeededRng(`${moment.seed}:${situation.id}:${choice}:resume`)
      });
    }
    // O medidor das escolhas e a marca do round no feed saem do fechamento normal do motor.
    const playerId = this.meId ?? '';
    state.draft!.script = { side: mine, playerId, intent, kills: 0 };
    state.pendingClutchCall = { side: mine, edge: 0, quality: verdict.quality, star: starFactor(me.overall, me.mates), script: { playerId, intent } };
    this.lastCall = { round: number, quality: verdict.quality };
    this.follow = verdict.quality === 'good' ? FOLLOW_GOOD : verdict.quality === 'bad' ? -FOLLOW_BAD : 0;
    step();
    return { detail: state.details.find((entry) => entry.number === number) ?? null, verdict, effect, flipped, brokeRun };
  }
}

/** O que a opção faz fora do round: a tabela das 330, ou o "todo mundo guarda" das situações novas. */
const effectIn = (situation: ClutchSituation, choice: 0 | 1 | 2, role: PlayerRole): PlayEffect | null =>
  situation.alternatives[choice].saveAll ? { kind: 'save-all' } : effectOf(situation.id, choice, role);

function pauseReason(facts: MomentFacts): Pick<OptionView, 'fit' | 'reasons'> {
  const cold = facts.score.lossStreak >= 2 && facts.score.lossStreak <= 4;
  return { fit: cold ? 0.4 : 0.05, reasons: [cold ? { text: 'A hora é boa: corta o embalo deles', good: true } : { text: 'Fora de hora, a pausa vale pouco', good: false }] };
}
