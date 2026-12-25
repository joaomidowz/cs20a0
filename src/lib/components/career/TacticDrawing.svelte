<script lang="ts">
  // O desenho de uma tática: o esquema do mapa em quadrados (as posições de playbookData.ts), as rotas em linha reta com
  // seta e as granadas. Fora de escala: serve para lembrar por onde vai cada um.
  import { TACTIC_PLACES, type MapPlace, type Tactic } from '$lib/game/playerCareer/playbookData';
  import type { Language } from '$lib/game/types';

  export let tactic: Tactic;
  export let language: Language = 'pt-BR';

  type Point = [number, number];
  $: places = TACTIC_PLACES[tactic.map] ?? {};
  $: used = new Set([...tactic.routes.flatMap((route) => route.path), ...tactic.nades.map((nade) => nade.at), 'A', 'B']);
  $: labels = [...used].filter((key) => places[key] && key !== 'A' && key !== 'B').map((key) => ({ key, place: places[key] }));
  $: routes = tactic.routes.map((route, index) => ({ ...route, points: elbows(route.path.flatMap((key) => places[key] ?? []), index) }));
  /** Granadas na mesma posição ficam lado a lado. */
  $: nades = tactic.nades.map((nade, index) => ({ ...nade, place: places[nade.at], slot: tactic.nades.slice(0, index).filter((other) => other.at === nade.at).length }));

  /** De uma posição à outra em ângulo reto. A segunda rota sai um pouco deslocada, para não ficar
   *  em cima da primeira; quem segura fica na posição certa. */
  function elbows(path: MapPlace[], index: number): Point[] {
    const shift = path.length > 1 && index ? 1.8 * index : 0;
    const at = path.map((place): Point => [place.x + shift, place.y + shift]);
    return at.flatMap((point, step): Point[] => {
      const before = at[step - 1];
      if (!before) return [point];
      // O trecho mais longo vem primeiro.
      const corner: Point = Math.abs(point[0] - before[0]) >= Math.abs(point[1] - before[1]) ? [point[0], before[1]] : [before[0], point[1]];
      return [corner, point];
    });
  }
  /** A ponta da seta, na direção do último trecho. */
  function head(points: Point[]): string {
    const [x, y] = points.at(-1)!;
    const from = [...points].reverse().find(([px, py]) => Math.abs(px - x) + Math.abs(py - y) > 0.5) ?? [x, y - 1];
    const [dx, dy] = Math.abs(x - from[0]) > 0.5 ? [Math.sign(x - from[0]), 0] : [0, Math.sign(y - from[1])];
    return `${x + dx * 2.6},${y + dy * 2.6} ${x - dx * 1.6 - dy * 2.4},${y - dy * 1.6 - dx * 2.4} ${x - dx * 1.6 + dy * 2.4},${y - dy * 1.6 + dx * 2.4}`;
  }
  const anchor = (x: number) => (x < 16 ? 'start' : x > 84 ? 'end' : 'middle');
  const labelX = (x: number) => (x < 16 ? Math.max(0, x - 3) : x > 84 ? Math.min(100, x + 3) : x);
</script>

<svg viewBox="-3 -3 106 106" role="img" aria-label={`${tactic.name[language]}: ${tactic.steps.map((step) => step[language]).join('. ')}.`}>
  <rect class="floor" x="-3" y="-3" width="106" height="106" />
  {#each Object.entries(places) as [key, place] (key)}
    {#if key === 'A' || key === 'B'}
      <rect class="site" x={place.x - 7} y={place.y - 7} width="14" height="14" /><text class="bomb" x={place.x} y={place.y + 3}>{key}</text>
    {:else}<rect class="spot" class:used={used.has(key)} x={place.x - 1.5} y={place.y - 1.5} width="3" height="3" />{/if}
  {/each}
  {#each routes as route}
    {#if route.points.length > 1}
      <polyline class={`way ${tactic.side}`} points={route.points.map((point) => point.join(',')).join(' ')} />
      <polygon class={`tip ${tactic.side}`} points={head(route.points)} />
    {:else if route.points.length}<rect class={`hold ${tactic.side}`} x={route.points[0][0] - 2.6} y={route.points[0][1] - 2.6} width="5.2" height="5.2" />{/if}
  {/each}
  {#each nades as nade}
    {#if nade.place}<rect class={`nade ${nade.kind}`} x={nade.place.x + 3.4 + nade.slot * 5} y={nade.place.y + 0.6} width="4.2" height="4.2" />{/if}
  {/each}
  {#each labels as { key, place } (key)}<text class="name" x={labelX(place.x)} y={place.y - 3.6} text-anchor={anchor(place.x)}>{place.name[language]}</text>{/each}
</svg>

<style>
  svg { display: block; width: 100%; height: auto; border: 1px solid var(--line); }
  .floor { fill: var(--surface-2); }
  .spot { fill: color-mix(in srgb, var(--muted) 28%, var(--surface-2)); }
  .spot.used { fill: var(--muted); }
  .site { fill: color-mix(in srgb, var(--muted) 16%, var(--surface-2)); stroke: var(--muted); stroke-width: .5; }
  text { font-family: var(--body); }
  .bomb { fill: var(--muted); font-size: 8px; font-weight: 800; text-anchor: middle; }
  .name { fill: var(--text); font-size: 3.7px; font-weight: 700; paint-order: stroke; stroke: var(--surface-2); stroke-width: 1.2; }
  .way { fill: none; stroke: var(--accent); stroke-width: 1.2; stroke-linejoin: miter; }
  .tip, .hold { fill: var(--accent); }
  .nade { fill: var(--muted); stroke: var(--surface-2); stroke-width: .5; }
  .nade.flash { fill: var(--gold); }
  .nade.molotov { fill: var(--accent-2); }
</style>
