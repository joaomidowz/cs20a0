<script lang="ts">
  // Modo Carreira de Jogador (RPG "Do Lan House ao Major"). A partida ao vivo é o SeriesViewer do jogo
  // (modo controlado: o motor anda round a round e o feed/strip/placar são os componentes de sempre); no round
  // decisivo do mapa a simulação PARA e a decisão é sua — situação da matriz da sua função (decisions.ts),
  // 3 alternativas, edge na probabilidade e o RNG do motor decide o round. Estado local, sem servidor.
  import { squadMarks, type Mark } from '$lib/game/playerCareer/core';
  import SquadMarks from '$lib/components/career/SquadMarks.svelte';
  import { orgIdByName as orgIdInScene } from '$lib/game/playerCareer/startScene';
  import { onDestroy, onMount, tick } from 'svelte';
  import '../../app.css';
  import Navbar from '$lib/components/Navbar.svelte';
  import { game } from '$lib/game/store';
  import CareerCard from '$lib/components/CareerCard.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import SeriesViewer from '$lib/components/SeriesViewer.svelte';
  import MajorOverview from '$lib/components/MajorOverview.svelte';
  import MatchSheet from '$lib/components/career/MatchSheet.svelte';
  import { clockLabel, eventDayOf } from '$lib/game/playerCareer/eventDay';
  import { sheetOf, unpackMatch, type MatchSheet as MatchSheetData } from '$lib/game/playerCareer/matchSheet';
  import MajorAwardsPanel from '$lib/components/MajorAwardsPanel.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import CareerEventReport from '$lib/components/CareerEventReport.svelte';
  import CareerWrapped from '$lib/components/CareerWrapped.svelte';
  import { buildRetrospective } from '$lib/game/playerCareer/retrospective';
  import CareerHltvTop from '$lib/components/CareerHltvTop.svelte';
  import CareerWorld from '$lib/components/CareerWorld.svelte';
  import { formerTeams, headToHead } from '$lib/game/playerCareer/headToHead';
  import { milestoneText, milestoneTitle, milestonesOf } from '$lib/game/playerCareer/milestones';
  import { withWorldYear } from '$lib/game/playerCareer/worldLog';
  import CareerHonors from '$lib/components/CareerHonors.svelte';
  import HubCalendar from '$lib/components/career/HubCalendar.svelte';
  import HubNext from '$lib/components/career/HubNext.svelte';
  import HubPlayer from '$lib/components/career/HubPlayer.svelte';
  import HubRanking from '$lib/components/career/HubRanking.svelte';
  import HubReport from '$lib/components/career/HubReport.svelte';
  import FileHero from '$lib/components/career/FileHero.svelte';
  import { myPhoto } from '$lib/components/career/myPhoto';
  import HubNews from '$lib/components/career/HubNews.svelte';
  import HubOffers, { type OfferCard } from '$lib/components/career/HubOffers.svelte';
  import OfferBanner, { type OfferLook } from '$lib/components/career/OfferBanner.svelte';
  import HubYear from '$lib/components/career/HubYear.svelte';
  import { yearReviewOf, type YearNote } from '$lib/game/playerCareer/yearReview';
  import CareerStart from '$lib/components/career/CareerStart.svelte';
  import HubGoal from '$lib/components/career/HubGoal.svelte';
  import HubGoals from '$lib/components/career/HubGoals.svelte';
  import HubAim from '$lib/components/career/HubAim.svelte';
  import HubRivals from '$lib/components/career/HubRivals.svelte';
  import EventDay from '$lib/components/career/EventDay.svelte';
  import { actDay, applyDay, readToday, bigEvent, dayKey, loadOf, dayStops, dayTuner, dropLateTrip, openDay, pickDay, pickMedia, pickNoise, pickSign, pickSleep, sayDay, withLater, tauntWeight, waitingSeries, type SleepKind, type DayActKind, type DayLog, type DayTarget } from '$lib/game/playerCareer/dayEvents';
  import { heatAfter, hotTeams, MINE, onFire, pushNow, startHeat, type Heat } from '$lib/game/playerCareer/push';
  import { acceptWithDuo, askDuo, canAskDuo, canPlayTogether, chooseDuo, duoOf, friendViews, friendsAt, placeFriends, playTogether, type OfferDuo } from '$lib/game/playerCareer/friends';
  import { arenaSpent, momentNow, playMoment, BREAK_PICKS, PAUSE_PICKS, PC_FIXES, PC_RESULT, PC_SECONDS, PC_TEXT, type MediaPose, type MediaTone, type Moment, type NoisePick } from '$lib/game/playerCareer/arena';
  import { MAX_TAUNTS, TAUNT_ROUNDS, featOf, tauntNow, theirTaunt } from '$lib/game/playerCareer/taunts';
  import { canStudy, lossStreak, SKID, studiesOf, studyFinding, studyOdds } from '$lib/game/playerCareer/teamStudy';
  import { myReadOf, teamReadOf, type TeamRead } from '$lib/game/playerCareer/teamRead';
  import { FIT_LABEL, teamFitOf } from '$lib/game/playerCareer/teamFit';
  import { canonicalOrgId } from '$lib/game/playerCareer/circuit';
  import HubSeason from '$lib/components/career/HubSeason.svelte';
  import HubBond from '$lib/components/career/HubBond.svelte';
  import HubSquad from '$lib/components/career/HubSquad.svelte';
  import { erasOf, eraYears, BOND_LABEL, squadBond } from '$lib/game/playerCareer/cohesion';
  import HubPlaybook from '$lib/components/career/HubPlaybook.svelte';
  import { afterTacticChoice, canVetoMaps, playbookOf, levelOfPoints, syncPlaybook, tacticBookOf, tacticsOf } from '$lib/game/playerCareer/playbook';
  import VetoBoard from '$lib/components/live/VetoBoard.svelte';
  import HubTabs, { type CoachView, type FactRow } from '$lib/components/career/HubTabs.svelte';
  import HubWeek from '$lib/components/career/HubWeek.svelte';
  import { applyStance, profileOf, traitsOf } from '$lib/game/playerCareer/stance';
  import HubCoach from '$lib/components/career/HubCoach.svelte';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import HubDock, { type PhoneView } from '$lib/components/career/HubDock.svelte';
  import HubNextPhone from '$lib/components/career/HubNextPhone.svelte';
  import HubTutorial, { type TourStep } from '$lib/components/career/HubTutorial.svelte';
  import { RIVAL_TIP, coachTip, readHelp, saveHelp, trainTip, type HelpPrefs } from '$lib/components/career/careerHelp';
  import { careerPool, mapNotice } from '$lib/game/playerCareer/mapRotation';
  import { climbGoal, countryPt, fieldStrength, indicatorsOf, placePt } from '$lib/components/career/hubView';
  import { honorsIndex, type PlayerHonors } from '$lib/game/playerCareer/honors';
  import { getDecidedMaps, LAST_ROUND_FEED_FACTOR } from '$lib/game/seriesPresentation';
  import { ATTR_LABEL, TRAINABLE, applyAgenda, canStudyWeek, studyWeek, applyCustomTraining, blocksLeft, coachTalk, coachTalksLeft, coachTipsOf, pickedThisWeek, weekBlocks, type AgendaChip } from '$lib/game/playerCareer/agenda';
  import type { Player, PlayerRunStats, SeriesResult, TeamSide } from '$lib/game/types';
  import type { CampaignMajorState } from '$lib/game/campaign-major';
  import type { LiveSeriesState } from '$lib/game/online/live-series';
  import { getCurrentSideA } from '$lib/game/rounds';
  import { MAP_NAMES, getMapName } from '$lib/game/maps';
  import { toSeriesResult } from '$lib/game/online/live-series';
  import { createRunStats } from '$lib/game/runStats';
  import { adoptUsed, CALL_MODES, callModeOf, callStyleOf, rememberCall, stopsForYou, type CallMode } from '$lib/game/playerCareer/callMemory';
  import { logDecision, mapTarget, type ClutchProfile, type ReadQuality } from '$lib/game/playerCareer/decisions';
  import { clockText } from '$lib/game/playerCareer/midround/clock';
  import { coachOutcome, coachReadsLabel } from '$lib/game/playerCareer/midround/coachTalk';
  import { PLAY_LABEL as PLAY_TYPE } from '$lib/game/playerCareer/midround/odds';
  import { loadCallTexts, pickSay, say, sayMoney } from '$lib/game/playerCareer/midround/lang';
  import { betterStory, storyOf } from '$lib/game/playerCareer/callStory';
  import { habitOf } from '$lib/game/playerCareer/midround/desk';
  import { isGenerated } from '$lib/game/playerCareer/midround/generator';
  import { placeText } from '$lib/game/playerCareer/midround/places';
  import { callProfileOf } from '$lib/game/playerCareer/midround/profile';
  import { CHOICE_LABEL, gunName, openRoundOf } from '$lib/game/playerCareer/midround/story';
  import { answerTalk, decisiveLine, dismissTalk, markLineUsed, momentTalk, openDialogue, opensDialogue, quickTalk, seasonTalk, speakerOf, startTalk, withTalk, MOMENT_LABEL, SITUATION_LABEL, type TalkChip, type TalkMoment } from '$lib/game/playerCareer/talks';
  import { careerLog } from '$lib/game/playerCareer/careerLog';
  import { DILEMMA_BY_ID, resolveDilemma, rollDilemma } from '$lib/game/playerCareer/dilemmas';
  import { rollZone, zoneView, type ZoneTone } from '$lib/game/playerCareer/pressZone';
  import { answerInterview, interviewView, pressFirst, rollInterview, skipInterview, type InterviewTone } from '$lib/game/playerCareer/interviews';
  import { lifeOf, livesAbroad, mindBump } from '$lib/game/playerCareer/life';
  import HubBody from '$lib/components/career/HubBody.svelte';
  import HubRoutine from '$lib/components/career/HubRoutine.svelte';
  import { farewell, topCountries } from '$lib/game/playerCareer/fans';
  import type { SignPick } from '$lib/game/playerCareer/fanDay';
  import HubMoney from '$lib/components/career/HubMoney.svelte';
  import SquadTurnCall from '$lib/components/career/SquadTurnCall.svelte';
  import { turnSquad, turnWaiting } from '$lib/game/playerCareer/squadTurn';
  import EventHeadlines from '$lib/components/career/EventHeadlines.svelte';
  import { eventHeadlines } from '$lib/game/playerCareer/eventNews';
  import { hasThirdPlace } from '$lib/game/playerCareer/calendar';
  import { placeOf } from '$lib/game/playerCareer/engine';
  import AgentCall from '$lib/components/career/AgentCall.svelte';
  import { AGENTS, agentPercent, agentsCalling, agentsFor, seeAgents } from '$lib/game/playerCareer/agents';
  import HubBargain from '$lib/components/career/HubBargain.svelte';
  import { askOffer, canAsk, hasSetup, talkLine, type AskKind } from '$lib/game/playerCareer/money';
  import { walletOf } from '$lib/game/playerCareer/purse';
  import { homeClock, travelText, travelYear } from '$lib/game/playerCareer/travel';
  import { routineDoors, ROUTINE_TITLE, type RoutineView } from '$lib/game/playerCareer/routine';
  import { moreBelow } from '$lib/components/career/moreBelow';
  import { bodyOf, PAIN_LABEL, painAsk, restNow, staffRested, tiredMate } from '$lib/game/playerCareer/health';
  import { staffLine, staffOf } from '$lib/game/playerCareer/staff';
  import { PHENOM, hypeBar, underHype } from '$lib/game/playerCareer/phenom';
  import { careerCeiling, CEILING_BONUS_CAP, GROWTH_LAST_AGE, MEDIA_FREE_BLOCKS, PROJECT_TRAINING, PROVEN, RATING_PLUS_1_ABOVE, STREAK_EVENTS, TEAM_CEILING, TRAINING_SEASON_CAP, seasonSwing, sessionsPerOverall, trainingOutlook, trainProgressOf } from '$lib/game/playerCareer/growth';
  import { type CalendarEntry,
    ARCHETYPES, ROLE_META, GOAL_MORALE, MEETING_BOND, MEETING_TRUST, TOGETHER_BOND, answerMeeting, canLeaveCrisis, crisisLine, crisisOf, WARNING_EVENTS, activeWarning, clubGoal, acceptMove, agePhase, acceptOffer, declineMove, canRequestTransfer, requestTransfer, goToLanHouse, midSeasonCheck, chooseStartingOrg, createPlayerCareer, ensureCircuitFrom, ensureDraw, eventsFor, finishSeason,
    marketValueUsd, orgOf, retire, seatToTake, startSeason, stayAtOrg, trophyCase, trophyShelf, isYourEvp,
    type BracketLine, type PlayHighlight, type PlayerArchetype, type PlayerCareerState, type PlayerRole, type TournamentResult, type TrainedAttribute,
    chaseMajor
  } from '$lib/game/playerCareer/engine';
  import { NEXT_STAGE, PLACEMENT_ORDER, STAGE_NAME, advanceToFinal, deskOf, awardsSoFar, withKillFeed, eventTeams, userEnginePlayers, placementLabel, userStage, majorInvites, advancedFromSwiss, eventDone, eventSetup, finishSceneEvent, finishSceneStage, majorEntryStage, notQualified, swissRecord, type EventSetup, type MajorStageKey, type StageCarry, lineupOf, playClutchRound, callSceneTimeout, sceneTimeoutOf, skipSceneClutch, sceneEventField, sceneEventResult, simulateSceneEvent, userBracketPath, type SceneEventOutcome, sceneOrgEnginePlayers, serializeSceneEvent, startSceneEvent, stepSceneEvent, type SceneClutchContext, type SceneClutchMoment, rivalOrgOf, sceneVetoOf, playSceneVeto, type SceneVeto } from '$lib/game/playerCareer/live';
  import { coachOfOrg } from '$lib/game/playerCareer/coaches';
  import { pauseHabitOf } from '$lib/game/playerCareer/midround/pause';
  import { TRAIN_CAP, trainingWindowOf, canRecruit, squadChanges, isWorldFreeAgent, recruitFreeAgent, teamBench, registerCareerWorld, careerCoachOf, canSwapRoles, naturalRoleOf, planOf, promoteReserve, swapMateRoles, coachOf, ensureSquad, matesOf, moraleBump, myLanguageFit, trainMap, canChangeRole, changeRole, canKickMate, kickMate, myPlayerOf, synergyBump, talkTo, type SquadMate } from '$lib/game/playerCareer/squad';
  import { academyParentOf, memberNick, orgLanguage, resolvedRoster, sceneCountries, sceneOrgById, sceneOrgs } from '$lib/game/playerCareer/data';
  import { randomNick } from '$lib/game/playerCareer/extraTeams';
  import { LANGUAGE_LABEL, flagOf, fluencyLabel, myFluency, teamLanguage, languagePenalty } from '$lib/game/playerCareer/language';
  import { MAP_TRAIN_CAP, mapProfile } from '$lib/game/playerCareer/careerMaps';
  import type { Language, MapId } from '$lib/game/types';
  import { RIVAL_CHOICES, answerRival, heatRivalry, oldRivals, rivalViews, rivalriesOf, rollRival } from '$lib/game/playerCareer/rivals';
  import { castPlayer, coachCastLine, coachOverLine, comebackLabel, comebackOf, comebackWeight, mapFacts, mySideOf, streakOf } from '$lib/game/playerCareer/broadcast';
  import { eventGains, settleEvent } from '$lib/game/playerCareer/eventClose';
  import { aggregatePlayerLines } from '$lib/game/majorAwards';
  import LiveCast from '$lib/components/live/LiveCast.svelte';
  import EventOver from '$lib/components/career/EventOver.svelte';
  import { GOAL_MISS_MORALE, canPickGoal, pickGoal } from '$lib/game/playerCareer/personalGoals';
  import { SEVERITY_LABEL, pendingHappeningView, TRIGGER_LABEL, happeningSuccessChance, resolveHappening, rollHappening, type HappeningChip } from '$lib/game/playerCareer/happenings';
  import { headlineRetirements, headlineTransfers, orgIn, risingProspects, seatMovesOf, tidesActive } from '$lib/game/playerCareer/world';
  import { eventStarsOf } from '$lib/game/playerCareer/worldView';
  import { careerPhotoFor, licensedImageSrc, orgLogoFor, ownPhotoFor } from '$lib/game/visuals/licensed';
  import CareerEventStars from '$lib/components/CareerEventStars.svelte';
  import CareerSouvenirs from '$lib/components/CareerSouvenirs.svelte';
  import { majorStickers, medalCount, savePick, settlePicks } from '$lib/game/playerCareer/pickem';
  import CareerTrophyShelf from '$lib/components/CareerTrophyShelf.svelte';
  import { trophyArt } from '$lib/game/playerCareer/trophyArt';
  import { dropMajorQualifiers, entryKind, qualifierTargetName, resolveInvitedQualifier } from '$lib/game/playerCareer/qualifiers';
  import { eventSwings, freezeRanking, rankOrderAt, teamRankOf, teamRanking } from '$lib/game/playerCareer/ranking';
  import { playerRanking, playerRankingView } from '$lib/game/playerCareer/playerRanking';
  import { majorRace } from '$lib/game/playerCareer/races';
  import { circuitProgress, scheduleCircuit, stopCircuit } from '$lib/game/playerCareer/circuitRunner';
  import { circuitClock } from '$lib/game/playerCareer/circuit';
  import { advanceDiary, worldReady } from '$lib/game/playerCareer/living';
  import { teamStatusOf } from '$lib/game/playerCareer/livingNews';
  import { cardInfoFor, scoutPlayers, type ScoutHit } from '$lib/game/playerCareer/scout';
  import { MONTH_LABEL, TIER_LABEL, type EventTier } from '$lib/game/playerCareer/calendar';
  import { CROWD_LABEL, crowdOf } from '$lib/game/playerCareer/crowd';
  import { eventArcOf, type EventArc, type FormPhase } from '$lib/game/playerCareer/form';
  import { currentLevelOf, eventTierLabel, seasonLevelOf, TEAM_TIER_ABOUT, TEAM_TIER_LABEL, teamTierAbout, teamTierLabel, teamTierTitle, type TeamTier } from '$lib/game/playerCareer/tiers';

  const STORAGE_KEY = 'cs13a0-player-career-v1';
  const PLACEMENT: Record<string, string> = { quarter: 'Quartas', semi: 'Semis', runnerUp: 'Vice', champion: 'Campeão' };
  /** O mesmo controle de velocidade do resto do jogo (sandbox): mesmos rótulos, mesmos delays. Padrão ULTRA. */
  const SPEED_DELAYS = { normal: 1500, fast: 650, ultra: 180, insta: 0 } as const;
  /** O tempo a mais que o placar do mapa fica na tela quando ele acaba. */
  /** O round da sua escolha tem ritmo de leitura mesmo no ULTRA: até ela, e dela até o fim. */
  const CALL_PACE = { before: 1300, after: 2600 } as const;
  /** Tempo de cada kill na tela no round em que você decide: antes da escolha e depois dela. */
  const CALL_BEAT = { before: 700, after: 1100 } as const;
  const MAP_HOLD = { normal: 1600, fast: 900, ultra: 350, insta: 0 } as const;
  const SPEED_OPTIONS = [
    { value: 'normal', label: 'Normal' },
    { value: 'fast', label: 'Rápido' },
    { value: 'ultra', label: 'Ultra' },
    { value: 'insta', label: 'Insta' }
  ];
  /** A pirâmide da cena, de cima pra baixo: onde a carreira pode chegar e onde você está (rótulos de tiers.ts). O
   *  nível 0 é o top 8, a Elite dentro do Tier S. */
  const PYRAMID_SHORT: Record<number, string> = { 0: 'Elite', 1: 'S', 2: 'A', 3: 'B', 4: 'C', 5: 'Lan' };
  const PYRAMID = [0, 1, 2, 3, 4, 5].map((level) => ({ level, label: teamTierTitle(level), short: PYRAMID_SHORT[level], about: teamTierAbout(level) }));
  /** Os tiers de time, um por linha, com a descrição (o "O que é cada tier" embaixo da pirâmide). */
  const TIER_GUIDE = (Object.keys(TEAM_TIER_LABEL) as TeamTier[]).map((tier) => ({ tier, label: TEAM_TIER_LABEL[tier], about: TEAM_TIER_ABOUT[tier] }));
  /** O seu estilo nas escolhas automáticas: o tipo da última que você fez. */
  /** As escolhas de round saem na língua de quem joga: L(português, inglês, espanhol). */
  $: void loadCallTexts($game.language).catch(() => {});
  $: L = (pt: string, en: string, es: string) => pickSay($game.language, pt, en, es);
  const STYLE: Record<ClutchProfile, string> = { solid: 'segura', read: 'na leitura', gamble: 'no duelo', team: 'em time' };
  const MONTH_FULL = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  type PlayMode = NonNullable<PlayerCareerState['playMode']>;
  const PLAY_MODE_OPTIONS = [
    { value: 'all', label: 'Jogar todos' },
    { value: 'every2', label: '1 a cada 2' },
    { value: 'finals', label: 'Só as finais' }
  ];
  const PACE_CTA = { live: 'Jogar campeonato', sim: 'Simular campeonato', final: 'Simular até a final' } as const;
  /** Colocação curta pro quadradinho do calendário. */
  const PLACE_SHORT: Record<string, string> = { Quartas: 'Quartas', Semis: 'Semi', '3º lugar': '3º', '4º lugar': '4º', Vice: 'Vice', 'Campeão': 'Título', 'Fase suíça': 'Suíça', 'Stage 1': 'Stage 1', 'Stage 2': 'Stage 2', 'Não classificado': 'Fora', Folga: 'Folga', Classificado: 'Classif.', Eliminado: 'Fora', Convidado: 'Convite' };
  /** Colocação → chave de CSS sem espaço nem acento. */
  const PLACE_KEY: Record<string, string> = { Quartas: 'Quartas', Semis: 'Semis', Vice: 'Vice', 'Campeão': 'Campeão', 'Fase suíça': 'Suica', 'Stage 1': 'Stage', 'Stage 2': 'Stage', 'Não classificado': 'Fora', Folga: 'Fora', Classificado: 'Semis', Eliminado: 'Fora', Convidado: 'Semis' };
  const REGION_LABEL: Record<string, string> = { sa: 'América do Sul', na: 'América do Norte', eu: 'Europa', asia: 'Ásia', oce: 'Oceania' };
  const moneyLabel = (value: number) => (value >= 1000000 ? `${(value / 1000000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k` : `${value}`);
  /** O ano em que a temporada `season` da carreira acontece. */
  const yearOfSeason = (state: PlayerCareerState, season: number) => state.year + (season - state.seasonNumber);
  const seasonsLabel = (years: number) => `${years} ${years === 1 ? 'temporada' : 'temporadas'}`;
  const placeKey = (placement: string | undefined) => (placement ? PLACE_KEY[placement] ?? 'Quartas' : 'none');
  /** "DreamHack Open South America Revival 2028" → "DreamHack Open South America 2028" (o selo "Retorno" diz o resto). */
  const eventName = (name: string) => name.replace(/\s+Revival(?=\s+\d{4}$|$)/i, '');
  const FORMAT_SHORT = (entry: { format?: string } | null | undefined) => (entry?.format === 'major' ? 'Major' : entry?.format === 'swiss16' ? 'Suíça de 16' : 'Mata-mata de 8');
  const SERIES_SHORT = (entry: { format?: string; finalBestOf?: number } | null | undefined) =>
    entry?.format === 'major' ? '3 stages · final MD5' : entry?.format === 'swiss16' ? `Suíça MD3 · final MD${entry.finalBestOf ?? 5}` : (entry?.finalBestOf ?? 3) === 3 ? 'MD3' : `MD3 · final MD${entry?.finalBestOf}`;
  const prizeLabel = (value: number) => (value >= 1000000 ? `US$ ${(value / 1000000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi` : value >= 1000 ? `US$ ${Math.round(value / 1000).toLocaleString('pt-BR')} mil` : `US$ ${value}`);
  /** Função curta pra caber na carta. */
  const ROLE_SHORT: Record<PlayerRole, string> = { awper: 'AWPer', rifler: 'Rifler', entry: 'Entry', igl: 'IGL', lurker: 'Lurker', support: 'Suporte' };
  const COACH_ATTRS = [
    { key: 'tactics', label: 'Tática' },
    { key: 'discipline', label: 'Disciplina' },
    { key: 'aggression', label: 'Agressão' },
    { key: 'development', label: 'Desenv.' }
  ] as const;
  const VIEWER_LABELS = {
    start: 'Iniciar série', skip: 'Pular mapa', round: 'Round', live: 'AO VIVO', map: 'Mapa', final: 'FINAL',
    waiting: 'Aguardando', pending: 'A disputar', inProgress: 'Em andamento', mapInProgress: 'Mapa em progresso',
    veto: 'Veto', ban: 'Ban', pick: 'Pick', decider: 'Decider', notPlayed: 'Não disputado', mapStart: 'Início do mapa'
  };

  let career: PlayerCareerState | null = null;
  // Vazio no servidor; no navegador já vem um nick sorteado (dá para sortear de novo ou apagar e digitar).
  let nick = '';

  let live: CampaignMajorState | null = null;
  let liveIndex = -1;
  /** Major: stage em andamento, séries dos stages anteriores e o formato do campeonato ao vivo. */
  let liveStage: MajorStageKey | null = null;
  let stageCarry: StageCarry = { wins: 0, losses: 0 };
  /** Fase do time e estudo dos rivais do campeonato ao vivo, congelados quando ele começou (form.ts). */
  let liveArc: EventArc | null = null;
  /** A explicação do indicador de fase e estudo aberta (no celular não há dica ao passar o mouse). */
  let arcHelp = false;
  let liveSetup: EventSetup = { swiss: false, swissOnly: false, opponents: 7, levels: [3, 5], finalBestOf: 3, stage: null };
  let stageBanner: string | null = null;
  let clutch: SceneClutchMoment | null = null;
  /** O que a escolha deu, em duas partes: se ela foi boa (e por quê) e o que aconteceu no round. */
  type CallResult = { text: string; won: boolean; /** Saiu sozinha, no seu estilo. */ auto?: boolean; quality: ReadQuality; verdict: string; /** Se a indicação do coach na pausa era boa. */ coach?: string | null; happened: string[]; quote?: { who: string; text: string }; /** O mapa e o round da call. */ at?: { map: number; round: number } };
  let lastCall: CallResult | null = null;
  let callOutcome: CallResult | null = null;
  /** O round decisivo acabou de rodar: o kill feed ainda está contando a história. */
  let resolving = false;
  /** Enquanto o round decisivo roda (e o resultado está na tela), o viewer fica parado no mapa/round da sua
   *  call — senão, quando a call fecha o mapa ou a série, ele pula pro próximo antes do kill feed tocar. */
  let frozenView: { map: number; round: number } | null = null;
  let resolveFallback: number | null = null;
  let pendingOutcome: CallResult | null = null;
  let running = false;
  let speed: keyof typeof SPEED_DELAYS = 'ultra';
  let runToken = 0;
  let detailsPlayer: Player | null = null;
  let sheetMate: SquadMate | null = null;
  let sheetIsMe = false;
  let opponentOrgId: string | null = null;
  /** Quantas escolhas você faz na mão. As outras saem no seu estilo (o perfil da última que você fez). Fica no save. */
  let callMode: CallMode = 'all';
  let autoProfile: ClutchProfile = 'solid';
  $: callMode = career ? callModeOf(career) : 'all';
  $: autoProfile = career ? callStyleOf(career) : 'solid';
  function setCallMode(event: Event) {
    if (career) career = { ...career, calls: { ...career.calls, mode: (event.currentTarget as HTMLSelectElement).value as CallMode } };
  }
  let menuOpen = false;
  let statsOpen = false;
  let trophiesOpen = false;
  /** Tela Mundo: ranking de times, top jogadores, trocas e campeonatos do mundo (abre a qualquer momento). */
  let worldOpen = false;
  /** Visão do campeonato ao vivo (suíça, tabela com Buchholz e chave), a mesma do Major offline e do online. */
  let overviewOpen = false;
  /** Busca de jogador (onde foi parar o ZywOo). */
  let scoutOpen = false;
  let scoutQuery = '';
  /** Resultado do acontecimento escolhido (fica na tela até "Continuar") e o campeonato que esperava por ele. */
  let happeningResult: { situation: string; trigger: string; line: string; chips: HappeningChip[]; success: boolean; offer?: boolean } | null = null;
  let queuedStart: { index: number; mode: 'pace' | 'live' | 'sim' } | null = null;
  /** Campeonato aberto no detalhe do calendário (índice) — null fechado. */
  let eventSheet: number | null = null;
  /** Campeonato de outro ano aberto pela sala de troféus: a mesma folha, com o resultado que ficou no histórico. */
  let pastEvent: { year: number; orgId: string; result: TournamentResult } | null = null;
  let eventError: string | null = null;
  /** Ação destrutiva esperando confirmação (apagar a carreira, pendurar o mouse). */
  /** A ficha de uma partida aberta por cima de tudo (chave, dia do campeonato, campeonato encerrado). */
  let matchOpen: { title: string; live: boolean; sheet: MatchSheetData } | null = null;
  const nickPhoto = (nick: string, me: boolean): string | null => {
    const photo = me ? ownPhotoFor(nick) : careerPhotoFor({ nickname: nick });
    return (me ? $myPhoto : null) ?? (photo ? licensedImageSrc(photo) : null);
  };
  const awardPhoto = (award: { name: string; playerId: string }) => nickPhoto(award.name, award.playerId === `${career?.seed}:me`);
  /** Um jogo da chave: os que já passaram inteiros, e os que rolam até o minuto da tela. */
  function openSeriesSheet(seriesId: string) {
    if (!career || !live) return;
    const today = dayNow?.games.find((game) => game.id === seriesId);
    if (today?.status === 'next') return;
    const series = today?.series ?? dayNow?.tournament.rounds.flatMap((round) => round.series).find((item) => item.id === seriesId);
    if (!series || !dayNow) return;
    // O jogo dos outros vem sem os rounds: os números dos dez voltam do motor, até onde o relógio deixa ver.
    const [{ series: [full] }] = withKillFeed(live, { ...dayNow.tournament, rounds: [{ ...dayNow.tournament.rounds[0], series: [series] }] }).rounds;
    matchOpen = { title: PHASE_LABEL[series.phase] ?? 'Série', live: today?.status === 'live', sheet: sheetOf(full, { me: `${career.seed}:me`, nick: career.nick, names: { [live.userTeamId]: { id: career.orgId, name: orgOf(career.orgId).name } } }) };
  }
  /** Uma partida sua de campeonato encerrado. O lado de vocês leva o time daquele resultado. */
  function openPastMatch(game: NonNullable<TournamentResult['opponents']>[number], phase: string) {
    if (!career || !game.sheet) return;
    const own = pastEvent?.orgId ?? career.orgId;
    matchOpen = { title: phase, live: false, sheet: unpackMatch(game.sheet, { id: own, name: orgOf(own).name }, { id: orgIdByName(game.team), name: game.team }) };
  }
  let confirming: { title: string; body: string; confirmLabel: string; danger: boolean; run: () => void; cancelLabel?: string; onCancel?: () => void } | null = null;
  let lastTalk: { mateId: string; line: string; delta: number } | null = null;
  let sheetStageTab: string | null = null;
  /** Id da org pelo nome (para o escudo certo nas listas que guardam só o nome). */
  const orgIdByName = (name: string) => orgIdInScene(name) ?? name; // acha também o nome antigo do time
  /** Escolha de função nova (aberta pelo elenco) e o recado do vestiário (troca de função, saída de parceiro). */
  let roleSheetOpen = false;
  /** Aviso rápido em cima de uma carta (conversa, troca de função, saída de parceiro): some em 5 s. */
  let cardNotice: { id: string; who: string; text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;
  let noticeTimer: ReturnType<typeof setTimeout> | null = null;
  function notify(id: string, who: string, text: string, tone: 'good' | 'bad' | 'neutral') {
    if (noticeTimer) clearTimeout(noticeTimer);
    cardNotice = { id, who, text, tone };
    noticeTimer = setTimeout(() => (cardNotice = null), 5000);
  }
  function dismissNotice() {
    if (noticeTimer) clearTimeout(noticeTimer);
    cardNotice = null;
  }
  const ROLE_CHOICES: PlayerRole[] = ['igl', 'awper', 'entry', 'lurker', 'support'];
  function roleChance(state: PlayerCareerState, role: PlayerRole): number {
    const me = myPlayerOf(state);
    const skill = role === 'awper' ? me.awp : role === 'igl' ? me.igl : role === 'entry' ? me.entry : role === 'support' ? me.support : role === 'lurker' ? me.clutch : me.firepower;
    return Math.round(Math.max(0.2, Math.min(0.85, 0.45 + ((Number(skill ?? 60) - Number(me.overall ?? 70)) / 40) + ((state.morale ?? 60) - 60) / 200)) * 100);
  }
  function pickRole(role: PlayerRole) {
    if (!career) return;
    const result = changeRole(career, role);
    career = result.state;
    notify(`${result.state.seed}:me`, result.good ? 'Encaixou.' : 'Não encaixou.', result.line.replace(/^(Encaixou|Ainda não encaixou): /, ''), result.good ? 'good' : 'bad');
    roleSheetOpen = false;
  }
  /** Banco: escolher quem sai para o reserva entrar; IGL troca a função de dois parceiros. */
  let promoteOpen = false;
  /** Janela da evolução: fase da carreira, treino e se o overall ainda sobe. */
  let evoOpen = false;
  /** A ficha (Carreira, Time, Imagem, Vida) e as metas por extenso, que na Central em uma tela abrem numa janela. */
  let fileOpen = false;
  let goalsOpen = false;
  /** O que o coach acabou de dizer, numa folha (celular). */
  let coachOpen = false;
  /** Chamar um jogador sem time para o seu time (uma vez por temporada): topando, ele vai para o banco. */
  function recruit(nick: string) {
    if (!career) return;
    const result = recruitFreeAgent(career, nick);
    if (!result.line) return;
    career = result.state;
    notify(`${career.seed}:me`, result.accepted ? 'Contratação:' : 'Não veio:', result.line, result.accepted ? 'good' : 'bad');
  }
  function benchMate(mateId: string) {
    if (!career) return;
    const result = promoteReserve(career, mateId);
    career = result.state;
    promoteOpen = false;
    closeSheet();
    notify(`${career.seed}:me`, 'Banco:', result.line, 'neutral');
  }
  function swapRoles(mateA: string, mateB: string) {
    if (!career) return;
    const result = swapMateRoles(career, mateA, mateB);
    career = result.state;
    closeSheet();
    notify(mateA, 'IGL:', result.line, result.done ? 'good' : 'bad');
  }
  function askKick(mateId: string, nick: string) {
    if (!career || !canKickMate(career)) return;
    askConfirm({
      title: `Pedir a saída de ${nick}?`,
      body: `A diretoria decide pela sua força contra a dele, sua reputação, seus fãs e a relação de vocês. Se aceitar, entra um substituto (pode ser melhor ou pior), o elenco sente e o entrosamento volta para ${BOND_LABEL[squadBond(career, undefined, mateId).phase].toLowerCase()}. Se recusar, ele fica sabendo. Uma vez por temporada.`,
      confirmLabel: 'Pedir a saída',
      danger: true,
      run: () => {
        if (!career) return;
        const result = kickMate(career, mateId);
        career = result.state;
        notify(`${result.state.seed}:me`, 'Vestiário:', result.line, result.accepted ? 'good' : 'bad');
        closeSheet();
      }
    });
  }
  const PHASE_LABEL: Record<string, string> = { stage1: 'Stage 1', stage2: 'Stage 2', stage3: 'Stage 3', quarterfinal: 'Quartas', semifinal: 'Semis', thirdPlace: '3º lugar', final: 'Final' };
  /** O que aconteceu na semana (escolha feita) e o último retorno do coach. */
  let weekLine: string | null = null;
  let weekChips: AgendaChip[] = [];
  let coachLine: string | null = null;
  let lastEventReport: { index: number; name: string; placement: string; rating: number; wins: number; losses: number; stats: PlayerRunStats[]; players: Player[]; result: TournamentResult; rivalLine?: string | null; goalLine?: string | null } | null = null;

  // Quem cedeu a vaga para você vai para outro time no mundo e os jogadores criados na sua carreira ficam nos times
  // deles (antes de qualquer leitura de elenco).
  $: if (career) registerCareerWorld(career);
  $: if (career) persist(career);
  // O diário do mundo fecha os meses que o circuito terminou de jogar (living.ts); o próximo mês já joga com ele.
  $: if (career && !live && $circuitProgress.tick >= 0) { const next = advanceDiary(career); if (next !== career) career = next; }
  // O caderno de táticas em dia com o time do mês (playbook.ts): coach, parceiro ou time novo mexem nele.
  $: if (career && !live) { const next = syncPlaybook(career); if (next !== career) career = next; }
  // O circuito do mundo joga em segundo plano o que já aconteceu até o mês do seu próximo campeonato.
  $: if (career) scheduleCircuit(career);

  function persist(state: PlayerCareerState) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* modo anônimo: só na memória */ }
  }

  /** As situações que já caíram ficavam só no navegador: entram no save na primeira vez. */
  function adoptOldCalls(seed: string) {
    if (!career) return;
    try { career = adoptUsed(career, JSON.parse(localStorage.getItem(`${STORAGE_KEY}:situations:${seed}`) ?? '[]') as string[]); } catch { /* lista estragada: começa vazia */ }
  }

  const rollNick = () => { nick = randomNick(`${Date.now()}:${Math.random()}`); };

  onMount(() => {
    if (!nick) rollNick();
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) career = ensureCircuitFrom(ensureSquad(ensureDraw(JSON.parse(saved) as PlayerCareerState)));
      // Recarregou enquanto a temporada fechava: ela fecha quando o mundo terminar o ano.
      if (career?.status === 'ACTIVE' && career.calendar?.length && career.calendar.every((entry) => entry.status === 'PLAYED') && !career.pendingDilemma && !career.pendingHappening && !career.pendingMove) seasonClosing = true;
    } catch { /* save corrompido: começa do zero */ }
  });

  function openSheet(player: Player) {
    detailsPlayer = player;
    document.body.classList.add('modal-open');
  }

  function closeSheet() {
    detailsPlayer = null;
    sheetMate = null;
    sheetIsMe = false;
    document.body.classList.remove('modal-open');
  }

  function openMateSheet(mate: SquadMate) {
    sheetMate = mate;
    sheetIsMe = false;
    detailsPlayer = mate.player;
    document.body.classList.add('modal-open');
  }

  function openMySheet() {
    if (!myPlayer) return;
    sheetIsMe = true;
    sheetMate = null;
    detailsPlayer = myPlayer;
    document.body.classList.add('modal-open');
  }

  function openOpponent(orgId: string) {
    opponentOrgId = orgId;
    document.body.classList.add('modal-open');
  }

  function closeOpponent() {
    opponentOrgId = null;
    if (!detailsPlayer && eventSheet === null) document.body.classList.remove('modal-open');
  }

  /** Conversar: com situação no ar (atrito, mental, sequência), abre a conversa com 3 respostas; sem, é o papo rápido. */
  function chat(mateId: string) {
    if (!career) return;
    const speaker = speakerOf(career, 'mate', mateId);
    const talk = speaker ? startTalk(career, speaker) : null;
    if (talk && opensDialogue(career, talk)) { career = openDialogue(career, talk); return; }
    if (talk) {
      // A fala do momento sem escolha: vai para o aviso rápido.
      const quick = quickTalk(career, talk);
      career = quick.state;
      notify(mateId, `${talk.speaker.name}:`, `“${quick.line}”${quick.delta ? ` Relação ${quick.delta > 0 ? '+' : '−'}${Math.abs(quick.delta)}.` : ''}`, quick.delta > 0 ? 'good' : quick.delta < 0 ? 'bad' : 'neutral');
      return;
    }
    const result = talkTo(career, mateId);
    career = result.state;
    lastTalk = { mateId: result.mateId, line: result.line, delta: result.delta };
    const nick = matesOf(result.state).find((mate) => mate.player.id === result.mateId)?.player.nickname ?? 'Parceiro';
    notify(result.mateId, `${nick}:`, `${result.line}${result.delta ? ` Relação ${result.delta > 0 ? '+' : '−'}${Math.abs(result.delta)}.` : ''}`, result.delta > 0 ? 'good' : result.delta < 0 ? 'bad' : 'neutral');
  }


  function chatReserve() {
    if (!career) return;
    const speaker = speakerOf(career, 'reserve');
    if (!speaker) return;
    promoteOpen = false;
    const talk = startTalk(career, speaker);
    if (talk && opensDialogue(career, talk)) { career = openDialogue(career, talk); return; }
    if (talk) {
      const quick = quickTalk(career, talk);
      career = quick.state;
      notify(`${career.seed}:me`, `${speaker.name} (banco):`, `“${quick.line}”${quick.delta ? ` Relação ${quick.delta > 0 ? '+' : '−'}${Math.abs(quick.delta)}.` : ''}`, quick.delta > 0 ? 'good' : quick.delta < 0 ? 'bad' : 'neutral');
      return;
    }
    const result = talkTo(career, speaker.id);
    career = result.state;
    notify(`${career.seed}:me`, `${speaker.name} (banco):`, `${result.line}${result.delta ? ` Relação ${result.delta > 0 ? '+' : '−'}${Math.abs(result.delta)}.` : ''}`, result.delta > 0 ? 'good' : result.delta < 0 ? 'bad' : 'neutral');
  }

  let talkResult: { who: string; situation: string; moment: TalkMoment; line: string; chips: TalkChip[]; good: boolean; tip?: string } | null = null;

  function answerPendingTalk(key: 'ouvir' | 'propor' | 'firme') {
    if (!career?.pendingTalk) return;
    const talk = career.pendingTalk;
    const answer = answerTalk(career, key);
    career = answer.state;
    let tip: string | undefined;
    // Conversa puxada por você com o coach: depois da resposta ele ainda dá a dica da temporada (conta 1 das 3).
    if (talk.speaker.kind === 'coach' && talk.moment === 'click') {
      const coached = coachTalk(career, myPlayerOf(career));
      career = coached.state;
      coachLine = coached.line;
      tip = coached.line;
    }
    talkResult = { who: talk.speaker.name, situation: SITUATION_LABEL[talk.situation], moment: talk.moment, line: answer.line, chips: answer.chips, good: answer.good, tip };
  }

  let dilemmaResult: { title: string; line: string; chips: AgendaChip[] } | null = null;

  function chooseDilemma(key: 'A' | 'B' | 'C') {
    if (!career?.pendingDilemma) return;
    const dilemma = DILEMMA_BY_ID.get(career.pendingDilemma.id);
    const outcome = resolveDilemma(career, key);
    career = outcome.state;
    dilemmaResult = { title: dilemma?.title ?? '', line: outcome.line, chips: outcome.chips };
  }

  function closeDilemma() {
    dilemmaResult = null;
    if (career?.calendar?.length && career.calendar.every((entry) => entry.status === 'PLAYED')) closeSeason(career);
  }

  let interviewResult: { quote: string; line: string; chips: AgendaChip[] } | null = null;

  function chooseInterview(tone: InterviewTone) {
    if (!career?.pendingInterview) return;
    const outcome = answerInterview(career, tone, $game.language);
    career = outcome.state;
    interviewResult = { quote: outcome.quote, line: outcome.line, chips: outcome.chips };
  }

  function closeInterview() {
    if (career?.pendingInterview) career = skipInterview(career);
    interviewResult = null;
    const queued = queuedStart;
    queuedStart = null;
    if (queued && career?.calendar?.[queued.index]?.status === 'UPCOMING') launchEntry(queued.index, queued.mode);
    else if (career?.status === 'ACTIVE' && career.calendar?.length && career.calendar.every((entry) => entry.status === 'PLAYED')) closeSeason(career);
  }

  function closeTalk() {
    if (career?.pendingTalk) career = dismissTalk(career);
    talkResult = null;
    const queued = queuedStart;
    queuedStart = null;
    if (!career || !queued || career.pendingMove || career.calendar?.[queued.index]?.status !== 'UPCOMING') return;
    if ((career.benchedEvents ?? 0) > 0) simulateEvent(queued.index);
    else launchEntry(queued.index, queued.mode);
  }

  function openEvent(index: number) {
    eventSheet = index;
    sheetStageTab = null;
    document.body.classList.add('modal-open');
  }

  function openPast(past: NonNullable<typeof pastEvent>) {
    pastEvent = past;
    sheetStageTab = null;
  }

  function closeEventSheet() {
    if (pastEvent) { pastEvent = null; return; }
    eventSheet = null;
    if (!detailsPlayer && !opponentOrgId && !confirming && !statsOpen) document.body.classList.remove('modal-open');
  }

  function playFromSheet(index: number) {
    closeEventSheet();
    begin(index, 'live');
  }

  function openStats() {
    statsOpen = true;
    document.body.classList.add('modal-open');
  }

  function closeStats() {
    statsOpen = false;
    if (!detailsPlayer && !opponentOrgId && !confirming) document.body.classList.remove('modal-open');
  }

  /** O que espera o circuito do mundo fechar os campeonatos de antes do mês (a chave sai do ranking do mês anterior). */
  let waitingCircuit: (() => void) | null = null;
  function circuitGate(retry: () => void): boolean {
    if (!career || worldReady(career)) return true;
    waitingCircuit = retry;
    return false;
  }
  $: if (waitingCircuit && career && $circuitProgress.tick >= 0 && worldReady(career)) {
    const retry = waitingCircuit;
    waitingCircuit = null;
    retry();
  }

  /** A próxima é uma qualificatória e o ranking do mês anterior já te convidou: ela se resolve sozinha. */
  function autoInvite(state: PlayerCareerState) {
    // Save antigo: a qualificatória de Major que não começou vira o próprio Major (a vaga agora é só pelo ranking).
    const current = dropMajorQualifiers(state);
    if (current !== state) { career = current; return; }
    const resolved = resolveInvitedQualifier(state);
    if (resolved === state) {
      const chase = chaseMajor(state);
      if (!chase.name) return;
      career = chase.state;
      stageBanner = `Fora do corte do ${chase.major}: o clube marcou mais um campeonato, ${chase.name}, para buscar os pontos.`;
      return;
    }
    const next = state.calendar?.find((entry) => entry.status === 'UPCOMING');
    if (next) stageBanner = `Convidado pelo ranking: vaga direta no ${qualifierTargetName(state, next)}.`;
    career = resolved;
  }
  $: if (career && !live && $circuitProgress.tick >= 0 && worldReady(career)) autoInvite(career);
  $: qualifierCount = career?.calendar?.filter((entry) => entryKind(entry) === 'qualifier').length ?? 0;

  /** Fecha a temporada quando o circuito do mundo terminou o ano: o ranking final entra no acesso do seu time. */
  let seasonClosing = false;
  function closeSeason(state: PlayerCareerState) {
    career = state;
    seasonClosing = !worldReady(state);
    // O Top 20 HLTV do ano é o mesmo ranking de jogadores da tela Mundo, fechado: a posição não pula no prêmio.
    // O diário do mundo anota o ano antes de fechar: depois da virada o cache já pode não ter mais estes campeonatos.
    if (!seasonClosing) career = finishSeason(withWorldYear(state), teamRankOf(state, state.orgId), playerRanking(state), rankOrderAt(state, circuitClock(state)));
  }
  // O palpite do Major é conferido assim que o Major termina no mundo.
  $: if (career && !live && $circuitProgress.tick >= 0) { const settled = settlePicks(career); if (settled !== career) career = settled; }
  $: if (seasonClosing && career && $circuitProgress.tick >= 0 && worldReady(career)) closeSeason(career);

  /** Antes de cada campeonato pode rolar um acontecimento; ele espera a sua escolha e o campeonato segue depois. */
  function begin(index: number, mode: 'pace' | 'live' | 'sim') {
    if (!career) return;
    if (!circuitGate(() => begin(index, mode))) return;
    // No banco: o time joga sem você; o campeonato roda direto (sem call, sem provocação).
    if ((career.benchedEvents ?? 0) > 0) { simulateEvent(index); return; }
    const key = `${career.seasonNumber}:${index}`;
    // A qualificatória é na semana do campeonato: o acontecimento de antes do jogo fica para ele.
    if (career.preRolled !== key && entryKind(career.calendar?.[index] ?? {}) !== 'qualifier') {
      career = rollHappening({ ...career, preRolled: key }, 'pre', { eventIndex: index });
      if (career.pendingHappening) { queuedStart = { index, mode }; return; }
      // Sem acontecimento, pode vir a provocação de um rival da chave.
      career = rollRival(career, index);
      if (career.pendingRival) { queuedStart = { index, mode }; return; }
      // Nem acontecimento nem rival: alguém do time pode puxar conversa antes de viajar.
      const preTalk = momentTalk(career, 'pre', index);
      if (preTalk) { career = { ...career, pendingTalk: preTalk }; queuedStart = { index, mode }; return; }
      // Nada disso: pode ter um repórter na chegada (Major, rival ou ex-time na chave).
      career = rollInterview(career, 'pre', index);
      if (career.pendingInterview) { queuedStart = { index, mode }; return; }
    }
    launchEntry(index, mode);
  }

  function launchEntry(index: number, mode: 'pace' | 'live' | 'sim') {
    if (mode === 'sim') simulateEvent(index);
    else if (mode === 'live') enterEvent(index);
    else startEntry(index);
  }

  function chooseHappening(choiceIndex: number) {
    if (!career?.pendingHappening) return;
    const view = pendingHappeningView(career);
    const trigger = TRIGGER_LABEL[career.pendingHappening.trigger];
    const offer = Boolean(career.pendingHappening.offer);
    const outcome = resolveHappening(career, choiceIndex);
    career = outcome.state;
    happeningResult = { situation: view?.situation ?? '', trigger, line: outcome.line, chips: outcome.chips, success: outcome.success, offer };
  }

  let rivalResult: { title: string; line: string } | null = null;

  $: rivalPast = career?.pendingRival ? rivalriesOf(career).find((item) => item.nick === career?.pendingRival?.nick && item.last) ?? null : null;

  function chooseRival(response: (typeof RIVAL_CHOICES)[number]['key']) {
    if (!career?.pendingRival) return;
    const rival = career.pendingRival;
    const answer = answerRival(career, response);
    career = answer.state;
    rivalResult = { title: `${rival.nick} (${rival.role} da ${rival.orgName})`, line: answer.line };
  }

  function closeRival() {
    rivalResult = null;
    const queued = queuedStart;
    queuedStart = null;
    if (queued) launchEntry(queued.index, queued.mode);
  }

  function closeHappening() {
    happeningResult = null;
    const queued = queuedStart;
    queuedStart = null;
    if (!career) return;
    // A escolha pode ter tirado o campeonato (folga), te posto no banco ou aberto uma proposta.
    if (career.calendar?.length && career.calendar.every((entry) => entry.status === 'PLAYED')) { closeSeason(career); return; }
    if (!queued || career.pendingMove || career.calendar?.[queued.index]?.status !== 'UPCOMING') return;
    if ((career.benchedEvents ?? 0) > 0) simulateEvent(queued.index);
    else launchEntry(queued.index, queued.mode);
  }

  /** Abre a sala de troféus numa aba escolhida: o Títulos do trilho abre em Títulos, o "Ver Top 20" em Prêmios. */
  function openTrophies(tab: RoomTab = 'titulos') {
    roomTab = tab;
    trophiesOpen = true;
    document.body.classList.add('modal-open');
  }

  function closeTrophies() {
    pastEvent = null;
    trophiesOpen = false;
    if (!detailsPlayer && !opponentOrgId && !confirming && !statsOpen && eventSheet === null) document.body.classList.remove('modal-open');
  }

  /** A tela Mundo, na aba pedida; da Central, já na notícia tocada. */
  type WorldTab = 'noticias' | 'numeros' | 'premios' | 'ranking' | 'trocas' | 'campeonatos';
  type WorldBoard = 'times' | 'jogadores' | 'major' | 'palpites';
  let worldTab: WorldTab = 'ranking';
  let worldBoard: WorldBoard = 'times';
  /** Os atalhos da coluna e da aba Mundo: cada parte a um toque, sem passar pela tela inteira. */
  const WORLD_LINKS: Array<{ label: string; tab: WorldTab; board?: WorldBoard }> = [
    { label: 'Corrida do Major', tab: 'ranking', board: 'major' }, { label: 'Top jogadores', tab: 'ranking', board: 'jogadores' },
    { label: 'Campeonatos', tab: 'campeonatos' }, { label: 'Trocas', tab: 'trocas' }, { label: 'Prêmios', tab: 'premios' }, { label: 'Números', tab: 'numeros' }
  ];
  /** Celular: o que cada parte do Mundo tem agora, na própria linha (só com a aba aberta: o ranking de jogadores custa). */
  $: worldNow = career && phone && phoneTab === 'mundo' ? worldFacts(career) : null;
  function worldFacts(state: PlayerCareerState): Record<string, string> {
    const race = majorRace(state);
    const players = playerRankingView(state);
    const mine = race?.mine;
    return {
      'Corrida do Major': !race ? 'Quem entraria hoje' : !mine ? `${race.slots} vagas na sua região` : mine.in ? `Vocês entrariam hoje, em ${mine.rank}º na região` : `Vocês em ${mine.rank}º na região, ${race.slots === 1 ? 'entra 1' : `entram ${race.slots}`}`,
      'Top jogadores': [players.rows[0] ? `${players.rows[0].nick} é o 1º` : '', players.myRank ? `você, ${players.myRank}º` : ''].filter(Boolean).join('; ') || 'Os 20 melhores do momento',
      Campeonatos: 'Quem ganhou e o que vem aí', Trocas: 'Quem mudou de time, estreou ou parou', 'Prêmios': 'Os melhores do mês e do ano', 'Números': 'A sua carreira em estatísticas'
    };
  }
  let worldNews: string | null = null;
  function openWorld(tab: WorldTab = 'ranking', news: string | null = null, board: WorldBoard = 'times') {
    worldTab = tab;
    worldBoard = board;
    worldNews = news;
    menuOpen = false;
    worldOpen = true;
    document.body.classList.add('modal-open');
  }

  function closeWorld() {
    worldOpen = false;
    if (!detailsPlayer && !opponentOrgId && !confirming && !statsOpen && eventSheet === null) document.body.classList.remove('modal-open');
  }

  /** Do ranking do Mundo para a ficha do time (a mesma do adversário). */
  function worldTeam(orgId: string) {
    if (!sceneOrgById.has(orgId)) return;
    worldOpen = false;
    openOpponent(orgId);
  }

  /** Títulos e MVPs de um jogador para os símbolos das cartas (o índice é montado uma vez por estado). */
  const honorsFor = (index: Map<string, PlayerHonors> | null, nick: string | null | undefined): PlayerHonors | null =>
    index && nick ? index.get(nick.toLowerCase()) ?? null : null;

  /** O mata-mata de um evento, fase a fase (quartas, semis, final). */
  const BRACKET_PHASES: Array<{ phase: BracketLine['phase']; label: string }> = [
    { phase: 'quarterfinal', label: 'Quartas' }, { phase: 'semifinal', label: 'Semis' }, { phase: 'final', label: 'Final' }, { phase: 'thirdPlace', label: '3º lugar' }
  ];
  const TROPHY_TIERS: EventTier[] = ['Major', 'S', 'A', 'B', 'C'];
  const ROOM_TABS = [{ key: 'titulos', label: 'Títulos' }, { key: 'premios', label: 'Prêmios e HLTV' }, { key: 'jogadas', label: 'Jogadas' }, { key: 'historia', label: 'Histórico' }] as const;
  type RoomTab = (typeof ROOM_TABS)[number]['key'];
  let roomTab: RoomTab = 'titulos';
  const PLAY_LABEL = (play: PlayHighlight) =>
    play.kind === 'comeback' ? comebackLabel(play.from ?? '') : play.kind === 'ace' ? 'Ace' : play.kind === 'quad' ? '4K' : play.kind === 'clutch' ? `Clutch 1v${play.against ?? 1}` : `${play.kills}K`;

  /** Todas as jogadas guardadas da carreira, das mais raras para as comuns e das mais novas para as velhas. */
  function careerPlays(state: PlayerCareerState) {
    const all: Array<PlayHighlight & { event: string; order: number }> = [];
    let order = 0;
    const take = (result: TournamentResult) => { order += 1; for (const play of result.highlights ?? []) all.push({ ...play, event: result.name, order }); };
    state.history.forEach((log) => log.tournaments.forEach(take));
    (state.calendar ?? []).forEach((entry) => entry.result && take(entry.result));
    const weight = (play: PlayHighlight) => (play.kind === 'ace' ? 100 : play.kind === 'comeback' ? comebackWeight(play.from ?? '0-0') : play.kind === 'clutch' ? 40 + (play.against ?? 1) * 12 : 50);
    return all.sort((a, b) => weight(b) - weight(a) || b.order - a.order).slice(0, 60);
  }

  /** Momentos da carreira: títulos, MVPs e aces, do mais novo para o mais antigo. */
  /** Os vices por tier, só os que têm: "1 Major · 2 Tier A". */
  const runnerUpBreakdown = (byTier: Record<EventTier, number>) =>
    TROPHY_TIERS.filter((tier) => byTier[tier] > 0).map((tier) => `${byTier[tier]} ${tier === 'Major' ? 'Major' : TIER_LABEL[tier]}`).join(' · ');

  /** A final que você jogou, com o adversário e o placar: "2-1 na NAVI". */
  function finalLine(result: TournamentResult): string | null {
    const game = result.opponents?.find((entry) => entry.phase === 'final');
    return game ? `${game.score ? `${game.score} ` : ''}contra ${game.team}` : null;
  }

  function careerMoments(state: PlayerCareerState) {
    const rows: Array<{ key: string; year: number; name: string; tier: EventTier | null; placement: string; mvp: boolean; evp: boolean; aces: number; clutches: number; final: string | null; past: NonNullable<typeof pastEvent> }> = [];
    const push = (result: TournamentResult, key: string, year: number, orgId: string) => {
      const evp = isYourEvp(result, state.nick);
      if (result.skipped || (result.placement !== 'Campeão' && result.placement !== 'Vice' && !result.mvp?.you && !evp && !(result.plays?.aces))) return;
      rows.push({ key, year, name: result.name, tier: result.tier ?? null, placement: result.placement, mvp: Boolean(result.mvp?.you), evp, aces: result.plays?.aces ?? 0, clutches: result.plays?.clutches ?? 0, final: finalLine(result), past: { year, orgId: result.orgId ?? orgId, result } });
    };
    state.history.forEach((log) => log.tournaments.forEach((result, index) => push(result, `${log.seasonNumber}:${index}`, log.year, log.orgId)));
    (state.calendar ?? []).forEach((entry) => entry.result && push(entry.result, `now:${entry.index}`, state.year, state.orgId));
    return rows.reverse();
  }

  function askConfirm(next: NonNullable<typeof confirming>) {
    menuOpen = false;
    confirming = next;
    document.body.classList.add('modal-open');
  }

  function closeConfirm() {
    const back = confirming?.onCancel;
    dropConfirm();
    back?.();
  }

  function dropConfirm() {
    confirming = null;
    if (!detailsPlayer && !opponentOrgId) document.body.classList.remove('modal-open');
  }

  function confirmNow() {
    const action = confirming?.run;
    dropConfirm();
    action?.();
  }

  function askReset() {
    if (!career) return;
    const seasons = career.history.length;
    askConfirm({
      title: career.status === 'RETIRED' ? 'Começar outra carreira?' : `Apagar a carreira de ${career.nick}?`,
      body: career.status === 'RETIRED'
        ? `A ficha de ${career.nick} sai deste navegador. Não dá para recuperar.`
        : `${seasons} temporada${seasons === 1 ? '' : 's'} e ${totalTitles} título${totalTitles === 1 ? '' : 's'} somem deste navegador. Não dá para recuperar.`,
      confirmLabel: career.status === 'RETIRED' ? 'Começar do zero' : 'Apagar carreira',
      danger: career.status !== 'RETIRED',
      run: reset
    });
  }

  /** Pedir para sair (ambição): o agente procura time; o elenco não gosta. Uma vez por temporada. */
  function askTransfer() {
    if (!career || !canRequestTransfer(career)) return;
    askConfirm({
      title: `Pedir para sair do ${orgOf(career.orgId).name}?`,
      body: 'O agente procura times do mesmo nível (e um acima, se você está bem). O elenco não gosta: moral −4, relação −6 com os parceiros, reputação −2. Sem proposta, você fica com o clima pesado. Uma vez por temporada.',
      confirmLabel: 'Pedir para sair',
      danger: true,
      run: () => {
        if (!career) return;
        career = requestTransfer(career, Object.fromEntries(matesOf(career).map((mate) => [mate.player.id, mate.relationship])));
      }
    });
  }

  function askRetire() {
    if (!career) return;
    askConfirm({
      title: `Pendurar o mouse aos ${career.age}?`,
      body: `A carreira de ${career.nick} termina aqui: ${career.history.length} temporada${career.history.length === 1 ? '' : 's'}, overall ${career.overall}. Não dá para voltar.`,
      confirmLabel: 'Pendurar o mouse',
      danger: true,
      run: hangTheMouse
    });
  }

  const SCOUT_STATUS: Record<ScoutHit['status'], string> = { titular: 'Titular', reserva: 'Banco', livre: 'Sem time (FA)', aposentado: 'Aposentado', voce: 'Você', coach: 'Coach' };
  function openScout(query = '') {
    menuOpen = false;
    scoutQuery = query;
    scoutOpen = true;
    document.body.classList.add('modal-open');
  }
  function closeScout() {
    scoutOpen = false;
    document.body.classList.remove('modal-open');
  }
  /** Bandeira fora do pacote do jogo: some sem deixar ícone quebrado. */
  function hideBroken(event: Event) {
    (event.currentTarget as HTMLImageElement).hidden = true;
  }
  function scoutTeam(orgId: string | null) {
    if (!orgId || !sceneOrgById.has(orgId)) return;
    scoutOpen = false;
    openOpponent(orgId);
  }

  function onKey(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (confirming) closeConfirm();
    else if (matchOpen) matchOpen = null;
    else if (studyOpen) studyOpen = false;
    else if (statsOpen) closeStats();
    else if (pastEvent) closeEventSheet();
    else if (trophiesOpen) closeTrophies();
    else if (worldOpen) closeWorld();
    else if (overviewOpen) overviewOpen = false;
    else if (scoutOpen) closeScout();
    else if (promoteOpen) promoteOpen = false;
    else if (evoOpen) evoOpen = false;
    else if (opponentOrgId) closeOpponent();
    else if (eventSheet !== null) closeEventSheet();
    else if (detailsPlayer) closeSheet();
    else if (coachOpen) coachOpen = false;
    else if (routineOpen) routineOpen = null;
    else if (bargain) bargain = null;
    else if (moneyOpen) moneyOpen = false;
    else if (bodyOpen) bodyOpen = false;
    else if (bondOpen) bondOpen = false;
    else if (goalsOpen) goalsOpen = false;
    else if (fileOpen) fileOpen = false;
    else if (menuOpen) menuOpen = false;
  }

  /** O diálogo nasce com o foco dentro (no botão seguro), como todo modal acessível. */
  function focusInside(node: HTMLElement) {
    const target = node.querySelector<HTMLElement>('[data-autofocus]') ?? node.querySelector<HTMLElement>('button');
    target?.focus({ preventScroll: true });
    // Toda janela que não cabe avisa que tem mais embaixo.
    return moreBelow(node);
  }

  function trainFree(skills: TrainedAttribute[]) {
    if (!career) return;
    const result = applyCustomTraining(career, skills);
    career = result.state;
    weekLine = result.line;
    weekChips = result.chips;
  }

  function doTrainMap(map: MapId, tactic?: string) {
    if (!career) return;
    const result = trainMap(career, map, tactic);
    career = result.state;
    weekLine = result.line;
    weekChips = [];
  }

  function chooseWeek(actionId: string) {
    if (!career) return;
    const result = applyAgenda(career, actionId, $game.language);
    career = result.state;
    weekLine = result.line;
    weekChips = result.chips;
  }

  function chooseStance(id: string) {
    if (!career) return;
    const result = applyStance(career, id);
    career = result.state;
    weekLine = result.line;
    weekChips = result.chips;
  }

  function talkCoach() {
    if (!career || !myPlayer) return;
    const result = coachTalk(career, myPlayer);
    career = result.state;
    coachLine = result.line;
  }

  /** Conversa pelo card do coach: a mesma do "Falar com o coach", com a resposta num aviso rápido. */
  function talkCoachCard() {
    if (!career) return;
    const speaker = talksLeft > 0 ? speakerOf(career, 'coach') : null;
    const talk = speaker ? startTalk(career, speaker) : null;
    if (talk && opensDialogue(career, talk)) { career = openDialogue(career, talk); return; }
    if (talk) career = quickTalk(career, talk).state;
    talkCoach();
    if (talk && coachLine) coachLine = `“${talk.line}” ${coachLine}`;
    // Na Central a resposta sai na carta do coach (computador) ou numa folha (celular); no resto, no aviso da sua carta.
    if (phone) coachOpen = Boolean(coachLine);
    else if (career && coachLine && !desk) notify(`${career.seed}:me`, `${coach?.name ?? 'Coach'}:`, coachLine, 'neutral');
  }

  /** O que a fase do bloco faz, em uma frase (indicador do próximo campeonato). */
  const PHASE_TIP: Record<FormPhase, string> = {
    alta: 'Fase alta do time neste bloco de 3 ou 4 campeonatos',
    normal: 'Fase normal do time neste bloco de 3 ou 4 campeonatos',
    baixa: 'Fase baixa do time neste bloco de 3 ou 4 campeonatos'
  };
  const signed = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('pt-BR')}`;
  const phaseTip = (arc: EventArc) => `${PHASE_TIP[arc.phase]}${arc.phasePower ? `: ${signed(arc.phasePower)} de força em cada jogo` : ': sem bônus nem desconto'}. A fase pode continuar no bloco seguinte ou mudar; bloco bom ajuda a subir.`;
  const studyTip = (study: number) => `Depois de uma fase dominante, os rivais estudaram as demos de vocês: ${signed(study)} de força para eles em cada série contra vocês. Some quando vocês param de ganhar. Na semana, Mudar o playbook ou Estudar as demos deles cortam o estudo deste bloco.`;
  const hypeTip = () => `Rating abaixo de ${hypeBar(career!.role).toFixed(2).replace('.', ',')} no ano derruba o dobro e baixa o seu teto. Cada campeonato cansa ${PHENOM.fatigue} a mais, só cabem ${PHENOM.media} blocos de mídia por ano, e os rivais já viram as suas demos: ${signed(PHENOM.study)} para eles.`;
  const chipText = (chip: AgendaChip) => `${chip.value > 0 ? '+' : '−'}${Math.abs(chip.value).toLocaleString('pt-BR')} ${chip.label}`;

  /** A criação já traz o time escolhido: assina na hora, sem a tela de sorteio (ela segue para saves antigos). */
  function start(pick: Parameters<typeof createPlayerCareer>[0] & { orgId: string }) {
    career = chooseStartingOrg(createPlayerCareer(pick), pick.orgId);
    phoneView = 'inicio';
  }
  function sign(orgId: string) { if (career) career = chooseStartingOrg(career, orgId); }
  function choose(orgId: string) { if (career) career = acceptWithDuo(career, orgId); }
  function stay() { if (career) career = stayAtOrg(career); }
  function toLanHouse() { if (career) career = goToLanHouse(career); }
  function takeMove(orgId: string) {
    if (!career) return;
    const moved = acceptWithDuo(career, orgId);
    // Troca no fim do ano (nenhum campeonato pela frente): a temporada fecha na hora.
    if (moved.calendar?.length && moved.calendar.every((entry) => entry.status === 'PLAYED')) closeSeason(moved);
    else career = moved;
  }
  /** A reunião sobre o futuro do clube: ficar, ou sair sem multa. */
  function meetClub(answer: 'fica' | 'sai') { if (career) career = answerMeeting(career, answer); }
  function refuseMove() { if (career) career = declineMove(career); }
  function hangTheMouse() { if (career) career = retire(career); }
  function reset() {
    runToken += 1;
    running = false;
    stopCircuit();
    waitingCircuit = null;
    seasonClosing = false;
    try {
      localStorage.removeItem(STORAGE_KEY);
      if (career) localStorage.removeItem(`${STORAGE_KEY}:situations:${career.seed}`);
    } catch { /* noop */ }
    career = null; live = null; clutch = null; lastCall = null; callOutcome = null; resolving = false; frozenView = null; pendingOutcome = null; liveArc = null;
  }

  function openSeason() { if (career) career = placeFriends(turnSquad(startSeason(career))); }

  function enterEvent(index: number, toFinal = false) {
    if (!career) return;
    if (!circuitGate(() => enterEvent(index, toFinal))) return;
    // O ranking congela até o resultado ser gravado: a chave do save é sempre a mesma.
    career = freezeRanking(career, index);
    const me = career;
    eventError = null;
    stageBanner = null;
    const entry = me.calendar?.[index];
    const saved = me.liveEvent?.eventIndex === index ? me.liveEvent : null;
    let stage: MajorStageKey | null = null;
    let carry: StageCarry = saved?.carry ?? { wins: 0, losses: 0 };
    if (entry?.format === 'major') {
      stage = saved?.stage ?? majorEntryStage(me, index);
      if (!stage) {
        // O ranking da temporada não bateu: o Major fica como "Não classificado" e a temporada segue.
        finalizeEvent(index, notQualified(me, index));
        stageBanner = 'Seu time não entrou no Major: faltaram pontos no ranking para o corte da região.';
        return;
      }
    }
    let field: ReturnType<typeof startSceneEvent>;
    days = saved?.days ?? {};
    heat = saved?.heat ?? startHeat(me);
    dayOn = null;
    tauntNote = null;
    theirTaunts = new Set();
    friendLine = null;
    // O arco do campeonato vale do começo ao fim: quem retoma um save usa o que foi congelado na largada.
    const arc = saved?.arc ?? eventArcOf(me, index);
    try {
      field = startSceneEvent(me, index, saved?.played, stage, arc);
      // "Só as finais" num Major: os stages de suíça rodam sozinhos até o Stage 3.
      if (toFinal && stage) {
        for (;;) {
          const setup = eventSetup(me, index, stage);
          if (!setup.swissOnly) break;
          const done = finishSceneStage(field.campaign, setup, undefined, dayTuner(me, index, stage, undefined, heat));
          heat = heatAfter(me, done, heat);
          const next: MajorStageKey | null = NEXT_STAGE[stage as MajorStageKey];
          if (!advancedFromSwiss(done) || !next) {
            finalizeEvent(index, sceneEventResult(me, index, done, stage, carry));
            return;
          }
          const record = swissRecord(done);
          carry = { wins: carry.wins + record.wins, losses: carry.losses + record.losses };
          stage = next;
          field = startSceneEvent(me, index, undefined, stage, arc);
        }
      }
    } catch (error) {
      console.error('[carreira] não montou a chave', error);
      eventError = 'Não foi possível montar a chave deste campeonato. Tente de novo; se persistir, o save desta temporada precisa de correção.';
      return;
    }
    liveIndex = index;
    liveStage = stage;
    stageCarry = carry;
    liveArc = arc;
    liveSetup = eventSetup(me, index, stage);
    live = toFinal ? advanceToFinal(field.campaign, undefined, dayTuner(me, index, stage, undefined, heat)) : field.campaign;
    clutch = null;
    lastCall = null;
    callOutcome = null;
    resolving = false;
    frozenView = null;
    pendingOutcome = null;
    ending = null;
    lastEventReport = null;
    adoptOldCalls(me.seed);
    if (live.finished) {
      // "Só as finais" e você caiu antes da final: o campeonato fecha direto.
      finalizeEvent(index, sceneEventResult(me, index, live, stage, carry));
      return;
    }
    if (toFinal) persistLive();
    void run();
  }

  /** Quanto o round de agora fica na tela. No último do mapa o feed anda mais devagar e o placar final ainda segura. */
  function roundPause(campaign: NonNullable<typeof live>) {
    const series = liveUserSeriesOf(campaign);
    const mapEnded = Boolean(series && !series.current && series.maps.length);
    return mapEnded ? Math.round(SPEED_DELAYS[speed] * LAST_ROUND_FEED_FACTOR) + MAP_HOLD[speed] : SPEED_DELAYS[speed];
  }

  /** O round que o time joga por você ("Deixar o time decidir") e o aviso de que ele acabou de passar na tela. */
  let followed: { map: number; round: number } | null = null;
  let teamCall = false;
  let feedOver: (() => void) | null = null;
  const FEED_LIMIT = Math.round(CALL_PACE.after * LAST_ROUND_FEED_FACTOR) + 2500 + CALL_BEAT.after * 10;
  const feedPlayed = () => new Promise<void>((done) => {
    const limit = window.setTimeout(() => feedOver?.(), FEED_LIMIT);
    feedOver = () => { window.clearTimeout(limit); feedOver = null; done(); };
  });

  /** O campeonato corre round a round (a tela anima cada um); para no round decisivo ou no fim. */
  async function run(wait = 0, follow = false) {
    if (!live || !career || running) return;
    const token = ++runToken;
    running = true;
    // A call automática acabou de jogar um round: ele aparece inteiro antes do próximo.
    if (wait) await sleep(wait);
    const ctx: SceneClutchContext = { role: career.role, seed: career.seed, usedSituationIds: career.calls?.used ?? [], habits: career.calls?.habits ?? [], language: $game.language, tactics: tacticBookOf(() => career!, (next) => (career = next)), veto: canVetoMaps(career) && callMode !== 'none', profile: callProfileOf(career, liveArc) };
    while (live && !eventDone(live, liveSetup) && token === runToken) {
      if (openMatchDay()) {
        running = false;
        return;
      }
      if (holdForArena()) {
        running = false;
        return;
      }
      const userLive = liveUserSeriesOf(live);
      const playing = Boolean(userLive && userLive.phase !== 'finished');
      const step = stepSceneEvent(live, ctx);
      const watch = follow && !step.clutch && !step.veto ? followed : null;
      follow = false;
      if (watch) { frozenView = watch; resolving = true; teamCall = true; }
      live = step.campaign;
      if (step.veto) {
        vetoNow = sceneVetoOf(live);
        running = false;
        return;
      }
      if (step.clutch) {
        clutch = step.clutch;
        persistLive();
        running = false;
        if (!stopsForYou(callMode, clutch)) {
          const index = clutch.situation.alternatives.findIndex((alternative) => alternative.profile === autoProfile);
          pick((index >= 0 ? index : 0) as 0 | 1 | 2, true);
        }
        return;
      }
      if (watch) {
        // O time decidiu por você: o resto do round passa no mesmo ritmo de uma escolha sua, e só então o campeonato segue.
        await feedPlayed();
        teamCall = false;
        if (frozenView === watch) { frozenView = null; resolving = false; }
        continue;
      }
      // O feed da série do usuário anda no ritmo escolhido; o resto do evento sempre corre.
      await sleep(playing && live ? roundPause(live) : 25);
    }
    // Pausou e voltou no meio da espera: quem manda é a corrida nova.
    if (token !== runToken) return;
    clutch = null;
    persistLive();
    running = false;
    if (live && liveSetup.swissOnly && eventDone(live, liveSetup)) advanceStage();
  }


  // ── O dia do campeonato ──────────────────────────────────────────────────────────────────────────────────────────
  /** Cada série sua deste campeonato: a ocorrência, a ação do dia e as provocações. Vai junto no save. */
  let days: Record<string, DayLog> = {};
  /** O embalo com que o campeonato (ou o stage) começou: tudo de hoje sai dele e das séries já encerradas. */
  let heat: Heat | null = null;
  $: heatNow = pushNow(live ? days : career?.liveEvent?.days);
  $: hotNow = career ? hotTeams(career, heatNow) : null;
  /** Na chave o seu time tem outro id. */
  $: hotBracket = hotNow && live && heatNow?.hot?.includes(MINE) ? new Set([...hotNow, live.userTeamId]) : hotNow;
  /** O dia aberto na tela, antes da série. */
  let dayOn: string | null = null;
  $: if (!live && (dayOn || Object.keys(days).length)) { dayOn = null; days = {}; }
  $: dayLog = dayOn ? days[dayOn] ?? null : null;
  $: dayOpen = Boolean(live && dayOn && dayLog && !ending);
  const MAJOR_STEPS: MajorStageKey[] = ['stage1', 'stage2', 'stage3'];
  $: dayPlayoffs = Boolean(liveUserSeries && !/^stage/.test(liveUserSeries.config.phase));
  /** O Major é um calendário só: cada stage começa cinco dias depois do outro, tendo ou não os anteriores na chave. */
  const firstDayOf = (tournament: { rounds: Array<{ series: Array<{ phase: string }> }> }, stage: MajorStageKey) => 1 + MAJOR_STEPS.indexOf(stage) * 5 - Math.max(0, tournament.rounds.findIndex((round) => round.series.some((series) => series.phase === stage)));
  /** Antes de cada série sua: sorteia o dia (uma vez), põe a força dele no jogo e diz se a tela para. */
  function openMatchDay(): boolean {
    if (!career || !live) return false;
    const waiting = waitingSeries(live);
    if (!waiting) return false;
    const key = dayKey(liveStage, waiting.series.config.id);
    let log = days[key] ? dropLateTrip(career, liveIndex, live, liveStage, days[key]) : openDay(career, liveIndex, live, liveStage, heat ?? undefined);
    if (!log) return false;
    // Campeonato longo pesa: o cansaço dos dias anteriores entra uma vez, quando o dia abre, e fica salvo.
    if (!days[key] && bigEvent(career, liveIndex)) log = { ...log, load: loadOf(days) };
    const stops = dayStops(career, liveIndex, log, waiting.series.config.phase);
    if (!stops && !log.gone) log = { ...log, gone: true };
    // O jogo anterior acabou: quase sempre tem repórter esperando (pressZone.ts).
    if (!days[key]) {
      const talk = rollZone(career, live, `${career.seed}:${career.seasonNumber}:${liveIndex}:${key}`, Object.values(days).flatMap((one) => (one.press ? [one.press] : [])), bigEvent(career, liveIndex), Object.keys(days).length > 0);
      if (talk) log = { ...log, press: talk };
    }
    if (days[key] !== log) { days = { ...days, [key]: log }; persistLive(); }
    if (log.press && !log.pressDone) { pressOn = key; return true; }
    if (stops) { dayOn = key; return true; }
    applyDay(career, live, log);
    return false;
  }
  /** A entrevista aberta: sobre o jogo que acabou, antes de a tela do próximo dia abrir. */
  let pressOn: string | null = null;
  $: if (!live && pressOn) pressOn = null;
  $: zoneNow = live && career && pressOn && days[pressOn]?.press ? zoneView(career, days[pressOn].press!, $game.language) : null;
  function answerZone(tone: ZoneTone | null) {
    const log = pressOn ? days[pressOn] : null;
    if (!pressOn || !log?.press) return;
    days = { ...days, [pressOn]: { ...log, pressDone: true, press: { ...log.press, ...(tone ? { answer: tone } : {}) } } };
    pressOn = null;
    persistLive();
    void run();
  }
  function saveDay(log: DayLog) { if (dayOn) { days = { ...days, [dayOn]: log }; persistLive(); } }
  function pickDayChoice(pick: string) { if (career && dayOn && dayLog) saveDay(pickDay(career, dayOn, dayLog, pick)); }
  function pickNight(kind: SleepKind) { const start = dayNow?.games.find((game) => game.mine)?.start ?? dayNow?.now; if (dayOn && dayLog && start !== undefined) saveDay(pickSleep(dayLog, kind, start)); }
  function pickHeadset(pick: NoisePick) { if (dayLog) saveDay(pickNoise(dayLog, pick)); }
  function pickQueue(pick: SignPick) { if (career && dayLog) saveDay(pickSign(career, dayLog, pick)); }
  function doMedia(tone: MediaTone, pose: MediaPose) { if (career && dayLog) saveDay(pickMedia(career, dayLog, tone, pose)); }
  function doDayAct(kind: DayActKind, target?: DayTarget) {
    if (!career || !dayOn || !dayLog) return;
    const done = actDay(career, liveIndex, dayOn, dayLog, kind, target);
    career = done.state;
    saveDay(done.log);
  }
  function goToMatch() {
    if (!dayOn || !dayLog || running) return;
    saveDay({ ...dayLog, gone: true });
    dayOn = null;
    stageBanner = null;
    void run();
  }
  $: dayView = dayOpen && dayNow && liveUserSeries && career && live ? dayViewOf(career, live, liveUserSeries, dayNow, dayLog!) : null;
  function dayViewOf(state: PlayerCareerState, event: NonNullable<typeof live>, series: LiveSeriesState, now: NonNullable<typeof dayNow>, log: DayLog) {
    const them = series.config.teamA.id === event.userTeamId ? series.config.teamB : series.config.teamA;
    const out = new Set(now.games.filter((game) => game.status === 'done' && !/^stage/.test(game.series.phase)).map((game) => (game.series.winnerId === game.series.teamA.id ? game.series.teamB.id : game.series.teamA.id)));
    const others = now.games.flatMap((game) => [game.series.teamA, game.series.teamB])
      .filter((team) => team.id !== event.userTeamId && team.id !== them.id && !out.has(team.id) && canStudy(state, liveIndex, team.id))
      .map((team) => ({ id: team.id, name: team.name })).sort((a, b) => a.name.localeCompare(b.name));
    const faces = castTeamsOf(state, series, event.userTeamId, $myPhoto);
    const studied = readToday(log);
    const card = myPlayerOf(state);
    return {
      skills: TRAINABLE.map((key) => ({ key, value: Math.round(Number(card[key] ?? 60)) })),
      lineups: { us: faces.us.players, them: faces.them.players },
      them: { id: them.id, name: them.name }, others, finding: studied || log.tip || log.analyst ? studyFinding(state, liveIndex, them.id) : null, foe: tauntWeight(state, them.id),
      mates: matesOf(state).map((mate) => ({ id: mate.player.id, nick: mate.player.nickname ?? '', relationship: mate.relationship, photo: nickPhoto(mate.player.nickname ?? '', false) })),
      shown: series.config.phase === 'quarterfinal' ? Object.values(days).find((day) => day.arena?.media)?.arena?.media?.pose ?? null : null,
      phase: `${series.config.phase === 'stage3' && !liveStage ? 'Suíça' : PHASE_LABEL[series.config.phase] ?? 'Série'} MD${series.config.bestOf}`
    };
  }

  // ── Dentro da arena (arena.ts): PC com problema, pausa técnica e intervalo entre mapas ─────────────────────────────
  let arenaNow: { moment: Moment; key: string; against: string } | null = null;
  let arenaTimer: number | null = null;
  $: if (!live && arenaNow) closeArena();
  /** O que já valeu neste mapa: a resposta entra uma vez só, também depois de recarregar. */
  const arenaDone = new WeakMap<object, Set<string>>();
  function closeArena() {
    if (arenaTimer !== null) window.clearTimeout(arenaTimer);
    arenaTimer = null;
    arenaNow = null;
  }
  function applyArena(table: NonNullable<ReturnType<typeof deskOf>>, moment: Moment, pick: string) {
    const done = arenaDone.get(table.desk) ?? new Set<string>();
    if (done.has(moment.key)) return null;
    arenaDone.set(table.desk, done.add(moment.key));
    return playMoment(table, moment, pick);
  }
  /** Entre um round e outro: a partida para se tiver acontecido alguma coisa na arena. */
  function holdForArena(): boolean {
    const series = live && liveUserSeriesOf(live);
    const table = live && deskOf(live);
    if (!career || !series || !table) return false;
    const key = dayKey(liveStage, series.config.id);
    const found = momentNow(series, table, `${eventSeed}:${series.config.id}`, days[key]?.arena, arenaSpent(Object.values(days)), hasSetup(career));
    if (!found) return false;
    if (found.answered) { applyArena(table, found.moment, found.answered); return false; }
    const against = (series.config.teamA.id === live!.userTeamId ? series.config.teamB : series.config.teamA).id;
    arenaNow = { moment: found.moment, key, against };
    // Quem deixou as escolhas no automático não para: o time resolve do jeito padrão.
    if (callMode === 'none') { answerArena({ pc: 'pausa', pause: 'round', break: 'rever' }[found.moment.kind], true); return false; }
    if (found.moment.kind === 'pc') arenaTimer = window.setTimeout(() => answerArena('-'), PC_SECONDS * 1000);
    return true;
  }
  function answerArena(pick: string, auto = false) {
    const table = live && deskOf(live);
    if (!arenaNow || !table) return;
    const { moment, key, against } = arenaNow;
    closeArena();
    const effect = applyArena(table, moment, pick);
    const log = days[key] ?? { against, gone: true };
    days = { ...days, [key]: withLater({ ...log, arena: { ...log.arena, picks: { ...log.arena?.picks, [moment.key]: pick } } }, { fatigue: effect?.fatigue, bond: effect?.bond }) };
    const lang = $game.language;
    if (effect && moment.kind === 'pc') tauntNote = { id: key, map: moment.map, round: moment.round, who: sayDay(PC_TEXT[moment.problem!].title, lang), tone: effect.reaction === 'good' ? 'good' : 'bad', text: `${sayDay(PC_RESULT[effect.reaction], lang)}${effect.reaction === 'good' ? '' : ` ${sayDay(PC_TEXT[moment.problem!].why, lang)}`}` };
    if (effect && moment.kind === 'pause') tauntNote = { id: key, map: moment.map, round: moment.round, who: L('Pausa técnica', 'Technical pause', 'Pausa técnica'), ...(effect.reaction === 'good' ? { tone: 'good' as const } : {}), text: effect.reaction === 'good' ? L('Era o que o time precisava. Os próximos rounds ficam mais leves.', 'Just what the team needed. The next rounds get easier.', 'Justo lo que el equipo necesitaba. Las próximas rondas son más fáciles.') : L('O jogo volta. Ajudou um pouco.', 'Back to the game. It helped a little.', 'Vuelve el partido. Ayudó un poco.') };
    persistLive();
    if (!auto) void run();
  }

  // ── Provocar na partida (taunts.ts) ──────────────────────────────────────────────────────────────────────────────
  /** Por quantos rounds o botão fica aceso depois da jogada, e o recado fica na linha. */
  const TAUNT_WINDOW = 3;
  let tauntNote: { id: string; map: number; round: number; who: string | null; text: string; tone?: 'good' | 'bad' } | null = null;
  let theirTaunts = new Set<string>();
  $: tauntKey = live && liveUserSeries ? dayKey(liveStage, liveUserSeries.config.id) : null;
  $: tauntSeen = feedDone ? viewerRounds : viewerRounds - 1;
  $: tauntFeat = (() => {
    if (!career || !live || !castTeams || dayOpen || liveUserSeries?.phase !== 'live' || !liveUserSeries.current || !tauntKey) return null;
    const used = days[tauntKey]?.taunts ?? {};
    if (Object.keys(used).filter((key) => key.startsWith(`${viewerActiveMap}:`)).length >= MAX_TAUNTS) return null;
    const details = viewerSeries?.maps[viewerActiveMap]?.details ?? [];
    for (let round = tauntSeen; round > Math.max(0, tauntSeen - TAUNT_WINDOW); round -= 1) {
      const detail = details.find((item) => item?.number === round);
      const feat = detail ? featOf(detail, `${career.seed}:me`) : null;
      if (feat) return used[`${viewerActiveMap}:${round}`] ? null : { ...feat, round };
    }
    return null;
  })();
  const FEAT = { '3k': ['3 kills', '3 kills', '3 kills'], '4k': ['4 kills', '4 kills', '4 kills'], ace: ['Ace', 'Ace', 'Ace'], clutch: ['Clutch', 'Clutch', 'Clutch'] } as const;
  const featName = (kind: keyof typeof FEAT) => sayDay(FEAT[kind], $game.language);
  function tauntThem() {
    if (!career || !live || !tauntFeat || !tauntKey || !castTeams) return;
    const table = deskOf(live);
    const them = castTeams.them;
    const key = `${viewerActiveMap}:${tauntFeat.round}`;
    const done = tauntNow(career, them.id, `${eventSeed}:${tauntKey}:${key}`);
    if (table && done.lift) table.desk.setMood(table.map, done.lift, TAUNT_ROUNDS);
    const log = days[tauntKey] ?? { against: them.id, gone: true };
    days = { ...days, [tauntKey]: { ...log, taunts: { ...log.taunts, [key]: done.result } } };
    if (done.rival) career = heatRivalry(career, done.rival, 5);
    tauntNote = {
      id: tauntKey, map: viewerActiveMap, round: tauntSeen, who: L('Você provocou', 'You talked trash', 'Provocaste'), ...(done.result === 'crowd' ? {} : { tone: done.result === 'hurt' ? 'good' as const : 'bad' as const }),
      text: done.result === 'hurt' ? L(`${done.rival ?? them.name} sentiu. Os próximos rounds ficam mais leves.`, `${done.rival ?? them.name} felt it. The next rounds get easier.`, `${done.rival ?? them.name} lo sintió. Las próximas rondas son más fáciles.`)
        : done.result === 'woke' ? L(`${done.rival ?? them.name} acordou. Os próximos rounds pesam mais.`, `${done.rival ?? them.name} woke up. The next rounds get harder.`, `${done.rival ?? them.name} despertó. Las próximas rondas pesan más.`)
          : L('A torcida veio junto. Moral lá em cima.', 'The crowd is with you. Morale is up.', 'La afición se encendió. Moral arriba.')
    };
    persistLive();
  }
  /** Jogada grande deles: às vezes a provocação vem de lá, uma vez por mapa. */
  function hearTaunt(map: number, round: number) {
    if (!career || !live || !castTeams || !tauntKey || liveUserSeries?.phase !== 'live' || !liveUserSeries.current || theirTaunts.has(`${tauntKey}:${map}`)) return;
    const detail = viewerSeries?.maps[map]?.details?.find((item) => item?.number === round);
    const feat = detail ? featOf(detail) : null;
    if (!feat || feat.side === castTeams.mine) return;
    const done = theirTaunt(career, castTeams.them.id, `${eventSeed}:${tauntKey}:${map}:${round}`);
    if (!done) return;
    theirTaunts = new Set([...theirTaunts, `${tauntKey}:${map}`]);
    const table = deskOf(live);
    if (table && done.lift) table.desk.setMood(table.map, done.lift, TAUNT_ROUNDS);
    tauntNote = {
      id: tauntKey, map, round, who: null, ...(done.result === 'crowd' ? {} : { tone: done.result === 'woke' ? 'good' as const : 'bad' as const }),
      text: `${L(`${castTeams.them.name} provocou vocês depois da jogada de ${feat.name}.`, `${castTeams.them.name} taunted you after ${feat.name}'s play.`, `${castTeams.them.name} los provocó tras la jugada de ${feat.name}.`)} ${done.result === 'hurt' ? L('O time sentiu.', 'Your team felt it.', 'El equipo lo sintió.') : done.result === 'woke' ? L('O time acordou.', 'Your team woke up.', 'El equipo despertó.') : L('Ninguém ligou.', 'Nobody cared.', 'A nadie le importó.')}`
    };
  }
  $: tauntLine = tauntNote && tauntNote.id === tauntKey && tauntNote.map === viewerActiveMap && viewerRounds - tauntNote.round <= TAUNT_WINDOW ? { who: tauntNote.who, text: tauntNote.text, tone: tauntNote.tone } : null;

  // ── Amigos, dupla e estudo na semana ─────────────────────────────────────────────────────────────────────────────
  let friendLine: string | null = null;
  function playWithFriend(nick: string) { if (career) { const done = playTogether(career, nick); career = done.state; friendLine = done.line; } }
  function toggleDuo(nick: string) { if (career) { career = chooseDuo(career, nick); friendLine = null; } }
  const DUO_NO: Record<NonNullable<OfferDuo['why']>, (nick: string) => string> = {
    vaga: (nick) => `Sem vaga para ${nick} lá`, nivel: (nick) => `Eles querem mais nível que o de ${nick}`, recusou: (nick) => `${nick} preferiu não ir`, identidade: (nick) => `O elenco não fecha com ${nick}`
  };
  function duoRow(state: PlayerCareerState, offer: { orgId: string; duo?: OfferDuo }): OfferCard['duo'] {
    if (offer.duo) return offer.duo.ok ? { text: `${offer.duo.nick} vai junto`, good: true } : { text: DUO_NO[offer.duo.why ?? 'recusou'](offer.duo.nick) };
    return canAskDuo(state, offer.orgId) ? { text: `Pedir para ${duoOf(state)!.nick} ir junto`, brief: `Levar ${duoOf(state)!.nick}`, ask: () => { if (career) career = askDuo(career, offer.orgId); } } : undefined;
  }
  const friendFact = (state: PlayerCareerState, orgId: string) => {
    const nicks = friendsAt(state, orgId);
    const fit = teamFitOf(state, orgId);
    return [
      ...(nicks.length ? [{ label: nicks.length > 1 ? 'Amigos lá' : 'Amigo lá', value: nicks.join(', ') }] : []),
      ...(fit ? [{ label: 'Encaixe', value: `${FIT_LABEL[fit.level]}: ${fit.why}` }] : [])
    ];
  };
  let studyOpen = false;
  $: studyField = career && currentEntry && !live ? nextField.filter((team) => canStudy(career!, currentEntry!.index, team.orgId)) : [];
  $: skids = studyOpen && career ? Object.fromEntries(studyField.map((team) => [team.orgId, lossStreak(career!, team.name)])) : {} as Record<string, number>;
  /** Quem lê o jogo no seu time e a chance de o estudo pegar, na janela de estudar (teamRead.ts). */
  $: myRead = studyOpen && career && tidesActive(career.seed, career.seasonNumber) ? myReadOf(career) : null;
  $: rivalReads = (myRead && career && currentEntry ? Object.fromEntries(studyField.map((team) => [team.orgId, {
    read: teamReadOf(career!.seed, career!.seasonNumber, canonicalOrgId(team.orgId), currentEntry!.month ?? 1), odds: studyOdds(career!, currentEntry!.index, team.orgId)
  }])) : {}) as Record<string, { read: TeamRead; odds: { full: number; changed: number } }>;
  const chanceOf = (odds: { full: number; changed: number }) => Math.round(odds.full * (1 - odds.changed) * 100);
  const readText = (read: TeamRead) => [read.igl ? `IGL ${read.igl} ${read.iglValue}` : 'sem IGL de ofício', read.coach ? `coach ${read.coach} ${read.coachValue}` : 'sem coach', ...(read.you !== undefined && read.igl !== career?.nick ? [`você ${read.you}`] : [])].join(', ');
  $: studiedNow = career && currentEntry ? studiesOf(career, currentEntry.index).map((study) => study.name) : [];
  $: studyReady = Boolean(career && studyField.length && canStudyWeek(career));
  function studyOne(team: { orgId: string; name: string }) {
    if (!career || !currentEntry) return;
    const done = studyWeek(career, currentEntry.index, team);
    career = done.state;
    weekLine = done.line;
    weekChips = [];
    studyOpen = false;
  }

  /** O veto do IGL: o ban ou o pick entra, e o campeonato segue até a próxima vez dele. */
  let vetoNow: SceneVeto | null = null;
  function pickVeto(mapId: MapId) {
    if (!live || !vetoNow || running) return;
    live = playSceneVeto(live, vetoNow, mapId);
    vetoNow = sceneVetoOf(live);
    if (!vetoNow) void run(900);
  }
  $: if (!live && vetoNow) vetoNow = null;
  /** Quantas jogadas o time sabe em cada mapa, para o quadro do veto. */
  const VETO_NOTE = { 'pt-BR': (n: number) => (n === 1 ? '1 jogada treinada' : `${n} jogadas treinadas`), en: (n: number) => (n === 1 ? '1 practiced play' : `${n} practiced plays`), es: (n: number) => (n === 1 ? '1 jugada entrenada' : `${n} jugadas entrenadas`) };
  function vetoNotesOf(state: PlayerCareerState, maps: MapId[], lang: Language): Partial<Record<MapId, string>> {
    const book = playbookOf(state);
    return Object.fromEntries(maps.map((map) => [map, VETO_NOTE[lang](tacticsOf(map).filter((tactic) => levelOfPoints(book.tactics[tactic.id]?.p ?? 0) !== 'nova').length)]));
  }

  /** Stage 1/2 do Major acabou: 3 vitórias leva ao próximo stage; 3 derrotas encerra o Major. */
  function advanceStage() {
    if (!career || !live || !liveStage) return;
    const next = NEXT_STAGE[liveStage];
    if (!advancedFromSwiss(live) || !next) return; // eliminado: o "Fechar campeonato" aparece
    const record = swissRecord(live);
    stageCarry = { wins: stageCarry.wins + record.wins, losses: stageCarry.losses + record.losses };
    stageBanner = `Classificado ${record.wins}-${record.losses} no ${STAGE_NAME[liveStage]}. Agora é o ${STAGE_NAME[next]}.`;
    heat = heatAfter(career, live, heat ?? startHeat(career));
    liveStage = next;
    liveSetup = eventSetup(career, liveIndex, next);
    live = startSceneEvent(career, liveIndex, undefined, next, liveArc ?? undefined).campaign;
    clutch = null;
    lastCall = null;
    persistLive();
    // O stage novo abre na tela do dia do primeiro jogo.
    void run();
  }

  /** Sua call: arma o edge, o RNG joga o round — o kill feed do round decisivo rola em ritmo legível
   *  (mesmo em ULTRA) e SÓ ENTÃO a história do resultado chega. */
  function pick(choice: 0 | 1 | 2, auto = false) {
    if (!live || !career || !clutch) return;
    if (!auto) {
      frozenView = { map: clutch.mapIndex, round: clutch.roundNumber };
    }
    const { us, them } = clutch.facts.score;
    const target = mapTarget(us, them);
    const matchPoint = target - us === 1 || target - them === 1;
    const overtime = Math.min(us, them) >= 12;
    const outcome = playClutchRound(live, clutch, { choice });
    live = outcome.campaign;
    career = { ...career, decisions: logDecision(career.decisions, outcome.profile, outcome.quality, outcome.won, { key: `${career.seasonNumber}:${liveIndex}`, matchPoint }) };
    // Alguém do time comenta o round que decide alguma coisa, com uma fala que cabe no que aconteceu.
    const deciding = matchPoint || overtime || clutch.facts.decisive;
    const said = deciding ? decisiveLine(career, outcome.won, {
      overtime, matchPoint, side: clutch.facts.side, onTime: outcome.detail?.ending === 'time',
      mapOver: (outcome.won ? target - us : target - them) === 1,
      planted: Boolean(outcome.detail?.bomb?.plantedById) || outcome.detail?.ending === 'bomb' || outcome.detail?.ending === 'defuse'
    }, `${liveIndex}:${clutch.mapIndex}:${clutch.roundNumber}`) : null;
    if (said) career = markLineUsed(career, said.key);
    const alternative = clutch.situation.alternatives[choice].text;
    const told = { text: alternative, won: outcome.won, quality: outcome.quality, verdict: outcome.verdict, coach: outcome.coach && coachView ? coachOutcome(coachView.name, outcome.coach, choice, $game.language) : null, happened: outcome.happened, quote: said ? { who: said.who, text: say(said.text, $game.language) } : undefined };
    const after = afterTacticChoice(career, clutch.situation.id, choice, outcome.won);
    career = after.state;
    if (after.line) told.happened = [...told.happened, say(after.line, $game.language)];
    career = { ...career, calls: rememberCall(career.calls, { situationId: clutch.situation.id, habit: habitOf(clutch.rivalId, clutch.mapId, clutch.situation.id, choice), ...(auto ? {} : { style: clutch.situation.alternatives[choice].profile }) }) };
    const story = storyOf({
      key: `${career.seasonNumber}:${liveIndex}`, situationId: clutch.situation.id, choice, facts: clutch.facts, won: outcome.won, quality: outcome.quality, deciding,
      mapId: clutch.mapId, round: clutch.roundNumber, team: orgOf(clutch.rivalId, career).name
    });
    if (story) career = { ...career, calls: { ...career.calls, story: betterStory(career.calls?.story, story) } };
    const at = { map: clutch.mapIndex, round: clutch.roundNumber };
    clutch = null;
    persistLive();
    if (auto) {
      // Call no seu estilo: o resultado vira o chip da última call e o campeonato segue sem parar.
      lastCall = { ...told, at, auto: true };
      void run(roundPause(live));
      return;
    }
    resolving = true;
    pendingOutcome = { ...told, at };
    // O viewer avisa quando o kill feed do round terminou (onRoundResolved); isto é só a rede de segurança.
    resolveFallback = window.setTimeout(showOutcome, FEED_LIMIT);
  }

  /** O kill feed do round da sua call acabou de tocar: segura um instante no último kill e mostra o resultado. */
  function onViewerRoundResolved(map: number, round: number) {
    if (liveUserSeries) shownRound = { id: liveUserSeries.config.id, map, round };
    hearTaunt(map, round);
    if (!resolving || !frozenView || map !== frozenView.map || round < frozenView.round) return;
    if (feedOver) { window.setTimeout(() => feedOver?.(), 1100); return; }
    if (resolveFallback !== null) window.clearTimeout(resolveFallback);
    resolveFallback = window.setTimeout(showOutcome, 1100);
  }

  function showOutcome() {
    if (resolveFallback !== null) window.clearTimeout(resolveFallback);
    resolveFallback = null;
    if (!resolving || !pendingOutcome) return;
    resolving = false;
    lastCall = pendingOutcome;
    callOutcome = pendingOutcome;
    pendingOutcome = null;
  }

  function continueAfterCall() {
    callOutcome = null;
    frozenView = null;
    void run();
  }

  function setSpeed(value: string) {
    speed = value as keyof typeof SPEED_DELAYS;
  }

  function pauseRun() {
    runToken += 1;
    running = false;
  }

  /** Em ULTRA a página voa: o painel de decisão vem até você. Só quando ele não está inteiro à vista, e nunca na
   *  partida em uma tela, onde ele já nasce no lugar dele. */
  function scrollToPanel(node: HTMLElement) {
    if (liveFixed) return;
    const box = node.getBoundingClientRect();
    if (box.top >= 0 && box.bottom <= window.innerHeight) return;
    // Celular: o painel encosta embaixo da tela, e o placar do mapa e a faixa de rounds ficam à vista em cima dele.
    const phone = window.matchMedia('(max-width: 680px)').matches && node.offsetHeight < window.innerHeight - 80;
    node.scrollIntoView({ behavior: 'smooth', block: phone ? 'end' : 'center' });
  }

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  function liveUserSeriesOf(campaign: NonNullable<typeof live>) {
    return campaign.engine.rounds.at(-1)?.series.find((series) => series.config.teamA.id === campaign.userTeamId || series.config.teamB.id === campaign.userTeamId) ?? null;
  }

  /** A última série do seu time neste campeonato, mesmo que a rodada de agora não tenha você. */
  function lastUserSeriesOf(campaign: NonNullable<typeof live>) {
    return campaign.engine.rounds.flatMap((round) => round.series).filter((series) => series.config.teamA.id === campaign.userTeamId || series.config.teamB.id === campaign.userTeamId).at(-1) ?? null;
  }

  function persistLive() {
    if (!career || !live) return;
    const ranking = career.liveEvent?.eventIndex === liveIndex ? career.liveEvent.ranking : undefined;
    const vrs = career.liveEvent?.eventIndex === liveIndex && career.liveEvent.vrs;
    career = { ...career, liveEvent: { eventIndex: liveIndex, played: serializeSceneEvent(live), stage: liveStage, carry: stageCarry, ...(ranking ? { ranking } : {}), ...(vrs ? { vrs } : {}), ...(liveArc ? { arc: liveArc } : {}), ...(Object.keys(days).length ? { days } : {}), ...(heat ? { heat } : {}) } };
  }

  /** Fecha o campeonato (jogado ou simulado): relatório, resultado no calendário, elenco e fim de temporada. */
  function finalizeEvent(index: number, outcome: SceneEventOutcome) {
    if (!career) return;
    const { result } = outcome;
    lastEventReport = {
      index,
      result,
      name: result.name,
      placement: result.placement,
      rating: result.rating,
      wins: result.seriesWins,
      losses: result.seriesLosses,
      stats: outcome.stats,
      players: outcome.players
    };
    // Caixa, moral, fãs, rival, meta e vida: a mesma conta que a tela do fim mostrou (eventClose.ts).
    const entry = career.calendar?.[index];
    const { state: recorded, rivalLine, goalLine, notes, qualifier } = settleEvent(career, index, result);
    if (entry && qualifier) stageBanner = result.placement === 'Classificado' ? `Classificado: o ${qualifierTargetName(career, entry)} entrou no seu calendário.` : `Ficou na qualificatória do ${qualifierTargetName(career, entry)}.`;
    if (notes.length) notify(`${recorded.seed}:me`, 'Fora do servidor:', notes.join(' '), 'neutral');
    lastEventReport = { ...lastEventReport, rivalLine, goalLine };
    live = null;
    ending = null;
    liveArc = null;
    clutch = null;
    callOutcome = null;
    resolving = false;
    frozenView = null;
    pendingOutcome = null;
    weekLine = null;
    weekChips = [];
    coachLine = null;
    lastTalk = null;
    if (recorded.calendar?.every((entry) => entry.status === 'PLAYED')) {
      // Último do ano: o repórter fala com você antes de a temporada fechar.
      career = rollInterview(recorded, 'post', index, result);
      if (!career.pendingInterview) closeSeason(career);
    } else {
      // Entre campeonatos o time pode cortar (fase ruim + clima pesado) ou um time de cima pode chamar.
      const mates = matesOf(recorded);
      const relationshipAverage = mates.length ? mates.reduce((sum, mate) => sum + mate.relationship, 0) / mates.length : 55;
      const before = activeWarning(recorded)?.status;
      career = midSeasonCheck(recorded, relationshipAverage);
      const now = activeWarning(career);
      const club = orgOf(career.orgId).name;
      if (now?.status === 'aviso' && before !== 'aviso') notify(`${career.seed}:me`, `${club}:`, `média ${now.average.toFixed(2)} não segura a vaga. Você tem ${WARNING_EVENTS} campeonatos para fazer ${now.target.toFixed(2)}.`, 'bad');
      else if (now?.status === 'salvo' && before === 'aviso') notify(`${career.seed}:me`, `${club}:`, 'você reagiu no prazo e a vaga é sua. Moral +5.', 'good');
      // Depois do campeonato (ou na semana) pode rolar um acontecimento: chance pelo momento da carreira.
      career = rollHappening(career, 'post', { eventIndex: index, result });
      if (!career.pendingHappening) career = rollHappening(career, 'between', { eventIndex: index + 1 });
      // Sem acontecimento: alguém do time pode puxar conversa (com match point perdido e Mental baixo, o coach).
      if (pressFirst(result)) career = rollInterview(career, 'post', index, result);
      if (!career.pendingHappening && !career.pendingInterview && !result.benched) {
        const key = `${career.seasonNumber}:${index}`;
        const lostMatchPoint = result.placement !== 'Campeão' && (career.decisions?.recent ?? []).some((call) => call.key === key && !call.won && call.matchPoint);
        const postTalk = momentTalk(career, 'post', index, lostMatchPoint, $game.language);
        if (postTalk) career = withTalk(career, postTalk);
      }
      // Nada esperando resposta: pode vir um dilema da semana (conflito real, no máximo 3 por temporada).
      if (!result.benched && !career.pendingInterview) career = rollDilemma(career, index + 1);
      // Por último, a entrevista: só com a mesa vazia.
      if (!pressFirst(result)) career = rollInterview(career, 'post', index, result);
    }
    // O resultado e o próximo passo ficam no topo da Central: volta para lá em vez de cair no meio da página.
    void tick().then(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }

  function closeEvent() {
    if (!career || !live || !liveOver) return;
    // A tela do fim já fez a conta: fecha com ela, para o que você leu ser o que entra na carreira.
    if (ending?.outcome) { finalizeEvent(liveIndex, ending.outcome); return; }
    // Você saiu (ou o campeonato acabou): o resto roda sem tela para fechar campeão, MVP e chave.
    const done = live.finished ? live : finishSceneEvent(live);
    finalizeEvent(liveIndex, sceneEventResult(career, liveIndex, done, liveStage, stageCarry));
  }

  /** Simula o campeonato inteiro sem tela (ou o resto, se havia um save no meio dele). */
  function simulateEvent(index: number) {
    if (!career) return;
    if (!circuitGate(() => simulateEvent(index))) return;
    career = freezeRanking(career, index);
    const me = career;
    eventError = null;
    try {
      const saved = me.liveEvent?.eventIndex === index ? me.liveEvent : null;
      finalizeEvent(index, simulateSceneEvent(me, index, saved?.played, saved?.stage ?? null, saved?.carry, undefined, saved?.arc ?? eventArcOf(me, index)));
    } catch (error) {
      console.error('[carreira] não simulou o campeonato', error);
      eventError = 'Não deu para simular este campeonato. Tente de novo.';
    }
  }

  /** Um toque errado não pode custar o campeonato: pausa e pergunta antes. */
  function askSimulateRest() {
    if (!live) return;
    const wasRunning = running;
    pauseRun();
    askConfirm({
      title: L('Simular o resto?', 'Simulate the rest?', '¿Simular el resto?'),
      body: L('Os próximos rounds e jogos deste campeonato rolam sozinhos, sem você escolher nada. Não dá para voltar.', 'The remaining rounds and matches of this event play out on their own, with no choices for you. There is no going back.', 'Las próximas rondas y partidas de este torneo se juegan solas, sin que elijas nada. No hay vuelta atrás.'),
      confirmLabel: L('Simular o resto', 'Simulate the rest', 'Simular el resto'), cancelLabel: L('Voltar pro jogo', 'Back to the match', 'Volver a la partida'), danger: false, run: simulateRest,
      onCancel: () => { if (wasRunning) void run(); }
    });
  }

  /** Durante o jogo: o resto do campeonato roda sozinho, sem parar nas calls. */
  function simulateRest() {
    if (!career || !live) return;
    runToken += 1;
    running = false;
    if (resolveFallback !== null) window.clearTimeout(resolveFallback);
    persistLive();
    // O resto do campeonato (no Major, os stages que faltam e os playoffs) roda sozinho.
    finalizeEvent(liveIndex, sceneEventResult(career, liveIndex, finishSceneEvent(live, undefined, undefined, dayTuner(career, liveIndex, liveStage, days, heat ?? undefined)), liveStage, stageCarry));
  }

  /** Passar a vez: o round segue como já ia seguir. */
  function skipClutch() {
    if (!live || !clutch) return;
    if (career) career = { ...career, calls: rememberCall(career.calls, { situationId: clutch.situation.id }) };
    skipSceneClutch(live);
    followed = { map: clutch.mapIndex, round: clutch.roundNumber };
    clutch = null;
    void run(0, true);
  }

  /** O IGL pede timeout: vale antes do próximo round, sem parar o que está rolando. */
  function askTimeout() {
    if (live && callSceneTimeout(live)) live = live;
  }

  /** O ritmo escolhido para este campeonato: ao vivo, simulado ou simulado até a final. */
  function paceOf(index: number): 'live' | 'sim' | 'final' {
    if (playMode === 'every2') return index % 2 === 0 ? 'live' : 'sim';
    if (playMode === 'finals') return 'final';
    return 'live';
  }

  function startEntry(index: number) {
    const pace = paceOf(index);
    if (pace === 'sim') simulateEvent(index);
    else enterEvent(index, pace === 'final');
  }

  function setPlayMode(value: string) {
    if (career) career = { ...career, playMode: value as PlayMode };
  }

  onDestroy(() => { runToken += 1; if (arenaTimer !== null) window.clearTimeout(arenaTimer); stopCircuit(); if (resolveFallback !== null) window.clearTimeout(resolveFallback); });

  /** O placar do round decisivo: o que um caster diria antes da call. */
  function boardOf(series: LiveSeriesState, userTeamId: string) {
    const state = series.current?.state;
    if (!state) return null;
    const userIsA = series.config.teamA.id === userTeamId;
    const sideA = getCurrentSideA(state);
    const mySide = sideA ? (userIsA ? sideA : sideA === 'ct' ? 't' : 'ct') : null;
    const myScore = userIsA ? state.scoreA : state.scoreB;
    const theirScore = userIsA ? state.scoreB : state.scoreA;
    const overtime = state.rounds.length >= 24;
    const sideB = (sideA ? (sideA === 'ct' ? 't' : 'ct') : null) as 'ct' | 't' | null;
    // Na ordem do SeriesViewer (time A à esquerda), pra tudo ficar alinhado com o placar dele.
    return {
      /** Round que decide alguma coisa agora: prorrogação ou alguém a um round do mapa. */
      pressing: overtime || myScore === 12 || theirScore === 12,
      left: { side: sideA, money: state.teams.a.money },
      right: { side: sideB, money: state.teams.b.money },
      mySide,
      mapName: state.mapId ? MAP_NAMES[state.mapId] : `Mapa ${state.mapNumber}`,
      stakes: overtime
        ? L('prorrogação, cada round pesa o dobro', 'overtime, every round counts double', 'overtime, cada ronda pesa el doble')
        : myScore === 12 && theirScore === 12
          ? L('quem ganhar leva o mapa', 'the winner takes the map', 'quien gane se lleva el mapa')
          : myScore === 12
            ? L('ganhar fecha o mapa', 'a win closes the map', 'ganar cierra el mapa')
            : theirScore === 12
              ? L('perder entrega o mapa', 'a loss gives the map away', 'perder entrega el mapa')
              : L('round que vira o mapa', 'a round that can turn the map', 'ronda que da vuelta el mapa')
    };
  }

  const NADE_NAME = { S: 'smoke', F: 'flash', M: 'molotov' } as const;
  /** As granadas na sua mão: "smoke, 2 flash". */
  const nadeLine = (nades: Array<keyof typeof NADE_NAME>) => [...new Set(nades)].map((nade) => { const count = nades.filter((entry) => entry === nade).length; return `${count > 1 ? `${count} ` : ''}${NADE_NAME[nade]}`; }).join(', ');
  const money = (value: number) => `US$ ${value.toLocaleString('pt-BR')}`;
  const sideLabel = (side: 'ct' | 't' | null) => (side === 'ct' ? 'CT' : side === 't' ? 'TR' : '');

  /** Clubes da carreira em ordem, temporadas consecutivas na mesma org viram uma parada só. */
  function trajectoryOf(state: PlayerCareerState) {
    const stops: Array<{ orgName: string; level: number; from: number; to: number; titles: number }> = [];
    for (const log of state.history) {
      const last = stops.at(-1);
      if (last && last.orgName === log.orgName) { last.to = log.year; last.titles += log.titles; }
      else stops.push({ orgName: log.orgName, level: log.orgLevel, from: log.year, to: log.year, titles: log.titles });
    }
    return stops;
  }

  /** Curva de overall: o início e o fim de cada temporada, em coordenadas de um SVG 340×80. */
  function curveOf(state: PlayerCareerState) {
    if (!state.history.length) return null;
    // O 1º ponto é o overall de antes do treino da 1ª temporada (o overallBefore já traz o treino).
    const values = [seasonSwing(state.history[0]).start, ...state.history.map((log) => log.overallAfter)];
    const min = Math.min(...values) - 2;
    const max = Math.max(...values) + 2;
    const points = values.map((value, index) => ({
      x: values.length === 1 ? 170 : (index / (values.length - 1)) * 340,
      y: 74 - ((value - min) / Math.max(1, max - min)) * 68,
      value
    }));
    const peak = points.reduce((best, point) => (point.value > best.value ? point : best), points[0]);
    return { line: points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' '), peak, values };
  }

  /** Tela larga: o calendário da temporada cabe inteiro na coluna da direita. */
  let wide = false;
  /** Computador, entre um campeonato e outro: a Central inteira numa tela, sem rolar. Menos altura vira aba: primeiro a
   *  coluna do meio (Treino | Time) e a da direita (Rivais | Ranking | Mundo). Abaixo disso vale a página de sempre. */
  let viewWidth = 0;
  let viewHeight = 0;
  $: desk = Boolean(viewWidth >= 1240 && viewHeight >= 580 && career?.status === 'ACTIVE' && !live && !career.pendingDraw?.length);
  /** Computador, com o campeonato rodando: a partida inteira na mesma janela, sem rolar e sem nada mudar de lugar. */
  $: liveDesk = Boolean(viewWidth >= 1240 && viewHeight >= 580 && career?.status === 'ACTIVE' && career.calendar && live && !career.pendingOffers && !career.pendingDraw?.length);
  /** Celular em pé, com o campeonato rodando: a mesma ideia, com os controles embaixo, no alcance do dedo. */
  $: livePhone = Boolean(viewWidth > 0 && viewWidth < 680 && viewHeight >= 500 && career?.status === 'ACTIVE' && career.calendar && live && !career.pendingOffers && !career.pendingDraw?.length);
  /** Partida de tamanho fixo, nos dois. */
  $: liveFixed = liveDesk || livePhone;
  /** Nas duas a barra do site e a do jogador são uma só. */
  $: oneScreen = desk || liveDesk;
  /** A virada do ano: propostas na mesa ou temporada por abrir. Mesma moldura, com o ano que fechou na linha de cima. */
  $: deciding = Boolean(career?.pendingOffers);
  let deskTurn: 'mercado' | 'ano' = 'mercado';
  $: deskTabs = viewHeight < (viewWidth < 1860 ? 1000 : 900);
  /** Sem altura para as duas fileiras de cartas da semana: uma de cada vez. */
  $: weekShared = desk && viewHeight < (deskTabs ? 700 : 1110);
  let deskMid: 'treino' | 'time' = 'treino';
  let deskSide: 'rivais' | 'ranking' | 'mundo' | null = null;
  /** Sem rival ainda, a coluna abre no ranking. */
  $: sideView = deskSide ?? (rivalList.length ? 'rivais' : 'ranking');
  $: midView = currentEntry ? deskMid : 'time';
  /** Celular, entre campeonatos: a Central em cinco abas, com o botão de jogar e elas presos embaixo (HubDock). */
  $: phone = Boolean(viewWidth > 0 && viewWidth <= 760 && career?.status === 'ACTIVE' && !live && !career.pendingDraw?.length);
  /** No celular a barra de cima é a mesma na Central e na partida. */
  $: phoneBar = phone || livePhone;
  let phoneView: PhoneView = 'inicio';
  /** Sem temporada aberta não há treino nem calendário: volta para o Início. */
  $: phoneTab = (phoneView === 'treino' && !currentEntry) || (phoneView === 'ano' && !career?.calendar) ? 'inicio' : phoneView;
  $: if (live || deciding) phoneView = 'inicio';
  function showPhone(view: PhoneView) {
    phoneView = view;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Ajuda: dicas ligadas até você desligar, e o tutorial uma vez, na primeira semana da primeira carreira.
  let help: HelpPrefs = { tips: true, tutorialSeen: true };
  onMount(() => { help = readHelp(); });
  function toggleTips() {
    help = { ...help, tips: !help.tips };
    saveHelp(help);
  }
  let tourOpen = false;
  let tourTimer: number | null = null;
  function openTour() {
    menuOpen = false;
    phoneView = 'inicio';
    tourOpen = true;
  }
  function closeTour() {
    tourOpen = false;
    phoneView = 'inicio';
    help = { ...help, tutorialSeen: true };
    saveHelp(help);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  $: hubOpen = Boolean(career?.status === 'ACTIVE' && !live && !career.pendingOffers && !career.pendingDraw?.length);
  $: tourDue = Boolean(hubOpen && !help.tutorialSeen && !tourOpen && career?.seasonNumber === 1 && currentEntry && !career.calendar?.some((entry) => entry.result));
  // Espera a primeira janela (acontecimento, conversa) fechar: duas coisas ao mesmo tempo ninguém lê.
  $: if (tourDue && tourTimer === null) {
    tourTimer = window.setInterval(() => {
      if (tourDue && document.querySelector('.modal-backdrop')) return;
      if (tourTimer !== null) window.clearInterval(tourTimer);
      tourTimer = null;
      if (tourDue) openTour();
    }, 500);
  }
  onDestroy(() => { if (tourTimer !== null) window.clearInterval(tourTimer); });
  onMount(() => {
    const query = window.matchMedia('(min-width: 1240px)');
    const read = () => (wide = query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  });

  $: currentEntry = career?.calendar?.find((entry) => entry.status === 'UPCOMING') ?? null;
  /** Fase do time e estudo dos rivais para o próximo campeonato (o do save, se ele já começou). */
  $: arcNow = career && currentEntry
    ? (career.liveEvent?.eventIndex === currentEntry.index && career.liveEvent.arc ? career.liveEvent.arc : eventArcOf(career, currentEntry.index))
    : null;
  /** O adversário da série ao vivo (clicável no viewer). */
  $: liveOpponent = liveUserSeries && live
    ? (liveUserSeries.config.teamA.id === live.userTeamId ? liveUserSeries.config.teamB : liveUserSeries.config.teamA)
    : null;
  $: opponentOrg = opponentOrgId ? sceneOrgById.get(opponentOrgId) ?? null : null;
  $: oppMaps = career && opponentOrg ? (viewingOwn ? myMaps : mapProfile(opponentOrg.id, career.year, pool.maps, {}, pool.fresh)) : [];
  $: viewingOwn = Boolean(career && opponentOrgId === career.orgId);
  // O seu time: você e os 4 parceiros (com sinergia); adversário: o elenco da temporada no mundo da carreira.
  $: opponentRoster = career && opponentOrg
    ? viewingOwn ? userEnginePlayers(career) : sceneOrgEnginePlayers(rivalOrgOf(career, opponentOrg, currentEntry?.index ?? -1), `${career.seed}:season:${career.seasonNumber}`)
    : [];
  $: oppStatus = career && opponentOrg ? teamStatusOf(career, opponentOrg.id) : [];
  $: oppRecord = career && opponentOrg && !viewingOwn ? headToHead(career).find((head) => head.team === opponentOrg?.name) ?? null : null;
  $: oppFormer = Boolean(career && opponentOrg && !viewingOwn && formerTeams(career).has(opponentOrg.name));
  $: oppRank = career && opponentOrg ? teamRankOf(career, opponentOrg.id) : null;
  $: oppDelta = career && opponentOrg ? teamRanking(career).find((team) => team.orgId === opponentOrg?.id)?.delta ?? 0 : 0;
  $: oppLevel = career && opponentOrg ? currentLevelOf(career, opponentOrg.id) : 5;
  $: oppAverage = opponentRoster.length ? Math.round(opponentRoster.reduce((sum, player) => sum + (player.overall ?? 60), 0) / opponentRoster.length) : null;
  $: oppLanguage = career && opponentOrg ? orgLanguage(orgIn(career.seed, career.seasonNumber, opponentOrg.id) ?? opponentOrg) : 'en';
  $: myPlayer = career ? myPlayerOf(career) : null;
  $: squadMates = career ? matesOf(career) : [];
  /** Estrela, core, IGL e emprestado: do seu time e do time aberto. */
  $: myMarks = career && myPlayer && squadMates.length ? squadMarks(career, career.orgId, [myPlayer, ...squadMates.map((mate) => mate.player)]) : {};
  $: oppMarks = career && opponentOrg ? (viewingOwn ? myMarks : squadMarks(career, opponentOrg.id, opponentRoster)) : {};
  const marksOf = (all: Record<string, Mark[]>, nick: string | null | undefined) => all[(nick ?? '').toLowerCase()] ?? [];
  /** Quem chegou e quem saiu do seu time na virada: a etiqueta na carta de quem é novo e a linha do ano que fechou. */
  $: squadMoves = career ? squadChanges(career) : null;
  $: arrivals = Object.fromEntries((squadMoves?.arrived ?? []).map(({ nick, from }) => [nick.toLowerCase(), from === 'banco' ? 'Novo, subiu do banco' : from ? `Novo, ex-${from}` : 'Novo, estava sem time']));
  const EXIT_TEXT: Record<string, string> = { parou: 'pendurou o mouse', banco: 'foi para o banco' };
  const squadMovesText = (moves: NonNullable<ReturnType<typeof squadChanges>>) => [
    moves.arrived.length ? `Chega${moves.arrived.length > 1 ? 'm' : ''} ${moves.arrived.map(({ nick, from }) => `${nick} (${from === 'banco' ? 'do banco' : from ? `ex-${from}` : 'estava sem time'})`).join(', ')}.` : '',
    moves.left.length ? `${moves.left.length > 1 ? 'Saem' : 'Sai'} ${moves.left.map(({ nick, to }) => `${nick} (${to === null ? 'ficou sem time' : EXIT_TEXT[to] ?? `agora ${to}`})`).join(', ')}.` : ''
  ].filter(Boolean).join(' ');
  $: coach = career ? coachOf(career) : null;
  $: myCoach = career ? careerCoachOf(career) : null;
  $: benchReserve = career && career.orgId !== 'lan-house' ? planOf(career).reserve : null;
  /** O banco do time aberto na ficha: o do mundo e, no seu time, o reserva e você quando foi bancado. */
  $: oppBench = career && opponentOrg ? teamBench(career, opponentOrg.id) : [];
  /** A função do banco: a do mundo vem como na coleta (awp, rifle); a sua e a do reserva, como na carreira. */
  const SCENE_ROLE_LABEL: Record<string, string> = { awp: 'AWPer', rifle: 'Rifler', entry: 'Entry', igl: 'IGL', lurk: 'Lurker', lurker: 'Lurker', support: 'Suporte' };
  const benchRoleLabel = (role: string | null) => (role ? ROLE_SHORT[role as PlayerRole] ?? SCENE_ROLE_LABEL[role.toLowerCase()] ?? role : '—');
  $: oppCoach = career && opponentOrg ? coachOfOrg(career.seed, career.seasonNumber, opponentOrg.id) : null;
  $: nextMajorStage = career && currentEntry?.format === 'major' ? majorEntryStage(career, currentEntry.index) : null;
  /** As trocas da virada, as de times de tier mais alto hoje (currentLevelOf) primeiro. */
  const sceneMarketOf = (state: PlayerCareerState) => headlineTransfers(state.seed, state.seasonNumber, 4, (orgId) => currentLevelOf(state, orgId));
  $: sceneMarket = career && !career.calendar && career.seasonNumber > 1 ? sceneMarketOf(career) : [];
  $: sceneRetired = career && !career.calendar && career.seasonNumber > 1 ? headlineRetirements(career.seed, career.seasonNumber, 3) : [];
  $: sceneProspects = career && !career.calendar && career.seasonNumber > 1 ? risingProspects(career.seed, career.seasonNumber, 4) : [];
  $: talksLeft = career ? coachTalksLeft(career) : 3;
  $: evolving = career ? (Object.entries(career.trained ?? {}) as Array<[TrainedAttribute, number]>).filter(([, bonus]) => bonus).map(([key, bonus]) => ({ label: ATTR_LABEL[key], bonus })).sort((a, b) => b.bonus - a.bonus) : [];
  /** O que o treino faz pelo overall agora (semana e Evolução). */
  $: outlook = career ? trainingOutlook(career) : null;
  const weeksText = (weeks: number) => (weeks === 1 ? '1 semana' : `${weeks} semanas`);
  const everyWeeks = (look: { need: number }) => (look.need === 1 ? 'A cada semana de treino' : `A cada ${look.need} semanas de treino`);
  $: goal = career ? clubGoal(career) : null;
  // ── Corpo e staff (health.ts, staff.ts) ──────────────────────────────────────────────────────────────────────────
  let bodyOpen = false;
  let bondOpen = false;
  /** Dia de treino, ritmo da semana e férias (routine.ts). */
  let routineOpen: RoutineView | null = null;
  $: if (live) routineOpen = null;
  /** Meu dinheiro e a contraproposta (money.ts). */
  let moneyOpen = false;
  let moneyTab: 'comprar' | 'empresario' = 'comprar';
  function openMoney(tab: typeof moneyTab = 'comprar') { moneyTab = tab; fileOpen = false; moneyOpen = true; }
  $: moneyFree = Boolean(career && career.status === 'ACTIVE' && !live && !career.pendingOffers && !career.pendingDraw?.length);
  $: if (!moneyFree) moneyOpen = false;
  /** Empresário novo querendo falar com você. */
  $: calling = career && moneyFree && !tourDue && !tourOpen ? agentsCalling(career) : [];
  /** A estrela que veio ou o parceiro que um grande quer: pede resposta antes de seguir o ano. */
  $: turnOpen = Boolean(career && moneyFree && !tourDue && !tourOpen && turnWaiting(career));
  let bargain: string | null = null;
  $: bargainOffer = bargain ? career?.pendingOffers?.find((offer) => offer.orgId === bargain && canAsk(offer)) ?? null : null;
  function askFor(kind: AskKind) { if (career && bargain) career = askOffer(career, bargain, kind); bargain = null; }
  let bodySeen: string | null = null;
  $: mateTired = career ? tiredMate(career) : null;
  $: restAsk = career ? restNow(career) : null;
  $: bodyDoor = career && career.status === 'ACTIVE' ? {
    state: restAsk?.ask ? 'O staff quer falar' : PAIN_LABEL[bodyOf(career).pain ?? 0], staff: staffLine(career, career.orgId),
    alert: Boolean(restAsk?.ask || bodyOf(career).pain), run: () => (bodyOpen = true)
  } : null;
  /** Abre sozinho uma vez quando o corpo ou o staff pede resposta, com a mesa vazia. */
  $: bodyAsk = !career ? null : restAsk?.ask ? `descanso:${career.seasonNumber}:${restAsk.index}` : painAsk(career) ? `punho:${bodyOf(career).ask}` : null;
  $: if (career && hubOpen && bodyAsk && bodyAsk !== bodySeen && !career.pendingHappening && !career.pendingInterview && !career.pendingTalk && !career.pendingDilemma && !career.pendingRival && !career.pendingMove) { bodySeen = bodyAsk; bodyOpen = true; }
  $: if (live) bodyOpen = bondOpen = false;
  $: morale = career?.morale ?? 60;
  $: life = career ? lifeOf(career) : null;
  /** Quanto a fase do momento soma ao Mental da carta (−3 a +3). */
  $: mentalPhase = mindBump(life?.mind);
  $: teamBond = squadMates.length ? Math.round(squadMates.reduce((sum, mate) => sum + mate.relationship, 0) / squadMates.length) : null;
  $: abroad = career && career.orgId !== 'lan-house' ? livesAbroad(career, (orgOf(career.orgId, career) as { region?: string }).region) : false;
  // O coach abre a temporada: a meta do ano, antes do primeiro campeonato.
  $: if (career && !live && career.status === 'ACTIVE' && !career.pendingTalk && !career.pendingHappening && !career.pendingDilemma && !career.pendingRival && !career.pendingMove && !career.pendingInterview) {
    const opening = seasonTalk(career);
    if (opening) career = { ...career, pendingTalk: opening };
  }
  $: form = career?.form ?? 0;
  $: fame = career?.fame ?? 0;
  $: fatigue = career?.fatigue ?? 0;
  $: playMode = (career?.playMode ?? 'all') as PlayMode;
  $: nextPace = currentEntry ? (career?.liveEvent?.eventIndex === currentEntry.index ? 'live' : paceOf(currentEntry.index)) : 'live';
  $: bracketPath = live ? userBracketPath(live) : [];
  $: liveStageNow = live && liveStage ? userStage(live) ?? liveStage : null;
  // Fogo em volta do jogo: prorrogação ou mapa decidido por um round esquentam; campeão pega fogo de verdade.
  $: liveChampion = Boolean(live?.finished && live.run.champion);
  $: hardGame = (() => {
    const map = liveUserSeries?.current?.state;
    if (!map || liveUserSeries?.phase !== 'live') return false;
    const total = map.scoreA + map.scoreB;
    return total >= 24 || (total >= 20 && Math.abs(map.scoreA - map.scoreB) <= 1 && Math.max(map.scoreA, map.scoreB) >= 11);
  })();
  /** Mata-mata puro só tem a chave; com fase suíça tem tabela também. */
  $: overviewLabel = liveStage ? 'Visão do Major' : live?.run.tournament?.rounds.some((round) => round.phase === 'swiss') ? 'Tabela e chave' : 'Ver a chave';
  /** Só com a visão geral aberta: o kill feed dos outros jogos entra na conta, até o minuto que está na tela. */
  const dayNowFull = (tournament: NonNullable<typeof dayNow>['tournament']) => (live ? withKillFeed(live, tournament) : tournament);
  $: liveAwards = overviewOpen && dayNow ? awardsSoFar(dayNowFull(dayNow.tournament)) : null;
  $: liveOver = live ? eventDone(live, liveSetup) && !(liveSetup.swissOnly && advancedFromSwiss(live) && liveStage && NEXT_STAGE[liveStage]) : false;
  $: sheetEntry = !career ? null : pastEvent ? pastEntry(pastEvent) : eventSheet !== null ? career.calendar?.[eventSheet] ?? null : null;
  /** O campeonato do histórico no formato da folha. */
  function pastEntry({ result }: NonNullable<typeof pastEvent>): CalendarEntry {
    return { index: -1, name: result.name, status: 'PLAYED', result, ...(result.tier ? { tier: result.tier } : {}), ...(result.month ? { month: result.month } : {}), ...(result.location ? { location: result.location } : {}), ...(result.tier === 'Major' ? { format: 'major' as const } : {}) };
  }
  $: sheetStars = career && sheetEntry?.result ? eventStarsOf(career, sheetEntry.result) : null;
  /** Campeonato com muitos times e quase todos com logo: a chave e a tabela mostram as logos no lugar dos nomes. */
  $: sheetLogos = (() => {
    const result = sheetEntry?.result;
    if (!result) return false;
    const names = new Set([...(result.stages ?? []).flatMap((entry) => entry.standings.map((standing) => standing.name)), ...(result.bracket ?? []).flatMap((line) => [line.a, line.b])]);
    const withLogo = [...names].filter((name) => orgLogoFor({ orgId: orgIdByName(name), name, id: orgIdByName(name) })).length;
    return names.size >= 8 && withLogo / names.size >= 0.75;
  })();
  $: sheetStage = career && !pastEvent && sheetEntry?.format === 'major' && eventSheet !== null ? majorEntryStage(career, eventSheet) : null;
  $: sheetField = career && !pastEvent && sheetEntry && eventSheet !== null ? sceneEventField(career, eventSheet, sheetEntry.format === 'major' ? sheetStage ?? 'stage1' : null) : [];
  $: sheetInvites = career && !pastEvent && sheetEntry?.format === 'major' && sheetStage !== 'stage3' && eventSheet !== null ? majorInvites(career, eventSheet) : [];
  $: sheetTeams = career && !pastEvent && sheetEntry && eventSheet !== null ? eventTeams(career, eventSheet) : [];
  /** Idioma da call e o melhor mapa de um time da cena (para o detalhe do campeonato). */
  function teamInfo(orgId: string): { language: ReturnType<typeof teamLanguage>; map: string | null } | null {
    if (!career || orgId === career.orgId) return null;
    const org = orgIn(career.seed, career.seasonNumber, orgId);
    if (!org) return null;
    const { maps, fresh } = careerPool(career, career.year, sheetEntry?.month);
    return { language: orgLanguage(org), map: mapProfile(orgId, career.year, maps, {}, fresh)[0]?.name ?? null };
  }
  $: sheetMyRank = sheetField.findIndex((team) => team.isUser) + 1;
  $: sheetTop = sheetField[0]?.overall ?? 1;
  $: currentLevel = career ? currentLevelOf(career, career.orgId) : 5;
  $: visitedLevels = new Set([...(career?.history.map((log) => seasonLevelOf(log)) ?? []), currentLevel]);
  /** O round parado no meio (null quando a escolha é antes dele). */
  $: clutchSide = clutch && live ? (clutch.series.config.teamA.id === live.userTeamId ? 'a' : 'b') : null;
  $: openRound = clutch ? openRoundOf(clutch) : null;
  $: timeoutNow = career?.role === 'igl' && live && !eventDone(live, liveSetup) ? sceneTimeoutOf(live) : null;
  $: board = clutch && liveUserSeries && live && career ? boardOf(liveUserSeries, live.userTeamId) : null;
  $: retro = career?.status === 'RETIRED' ? buildRetrospective(career) : null;
  // Na primeira vez que a tela de aposentadoria abre, a retrospectiva começa sozinha.
  let retroOpen = false;
  let retroChecked: string | null = null;
  $: if (career?.status === 'RETIRED' && retroChecked !== career.seed) {
    retroChecked = career.seed;
    try { retroOpen = !localStorage.getItem(`${STORAGE_KEY}:retro:${career.seed}`); } catch { retroOpen = false; }
  }
  function openRetro() { retroOpen = true; }
  function closeRetro() {
    retroOpen = false;
    document.body.classList.remove('modal-open');
    try { if (career) localStorage.setItem(`${STORAGE_KEY}:retro:${career.seed}`, '1'); } catch { /* sem armazenamento: abre de novo na próxima */ }
  }
  $: seasonSpan = career && career.history.length > 1 ? `${career.history[0].year}–${career.history.at(-1)!.year}` : career ? `${career.history[0]?.year ?? career.year}` : '';
  $: trajectory = career ? trajectoryOf(career) : [];
  $: overallCurve = career ? curveOf(career) : null;
  $: namedTitles = career?.history.flatMap((log) => log.tournaments.filter((entry) => entry.placement === 'Campeão').map((entry) => `${entry.name}${entry.tier ? ` (${TIER_LABEL[entry.tier]})` : ''}${entry.mvp?.you ? ' · MVP' : ''}`)) ?? [];
  // Na partida em uma tela, entre uma série e outra e depois da última, fica no lugar a que você acabou de jogar.
  $: liveUserSeries = live ? liveUserSeriesOf(live) ?? (liveFixed ? lastUserSeriesOf(live) : null) : null;
  $: viewerSeries = liveUserSeries ? toSeriesResult(liveUserSeries) : null;
  $: viewerActiveMap = frozenView ? frozenView.map : liveUserSeries ? (liveUserSeries.current ? liveUserSeries.current.index : Math.max(0, liveUserSeries.maps.length - 1)) : 0;
  $: viewerRounds = frozenView ? frozenView.round : openRound && liveFixed ? openRound.number : liveUserSeries?.current ? liveUserSeries.current.state.rounds.length : liveUserSeries?.maps.at(-1)?.rounds.length ?? 0;
  /** O último round que já passou inteiro na tela. O motor anda na frente: nada depois dele pode aparecer em lugar nenhum. */
  let shownRound: { id: string; map: number; round: number } | null = null;
  $: feedDone = viewerRounds === 0 || Boolean(shownRound && shownRound.id === liveUserSeries?.config.id && (shownRound.map > viewerActiveMap || (shownRound.map === viewerActiveMap && shownRound.round >= viewerRounds)));
  $: viewerFinished = frozenView ? false : liveUserSeries?.phase === 'finished' && feedDone;
  /** O campeonato até o minuto que está na tela: os outros jogos do dia andam no relógio da sua partida (eventDay.ts). */
  $: eventSeed = career ? `${career.seed}:${career.seasonNumber}:${liveIndex}:${liveStage ?? ''}` : '';
  $: dayNow = live?.run.tournament && liveUserSeries
    ? eventDayOf(live.run.tournament, liveUserSeries.config.id, eventSeed, { held: tauntKey ? days[tauntKey]?.occ?.wait : undefined, firstDay: liveStage ? firstDayOf(live.run.tournament, liveStage) : 1, done: viewerFinished, seen: viewerRounds > 0 ? { seriesId: liveUserSeries.config.id, map: viewerActiveMap, rounds: feedDone ? viewerRounds : viewerRounds - 1 } : null })
    : null;
  /** As notícias de dentro do campeonato, até o minuto da tela. */
  $: eventNews = career && live && dayNow ? eventHeadlines(dayNow.tournament, {
    firstDay: dayNow.day - (dayNow.tournament.rounds.length - 1), rankOf: rankIn(career, live.userTeamId), myId: live.userTeamId, myName: orgOf(career.orgId).name,
    language: $game.language, third: hasThirdPlace(career.calendar?.[liveIndex]), staged: Boolean(liveStage)
  }) : [];
  function rankIn(state: PlayerCareerState, me: string) {
    const ranks = new Map((state.liveEvent?.ranking ?? []).map((orgId, index) => [orgId, index + 1]));
    return (teamId: string) => ranks.get(teamId === me ? state.orgId : teamId) ?? 999;
  }
  $: dayTimes = new Map(dayNow?.games.filter((game) => game.status === 'next').map((game) => [game.id, clockLabel(game.start)]) ?? []);
  $: dayCursor = dayNow ? {
    liveSeriesId: null, upcoming: true, liveSeriesIds: dayNow.games.filter((game) => game.status === 'live').map((game) => game.id),
    isResolved: (id: string) => dayNow?.games.find((game) => game.id === id)?.status === 'done' || !dayNow?.games.some((game) => game.id === id)
  } : { liveSeriesId: liveUserSeries?.config.id ?? null };
  /** O resultado da call só cabe dentro do viewer enquanto o mapa está ao vivo; fora disso vai embaixo dele. */
  $: outcomeOutside = Boolean(callOutcome && (viewerFinished || !viewerSeries));
  /** A fase de agora numa linha. A caminhada inteira fica em Tabela e chave. */
  $: stepNow = (() => {
    const step = bracketPath.find((item) => item.status === 'live') ?? bracketPath.filter((item) => item.status === 'won' || item.status === 'lost').at(-1) ?? null;
    if (!step || viewerFinished || !viewerSeries || !castTeams) return step;
    // A série da tela ainda não acabou nela: o placar é o dos mapas que você já viu fechar.
    const shown = dayNow?.games.find((game) => game.mine)?.series;
    const [ours, theirs] = castTeams.mine === 'a' ? [shown?.scoreA ?? 0, shown?.scoreB ?? 0] : [shown?.scoreB ?? 0, shown?.scoreA ?? 0];
    return { ...step, status: 'live' as const, score: `${ours}-${theirs}` };
  })();
  /** O fim do campeonato na partida em uma tela: entra depois que você leu a sua última call. */
  $: overInside = Boolean(liveFixed && over && !callOutcome && !resolving && !clutch);

  // A partida em uma tela é uma transmissão (LiveCast): quem joga dos dois lados, o dinheiro na hora da call e o recado
  // da linha debaixo do mapa.
  $: castTeams = career && live && liveFixed && liveUserSeries ? castTeamsOf(career, liveUserSeries, live.userTeamId, $myPhoto) : null;
  $: castBoard = board && castTeams && !openRound ? { side: board.mySide, ours: board[castTeams.mine === 'a' ? 'left' : 'right'].money, theirs: board[castTeams.mine === 'a' ? 'right' : 'left'].money } : null;
  $: castLine = tauntLine && !resolving ? tauntLine : castTeams && viewerSeries ? castLineOf(castTeams.mine, viewerSeries, viewerActiveMap, viewerRounds, castBoard, lastCall, resolving, stageBanner, feedDone, teamCall) : null;
  function castTeamsOf(state: PlayerCareerState, series: LiveSeriesState, userTeamId: string, own: string | null) {
    const mine: TeamSide = series.config.teamA.id === userTeamId ? 'a' : 'b';
    const fire = days[dayKey(liveStage, series.config.id)]?.push?.fire;
    const lit = new Set([...(fire?.us ?? []), ...(fire?.them ?? [])]);
    const faces = (side: TeamSide) => (series.config.rosters?.[side]?.players ?? []).slice(0, 5).map((player) => {
      const me = player.id === `${state.seed}:me`;
      const photo = me ? ownPhotoFor(player.nickname) : careerPhotoFor(player);
      return { ...castPlayer(player, (me ? own : null) ?? (photo ? licensedImageSrc(photo) : null), me), fire: lit.has(player.id) };
    });
    const foe = mine === 'a' ? series.config.teamB : series.config.teamA;
    return {
      mine,
      us: { id: userTeamId, crest: state.orgId, name: orgOf(state.orgId).name, players: faces(mine) },
      them: { id: foe.id, crest: foe.id, name: foe.name, players: faces(mine === 'a' ? 'b' : 'a') }
    };
  }
  /** Quem parou o jogo antes deste round, e depois de quantos perdidos: cada coach tem a sua conta. */
  function pauseLineOf(mine: TeamSide, series: SeriesResult, mapIndex: number, round: number): { who: string | null; text: string } | null {
    const details = (series.maps[mapIndex]?.details ?? []).filter(Boolean);
    const side = details.find((detail) => detail.number === round)?.timeout;
    if (!side || !career) return null;
    const lost = -streakOf(details, round - 1, side);
    const after = lost > 0 ? ` depois de ${lost} ${lost === 1 ? 'round perdido' : 'rounds perdidos'}` : '';
    if (side === mine) return career.role === 'igl' || !coachView ? { who: null, text: `Timeout de vocês${after}.` } : { who: coachView.name, text: `Pediu timeout${after}.` };
    const foe = side === 'a' ? series.teamA : series.teamB;
    const theirs = coachOfOrg(career.seed, career.seasonNumber, foe.id);
    return { who: null, text: `Timeout: ${foe.name}${theirs ? `, coach ${theirs.name}` : ''}${after ? `,${after}` : ''}.` };
  }
  /** Um recado por vez, do que acabou de acontecer para o que é só leitura do jogo. */
  function castLineOf(mine: TeamSide, series: SeriesResult, mapIndex: number, round: number, money: typeof castBoard, call: typeof lastCall, rolling: boolean, banner: string | null, seen: boolean, byTeam: boolean): { who: string | null; text: string; tone?: 'good' | 'bad' } | null {
    if (rolling && byTeam) return { who: null, text: L('O time decidiu. O round segue.', 'The team decided. The round goes on.', 'El equipo decidió. La ronda sigue.') };
    if (rolling) return { who: null, text: L('O round segue com a sua escolha.', 'The round goes on with your choice.', 'La ronda sigue con tu elección.') };
    // O resultado só depois que o round da escolha passou inteiro na tela (no automático a call vem antes das kills).
    if (!money && call?.at && call.at.map === mapIndex && round - call.at.round <= 3 && (seen || round > call.at.round)) return { who: null, text: `${L('Sua escolha', 'Your choice', 'Tu elección')}: ${call.text}. ${call.won ? L('Round ganho', 'Round won', 'Ronda ganada') : L('Round perdido', 'Round lost', 'Ronda perdida')}, ${say(CHOICE_LABEL[call.quality], $game.language).toLowerCase()}.`, tone: call.won ? 'good' : 'bad' };
    const paused = money ? null : pauseLineOf(mine, series, mapIndex, round);
    if (paused) return paused;
    if (!money && banner && (live?.engine.rounds.length ?? 0) <= 1 && round <= 6) return { who: null, text: banner, tone: 'good' };
    if (!help.tips || !coachView) return null;
    const details = (series.maps[mapIndex]?.details ?? []).filter(Boolean);
    const now = details.find((detail) => detail.number === round);
    const over = Boolean(series.maps[mapIndex]?.winnerId);
    const text = coachCastLine({ details, committed: money || over ? round : Math.max(0, round - 1), mine, side: money?.side ?? (now ? mySideOf(now, mine) : null), money, over });
    return text ? { who: coachView.name, text } : null;
  }

  /** O fim do campeonato (EventOver). A conta do que você leva é a mesma do fechamento, e o fechamento usa este resultado. */
  let ending: { outcome: SceneEventOutcome | null; view: ReturnType<typeof endingOf> } | null = null;
  let endingDue = false;
  $: if (overInside && !running && !ending && !endingDue) {
    endingDue = true;
    window.setTimeout(() => {
      endingDue = false;
      if (!career || !live || !overInside || running || ending) return;
      let outcome: SceneEventOutcome | null = null;
      try {
        // Você saiu antes do fim: o resto roda numa cópia montada do save, o campeonato da tela não muda.
        const done = live.finished ? live : finishSceneEvent(startSceneEvent(career, liveIndex, serializeSceneEvent(live), liveStage, liveArc ?? undefined).campaign);
        outcome = sceneEventResult(career, liveIndex, done, liveStage, stageCarry);
      } catch (error) {
        console.error('[carreira] não fechou o campeonato para a tela do fim', error);
      }
      ending = { outcome, view: endingOf(career, live, outcome) };
    }, 30);
  }
  const STOPPED: Record<string, string> = { Vice: 'Vocês pararam na final', Semis: 'Vocês pararam na semifinal', '3º lugar': 'Vocês ficaram em 3º', '4º lugar': 'Vocês ficaram em 4º', Quartas: 'Vocês pararam nas quartas', 'Fase suíça': 'Vocês pararam na fase suíça', 'Stage 1': 'Vocês pararam no Stage 1', 'Stage 2': 'Vocês pararam no Stage 2' };
  function endingOf(state: PlayerCareerState, event: NonNullable<typeof live>, outcome: SceneEventOutcome | null) {
    const entry = state.calendar?.[liveIndex];
    const result = outcome?.result ?? null;
    const qualifier = Boolean(entry && entryKind(entry) === 'qualifier');
    const champion = Boolean(event.finished && event.run.champion);
    const mood: 'title' | 'pass' | 'out' = qualifier ? (result ? result.placement === 'Classificado' : champion) ? 'pass' : 'out' : champion ? 'title' : 'out';
    const last = lastUserSeriesOf(event);
    const teams = last ? castTeamsOf(state, last, event.userTeamId, $myPhoto) : null;
    const series = last ? toSeriesResult(last) : null;
    const mine = teams?.mine ?? 'a';
    const other: TeamSide = mine === 'a' ? 'b' : 'a';
    const lines = series ? aggregatePlayerLines([series]) : [];
    const statsOf = (teamId: string, players: ReturnType<typeof castPlayer>[]) => lines.filter((line) => line.teamId === teamId).map((line) => {
      const face = players.find((player) => player.id === line.playerId);
      return { id: line.playerId, nick: line.name, photo: face?.photo ?? null, me: Boolean(face?.me), kills: line.kills, deaths: line.deaths, assists: line.assists ?? 0, adr: line.adr ?? 0, kast: line.kast ?? 0, rating: line.rating };
    }).sort((a, b) => b.rating - a.rating);
    const steps = getDecidedMaps(series ?? { maps: [], veto: [] });
    const maps = (series?.maps ?? []).map((map) => {
      const step = steps.find((item) => item.mapId === map.mapId);
      const pick = !series?.veto?.length || !step ? '' : step.action === 'decider' ? 'Decisivo' : step.teamId === event.userTeamId ? 'Pick de vocês' : 'Pick deles';
      return { mapId: map.mapId, us: mine === 'a' ? map.scoreA : map.scoreB, them: mine === 'a' ? map.scoreB : map.scoreA, note: [pick, map.rounds.length > 24 ? 'prorrogação' : ''].filter(Boolean).join(', ') };
    });
    const turned = (series?.maps ?? []).map((map) => ({ map, from: comebackOf(map.rounds, mine) })).find((item) => item.from);
    const facts = (series?.maps ?? []).map((map) => mapFacts((map.details ?? []).filter(Boolean), map.rounds.length, mine));
    const sum = (key: 'pistols' | 'opening'): [number, number] => [facts.reduce((total, fact) => total + fact[key][0], 0), facts.reduce((total, fact) => total + fact[key][1], 0)];
    const more = Boolean(state.calendar?.some((item) => item.index > liveIndex && item.status === 'UPCOMING'));
    const advice = help.tips && coachView ? coachOverLine({
      maps: maps.map((map) => ({ name: getMapName(map.mapId), us: map.us, them: map.them, trainable: Boolean(more && map.mapId && pool.maps.includes(map.mapId) && (state.mapTraining?.[map.mapId] ?? 0) < MAP_TRAIN_CAP) })),
      pistols: sum('pistols'), opening: sum('opening')
    }) : null;
    return {
      mood,
      headline: mood === 'title' ? 'Título de vocês' : mood === 'pass' ? 'Vaga conquistada' : qualifier ? 'A vaga não veio' : STOPPED[(result && placeOf(result)) ?? placementLabel(event.run.placement)] ?? 'Fim de campeonato',
      title: eventName(entry?.name ?? 'Campeonato'),
      story: turned?.from ? `${getMapName(turned.map.mapId)}: de ${turned.from[0]}-${turned.from[1]} para ${turned.map[mine === 'a' ? 'scoreA' : 'scoreB']}-${turned.map[other === 'a' ? 'scoreA' : 'scoreB']}` : null,
      trophy: mood === 'title' && entry?.tier ? trophyArt('title', entry.tier, entry.name) : null,
      us: { crest: state.orgId, name: orgOf(state.orgId).name, score: series ? (mine === 'a' ? series.scoreA : series.scoreB) : 0, stats: series ? statsOf(event.userTeamId, teams?.us.players ?? []) : [] },
      them: { crest: teams?.them.crest ?? '', name: teams?.them.name ?? '', score: series ? (mine === 'a' ? series.scoreB : series.scoreA) : 0, stats: series && teams ? statsOf(teams.them.id, teams.them.players) : [] },
      players: teams?.us.players ?? [],
      mvpNick: result?.mvp && (result.mvp.you || result.mvp.team === orgOf(state.orgId).name) ? result.mvp.nick : null,
      seriesLabel: `${stepNow?.label ?? 'Última série'}${series ? ` MD${series.bestOf}` : ''}`,
      maps,
      gains: result ? eventGains(state, liveIndex, result) : [],
      coach: advice && coachView ? { name: coachView.name, text: advice } : null
    };
  }
  $: totalTitles = career?.history.reduce((sum, logEntry) => sum + logEntry.titles, 0) ?? 0;
  $: langFit = career ? myLanguageFit(career) : null;
  $: myCardInfo = career ? cardInfoFor(career, career.orgId) : null;
  $: oppCardInfo = career && opponentOrg ? cardInfoFor(career, viewingOwn ? career.orgId : opponentOrg.id) : null;
  $: scoutHits = career && scoutOpen ? scoutPlayers(career, scoutQuery) : [];
  /** Times da busca pelo nome, do tier mais alto (hoje) para o mais baixo. */
  const teamsMatching = (state: PlayerCareerState, query: string) => sceneOrgs
    .filter((org) => org.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => currentLevelOf(state, a.id) - currentLevelOf(state, b.id) || a.name.length - b.name.length)
    .slice(0, 6);
  $: scoutTeams = career && scoutOpen && scoutQuery.trim().length >= 2 ? teamsMatching(career, scoutQuery) : [];
  $: seatMove = career && currentSeat ? seatMovesOf(career.seed).find((move) => move.fromId === currentSeat?.orgId && move.nick.toLowerCase() === currentSeat?.nick.toLowerCase()) ?? null : null;
  /** Os mapas do competitivo agora e o recado de troca (mapRotation.ts). */
  $: pool = career ? careerPool(career) : { maps: [], fresh: null };
  $: mapNews = career ? mapNotice(career) : null;
  $: myMaps = career ? mapProfile(career.orgId, career.year, pool.maps, career.mapTraining ?? {}, pool.fresh) : [];
  $: trophies = career ? trophyCase(career) : { byTier: { Major: 0, S: 0, A: 0, B: 0, C: 0 }, runnerUpByTier: { Major: 0, S: 0, A: 0, B: 0, C: 0 }, runnerUps: 0, mvps: 0, majorMvps: 0, evps: 0, aces: 0, total: 0, clutches: 0, hltvBest: null, hltvTop1: 0, hltvTop20: 0, rookie: false };
  // Índice das honras (títulos, MVPs e Majors) de todo mundo: remonta só quando o mundo visível muda.
  $: honorIndex = career?.status === 'ACTIVE' ? honorsIndex(career) : null;
  $: moments = career && trophiesOpen ? careerMoments(career) : [];
  $: shelf = career && (trophiesOpen || career.status === 'RETIRED') ? trophyShelf(career) : [];
  $: marks = career && trophiesOpen && roomTab === 'historia' ? milestonesOf(career).reverse() : [];
  $: lifeLog = career && trophiesOpen && roomTab === 'historia' ? careerLog(career) : null;
  $: eras = career && trophiesOpen ? erasOf(career).reverse() : [];
  $: playReel = career && trophiesOpen ? careerPlays(career) : [];
  $: lastLog = career?.history[career.history.length - 1] ?? null;
  $: currentSeat = career?.seatsTaken[career.seatsTaken.length - 1] ?? null;

  // A Central do jogador: o que cada componente da pasta career/ mostra, montado do estado.
  $: indicators = indicatorsOf({ form, mental: myPlayer?.mental ?? 0, mentalPhase, fatigue, morale, moraleShift: moraleBump(career?.morale), knock: career?.knock });
  $: rungs = PYRAMID.map((rung) => ({ ...rung, here: rung.level === currentLevel, been: rung.level !== currentLevel && visitedLevels.has(rung.level) }));
  $: climb = career ? climbGoal(currentLevel, (career.calendar ?? []).flatMap((entry) => (entry.result && entryKind(entry) !== 'qualifier' ? [entry.result] : [])), career.calendar ? career.calendar.length - qualifierCount : eventsFor(career.orgId, career)) : null;
  $: fileCups = career && fileOpen ? trophyShelf(career).filter((item) => item.kind === 'major' || item.kind === 's').reverse() : [];
  $: fileStats = career ? [
    { label: trophies.total === 1 ? 'Título' : 'Títulos', value: String(trophies.total), tone: (trophies.total ? 'gold' : '') as 'gold' | '' },
    { label: 'MVP', value: String(trophies.mvps), tone: (trophies.mvps ? 'gold' : '') as 'gold' | '' },
    { label: 'Rating', value: career.history.length ? (career.history.reduce((sum, log) => sum + log.seasonRating, 0) / career.history.length).toFixed(2) : '-', tone: '' as const },
    { label: 'Fãs', value: moneyLabel(career.fame ?? 0), tone: '' as const }
  ] : [];
  $: fanRows = career && (career.fame ?? 0) >= 1000 ? topCountries(career).map((row, _index, all) => ({ country: countryPt(row.country), fans: moneyLabel(row.fans), share: Math.round((row.fans / Math.max(1, all[0].fans)) * 100) })) : [];
  $: careerRows = career ? careerRowsOf(career, trophies, moneyFree) : [];
  $: teamRows = teamRowsOf(teamBond, langFit);
  $: imageRows = career && life ? imageRowsOf(career, life.pressure) : [];
  $: lifeRows = life ? lifeRowsOf(life, abroad) : [];
  $: coachView = career && coach && career.orgId !== 'lan-house' ? ({
    name: coach.name, overall: coach.overall,
    meta: myCoach ? `${career.year - myCoach.born} anos${myCoach.formerPlayer ? ', ex-jogador' : ''}` : '',
    attrs: COACH_ATTRS.map((attribute) => ({ label: attribute.label, value: coach?.[attribute.key] ?? 0 })),
    trust: life?.coachTrust ?? null, talksLeft,
    pause: career.role === 'igl' ? null : pauseHabitOf(career.seed, myCoach),
    reads: coachReadsLabel(coach.tactics)
  } satisfies CoachView) : null;
  $: contractLine = career ? contractOf(career) : null;
  /** Quanto você fala o idioma da call, em frase: "você é nativo", "seu nível é básico", "você não fala". */
  const speaks = (fluency: number) => (fluency >= 100 ? 'você é nativo' : fluency > 0 ? `seu nível é ${fluencyLabel(fluency)}` : 'você não fala');
  $: callLine = langFit ? {
    text: `Call em ${LANGUAGE_LABEL[langFit.language]}, ${speaks(langFit.fluency)}${langFit.penalty ? `: −${langFit.penalty} de overall nos parceiros` : ''}`,
    warn: langFit.penalty > 0,
    title: langFit.penalty ? 'As conversas também rendem menos até você aprender. Cada campeonato ensina um pouco; a semana tem aulas.' : 'Você fala o idioma da call.'
  } : null;
  $: squadActions = career ? [
    { key: 'core', label: desk ? 'Core' : 'Estrela e core', title: 'Quem é a estrela, quem é do core e quem chama', run: () => career && openOpponent(career.orgId) },
    { key: 'entrosamento', label: `Entrosamento: ${BOND_LABEL[squadBond(career).phase].toLowerCase()}`, title: 'Há quanto tempo vocês jogam juntos e o que isso vale', run: () => (bondOpen = true) },
    { key: 'staff', label: `Staff (${staffOf(career).length})`, title: 'Quem cuida do corpo e da cabeça do time', run: () => (bodyOpen = true) },
    ...(benchReserve ? [{ key: 'banco', label: `Banco: ${benchReserve.nick}, ${ROLE_SHORT[benchReserve.role]} ${benchReserve.overall}`, title: 'Quem está no banco. Clique para pôr no time.', tone: 'bench' as const, run: () => (promoteOpen = true) }] : []),
    ...(canChangeRole(career) ? [{ key: 'funcao', label: 'Trocar de função', title: 'Uma vez por temporada. Pode subir ou derrubar o seu overall.', run: () => (roleSheetOpen = true) }] : []),
    ...(canRequestTransfer(career) ? [{ key: 'sair', label: 'Procurar outro time', title: 'Uma vez por temporada. O elenco não gosta de saber.', tone: 'leave' as const, run: askTransfer }] : [])
  ] : [];
  $: freeBlocks = career?.calendar && currentEntry && trainingWindowOf(career) ? blocksLeft(career) : 0;
  /** O que a aba tem a dizer sem abrir: blocos livres, meta por escolher, alguém do time falando. */
  $: dockMarks = {
    ...(freeBlocks ? { treino: { text: String(freeBlocks), title: 'Blocos livres nesta semana' } } : {}),
    ...(career && phoneTab !== 'inicio' && canPickGoal(career) ? { inicio: { text: '!', title: 'Falta escolher a sua meta do ano' } } : {}),
    ...(cardNotice && cardNotice.id !== myPlayer?.id && phoneTab !== 'time' ? { time: { text: '!', title: 'Alguém do time falou com você' } } : {})
  } satisfies Partial<Record<PhoneView, { text: string; title: string }>>;
  $: asked = career ? coachTipsOf(career).map((skill) => ATTR_LABEL[skill]) : [];
  $: tipNow = help.tips && career && coachView ? coachTip({
    talksLeft, weekOpen: freeBlocks > 0, asked, trained: pickedThisWeek(career, 'treino-livre'), fatigue, morale, goalOpen: canPickGoal(career),
    mates: squadMates.map((mate) => ({ nick: mate.player.nickname ?? 'seu parceiro', relationship: mate.relationship })), turn: currentEntry?.index ?? 0
  }) : null;
  $: tourSteps = career ? [
    { key: 'carta', target: 'carta', title: 'Este é você', text: `O número grande é a sua força. ${desk || phone ? 'Em Ficha completa ficam' : 'Na ficha, mais abaixo, ficam'} contrato, coach, imagem e vida.` },
    ...(coachView ? [{ key: 'coach', target: 'coach', title: 'Este é o seu coach', text: 'Dá para conversar 3 vezes por temporada. Na primeira, você recebe as 2 habilidades que mais precisa treinar.', before: () => (deskMid = 'time') }] : []),
    ...(currentEntry ? [{ key: 'treino', target: phone ? 'aba-treino' : 'treino', title: 'Treine antes de jogar', text: `Entre um campeonato e outro você tem ${weekBlocks(career)} blocos. Treinar cansa, então deixe um para descansar quando precisar.`, before: () => { deskMid = 'treino'; phoneView = 'treino'; } }] : []),
    ...(canPickGoal(career) ? [{ key: 'metas', target: 'metas', title: 'Escolha a sua meta', text: 'Vale até o fim do ano. Se bater, você ganha moral e fãs. Se não bater, perde um pouco de moral.', before: () => { phoneView = 'inicio'; } }] : []),
    { key: 'time', target: phone ? 'aba-time' : 'time', title: 'Este é o seu time', text: 'Converse com os parceiros: quanto melhor a relação, mais eles rendem do seu lado. A sua língua também conta.', before: () => { deskMid = 'time'; phoneView = 'time'; } },
    ...(career.calendar ? [{ key: 'ano', target: phone ? 'aba-ano' : 'ano', title: 'O ano inteiro', text: 'Aqui ficam os campeonatos da temporada. Dá para jogar todos, 1 a cada 2 ou só as finais.', before: () => { phoneView = 'ano'; } }] : []),
    { key: 'mundo', target: phone ? 'aba-mundo' : 'mundo', title: 'O mundo não para', text: 'Os outros times também jogam, trocam jogador, acabam e nascem. Veja notícias, ranking, rivais e a corrida do Major.', before: () => { phoneView = 'mundo'; } },
    { key: 'jogar', target: 'jogar', title: 'Agora é jogar', text: 'Você decide os rounds importantes. Se estiver com pressa, dá para só simular.', before: () => { deskMid = 'treino'; phoneView = 'inicio'; } }
  ] satisfies TourStep[] : [];
  const PACE_NOTE: Record<PlayMode, string> = { all: 'Você joga todos os campeonatos.', every2: 'Você joga um e simula o seguinte.', finals: 'Simula até a final e você joga a decisão.' };
  $: turnProspects = career ? sceneProspects.map((kid) => ({
    key: kid.nick, nick: kid.nick, detail: `${kid.age} anos, ${kid.orgName} (${teamTierLabel(currentLevelOf(career!, kid.orgId))})`,
    note: `Overall ${kid.overall}${kid.delta > 0 ? ` (+${kid.delta})` : kid.delta < 0 ? ` (−${Math.abs(kid.delta)})` : ''}${kid.curated ? ', base real' : ''}`
  })) : [];
  $: turnMarket = [
    ...sceneRetired.map((gone) => ({ key: `fim:${gone.nick}`, nick: gone.nick, detail: `Pendurou o mouse aos ${gone.age} (${gone.orgName}). Entra ${gone.replacement}` })),
    ...sceneMarket.map((move) => ({ key: `troca:${move.nick}`, nick: move.nick, detail: `${move.fromName} → ${move.toName}, troca com ${move.swappedNick}` }))
  ];
  /** Os números da barra do topo na Central em uma tela. */
  $: deskFacts = career ? [
    { key: 'titulos', label: 'Títulos', value: String(trophies.total), title: 'Abrir sala de troféus', run: () => openTrophies() },
    { key: 'valor', label: 'Valor', value: `US$ ${moneyLabel(marketValueUsd(career.overall))}`, title: 'Quanto uma org pagaria pelo seu passe hoje', run: null },
    { key: 'caixa', label: 'Caixa', value: `US$ ${moneyLabel(career.money ?? 0)}`, title: 'Abrir meu dinheiro', run: moneyFree ? () => openMoney() : null },
    ...(contractLine ? [{ key: 'contrato', label: career.loan ? 'Emprestado' : 'Contrato', value: career.loan ? `até ${yearOfSeason(career, career.loan.until)}` : career.contract ? `até ${yearOfSeason(career, career.contract.until)}` : 'nenhum', title: [contractLine.text, contractLine.detail].filter(Boolean).join('. '), run: null }] : [])
  ] : [];
  /** A chave do próximo campeonato, do mais forte para o mais fraco (no Major, a do stage em que vocês entram). */
  $: nextField = career && currentEntry && !live ? sceneEventField(career, currentEntry.index, currentEntry.format === 'major' ? nextMajorStage ?? 'stage1' : null) : [];
  $: friendList = career && !live ? friendViews(career, new Set(nextField.map((team) => team.orgId))) : [];
  $: rivalList = career && !live ? rivalViews(career, new Set(nextField.map((team) => team.orgId))) : [];
  $: top = career && !live ? topOf(career, currentEntry, nextField, seasonClosing, Boolean(waitingCircuit), $circuitProgress.pending, stageBanner, nextPace, nextMajorStage) : null;
  $: over = career && live && liveOver && feedDone ? overOf(career, live, bracketPath) : null;
  /** O ano que fechou em uma lista só, do que mais pesa para o que é detalhe. Vale na tela de propostas e na de virada. */
  function yearNotesOf(state: PlayerCareerState, log: NonNullable<typeof lastLog>): YearNote[] {
    const notes: YearNote[] = [];
    const add = (key: string, tone: YearNote['tone'], title: string, text: string) => notes.push({ key, tone, title, text });
    if (state.pendingOffers && state.sold) add('contrato', 'bad', log.contractNote ?? 'Você foi vendido.', 'O time de lá pagou a multa: assine com ele para a próxima temporada.');
    else if (state.pendingOffers && state.released) add('contrato', 'bad', log.contractNote ?? `O ${orgOf(state.orgId).name} não renovou.`, 'Escolha uma proposta ou volte para a Lan House.');
    else if (log.contractNote && (state.pendingOffers || /^Sob contrato/.test(log.contractNote))) add('contrato', '', log.contractNote, log.salaryPaid ? `Salário do ano no caixa: US$ ${log.salaryPaid.toLocaleString('pt-BR')}.` : '');
    if (log.hltvRank) add('hltv', log.hltvRank <= 20 ? 'good' : '', log.hltvRank === 1 ? 'Melhor jogador do mundo' : `${log.hltvRank}º melhor do mundo na HLTV`, log.hltvRank <= 20 ? 'Você está no Top 20 do ano.' : 'Rating alto em Major e Tier S é o que mais pesa para entrar no Top 20.');
    if (log.rookie?.you) add('rookie', 'good', `Rookie of the Year ${log.year}`, 'O melhor estreante de Major da temporada.');
    else if (log.rookieEligible && log.rookie) add('rookie', '', `Rookie of the Year: ${log.rookie.nick}`, `Joga na ${log.rookie.team}. Era o seu ano de estreia em Major.`);
    if (log.orgChange) {
      const up = log.orgChange.to < log.orgChange.from;
      add('tier', up ? 'good' : 'bad', `${log.orgName} ${up ? 'subiu' : 'caiu'} para o ${teamTierLabel(log.orgChange.to)}`, up ? 'Você carregou o time: o circuito agora é outro.' : 'Nenhuma semifinal na temporada.');
    }
    if (log.goalMet !== undefined) add('clube', log.goalMet ? 'good' : 'bad', `Meta do clube: ${log.goalMet ? 'cumprida' : 'não veio'}`, `Moral ${log.goalMet ? '+' : '−'}${GOAL_MORALE} para a próxima temporada.`);
    if (log.personalGoal) add('meta', log.personalGoal.met ? 'good' : 'bad', `Sua meta: ${log.personalGoal.met ? 'batida' : 'não veio'}`, `${log.personalGoal.text}.${log.personalGoal.met ? '' : ` Moral −${GOAL_MISS_MORALE}.`}`);
    if (log.risers?.length) add('nucleo', 'good', `O ${log.orgName} cresceu com você`, `${log.risers.length > 1 ? 'Os parceiros evoluíram' : 'Um parceiro evoluiu'} jogando ao seu lado. Quem fica mais um ano sobe mais.`);
    if (log.trainingGain) add('treino', 'good', `Treino: +${log.trainingGain} de overall`, `Em ${log.trainingSessions ?? log.trainingGain} semanas de treino.`);
    if (log.ceilingGain) add('teto', 'good', `Teto conquistado: +${log.ceilingGain}`, `Muito treino e nenhuma lesão. Total +${state.ceilingBonus ?? 0} de ${CEILING_BONUS_CAP}.`);
    else if (log.ceilingBlocked && log.injury) add('teto', 'bad', 'A lesão segurou o teto', 'O overall do treino ficou, mas o teto só sobe numa temporada sem lesão.');
    else if (log.ceilingBlocked) add('teto', 'bad', 'A mídia segurou o teto', `O overall do treino ficou, mas o teto só sobe num ano com até ${underHype({ archetype: state.archetype, seasonNumber: log.seasonNumber }) ? PHENOM.media : MEDIA_FREE_BLOCKS} blocos de mídia.`);
    const growth = trainingOutlook(state);
    const nextPoint = growth.crown ? `O próximo ponto: rating 1,30 no ano e top 1 da HLTV${growth.elite ? `, ou top 5 por mais ${growth.elite === 1 ? '1 ano' : `${growth.elite} anos`}` : ''}.` : '';
    if (log.provenGain) add('elite', 'good', log.hltvRank === 1 ? 'Top 1 do mundo: teto +1' : 'Ano de elite: teto +1', `Rating ${log.seasonRating.toFixed(2).replace('.', ',')} e ${log.hltvRank}º da HLTV. O teto subiu.`);
    else if (log.proven) add('elite', 'good', 'Ano de elite', `Rating ${log.seasonRating.toFixed(2).replace('.', ',')} e ${log.hltvRank}º da HLTV. ${log.hltvRank === 1 ? 'O seu teto já está no limite.' : nextPoint ? `Conta para o teto, mas ainda não deu ponto. ${nextPoint}` : ''}`.trim());
    if (!log.provenGain && !log.ageDecline && log.overallAfter <= log.overallBefore && log.seasonRating > RATING_PLUS_1_ABOVE && state.overall >= careerCeiling(state)) add('no-teto', '', `Por que o overall não subiu: você está no seu teto, ${state.overall}`, `Rating bom só sobe até ele. ${growth.stage === 'maximo' ? (log.proven ? '' : nextPoint) : 'Quem passa do teto é o treino.'}`.trim());
    if (log.hypeMiss) add('cobranca', 'bad', 'A cobrança pesou', `Rating abaixo de ${hypeBar(state.role).toFixed(2).replace('.', ',')} num ano de Fenômeno: a queda vale o dobro e o seu teto baixou.`);
    if (log.ageDecline) add('idade', 'bad', `A idade pesou: −${log.ageDecline} de overall`, `Aos ${log.age ?? state.age} anos. Temporada boa segura, e o treino devolve até o teto.`);
    if (log.injury) add('lesao', 'bad', `Lesão: ${log.injury}`, log.agingNote && !/^Evoluiu/.test(log.agingNote) ? log.agingNote : '');
    if (log.retireHint) add('corpo', 'bad', 'O corpo pede para parar', 'Você pode seguir até os 40 ou pendurar o mouse agora.');
    const tooLow = state.pendingOffers ? state.blockedOffers?.find((entry) => entry.why === 'overall') : undefined;
    if (tooLow) add('overall', 'bad', `Faltou overall para o ${teamTierLabel(Math.max(0, log.orgLevel - 1))}`, `O seu rating chamou atenção, mas ${tooLow.orgName} pede ${tooLow.need} de overall e você tem ${state.overall}.`);
    const noEnglish = state.blockedOffers?.filter((entry) => !entry.why) ?? [];
    if (state.pendingOffers && noEnglish.length) add('ingles', 'bad', 'Recusaram por causa do inglês', `${noEnglish.map((entry) => `${entry.orgName} (pede ${entry.need})`).join(', ')}. O seu inglês: ${myFluency(state, 'en')}. Aulas na semana e jogar em time de call em inglês sobem o nível.`);
    const wanted = state.blockedOffers?.find((entry) => entry.why === 'project');
    if (wanted) add('projeto', '', `A ${wanted.orgName} procura um ${ROLE_META[state.role].label} para formar com o ${wanted.mentor}`, `Pede ${wanted.need} de overall (você tem ${state.overall}), rating médio de ${wanted.rating?.toFixed(2)} no ano (o seu foi ${log.seasonRating.toFixed(2)}) e um título.`);
    const moves = squadChanges(state);
    if (moves && (moves.arrived.length || moves.left.length)) add('elenco', '', `${orgOf(state.orgId, state).name} para ${state.year}`, squadMovesText(moves));
    const trips = travelText(travelYear(state, log.seasonNumber, log.tournaments, log.orgId));
    if (trips) add('viagens', '', 'Seu ano em viagens', trips);
    if (log.moves?.length) add('trocas', '', 'Trocas na temporada', `${log.moves.join('. ')}.`);
    return notes;
  }
  $: yearNotes = career && lastLog && !career.calendar ? [...yearNotesOf(career, lastLog), ...yearReviewOf(career, lastLog.seasonNumber)] : [];
  $: yearSwing = lastLog ? seasonSwing(lastLog) : null;
  /** Os campeonatos do ano que fechou no formato da linha da temporada. */
  $: closedYear = !career?.calendar && lastLog ? lastLog.tournaments.map((result, index) => ({ index, name: result.name, month: result.month, tier: result.tier, result }) as unknown as CalendarEntry) : [];

  const offersTitle = (state: PlayerCareerState) => {
    const has = (kind: string) => state.pendingOffers?.some((offer) => offer.kind === kind);
    return state.sold ? 'Você foi vendido' : has('promotion') ? 'O time principal te chama' : has('loan') ? 'A base quer te emprestar' : has('return') ? 'Fim do empréstimo' : has('buyout') ? 'Querem pagar a sua multa' : 'Janela de mercado';
  };
  /** Cada proposta como carta, e as saídas que não são proposta: ficar no contrato ou recomeçar na lan house. */
  /** Até onde o nível do time leva o seu overall (growth.ts TEAM_CEILING). No Tier S não há limite. */
  const leadsTo = (state: PlayerCareerState, level: number) => (TEAM_CEILING[level] ? [{ label: 'Leva você até', value: `${TEAM_CEILING[level]} de overall`, warn: state.overall >= TEAM_CEILING[level] }] : []);
  /** O que uma proposta mostra em imagem: região, língua da call e o quinteto com você no lugar de `out`. */
  function offerLook(state: PlayerCareerState, orgId: string, orgName: string, out: string | null, own: string | null): OfferLook {
    const org = orgId === 'lan-house' ? null : orgIn(state.seed, state.seasonNumber, orgId) ?? sceneOrgById.get(orgId) ?? null;
    if (!org) return { orgId: null, orgName, flag: null, country: null, region: null, call: null, squad: [] };
    const language = orgLanguage(org);
    const fluency = myFluency(state, language);
    const mates = org.roster.filter((member) => memberNick(member) !== out).slice(0, 4)
      .map((member) => ({ member, nick: memberNick(member) }))
      .map(({ member, nick }) => { const photo = careerPhotoFor({ baseId: member.catalogBaseId, nickname: nick }); return { nick, photo: photo ? licensedImageSrc(photo) : null, you: false }; });
    const mine = ownPhotoFor(state.nick);
    const self = { nick: state.nick, photo: own ?? (mine ? licensedImageSrc(mine) : null), you: true };
    // Bandeira só com três ou mais do mesmo país (o país da organização na base é o de um jogador); misto mostra a região.
    const count = new Map<string, number>();
    for (const member of resolvedRoster(org)) if (member.country) count.set(member.country, (count.get(member.country) ?? 0) + 1);
    const home = [...count].find(([, many]) => many >= 3)?.[0] ?? null;
    return {
      orgId, orgName, flag: flagOf(home), country: home ? countryPt(home) : null, region: REGION_LABEL[org.region ?? 'eu'] ?? null,
      call: { label: LANGUAGE_LABEL[language], note: `Call, ${speaks(fluency).replace(/^seu nível é/, 'nível')}`, bad: languagePenalty(fluency) > 0 },
      squad: [...mates.slice(0, 2), self, ...mates.slice(2)]
    };
  }
  /** O seu time de agora: quem saiu foi o dono da vaga que você tomou nele. */
  const homeLook = (state: PlayerCareerState, own: string | null) => offerLook(state, state.orgId, orgOf(state.orgId).name, [...state.seatsTaken].reverse().find((seat) => seat.orgId === state.orgId)?.nick ?? null, own);

  /** Proposta no meio da temporada (ou corte): as mesmas cartas do fim do ano. */
  function moveCards(state: PlayerCareerState, move: NonNullable<PlayerCareerState['pendingMove']>, own: string | null): OfferCard[] {
    const level = currentLevelOf(state, state.orgId);
    const mine = orgOf(state.orgId).name;
    const cards: OfferCard[] = move.offers.map((offer) => {
      const target = orgIn(state.seed, state.seasonNumber, offer.orgId);
      const seat = target ? seatToTake(target, state.role) : null;
      return {
        key: offer.orgId, orgId: offer.orgId, orgName: offer.orgName, main: offer.orgLevel < level, title: offer.orgName, duo: duoRow(state, offer),
        look: offerLook(state, offer.orgId, offer.orgName, seat?.nick ?? null, own),
        label: offer.orgLevel < level ? `Sobe para ${teamTierTitle(offer.orgLevel)}` : offer.orgLevel === level ? 'Mesmo nível' : `Desce para ${teamTierTitle(offer.orgLevel)}`,
        facts: [
          { label: 'Vaga de', value: seat?.nick ?? 'a definir' },
          ...(offer.project ? [{ label: 'Projeto', value: `aprender com o ${offer.project.mentor}, vaga segura até ${yearOfSeason(state, offer.project.until)}, treino rende até +${TRAINING_SEASON_CAP + PROJECT_TRAINING} no ano` }] : []),
          ...(TEAM_CEILING[offer.orgLevel] ? [{ label: 'Leva você até', value: `${TEAM_CEILING[offer.orgLevel]} de overall`, warn: state.overall >= TEAM_CEILING[offer.orgLevel] }] : []),
          ...(offer.years ? [{ label: 'Contrato', value: `até ${yearOfSeason(state, state.seasonNumber + offer.years - 1)} (${seasonsLabel(offer.years)})` }] : []),
          ...(offer.buyoutUsd ? [{ label: 'Paga de multa', value: `US$ ${moneyLabel(offer.buyoutUsd)}` }] : []),
          ...friendFact(state, offer.orgId)
        ],
        salary: `US$ ${offer.salaryUsd.toLocaleString('pt-BR')}`, verb: 'Assinar', run: () => takeMove(offer.orgId)
      };
    });
    const lan: OfferCard = { key: 'lan', orgId: null, orgName: 'Lan House', main: false, label: move.kind === 'cut' ? 'Recomeçar' : 'Ficar livre', title: 'Voltar para a Lan House', look: offerLook(state, 'lan-house', 'Lan House', null, own), facts: [{ label: 'Como é', value: 'terminar a temporada no grind' }], salary: null, verb: 'Voltar', run: () => takeMove('lan-house') };
    if (move.kind === 'cut') return [...cards, lan];
    const stayCard = { key: 'ficar', orgId: state.orgId, orgName: mine, main: false, look: homeLook(state, own), salary: null, run: refuseMove };
    if (move.kind === 'folded') return [...cards, { ...stayCard, label: 'Seguir junto', title: 'Ficar com o elenco', facts: [{ label: 'Salário', value: 'nenhum até alguém comprar os cinco' }, { label: 'Ganha', value: `elenco +${TOGETHER_BOND}, moral +5` }], verb: 'Ficar' }, lan];
    return [...cards, { ...stayCard, label: move.kind === 'request' ? 'Desistir' : 'Recusar', title: `Ficar no ${mine}`, facts: [{ label: 'O que muda', value: move.kind === 'request' ? 'o clima segue pesado por um tempo' : 'o elenco gosta: moral +4' }], verb: 'Ficar' }];
  }

  function offerCards(state: PlayerCareerState, own: string | null): OfferCard[] {
    const level = currentLevelOf(state, state.orgId);
    const mine = orgOf(state.orgId).name;
    const cards: OfferCard[] = (state.pendingOffers ?? []).map((offer) => {
      const target = orgIn(state.seed, state.seasonNumber, offer.orgId);
      const seat = target ? seatToTake(target, state.role) : null;
      const stays = offer.kind === 'renewal' || offer.kind === 'promotion' || offer.kind === 'return';
      return {
        key: `${offer.kind ?? 'offer'}:${offer.orgId}`, orgId: offer.orgId, orgName: offer.orgName, main: stays || offer.kind === 'sale', duo: duoRow(state, offer),
        talk: offer.talk ? { text: offer.bonusUsd ? `Bônus: US$ ${moneyLabel(offer.bonusUsd)}` : talkLine(offer.talk), good: offer.talk.got !== 'nao' } : canAsk(offer) ? { text: 'Negociar', ask: () => (bargain = offer.orgId) } : undefined,
        look: offer.kind === 'renewal' ? homeLook(state, own) : offerLook(state, offer.orgId, offer.orgName, seat?.nick ?? null, own),
        label: offer.kind === 'renewal' ? 'Renovar' : offer.kind === 'sale' ? 'Vendido' : offer.kind === 'promotion' ? 'Promoção da base' : offer.kind === 'loan' ? 'Empréstimo de 1 temporada' : offer.kind === 'return' ? 'Fim do empréstimo'
          : offer.project ? `Aprender com o ${offer.project.mentor}` : offer.orgLevel < level ? `Sobe para ${teamTierTitle(offer.orgLevel)}` : offer.orgLevel === level ? 'Mesmo nível' : `Desce para ${teamTierTitle(offer.orgLevel)}`,
        title: offer.kind === 'renewal' ? `Ficar no ${offer.orgName}` : offer.kind === 'promotion' ? `Subir para o ${offer.orgName}` : offer.kind === 'return' ? `Voltar para a ${offer.orgName}` : offer.orgName,
        facts: [
          ...(offer.kind !== 'renewal' ? [{ label: 'Vaga de', value: seat?.nick ?? 'a definir' }] : []),
          ...(offer.project ? [{ label: 'Projeto', value: `vaga segura até ${yearOfSeason(state, offer.project.until)}, treino rende até +${TRAINING_SEASON_CAP + PROJECT_TRAINING} no ano` }] : []),
          ...(offer.kind === 'loan' ? [{ label: 'Contrato', value: `segue com a ${mine}` }] : offer.years ? [{ label: 'Contrato', value: `até ${yearOfSeason(state, state.seasonNumber + offer.years - 1)} (${offer.years} ${offer.years > 1 ? 'anos' : 'ano'})` }] : []),
          ...(offer.buyoutUsd ? [{ label: offer.kind === 'sale' ? 'Pagou de multa' : 'Paga de multa', value: `US$ ${moneyLabel(offer.buyoutUsd)}` }] : []),
          { label: 'Campeonatos', value: `${eventsFor(offer.orgId, state)} no ano` },
          { label: 'Staff', value: staffLine(state, offer.orgId).replace('Staff completo', 'Completo').replace('Staff: ', '').replace('Sem staff', 'Não tem') },
          ...leadsTo(state, offer.orgLevel),
          ...(offer.kind === 'renewal' ? [] : friendFact(state, offer.orgId))
        ],
        salary: `US$ ${offer.salaryUsd.toLocaleString('pt-BR')}`, verb: offer.kind === 'renewal' ? 'Renovar' : offer.kind === 'return' ? 'Voltar' : offer.kind === 'loan' ? 'Aceitar' : 'Assinar', run: () => choose(offer.orgId)
      };
    });
    if (state.sold) return cards;
    if (state.released) cards.push({ key: 'lan', orgId: null, orgName: 'Lan House', main: false, label: 'Recomeçar', title: 'Voltar para a Lan House', look: offerLook(state, 'lan-house', 'Lan House', null, own), facts: [{ label: 'Como é', value: 'jogar por fora até um time chamar' }], salary: null, verb: 'Voltar', run: toLanHouse });
    else if (!state.pendingOffers?.some((offer) => offer.kind === 'renewal' || offer.kind === 'return')) cards.unshift({ key: 'ficar', orgId: state.orgId, orgName: mine, main: true, look: homeLook(state, own), label: state.contract ? 'Seu contrato' : 'Renovar', title: `Ficar no ${mine}`, facts: [{ label: 'Contrato', value: state.contract ? `até ${yearOfSeason(state, state.contract.until)}` : 'mantém elenco e relação' }, { label: 'Campeonatos', value: `${eventsFor(state.orgId, state)} no ano` }, ...leadsTo(state, level)], salary: null, verb: 'Ficar', run: stay });
    return cards;
  }
  $: offerSub = career ? `Hoje: ${orgOf(career.orgId).name}, ${teamTierTitle(currentLevel)}${career.contract && !career.released && !career.sold ? (career.contract.until >= career.seasonNumber ? `. Contrato até ${yearOfSeason(career, career.contract.until)}` : '. O contrato acabou') : ''}` : '';

  $: report = career && !live && !career.pendingOffers ? reportOf(career, lastEventReport) : null;

  /** Tier, formato, local e prêmio de qualquer campeonato do calendário (a linha da temporada). */
  const entryFacts = (entry: CalendarEntry) => [
    entryKind(entry) === 'qualifier' ? 'Qualificatória' : eventTierLabel(entry.tier, currentLevel), ...(entry.format === 'major' ? [] : [FORMAT_SHORT(entry)]), SERIES_SHORT(entry),
    ...(entry.location ? [placePt(entry.location)] : []), ...(entry.prizePool ? [prizeLabel(entry.prizePool)] : [])
  ];
  const entryPlace = (entry: CalendarEntry) => (entry.result ? { label: entry.result.benched ? (career && staffRested(career, entry.index) ? 'Descanso' : 'Banco') : PLACE_SHORT[placeOf(entry.result)] ?? entry.result.placement, key: placeKey(entry.result.placement) } : null);

  /** O topo da Central em cada fase: propostas na mesa, próximo campeonato, temporada fechando e entre temporadas. */
  function topOf(state: PlayerCareerState, entry: typeof currentEntry, field: typeof nextField, closing: boolean, waiting: boolean, pending: number, banner: string | null, pace: typeof nextPace, stage: MajorStageKey | null) {
    const base = { strength: null, alt: null, status: banner, warn: null, trophy: null, dock: !state.pendingOffers };
    if (state.pendingOffers) {
      const count = state.pendingOffers.length;
      return {
        ...base, mark: { top: 'Mercado', big: String(state.year), bottom: `temporada ${state.seasonNumber}` },
        title: count ? `${count} ${count === 1 ? 'proposta' : 'propostas'} na mesa` : 'Nenhuma proposta',
        facts: [orgOf(state.orgId).name, teamTierLabel(currentLevelOf(state, state.orgId))],
        cta: { label: count ? 'Ver propostas' : 'Ver o que dá', run: goToOffers }
      };
    }
    if (entry) {
      const saved = state.liveEvent?.eventIndex === entry.index;
      const benched = (state.benchedEvents ?? 0) > 0;
      const qualifier = entryKind(entry) === 'qualifier';
      const crowd = benched ? null : crowdOf(state, entry.index);
      const target = qualifier ? qualifierTargetName(state, entry) : null;
      return {
        ...base,
        mark: { top: saved ? 'Em andamento' : 'Próximo', big: entry.month ? MONTH_LABEL[entry.month - 1] : String(entry.index + 1), bottom: String(state.year) },
        title: eventName(entry.name),
        facts: [
          qualifier ? 'Qualificatória' : eventTierLabel(entry.tier, currentLevelOf(state, state.orgId)),
          ...(target ? [`Vale vaga no ${eventName(target)}`] : []),
          ...(entry.format === 'major' ? [stage ? `Vocês entram no ${STAGE_NAME[stage]}` : 'Sem vaga pelo ranking'] : [FORMAT_SHORT(entry)]),
          SERIES_SHORT(entry),
          ...(entry.location ? [placePt(entry.location)] : []),
          ...(crowd ? [CROWD_LABEL[crowd]] : []),
          ...(entry.prizePool ? [prizeLabel(entry.prizePool)] : [])
        ],
        strength: entry.format === 'major' && !stage ? null : fieldStrength(field),
        trophy: entry.tier === 'Major' || entry.tier === 'S' ? trophyArt('title', entry.tier, entry.name) : null,
        warn: benched ? (restNow(state) ? 'Descanso do staff: um reserva joga, e a vaga continua sua.' : 'No banco: o substituto joga no seu lugar neste.') : null,
        status: waiting ? `O mundo ainda joga ${pending} campeonato${pending === 1 ? '' : 's'} de antes deste. O seu começa sozinho em seguida.` : banner,
        cta: { label: waiting ? 'Já vai começar' : saved ? 'Continuar campeonato' : benched ? 'Ver o time jogar' : PACE_CTA[pace], disabled: waiting, run: () => begin(entry.index, pace === 'live' ? 'live' : 'pace') },
        alt: waiting || benched ? null : pace === 'live' ? { label: 'Só simular', run: () => begin(entry.index, 'sim') } : { label: 'Jogar ao vivo', run: () => begin(entry.index, 'live') }
      };
    }
    if (state.calendar) {
      return {
        ...base, mark: { top: 'Temporada', big: String(state.seasonNumber), bottom: String(state.year) }, title: 'Temporada completa', facts: [],
        status: closing ? `O mundo termina os últimos campeonatos do ano (${pending}). O balanço abre sozinho.` : banner,
        cta: closing ? { label: 'Fechando o ano', disabled: true, run: () => {} } : null
      };
    }
    const count = eventsFor(state.orgId, state);
    return {
      ...base, status: null, mark: { top: 'Temporada', big: String(state.seasonNumber), bottom: String(state.year) }, title: `${orgOf(state.orgId).name} em ${state.year}`,
      facts: [teamTierLabel(currentLevelOf(state, state.orgId)), `${count} campeonatos pela frente`],
      cta: { label: 'Abrir temporada', run: openSeason }
    };
  }

  /** O campeonato acabou na sua frente: o mesmo topo da Central mostra onde você parou e fecha ele. */
  function overOf(state: PlayerCareerState, event: NonNullable<typeof live>, path: typeof bracketPath) {
    const entry = state.calendar?.[liveIndex];
    const place = event.run.champion ? 'Campeão' : event.finished ? placementLabel(event.run.placement) : 'Você saiu';
    const last = [...path].reverse().find((step) => step.score && step.opponent);
    return {
      mark: { top: 'Encerrado', big: PLACE_SHORT[place] ?? place, bottom: entry?.month ? `${MONTH_LABEL[entry.month - 1].toLowerCase()} ${state.year}` : String(state.year) },
      title: eventName(entry?.name ?? 'Campeonato'),
      facts: [eventTierLabel(entry?.tier, currentLevelOf(state, state.orgId)), ...(last ? [`${last.status === 'won' ? 'Venceu' : 'Perdeu'} ${last.score} ${last.status === 'won' ? 'contra' : 'para'} ${last.opponent}`] : [])],
      status: event.finished ? null : 'O resto do campeonato roda sozinho quando você fechar.',
      cta: { label: 'Fechar campeonato', run: closeEvent },
      alt: event.run.tournament ? { label: overviewLabel, run: () => { overviewOpen = true; } } : null
    };
  }

  // Acabou a última série e você já leu a sua call: sobe para o resultado, que é onde está o próximo passo.
  let overSeen = false;
  $: if (!live) overSeen = false;
  $: if (over && !overSeen && !callOutcome && !resolving && !clutch) {
    overSeen = true;
    void tick().then(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  }

  /** O último campeonato: o que acabou de fechar ou, depois de recarregar, o último já jogado do calendário. */
  function reportOf(state: PlayerCareerState, fresh: typeof lastEventReport) {
    const entry = fresh ? null : [...(state.calendar ?? [])].reverse().find((item) => item.result) ?? null;
    const result = fresh?.result ?? entry?.result ?? null;
    const index = fresh?.index ?? entry?.index ?? null;
    if (!result || index === null) return null;
    const placement = fresh?.placement ?? result.placement;
    const out = placement === 'Não classificado' || result.skipped;
    return {
      place: PLACE_SHORT[placeOf(result)] ?? placement, placeKey: placeKey(placement), name: eventName(fresh?.name ?? result.name),
      line: result.benched ? (career && staffRested(career, index) ? 'Você descansou: o staff pediu' : 'Você ficou no banco') : placement === 'Não classificado' ? 'Sem vaga no Major pelo ranking' : out ? 'Você não jogou' : `${result.seriesWins} vitória${result.seriesWins === 1 ? '' : 's'}, ${result.seriesLosses} derrota${result.seriesLosses === 1 ? '' : 's'}`,
      rating: result.benched || out ? null : result.rating.toFixed(2),
      rival: fresh?.rivalLine ?? null,
      goal: fresh?.goalLine ?? null,
      swing: out ? null : eventSwings(state, { season: state.seasonNumber, month: result.month ?? entry?.month ?? 0, name: result.name }).find((line) => line.orgId === (sceneOrgById.get(state.orgId)?.id ?? state.orgId))?.points ?? null,
      mvp: result.mvp ? { you: Boolean(result.mvp.you), text: `${result.mvp.you ? 'Você foi o MVP' : `MVP ${result.mvp.nick} (${result.mvp.team})`}, ${result.mvp.rating.toFixed(2)}${result.plays?.aces ? `, ${result.plays.aces} ace${result.plays.aces > 1 ? 's' : ''} seu${result.plays.aces > 1 ? 's' : ''}` : ''}` } : null,
      onBracket: state.calendar && result.bracket?.length ? () => openEvent(index) : null,
      onStats: fresh?.stats.length ? openStats : null
    };
  }

  const toneOf = (value: number, good: (value: number) => boolean, bad: (value: number) => boolean): FactRow['tone'] => (bad(value) ? 'bad' : good(value) ? 'good' : 'neutral');

  function careerRowsOf(state: PlayerCareerState, shelfNow: typeof trophies, free: boolean): FactRow[] {
    const agent = walletOf(state).agent;
    const waiting = agentsFor(state).length;
    return [
      { key: 'empresario', label: 'Empresário', value: agent ? AGENTS[agent.kind].name : 'Nenhum', meaning: agent ? `${AGENTS[agent.kind].style}. Fica com ${agentPercent(agent.kind)} do salário dos contratos que você assinar com ele.` : waiting ? `${waiting === 1 ? 'Um empresário quer' : `${waiting} empresários querem`} cuidar da sua carreira.` : 'O primeiro aparece quando você assina com um time.', ...(free ? { action: { label: 'Ver empresários', run: () => openMoney('empresario') } } : {}) },
      { key: 'titulos', label: 'Títulos', value: String(shelfNow.total), tone: shelfNow.total ? 'good' : 'neutral', meaning: shelfNow.total || shelfNow.mvps ? `${shelfNow.mvps} MVP, ${shelfNow.runnerUps} vice${shelfNow.runnerUps === 1 ? '' : 's'}, ${shelfNow.aces} ace${shelfNow.aces === 1 ? '' : 's'}.` : 'A estante ainda está vazia.', action: { label: 'Abrir sala de troféus', run: () => openTrophies() } },
      { key: 'valor', label: 'Valor de mercado', value: `US$ ${(marketValueUsd(state.overall) / 1000).toFixed(0)}k`, meaning: 'Quanto uma org pagaria pelo seu passe hoje. Sobe com o overall.' },
      { key: 'caixa', label: 'Caixa', value: `US$ ${moneyLabel(state.money ?? 0)}`, meaning: 'Sua parte das premiações e o que os acontecimentos deram ou custaram.' }
    ];
  }

  function teamRowsOf(bond: number | null, fit: typeof langFit): FactRow[] {
    const language = fit ? [{ key: 'idioma', label: 'Idioma da call', value: LANGUAGE_LABEL[fit.language], tone: (fit.penalty ? 'bad' : 'good') as FactRow['tone'], meaning: fit.penalty ? `${speaks(fit.fluency).replace(/^./, (first) => first.toUpperCase())}: os parceiros perdem ${fit.penalty} de overall em quadra. Cada campeonato ensina um pouco e a semana tem aulas.` : `${speaks(fit.fluency).replace(/^./, (first) => first.toUpperCase())}. Nada se perde na call.` }] : [];
    return bond === null ? language : [
      { key: 'elenco', label: 'Elenco', value: String(bond), fill: bond, tone: toneOf(bond, (value) => value >= 70, (value) => value < 40), meaning: 'Relação média com os parceiros. Cada um com 70 ou mais rende +1 em quadra, com 85 rende +2; abaixo de 40, −1.' },
      ...language
    ];
  }

  function imageRowsOf(state: PlayerCareerState, pressure: number): FactRow[] {
    const fans = state.fame ?? 0;
    const reputation = state.reputation ?? 50;
    return [
      { key: 'fas', label: 'Fãs', value: fans.toLocaleString('pt-BR'), tone: fans >= 20000 ? 'good' : 'neutral', meaning: fans >= 100000 ? '+2 de Mental em quadra.' : fans >= 20000 ? '+1 de Mental em quadra. Com 100 mil, +2.' : 'Títulos, MVPs e jogadas trazem fãs. Com 20 mil, +1 de Mental em quadra.' },
      { key: 'reputacao', label: 'Reputação', value: String(reputation), fill: reputation, tone: toneOf(reputation, (value) => value >= 70, (value) => value < 35), meaning: 'Sua imagem com times, imprensa e torcida. Muda com as suas escolhas nos acontecimentos.' },
      { key: 'pressao', label: 'Pressão', value: String(pressure), fill: pressure, tone: toneOf(pressure, (value) => 35 > value, (value) => value >= 80), meaning: 'Sobe com o tier, os fãs e cair cedo. Com 80 derruba a sua fase. Alivia com título, folga, família e psicólogo.' }
    ];
  }

  function lifeRowsOf(now: NonNullable<typeof life>, away: boolean): FactRow[] {
    return [
      { key: 'cabeca', label: 'Cabeça', value: String(now.mind), fill: now.mind, tone: toneOf(now.mind, (value) => mindBump(value) > 0, (value) => mindBump(value) < 0), meaning: 'A fase do momento: soma até 3 no seu Mental, ou tira. Sobe com descanso e vitória; cai com cansaço, pressão e saudade.' },
      { key: 'corpo', label: 'Corpo', value: String(now.condition), fill: now.condition, tone: toneOf(now.condition, (value) => value >= 80, (value) => value < 50), meaning: 'Cai com cansaço alto e volta com descanso. Baixo, o corpo reclama: dor e lesão.' },
      { key: 'saudade', label: 'Saudade', value: String(now.homesick), fill: now.homesick, tone: toneOf(now.homesick, (value) => away && 30 > value, (value) => value >= 70), meaning: away ? 'Cresce com o tempo longe. Com 70 tira moral. Cai com visita, amigos no time e idioma.' : 'Só sobe morando fora do seu país.' },
      { key: 'adaptacao', label: 'Adaptação', value: String(now.adaptation), fill: now.adaptation, tone: toneOf(now.adaptation, (value) => away && value >= 80, (value) => value < 50), meaning: away ? 'Cresce com as semanas, o idioma e os amigos no time.' : 'Em casa é sempre 100.' },
      away
        ? { key: 'visita', label: 'Sem visita', value: `${now.weeksSinceVisit} sem.`, meaning: 'Semanas sem ver a família. Uma visita zera.' }
        : { key: 'onde', label: 'Onde você joga', value: 'Em casa', meaning: 'Você joga no seu país.' }
    ];
  }

  function contractOf(state: PlayerCareerState): { text: string; detail: string } | null {
    if (state.loan) return {
      text: `Emprestado pela ${orgOf(state.loan.fromOrgId).name} até ${yearOfSeason(state, state.loan.until)}`,
      detail: `No fim da temporada você volta, ou sobe se brilhar.${state.contract ? ` Contrato com a base até ${yearOfSeason(state, state.contract.until)}.` : ''}`
    };
    const parent = academyParentOf(state.orgId);
    if (state.contract) return {
      text: `${parent ? `Base do ${orgOf(parent).name}, contrato` : 'Contrato'} até ${yearOfSeason(state, state.contract.until)}`,
      detail: `US$ ${state.contract.salaryUsd.toLocaleString('pt-BR')} por mês, multa de US$ ${moneyLabel(state.contract.buyoutUsd)}. Até lá só sai quem paga a multa.`
    };
    return state.orgId === 'lan-house' ? null : { text: 'Sem contrato', detail: '' };
  }

  function goToOffers() {
    const panel = document.getElementById('propostas');
    panel?.scrollIntoView({ block: 'start', behavior: 'instant' });
    panel?.focus({ preventScroll: true });
  }
</script>

<svelte:head>
  <title>Carreira de Jogador · 13a0</title>
</svelte:head>

<svelte:window on:keydown={onKey} bind:innerWidth={viewWidth} bind:innerHeight={viewHeight} />

{#if !oneScreen && !phoneBar}
<Navbar
  language={$game.language}
  theme={$game.theme}
  onLanguage={(language) => game.update((state) => ({ ...state, language }))}
  onTheme={() => game.update((state) => ({ ...state, theme: state.theme === 'dark' ? 'light' : 'dark' }))}
  onHome={() => { window.location.href = '/'; }}
/>
{/if}

<main class="shell page pc-page" class:desk={oneScreen} class:in-match={liveFixed} class:phone={phoneBar}>
  {#if !career}
    <CareerStart bind:nick onRoll={rollNick} onStart={start} />
  {:else if career.pendingDraw?.length}
    <div class="draw">
      <HubNext heading="h1" mark={{ top: 'Sorteio', big: String(career.year), bottom: 'temporada 1' }} title={`O sorteio de ${career.nick}`} facts={[ROLE_META[career.role].label, ARCHETYPES[career.archetype].label, `${career.age} anos`, countryPt(career.country)]}>
        <p slot="extra" class="hint">Escolha onde começar. Ao assinar, você toma a vaga de quem joga na sua função.</p>
      </HubNext>
      <div class="cards" style={`--options: ${Math.min(5, career.pendingDraw.length)}`}>
        {#each career.pendingDraw as option, index (option.orgId)}
          <button type="button" class="card deal" class:lan={option.kind === 'lan-house'} style={`--deal:${index * 60}ms`} on:click={() => sign(option.orgId)}>
            <OfferBanner look={offerLook(career, option.kind === 'real' ? option.orgId : 'lan-house', option.name, option.seat?.nick ?? null, $myPhoto)} label={option.academyOf ? `Base do ${option.academyOf}` : teamTierLabel(option.level)} title={option.name} />
            <span class="seat">
              {#if option.seat}Vaga de <b>{option.seat.nick}</b>{option.seat.viaRole ? ', na sua função' : ''}{:else}Sem contrato: grind por fora{/if}
            </span>
            {#if option.academyOf}<span class="seat">Sobe para o {option.academyOf} quando estiver pronto</span>{/if}
            <span class="num">{option.density} campeonatos por temporada</span>
            <span class="card-cta">{option.kind === 'real' ? 'Assinar' : 'Começar aqui'}</span>
          </button>
        {/each}
      </div>
    </div>
  {:else if career.status === 'RETIRED' && career.verdict}
    {#if retroOpen && retro}<CareerWrapped {retro} onClose={closeRetro} onNewCareer={() => { closeRetro(); askReset(); }} />{/if}
    <section class="retired">
      <div class="retired-hero">
        <div class="retired-head">
          <p class="eyebrow">{career.verdict.becameCoach ? `Virou coach aos ${career.age}` : 'Pendurou o mouse'} · {seasonSpan}</p>
          <h1 class="display">{career.nick}</h1>
          <p class="verdict">“{career.verdict.line}”</p>
          {#if farewell(career)}<p class="farewell">{farewell(career)}</p>{/if}
        </div>
        <button class="cta inline retro-btn" on:click={openRetro}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
          Ver a retrospectiva
        </button>
      </div>
      {#if retro}
        <dl class="retired-stats">
          <div><dt>Temporadas</dt><dd>{retro.seasons}</dd></div>
          <div class="gold"><dt>Títulos</dt><dd>{retro.totals.titles}</dd><small>{retro.totals.events ? Math.round((retro.totals.titles / retro.totals.events) * 100) : 0}% dos campeonatos</small></div>
          <div class:gold={retro.totals.majors > 0}><dt>Majors</dt><dd>{retro.totals.majors}</dd></div>
          <div><dt>Vices</dt><dd>{retro.totals.runnerUps}</dd>{#if retro.totals.runnerUps}<small>{runnerUpBreakdown(retro.totals.runnerUpByTier)}</small>{/if}</div>
          <div><dt>MVPs</dt><dd>{retro.totals.mvps}</dd>{#if retro.totals.majorMvps}<small>{retro.totals.majorMvps} de Major</small>{/if}</div>
          <div><dt>EVPs</dt><dd>{retro.totals.evps}</dd></div>
          <div><dt>Finais</dt><dd>{retro.totals.finalsWon}<span>/{retro.totals.finals}</span></dd></div>
          <div class:gold={retro.totals.hltvTop1 > 0}><dt>Top 1 HLTV</dt><dd>{retro.totals.hltvTop1}</dd>{#if retro.totals.bestHltv && !retro.totals.hltvTop1}<small>melhor #{retro.totals.bestHltv}</small>{/if}</div>
          <div><dt>Melhor overall</dt><dd>{retro.totals.bestOverall}</dd><small>em {retro.totals.peakYear}</small></div>
          <div><dt>Melhor rating</dt><dd>{retro.totals.bestRating.toFixed(2)}</dd><small>em {retro.totals.bestRatingYear}</small></div>
        </dl>
      {/if}
      {#if shelf.length}<CareerTrophyShelf items={shelf} />{/if}
      <div class="retired-grid">
        {#if overallCurve}
          <figure class="curve">
            <figcaption><span class="label">Overall por temporada</span><span>pico <b>{overallCurve.peak.value}</b></span></figcaption>
            <svg viewBox="0 0 340 80" preserveAspectRatio="none" role="img" aria-label={`Curva de overall: ${overallCurve.values.join(', ')}`}>
              <polyline points={overallCurve.line} fill="none" stroke="var(--accent)" stroke-width="3" vector-effect="non-scaling-stroke" />
              <circle cx={overallCurve.peak.x} cy={overallCurve.peak.y} r="4" fill="var(--accent)" />
            </svg>
            {#if retro}<div class="curve-years"><span>{retro.from}</span><span>{retro.to}</span></div>{/if}
          </figure>
        {/if}
        <div class="trajectory">
          <p class="label">Trajetória</p>
          <ol>
            {#each retro?.eras ?? [] as era (era.orgId + era.from)}
              <li class:top={era.level <= 1}>
                <span class="tr-badge"><TeamBadge id={era.orgId} name={era.orgName} size="sm" /></span>
                <span class="tr-name"><b>{era.orgName}</b><small>{teamTierLabel(era.level)}{era.majors.length ? ` · ${era.majors.length} Major${era.majors.length > 1 ? 's' : ''}` : ''}</small></span>
                <span class="tr-titles" class:has={era.titles > 0}>{era.titles ? `${era.titles} título${era.titles > 1 ? 's' : ''}` : 'sem título'}</span>
                <span class="num">{era.from === era.to ? era.from : `${era.from}–${era.to}`}</span>
              </li>
            {/each}
          </ol>
        </div>
      </div>
      {#if retro?.majorTitles.length}
        <section class="major-shelf" aria-label="Majors">
          <p class="label">Majors</p>
          <ul>
            {#each retro.majorTitles as major (major.name + major.year)}
              <li><b>{major.name.replace(/\s\d{4}$/, '')}</b><span>{major.year}{major.mvp ? ' · MVP' : ''}</span></li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if retro?.titlesByYear.length}
        <section class="titles-years" aria-label="Títulos ano a ano">
          <p class="label">Títulos ano a ano</p>
          <div class="ty-list">
            {#each [...retro.titlesByYear].reverse() as year (year.year)}
              <details class="ty-year" class:major={year.titles.some((title) => title.tier === 'Major')}>
                <summary>
                  <span class="ty-y">{year.year}</span>
                  <span class="ty-team">{year.orgName}</span>
                  <span class="ty-count">{year.titles.length} título{year.titles.length > 1 ? 's' : ''}</span>
                  <span class="ty-chips">
                    {#each Object.entries(year.titles.reduce((acc, title) => ({ ...acc, [title.tier ?? 'C']: (acc[title.tier ?? 'C'] ?? 0) + 1 }), {} as Record<string, number>)) as [tier, count] (tier)}
                      <i class="tier-{tier}">{count}× {TIER_LABEL[tier as EventTier] ?? tier}</i>
                    {/each}
                  </span>
                </summary>
                <ul>
                  {#each year.titles as title (title.name)}
                    <li class:major={title.tier === 'Major'}><span>{title.name}</span>{#if title.mvp}<b>MVP</b>{/if}</li>
                  {/each}
                </ul>
              </details>
            {/each}
          </div>
        </section>
      {/if}
      {#if career.history.length}
        <section class="retired-seasons" aria-label="Temporada a temporada">
          <p class="label">Temporada a temporada</p>
          <div class="season-table" role="table" aria-label="Temporada a temporada">
            <div class="st-row st-head" role="row">
              <span role="columnheader">Ano</span><span role="columnheader">Time</span><span role="columnheader">Rating</span><span role="columnheader">HLTV</span><span role="columnheader">Títulos</span><span role="columnheader">MVPs</span><span role="columnheader">Destaque</span>
            </div>
            {#each career.history as log (log.seasonNumber)}
              {@const majorTitles = log.tournaments.filter((result) => result.placement === 'Campeão' && result.tier === 'Major').length}
              {@const mvpAll = log.tournaments.filter((result) => result.mvp?.you).length}
              {@const mvpMajor = log.tournaments.filter((result) => result.mvp?.you && result.tier === 'Major').length}
              <div class="st-row" role="row" class:st-gold={log.hltvRank === 1 || majorTitles > 0}>
                <span class="st-year" role="cell">{log.year}</span>
                <span class="st-team" role="cell"><TeamBadge id={log.orgId} name={log.orgName} size="sm" /><b>{log.orgName}</b></span>
                <span class="st-rating" role="cell" class:hot={log.seasonRating >= 1.2} class:good={log.seasonRating >= 1.08 && log.seasonRating < 1.2} class:low={log.seasonRating < 0.98}>{log.seasonRating.toFixed(2)}</span>
                <span class="st-hltv" role="cell">{#if log.hltvRank}<span class="st-rank" class:top1={log.hltvRank === 1} class:top20={log.hltvRank > 1 && log.hltvRank <= 20}>#{log.hltvRank}</span>{:else}<span class="st-dim">fora</span>{/if}</span>
                <span class="st-num" role="cell"><span class="st-cap">Títulos</span>{#if log.titles}<b>{log.titles}</b>{#if majorTitles}<span class="award award-major small">{majorTitles} Major</span>{/if}{:else}<span class="st-dim">0</span>{/if}</span>
                <span class="st-num" role="cell"><span class="st-cap">MVPs</span>{#if mvpAll}<b>{mvpAll}</b>{#if mvpMajor}<span class="award award-major small">{mvpMajor} de Major</span>{/if}{:else}<span class="st-dim">0</span>{/if}</span>
                <span class="st-badges" role="cell">
                  {#if log.hltvRank === 1}<span class="award award-major small">Melhor do mundo</span>{/if}
                  {#if log.rookie?.you}<span class="award small">Rookie of the Year</span>{/if}
                  {#if log.hltvRank !== 1 && !log.rookie?.you}<span class="st-dim">·</span>{/if}
                </span>
              </div>
            {/each}
          </div>
        </section>
      {/if}
      {#if retro?.topPlays.length}
        <section class="retired-plays" aria-label="Melhores jogadas">
          <p class="label">Melhores jogadas</p>
          <ol class="play-reel">
            {#each retro.topPlays as play, playIndex (playIndex)}
              <li>
                <span class="tag" class:gold={play.kind === 'ace' || play.kind === 'comeback'} class:major={play.kind === 'clutch' && (play.against ?? 1) >= 3}>{PLAY_LABEL(play)}</span>
                <span class="pr-where"><b>{play.map}</b> · round {play.round} · vs {play.opponent}</span>
                <span class="pr-event">{play.event} · {play.year}</span>
              </li>
            {/each}
          </ol>
        </section>
      {/if}
      <button class="cta" on:click={askReset}>Começar nova carreira</button>
    </section>
  {:else}
    <div class="central">
      {#snippet careerMenu()}
          <div class="menu">
            <button class="icon-btn" aria-label="Opções da carreira" aria-expanded={menuOpen} aria-haspopup="menu" on:click={() => (menuOpen = !menuOpen)}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></svg>
            </button>
            {#if menuOpen}
              <div class="menu-pop" role="menu">
                <button role="menuitem" on:click={() => { menuOpen = false; openMySheet(); }}>Ver minha carta</button>
                {#if phoneBar}<button role="menuitem" on:click={() => { menuOpen = false; openScout(); }}>Buscar jogador ou time</button>{/if}
                {#if oneScreen || phoneBar}
                  <label class="menu-row"><span>Idioma</span>
                    <select value={$game.language} on:change={(event) => { const language = event.currentTarget.value as typeof $game.language; game.update((state) => ({ ...state, language })); }}>
                      <option value="pt-BR">PT-BR</option><option value="es">ES</option><option value="en">EN</option>
                    </select>
                  </label>
                  <button role="menuitem" on:click={() => game.update((state) => ({ ...state, theme: state.theme === 'dark' ? 'light' : 'dark' }))}>{$game.theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}</button>
                  <a role="menuitem" href="/changelog">O que mudou no jogo</a>
                {/if}
                {#if hubOpen}
                  <button role="menuitemcheckbox" class="menu-row" aria-checked={help.tips} on:click={toggleTips}><span>Dicas do coach</span><b>{help.tips ? 'Ligadas' : 'Desligadas'}</b></button>
                  <button role="menuitem" on:click={openTour}>Ver o tutorial{help.tutorialSeen ? ' de novo' : ''}</button>
                {/if}
                {#if phoneBar}<a role="menuitem" href="/">Voltar ao início do site</a>{/if}
                <button role="menuitem" class="danger" on:click={askReset}>Apagar e começar outra carreira</button>
              </div>
            {/if}
          </div>
      {/snippet}
      {#if !livePhone}
      <header class="topline">
        {#if oneScreen}<a class="home" href="/" aria-label="Início do cs13a0"><img src="/brand/cs13a0-wordmark.png" alt="" /></a>{/if}
        <div class="who">
          {#if career.orgId !== 'lan-house'}<TeamBadge id={career.orgId} name={orgOf(career.orgId).name} size="lg" />{/if}
          <div>
            <h1 class="display nick">{career.nick}</h1>
            <p class="sub" title={`${agePhase(career.age).label}: ${agePhase(career.age).detail}`}>{ARCHETYPES[career.archetype].label}, {career.age} anos<span class="from">, {countryPt(career.country)}</span></p>
          </div>
        </div>
        {#if oneScreen}
          <dl class="purse">
            {#each deskFacts as fact (fact.key)}
              <div title={fact.title}><dt>{fact.label}</dt><dd>{#if fact.run}<button type="button" on:click={fact.run}>{fact.value}</button>{:else}{fact.value}{/if}</dd></div>
            {/each}
          </dl>
        {/if}
        {#if !oneScreen}{#if moneyFree}<button type="button" class="cash open" title="Abrir meu dinheiro" on:click={() => openMoney()}><span>Caixa</span><b>US$ {moneyLabel(career.money ?? 0)}</b></button>
          {:else if phoneBar}<p class="cash" title="O que você já juntou"><span>Caixa</span><b>US$ {moneyLabel(career.money ?? 0)}</b></p>{/if}{/if}
        <div class="rail-tools">
          <button class="rail-search" on:click={() => openScout()} aria-label="Buscar jogador ou time">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <span>{oneScreen && viewWidth < 1500 ? 'Buscar' : 'Buscar jogador ou time'}</span>
          </button>
          <button class="rail-world" on:click={() => openWorld()} title="Ranking de times, top jogadores, trocas e campeonatos do mundo">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.7 2.6 15.3 0 18M12 3c-2.6 2.7-2.6 15.3 0 18" /></svg>
            <span>Mundo</span>
          </button>
          {@render careerMenu()}
        </div>
      </header>
      {/if}

      {#if calling.length && !phone}<AgentCall floating kinds={calling} onOpen={() => openMoney('empresario')} onLater={() => career && (career = seeAgents(career))} />{/if}
      {#if eventError}
        <div class="alert" role="alert">
          <b>Campeonato não abriu</b>
          <span>{eventError}</span>
          {#if currentEntry}<button class="secondary-btn" on:click={() => currentEntry && enterEvent(currentEntry.index)}>Tentar de novo</button>{/if}
        </div>
      {/if}

      {#snippet arc()}
        {#if arcNow && currentEntry && (arcNow.phase !== 'normal' || arcNow.study > 0)}
          <button type="button" class="arc-line" aria-expanded={arcHelp} on:click={() => (arcHelp = !arcHelp)}>
            {#if arcNow.phase !== 'normal'}<span class="phase-{arcNow.phase}">Fase {arcNow.phase} do time</span>{/if}
            {#if career && underHype(career)}<span class="study">Cobrança de Fenômeno: ano {career.seasonNumber} de {PHENOM.seasons}</span>{/if}
            {#if arcNow.study > 0}<span class="study">Rivais estudando vocês: +{arcNow.study.toLocaleString('pt-BR')}</span>{/if}
          </button>
          {#if arcHelp}<p class="arc-help">{#if career && underHype(career)}{hypeTip()}{#if arcNow.phase !== 'normal'}{' '}{phaseTip(arcNow)}{/if}{#if arcNow.study > PHENOM.study}{' '}{studyTip(arcNow.study)}{/if}{:else}{phaseTip(arcNow)}{/if}{#if !(career && underHype(career)) && arcNow.study > 0}{' '}{studyTip(arcNow.study)}{/if}</p>{/if}
        {/if}
      {/snippet}
      {#if top && desk && !career.calendar}
        <HubSeason top={deciding ? { ...top, cta: null } : top} entries={closedYear} current={-1} nameOf={eventName} placeOf={entryPlace} factsOf={(entry) => [eventTierLabel(entry.tier, currentLevel)]} onRival={openOpponent} modes={[]} mode="" onMode={() => {}}>
          <svelte:fragment slot="report">
            {#if lastLog && yearSwing}
              <div class="year-swing"><p aria-label={`Overall de ${yearSwing.start} para ${yearSwing.end}`}><span>{yearSwing.start}</span><svg width="26" height="18" viewBox="0 0 56 40" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true"><path d="M2 20h46M34 6l14 14-14 14" /></svg><b class={yearSwing.end > yearSwing.start ? 'cx-good' : yearSwing.end < yearSwing.start ? 'cx-bad' : ''}>{yearSwing.end}</b></p><div><b>Seu {lastLog.year}</b><span>Rating {lastLog.seasonRating.toFixed(2)}, {lastLog.titles ? `${lastLog.titles} ${lastLog.titles > 1 ? 'títulos' : 'título'}` : 'sem título'}</span></div></div>
            {/if}
          </svelte:fragment>
        </HubSeason>
      {:else if top && desk && career.calendar}
        <HubSeason {top} entries={career.calendar} current={currentEntry ? career.calendar.indexOf(currentEntry) : career.calendar.length - 1} paused={Boolean(currentEntry && career.liveEvent?.eventIndex === currentEntry.index)} nameOf={eventName} placeOf={entryPlace} factsOf={entryFacts} onRival={openOpponent} onOpen={openEvent} modes={PLAY_MODE_OPTIONS} mode={playMode} onMode={setPlayMode}>
          <svelte:fragment slot="extra">{@render arc()}</svelte:fragment>
          <svelte:fragment slot="report">{#if report && lastEventReport}<HubReport {...report} desk />{/if}</svelte:fragment>
        </HubSeason>
      {:else if top && !phone}
        <HubNext {...top} onRival={openOpponent}>
          <svelte:fragment slot="extra">{@render arc()}</svelte:fragment>
          <svelte:fragment slot="report">
            {#if report}<HubReport {...report} />{/if}
          </svelte:fragment>
        </HubNext>
      {/if}

      {#snippet you()}
        {#if myPlayer && career}
          <div class="self">
            <HubPlayer player={myPlayer} marks={marksOf(myMarks, myPlayer.nickname)} fire={onFire(heatNow)} roleLabel={ROLE_SHORT[career.role]} profile={myCardInfo?.(myPlayer) ?? null} caption={myCardInfo ? '' : `Você, ${career.age} anos`} trained={career.trained ?? null} honors={honorsFor(honorIndex, career.nick)} notice={cardNotice?.id === myPlayer.id ? cardNotice : null} onNoticeClose={dismissNotice} onOpen={openMySheet} phase={agePhase(career.age).label} gains={evolving.map((item) => `${item.label} ${signed(item.bonus)}`)} onEvolution={() => (evoOpen = true)} {indicators} desk={oneScreen} onFile={() => (fileOpen = true)} {bodyDoor} {phone}>
              {#if phone && coachView && !deciding}<HubCoach coach={coachView} kind="row" tip={tipNow} onTalk={talkCoachCard} />{/if}
            </HubPlayer>
            {#if desk || phone}
              <HubGoals {phone} state={career} {goal} crisis={crisisLine(career)} teamName={orgOf(career.orgId).name} tight={viewHeight < (canPickGoal(career) ? 990 : 925)} onPick={(aim) => career && (career = pickGoal(career, aim))} onOpen={() => (goalsOpen = true)} />
            {:else}
            {#if goal && !live && !career.pendingOffers}<HubGoal {goal} crisis={crisisLine(career)} teamName={orgOf(career.orgId).name} />{/if}
            {#if !live && !career.pendingOffers}<HubAim state={career} onPick={(aim) => career && (career = pickGoal(career, aim))} />{/if}
            {/if}
            {#if (live && !liveDesk) || (deciding && !desk && !phone)}{@render file()}{/if}
          </div>
        {/if}
      {/snippet}
      {#snippet file(sheet = false)}
        {#if career}
          <HubTabs career={sheet ? careerRows.filter((row) => row.key !== 'titulos') : careerRows} team={teamRows} image={imageRows} shape={career ? { values: traitsOf(career), ...profileOf(career) } : null} home={lifeRows} coach={coachView} onCoach={talkCoachCard} {rungs} teamName={orgOf(career.orgId).name} teamId={career.orgId} fans={fanRows} contract={contractLine} guide={TIER_GUIDE.map((item) => ({ label: item.label, about: item.about, here: teamTierLabel(currentLevel) === item.label }))} seat={currentSeat ? { nick: currentSeat.nick, went: seatMove?.toName ?? null, open: () => currentSeat && openScout(currentSeat.nick) } : null} seasons={career.history.slice(-4).map((log) => ({ key: log.seasonNumber, year: log.year, org: log.orgName, orgId: log.orgId, rating: log.seasonRating.toFixed(2), from: seasonSwing(log).start, to: log.overallAfter, titles: log.titles })).reverse()} tactics={career.calendar ? playbook : undefined} />
        {/if}
      {/snippet}
      {#snippet playbook()}{#if career}<HubPlaybook {career} language={$game.language} rivals={nextField.filter((team) => !team.isUser).slice(0, 3)} onChange={(next) => (career = next)} />{/if}{/snippet}

      {#snippet team()}{#if career}<HubSquad teamName={orgOf(career.orgId).name} call={callLine} mates={squadMates} marks={myMarks} roleOf={(player) => ROLE_SHORT[player.role as PlayerRole] ?? ''} profileOf={myCardInfo} {arrivals} honorsOf={(nick) => honorsFor(honorIndex, nick)} notice={cardNotice} onNoticeClose={dismissNotice} onOpen={openMateSheet} onChat={chat} tired={mateTired && !mateTired.done ? { id: mateTired.id, help: () => (bodyOpen = true) } : null} actions={squadActions} {desk} {phone} coach={coachView} coachTip={tipNow} coachSaid={coachLine} tips={help.tips} onCoach={talkCoachCard} onTips={toggleTips} />{/if}{/snippet}
      {#snippet week()}{#if career}<HubWeek {career} {outlook} levels={myPlayer} doors={live ? [] : routineDoors(career)} onDoor={(view) => (routineOpen = view)} maps={myMaps} notice={mapNews} line={weekLine} chips={weekChips} coachLine={desk || phone ? null : coachLine} onTrain={trainFree} onCard={chooseWeek} onStance={chooseStance} onStudy={studyReady ? () => (studyOpen = true) : null} studied={studiedNow} low={weekShared} onMap={doTrainMap} {desk} {phone} tip={help.tips && !(desk && viewHeight < (mapNews ? 1120 : 1000) + (weekShared ? 0 : 120)) ? trainTip(fatigue) : null}>{#snippet foot()}{#if desk && deskTabs && coachView}<HubCoach coach={coachView} kind="line" tip={tipNow} said={coachLine} onTalk={talkCoachCard} />{/if}{/snippet}</HubWeek>{/if}{/snippet}
      {#snippet ranks()}{#if career}<HubRanking state={career} hot={hotNow} teamName={orgOf(career.orgId).name} tierLabel={teamTierTitle(currentLevel)} {climb} onTeam={openOpponent} desk={desk || phone} />{/if}{/snippet}
      {#snippet worldLinks()}
        <div class="world-links" role="group" aria-label="Abrir uma parte do Mundo">
          {#each WORLD_LINKS as link (link.label)}<button type="button" class="cx-btn" on:click={() => openWorld(link.tab, null, link.board)}>{#if worldNow}<span><b>{link.label}</b><small>{worldNow[link.label]}</small></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>{:else}{link.label}{/if}</button>{/each}
        </div>
      {/snippet}
      {#snippet rivals()}<HubRivals rivals={rivalList} old={career ? oldRivals(career) : []} friends={friendList} canPlay={career ? canPlayTogether(career) : false} onPlay={playWithFriend} onDuo={toggleDuo} line={friendLine} onTeam={openOpponent} desk={desk || phone} />{/snippet}
      {#snippet world()}{#if career}<HubNews state={career} onNews={(key) => openWorld('noticias', key ?? null)} prospects={turnProspects} market={turnMarket} {desk} />{/if}{/snippet}

      {#snippet yearSummary(part: 'all' | 'top' | 'notes' = 'all')}{#if career && lastLog && yearSwing && !career.calendar}
        <HubYear {part} nick={career.nick} photo={nickPhoto(career.nick, true)} team={{ id: lastLog.orgId, name: lastLog.orgName }} rank={lastLog.hltvRank ?? null} year={lastLog.year} from={yearSwing.start} to={yearSwing.end} rating={lastLog.seasonRating} titles={lastLog.titles} notes={yearNotes} onNews={(key) => openWorld('noticias', key)} places={closedYear.map((entry) => ({ name: eventName(entry.name), label: entryPlace(entry)?.label ?? '', key: entryPlace(entry)?.key ?? '' }))} onTop={lastLog.hltvTop?.length ? () => openTrophies('premios') : null} onRetire={deciding ? null : askRetire} best={desk && viewHeight >= 1000 && yearNotes.filter((note) => !note.world).length <= 6 ? (lastLog.hltvTop ?? []).slice(0, 6).map((player) => ({ nick: player.nick, team: player.team, note: player.points ? `${Math.round(player.points).toLocaleString('pt-BR')} pts` : player.rating?.toFixed(2) ?? '', you: Boolean(player.you) })) : []} {desk} />
      {/if}{/snippet}
      {#snippet market()}{#if career?.pendingOffers}<HubOffers title={offersTitle(career)} sub={offerSub} offers={offerCards(career, $myPhoto)} note={walletOf(career).agent ? `Seu empresário fica com ${agentPercent(walletOf(career).agent!.kind)} do salário do contrato que você assinar.` : undefined} onRetire={askRetire} {desk} {phone} />{/if}{/snippet}
      {#snippet year()}
          {#if career?.calendar}
            <HubCalendar size={phone ? 99 : wide ? 12 : 7} paceNote={phone ? PACE_NOTE[playMode] : ''} paused={Boolean(currentEntry && career.liveEvent?.eventIndex === currentEntry.index)} entries={career.calendar} current={currentEntry ? career.calendar.indexOf(currentEntry) : career.calendar.length - 1} title={`Temporada ${career.seasonNumber}`} count={`${career.calendar.length - qualifierCount} campeonatos${qualifierCount ? ` e ${qualifierCount} ${qualifierCount === 1 ? 'qualificatória' : 'qualificatórias'}` : ''}`} tierOf={(entry) => entryFacts(entry)[0]} nameOf={eventName} placeOf={entryPlace} modes={PLAY_MODE_OPTIONS} mode={playMode} onMode={setPlayMode} onOpen={openEvent} />
          {/if}
      {/snippet}

      {#snippet deskDialogs()}{#if career}
        {#if fileOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (fileOpen = false)}>
            <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="file-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow">Ficha completa</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (fileOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              {#if coachLine}<p class="modal-note" role="status"><b>Coach:</b> {coachLine}</p>{/if}
              <FileHero nick={career.nick} photo={nickPhoto(career.nick, true)} overall={career.overall} team={{ id: career.orgId, name: orgOf(career.orgId).name }} role={ROLE_META[career.role].label} age={career.age} country={countryPt(career.country)} flag={flagOf(career.country)} stats={fileStats} cups={fileCups} onRoom={() => openTrophies()} language={$game.language} />
              {@render file(true)}
            </div>
          </div>
        {/if}

        {#if goalsOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (goalsOpen = false)}>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="goals-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="goals-title">Suas metas em {career.year}</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (goalsOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              {#if goal}<HubGoal {goal} crisis={crisisLine(career)} teamName={orgOf(career.orgId).name} />{/if}
              <HubAim state={career} onPick={(aim) => career && (career = pickGoal(career, aim))} />
            </div>
          </div>
        {/if}
      
        {#if bodyOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (bodyOpen = false)}>
            <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="body-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="body-title">Corpo e staff</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (bodyOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <HubBody {career} teamName={orgOf(career.orgId).name} onChange={(next) => (career = next)} />
            </div>
          </div>
        {/if}

        {#if bondOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (bondOpen = false)}>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="bond-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="bond-title">Entrosamento do elenco</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (bondOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <HubBond {career} teamName={orgOf(career.orgId).name} />
            </div>
          </div>
        {/if}

        {#if routineOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (routineOpen = null)}>
            <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="routine-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="routine-title">{ROUTINE_TITLE[routineOpen]}</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (routineOpen = null)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <HubRoutine {career} view={routineOpen} onChange={(next) => (career = next)} onClose={() => (routineOpen = null)} />
            </div>
          </div>
        {/if}

        {#if turnOpen}
          <div class="modal-backdrop on-top" class:sheet={phone} role="presentation">
            <div class="modal" role="dialog" aria-modal="true" aria-label="Virada do elenco" use:focusInside>
              <SquadTurnCall {career} onChange={(next) => (career = placeFriends(next))} />
            </div>
          </div>
        {/if}
        {#if moneyOpen}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (moneyOpen = false)}>
            <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="money-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="money-title">Meu dinheiro</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (moneyOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <HubMoney {career} start={moneyTab} onChange={(next) => (career = next)} />
            </div>
          </div>
        {/if}
        {#if bargainOffer}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (bargain = null)}>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="bargain-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="bargain-title">Negociar com {bargainOffer.orgName}</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (bargain = null)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <HubBargain {career} offer={bargainOffer} onAsk={askFor} />
            </div>
          </div>
        {/if}

        {#if coachOpen && coachView}
          <div class="modal-backdrop" class:sheet={phone} role="presentation" on:click|self={() => (coachOpen = false)}>
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="coach-title" use:focusInside>
              <header class="modal-head">
                <span class="eyebrow" id="coach-title">Coach {coachView.name}</span>
                <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (coachOpen = false)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
              </header>
              <p class="coach-said" role="status">{coachLine}</p>
              <p class="modal-note">{talksLeft === 0 ? 'Foi a última conversa desta temporada.' : talksLeft === 1 ? 'Falta 1 conversa nesta temporada.' : `Faltam ${talksLeft} conversas nesta temporada.`}</p>
              {#if asked.length && freeBlocks > 0}<button class="cta" on:click={() => { coachOpen = false; showPhone('treino'); }}>Ir para o treino</button>{/if}
            </div>
          </div>
        {/if}
      {/if}{/snippet}

      {#snippet walk()}
        {#if bracketPath.length}
          <ol class="path" aria-label="Sua caminhada no campeonato">
            {#each bracketPath as step}
              <li class="step step-{step.status}" aria-current={step.status === 'live' ? 'step' : undefined}>
                <span class="step-stage">{step.label}</span>
                <b class="step-opp">{step.opponent ? `vs ${step.opponent}` : step.status === 'out' ? 'Fora' : 'A definir'}</b>
                <span class="step-state">{step.status === 'won' ? `Venceu ${step.score}` : step.status === 'lost' ? `Perdeu ${step.score}` : step.status === 'live' ? `Agora · ${step.score}` : step.status === 'out' ? 'Eliminado antes' : 'Próxima fase'}</span>
              </li>
            {/each}
          </ol>
        {/if}
      {/snippet}
      {#snippet callResult()}{#if callOutcome}
        <section class="outcome" class:lost={!callOutcome.won} use:scrollToPanel aria-label={L('Resultado da sua escolha', 'Result of your choice', 'Resultado de tu elección')}>
          <span class="eyebrow">{L('Sua escolha', 'Your choice', 'Tu elección')} · {callOutcome.text}</span>
          <p class="outcome-line">{callOutcome.won ? L('Round ganho', 'Round won', 'Ronda ganada') : L('Round perdido', 'Round lost', 'Ronda perdida')}</p>
          <div class="tale">
            <p class="read-line read-{callOutcome.quality}"><b>{say(CHOICE_LABEL[callOutcome.quality], $game.language)}</b><span>{callOutcome.verdict}{#if callOutcome.coach}{` ${callOutcome.coach}`}{/if}</span></p>
            {#if callOutcome.happened.length}<p class="read-line"><b>{L('No round', 'In the round', 'En la ronda')}</b><span>{callOutcome.happened.join(' ')}</span></p>{/if}
          </div>
          {#if callOutcome.quote}<p class="outcome-quote"><b>{callOutcome.quote.who}:</b> “{callOutcome.quote.text}”</p>{/if}
          {#if !livePhone}<button class="outcome-btn" on:click={continueAfterCall}>{L('Continuar', 'Continue', 'Continuar')}</button>{/if}
        </section>
      {/if}{/snippet}
      {#snippet vetoPanel()}{#if vetoNow && career && live && liveUserSeries}
        {@const pool = [...vetoNow.available, ...vetoNow.steps.map((step) => step.mapId)]}
        <VetoBoard available={vetoNow.available} steps={vetoNow.steps} turnTeamId={live.userTeamId} myTeamId={live.userTeamId} action={vetoNow.action} language={$game.language}
          teamNames={{ [liveUserSeries.config.teamA.id]: liveUserSeries.config.teamA.name, [liveUserSeries.config.teamB.id]: liveUserSeries.config.teamB.name }}
          familiarity={Object.fromEntries(mapProfile(career.orgId, career.year, pool, career.mapTraining ?? {}).map((rating) => [rating.mapId, rating.score]))}
          notes={vetoNotesOf(career, pool, $game.language)} onAction={pickVeto} />
      {/if}{/snippet}
      {#snippet callPanel()}{#if clutch && board}
          {@const facts = clutch.facts}
          <section class="clutch" class:inside={Boolean(clutch.cut)} class:talk={Boolean(clutch.coach && coachView)} use:scrollToPanel aria-label={L('Sua escolha neste round', 'Your choice this round', 'Tu elección en esta ronda')}>
            {#if !liveFixed}
            <div class="board" aria-label={L('Situação do round', 'Round situation', 'Situación de la ronda')}>
              <span class="side-cell left"><b class="side side-{board.left.side}">{sideLabel(board.left.side)}</b><span class="money">{sayMoney(board.left.money, $game.language)}</span></span>
              <span class="label">R{clutch.roundNumber} · {board.mapName} · {board.stakes}</span>
              <span class="side-cell right"><span class="money">{sayMoney(board.right.money, $game.language)}</span><b class="side side-{board.right.side}">{sideLabel(board.right.side)}</b></span>
            </div>
            {/if}
            <div class="clutch-q">
              <p class="eyebrow">{clutch.free ? L('Call do IGL', 'IGL call', 'Call del IGL') : L('Sua escolha', 'Your choice', 'Tu elección')}{#if board.pressing}{` · ${board.stakes}`}{/if}</p>
              <h2 class="display">{clutch.situation.text}</h2>
              <p class="clutch-now">
                {#if clutch.cut}
                  <b class:planted={facts.planted}>{facts.planted ? `${L('C4 explode em', 'C4 explodes in', 'La C4 explota en')} ${clockText(facts.left)}` : `${clockText(facts.left)} ${L('no relógio', 'on the clock', 'en el reloj')}`}</b>
                  <span>{facts.us} {L('contra', 'against', 'contra')} {facts.them}</span>
                  {#if facts.alive}<span>{gunName(facts.gunModel)}{facts.armor ? '' : L(', sem colete', ', no armor', ', sin chaleco')}</span>{:else}<span class="down">{L('Você caiu, o time espera a sua call', 'You are down, the team waits for your call', 'Caíste, el equipo espera tu call')}</span>{/if}
                {:else}
                  <b>{L('Antes do round', 'Before the round', 'Antes de la ronda')}</b>
                  {#if facts.gun && facts.gunPrice >= 1000}<span>{gunName(facts.gunModel)} {L('na mão', 'in hand', 'en la mano')}</span>{/if}
                {/if}
                {#if !(livePhone && clutch.cut)}<span>{L('Você tem', 'You have', 'Tienes')} {sayMoney(facts.money, $game.language)}</span>{/if}
                {#if clutch.cut && facts.scene && facts.alive}
                  {#if isGenerated(clutch.situation.id) && facts.scene.place && !clutch.situation.text.includes(placeText(facts.scene.place, $game.language, 'em'))}<span>{placeText(facts.scene.place, $game.language, 'em')}</span>{/if}
                  <span>{facts.scene.hp} {L('de vida', 'HP', 'de vida')}</span>
                  <span>{facts.scene.mine.length ? nadeLine(facts.scene.mine) : L('sem granada', 'no nades', 'sin granadas')}</span>
                {/if}
              </p>
              {#if (!liveFixed || livePhone) && clutch.kills.length}
                <p class="clutch-kills">{#each livePhone ? clutch.kills.slice(-2) : clutch.kills as kill}<span class:up={kill.killerSide === clutchSide}>{kill.killerName} <i aria-hidden="true">›</i> {kill.victimName}</span>{/each}</p>
              {/if}
              <dl class="known" aria-label={L('O que você sabe agora', 'What you know now', 'Lo que sabes ahora')}>{#each clutch.known as fact (fact.label)}<div><dt>{fact.label}</dt><dd>{fact.value}</dd></div>{/each}</dl>
              {#if clutch.coach && coachView}<p class="clutch-coach"><b>{coachView.name}{L(', na pausa', ', in the timeout', ', en la pausa')}:</b> “{clutch.situation.alternatives[clutch.coach.choice].text}”</p>{/if}
            </div>
            <div class="calls" class:two={clutch.situation.alternatives.length === 2}>
              {#each clutch.situation.alternatives as alternative, index}
                <button class="call" on:click={() => pick(index as 0 | 1 | 2)}>
                  <span class="risk risk-{clutch.options[index].type}">{say(PLAY_TYPE[clutch.options[index].type], $game.language)}</span>
                  <b>{alternative.text}</b>
                  {#if alternative.note}<small class="call-note">{alternative.note}</small>{/if}
                </button>
              {/each}
            </div>
            {#if !livePhone}
            <div class="clutch-foot">
              {#if !liveFixed}
                {@render callModePick()}
              {/if}
              <button class="link-btn" on:click={skipClutch}>{L('Pular e deixar o time decidir', 'Skip and let the team decide', 'Saltar y dejar que decida el equipo')}</button>
            </div>
            {/if}
          </section>
      {/if}{/snippet}
      {#snippet timeoutBtn(look = 'link-btn', short = false)}{#if timeoutNow}
        <button type="button" class="{look} timeout-btn" disabled={timeoutNow !== 'ready' || Boolean(over)} title="Um por half. Vale antes do próximo round: ajuda o time e corta o embalo deles." on:click={askTimeout}>{short ? (timeoutNow === 'ready' ? 'Timeout' : timeoutNow === 'asked' ? 'Pedido' : 'Já usado') : timeoutNow === 'ready' ? 'Pedir timeout' : timeoutNow === 'asked' ? 'Timeout pedido' : 'Timeout já usado'}</button>
      {/if}{/snippet}
      {#snippet callModePick(look = '')}
        <label class="auto {look}" title="As que você não decide saem sozinhas, no seu estilo: {STYLE[autoProfile]}">
          <span>{L('Você decide', 'You decide', 'Tú decides')}</span>
          <select value={callMode} on:change={setCallMode}>{#each CALL_MODES as mode (mode.value)}<option value={mode.value}>{say(mode.label, $game.language)}</option>{/each}</select>
        </label>
      {/snippet}
      {#snippet matchDay()}
        {#if career && live && dayView && dayNow && dayLog}
          {#if stageBanner && liveStage}<p class="day-banner" role="status">{stageBanner}</p>{/if}
          {#key dayOn}
            <EventDay tides={tidesActive(career.seed, career.seasonNumber)} news={eventNews} onSign={pickQueue} view={dayNow} log={dayLog} us={{ id: career.orgId, name: orgOf(career.orgId).name }} them={dayView.them} teamId={live.userTeamId} phase={dayView.phase} finding={dayView.finding} others={dayView.others} mates={dayView.mates} skills={dayView.skills} foe={dayView.foe}
              body={{ fatigue, mental: myPlayer?.mental ?? 0, phase: mentalPhase, pending: Object.values(days).reduce((sum, log) => sum + (log.later?.fatigue ?? 0), 0) }}
              stages={liveStage ? [...MAJOR_STEPS.map((key) => ({ label: STAGE_NAME[key], now: key === liveStage && !dayPlayoffs, done: MAJOR_STEPS.indexOf(key) < MAJOR_STEPS.indexOf(liveStage!) || (key === liveStage && dayPlayoffs) })), { label: 'Playoffs', now: dayPlayoffs, done: false }] : []}
              home={homeClock(career, career.calendar?.[liveIndex], dayNow.games.find((game) => game.mine)?.start ?? dayNow.now)}
              language={$game.language} go={!livePhone} onPick={pickDayChoice} onSleep={pickNight} onNoise={pickHeadset} onMedia={doMedia} shown={dayView.shown} onAct={doDayAct} onGo={goToMatch} onGame={openSeriesSheet} lineups={dayView.lineups} ranking={liveStage ? ranks : null} world={liveStage ? world : null} />
          {/key}
        {/if}
      {/snippet}
      {#snippet cast()}
        {#if dayOpen}
          <div class="day-slot">{@render matchDay()}</div>
        {:else if ending && over}
          <EventOver {...ending.view} cta={livePhone ? null : over.cta} />
        {:else if castTeams && viewerSeries}
          {#key viewerSeries.id}
            <LiveCast
              series={viewerSeries}
              mine={castTeams.mine}
              us={castTeams.us}
              them={castTeams.them}
              activeMap={viewerActiveMap}
              visibleRounds={viewerRounds}
              finished={viewerFinished}
              delay={resolving ? CALL_PACE.after : openRound ? CALL_PACE.before : SPEED_DELAYS[speed]}
              beat={resolving ? CALL_BEAT.after : openRound ? CALL_BEAT.before : 0}
              timed
              open={openRound}
              board={castBoard}
              decisionOpen={Boolean((clutch && board) || callOutcome || vetoNow)}
              feedOff={Boolean(callOutcome)}
              line={castLine}
              onTeam={(side) => openOpponent(side === 'us' ? career?.orgId ?? '' : castTeams?.them.crest ?? '')}
              onRoundResolved={onViewerRoundResolved}
            >
              {#snippet decision()}{#if vetoNow}{@render vetoPanel()}{:else if clutch && board}{@render callPanel()}{:else}{@render callResult()}{/if}{/snippet}
              {#snippet controls()}
                <button type="button" class="cast-btn taunt-btn" class:go={Boolean(tauntFeat)} disabled={!tauntFeat} title={L('Depois de 3 kills, ace ou clutch. Até 2 por mapa.', 'After 3 kills, an ace or a clutch. Up to 2 per map.', 'Después de 3 kills, ace o clutch. Hasta 2 por mapa.')} on:click={tauntThem}>{L('Provocar', 'Trash talk', 'Provocar')}{tauntFeat ? `: ${featName(tauntFeat.kind)}` : ''}</button>
                {@render callModePick('cast-auto')}
                {#if castLine?.who}<button type="button" class="link-btn cast-tips" on:click={toggleTips}>Desligar dicas</button>{/if}
              {/snippet}
            </LiveCast>
          {/key}
        {:else}
          <section class="cx-panel live-wait"><p class="chip-note">Chave correndo…</p></section>
        {/if}
      {/snippet}
      {#snippet match()}
        {#if dayOpen}
          {@render matchDay()}
        {:else if career && live && viewerSeries && liveUserSeries}
          <div class="fire-frame" class:hot={hardGame} class:champion={liveChampion}>
          {#if liveChampion}<span class="fire-banner">Campeão · {career.calendar?.[liveIndex]?.name}</span>{/if}
          {#key liveUserSeries.config.id}
            <SeriesViewer
              series={viewerSeries}
              controlled={true}
              controlledStarted={true}
              controlledFinished={viewerFinished}
              controlledActiveMap={viewerActiveMap}
              controlledVisibleRounds={viewerRounds}
              controlledDelay={resolving ? CALL_PACE.after : SPEED_DELAYS[speed]}
              offlineEffects={true}
              userTeamName={orgOf(career.orgId).name}
              interactiveTeamIds={[...(liveOpponent && liveOpponent.id !== career.orgId ? [liveOpponent.id] : []), live.userTeamId, career.orgId]}
              onTeamClick={(teamId) => openOpponent(teamId === live?.userTeamId || teamId === 'user' ? career?.orgId ?? teamId : teamId)}
              phaseLabel={`${career.calendar?.[liveIndex]?.name ?? 'Campeonato'} · MD${viewerSeries.bestOf}`}
              labels={VIEWER_LABELS}
              onRoundResolved={onViewerRoundResolved}
              decisionOpen={Boolean((clutch && board) || (callOutcome && !outcomeOutside) || vetoNow)}
              language="pt-BR"
            >
              <svelte:fragment slot="decision">
                {#if vetoNow}
                  {@render vetoPanel()}
                {:else if clutch && board}
                  {@render callPanel()}
                {:else if callOutcome && !outcomeOutside}
                  {@render callResult()}
                {/if}
              </svelte:fragment>
            </SeriesViewer>
          {/key}
          </div>
        {:else if !liveOver}
          <p class="chip-note">Chave correndo…</p>
        {/if}
      {/snippet}

      {#if desk}
        <div class="desk-floor" class:tabbed={deskTabs}>
          {@render you()}
          <div class="desk-mid" class:turn={!career.calendar}>
            {#if !career.calendar && lastLog}
              {#if deskTabs}
                <nav class="desk-tabs" aria-label={deciding ? 'Propostas ou como foi o ano' : 'Time ou como foi o ano'}>
                  <button type="button" aria-pressed={deskTurn === 'mercado'} on:click={() => (deskTurn = 'mercado')}>{deciding ? 'Propostas' : 'Time'}</button>
                  <button type="button" aria-pressed={deskTurn === 'ano'} on:click={() => (deskTurn = 'ano')}>Como foi {lastLog.year}</button>
                </nav>
              {/if}
              {#if !deskTabs || deskTurn === 'mercado'}{#if deciding}{@render market()}{:else}{@render team()}{/if}{/if}
              {#if !deskTabs || deskTurn === 'ano'}{@render yearSummary()}{/if}
            {:else}
            {#if deskTabs && currentEntry}
              <nav class="desk-tabs" aria-label="Treino ou time">
                <button type="button" aria-pressed={midView === 'treino'} on:click={() => (deskMid = 'treino')}>Treino do mês</button>
                <button type="button" aria-pressed={midView === 'time'} on:click={() => (deskMid = 'time')}>Time{#if midView !== 'time' && cardNotice && cardNotice.id !== myPlayer?.id}<i title="Alguém do time falou com você">!</i>{/if}</button>
              </nav>
            {/if}
            {#if !deskTabs || midView === 'time'}{@render team()}{/if}
            {#if currentEntry && myPlayer && (!deskTabs || midView === 'treino')}{@render week()}{/if}
            {#if !career.calendar && !deskTabs}{@render file()}{/if}
            {/if}
          </div>
          <aside class="desk-side" aria-label="Rivais, ranking e mundo" data-tour="mundo">
            {#if deskTabs}
              <nav class="desk-tabs" aria-label="Rivais, ranking ou mundo">
                <button type="button" aria-pressed={sideView === 'rivais'} on:click={() => (deskSide = 'rivais')}>Rivais</button>
                <button type="button" aria-pressed={sideView === 'ranking'} on:click={() => (deskSide = 'ranking')}>Ranking</button>
                <button type="button" aria-pressed={sideView === 'mundo'} on:click={() => (deskSide = 'mundo')}>Mundo</button>
              </nav>
            {/if}
            {#if !deskTabs || sideView === 'rivais'}{@render rivals()}{/if}
            {#if !deskTabs || sideView === 'ranking'}{@render ranks()}{/if}
            {#if !deskTabs || sideView === 'mundo'}{@render world()}{/if}
            {#if viewHeight >= 700}{@render worldLinks()}{/if}
          </aside>
        </div>

        {@render deskDialogs()}
      {:else if liveDesk && live}
        <div class="live-desk">
          <div class="live-bar">
            <span class="live-badge" class:over={Boolean(ending) || dayOpen}>{#if ending && over}{over.mark.top}{:else if dayOpen}{L('Dia', 'Day', 'Día')} {dayNow?.day ?? 1}{:else}<i></i>AO VIVO{/if}</span>
            <strong>{career.calendar?.[liveIndex]?.name}{liveStageNow ? ` · ${STAGE_NAME[liveStageNow]}` : ''}</strong>
            {#if stepNow}<span class="live-step">{stepNow.label}{viewerSeries ? ` MD${viewerSeries.bestOf}` : ''}</span>{/if}
            <span class="live-tag-tier">{eventTierLabel(career.calendar?.[liveIndex]?.tier, currentLevel)}</span>
            {#if career.rival && career.rival.eventIndex === liveIndex}<span class="rival-chip" title={career.rival.line}>Rival: {career.rival.nick} ({career.rival.orgName})</span>{/if}
            {#if live.run.tournament}<button class="link-btn live-overview-btn" on:click={() => (overviewOpen = true)}>{overviewLabel}</button>{/if}
            {#if dayOpen}<button class="secondary-btn day-skip" on:click={askSimulateRest}>Simular o resto</button>{:else if !ending}
              <SegmentedControl value={speed} options={SPEED_OPTIONS} label="Velocidade da simulação" onChange={setSpeed} />
              <!-- Um lugar só para Pausar e Continuar: na decisão ele fica apagado, os vizinhos não andam. -->
              {#if !running && !clutch && !callOutcome && !resolving && !over && !vetoNow}
                <button class="cta inline live-go" on:click={() => void run()}>{lastCall ? 'Continuar' : 'Jogar'}</button>
              {:else}
                <button class="secondary-btn live-go" disabled={!running} on:click={pauseRun}>Pausar</button>
              {/if}
              {@render timeoutBtn('secondary-btn')}
              <button class="secondary-btn" disabled={Boolean(over)} on:click={askSimulateRest}>Simular o resto</button>
            {/if}
          </div>
          <div class="live-mid">{@render cast()}</div>
        </div>
        {@render deskDialogs()}
      {:else if livePhone && live}
        <div class="fone-live" class:ended={Boolean(ending) || dayOpen}>
          <!-- Uma barra só: o campeonato no lugar do nick e da caixa, que na partida não servem para nada. -->
          <div class="fone-bar">
            <EventLogo name={career.calendar?.[liveIndex]?.name ?? ''} />
            <div class="fone-event">
              <span class="live-badge" class:over={Boolean(ending) || dayOpen}>{#if ending && over}{over.mark.top}{:else if dayOpen}{L('Dia', 'Day', 'Día')} {dayNow?.day ?? 1}{:else}<i></i>Ao vivo{/if}{#if liveStageNow}{` · ${STAGE_NAME[liveStageNow]}`}{/if}</span>
              <strong>{career.calendar?.[liveIndex]?.name}</strong>
            </div>
            {#if !dayOpen}{@render timeoutBtn('link-btn', true)}{/if}
            {#if live.run.tournament && !(ending && over?.alt)}<button class="link-btn live-overview-btn" on:click={() => (overviewOpen = true)}>Chave</button>{/if}
            {@render careerMenu()}
          </div>
          <!-- Uma linha de altura marcada para tudo o que é recado: nada empurra a partida. -->
          {#if tauntFeat && !ending && !clutch && !callOutcome && !vetoNow}
          <button type="button" class="fone-now fone-taunt" on:click={tauntThem}>{featName(tauntFeat.kind)}! {L('Provocar', 'Trash talk', 'Provocar')} {castTeams?.them.name ?? ''}</button>
          {:else if !ending && !dayOpen}
          <p class="fone-now" class:good={!ending && castLine?.tone === 'good'} class:lost={!ending && castLine?.tone === 'bad'} role="status">
            {#if !over && !running && !clutch && !callOutcome && !resolving && !vetoNow}<span class="said">Partida parada. Toque no play para seguir.</span>
            {:else if castLine && !ending}<span class="said">{#if castLine.who}<b>{castLine.who}:</b>{' '}{/if}{castLine.text}</span>
            {:else if stepNow}<span><b>{stepNow.label}</b> {stepNow.opponent ? `vs ${stepNow.opponent}` : ''}</span><span class:good={stepNow.status === 'won'} class:bad={stepNow.status === 'lost'}>{stepNow.status === 'won' ? `Venceu ${stepNow.score}` : stepNow.status === 'lost' ? `Perdeu ${stepNow.score}` : `Agora ${stepNow.score}`}</span>
            {/if}
          </p>
          {/if}
          <div class="live-mid">{@render cast()}</div>
          <div class="fone-foot">
            {#if ending && over?.cta}
              <button class="cta" on:click={over.cta.run}>{over.cta.label}</button>
              {#if over.alt}<button class="secondary-btn" on:click={over.alt.run}>{over.alt.label}</button>{/if}
            {:else if dayOpen}
              <button class="cta" on:click={goToMatch}>{L('Ir pro jogo', 'Go to the match', 'Ir a la partida')}</button>
              <button class="secondary-btn" on:click={askSimulateRest}>Simular o resto</button>
            {:else if callOutcome}
              <button class="cta" on:click={continueAfterCall}>Continuar</button>
            {:else if clutch}
              {@render callModePick()}
              <button class="secondary-btn fone-skip" on:click={skipClutch}>{L('Deixar o time decidir', 'Let the team decide', 'Que decida el equipo')}</button>
            {:else}
              <!-- Parada, o lugar da velocidade é o de quantas escolhas são suas. -->
              {#if !running && !resolving && !over}{@render callModePick()}{:else}<SegmentedControl value={speed} options={SPEED_OPTIONS} label="Velocidade da simulação" onChange={setSpeed} />{/if}
              {#if !running && !resolving && !over && !vetoNow}
                <button class="cta fone-go" aria-label={lastCall ? 'Continuar' : 'Jogar'} on:click={() => void run()}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg></button>
              {:else}
                <button class="secondary-btn fone-go" aria-label="Pausar" disabled={!running} on:click={pauseRun}><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg></button>
              {/if}
              <button class="secondary-btn fone-sim" disabled={Boolean(over)} on:click={askSimulateRest}>Simular o resto</button>
            {/if}
          </div>
        </div>
        {@render deskDialogs()}
      {:else if phone}
        <div class="phone-floor" use:moreBelow={{ page: true }}>
          {#if phoneTab === 'inicio'}
            {#if top}
              <HubNextPhone team={{ orgId: career.orgId, name: orgOf(career.orgId).name }} when={currentEntry ? `${top.mark.top} · ${top.mark.big}` : `${top.mark.top} ${top.mark.big}`} title={top.title} facts={deciding ? [offersTitle(career), offerSub] : top.facts} strength={top.strength} warn={top.warn} status={top.status} onRival={openOpponent} onOpen={currentEntry && career.calendar ? () => career?.calendar && currentEntry && openEvent(career.calendar.indexOf(currentEntry)) : null}>{@render arc()}</HubNextPhone>
            {/if}
            {#if calling.length}<AgentCall kinds={calling} onOpen={() => openMoney('empresario')} onLater={() => career && (career = seeAgents(career))} />{/if}
            {@render yearSummary('top')}
            {@render market()}
            {@render yearSummary('notes')}
            {@render you()}
            {#if report}<div class="cx-panel last-event"><EventLogo name={report.name} /><HubReport {...report} /></div>{/if}
          {:else if phoneTab === 'treino'}
            {@render week()}
          {:else if phoneTab === 'time'}
            {@render team()}
          {:else if phoneTab === 'ano'}
            {@render year()}
          {:else}
            <button type="button" class="find" on:click={() => openScout()}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              Buscar jogador ou time
            </button>
            <nav class="desk-tabs" aria-label="Rivais, ranking ou notícias">
              <button type="button" aria-pressed={sideView === 'rivais'} on:click={() => (deskSide = 'rivais')}>Rivais</button>
              <button type="button" aria-pressed={sideView === 'ranking'} on:click={() => (deskSide = 'ranking')}>Ranking</button>
              <button type="button" aria-pressed={sideView === 'mundo'} on:click={() => (deskSide = 'mundo')}>Notícias</button>
            </nav>
            {#if sideView === 'rivais'}{@render rivals()}{:else if sideView === 'ranking'}{@render ranks()}{:else}{@render world()}{/if}
            {@render worldLinks()}
            {#if help.tips && sideView === 'rivais' && rivalList.length}<p class="phone-tip"><b>Dica</b> {RIVAL_TIP}</p>{/if}
          {/if}
        </div>
        <HubDock view={phoneTab} onView={showPhone} marks={dockMarks} hidden={career.calendar ? (currentEntry ? [] : ['treino']) : ['treino', 'ano']} cta={deciding ? (phoneTab === 'inicio' ? null : { label: 'Ver propostas', run: () => showPhone('inicio') }) : top?.cta ?? null} alt={top?.alt ?? null} next={top ? { when: currentEntry ? `${top.mark.top} · ${top.mark.big.toLowerCase()}` : `${top.mark.top} ${top.mark.big}`, title: top.title } : null} />
        {@render deskDialogs()}
      {:else}
      <div class="floor" class:playing={Boolean(live)} class:deciding={Boolean(career.pendingOffers)} class:idle={!live && !career.calendar && !career.pendingOffers}>
      {#if !live && !career.pendingOffers}{@render you()}{/if}

      <div class="stage">
        {#if career.pendingOffers}
          {@render market()}
          {@render yearSummary()}
        {:else if live}
          {#if over}
            <HubNext {...over} />
          {:else}
            <div class="live-strip">
              <span class="live-badge" class:over={dayOpen}>{#if dayOpen}{L('Dia', 'Day', 'Día')} {dayNow?.day ?? 1}{:else}<i></i>AO VIVO{/if}</span>
              <strong>{career.calendar?.[liveIndex]?.name}{liveStageNow ? ` · ${STAGE_NAME[liveStageNow]}` : ''}</strong>
              {#if career.rival && career.rival.eventIndex === liveIndex}<span class="rival-chip" title={career.rival.line}>Rival: {career.rival.nick} ({career.rival.orgName})</span>{/if}
              {#if live.run.tournament}<button class="link-btn live-overview-btn" on:click={() => (overviewOpen = true)}>{overviewLabel}</button>{/if}
              <span class="live-tag-tier">{eventTierLabel(career.calendar?.[liveIndex]?.tier, currentLevel)}</span>
            </div>
            {#if dayOpen}<div class="run-controls"><button class="secondary-btn" on:click={askSimulateRest}>Simular o resto</button></div>{:else}
            <div class="run-controls">
              <div class="speed-group">
                <span>Velocidade</span>
                <SegmentedControl value={speed} options={SPEED_OPTIONS} label="Velocidade da simulação" onChange={setSpeed} />
              </div>
              {#if running}
                <button class="secondary-btn" on:click={pauseRun}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
                  Pausar
                </button>
              {:else if !clutch && !callOutcome && !resolving}
                <button class="cta inline" on:click={() => void run()}>{lastCall ? 'Continuar' : 'Jogar'}</button>
              {/if}
              {@render timeoutBtn('secondary-btn')}
              <button class="secondary-btn" on:click={askSimulateRest}>Simular o resto</button>
              {@render callModePick()}
            </div>
            {/if}
          {/if}
          {#if stageBanner && !dayOpen}<p class="stage-banner" role="status">{stageBanner}</p>{/if}

          {@render walk()}

          {@render match()}

          {#if callOutcome && outcomeOutside}
            <!-- A call fechou a série: o viewer já mostra o placar final e esconde o mapa ao vivo, então o
                 resultado (e o Continuar) vem aqui embaixo — senão ninguém consegue seguir o campeonato. -->
            {@render callResult()}
          {:else if resolving}
            <p class="last-call resolving" role="status">O round segue com a sua escolha…</p>
          {:else if lastCall && !callOutcome && !clutch && (feedDone || lastCall.at?.map !== viewerActiveMap || viewerRounds > (lastCall.at?.round ?? 0))}
            <p class="last-call chip-note" class:won={lastCall.won}>{L('Sua escolha', 'Your choice', 'Tu elección')}: {lastCall.text} · {lastCall.won ? L('round ganho', 'round won', 'ronda ganada') : L('round perdido', 'round lost', 'ronda perdida')} · {say(CHOICE_LABEL[lastCall.quality], $game.language).toLowerCase()}{lastCall.auto ? L(` · saiu sozinha, no seu estilo (${STYLE[autoProfile]})`, ' · played on its own, in your style', ' · salió sola, en tu estilo') : ''}</p>
          {/if}

        {:else}
          {@render yearSummary()}
          <div class="part-time">{@render team()}</div>
          {#if career.calendar && currentEntry && myPlayer}
            <div class="part-treino">{@render week()}</div>
          {/if}
          <div class="part-eu">{@render file()}</div>

        {/if}
      </div>

      {#if live || career.pendingOffers}{@render you()}{/if}

      {#if !live}
        <div class="standing">{@render ranks()}</div>
        <aside class="flank" aria-label="Temporada e mundo">
          {@render year()}
          {@render rivals()}
          {@render world()}
        </aside>
      {/if}
      </div>
      {/if}
    </div>
  {/if}

  {#if tourOpen && hubOpen && tourSteps.length}<HubTutorial steps={tourSteps} onClose={closeTour} />{/if}

  {#if detailsPlayer}
    <div class="modal-backdrop" role="presentation" on:click|self={closeSheet}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="sheet-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="sheet-title">{sheetIsMe ? 'Você' : `Parceiro · ${detailsPlayer.nickname}`}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeSheet}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        {#if sheetMate}
          <CareerCard size="sheet" player={detailsPlayer} roleLabel={ROLE_META[detailsPlayer.role as PlayerRole]?.label ?? ''} caption={orgOf(career?.orgId ?? '').name} profile={myCardInfo?.(detailsPlayer) ?? null} honors={honorsFor(honorIndex, detailsPlayer.nickname)}>
            <div class="sheet-bond">
              <div class="sheet-bond-copy">
                <span class="label">Relação</span>
                <b class:high={sheetMate.relationship >= 70} class:low={sheetMate.relationship < 35}>{sheetMate.relationship}<small>/100</small></b>
                <span>sinergia {synergyBump(sheetMate.relationship) >= 0 ? '+' : '−'}{Math.abs(synergyBump(sheetMate.relationship))} de overall em quadra</span>
              </div>
              <div class="bond-bar"><i class:high={sheetMate.relationship >= 70} class:low={sheetMate.relationship < 35} style={`width:${sheetMate.relationship}%`}></i></div>
              {#if career && sheetMate && marksOf(myMarks, sheetMate.player.nickname).length}<SquadMarks {career} orgId={career.orgId} marks={myMarks} nicks={[sheetMate.player.nickname ?? '']} solo />{/if}
              <button class="cta sheet-talk" on:click={() => { if (!career || !sheetMate) return; const mateId = sheetMate.player.id; chat(mateId); sheetMate = matesOf(career).find((mate) => mate.player.id === mateId) ?? sheetMate; }}>Conversar com {detailsPlayer.nickname}</button>
              {#if lastTalk && lastTalk.mateId === sheetMate.player.id}<p class="sheet-talk-line">{lastTalk.line}</p>{/if}
              {#if career && career.orgId !== 'lan-house' && career.status === 'ACTIVE'}
                {#if canKickMate(career)}
                  <button class="secondary-btn small kick-btn" on:click={() => sheetMate && askKick(sheetMate.player.id, sheetMate.player.nickname ?? 'parceiro')} title="A diretoria decide. Se aceitar, entra alguém no nível do time.">Pedir a saída de {detailsPlayer.nickname}</button>
                {:else}
                  <button class="secondary-btn small kick-btn" disabled title="Uma vez por temporada.">Pedir a saída · você já pediu nesta temporada</button>
                {/if}
              {/if}
              {#if career && benchReserve && sheetMate}<button class="secondary-btn small" on:click={() => sheetMate && benchMate(sheetMate.player.id)}>Mandar para o banco · entra {benchReserve.nick}</button>{/if}
              {#if career && sheetMate && canSwapRoles(career)}
                <div class="swap-roles">
                  <span class="label">Como IGL · trocar a função de {detailsPlayer.nickname} com</span>
                  <div class="swap-list">
                    {#each squadMates.filter((mate) => mate.player.id !== sheetMate?.player.id) as other (other.player.id)}
                      <button class="secondary-btn small" on:click={() => sheetMate && swapRoles(sheetMate.player.id, other.player.id)}>{other.player.nickname} · {ROLE_SHORT[other.player.role as PlayerRole] ?? other.player.role}</button>
                    {/each}
                  </div>
                </div>
              {:else if career && sheetMate && career.role === 'igl'}
                <p class="sheet-talk-line">Você já mexeu nas funções nesta semana.</p>
              {/if}
              {#if career && sheetMate && naturalRoleOf(career, sheetMate) !== sheetMate.player.role}<p class="sheet-talk-line">Jogando fora da função dele ({ROLE_META[naturalRoleOf(career, sheetMate)]?.label}): −2 de overall.</p>{/if}
            </div>
          </CareerCard>
        {:else}
          <CareerCard size="sheet" player={detailsPlayer} me={sheetIsMe} roleLabel={sheetIsMe && career ? ROLE_META[career.role].label : ROLE_META[detailsPlayer.role as PlayerRole]?.label ?? ''} caption={sheetIsMe ? `Você · ${orgOf(career?.orgId ?? '').name}` : orgOf(career?.orgId ?? '').name} trained={sheetIsMe ? career?.trained ?? null : null} profile={myCardInfo?.(detailsPlayer) ?? null} honors={honorsFor(honorIndex, detailsPlayer.nickname)} />
          {#if sheetIsMe && career}
            <p class="modal-note">Os números verdes ao lado dos atributos são o que o treino já somou.</p>
          {/if}
        {/if}
      </div>
    </div>
  {/if}

  {#if sheetEntry && career && (pastEvent || eventSheet !== null)}
    <div class="modal-backdrop" class:on-top={Boolean(pastEvent)} role="presentation" on:click|self={closeEventSheet}>
      <div class="modal wide event-sheet" class:two={Boolean(sheetEntry.result?.stages?.length || sheetEntry.result?.bracket?.length)} role="dialog" aria-modal="true" aria-labelledby="event-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow">{#if pastEvent}{pastEvent.year} · {orgOf(pastEvent.orgId).name}{:else}Campeonato {(eventSheet ?? 0) + 1} de {career.calendar?.length ?? 0}{/if} · {eventTierLabel(sheetEntry.tier, currentLevel)}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeEventSheet}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <h2 class="display event-title" id="event-title"><EventLogo name={sheetEntry.name} />{eventName(sheetEntry.name)}</h2>
        <p class="event-where">
          {[sheetEntry.month ? MONTH_FULL[sheetEntry.month - 1] : null, sheetEntry.location ? placePt(sheetEntry.location) : null, sheetEntry.organizer].filter(Boolean).join(' · ')}
          {#if sheetEntry.note}<span class="event-tag">Retorno</span>{/if}
          {#if !sheetEntry.result}<span class="event-tag soft">{currentEntry?.index === eventSheet ? 'Próximo a jogar' : 'Ainda vai acontecer'}</span>{/if}
        </p>
        {#if sheetEntry.note}<p class="event-note-line">{sheetEntry.note}</p>{/if}
        <div class="ev-mine">
        <dl class="event-facts">
          {#if sheetEntry.result}
            <div class="place-{placeKey(sheetEntry.result.placement)}"><dt>Sua colocação</dt><dd class="placed">{placeOf(sheetEntry.result)}</dd></div>
            <div><dt>Séries</dt><dd>{sheetEntry.result.seriesWins}V · {sheetEntry.result.seriesLosses}D</dd></div>
            <div><dt>Seu rating</dt><dd class:hot={sheetEntry.result.rating >= 1.1}>{sheetEntry.result.rating.toFixed(2)}</dd></div>
            {#if sheetEntry.prizePool}<div><dt>Premiação</dt><dd>{prizeLabel(sheetEntry.prizePool)}</dd></div>{/if}
            {#if sheetEntry.result.champion}<div><dt>Campeão</dt><dd class="champ-dd"><TeamBadge id={orgIdByName(sheetEntry.result.champion)} orgId={orgIdByName(sheetEntry.result.champion)} name={sheetEntry.result.champion} size="sm" />{sheetEntry.result.champion}</dd></div>{/if}
            {#if sheetEntry.result.plays && (sheetEntry.result.plays.aces || sheetEntry.result.plays.quads || sheetEntry.result.plays.clutches)}<div><dt>Suas jogadas</dt><dd>{[sheetEntry.result.plays.aces ? `${sheetEntry.result.plays.aces} ace` : '', sheetEntry.result.plays.quads ? `${sheetEntry.result.plays.quads} quad` : '', sheetEntry.result.plays.clutches ? `${sheetEntry.result.plays.clutches} clutch` : ''].filter(Boolean).join(' · ')}</dd></div>{/if}
            {#if finalLine(sheetEntry.result)}<div><dt>Final</dt><dd>{finalLine(sheetEntry.result)}</dd></div>{/if}
            {#if !pastEvent}<div><dt>Formato</dt><dd>{FORMAT_SHORT(sheetEntry)}</dd></div>{/if}
          {:else}
            <div><dt>Formato</dt><dd>{FORMAT_SHORT(sheetEntry)}</dd></div>
            <div><dt>Séries</dt><dd>{SERIES_SHORT(sheetEntry)}</dd></div>
            <div><dt>Premiação</dt><dd>{sheetEntry.prizePool ? prizeLabel(sheetEntry.prizePool) : '—'}</dd></div>
            <div title="O seu time pela força, contra os times da chave."><dt>Sua força</dt><dd>{sheetMyRank}º de {sheetField.length}</dd></div>
          {/if}
        </dl>
        {#if sheetEntry.result?.opponents?.length}
          <p class="label">Seus jogos</p>
          <ol class="my-games">
            {#each sheetEntry.result.opponents as game, gameIndex (gameIndex)}
              {@const phase = sheetEntry.format !== 'major' && game.phase === 'stage3' ? 'Suíça' : PHASE_LABEL[game.phase ?? ''] ?? 'Série'}
              <li class:won={game.won} class:lost={!game.won}>
                <svelte:element this={game.sheet ? 'button' : 'div'} class="mg-row" type={game.sheet ? 'button' : undefined} role={game.sheet ? 'button' : undefined} on:click={() => openPastMatch(game, phase)}>
                  <span class="mg-phase">{phase}</span>
                  <TeamBadge id={orgIdByName(game.team)} orgId={orgIdByName(game.team)} name={game.team} size="sm" />
                  <b class="mg-team">{game.team}</b>
                  <span class="mg-score">{game.score ?? ''}</span>
                  <span class="mg-result">{game.won ? 'Venceu' : 'Perdeu'}</span>
                  {#if game.sheet}<svg class="mg-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7l-7 7" /></svg>{/if}
                </svelte:element>
              </li>
            {/each}
          </ol>
        {/if}
        {#if sheetStars && (sheetStars.mvp || sheetStars.evps.length)}
          <div class="ev-stars">
            <p class="label stars-label">Destaques do campeonato</p>
            <CareerEventStars mvp={sheetStars.mvp} evps={sheetStars.evps} />
          </div>
        {/if}
        </div>
        <div class="ev-table">
        {#if sheetEntry.result?.stages?.length}
          {@const stages = sheetEntry.result.stages}
          {@const shown = stages.find((entry) => entry.stage === sheetStageTab) ?? stages.find((entry) => entry.standings.some((standing) => standing.you)) ?? stages[stages.length - 1]}
          <div class="stage-tabs" role="tablist" aria-label="Tabela de cada stage">
            {#each stages as entry (entry.stage)}
              <button role="tab" aria-selected={shown.stage === entry.stage} class:on={shown.stage === entry.stage} on:click={() => (sheetStageTab = entry.stage)}>{sheetEntry.format !== 'major' && entry.stage === 'stage3' ? 'Suíça' : PHASE_LABEL[entry.stage]}</button>
            {/each}
          </div>
          <ol class="stage-table" class:logos={sheetLogos}>
            {#each shown.standings as standing, standingIndex (standing.name + standingIndex)}
              <li class:you={standing.you} class:out={standing.status === 'eliminated'} title={standing.name}>
                <span class="sg-rank">{standingIndex + 1}</span>
                <TeamBadge id={orgIdByName(standing.name)} orgId={orgIdByName(standing.name)} name={standing.name} size={sheetLogos ? 'md' : 'sm'} highlight={standing.you} />
                <b class:name-hidden={sheetLogos}>{standing.name}{standing.you ? ' · você' : ''}</b>
                <span class="st-record">{standing.wins}-{standing.losses}</span>
                <span class="st-status">{standing.status === 'eliminated' ? 'Eliminado' : standing.status === 'champion' ? 'Campeão' : 'Classificado'}</span>
              </li>
            {/each}
          </ol>
        {/if}
        {#if sheetEntry.result?.bracket?.length}
          {@const bracket = sheetEntry.result.bracket}
          <div class="bracket" class:logos={sheetLogos} aria-label="Mata-mata do campeonato">
            {#each BRACKET_PHASES.filter((column) => column.phase !== 'thirdPlace' || bracket.some((line) => line.phase === 'thirdPlace')) as column (column.phase)}
              <div class="bracket-col" class:bronze={column.phase === 'thirdPlace'}>
                <p class="label">{column.label}</p>
                <div class="bracket-games">
                {#each bracket.filter((line) => line.phase === column.phase) as line, lineIndex (`${column.phase}-${lineIndex}`)}
                  <div class="bracket-match" class:mine={Boolean(line.you)}>
                    <span class:won={line.aWon} class:me={line.you === 'a'} title={line.a}><i class="bm-team"><TeamBadge id={orgIdByName(line.a)} orgId={orgIdByName(line.a)} name={line.a} size={sheetLogos ? 'md' : 'sm'} highlight={line.you === 'a'} /><em class:name-hidden={sheetLogos}>{line.a}</em></i><b>{line.scoreA}</b></span>
                    <span class:won={!line.aWon} class:me={line.you === 'b'} title={line.b}><i class="bm-team"><TeamBadge id={orgIdByName(line.b)} orgId={orgIdByName(line.b)} name={line.b} size={sheetLogos ? 'md' : 'sm'} highlight={line.you === 'b'} /><em class:name-hidden={sheetLogos}>{line.b}</em></i><b>{line.scoreB}</b></span>
                  </div>
                {/each}
                </div>
              </div>
            {/each}
          </div>
        {:else if pastEvent}
          {#if !sheetEntry.result?.stages?.length}<p class="muted-line">A chave deste campeonato não ficou guardada.</p>{/if}
        {:else}
        <div class="field">
          {#if sheetEntry.format === 'major' && !sheetStage}<p class="invites">Com o ranking de hoje, seu time fica fora do corte da região e não joga este Major.</p>{/if}
          {#each sheetTeams as group, groupIndex (group.label)}
            <p class="label">{group.label} · {group.teams.length} times</p>
            <ul class="team-grid">
              {#each group.teams as team, rank (team.orgId)}
                {@const info = teamInfo(team.orgId)}
                <li>
                  <button class="team-tile" class:mine={team.isUser} class:rival={career.rival?.orgId === team.orgId} on:click={() => openOpponent(team.orgId)} title={team.isUser ? 'Ver o seu time' : `Ver o elenco da ${team.name}`}>
                    <TeamBadge id={team.orgId} name={team.name} size="md" highlight={team.isUser} />
                    <span class="tt-main">
                      <b class="tt-name">{team.name}</b>
                      <span class="tt-meta">{teamTierLabel(team.level)}{#if info} · {LANGUAGE_LABEL[info.language]}{info.map ? ` · ${info.map}` : ''}{/if}</span>
                      <span class="tt-tags">
                        {#if team.isUser}<span class="tag me">Você</span>{/if}
                        {#if rank === 0 && !team.isUser}<span class="tag" class:fav={groupIndex === 0} class:dog={groupIndex > 0}>{groupIndex === 0 ? 'Favorito' : 'Underdog'}</span>{/if}
                        {#if career.rival?.orgId === team.orgId}<span class="tag rival-tag">Rival</span>{/if}
                      </span>
                    </span>
                    <b class="tt-ovr">{team.overall}</b>
                    <span class="tt-bar" aria-hidden="true"><i style={`width:${Math.max(8, Math.min(100, Math.round(((team.overall - 50) / 45) * 100)))}%`}></i></span>
                  </button>
                </li>
              {/each}
            </ul>
          {/each}
        </div>
        {/if}
        </div>
        {#if !pastEvent && currentEntry?.index === eventSheet}
          <button class="cta" on:click={() => eventSheet !== null && playFromSheet(eventSheet)}>Jogar este campeonato</button>
        {/if}
      </div>
    </div>
  {/if}

  {#if opponentOrg && career}
    <div class="modal-backdrop" role="presentation" on:click|self={closeOpponent}>
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="opp-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="opp-title">{viewingOwn ? 'Seu time' : 'Adversário'} · {opponentOrg.name}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeOpponent}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="opp-head">
          <TeamBadge id={opponentOrg.id} name={opponentOrg.name} size="lg" highlight={viewingOwn} />
          <dl class="opp-facts">
            {#if oppRank}<div><dt>Ranking</dt><dd>#{oppRank}{#if oppDelta > 0} <span class="rank-move up" title="Subiu {oppDelta} no último mês com resultado">▲{oppDelta}</span>{:else if oppDelta < 0} <span class="rank-move down" title="Caiu {-oppDelta} no último mês com resultado">▼{-oppDelta}</span>{/if}</dd></div>{/if}
            <div title={teamTierAbout(oppLevel)}><dt>Tier</dt><dd>{teamTierTitle(oppLevel)}</dd></div>
            {#if oppAverage}<div><dt>Média</dt><dd>{oppAverage}</dd></div>{/if}
            <div><dt>Região</dt><dd>{REGION_LABEL[opponentOrg.region ?? 'eu'] ?? '—'}</dd></div>
            <div><dt>Call</dt><dd>{LANGUAGE_LABEL[oppLanguage]}</dd></div>
            {#if oppCoach}<div title={oppCoach.real ? 'Coach real; idade estimada pelo primeiro ano como coach.' : oppCoach.formerPlayer ? 'Ex-jogador que virou coach.' : 'Coach do mundo da carreira.'}><dt>Coach</dt><dd>{oppCoach.name} · {career.year - oppCoach.born}</dd></div>{/if}
          </dl>
        </div>
        {#if oppRecord || oppFormer}
          <p class="opp-record">
            {#if oppFormer}<b>Seu ex-time.</b>{/if}
            {#if oppRecord}<span>Seu retrospecto: <b>{oppRecord.won === 1 ? '1 vitória' : `${oppRecord.won} vitórias`} e {oppRecord.lost === 1 ? '1 derrota' : `${oppRecord.lost} derrotas`}</b>. Último jogo: {oppRecord.last.won ? 'vitória' : 'derrota'}{oppRecord.last.score ? ` por ${oppRecord.last.score.replace('-', ' a ')}` : ''} no {oppRecord.last.event}.</span>{/if}
          </p>
        {/if}
        <p class="opp-tier-about"><b>{teamTierTitle(oppLevel)}</b> {teamTierAbout(oppLevel)}</p>
        <div class="opp-maps" aria-label="Os 3 mapas mais fortes do time">
          {#each oppMaps.slice(0, 3) as map, mapIndex (map.mapId)}
            <span class="opp-map" class:best={mapIndex === 0} style={`--map: url(/maps/${map.mapId}.webp); --glow: ${Math.max(0, 1 - mapIndex * 0.4)}; opacity: ${1 - mapIndex * 0.12}`}>
              <b>{map.name}</b>
              <span>{map.score}{#if map.affinity !== 'EVEN'} · {map.affinity}{/if}</span>
            </span>
          {/each}
        </div>
        <p class="opp-maps-note">{#if oppMaps.length}Costuma banir <b>{oppMaps.at(-1)?.name}</b>.{/if}{#if !viewingOwn && myMaps.length} O seu melhor: <b>{myMaps[0].name} ({myMaps[0].score})</b>.{/if}</p>
        <SquadMarks {career} orgId={opponentOrg.id} marks={oppMarks} nicks={opponentRoster.map((player) => player.nickname ?? '')} />
        <div class="opp-strip">
          {#each opponentRoster as player (player.id)}
            <CareerCard {player} marks={marksOf(oppMarks, player.nickname)} me={player.id === `${career.seed}:me`} roleLabel={ROLE_SHORT[player.role as PlayerRole] ?? ''} profile={oppCardInfo?.(player) ?? null} honors={honorsFor(honorIndex, player.nickname)} caption={oppCardInfo ? '' : player.id === `${career.seed}:me` ? `Você · ${opponentOrg.name}` : opponentOrg.name} />
          {/each}
        </div>
        {#if oppStatus.length}
          <ul class="opp-status" aria-label="Como o time está agora">{#each oppStatus as line (line.nick)}<li class:worse={line.tone === 'risk'}><b>{line.nick}</b> {line.text}</li>{/each}</ul>
        {/if}
        <section class="opp-bench" aria-labelledby="opp-bench-title">
          <h3 class="opp-bench-title" id="opp-bench-title">Banco</h3>
          {#if oppBench.length}
            <ul>
              {#each oppBench as line (line.nick)}
                <li class:me={line.me}>
                  <b>{line.nick}</b>
                  <span>{[benchRoleLabel(line.role), line.age !== null ? `${line.age} anos` : null].filter(Boolean).join(' · ')}</span>
                  {#if line.overall}<span class="opp-bench-ovr" title="Overall nesta temporada">{line.overall}</span>{/if}
                  <small>{line.note}</small>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="opp-bench-empty">Ninguém no banco: o time joga com os 5 do elenco.</p>
          {/if}
        </section>
      </div>
    </div>
  {/if}

  {#if evoOpen && career}
    {@const phase = agePhase(career.age)}
    {@const stages = [{ label: 'Em formação', ages: 'até 21' }, { label: 'Auge', ages: '22 a 26' }, { label: 'Experiente', ages: '27 a 30' }, { label: 'Veterano', ages: '31 a 33' }, { label: 'Fim de carreira', ages: '34+' }]}
    {@const look = trainingOutlook(career)}
    <div class="modal-backdrop" role="presentation" on:click|self={() => (evoOpen = false)}>
      <div class="modal evo-modal" role="dialog" aria-modal="true" aria-labelledby="evo-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="evo-title">Evolução · {career.age} anos · overall {career.overall}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (evoOpen = false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <ol class="evo-stages" aria-label="Fases da carreira">
          {#each stages as stage (stage.label)}
            <li class:here={stage.label === phase.label}><b>{stage.label}</b><span>{stage.ages}</span></li>
          {/each}
        </ol>
        <p class="evo-phase"><b>{phase.label}.</b> {phase.detail}</p>
        <div class="evo-growth" class:stopped={look.stage === 'maximo' || look.stage === 'segura' || look.stage === 'time'}>
          {#if look.stage === 'sobe'}
            <b>Ainda cresce com treino.</b> {everyWeeks(look)}, +1 de overall: falta{look.left > 1 ? 'm' : ''} {look.left} {look.left === 1 ? 'treino' : 'treinos'}.
          {:else if look.stage === 'fura'}
            <b>Você chegou no teto. O treino fura.</b> {everyWeeks(look)}, +1 acima dele: falta{look.left > 1 ? 'm' : ''} {look.left}. Sem lesão até o fim da temporada, vira teto novo.
          {:else if look.stage === 'time'}
            <b>Este time leva você até {look.team}.</b> Daqui para cima, só num time de tier maior. O treino feito agora fica guardado.
          {:else if look.stage === 'espera' && look.media}
            <b>Mídia demais neste ano.</b> O treino não fura o teto até a virada. O que você treinar fica guardado.
          {:else if look.stage === 'espera'}
            <b>O treino já furou o teto nesta temporada.</b> Sem lesão, isso vira teto novo no fim dela.{#if look.more}{' '}Depois dá para furar de novo: treino guardado, {Math.min(look.need, trainProgressOf(career))} de {look.need}.{:else}{' '}O treino já deu tudo o que podia: teto no máximo, {look.top}.{/if}
          {:else if look.stage === 'maximo'}
            <b>{career.overall >= 99 ? 'Overall 99, o máximo do jogo.' : `Teto no máximo: ${look.top}.`}</b> O treino agora mexe nas habilidades (até +{TRAIN_CAP} em cada) e devolve o que a temporada tirar.
          {:else}
            <b>Depois dos 34 o treino não passa do teto.</b> Ele devolve o que a idade tira, a cada {look.need} semanas.
          {/if}
          {#if look.streak && (look.stage === 'sobe' || look.stage === 'fura')}
            <b>Boa sequência:</b> normal são {look.usual} semanas. Vale enquanto você chegar na semifinal ou melhor.
          {:else if look.streakOpens}
            <b>Dá para furar mais uma vez neste ano:</b> chegue na semifinal ou melhor em {STREAK_EVENTS} campeonatos seguidos.
          {:else if look.stage === 'sobe' || look.stage === 'fura'}
            Com semifinal ou melhor em {STREAK_EVENTS} campeonatos seguidos, o +1 pede {weeksText(sessionsPerOverall(career.age, look.stage === 'fura', true))}.
          {/if}
          {#if look.media && look.stage !== 'espera' && look.stage !== 'maximo'} <b>Mídia demais neste ano:</b> o +1 pede uma semana a mais, e o que passar do teto não vira teto novo.{/if}
          {#if look.crown && (look.stage === 'maximo' || (look.stage === 'espera' && !look.more))} <b>O que ainda abre mais:</b> ano com rating 1,30 ou mais. Como top 1 da HLTV, o teto sobe 1 todo ano.{#if look.elite}{' '}Como top 5, {look.elite === 1 ? 'falta 1 ano' : `faltam ${look.elite} anos`} para subir 1.{/if} Vale até os {GROWTH_LAST_AGE} anos e leva o teto até {PROVEN.top}.{/if}
          {#if career.provenYears} Anos de elite na carreira: {career.provenYears}{career.crowns ? `, ${career.crowns} como top 1` : ''}.{/if}
          {#if look.bonus && look.stage !== 'maximo'} Teto conquistado: +{look.bonus} de {CEILING_BONUS_CAP}.{/if}
        </div>
        <p class="label">Treino nas habilidades (teto +{TRAIN_CAP})</p>
        {#if evolving.length}
          <ul class="evo-skills">
            {#each evolving as item (item.label)}
              <li class:neg={item.bonus < 0} class:full={item.bonus >= TRAIN_CAP}><span>{item.label}</span><i style={`--v:${Math.max(0, Math.min(100, (item.bonus / TRAIN_CAP) * 100))}%`}></i><b>{item.bonus > 0 ? '+' : '−'}{Math.abs(item.bonus)}{item.bonus >= TRAIN_CAP ? ' · no teto' : ''}</b></li>
            {/each}
          </ul>
        {:else}
          <p class="modal-note">Nada em treino ainda. O treino livre da semana escolhe até 4 habilidades.</p>
        {/if}
      </div>
    </div>
  {/if}

  {#if promoteOpen && career && benchReserve}
    <div class="modal-backdrop" role="presentation" on:click|self={() => (promoteOpen = false)}>
      <div class="modal promote-modal" role="dialog" aria-modal="true" aria-labelledby="promote-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="promote-title">Banco · {benchReserve.nick} ({ROLE_SHORT[benchReserve.role]} · {benchReserve.overall} · {benchReserve.bornEstimated ? 'cerca de ' : ''}{career.year - benchReserve.born} anos{benchReserve.potential > benchReserve.overall && career.year - benchReserve.born < 24 ? ' · ainda cresce' : ''}) entra no lugar de</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (promoteOpen = false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <ul class="promote-list">
          {#each squadMates as mate (mate.player.id)}
            <li>
              <button class="promote-pick" on:click={() => benchMate(mate.player.id)}>
                <b>{mate.player.nickname}</b>
                <span>{ROLE_SHORT[mate.player.role as PlayerRole] ?? mate.player.role} · {mate.player.overall} · relação {mate.relationship}</span>
              </button>
            </li>
          {/each}
        </ul>
        <button class="secondary-btn small promote-talk" on:click={chatReserve}>Conversar com {benchReserve.nick}</button>
        <p class="modal-note">Quem sai vai para o banco e não gosta (relação −12). Se o reserva for claramente melhor, o resto do elenco entende. O reserva joga na função da vaga; fora da função dele, rende 2 a menos.</p>
      </div>
    </div>
  {/if}

  {#if scoutOpen && career}
    <div class="modal-backdrop" role="presentation" on:click|self={closeScout}>
      <div class="modal scout-modal" role="dialog" aria-modal="true" aria-labelledby="scout-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="scout-title">Buscar jogador ou time · {career.year}</span>
          <button class="icon-btn" aria-label="Fechar" on:click={closeScout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <label class="scout-field">
          <span class="label">Nick ou nome do time</span>
          <input type="search" bind:value={scoutQuery} placeholder="ZywOo, FalleN, Vitality, FURIA" autocomplete="off" spellcheck="false" data-autofocus />
        </label>
        {#if scoutTeams.length}
          <ul class="scout-teams" aria-label="Times">
            {#each scoutTeams as org (org.id)}
              <li><button on:click={() => scoutTeam(org.id)}><TeamBadge id={org.id} name={org.name} size="sm" highlight={org.id === career.orgId} /><b>{org.name}</b><span>{teamTierLabel(currentLevelOf(career, org.id))}</span></button></li>
            {/each}
          </ul>
        {/if}
        {#if scoutQuery.trim().length < 2}
          <p class="modal-note">Digite 2 letras ou mais. A busca cobre o mundo inteiro da carreira: times, titulares, reservas e aposentados.</p>
        {:else if !scoutHits.length && !scoutTeams.length}
          <p class="modal-note">Nenhum jogador ou time com "{scoutQuery.trim()}" no mundo de {career.year}.</p>
        {:else}
          <ul class="scout-list">
            {#each scoutHits as hit (hit.nick + (hit.orgId ?? hit.orgName ?? ''))}
              <li class="scout-hit status-{hit.status}">
                <div class="scout-top">
                  {#if hit.orgId && sceneOrgById.has(hit.orgId)}<TeamBadge id={hit.orgId} name={hit.orgName ?? ''} size="md" highlight={hit.status === 'voce'} />{/if}
                  <div class="scout-who">
                    <b>{hit.nick}</b>
                    <span>
                      {#if hit.flag}<img class="scout-flag" src={`/flags/${hit.flag}.svg`} alt="" width="16" height="12" on:error={hideBroken} />{/if}
                      {[hit.spoken, hit.age !== null ? `${hit.age} anos` : null, hit.role ? ROLE_META[hit.role as PlayerRole]?.label ?? hit.role : null].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <CareerHonors honors={honorsFor(honorIndex, hit.nick)} />
                  {#if hit.overall}<span class="scout-ovr" title="Overall nesta temporada">{hit.overall}</span>{/if}
                </div>
                <p class="scout-note"><span class="scout-status">{SCOUT_STATUS[hit.status]}</span>{hit.note}</p>
                {#if hit.history.length}
                  <ol class="scout-history" aria-label={`Caminho de ${hit.nick}`}>
                    {#each hit.history as line}<li><span>{line.year}</span>{line.text}</li>{/each}
                  </ol>
                {/if}
                {#if hit.orgId && hit.status !== 'voce' && sceneOrgById.has(hit.orgId)}
                  <button class="link-btn scout-team" on:click={() => scoutTeam(hit.orgId)}>Ver o elenco da {hit.orgName}</button>
                {/if}
                {#if hit.status === 'livre' && career.orgId !== 'lan-house' && isWorldFreeAgent(career, hit.nick)}
                  {#if canRecruit(career)}
                    <button class="secondary-btn small scout-recruit" on:click={() => recruit(hit.nick)} title="A diretoria e ele decidem. Topando, ele vai para o seu banco e você escolhe quem ele substitui. Uma vez por temporada.">Chamar para o {orgOf(career.orgId).name}</button>
                  {:else}
                    <p class="scout-recruit-note">Você já chamou um jogador sem time nesta temporada.</p>
                  {/if}
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </div>
  {/if}

  {#if overviewOpen && live?.run.tournament && career}
    <div class="modal-backdrop" role="presentation" on:click|self={() => (overviewOpen = false)}>
      <div class="modal wide overview-modal" role="dialog" aria-modal="true" aria-labelledby="overview-title" use:focusInside>
        <header class="modal-head overview-top">
          <EventLogo name={career.calendar?.[liveIndex]?.name} size="lg" />
          <div>
            <h2 class="display" id="overview-title">{eventName(career.calendar?.[liveIndex]?.name ?? 'Campeonato')}</h2>
            <p>{[liveStageNow ? STAGE_NAME[liveStageNow] : null, stepNow?.label, eventTierLabel(career.calendar?.[liveIndex]?.tier, currentLevel)].filter(Boolean).join(' · ')}</p>
          </div>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (overviewOpen = false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <MajorOverview thirdPlace={hasThirdPlace(career.calendar?.[liveIndex])} hot={hotBracket} tournament={dayNow?.tournament ?? live.run.tournament} cursor={dayCursor} times={dayTimes} showLiveScores openDone onSeries={openSeriesSheet} userTeamId={live.userTeamId} userTeamName={orgOf(career.orgId).name} language="pt-BR" />
        {#if eventNews.length}<div class="overview-awards"><EventHeadlines items={eventNews} us={{ id: career.orgId, name: orgOf(career.orgId).name }} teamId={live.userTeamId} language="pt-BR" /></div>{/if}
        {#if liveAwards?.mvp}
          <div class="overview-awards">
            <p class="label">Os melhores até agora</p>
            <MajorAwardsPanel awards={liveAwards} photoOf={awardPhoto} soFar language="pt-BR" userTeamId={live.userTeamId} userTeamName={orgOf(career.orgId).name} />
          </div>
        {/if}
      </div>
    </div>
  {/if}

  {#if roleSheetOpen && career}
    <div class="modal-backdrop" role="presentation" on:click|self={() => (roleSheetOpen = false)}>
      <div class="modal role-sheet" role="dialog" aria-modal="true" aria-labelledby="role-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="role-title">Trocar de função · hoje você é {ROLE_META[career.role].label}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={() => (roleSheetOpen = false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <p class="happening-odds">O parceiro da função nova assume a sua antiga. Deu certo: +1 de overall. Deu errado: −2 até o fim da temporada. Uma vez por temporada.</p>
        <div class="happening-choices">
          {#each ROLE_CHOICES.filter((role) => role !== career?.role) as role (role)}
            <button class="happening-choice" on:click={() => pickRole(role)}><span>{ROLE_META[role].label}</span><small>Chance de encaixar: {roleChance(career, role)}%</small></button>
          {/each}
        </div>
      </div>
    </div>
  {/if}

  {#if worldOpen && career}
    <div class="modal-backdrop" role="presentation" on:click|self={closeWorld}>
      <div class="modal wide world-modal" role="dialog" aria-modal="true" aria-labelledby="world-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="world-title">Mundo · {career.year}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeWorld}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <CareerWorld state={career} hot={hotNow} onTeam={worldTeam} onPick={(semis, champion) => { if (career) career = savePick(career, semis, champion); }} start={worldTab} startBoard={worldBoard} newsKey={worldNews} />
      </div>
    </div>
  {/if}

  {#if trophiesOpen && career}
    <div class="modal-backdrop" role="presentation" on:click|self={closeTrophies}>
      <div class="modal wide trophy-room" role="dialog" aria-modal="true" aria-labelledby="trophy-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="trophy-title">Sala de troféus · {career.nick}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeTrophies}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="room-tabs" role="tablist" aria-label="Seções da sala de troféus">
          {#each ROOM_TABS as tab (tab.key)}
            <button role="tab" aria-selected={roomTab === tab.key} class:on={roomTab === tab.key} on:click={() => (roomTab = tab.key)}>{tab.label}</button>
          {/each}
        </div>

        {#if roomTab === 'titulos'}
          {#if shelf.length}<CareerTrophyShelf items={shelf} />{/if}
          {#each eras as era (`${era.orgId}:${era.from}`)}
            <section class="era-plate"><p class="label">Dinastia, {eraYears(era)}</p><h3>A era {orgOf(era.orgId).name}</h3><p>{era.titles} títulos grandes{era.majors ? `, ${era.majors} ${era.majors > 1 ? 'Majors' : 'Major'}` : ''}. {era.five.join(', ')}.</p></section>
          {/each}
          {#if moments.length}
            <p class="label trophy-sub">Campeonato por campeonato</p>
            <ol class="moments">
              {#each moments as moment (moment.key)}
                {@const isMajor = moment.tier === 'Major'}
                <li class:title={moment.placement === 'Campeão'} class:major-row={isMajor && (moment.placement === 'Campeão' || moment.mvp)}>
                  <button type="button" on:click={() => openPast(moment.past)}>
                  <span class="moment-year">{moment.year}</span>
                  <span class="moment-name"><span>{moment.name}{#if moment.tier && !isMajor}<small>{TIER_LABEL[moment.tier]}</small>{/if}</span>{#if moment.final}<em>Final {moment.final}</em>{/if}</span>
                  <span class="moment-tags">
                    {#if moment.placement === 'Campeão'}<span class="award" class:award-major={isMajor}>{isMajor ? 'Campeão do Major' : 'Campeão'}</span>{/if}
                    {#if moment.placement === 'Vice'}<span class="award mvp">{isMajor ? 'Vice do Major' : 'Vice'}</span>{/if}
                    {#if moment.mvp}<span class="award mvp" class:award-major={isMajor}>{isMajor ? 'MVP do Major' : 'MVP'}</span>{/if}
                    {#if moment.evp}<span class="award mvp">{isMajor ? 'EVP do Major' : 'EVP'}</span>{/if}
                    {#if moment.aces}<span class="tag">{moment.aces} ace{moment.aces > 1 ? 's' : ''}</span>{/if}
                  </span>
                  <svg class="mg-go" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7l-7 7" /></svg>
                  </button>
                </li>
              {/each}
            </ol>
          {:else}
            <p class="muted-line">Nenhum título ainda. Título, vice, MVP e EVP de evento e ace entram aqui.</p>
          {/if}
          <CareerSouvenirs stickers={majorStickers(career)} medals={medalCount(career)} nick={career.nick} />
          <dl class="trophy-tiers">
            {#each TROPHY_TIERS as tier (tier)}
              <div class:has={trophies.byTier[tier] > 0} class:major={tier === 'Major'}><dt>{tier === 'Major' ? 'Majors' : `Títulos ${TIER_LABEL[tier]}`}</dt><dd>{trophies.byTier[tier]}</dd></div>
            {/each}
            <div class:has={trophies.majorMvps > 0} class:major={trophies.majorMvps > 0}><dt>MVP de Major</dt><dd>{trophies.majorMvps}</dd></div>
            <div class:has={trophies.mvps - trophies.majorMvps > 0}><dt>MVP de evento</dt><dd>{trophies.mvps - trophies.majorMvps}</dd></div>
            <div class:has={trophies.evps > 0}><dt>EVP de evento</dt><dd>{trophies.evps}</dd></div>
          </dl>
          <p class="label trophy-sub">Vices · {trophies.runnerUps}</p>
          <dl class="trophy-tiers">
            {#each TROPHY_TIERS as tier (tier)}
              <div class:has={trophies.runnerUpByTier[tier] > 0}><dt>{tier === 'Major' ? 'Vice de Major' : `Vices ${TIER_LABEL[tier]}`}</dt><dd>{trophies.runnerUpByTier[tier]}</dd></div>
            {/each}
          </dl>

        {:else if roomTab === 'premios'}
          <dl class="trophy-tiers">
            <div class:has={trophies.hltvBest !== null} class:major={trophies.hltvBest === 1}><dt>Melhor HLTV</dt><dd>{trophies.hltvBest ? `#${trophies.hltvBest}` : '—'}</dd></div>
            <div class:has={trophies.hltvTop1 > 0} class:major={trophies.hltvTop1 > 0}><dt>Top 1 do mundo</dt><dd>{trophies.hltvTop1}</dd></div>
            <div class:has={trophies.hltvTop20 > 0}><dt>Anos no Top 20</dt><dd>{trophies.hltvTop20}</dd></div>
            <div class:has={trophies.rookie} class:major={trophies.rookie}><dt>Rookie of the Year</dt><dd>{trophies.rookie ? 'Sim' : 'Não'}</dd></div>
            <div class:has={trophies.majorMvps > 0} class:major={trophies.majorMvps > 0}><dt>MVP de Major</dt><dd>{trophies.majorMvps}</dd></div>
          </dl>
          {#if career.history.length}
            <div class="season-table" role="table" aria-label="Temporada a temporada">
              <div class="st-row st-head" role="row">
                <span role="columnheader">Ano</span><span role="columnheader">Time</span><span role="columnheader">Rating</span><span role="columnheader">HLTV</span><span role="columnheader">Títulos</span><span role="columnheader">MVPs</span><span role="columnheader">Destaque</span>
              </div>
              {#each [...career.history].reverse() as log (log.seasonNumber)}
                {@const majorTitles = log.tournaments.filter((result) => result.placement === 'Campeão' && result.tier === 'Major').length}
                {@const mvpAll = log.tournaments.filter((result) => result.mvp?.you).length}
                {@const mvpMajor = log.tournaments.filter((result) => result.mvp?.you && result.tier === 'Major').length}
                <div class="st-row" role="row" class:st-gold={log.hltvRank === 1 || majorTitles > 0}>
                  <span class="st-year" role="cell">{log.year}</span>
                  <span class="st-team" role="cell"><TeamBadge id={log.orgId} name={log.orgName} size="sm" /><b>{log.orgName}</b></span>
                  <span class="st-rating" role="cell" class:hot={log.seasonRating >= 1.2} class:good={log.seasonRating >= 1.08 && log.seasonRating < 1.2} class:low={log.seasonRating < 0.98}>{log.seasonRating.toFixed(2)}</span>
                  <span class="st-hltv" role="cell">{#if log.hltvRank}<span class="st-rank" class:top1={log.hltvRank === 1} class:top20={log.hltvRank > 1 && log.hltvRank <= 20}>#{log.hltvRank}</span>{:else}<span class="st-dim">fora</span>{/if}</span>
                  <span class="st-num" role="cell"><span class="st-cap">Títulos</span>{#if log.titles}<b>{log.titles}</b>{#if majorTitles}<span class="award award-major small">{majorTitles} Major</span>{/if}{:else}<span class="st-dim">0</span>{/if}</span>
                  <span class="st-num" role="cell"><span class="st-cap">MVPs</span>{#if mvpAll}<b>{mvpAll}</b>{#if mvpMajor}<span class="award award-major small">{mvpMajor} de Major</span>{/if}{:else}<span class="st-dim">0</span>{/if}</span>
                  <span class="st-badges" role="cell">
                    {#if log.hltvRank === 1}<span class="award award-major small">Melhor do mundo</span>{/if}
                    {#if log.rookie?.you}<span class="award small">Rookie of the Year</span>{/if}
                    {#if log.hltvRank !== 1 && !log.rookie?.you}<span class="st-dim">·</span>{/if}
                  </span>
                </div>
              {/each}
            </div>
            {@const lastLog2 = career.history.at(-1)}
            {#if lastLog2?.hltvTop?.length}
              <CareerHltvTop year={lastLog2.year} top={lastLog2.hltvTop} rookie={lastLog2.rookie ?? null} myRank={lastLog2.hltvRank ?? null} myRating={lastLog2.seasonRating} compact={true} />
            {/if}
          {:else}
            <p class="muted-line">O Top 20 HLTV e o Rookie of the Year saem no fim de cada temporada. Rookie só vale no ano da sua estreia em Major.</p>
          {/if}

        {:else if roomTab === 'historia'}
          {#if marks.length}
            <section class="marks" aria-label="Marcos da carreira"><p class="label trophy-sub">Marcos</p><ul>{#each marks as mark (`${mark.kind}:${mark.value}`)}<li><b>{milestoneTitle(mark)}</b><span>{milestoneText(mark)}</span></li>{/each}</ul></section>
          {/if}
          {#if lifeLog}
            <dl class="trophy-tiers">
              <div class:has={lifeLog.decisions.length > 0}><dt>Decisões</dt><dd>{lifeLog.decisions.length}</dd></div>
              <div class:has={lifeLog.talks.length > 0}><dt>Conversas</dt><dd>{lifeLog.talks.length}</dd></div>
              <div class:has={lifeLog.grudges.length > 0} class:major={lifeLog.grudges.length > 0}><dt>Atravessados</dt><dd>{lifeLog.grudges.length}</dd></div>
            </dl>
            {#if lifeLog.marks.length || lifeLog.grudges.length}
              <p class="log-marks">{#if lifeLog.marks.length}<b>Marcas que voltam:</b> {lifeLog.marks.join(' · ')}.{/if}{#if lifeLog.grudges.length} <b>Atravessado com você:</b> {lifeLog.grudges.join(', ')}.{/if}</p>
            {/if}
            <div class="log-cols">
              <section aria-label="Decisões fora do servidor">
                <p class="label">Acontecimentos e dilemas</p>
                {#if lifeLog.decisions.length}
                  <ol class="log-list">
                    {#each lifeLog.decisions as row (row.key)}
                      <li>
                        <span class="log-when">{row.when}</span>
                        <span class="log-body"><span class="log-head"><b>{row.title}</b>{#if row.severity}<i class="sev sev-{row.severity}">{row.severity === 'critico' ? 'Crítico' : 'Grave'}</i>{/if}</span>{#if row.choice}<small>{row.kind === 'Dilema' ? 'Dilema' : 'Você'}: {row.choice}{row.success === true ? ' · saiu como queria' : row.success === false ? ' · não saiu como queria' : ''}</small>{/if}</span>
                      </li>
                    {/each}
                  </ol>
                {:else}
                  <p class="muted-line">Acontecimentos e dilemas aparecem aqui com a sua escolha.</p>
                {/if}
              </section>
              <section aria-label="Conversas">
                <p class="label">Conversas (últimas 30)</p>
                {#if lifeLog.talks.length}
                  <ol class="log-list">
                    {#each lifeLog.talks as row (row.key)}
                      <li>
                        <span class="log-when">{row.when}</span>
                        <span class="log-body"><span class="log-head"><b>{row.who}</b> · {row.situation}</span><small>Você: {row.answer}{row.delta ? ` · relação ${row.delta > 0 ? '+' : '−'}${Math.abs(row.delta)}` : ''}</small></span>
                      </li>
                    {/each}
                  </ol>
                {:else}
                  <p class="muted-line">Converse com titulares, reserva e coach: o que você responde fica guardado.</p>
                {/if}
              </section>
            </div>
          {/if}

        {:else}
          <dl class="trophy-tiers">
            <div class:has={trophies.aces > 0} class:major={trophies.aces > 0}><dt>Aces</dt><dd>{trophies.aces}</dd></div>
            <div class:has={trophies.clutches > 0}><dt>Clutches</dt><dd>{trophies.clutches}</dd></div>
            <div class:has={playReel.length > 0}><dt>Guardadas</dt><dd>{playReel.length}</dd></div>
          </dl>
          {#if playReel.length}
            <ol class="play-reel">
              {#each playReel as play, playIndex (playIndex)}
                <li>
                  <span class="tag" class:gold={play.kind === 'ace' || play.kind === 'comeback'} class:major={play.kind === 'clutch' && (play.against ?? 1) >= 3}>{PLAY_LABEL(play)}</span>
                  <span class="pr-where"><b>{play.map}</b> · round {play.round} · vs {play.opponent}</span>
                  <span class="pr-event">{play.event}</span>
                </li>
              {/each}
            </ol>
          {:else}
            <p class="muted-line">Ace, quad, clutch e virada de 7 ou mais aparecem aqui com mapa, round, adversário e campeonato.</p>
          {/if}
        {/if}
      </div>
    </div>
  {/if}

  {#if statsOpen && lastEventReport}
    <div class="modal-backdrop" role="presentation" on:click|self={closeStats}>
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="stats-title" use:focusInside>
        <header class="modal-head">
          <span class="eyebrow" id="stats-title">{eventName(lastEventReport.name)} · {placeOf(lastEventReport)}</span>
          <button class="icon-btn" aria-label="Fechar" data-autofocus on:click={closeStats}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="event-report">
          <CareerEventReport stats={lastEventReport.stats} players={lastEventReport.players} meId={`${career?.seed ?? ''}:me`} roleLabel={(role) => ROLE_META[role as PlayerRole]?.label ?? role} />
        </div>
      </div>
    </div>
  {/if}

  {#if career && !live && !career.pendingHappening && !happeningResult && (career.pendingRival || rivalResult)}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening rival" role="alertdialog" aria-modal="true" aria-labelledby="rival-title" use:focusInside>
        {#if rivalResult}
          <span class="eyebrow">Provocação · sua resposta</span>
          <h2 class="display" id="rival-title">{rivalResult.title}</h2>
          <p class="happening-line">{rivalResult.line}</p>
          <button class="cta" data-autofocus on:click={closeRival}>{queuedStart ? 'Ir para o campeonato' : 'Continuar'}</button>
        {:else if career.pendingRival}
          <span class="eyebrow">Provocação · antes do {career.calendar?.[career.pendingRival.eventIndex]?.name ?? 'campeonato'}</span>
          <h2 class="display" id="rival-title">{career.pendingRival.nick} ({career.pendingRival.role} da {career.pendingRival.orgName}) provocou você</h2>
          <p class="rival-quote">{career.pendingRival.line}</p>
          {#if rivalPast}<p class="happening-odds">Placar entre vocês: {rivalPast.wins} a {rivalPast.losses}.</p>{/if}
          <div class="happening-choices">
            {#each RIVAL_CHOICES as choice, choiceIndex (choice.key)}
              <button class="happening-choice" data-autofocus={choiceIndex === 0 ? '' : undefined} on:click={() => chooseRival(choice.key)}><span>{choice.text}</span><small>{choice.hint}</small></button>
            {/each}
          </div>
          <p class="happening-odds">Se a {career.pendingRival.orgName} cruzar o seu caminho neste campeonato, o confronto vale moral e fãs.</p>
        {/if}
      </div>
    </div>
  {/if}

  {#if career && !live && !tourDue && !tourOpen && (career.pendingTalk || talkResult) && !career.pendingHappening && !happeningResult && !career.pendingRival && !rivalResult && !career.pendingMove}
    {@const talk = career.pendingTalk}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening talk" role="alertdialog" aria-modal="true" aria-labelledby="talk-title" use:focusInside>
        {#if talkResult}
          <span class="eyebrow">{MOMENT_LABEL[talkResult.moment]}{talkResult.moment === 'season' ? '' : ` · ${talkResult.situation}`}</span>
          <h2 class="display" id="talk-title">{talkResult.who}</h2>
          <p class="happening-line" class:bad={!talkResult.good}>{talkResult.line}</p>
          {#if talkResult.tip}<p class="talk-tip"><b>Dica:</b> {talkResult.tip}</p>{/if}
          {#if talkResult.chips.length}
            <ul class="happening-chips">
              {#each talkResult.chips as chip (chip.label)}
                <li class:up={chip.label === 'Cansaço' || chip.label === 'Pressão' ? chip.value < 0 : chip.value > 0} class:down={chip.label === 'Cansaço' || chip.label === 'Pressão' ? chip.value > 0 : chip.value < 0}>{chip.label} {chip.value > 0 ? '+' : '−'}{Math.abs(chip.value)}</li>
              {/each}
            </ul>
          {/if}
          <button class="cta" data-autofocus on:click={closeTalk}>{queuedStart && career.calendar?.[queuedStart.index]?.status === 'UPCOMING' ? 'Ir para o campeonato' : 'Continuar'}</button>
        {:else if talk}
          <span class="eyebrow">{MOMENT_LABEL[talk.moment]}{talk.moment === 'season' ? '' : ` · ${SITUATION_LABEL[talk.situation]}`}</span>
          <h2 class="display" id="talk-title">{talk.speaker.name}<small class="talk-who">{talk.speaker.kind === 'coach' ? 'coach' : `${talk.speaker.kind === 'reserve' ? 'reserva · ' : ''}${ROLE_SHORT[talk.speaker.role as PlayerRole] ?? ''}`}</small></h2>
          <p class="talk-quote">{talk.told ? talk.line : `“${talk.line}”`}</p>
          <div class="happening-choices">
            {#each talk.options as option, optionIndex (option.key)}
              <button class="happening-choice" data-autofocus={optionIndex === 0 ? '' : undefined} on:click={() => answerPendingTalk(option.key)}>{option.text}</button>
            {/each}
          </div>
          <button class="link-btn talk-skip" on:click={closeTalk}>Deixar para depois</button>
        {/if}
      </div>
    </div>
  {/if}

  {#if career && !live && (career.pendingDilemma || dilemmaResult) && !career.pendingHappening && !happeningResult && !career.pendingTalk && !talkResult && !career.pendingMove}
    {@const dilemma = career.pendingDilemma ? DILEMMA_BY_ID.get(career.pendingDilemma.id) : null}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening" role="alertdialog" aria-modal="true" aria-labelledby="dilemma-title" use:focusInside>
        {#if dilemmaResult}
          <span class="eyebrow">Dilema da semana</span>
          <h2 class="display" id="dilemma-title">{dilemmaResult.title}</h2>
          <p class="happening-line">{dilemmaResult.line}</p>
          {#if dilemmaResult.chips.length}
            <ul class="happening-chips">
              {#each dilemmaResult.chips as chip (chip.label)}
                <li class:up={chip.kind === 'fatigue' || chip.label === 'Saudade' ? chip.value < 0 : chip.value > 0} class:down={chip.kind === 'fatigue' || chip.label === 'Saudade' ? chip.value > 0 : chip.value < 0}>{chipText(chip)}</li>
              {/each}
            </ul>
          {/if}
          <button class="cta" data-autofocus on:click={closeDilemma}>Continuar</button>
        {:else if dilemma}
          <span class="eyebrow">Dilema da semana · uma escolha, sem volta</span>
          <h2 class="display" id="dilemma-title">{dilemma.title}</h2>
          <div class="happening-choices">
            {#each dilemma.options as option, optionIndex (option.key)}
              <button class="happening-choice" data-autofocus={optionIndex === 0 ? '' : undefined} on:click={() => chooseDilemma(option.key)}>{option.text}</button>
            {/each}
          </div>
          <p class="happening-odds">Cada caminho tem um custo. O efeito depende do seu momento (saudade, corpo, cansaço).</p>
        {/if}
      </div>
    </div>
  {/if}

  {#if career && !live && (career.pendingInterview || interviewResult) && !career.pendingHappening && !happeningResult && !career.pendingRival && !rivalResult && !career.pendingTalk && !talkResult && !career.pendingDilemma && !dilemmaResult && !career.pendingMove}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening interview" role="alertdialog" aria-modal="true" aria-labelledby="interview-title" use:focusInside>
        {#if interviewResult}
          <span class="eyebrow">Entrevista · a sua resposta</span>
          <h2 class="display" id="interview-title">“{interviewResult.quote}”</h2>
          <p class="happening-line">{interviewResult.line}</p>
          {#if interviewResult.chips.length}
            <ul class="happening-chips">
              {#each interviewResult.chips as chip (chip.label)}
                <li class:up={chip.kind === 'fatigue' ? chip.value < 0 : chip.value > 0} class:down={chip.kind === 'fatigue' ? chip.value > 0 : chip.value < 0}>{chipText(chip)}</li>
              {/each}
            </ul>
          {/if}
          <button class="cta" data-autofocus on:click={closeInterview}>{queuedStart ? 'Ir para o campeonato' : 'Continuar'}</button>
        {:else if career.pendingInterview}
          {@const interview = interviewView(career.pendingInterview, $game.language)}
          <span class="eyebrow">Entrevista · {career.pendingInterview.moment === 'pre' ? 'antes' : 'depois'} do {career.calendar?.[career.pendingInterview.eventIndex]?.name ?? 'campeonato'}</span>
          <h2 class="display" id="interview-title">{interview.question}</h2>
          <div class="happening-choices">
            {#each interview.answers as answer, answerIndex (answer.tone)}
              <button class="happening-choice" data-autofocus={answerIndex === 0 ? '' : undefined} on:click={() => chooseInterview(answer.tone)}><b class="tone">{answer.label}</b><span>“{answer.quote}”</span><small>{answer.hint}</small></button>
            {/each}
          </div>
          <button class="secondary-btn talk-skip" on:click={closeInterview}>Passar sem falar</button>
        {/if}
      </div>
    </div>
  {/if}

  {#if arenaNow}
    {@const moment = arenaNow.moment}
    {@const say3 = (text: readonly [string, string, string]) => sayDay(text, $game.language)}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening arena-now" role="alertdialog" aria-modal="true" aria-labelledby="arena-title" use:focusInside>
        <span class="eyebrow">{moment.kind === 'pc' ? L(`Você tem ${PC_SECONDS} segundos`, `You have ${PC_SECONDS} seconds`, `Tienes ${PC_SECONDS} segundos`) : moment.kind === 'pause' ? L(`Pausa técnica · round ${moment.round + 1}`, `Technical pause · round ${moment.round + 1}`, `Pausa técnica · ronda ${moment.round + 1}`) : L(`Intervalo · mapa ${moment.map + 1}`, `Break · map ${moment.map + 1}`, `Descanso · mapa ${moment.map + 1}`)}</span>
        <h2 class="display" id="arena-title">{moment.kind === 'pc' ? say3(PC_TEXT[moment.problem!].title) : moment.kind === 'pause' ? L('A produção parou o jogo', 'Production stopped the match', 'La producción detuvo el partido') : L('Dez minutos até o próximo mapa', 'Ten minutes until the next map', 'Diez minutos hasta el próximo mapa')}</h2>
        {#if moment.kind === 'pc'}<p class="happening-line">{say3(PC_TEXT[moment.problem!].text)}</p><i class="arena-clock" style:animation-duration={`${PC_SECONDS}s`} aria-hidden="true"></i>{:else if moment.kind === 'pause'}<p class="happening-line">{L('Quem vinha embalado pode esfriar.', 'Whoever had momentum may cool off.', 'Quien venía embalado puede enfriarse.')}</p>{/if}
        <div class="happening-choices">
          {#if moment.kind === 'pc'}
            {#each PC_FIXES as fix (fix.key)}<button class="happening-choice" on:click={() => answerArena(fix.key)}><b class="tone">{say3(fix.text)}</b></button>{/each}
          {:else}
            {#each moment.kind === 'pause' ? PAUSE_PICKS : BREAK_PICKS as item (item.key)}<button class="happening-choice" on:click={() => answerArena(item.key)}><b class="tone">{say3(item.text)}</b><small>{say3(item.hint)}</small></button>{/each}
          {/if}
        </div>
      </div>
    </div>
  {/if}

  {#if zoneNow}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening interview" role="alertdialog" aria-modal="true" aria-labelledby="zone-title" use:focusInside>
        <span class="eyebrow">{L('Entrevista', 'Interview', 'Entrevista')} · {zoneNow.won ? L('depois da vitória', 'after the win', 'después de la victoria') : L('depois da derrota', 'after the loss', 'después de la derrota')}</span>
        <h2 class="display" id="zone-title">{zoneNow.question}</h2>
        <div class="happening-choices">
          {#each zoneNow.answers as answer, answerIndex (answer.tone)}
            <button class="happening-choice" data-autofocus={answerIndex === 0 ? '' : undefined} on:click={() => answerZone(answer.tone)}><b class="tone">{answer.label}</b><span>“{answer.quote}”</span><small>{answer.hint}</small></button>
          {/each}
        </div>
        <button class="secondary-btn talk-skip" on:click={() => answerZone(null)}>{L('Passar sem falar', 'Walk past', 'Pasar sin hablar')}</button>
      </div>
    </div>
  {/if}

  {#if career && !live && (career.pendingHappening || happeningResult)}
    {@const pendingEvent = pendingHappeningView(career)}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening" role="alertdialog" aria-modal="true" aria-labelledby="happening-title" use:focusInside>
        {#if happeningResult}
          <span class="eyebrow">{happeningResult.trigger} · {happeningResult.offer ? 'proposta de função' : happeningResult.success ? 'deu certo' : 'deu errado'}</span>
          <h2 class="display" id="happening-title">{happeningResult.situation}</h2>
          <p class="happening-line" class:bad={!happeningResult.success}>{happeningResult.line}</p>
          {#if happeningResult.chips.length}
            <ul class="happening-chips">
              {#each happeningResult.chips as chip (chip.label)}
                <li class:up={chip.value > 0} class:down={chip.value < 0}>{chip.display ?? `${chip.label} ${chip.value > 0 ? '+' : '−'}${Math.abs(chip.value)}`}</li>
              {/each}
            </ul>
          {/if}
          <button class="cta" data-autofocus on:click={closeHappening}>{queuedStart && career?.calendar?.[queuedStart.index]?.status === 'UPCOMING' && !career?.pendingMove ? ((career?.benchedEvents ?? 0) > 0 ? 'Ver o time jogar sem você' : 'Ir para o campeonato') : 'Continuar'}</button>
        {:else if pendingEvent && career.pendingHappening}
          <span class="eyebrow">Acontecimento · {TRIGGER_LABEL[career.pendingHappening.trigger]} · {pendingEvent.phase}{#if pendingEvent.severity === 'grave' || pendingEvent.severity === 'critico'}<b class="sev sev-{pendingEvent.severity}">{SEVERITY_LABEL[pendingEvent.severity]}</b>{/if}</span>
          <h2 class="display" id="happening-title">{pendingEvent.situation}</h2>
          <div class="happening-choices">
            {#each pendingEvent.choices as choice, choiceIndex (choiceIndex)}
              <button class="happening-choice" data-autofocus={choiceIndex === 0 ? '' : undefined} on:click={() => chooseHappening(choiceIndex)}>{choice}</button>
            {/each}
          </div>
          {#if pendingEvent.odds}<p class="happening-odds">Chance de sair como você quer: <b>{Math.round(happeningSuccessChance(career) * 100)}%</b> (seu Mental e sua moral).</p>{/if}
        {/if}
      </div>
    </div>
  {/if}

  {#if career && !live && crisisOf(career)?.stage === 'reuniao' && !career.pendingMove && !career.pendingHappening && !happeningResult && !career.pendingTalk && !talkResult && !career.pendingDilemma && !dilemmaResult && !career.pendingRival && !rivalResult && !career.pendingInterview && !interviewResult}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide happening" role="alertdialog" aria-modal="true" aria-labelledby="club-title" aria-describedby="club-text" use:focusInside>
        <span class="eyebrow">Reunião com a diretoria</span>
        <h2 class="display" id="club-title">O futuro do {orgOf(career.orgId).name} está em dúvida</h2>
        <p class="happening-line" id="club-text">A organização estuda deixar o CS e quer saber o que você vai fazer. Se ela sair, o elenco pode seguir junto até alguém comprar os cinco.</p>
        <div class="happening-choices">
          <button class="happening-choice" data-autofocus on:click={() => meetClub('fica')}>Fico com o time<small>Elenco +{MEETING_BOND}, confiança do coach +{MEETING_TRUST}</small></button>
          <button class="happening-choice" disabled={!canLeaveCrisis(career)} on:click={() => meetClub('sai')}>Quero sair<small>{canLeaveCrisis(career) ? 'O clube te libera sem multa e o agente procura time' : 'Você já trocou de time nesta temporada, ou ela já acabou'}</small></button>
        </div>
      </div>
    </div>
  {/if}

  {#if career?.pendingMove && !live}
    {@const move = career.pendingMove}
    <div class="modal-backdrop" role="presentation">
      <div class="modal wide move-sheet" class:cut={move.kind === 'cut' || move.kind === 'folded'} role="alertdialog" aria-modal="true" aria-labelledby="move-title" aria-describedby="move-reason" use:focusInside>
        <p class="eyebrow">{move.kind === 'cut' ? 'Mercado · corte' : move.kind === 'folded' ? 'Mercado · o seu time acabou' : move.kind === 'request' ? 'Mercado · você pediu para sair' : 'Mercado · proposta no meio da temporada'}</p>
        <h2 class="display" id="move-title">{move.kind === 'cut' ? `O ${orgOf(career.orgId).name} te cortou` : move.kind === 'folded' ? 'Seu time ficou sem organização' : move.kind === 'request' ? (move.offers.length ? 'Quem quer você' : 'Ninguém fez proposta') : `${move.offers[0]?.orgName ?? 'Um time de cima'} quer você agora`}</h2>
        <p class="move-reason" id="move-reason">{move.reason}{move.kind === 'cut' ? ' Escolha para onde ir. A temporada continua no time novo.' : move.kind === 'folded' ? (move.offers.length ? ' Se assinar com outro time, você joga o resto da temporada lá.' : ' Nenhum outro time fez proposta agora.') : move.offers.length ? ' Se aceitar, você joga o resto da temporada lá.' : ''}</p>
        <HubOffers bare phone={viewWidth < 760} title="" offers={moveCards(career, move, $myPhoto)} />
      </div>
    </div>
  {/if}

  {#if studyOpen && career && currentEntry}
    <div class="modal-backdrop" role="presentation" on:click|self={() => (studyOpen = false)}>
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="study-title" use:focusInside>
        <header class="modal-head">
          <h2 class="display match-title" id="study-title">Estudar um time</h2>
          <button class="icon-btn" aria-label={L('Fechar', 'Close', 'Cerrar')} data-autofocus on:click={() => (studyOpen = false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <p class="study-note">Quem está em {eventName(currentEntry.name)}. {tidesActive(career.seed, career.seasonNumber) ? 'Estudar na semana vale o triplo de estudar no dia. Pode pegar em cheio, em parte ou não pegar, e time que vocês venceram estudando pode ter mudado o jogo. Time que ganha muito é mais fácil de ler.' : 'Caiu contra ele: vantagem no jogo e o que o coach achou.'} Não caiu: o estudo se perde. Usa 1 bloco da semana.</p>
        {#if myRead}<p class="study-note"><b>Quem lê o jogo no seu time:</b> {readText(myRead)}. IGL e coach bons fazem o estudo pegar mais e deixam vocês menos lidos.</p>{/if}
        <div class="study-list">
          {#each studyField as team (team.orgId)}<button type="button" class="study-team" on:click={() => studyOne({ orgId: team.orgId, name: team.name })}><TeamBadge id={team.orgId} orgId={team.orgId} name={team.name} size="sm" /><span><b>{team.name}</b>{#if rivalReads[team.orgId]}<small>{chanceOf(rivalReads[team.orgId].odds)}% de pegar em cheio</small><small class="who">{readText(rivalReads[team.orgId].read)}</small>{/if}{#if (skids[team.orgId] ?? 0) >= SKID.from}<small>{skids[team.orgId]} derrotas seguidas</small><small>Estudar vale mais</small>{/if}</span></button>{/each}
        </div>
      </div>
    </div>
  {/if}

  {#if matchOpen}
    <div class="modal-backdrop on-top" role="presentation" on:click|self={() => (matchOpen = null)}>
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="match-title" use:focusInside>
        <header class="modal-head">
          <h2 class="display match-title" id="match-title">{matchOpen.title}</h2>
          <button class="icon-btn" aria-label={L('Fechar', 'Close', 'Cerrar')} data-autofocus on:click={() => (matchOpen = null)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <MatchSheet sheet={matchOpen.sheet} live={matchOpen.live} photoOf={nickPhoto} language={$game.language} />
      </div>
    </div>
  {/if}

  {#if confirming}
    <div class="modal-backdrop" role="presentation" on:click|self={closeConfirm}>
      <div class="modal confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body" use:focusInside>
        <h2 class="display" id="confirm-title">{confirming.title}</h2>
        <p id="confirm-body">{confirming.body}</p>
        <div class="confirm-actions">
          <button class="secondary-btn" data-autofocus on:click={closeConfirm}>{confirming.cancelLabel ?? 'Cancelar'}</button>
          <button class={confirming.danger ? 'danger-btn solid' : 'cta inline'} on:click={confirmNow}>{confirming.confirmLabel}</button>
        </div>
      </div>
    </div>
  {/if}
</main>

<style>
  /* Barra de rolagem própria — SÓ nesta página (o resto do jogo e o online ficam como estão): fina, reta, no
     tom das linhas, acende no accent com o mouse. scrollbar-color cobre Firefox/Chromium 121+; ::-webkit-* o resto. */
  :global(html:has(.pc-page)) { overflow-x: clip; scrollbar-color: color-mix(in srgb, var(--muted) 45%, var(--line)) var(--bg); }
  :global(html:has(.pc-page) *) { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--muted) 45%, var(--line)) transparent; }
  :global(html:has(.pc-page) *:hover) { scrollbar-color: color-mix(in srgb, var(--accent) 60%, var(--line)) transparent; }
  :global(html:has(.pc-page) ::-webkit-scrollbar) { width: 10px; height: 10px; }
  :global(html:has(.pc-page) ::-webkit-scrollbar-track) { background: transparent; }
  :global(html:has(.pc-page) ::-webkit-scrollbar-thumb) { background: color-mix(in srgb, var(--muted) 45%, var(--line)); border: 3px solid transparent; background-clip: padding-box; }
  :global(html:has(.pc-page) ::-webkit-scrollbar-thumb:hover) { background: var(--accent); background-clip: padding-box; }

  /* Tudo reto: 90° em tudo que esta página toca — o padrão do 13a0. Display condensado (Big Shoulders) e corpo
     Archivo só nesta página; as cartas do jogo trazem as próprias fontes. */
  .page {
    --display: 'Big Shoulders Display', 'Arial Narrow', Impact, sans-serif;
    --body: Archivo, Inter, Arial, sans-serif;
    --gold: #d9a441;
    --quarter: #9aa6b3;
    --semi: #e09a62;
    --vice: #c9d1d9;
    --ct: #5aa9ff;
    --t: #e0a63a;
    padding-block: 24px 80px;
    display: grid;
    gap: 16px;
    font-family: var(--body);
  }
  /* No claro, os três tons do jogo um passo mais escuros: texto pequeno passa de 4,5:1 também em cima de --surface-2. */
  :global(:root[data-theme='light']) .page { --muted: #566069; --accent: #4f6900; --accent-2: #b03a0c; --danger: #b4231c; --gold: #8a6210; --quarter: #59636e; --semi: #9a5420; --vice: #4b5560; --ct: #1b59a8; --t: #7d5200; }
  .page :global(button) { border-radius: 0; }
  .display { margin: 0; font-family: var(--display); font-weight: 900; text-transform: uppercase; letter-spacing: .005em; line-height: .9; }
  .eyebrow { margin: 0 0 8px; color: var(--accent); font: 700 12px/1.2 var(--body); letter-spacing: .14em; text-transform: uppercase; }
  .eyebrow.small { margin-top: 20px; }
  .label { margin: 0 0 8px; color: var(--muted); font: 700 12px/1.2 var(--body); letter-spacing: .12em; text-transform: uppercase; }
  section { min-width: 0; }
  .section-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px 16px; flex-wrap: wrap; margin-bottom: 10px; }
  .section-head > span { color: var(--muted); font-size: 13px; }
  .h2 { font-size: clamp(28px, 4vw, 40px); }

  /* Botões */
  .cta { width: 100%; min-height: 56px; margin-top: 18px; padding: 0 20px; border: 0; background: var(--accent); color: #0c0f04; font: 900 22px/1 var(--display); letter-spacing: .04em; text-transform: uppercase; cursor: pointer; transition: transform .16s ease, box-shadow .16s ease; }
  .cta:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 10px 28px color-mix(in srgb, var(--accent) 22%, transparent); }
  .cta:active:not(:disabled) { transform: translateY(0); }
  .cta.inline { width: auto; margin-top: 0; }
  .secondary-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 700 13px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; cursor: pointer; transition: border-color .16s ease, color .16s ease; }
  .secondary-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .secondary-btn:disabled { opacity: 1; border-style: dashed; color: var(--muted); background: transparent; }
  .secondary-btn.small { min-height: 34px; padding: 0 8px; font-size: 12px; letter-spacing: .04em; }
  .danger-btn { min-height: 44px; padding: 0 16px; border: 1px solid color-mix(in srgb, var(--danger) 55%, var(--line)); background: transparent; color: var(--danger); font: 700 13px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
  .danger-btn:hover, .danger-btn.solid { background: var(--danger); color: #140404; border-color: var(--danger); }
  :global(:root[data-theme='light']) .danger-btn:hover, :global(:root[data-theme='light']) .danger-btn.solid { color: #fff; }
  .icon-btn { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); cursor: pointer; }
  .icon-btn:hover { border-color: var(--accent); color: var(--accent); }
  .page :global(button:focus-visible), .page :global(a:focus-visible), .page :global(input:focus-visible), .page :global(select:focus-visible), .page :global(summary:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }


  .draw { display: grid; gap: 12px; }
  .hint { margin: 0; font-size: 15px; line-height: 1.45; }
  .cards { display: grid; grid-template-columns: repeat(var(--options), minmax(0, 1fr)); gap: 12px; }
  .card { display: flex; flex-direction: column; align-items: stretch; gap: 10px; min-width: 0; padding: 16px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 500 14px/1.45 var(--body); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms cubic-bezier(.23, 1, .32, 1); }
  .card:active { transform: scale(.985); }
  .card .seat b { color: var(--text); }
  .card .seat, .card small, .card .num { color: var(--muted); font-size: 14px; }
  .card .num { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--line); }
  .card-cta { display: grid; flex: none; place-items: center; min-height: 48px; background: var(--accent); color: #0c0f04; font: 900 19px/1 var(--display); letter-spacing: .03em; text-transform: uppercase; }
  :global(:root[data-theme='light']) .card-cta, :global(:root[data-theme='light']) .cta { color: #fff; }
  .card.lan { border-style: dashed; }
  /* Nome em uma ou duas linhas: o topo tem a mesma altura, e elenco, região e botão ficam alinhados de carta em carta. */
  @media (min-width: 760px) { .card :global(.bill) { min-height: 94px; } }
  .card.lan .card-cta { background: transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted) 55%, var(--line)); color: var(--text); }
  .deal { animation: deal-in 280ms cubic-bezier(.23, 1, .32, 1) backwards; animation-delay: var(--deal, 0ms); }
  @keyframes deal-in { from { opacity: 0; transform: translateY(10px); } }

  /* Central do jogador: quem é você e as ferramentas, o que vem agora, e embaixo você, o time e o mundo. */
  .central { display: grid; gap: 12px; min-width: 0; }
  .topline { display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; min-width: 0; }
  .who { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .who > div { min-width: 0; }
  .nick { overflow: hidden; font-size: 38px; line-height: 1; text-overflow: ellipsis; white-space: nowrap; }
  .sub { margin: 3px 0 0; overflow: hidden; color: var(--muted); font-size: 14px; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
  .rail-tools { display: flex; flex: none; gap: 6px; }
  .rail-search, .rail-world { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-width: 44px; min-height: 44px; padding: 0 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 700 14px/1 var(--body); cursor: pointer; transition: border-color 160ms ease, color 160ms ease; }
  .rail-search { color: var(--muted); font-weight: 600; }
  .rail-search svg, .rail-world svg { flex: none; }

  /* Uma coluna por padrão; as larguras maiores montam as colunas logo abaixo, cada faixa com as suas regras. */
  .floor { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: 12px; min-width: 0; }
  .standing { min-width: 0; }
  .self, .stage, .flank { display: grid; align-content: start; gap: 12px; min-width: 0; }
  .floor.playing .stage, .floor.deciding .stage { gap: 20px; }

  .arc-line { display: flex; flex-wrap: wrap; gap: 2px 14px; justify-self: start; min-height: 32px; align-items: center; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 700 13px/1.35 var(--body); text-align: left; cursor: pointer; }
  .arc-line .phase-alta { color: var(--accent); }
  .arc-line .phase-baixa, .arc-line .study { color: var(--accent-2); }
  .arc-help { max-width: 70ch; margin: 0; color: var(--muted); font-size: 13px; line-height: 1.5; }


  @media (hover: hover) and (pointer: fine) {
    .card:hover { border-color: var(--accent); }
    .rail-search:hover, .rail-world:hover { border-color: var(--accent); color: var(--accent); }
  }

  /* Desktop: você | o time e a semana | o calendário e o mundo. Ao vivo e nas propostas, o palco vem primeiro. */
  @media (min-width: 1240px) {
    .floor { grid-template-columns: 300px minmax(0, 1fr) 330px; grid-template-rows: auto 1fr; }
    .self { grid-column: 1; grid-row: 1; }
    .standing { grid-column: 1; grid-row: 2; }
    .stage { grid-column: 2; grid-row: 1 / span 2; }
    .flank { grid-column: 3; grid-row: 1 / span 2; }
    .floor.playing { grid-template-columns: minmax(0, 1fr) 300px; }
    .floor.deciding { grid-template-columns: minmax(0, 1fr) 300px 330px; }
    .floor.playing .stage, .floor.deciding .stage { grid-column: 1; }
    .floor.playing .self, .floor.deciding .self, .floor.deciding .standing { grid-column: 2; }
    /* Entre temporadas não há calendário: o ranking abre a coluna da direita. */
    .floor.idle .self { grid-row: 1 / span 2; }
    .floor.idle .standing { grid-column: 3; grid-row: 1; }
    .floor.idle .flank { grid-row: 2; }
  }
  /* 1024: você e a temporada à esquerda, o time e a semana à direita. */
  @media (min-width: 961px) and (max-width: 1239px) {
    .floor { grid-template-columns: 292px minmax(0, 1fr); grid-template-rows: auto auto 1fr; }
    .self { grid-column: 1; grid-row: 1; }
    .standing { grid-column: 1; grid-row: 2; }
    .flank { grid-column: 1; grid-row: 3; }
    .stage { grid-column: 2; grid-row: 1 / span 3; }
    .floor.playing, .floor.deciding { grid-template-columns: minmax(0, 1fr); grid-template-rows: none; }
    .floor.playing > :global(*), .floor.deciding > :global(*) { grid-column: 1; grid-row: auto; }
    .floor.playing .self, .floor.deciding .self, .floor.deciding .flank { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
  }
  @media (max-width: 1239px) {
    .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  .part-time, .part-treino, .part-eu { min-width: 0; }
  /* Tablet em pé: uma coluna; o mundo em duas. */
  @media (max-width: 960px) {
    .flank { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
  }
  @media (max-width: 760px) {
    .flank { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 680px) {
    .central, .floor, .self, .stage, .flank { gap: 8px; }
    .topline { gap: 8px; padding-inline: 10px; }
    .who { gap: 8px; }
    .who :global(.team-badge) { width: 34px; height: 34px; }
    .nick { font-size: 28px; }
    .sub { margin-top: 1px; font-size: 13px; }
    .from { display: none; }
    .rail-search span, .rail-world span { display: none; }
    .rail-search, .rail-world { width: 44px; padding: 0; }
    .cards { grid-template-columns: minmax(0, 1fr); }
    .card { gap: 7px; padding: 12px; }
  }

  /* Celular, entre campeonatos: uma barra fina em cima, a aba no meio e o pé com o botão de jogar (HubDock). A página
     rola normal; o respiro embaixo é a altura do pé. */
  .page.phone { width: 100%; padding: 0 0 calc(140px + env(safe-area-inset-bottom)); }
  .phone .central { gap: 8px; }
  .phone .topline { position: sticky; top: 0; z-index: 30; gap: 10px; min-height: 50px; padding: 0 4px 0 12px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .phone .who { flex: 1; gap: 10px; }
  .phone .nick { font-size: 27px; }
  .phone .sub, .phone .rail-search, .phone .rail-world { display: none; }
  .cash { display: flex; flex: none; align-items: baseline; gap: 6px; margin: 0; white-space: nowrap; }
  .cash.open { align-items: center; min-height: 40px; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); cursor: pointer; }
  .cash span { color: var(--muted); font: 500 13px/1.2 var(--body); }
  .cash b { font: 800 19px/1 var(--display); font-variant-numeric: tabular-nums; }
  .phone .rail-tools .icon-btn { width: 44px; height: 44px; }
  .phone .menu-pop { min-width: min(300px, calc(100vw - 24px)); }
  .phone-floor { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 8px; min-width: 0; padding: 0 10px; }
  .phone-floor { --more-bottom: calc(136px + env(safe-area-inset-bottom)); }
  .phone-floor .self { gap: 8px; }
  /* Como você chega e o que pedem de você: um bloco só. */
  .phone-floor .self > :global(.pair) { margin-top: -9px; }
  .phone-floor .world-links { grid-template-columns: minmax(0, 1fr); gap: 0; border: 1px solid var(--line); background: var(--surface); }
  .phone-floor .world-links .cx-btn { justify-content: space-between; min-height: 58px; padding: 8px 12px; border: 0; background: none; text-align: left; }
  .phone-floor .world-links .cx-btn + .cx-btn { border-top: 1px solid var(--line); }
  .world-links span { display: grid; gap: 3px; min-width: 0; }
  .world-links b { font: 800 18px/1.05 var(--display); text-transform: uppercase; }
  .world-links small { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .world-links svg { flex: none; color: var(--muted); }
  .last-event { display: flex; align-items: flex-start; gap: 12px; padding: 12px; }
  .last-event > :global(.report) { flex: 1; gap: 4px 14px; padding-top: 0; border-top: 0; }
  .last-event :global(.report p) { flex-basis: 100%; }
  .phone-floor .desk-tabs { border-bottom: 0; }
  .phone-floor .desk-tabs button { min-height: 48px; }
  .phone-floor .desk-tabs + :global(.cx-panel) { margin-top: -8px; }
  .find { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface); color: var(--muted); font: 600 15px/1.2 var(--body); text-align: left; cursor: pointer; }
  .phone-tip { margin: 0; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); font: 500 14px/1.4 var(--body); }
  .phone-tip b { margin-right: 4px; color: var(--accent); }
  .coach-said { margin: 0; font: 600 18px/1.45 var(--body); }
  .menu-row b { color: var(--muted); font: 600 13px/1.2 var(--body); }

  /* Central em uma tela (computador, entre campeonatos): a barra do site e a do jogador viram uma, a temporada é uma
     linha e embaixo ficam você, o time com o treino e o mundo. O que não couber na janela empurra a página, nunca some. */
  .page.desk { width: min(2000px, calc(100% - 48px)); padding-block: 10px 14px; }
  .desk .central { display: flex; flex-direction: column; gap: 10px; min-height: min(1240px, calc(100dvh - 24px)); }
  .desk .topline { min-height: 48px; align-items: center; }
  .home { display: block; flex: none; padding-right: 18px; border-right: 1px solid var(--line); line-height: 0; }
  .home img { width: 132px; height: auto; }
  .desk .who { gap: 12px; }
  .desk .who > div { display: flex; align-items: center; gap: 16px; }
  .desk .who :global(.team-badge) { width: 40px; height: 40px; }
  .desk .sub { margin: 0; }
  .desk .arc-line { min-height: 20px; }
  .desk .from { display: none; }
  .purse { display: flex; flex: 1; justify-content: center; gap: 28px; min-width: 0; margin: 0; }
  .purse > div { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  .purse dt { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .purse dd, .purse button { margin: 0; font: 800 22px/1 var(--display); font-variant-numeric: tabular-nums; }
  .purse button { min-height: 30px; padding: 0 10px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); cursor: pointer; }
  .desk .rail-search, .desk .rail-world, .desk .rail-tools .icon-btn { min-height: 36px; height: 36px; font-size: 13px; }
  .desk .rail-tools .icon-btn { width: 40px; }
  .menu-row { display: flex; align-items: center; justify-content: space-between; min-height: 44px; padding: 0 14px; border-bottom: 1px solid var(--line); color: var(--text); font: 600 14px/1.2 var(--body); }
  .menu-row select { min-height: 30px; padding: 0 8px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 600 13px/1 var(--body); }

  .desk-floor { display: grid; flex: 1 0 auto; grid-template-columns: 300px minmax(0, 1fr) 400px; grid-template-rows: minmax(0, 1fr); gap: 12px; min-width: 0; }
  .desk-floor .self { display: flex; flex-direction: column; gap: 10px; }
  .desk-floor .self > :global(.you) { flex: 1 0 auto; }
  .desk-mid { display: grid; grid-template-rows: minmax(clamp(280px, 54dvh - 203px, 420px), auto) minmax(0, 1fr); gap: 10px; min-width: 0; }
  .desk-mid > :global(:only-child) { grid-row: 1 / -1; }
  .year-swing { display: flex; align-items: center; gap: 16px; }
  .year-swing p { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--muted); font: 900 clamp(34px, 3.4vw, 60px)/.9 var(--display); font-variant-numeric: tabular-nums; }
  .year-swing p b { font: inherit; }
  .year-swing div { display: grid; gap: 3px; font: 500 13px/1.35 var(--body); white-space: nowrap; }
  .year-swing div b { font: 700 14px/1.3 var(--body); }
  .year-swing div span { color: var(--muted); }
  /* A coluna da direita não manda na altura da página: ela acompanha as outras e o mundo rola por dentro. */
  .desk-side { display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 420px; contain: size; }
  .desk-side > :global(.cx-panel) { flex: none; }
  .world-links { display: grid; flex: none; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .tabbed .world-links { margin-top: 8px; }
  .desk-side > :global(.cx-panel:last-of-type) { flex: 1 1 0; }
  .desk-tabs { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); border: 1px solid var(--line); border-bottom: 0; background: var(--surface); }
  .desk-tabs button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 36px; padding: 0 6px; border: 0; border-bottom: 3px solid var(--line); background: none; color: var(--muted); font: 800 19px/1 var(--display); text-transform: uppercase; cursor: pointer; }
  .desk-tabs button[aria-pressed='true'] { border-bottom-color: var(--accent); color: var(--text); }
  .desk-tabs i { display: grid; place-items: center; min-width: 18px; height: 18px; background: var(--accent); color: #0c0f04; font: 800 12px/1 var(--body); font-style: normal; }
  .desk-floor.tabbed .desk-mid { grid-template-rows: auto minmax(0, 1fr); gap: 0; }
  .desk-floor.tabbed .desk-side { gap: 0; }
  .desk-floor.tabbed .desk-tabs + :global(.cx-panel) { border-top: 0; }
  @media (max-width: 1499px) {
    .page.desk { width: calc(100% - 24px); }
    .desk-floor { grid-template-columns: 236px minmax(0, 1fr) 280px; gap: 8px; }
    .home { padding-right: 12px; }
    .home img { width: 106px; }
    .desk .topline { gap: 12px; }
    .desk .nick { font-size: 30px; }
    .desk .who > div { gap: 12px; }
    .desk .sub { font-size: 12.5px; }
    .desk .rail-world { display: none; }
    .purse { gap: 18px; }
    .purse dt { font-size: 12.5px; }
    .purse dd, .purse button { font-size: 19px; }
  }
  @media (max-height: 899px) {
    .page.desk { padding-block: 6px 8px; }
    .desk .central { gap: 8px; min-height: calc(100dvh - 14px); }
    .desk .topline { min-height: 42px; }
    .desk .who :global(.team-badge) { width: 32px; height: 32px; }
    .desk-floor .self { gap: 8px; }
    .desk-side { min-height: 340px; }
  }

  /* Partida em uma tela (computador, campeonato rodando): uma linha com o campeonato e os controles, você de um lado, a
     caminhada do outro na mesma largura (a partida fica no centro da janela) e o jogo com altura marcada no meio. */
  .page.in-match { overflow: clip; }
  .in-match .central { height: min(1240px, calc(100dvh - 24px)); }
  .live-desk { display: flex; flex: 1 1 0; flex-direction: column; gap: 10px; min-height: 0; }
  .live-bar { display: flex; flex: none; align-items: center; gap: 12px; height: 52px; padding: 0 8px 0 14px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
  .live-bar > * { flex: none; }
  .live-bar strong { flex: 0 1 auto; min-width: 0; overflow: hidden; font: 800 20px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .live-bar .live-tag-tier { margin: 0; }
  .live-bar .rival-chip { flex: 0 1 auto; min-width: 0; overflow: hidden; line-height: 1.2; text-overflow: ellipsis; }
  .live-badge.over { color: var(--accent); text-transform: uppercase; }
  .live-bar .link-btn, .live-bar .secondary-btn, .live-bar .cta { min-height: 36px; height: 36px; }
  .live-bar .cta:hover:not(:disabled) { transform: none; }
  .live-bar .live-go { width: 124px; padding: 0; font-size: 14px; letter-spacing: .04em; }
  .live-bar :global(.segmented-control) { padding: 1px; }
  .live-bar :global(.segmented-control button) { min-width: 66px; min-height: 32px; padding: 0 8px; }
  .day-slot { display: flex; flex-direction: column; gap: 8px; height: 100%; min-height: 0; }
  .day-slot > :global(.day) { flex: 1 1 0; }
  .day-banner { flex: none; margin: 0; padding: 9px 12px; border: 1px solid color-mix(in srgb, var(--accent) 55%, var(--line)); background: var(--surface); color: var(--accent); font: 700 14px/1.35 var(--body); }
  .live-bar .day-skip { margin-left: auto; }
  .fone-now.fone-taunt { justify-content: center; width: 100%; border-color: var(--accent); background: var(--accent); color: #0c0f04; font: 800 15px/1 var(--body); cursor: pointer; }
  :global(:root[data-theme='light']) .fone-now.fone-taunt { color: #fff; }
  .study-note { margin: 0; color: var(--muted); font: 500 14px/1.5 var(--body); }
  .study-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 6px; }
  .study-team { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 50px; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); cursor: pointer; }
  .study-team:hover { border-color: var(--accent); }
  .study-team :global(.team-badge) { flex: none; width: 28px; height: 28px; }
  .study-team span { display: grid; min-width: 0; text-align: left; }
  .study-team small { color: var(--accent); font: 600 12px/1.25 var(--body); }
  .study-team small.who { color: var(--muted); font-weight: 500; }
  .study-team b { min-width: 0; overflow: hidden; font: 700 15px/1.2 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .live-mid { flex: 1 1 0; min-width: 0; min-height: 0; }
  .live-bar .live-step { padding: 5px 9px; border: 1px solid var(--line); color: var(--text); font: 700 13px/1 var(--body); white-space: nowrap; }
  /* Linha do coach: a escolha automática e o desligar ficam sempre no mesmo canto. */
  .cast-auto { flex: none; min-height: 32px; margin-left: auto; font-size: 13px; white-space: nowrap; }
  .taunt-btn { min-width: 132px; }
  .arena-clock { display: block; height: 8px; margin: 4px 0 12px; background: var(--accent-2); transform-origin: left; animation: arena-clock 5s linear forwards; }
  @keyframes arena-clock { to { transform: scaleX(0); } }
  .cast-tips { flex: none; min-height: 32px; padding: 0 10px; font-size: 12px; }
  .live-wait { display: grid; align-items: center; justify-items: center; height: 100%; padding: 16px; }
  .live-wait > * { width: 100%; }
  .live-wait > .chip-note { width: auto; }

  /* O mapa (LiveCast) mede a si mesmo: a decisão e o resultado enchem a altura que existir. */
  @keyframes lance-in { from { opacity: 0; } }
  .in-match .clutch { animation: lance-in 200ms ease-out; grid-template-rows: minmax(0, 1fr) auto auto; gap: clamp(6px, 2.4cqh, 14px); min-height: 100%; margin: 0; padding: clamp(8px, 3cqh, 18px) clamp(10px, 3cqh, 18px); border: 0; background: none; }
  .in-match .clutch-q { align-self: center; text-align: center; }
  .in-match .clutch-q .eyebrow { margin-bottom: clamp(2px, 1.4cqh, 8px); }
  .in-match .clutch-q h2 { font-size: clamp(22px, 9cqh, 56px); }
  .in-match .clutch-now, .in-match .known { justify-content: center; }
  .in-match .clutch-now { margin-top: clamp(3px, 1.4cqh, 8px); }
  .in-match .known { margin-top: clamp(6px, 3cqh, 18px); }
  .in-match .clutch-coach { width: fit-content; margin: clamp(6px, 3cqh, 16px) auto 0; }
  /* O round parou no meio: o feed fica na direita, a pergunta na esquerda. */
  .in-match .clutch.inside .clutch-q { justify-self: start; width: 68%; text-align: left; }
  .in-match .clutch.inside .clutch-q h2 { font-size: clamp(20px, 7.6cqh, 42px); }
  .in-match .clutch.inside .clutch-now, .in-match .clutch.inside .known { justify-content: flex-start; }
  .in-match .clutch.inside .known div { padding: 0 12px; }
  .in-match .clutch.inside .known div:first-child { padding-left: 0; }
  .in-match .clutch.inside .clutch-coach { margin-left: 0; }
  .in-match .clutch, .in-match .outcome { --muted: #b3bdc4; --text: #edf2f3; --surface: #101418; --surface-2: #161b20; color: #edf2f3; }
  .in-match .call { background: rgb(16 20 24 / .94); min-height: clamp(0px, 24cqh, 150px); gap: clamp(4px, 1.6cqh, 10px); padding: clamp(7px, 2.6cqh, 16px); }
  .in-match .call b { font-size: clamp(18px, 4.6cqh, 28px); }
  .in-match .call:hover { transform: none; }
  .in-match .clutch-foot { justify-content: flex-end; }
  .in-match .clutch-foot .link-btn { min-height: clamp(24px, 6cqh, 36px); }
  .in-match .outcome { display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(5px, 2cqh, 12px); justify-content: center; min-height: 100%; margin: 0; padding: clamp(8px, 3.4cqh, 22px) clamp(12px, 3.4cqh, 24px); border: 0; background: none; }
  .in-match .outcome-line { font-size: clamp(30px, 12cqh, 72px); }
  .in-match .outcome-quote { margin: 0; }
  .in-match .outcome-btn { flex: none; margin-top: clamp(4px, 5cqh, 34px); background: #101418; min-height: clamp(34px, 9cqh, 48px); }
  @container lance (max-height: 339px) {
    .in-match .risk { padding: 3px 7px; font-size: 11px; }
    .in-match .clutch-now { font-size: 12px; }
    .in-match .known { margin-top: 5px; }
    .in-match .known dt, .in-match .clutch-coach { font-size: 12px; }
    .in-match .known dd { font-size: 18px; }
    .in-match .clutch-coach { margin-top: 6px; padding: 4px 8px; }
    .in-match .outcome-story, .in-match .outcome-quote { margin: 0; font-size: 13.5px; line-height: 1.35; }
  }
  @media (max-width: 1499px) {
    .live-bar { gap: 10px; }
    .live-bar strong { font-size: 18px; }
    .live-bar .secondary-btn { padding-inline: 12px; }
    .live-bar .live-go { width: 104px; padding: 0; }
    .live-bar :global(.segmented-control button) { min-width: 58px; padding: 0 5px; }
  }
  @media (max-height: 899px) {
    .in-match .central { height: calc(100dvh - 14px); }
    .live-desk { gap: 8px; }
    .live-bar { height: 44px; }
  }

  /* A mesma partida no celular em pé: barra, recado, jogo e controles somam a altura da tela. */
  .page.phone.in-match { padding: 0; }
  .phone.in-match .central { display: flex; flex-direction: column; gap: 6px; height: 100dvh; }
  .fone-live { display: grid; flex: 1 1 0; grid-template-columns: minmax(0, 1fr); grid-template-rows: 54px 34px minmax(0, 1fr) 50px; gap: 6px; min-height: 0; padding: 0 8px calc(8px + env(safe-area-inset-bottom)); }
  .fone-bar { display: flex; align-items: center; gap: 6px; min-width: 0; margin: 0 -8px; padding: 0 4px 0 8px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .fone-bar > * { flex: none; }
  .fone-bar :global(.event-logo) { --s: 38px; margin-right: 3px; }
  .fone-event { display: grid; flex: 1 1 0 !important; gap: 3px; min-width: 0; }
  .fone-event .live-badge { overflow: hidden; gap: 5px; font-size: 11px; letter-spacing: 0; text-overflow: ellipsis; text-transform: none; }
  .fone-bar strong { display: -webkit-box; overflow: hidden; font: 800 16px/1 var(--display); text-transform: uppercase; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .fone-bar .link-btn { min-height: 42px; padding: 0 10px; font-size: 12.5px; }
  .fone-bar .icon-btn { width: 42px; height: 42px; }
  .fone-now { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; margin: 0; padding: 0 10px; overflow: hidden; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: 600 13px/1.15 var(--body); }
  .fone-now b { color: var(--text); font-weight: 700; }
  .fone-now > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fone-now > .said { display: -webkit-box; font-size: 12.5px; line-height: 1.2; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .fone-now.lost { color: var(--danger); }
  .fone-now > span + span { flex: none; color: var(--text); font-variant-numeric: tabular-nums; }
  .fone-now.good, .fone-now > .good { color: var(--accent); }
  .fone-now > .bad { color: var(--danger); }
  /* No fim, o resultado já é o cartaz: sai a linha de recado e o lugar vai para o time. */
  .fone-live.ended { grid-template-rows: 54px minmax(0, 1fr) 50px; }
  .fone-foot { display: flex; gap: 6px; min-width: 0; }
  .fone-foot > button { height: 50px; min-height: 50px; margin: 0; padding: 0; }
  .fone-foot > .cta:not(.fone-go) { flex: 1 1 auto; font-size: 20px; }
  .fone-foot > .cta + .secondary-btn { flex: 0 0 40%; font-size: 13px; letter-spacing: 0; }
  .fone-foot .fone-go { display: grid; flex: 0 0 52px; place-items: center; width: 52px; }
  .fone-foot .auto { flex: 1 1 0; gap: 10px; margin: 0; padding: 0 10px; border: 1px solid var(--line); font-size: 12.5px; line-height: 1.2; }
  .fone-foot .fone-skip { flex: 0 0 122px; font-size: 13px; line-height: 1.15; letter-spacing: 0; white-space: normal; }
  .fone-foot .fone-sim { flex: 0 0 78px; font-size: 12px; line-height: 1.15; letter-spacing: 0; white-space: normal; }
  .fone-foot :global(.segmented-control) { display: grid; flex: 1 1 0; grid-template-columns: repeat(4, minmax(0, 1fr)); width: auto; height: 50px; padding: 2px; }
  .fone-foot :global(.segmented-control button) { min-width: 0; min-height: 0; height: 100%; padding: 0; font-size: 12.5px; letter-spacing: 0; text-transform: none; }
  /* Celular baixo (barra do navegador aberta): a partida fica com o lugar da barra do jogador. */
  @media (max-width: 679px) and (max-height: 599px) {
    .fone-live { grid-template-rows: 48px 28px minmax(0, 1fr) 48px; gap: 4px; padding-bottom: calc(4px + env(safe-area-inset-bottom)); }
    .fone-foot > button, .fone-foot :global(.segmented-control) { height: 48px; min-height: 48px; }
  }
  @media (max-width: 679px) {
    .in-match .clutch { margin: 0; padding: 8px 10px; gap: clamp(5px, 2cqh, 10px); }
    .in-match .clutch-q h2 { font-size: clamp(20px, 7.4cqh, 30px); }
    .in-match .clutch { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; }
    .in-match .clutch.inside .clutch-q { width: 100%; }
    /* Os fatos em uma linha só, mesmo com cinco: o que quebrava empurrava a terceira escolha para fora da tela. */
    .in-match .clutch .known, .in-match .clutch.inside .known { display: grid; grid-auto-flow: column; grid-auto-columns: auto; justify-content: space-between; gap: 0; }
    .in-match .clutch .known div, .in-match .clutch.inside .known div, .in-match .clutch.inside .known div:first-child { min-width: 0; padding: 0 3px; border: 0; text-align: center; }
    .in-match .clutch .known dt { font-size: 11px; letter-spacing: 0; white-space: nowrap; }
    .in-match .clutch.inside .clutch-q h2 { font-size: clamp(18px, 6cqh, 24px); line-height: 1.04; }
    .in-match .clutch-now { gap: 1px 10px; margin-top: 3px; }
    .in-match .known, .in-match .clutch-coach { margin-top: 6px; }
    /* Com a fala do coach, os últimos abates saem (o placar já mostra) para as 3 opções caberem sem rolar. */
    .in-match .talk .clutch-kills { display: none; }
    .in-match .talk .call { min-height: 44px; }
    .in-match .calls { gap: clamp(4px, 1.6cqh, 8px); }
    .in-match .call { min-height: clamp(44px, 14.5cqh, 62px); padding: 4px 10px; }
    .in-match .call b { font-size: clamp(17px, 5cqh, 21px); }
    .in-match .outcome-line { font-size: clamp(30px, 11cqh, 48px); }
    .in-match .outcome { justify-content: center; }
    .in-match .outcome > .eyebrow { font-size: 11px; letter-spacing: .06em; }
    .in-match .read-line { padding: 6px 8px; font-size: 13.5px; line-height: 1.35; }
  }

  /* Formulários */
  label { display: grid; gap: 6px; min-width: 0; color: var(--muted); font-size: 13px; }
  input { min-width: 0; min-height: 44px; padding: 10px 12px; border-radius: 0; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 500 15px/1.2 var(--body); }

  /* Menu */
  .menu { position: relative; flex: none; }
  .menu-pop { position: absolute; right: 0; top: calc(100% + 6px); z-index: 20; display: grid; min-width: 260px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); }
  .menu-pop a { display: flex; align-items: center; color: var(--text); text-decoration: none; }
  .menu-pop a:hover { background: var(--surface-2); }
  .menu-pop button, .menu-pop a { min-height: 44px; padding: 0 14px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); font: 600 14px/1.2 var(--body); text-align: left; cursor: pointer; }
  .menu-pop button:last-child { border-bottom: 0; }
  .menu-pop button:hover { background: var(--surface-2); }
  .menu-pop button.danger { color: var(--danger); }
  .auto-off { border-color: color-mix(in srgb, var(--accent) 55%, var(--line)); color: var(--accent); }
  .inline-off { min-height: 0; margin-left: 6px; padding: 0; font-size: 11px; }
  .clutch-now { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 8px 0 0; color: var(--muted); font-size: 14px; font-variant-numeric: tabular-nums; }
  .clutch-now b { color: var(--text); }
  .clutch-now b.planted, .clutch-now .down { color: var(--accent-2); }
  .clutch-kills { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 8px 0 0; color: var(--danger); font-size: 13px; }
  .clutch-kills .up { color: var(--accent); }
  /* Só fatos: rótulo e número. A tela não diz qual opção é a melhor. */
  .known { display: flex; flex-wrap: wrap; gap: 6px 0; margin: 12px 0 0; }
  .known div { display: grid; flex: 0 1 auto; align-content: start; justify-items: center; gap: 3px; padding: 0 16px; border-left: 1px solid color-mix(in srgb, var(--muted) 35%, var(--line)); }
  .known div:first-child { border-left: 0; }
  .known dt { color: var(--muted); font-size: 13px; line-height: 1.1; white-space: nowrap; }
  .known dd { margin: 0; color: var(--text); font: 800 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .clutch-coach { margin: 10px 0 0; padding: 7px 10px; border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--accent) 8%, transparent); font-size: 14px; line-height: 1.35; }
  .timeout-btn { flex: none; white-space: nowrap; }
  .timeout-btn.link-btn { min-height: 32px; font-size: 12px; }
  .timeout-btn:disabled { color: var(--muted); text-decoration: none; cursor: default; }
  .read-line { margin: 0; padding: 8px 10px; border-left: 3px solid var(--muted); background: color-mix(in srgb, var(--surface) 70%, transparent); font-size: 14px; line-height: 1.45; }
  .read-line.read-good { border-left-color: var(--accent); }
  .read-line.read-good b { color: var(--accent); }
  .read-line.read-bad { border-left-color: var(--accent-2); }
  .read-line.read-bad b { color: var(--accent-2); }
  .scout-modal { width: min(680px, calc(100vw - 32px)); }
  .scout-field { display: grid; gap: 6px; }
  .scout-field input { min-height: 48px; padding: 0 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 700 18px/1 var(--body); }
  .scout-field input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .scout-list { display: grid; gap: 8px; max-height: min(62vh, 600px); margin: 0; padding: 0 2px 0 0; overflow-y: auto; list-style: none; }
  .scout-hit { display: grid; gap: 8px; padding: 12px 14px; border: 1px solid var(--line); border-left-width: 3px; background: var(--surface-2); }
  .scout-hit.status-titular { border-left-color: var(--accent); }
  .scout-hit.status-reserva { border-left-color: var(--accent-2); }
  .scout-hit.status-livre { border-left-color: var(--muted); }
  .scout-recruit { justify-self: start; }
  .scout-recruit-note { margin: 0; color: var(--muted); font-size: .74rem; }
  .opp-status { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; color: var(--muted); font: 500 14px/1.45 var(--body); }
  .opp-status b { color: var(--accent); }
  .opp-status .worse b { color: var(--accent-2); }
  .opp-bench { display: grid; gap: 8px; margin-top: 4px; padding-top: 12px; border-top: 1px solid var(--line); }
  .opp-bench-title { margin: 0; color: var(--muted); font-size: .66rem; font-weight: 900; letter-spacing: .12em; text-transform: uppercase; }
  .opp-bench ul { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .opp-bench li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: baseline; gap: 2px 10px; padding: 8px 10px; border: 1px solid var(--line); border-left: 3px solid var(--accent-2); background: var(--surface-2); }
  .opp-bench li.me { border-left-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface-2)); }
  .opp-bench li b { font-weight: 800; }
  .opp-bench li span { overflow: hidden; color: var(--muted); font-size: .78rem; text-overflow: ellipsis; white-space: nowrap; }
  .opp-bench .opp-bench-ovr { color: var(--text); font: 900 1rem var(--display); }
  .opp-bench li small { grid-column: 1 / -1; color: var(--muted); font-size: .72rem; }
  .opp-bench-empty { margin: 0; color: var(--muted); font-size: .78rem; }
  .scout-hit.status-coach { border-left-color: var(--gold); }
  .status-coach .scout-status { border-color: color-mix(in srgb, var(--gold) 55%, transparent); color: var(--gold); }
  .scout-hit.status-voce { border-left-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface-2)); }
  .scout-top { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .scout-who { display: grid; flex: 1; gap: 4px; min-width: 0; }
  .scout-who b { overflow: hidden; font: 900 26px/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .scout-who span { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 13px; }
  .scout-flag { flex: none; width: 16px; height: 12px; object-fit: cover; border: 1px solid color-mix(in srgb, var(--line) 70%, transparent); }
  .scout-ovr { color: var(--accent); font: 900 34px/1 var(--display); font-variant-numeric: tabular-nums; }
  .scout-note { margin: 0; font-size: 14px; line-height: 1.45; }
  .scout-status { display: inline-block; margin-right: 8px; padding: 3px 6px; border: 1px solid var(--line); color: var(--muted); font: 800 10px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; vertical-align: 1px; }
  .status-titular .scout-status, .status-voce .scout-status { border-color: color-mix(in srgb, var(--accent) 50%, transparent); color: var(--accent); }
  .status-reserva .scout-status { border-color: color-mix(in srgb, var(--accent-2) 50%, transparent); color: var(--accent-2); }
  .scout-history { display: grid; gap: 4px; margin: 0; padding: 8px 0 0; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; line-height: 1.4; list-style: none; }
  .scout-history li { display: grid; grid-template-columns: 42px 1fr; gap: 8px; }
  .scout-history span { color: var(--text); font-weight: 800; font-variant-numeric: tabular-nums; }
  .scout-team { justify-self: start; min-height: 32px; padding: 0 12px; }

  .alert { display: grid; gap: 6px; padding: 14px 16px; border: 1px solid var(--danger); background: color-mix(in srgb, var(--danger) 8%, var(--surface)); }
  .alert b { color: var(--danger); }
  .alert .secondary-btn { justify-self: start; margin-top: 4px; }

  .place-Quartas { --place: var(--quarter); }
  .place-Semis { --place: var(--semi); }
  .place-Vice { --place: var(--vice); }
  .place-Campeão { --place: var(--gold); }
  .place-Suica { --place: color-mix(in srgb, var(--quarter) 70%, var(--muted)); }
  .place-Stage, .place-Fora { --place: var(--muted); }
  .stage-banner { margin: 0; padding: 10px 14px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface)); color: var(--accent); font-weight: 600; }

  .bond-bar { height: 6px; background: color-mix(in srgb, var(--line) 70%, var(--surface)); }
  .bond-bar i { display: block; height: 100%; background: var(--muted); }
  .bond-bar i.high { background: var(--accent); }
  .bond-bar i.low { background: var(--accent-2); }

  /* Mata-mata do evento jogado: três colunas, a sua série marcada. */
  .bracket { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .bracket-col { display: grid; grid-template-rows: auto 1fr; gap: 6px; min-width: 0; }
  .bracket-games { display: flex; flex-direction: column; justify-content: space-around; gap: 8px; }
  .bracket-col .label { margin: 0 0 2px; }
  /* A disputa de 3º lugar fica embaixo da final. */
  @media (min-width: 561px) { .bracket-col:nth-child(3), .bracket-col.bronze { grid-area: 1 / 3; } .bracket-col.bronze { align-self: end; } }
  .bracket-match { display: grid; border: 1px solid var(--line); background: var(--surface-2); }
  .bracket-match.mine { border-color: var(--accent); }
  .bracket-match > span { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; color: var(--muted); font-size: 13px; }
  .bracket-match > span + span { border-top: 1px solid var(--line); }
  .bracket-match > span.won { color: var(--text); font-weight: 700; }
  .bracket-match > span.me em { color: var(--accent); }
  .bm-team { display: flex; align-items: center; gap: 8px; min-width: 0; font-style: normal; }
  .bracket-match em { overflow: hidden; font-style: normal; text-overflow: ellipsis; white-space: nowrap; }
  .bracket-match b { font: 800 15px/1 var(--display); font-variant-numeric: tabular-nums; }
  /* No computador: logo e nome. No celular, um ou outro: campeonato com logos mostra só a logo (o nome fica no title e
   * para leitor de tela, fora do fluxo do grid); sem logos, só o nome. O seu time segue destacado pela cor. */
  @media (max-width: 640px) {
    .name-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .bracket.logos .bracket-match > span { padding: 5px 10px; }
    .stage-table.logos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .stage-table.logos li { position: relative; grid-template-columns: 18px auto minmax(0, 1fr); }
    /* Duas colunas estreitas: quem caiu fica apagado e quem passou aceso, sem espaço para a palavra. */
    .stage-table.logos .st-status { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .bracket:not(.logos) :global(.team-badge), .stage-table:not(.logos) :global(.team-badge) { display: none; }
    .stage-table:not(.logos) li { grid-template-columns: 22px minmax(0, 1fr) 40px 86px; }
  }
  .champ-dd { display: flex; align-items: center; gap: 6px; }
  .stars-label { margin: 14px 0 8px; }

  /* Sala de troféus: contagem por tier e os momentos da carreira. */
  .trophy-sub { margin: 14px 0 8px; }
  .trophy-tiers { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 6px; margin: 0; }
  .trophy-tiers div { display: grid; gap: 6px; padding: 10px 12px; border: 1px solid var(--line); background: var(--surface-2); }
  .trophy-tiers dt { color: var(--muted); font: 700 11px/1.2 var(--body); letter-spacing: .08em; text-transform: uppercase; }
  .trophy-tiers dd { margin: 0; color: var(--muted); font: 900 30px/1 var(--display); font-variant-numeric: tabular-nums; }
  .trophy-tiers div.has dd { color: var(--text); }
  .trophy-tiers div.has.major { border-color: var(--gold); }
  .trophy-tiers div.has.major dd { color: var(--gold); }
  .moments { display: grid; gap: 4px; max-height: min(46vh, 420px); margin: 0; padding: 0; overflow-y: auto; list-style: none; }
  .moments li { border: 1px solid var(--line); border-left: 3px solid var(--line); background: var(--surface-2, var(--surface)); }
  .moments button { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto 16px; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 8px 10px; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .moments button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  @media (hover: hover) { .moments li:hover { border-color: var(--accent); } }
  .moment-name > span { display: block; overflow: hidden; text-overflow: ellipsis; }
  .moment-name em { display: block; overflow: hidden; margin-top: 2px; color: var(--muted); font-size: 12px; font-style: normal; font-weight: 500; text-overflow: ellipsis; }
  .moments li.major-row { border-left-color: var(--gold); background: linear-gradient(90deg, color-mix(in srgb, var(--gold) 12%, transparent), transparent 70%); }
  .moment-year { color: var(--muted); font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
  .moments li.major-row .moment-year { color: var(--gold); }
  .moment-name small { margin-left: 8px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
  .award { display: inline-flex; align-items: center; gap: 5px; padding: 4px 8px; border: 1px solid color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent); font: 800 11px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }
  .award::before { content: ''; width: 6px; height: 6px; background: currentColor; transform: rotate(45deg); }
  .award.mvp { border-color: var(--line); color: var(--text); }
  .award.award-major { border-color: var(--gold); background: var(--gold); color: #17130a; }
  .award.award-major::before { background: #17130a; }
  .award.small { padding: 3px 6px; font-size: 10px; }
  .season-table { display: grid; margin: 0; border: 1px solid var(--line); background: var(--surface-2); }
  .st-row { display: grid; grid-template-columns: 60px minmax(0, 1.5fr) 64px 64px minmax(0, 1fr) minmax(0, 1.1fr) minmax(0, 1.3fr); align-items: center; gap: 10px; min-height: 52px; padding: 6px 14px; border-top: 1px solid var(--line); border-left: 3px solid transparent; }
  .st-row.st-head { min-height: 0; padding-top: 10px; padding-bottom: 8px; border-top: 0; color: var(--muted); font: 800 10px/1 var(--body); letter-spacing: .12em; text-transform: uppercase; }
  .st-row.st-gold { border-left-color: var(--gold); background: linear-gradient(90deg, color-mix(in srgb, var(--gold) 9%, transparent), transparent 60%); }
  .st-year { font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .st-gold .st-year { color: var(--gold); }
  .st-team { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .st-team b { overflow: hidden; font: 800 15px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .st-rating { font: 900 20px/1 var(--display); font-variant-numeric: tabular-nums; }
  .st-rating.hot { color: var(--gold); }
  .st-rating.good { color: var(--accent); }
  .st-rating.low { color: var(--muted); }
  .st-rank { display: inline-block; min-width: 40px; padding: 4px 6px; border: 1px solid var(--line); font: 900 16px/1 var(--display); font-variant-numeric: tabular-nums; text-align: center; }
  .st-rank.top20 { border-color: var(--accent); color: var(--accent); }
  .st-rank.top1 { border-color: var(--gold); background: var(--gold); color: #17130a; }
  .st-num { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .st-num b { font: 900 20px/1 var(--display); font-variant-numeric: tabular-nums; }
  .st-badges { display: flex; flex-wrap: wrap; gap: 4px; }
  .st-dim { color: var(--muted); }
  .st-cap { display: none; }
  @media (max-width: 760px) {
    .st-head { display: none !important; }
    .st-row { grid-template-columns: 52px minmax(0, 1fr) auto auto; row-gap: 6px; }
    .st-num, .st-badges { grid-column: 2 / -1; }
    .st-cap { display: inline; color: var(--muted); font: 800 10px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; }
  }
  .moments li.title .moment-name { font-weight: 700; }
  .moment-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .moment-tags { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; }
  @media (max-width: 679px) {
    .moments { max-height: none; }
    .moments button { grid-template-columns: 44px minmax(0, 1fr) 16px; gap: 6px 10px; }
    .moment-name { grid-column: 2; }
    .moment-name, .moment-name > span { white-space: normal; }
    .moments .moment-tags { grid-column: 2; grid-row: 2; justify-content: flex-start; }
    .moments .mg-go { grid-column: 3; grid-row: 1 / span 2; }
  }
  .tag.gold { border-color: var(--gold); color: var(--gold); }
  .tag.major { border-color: var(--gold); color: var(--text); }
  .muted-line { margin: 0; color: var(--muted); font-size: 14px; }
  .trophy-room { display: grid; gap: 12px; }
  .era-plate { display: grid; gap: 4px; margin: 12px 0; padding: 12px 14px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 9%, transparent); }
  .era-plate h3 { margin: 0; color: var(--accent); font: 900 28px/1 var(--display); text-transform: uppercase; }
  .era-plate p { margin: 0; font: 600 14px/1.4 var(--body); }
  .marks ul { display: grid; margin: 0; padding: 0; list-style: none; }
  .marks li { display: grid; gap: 2px; padding: 8px 0; border-top: 1px solid var(--line); }
  .marks b { font: 800 16px/1.2 var(--body); }
  .marks span { color: var(--muted); font: 500 13px/1.45 var(--body); }
  .room-tabs { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--line); }
  .room-tabs button { all: unset; cursor: pointer; padding: 8px 12px; color: var(--muted); font: 800 12px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; border-bottom: 2px solid transparent; }
  .room-tabs button.on { color: var(--text); border-bottom-color: var(--accent); }
  .room-tabs button:focus-visible { outline: 2px solid var(--accent); }
  .trophy-tiers div.has.major dt { color: var(--gold); }
  .play-reel { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
  .play-reel li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 8px 4px; border-bottom: 1px solid var(--line); font-size: 14px; }
  .pr-where { min-width: 0; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
  .pr-where b { color: var(--text); }
  .pr-event { color: var(--muted); font-size: 12px; text-align: right; }
  .play-reel { max-height: min(46vh, 420px); overflow-y: auto; }
  @media (max-width: 560px) {
    .play-reel li { grid-template-columns: auto minmax(0, 1fr); }
    .pr-event { grid-column: 2; text-align: left; }
  }
  @media (max-width: 560px) {
    .bracket { grid-template-columns: minmax(0, 1fr); }
    /* Uma coluna só: no mata-mata sobra lugar para o nome ao lado da logo. */
    .bracket .name-hidden { position: static; width: auto; height: auto; clip-path: none; }
  }
  .link-btn { min-height: 44px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--accent); font: 700 13px/1.1 var(--body); letter-spacing: 0; cursor: pointer; }

  .opp-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
  .swap-roles { display: grid; gap: 6px; }
  .swap-list { display: flex; flex-wrap: wrap; gap: 6px; }
  .promote-modal { width: min(520px, calc(100vw - 32px)); }
  .promote-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .promote-pick { display: grid; gap: 2px; width: 100%; padding: 10px 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  .promote-pick:hover { border-color: var(--accent); }
  .promote-pick b { font: 800 17px/1.1 var(--display); text-transform: uppercase; }
  .promote-pick span { color: var(--muted); font-size: 12px; }

  .path { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 6px; margin: 0; padding: 0; list-style: none; }
  .step { position: relative; display: grid; gap: 3px; min-width: 0; padding: 10px 12px; border: 1px solid var(--line); background: var(--surface-2); }
  .step-stage { color: var(--muted); font: 800 11px/1 var(--body); letter-spacing: .12em; text-transform: uppercase; }
  .step-opp { font: 800 18px/1.05 var(--display); text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .step-state { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
  .step-won { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); }
  .step-won .step-state { color: var(--accent); }
  .step-lost { border-color: color-mix(in srgb, var(--danger) 45%, var(--line)); }
  .step-lost .step-state { color: var(--danger); }
  .step-live { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 5%, var(--surface-2)); box-shadow: inset 0 0 0 1px var(--accent); }
  .step-live .step-stage, .step-live .step-state { color: var(--accent); }
  .step-out, .step-next { border-style: dashed; background: transparent; }
  .step-out .step-opp, .step-next .step-opp { color: var(--muted); }
  .clutch-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px 16px; flex-wrap: wrap; }
  .note-btn { justify-self: start; margin-top: 6px; min-height: 36px; }
  .retire-offer { border-color: color-mix(in srgb, var(--danger) 40%, var(--line)); }
  .retire-offer > b { color: var(--danger); }

  /* Uma tela só no desktop: página larga, alturas contidas. */
  @media (min-width: 961px) {
    .page { width: min(1480px, calc(100% - 28px)); padding-block: 16px 20px; }
    /* A navbar acompanha a largura da carreira (só nesta página). */
    :global(body:has(.pc-page) .nav.shell) { width: min(1480px, calc(100% - 28px)); }
  }

  /* Fechamento da temporada e mercado */
  .note { display: grid; gap: 4px; padding: 12px 14px; border: 1px solid var(--line); color: var(--muted); font-size: 14px; }
  .note.warn { border-color: var(--accent-2); background: color-mix(in srgb, var(--accent-2) 8%, var(--surface)); }
  .note.warn b { color: var(--accent-2); }
  .note.award { border-color: var(--gold); background: color-mix(in srgb, var(--gold) 8%, var(--surface)); }
  .note.award b { color: var(--gold); }
  .note .link-btn { justify-self: start; }
  .clutch-q .moment { color: var(--muted); letter-spacing: .06em; }
  .clutch-q .moment.planted { color: var(--accent-2); }
  .kick-btn { justify-self: start; border-color: color-mix(in srgb, var(--accent-2) 55%, var(--line)); color: var(--accent-2); }
  .kick-btn:hover:not(:disabled) { border-color: var(--accent-2); color: var(--accent-2); background: color-mix(in srgb, var(--accent-2) 10%, var(--surface-2)); }
  .role-sheet { width: min(520px, calc(100vw - 32px)); display: grid; gap: 12px; }
  .live-overview-btn { margin-left: auto; white-space: nowrap; }
  .rival-chip { padding: 3px 8px; border: 1px solid var(--accent-2); color: var(--accent-2); font: 800 11px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; white-space: nowrap; }
  .rival-quote { margin: 0; padding: 10px 14px; border-left: 3px solid var(--accent-2); color: var(--text); font-size: 18px; font-style: italic; line-height: 1.4; }
  .happening-choice .tone { display: block; margin-bottom: 4px; color: var(--accent); font: 800 13px/1.2 var(--body); }
  .happening-choice small { display: block; margin-top: 4px; color: var(--muted); font: 500 13px/1.3 var(--body); }
  .overview-modal { width: min(1180px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); overflow-y: auto; }
  .overview-top { position: sticky; top: -18px; z-index: 3; justify-content: flex-start; margin: -18px -18px 0; padding: 14px 18px 12px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .overview-top > div { display: grid; flex: 1; gap: 4px; min-width: 0; }
  .overview-top h2 { margin: 0; font-size: clamp(24px, 3vw, 38px); line-height: .95; text-wrap: balance; }
  .overview-top p { margin: 0; color: var(--muted); font: 500 14px/1.3 var(--body); }
  /* A janela já é a moldura: as partes de dentro não ganham outra caixa. */
  .overview-modal :global(.overview-panel) { padding: 0; border: 0; background: none; box-shadow: none; }
  .overview-modal :global(.major-overview) { gap: 24px; }
  .overview-awards { display: grid; gap: 8px; margin-top: 14px; }
  /* Mapas do adversário em ordem: o mais forte brilha, os outros vão apagando; o último é o que ele bane. */
  .opp-maps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0 0 6px; }
  .opp-map { position: relative; display: grid; gap: 2px; padding: 8px 10px; border: 1px solid var(--line); overflow: hidden;
    background: linear-gradient(90deg, color-mix(in srgb, var(--surface) 88%, transparent), color-mix(in srgb, var(--surface) 62%, transparent)), var(--map) center / cover;
    box-shadow: 0 0 calc(18px * var(--glow)) color-mix(in srgb, var(--accent) calc(60% * var(--glow)), transparent); }
  .opp-map b { font: 800 13px/1 var(--display); letter-spacing: .04em; text-transform: uppercase; }
  .opp-map span { color: var(--muted); font: 700 11px/1 var(--body); font-variant-numeric: tabular-nums; }
  .opp-map.best { border-color: var(--accent); animation: mapGlow 2.4s ease-in-out infinite; }
  .opp-map.best span { color: var(--accent); }
  .opp-map.ban { border-style: dashed; }
  .opp-map.ban span { color: var(--accent-2); }
  @keyframes mapGlow { 0%, 100% { box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 45%, transparent); } 50% { box-shadow: 0 0 22px color-mix(in srgb, var(--accent) 75%, transparent); } }
  .opp-maps-note { margin: 0 0 10px; color: var(--muted); font-size: 13px; }
  .opp-head { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; }
  .opp-record { display: flex; flex-wrap: wrap; gap: 4px 8px; margin: 0; padding: 10px 12px; border: 1px solid var(--line); background: var(--surface-2); font: 500 14px/1.45 var(--body); }
  .opp-record > b { color: var(--accent-2); }
  .opp-facts { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
  .opp-facts div { display: grid; gap: 3px; min-width: 76px; padding: 6px 10px; border: 1px solid var(--line); background: var(--surface-2); }
  .opp-facts dt { color: var(--muted); font: 700 10px/1.2 var(--body); letter-spacing: .06em; text-transform: uppercase; }
  .opp-facts dd { margin: 0; font: 800 17px/1 var(--display); }
  .opp-tier-about { margin: 0; color: var(--muted); font: 500 13px/1.4 var(--body); overflow-wrap: break-word; }
  .opp-tier-about b { color: var(--text); font-weight: 700; }
  .opp-maps-note b { color: var(--text); }

  /* Fogo em volta do jogo: jogo duro esquenta, título pega fogo. */
  .fire-frame { position: relative; display: grid; gap: 8px; border-radius: 2px; }
  .fire-frame.hot::before, .fire-frame.champion::before {
    content: ''; position: absolute; inset: -6px; z-index: 0; pointer-events: none; border-radius: 4px;
    background:
      radial-gradient(60% 30% at 15% 100%, rgba(255, 120, 20, .55), transparent 70%),
      radial-gradient(50% 28% at 55% 100%, rgba(255, 70, 10, .5), transparent 70%),
      radial-gradient(55% 30% at 90% 100%, rgba(255, 160, 40, .5), transparent 70%),
      radial-gradient(40% 22% at 0% 50%, rgba(255, 90, 10, .35), transparent 70%),
      radial-gradient(40% 22% at 100% 50%, rgba(255, 90, 10, .35), transparent 70%);
    filter: blur(6px);
    animation: flicker 1.1s ease-in-out infinite alternate;
  }
  .fire-frame.champion::before {
    inset: -12px;
    background:
      radial-gradient(60% 40% at 10% 100%, rgba(255, 140, 20, .8), transparent 70%),
      radial-gradient(55% 45% at 40% 100%, rgba(255, 60, 0, .75), transparent 70%),
      radial-gradient(55% 45% at 70% 100%, rgba(255, 190, 40, .75), transparent 70%),
      radial-gradient(60% 40% at 100% 100%, rgba(255, 90, 10, .8), transparent 70%),
      radial-gradient(35% 50% at 0% 40%, rgba(255, 120, 20, .55), transparent 70%),
      radial-gradient(35% 50% at 100% 40%, rgba(255, 120, 20, .55), transparent 70%),
      radial-gradient(70% 25% at 50% 0%, rgba(255, 200, 60, .45), transparent 70%);
    animation-duration: .7s;
  }
  .fire-frame > :global(*) { position: relative; z-index: 1; }
  .fire-frame.hot { box-shadow: 0 0 0 1px rgba(255, 120, 20, .6); }
  .fire-frame.champion { box-shadow: 0 0 0 2px var(--gold), 0 0 40px rgba(255, 140, 20, .45); }
  .fire-banner { justify-self: center; padding: 6px 14px; border: 1px solid var(--gold); background: color-mix(in srgb, var(--gold) 18%, var(--surface)); color: var(--gold); font: 900 16px/1 var(--display); letter-spacing: .08em; text-transform: uppercase; animation: bannerIn .5s ease-out both; }
  @keyframes flicker {
    0% { opacity: .75; transform: translateY(0) scaleY(1); }
    50% { opacity: 1; transform: translateY(-2px) scaleY(1.03); }
    100% { opacity: .85; transform: translateY(-1px) scaleY(1.06); }
  }
  @keyframes bannerIn { from { opacity: 0; transform: translateY(-6px) scale(.96); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) {
    .fire-frame.hot::before, .fire-frame.champion::before, .opp-map.best, .fire-banner { animation: none; }
  }
  .warn-text { color: var(--accent-2); }

  /* Ao vivo */
  .live-strip { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
  .live-strip strong { min-width: 0; font: 800 20px/1 var(--display); text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .live-tag-tier { margin-left: auto; padding: 4px 8px; border: 1px solid var(--line); color: var(--muted); font: 800 11px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
  .live-badge { display: inline-flex; align-items: center; gap: 7px; color: var(--danger); font: 900 12px/1 var(--body); letter-spacing: .14em; white-space: nowrap; }
  .live-badge i { width: 8px; height: 8px; background: var(--danger); animation: pulse 1.2s infinite; }
  .chip-note { display: inline-block; margin: 0; padding: 8px 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 700 12px/1.3 var(--body); letter-spacing: .06em; text-transform: uppercase; }
  .run-controls { display: flex; align-items: end; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .speed-group { display: grid; gap: 6px; }
  .speed-group > span { color: var(--muted); font: 800 12px/1 var(--body); letter-spacing: .12em; text-transform: uppercase; }
  .series { margin: 0; font: 900 32px/1 var(--display); text-transform: uppercase; letter-spacing: .02em; }

  /* Round decisivo: a decisão dentro do placar */
  .clutch { display: grid; gap: 14px; margin-top: 12px; padding: 16px; border: 1px solid var(--accent); background: radial-gradient(120% 90% at 50% 0%, color-mix(in srgb, var(--accent) 9%, var(--surface)) 0%, var(--surface) 70%); animation: clutch-in 380ms cubic-bezier(.16, 1, .3, 1); }
  /* Mesma ordem do placar do viewer logo acima: time A à esquerda, B à direita. */
  .board { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 12px; align-items: center; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
  .board .label { margin: 0; text-align: center; }
  .side-cell { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
  .side-cell.right { justify-content: flex-end; }
  .side { font: 800 13px/1 var(--body); letter-spacing: .12em; }
  .side-ct { color: var(--ct); }
  .side-t { color: var(--t); }
  .money { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .outcome { margin-top: 12px; }
  @keyframes clutch-in { from { opacity: 0; transform: translateY(12px); } }
  .clutch-q h2 { font-size: clamp(32px, 4.6vw, 54px); }
  .calls { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .calls.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .call { display: grid; gap: 10px; align-content: start; min-height: 132px; padding: 16px; border: 1px solid color-mix(in srgb, var(--muted) 40%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color .14s ease, transform .14s ease; }
  .call:hover { border-color: var(--accent); transform: translateY(-3px); }
  .call:active, .in-match .call:active { transform: scale(.98); border-color: var(--accent); }
  .call b { font: 800 26px/.98 var(--display); text-transform: uppercase; }
  .call-note { grid-column: -2 / -1; color: var(--muted); font-size: 13px; line-height: 1.25; }
  .risk { justify-self: start; padding: 5px 9px; font: 800 12px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; }
  .risk-safe { background: color-mix(in srgb, var(--ct) 18%, var(--surface)); color: var(--ct); }
  .risk-read { background: color-mix(in srgb, var(--t) 18%, var(--surface)); color: var(--t); }
  .risk-duel { background: color-mix(in srgb, var(--accent-2) 18%, var(--surface)); color: var(--accent-2); }
  .risk-team { background: color-mix(in srgb, var(--accent) 14%, var(--surface)); color: var(--accent); }
  .risk-save { background: color-mix(in srgb, var(--muted) 22%, var(--surface)); color: var(--text); }
  /* Os motivos de agora: a favor em verde para cima, contra em laranja para baixo. */
  .tale { display: grid; gap: 6px; width: min(100%, 620px); text-align: left; }
  .tale .read-line { display: grid; gap: 2px; }
  .auto { display: flex; align-items: center; gap: 10px; min-height: 44px; color: var(--muted); font-size: 14px; cursor: pointer; }
  .auto select { min-height: 34px; padding: 0 8px; border: 1px solid var(--line); border-radius: 0; background: var(--panel, var(--bg)); color: var(--text); font: 700 13px/1 var(--body); }
  .auto b { color: var(--text); }
  .clutch h2 { text-wrap: balance; }
  .last-call { margin: 0; color: var(--muted); font: 700 13px/1.3 var(--body); letter-spacing: .04em; text-transform: uppercase; }
  .last-call.chip-note.won { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); color: var(--accent); }
  .last-call.resolving { color: var(--accent-2); animation: pulse 1.1s infinite; }
  .outcome { display: grid; gap: 10px; padding: 20px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--surface)); }
  .outcome.lost { border-color: var(--danger); background: color-mix(in srgb, var(--danger) 7%, var(--surface)); }
  .outcome-line { margin: 0; font: 900 clamp(40px, 6vw, 64px)/.9 var(--display); text-transform: uppercase; color: var(--accent); }
  .outcome.lost .outcome-line { color: var(--danger); }
  .outcome-story { max-width: 70ch; margin: 0; font-size: 15px; line-height: 1.55; }
  .outcome-btn { justify-self: start; min-height: 48px; padding: 0 22px; border: 1px solid currentColor; background: transparent; color: var(--accent); font: 800 14px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
  .outcome.lost .outcome-btn { color: var(--text); }
  .outcome-btn:hover { background: color-mix(in srgb, currentColor 12%, transparent); }

  /* Aposentadoria */
  .retired { display: grid; gap: 22px; padding: clamp(20px, 4vw, 44px); border: 1px solid var(--line); background: var(--surface); }
  .retired-head { min-width: 0; }
  .retired-head h1 { font-size: clamp(64px, 12vw, 140px); line-height: .8; overflow-wrap: anywhere; }
  .retired-hero { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 18px; }
  .retro-btn { width: auto; flex: none; display: inline-flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 24px; font-size: 18px; box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 50%, transparent), 0 10px 40px color-mix(in srgb, var(--accent) 25%, transparent); }
  .retired-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin: 0; }
  .retired-stats div { display: grid; align-content: start; gap: 6px; padding: 12px 14px; border: 1px solid var(--line); border-top: 2px solid color-mix(in srgb, var(--muted) 50%, var(--line)); background: var(--surface-2); }
  .retired-stats div.gold { border-top-color: var(--gold); }
  .retired-stats dt { color: var(--muted); font: 800 11px/1.2 var(--body); letter-spacing: .1em; text-transform: uppercase; }
  .retired-stats dd { margin: 0; font: 900 clamp(30px, 3.4vw, 44px)/1 var(--display); font-variant-numeric: tabular-nums; }
  .retired-stats dd span { color: var(--muted); font-size: .55em; }
  .retired-stats div.gold dd { color: var(--gold); }
  .retired-stats small { color: var(--muted); font-size: 12px; }
  .curve-years { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
  .tr-badge { display: inline-flex; }
  .tr-name { display: grid; gap: 2px; min-width: 0; }
  .tr-name b { overflow: hidden; font: 800 15px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .tr-name small { color: var(--muted); font-size: 12px; }
  .tr-titles { color: var(--muted); font-size: 13px; white-space: nowrap; }
  .tr-titles.has { color: var(--text); font-weight: 700; }
  .major-shelf ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr)); gap: 8px; margin: 8px 0 0; padding: 0; list-style: none; }
  .major-shelf li { display: grid; gap: 4px; padding: 12px 14px; border: 1px solid var(--gold); background: linear-gradient(135deg, color-mix(in srgb, var(--gold) 22%, transparent), color-mix(in srgb, var(--gold) 4%, transparent)); }
  .major-shelf b { font: 800 16px/1.15 var(--display); text-transform: uppercase; }
  .major-shelf span { color: var(--gold); font-size: 12px; font-weight: 800; }
  .ty-list { display: grid; gap: 4px; margin-top: 8px; }
  .ty-year { border: 1px solid var(--line); border-left: 3px solid color-mix(in srgb, var(--muted) 50%, var(--line)); background: var(--surface-2); }
  .ty-year.major { border-left-color: var(--gold); }
  .ty-year summary { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; grid-template-areas: 'y team count' 'y chips chips'; align-items: center; gap: 4px 12px; padding: 10px 14px; cursor: pointer; list-style: none; }
  .ty-year summary::-webkit-details-marker { display: none; }
  .ty-year summary:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .ty-y { grid-area: y; font: 900 22px/1 var(--display); font-variant-numeric: tabular-nums; }
  .ty-year.major .ty-y { color: var(--gold); }
  .ty-team { grid-area: team; overflow: hidden; color: var(--muted); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
  .ty-count { grid-area: count; font: 800 15px/1 var(--display); text-transform: uppercase; }
  .ty-chips { grid-area: chips; display: flex; flex-wrap: wrap; gap: 4px; }
  .ty-chips i { padding: 2px 6px; border: 1px solid var(--line); color: var(--muted); font-size: 11px; font-style: normal; font-weight: 700; }
  .ty-chips i.tier-Major { border-color: var(--gold); background: var(--gold); color: #17130a; }
  .ty-chips i.tier-S { border-color: color-mix(in srgb, var(--accent) 55%, var(--line)); color: var(--accent); }
  .ty-year ul { display: grid; gap: 2px; margin: 0; padding: 0 14px 12px 82px; list-style: none; }
  .ty-year li { display: flex; justify-content: space-between; gap: 10px; padding: 4px 0; border-top: 1px solid var(--line); color: var(--muted); font-size: 13px; }
  .ty-year li.major span { color: var(--gold); font-weight: 700; }
  .ty-year li b { color: var(--accent); font-size: 11px; letter-spacing: .08em; }
  @media (max-width: 640px) { .ty-year ul { padding-left: 14px; } }
  .farewell { margin: 8px 0 0; color: var(--muted); font: 500 15px/1.4 var(--body); }
  .verdict { margin: 12px 0 0; color: var(--accent); font: 600 clamp(17px, 2.4vw, 22px)/1.4 var(--body); }
  .retired-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 18px; }
  .curve { display: grid; grid-template-rows: auto minmax(120px, 1fr); gap: 10px; margin: 0; padding: 14px; border: 1px solid var(--line); background: var(--surface-2); }
  .curve figcaption { display: flex; justify-content: space-between; color: var(--muted); font-size: 13px; }
  .curve figcaption b { color: var(--accent); }
  .curve .label { margin: 0; }
  .curve svg { width: 100%; height: 100%; min-height: 120px; }
  .trajectory ol { display: grid; margin: 0; padding: 0; list-style: none; }
  .trajectory li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: 12px; align-items: center; min-height: 48px; padding: 4px 8px; border-bottom: 1px solid var(--line); border-left: 3px solid transparent; font-size: 14px; }
  .trajectory li.top { border-left-color: var(--gold); }
  .trajectory li .num { color: var(--muted); font-variant-numeric: tabular-nums; }

  /* Modais */
  .modal-backdrop { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 16px; background: rgb(0 0 0 / 70%); animation: fade-in 160ms ease; }
  .modal { display: grid; gap: 14px; width: min(560px, 100%); max-height: calc(100dvh - 32px); overflow-y: auto; padding: 18px; border: 1px solid var(--line); background: var(--surface); box-shadow: var(--shadow); animation: modal-in 260ms cubic-bezier(.16, 1, .3, 1); }
  .modal.wide { width: min(900px, 100%); }
  /* Folha do celular: sobe de baixo, onde o dedo já está. */
  .modal-backdrop.sheet { place-items: end stretch; padding: 0; }
  .sheet .modal { width: 100%; max-height: 88dvh; box-sizing: border-box; padding: 14px 14px calc(16px + env(safe-area-inset-bottom)); border-width: 3px 0 0; border-top-color: var(--accent); }
  @media (prefers-reduced-motion: no-preference) {
    .sheet .modal { animation: sheet-in 260ms cubic-bezier(.32, .72, 0, 1); }
    @keyframes sheet-in { from { transform: translateY(100%); } }
  }
  .modal.confirm { width: min(460px, 100%); gap: 12px; padding: 24px; }
  .modal.confirm h2 { font-size: 36px; overflow-wrap: anywhere; }
  .modal.confirm p { margin: 0; color: var(--muted); line-height: 1.5; }
  .confirm-actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: 8px; margin-top: 8px; }
  .confirm-actions > :is(.secondary-btn, .cta.inline, .danger-btn) { width: 100%; min-height: 52px; margin: 0; }
  .modal-backdrop.on-top { z-index: 61; }
  .event-sheet { gap: 16px; }
  /* Fechar fica à mão mesmo no fim da ficha. */
  .event-sheet .modal-head { position: sticky; top: -18px; z-index: 2; margin: -18px -18px -8px; padding: 10px 18px; background: var(--surface); }
  /* Uma coluna: a sua campanha, as tabelas e, no fim, os destaques. */
  .ev-mine, .ev-table { display: contents; }
  .ev-stars { order: 1; min-width: 0; }
  .event-sheet > .cta { order: 2; }
  /* Computador: a sua campanha à esquerda, as tabelas à direita, tudo à vista na mesma janela. */
  @media (min-width: 1240px) {
    .event-sheet.two { grid-template-columns: 390px minmax(0, 1fr); align-items: start; gap: 12px 28px; width: min(1240px, 100%); }
    .event-sheet.two > :not(.ev-mine, .ev-table) { grid-column: 1 / -1; }
    .event-sheet.two .ev-mine, .event-sheet.two .ev-table { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 10px; min-width: 0; }
    .event-sheet.two .event-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .event-sheet.two .event-facts div { gap: 4px; padding: 8px 12px; }
    .event-sheet.two .my-games, .event-sheet.two .stage-table { margin-bottom: 0; }
    .event-sheet.two .mg-row { grid-template-columns: 62px auto minmax(0, 1fr) 34px 58px 16px; gap: 8px; }
    .event-sheet.two .stage-tabs { margin: 0; }
    .event-sheet.two .stage-table li { padding-block: 4px; }
    .event-sheet.two .bracket-match > span { padding-block: 5px; }
    .event-sheet.two .stars-label { margin: 2px 0 8px; }
  }
  .event-title { display: flex; align-items: center; gap: 12px; margin-bottom: -6px; font-size: clamp(28px, 3vw, 40px); line-height: 1; }
  .event-where { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 0; color: var(--muted); font-size: 14px; }
  .event-report { display: grid; gap: 10px; }
  .event-tag { padding: 3px 7px; border: 1px solid var(--accent); color: var(--accent); font: 700 10px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; }
  .event-tag.soft { border-color: var(--line); color: var(--muted); }
  .event-note-line { margin: -4px 0 0; padding-left: 10px; border-left: 2px solid var(--line); color: var(--muted); font-size: 13px; line-height: 1.45; }
  .event-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin: 0; }
  .event-facts div { display: grid; align-content: start; gap: 6px; min-width: 0; padding: 10px 12px; border: 1px solid var(--line); background: var(--surface-2); }
  .event-facts dt { color: var(--muted); font: 700 10px/1.2 var(--body); letter-spacing: .08em; text-transform: uppercase; }
  .event-facts dd { margin: 0; overflow-wrap: anywhere; font: 800 19px/1.1 var(--display); text-transform: uppercase; }
  @media (max-width: 680px) { .event-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .event-facts dd.placed { color: var(--place); font: 900 24px/1 var(--display); text-transform: uppercase; }
  .event-facts dd.hot { color: var(--accent); }
  .field ol { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  /* Os times do campeonato: escudo, tier, idioma, melhor mapa e força; clica para ver o elenco. */
  .field .label { margin: 10px 0 6px; }
  .team-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
  .field .team-grid > li { display: block; min-width: 0; padding: 0; border: 0; background: none; }
  .team-tile { all: unset; box-sizing: border-box; position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; padding: 10px 12px 12px; overflow: hidden; border: 1px solid var(--line); background: var(--surface-2); cursor: pointer; }
  .team-tile:hover:not(:disabled) { border-color: color-mix(in srgb, var(--accent) 55%, var(--line)); transform: translateY(-1px); }
  .team-tile:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .team-tile:disabled { cursor: default; }
  .team-tile.mine { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface-2)); }
  .team-tile.rival { border-color: var(--accent-2); }
  .tt-main { display: grid; gap: 3px; min-width: 0; }
  .tt-name { overflow: hidden; font: 800 15px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .tt-meta { overflow: hidden; color: var(--muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
  /* Altura fixa da linha de etiquetas: cartão com ou sem "Favorito" tem o mesmo tamanho. */
  .tt-tags { display: flex; gap: 4px; min-height: 18px; }
  .tag.dog { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); color: var(--accent); }
  .tt-ovr { font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .tt-bar { position: absolute; right: 0; bottom: 0; left: 0; height: 3px; background: color-mix(in srgb, var(--line) 70%, transparent); }
  .tt-bar i { display: block; height: 100%; background: var(--muted); }
  .team-tile.mine .tt-bar i { background: var(--accent); }
  .rival-tag { border-color: var(--accent-2); color: var(--accent-2); }
  /* Campeonato jogado: os seus jogos, a tabela de cada stage (Major) e a chave. */
  .my-games, .stage-table { display: grid; gap: 3px; margin: 0 0 10px; padding: 0; list-style: none; }
  .my-games li { border: 1px solid var(--line); border-left-width: 3px; background: var(--surface-2); }
  .mg-row { display: grid; grid-template-columns: 78px auto minmax(0, 1fr) 48px 64px 16px; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 6px 10px; border: 0; background: none; color: var(--text); font: 500 14px/1.2 var(--body); text-align: left; }
  button.mg-row { min-height: 44px; cursor: pointer; } button.mg-row:hover { background: color-mix(in srgb, var(--accent) 9%, transparent); }
  .mg-go { color: var(--accent); }
  .match-title { margin: 0; font-size: 28px; }
  .my-games li.won { border-left-color: var(--accent); }
  .my-games li.lost { border-left-color: var(--accent-2); }
  .mg-phase { color: var(--muted); font: 800 11px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; }
  .mg-team { overflow: hidden; font: 800 15px/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .mg-score { font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; text-align: right; }
  .my-games li.won .mg-result { color: var(--accent); }
  .my-games li.lost .mg-result { color: var(--accent-2); }
  .mg-result { font: 800 11px/1 var(--body); letter-spacing: .08em; text-align: right; text-transform: uppercase; }
  .stage-tabs { display: flex; gap: 4px; margin: 4px 0 6px; }
  .stage-tabs button { all: unset; cursor: pointer; padding: 6px 12px; border: 1px solid var(--line); color: var(--muted); font: 800 12px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; }
  .stage-tabs button.on { border-color: var(--accent); color: var(--text); }
  .stage-table { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 14px; }
  .stage-table li { display: grid; grid-template-columns: 22px auto minmax(0, 1fr) 40px 86px; align-items: center; gap: 8px; padding: 5px 6px; border-bottom: 1px solid var(--line); font-size: 13px; }
  .stage-table li.you { background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .stage-table li.out { opacity: .6; }
  .stage-table b { overflow: hidden; font: 800 13px/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  /* Nome próprio: .st-rank é a etiqueta do Top 20 no histórico, com caixa e largura mínima. */
  .sg-rank { color: var(--muted); font: 800 14px/1 var(--display); font-variant-numeric: tabular-nums; text-align: right; }
  .st-record { font: 800 14px/1 var(--display); font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }
  .st-status { color: var(--muted); font: 700 10px/1 var(--body); letter-spacing: .06em; text-align: right; text-transform: uppercase; }
  @media (max-width: 640px) { .stage-table { grid-template-columns: minmax(0, 1fr); } .mg-row { grid-template-columns: 64px auto minmax(0, 1fr) 40px 16px; } .mg-result { display: none; } }
  /* Acontecimento: a situação, 3 caminhos e o resultado. */
  .happening { display: grid; gap: 14px; }
  .happening h2 { margin: 0; font-size: clamp(24px, 3vw, 34px); line-height: 1.05; }
  .happening-choices { display: grid; gap: 8px; }
  .happening-choice { all: unset; box-sizing: border-box; cursor: pointer; padding: 14px 16px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 600 16px/1.3 var(--body); }
  .happening-choice:hover, .happening-choice:focus-visible { border-color: var(--accent); }
  .happening-choice:disabled { border-color: var(--line); color: var(--muted); cursor: not-allowed; }
  .happening-odds { margin: 0; color: var(--muted); font-size: 13px; }
  .happening-odds b { color: var(--text); }
  .happening-line { margin: 0; font-size: 16px; line-height: 1.45; }
  .happening-line.bad { color: var(--accent-2); }
  .sev { margin-left: 10px; padding: 2px 6px; border: 1px solid currentColor; font: 700 11px/1 var(--body); letter-spacing: 0.08em; text-transform: uppercase; }
  .sev-grave { color: var(--accent-2); opacity: 0.8; }
  .sev-critico { color: var(--accent-2); background: color-mix(in srgb, var(--accent-2) 14%, transparent); }
  .log-marks { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.5; }
  .log-marks b { color: var(--text); }
  .log-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .log-list { display: grid; gap: 6px; max-height: 46vh; margin: 6px 0 0; padding: 0; overflow-y: auto; list-style: none; }
  .log-list li { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; padding: 8px 10px; border: 1px solid var(--line); background: var(--surface-2); }
  .log-when { color: var(--muted); font: 700 12px/1.3 var(--body); font-variant-numeric: tabular-nums; }
  .log-body { display: grid; gap: 3px; min-width: 0; font-size: 14px; line-height: 1.35; }
  .log-body small { color: var(--muted); font-size: 12px; }
  .log-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
  .log-body .sev { margin: 0; font-style: normal; }
  @media (max-width: 720px) { .log-cols { grid-template-columns: minmax(0, 1fr); } }
  .talk-who { margin-left: 10px; color: var(--muted); font: 600 13px/1 var(--body); text-transform: uppercase; letter-spacing: 0.08em; vertical-align: middle; }
  .talk-quote { margin: 0; padding: 12px 16px; border-left: 3px solid var(--accent); background: var(--surface-2); font-size: 17px; line-height: 1.45; }
  .talk-tip { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.45; }
  .talk-tip b { color: var(--text); }
  .talk-skip { justify-self: start; }
  .promote-talk { margin: 4px 0 0; }
  .outcome-quote { margin: 8px 0 0; font-size: 14px; line-height: 1.45; color: var(--muted); }
  .outcome-quote b { color: var(--text); }
  .happening-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .happening-chips li { padding: 4px 8px; border: 1px solid var(--line); font: 700 12px/1 var(--body); color: var(--muted); }
  .happening-chips li.up { border-color: var(--accent); color: var(--accent); }
  .happening-chips li.down { border-color: var(--accent-2); color: var(--accent-2); }
  .invites { margin: 0 0 8px; color: var(--muted); font-size: 14px; line-height: 1.45; }
  .rank-move { font-size: 12px; font-weight: 700; }
  .rank-move.up { color: var(--accent); }
  .rank-move.down { color: var(--danger); }
  .invites b { color: var(--text); }
  .field li { display: grid; grid-template-columns: 28px minmax(0, 1.3fr) auto minmax(80px, 1fr) 36px; gap: 12px; align-items: center; min-height: 44px; padding: 4px 12px; border: 1px solid var(--line); background: var(--surface-2); }
  .tag { padding: 3px 6px; border: 1px solid var(--line); color: var(--muted); font: 800 10px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
  .tag.fav { border-color: var(--gold); color: var(--gold); }
  .tag.me { border-color: var(--accent); color: var(--accent); }
  .move-sheet { gap: 14px; }
  .move-sheet h2 { font-size: clamp(32px, 4vw, 48px); }
  .move-sheet.cut { border-color: var(--accent-2); }
  .move-reason { margin: 0; color: var(--muted); line-height: 1.5; }
  .modal-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .modal-head .eyebrow { margin: 0; }
  .modal-note { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.5; }
  .sheet-bond { display: grid; gap: 10px; padding: 6px 6px 4px; }
  .sheet-bond-copy { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; color: var(--muted); font-size: 14px; }
  .sheet-bond-copy .label { margin: 0; }
  .sheet-bond-copy b { font: 900 30px/1 var(--display); color: var(--text); font-variant-numeric: tabular-nums; }
  .sheet-bond-copy b small { font: 700 13px/1 var(--body); color: var(--muted); }
  .sheet-bond-copy b.high { color: var(--accent); }
  .sheet-bond-copy b.low { color: var(--accent-2); }
  .sheet-bond .bond-bar { height: 8px; }
  .sheet-talk { margin-top: 2px; min-height: 52px; font-size: 20px; }
  .sheet-talk-line { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.45; }
  @keyframes fade-in { from { opacity: 0; } }
  @keyframes modal-in { from { opacity: 0; transform: translateY(10px) scale(.98); } }

  /* Celular: nada estoura a largura */
  @media (max-width: 680px) {
    .path { grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); }
    .path .step { padding: 6px 8px; }
    .path .step-opp { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
    .path .step-state { font-size: 11px; }
    .field li { grid-template-columns: 22px minmax(0, 1fr) 32px; gap: 4px 10px; padding: 8px 10px; }
    .calls, .calls.two { grid-template-columns: minmax(0, 1fr); }
    .board { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .board .label { grid-column: 1 / -1; grid-row: 1; }
    .clutch { padding: 12px; }
    .call { min-height: 0; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 6px 12px; }
    .call b { font-size: 22px; }
    .retired-grid { grid-template-columns: minmax(0, 1fr); }
    .live-tag-tier { display: none; }
  }

  @media (prefers-reduced-motion: reduce) {
    .delta-to, .clutch, .modal, .modal-backdrop { animation: none; }
    .cta, .call { transition: none; }
    .cta:hover:not(:disabled), .call:hover, .call:active, .in-match .call:active { transform: none; }
  }

  /* Altura fixa: trocar de aba não faz o modal pular no meio da tela. */
  .world-modal { align-content: start; min-height: min(640px, calc(100dvh - 32px)); }
  @media (max-width: 680px) {
    .world-modal { padding: 14px 12px; }
  }
  @keyframes pip-pulse { from { opacity: 1; } to { opacity: .45; } }
  .scout-teams { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .scout-teams button { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 10px 4px 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 700 13px/1 var(--body); cursor: pointer; }
  .scout-teams button:hover, .scout-teams button:focus-visible { border-color: var(--accent); }
  .scout-teams button span { color: var(--muted); font-size: 10px; letter-spacing: .06em; text-transform: uppercase; }

  /* Celular: a página encosta nas bordas. */
  @media (max-width: 680px) {
    .page { padding-inline: 0; }
  }

  .evo-modal { width: min(560px, calc(100vw - 32px)); display: grid; gap: 12px; }
  .evo-stages { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; margin: 0; padding: 0; list-style: none; }
  .evo-stages li { display: grid; gap: 3px; padding: 7px 6px; border: 1px solid var(--line); color: var(--muted); text-align: center; }
  .evo-stages li b { font: 800 12px/1.1 var(--display); text-transform: uppercase; }
  .evo-stages li span { font-size: 10px; }
  .evo-stages li.here { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); color: var(--accent); }
  .evo-phase { margin: 0; font-size: 14px; line-height: 1.45; }
  .evo-growth { padding: 10px 12px; border-left: 3px solid var(--accent); background: var(--surface-2); font-size: 14px; line-height: 1.45; }
  .evo-growth.stopped { border-left-color: var(--accent-2); }
  .evo-growth b { color: var(--text); }
  .evo-skills { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .evo-skills li { display: grid; grid-template-columns: 110px minmax(0, 1fr) 90px; align-items: center; gap: 10px; font-size: 13px; }
  .evo-skills li i { height: 6px; background: linear-gradient(90deg, var(--accent) var(--v), color-mix(in srgb, var(--line) 80%, transparent) var(--v)); }
  .evo-skills li.full i { background: var(--gold); }
  .evo-skills li.neg i { background: var(--accent-2); }
  .evo-skills li b { font-variant-numeric: tabular-nums; text-align: right; }
  @media (max-width: 520px) { .evo-stages { grid-template-columns: repeat(3, minmax(0, 1fr)); } .evo-skills li { grid-template-columns: 80px minmax(0, 1fr) 70px; } }
  @media (max-width: 680px) {
    /* Ao vivo no celular: AO VIVO e o botão da tabela na primeira linha; o nome do campeonato e o rival embaixo. */
    .live-strip { flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; padding-block: 6px 12px; }
    .live-strip strong { flex: 1 0 100%; order: 1; }
    .rival-chip { order: 2; }
    .rival-chip { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    /* Sala de troféus: abas com 44px de toque (quebram em duas linhas). */
    .room-tabs button { display: inline-flex; align-items: center; box-sizing: border-box; min-height: 44px; padding: 0 10px; }
    .modal.confirm h2 { font-size: 28px; }
    /* Round decisivo no celular: lados e dinheiro numa linha só, a situação e as 3 calls na mesma tela (cada uma com
       52px de toque), e os fatos do momento logo acima delas. */
    .clutch { gap: 8px; margin: 8px -6px 0; padding: 10px; }
    .board { grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; padding-bottom: 8px; }
    .board .label { grid-column: auto; grid-row: auto; font-size: 10px; letter-spacing: .06em; line-height: 1.25; }
    .side-cell { flex-direction: column; align-items: flex-start; gap: 3px; }
    .side-cell.right { flex-direction: column-reverse; align-items: flex-end; }
    .side { font-size: 12px; }
    .money { font-size: 11px; }
    .clutch-q .eyebrow { margin-bottom: 4px; font-size: 10px; letter-spacing: .08em; }
    .clutch-q h2 { font-size: 25px; }
    .clutch-now { gap: 2px 10px; margin-top: 6px; font-size: 12.5px; }
    .calls { gap: 6px; }
    .call { grid-template-columns: 72px minmax(0, 1fr); align-content: center; gap: 4px 10px; min-height: 52px; padding: 8px 10px; }
    .call .risk { justify-self: stretch; padding: 5px 4px; font-size: 10px; letter-spacing: .06em; text-align: center; }
    .call b { font-size: 18px; line-height: 1; }
    .call .risk { align-self: center; white-space: normal; }
    .known { gap: 5px 0; margin-top: 7px; }
    .known div { flex: 1 0 auto; gap: 2px; padding: 0 5px; }
    .known dt { font-size: 11.5px; }
    .known dd { font-size: 19px; }
    .clutch-coach { margin-top: 7px; padding: 5px 8px; font-size: 13px; line-height: 1.25; }
    .clutch-foot { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
    .clutch-foot .auto { gap: 8px; font-size: 12px; line-height: 1.25; }
    .clutch-foot .link-btn { max-width: 10em; padding: 0 8px; font-size: 11px; line-height: 1.25; text-align: center; }
  }
</style>
