<script lang="ts">
  // O que aconteceu lá fora: campeões e MVPs, trocas da temporada e o que vem aí (worldView.ts, sem spoiler). Entre
  // temporadas, o mercado da virada e as promessas da cena.
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { circuitProgress } from '$lib/game/playerCareer/circuitRunner';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { worldEventsView, worldMovesView } from '$lib/game/playerCareer/worldView';
  import { changeAfterMajor } from '$lib/game/playerCareer/mapRotation';
  import { headlinesOf, majorRecapOf, newsOf, type HeadlineLine, type MajorRecap, type NewsLine } from './hubView';

  export let state: PlayerCareerState;
  export let onWorld: () => void;
  export let prospects: Array<{ key: string; nick: string; detail: string; note: string }> = [];
  export let market: Array<{ key: string; nick: string; detail: string }> = [];

  /** Central em uma tela: enche o que sobrar da coluna e rola por dentro quando tem assunto demais. */
  export let desk = false;

  let news: NewsLine[] = [];
  let headlines: HeadlineLine[] = [];
  let recap: MajorRecap | null = null;
  function refresh(_tick: number, current: PlayerCareerState) {
    const events = worldEventsView(current);
    const moves = worldMovesView(current);
    recap = majorRecapOf(events, (year, month) => changeAfterMajor(current, year, month));
    // As trocas são da virada do ano: manchete até março; depois os resultados tomam a frente.
    headlines = !current.calendar || events.month <= 3 ? headlinesOf(moves) : [];
    news = newsOf(events, moves, headlines.length ? 4 : 5, new Set([...headlines.map((line) => line.key), ...(recap ? [recap.key] : [])]));
  }
  $: refresh($circuitProgress.tick, state);
  $: told = new Set(headlines.map((line) => line.title.split(' ')[0]));
  $: marketRest = market.filter((move) => !told.has(move.nick));
  $: turning = prospects.length > 0 || market.length > 0;
</script>

<section class="cx-panel" class:desk aria-label="Notícias do mundo">
  <header class="cx-head"><h2 class="cx-title">{turning ? 'Virada do ano' : 'No mundo'}</h2><button type="button" class="cx-link" on:click={onWorld}>Abrir o Mundo</button></header>
  {#if recap}
    <div class="recap">
      <h3>{recap.name}</h3>
      <p class="champ"><TeamBadge orgId={recap.champion.orgId} name={recap.champion.name} size="sm" /><b>{recap.champion.name} é campeão{recap.champion.mine ? '. É o seu time' : ''}</b></p>
      <dl>
        {#if recap.runnerUp}<div><dt>Vice</dt><dd>{recap.runnerUp}</dd></div>{/if}
        {#if recap.mvp}<div><dt>MVP</dt><dd>{recap.mvp}</dd></div>{/if}
        {#if recap.mine}<div><dt>Você</dt><dd>{recap.mine}</dd></div>{/if}
        {#if recap.maps}<div><dt>Mapas</dt><dd>{recap.maps}</dd></div>{/if}
      </dl>
    </div>
  {/if}
  {#if headlines.length}
    <ul class="heads" aria-label="Manchetes de elenco">
      {#each headlines as line (line.key)}
        <li><TeamBadge orgId={line.orgId} name={line.orgName} size="sm" /><p><b>{line.title}</b><span>{line.detail}</span></p></li>
      {/each}
    </ul>
  {/if}
  {#if turning}
    {#if marketRest.length}
      <h3>Mercado da cena</h3>
      <ul class="lines">{#each marketRest as move (move.key)}<li><b>{move.nick}</b><span>{move.detail}</span></li>{/each}</ul>
    {/if}
    {#if prospects.length}
      <h3>Promessas até 21 anos</h3>
      <ul class="lines">{#each prospects as kid (kid.key)}<li><b>{kid.nick}</b><span>{kid.detail}</span><small>{kid.note}</small></li>{/each}</ul>
    {/if}
  {:else if news.length}
    <ul class="news">
      {#each news as line (line.key)}
        <li><span class="tag">{line.tag}</span><p><b>{#if line.orgId}<TeamBadge id={line.orgId} name={line.orgName} size="sm" />{/if}{line.title}</b><span>{line.detail}</span></p></li>
      {/each}
    </ul>
  {:else if !recap && !headlines.length}
    <p class="empty">O mundo ainda não jogou nesta temporada. Os primeiros campeões aparecem aqui depois do seu próximo campeonato.</p>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  .desk { display: block; min-height: 0; overflow-y: auto; }
  .desk .cx-head { position: sticky; top: 0; z-index: 1; background: var(--surface); }
  .desk .news li { grid-template-columns: 40px minmax(0, 1fr); padding: 7px 12px; }
  .desk .news .tag { overflow: hidden; text-overflow: ellipsis; }
  .news, .lines { margin: 0; padding: 0; list-style: none; }
  .news li { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 8px; padding: 9px 12px; }
  .news li + li, .lines li + li { border-top: 1px solid var(--line); }
  .tag { color: var(--muted); font: 600 13px/1.4 var(--body); }
  .news p { display: grid; gap: 2px; margin: 0; min-width: 0; }
  .news b { display: flex; align-items: center; gap: 6px; font: 700 14px/1.3 var(--body); }
  .news b :global(.team-badge) { width: 18px; height: 18px; }
  .news p span:last-child, .lines span { color: var(--muted); font: 500 13px/1.4 var(--body); overflow-wrap: anywhere; }
  h3 { margin: 0; padding: 10px 12px 2px; color: var(--muted); font: 600 13px/1.3 var(--body); }
  .lines li { display: grid; gap: 1px; padding: 7px 12px; }
  .lines b { font: 700 14px/1.3 var(--body); }
  .lines small { color: var(--accent); font: 600 12px/1.3 var(--body); }
  .recap { padding-bottom: 10px; border-bottom: 1px solid var(--line); }
  .champ { display: flex; align-items: center; gap: 8px; margin: 0; padding: 4px 12px 8px; }
  .champ b { font: 800 17px/1.25 var(--body); }
  .recap dl { display: grid; gap: 4px; margin: 0; padding: 0 12px; }
  .recap dl div { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 8px; }
  .recap dt { color: var(--muted); font: 600 13px/1.4 var(--body); }
  .recap dd { margin: 0; font: 600 14px/1.4 var(--body); overflow-wrap: anywhere; }
  .heads { margin: 0; padding: 0; border-bottom: 1px solid var(--line); list-style: none; }
  .heads li { display: grid; grid-template-columns: 26px minmax(0, 1fr); align-items: center; gap: 10px; padding: 10px 12px; }
  .heads li + li { border-top: 1px solid var(--line); }
  .heads p { display: grid; gap: 2px; margin: 0; }
  .heads b { font: 800 16px/1.25 var(--body); overflow-wrap: anywhere; }
  .heads span { color: var(--muted); font: 500 13px/1.4 var(--body); }
  .heads :global(.team-badge), .champ :global(.team-badge) { width: 26px; height: 26px; }
  .empty { margin: 0; padding: 12px; color: var(--muted); font: 500 14px/1.5 var(--body); }
</style>
