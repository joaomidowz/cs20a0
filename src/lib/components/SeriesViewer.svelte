<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import RoundFeed from '$lib/components/RoundFeed.svelte';
  import RoundDetailSheet from '$lib/components/RoundDetailSheet.svelte';
  import RoundStrip from '$lib/components/RoundStrip.svelte';
  import RoundFlash from '$lib/components/live/RoundFlash.svelte';
  import OfflineRoundMoment from '$lib/components/OfflineRoundMoment.svelte';
  import { translate, translateTeamName } from '$lib/game/i18n';
  import { countPistols, getMapHeadline } from '$lib/game/roundPresentation';
  import { LAST_ROUND_FEED_FACTOR, getCommittedRounds, getDecidedMaps, getVisibleMapScore, isSeriesVisuallyStarted, shouldCommitInstantly } from '$lib/game/seriesPresentation';
  import { getMapName } from '$lib/game/maps';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import { playGameSound } from '$lib/game/offlineAudio';
  import type { Language, RoundDetail, SeriesResult } from '$lib/game/types';
  import type { RoundInspection } from './round-inspection';

  export let series: SeriesResult;
  export let delay = 1500;
  export let auto = false;
  export let controlled = false;
  export let controlledActiveMap = 0;
  export let controlledVisibleRounds = 0;
  export let controlledStarted = false;
  export let controlledFinished = false;
  export let language: Language = 'en';
  /** Round details of the live map when they arrive separately from `series` (online snapshots send a rolling window). */
  export let liveDetails: RoundDetail[] | null = null;
  /** Simple mode: the round strip and the result stay, the kill feed goes away. */
  export let simpleFeed = false;
  /** Opt-in from the offline campaign only. Online/Sandbox retain their existing presentation. */
  export let offlineEffects = false;
  /** Kill feed pacing in controlled mode (ms per round). */
  export let controlledDelay = 1500;
  /** Carreira de Jogador: com true, o slot "decision" ocupa o lugar do kill feed (a call do round decisivo). */
  export let decisionOpen = false;
  /** Opt-in: partida de tamanho fixo. Cada parte tem o seu lugar reservado e ocupa a altura de quem a contém, então
   *  nada muda de posição entre round, decisão, resultado, fim do mapa e fim da série. */
  export let fixed = false;
  export let interactiveTeamId: string | null = null;
  export let interactiveTeamIds: string[] = [];
  /** Optional campaign label such as "Stage 2 · MD1". Other consumers retain the historical phase label. */
  export let phaseLabel: string | null = null;
  /** Custom name for the user's org (Dinastia); undefined keeps the translated default. */
  export let userTeamName: string | undefined = undefined;
  export let labels: {
    start: string;
    skip: string;
    round: string;
    live: string;
    map?: string;
    final?: string;
    waiting?: string;
    pending?: string;
    inProgress?: string;
    mapInProgress?: string;
    veto?: string;
    ban?: string;
    pick?: string;
    decider?: string;
    notPlayed?: string;
    mapStart?: string;
  };
  export let onComplete: () => void = () => {};
  export let onTeamHover: (teamId: string) => void = () => {};
  export let onTeamHoverEnd: () => void = () => {};
  export let onTeamClick: (teamId: string) => void = () => {};
  export let onOrgClick: () => void = () => {};
  /** O kill feed de um round terminou de tocar (mapa, round) — a Carreira de Jogador espera isso pra mostrar a call. */
  export let onRoundResolved: (map: number, round: number) => void = () => {};

  let activeMap = 0;
  let visibleRounds = 0;
  let started = false;
  let finished = false;
  let runId = 0;
  let pendingTimeout: number | null = null;
  let resolvePendingWait: ((skipped: boolean) => void) | null = null;
  /** Last round whose kill feed finished playing (per map), reported by RoundFeed. */
  let resolved = { map: -1, round: 0 };
  /** Último estado observado: cues e entrada do placar só disparam em transições vistas ao vivo, nunca na montagem (replay/hidratação). */
  let momentBaseline: { seriesId: string; finished: boolean; mapKey: string } | null = null;
  /** A série terminou enquanto o viewer estava aberto (dá entrada ao placar final). */
  let seriesJustDecided = false;
  let mobileViewer = false;
  let inspectedRound: RoundInspection | null = null;
  let inspectionTrigger: HTMLElement | null = null;

  onMount(() => {
    const media = window.matchMedia('(max-width: 679px)');
    const syncMobile = () => {
      mobileViewer = media.matches;
      if (!mobileViewer) inspectedRound = null;
    };
    syncMobile();
    media.addEventListener('change', syncMobile);
    return () => media.removeEventListener('change', syncMobile);
  });

  function inspectRound(inspection: RoundInspection, trigger: HTMLElement) {
    inspectedRound = inspection;
    inspectionTrigger = trigger;
  }

  const wait = (ms: number) => new Promise<boolean>((resolve) => {
    resolvePendingWait = resolve;
    pendingTimeout = window.setTimeout(() => {
      pendingTimeout = null;
      resolvePendingWait = null;
      resolve(false);
    }, ms);
  });
  $: displayActiveMap = controlled ? controlledActiveMap : activeMap;
  $: displayVisibleRounds = controlled ? controlledVisibleRounds : visibleRounds;
  $: displayFinished = controlled ? controlledFinished : finished;
  $: displayStarted = isSeriesVisuallyStarted({
    controlled,
    controlledStarted,
    started,
    auto,
    finished: displayFinished
  });
  $: currentMap = series.maps[displayActiveMap];
  // The map only reads as finished once its last round was committed (the feed of that round played out).
  $: currentMapFinished = Boolean(currentMap && committedRounds >= currentMap.rounds.length && currentMap.rounds.length > 0 && currentMap.winnerId);
  $: currentDetails = liveDetails ?? currentMap?.details ?? null;
  $: feedDelay = controlled ? controlledDelay : delay;
  // The last round of a map plays slower so its whole kill feed is seen before the map closes.
  $: roundFeedDelay = currentMap && currentMap.winnerId && displayVisibleRounds >= currentMap.rounds.length ? feedDelay * LAST_ROUND_FEED_FACTOR : feedDelay;
  $: liveDetail = displayVisibleRounds > 0 ? currentDetails?.find((detail) => detail?.number === displayVisibleRounds) ?? null : null;
  // The revealed round stays in progress (score, strip and ending unchanged) until its kill feed resolves it.
  $: instantCommit = shouldCommitInstantly({ delay: feedDelay });
  // No tamanho fixo o mapa continua na tela depois da série: aí todos os rounds já contam, mesmo sem o feed do último.
  $: committedRounds = fixed && displayFinished ? displayVisibleRounds : getCommittedRounds(displayVisibleRounds, resolved.map === displayActiveMap ? resolved.round : 0, Boolean(liveDetail?.kills.length), instantCommit);
  $: roundInProgress = displayStarted && committedRounds < displayVisibleRounds;
  $: committedDetail = committedRounds > 0 ? currentDetails?.find((detail) => detail?.number === committedRounds) ?? null : null;
  $: currentRound = committedRounds > 0 ? currentMap?.rounds[committedRounds - 1] : null;
  $: currentMapScore = currentMap ? getVisibleMapScore(currentMap, currentRound, {
    isComplete: displayFinished || currentMapFinished,
    isLive: displayStarted
  }) : null;
  $: visibleMaps = series.maps.slice(0, displayActiveMap + (currentMap && displayVisibleRounds >= currentMap.rounds.length ? 1 : 0));
  // Bans are never shown: only the maps that will actually be played.
  $: decidedMaps = getDecidedMaps(series);
  $: shownScore = currentMapScore ?? { a: 0, b: 0 };
  /** No celular o nome tem uma coluna estreita: a letra diminui até a maior palavra caber inteira. */
  const longestWord = (name: string) => Math.max(...name.split(/\s+/).map((word) => word.length), 1);
  $: shownMapId = currentMap?.mapId ?? decidedMaps[displayActiveMap]?.mapId;
  $: visibleRoundScores = currentMap ? currentMap.rounds.slice(0, committedRounds) : [];
  $: roundTicks = visibleRoundScores.map((round, index) => {
    const before = index > 0 ? visibleRoundScores[index - 1] : { a: 0, b: 0 };
    return round.a > before.a ? 'a' : 'b';
  });
  $: lastRoundWinner = roundTicks.length ? roundTicks[roundTicks.length - 1] : null;
  $: userIsA = series.teamA.isUser ? true : series.teamB.isUser ? false : null;
  $: teamNames = { a: translateTeamName(language, series.teamA.name, userTeamName), b: translateTeamName(language, series.teamB.name, userTeamName) };
  $: headline = currentMap && currentMapFinished ? getMapHeadline({ ...currentMap, details: currentDetails ?? currentMap.details }, teamNames, language) : null;
  $: inOvertime = Boolean(displayStarted && !displayFinished && !currentMapFinished && currentMapScore && (currentRound?.overtime || (currentMapScore.a >= 12 && currentMapScore.b >= 12)));
  $: mapStates = decidedMaps.map((decided) => {
    const index = series.maps.findIndex((map) => map.mapId === decided.mapId);
    if (displayFinished) return decided.result ? labels.final ?? 'FINAL' : labels.notPlayed ?? 'Não disputado';
    if (index >= 0 && index < displayActiveMap) return labels.final ?? 'FINAL';
    if (index === displayActiveMap && displayStarted) return currentMapFinished ? labels.final ?? 'FINAL' : `${labels.live} · ${labels.round} ${displayVisibleRounds}`;
    return labels.pending ?? 'A disputar';
  });
  $: mapScore = (decided: (typeof decidedMaps)[number]) => {
    const index = series.maps.findIndex((map) => map.mapId === decided.mapId);
    if (index < 0) return null;
    if (displayFinished || index < displayActiveMap) return { a: series.maps[index].scoreA, b: series.maps[index].scoreB, done: true };
    if (index === displayActiveMap && displayStarted && currentMapScore) return { a: currentMapScore.a, b: currentMapScore.b, done: currentMapFinished };
    return null;
  };
  $: visibleScoreA = visibleMaps.filter((map) => map.winnerId === series.teamA.id).length;
  $: visibleScoreB = visibleMaps.filter((map) => map.winnerId === series.teamB.id).length;
  $: mapsLabel = language === 'en' ? 'MAPS' : 'MAPAS';
  $: userTeamId = userIsA === null ? null : userIsA ? series.teamA.id : series.teamB.id;
  $: observeMoments(series.id, displayFinished, currentMapFinished ? `${displayActiveMap}:${currentMap?.winnerId ?? ''}` : '', currentMapFinished ? currentMap?.winnerId ?? null : null, userTeamId);
  $: if (!controlled && auto && !started && !finished) void play();

  async function play() {
    if (controlled || started || finished) return;
    started = true;
    const thisRun = ++runId;
    for (let mapIndex = activeMap; mapIndex < series.maps.length; mapIndex += 1) {
      activeMap = mapIndex;
      visibleRounds = 0;
      const rounds = series.maps[mapIndex].rounds;
      while (visibleRounds < rounds.length && thisRun === runId) {
        const skipped = await wait(delay);
        if (thisRun !== runId) return;
        if (skipped) continue;
        visibleRounds += 1;
      }
      if (thisRun !== runId) return;
      // Let the last round's kill feed play out before the map closes (and before the next map starts).
      if (series.maps[mapIndex].details?.length && delay >= 400) await wait(delay * LAST_ROUND_FEED_FACTOR);
      if (thisRun !== runId) return;
      if (mapIndex < series.maps.length - 1) await wait(Math.min(900, delay));
    }
    if (thisRun !== runId) return;
    finished = true;
    started = false;
    onComplete();
  }

  /** Toca mapWon/mapLost e seriesWon/seriesLost só para a série do próprio jogador (offlineEffects) e só quando o estado muda durante a visualização. */
  function observeMoments(seriesId: string, finishedNow: boolean, mapKey: string, mapWinnerId: string | null, myTeamId: string | null) {
    const previous = momentBaseline;
    momentBaseline = { seriesId, finished: finishedNow, mapKey };
    // Sem baseline (montagem) ou troca de série: só registra o estado atual, sem som nem entrada.
    if (!previous || previous.seriesId !== seriesId) {
      seriesJustDecided = false;
      return;
    }
    if (finishedNow && !previous.finished) {
      seriesJustDecided = true;
      // Se o último mapa e a série fecham no mesmo tick, o cue da série prevalece.
      if (offlineEffects && myTeamId) playGameSound(series.winnerId === myTeamId ? 'seriesWon' : 'seriesLost');
      return;
    }
    if (mapKey && mapKey !== previous.mapKey && !finishedNow && offlineEffects && myTeamId && mapWinnerId) {
      playGameSound(mapWinnerId === myTeamId ? 'mapWon' : 'mapLost');
    }
  }

  function handleRoundResolved(round: number) {
    resolved = { map: displayActiveMap, round };
    onRoundResolved(displayActiveMap, round);
  }

  function skipMap() {
    if (controlled || !currentMap) return;
    visibleRounds = currentMap.rounds.length;
    if (pendingTimeout !== null) window.clearTimeout(pendingTimeout);
    pendingTimeout = null;
    const resolve = resolvePendingWait;
    resolvePendingWait = null;
    resolve?.(true);
  }

  function isInteractiveTeam(teamId: string) {
    return interactiveTeamId === teamId || interactiveTeamIds.includes(teamId);
  }

  function handleTeamHover(teamId: string) {
    if (isInteractiveTeam(teamId)) onTeamHover(teamId);
  }

  function handleTeamClick(teamId: string) {
    if (isInteractiveTeam(teamId)) onTeamClick(teamId);
  }

  function activateTeam(teamId: string, isUser = false) {
    if (isInteractiveTeam(teamId)) handleTeamClick(teamId);
    else if (isUser) onOrgClick();
  }

  function vetoTeamName(teamId: string | null) {
    if (teamId === series.teamA.id) return translateTeamName(language, series.teamA.name, userTeamName);
    if (teamId === series.teamB.id) return translateTeamName(language, series.teamB.name, userTeamName);
    return labels.decider ?? 'Decider';
  }

  onDestroy(() => {
    runId += 1;
    if (pendingTimeout !== null) window.clearTimeout(pendingTimeout);
    resolvePendingWait?.(true);
  });
</script>

<section class="series panel" class:fixed>
  {#if fixed}
    <header class="fixed-top">
      <span class="eyebrow">{phaseLabel ?? `${series.phase.toUpperCase()} · MD${series.bestOf}`}</span>
      <strong>{getMapName(shownMapId, displayActiveMap + 1, labels.map ?? 'Mapa')}</strong>
      <span class="fixed-maps">{mapsLabel} <b class:decided={seriesJustDecided}>{displayFinished ? series.scoreA : visibleScoreA} - {displayFinished ? series.scoreB : visibleScoreB}</b></span>
    </header>
  {:else}
  <div class="series-header">
    <div>
      <span class="eyebrow">{phaseLabel ?? `${series.phase.toUpperCase()} · MD${series.bestOf}`}</span>
      <h2 class="series-teams">
        <button
          type="button"
          class:team-link={isInteractiveTeam(series.teamA.id) || series.teamA.isUser}
          disabled={!isInteractiveTeam(series.teamA.id) && !series.teamA.isUser}
          on:mouseenter={() => handleTeamHover(series.teamA.id)}
          on:mouseleave={onTeamHoverEnd}
          on:click={() => activateTeam(series.teamA.id, series.teamA.isUser)}
        >
          {translateTeamName(language, series.teamA.name, userTeamName)}
        </button>
        <span>vs</span>
        <button
          type="button"
          class:team-link={isInteractiveTeam(series.teamB.id) || series.teamB.isUser}
          disabled={!isInteractiveTeam(series.teamB.id) && !series.teamB.isUser}
          on:mouseenter={() => handleTeamHover(series.teamB.id)}
          on:mouseleave={onTeamHoverEnd}
          on:click={() => activateTeam(series.teamB.id, series.teamB.isUser)}
        >
          {translateTeamName(language, series.teamB.name, userTeamName)}
        </button>
      </h2>
      {#if displayStarted && !displayFinished}
        <div class="mobile-series-live">
          <span><i></i>{labels.live}</span>
          <b>MD{series.bestOf}</b>
          <strong>{mapsLabel} {visibleScoreA}-{visibleScoreB}</strong>
          <small>{getMapName(currentMap?.mapId, currentMap?.map ?? displayActiveMap + 1, labels.map ?? 'Mapa')} · R{displayVisibleRounds}</small>
        </div>
      {/if}
    </div>
    {#if displayFinished}
      <div class="series-score" class:decided={seriesJustDecided}>{series.scoreA} : {series.scoreB}</div>
    {:else if displayStarted}
      <div class="series-status live">
        <span><i></i>{labels.live}</span>
        <strong>{getMapName(currentMap?.mapId, currentMap?.map ?? activeMap + 1, labels.map ?? 'Mapa')}</strong>
        <b>{visibleScoreA} - {visibleScoreB}</b>
      </div>
    {:else}
      <div class="series-status">{displayStarted ? labels.inProgress ?? 'Em andamento' : labels.pending ?? 'A disputar'}</div>
    {/if}
  </div>
  {/if}

  {#if fixed || (displayStarted && !displayFinished && currentMap && currentMapScore)}
    <div class="live-map">
      {#if mapImageSrc(shownMapId)}<i class="map-art live-map-art" style={`background-image:url(${mapImageSrc(shownMapId)})`} aria-hidden="true"></i>{/if}
      <div class="live-map-score">
        {#if fixed}
          <button type="button" class="fixed-team" class:mine={series.teamA.isUser} class:long={teamNames.a.length > 14} style={`--word:${longestWord(teamNames.a)}`} disabled={!isInteractiveTeam(series.teamA.id) && !series.teamA.isUser} on:click={() => activateTeam(series.teamA.id, series.teamA.isUser)}>{teamNames.a}</button>
        {:else}
          <span class:mine={series.teamA.isUser}>{teamNames.a}</span>
        {/if}
        {#key shownScore.a}<b class:offline-score={offlineEffects && lastRoundWinner === 'a'} class:leading={shownScore.a > shownScore.b}>{shownScore.a}</b>{/key}
        <i>:</i>
        {#key shownScore.b}<b class:offline-score={offlineEffects && lastRoundWinner === 'b'} class:leading={shownScore.b > shownScore.a}>{shownScore.b}</b>{/key}
        {#if fixed}
          <button type="button" class="fixed-team" class:mine={series.teamB.isUser} class:long={teamNames.b.length > 14} style={`--word:${longestWord(teamNames.b)}`} disabled={!isInteractiveTeam(series.teamB.id) && !series.teamB.isUser} on:click={() => activateTeam(series.teamB.id, series.teamB.isUser)}>{teamNames.b}</button>
        {:else}
          <span class:mine={series.teamB.isUser}>{teamNames.b}</span>
        {/if}
      </div>
      <div class="moment-slot" class:closed={Boolean(headline)}>
        {#if offlineEffects}
          <OfflineRoundMoment seriesId={series.id} map={displayActiveMap} round={committedRounds} detail={committedDetail} {language} {userIsA} />
        {:else}
          <RoundFlash detail={committedDetail} cursor={`${series.id}:${displayActiveMap}:${committedRounds}`} {language} {userIsA} />
        {/if}
        {#if inOvertime}<strong class="ot-alert" role="status">⚠ OVERTIME · {shownScore.a}-{shownScore.b}</strong>{/if}
        {#if headline}<strong class="map-headline {headline.kind}" class:mine={userIsA !== null && (headline.side === 'a') === userIsA} role="status">{headline.text}</strong>{/if}
      </div>
      <div class="strip-slot" class:long={visibleRoundScores.length > 24} style={`--strip-cols:${Math.max(12, Math.ceil(visibleRoundScores.length / 2))}`}><RoundStrip rounds={visibleRoundScores} details={currentDetails ?? undefined} {userIsA} {language} {teamNames} onInspect={mobileViewer ? inspectRound : undefined} /></div>
      <small class="round-status" class:in-progress={roundInProgress}>{currentMap && currentMapFinished ? `${getMapName(currentMap.mapId, currentMap.map, labels.map ?? 'Mapa')} · ${labels.final ?? 'FINAL'}${currentMap.overtime ? ' · OT' : ''}` : roundInProgress ? `${labels.round} ${displayVisibleRounds} · ${translate(language, 'roundInProgress')}` : lastRoundWinner ? `${labels.round} ${committedRounds} · ${lastRoundWinner === 'a' ? teamNames.a : teamNames.b}` : labels.mapStart ?? getMapName(shownMapId, displayActiveMap + 1, labels.map ?? 'Mapa')}</small>
      <div class="stage-slot" data-lance>
        {#if decisionOpen}
          <slot name="decision" />
        {:else if currentDetails?.length && displayVisibleRounds > 0}
          <RoundFeed details={currentDetails} visibleRounds={displayVisibleRounds} {userIsA} delay={roundFeedDelay} {language} {teamNames} score={shownScore} onInspect={mobileViewer ? inspectRound : undefined} onRoundResolved={handleRoundResolved} simple={simpleFeed} />
        {/if}
      </div>
    </div>
  {/if}

  {#if inspectedRound}
    <RoundDetailSheet inspection={inspectedRound} trigger={inspectionTrigger} {userIsA} {language} {teamNames} onClose={() => inspectedRound = null} />
  {/if}

  {#if decidedMaps.length}
    <div class="decided-map-list">
      {#each decidedMaps as decided, index (decided.mapId)}
        {@const score = mapScore(decided)}
        {@const mapIndex = series.maps.findIndex((map) => map.mapId === decided.mapId)}
        {@const isLive = mapIndex === displayActiveMap && displayStarted && !displayFinished}
        {@const pistols = score?.done && decided.result?.details?.length ? countPistols(decided.result.details) : null}
        <article style="--i:{index}" class:live={isLive} class:not-played={displayFinished && !decided.result} class:user-pick={Boolean(decided.teamId) && (decided.teamId === series.teamA.id ? series.teamA.isUser : series.teamB.isUser)}>
          {#if mapImageSrc(decided.mapId)}<i class="map-art" style={`background-image:url(${mapImageSrc(decided.mapId)})`} aria-hidden="true"></i>{/if}
          <div>
            <small>{decided.action === 'decider' ? labels.decider ?? 'Decider' : `${labels.pick ?? 'Pick'} · ${vetoTeamName(decided.teamId)}`}</small>
            <strong>{getMapName(decided.mapId)}</strong>
            <span>{mapStates[index]}</span>
            {#if pistols}<small class="map-extra">{translate(language, 'pistols')} {pistols.a}–{pistols.b}{decided.result?.comeback ? ` · ${translate(language, 'comeback')}` : ''}</small>{/if}
          </div>
          {#if score}
            <b class:won={score.done && ((score.a > score.b && series.teamA.isUser) || (score.b > score.a && series.teamB.isUser))} class:lostmap={score.done && ((score.a < score.b && series.teamA.isUser) || (score.b < score.a && series.teamB.isUser))}>{score.a} : {score.b}</b>
          {:else}
            <b class="muted">— : —</b>
          {/if}
          {#if decided.result?.overtime && (score?.done)}<em class="ot">OT</em>{/if}
        </article>
      {/each}
    </div>
  {:else if fixed}
    <div class="decided-map-list" aria-hidden="true"></div>
  {:else}
    {#key `${displayActiveMap}:${displayVisibleRounds}:${displayStarted}:${displayFinished}`}
      <div class="map-list">
        {#each series.maps.slice(0, displayFinished ? series.maps.length : displayActiveMap + 1) as map, index}
          {@const isPast = index < displayActiveMap || displayFinished}
          <article class="map-row" class:live={index === displayActiveMap && displayStarted}>
            <div>
              <strong>{getMapName(map.mapId, map.map, labels.map ?? 'Mapa')}</strong>
              <small>{isPast || (index === displayActiveMap && currentMapFinished) ? labels.final ?? 'FINAL' : index === displayActiveMap && displayStarted ? `${labels.mapInProgress ?? 'Mapa em progresso'} · ${labels.round} ${displayVisibleRounds}` : labels.pending ?? labels.waiting ?? 'A disputar'}</small>
            </div>
            {#if isPast}
              <div class="map-score"><b>{map.scoreA}</b><span>:</span><b>{map.scoreB}</b></div>
            {:else if index === displayActiveMap && currentMapScore}
              <div class="map-score"><b>{currentMapScore.a}</b><span>:</span><b>{currentMapScore.b}</b></div>
            {:else}
              <span class="map-pending">{labels.pending ?? 'A disputar'}</span>
            {/if}
          </article>
        {/each}
      </div>
    {/key}
  {/if}

  {#if !controlled && !started && !finished}
    <button class="primary wide" type="button" on:click={play}>{labels.start}</button>
  {:else if !controlled && started}
    <button class="secondary wide" type="button" disabled={visibleRounds >= (currentMap?.rounds.length ?? 0)} on:click={skipMap}>{labels.skip}</button>
  {/if}
</section>

<style>
  .live-map-score b.offline-score { animation: offline-score-lock .42s var(--ease-out-strong); }
  /* Placar final: entra uma única vez, só quando a série termina com o viewer aberto (momento raro, pode durar 600 ms). */
  .series-score.decided{animation:offline-score-lock .6s var(--ease-out-strong) both}
  @keyframes offline-score-lock { from { transform: translateY(-6px) scale(1.16); color: var(--accent); } to { transform: none; } }
  @media (prefers-reduced-motion:reduce) { .live-map-score b.offline-score { animation:none; } }
  .live-map{position:relative;isolation:isolate;overflow:hidden;display:grid;gap:10px;margin-top:18px;padding:16px;border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));background:color-mix(in srgb,var(--accent) 6%,var(--surface-2))}
/* Arte do mapa que está rodando (2026-10-06), bem escurecida para o placar, o feed e os números lerem por cima. */
.live-map-art{position:absolute;inset:0;z-index:-1;background-size:cover;background-position:center 35%;opacity:.22}
.live-map-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgb(0 0 0/.55),rgb(0 0 0/.85) 70%)}
  .live-map-score{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto minmax(0,1fr);align-items:center;gap:10px}
  .live-map-score span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.72rem;font-weight:800;text-transform:uppercase}.live-map-score span:last-child{text-align:right}.live-map-score span.mine{color:var(--accent)}
  .live-map-score b{min-width:1.4em;font:900 clamp(2.2rem,8vw,3.4rem)/1 'Arial Narrow',Impact,sans-serif;text-align:center;color:var(--muted);transition:color .2s ease;animation:scorePulse var(--dur-ui) var(--ease-out-strong)}
  @keyframes scorePulse{0%{transform:scale(1.08);color:var(--accent-2)}}
  .live-map small.round-status{min-height:1.2em}.live-map small.in-progress{color:var(--text)}.live-map small.in-progress::after{content:'';display:inline-block;width:6px;height:6px;margin-left:7px;border-radius:50%;background:#ff3b3b;vertical-align:middle;animation:livePulse 1.1s ease-in-out infinite}
  @media (prefers-reduced-motion:reduce){.live-map-score b,.live-map small.in-progress::after{animation:none}}.live-map-score b.leading{color:var(--text)}.live-map-score i{color:var(--line);font:900 2rem/1 'Arial Narrow',Impact,sans-serif;font-style:normal}
  .map-headline{justify-self:center;padding:6px 14px;border:1px solid var(--text);color:var(--text);font:900 .8rem 'Arial Narrow',Impact,sans-serif;letter-spacing:.16em;text-transform:uppercase;animation:headlineIn .24s var(--ease-out-strong)}.map-headline.comeback{border-color:var(--accent-2);color:var(--accent-2);box-shadow:0 0 18px color-mix(in srgb,var(--accent-2) 40%,transparent)}.map-headline.mine{border-color:var(--accent);color:var(--accent)}
  .decided-map-list .map-extra{margin-top:6px;white-space:normal}
  @keyframes headlineIn{from{transform:scale(.94);opacity:0}}
  .live-map small{color:var(--muted);font-size:.6rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
  .decided-map-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:18px 0}
  /* Arte do mapa (2026-10-06) atrás do placar do mapa, escurecida para ler; mapa não jogado fica cinza. */
.decided-map-list .map-art{position:absolute;inset:0;z-index:-1;background-size:cover;background-position:center;opacity:.35}
.decided-map-list .map-art::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgb(0 0 0/.75),rgb(0 0 0/.45))}
.decided-map-list article.not-played .map-art{filter:grayscale(1);opacity:.2}
.decided-map-list article.live .map-art{opacity:.5}
.decided-map-list article{position:relative;isolation:isolate;overflow:hidden;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;min-height:104px;padding:14px;border:1px solid var(--line);background:var(--surface-2);transition:border-color .2s ease,opacity .2s ease;animation:mapReveal .3s var(--ease-out-strong) both;animation-delay:calc(var(--i,0) * 40ms)}
  @keyframes mapReveal{from{clip-path:inset(0 0 100% 0);opacity:0}}
  .decided-map-list article.live{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}.decided-map-list article.not-played{opacity:.5}.decided-map-list article.user-pick small{color:var(--accent)}
  .decided-map-list article>div{min-width:0}.decided-map-list small,.decided-map-list strong,.decided-map-list span{display:block}.decided-map-list small{min-height:1.2em;color:var(--muted);font-size:.5rem;font-weight:900;letter-spacing:.08em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .decided-map-list strong{margin-top:5px;font-size:1.15rem;text-transform:uppercase}.decided-map-list span{margin-top:7px;color:var(--muted);font-size:.52rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
  .decided-map-list b{font:900 1.75rem 'Arial Narrow',Impact,sans-serif;white-space:nowrap;transition:color .3s ease}.decided-map-list b.muted{color:var(--line)}.decided-map-list b.won{color:var(--accent)}.decided-map-list b.lostmap{color:var(--danger)}
  /* Mapa decidido: um único pulso quando o placar vira definitivo. */
  .decided-map-list b.won,.decided-map-list b.lostmap{animation:scorePulse var(--dur-ui) var(--ease-out-strong)}
  .decided-map-list .ot{position:absolute;right:6px;top:5px;color:var(--accent-2);font-size:.55rem;font-style:normal;font-weight:900}
  .ot-alert{justify-self:center;padding:5px 12px;border:1px solid var(--accent-2);color:var(--accent-2);font:900 .7rem 'Arial Narrow',Impact,sans-serif;letter-spacing:.18em;text-transform:uppercase;animation:otPulse 1.1s var(--ease-in-out-strong) 3}
  /* Três pulsos de opacidade e depois fica aceso (fim do keyframe = opacidade 1). */
  @keyframes otPulse{50%{opacity:.35}}
  @keyframes softFade{from{opacity:0}}
  @media (prefers-reduced-motion:reduce){.ot-alert,.decided-map-list b{animation:none}.map-headline,.series-score.decided,.decided-map-list article{animation-name:softFade}}
  @media(max-width:679px){.decided-map-list{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}.decided-map-list article{grid-template-columns:1fr;align-content:space-between;min-height:58px;padding:6px}.decided-map-list strong{margin-top:2px;font-size:.82rem}.decided-map-list span{display:none}.decided-map-list small{font-size:.69rem;letter-spacing:.02em}.decided-map-list b{justify-self:start;font-size:1.1rem}.decided-map-list .map-extra{display:none}.live-map{gap:6px;margin-top:10px;padding:10px}.live-map-score{grid-template-columns:auto auto auto;justify-content:center}.live-map-score span{display:none}.live-map-score b{font-size:clamp(2rem,12vw,2.8rem)}}

  /* Fora do tamanho fixo estas caixas não existem para o layout: as partes continuam direto na grade do mapa. */
  .moment-slot,.strip-slot,.stage-slot{display:contents}

  /* Tamanho fixo (Carreira no computador): linhas de altura marcada e um palco que fica com a sobra. O que muda de
     tamanho (feed, decisão, resultado, fim) mora no palco; aviso de lance, prorrogação e manchete dividem uma linha. */
  .fixed{--fx-gap:10px;--fx-moment:50px;--fx-maps:62px;--fx-score:68px;display:grid;grid-template-rows:auto minmax(0,1fr) var(--fx-maps);gap:var(--fx-gap);height:100%;min-height:0;margin:0;padding:12px 14px}
  .fixed-top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:14px;height:20px}
  .fixed-top .eyebrow{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.3}
  .fixed-top strong{font:900 1.2rem/1 'Arial Narrow',Impact,sans-serif;letter-spacing:.04em;text-transform:uppercase}
  .fixed-maps{justify-self:end;color:var(--muted);font-size:.68rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .fixed-maps b{display:inline-block;margin-left:6px;color:var(--text);font:900 1.1rem/1 'Arial Narrow',Impact,sans-serif}
  .fixed-maps b.decided{animation:offline-score-lock .6s var(--ease-out-strong) both}
  .fixed .live-map{overflow:visible;grid-template-rows:var(--fx-score) 18px var(--fx-moment) minmax(0,1fr);gap:var(--fx-gap);margin:0;padding:12px 16px;min-height:0}
  .fixed .live-map-score{gap:12px;min-height:0}
  .fixed .live-map-score b{min-width:1.2em;font-size:var(--fx-score)}
  .fixed .live-map-score i{color:var(--muted);font-size:calc(var(--fx-score) * .5)}
  .fixed-team{min-width:0;overflow:hidden;padding:0;border:0;background:none;color:var(--text);font:900 calc(var(--fx-score) * .52)/1.05 'Arial Narrow',Impact,sans-serif;text-align:right;text-overflow:ellipsis;text-transform:uppercase;white-space:nowrap;cursor:pointer}
  .fixed-team.long{font-size:calc(var(--fx-score) * .36);text-wrap:balance;white-space:normal}
  .fixed-team:last-child{text-align:left}.fixed-team.mine{color:var(--accent)}.fixed-team:disabled{cursor:default}
  .fixed-team:not(:disabled):hover{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}
  /* Uma linha só embaixo da faixa: à esquerda o round, no meio o lance ou a manchete, à direita a prorrogação. */
  .fixed .moment-slot,.fixed .round-status{grid-row:3;grid-column:1}
  .fixed .moment-slot{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;padding-inline:22%;overflow:hidden}
  .fixed .ot-alert{position:absolute;right:0;top:50%;translate:0 -50%}
  .fixed .moment-slot.closed :global(.offline-moment-space){display:none}
  .fixed .moment-slot :global(.offline-moment-space),.fixed .moment-slot :global(.round-flash){min-width:0;min-height:0;max-height:var(--fx-moment)}
  .fixed .moment-slot :global(.offline-moment){gap:12px;height:var(--fx-moment);padding:0 16px}
  .fixed .moment-slot :global(.offline-moment .emblem){font-size:calc(var(--fx-moment) * .72)}
  .fixed .moment-slot :global(.offline-moment strong){font-size:1.05rem;line-height:1.05;white-space:nowrap}
  .fixed .moment-slot :global(.offline-moment .performer){margin-top:2px;overflow:hidden;font-size:.76rem;line-height:1.1;text-overflow:ellipsis;white-space:nowrap}
  .fixed .ot-alert,.fixed .map-headline{white-space:nowrap}
  /* 24 lugares marcados: os rounds enchem a faixa da esquerda para a direita. Só a prorrogação aperta os lugares. */
  .fixed .strip-slot{grid-row:2;grid-column:1;display:block;position:relative;z-index:3;min-width:0}
  .fixed .strip-slot :global(.round-strip){flex-wrap:nowrap;height:18px}
  .fixed .strip-slot :global(.round-strip button){flex:0 0 calc((100% - 81px) / 24);width:auto;height:9px}
  .fixed .strip-slot :global(.round-strip button.pistol){height:12px}
  .fixed .strip-slot.long :global(.round-strip button){flex:1 1 0;min-width:0}
  .fixed .strip-slot :global(.round-card){position:absolute;inset:26px 0 auto;max-height:calc(100dvh - 340px);overflow-y:auto;box-shadow:var(--shadow)}
  .fixed .round-status{align-self:center;justify-self:start;max-width:24%;overflow:hidden;font-size:.68rem;line-height:1.5;text-overflow:ellipsis;white-space:nowrap}
  .fixed .stage-slot{grid-row:4;display:block;min-width:0;min-height:0;overflow:hidden auto;container:lance / size}
  /* O feed do round cabe no palco: onze linhas que encolhem juntas ou, em janela baixa, duas colunas de seis. */
  .fixed .stage-slot :global(.round-detail){grid-template-rows:auto minmax(0,1fr) auto auto;width:min(880px,100%);height:100%;margin-inline:auto}
  .fixed .stage-slot :global(.kill-feed){grid-template-rows:repeat(11,minmax(0,36px));min-height:0}
  .fixed .stage-slot :global(.kill-feed li){min-height:0;overflow:hidden}
  .fixed .stage-slot :global(.round-ending){text-align:center}
  .fixed .stage-slot :global(.frag-leaders){justify-content:center;min-height:32px}
  @container lance (max-height: 419px){
    .fixed .stage-slot :global(.round-detail){gap:5px;padding-top:5px}
    .fixed .stage-slot :global(.kill-feed){gap:3px}
    .fixed .stage-slot :global(.kill-feed li){padding-block:0;font-size:.74rem}
    .fixed .stage-slot :global(.frag-leaders){min-height:24px;padding-top:4px}
  }
  @container lance (max-height: 289px){
    .fixed .stage-slot :global(.round-detail){width:100%}
    .fixed .stage-slot :global(.kill-feed){grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:repeat(6,minmax(0,28px));grid-auto-flow:column;gap:3px 8px}
  }
  .fixed .decided-map-list{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);grid-template-columns:none;height:var(--fx-maps);margin:0}
  .fixed .decided-map-list article{min-height:0;height:100%;padding:0 12px;animation:none}
  .fixed .decided-map-list article>div{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:baseline;gap:3px 10px}
  .fixed .decided-map-list article>div>small:first-child{grid-area:2 / 1 / auto / -1;font-size:.58rem}
  .fixed .decided-map-list strong{margin:0;font-size:1.05rem;line-height:1.1}
  .fixed .decided-map-list span{margin:0;overflow:hidden;font-size:.58rem;text-overflow:ellipsis;white-space:nowrap}
  .fixed .decided-map-list .map-extra{display:none}
  @media (max-height:979px){.fixed{--fx-gap:8px;--fx-moment:42px;--fx-maps:52px;--fx-score:54px;padding:10px 12px}.fixed .live-map{padding:8px 14px 10px}}
  @media (max-height:719px){.fixed{--fx-gap:5px;--fx-moment:32px;--fx-maps:40px;--fx-score:42px;padding:7px 10px}.fixed .live-map{grid-template-rows:var(--fx-score) 16px var(--fx-moment) minmax(0,1fr);padding:5px 12px 7px}.fixed .strip-slot :global(.round-strip){height:16px;padding-top:6px}.fixed .moment-slot :global(.offline-moment strong){font-size:.9rem}.fixed .moment-slot :global(.offline-moment .performer){font-size:.68rem}.fixed .decided-map-list strong{font-size:.92rem}.fixed .decided-map-list b{font-size:1.4rem}}
  /* Celular em pé: os 24 rounds em duas linhas (um tempo em cada), os nomes ao lado do placar e o feed inteiro no palco. */
  @media (max-width:679px){
    .fixed{--fx-gap:6px;--fx-moment:36px;--fx-maps:36px;--fx-score:44px;padding:8px}
    .fixed-top{grid-template-columns:minmax(0,1fr) auto}.fixed-top .eyebrow{display:none}
    .fixed .live-map{grid-template-rows:var(--fx-score) 39px var(--fx-moment) minmax(0,1fr);margin:0;padding:6px 8px 8px}
    .fixed .live-map-score{grid-template-columns:minmax(0,1fr) auto auto auto minmax(0,1fr);gap:6px}
    .fixed-team{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;font-size:min(18px,calc(32vw / var(--word)));line-height:1;text-wrap:balance;white-space:normal}
    .fixed-team.long{font-size:min(14px,calc(32vw / var(--word)))}
    .fixed .strip-slot :global(.round-strip){display:grid;grid-template-columns:repeat(var(--strip-cols),minmax(0,1fr));grid-auto-rows:18px;gap:3px;height:39px;padding:0}
    .fixed .strip-slot :global(.round-strip button),.fixed .strip-slot :global(.round-strip button.pistol),.fixed .strip-slot :global(.round-strip button.overtime){width:100%;height:18px}
    .fixed .strip-slot :global(.round-strip button.half::after){display:none}
    .fixed .moment-slot{z-index:1;padding-inline:0;pointer-events:none}
    .fixed .moment-slot :global(.offline-moment-space){width:100%}
    .fixed .round-status{max-width:60%}
    .fixed .moment-slot.closed~.round-status,.fixed .moment-slot:has(:global(.offline-moment),:global(.round-flash))~.round-status{visibility:hidden}
    .fixed .stage-slot :global(.round-number){display:none}
    .fixed .stage-slot :global(.round-economy),.fixed .stage-slot :global(.kill-feed){display:grid}
    .fixed .stage-slot :global(.round-ending){display:block}
    .fixed .stage-slot :global(.mobile-round-summary){display:none}
    .fixed .stage-slot :global(.round-detail){grid-template-rows:auto minmax(0,1fr) auto;gap:5px;padding-top:6px}
    .fixed .stage-slot :global(.kill-feed){grid-template-columns:minmax(0,1fr);grid-template-rows:repeat(11,minmax(0,30px));grid-auto-flow:row;gap:3px}
    .fixed .stage-slot :global(.kill-feed li){gap:6px;padding:0 6px;font-size:.74rem}
    .fixed .decided-map-list{grid-template-columns:none;gap:4px;margin:0}
    .fixed .decided-map-list article{grid-template-columns:minmax(0,1fr) auto;align-items:center;align-content:center;gap:4px;padding:0 8px}
    .fixed .decided-map-list article>div>small:first-child{display:none}
    .fixed .decided-map-list strong{overflow:hidden;font-size:.8rem;text-overflow:ellipsis;white-space:nowrap}
    .fixed .decided-map-list b{justify-self:end;font-size:1rem}.fixed .decided-map-list b.muted{display:none}
  }
  @media (max-width:679px) and (max-height:679px){.fixed{--fx-gap:4px;--fx-moment:30px;--fx-score:38px;grid-template-rows:auto minmax(0,1fr);padding:6px}.fixed .decided-map-list{display:none}.fixed .live-map{grid-template-rows:var(--fx-score) 33px var(--fx-moment) minmax(0,1fr);padding:4px 6px 6px}.fixed .strip-slot :global(.round-strip){grid-auto-rows:15px;height:33px}.fixed .strip-slot :global(.round-strip button),.fixed .strip-slot :global(.round-strip button.pistol),.fixed .strip-slot :global(.round-strip button.overtime){height:15px}}
</style>
