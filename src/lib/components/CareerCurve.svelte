<script lang="ts">
  // A evolução do seu rating (compare.ts): por mês ou por temporada, numa linha só, com a leitura do ponto tocado e a
  // mesma conta em tabela.
  import type { RatingCurve } from '$lib/game/playerCareer/compare';

  export let curve: RatingCurve;

  const H = 168;
  const PAD = { top: 16, right: 14, bottom: 24, left: 38 };
  let width = 600;
  let by: 'months' | 'seasons' = 'months';
  let at: number | null = null;

  $: views = ([['months', 'Por mês'], ['seasons', 'Por temporada']] as const).filter(([key]) => curve[key].length > 1);
  $: if (views.length && !views.some(([key]) => key === by)) by = views[0][0];
  $: points = curve[by];
  $: low = Math.min(0.9, ...points.map((point) => point.rating)) - 0.03;
  $: high = Math.max(1.1, ...points.map((point) => point.rating)) + 0.03;
  $: x = (index: number) => PAD.left + (points.length > 1 ? index / (points.length - 1) : 0.5) * (width - PAD.left - PAD.right);
  $: y = (value: number) => PAD.top + ((high - value) / (high - low)) * (H - PAD.top - PAD.bottom);
  $: ticks = [0.6, 0.8, 1, 1.2, 1.4, 1.6].filter((tick) => tick > low && tick < high);
  $: shown = Math.min(at ?? points.length - 1, points.length - 1);
  $: read = points[shown];
  const pointer = (event: PointerEvent) => {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const share = (event.clientX - box.left - PAD.left) / Math.max(1, width - PAD.left - PAD.right);
    at = Math.max(0, Math.min(points.length - 1, Math.round(share * (points.length - 1))));
  };
  const key = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    at = Math.max(0, Math.min(points.length - 1, shown + step));
  };
</script>

{#if views.length && read}
  <section aria-labelledby="curve-title">
    <div class="head">
      <h4 id="curve-title">Evolução do rating</h4>
      {#if views.length > 1}<div class="pick" role="group" aria-label="Escolher o período">{#each views as [value, label] (value)}<button type="button" class:on={by === value} aria-pressed={by === value} on:click={() => { by = value; at = null; }}>{label}</button>{/each}</div>{/if}
    </div>
    <p class="read" aria-live="polite"><b>{read.rating.toFixed(2)}</b> {read.label}, {read.events === 1 ? '1 campeonato' : `${read.events} campeonatos`}</p>
    <div class="plot" bind:clientWidth={width}>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex a11y_no_noninteractive_element_interactions -->
      <svg {width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`Rating de ${points[0].label} a ${points.at(-1)?.label}. Setas para os lados leem cada ponto.`} tabindex="0" on:pointermove={pointer} on:pointerdown={pointer} on:pointerleave={() => (at = null)} on:keydown={key}>
        {#each ticks as tick (tick)}
          <line class="grid" class:base={tick === 1} x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
          <text class="tick" x={PAD.left - 8} y={y(tick) + 4} text-anchor="end">{tick.toFixed(1)}</text>
        {/each}
        <line class="cross" x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={H - PAD.bottom} />
        <polyline points={points.map((point, index) => `${x(index)},${y(point.rating)}`).join(' ')} />
        {#each points as point, index (point.label)}<rect class="dot" class:now={index === shown} x={x(index) - 4} y={y(point.rating) - 4} width="8" height="8" />{/each}
        <text class="tick" x={PAD.left} y={H - 6}>{points[0].label}</text>
        <text class="tick" x={width - PAD.right} y={H - 6} text-anchor="end">{points.at(-1)?.label}</text>
      </svg>
    </div>
    <details>
      <summary>Ver em tabela</summary>
      <table><thead><tr><th scope="col">Quando</th><th scope="col">Rating</th><th scope="col">Campeonatos</th></tr></thead><tbody>{#each points as point (point.label)}<tr><th scope="row">{point.label}</th><td>{point.rating.toFixed(2)}</td><td>{point.events}</td></tr>{/each}</tbody></table>
    </details>
  </section>
{/if}

<style>
  section { display: grid; gap: 8px; min-width: 0; margin-top: 10px; }
  .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  h4 { margin: 0; font: 900 20px/1.1 var(--display); text-transform: uppercase; }
  .pick { display: flex; gap: 4px; }
  .pick button { min-height: 44px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 700 14px/1 var(--body); cursor: pointer; }
  .pick button.on { border-color: var(--accent); color: var(--text); }
  .read { margin: 0; color: var(--muted); font: 600 14px/1.3 var(--body); }
  .read b { margin-right: 6px; color: var(--text); font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .plot { min-width: 0; overflow: hidden; }
  svg { display: block; touch-action: pan-y; }
  svg:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .grid { stroke: var(--line); stroke-width: 1; }
  .grid.base { stroke: var(--muted); }
  .cross { stroke: var(--muted); stroke-width: 1; opacity: .5; }
  polyline { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
  .dot { fill: var(--accent); stroke: var(--surface); stroke-width: 2; paint-order: stroke; }
  .dot.now { fill: var(--text); }
  .tick { fill: var(--muted); font: 600 12px/1 var(--body); font-variant-numeric: tabular-nums; }
  summary { min-height: 32px; color: var(--muted); font: 600 14px/32px var(--body); cursor: pointer; }
  table { width: 100%; border-collapse: collapse; font: 600 14px/1.3 var(--body); font-variant-numeric: tabular-nums; }
  th, td { padding: 7px 4px; border-top: 1px solid var(--line); text-align: right; }
  th:first-child { text-align: left; }
  thead th { border-top: 0; color: var(--muted); font-size: 12px; }
</style>
