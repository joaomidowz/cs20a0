<script lang="ts">
  import { getMapName } from '$lib/game/maps';
  import type { PublicOverviewSeries } from '$lib/game/online/contracts';

  export let series: PublicOverviewSeries[] = [];
  export let activeId: string | null = null;
  export let myTeamId = '';
  export let labels: { title: string; myMatch: string; live: string };
  export let onSelect: (seriesId: string) => void = () => {};
  /** Na faixa da partida: um botão com quantas outras estão ao vivo, e a lista abre por cima, sem empurrar nada. */
  export let button = '';

  let root: HTMLDivElement;
  let open = false;

  const isMine = (item: PublicOverviewSeries) => Boolean(myTeamId) && (item.teamA.id === myTeamId || item.teamB.id === myTeamId);
  $: live = series.filter((item) => item.status === 'live').sort((left, right) => Number(isMine(right)) - Number(isMine(left)));
  $: others = live.filter((item) => item.id !== activeId).length;
  $: if (!others) open = false;
  $: visible = live.length > 1 || (live.length === 1 && live[0].id !== activeId);
  $: mapLabel = (item: PublicOverviewSeries) => item.liveMap ? `${item.liveMap.mapId ? getMapName(item.liveMap.mapId) : '—'} ${item.liveMap.a}–${item.liveMap.b}` : '';

  function choose(seriesId: string) {
    open = false;
    if (seriesId !== activeId) onSelect(seriesId);
  }
</script>

<svelte:window on:pointerdown={(event) => { if (open && !root?.contains(event.target as Node)) open = false; }} on:keydown={(event) => { if (event.key === 'Escape') open = false; }} />

{#if button}
  <div class="picker" bind:this={root}>
    <button class="frame-btn matches" type="button" disabled={!others} aria-expanded={open} aria-label={`${button}: ${others}`} on:click={() => open = !open}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><path d="M4 5h16v5H4zM4 14h16v5H4z" /></svg>
      <span>{button}</span><b>{others}</b>
    </button>
    {#if open}
      <div class="picker-list">
        {#each live as item (item.id)}
          <button type="button" class:active={item.id === activeId} class:mine={isMine(item)} aria-pressed={item.id === activeId} on:click={() => choose(item.id)}>
            <small>{isMine(item) ? labels.myMatch : `MD${item.bestOf}`}</small>
            <strong>{item.teamA.name} <em>x</em> {item.teamB.name}</strong>
            <span>{item.scoreA}-{item.scoreB}{#if mapLabel(item)}, {mapLabel(item)}{/if}</span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
{:else if visible}
  <nav class="series-switcher" aria-label={labels.title}>
    <span class="eyebrow">{labels.title.toUpperCase()} · {live.length}</span>
    <div class="series-strip">
      {#each live as item (item.id)}
        <button type="button" class:active={item.id === activeId} class:mine={isMine(item)} aria-pressed={item.id === activeId} on:click={() => onSelect(item.id)}>
          <small>{isMine(item) ? labels.myMatch : labels.live}{#if item.status === 'live' && !isMine(item)} · MD{item.bestOf}{/if}</small>
          <strong>{item.teamA.name} <em>x</em> {item.teamB.name}</strong>
          <span>{item.scoreA}–{item.scoreB}{#if mapLabel(item)} · {mapLabel(item)}{/if}</span>
        </button>
      {/each}
    </div>
  </nav>
{/if}

<style>
  .series-switcher{display:grid;gap:6px;min-width:0;margin:0 0 12px}
  .series-strip{display:flex;gap:6px;min-width:0;padding-bottom:4px;overflow-x:auto;scrollbar-width:thin;scroll-snap-type:x proximity}
  .series-strip button{display:grid;flex:0 0 auto;gap:2px;min-width:168px;max-width:240px;padding:8px 10px;border:1px solid var(--line);color:var(--text);background:var(--surface-2);font:inherit;text-align:left;cursor:pointer;scroll-snap-align:start}
  .series-strip button:hover,.series-strip button:focus-visible{border-color:color-mix(in srgb,var(--accent) 60%,var(--line))}
  .series-strip button.active{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent);cursor:default}
  .series-strip button.mine small{color:var(--accent)}
  .series-strip small{color:#ff7676;font-size:.75rem;font-weight:900;letter-spacing:.03em;text-transform:uppercase}
  .series-strip strong{overflow:hidden;font-size:.75rem;text-overflow:ellipsis;white-space:nowrap}.series-strip strong em{color:var(--muted);font-style:normal;font-weight:400}
  .series-strip span{color:var(--muted);font-size:.75rem;font-weight:700;font-variant-numeric:tabular-nums}

  .picker{position:relative;display:flex}
  .matches svg{flex:none;width:18px;height:18px}.matches b{min-width:1.2em;color:var(--accent);font:800 13px/1 var(--body);font-variant-numeric:tabular-nums}.matches:disabled b{color:inherit}
  .picker-list{position:absolute;z-index:8;top:calc(100% + 10px);right:0;display:grid;width:min(380px,92vw);max-height:min(62vh,560px);overflow-y:auto;border:1px solid var(--line);background:var(--surface);box-shadow:var(--shadow);overscroll-behavior:contain}
  .picker-list button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;align-items:baseline;min-height:56px;padding:10px 14px;border:0;border-bottom:1px solid var(--line);border-radius:0;background:none;color:var(--text);font:inherit;text-align:left;cursor:pointer}
  .picker-list button:last-child{border-bottom:0}.picker-list button:hover,.picker-list button:focus-visible{background:var(--surface-2)}
  .picker-list .active{box-shadow:inset 3px 0 var(--accent);background:var(--surface-2)}
  .picker-list strong{grid-area:1 / 1;overflow:hidden;font:800 16px/1.15 var(--display);text-overflow:ellipsis;white-space:nowrap}.picker-list strong em{color:var(--muted);font-style:normal}
  .picker-list small{grid-area:1 / 2;color:var(--muted);font:700 12px/1 var(--body)}.picker-list .mine small{color:var(--accent)}
  .picker-list span{grid-area:2 / 1 / auto / -1;color:var(--muted);font:600 13px/1.2 var(--body);font-variant-numeric:tabular-nums}
  @media (max-width:1279px){.picker .matches.frame-btn.frame-btn{width:64px;padding:0;gap:7px}.matches span{display:none}}
  @media (max-width:1023px){.picker{position:static}.picker-list{top:auto;right:0;bottom:calc(100% + 6px);left:0;width:auto;max-height:52vh}}
</style>
