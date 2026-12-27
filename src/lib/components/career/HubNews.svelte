<script lang="ts">
  // O que aconteceu lá fora: campeões e MVPs, trocas da temporada e o que vem aí (worldView.ts, sem spoiler). Entre
  // temporadas, o mercado da virada e as promessas da cena.
  import './hub.css';
  import { moreBelow } from './moreBelow';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { circuitProgress } from '$lib/game/playerCareer/circuitRunner';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { worldEventsView } from '$lib/game/playerCareer/worldView';
  import { changeAfterMajor } from '$lib/game/playerCareer/mapRotation';
  import { careerNews, coverOf, type NewsItem } from '$lib/game/playerCareer/news';
  import NewsFace from './NewsFace.svelte';
  import { majorRecapOf, type MajorRecap } from './hubView';

  export let state: PlayerCareerState;
  /** Abre a central de notícias; com a chave, já na notícia tocada. */
  export let onNews: (key?: string) => void;
  export let prospects: Array<{ key: string; nick: string; detail: string; note: string }> = [];
  export let market: Array<{ key: string; nick: string; detail: string }> = [];

  /** Central em uma tela: enche o que sobrar da coluna e rola por dentro quando tem assunto demais. */
  export let desk = false;

  /** Quantas notícias cabem embaixo da capa; o resto fica na central. */
  const LIST = 4;
  let cover: NewsItem | null = null;
  let news: NewsItem[] = [];
  let recap: MajorRecap | null = null;
  function refresh(_tick: number, current: PlayerCareerState) {
    recap = majorRecapOf(worldEventsView(current), (year, month) => changeAfterMajor(current, year, month));
    // O campeão do Major já está no quadro de cima: não repete na capa nem na lista.
    const items = careerNews(current).filter((item) => item.key !== recap?.key);
    cover = coverOf(items);
    news = items.filter((item) => item.key !== cover?.key).slice(0, LIST);
  }
  $: refresh($circuitProgress.tick, state);
  $: told = new Set([cover, ...news].map((item) => item?.nick));
  $: marketRest = market.filter((move) => !told.has(move.nick));
  $: turning = prospects.length > 0 || market.length > 0;
</script>

<section class="cx-panel" class:desk use:moreBelow aria-label="Notícias do mundo">
  <header class="cx-head"><h2 class="cx-title">{turning ? 'Virada do ano' : 'No mundo'}</h2><button type="button" class="cx-link" on:click={() => onNews()}>Todas as notícias</button></header>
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
  {#if cover}
    <button type="button" class="cover" on:click={() => cover && onNews(cover.key)}><NewsFace item={cover} big /><span><small>{cover.when}</small>{#if cover.tag}<i class="nw-tag {cover.tag.tone}">{cover.tag.text}</i>{/if}<b>{cover.title}</b><span>{cover.text}</span></span></button>
    <ul class="news">
      {#each news as item (item.key)}
        <li><button type="button" on:click={() => onNews(item.key)}><NewsFace {item} /><span>{#if item.tag}<i class="nw-tag {item.tag.tone}">{item.tag.text}</i>{/if}<b>{item.title}</b><span>{item.text}</span></span></button></li>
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
  {:else if !recap && !cover}
    <p class="empty">O mundo ainda não jogou nesta temporada. Os primeiros campeões aparecem aqui depois do seu próximo campeonato.</p>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  .desk { display: block; min-height: 0; overflow-y: auto; }
  .desk .cx-head { position: sticky; top: 0; z-index: 1; background: var(--surface); }
  .news, .lines { margin: 0; padding: 0; list-style: none; }
  h3 { margin: 0; padding: 10px 12px 2px; color: var(--muted); font: 600 13px/1.3 var(--body); }
  .lines li { display: grid; gap: 1px; padding: 7px 12px; }
  .lines b { font: 700 14px/1.3 var(--body); }
  .lines small { color: var(--accent); font: 600 12px/1.3 var(--body); }
  .cover, .news button { display: grid; width: 100%; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
  /* A coluna da Central é estreita: rosto menor, texto com espaço. */
  .cover { --face: 56px; grid-template-columns: var(--face) minmax(0, 1fr); align-items: start; gap: 12px; padding: 12px; border-bottom: 1px solid var(--line); }
  .cover > span, .news button > span { display: grid; gap: 3px; min-width: 0; }
  .cover small { color: var(--muted); font: 600 12px/1.3 var(--body); }
  .cover b { font: 900 22px/1.06 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .news button { grid-template-columns: 40px minmax(0, 1fr); align-items: start; gap: 10px; min-height: 44px; padding: 8px 12px; }
  .news li + li, .lines li + li { border-top: 1px solid var(--line); }
  .news b { font: 700 14px/1.3 var(--body); overflow-wrap: anywhere; }
  .cover span span, .news span span, .lines span { color: var(--muted); font: 500 13px/1.4 var(--body); overflow-wrap: anywhere; }
  /* Na Central só o começo: a notícia inteira abre com um toque. */
  .news span span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .cover:focus-visible, .news button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .recap { padding-bottom: 10px; border-bottom: 1px solid var(--line); }
  .champ { display: flex; align-items: center; gap: 8px; margin: 0; padding: 4px 12px 8px; }
  .champ b { font: 800 17px/1.25 var(--body); }
  .recap dl { display: grid; gap: 4px; margin: 0; padding: 0 12px; }
  .recap dl div { display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 8px; }
  .recap dt { color: var(--muted); font: 600 13px/1.4 var(--body); }
  .recap dd { margin: 0; font: 600 14px/1.4 var(--body); overflow-wrap: anywhere; }
  .empty { margin: 0; padding: 12px; color: var(--muted); font: 500 14px/1.5 var(--body); }
</style>
