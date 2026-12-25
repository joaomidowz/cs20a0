<script lang="ts">
  // O hexágono do seu jeito de ser (stance.ts): seis lados de 0 a 100. Os anéis são os pontos em que um lado entra no perfil
  // e em que ele passa a pesar em dobro.
  import { TRAITS, TRAIT_LABEL, TRAIT_SHOWS, TRAIT_STRONG, type Trait } from '$lib/game/playerCareer/stance';

  export let values: Record<Trait, number>;
  /** Os lados que formam o perfil: ficam destacados. */
  export let mine: Trait[] = [];

  const R = 35, CX = 100, CY = 53;
  const at = (index: number, value: number) => {
    const angle = (Math.PI / 3) * index - Math.PI / 2;
    return [CX + Math.cos(angle) * R * (value / 100), CY + Math.sin(angle) * R * (value / 100)] as const;
  };
  const ring = (value: number) => TRAITS.map((_, index) => at(index, value).map((point) => point.toFixed(1)).join(',')).join(' ');
  // Um mínimo de 5 para a forma nunca sumir no centro.
  $: shape = TRAITS.map((trait, index) => at(index, Math.max(5, values[trait])).map((point) => point.toFixed(1)).join(',')).join(' ');
  const label = (index: number) => {
    const [x, y] = at(index, 100);
    return index === 0 ? { x, y: y - 6, anchor: 'middle' } : index === 3 ? { x, y: y + 14, anchor: 'middle' } : { x: x + (index < 3 ? 6 : -6), y: y + 4, anchor: index < 3 ? 'start' : 'end' };
  };
  $: summary = TRAITS.map((trait) => `${TRAIT_LABEL[trait]} ${Math.round(values[trait])}`).join(', ');
</script>

<svg viewBox="0 0 200 106" role="img" aria-label={`Seu jeito de ser, de 0 a 100: ${summary}`}>
  <title>{summary}</title>
  {#each [TRAIT_SHOWS, TRAIT_STRONG, 100] as value}<polygon class="ring" points={ring(value)} />{/each}
  {#each TRAITS as _, index}<line class="ring" x1={CX} y1={CY} x2={at(index, 100)[0]} y2={at(index, 100)[1]} />{/each}
  <polygon class="me" points={shape} />
  {#each TRAITS as trait, index}{#if mine.includes(trait)}<rect class="dot" x={at(index, values[trait])[0] - 2.5} y={at(index, values[trait])[1] - 2.5} width="5" height="5" />{/if}{/each}
  {#each TRAITS as trait, index}{@const place = label(index)}<text x={place.x} y={place.y} text-anchor={place.anchor} class:on={mine.includes(trait)}>{TRAIT_LABEL[trait]}</text>{/each}
</svg>

<style>
  svg { display: block; width: 100%; height: auto; }
  .ring { fill: none; stroke: color-mix(in srgb, var(--muted) 38%, transparent); stroke-width: 1; }
  .me { fill: color-mix(in srgb, var(--accent) 28%, transparent); stroke: var(--accent); stroke-width: 2; stroke-linejoin: miter; }
  .dot { fill: var(--accent); }
  text { fill: var(--muted); font: 500 12px/1 var(--body); }
  text.on { fill: var(--text); font-weight: 700; }
</style>
