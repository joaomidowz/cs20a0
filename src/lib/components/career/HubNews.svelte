<script lang="ts">
  // O que aconteceu lá fora: campeões e MVPs, trocas da temporada e o que vem aí (worldView.ts, sem spoiler). Entre
  // temporadas, o mercado da virada e as promessas da cena.
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { circuitProgress } from '$lib/game/playerCareer/circuitRunner';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { worldEventsView, worldMovesView } from '$lib/game/playerCareer/worldView';
  import { newsOf, type NewsLine } from './hubView';

  export let state: PlayerCareerState;
  export let onWorld: () => void;
  export let prospects: Array<{ key: string; nick: string; detail: string; note: string }> = [];
  export let market: Array<{ key: string; nick: string; detail: string }> = [];

  let news: NewsLine[] = [];
  function refresh(_tick: number, current: PlayerCareerState) {
    news = newsOf(worldEventsView(current), worldMovesView(current));
  }
  $: refresh($circuitProgress.tick, state);
  $: turning = prospects.length > 0 || market.length > 0;
</script>

<section class="cx-panel" aria-label="Notícias do mundo">
  <header class="cx-head"><h2 class="cx-title">{turning ? 'Virada do ano' : 'No mundo'}</h2><button type="button" class="cx-link" on:click={onWorld}>Abrir o Mundo</button></header>
  {#if turning}
    {#if market.length}
      <h3>Mercado da cena</h3>
      <ul class="lines">{#each market as move (move.key)}<li><b>{move.nick}</b><span>{move.detail}</span></li>{/each}</ul>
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
  {:else}
    <p class="empty">O mundo ainda não jogou nesta temporada. Os primeiros campeões aparecem aqui depois do seu próximo campeonato.</p>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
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
  .empty { margin: 0; padding: 12px; color: var(--muted); font: 500 14px/1.5 var(--body); }
</style>
