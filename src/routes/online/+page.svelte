<script lang="ts">
  import { showToast as notifyToast } from '$lib/game/notifications';
  import { boostResultLabels, boostSummaryMessage, runRewardMessage } from '$lib/game/notificationCopy';
  import AnimatedCoins from '$lib/components/ui/AnimatedCoins.svelte';
  import { formatCourtRating } from '$lib/game/powerRating';
  import { onDestroy, onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { goto, replaceState } from '$app/navigation';
  import { browser } from '$app/environment';
  import PageLayout from '$lib/components/PageLayout.svelte';
  import SeoHead from '$lib/components/SeoHead.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import PlayerCard from '$lib/components/PlayerCard.svelte';
  import PlayerDetailSheet from '$lib/components/PlayerDetailSheet.svelte';
  import OrganizationRosterModal from '$lib/components/OrganizationRosterModal.svelte';
  import MajorOverview from '$lib/components/MajorOverview.svelte';
  import RunStatsGrid from '$lib/components/RunStatsGrid.svelte';
  import MajorAwardsPanel from '$lib/components/MajorAwardsPanel.svelte';
  import CollapsibleStats from '$lib/components/CollapsibleStats.svelte';
  import ShareRunCard from '$lib/components/ShareRunCard.svelte';
  import DraftHud from '$lib/components/DraftHud.svelte';
  import SeriesViewer from '$lib/components/SeriesViewer.svelte';
  import MatchFrame from '$lib/components/live/MatchFrame.svelte';
  import OnlineNav from '$lib/components/online/OnlineNav.svelte';
  import RoomChip from '$lib/components/online/RoomChip.svelte';
  import SegmentedControl from '$lib/components/SegmentedControl.svelte';
  import AutomationGear from '$lib/components/AutomationGear.svelte';
  import DraftRoulette from '$lib/components/DraftRoulette.svelte';
  import FlyingPick from '$lib/components/FlyingPick.svelte';
  import { playGameSound, unlockOfflineAudio, stopOfflineSounds, loadOfflineSound, disposeOfflineAudio, offlineSoundEnabled, setOfflineSound } from '$lib/game/offlineAudio';
  import { answersDecision, autoEcoCall, autoSidePick, autoVetoMap, decisionKey, shouldAnswerAgain, shouldCallTimeout, timeoutTimingFor, type AutomationAttempt } from '$lib/game/online-automation';
  import { DEFAULT_STRATEGIC_AUTOMATION, loadStrategicPreferences, saveStrategicPreferences, type StrategicAutomationPreferences } from '$lib/game/preferences';
  import VetoBoard from '$lib/components/live/VetoBoard.svelte';
  import SidePickPrompt from '$lib/components/live/SidePickPrompt.svelte';
  import EcoCallPrompt from '$lib/components/live/EcoCallPrompt.svelte';
  import TimeoutButton from '$lib/components/live/TimeoutButton.svelte';
  import PublicProfileSheet from '$lib/components/online/PublicProfileSheet.svelte';
  import SeasonPanel from '$lib/components/online/SeasonPanel.svelte';
  import RematchPanel from '$lib/components/online/RematchPanel.svelte';
  import LiveSeriesSwitcher from '$lib/components/online/LiveSeriesSwitcher.svelte';
  import SnakeBoard from '$lib/components/online/SnakeBoard.svelte';
  import CollectionCard from '$lib/components/online/CollectionCard.svelte';
  import CoachPool from '$lib/components/online/CoachPool.svelte';
  import SnakeTurnBar from '$lib/components/online/SnakeTurnBar.svelte';
  import SnakeDeckBar from '$lib/components/online/SnakeDeckBar.svelte';
  import { snakeCardHints, snakeLineHints } from '$lib/game/online/snake-hints';
  import { collectionRoleOf, isStarEffective, starRoleAllowed } from '$lib/game/online/collection-lineup';
  import { CAST_COPY } from '$lib/game/castCopy';
  import { buildSeriesCast, type SeriesCast } from '$lib/game/castTeams';
  import { translate, translatePlacement } from '$lib/game/i18n';
  import { getRoleLabel, validatePlayerPick } from '$lib/game/roleRules';
  import { hasFreeRoles } from '$lib/game/online/draft';
  import { playerById as corePlayerById, secretPlayers, teamById as coreTeamById, getTeamPlayers, teams } from '$lib/game/data';
  import { collectionCoachById, collectionCoaches, collectionPlayerById, collectionTeamById, collectionTeams } from '$lib/game/online/collection-pool';
  import { findSecretOrganization, isSecretPlayerId, secretPoolOf } from '$lib/game/online/secret-players';
  import { MAP_POOL, getDefaultMapSelection, getLineupMapContributors, getLineupMapYears, getMapFamiliarity, getMapName, isValidLineupMapSelection } from '$lib/game/maps';
  import { getPickReasonText } from '$lib/game/pickPresentation';
  import { averageOverall, getLineupStrengths, type OrganizationRosterView } from '$lib/game/organizationPresentation';
  import { buildOnlineRunCardReport } from '$lib/game/runCard';
  import { downloadRunImage as saveRunImage } from '$lib/game/shareImage';
  import { buildProRoleEvaluations, PRO_REQUIRED_ROLES, validateProAssignments } from '$lib/game/proMode';
  import { shouldShowPlayerAwards, teamPlacementLabel, teamStyle, teamTags } from '$lib/game/teamViews';
  import { language, theme } from '$lib/game/pageState';
  import { ORG_STYLES, type Language, type LineupSlotRole, type MapId, type OrgStyle, type Player, type RoundDetail, type SelectedPlayer, type SeriesResult, type CombatTeam, type MajorTournament } from '$lib/game/types';
  import { checkOnlineRoom, createOnlineRoom, hasOnlineResumeToken, isNewOnlineRun, isValidRoomCode, loadOnlineConfig, loadOnlineIdentity, OnlineRoomCreationError, saveOnlineConfig, saveOnlineIdentity, type ClientCommandInput, type OnlineClientErrorCode } from '$lib/game/online/client';
  import { DEFAULT_ROOM_CONFIG, toPresentationGameMode, type LiveUpdate, type PublicLiveCursor, type PublicLiveSeries, type PublicOrganization, type PublicOverviewSeries, type PublicPendingDecision, type QueueKind, type RoomConfig, type RoomSnapshot } from '$lib/game/online/contracts';
  import { getHistoricalTeamOverall } from '$lib/game/online/draft-pool';
  import { getOnlineServerUrl, isOnlineEnabled } from '$lib/game/online/config';
  import { SEO_BY_ROUTE } from '$lib/seo';
  import { translateOnline, translateOnlineMode, type OnlineTranslationKey } from '$lib/game/online/i18n';
  import { AccountError, accountUser, authFetch, loadAccount } from '$lib/game/online/account';
  import { onlineSession, queueView, roomView, type OnlineRoomView } from '$lib/game/online/session';
  import { fetchCollection, startSolo } from '$lib/game/online/collection';
  import { boostStore, refreshBoost, activateBoost, type BoostState } from '$lib/game/online/boost';
  import { confirmDialog } from '$lib/game/ui/dialog';
  import Modal from '$lib/components/ui/Modal.svelte';
  import { BOOST_ITEM_PRICE, MAJOR_PACK_BY_PLACEMENT, type PackTier } from '$lib/game/online/collection-rules';
  import PackCase from '$lib/components/online/PackCase.svelte';
  import RankBadge from '$lib/components/online/RankBadge.svelte';
  import { refreshWallet } from '$lib/game/online/wallet';
  import { presenceView } from '$lib/game/online/presence';
  import { entryCopy } from '$lib/game/online/entryCopy';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import '../../app.css';

  // Collection lineups may bring 2013–2015 cards; the draft itself only ever offers core players.
  const playerById = new Map([...collectionPlayerById, ...corePlayerById]);
  const teamById = new Map([...collectionTeamById, ...coreTeamById]);
  const teamNameOf = (player: Player) => teamById.get(player.teamId ?? '')?.name ?? '';
  let playerName = '';
  let organizationName = '';
  let roomCode = '';
  // Collection account: when logged in with a saved team, the room can be entered without drafting.
  let hasSavedLineup = false;
  let useCollectionTeam = false;
  let pendingLineupTicket: string | undefined;
  type MajorResultView = { placement: string; lobbySize: number; ranked: boolean; counted: boolean; champion: boolean; basePoints: number; dominancePoints: number; points: number; rewardCoins: number; awardCoins: number; awards: Array<{ kind: string; coins: number; points: number }> };
  let collectionOutcome: { rank: number | null; points: number; majorsWon: number; awards: Array<{ kind: string; count: number }>; result: MajorResultView | null; room: RoomRewardView[]; pending: boolean; missing: boolean } | null = null;
  type RoomRewardView = { userId: string; teamName: string | null; displayName: string; placement: string; points: number; coins: number };
  let collectionOutcomeFor = '';
  let profileOf: string | null = null;
  // Ranked Majors being played now (queue rooms), refreshed while the entry screen is open.
  type LiveRoom = { id: string; phase: string; round: number; competitive: boolean; champion: string | null; teams: Array<{ name: string; wins: number; losses: number; status: string }> };
  let liveRooms: LiveRoom[] = [];
  let liveTimer: number | null = null;
  async function loadLive() {
    if (snapshot || document.hidden) return;
    try { liveRooms = (await authFetch<{ rooms: LiveRoom[] }>(getOnlineServerUrl(), '/live')).rooms; } catch { /* board is optional */ }
  }
  async function loadCollectionOutcome(key: string) {
    if (!$accountUser || collectionOutcomeFor === key) return;
    collectionOutcomeFor = key;
    const code = roomCode;
    // The panel opens at once, saying the rewards are on their way: the run always ends with what was earned on screen.
    collectionOutcome = { rank: null, points: 0, majorsWon: 0, awards: [], result: null, room: [], pending: true, missing: false };
    // The server records the run right after the champion is known; keep asking while the write lands. It used to give
    // up after 7.5 s, and a slower write meant the earnings of that run never showed up at all.
    let result: MajorResultView | null = null;
    let room: RoomRewardView[] = [];
    for (let attempt = 0; attempt < 20 && !result; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1_500));
      if (collectionOutcomeFor !== key) return;
      const reply = await authFetch<{ result: MajorResultView | null; room?: RoomRewardView[] }>(getOnlineServerUrl(), `/me/majors/${code}`).catch(() => ({ result: null, room: [] }));
      result = reply.result; room = reply.room ?? [];
    }
    // The run's coins (and any award prize) land on the wallet bar.
    if (result) {
      void refreshWallet(getOnlineServerUrl());
      const rewardKey = `cs13a0:run-reward:${key}`;
      let alreadyAnnounced = false;
      try { alreadyAnnounced = sessionStorage.getItem(rewardKey) === '1'; } catch { /* session storage is optional */ }
      if (!alreadyAnnounced) {
        try { sessionStorage.setItem(rewardKey, '1'); } catch { /* session storage is optional */ }
        const totalCoins = result.rewardCoins + result.awardCoins;
        notifyToast({ message: runRewardMessage($language, totalCoins), kind: 'success', duration: 5_000, key: `run-reward:${key}` });
      }
    }
    try {
      const [season, awards] = await Promise.all([
        authFetch<{ me: { rank: number; points: number; majorsWon: number } | null }>(getOnlineServerUrl(), '/seasons/current'),
        authFetch<{ awards: Array<{ kind: string; count: number }> }>(getOnlineServerUrl(), '/me/awards')
      ]);
      collectionOutcome = { rank: season.me?.rank ?? null, points: season.me?.points ?? 0, majorsWon: season.me?.majorsWon ?? 0, awards: awards.awards.slice(0, 8), result, room, pending: false, missing: !result };
    } catch { collectionOutcome = { rank: null, points: 0, majorsWon: 0, awards: [], result, room, pending: false, missing: !result }; }
  }
  const awardName = (kind: string) => { const key = `award_${kind}` as Parameters<typeof t>[0]; const label = t(key); return label && label !== key ? label : kind.replace(/_/g, " "); };
  // A run grants the same award kind more than once (two flawless maps, two giants, two top-10 players) and the
  // keyed each below would crash the whole page on duplicate keys, freezing the panel: merge per kind instead.
  const mergeAwards = (awards: Array<{ kind: string; coins: number; points: number }>) => {
    const merged = new Map<string, { kind: string; coins: number; points: number; count: number }>();
    for (const award of awards) {
      const found = merged.get(award.kind);
      if (found) { found.coins += award.coins; found.points += award.points; found.count += 1; }
      else merged.set(award.kind, { ...award, count: 1 });
    }
    return [...merged.values()];
  };
  const lobbyShareLabel = (lobby: number) => lobby >= 4 ? '100%' : lobby === 3 ? '1/2' : lobby === 2 ? '1/3' : '0';
  /** Swiss exits score negative now: −2 shows its minus, positives keep the +. */
  const signedPoints = (value: number) => value > 0 ? `+${value}` : `${value}`;
  /** The crate this run sealed, on the CS rank ladder of the placement (Básica → Prata → Ouro → Supremo → Global). */
  const crateOf = (placement: string): PackTier => MAJOR_PACK_BY_PLACEMENT[placement] ?? 'basic';
  const crateLabel = (tier: PackTier) => tier === 'global' ? t('packGlobal') : tier === 'supremo' ? t('packSupremo') : tier === 'ouro' ? t('packOuro') : tier === 'prata' ? t('packPrata') : t('packBasic');
  $: if (snapshot?.phase === 'completed' && (me?.collection || me?.rewarded) && $accountUser) void loadCollectionOutcome(`${roomCode}:${snapshot.season?.run ?? 0}`);
  let snapshot: RoomSnapshot | null = null;
  /** Round-by-round state of the tournament; null until the first live update after a snapshot. */
  let live: LiveUpdate | null = null;
  /** A resync was asked for and the snapshot has not arrived yet, so live updates keep being ignored quietly. */
  let resyncRequested = false;
  let connection: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' = 'disconnected';
  let errorMessage = '';
  let config: RoomConfig = { ...DEFAULT_ROOM_CONFIG };
  let creating = false;
  let detailsPlayer: Player | null = null;
  let activeTab: 'current' | 'all' = 'current';
  let expandedTimelineMatch: string | null = null;
  let countdown = '';
  let clockTimer: number | null = null;
  let proAssignments: Record<string, LineupSlotRole> = {};
  let proStyle: OrgStyle = 'balanced';
  let serverOffset = 0;
  /** Relógio do servidor no último tick (250 ms): move o contador do turno do snake. */
  let serverNow = 0;
  /** Último dono do turno do snake visto; a troca para o jogador toca `attention` uma vez. */
  let lastSnakeTurnId: string | null | undefined = undefined;
  /** Sala da Fila Draft que já foi abandonada (ninguém a tempo): o retorno automático à fila acontece uma vez por sala. */
  let abandonedRoomCode = '';
  let selectedOrganizationId: string | null = null;
  let downloadingImage = false;
  let provisionalMapPreferences: MapId[] = [];
  let mapLineupKey = '';
  let proLineupKey = '';
  let decisionCountdown = '';
  let strategicPreferences: StrategicAutomationPreferences = { ...DEFAULT_STRATEGIC_AUTOMATION };
  /** Last answer the gear sent, so a slow snapshot does not repeat it and a refused one is retried. */
  let autoAnsweredDecision: AutomationAttempt | null = null;
  /** Last automatic tactical pause asked for. */
  let autoPausedHalf: AutomationAttempt | null = null;
  let mySide: 'a' | 'b' | null = null;
  /** Kill feed of the live series accumulated per map (indexed by round number) from what this connection received. */
  let liveDetails: { seriesId: string; maps: RoundDetail[][] } = { seriesId: '', maps: [] };
  /** The "secret player joined" toast fires once per draft. */
  let secretToastShown = false;
  /** Seconds left in the rematch window after a run ends (0 when closed). */
  let rematchSeconds = 0;
  const onlineModes: RoomConfig['mode'][] = ['premier', 'faceit', 'pro', 'fun', 'max_fun'];
  // Presentation only: none of these touch the protocol, the server RNG or the draft timers.
  let rouletteSpinning = false;
  let freshOffer = false;
  /** undefined until the first snapshot, so reconnecting to an offer never replays the spin. */
  let lastOfferId: string | null | undefined = undefined;
  let lastPickIds: string[] | undefined = undefined;
  let pendingPickSource: { rect: DOMRect; at: number } | null = null;
  let recentPickId: string | null = null;
  let celebrateLineup = false;
  let flight: { id: number; name: string; source: DOMRect; slot: number } | null = null;
  let flightId = 0;
  let appliedSnapshotVersion = -1;
  let appliedLiveVersion = -1;
  let appliedRoomError = '';
  let lastNotifiedOnlineError = '';

  $: t = (key: OnlineTranslationKey) => translateOnline($language, key);
  $: gameT = (key: Parameters<typeof translate>[1]) => translate($language, key);
  $: if (errorMessage && errorMessage !== lastNotifiedOnlineError) {
    lastNotifiedOnlineError = errorMessage;
    notifyToast({ message: errorMessage, kind: 'error', duration: 6_000, key: 'online-action-error' });
  }
  $: if (!errorMessage) lastNotifiedOnlineError = '';
  // Logado: identidade vem da conta (banco); deslogado: exige os dois campos digitados.
  $: resolvedPlayerName = playerName.trim() || $accountUser?.displayName || $accountUser?.email.split('@')[0] || '';
  $: resolvedOrganizationName = organizationName.trim() || $accountUser?.teamName || (resolvedPlayerName ? `${resolvedPlayerName} Esports` : '');
  $: identityValid = Boolean($accountUser) || (resolvedPlayerName.length >= 2 && resolvedOrganizationName.length >= 2);
  $: self = snapshot?.self ?? null;
  $: me = snapshot?.participants.find((participant) => participant.id === self?.participantId) ?? null;
  $: freeRoles = snapshot ? hasFreeRoles(snapshot.config.mode) : false;
  $: isHost = Boolean(me?.host);
  $: offeredTeam = self?.rolledTeamId ? teamById.get(self.rolledTeamId) ?? null : null;
  $: offeredPlayers = getTeamPlayers(offeredTeam);
  $: offeredTeamAverage = offeredTeam ? getHistoricalTeamOverall(offeredTeam, offeredPlayers) : null;
  $: presentationMode = snapshot ? toPresentationGameMode(snapshot.config.mode) : 'premier';
  $: currentModePresentation = snapshot ? translateOnlineMode($language, snapshot.config.mode) : translateOnlineMode($language, config.mode);
  $: displayLineup = self ? (snapshot?.config.mode === 'pro' && !self.lineup.length
    ? self.proPickedPlayerIds.map((playerId) => ({ playerId, selectedSlotRole: 'rifler' as const }))
    : self.lineup) : [];
  $: completedSeries = snapshot?.tournament?.rounds.flatMap((round) => round.series) ?? [];
  $: ownCompletedSeries = me ? completedSeries.filter((series) => series.teamA.id === me?.id || series.teamB.id === me?.id) : [];
  // `live ? … :` on purpose: a live update is authoritative, and its null pendingDecision means "nothing to decide".
  $: liveCursor = live ? live.cursor : snapshot?.tournament?.liveCursor ?? null;
  $: myPendingDecision = live ? live.pendingDecision : snapshot?.self?.pendingDecision ?? null;
  $: liveSeries = liveCursor?.primarySeries ?? null;
  $: myDecision = liveSeries?.decision && liveSeries.decision.teamId === me?.id ? liveSeries.decision : null;
  $: mySeriesId = liveSeries?.series.userMatch && me ? liveSeries.series.id : null;
  $: myTimeouts = liveSeries && me ? (liveSeries.series.teamA.id === me.id ? liveSeries.timeouts.a : liveSeries.timeouts.b) : 0;
  /** The user's own series in the round being played, whether or not it is the one on screen. */
  $: myLiveOverview = me ? liveCursor?.overviewSeries.find((series) => series.status === 'live' && (series.teamA.id === me?.id || series.teamB.id === me?.id)) ?? null : null;
  /** The user plays in this Major round, even after their own series ended: there is a match to go back to. */
  $: hasOwnMatch = me ? liveCursor?.overviewSeries.some((series) => series.teamA.id === me?.id || series.teamB.id === me?.id) ?? false : false;
  /** True while the viewer shows a series the user is not playing (Major overview → watch). */
  $: watchingOther = Boolean(liveSeries && !liveSeries.series.userMatch && myLiveOverview);
  $: mySide = liveSeries && me ? (liveSeries.series.teamA.id === me.id ? 'a' : 'b') : null;
  $: liveDetailList = liveSeries && liveDetails.seriesId === liveSeries.series.id ? liveDetails.maps[liveSeries.activeMap] ?? null : null;
  /** The live series with the accumulated feed on every map, so decided maps keep their pistols and headlines. */
  $: liveSeriesView = liveSeries ? withAccumulatedDetails(liveSeries.series, liveDetails) : null;
  $: answerAutomatedDecision(myDecision, strategicPreferences);
  $: callAutomaticPause(liveDetailList, strategicPreferences);
  $: liveTeamNames = liveSeries ? { [liveSeries.series.teamA.id]: liveSeries.series.teamA.name, [liveSeries.series.teamB.id]: liveSeries.series.teamB.name } as Record<string, string> : {};
  $: myFamiliarity = Object.fromEntries(MAP_POOL.map((mapId) => [mapId, getMapFamiliarity(onlineMapContributors[mapId].length)])) as Record<MapId, number>;
  /** Partida rolando: ela ocupa a tela toda, sem o cabeçalho da sala, a carteira e as abas do online. */
  $: matchLive = Boolean(snapshot?.tournament && snapshot.phase !== 'lobby' && snapshot.phase !== 'draft' && snapshot.phase !== 'completed');
  $: liveCast = liveSeries ? castOf(liveSeries.series, snapshot?.organizations, me?.id ?? null) : null;
  /** O lado do time da esquerda neste mapa. */
  $: liveCastSide = !liveSeries?.sideA || !liveCast ? null : liveCast.mine === 'a' ? liveSeries.sideA : liveSeries.sideA === 'ct' ? 't' as const : 'ct' as const;
  /** O recado da sala, que passa na frente do que a linha debaixo do mapa contaria. */
  $: matchNotice = connection !== 'connected' ? t(connection)
    : watchingOther && myPendingDecision ? `${t('decisionPendingElsewhere')}${decisionCountdown ? ` · ${decisionCountdown}` : ''}`
    : mySeriesId && liveSeries?.phase === 'veto' ? t('vetoIntro')
    : liveSeries?.decision && !myDecision && liveSeries.phase !== 'veto' ? (mySeriesId ? gameT('opponentDeciding') : CAST_COPY[$language].facts.deciding(liveTeamNames[liveSeries.decision.teamId] ?? ''))
    : liveCursor?.status === 'waiting_host' && !isHost ? t('waitingHost')
    : null;
  $: speedDelay = snapshot?.config.simulationSpeed === 'normal' ? 2400 : snapshot?.config.simulationSpeed === 'fast' ? 1200 : 200;
  $: myStanding = snapshot?.tournament?.standings.find((standing) => standing.organizationId === me?.id) ?? null;
  // The history only changes with a snapshot (rare); the live round is layered on top at every update (cheap).
  $: historyView = snapshot?.tournament ? buildHistoryView(snapshot.tournament) : null;
  $: onlineTournament = historyView ? overlayLiveRound(historyView, liveCursor, me?.id ?? null) : null;
  $: onlineCursor = {
    liveSeriesId: null,
    liveSeriesIds: liveCursor?.overviewSeries.filter((series) => series.status === 'live').map((series) => series.id) ?? [],
    isResolved: (id: string) => completedSeries.some((series) => series.id === id) || (liveCursor?.overviewSeries.some((series) => series.id === id && series.status === 'completed') ?? false),
    complete: snapshot?.phase === 'completed'
  };
  $: myCampaign = snapshot?.tournament?.campaigns?.find((campaign) => campaign.organizationId === me?.id) ?? null;
  $: proAssignmentStatus = validateProAssignments(proAssignments, self?.proPickedPlayerIds ?? []);
  $: ownPlayers = (self?.lineup ?? []).map((pick) => playerById.get(pick.playerId)).filter((player): player is Player => Boolean(player));
  $: secretPicksLeft = self?.secretPicksLeft ?? 0;
  $: secretInLineup = Boolean(self?.lineup.some((pick) => isSecretPlayerId(pick.playerId)));
  $: secretOrganization = me ? findSecretOrganization(me.organizationName) : null;
  $: secretPoolPlayers = me ? secretPoolOf(me.organizationName).map((alias) => secretPlayers.find((player) => player.nickname === alias.alias)).filter((player): player is Player => Boolean(player)) : [];
  $: if (snapshot?.phase === 'draft' && secretInLineup && !secretToastShown) { secretToastShown = true; showToast(t(self && self.lineup.length >= 5 ? 'secretTeamJoined' : 'secretJoined')); }
  $: if (snapshot?.phase !== 'draft') secretToastShown = false;
  /** Sala snake: as cartas vêm da coleção inteira (expansão incluída), então os mapas saem dos times da coleção, como no servidor. */
  $: mapTeams = snake ? collectionTeams : teams;
  $: onlineMapContributors = getLineupMapContributors(ownPlayers, mapTeams);
  $: onlineMapYears = getLineupMapYears(ownPlayers, mapTeams);
  $: ownDisplayPlayers = snapshot?.config.mode === 'pro' && self
    ? buildProRoleEvaluations(ownPlayers, self.proRoleAssignments, self.style ?? 'balanced').map((evaluation) => evaluation.adjustedPlayer)
    : ownPlayers;
  $: onlineRunReport = snapshot?.selfResult && me
    ? buildOnlineRunCardReport(snapshot.selfResult, snapshot.tournament?.championId ?? null, me.id)
    : null;
  $: selectedOrganizationView = selectedOrganizationId ? buildOrganizationView(selectedOrganizationId) : null;
  $: observeOffer(snapshot?.phase === 'draft' ? self?.rolledTeamId ?? null : null);
  $: observePicks(snapshot?.phase === 'draft' && self ? (snapshot.config.mode === 'pro' ? self.proPickedPlayerIds : self.lineup.map((pick) => pick.playerId)) : null);
  $: if (!offeredTeam) rouletteSpinning = false;
  /** Fila Draft: sala com snake draft (pool compartilhado) em vez da roleta. */
  $: snake = snapshot?.phase === 'draft' ? snapshot.snake ?? null : null;
  $: snakeMyTurn = Boolean(snake && self && snake.turnParticipantId === self.participantId);
  /** Dicas de sinergia da line parcial (o que tem, o que falta) e, carta a carta do pool, o que cada uma acrescentaria. */
  $: snakeHints = snake && self ? snakeLineHints(self.lineup, (id) => playerById.get(id)) : null;
  $: snakePoolPlayers = snake ? snake.pool.filter((id) => !snake.taken[id]).map((id) => playerById.get(id)).filter((player): player is Player => Boolean(player)) : [];
  $: snakeCardHintMap = snake && self && !snake.complete && self.lineup.length > 0 ? snakeCardHints(snakePoolPlayers, self.lineup, (id) => playerById.get(id)) : new Map();
  $: observeSnakeTurn(snake ? snake.turnParticipantId : null, self?.participantId ?? null);
  $: if (snapshot?.queueAbandoned && snapshot.roomCode && snapshot.roomCode !== abandonedRoomCode) handleQueueAbandoned(snapshot.roomCode);
  /** Oferta de coach da Fila Draft resolvida para as cartas do dataset (ids desconhecidos somem em silêncio). */
  $: snakeCoaches = (snake?.coachPool ?? []).map((id) => collectionCoachById.get(id)).filter((coach): coach is NonNullable<typeof coach> => Boolean(coach));
  /** `pick-coach` enviado e ainda sem resposta: trava os botões até o snapshot (ou o erro COACH_TAKEN) voltar. */
  let coachPending: string | null = null;
  $: if (self?.coachId || errorMessage) coachPending = null;

  const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Spins only when a new offer arrives for this player; the offer itself is already decided by the server. */
  function observeOffer(offerId: string | null) {
    const previous = lastOfferId;
    lastOfferId = offerId;
    if (previous === undefined || offerId === previous) return;
    freshOffer = false;
    rouletteSpinning = Boolean(offerId) && !reducedMotion();
    if (offerId && !rouletteSpinning) freshOffer = true;
  }

  /** Flies the card the user clicked once the server confirms the pick. */
  function observePicks(ids: string[] | null) {
    const previous = lastPickIds;
    lastPickIds = ids ?? undefined;
    if (!ids) { celebrateLineup = false; recentPickId = null; pendingPickSource = null; return; }
    if (!previous || ids.length !== previous.length + 1) { if (ids.length < 5) celebrateLineup = false; return; }
    const slot = ids.length - 1;
    const playerId = ids[slot];
    recentPickId = playerId;
    const source = pendingPickSource && Date.now() - pendingPickSource.at < 10_000 ? pendingPickSource.rect : null;
    pendingPickSource = null;
    // Movimento reduzido só pula o voo da carta: o som continua confirmando o pick.
    if (source && !reducedMotion()) flight = { id: ++flightId, name: playerById.get(playerId)?.nickname ?? '?', source, slot };
    if (slot === 4) { celebrateLineup = true; playGameSound('lineup'); }
    else playGameSound('pick');
  }

  function capturePickSource(player: Player) {
    unlockOfflineAudio();
    const card = document.querySelector(`[data-offline-player="${CSS.escape(player.id)}"]`);
    pendingPickSource = card ? { rect: card.getBoundingClientRect(), at: Date.now() } : null;
  }

  /** Snake: quando o turno passa a ser do jogador, um cue curto chama a atenção (uma vez por troca de turno). */
  function observeSnakeTurn(turnParticipantId: string | null, selfParticipantId: string | null) {
    const previous = lastSnakeTurnId;
    lastSnakeTurnId = turnParticipantId;
    if (turnParticipantId === previous) return;
    if (turnParticipantId && selfParticipantId && turnParticipantId === selfParticipantId) playGameSound('attention');
  }

  /** Fila Draft sem dois humanos no prazo: o servidor abandona a sala; o cliente avisa, sai e volta à fila draft. */
  function handleQueueAbandoned(code: string) {
    abandonedRoomCode = code;
    showToast(t('queueAbandoned'), 'info');
    // Fora do ciclo reativo: sair da sala zera o snapshot que acabou de disparar este bloco.
    queueMicrotask(() => {
      leaveRoom();
      void joinQueue(true, 'draft');
    });
  }

  /** Snake: a escolha só vale na vez do jogador; fora dela a ficha abre apenas para leitura. */
  function chooseSnakePlayer(player: Player, role: LineupSlotRole, secondaryRole?: LineupSlotRole) {
    if (!snakeMyTurn || snake?.taken[player.id]) { detailsPlayer = null; return; }
    capturePickSource(player);
    send({ type: 'snake-pick', playerId: player.id, role, ...(secondaryRole ? { secondaryRole } : {}) });
    detailsPlayer = null;
  }


  function setStrategicPreferences(value: StrategicAutomationPreferences) {
    strategicPreferences = value;
    saveStrategicPreferences(value);
  }

  /** Answers the decision waiting on this player whenever its toggle is on, instead of waiting for the deadline. */
  function answerAutomatedDecision(decision: PublicPendingDecision | null, preferences: StrategicAutomationPreferences) {
    if (!decision || !liveSeries || !mySeriesId || !answersDecision(decision, preferences)) return;
    const key = decisionKey(liveSeries.series.id, decision);
    if (!shouldAnswerAgain(autoAnsweredDecision, key, Date.now())) return;
    autoAnsweredDecision = { key, at: Date.now() };
    const style = self?.style ?? 'balanced';
    if (decision.kind === 'veto') {
      const mapId = autoVetoMap(decision.available, myFamiliarity, decision.action);
      if (mapId) send({ type: 'veto-action', seriesId: liveSeries.series.id, action: decision.action, mapId, step: decision.step });
    } else if (decision.kind === 'side') {
      send({ type: 'pick-side', seriesId: mySeriesId, side: autoSidePick(style, decision.mapId) });
    } else {
      send({ type: 'eco-call', seriesId: mySeriesId, call: autoEcoCall(style, decision.money) });
    }
  }

  function callAutomaticPause(rounds: RoundDetail[] | null, preferences: StrategicAutomationPreferences) {
    if (!preferences.autoPause || !rounds?.length || !liveSeries || !mySeriesId || !mySide) return;
    if (liveSeries.phase !== 'live' || liveSeries.finished || myDecision) return;
    if (!shouldCallTimeout(rounds, mySide, myTimeouts)) return;
    const half = `${liveSeries.series.id}:${liveSeries.activeMap}:${myTimeouts}`;
    if (!shouldAnswerAgain(autoPausedHalf, half, Date.now())) return;
    autoPausedHalf = { key: half, at: Date.now() };
    send({ type: 'call-timeout', seriesId: mySeriesId });
  }

  onMount(() => {
    const unsubscribeQueue = queueView.subscribe((queue) => {
      // Só destaca subida real durante a busca; a primeira leitura da fila não pisca.
      if (queueState === 'waiting' && queue.state === 'waiting' && queue.waiting > queueWaiting) flashQueueWaiting();
      queueState = queue.state;
      queueWaiting = queue.waiting;
      queueSince = queue.since ?? queueSince;
      queueElapsed = queue.elapsed;
      queueClosesIn = queue.closesInMs === null ? null : Math.ceil(queue.closesInMs / 1_000);
      queuePair = queue.pair;
      queueKind = queue.kind;
      queueWanted = queue.wanted;
      queueFailures = queue.failures;
      if (queue.error) errorMessage = queue.error;
      if (queue.left) queueNotice = queue.left === 'hidden' ? t('queueLeftHidden') : t('queueLeftStale');
    });
    const unsubscribeRoom = roomView.subscribe(applyPersistentRoom);
    const cachedIdentity = loadOnlineIdentity();
    if (cachedIdentity) {
      playerName = cachedIdentity.playerName;
      organizationName = cachedIdentity.organizationName;
    }
    const cachedConfig = loadOnlineConfig();
    if (cachedConfig) config = cachedConfig;
    strategicPreferences = loadStrategicPreferences();
    // Atalho `/online?promo=CODIGO` (stories): manda para a vitrine do link, que guarda o código e trata o resgate.
    const promoParam = new URL(window.location.href).searchParams.get('promo');
    if (promoParam && /^[A-Za-z0-9_-]{3,32}$/.test(promoParam)) { void goto(`/online/promo/${promoParam.toUpperCase()}`, { replaceState: true }); return; }
    roomCode = roomCode || new URL(window.location.href).searchParams.get('room')?.toUpperCase() || '';
    clockTimer = window.setInterval(updateCountdown, 250);
    void loadAccount(getOnlineServerUrl()).then(async (user) => {
      if (!user) return;
      // The profile names the player and the organization once; the room form just starts from them.
      if (!playerName && user.displayName) playerName = user.displayName;
      if (!organizationName && user.teamName) organizationName = user.teamName;
      try { hasSavedLineup = Boolean((await fetchCollection(getOnlineServerUrl())).lineup); useCollectionTeam = hasSavedLineup; } catch { hasSavedLineup = false; }
    }).catch(() => {});
    if (roomCode && hasOnlineResumeToken(roomCode)) connect();
    loadOfflineSound();
    void loadLive();
    liveTimer = window.setInterval(() => void loadLive(), 8_000);
    const unlock = () => { if (snapshot) unlockOfflineAudio(); };
    const visibility = () => {
      if (document.hidden) { stopOfflineSounds(); return; }
      // A background tab throttles the reward poll's timers to ~1 a minute: catch up the moment the player returns.
      if (snapshot?.phase === 'completed' && collectionOutcome?.pending) {
        collectionOutcomeFor = '';
        void loadCollectionOutcome(`${roomCode}:${snapshot.season?.run ?? 0}`);
      }
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      unsubscribeQueue();
      unsubscribeRoom();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', visibility);
      disposeOfflineAudio();
    };
  });

  onDestroy(() => {
    if (browser && liveTimer !== null) window.clearInterval(liveTimer);
    if (browser && queueWaitingTimer !== null) window.clearTimeout(queueWaitingTimer);
    stopTitleAlert();
    if (browser && clockTimer !== null) window.clearInterval(clockTimer);
  });

  function describeError(code: OnlineClientErrorCode, fallback: string): string {
    switch (code) {
      case 'RESUME_EXPIRED': return t('sessionExpired');
      case 'CONNECTION_FAILED': return t('connectionFailed');
      case 'CONNECTION_LOST': return t('connectionLost');
      case 'RECONNECT_GAVE_UP': return t('connectionGaveUp');
      case 'ROOM_NOT_FOUND': return t('roomNotFound');
      case 'ROOM_STARTED': return t('roomStarted');
      case 'ROOM_FULL': return t('roomFull');
      case 'NAME_TAKEN': return t('nameTaken');
      case 'NOT_READY': return t('notReady');
      case 'PROTOCOL_MISMATCH':
      case 'DATA_MISMATCH': return t('versionMismatch');
      case 'RATE_LIMITED': return t('rateLimited');
      case 'CREATE_FAILED': return t('createFailed');
      case 'NOT_YOUR_TURN': return t('notYourTurn');
      case 'DECISION_NOT_PENDING': return t('decisionNotPending');
      case 'INVALID_MAP': return t('invalidMap');
      case 'TIMEOUT_UNAVAILABLE': return t('timeoutUnavailable');
      case 'SERIES_MISMATCH': return t('seriesMismatch');
      case 'REMATCH_CLOSED': return t('rematchClosed');
      case 'COACH_TAKEN': return t('coachTaken');
      default: return fallback;
    }
  }

  function updateCountdown() {
    serverNow = Date.now() + serverOffset;
    const decisionDeadline = myPendingDecision?.deadlineAt ?? null;
    decisionCountdown = decisionDeadline === null ? '' : `${Math.max(0, Math.ceil((decisionDeadline - (Date.now() + serverOffset)) / 1_000))}s`;
    const rematchDeadline = snapshot?.season?.rematch?.deadlineAt ?? null;
    rematchSeconds = rematchDeadline === null ? 0 : Math.max(0, Math.ceil((rematchDeadline - (Date.now() + serverOffset)) / 1_000));
    // The gear retries a refused answer on this clock: the server no longer repeats the decision in every message.
    answerAutomatedDecision(myDecision, strategicPreferences);
    if (!snapshot?.deadlineAt || (snapshot.config.mode === 'pro' && snapshot.self?.proPickedPlayerIds.length === 5 && snapshot.deadlineStage !== 'confirmation')) {
      countdown = '';
      return;
    }
    const remaining = Math.max(0, snapshot.deadlineAt - (Date.now() + serverOffset));
    const seconds = Math.ceil(remaining / 1_000);
    countdown = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  }

  function showToast(message: string, kind: 'success' | 'info' | 'warning' | 'error' = 'success') {
    notifyToast({ message, kind });
  }

  function boostNoStockMessage(language: Language) {
    if (language === 'pt-BR') return 'Você está sem Boost de Farm no estoque. Compre um item na Loja.';
    if (language === 'es') return 'No tienes Boost de Farm. Compra un artículo en la tienda.';
    return 'You are out of Farm Boost items. Buy one in the Store.';
  }

  function validIdentity() {
    return Boolean($accountUser) || (resolvedPlayerName.length >= 2 && resolvedOrganizationName.length >= 2);
  }

  const laneArt = (map: string) => { const src = mapImageSrc(map); return src ? `background-image: linear-gradient(90deg, rgb(8 10 12 / .9), rgb(8 10 12 / .45)), url(${src})` : ''; };
  $: gate = entryCopy($language);

  // Competitive queue: poll the server until it matches this account into a room, then connect with the ticket.
  // The 2 s poll is also the heartbeat: a client that stops polling for 20 s is dropped by the server.
  let queueState: 'idle' | 'waiting' | 'matched' = 'idle';
  /** Social-proof line of the queue card: everyone around, split the way the chip reads it ("12 online · 2 em fila · 4 em jogo"). */
  $: presenceText = $presenceView
    ? ([[t('onlinePlayers'), $presenceView.online], [t('presenceQueue'), $presenceView.lobby], [t('presenceGame'), $presenceView.playing + $presenceView.final]] as Array<[string, number]>
      ).map(([label, value]) => label.replace('{n}', value.toLocaleString($language))).join(' · ')
    : '';
  let queueWaiting = 0;
  let queueSince = 0;
  let queueElapsed = 0;
  let queueClosesIn: number | null = null;
  let queuePair = false;
  /** Fila em que o jogador está: competitiva (time salvo) ou Fila Draft. */
  let queueKind: QueueKind = 'collection';
  let queueNotice = '';
  /** The player is searching (joined and did not cancel); drives the silent rejoin after a server restart. */
  let queueWanted = false;
  let soloBusy = false;
  let queueFailures = 0;
  let titleTimer: number | null = null;
  let titleBeforeAlert = '';
  /** Contador da fila que acabou de subir: acende o destaque breve do número. */
  let queueWaitingRose = false;
  let queueWaitingTimer: number | null = null;
  /** Sala vinda da fila ainda sem snapshot: o primeiro snapshot jogável toca o cue de início. */
  let roomStartPending = false;
  /** Sala:run cujo resultado já tocou nesta sessão (um reload não repete o hino). */
  let resultCueKey = '';

  /** Um jogador a mais na fila: o número rola e fica aceso por um instante. */
  function flashQueueWaiting() {
    queueWaitingRose = true;
    if (queueWaitingTimer !== null) window.clearTimeout(queueWaitingTimer);
    queueWaitingTimer = window.setTimeout(() => { queueWaitingRose = false; queueWaitingTimer = null; }, 700);
  }

  function stopTitleAlert() {
    if (titleTimer === null) return;
    window.clearInterval(titleTimer);
    titleTimer = null;
    document.title = titleBeforeAlert;
  }

  /**
   * Partida encontrada: o cue sai pelo motor de som do jogo (respeita a preferência do jogador e só toca com a aba
   * visível); em segundo plano o título da aba pisca até o jogador voltar.
   */
  function alertMatchFound() {
    roomStartPending = true;
    playGameSound('matchFound');
    if (!document.hidden) return;
    let on = false;
    stopTitleAlert();
    titleBeforeAlert = document.title;
    titleTimer = window.setInterval(() => { on = !on; document.title = on ? t('matchFoundTitle') : titleBeforeAlert; }, 900);
  }

  async function joinQueue(silent = false, kind: QueueKind = 'collection') {
    errorMessage = '';
    if (!silent) {
      queueNotice = '';
      // O clique de entrar na fila também destrava o motor de som, para o cue de partida encontrada poder tocar.
      unlockOfflineAudio();
    }
    try {
      playerName = resolvedPlayerName || 'Player';
      organizationName = resolvedOrganizationName || `${playerName} Esports`;
      await onlineSession.joinQueue({ playerName, organizationName }, kind);
      if (silent) queueNotice = '';
    } catch (error) {
      queueWanted = false;
      errorMessage = error instanceof Error && error.message.includes('NO_LINEUP') ? t('queueNeedsTeam') : (error instanceof Error ? error.message : t('connectionFailed'));
    }
  }

  /** Solo contra bots com o time salvo: o servidor cria a sala e devolve o ticket, como um match da fila. */
  /** Boost de farm: store consumable — with the switch ON, each solo major consumes 1 item and resolves 10 instantly. */
  const BOOST_SWITCH_KEY = 'cs13a0:boost-switch';
  let boost: BoostState | null = null;
  let boostTried = false;
  let boostBusy = false;
  let boostOn = false;
  let boostResult = '';
  let boostError = '';
  /** The result modal: the boost's whole point is the coins, so they land front and center. */
  let boostModal: { runs: number; coins: number; spent: number; net: number; titles: number; best: string; placements: string[]; stock: number } | null = null;
  $: boost = $boostStore;
  $: if ($accountUser && hasSavedLineup && !boostTried) {
    boostTried = true;
    try { boostOn = localStorage.getItem(BOOST_SWITCH_KEY) === '1'; } catch { /* storage optional */ }
    void refreshBoost(getOnlineServerUrl());
  }
  async function runBoostedSolo(field: 'random' | 'champions') {
    if (boostBusy) return;
    if (!await confirmDialog({ title: t('boostTitle'), body: t('boostConsume').replace('{n}', String(boost?.runsPerItem ?? 10)), confirmLabel: t('buy'), cancelLabel: t('cancel') })) return;
    boostBusy = true; boostError = ''; boostResult = t('boostResolving').replace('{n}', String(boost?.runsPerItem ?? 10));
    try {
      const outcome = await activateBoost(getOnlineServerUrl(), field);
      // O servidor antigo ainda pode responder sem placements (restart pendente): o modal degrada com graça.
      const spent = outcome.price ?? boost?.price ?? BOOST_ITEM_PRICE;
      const net = outcome.coins - spent;
      boostModal = { runs: outcome.runs, coins: outcome.coins, spent, net, titles: outcome.titles, best: outcome.best, placements: outcome.placements ?? [], stock: outcome.stock };
      notifyToast({ message: boostSummaryMessage($language, spent, outcome.coins, net), kind: net >= 0 ? 'success' : 'warning', duration: 6_000 });
      boostResult = '';
    } catch (caught) {
      boostResult = '';
      boostError = caught instanceof AccountError && caught.code === 'BOOST_DAILY_CAP' ? t('boostCapHit').replace('{n}', String(boost?.dailyCap ?? 50)) : caught instanceof AccountError && caught.code === 'NO_BOOST_STOCK' ? boostNoStockMessage($language) : t('connectionFailed');
      showToast(boostError, caught instanceof AccountError && (caught.code === 'BOOST_DAILY_CAP' || caught.code === 'NO_BOOST_STOCK') ? 'warning' : 'error');
    } finally { boostBusy = false; }
  }

  async function playSolo(field: 'random' | 'champions') {
    if (soloBusy || boostBusy) return;
    // Boost ON with stock: the solo buttons resolve a whole item (10 majors) on the spot instead of opening a room.
    if (boostOn && (boost?.stock ?? 0) > 0) { await runBoostedSolo(field); return; }
    errorMessage = '';
    soloBusy = true;
    try {
      const result = await startSolo(getOnlineServerUrl(), field);
      playerName = resolvedPlayerName || 'Player';
      organizationName = resolvedOrganizationName || `${playerName} Esports`;
      roomCode = result.roomCode;
      pendingLineupTicket = result.lineupTicket;
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      replaceState(url, {});
      connect();
    } catch (error) {
      errorMessage = error instanceof Error && error.message.includes('NO_LINEUP') ? t('queueNeedsTeam') : (error instanceof Error ? error.message : t('connectionFailed'));
    } finally {
      soloBusy = false;
    }
  }

  async function leaveQueue(reason?: 'hidden') {
    queueNotice = reason === 'hidden' ? t('queueLeftHidden') : '';
    try { await onlineSession.cancelQueue(reason); } catch { /* best effort: the server drops silent clients anyway */ }
  }

  /** Registers the saved collection lineup for the room and keeps the ticket for the join that follows. */
  async function requestLineupTicket(code: string): Promise<boolean> {
    pendingLineupTicket = undefined;
    if (!useCollectionTeam || !$accountUser) return true;
    try {
      const result = await authFetch<{ lineupTicket: string }>(getOnlineServerUrl(), `/rooms/${code}/lineup`, { body: {} });
      pendingLineupTicket = result.lineupTicket;
      return true;
    } catch (error) {
      errorMessage = error instanceof Error && error.message.includes('NO_LINEUP') ? t('noSavedLineup') : (error instanceof Error ? error.message : t('connectionFailed'));
      return false;
    }
  }

  async function hostRoom() {
    if (!validIdentity()) return;
    creating = true;
    errorMessage = '';
    saveOnlineIdentity({ playerName: resolvedPlayerName, organizationName: resolvedOrganizationName });
    saveOnlineConfig(config);
    try {
      roomCode = await createOnlineRoom(getOnlineServerUrl(), config);
      const url = new URL(window.location.href);
      url.searchParams.set('room', roomCode);
      replaceState(url, {});
      if (!(await requestLineupTicket(roomCode))) return;
      connect();
    } catch (error) {
      errorMessage = error instanceof OnlineRoomCreationError ? describeError(error.code, error.message) : t('createFailed');
    } finally {
      creating = false;
    }
  }

  async function joinRoom() {
    roomCode = roomCode.trim().toUpperCase();
    if (!validIdentity() || creating) return;
    if (!isValidRoomCode(roomCode)) {
      errorMessage = t('invalidCode');
      return;
    }
    errorMessage = '';
    creating = true;
    saveOnlineIdentity({ playerName: resolvedPlayerName, organizationName: resolvedOrganizationName });
    try {
      if (!(await checkOnlineRoom(getOnlineServerUrl(), roomCode))) {
        errorMessage = t('roomNotFound');
        return;
      }
    } catch {
      errorMessage = t('connectionFailed');
      return;
    } finally {
      creating = false;
    }
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    replaceState(url, {});
    if (!(await requestLineupTicket(roomCode))) return;
    connect();
  }

  function connect() {
    const ticket = pendingLineupTicket;
    pendingLineupTicket = undefined;
    onlineSession.connectRoom(roomCode, { playerName: resolvedPlayerName, organizationName: resolvedOrganizationName, ...(ticket ? { lineupTicket: ticket } : {}) });
  }

  function applyPersistentRoom(room: OnlineRoomView) {
    const previousCode = roomCode;
    if (room.code) {
      roomCode = room.code;
      if (!previousCode && room.code) alertMatchFound();
      if (window.location.pathname === '/online' && new URL(window.location.href).searchParams.get('room') !== room.code) {
        const url = new URL(window.location.href);
        url.searchParams.set('room', room.code);
        replaceState(url, {});
      }
    }
    if (room.connection === 'expired') {
      resetTransientRoomState();
      snapshot = null;
      connection = 'disconnected';
      if (!errorMessage) errorMessage = t('sessionExpired');
      return;
    }
    connection = room.connection;
    if (room.snapshot && room.snapshot.version !== appliedSnapshotVersion) {
      appliedSnapshotVersion = room.snapshot.version;
      applyPersistentSnapshot(room.snapshot);
    }
    for (const next of room.liveHistory) {
      if (next.version <= appliedLiveVersion) continue;
      appliedLiveVersion = next.version;
      applyPersistentLive(next);
    }
    const errorKey = room.error ? `${room.error.code}:${room.error.message}` : '';
    if (room.error && errorKey !== appliedRoomError) {
      appliedRoomError = errorKey;
      errorMessage = describeError(room.error.code, room.error.message);
      if (snapshot) config = snapshot.config;
    }
  }

  function applyPersistentSnapshot(next: RoomSnapshot) {
    const previous = snapshot;
    const newRun = isNewOnlineRun(previous, next);
    snapshot = next;
    appliedLiveVersion = next.version;
    live = null;
    resyncRequested = false;
    serverOffset = next.serverTime - Date.now();
    config = next.config;
    if (newRun) startNewRun(next);
    playPhaseCues(previous, next, newRun);
    mergeLiveDetails(next.tournament?.liveCursor?.primarySeries ?? null);
    errorMessage = '';
    if (next.self) {
      const serverAssignments = Object.fromEntries(Object.entries(next.self.proRoleAssignments).filter((entry): entry is [string, LineupSlotRole] => Boolean(entry[1])));
      const nextProKey = next.self.proPickedPlayerIds.join('|');
      if (Object.keys(serverAssignments).length || nextProKey !== proLineupKey) {
        proAssignments = serverAssignments;
        proStyle = next.self.style ?? proStyle;
      }
      proLineupKey = nextProKey;
      const nextLineupKey = next.self.lineup.map((pick) => pick.playerId).join('|');
      if (next.self.mapPreferences.length === 3) provisionalMapPreferences = [...next.self.mapPreferences];
      else if (next.self.lineup.length === 5 && nextLineupKey !== mapLineupKey) {
        const lineupPlayers = next.self.lineup.map((pick) => playerById.get(pick.playerId)).filter((player): player is Player => Boolean(player));
        provisionalMapPreferences = getDefaultMapSelection(lineupPlayers, next.snake ? collectionTeams : teams);
      }
      mapLineupKey = nextLineupKey;
    }
    updateCountdown();
  }

  /**
   * Cues de transição de fase: `roomStart` quando a sala sai do lobby (ou quando a sala vinda da fila chega já
   * jogável) e `champion`/`eliminated` uma única vez por sala:run ao fechar em `completed`, nunca num reload.
   */
  function playPhaseCues(previous: RoomSnapshot | null, next: RoomSnapshot, newRun: boolean) {
    const playable = next.phase !== 'lobby' && next.phase !== 'completed';
    if (playable && (previous?.phase === 'lobby' || newRun || (roomStartPending && !previous))) playGameSound('roomStart');
    if (next.phase !== 'lobby') roomStartPending = false;
    if (next.phase !== 'completed' || newRun || !previous || previous.phase === 'completed') return;
    const key = `${next.roomCode}:${next.season?.run ?? 0}`;
    if (resultCueKey === key) return;
    resultCueKey = key;
    const selfTeamId = next.participants.find((participant) => participant.id === next.self?.participantId)?.id ?? null;
    playGameSound(selfTeamId && next.tournament?.championId === selfTeamId ? 'champion' : 'eliminated');
  }

  function applyPersistentLive(next: LiveUpdate) {
    if (!snapshot) {
      if (!resyncRequested) {
        resyncRequested = true;
        onlineSession.resync();
      }
      return;
    }
    live = next;
    serverOffset = next.serverTime - Date.now();
    mergeLiveDetails(next.cursor.primarySeries);
    updateCountdown();
  }

  /**
   * Keeps every round of every map of the live series: the server only sends the rounds this connection has not
   * received yet, on whichever map they belong to (a lagging client gets the tail of the previous map along with the new one).
   */
  function mergeLiveDetails(primary: PublicLiveSeries | null) {
    if (!primary) return;
    const maps = liveDetails.seriesId === primary.series.id ? liveDetails.maps.map((rounds) => [...rounds]) : [];
    primary.series.maps.forEach((map, index) => {
      if (!map.details?.length) return;
      const rounds = maps[index] ?? (maps[index] = []);
      for (const detail of map.details) rounds[detail.number - 1] = detail;
    });
    liveDetails = { seriesId: primary.series.id, maps };
  }

  function withAccumulatedDetails(series: SeriesResult, feed: { seriesId: string; maps: RoundDetail[][] }): SeriesResult {
    if (feed.seriesId !== series.id) return series;
    return { ...series, maps: series.maps.map((map, index) => feed.maps[index]?.length ? { ...map, details: feed.maps[index].filter(Boolean) } : map) };
  }

  /** A rematch brought the room back to the draft: nothing from the previous run may linger on screen. */
  function startNewRun(next: RoomSnapshot) {
    resetTransientRoomState();
    showToast(next.season ? `${t('newRun')} · ${t('season')} ${next.season.number}` : t('newRun'));
  }

  /** Clears view-only state; room identity and host preferences remain cached for the next connection. */
  /** Leaves the finished room and lands on the online entry screen, ready to queue or open another room. */
  function exitRoom() {
    onlineSession.leaveRoom();
    resetTransientRoomState();
    snapshot = null;
    roomCode = '';
    collectionOutcome = null;
    collectionOutcomeFor = '';
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    replaceState(url, {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Sair de verdade: manda o `leave` ao servidor antes de fechar o socket, para a sala se resolver na hora. */
  function leaveRoom() {
    send({ type: 'leave' });
    exitRoom();
  }

  /** Botão de sair do header: com run em andamento, o primeiro clique arma e o segundo confirma. */
  let leaveArmed = false;
  let leaveArmTimer: ReturnType<typeof setTimeout> | undefined;
  function requestLeave() {
    const inFlight = Boolean(snapshot && snapshot.phase !== 'lobby' && snapshot.phase !== 'completed');
    if (!inFlight || leaveArmed) { leaveRoom(); return; }
    leaveArmed = true;
    clearTimeout(leaveArmTimer);
    leaveArmTimer = setTimeout(() => { leaveArmed = false; }, 3000);
  }

  function resetTransientRoomState() {
    appliedSnapshotVersion = -1;
    appliedLiveVersion = -1;
    appliedRoomError = '';
    proAssignments = {};
    proStyle = 'balanced';
    provisionalMapPreferences = [];
    mapLineupKey = '';
    proLineupKey = '';
    liveDetails = { seriesId: '', maps: [] };
    live = null;
    expandedTimelineMatch = null;
    detailsPlayer = null;
    selectedOrganizationId = null;
    activeTab = 'current';
    countdown = '';
    decisionCountdown = '';
    rematchSeconds = 0;
    downloadingImage = false;
    rouletteSpinning = false;
    freshOffer = false;
    lastOfferId = undefined;
    lastPickIds = undefined;
    pendingPickSource = null;
    recentPickId = null;
    celebrateLineup = false;
    flight = null;
    lastSnakeTurnId = undefined;
  }

  function voteRematch(accept: boolean) {
    send({ type: 'rematch-vote', accept });
  }

  /** Switches the live viewer to another series of the round (null returns to the user's own). */
  function watchSeries(seriesId: string | null) {
    if (seriesId !== (liveSeries?.series.id ?? null)) liveDetails = { seriesId: '', maps: [] };
    send({ type: 'watch-match', seriesId });
    activeTab = 'current';
  }

  function send(command: ClientCommandInput) {
    errorMessage = '';
    onlineSession.send(command);
  }

  function saveConfig(patch: Partial<RoomConfig>) {
    const next = { ...config, ...patch };
    if (next.entryStage === 'playoffs' && next.capacity > 8) next.capacity = 8;
    config = next;
    saveOnlineConfig(next);
    send({ type: 'configure', config: next });
  }

  function choosePlayer(player: Player, role?: LineupSlotRole, secondaryRole?: LineupSlotRole) {
    capturePickSource(player);
    if (isSecretPlayerId(player.id) && role) send({ type: 'pick-secret', alias: player.nickname ?? '', role, ...(secondaryRole ? { secondaryRole } : {}) });
    else send({ type: 'pick-player', playerId: player.id, ...(role ? { role } : {}), ...(secondaryRole ? { secondaryRole } : {}) });
    detailsPlayer = null;
  }

  function cardValidation(player: Player) {
    return validatePlayerPick(player, self?.lineup ?? [], undefined, (id) => playerById.get(id), { unlimitedRoles: freeRoles });
  }

  function reasonText(reason?: string) {
    return getPickReasonText($language, reason);
  }

  function setStyle(style: OrgStyle) {
    send({ type: 'set-style', style });
  }

  function confirmPro() {
    if (!self || !proAssignmentStatus.complete) return;
    send({ type: 'configure-pro', style: proStyle, assignments: proAssignments });
  }

  function assignProRole(playerId: string, value: string) {
    const next = { ...proAssignments };
    if (value) next[playerId] = value as LineupSlotRole;
    else delete next[playerId];
    proAssignments = next;
  }

  function toggleOnlineMap(mapId: MapId) {
    if (provisionalMapPreferences.includes(mapId)) provisionalMapPreferences = provisionalMapPreferences.filter((item) => item !== mapId);
    else if (onlineMapContributors[mapId].length > 0 && provisionalMapPreferences.length < 3) provisionalMapPreferences = [...provisionalMapPreferences, mapId];
  }

  function confirmOnlineMaps() {
    if (!isValidLineupMapSelection(provisionalMapPreferences, ownPlayers, mapTeams)) return;
    send({ type: 'submit-map-preferences', mapPreferences: provisionalMapPreferences as [MapId, MapId, MapId] });
  }

  async function copyRoomLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/online?room=${roomCode}`);
    showToast(t('shareRoom'));
  }

  function ownTeams(series: SeriesResult) {
    const mine = series.teamA.id === me?.id ? series.teamA : series.teamB;
    const enemy = series.teamA.id === me?.id ? series.teamB : series.teamA;
    const scoreMine = series.teamA.id === me?.id ? series.scoreA : series.scoreB;
    const scoreEnemy = series.teamA.id === me?.id ? series.scoreB : series.scoreA;
    return { mine, enemy, scoreMine, scoreEnemy };
  }

  function phaseLabel(phase: SeriesResult['phase'] | 'swiss') {
    if (phase === 'swiss' || phase === 'stage3') return 'STAGE 3';
    if (phase === 'quarterfinal') return $language === 'en' ? 'QUARTERFINALS' : $language === 'es' ? 'CUARTOS DE FINAL' : 'QUARTAS DE FINAL';
    if (phase === 'semifinal') return $language === 'en' ? 'SEMIFINALS' : $language === 'es' ? 'SEMIFINALES' : 'SEMIFINAIS';
    return $language === 'en' ? 'GRAND FINAL' : $language === 'es' ? 'GRAN FINAL' : 'GRANDE FINAL';
  }

  function configureSimulation(patch: Pick<Partial<RoomConfig>, 'simulationMode' | 'simulationSpeed'>) {
    send({ type: 'configure-simulation', ...patch });
  }

  const stubTeam = (team: { id: string; name: string }): CombatTeam => ({ id: team.id, name: team.name, power: 0, mental: 0, clutch: 0, experience: 0 });

  /** Completed rounds in the shape the shared Major overview expects; recomputed only when a snapshot arrives. */
  function buildHistoryView(tournament: NonNullable<RoomSnapshot['tournament']>): MajorTournament {
    return {
      rounds: tournament.rounds.map((round) => ({ number: round.number, phase: round.phase, series: round.series })),
      standings: tournament.standings,
      championId: tournament.championId
    };
  }

  /** Adds the round in progress (running scores from the overview) on top of the completed rounds. */
  function overlayLiveRound(history: MajorTournament, cursor: PublicLiveCursor | null, myId: string | null): MajorTournament {
    if (!cursor || !cursor.overviewSeries.length || history.rounds.some((round) => round.number === cursor.tournamentRound)) return history;
    const liveRound: MajorTournament['rounds'][number] = {
      number: cursor.tournamentRound,
      phase: cursor.phase,
      series: cursor.overviewSeries.map((series): SeriesResult => ({
        id: series.id,
        phase: series.phase,
        bestOf: series.bestOf,
        teamA: stubTeam(series.teamA),
        teamB: stubTeam(series.teamB),
        scoreA: series.scoreA,
        scoreB: series.scoreB,
        winnerId: series.status === 'completed' ? (series.scoreA > series.scoreB ? series.teamA.id : series.teamB.id) : '',
        maps: [],
        userMatch: series.teamA.id === myId || series.teamB.id === myId
      }))
    };
    return { ...history, rounds: [...history.rounds, liveRound] };
  }

  function organizationPlayers(organization: PublicOrganization) {
    if (!organization.human && organization.sourceTeamId) {
      return getTeamPlayers(teamById.get(organization.sourceTeamId) ?? null);
    }
    const roster = organization.lineup.map((pick) => playerById.get(pick.playerId)).filter((player): player is Player => Boolean(player));
    if (snapshot?.config.mode !== 'pro') return roster;
    const assignments = Object.fromEntries(organization.lineup.map((pick) => [pick.playerId, pick.selectedSlotRole]));
    return buildProRoleEvaluations(roster, assignments, organization.style ?? 'balanced').map((evaluation) => evaluation.adjustedPlayer);
  }

  /** Os dois times da Transmissão. As atualizações ao vivo chegam a cada round: só remonta quando muda a série ou a sala. */
  let castMemo: { seriesId: string; organizations: RoomSnapshot['organizations'] | undefined; myId: string | null; cast: SeriesCast } | null = null;
  function castOf(series: SeriesResult, organizations: RoomSnapshot['organizations'] | undefined, myId: string | null): SeriesCast {
    if (castMemo?.seriesId === series.id && castMemo.organizations === organizations && castMemo.myId === myId) return castMemo.cast;
    const roster = (id: string) => {
      const organization = organizations?.find((candidate) => candidate.id === id);
      return organization ? organizationPlayers(organization) : [];
    };
    const cast = buildSeriesCast({
      series,
      userTeamId: myId,
      names: { a: series.teamA.name, b: series.teamB.name },
      rosters: { a: roster(series.teamA.id), b: roster(series.teamB.id) }
    });
    castMemo = { seriesId: series.id, organizations, myId, cast };
    return cast;
  }

  /** Power (e coach do banco) de cada organização da run, para a tabela do suíço mostrar todos os times. */
  $: organizationPowerByOrg = snapshot?.organizations
    ? new Map(snapshot.organizations.map((organization) => [organization.id, {
        power: formatCourtRating(organization.power),
        coach: organization.coachId ? collectionCoachById.get(organization.coachId)?.name ?? null : null
      }]))
    : null;

  function buildOrganizationView(organizationId: string): OrganizationRosterView | null {
    const organization = snapshot?.organizations?.find((candidate) => candidate.id === organizationId);
    if (!organization) return null;
    const roster = organizationPlayers(organization);
    const strengths = getLineupStrengths(roster);
    const historicalTeam = organization.sourceTeamId ? teamById.get(organization.sourceTeamId) ?? null : null;
    const style = organization.style ?? (historicalTeam ? teamStyle(historicalTeam, roster) as OrgStyle : 'balanced');
    return {
      id: organization.id,
      name: organization.name,
      avatar: organization.name.slice(0, 2).toUpperCase(),
      sourceTeamId: organization.sourceTeamId ?? null,
      eyebrow: organization.human
        ? `${style.toUpperCase()} · POWER ${formatCourtRating(organization.power)}`
        : `${historicalTeam?.game ?? 'CS'} · ${historicalTeam?.year ?? '—'} · ${teamPlacementLabel(historicalTeam)}`,
      subtitle: `${style} · OVR ${averageOverall(roster, organization.power)}`,
      tags: organization.human
        ? strengths.slice(0, 3).map((stat) => `${stat.key.toUpperCase()} ${stat.value}`)
        : teamTags(historicalTeam),
      roster,
      stats: strengths,
      // Quem está no banco: o coach conta na quadra (tática, disciplina e preferência de lado), então ele aparece.
      coach: (() => {
        // Time de jogador: o coach da coleção. Bot: o coach real daquele time-ano, quando o dataset o tem.
        const coach = organization.coachId
          ? collectionCoachById.get(organization.coachId)
          : (!organization.human && organization.sourceTeamId ? collectionCoaches.find((candidate) => candidate.teamId === organization.sourceTeamId) : undefined);
        if (!coach) return null;
        return {
          id: coach.id,
          baseId: coach.baseId,
          name: coach.name,
          team: teamById.get(coach.teamId)?.name ?? null,
          year: coach.year ?? null,
          tactics: coach.tactics,
          discipline: coach.discipline,
          sidePreference: -(coach.aggression - 70) / 1000
        };
      })()
    };
  }

  function openOrganization(organizationId: string) {
    if (snapshot?.organizations?.some((organization) => organization.id === organizationId)) selectedOrganizationId = organizationId;
  }

  async function downloadRunImage() {
    if (downloadingImage || !me) return;
    downloadingImage = true;
    try {
      await saveRunImage('share-card', `${roomCode}-${me.organizationName}`, 'cs13a0-multiplayer');
      showToast(gameT('imageDownloaded'));
    } catch {
      showToast(gameT('imageDownloadFailed'), 'error');
    } finally {
      downloadingImage = false;
    }
  }
</script>

<SeoHead metadata={SEO_BY_ROUTE['/online']} />

<PageLayout wide full onlineNavigation={!matchLive} hideOnlineNav={Boolean(snake && !snake.complete)} language={$language} theme={$theme} onLanguage={(value) => $language = value} onTheme={() => $theme = $theme === 'dark' ? 'light' : 'dark'}>
  {#if !isOnlineEnabled()}
    <section class="online-unavailable panel">
      <h1>{t('title')}</h1>
      <p>O modo online ainda não está habilitado neste ambiente.</p>
      <a class="primary online-link" href="/">{t('back')}</a>
    </section>
  {:else if !snapshot}
    <section class="gate">
      <header class="gate-top"><h1>{gate.title}</h1>{#if presenceText}<p class="presence-line" role="status"><i></i>{presenceText}</p>{/if}</header>
      <div class="lanes">
        <article class="lane" aria-labelledby="gate-with">
          <div class="banner" style={laneArt('nuke')}><div class="packs" aria-hidden="true"><PackCase tier="prata" sound={false} /><PackCase tier="global" size="lg" sound={false} /><PackCase tier="ouro" sound={false} /></div><h2 id="gate-with">{gate.withAccount}</h2><p>{gate.withAccountText}</p></div>
          {#if !$accountUser}
            <ul class="perks">
              {#each gate.perks as perk, index}<li><strong>{[t('findMatch'), t('findDraftMatch'), t('soloTitle')][index] ?? perk.name}</strong><span>{perk.text}</span></li>{/each}
            </ul>
            <div class="sign-in"><a class="primary online-link" href="/online/conta">{t('loginToPlay')}</a><small>{gate.signInHint}</small></div>
          {:else}
            <p class="who"><span>{gate.playingAs} <strong>{resolvedPlayerName}</strong>, {resolvedOrganizationName}</span><a href="/online/conta">{t('editProfile')}</a></p>
            <section class="play">
              {#if queueState === 'waiting' || queueState === 'matched'}
                <!-- Três estados com cara própria: radar varrendo enquanto busca, número rolando quando a fila cresce, flash único ao encontrar. -->
                {#key queueState}
                  <div class="queue-live" class:matched={queueState === 'matched'}>
                    <i class="queue-radar" aria-hidden="true"><span></span></i>
                    <div class="queue-text">
                      <strong class="queue-status">{#if queueState === 'matched'}{t('matchFound')}{:else}{t('searching').replace(/[….]+$/u, '')}<span class="queue-dots" aria-hidden="true"><em>.</em><em>.</em><em>.</em></span>{/if}</strong>
                      <span class="queue-meta">{#if queueKind === 'draft'}<em class="queue-kind">{t('draftQueueTag')}</em> · {/if}<span class="queue-count" class:rose={queueWaitingRose}>{#key queueWaiting}<b>{queueWaiting}</b>{/key}</span> {t('inQueue')} · {queueElapsed}s</span>
                    </div>
                  </div>
                {/key}
                {#if queueState === 'waiting' && queueClosesIn !== null}<p class="queue-hint" class:pair={queuePair}>{(queuePair ? t(queueKind === 'draft' ? 'draftPairHint' : 'queuePairHint') : t('queueStartsIn')).replace('{s}', String(queueClosesIn))}</p>{/if}
                {#if queueState === 'waiting'}<button class="secondary" type="button" out:fade={{ duration: 200 }} on:click={() => leaveQueue()}>{t('cancelSearch')}</button>{/if}
              {:else}
                <div><h3>{t('findMatch')}</h3><p>{gate.queueText}</p></div>
                {#if queueNotice}<p class="queue-warn" role="status">{queueNotice}</p>{/if}
                {#if hasSavedLineup}
                  <button class="primary" type="button" on:click={() => joinQueue()}>{queueNotice ? t('searchAgain') : t('findMatch')}</button>
                {:else}
                  <p class="queue-warn">{t('queueNeedsTeam')}</p>
                  <a class="primary online-link" href="/online/colecao">{t('collection')}</a>
                {/if}
              {/if}
            </section>
            {#if queueState === 'idle'}
              <div class="pair-row">
                <!-- Fila Draft: não exige time salvo, só conta. As cartas vêm sorteadas para a sala. -->
                <section class="play small">
                  <div><h3>{t('findDraftMatch')}</h3><p>{gate.draftText}</p></div>
                  <button class="secondary" type="button" on:click={() => joinQueue(false, 'draft')}>{t('findDraftMatch')}</button>
                </section>
                {#if hasSavedLineup}
                  <section class="play small">
                    <div><h3>{t('soloTitle')}</h3><p>{gate.soloText}</p></div>
                    <div class="solo-buttons">
                      <button class="secondary" type="button" disabled={soloBusy || boostBusy} on:click={() => void playSolo('random')}>{t('soloRandom')}{#if boostOn && (boost?.stock ?? 0) > 0} · boost{/if}</button>
                      <button class="secondary" type="button" disabled={soloBusy || boostBusy} title={t('soloChampionsHint')} on:click={() => void playSolo('champions')}>{t('soloChampions')}{#if boostOn && (boost?.stock ?? 0) > 0} · boost{/if}</button>
                    </div>
                    {#if (boost?.stock ?? 0) > 0 || boostOn}
                      <div class="boost-switch-row">
                        <button class="switch" type="button" role="switch" aria-checked={boostOn} aria-label={t('boostTitle')} disabled={boostBusy || (boost?.stock ?? 0) === 0} on:click={() => { boostOn = !boostOn; try { localStorage.setItem(BOOST_SWITCH_KEY, boostOn ? '1' : '0'); } catch { /* storage optional */ } }}>
                          <em>{boostOn ? 'ON' : 'OFF'}</em><i><span></span></i>
                        </button>
                        <small>{t('boostTitle')} · {t('boostStock').replace('{n}', String(boost?.stock ?? 0))} · {boost?.runsToday ?? 0}/{boost?.dailyCap ?? 50}{#if boostOn}<br />{t('boostConsume').replace('{n}', String(boost?.runsPerItem ?? 10))}{/if}</small>
                      </div>
                    {/if}
                    {#if boostResult}<p class="boost-done" role="status">{boostResult}</p>{/if}
                    {#if boostError}<p class="queue-warn" role="alert">{boostError}</p>{/if}
                  </section>
                {/if}
              </div>
            {/if}
          {/if}
        </article>

        <article class="lane" id="sala" aria-labelledby="gate-room">
          <div class="banner" style={laneArt('dust2')}><h2 id="gate-room">{$accountUser ? gate.room : gate.noAccount}</h2><p>{$accountUser ? gate.roomText : gate.noAccountText}</p></div>
          {#if !$accountUser}
            <div class="names">
              <label><span>{t('playerName')}</span><input bind:value={playerName} minlength="2" maxlength="24" autocomplete="nickname" /></label>
              <label><span>{t('orgName')}</span><input bind:value={organizationName} minlength="2" maxlength="24" /></label>
              {#if !identityValid}<p>{gate.needNames}</p>{/if}
            </div>
          {/if}
          <section class="play">
            <div><h3>{gate.create}</h3><p>{gate.createText}{#if !$accountUser}{' '}{gate.roomText}{/if}</p></div>
            {#if $accountUser}
              <div class="collection-toggle">
                <div class="toggle-copy">
                  <strong>{t('useCollectionTeam')}</strong>
                  <small>{hasSavedLineup ? t('collectionTeamHint') : t('noSavedLineup')} <a href="/online/colecao">{t('viewCollection')}</a></small>
                </div>
                <button class="switch" type="button" role="switch" aria-checked={useCollectionTeam} aria-label={t('useCollectionTeam')} disabled={!hasSavedLineup} on:click={() => useCollectionTeam = !useCollectionTeam}>
                  <em>{useCollectionTeam ? 'ON' : 'OFF'}</em><i><span></span></i>
                </button>
              </div>
            {/if}
            <button class="primary" type="button" disabled={!identityValid || creating} on:click={hostRoom}>{creating ? '...' : gate.create}</button>
          </section>
          <form class="play" on:submit|preventDefault={joinRoom}>
            <div><h3><label for="gate-code">{gate.code}</label></h3><p>{gate.codeText}</p></div>
            <div class="code-row">
              <input id="gate-code" class="room-input" bind:value={roomCode} maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" />
              <button class="secondary" type="submit" disabled={!identityValid || roomCode.trim().length !== 8}>{gate.join}</button>
            </div>
          </form>
          {#if errorMessage}<p class="online-error" role="alert">{errorMessage}</p>{/if}
        </article>
      </div>

      <section class="live-board">
        <h2>{gate.live}{#if liveRooms.length} <b>{liveRooms.length}</b>{/if}</h2>
        {#if liveRooms.length}
          <div class="live-grid">
            {#each liveRooms as room (room.id)}
              <article class="live-room" class:done={room.phase === 'completed'}>
                <header><span>{room.phase === 'completed' ? t('liveFinished') : room.phase === 'playoffs' ? 'Playoffs' : `Swiss R${room.round}`}</span>{#if !room.competitive}<em>{t('notCompetitive')}</em>{/if}</header>
                <ul>
                  {#each room.teams as team}
                    <li class:out={team.status === 'eliminated'} class:champ={team.status === 'champion' || team.name === room.champion}><span>{team.name}</span><b>{team.wins}–{team.losses}</b></li>
                  {/each}
                </ul>
              </article>
            {/each}
          </div>
        {:else}
          <p class="live-empty">{t('liveEmpty')}</p>
        {/if}
      </section>
    </section>
  {:else}
    <section class="online-room" class:match-live={matchLive}>
      {#if !matchLive}
      <header class:online-draft-header={snapshot.phase === 'draft'} class:online-header-compact={Boolean(snapshot.tournament) && snapshot.phase !== 'draft'} class="online-header">
        <!-- No Major em andamento o match-topbar já é o header: aqui sobra só o código da sala e o Sair, sem título duplicado. -->
        {#if !snapshot.tournament || snapshot.phase === 'draft'}
          <div><div class="screen-kicker"><span class="eyebrow">{snapshot.phase.toUpperCase()} · {t(connection).toUpperCase()}</span></div>{#if !snapshot.tournament}<h1>{snapshot.phase === 'lobby' ? t('lobby') : t('draft')}</h1>{:else}<p class="online-room-title">{t('title')}</p>{/if}</div>
        {/if}
        <div class="room-actions">
          <div class="room-code"><span>{t('roomCode')}</span><button type="button" aria-label={`${t('copyLink')} · ${roomCode}`} on:click={copyRoomLink}>{roomCode}</button></div>
          <button type="button" class="secondary leave-button" class:armed={leaveArmed} on:click={requestLeave}>{leaveArmed ? t('leaveConfirm') : `✕ ${t('leave')}`}</button>
        </div>
      </header>
      {/if}

      {#if snapshot.season && (snapshot.phase === 'lobby' || snapshot.phase === 'draft')}
        <SeasonPanel season={snapshot.season} language={$language} selfParticipantId={self?.participantId ?? null} inProgress compact />
      {/if}

      {#if snapshot.phase === 'lobby'}
        <div class="lobby-grid">
          <section class="panel participants-panel">
            <div class="section-heading"><div><h2>{t('participants')}</h2></div><span class="counter">{snapshot.participants.length}/{snapshot.config.capacity}</span></div>
            {#if snapshot.competitive !== undefined}<p class="competitive-badge" class:on={snapshot.competitive}>{snapshot.competitive ? t('competitive') : t('notCompetitive')}{#if snapshot.origin === 'queue'} · {snapshot.snake ? t('findDraftMatch') : t('findMatch')}{/if}</p>{/if}
            <div class="participant-list">
              {#each snapshot.participants as participant}
                <article class:offline={!participant.connected}><span>{participant.organizationName.slice(0, 2).toUpperCase()}</span><div><strong>{participant.organizationName}{#if participant.collection} <em class="team-badge-tag">{t('teamBadge')}</em>{/if}</strong><small>{participant.playerName}</small>{#if participant.power !== null || participant.coachId}<small class="participant-meta">{#if participant.power !== null}PWR {formatCourtRating(participant.power)}{/if}{#if participant.coachId}{participant.power !== null ? ' · ' : ''}{collectionCoachById.get(participant.coachId)?.name ?? ''}{/if}</small>{/if}</div><b>{participant.host ? 'HOST' : participant.connected ? 'ONLINE' : 'OFFLINE'}</b></article>
              {/each}
            </div>
          </section>
          <section class="panel room-settings">
            <h2>{t('title')}</h2>
            <label><span>{t('mode')}</span><select value={config.mode} disabled={!isHost} on:change={(event) => saveConfig({ mode: (event.currentTarget as HTMLSelectElement).value as RoomConfig['mode'] })}>{#each onlineModes as mode}<option value={mode}>{translateOnlineMode($language, mode).name}</option>{/each}</select><small class="mode-description">{translateOnlineMode($language, config.mode).description}</small></label>
            <label><span>{t('entryStage')}</span><select value={config.entryStage} disabled={!isHost} on:change={(event) => saveConfig({ entryStage: (event.currentTarget as HTMLSelectElement).value as RoomConfig['entryStage'] })}><option value="stage3">Stage 3</option><option value="playoffs">Playoffs</option></select></label>
            <label><span>{t('capacity')}</span><input type="number" min="2" max={config.entryStage === 'playoffs' ? 8 : 16} value={config.capacity} disabled={!isHost} on:change={(event) => saveConfig({ capacity: Number((event.currentTarget as HTMLInputElement).value) })} /></label>
            <label><span>{t('deadline')}</span><select value={String(config.draftDeadlineSeconds ?? 'off')} disabled={!isHost} on:change={(event) => saveConfig({ draftDeadlineSeconds: (event.currentTarget as HTMLSelectElement).value === 'off' ? null : Number((event.currentTarget as HTMLSelectElement).value) as 60 | 120 | 180 | 300 })}><option value="60">60s</option><option value="120">120s</option><option value="180">180s</option><option value="300">300s</option><option value="off">{t('deadlineOff')}</option></select></label>
            <label><span>{gameT('simulationMode')}</span><select value={config.simulationMode} disabled={!isHost} on:change={(event) => saveConfig({ simulationMode: (event.currentTarget as HTMLSelectElement).value as RoomConfig['simulationMode'] })}><option value="automatic">{gameT('automatic')}</option><option value="manual">{gameT('manual')}</option></select></label>
            <label><span>{t('speed')}</span><select value={config.simulationSpeed} disabled={!isHost} on:change={(event) => saveConfig({ simulationSpeed: (event.currentTarget as HTMLSelectElement).value as RoomConfig['simulationSpeed'] })}><option value="normal">{gameT('normal')}</option><option value="fast">{gameT('fast')}</option><option value="ultra">{gameT('ultra')}</option></select></label>
            <label><span>{t('seasonLength')}</span><select value={String(config.seasonRuns)} disabled={!isHost} on:change={(event) => saveConfig({ seasonRuns: Number((event.currentTarget as HTMLSelectElement).value) as RoomConfig['seasonRuns'] })}><option value="1">{t('seasonSingleRun')}</option><option value="2">2 runs</option><option value="3">3 runs</option><option value="4">4 runs</option></select><small class="mode-description">{t('seasonLengthHint')}</small></label>
            {#if isHost && snapshot.origin !== 'queue' && snapshot.origin !== 'solo'}<button class="primary" type="button" disabled={snapshot.participants.filter((participant) => participant.connected).length < 2} on:click={() => send({ type: 'start' })}>{t('start')}</button>{/if}
          </section>
        </div>
      {:else if snapshot.phase === 'draft' && self}
        <div class="draft-status panel" class:snake-picking={Boolean(snake && !snake.complete)}><div><span>{t('participants')}</span><strong>{snapshot.participants.filter((participant) => participant.ready).length}/{snapshot.participants.length}</strong></div>{#if countdown}<div><span>{snapshot.deadlineStage === 'confirmation' ? t('confirmDeadline') : t('deadline')}</span><strong>{countdown}</strong></div>{/if}<div><span>STATUS</span><strong>{me?.ready ? 'READY' : `${snapshot.config.mode === 'pro' ? self.proPickedPlayerIds.length : self.lineup.length}/5`}</strong></div></div>
        {#if snake && !snake.complete}
          <SnakeDeckBar lineup={self.lineup} players={playerById} hints={snakeHints} picksPerParticipant={snake.picksPerParticipant} language={$language} teams={teamById} starPlayerId={self.starPlayerId ?? null} onOpen={(player) => detailsPlayer = player} />
        {/if}
        {#if snapshot.config.mode !== 'pro' && !self.style && !snake}
          <section class="style-block panel">
            <div class="section-heading"><div><h2>{gameT('chooseStyle')}</h2></div></div>
            <p class="style-required">{gameT('chooseStyleBeforeRoll')}</p>
            <div class="segmented">{#each ORG_STYLES as style}<button type="button" on:click={() => setStyle(style)}><strong>{gameT(style)}</strong><small>{gameT(`${style}Desc` as Parameters<typeof gameT>[0])}</small></button>{/each}</div>
          </section>
        {/if}
        {#if snake && !snake.complete}
          <SnakeTurnBar {snake} participants={snapshot.participants} selfId={self.participantId} language={$language} now={serverNow} />
          <SnakeBoard {snake} participants={snapshot.participants} selfId={self.participantId} players={playerById} language={$language} teamName={teamNameOf} cardHints={snakeCardHintMap} teams={teamById} onOpen={(player) => detailsPlayer = player} />
          <!-- Fila Draft: o estilo fica abaixo do tabuleiro para o turno (que tem prazo) ficar sempre à vista; dá para escolher entre uma carta e outra. -->
          {#if !self.style}
            <section class="style-block panel snake-style">
              <div class="section-heading"><div><h2>{gameT('chooseStyle')}</h2></div></div>
              <p class="style-required">{t('snakeStyleHint')}</p>
              <div class="segmented">{#each ORG_STYLES as style}<button type="button" on:click={() => setStyle(style)}><strong>{gameT(style)}</strong><small>{gameT(`${style}Desc` as Parameters<typeof gameT>[0])}</small></button>{/each}</div>
            </section>
          {/if}
        {:else if snake && !self.style}
          <section class="style-block panel snake-style">
            <div class="section-heading"><div><h2>{gameT('chooseStyle')}</h2></div></div>
            <p class="style-required">{t('snakeStyleHint')}</p>
            <div class="segmented">{#each ORG_STYLES as style}<button type="button" on:click={() => setStyle(style)}><strong>{gameT(style)}</strong><small>{gameT(`${style}Desc` as Parameters<typeof gameT>[0])}</small></button>{/each}</div>
          </section>
        {:else if snake && !self.starPlayerId}
          <!-- Fila Draft, depois dos 5 picks: a star sai da própria line. A mesma regra do servidor (isStarEffective): função permitida e 85+ ou entre os dois melhores; a carta bloqueada diz o porquê. -->
          {@const starPlayers = self.lineup.map((pick) => playerById.get(pick.playerId)).filter((player): player is Player => Boolean(player))}
          {@const starRoles = self.lineup.map(collectionRoleOf)}
          <section class="panel snake-star">
            <div class="section-heading"><div><h2>{t('chooseStar')}</h2></div><strong>{self.lineup.length}/5</strong></div>
            <div class="snake-star-grid">
              {#each self.lineup as pick (pick.playerId)}
                {@const player = playerById.get(pick.playerId)}
                {#if player}
                  {@const roleOk = starRoleAllowed(collectionRoleOf(pick))}
                  {@const allowed = roleOk && isStarEffective(starPlayers, player.id, starRoles)}
                  <div class="snake-star-card" class:blocked={!allowed}>
                    <CollectionCard {player} teamName={teamNameOf(player)} language={$language} compact inLineup onOpen={(selected) => detailsPlayer = selected}>
                      <button class="primary star-pick" type="button" disabled={!allowed} on:click={() => send({ type: 'pick-star', playerId: player.id })}>★ {t('chooseStar')}</button>
                      {#if !allowed}<small class="star-why">{roleOk ? t('starBlockedWeak') : t('starBlockedRole')}</small>{/if}
                    </CollectionCard>
                  </div>
                {/if}
              {/each}
            </div>
          </section>
        {:else if snake && !self.coachId}
          <section class="panel snake-coach">
            <CoachPool coaches={snakeCoaches} taken={snake.coachTaken} selfId={self.participantId} myCoachId={self.coachId ?? null} open={snake.complete} pendingId={coachPending} language={$language} nameOf={(participantId) => snapshot?.participants.find((participant) => participant.id === participantId)?.organizationName ?? '?'} teamLabel={(teamId) => collectionTeamById.get(teamId)?.name ?? teamId} onPick={(coach) => { coachPending = coach.id; send({ type: 'pick-coach', coachId: coach.id }); }} />
          </section>
        {:else if snapshot.config.mode === 'pro' && self.proPickedPlayerIds.length === 5 && self.lineup.length < 5}
          <section class="panel pro-config">
            <h2>{t('completeRoles')}</h2>
            <select bind:value={proStyle} aria-label={gameT('chooseStyle')}>{#each ORG_STYLES as style}<option value={style}>{gameT(style)}</option>{/each}</select>
            <div>
              {#each self.proPickedPlayerIds as playerId}
                {@const player = playerById.get(playerId)}
                <label><strong>{player?.nickname ?? playerId}</strong><select value={proAssignments[playerId] ?? ''} on:change={(event) => assignProRole(playerId, (event.currentTarget as HTMLSelectElement).value)}><option value="">{gameT('role')}</option>{#each PRO_REQUIRED_ROLES as role}{@const takenByOther = Object.entries(proAssignments).some(([otherPlayerId, assignedRole]) => otherPlayerId !== playerId && assignedRole === role)}<option value={role} disabled={takenByOther}>{getRoleLabel(role)}</option>{/each}</select></label>
              {/each}
            </div>
            <div class="pro-role-status">{#if proAssignmentStatus.hasDuplicate}<span>{gameT('proRoleDuplicate')}</span>{/if}{#if proAssignmentStatus.unassignedCount}<span>{gameT('proRoleMissing')}: {proAssignmentStatus.unassignedCount}</span>{/if}</div>
            <button class="primary" type="button" disabled={!proAssignmentStatus.complete} on:click={confirmPro}>{t('configurePro')}</button>
          </section>
        {:else if self.lineup.length === 5 && self.mapPreferences.length < 3}
          <section class="panel online-map-selection">
            <div class="section-heading"><div><span class="eyebrow">ACTIVE DUTY 2016–2026</span><h2>{gameT('chooseMapsTitle')}</h2></div><strong>{provisionalMapPreferences.length}/3</strong></div>
            <div class="online-map-grid">
              {#each MAP_POOL as mapId}
                {@const count = onlineMapContributors[mapId].length}
                <button type="button" class:selected={provisionalMapPreferences.includes(mapId)} aria-pressed={provisionalMapPreferences.includes(mapId)} disabled={count === 0 || (!provisionalMapPreferences.includes(mapId) && provisionalMapPreferences.length >= 3)} on:click={() => toggleOnlineMap(mapId)}>
                  <strong>{getMapName(mapId)}</strong><span>{getMapFamiliarity(count)}% · {count}/5</span><small>{onlineMapYears[mapId].join(', ') || '—'}</small>
                </button>
              {/each}
            </div>
            <button class="primary wide" type="button" disabled={!isValidLineupMapSelection(provisionalMapPreferences, ownPlayers, mapTeams)} on:click={confirmOnlineMaps}>{gameT('confirmMaps')}</button>
          </section>
        {:else if !me?.ready && snake}
          <!-- Sala snake já com picks, star, coach e mapas: falta só o estilo (bloco acima) ou o servidor fechar. -->
          <section class="panel waiting-panel"><div class="scanner"><span></span></div><h2>{t('waiting')}</h2></section>
        {:else if !me?.ready}
          {#if secretPicksLeft > 0 && self.lineup.length < 5 && self.style}
            <section class="panel secret-zone">
              <div class="section-heading"><div><span class="eyebrow">{(secretOrganization?.name ?? '').toUpperCase()}</span><h2>{t('secretTeam')}</h2></div><strong>{secretPicksLeft}/{secretOrganization?.picks ?? 0}</strong></div>
              <p class="pick-instruction">{t('secretTeamHint')}</p>
              <div class="player-grid">
                {#each secretPoolPlayers as player (player.id)}
                  {@const validation = cardValidation(player)}
                  <PlayerCard {player} mode={presentationMode} language={$language} blockedReason={validation.ok ? '' : reasonText(validation.reason)} onOpen={(selected) => detailsPlayer = selected} />
                {/each}
              </div>
            </section>
          {/if}
          <!-- Enquanto o estilo não foi escolhido, a tela pede só isso. -->
          {#if self.style || snapshot.config.mode === 'pro'}
          <section class="roll-zone panel">
            {#if offeredTeam && rouletteSpinning}
              {#key offeredTeam.id}
                <DraftRoulette candidates={teams} result={offeredTeam} anonymous={snapshot.config.mode === 'pro'} language={$language} duration={1500} onComplete={() => { rouletteSpinning = false; freshOffer = true; }} />
              {/key}
            {:else if offeredTeam}
              {#if snapshot.config.mode === 'pro'}
                <div class="team-banner blind-banner" class:roulette-impact={freshOffer}><div class="team-avatar">?</div><div><h2>{gameT('proBlindOffer')}</h2><p>{gameT('proBlindOfferDesc')}</p></div><span class="team-power">?</span></div>
              {:else}
                <div class="team-banner" class:roulette-impact={freshOffer}><TeamBadge id={offeredTeam.id} name={offeredTeam.name ?? ''} size="xl" /><div><h2>{offeredTeam.name ?? 'Time'} <b>{offeredTeam.year ?? ''}</b></h2><p>{offeredTeam.game ?? 'CS'}{#if offeredTeam.sourceRank ?? offeredTeam.rank}{' '}· rank #{offeredTeam.sourceRank ?? offeredTeam.rank}{/if}{#if offeredTeam.rarity && offeredTeam.rarity !== 'standard'}{' '}· {offeredTeam.rarity}{/if}</p></div><span class="team-power">{snapshot.config.mode === 'fun' || snapshot.config.mode === 'max_fun' ? `AVG ${offeredTeamAverage?.toFixed(1) ?? '—'}` : `PWR ${offeredTeam.teamPowerPreview ?? offeredTeam.power ?? '—'}`}</span></div>
              {/if}
              <div class="reroll-bar"><div><span class="eyebrow">{gameT('teamReroll')}</span><strong>{self.rerollsMax - self.rerollsUsed}/{self.rerollsMax}</strong></div><button class="secondary" type="button" disabled={self.rerollsUsed >= self.rerollsMax} on:click={() => send({ type: 'reroll-team' })}>{gameT('rerollTeam')} <span>↻</span></button></div>
              <p class="pick-instruction">{snapshot.config.mode === 'pro' ? gameT('proBlindOfferDesc') : gameT('pickOne')}</p>
              <div class:pro-offer-grid={snapshot.config.mode === 'pro'} class:is-fresh={freshOffer} class="player-grid roulette-reveal">
                {#each offeredPlayers as player, index}
                  {@const validation = cardValidation(player)}
                  <div class="roulette-player" data-offline-player={player.id} style={`--reveal-delay: ${index * 80}ms`}>
                  {#if snapshot.config.mode === 'pro'}<button class="player-card pro-blind-card" type="button" on:click={() => choosePlayer(player)}><div class="pro-name-only">{player.nickname ?? gameT('proHiddenPlayer')}</div></button>{:else}<PlayerCard {player} mode={presentationMode} language={$language} blockedReason={validation.ok ? '' : reasonText(validation.reason)} onOpen={(selected) => detailsPlayer = selected} />{/if}
                  </div>
                {/each}
              </div>
            {:else}
              <div class="roll-empty"><div class="scanner"><span></span></div><span class="eyebrow">{(snapshot.config.mode === 'pro' ? self.proPickedPlayerIds.length : self.lineup.length) + 1}/5</span><h2>{snapshot.config.mode === 'pro' ? gameT('proBlindDraft') : gameT('emptyTitle')}</h2><p>{snapshot.config.mode === 'pro' ? gameT('proBlindOfferDesc') : gameT('noRepeat')}</p><button class="primary" type="button" disabled={snapshot.config.mode !== 'pro' && !self.style} on:click={() => send({ type: 'draw-team' })}>{gameT('rollTeam')} <span>↻</span></button></div>
            {/if}
          </section>
          {/if}
        {:else}<section class="panel waiting-panel"><div class="scanner"><span></span></div><h2>{t('waiting')}</h2></section>{/if}
        {#if snapshot.config.mode === 'pro' && !me?.ready}
          <section class="hud panel pro-hud" class:offline-hud-complete={celebrateLineup}><div><span class="eyebrow">{self.proPickedPlayerIds.length}/5</span><h2>{gameT('proBlindDraft')}</h2></div><div class="pro-hidden-slots">{#each Array(5) as _, index}<span data-draft-slot={index} class:offline-slot-arrival={Boolean(recentPickId && self.proPickedPlayerIds[index] === recentPickId)} class:filled={index < self.proPickedPlayerIds.length}>{self.proPickedPlayerIds[index] ? playerById.get(self.proPickedPlayerIds[index])?.nickname ?? '?' : '?'}</span>{/each}</div></section>
        {:else}
          {#if !snake}<DraftHud offlineEffects={true} {recentPickId} celebrate={celebrateLineup} players={playerById} teams={teamById} selectedPlayers={displayLineup as SelectedPlayer[]} style={self.style ?? 'balanced'} styleLocked={Boolean(self.style)} styleLabel={gameT((self.style ?? 'balanced') as OrgStyle)} mode={presentationMode} revealed={me?.ready ?? false} label={gameT('orgHud')} onOpen={(player) => detailsPlayer = player} />{/if}
        {/if}
        <section class="online-progress"><h2>{t('participants')}</h2>{#each snapshot.participants as participant}<article><span>{participant.organizationName}</span><b>{participant.picksCompleted}/5{#if participant.power !== null} · PWR {formatCourtRating(participant.power)}{/if} · {participant.mapsConfirmed ? '3/3' : '0/3'} {t('mapsConfirmed').toUpperCase()}</b><i role="progressbar" aria-label={participant.organizationName} aria-valuemin="0" aria-valuemax="100" aria-valuenow={participant.ready ? 100 : Math.min(90, participant.picksCompleted * 14 + (participant.mapsConfirmed ? 20 : 0))}><em style={`width:${participant.ready ? 100 : Math.min(90, participant.picksCompleted * 14 + (participant.mapsConfirmed ? 20 : 0))}%`}></em></i></article>{/each}</section>
      {:else if snapshot.tournament}
        {#snippet campaign()}
            <aside class="timeline panel">
              <span class="eyebrow">{CAST_COPY[$language].frame.campaign.toUpperCase()}</span>
              <div class="timeline-phases">
                {#each ['stage3', 'quarterfinal', 'semifinal', 'final'] as phase}
                  {@const matches = ownCompletedSeries.filter((series) => series.phase === phase)}
                  {#if matches.length}
                    <div class="timeline-phase completed">
                      <div class="timeline-phase-header"><span class="timeline-phase-label">{phaseLabel(phase as SeriesResult['phase'])}</span></div>
                      <div class="timeline-phase-content">
                        {#each matches as match}
                          {@const teams = ownTeams(match)}
                          <div class:user-win={match.winnerId === me?.id} class:user-loss={match.winnerId !== me?.id} class="timeline-match">
                            <button class="organization-link timeline-team-left" type="button" on:click={() => openOrganization(teams.mine.id)}>{teams.mine.name}</button>
                            <button class="timeline-score timeline-expand" type="button" aria-expanded={expandedTimelineMatch === match.id} on:click={() => expandedTimelineMatch = expandedTimelineMatch === match.id ? null : match.id}>{teams.scoreMine} : {teams.scoreEnemy}</button>
                            <button class="organization-link timeline-team-right" type="button" on:click={() => openOrganization(teams.enemy.id)}>{teams.enemy.name}</button>
                          </div>
                          {#if expandedTimelineMatch === match.id}<div class="timeline-maps">{#each match.maps as map}<span class="timeline-map">{getMapName(map.mapId, map.map, gameT('map'))} · {map.scoreA} x {map.scoreB} {map.overtime ? '· OT' : ''}</span>{/each}</div>{/if}
                        {/each}
                      </div>
                    </div>
                  {/if}
                {/each}
              </div>
              {#if !ownCompletedSeries.length}<p class="timeline-empty">{gameT('waitingResult')}</p>{/if}
            </aside>
        {/snippet}
        {#snippet wholeMajor()}
          <MajorOverview tournament={onlineTournament} cursor={onlineCursor} userTeamId={me?.id ?? ''} language={$language} powerByOrg={organizationPowerByOrg} onTeam={openOrganization} onSeries={snapshot?.phase === 'completed' ? null : (id) => watchSeries(id)} showLiveScores />
        {/snippet}
        {#if matchLive}
          {@const air = CAST_COPY[$language]}
          {@const hostControls = isHost && snapshot.origin !== 'queue'}
          {@const deciding = Boolean(liveSeries?.phase === 'veto' && liveSeries.veto) || (Boolean(mySeriesId) && (myDecision?.kind === 'side' || myDecision?.kind === 'eco-call'))}
          {@const modeName = snapshot.origin === 'queue' || snapshot.config.simulationMode === 'automatic' ? gameT('automatic') : gameT('manual')}
          {@const speedName = gameT(snapshot.config.simulationSpeed)}
          <!-- A decisão de quem joga vai por cima do mapa; quem assiste vê o veto sem poder clicar. -->
          {#snippet decision()}
            {#if liveSeries?.phase === 'veto' && liveSeries.veto}
              <VetoBoard
                available={liveSeries.veto.available}
                steps={liveSeries.veto.steps}
                turnTeamId={liveSeries.veto.turnTeamId}
                action={liveSeries.veto.action}
                teamNames={liveTeamNames}
                myTeamId={me?.id ?? null}
                familiarity={mySeriesId ? myFamiliarity : {}}
                countdown={myDecision?.kind === 'veto' ? decisionCountdown : ''}
                language={$language}
                onAction={(mapId) => liveSeries?.veto && send({ type: 'veto-action', seriesId: liveSeries.series.id, action: liveSeries.veto.action ?? 'ban', mapId, step: liveSeries.veto.step })}
              />
            {:else if liveSeries && myDecision?.kind === 'side' && mySeriesId}
              <SidePickPrompt mapId={myDecision.mapId} decider={liveSeries.series.maps[myDecision.mapIndex]?.pickedBy === null} countdown={decisionCountdown} language={$language} onPick={(side) => mySeriesId && send({ type: 'pick-side', seriesId: mySeriesId, side })} />
            {:else if myDecision?.kind === 'eco-call' && mySeriesId}
              <EcoCallPrompt roundNumber={myDecision.roundNumber} money={myDecision.money} countdown={decisionCountdown} language={$language} onCall={(call) => mySeriesId && send({ type: 'eco-call', seriesId: mySeriesId, call })} />
            {/if}
          {/snippet}
          {#snippet mapControls()}
            {#if snapshot?.finalSpeedVote?.eligible}
              <button class="cast-btn" type="button" disabled={snapshot.finalSpeedVote.voted || snapshot.finalSpeedVote.applied} aria-live="polite" on:click={() => send({ type: 'vote-final-speed' })}>
                {snapshot.finalSpeedVote.applied ? t('finalFastApplied') : snapshot.finalSpeedVote.voted ? t('finalFastWaiting').replace('{votes}', String(snapshot.finalSpeedVote.votes)) : t('voteFast')}
              </button>
            {/if}
            {#if mySeriesId && !strategicPreferences.autoPause && liveSeries?.phase === 'live' && !liveSeries.finished}
              <TimeoutButton compact remaining={myTimeouts} timing={liveDetailList && mySide ? timeoutTimingFor(liveDetailList, mySide) : null} disabled={Boolean(myDecision)} language={$language} onCall={() => mySeriesId && send({ type: 'call-timeout', seriesId: mySeriesId })} />
            {/if}
          {/snippet}
          <MatchFrame
            language={$language}
            title={`${liveCursor ? phaseLabel(liveCursor.phase) : t('title')}${myStanding && snapshot.phase === 'swiss' ? ` · ${myStanding.wins}-${myStanding.losses}` : ''}`}
            step={liveSeries ? `MD${liveSeries.series.bestOf}` : ''}
            over={Boolean(liveSeries?.finished)}
            open={activeTab === 'all'}
            state={hostControls ? '' : snapshot.origin === 'queue' ? `${air.frame.queue} · ${modeName} · ${speedName}` : `${modeName} · ${speedName}, ${air.frame.host}`}
          >
            {#snippet head()}
              <RoomChip code={roomCode} armed={leaveArmed} labels={{ room: air.frame.room, roomCode: t('roomCode'), copy: t('copyLink'), leave: t('leave'), confirm: t('leaveConfirm') }} onCopy={copyRoomLink} onLeave={requestLeave} />
            {/snippet}
            {#snippet tabs()}
              <SegmentedControl value={activeTab} label={air.frame.view} options={[{ value: 'current', label: air.frame.match }, { value: 'all', label: air.frame.major }]} onChange={(value) => activeTab = value === 'all' ? 'all' : 'current'} />
            {/snippet}
            {#snippet mode()}
              {#if hostControls}
                <SegmentedControl value={snapshot?.config.simulationMode ?? 'automatic'} label={gameT('simulationMode')} options={[{ value: 'manual', label: air.frame.manual }, { value: 'automatic', label: air.frame.auto }]} onChange={(value) => configureSimulation({ simulationMode: value as RoomConfig['simulationMode'] })} />
              {/if}
            {/snippet}
            {#snippet gear()}
              <AutomationGear value={strategicPreferences} language={$language} onChange={setStrategicPreferences} soundEnabled={$offlineSoundEnabled} onSoundChange={setOfflineSound} />
            {/snippet}
            {#snippet hand()}
              {#if hostControls}
                <SegmentedControl value={snapshot?.config.simulationSpeed ?? 'normal'} label={gameT('speed')} options={[{ value: 'normal', label: gameT('normal') }, { value: 'fast', label: gameT('fast') }, { value: 'ultra', label: gameT('ultra') }]} onChange={(value) => configureSimulation({ simulationSpeed: value as RoomConfig['simulationSpeed'] })} />
              {/if}
              <LiveSeriesSwitcher button={air.frame.others} series={liveCursor?.overviewSeries ?? []} activeId={liveSeries?.series.id ?? null} myTeamId={me?.id ?? ''} labels={{ title: t('liveMatches'), myMatch: t('myMatch'), live: t('live') }} onSelect={watchSeries} />
              <!-- O botão do momento, sempre no mesmo lugar: voltar para a sua partida ou, para o host, iniciar a rodada. -->
              {#if hasOwnMatch && liveSeries && !liveSeries.series.userMatch}
                <button class="frame-btn moment go" class:warn={Boolean(myPendingDecision)} type="button" on:click={() => watchSeries(null)}>{air.frame.back}{#if myPendingDecision && decisionCountdown}{` · ${decisionCountdown}`}{/if}</button>
              {:else if hostControls && snapshot?.config.simulationMode === 'manual'}
                <button class="frame-btn moment go" type="button" disabled={liveCursor?.status !== 'waiting_host'} on:click={() => send({ type: 'advance-round' })}>{air.frame.round}</button>
              {:else if hasOwnMatch}
                <button class="frame-btn moment" type="button" disabled>{air.frame.back}</button>
              {/if}
            {/snippet}

            <div class="on-air" hidden={activeTab !== 'current'}>
              {#if liveSeries}
                {#key liveSeries.series.id}
                  <SeriesViewer
                    cast={liveCast}
                    castDecision={deciding ? decision : null}
                    castControls={mapControls}
                    castBoard={myDecision?.kind === 'eco-call' && mySeriesId ? { side: liveCastSide, ours: myDecision.money, theirs: null } : null}
                    castSide={liveCastSide}
                    castIdle={{ title: liveCast ? `${liveCast.us.name} x ${liveCast.them.name}` : '', sub: liveCursor?.status === 'waiting_host' ? (isHost ? air.idle.ready(air.frame.round) : t('waitingHost')) : air.idle.starting }}
                    castNotice={matchNotice}
                    series={liveSeriesView ?? liveSeries.series}
                    phaseLabel={`${phaseLabel(liveSeries.series.phase)} · MD${liveSeries.series.bestOf}`}
                    controlled
                    offlineEffects={Boolean(mySeriesId)}
                    controlledActiveMap={liveSeries.activeMap}
                    controlledVisibleRounds={liveSeries.visibleRounds}
                    controlledStarted={liveSeries.started}
                    controlledFinished={liveSeries.finished}
                    controlledDelay={speedDelay}
                    liveDetails={liveDetailList}
                    simpleFeed={strategicPreferences.simpleFeed}
                    language={$language}
                    interactiveTeamIds={[liveSeries.series.teamA.id, liveSeries.series.teamB.id]}
                    onTeamClick={openOrganization}
                    labels={{ start: gameT('startSeries'), skip: gameT('skipMap'), round: gameT('round'), live: t('live'), map: gameT('map'), final: gameT('final'), waiting: gameT('waiting'), pending: gameT('pending'), inProgress: gameT('inProgress'), mapInProgress: gameT('mapInProgress'), notPlayed: gameT('mapNotPlayed'), mapStart: gameT('mapStart') }}
                  />
                {/key}
              {:else}
                <section class="panel waiting-panel"><div class="scanner"><span></span></div><h2>{t('noGames')}</h2>{#if matchNotice}<p>{matchNotice}</p>{/if}</section>
              {/if}
            </div>
            <div class="on-page" hidden={activeTab !== 'all'}>
              {@render campaign()}
              {@render wholeMajor()}
              <!-- Durante a partida a carteira e as abas do online saem da frente; o caminho para as outras telas fica aqui. -->
              <OnlineNav language={$language} />
            </div>
          </MatchFrame>
        {:else}
        <section class="screen match-screen online-major-screen">
          <header class="match-topbar">
            <div><div class="screen-kicker"><span class="eyebrow">{t(connection).toUpperCase()}</span></div><h1>{liveCursor ? phaseLabel(liveCursor.phase) : gameT('result')}</h1></div>
          </header>

          {#if snapshot.phase === 'completed' && snapshot.season}
            {#if snapshot.season.rematch}
              <RematchPanel rematch={snapshot.season.rematch} participants={snapshot.participants} selfParticipantId={self?.participantId ?? null} secondsLeft={rematchSeconds} language={$language} onVote={voteRematch} />
            {/if}
            <!-- A single-run room has no season to show: the run result below already says who won. -->
            {#if snapshot.config.seasonRuns > 1}<SeasonPanel season={snapshot.season} language={$language} selfParticipantId={self?.participantId ?? null} />{/if}
          {/if}
          {#if snapshot.phase === 'completed' && collectionOutcome}
            <section class="panel collection-outcome">
              <div class="section-heading"><div><span class="eyebrow">{(snapshot.snake ? t('draftQueueTag') : t('collection')).toUpperCase()}</span><h2>{snapshot.snake ? t('draftOutcomeTitle') : t('collectionResults')}</h2></div><a class="secondary" href="/online/colecao">{t('viewCollection')}</a></div>
              {#if collectionOutcome.result}
                {@const result = collectionOutcome.result}
                <div class="earned">
                  <h3>{t('youEarned')}</h3>
                  <ul>
                    <li><span>{t('placementCoins')} · {translatePlacement($language, result.placement)}</span><b>+{result.rewardCoins.toLocaleString($language)} coins</b></li>
                    {#if result.ranked}
                      {@const crate = crateOf(result.placement)}
                      <li><span>{t('majorPack')}</span><b>{#if crate === 'global' || crate === 'supremo' || crate === 'ouro' || crate === 'prata'}<RankBadge tier={crate} size={15} pop /> {/if}{crateLabel(crate)}</b></li>
                    {/if}
                    {#each mergeAwards(result.awards) as award (award.kind)}
                      <li><span>{award.count > 1 ? `${award.count}× ` : ''}{awardName(award.kind)}</span><b>+{award.coins.toLocaleString($language)} coins{award.points ? ` · +${award.points} pts` : ''}</b></li>
                    {/each}
                    <li class="total"><span>{t('totalCoins')}</span><b>+{(result.rewardCoins + result.awardCoins).toLocaleString($language)} coins</b></li>
                    {#if result.dominancePoints > 0}<li><span>{t('dominanceBonus')}</span><b>+{result.dominancePoints} pts</b></li>{/if}
                    {#if result.lobbySize > 1}<li class="total"><span>{t('seasonPointsEarned')} · {t('lobbyShare').replace('{n}', String(result.lobbySize)).replace('{share}', lobbyShareLabel(result.lobbySize))}</span><b class="signed">{signedPoints(result.points)} pts</b></li>{/if}
                  </ul>
                  {#if !result.ranked}{#if result.lobbySize === 1}<p class="note">{t('soloCoinsOnly')}</p>{:else}<p class="note">{t('notRanked')}</p>{/if}{/if}
                </div>
              {:else if collectionOutcome.pending}
                <div class="earned"><h3>{t('youEarned')}</h3><p class="note">{t('resultPending')}</p></div>
              {:else if collectionOutcome.missing}
                <!-- O servidor guarda a run só quando ela termina nele: um restart no meio e não há o que mostrar. -->
                <div class="earned"><h3>{t('youEarned')}</h3><p class="note">{t('resultMissing')}</p></div>
              {/if}
              {#if collectionOutcome.room.length > 1}
                <div class="earned">
                  <h3>{t('roomRewards')}</h3>
                  <ul>
                    {#each collectionOutcome.room as row (row.userId)}
                      <li class:total={row.userId === $accountUser?.id}><span><button class="row-link" type="button" on:click={() => profileOf = row.userId}>{row.teamName ?? row.displayName}</button> · {translatePlacement($language, row.placement)}</span><b>+{row.coins.toLocaleString($language)} coins · {signedPoints(row.points)} pts</b></li>
                    {/each}
                  </ul>
                </div>
              {/if}
              <div class="campaign-grid">
                <article><small>{t('seasonRank')}</small><strong>{collectionOutcome.rank ?? '—'}</strong></article>
                <article><small>{t('seasonPointsMine')}</small><strong>{collectionOutcome.points}</strong></article>
                <article><small>{t('champion')}</small><strong>{collectionOutcome.majorsWon}</strong></article>
              </div>
              {#if collectionOutcome.awards.length}<p class="awards-line"><span>{t('awardsEarned')}:</span> {collectionOutcome.awards.map((award) => `${award.kind} ×${award.count}`).join(' · ')}</p>{/if}
            </section>
          {/if}

          {#if snapshot.phase === 'completed'}
            <div class="after-run">
              <button class="secondary" type="button" on:click={leaveRoom}>← {t('backToStart')}</button>
              {#if $accountUser}<a class="secondary online-link" href="/online/conta">{t('myAccount')}</a>{/if}
              {#if me?.collection}<a class="primary online-link" href="/online/colecao">{t('editMyTeam')}</a>{/if}
            </div>
          {/if}
          <div class="major-tabs"><SegmentedControl value={activeTab} label={t('title')} options={[{ value: 'current', label: t('currentGame') }, { value: 'all', label: t('allGames') }]} onChange={(value) => activeTab = value as 'current' | 'all'} /></div>

          {#if activeTab === 'current'}
            <header class:success={snapshot.tournament.championId === me?.id} class="result-hero online-result-hero">
              <span class="eyebrow">{roomCode}</span>
              <h1>{snapshot.tournament.championId === me?.id ? gameT('champion') : gameT('eliminated')}</h1>
              <p>{myCampaign ? translatePlacement($language, myCampaign.placement) : '—'}</p>
            </header>
            {#if snapshot.selfResult && onlineRunReport && self}
              <ShareRunCard
                seed={roomCode}
                seedLabel="ROOM"
                report={onlineRunReport}
                players={ownDisplayPlayers}
                lineup={self.lineup}
                stats={snapshot.selfResult.stats}
                mode={null}
                contextTags={['MULTIPLAYER', currentModePresentation.name]}
                language={$language}
                labels={{ champion: gameT('champion'), eliminated: gameT('eliminated'), placement: gameT('placement'), record: gameT('record'), maps: gameT('maps'), mvp: gameT('runMvp') }}
              />
            {/if}
            {#if myCampaign}
              <div class="campaign-grid">
                <article><small>{gameT('placement')}</small><strong>{translatePlacement($language, myCampaign.placement)}</strong></article>
                <article><small>{gameT('seriesWon')}</small><strong>{myCampaign.seriesWon}</strong></article>
                <article><small>{gameT('seriesLost')}</small><strong>{myCampaign.seriesLost}</strong></article>
                <article><small>{gameT('mapsWon')}</small><strong>{myCampaign.mapsWon}</strong></article>
                <article><small>{gameT('mapsLost')}</small><strong>{myCampaign.mapsLost}</strong></article>
                <article><small>{gameT('roundsWon')}</small><strong>{myCampaign.roundsWon}</strong></article>
                <article><small>{gameT('roundsLost')}</small><strong>{myCampaign.roundsLost}</strong></article>
              </div>
            {/if}
            {#if snapshot.selfResult && onlineRunReport && self}
              <section class="online-stats">
                <div class="section-heading"><div><h2>{gameT('majorMvp')}</h2></div></div>
                <MajorAwardsPanel awards={snapshot.tournament?.awards ?? null} language={$language} userTeamId={me?.id ?? null} onTeam={openOrganization} />
                <CollapsibleStats eyebrow="POST-MAJOR" title={gameT('stats')} language={$language}>
                  <RunStatsGrid stats={snapshot.selfResult.stats} language={$language} players={ownDisplayPlayers} />
                </CollapsibleStats>
              </section>
              <div class="result-actions online-result-actions"><button class="secondary" type="button" disabled={downloadingImage} on:click={downloadRunImage}>{gameT('downloadRunImage')}</button></div>
            {/if}
            {@render campaign()}
          {:else}
            {@render wholeMajor()}
          {/if}
        </section>
        {/if}
      {/if}
      {#if errorMessage && !matchLive}<p class="online-error" role="alert">{errorMessage}</p>{/if}
    </section>
  {/if}
{#if profileOf}<PublicProfileSheet serverUrl={getOnlineServerUrl()} userId={profileOf} language={$language} onClose={() => profileOf = null} />{/if}
</PageLayout>

{#if flight}
  {#key flight.id}
    <FlyingPick name={flight.name} source={flight.source} slot={flight.slot} onComplete={() => { flight = null; }} />
  {/key}
{/if}

{#if detailsPlayer && snapshot && snapshot.config.mode !== 'pro'}
  <PlayerDetailSheet
    player={detailsPlayer}
    mode={presentationMode}
    language={$language}
    draftComplete={Boolean(me?.ready) || (snake ? !snakeMyTurn || Boolean(snake.taken[detailsPlayer.id]) || self?.lineup.some((pick) => pick.playerId === detailsPlayer?.id) : false)}
    lineup={self?.lineup ?? []}
    playerLookup={(id) => playerById.get(id)}
    unlimitedRoles={freeRoles}
    allowDualRole={freeRoles}
    onConfirm={snake ? chooseSnakePlayer : choosePlayer}
    onClose={() => detailsPlayer = null}
  />
{/if}

<OrganizationRosterModal
  organization={selectedOrganizationView}
  isOpen={Boolean(selectedOrganizationView)}
  language={$language}
  showPlayerAwards={snapshot ? shouldShowPlayerAwards(presentationMode, 'game') : false}
  onClose={() => selectedOrganizationId = null}
/>

{#if boostModal}
  <Modal open title={t('boostTitle')} onClose={() => boostModal = null}>
    <div class="boost-modal">
      <p class="boost-coins"><AnimatedCoins value={boostModal.coins} language={$language} /></p>
      <div class="boost-finances">
        <span><small>{boostResultLabels($language).spent}</small><b>−{boostModal.spent.toLocaleString($language)} coins</b></span>
        <span><small>{boostResultLabels($language).earned}</small><b>+{boostModal.coins.toLocaleString($language)} coins</b></span>
        <span class:negative={boostModal.net < 0}><small>{boostResultLabels($language).net}</small><b>{boostModal.net >= 0 ? '+' : '−'}{Math.abs(boostModal.net).toLocaleString($language)} coins</b></span>
      </div>
      <p class="boost-lines">
        <span>{t('boostModalRuns').replace('{n}', String(boostModal.runs))}</span>
        <span>{t('boostModalTitles').replace('{n}', String(boostModal.titles))}</span>
        <span>{t('boostModalBest').replace('{p}', translatePlacement($language, boostModal.best))}</span>
      </p>
      <div class="boost-chips">
        {#each boostModal.placements as placement, index (index)}
          <span>{index + 1} · {translatePlacement($language, placement)}</span>
        {/each}
      </div>
      <p class="boost-meta-line">{t('boostStock').replace('{n}', String(boostModal.stock))} · {boost?.runsToday ?? 0}/{boost?.dailyCap ?? 50}</p>
    </div>
    <div slot="actions" class="notice-actions"><button class="primary" type="button" on:click={() => boostModal = null}>{t('close')}</button></div>
  </Modal>
{/if}

<style>
  .mode-description{color:var(--muted);font-size:.75rem;line-height:1.4}
  .online-room{padding:28px 0 70px}.online-room.match-live{padding:0}.match-live .waiting-panel{display:grid;place-content:center;gap:12px;height:100%;margin:0}.match-live .waiting-panel p{margin:0;color:var(--muted)}.match-live .timeline{margin:0}.online-unavailable{margin-top:50px;padding:30px}.online-unavailable h1{font-size:clamp(2.5rem,8vw,5rem)}.online-unavailable p{color:var(--muted)}.online-link{display:inline-flex;align-items:center;min-height:48px;margin-top:18px;padding:0 18px;text-decoration:none}.room-settings label,.pro-config label{display:grid;gap:7px}.room-settings label>span{color:var(--muted);font-size:.75rem;font-weight:800;text-transform:uppercase}.room-settings input,.room-settings select,.pro-config select{min-height:46px;padding:0 12px;border:1px solid var(--line);background:var(--surface-2);color:var(--text)}.room-input{text-transform:uppercase;letter-spacing:.2em}.online-error{padding:12px;border:1px solid var(--danger);color:#ff9b90}.online-header{display:flex;align-items:end;justify-content:space-between;gap:16px;margin-bottom:20px}.online-header-compact{justify-content:flex-end}.online-header h1{margin:5px 0 0;font-size:clamp(2.6rem,8vw,5rem)}.online-room-title{margin:6px 0 0;font:900 1.3rem var(--display);letter-spacing:.02em;text-transform:uppercase}.room-actions{display:flex;align-items:end;gap:12px}.room-code{display:grid;gap:5px;text-align:right}.room-code span{color:var(--muted);font-size:.75rem;text-transform:uppercase}.room-code button{padding:9px 12px;border:1px solid var(--accent);background:transparent;color:var(--accent);font-weight:900;letter-spacing:.17em}.leave-button{min-height:44px;padding:0 14px;font-size:.75rem}.leave-button.armed{border-color:var(--danger);color:var(--danger)}.lobby-grid{display:grid;gap:14px}.participants-panel,.room-settings{padding:20px}.participant-list{display:grid;gap:8px}.participant-list article{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;padding:10px;border:1px solid var(--line);background:var(--surface-2)}.participant-list article>span{display:grid;place-items:center;width:38px;height:38px;background:var(--accent);color:#0a0d08;font-weight:900}.participant-list strong,.participant-list small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.participant-list small{margin-top:2px;color:var(--muted)}.participant-meta{color:var(--accent);font-weight:800;letter-spacing:.04em}.participant-list b{color:var(--accent);font-size:.75rem}.participant-list .offline{opacity:.55}.room-settings{display:grid;gap:10px}.room-settings h2{margin:2px 0 7px}.draft-status{display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:14px}.draft-status div{padding:13px;border-right:1px solid var(--line)}.draft-status div:last-child{border-right:0}.draft-status span,.draft-status strong{display:block}.draft-status span{color:var(--muted);font-size:.75rem;text-transform:uppercase}.draft-status strong{margin-top:5px;color:var(--accent);font-size:1.3rem}.pro-config,.waiting-panel{margin-bottom:14px;padding:20px}.waiting-panel{text-align:center}.waiting-panel .scanner{margin:auto}.online-progress{margin-top:18px}.online-progress article{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin:8px 0}.online-progress article>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.online-progress article>b{font-size:.75rem;white-space:nowrap}.online-progress i{grid-column:1/-1;height:4px;background:var(--line)}.online-progress em{display:block;height:100%;background:var(--accent)}.pro-config>div{display:grid;gap:8px;margin:14px 0}.pro-config label{grid-template-columns:1fr 1fr;align-items:center}
  .secret-zone{display:grid;gap:12px;margin-bottom:14px;padding:20px;border-color:var(--accent-2)}.secret-zone .section-heading>strong{color:var(--accent-2);font-size:1.6rem}
  .online-major-screen{max-width:none;margin:24px auto 0}.online-stats{display:grid;gap:12px;margin:18px 0}.online-stats .section-heading h2{margin:6px 0 0;font-size:1.5rem}.major-tabs{margin-bottom:18px}.online-result-hero{position:relative;margin-top:18px;overflow:hidden}.online-result-hero>*{position:relative;z-index:1}.online-result-hero h1{animation:heroTitleIn 600ms var(--ease-out-strong) both}.online-result-hero.success::after{content:'';position:absolute;inset:0;z-index:0;background:radial-gradient(circle at 50% 100%,color-mix(in srgb,var(--accent) 55%,transparent),transparent 65%);opacity:0;animation:heroGlow 600ms var(--ease-out-soft) both;pointer-events:none}
  .collection-outcome .earned li,.collection-outcome .campaign-grid article{animation:offline-lineup-in var(--dur-reveal) var(--ease-out-strong) backwards;animation-delay:var(--lineup-delay,0ms)}.collection-outcome .earned li:nth-child(2),.collection-outcome .campaign-grid article:nth-child(2){--lineup-delay:60ms}.collection-outcome .earned li:nth-child(3),.collection-outcome .campaign-grid article:nth-child(3){--lineup-delay:120ms}.collection-outcome .earned li:nth-child(4){--lineup-delay:180ms}.collection-outcome .earned li:nth-child(5){--lineup-delay:240ms}.collection-outcome .earned li:nth-child(6){--lineup-delay:300ms}.collection-outcome .earned li:nth-child(7){--lineup-delay:360ms}.collection-outcome .earned li:nth-child(n+8){--lineup-delay:420ms}
  @keyframes heroTitleIn{from{clip-path:inset(0 100% 0 0);opacity:.4}to{clip-path:inset(0 -2% 0 0);opacity:1}}@keyframes heroGlow{0%{opacity:0}35%{opacity:1}100%{opacity:0}}
  @media (prefers-reduced-motion:reduce){.online-result-hero h1,.online-result-hero.success::after,.collection-outcome .earned li,.collection-outcome .campaign-grid article{animation:none}}
  .after-run{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px 0 18px}.after-run .online-link,.after-run button{display:inline-flex;align-items:center;justify-content:center;min-height:50px;margin-top:0;padding:0 20px;text-decoration:none}
  .live-board{display:grid;gap:12px;margin-top:6px}.live-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}.live-room{display:grid;gap:8px;align-content:start;padding:14px;border:1px solid var(--line);background:var(--surface-2)}.live-room.done{opacity:.75}.live-room header{display:flex;justify-content:space-between;gap:8px;color:var(--text);font:700 13px/1.2 var(--body)}.live-room header em{color:var(--muted);font-style:normal}.live-room ul{display:grid;gap:3px;margin:0;padding:0;list-style:none}.live-room li{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;background:var(--surface);font-size:.78rem}.live-room li.out{opacity:.45;text-decoration:line-through}.live-room li.champ{border:1px solid color-mix(in srgb,#d9a441 55%,var(--line));background:color-mix(in srgb,#d9a441 8%,var(--surface))}.live-empty{margin:0;color:var(--muted);font-size:.85rem}.row-link{padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-decoration-color:var(--accent);text-underline-offset:3px;cursor:pointer;min-height:0}.earned{display:grid;gap:8px;margin-bottom:14px}.earned h3{margin:0;color:var(--accent);font-size:1.3rem}.earned ul{display:grid;gap:4px;margin:0;padding:0;list-style:none}.earned li{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--surface-2);font-size:.8rem;text-transform:capitalize}.earned li b{color:var(--accent);white-space:nowrap}.earned li.total{border:1px solid color-mix(in srgb,#d9a441 55%,var(--line));background:color-mix(in srgb,#d9a441 8%,var(--surface-2));font-weight:900;text-transform:none}.earned .note{margin:0;color:var(--muted);font-size:.75rem}.queue-kind{display:inline-block;padding:1px 6px;border:1px solid var(--accent);color:var(--accent);font-size:.75rem;font-style:normal;font-weight:900;letter-spacing:.12em;vertical-align:middle}.snake-star,.snake-coach{display:grid;gap:12px}.snake-star-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;max-width:960px;margin:0 auto;width:100%}.snake-coach :global(.coach-draft){justify-items:center}.snake-coach :global(.coach-grid){max-width:820px;margin:0 auto}.snake-star-card{display:grid;animation:queueIn var(--dur-reveal) var(--ease-out-strong) both}.snake-star-card.blocked{opacity:.55}.star-pick{min-height:40px;width:100%;margin-top:8px;padding:0 10px;font-size:.75rem}.star-why{display:block;margin-top:6px;color:var(--muted);font-size:.75rem;line-height:1.35}.snake-style .style-required{margin:0}.online-room :global(.deck-bar){margin-bottom:14px}@media (prefers-reduced-motion:reduce){.snake-star-card{animation:none}}.queue-live{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:12px;min-height:64px;padding:12px 14px;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 7%,var(--surface-2));overflow:hidden;animation:queueIn var(--dur-ui) var(--ease-out-strong) both}.queue-text{display:grid;gap:3px;min-width:0}.queue-status{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.queue-meta{color:var(--muted);font-size:.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}/* O mesmo radar da home (`.scanner`), menor: um anel graduado com a varredura girando; nada de ponto separado. */.queue-radar{position:relative;flex:none;width:34px;height:34px;border:1px solid color-mix(in srgb,var(--accent) 55%,var(--line));border-radius:50%;background:repeating-radial-gradient(circle,transparent 0 5px,color-mix(in srgb,var(--accent) 22%,transparent) 6px 7px);overflow:hidden;transition:background var(--dur-ui) ease,border-color var(--dur-ui) ease}.queue-radar span{position:absolute;inset:50% 0 0 50%;background:conic-gradient(var(--accent),transparent 60deg);transform-origin:top left;animation:queueSweep 1.6s linear infinite}.queue-dots em{display:inline-block;font-style:normal;animation:queueDot 1.2s var(--ease-in-out-strong) infinite}.queue-dots em:nth-child(2){animation-delay:.2s}.queue-dots em:nth-child(3){animation-delay:.4s}.queue-count{display:inline-grid;overflow:hidden;vertical-align:bottom;line-height:1.15}.queue-count b{grid-area:1/1;color:var(--text);font-weight:900;font-variant-numeric:tabular-nums;animation:queueRoll var(--dur-ui) var(--ease-out-strong) both;transition:color var(--dur-ui) var(--ease-out-soft)}.queue-count.rose b{color:var(--accent)}.queue-live.matched .queue-radar{border-color:var(--accent);background:radial-gradient(circle,var(--accent) 0 30%,transparent 32%),repeating-radial-gradient(circle,transparent 0 5px,color-mix(in srgb,var(--accent) 22%,transparent) 6px 7px)}.queue-live.matched .queue-radar span{animation:none;opacity:0}.queue-live.matched .queue-status{color:var(--accent);animation:queueTextIn 320ms var(--ease-out-strong) both}.queue-live.matched::after{content:'';position:absolute;inset:0;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 24%,transparent);opacity:0;animation:queueFlash 320ms var(--ease-out-strong) both;pointer-events:none}@keyframes queueIn{from{transform:translateY(6px);opacity:0}}@keyframes queueSweep{to{transform:rotate(360deg)}}@keyframes queueDot{0%,20%{opacity:.2}50%{opacity:1}100%{opacity:.2}}@keyframes queueRoll{from{transform:translateY(100%);opacity:0}}@keyframes queueTextIn{from{clip-path:inset(0 100% 0 0);transform:translateY(20%)}to{clip-path:inset(0);transform:none}}@keyframes queueFlash{from{opacity:1}to{opacity:0}}
  @media (prefers-reduced-motion:reduce){.queue-live,.queue-radar span,.queue-dots em,.queue-count b,.queue-live.matched .queue-status,.queue-live.matched::after{animation:none}.queue-radar::before{opacity:.6}.queue-dots em{opacity:1}}
  .queue-warn{color:var(--accent-2)!important;font-weight:700}.queue-hint{color:var(--text)!important;font-size:.78rem!important;font-weight:700}.queue-hint.pair{color:var(--accent-2)!important}.competitive-badge{margin:0 0 10px;padding:8px 10px;border:1px dashed var(--line);color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}.competitive-badge.on{border:1px solid var(--accent);color:var(--accent)}@keyframes queuePulse{50%{opacity:.3}}.boost-switch-row{display:flex;align-items:center;gap:10px}.boost-switch-row small{color:var(--muted);font-size:.75rem;font-weight:700}.boost-done{margin:0;padding:10px 12px;border:1px solid var(--accent);background:color-mix(in srgb,var(--accent) 7%,var(--surface-2));color:var(--accent);font-weight:800;font-size:.8rem}
  .boost-modal{display:grid;gap:14px}.boost-coins{margin:0;color:var(--accent);font:900 2.6rem/1 var(--display);text-align:center}.boost-coins :global(small){font:800 .9rem var(--body);margin-left:6px;color:var(--muted)}.boost-finances{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.boost-finances span{display:grid;gap:5px;padding:10px;border:1px solid var(--line);background:var(--surface-2);text-align:center}.boost-finances small{color:var(--muted);font-size:.75rem;font-weight:800;text-transform:uppercase}.boost-finances b{font-size:.76rem;color:var(--text)}.boost-finances span:nth-child(2) b,.boost-finances span:nth-child(3) b{color:var(--accent)}.boost-finances span.negative b{color:var(--danger,#ff7063)}.boost-lines{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;margin:0}.boost-lines span{color:var(--text);font-weight:800;font-size:.82rem}.boost-chips{display:flex;flex-wrap:wrap;gap:6px}.boost-chips span{padding:3px 8px;border:1px solid var(--line);background:var(--surface-2);color:var(--muted);font-size:.75rem;font-weight:700}.boost-meta-line{margin:0;text-align:center;color:var(--muted);font-size:.75rem;font-weight:700}.notice-actions{display:grid;grid-template-columns:1fr}.notice-actions :global(button){min-height:46px}.presence-line{display:flex;align-items:center;gap:8px;margin:0;color:var(--muted);font:600 14px/1.2 var(--body)}.presence-line i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--accent);animation:queuePulse 1.6s ease-in-out infinite}
  @media(max-width:420px){.boost-finances{grid-template-columns:1fr}.boost-finances span{grid-template-columns:1fr auto;align-items:center;text-align:left}}
  .collection-toggle{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)}.collection-toggle .toggle-copy{display:grid;gap:3px;min-width:0}.collection-toggle strong{font:800 .75rem/1.2 var(--body);letter-spacing:.04em;text-transform:uppercase}.collection-toggle small{color:var(--muted);font-size:.75rem;line-height:1.35;text-transform:none}.collection-toggle small a{color:var(--accent)}
  .switch{display:inline-flex;align-items:center;gap:8px;padding:0;border:0;background:transparent;color:var(--muted);cursor:pointer}.switch em{min-width:26px;font:800 .75rem/1 var(--body);font-style:normal;letter-spacing:.03em;text-align:right;transition:color .18s ease}.switch i{position:relative;display:block;width:46px;height:26px;border:1px solid var(--line);border-radius:20px;background:var(--surface-2);transition:.18s ease}.switch i span{position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:var(--muted);transition:.18s ease}.switch[aria-checked="true"]{color:var(--accent)}.switch[aria-checked="true"] i{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,var(--surface-2))}.switch[aria-checked="true"] i span{left:23px;background:var(--accent);box-shadow:0 0 12px color-mix(in srgb,var(--accent) 60%,transparent)}.switch:disabled{opacity:.45;cursor:not-allowed}
  .team-badge-tag{display:inline-block;margin-left:6px;padding:1px 6px;border:1px solid var(--accent);color:var(--accent);font-size:.75rem;font-style:normal;font-weight:900;letter-spacing:.03em;vertical-align:middle}.collection-outcome{display:grid;gap:12px;margin-bottom:14px;padding:18px}.collection-outcome .secondary{display:inline-flex;align-items:center;min-height:50px;padding:0 20px;text-decoration:none}.awards-line{margin:0;color:var(--muted);font-size:.75rem}.awards-line span{color:var(--text);font-weight:800}
  @media(min-width:680px){.lobby-grid{grid-template-columns:1fr 1fr}}
  .online-room { padding: 18px 0 30px; }
  .online-room .style-block .segmented strong { font: 900 1.5rem/1 var(--display); }
  .online-room .style-block .segmented small { margin-top: 7px; font: 500 .9375rem/1.35 var(--body); }
  @media (min-width: 1100px) {
    .online-room .style-block .segmented button { min-height: 130px; padding: 22px; }
    .online-room .room-settings { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-content: start; gap: 16px 14px; }
    .online-room .room-settings > h2, .online-room .room-settings > .primary { grid-column: 1 / -1; }
    .online-room .room-settings label { align-content: start; margin: 0; }
  }
  /* Below the sticky navbar and wallet bar; on phones the page nav sits at the bottom. */
  @media(max-width:720px){.online-room{padding:8px 0 40px}.after-run>*{flex:1 1 160px}.switch i{width:50px;height:28px}.switch i span{width:20px;height:20px}.switch[aria-checked="true"] i span{left:25px}.live-board{padding:14px}.collection-outcome{padding:14px}.online-link{justify-content:center}}
  /* Home do celular: o hero não pode comer a dobra — BUSCAR PARTIDA (a ação) tem que aparecer junto dele. */
  @media(max-width:720px){.draft-status.snake-picking{display:none}}@media(max-width:679px){.pro-config label{grid-template-columns:1fr}.online-header{align-items:start;flex-direction:column}.room-code{text-align:left}.draft-status{grid-template-columns:repeat(3,minmax(0,1fr))}.draft-status div{padding:9px 8px;border-right:1px solid var(--line)}.draft-status div:last-child{border-right:0}.draft-status span{font-size:.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}.draft-status strong{font-size:1rem}.online-major-screen{margin-top:8px}.major-tabs{position:sticky;z-index:8;top:6px;margin-bottom:8px;padding:3px;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(8px)}.major-tabs :global(.segmented-control button){min-height:44px}.online-major-screen>.timeline{margin-top:8px}}
  .screen-kicker{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.organization-link{min-width:0;padding:0;border:0;color:inherit;background:transparent;font:inherit;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.organization-link:hover,.organization-link:focus-visible{color:var(--accent);text-decoration:underline;text-underline-offset:3px}.timeline-match{cursor:default}.timeline-match:hover{background:transparent}.timeline-expand{padding:4px 7px;border:1px solid transparent;color:inherit;background:transparent;font-weight:900;cursor:pointer}.timeline-expand:hover,.timeline-expand:focus-visible{border-color:currentColor}.online-result-actions{width:min(540px,100%);margin:0 auto 24px}.online-result-actions button{width:100%}
  .online-map-selection{display:grid;gap:14px;margin-bottom:14px;padding:20px}.online-map-selection .section-heading>strong{color:var(--accent);font-size:1.6rem}.online-map-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:7px}.online-map-grid button{display:grid;gap:4px;padding:12px;border:1px solid var(--line);color:var(--text);background:var(--surface-2);text-align:left;cursor:pointer}.online-map-grid button.selected{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}.online-map-grid button:disabled{opacity:.38;cursor:not-allowed}.online-map-grid span,.online-map-grid small{color:var(--muted);font-size:.75rem}
  /* Entrada: os dois jeitos de jogar online lado a lado. */
  .gate{display:grid;gap:14px;padding:4px 0 32px}.gate-top{display:flex;align-items:end;justify-content:space-between;gap:8px 24px;flex-wrap:wrap}.gate-top h1{margin:0;font:900 clamp(32px,3.3vw,58px)/.95 var(--display)}
  .lanes{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);align-items:stretch;gap:14px;min-height:min(780px,calc(100dvh - 330px))}.lane{display:grid;grid-template-rows:minmax(132px,1fr);align-content:end;gap:16px;min-width:0;padding-bottom:18px;border:1px solid var(--line);background:var(--surface);scroll-margin-top:84px}
  .banner{position:relative;display:grid;align-content:end;gap:6px;min-height:132px;overflow:hidden;container-type:size;padding:18px 20px;background-color:#0b0f12;background-position:center;background-size:cover}.banner h2{margin:0;color:#fff;font:900 clamp(34px,3vw,54px)/.92 var(--display)}.banner p{max-width:62ch;margin:0;color:#dbe3e7;font:500 15px/1.4 var(--body)}
  .packs{position:absolute;right:20px;bottom:50%;display:flex;align-items:center;translate:0 50%}.packs :global(.case){width:min(20cqw,58cqh);height:auto;aspect-ratio:128/122;margin:0 -8px}.packs :global(.case.lg){width:min(28cqw,86cqh)}
  .perks{display:grid;grid-template-columns:1fr 1fr;gap:0 28px;margin:0;padding:0 20px;list-style:none}.perks li{display:grid;align-content:start;gap:5px;padding:14px 0;border-bottom:1px solid var(--line)}.perks strong{font:900 25px/1 var(--display);text-transform:uppercase}.perks span{color:var(--muted);font:500 15px/1.4 var(--body)}
  .sign-in{display:flex;align-items:center;gap:12px 18px;flex-wrap:wrap;padding:4px 20px 0}.sign-in .online-link{min-width:min(100%,320px);min-height:60px;margin:0;justify-content:center}.sign-in small{color:var(--muted);font:500 14px/1.4 var(--body)}
  .who{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0;padding:0 20px;font:500 15px/1.4 var(--body)}.who span{color:var(--muted)}.who strong{color:var(--text);font:700 1em/1.4 var(--body)}.who a{flex:none;color:var(--muted);text-underline-offset:4px}.who a:hover{color:var(--accent)}
  .play{display:grid;align-content:start;gap:12px;padding:0 20px}.play h3{margin:0 0 5px;font:900 28px/1 var(--display);text-transform:uppercase}.play h3 label{cursor:pointer}.play p{margin:0;color:var(--muted);font:500 15px/1.4 var(--body)}.play>.primary{width:100%;min-height:60px;margin:0;justify-content:center}.play+.play{padding-top:16px;border-top:1px solid var(--line)}
  .pair-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px 0;padding-top:16px;border-top:1px solid var(--line)}.pair-row .play{grid-template-rows:1fr auto}.pair-row .play+.play{padding-top:0;border-top:0;border-left:1px solid var(--line)}.play.small h3{font-size:24px}.play .secondary{min-height:48px;width:100%}.solo-buttons{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .names{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0 20px 16px;border-bottom:1px solid var(--line)}.names p{grid-column:1/-1;margin:0;color:var(--muted);font:500 14px/1.4 var(--body)}.names label{display:grid;gap:7px}.names span{color:var(--muted);font:600 14px/1.2 var(--body)}.names input,.code-row input{width:100%;min-height:50px;padding:0 14px;border:1px solid color-mix(in srgb,var(--muted) 45%,var(--line));background:var(--surface-2);color:var(--text);font:600 16px/1 var(--body)}
  .code-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}.code-row .room-input{font:900 26px/1 var(--display)}.code-row .secondary{width:auto;min-width:110px;margin:0}.lane>.online-error{margin:0 20px}
  .live-board h2{margin:0;font:900 25px/1 var(--display)}.live-board h2 b{margin-left:6px;color:var(--accent)}
  @media(min-width:1001px) and (max-height:840px){.gate{gap:8px}.gate-top h1{font-size:32px}.lanes{min-height:calc(100dvh - 232px)}.lane{grid-template-rows:minmax(84px,1fr);gap:10px;padding-bottom:12px}.banner{min-height:84px;padding:10px 20px}.banner h2{font-size:32px}.banner p{font-size:14px}.perks li{padding:8px 0}.perks strong{font-size:21px}.perks span,.play p{font-size:14px;line-height:1.3}.names{padding-bottom:10px;gap:8px 12px}.names input,.code-row input{min-height:42px}.play{gap:8px}.play h3{margin-bottom:3px;font-size:23px}.play+.play,.pair-row{padding-top:10px}.play>.primary,.sign-in .online-link{min-height:46px}.play .secondary{min-height:42px}}
  @media(max-width:1000px){.lanes{grid-template-columns:minmax(0,1fr)}}
  @media(max-width:720px){.gate-top .presence-line{display:none}.gate{gap:10px;padding:10px 0 24px}.gate-top h1{font-size:30px}.lane{gap:12px;padding-bottom:14px;scroll-margin-top:72px}.lanes{min-height:0}.lane{grid-template-rows:auto}.banner{min-height:92px;padding:12px 14px;container-type:normal}.packs{display:none}.sign-in .online-link{width:100%}.banner h2{font-size:32px}.banner p{font-size:14px}.perks{grid-template-columns:minmax(0,1fr);padding:0 14px}.perks li{padding:9px 0}.perks strong{font-size:21px}.perks span{font-size:14px}.sign-in,.who,.play{padding-inline:14px}.names{gap:8px;padding:0 14px 12px}.pair-row .play+.play{padding-top:14px;border-top:1px solid var(--line);border-left:0}.play p{font-size:14px}.play h3{font-size:24px}.lane>.online-error{margin:0 14px}}
</style>
