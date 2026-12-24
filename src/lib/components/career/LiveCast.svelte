<script lang="ts">
  // A partida da Carreira como transmissão: os dez jogadores com foto dos dois lados, o placar com o dinheiro em cima, o
  // mapa com o feed (arma e cada detalhe da kill) no meio, o coach, os rounds e os mapas embaixo. O seu time fica sempre
  // na esquerda. Tamanho marcado: nada muda de lugar entre round, call, resultado e fim do mapa.
  import './hub.css';
  import { onDestroy, type Snippet } from 'svelte';
  import RoundDetailSheet from '$lib/components/RoundDetailSheet.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { RoundInspection } from '$lib/components/round-inspection';
  import { KILL_FLAG_ICONS, KILL_FLAG_LABELS, killFlags } from '$lib/game/killfeedIcons';
  import { getMapName } from '$lib/game/maps';
  import { playGameSound } from '$lib/game/offlineAudio';
  import { createOfflineMomentTracker } from '$lib/game/offlinePresentation';
  import { WEAPON_LABELS, type RoundFlash } from '$lib/game/roundPresentation';
  import { shownWeapon } from '$lib/game/shownWeapon';
  import { WEAPON_ICONS } from '$lib/game/sandbox/weaponIcons';
  import { LAST_ROUND_FEED_FACTOR, getCommittedRounds, getDecidedMaps, shouldCommitInstantly } from '$lib/game/seriesPresentation';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import { castCells, castLines, mySideOf, streakOf, type CastPlayer } from '$lib/game/playerCareer/broadcast';
  import type { BuyType, RoundDetail, RoundEnding, SeriesResult, TeamSide } from '$lib/game/types';

  /** `crest` é a org do escudo: no motor o seu time tem um id próprio. */
  interface CastTeam { id: string; crest: string; name: string; players: CastPlayer[] }

  export let series: SeriesResult;
  export let mine: TeamSide;
  export let us: CastTeam;
  export let them: CastTeam;
  export let activeMap = 0;
  export let visibleRounds = 0;
  export let finished = false;
  /** Milissegundos por round: as kills caem ao longo de 85% dele. Abaixo de 400 aparecem de uma vez. */
  export let delay = 1500;
  /** Só na hora da call: o lado e o dinheiro por jogador antes da compra. */
  export let board: { side: 'ct' | 't' | null; ours: number; theirs: number } | null = null;
  export let decisionOpen = false;
  /** O resultado da call ocupa o quadro inteiro: o feed sai para o texto ficar no centro. */
  export let feedOff = false;
  /** A linha debaixo do mapa: o coach ou um recado da partida. Sem ela, a linha só tem os controles. */
  export let line: { who: string | null; text: string; tone?: 'good' | 'bad' } | null = null;
  /** O que entra por cima do mapa (a call, o resultado dela) e os controles da linha debaixo dele. */
  export let decision: Snippet | null = null;
  export let controls: Snippet | null = null;
  export let onTeam: (side: 'us' | 'them') => void = () => {};
  export let onRoundResolved: (map: number, round: number) => void = () => {};

  const ENDING: Record<RoundEnding, string> = { elimination: 'Todos eliminados', bomb: 'A C4 explodiu', defuse: 'C4 desarmada', time: 'O tempo acabou' };
  const BUY: Record<BuyType, string> = { pistol: 'Pistol', eco: 'Eco', force: 'Forçada', full: 'Full buy' };
  const SIDE = { ct: 'CT', t: 'TR' } as const;
  const FLAGS = KILL_FLAG_LABELS['pt-BR'];
  const ENDING_ICON: Record<RoundEnding, string> = {
    elimination: 'M6 6l12 12M18 6L6 18',
    bomb: 'M12 3v3M12 21v-3M3 12h3M21 12h-3M5.6 5.6l2.2 2.2M18.4 18.4l-2.2-2.2M18.4 5.6l-2.2 2.2M5.6 18.4l2.2-2.2M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7',
    defuse: 'M12 3l7 3v5c0 4.6-2.9 8.2-7 10c-4.1-1.8-7-5.4-7-10V6zM8.8 11.8l2.3 2.3l4.3-4.6',
    time: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 8v4.4l2.8 1.8'
  };
  const usd = (value: number) => `US$ ${value.toLocaleString('pt-BR')}`;
  const other: TeamSide = mine === 'a' ? 'b' : 'a';

  $: map = series.maps[activeMap];
  $: decided = getDecidedMaps(series);
  $: mapId = map?.mapId ?? decided[activeMap]?.mapId;
  $: mapName = getMapName(mapId, activeMap + 1, 'Mapa');
  $: details = (map?.details ?? []).filter((detail): detail is RoundDetail => Boolean(detail));
  $: shown = visibleRounds > 0 ? details.find((detail) => detail.number === visibleRounds) ?? null : null;
  // O último round do mapa roda mais devagar: dá para ver a última kill antes de o mapa fechar.
  $: pace = map?.winnerId && visibleRounds >= map.rounds.length ? delay * LAST_ROUND_FEED_FACTOR : delay;
  let shownKills = 0;
  let timers: number[] = [];
  let feedCursor = '';
  let resolved = { map: -1, round: 0 };
  $: reveal(shown ? `${activeMap}:${shown.number}:${shown.kills.length}` : '', shown, pace);
  $: committed = finished ? visibleRounds : getCommittedRounds(visibleRounds, resolved.map === activeMap ? resolved.round : 0, Boolean(shown?.kills.length), shouldCommitInstantly({ delay }));
  $: rolling = !finished && committed < visibleRounds;
  $: last = committed > 0 ? map?.rounds[committed - 1] ?? null : null;
  $: mapOver = Boolean(map?.winnerId && map.rounds.length && committed >= map.rounds.length);
  $: score = { us: last?.[mine] ?? 0, them: last?.[other] ?? 0 };
  /** Na hora da call o round ainda não rolou: os dez de pé, com os números até o round anterior. */
  $: lines = castLines(details, committed, board ? null : shown, shownKills);
  $: alive = { us: us.players.filter((player) => !lines.get(player.id)?.dead).length, them: them.players.filter((player) => !lines.get(player.id)?.dead).length };
  $: cells = castCells(map?.rounds ?? [], details, committed, decisionOpen && board ? visibleRounds + 1 : rolling ? visibleRounds : null, mine);
  $: streak = streakOf(details, committed, mine);
  $: side = board?.side ?? (shown ? mySideOf(shown, mine) : null);
  $: where = [side ? `Vocês de ${SIDE[side]}` : null, streak >= 2 ? `${streak} rounds seguidos a favor` : streak <= -2 ? `${-streak} rounds seguidos contra` : null].filter(Boolean).join(', ');
  $: roundNow = board ? visibleRounds + 1 : visibleRounds;
  $: closed = (index: number) => finished || index < activeMap || (index === activeMap && mapOver);
  $: wins = { us: series.maps.filter((item, index) => closed(index) && item.winnerId === us.id).length, them: series.maps.filter((item, index) => closed(index) && item.winnerId === them.id).length };
  /** O dinheiro do topo: na call, o de antes da compra; fora dela, o do round que está na tela, com a compra feita. */
  $: cash = board ? { us: { money: board.ours, buy: null }, them: { money: board.theirs, buy: null } }
    : shown ? { us: shown.economy[mine], them: shown.economy[other] } : null;
  $: lastDetail = committed > 0 ? details.find((detail) => detail.number === committed) ?? null : null;
  $: observe(series.id, activeMap, committed, lastDetail, mapOver, finished);
  $: bomb = shown && shownKills >= shown.kills.length ? bombLine(shown) : null;
  $: headline = finished ? { title: `Série ${series[mine === 'a' ? 'scoreA' : 'scoreB']}-${series[mine === 'a' ? 'scoreB' : 'scoreA']}`, sub: series.winnerId === us.id ? 'Vocês passaram' : `Deu ${them.name}`, good: series.winnerId === us.id }
    : mapOver ? { title: `${mapName} ${score.us}-${score.them}`, sub: map?.winnerId === us.id ? 'Mapa de vocês' : 'Mapa deles', good: map?.winnerId === us.id }
      : moment ? { title: moment.title, sub: moment.subtitle, good: (moment.side === mine) }
        : lastDetail && !rolling ? { title: lastDetail.winner === mine ? 'Round de vocês' : 'Round deles', sub: ENDING[lastDetail.ending], good: lastDetail.winner === mine } : null;

  function reveal(cursor: string, detail: RoundDetail | null, roundDelay: number) {
    if (cursor === feedCursor) return;
    feedCursor = cursor;
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
    if (!detail) { shownKills = 0; return; }
    if (roundDelay < 400 || typeof window === 'undefined') { shownKills = detail.kills.length; resolve(detail.number); return; }
    shownKills = 0;
    const lastSecond = Math.max(1, detail.kills.at(-1)?.second ?? 1);
    if (!detail.kills.length) resolve(detail.number);
    detail.kills.forEach((kill, index) => {
      timers.push(window.setTimeout(() => {
        shownKills = index + 1;
        if (shownKills >= detail.kills.length) resolve(detail.number);
      }, Math.round(roundDelay * 0.85 * kill.second / lastSecond)));
    });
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
      moment = track(id, mapIndex, round, detail, 'pt-BR');
      if (moment?.kind === 'ace' || moment?.kind === 'clutch' || moment?.kind === 'comeback') playGameSound(moment.kind);
    }
    const before = baseline;
    baseline = { mapOver: over, finished: done, map: mapIndex };
    if (!before) return;
    if (done && !before.finished) playGameSound(series.winnerId === us.id ? 'seriesWon' : 'seriesLost');
    else if (!done && over && !(before.mapOver && before.map === mapIndex)) playGameSound(series.maps[mapIndex]?.winnerId === us.id ? 'mapWon' : 'mapLost');
  }

  /** A C4 no feed: quem plantou e quem desarmou, quando o round registrou. */
  function bombLine(detail: RoundDetail): { text: string; good: boolean } | null {
    const who = (name?: string) => (name ? ` por ${name}` : '');
    const attack = detail.sideA === 't' ? 'a' : 'b';
    if (detail.ending === 'bomb') return { text: `C4 plantada${who(detail.bomb?.plantedByName)}, explodiu`, good: attack === mine };
    if (detail.ending === 'defuse') return { text: `C4 desarmada${who(detail.bomb?.defusedByName)}`, good: attack !== mine };
    if (detail.ending === 'time') return { text: 'O tempo acabou, os TR não plantaram', good: attack !== mine };
    return detail.bomb?.plantedByName ? { text: `C4 plantada por ${detail.bomb.plantedByName}`, good: attack === mine } : null;
  }

  let inspected: RoundInspection | null = null;
  let trigger: HTMLElement | null = null;
  function inspect(number: number, event: MouseEvent) {
    const detail = details.find((item) => item.number === number);
    const at = map?.rounds[number - 1];
    if (!detail || !at) return;
    trigger = event.currentTarget as HTMLElement;
    inspected = { number, score: { a: at.a, b: at.b }, winner: detail.winner, overtime: detail.overtime, detail };
  }

  const initials = (nick: string) => nick.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
  let broken: Record<string, boolean> = {};

  onDestroy(() => timers.forEach((timer) => window.clearTimeout(timer)));
</script>

{#snippet roster(team: CastTeam, foe: boolean)}
  <ul class="roster" class:foe aria-label={team.name}>
    {#each team.players as player (player.id)}
      {@const stat = lines.get(player.id)}
      <li class:me={player.me} class:dead={stat?.dead}>
        <span class="face" aria-hidden="true">
          {#if player.photo && !broken[player.id]}<img src={player.photo} alt="" decoding="async" on:error={() => (broken = { ...broken, [player.id]: true })} />{:else}<b>{initials(player.nick)}</b>{/if}
        </span>
        <span class="tag" style={`--len: ${Math.max(6, player.nick.length)}`}>
          <b class="nick">{player.nick}</b>
          <span class="kd"><b>{stat?.kills ?? 0}<i>/</i><i>{stat?.deaths ?? 0}</i></b><small>matou / morreu</small></span>
          <span class="now-kills">{#if stat?.round}<span class="sr">{stat.round} no round</span>{#each Array(stat.round) as _}<i></i>{/each}{/if}{#if stat?.dead}<em>fora do round</em>{/if}</span>
        </span>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet purse(team: { money: number; buy: BuyType | null } | undefined, at: 'ct' | 't' | null)}
  <span class="purse" title="Dinheiro médio por jogador">
    {#if at}<span class="side {at}">{SIDE[at]}</span>{/if}
    <b>{team ? usd(team.money) : ''}</b>
    <small class:poor={team?.buy === 'eco' || team?.buy === 'force'}>{team ? team.buy ? BUY[team.buy] : 'na mão' : ''}</small>
  </span>
{/snippet}

<section class="cast" aria-label={`${us.name} contra ${them.name}`}>
  {@render roster(us, false)}

  <div class="mid">
    <header class="score">
      <button type="button" class="crest" aria-label={`Ver ${us.name}`} on:click={() => onTeam('us')}><TeamBadge id={us.crest} name={us.name} size="xl" /></button>
      {@render purse(cash?.us, side)}
      <b class="points" class:up={score.us >= score.them}>{score.us}</b>
      <span class="round"><small>Round</small><b>{roundNow || 1}</b><small class="maps-won">Mapas {wins.us}-{wins.them}</small></span>
      <b class="points" class:up={score.them > score.us}>{score.them}</b>
      <span class="purse-right">{@render purse(cash?.them, side ? (side === 'ct' ? 't' : 'ct') : null)}</span>
      <button type="button" class="crest" aria-label={`Ver ${them.name}`} on:click={() => onTeam('them')}><TeamBadge id={them.crest} name={them.name} size="xl" /></button>
    </header>

    <div class="stage" class:asking={decisionOpen && !feedOff} class:answered={feedOff} data-lance>
      {#if mapImageSrc(mapId)}<i class="art" style={`background-image: url(${mapImageSrc(mapId)})`} aria-hidden="true"></i>{/if}
      <p class="where"><b>{mapName}</b><span>{where}</span></p>
      {#if shown && !feedOff && !board}
        <ul class="feed" aria-label={`Kills do round ${shown.number}`}>
          {#each shown.kills.slice(0, shownKills) as kill, index (`${activeMap}-${shown.number}-${index}`)}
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
          {/each}
          {#if bomb}<li class="bomb" class:ours={bomb.good}><i class="c4" aria-hidden="true">C4</i><span>{bomb.text}</span></li>{/if}
        </ul>
      {/if}
      {#if decisionOpen}
        <div class="ask">{#if decision}{@render decision()}{/if}</div>
      {:else if rolling}
        <p class="now"><b class="versus">{alive.us}<i>x</i>{alive.them}</b><span>vivos no round {visibleRounds}</span></p>
      {:else if headline}
        <p class="now told" class:good={headline.good} role="status"><b>{headline.title}</b><span>{headline.sub}</span></p>
      {/if}
    </div>

    <div class="line" class:coach={line?.who} class:good={line?.tone === 'good'} class:bad={line?.tone === 'bad'}>
      {#if line}<p role="status">{#if line.who}<b>{line.who}</b>{/if}<span>{line.text}</span></p>{/if}
      {#if controls}{@render controls()}{/if}
    </div>

    <ol class="rounds" class:long={cells.length > 24} style={`--cols: ${cells.length}; --half: ${cells.length / 2}`} aria-label="Rounds do mapa">
      {#each cells as cell (cell.number)}
        <li class={cell.state} class:turn={cell.number === 12 || (cell.number >= 24 && (cell.number - 24) % 3 === 0 && cell.number < cells.length)} class:call={cell.call}>
          {#if cell.state === 'won' || cell.state === 'lost'}
            <button type="button" aria-label={`Round ${cell.number}: ${cell.state === 'won' ? 'de vocês' : 'deles'}${cell.ending ? `, ${ENDING[cell.ending].toLowerCase()}` : ''}${cell.call ? ', sua call' : ''}`} on:click={(event) => inspect(cell.number, event)}>
              {#if cell.ending}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={ENDING_ICON[cell.ending]} /></svg>{/if}
              <b>{cell.feat ?? cell.number}</b>
            </button>
          {:else}<b>{cell.number}</b>{/if}
        </li>
      {/each}
    </ol>

    <ol class="maps" aria-label="Mapas da série" style={`--maps: ${Math.max(1, decided.length)}`}>
      {#each decided as item, index (item.mapId)}
        {@const at = series.maps.findIndex((played) => played.mapId === item.mapId)}
        {@const live = at === activeMap && !closed(at)}
        {@const done = at >= 0 && closed(at)}
        {@const result = done ? { us: mine === 'a' ? series.maps[at].scoreA : series.maps[at].scoreB, them: mine === 'a' ? series.maps[at].scoreB : series.maps[at].scoreA } : live ? score : null}
        <li class:live class:won={done && result && result.us > result.them} class:lost={done && result && result.us < result.them}>
          {#if mapImageSrc(item.mapId)}<i class="art" style={`background-image: url(${mapImageSrc(item.mapId)})`} aria-hidden="true"></i>{/if}
          <span><b>{getMapName(item.mapId)}</b><small>{live ? 'Jogando agora' : finished && !done ? 'Não precisou' : item.action === 'decider' ? 'Decisivo' : item.teamId === us.id ? 'Pick de vocês' : 'Pick deles'}</small></span>
          {#if result}<strong>{result.us}-{result.them}</strong>{/if}
        </li>
      {/each}
    </ol>
  </div>

  {@render roster(them, true)}
</section>

{#if inspected}
  <RoundDetailSheet inspection={inspected} {trigger} userIsA={mine === 'a'} language="pt-BR" teamNames={mine === 'a' ? { a: us.name, b: them.name } : { a: them.name, b: us.name }} onClose={() => (inspected = null)} />
{/if}

<style>
  .cast { --win: var(--accent); --loss: var(--danger); display: grid; grid-template-columns: clamp(214px, 17.2vw, 330px) minmax(0, 1fr) clamp(214px, 17.2vw, 330px); gap: 10px; height: 100%; min-height: 0; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

  /* Os dez jogadores. */
  .roster { display: grid; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: 8px; min-width: 0; min-height: 0; margin: 0; padding: 0; list-style: none; }
  .roster li { display: flex; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid var(--line); background: var(--surface); container-type: inline-size; transition: opacity .2s ease; }
  .roster li.me { border-color: #8ff2ff; }
  .roster li.dead { opacity: .42; }
  .foe li { flex-direction: row-reverse; }
  .face { position: relative; flex: none; width: clamp(64px, 32%, 104px); overflow: hidden; background: #2b373f; }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  .face b { position: absolute; inset: 0; display: grid; place-items: center; color: #aebbc3; font: 900 44px/1 var(--display); }
  .me .face { background: #235b67; }
  .me .face b { color: #8ff2ff; }
  .tag { display: grid; flex: 1 1 0; align-content: center; gap: clamp(2px, .7vh, 7px); min-width: 0; padding: 0 12px; }
  .foe .tag { justify-items: end; text-align: right; }
  .nick { max-width: 100%; overflow: hidden; font: 900 min(25px, calc((100cqw - 30px) * .68 / var(--len) / .5))/1.05 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .me .nick { color: #8ff2ff; }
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
  .points { min-width: 1.02em; color: var(--muted); font: 900 clamp(58px, 10vh, 108px)/.86 var(--display); font-variant-numeric: tabular-nums; text-align: center; }
  .points.up { color: var(--text); }
  .points.up:nth-of-type(1) { color: var(--accent); }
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
  .feed b { overflow: hidden; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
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
  @keyframes drop { from { opacity: 0; transform: translateY(-6px); } }

  .now { position: absolute; inset: auto 0 clamp(10px, 4cqh, 26px); display: grid; justify-items: center; gap: clamp(2px, 1cqh, 8px); margin: 0; padding: 0 16px; text-align: center; }
  .now b { font: 900 clamp(30px, 13cqh, 84px)/.92 var(--display); font-variant-numeric: tabular-nums; text-transform: uppercase; }
  .now span { color: #ced6da; font: 600 clamp(12.5px, 3cqh, 18px)/1.25 var(--body); }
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
  .maps .live { border-color: var(--accent-2); }
  .maps .live strong, .maps .live small { color: #ff8c5a; }

  @media (max-width: 1499px) { .kd small { display: none; } .cast { gap: 8px; } .roster { gap: 6px; } .tag { padding: 0 9px; } }
  @media (max-height: 719px) { .now-kills em { display: none; } .round .maps-won { display: none; } }

  /* Celular em pé: placar, rounds em duas linhas, o mapa e os dez jogadores em duas colunas embaixo dele. */
  @media (max-width: 679px) {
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
    .face { width: 25px; } .face b { font-size: 14px; }
    .tag { display: flex; align-items: center; gap: 6px; padding: 0 7px; } .foe .tag { flex-direction: row-reverse; }
    .nick { flex: 1 1 0; min-width: 0; font-size: 15.5px; }
    .kd b { font-size: 16px; } .kd small, .now-kills em { display: none; }
    .now-kills { gap: 2px; order: 1; } .foe .now-kills { order: 0; } .now-kills i { width: 4px; height: 10px; }
    .maps { grid-area: 5 / 1 / auto / -1; gap: 4px; }
    .maps li { padding: 0 7px; } .maps small { display: none; } .maps span b { overflow: hidden; font-size: 14px; text-overflow: ellipsis; white-space: nowrap; } .maps strong { font-size: 17px; }
  }
  /* Celular baixo: os jogadores saem, o mapa e a call ficam com o lugar. */
  @media (max-width: 679px) and (max-height: 739px) { .cast { grid-template-rows: 54px 36px minmax(0, 1fr) 32px; } .roster, .roster.foe { display: none; } .maps { grid-area: 4 / 1 / auto / -1; } }

  @media (prefers-reduced-motion: reduce) { .feed li { animation: none; } .roster li { transition: none; } }
</style>
