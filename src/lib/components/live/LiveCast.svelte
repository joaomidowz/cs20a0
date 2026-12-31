<script lang="ts">
  // A partida como transmissão, em todos os modos: os dez jogadores com foto dos dois lados, o placar com o dinheiro em
  // cima, o mapa com o feed (arma e cada detalhe da kill) no meio, o coach, os rounds e os mapas embaixo. O seu time fica
  // sempre na esquerda. Tamanho marcado: nada muda de lugar entre round, call, resultado e fim do mapa.
  // A Carreira usa direto; os outros modos passam pelo SeriesViewer, que cuida do andamento.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import HeatBadge from '$lib/components/career/HeatBadge.svelte';
  import { onDestroy, type Snippet } from 'svelte';
  import RoundDetailSheet from '$lib/components/RoundDetailSheet.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { RoundInspection } from '$lib/components/round-inspection';
  import { CAST_COPY } from '$lib/game/castCopy';
  import type { CastTeam } from '$lib/game/castTeams';
  import { KILL_FLAG_ICONS, KILL_FLAG_LABELS, killFlags } from '$lib/game/killfeedIcons';
  import { getMapName } from '$lib/game/maps';
  import { playGameSound } from '$lib/game/offlineAudio';
  import { createOfflineMomentTracker } from '$lib/game/offlinePresentation';
  import { WEAPON_LABELS, type RoundFlash } from '$lib/game/roundPresentation';
  import { shownWeapon } from '$lib/game/shownWeapon';
  import { WEAPON_ICONS } from '$lib/game/sandbox/weaponIcons';
  import { LAST_ROUND_FEED_FACTOR, getCommittedRounds, getDecidedMaps, shouldCommitInstantly } from '$lib/game/seriesPresentation';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import { castCells, castLines, COMEBACK, comebackOf, HISTORIC_COMEBACK, mySideOf, streakOf } from '$lib/game/playerCareer/broadcast';
  import { clockAt, clockText, defuseNow, feedEvents, type FeedEvent, type OpenRound } from '$lib/game/playerCareer/midround/clock';
  import type { BuyType, Language, RoundDetail, RoundEnding, SeriesResult, TeamSide } from '$lib/game/types';

  export let series: SeriesResult;
  export let mine: TeamSide;
  export let us: CastTeam;
  export let them: CastTeam;
  export let activeMap = 0;
  export let visibleRounds = 0;
  export let finished = false;
  /** Milissegundos por round: as kills caem ao longo de 85% dele. Abaixo de 400 aparecem de uma vez. */
  export let delay = 1500;
  /** Carreira: o round que parou para você escolher, só com o que já aconteceu. O feed roda até ali e fica na tela. */
  export let open: OpenRound | null = null;
  /** Carreira: cada kill tem o segundo de verdade. O feed mostra a C4 na hora dela e o relógio anda junto. */
  export let timed = false;
  /** Só na hora de uma escolha antes do round: o lado e o dinheiro por jogador antes da compra. */
  export let board: { side: 'ct' | 't' | null; ours: number | null; theirs: number | null } | null = null;
  export let decisionOpen = false;
  /** Tempo mínimo de tela de cada kill, em ms, no round em que você decide (0: o round todo cabe no `delay`). */
  export let beat = 0;
  /** O resultado da call ocupa o quadro inteiro: o feed sai para o texto ficar no centro. */
  export let feedOff = false;
  /** A linha debaixo do mapa: o coach ou um recado da partida. Sem ela, a linha só tem os controles. */
  export let line: { who: string | null; text: string; tone?: 'good' | 'bad' } | null = null;
  /** O que entra por cima do mapa (a call, o resultado dela) e os controles da linha debaixo dele. */
  export let decision: Snippet | null = null;
  export let controls: Snippet | null = null;
  export let onTeam: (side: 'us' | 'them') => void = () => {};
  export let onRoundResolved: (map: number, round: number) => void = () => {};
  export let language: Language = 'pt-BR';
  /** Nenhum dos dois times é o seu (online, assistindo): o time da esquerda aparece pelo nome, nunca como "vocês". */
  export let neutral = false;
  /** Fora da Carreira: o nome de cada time no placar, e o fim da série diz quem ganhou em vez de quem passou. */
  export let names = false;
  /** Preferência "transmissão simples": o round anda igual, sem a lista de kills. */
  export let simple = false;
  export let sound = true;
  /** O seu lado quando nenhum round rolou ainda e o modo já sabe. */
  export let nextSide: 'ct' | 't' | null = null;
  /** O que o quadro diz antes do primeiro round. */
  export let idle: { title: string; sub: string } | null = null;
  export let onTeamHover: (side: 'us' | 'them') => void = () => {};
  export let onTeamHoverEnd: () => void = () => {};

  $: copy = CAST_COPY[language];
  $: ENDING = copy.ending;
  $: BUY = copy.buy;
  $: SIDE = copy.side;
  $: FLAGS = KILL_FLAG_LABELS[language];
  const ENDING_ICON: Record<RoundEnding, string> = {
    elimination: 'M6 6l12 12M18 6L6 18',
    bomb: 'M12 3v3M12 21v-3M3 12h3M21 12h-3M5.6 5.6l2.2 2.2M18.4 18.4l-2.2-2.2M18.4 5.6l-2.2 2.2M5.6 18.4l2.2-2.2M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7',
    defuse: 'M12 3l7 3v5c0 4.6-2.9 8.2-7 10c-4.1-1.8-7-5.4-7-10V6zM8.8 11.8l2.3 2.3l4.3-4.6',
    time: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4.4l2.8 1.8'
  };
  const other: TeamSide = mine === 'a' ? 'b' : 'a';

  $: map = series.maps[activeMap];
  $: decided = getDecidedMaps(series);
  /** Veto rolando fora da Carreira: um lugar por mapa da série, para a faixa não ficar vazia. */
  $: slots = names && !decided.length ? series.bestOf : 0;
  $: mapId = map?.mapId ?? decided[activeMap]?.mapId;
  $: mapName = getMapName(mapId, activeMap + 1, copy.map);
  $: details = (map?.details ?? []).filter((detail): detail is RoundDetail => Boolean(detail));
  type ShownRound = Pick<RoundDetail, 'number' | 'sideA' | 'economy' | 'kills'> & Partial<Pick<RoundDetail, 'ending' | 'bomb'>>;
  $: opened = open && open.number === visibleRounds ? open : null;
  $: shown = (opened ?? (visibleRounds > 0 ? details.find((detail) => detail.number === visibleRounds) ?? null : null)) as ShownRound | null;
  $: events = shown ? feedEvents(shown, timed) : [];
  // O último round do mapa roda mais devagar: dá para ver a última kill antes de o mapa fechar.
  $: pace = map?.winnerId && visibleRounds >= map.rounds.length ? delay * LAST_ROUND_FEED_FACTOR : delay;
  let shownEvents = 0;
  let timers: number[] = [];
  let ticker = 0;
  /** O segundo do round que está na tela. */
  let second = 0;
  /** Onde o round parou para a sua escolha: depois dela o feed segue dali. */
  let held = { map: -1, round: 0, events: 0, second: 0 };
  let feedCursor = '';
  let resolved = { map: -1, round: 0 };
  // A ordem importa: `reveal` zera o feed do round novo antes de qualquer conta usar `shownEvents`. Ao contrário, a tela
  // conta o round novo com o número de kills do anterior e entrega quem vai morrer.
  $: reveal(shown ? `${activeMap}:${shown.number}:${opened ? 'open' : shown.kills.length}` : '', shown, events, pace);
  $: shownKills = events.slice(0, shownEvents).filter((event) => event.kill).length;
  $: waiting = Boolean(opened && !(held.map === activeMap && held.round === opened.number));
  $: asking = decisionOpen && !waiting;
  $: clock = timed && shown && (opened || rolling) ? clockAt(second, shown.bomb?.plantSecond) : null;
  /** Só depois que o clique na C4 apareceu no feed. */
  $: defusing = clock && shown && events.slice(0, shownEvents).some((event) => event.mark === 'defusing') ? defuseNow(shown.bomb, second) : null;
  $: committed = finished ? visibleRounds : opened ? opened.number - 1 : getCommittedRounds(visibleRounds, resolved.map === activeMap ? resolved.round : 0, Boolean(shown?.kills.length), shouldCommitInstantly({ delay }));
  $: rolling = !finished && committed < visibleRounds;
  $: last = committed > 0 ? map?.rounds[committed - 1] ?? null : null;
  /** Quem abriu a transmissão no meio do mapa não tem os rounds de antes: sem todos, o total de cada um não aparece. */
  $: counted = details.filter((detail) => detail.number <= committed).length >= committed;
  $: mapOver = Boolean(map?.winnerId && map.rounds.length && committed >= map.rounds.length);
  $: score = { us: last?.[mine] ?? 0, them: last?.[other] ?? 0 };
  /** Na hora da call o round ainda não rolou: os dez de pé, com os números até o round anterior. */
  $: lines = castLines(details, committed, board ? null : shown, shownKills);
  $: alive = { us: us.players.filter((player) => !lines.get(player.id)?.dead).length, them: them.players.filter((player) => !lines.get(player.id)?.dead).length };
  $: cells = castCells(map?.rounds ?? [], details, committed, asking && board ? visibleRounds + 1 : rolling ? visibleRounds : null, mine);
  $: streak = streakOf(details, committed, mine);
  $: side = board?.side ?? (shown ? mySideOf(shown, mine) : nextSide);
  $: where = [
    side ? neutral ? copy.neutral.side(us.name, SIDE[side]) : copy.yours.side(SIDE[side]) : null,
    Math.abs(streak) < 2 ? null : neutral ? copy.neutral.streak(streak > 0 ? us.name : them.name, Math.abs(streak)) : streak > 0 ? copy.yours.streakFor(streak) : copy.yours.streakAgainst(-streak)
  ].filter(Boolean).join(', ');
  $: roundNow = board ? visibleRounds + 1 : visibleRounds;
  $: closed = (index: number) => finished || index < activeMap || (index === activeMap && mapOver);
  $: wins = { us: series.maps.filter((item, index) => closed(index) && item.winnerId === us.id).length, them: series.maps.filter((item, index) => closed(index) && item.winnerId === them.id).length };
  /** O dinheiro do topo: na call, o de antes da compra; fora dela, o do round que está na tela, com a compra feita. */
  $: cash = board ? { us: board.ours === null ? undefined : { money: board.ours, buy: null }, them: board.theirs === null ? undefined : { money: board.theirs, buy: null } }
    : shown ? { us: shown.economy[mine], them: shown.economy[other] } : null;
  $: lastDetail = committed > 0 ? details.find((detail) => detail.number === committed) ?? null : null;
  $: observe(series.id, activeMap, committed, lastDetail, mapOver, finished);
  $: bomb = shown?.ending && !timed && shownEvents >= events.length ? bombLine(shown) : null;
  /** Virada de 5 ou mais (histórica de 9 para cima): o fim do mapa conta de onde vocês saíram. */
  $: comeback = timed && mapOver && map ? comebackOf(map.rounds, mine) : null;
  $: historic = Boolean(comeback && comeback[1] - comeback[0] >= HISTORIC_COMEBACK);
  /** Sem nenhum detalhe do mapa (o online em alguns estados), o placar ainda diz quem levou o round. */
  $: before = committed > 1 ? map?.rounds[committed - 2] ?? null : null;
  $: roundWinner = lastDetail ? lastDetail.winner : last && !details.length ? (last.a > (before?.a ?? 0) ? 'a' : 'b') : null;
  $: yes = { series: series.winnerId === us.id, map: map?.winnerId === us.id, round: roundWinner === mine };
  $: named = (ours: boolean) => (ours ? us.name : them.name);
  $: headline = finished ? {
      title: copy.series(`${series[mine === 'a' ? 'scoreA' : 'scoreB']}-${series[mine === 'a' ? 'scoreB' : 'scoreA']}`),
      sub: neutral ? copy.neutral.seriesWon(named(yes.series)) : !yes.series ? copy.yours.seriesLost(them.name) : names ? copy.yours.seriesWon : copy.yours.passed,
      good: yes.series
    }
    : mapOver && comeback ? { title: historic ? copy.yours.historicComeback : copy.yours.comeback, sub: copy.yours.comebackFrom(`${mapName} ${score.us}-${score.them}`, `${comeback[0]}-${comeback[1]}`), good: true }
    : mapOver ? { title: `${mapName} ${score.us}-${score.them}`, sub: neutral ? copy.neutral.mapWon(named(yes.map)) : yes.map ? copy.yours.mapWon : copy.yours.mapLost, good: yes.map }
      : moment ? { title: moment.title, sub: moment.subtitle, good: moment.side === mine }
        : roundWinner && !rolling ? {
            title: neutral ? named(yes.round) : yes.round ? copy.yours.roundWon : copy.yours.roundLost,
            sub: neutral ? copy.neutral.roundWon(lastDetail ? ENDING[lastDetail.ending] : '').trim() : lastDetail ? ENDING[lastDetail.ending] : '',
            good: yes.round
          }
          : idle && visibleRounds === 0 ? { ...idle, good: true } : null;

  /** Quantos rounds atrás este lado já esteve no mapa: com menos de 5 ninguém fala em virada. */
  const worstGap = (side: TeamSide, round: number) => Math.max(0, ...(map?.rounds ?? []).slice(0, round).map((score) => (side === 'a' ? score.b - score.a : score.a - score.b)));

  const CLOSE = { min: 2600, second: 45, max: 6000 };
  function reveal(cursor: string, round: ShownRound | null, list: FeedEvent[], roundDelay: number) {
    if (cursor === feedCursor) return;
    feedCursor = cursor;
    stopFeed();
    if (!round) { shownEvents = 0; return; }
    const cut = round.ending === undefined && opened ? opened.second : null;
    const end = cut ?? Math.max(1, list.at(-1)?.second ?? 1);
    const from = held.map === activeMap && held.round === round.number ? held : null;
    const finish = () => {
      window.clearInterval(ticker);
      second = end;
      if (cut === null) resolve(round.number);
      else held = { map: activeMap, round: round.number, events: list.length, second: cut };
    };
    if (roundDelay < 400 || typeof window === 'undefined') { shownEvents = list.length; second = end; finish(); return; }
    shownEvents = from ? Math.min(from.events, list.length) : 0;
    const start = from ? Math.min(from.second, end - 1) : 0;
    const ahead = list.slice(shownEvents);
    second = start;
    if (!ahead.length && cut === null && !from) { finish(); return; }
    // Quando cada coisa aparece: no segundo dela, com pelo menos um `beat` depois da anterior.
    // Depois de uma escolha (`beat`), o fim do round nunca passa voando: sobra tempo mesmo que falte só uma kill ou a C4.
    const total = Math.max(roundDelay * 0.85, beat && cut === null ? Math.min(CLOSE.max, CLOSE.min + (end - start) * CLOSE.second) : 0);
    const pins: Array<[ms: number, second: number]> = [[0, start]];
    for (const event of ahead) pins.push([Math.max(pins.at(-1)![0] + beat, (event.second - start) * total / Math.max(1, end - start)), event.second]);
    const lastPin = pins.at(-1)!;
    const length = Math.max(total, lastPin[0] + (cut !== null && ahead.length ? beat : 0));
    if (cut !== null || !ahead.length) pins.push([length, end]);
    ahead.forEach((event, index) => {
      timers.push(window.setTimeout(() => {
        shownEvents = list.length - ahead.length + index + 1;
        if (index === ahead.length - 1 && cut === null) finish();
      }, Math.round(pins[index + 1][0])));
    });
    if (cut !== null || !ahead.length) timers.push(window.setTimeout(finish, Math.round(length)));
    if (timed) {
      const began = performance.now();
      ticker = window.setInterval(() => {
        const now = performance.now() - began;
        const next = pins.findIndex(([at]) => at > now);
        if (next < 1) { second = end; return; }
        const [[fromMs, fromSecond], [toMs, toSecond]] = [pins[next - 1], pins[next]];
        second = Math.min(end, fromSecond + (toSecond - fromSecond) * (now - fromMs) / Math.max(1, toMs - fromMs));
      }, 100);
    }
  }

  function stopFeed() {
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
    if (typeof window !== 'undefined') window.clearInterval(ticker);
  }

  function resolve(round: number) {
    resolved = { map: activeMap, round };
    onRoundResolved(activeMap, round);
  }

  // Som e destaque só do que acontece com a tela aberta: montar no meio de um campeonato não toca nada.
  const track = createOfflineMomentTracker();
  let moment: RoundFlash | null = null;
  let momentKey = '';
  let baseline: { mapOver: boolean; finished: boolean; map: number } | null = null;
  function observe(id: string, mapIndex: number, round: number, detail: RoundDetail | null, over: boolean, done: boolean) {
    const key = `${id}:${mapIndex}:${round}`;
    if (key !== momentKey) {
      momentKey = key;
      moment = track(id, mapIndex, round, detail, language);
      if (timed && moment?.kind === 'comeback' && worstGap(moment.side, round) < COMEBACK) moment = null;
      if (sound && (moment?.kind === 'ace' || moment?.kind === 'clutch' || moment?.kind === 'comeback')) playGameSound(moment.kind);
    }
    const known = baseline;
    baseline = { mapOver: over, finished: done, map: mapIndex };
    if (!known || !sound) return;
    if (done && !known.finished) playGameSound(series.winnerId === us.id ? 'seriesWon' : 'seriesLost');
    else if (!done && over && !(known.mapOver && known.map === mapIndex)) playGameSound(series.maps[mapIndex]?.winnerId === us.id ? 'mapWon' : 'mapLost');
  }

  /** A C4 no feed: quem plantou e quem desarmou, quando o round registrou. */
  function bombLine(detail: Pick<ShownRound, 'sideA' | 'ending' | 'bomb'>): { text: string; good: boolean } | null {
    const attack = detail.sideA === 't' ? 'a' : 'b';
    if (detail.ending === 'bomb') return { text: detail.bomb?.short ? copy.bomb.short(detail.bomb.short.left, detail.bomb.short.kit) : detail.bomb?.saved ? copy.bomb.saved(detail.bomb.saved) : copy.bomb.exploded(detail.bomb?.plantedByName), good: attack === mine };
    if (detail.ending === 'defuse') return { text: copy.bomb.defused(detail.bomb?.defusedByName), good: attack !== mine };
    if (detail.ending === 'time') return { text: copy.bomb.time, good: attack !== mine };
    return detail.bomb?.plantedByName ? { text: copy.bomb.planted(detail.bomb.plantedByName), good: attack === mine } : null;
  }

  /** A C4 na hora dela (plantou, explodiu, desarmou, o tempo acabou). */
  $: markLine = (mark: NonNullable<FeedEvent['mark']>, round: ShownRound) => mark === 'defusing'
    ? { text: copy.bomb.defusing(round.bomb?.defusedByName ?? 'CT', Boolean(round.bomb?.defuseKit)), good: round.sideA === 'ct' ? mine === 'a' : mine === 'b' }
    : bombLine({ sideA: round.sideA, bomb: round.bomb, ending: mark === 'plant' ? undefined : mark });

  let inspected: RoundInspection | null = null;
  let trigger: HTMLElement | null = null;
  function inspect(number: number, event: MouseEvent) {
    const detail = details.find((item) => item.number === number);
    const at = map?.rounds[number - 1];
    if (!detail || !at) return;
    trigger = event.currentTarget as HTMLElement;
    inspected = { number, score: { a: at.a, b: at.b }, winner: detail.winner, overtime: detail.overtime, detail };
  }

  /** O que a leitora de tela diz de um round já jogado. */
  $: tellCell = (cell: (typeof cells)[number]) => {
    const won = cell.state === 'won';
    const whose = neutral ? (won ? us.name : them.name) : won ? copy.yours.roundOfYours : copy.yours.roundOfTheirs;
    return `${copy.round} ${cell.number}: ${whose}${cell.ending ? `, ${ENDING[cell.ending].toLowerCase()}` : ''}${cell.call ? `, ${copy.yourCall}` : ''}`;
  };

  let broken: Record<string, boolean> = {};

  // O seu impacto, discreto: a kill acende o seu nome e o placar por um instante; jogada grande acende mais forte e fica.
  $: self = timed ? us.players.find((player) => player.me) ?? null : null;
  $: onScreen = shown && !board ? events.slice(0, shownEvents).flatMap((event) => (event.kill ? [event.kill] : [])) : [];
  $: myKills = self ? onScreen.filter((kill) => kill.killerId === self?.id) : [];
  $: myEnd = self ? onScreen.find((kill) => kill.victimId === self?.id) ?? null : null;
  $: myFeat = Boolean(self && !rolling && shown && lastDetail?.number === shown.number && lastDetail.highlight?.playerId === self.id && (lastDetail.highlight.kind !== 'clutch' || lastDetail.ending !== 'time'));
  $: plastic = myKills.length >= 3 || myKills.some((kill) => killFlags(kill).includes('noscope')) || myFeat;
  $: sparkKey = myKills.length ? `${activeMap}:${shown?.number}:${myKills.length}:${myFeat}` : '';

  onDestroy(stopFeed);
</script>

{#snippet roster(team: CastTeam, foe: boolean)}
  <ul class="roster" class:foe aria-label={team.name}>
    {#each team.players as player (player.id)}
      {@const stat = lines.get(player.id)}
      <li class:me={player.me} class:dead={stat?.dead} class:hot={player.me && plastic} class:lit={player.fire}>
        {#if player.me && sparkKey}{#key sparkKey}<i class="spark" class:big={plastic} aria-hidden="true"></i>{/key}{/if}
        <span class="face" aria-hidden="true">
          {#if player.photo && !broken[player.id]}<img src={player.photo} alt="" decoding="async" on:error={() => (broken = { ...broken, [player.id]: true })} />{:else}<b><PlayerIcon nick={player.nick} /></b>{/if}
        </span>
        <span class="tag" style={`--len: ${Math.max(6, player.nick.length)}`}>
          <b class="nick">{player.nick}{#if player.fire}&nbsp;<HeatBadge kind="fire" {language} />{/if}</b>
          <span class="kd">{#if counted}<b>{stat?.kills ?? 0}<i>/</i><i>{stat?.deaths ?? 0}</i></b><small>{copy.killsDeaths}</small>{/if}</span>
          <span class="now-kills">{#if stat?.round}<span class="sr">{copy.inRound(stat.round)}</span>{#each Array(stat.round) as _}<i></i>{/each}{/if}{#if player.me && myEnd}<em class="by"><span>{copy.killedBy(myEnd.killerName)}</span><b aria-hidden="true">{myEnd.killerName}</b></em>{:else if stat?.dead}<em>{copy.outOfRound}</em>{/if}</span>
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet purse(team: { money: number; buy: BuyType | null } | undefined, at: 'ct' | 't' | null, name: string)}
  <span class="purse" class:named={names} title={copy.money}>
    {#if names}{@const dated = name.match(/^(.+) (\d{4})$/)}<span class="club" style={`--len: ${(dated ? dated[1] : name).length}`}>{dated ? dated[1] : name}{#if dated}<i>{` ${dated[2]}`}</i>{/if}</span>{:else if at}<span class="side {at}">{SIDE[at]}</span>{/if}
    <b>{team ? copy.usd(team.money) : ''}</b>
    <small class:poor={team?.buy === 'eco' || team?.buy === 'force'}>{#if names && at}<span class="side {at}">{SIDE[at]}</span>{/if}{team ? team.buy ? BUY[team.buy] : copy.moneyInHand : ''}</small>
  </span>
{/snippet}

<section class="cast" class:named={names} aria-label={copy.versus(us.name, them.name)}>
  {@render roster(us, false)}

  <div class="mid">
    <header class="score">
      <button type="button" class="crest" aria-label={copy.see(us.name)} on:mouseenter={() => onTeamHover('us')} on:mouseleave={onTeamHoverEnd} on:click={() => onTeam('us')}><TeamBadge id={us.crest} name={us.name} size="xl" /></button>
      {@render purse(cash?.us, side, us.name)}
      <b class="points" class:up={score.us >= score.them}>{score.us}{#if sparkKey}{#key sparkKey}<i class="spark" class:big={plastic} aria-hidden="true"></i>{/key}{/if}</b>
      <span class="round"><small>{copy.round}</small><b>{roundNow || 1}</b><small class="maps-won">{copy.maps} {wins.us}-{wins.them}</small></span>
      <b class="points" class:up={score.them > score.us}>{score.them}</b>
      <span class="purse-right">{@render purse(cash?.them, side ? (side === 'ct' ? 't' : 'ct') : null, them.name)}</span>
      <button type="button" class="crest" aria-label={copy.see(them.name)} on:mouseenter={() => onTeamHover('them')} on:mouseleave={onTeamHoverEnd} on:click={() => onTeam('them')}><TeamBadge id={them.crest} name={them.name} size="xl" /></button>
    </header>

    <div class="stage" class:asking={asking && !feedOff} class:split={asking && Boolean(opened)} class:answered={feedOff} data-lance>
      {#if mapImageSrc(mapId)}<i class="art" style={`background-image: url(${mapImageSrc(mapId)})`} aria-hidden="true"></i>{/if}
      <p class="where"><b>{mapName}</b><span>{where}</span></p>
      {#if shown && !feedOff && !board}
        <ul class="feed" aria-label={copy.roundKills(shown.number)}>
          {#each simple ? [] : events.slice(0, shownEvents) as event, index (`${activeMap}-${shown.number}-${index}`)}
            {#if event.kill}
            {@const kill = event.kill}
            {@const ours = kill.killerSide === mine}
            {@const flags = killFlags(kill)}
            {@const gun = shownWeapon(kill, shown)}
            <li class:ours class:mine={us.players.some((player) => player.me && player.id === kill.killerId)}>
              <b class="who">{kill.killerName}</b>
              {#if kill.assistName}<span class="help" title={FLAGS.assist}><i class="flag" role="img" aria-label={FLAGS.assist}>{@html KILL_FLAG_ICONS.assist}</i>{kill.assistName}</span>{/if}
              {#if kill.flashAssistName}<span class="help" title={FLAGS.flashAssist}><i class="flag flash" role="img" aria-label={FLAGS.flashAssist}>{@html KILL_FLAG_ICONS.flashAssist}</i>{kill.flashAssistName}</span>{/if}
              {#each flags.filter((flag) => flag === 'blind' || flag === 'airborne') as flag (flag)}<i class="flag" role="img" aria-label={FLAGS[flag]} title={FLAGS[flag]}>{@html KILL_FLAG_ICONS[flag]}</i>{/each}
              <span class="gun" role="img" aria-label={WEAPON_LABELS[gun]} title={WEAPON_LABELS[gun]}>{@html WEAPON_ICONS[gun]}</span>
              {#each flags.filter((flag) => flag !== 'blind' && flag !== 'airborne') as flag (flag)}<i class="flag" role="img" aria-label={FLAGS[flag]} title={FLAGS[flag]}>{@html KILL_FLAG_ICONS[flag]}</i>{/each}
              <b class="gone">{kill.victimName}</b>
            </li>
            {:else}
              {@const told = markLine(event.mark, shown)}
              {#if told}<li class="bomb" class:ours={told.good}><i class="c4" aria-hidden="true">C4</i><span>{told.text}</span></li>{/if}
            {/if}
          {/each}
          {#if bomb}<li class="bomb" class:ours={bomb.good}><i class="c4" aria-hidden="true">C4</i><span>{bomb.text}</span></li>{/if}
        </ul>
      {/if}
      {#if asking}
        <div class="ask">{#if decision}{@render decision()}{/if}</div>
      {:else if rolling}
        <p class="now"><b class="versus">{alive.us}<i>x</i>{alive.them}</b>{#if defusing}<span class="defuse" class:kit={defusing.kit}><span><em>{defusing.name}</em> {copy.bomb.kit(defusing.kit)}</span><i class="wire" aria-hidden="true"><i style={`transform: scaleX(${defusing.done})`}></i></i></span>{:else}<span class:planted={clock?.planted}>{clock ? copy.clock(clockText(clock.left), clock.planted, visibleRounds) : copy.aliveIn(visibleRounds)}</span>{/if}
        </p>
      {:else if headline}
        <p class="now told" class:good={headline.good} role="status"><b>{headline.title}</b><span>{headline.sub}</span></p>
      {/if}
    </div>

    <div class="line" class:coach={line?.who} class:good={line?.tone === 'good'} class:bad={line?.tone === 'bad'}>
      {#if line}<p role="status">{#if line.who}<b>{line.who}</b>{/if}<span>{line.text}</span></p>{/if}
      {#if controls}{@render controls()}{/if}
    </div>

    <ol class="rounds" class:long={cells.length > 24} style={`--cols: ${cells.length}; --half: ${cells.length / 2}`} aria-label={copy.mapRounds}>
      {#each cells as cell (cell.number)}
        <li class={cell.state} class:turn={cell.number === 12 || (cell.number >= 24 && (cell.number - 24) % 3 === 0 && cell.number < cells.length)} class:call={cell.call}>
          {#if cell.state === 'won' || cell.state === 'lost'}
            <button type="button" aria-label={tellCell(cell)} disabled={!details.some((detail) => detail.number === cell.number)} on:click={(event) => inspect(cell.number, event)}>
              {#if cell.ending}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ENDING_ICON[cell.ending]} /></svg>{/if}
              <b>{cell.feat ?? cell.number}</b>
            </button>
          {:else}<b>{cell.number}</b>{/if}
        </li>
      {/each}
    </ol>

    <ol class="maps" class:many={decided.length > 3} aria-label={copy.seriesMaps} style={`--maps: ${Math.max(1, slots || decided.length)}`}>
      {#each Array(slots) as _, index}<li class="free"><span><b>{copy.map} {index + 1}</b><small>{copy.toPick}</small></span></li>{/each}
      {#each decided as item, index (item.mapId)}
        {@const at = series.maps.findIndex((played) => played.mapId === item.mapId)}
        {@const live = at === activeMap && !closed(at)}
        {@const done = at >= 0 && closed(at)}
        {@const result = done ? { us: mine === 'a' ? series.maps[at].scoreA : series.maps[at].scoreB, them: mine === 'a' ? series.maps[at].scoreB : series.maps[at].scoreA } : live ? score : null}
        <li class:live class:won={done && result && result.us > result.them} class:lost={done && result && result.us < result.them}>
          {#if mapImageSrc(item.mapId)}<i class="art" style={`background-image: url(${mapImageSrc(item.mapId)})`} aria-hidden="true"></i>{/if}
          <span><b>{getMapName(item.mapId)}</b><small>{live ? copy.playing : finished && !done ? copy.notNeeded : item.action === 'decider' ? copy.decider : neutral ? copy.neutral.pick(item.teamId === us.id ? us.name : them.name) : item.teamId === us.id ? copy.yours.pick : copy.yours.theirPick}</small></span>
          {#if result}<strong>{result.us}-{result.them}</strong>{/if}
        </li>
      {/each}
    </ol>
  </div>

  {@render roster(them, true)}
</section>

{#if inspected}
  <RoundDetailSheet inspection={inspected} {trigger} userIsA={neutral ? null : mine === 'a'} {language} teamNames={mine === 'a' ? { a: us.name, b: them.name } : { a: them.name, b: us.name }} onClose={() => (inspected = null)} />
{/if}

<style>
  .cast { --win: var(--accent); --loss: var(--danger); display: grid; grid-template-columns: clamp(214px, 17.2vw, 330px) minmax(0, 1fr) clamp(214px, 17.2vw, 330px); gap: 10px; height: 100%; min-height: 0; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

  /* Os dez jogadores. */
  .roster { display: grid; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: 8px; min-width: 0; min-height: 0; margin: 0; padding: 0; list-style: none; }
  .roster li { display: flex; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid var(--line); background: var(--surface); container-type: inline-size; transition: opacity .2s ease; }
  .roster li.me { border-color: #8ff2ff; }
  .roster li.dead { opacity: .42; }
  .roster li.me { position: relative; }
  .roster li.me.dead { opacity: 1; } .roster li.me.dead > :not(.spark) { opacity: .5; } .roster li.me.dead > .tag { opacity: 1; } .me.dead .nick, .me.dead .kd { opacity: .5; }
  .roster li.me.hot { border-color: var(--gold, #d9a441); box-shadow: inset 0 0 0 1px var(--gold, #d9a441); }
  .now-kills em.by { overflow: hidden; color: color-mix(in srgb, var(--loss) 74%, var(--text)); font-weight: 700; text-overflow: ellipsis; }
  .spark { position: absolute; inset: 0; z-index: 1; background: #8ff2ff; opacity: 0; pointer-events: none; animation: spark .45s ease-out; }
  .spark.big { background: var(--gold, #d9a441); animation-duration: 1.4s; }
  @keyframes spark { from { opacity: .42; } to { opacity: 0; } }
  .foe li { flex-direction: row-reverse; }
  .face { position: relative; flex: none; width: clamp(64px, 32%, 104px); overflow: hidden; background: #2b373f; }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  .face b { position: absolute; inset: 0; display: block; color: #a3b1ba; }
  .me .face { background: #235b67; }
  .me .face b { color: #8ff2ff; }
  .tag { display: grid; flex: 1 1 0; align-content: center; gap: clamp(2px, .7vh, 7px); min-width: 0; padding: 0 12px; }
  .foe .tag { justify-items: end; text-align: right; }
  .nick { max-width: 100%; overflow: hidden; font: 900 min(25px, calc((100cqw - 30px) * .68 / var(--len) / .5))/1.05 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .me .nick { color: #8ff2ff; }
  .lit .nick { text-shadow: 0 0 12px color-mix(in srgb, var(--gold, #d9a441) 70%, transparent); }
  .kd { display: flex; align-items: baseline; gap: 9px; }
  .foe .kd { flex-direction: row-reverse; }
  .kd b { font: 900 clamp(20px, 2.8vh, 30px)/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .kd i { color: var(--muted); font-style: normal; }
  .kd i:first-child { margin: 0 .16em; }
  .foe .kd b { direction: ltr; }
  .kd small { overflow: hidden; color: var(--muted); font: 500 12.5px/1 var(--body); white-space: nowrap; }
  .now-kills { display: flex; align-items: center; gap: 3px; height: 13px; color: var(--muted); font: 600 12px/1 var(--body); }
  .foe .now-kills { flex-direction: row-reverse; }
  .now-kills i { width: 13px; height: 6px; background: var(--win); }
  .foe .now-kills i { background: var(--loss); }
  .now-kills em { margin-inline: 5px; font-style: normal; white-space: nowrap; }

  .mid { display: grid; grid-template-rows: clamp(72px, 12.4vh, 138px) minmax(0, 1fr) clamp(38px, 4.8vh, 52px) clamp(40px, 6.2vh, 68px) clamp(40px, 5.9vh, 64px); gap: clamp(5px, .9vh, 10px); min-width: 0; min-height: 0; }

  .score { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto auto minmax(0, 1fr) auto; align-items: center; gap: clamp(8px, 1.2vw, 22px); padding: 0 clamp(10px, 1.2vw, 22px); border: 1px solid var(--line); background: var(--surface); }
  .crest { display: grid; padding: 0; border: 0; background: none; cursor: pointer; }
  .crest :global(.team-badge) { width: clamp(44px, 7vh, 74px); height: clamp(44px, 7vh, 74px); }
  .crest:hover { outline: 2px solid var(--accent); outline-offset: 2px; }
  .purse { display: grid; justify-items: end; gap: clamp(2px, .6vh, 6px); min-width: 0; }
  .purse-right .purse { justify-items: start; }
  .purse b { min-height: 1em; font: 900 clamp(19px, 3vh, 31px)/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .purse small { min-height: 1em; color: var(--muted); font: 600 clamp(12px, 1.3vh, 14px)/1 var(--body); white-space: nowrap; }
  .purse small.poor { color: var(--accent-2); }
  .side { font: 800 13px/1 var(--body); letter-spacing: .08em; }
  .side.ct { color: var(--ct); } .side.t { color: var(--t); }
  .points { position: relative; min-width: 1.02em; color: var(--muted); font: 900 clamp(58px, 10vh, 108px)/.86 var(--display); font-variant-numeric: tabular-nums; text-align: center; }
  .points.up { color: var(--text); }
  .points.up:nth-of-type(1) { color: var(--accent); }
  /* Fora da Carreira o nome do time entra no lugar do lado, e o lado desce para a linha da compra. */
  :global(:root[data-theme='light']) .cast.named { --muted: #566069; --accent: #4f6900; --accent-2: #b03a0c; --danger: #b4231c; }
  .club i { font-style: normal; }
  .club { max-width: 100%; overflow: hidden; font: 800 clamp(15px, 2.1vh, 22px)/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .purse small .side { margin-right: 6px; font-size: 1em; }
  .round { display: grid; justify-items: center; gap: 2px; min-width: 74px; color: var(--muted); }
  .round small { font: 700 13px/1.1 var(--body); }
  .round b { color: var(--text); font: 900 clamp(26px, 3.6vh, 38px)/1 var(--display); font-variant-numeric: tabular-nums; }

  /* O mapa: feed na direita, o round no pé, a call por cima. Cada medida sai da altura do próprio quadro. */
  .stage { position: relative; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid var(--line); background: #080a0c; color: #edf2f3; container: lance / size; }
  .stage.asking { border: 2px solid var(--accent-2); }
  .art { position: absolute; inset: 0; background-position: center; background-size: cover; opacity: .5; }
  .stage > .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgb(8 10 12 / .5), rgb(8 10 12 / .28) 45%, rgb(8 10 12 / .86)); }
  .stage.asking > .art { opacity: .34; }
  .stage.answered > .art { opacity: .2; }
  .answered .where { display: none; }
  .where { position: absolute; top: clamp(8px, 2.6cqh, 16px); left: clamp(10px, 1.6cqw, 18px); display: grid; gap: 5px; max-width: 46%; margin: 0; }
  .where b { font: 900 clamp(22px, 6.4cqh, 36px)/1 var(--display); text-transform: uppercase; }
  .where span { color: #ced6da; font: 600 clamp(12px, 2.6cqh, 15px)/1.25 var(--body); }

  .feed { --row: clamp(19px, calc((100cqh - 40px) / 11 - 4px), 38px); position: absolute; top: clamp(6px, 2.4cqh, 14px); right: clamp(6px, 1.2cqw, 14px); display: grid; justify-items: end; gap: 4px; max-width: 72%; margin: 0; padding: 0; list-style: none; }
  .feed li { display: flex; align-items: center; gap: calc(var(--row) * .27); max-width: 100%; height: var(--row); padding: 0 calc(var(--row) * .36); border: 1px solid #2c363e; background: rgb(11 14 17 / .86); font: 700 calc(var(--row) * .48)/1 var(--body); animation: drop .18s ease-out; }
  .feed li.mine { border-color: #8ff2ff; }
  .feed b { overflow: hidden; font-family: inherit; font-stretch: inherit; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
  .who { color: #ff9c94; } .gone { color: #c8ff32; }
  .ours .who { color: #c8ff32; } .ours .gone { color: #ff9c94; }
  .gun { display: inline-flex; flex: none; height: calc(var(--row) * .62); color: #f4f8f9; }
  .gun :global(svg) { width: auto; height: 100%; }
  .flag { display: inline-flex; flex: none; width: calc(var(--row) * .74); height: calc(var(--row) * .74); color: #f4f8f9; }
  .flag :global(svg) { width: 100%; height: 100%; }
  .help { display: inline-flex; align-items: center; gap: 3px; min-width: 0; color: #b5c0c7; font-weight: 600; white-space: nowrap; }
  .help .flag { width: calc(var(--row) * .3); height: calc(var(--row) * .3); color: #b5c0c7; }
  .help .flag.flash { width: calc(var(--row) * .72); height: calc(var(--row) * .72); color: #f4f8f9; }
  .feed .bomb { color: #ff9c94; }
  .feed .bomb.ours { color: #c8ff32; }
  .c4 { padding: 3px 5px; background: #ff9c94; color: #14060a; font: 900 .8em/1 var(--body); }
  .ours .c4 { background: #c8ff32; color: #0c0f04; }
  /* A escolha no meio do round: o feed fica na tela, com lugar para as nove linhas que cabem até ali. */
  .split .feed { --row: clamp(16px, calc(56cqh / 9 - 4px), 30px); max-width: 45%; }
  .split .help { display: none; }
  @media (max-width: 679px) { .split .feed { display: none; } }
  @keyframes drop { from { opacity: 0; transform: translateY(-6px); } }

  .now { position: absolute; inset: auto 0 clamp(10px, 4cqh, 26px); display: grid; justify-items: center; gap: clamp(2px, 1cqh, 8px); margin: 0; padding: 0 16px; text-align: center; }
  .now b { font: 900 clamp(30px, 13cqh, 84px)/.92 var(--display); font-variant-numeric: tabular-nums; text-transform: uppercase; }
  .now span { color: #ced6da; font: 600 clamp(12.5px, 3cqh, 18px)/1.25 var(--body); }
  .now span.planted { color: #ff9c5a; font-weight: 700; }
  .now .defuse { display: grid; justify-items: center; gap: 3px; width: min(300px, 78cqw); color: #ffd27a; }
  .now .defuse > span { color: inherit; font-weight: 700; white-space: nowrap; }
  .now .defuse.kit { color: #8fe3ff; }
  .defuse em { color: #f4f8f9; font-style: normal; font-weight: 800; }
  .wire { display: block; width: 100%; height: 5px; background: rgb(255 255 255 / 16%); }
  .wire i { display: block; width: 100%; height: 100%; background: currentColor; transform-origin: left; transition: transform .1s linear; }
  .now.told b { color: #ff8f86; font-size: clamp(28px, 11cqh, 68px); }
  .now.told.good b { color: #c8ff32; }
  .versus i { margin: 0 .22em; color: #98a2a9; font-size: .62em; font-style: normal; }
  .ask { position: absolute; inset: 0; min-width: 0; overflow: hidden auto; }
  /* Quadro baixo: na call o mapa é só dela. */
  @container lance (max-height: 479px) { .asking .where { display: none; } }

  .line { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-width: 0; padding: 0 14px; overflow: hidden; border: 1px solid var(--line); background: var(--surface); }
  .line.coach, .line.good { border-color: color-mix(in srgb, var(--accent) 70%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
  .line.bad { border-color: color-mix(in srgb, var(--danger) 60%, var(--line)); }
  .line p { display: flex; flex: 1 1 0; align-items: center; gap: 12px; min-width: 0; margin: 0; font: 600 clamp(13px, 1.5vh, 16px)/1.25 var(--body); }
  .line p b { flex: none; color: var(--accent); font: 800 clamp(16px, 1.9vh, 20px)/1 var(--display); text-transform: uppercase; }
  .line p span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }

  /* Botões da linha nos outros modos: cabem nela sem esticar. */
  .line :global(.cast-btn) { display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 8px; height: calc(100% - 8px); min-height: 0; max-height: 36px; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); border-radius: 0; background: var(--surface-2); color: var(--text); font: 700 13px/1 var(--body); white-space: nowrap; cursor: pointer; }
  .line :global(.cast-btn:hover:not(:disabled)) { border-color: var(--accent); color: var(--accent); }
  .line :global(.cast-btn.go) { border-color: var(--accent); background: var(--accent); color: #0c0f04; }
  :global(:root[data-theme='light']) .line :global(.cast-btn.go) { color: #fff; }
  .line :global(.cast-btn:disabled) { border-style: dashed; background: transparent; color: var(--muted); cursor: default; }

  .rounds { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); gap: 4px; min-width: 0; margin: 0; padding: clamp(4px, .7vh, 9px) 10px; border: 1px solid var(--line); background: var(--surface); list-style: none; }
  .rounds li { position: relative; display: grid; place-items: center; min-width: 0; min-height: 0; border: 1px solid var(--line); background: var(--surface-2); color: color-mix(in srgb, var(--muted) 70%, var(--surface)); }
  .rounds li.turn { margin-right: 9px; }
  .rounds li.turn::after { content: ''; position: absolute; inset-block: 0; right: -9px; width: 1px; background: color-mix(in srgb, var(--muted) 60%, transparent); }
  .rounds b { font: 700 11px/1 var(--body); font-variant-numeric: tabular-nums; }
  .rounds button { display: grid; align-content: center; justify-items: center; gap: 3px; width: 100%; height: 100%; min-height: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
  .rounds svg { width: clamp(11px, 1.7vh, 17px); height: clamp(11px, 1.7vh, 17px); }
  .rounds .won { border-color: color-mix(in srgb, var(--win) 52%, var(--line)); background: color-mix(in srgb, var(--win) 13%, var(--surface)); color: var(--win); }
  .rounds .lost { border-color: color-mix(in srgb, var(--loss) 48%, var(--line)); background: color-mix(in srgb, var(--loss) 14%, var(--surface)); color: color-mix(in srgb, var(--loss) 74%, var(--text)); }
  .rounds .live { border-color: var(--accent-2); background: color-mix(in srgb, var(--accent-2) 13%, var(--surface)); color: var(--accent-2); }
  /* O round da sua call: uma barrinha azul embaixo. */
  .rounds .call button::after { content: ''; position: absolute; inset: auto 0 0; height: 3px; background: #8ff2ff; }
  .rounds.long { gap: 2px; }

  .maps { display: grid; grid-template-columns: repeat(var(--maps), minmax(0, 1fr)); gap: 6px; min-width: 0; margin: 0; padding: 0; list-style: none; }
  .maps li { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; padding: 0 clamp(8px, .8vw, 14px); overflow: hidden; border: 1px solid var(--line); background: #11161a; color: #edf2f3; }
  .maps .art { opacity: .28; }
  .maps li > :not(.art) { position: relative; }
  .maps span { display: grid; gap: 3px; min-width: 0; }
  .maps span b { font: 800 clamp(16px, 2vh, 20px)/1 var(--display); text-transform: uppercase; }
  .maps small { overflow: hidden; color: #b8c0c5; font: 600 12px/1.1 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .maps strong { flex: none; color: #edf2f3; font: 900 clamp(20px, 2.7vh, 28px)/1 var(--display); font-variant-numeric: tabular-nums; }
  .maps .won strong { color: #c8ff32; } .maps .lost strong { color: #ff8f86; }
  .maps .free { background: var(--surface); color: var(--muted); } .maps .free small { color: var(--muted); }
  .maps .live { border-color: var(--accent-2); }
  .maps .live strong, .maps .live small { color: #ff8c5a; }

  .now-kills em.by b { display: none; }
  @media (max-width: 1499px) { .kd small { display: none; } .cast { gap: 8px; } .roster { gap: 6px; } .tag { padding: 0 9px; } }
  @media (max-height: 719px) { .now-kills em:not(.by) { display: none; } .round .maps-won { display: none; } }

  /* Janela estreita de computador e tablet deitado: a Carreira não chega aqui. */
  @media (min-width: 1024px) and (max-width: 1239px) { .cast { grid-template-columns: 196px minmax(0, 1fr) 196px; } .score { gap: 8px; padding: 0 8px; } .points { font-size: clamp(46px, 7vh, 72px); } .round { min-width: 58px; } .named .nick { font-size: min(21px, calc((100cqw - 30px) * .68 / var(--len) / .56)); } }

  /* Celular em pé: placar, rounds em duas linhas, o mapa e os dez jogadores em duas colunas embaixo dele. */
  @media (max-width: 1023px) {
    .cast { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: 60px 40px minmax(0, 1fr) auto 36px; gap: 5px; }
    .mid { display: contents; }
    .score { grid-area: 1 / 1 / auto / -1; grid-template-columns: auto minmax(0, 1fr) auto auto auto minmax(0, 1fr) auto; gap: 5px; padding: 0 6px; }
    .crest :global(.team-badge) { width: 32px; height: 32px; }
    .purse { gap: 2px; } .purse b { font-size: 15.5px; } .purse small { font-size: 11px; letter-spacing: -.01em; } .side { font-size: 12px; }
    .points { min-width: .92em; font-size: 42px; }
    .round { min-width: 42px; } .round small { font-size: 11.5px; } .round b { font-size: 21px; } .round .maps-won { display: block; }
    .rounds { grid-area: 2 / 1 / auto / -1; grid-template-columns: repeat(var(--half), minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 3px; padding: 0; border: 0; background: none; }
    .rounds li.turn { margin-right: 0; } .rounds li.turn::after { display: none; }
    .rounds svg { display: none; } .rounds b { font-size: 11px; }
    .stage { grid-area: 3 / 1 / auto / -1; }
    .where { max-width: 34%; } .where b { font-size: 20px; }
    .feed { --row: clamp(18px, calc((100cqh - 74px) / 11 - 3px), 27px); gap: 3px; max-width: calc(100% - 12px); }
    .feed li { font-size: calc(var(--row) * .5); }
    .now b { font-size: clamp(26px, 9cqh, 40px); } .now.told b { font-size: clamp(24px, 8.4cqh, 36px); } .now { bottom: 8px; gap: 1px; } .now span { font-size: 12.5px; }
    .line { display: none; }
    .roster { grid-area: 4 / 1; grid-template-rows: repeat(5, 25px); gap: 3px; }
    .roster.foe { grid-area: 4 / 2; }
    .face { width: 25px; }
    .tag { display: flex; align-items: center; gap: 6px; padding: 0 7px; } .foe .tag { flex-direction: row-reverse; }
    .nick { flex: 1 1 0; min-width: 0; font-size: 15.5px; }
    .kd b { font-size: 16px; } .kd small, .now-kills em:not(.by) { display: none; } .now-kills em.by { max-width: 52px; margin-inline: 2px; font-size: 11px; } .now-kills em.by span { display: none; } .now-kills em.by b { display: inline; font: inherit; } .now-kills:has(.by) > i { display: none; }
    .now-kills { gap: 2px; order: 1; } .foe .now-kills { order: 0; } .now-kills i { width: 4px; height: 10px; }
    .maps { grid-area: 5 / 1 / auto / -1; gap: 4px; }
    .maps li { padding: 0 7px; } .maps small { display: none; } .maps span b { overflow: hidden; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; } .maps strong { font-size: 17px; }
  }
  /* Fora da Carreira a linha do recado e dos controles (pausa tática, voto) também aparece no celular. */
  @media (max-width: 1023px) {
    .cast.named { grid-template-rows: 60px 40px minmax(0, 1fr) auto 44px 36px; }
    .named .line { display: flex; grid-area: 5 / 1 / auto / -1; gap: 8px; padding: 0 5px 0 10px; }
    .named .line p { font-size: 12.5px; }
    .named .maps { grid-area: 6 / 1 / auto / -1; }
    .club { font-size: 13px; letter-spacing: 0; } .named.purse b { font-size: 15px; } .named.purse small { overflow: hidden; max-width: 100%; text-overflow: ellipsis; } .purse small .side { margin-right: 4px; }
  }
  /* Celular: o ano do time dá lugar ao nome inteiro (ele segue no título e no elenco), e na MD5 o placar vai embaixo do mapa. */
  @media (max-width: 679px) {
    .club i { display: none; } .club { font-size: clamp(10.5px, calc(146px / var(--len)), 13px); }
    .named .many li { flex-direction: column; justify-content: center; gap: 2px; padding: 0 2px; } .named .many span b { font-size: 12.5px; } .named .many strong { font-size: 14px; }
  }
  /* Tablet em pé: a mesma ordem do celular, com letra e quadro de tablet. */
  @media (min-width: 680px) and (max-width: 1023px) and (min-height: 740px) {
    .cast.named { grid-template-rows: 92px 58px minmax(0, 1fr) auto 48px 52px; gap: 8px; }
    .crest :global(.team-badge) { width: 58px; height: 58px; } .score { gap: 14px; padding: 0 14px; }
    .club { font-size: 19px; } .named.purse b { font-size: 24px; } .named.purse small { font-size: 13px; } .points { font-size: 68px; } .round b { font-size: 30px; } .round small { font-size: 13px; }
    .rounds b { font-size: 13px; } .roster { grid-template-rows: repeat(5, 34px); gap: 5px; } .face { width: 34px; } .nick { font-size: 20px; } .kd b { font-size: 20px; } .now-kills i { width: 6px; height: 13px; }
    .maps span b { font-size: 18px; } .maps strong { font-size: 22px; } .where b { font-size: 26px; }
  }
  /* Celular baixo: os jogadores saem, o mapa e a call ficam com o lugar. */
  @media (max-width: 1023px) and (max-height: 739px) { .cast { grid-template-rows: 54px 36px minmax(0, 1fr) 32px; } .roster, .roster.foe { display: none; } .maps { grid-area: 4 / 1 / auto / -1; }
  }
  /* Com a linha a mais, isso começa um pouco antes. */
  @media (max-width: 1023px) and (max-height: 789px) { .cast.named { grid-template-rows: 54px 36px minmax(0, 1fr) 44px 32px; } .named .roster, .named .roster.foe { display: none; } .named .line { grid-area: 4 / 1 / auto / -1; } .named .maps { grid-area: 5 / 1 / auto / -1; } }
  /* Telas de 360: o dinheiro não encosta no escudo, nem com US$ 16.000. */
  @media (max-width: 379px) { .score { gap: 4px; padding: 0 4px; } .crest :global(.team-badge) { width: 28px; height: 28px; } .points { font-size: 36px; } .round { min-width: 38px; } .round small { font-size: 11px; } .purse b, .named.purse b { font-size: 13px; } }

  @media (prefers-reduced-motion: reduce) { .feed li { animation: none; } .roster li { transition: none; } .spark { animation: none; } }
</style>
