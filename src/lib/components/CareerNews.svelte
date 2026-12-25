<script lang="ts">
  // A central de notícias (news.ts): a capa, a lista com filtro e a notícia aberta com foto, placar e números.
  import './career/hub.css';
  import NewsFace from './career/NewsFace.svelte';
  import NewsShareCard from './career/NewsShareCard.svelte';
  import { coverOf, filterNews, type NewsFilter, type NewsItem } from '$lib/game/playerCareer/news';
  import { downloadRunImage } from '$lib/game/shareImage';

  export let items: NewsItem[] = [];
  export let nick: string;
  /** A notícia que já abre (veio de um toque na Central). */
  export let openKey: string | null = null;
  /** De onde a notícia foi aberta, se não foi desta lista: o voltar leva para lá. */
  export let onBack: (() => void) | null = null;

  const PAGE = 40;
  let pages = 1;

  const FILTERS: Array<{ key: NewsFilter | 'tudo'; label: string }> = [
    { key: 'tudo', label: 'Tudo' }, { key: 'time', label: 'Seu time' }, { key: 'mercado', label: 'Mercado' }, { key: 'resultados', label: 'Resultados' }, { key: 'premios', label: 'Prêmios' }
  ];
  let filter: NewsFilter | 'tudo' = 'tudo';
  let sharing: 'idle' | 'busy' | 'error' = 'idle';

  $: shown = filterNews(items, filter);
  $: cover = coverOf(shown);
  $: rest = shown.filter((item) => item.key !== cover?.key);
  $: open = openKey ? items.find((item) => item.key === openKey) ?? null : null;

  function show(key: string | null) {
    openKey = key;
    sharing = 'idle';
  }
  async function share(item: NewsItem) {
    sharing = 'busy';
    try {
      await downloadRunImage('career-news-card', item.key, 'cs13a0-noticia');
      sharing = 'idle';
    } catch { sharing = 'error'; }
  }
</script>

{#if open}
  <article class="open">
    <button type="button" class="cx-link" on:click={() => (onBack ? onBack() : show(null))}>{onBack ? 'Voltar para as trocas' : 'Voltar para as notícias'}</button>
    <div class="top"><NewsFace item={open} big /><div><small>{open.when}</small>{#if open.tag}<i class="nw-tag {open.tag.tone}">{open.tag.text}</i>{/if}<h3>{open.title}</h3></div></div>
    <p>{open.text}</p>
    {#if open.score}<strong class="score">{open.score.replace('-', ' a ')}</strong>{/if}
    <dl>{#each open.numbers as [label, value] (label)}<div><dt>{label}</dt><dd>{value}</dd></div>{/each}</dl>
    <button type="button" class="cx-btn" disabled={sharing === 'busy'} on:click={() => open && share(open)}>{sharing === 'busy' ? 'Gerando a imagem' : 'Baixar como imagem'}</button>
    {#if sharing === 'error'}<p class="fail" role="alert">Não deu para gerar a imagem. Tente de novo.</p>{/if}
    <NewsShareCard item={open} {nick} />
  </article>
{:else}
  <div class="filters" role="group" aria-label="Filtrar notícias">
    {#each FILTERS as option (option.key)}<button type="button" class:on={filter === option.key} aria-pressed={filter === option.key} on:click={() => { filter = option.key; pages = 1; }}>{option.label}</button>{/each}
  </div>
  {#if cover}
    <button type="button" class="cover" on:click={() => cover && show(cover.key)}>
      <NewsFace item={cover} big />
      <span><small>{cover.when}</small>{#if cover.tag}<i class="nw-tag {cover.tag.tone}">{cover.tag.text}</i>{/if}<b>{cover.title}</b><span>{cover.text}</span></span>
    </button>
    <ul>
      {#each rest.slice(0, PAGE * pages) as item (item.key)}
        <li><button type="button" on:click={() => show(item.key)}><NewsFace {item} /><span>{#if item.tag}<i class="nw-tag {item.tag.tone}">{item.tag.text}</i>{/if}<b>{item.title}</b><span>{item.text}</span></span><small>{item.when}</small></button></li>
      {/each}
    </ul>
    {#if rest.length > PAGE * pages}<button type="button" class="cx-btn" on:click={() => (pages += 1)}>Ver mais {Math.min(PAGE, rest.length - PAGE * pages)} de {rest.length - PAGE * pages}</button>{/if}
  {:else}
    <p class="empty">{filter === 'tudo' ? 'As primeiras notícias chegam depois do seu próximo campeonato.' : 'Nada com este filtro nos últimos 6 meses.'}</p>
  {/if}
{/if}

<style>
  .filters { display: flex; flex-wrap: wrap; gap: 4px; }
  .filters button { min-height: 44px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 700 14px/1 var(--body); cursor: pointer; }
  .filters button.on { border-color: var(--accent); color: var(--text); }
  .cover { display: grid; grid-template-columns: 96px minmax(0, 1fr); align-items: center; gap: 14px; width: 100%; padding: 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  .cover > span, li button > span { display: grid; gap: 4px; min-width: 0; }
  .cover b { font: 900 clamp(22px, 5.4vw, 32px)/1.04 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .cover span span { color: var(--muted); font: 500 14px/1.45 var(--body); }
  small { color: var(--muted); font: 600 12px/1.3 var(--body); }
  ul { display: grid; margin: 0; padding: 0; list-style: none; }
  li + li { border-top: 1px solid var(--line); }
  li button { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; align-items: start; gap: 12px; width: 100%; padding: 10px 4px; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
  li b { font: 700 15px/1.3 var(--body); overflow-wrap: anywhere; }
  li span span { display: -webkit-box; overflow: hidden; color: var(--muted); font: 500 13px/1.45 var(--body); overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .open { display: grid; justify-items: start; gap: 14px; min-width: 0; }
  .top { display: grid; grid-template-columns: 96px minmax(0, 1fr); align-items: center; gap: 14px; }
  .top > div { display: grid; justify-items: start; gap: 6px; min-width: 0; }
  h3 { margin: 0; font: 900 clamp(24px, 6vw, 38px)/1.02 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .open > p { max-width: 62ch; margin: 0; font: 500 16px/1.55 var(--body); }
  .score { font: 900 46px/1 var(--display); font-variant-numeric: tabular-nums; }
  dl { display: grid; width: 100%; margin: 0; }
  dl div { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0; border-top: 1px solid var(--line); font: 600 14px/1.4 var(--body); }
  dt { color: var(--muted); }
  dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
  .fail { color: var(--accent-2); }
  .empty { margin: 0; padding: 14px; border: 1px solid var(--line); color: var(--muted); font: 500 14px/1.5 var(--body); }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (hover: hover) and (pointer: fine) { .cover:hover b, li button:hover b { color: var(--accent); } }
</style>
