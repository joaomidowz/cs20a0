import {
  adoptSeriesResult,
  applySeriesDecision,
  autoDecide,
  pendingSeriesDecision,
  requestSeriesTimeout,
  runSeriesToEnd,
  seriesLossStreak,
  seriesSideA,
  seriesTimeoutTiming,
  seriesTimeouts,
  retuneSeriesTeam,
  stepSeries,
  type LiveSeriesState,
  type PendingSeriesDecision,
  type SeriesDecisionInput
} from './online/live-series';
import {
  canStartNextRound,
  completeRound,
  createTournamentEngine,
  currentRound,
  isRoundComplete,
  startNextRound,
  toResult,
  type TournamentEngineState
} from './online/tournament-engine';
import { buildDynastyStageFields } from './dynasty/field';
import { dynastySwissBestOf } from './dynasty/format';
import { buildDynastyUserTeam } from './dynasty/seriesPlan';
import { createMajorField, orientSeriesToTeam, toMajorRun } from './simulation';
import { STAGE_PLACEMENT, type GameMode, type HistoricalTeam, type MajorRun, type MajorStage, type MapId, type MapSide, type OrgStyle, type Player, type SelectedPlayer, type SeriesResult, type TimeoutTiming, type Coach, type SeriesPlan, type CombatTeam } from './types';

/**
 * The campaign Major played round by round: the user's series stop for the veto, the side, the economy call and the
 * tactical pause, while every bot series resolves instantly. Same engine the online mode and the Sandbox run on.
 */
export interface CampaignMajorState {
  userTeamId: string;
  engine: TournamentEngineState;
  /** Series the user already confirmed, so the Major can move on. */
  confirmedSeriesIds: string[];
  /** Derived view the campaign screens read. */
  run: MajorRun;
  /** Series restored from a saved campaign, to tell a clean restore from an incompatible save. */
  restoredSeriesIds: string[];
  finished: boolean;
}

export interface CampaignLiveView {
  seriesId: string;
  phase: LiveSeriesState['phase'];
  activeMap: number;
  visibleRounds: number;
  started: boolean;
  finished: boolean;
  timeoutsLeft: number;
  /** Rounds the user has lost in a row in the current half of the live map. */
  lossStreak: number;
  /** How a timeout called now would be timed (window = full effect). */
  timeoutTiming: TimeoutTiming | null;
  userSide: MapSide | null;
  veto: { available: MapId[]; steps: NonNullable<SeriesResult['veto']>; turnTeamId: string | null; action: 'ban' | 'pick' | null } | null;
}

export interface CampaignMajorOptions {
  selectedMaps?: MapId[];
  mode?: GameMode;
  /** Series already played in a saved campaign, restored instead of simulated again. */
  played?: Record<string, SeriesResult>;
  /** Dinastia: the Major runs three Swiss stages with fields by tier and the user enters at this stage. */
  dynastyEntryStage?: MajorStage;
  /** Version locked by the Dinastia save. Missing/1 keeps the legacy all-MD3 Swiss. */
  dynastyRules?: 1 | 2;
  /** Dinastia: coach of the user's organization. */
  coach?: Coach;
  /** Dinastia v2 plan used for the initial team; later series can be retuned before veto. */
  dynastyPlan?: SeriesPlan;
  /** Career events: the veto runs on this neutral pool instead of the lineup's historical maps. */
  neutralMapPool?: readonly MapId[];
  /** Skips the Swiss and starts straight at an eight-team playoff bracket (circuit events). */
  thirdPlace?: boolean;
  playoffEntry?: { quarterfinal: 1 | 3; semifinal: 1 | 3; final: 3 | 5 };
}

export function createCampaignMajor(
  players: Player[],
  style: OrgStyle,
  teams: HistoricalTeam[],
  allPlayers: Player[],
  seed: string,
  lineup: SelectedPlayer[] = [],
  options: CampaignMajorOptions = {}
): CampaignMajorState {
  const userTeam = options.dynastyRules === 2 && options.dynastyPlan
    ? buildDynastyUserTeam({ players, lineup, seed, coach: options.coach ?? null, teams, plan: options.dynastyPlan })
    : undefined;
  const { user, field, mapContext, tournamentSeed } = createMajorField(players, style, teams, allPlayers, seed, lineup, {
    ...options,
    ...(userTeam ? { userTeam, coach: undefined } : {}),
    seedsWithoutStyle: options.dynastyRules === 2
  });
  const userOrganization = { id: user.id, name: user.name, seed: 1, team: user, human: true };
  const stageFields = options.dynastyEntryStage
    ? buildDynastyStageFields({ teams, allPlayers, user: userOrganization, entryStage: options.dynastyEntryStage, seed: tournamentSeed })
    : undefined;
  const engine = createTournamentEngine({
    organizations: [userOrganization],
    botPool: field,
    entryStage: options.playoffEntry ? 'playoffs' : options.dynastyEntryStage ?? 'stage3',
    ...(options.playoffEntry ? { playoffBestOf: options.playoffEntry } : {}),
    ...(stageFields ? { stageFields } : {}),
    ...(options.thirdPlace ? { thirdPlace: true } : {}),
    seed: tournamentSeed,
    mapContext,
    // 13a0: every offline series is BO3 except the BO5 final.
    swissBestOf: 3,
    ...(options.dynastyRules === 2 ? { swissBestOfFor: dynastySwissBestOf } : {}),
    controllerFor: (organization) => (organization.human ? 'human' : 'bot'),
    interactiveVeto: (left, right) => left.human || right.human
  });
  const played = options.played ?? {};
  const emptyStage = { wins: 0, losses: 0, qualified: false, matches: [] };
  const state: CampaignMajorState = {
    userTeamId: user.id,
    engine,
    confirmedSeriesIds: Object.keys(played),
    run: {
      stage3: emptyStage,
      matches: [],
      champion: false,
      placement: options.dynastyEntryStage ? STAGE_PLACEMENT[options.dynastyEntryStage] : 'placementStage3',
      ...(options.dynastyEntryStage ? { stages: {}, entryStage: options.dynastyEntryStage } : {})
    },
    restoredSeriesIds: [],
    finished: false
  };
  return settle(state, played);
}

const userSeriesOf = (state: CampaignMajorState): LiveSeriesState | null => {
  const round = currentRound(state.engine);
  return round?.series.find((series) => series.config.teamA.id === state.userTeamId || series.config.teamB.id === state.userTeamId) ?? null;
};

/** The user's series still waiting to be played or confirmed, or null. */
export function currentCampaignSeries(state: CampaignMajorState): LiveSeriesState | null {
  const series = userSeriesOf(state);
  return series && !state.confirmedSeriesIds.includes(series.config.id) ? series : null;
}

/**
 * Starts rounds as they are needed, resolves every series the user is not in, and restores the ones already played in a
 * saved campaign, then rebuilds the run the screens read.
 */
function settle(state: CampaignMajorState, played: Record<string, SeriesResult> = {}): CampaignMajorState {
  const { engine } = state;
  for (;;) {
    if (engine.finished) break;
    if (canStartNextRound(engine)) startNextRound(engine);
    const round = currentRound(engine)!;
    for (const series of round.series) {
      if (series.phase === 'finished') continue;
      const restored = played[series.config.id];
      if (restored) {
        // A saved run stores the series turned to the player, so it goes back to the order the engine uses.
        adoptSeriesResult(series, orientSeriesToTeam(restored, series.config.teamA.id));
        state.restoredSeriesIds = [...state.restoredSeriesIds, series.config.id];
      }
      else if (series.config.teamA.id !== state.userTeamId && series.config.teamB.id !== state.userTeamId) runSeriesToEnd(series);
    }
    const user = userSeriesOf(state);
    if (user && !state.confirmedSeriesIds.includes(user.config.id)) break;
    if (isRoundComplete(round)) completeRound(engine);
    else break;
  }
  return syncFromEngine(state);
}

/**
 * Puts the finished series of a save back into a campaign that has just been created. Same as the `played` option, for
 * whoever tunes the teams after creating the campaign: the other matches of the restored rounds must be played with the
 * tuned teams, as they were the first time, or the bracket changes and the saved series no longer fit in it.
 */
export function restoreCampaignSeries(state: CampaignMajorState, played: Record<string, SeriesResult>): CampaignMajorState {
  return settle({ ...state, confirmedSeriesIds: Object.keys(played) }, played);
}

function syncFromEngine(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  return {
    ...state,
    run: toMajorRun(toResult(state.engine), state.userTeamId),
    finished: state.engine.finished && live === null
  };
}

export function pendingCampaignDecision(state: CampaignMajorState): PendingSeriesDecision | null {
  const live = currentCampaignSeries(state);
  return live ? pendingSeriesDecision(live) : null;
}

export function applyCampaignDecision(state: CampaignMajorState, decision: SeriesDecisionInput): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (!live) return state;
  applySeriesDecision(live, decision);
  return syncFromEngine(state);
}

/** Applies the confirmed tactical plan to the current series and future pairings without changing tournament seeds. */
export function setCampaignSeriesPlan(state: CampaignMajorState, team: CombatTeam): CampaignMajorState {
  const organization = state.engine.byId.get(state.userTeamId);
  if (!organization) throw new Error('Organização da campanha não encontrada');
  const live = currentCampaignSeries(state);
  if (live) {
    const side = live.config.teamA.id === state.userTeamId ? 'a' : 'b';
    retuneSeriesTeam(live, side, { ...team, id: state.userTeamId, name: organization.name, isUser: true, organizationId: state.userTeamId });
  }
  organization.team = team;
  return syncFromEngine(state);
}

export const applyCampaignVeto = (state: CampaignMajorState, action: 'ban' | 'pick', mapId: MapId) =>
  applyCampaignDecision(state, { kind: 'veto', teamId: state.userTeamId, action, mapId });
export const applyCampaignSide = (state: CampaignMajorState, side: MapSide) =>
  applyCampaignDecision(state, { kind: 'side', teamId: state.userTeamId, side });
export const applyCampaignEcoCall = (state: CampaignMajorState, call: 'force' | 'eco') =>
  applyCampaignDecision(state, { kind: 'eco-call', teamId: state.userTeamId, call });

/** Resolves the decision waiting on the user with the same policy a bot would use. */
export function autoDecideCampaign(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (!live || !pendingSeriesDecision(live)) return state;
  autoDecide(live);
  return syncFromEngine(state);
}

/** One step of the user's series: a round, a map start or a map end. No-op while a decision is pending. */
export function stepCampaignSeries(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (!live || live.phase === 'finished' || pendingSeriesDecision(live)) return state;
  stepSeries(live);
  return syncFromEngine(state);
}

/** Plays the current map to its end, taking any decision still pending with the bot policies. */
export function skipCampaignMap(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (!live || live.phase === 'finished') return state;
  for (;;) {
    if (pendingSeriesDecision(live)) break;
    if (stepSeries(live) !== 'round') break;
  }
  return syncFromEngine(state);
}

export function callCampaignTimeout(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (!live) return state;
  requestSeriesTimeout(live, state.userTeamId);
  return syncFromEngine(state);
}

/** Confirms the finished series and moves the Major to the next one. */
export function advanceCampaignMajor(state: CampaignMajorState): CampaignMajorState {
  const live = currentCampaignSeries(state);
  if (live && live.phase !== 'finished') return state;
  const confirmedSeriesIds = live ? [...state.confirmedSeriesIds, live.config.id] : state.confirmedSeriesIds;
  return settle({ ...state, confirmedSeriesIds });
}

/** Every user series already finished, in the shape a reload needs to restore the campaign exactly. */
export function campaignPlayedSeries(state: CampaignMajorState): Record<string, SeriesResult> {
  const played: Record<string, SeriesResult> = {};
  for (const round of state.engine.rounds) {
    for (const series of round.series) {
      const isUser = series.config.teamA.id === state.userTeamId || series.config.teamB.id === state.userTeamId;
      if (isUser && series.phase === 'finished') played[series.config.id] = toResult(state.engine).rounds
        .flatMap((item) => item.series).find((item) => item.id === series.config.id)!;
    }
  }
  return played;
}

export function getCampaignLiveView(state: CampaignMajorState): CampaignLiveView | null {
  const live = currentCampaignSeries(state);
  if (!live) return null;
  const pending = pendingSeriesDecision(live);
  const userIsA = live.config.teamA.id === state.userTeamId;
  const timeouts = seriesTimeouts(live);
  const streaks = seriesLossStreak(live);
  const timing = seriesTimeoutTiming(live);
  const sideA = seriesSideA(live);
  const maps = state.run.matches.find((match) => match.id === live.config.id)?.maps ?? [];
  return {
    seriesId: live.config.id,
    phase: live.phase,
    activeMap: live.current ? live.current.index : Math.max(0, maps.length - 1),
    visibleRounds: maps.at(-1)?.rounds.length ?? 0,
    started: maps.length > 0,
    finished: live.phase === 'finished',
    timeoutsLeft: userIsA ? timeouts.a : timeouts.b,
    lossStreak: userIsA ? streaks.a : streaks.b,
    timeoutTiming: timing ? (userIsA ? timing.a : timing.b) : null,
    userSide: sideA ? (userIsA ? sideA : sideA === 'ct' ? 't' : 'ct') : null,
    veto: live.veto
      ? { available: [...live.veto.available], steps: [...live.veto.steps], turnTeamId: pending?.kind === 'veto' ? pending.teamId : null, action: pending?.kind === 'veto' ? pending.action : null }
      : null
  };
}
