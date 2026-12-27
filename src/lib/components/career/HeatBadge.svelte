<script lang="ts">
  // O selo do embalo: chama para player on fire, setas para time embalado. Com `label` o nome aparece; sem, só o desenho.
  import type { Language } from '$lib/game/types';
  export let kind: 'fire' | 'team';
  export let language: Language = 'pt-BR';
  export let label = false;
  const TEXT = { fire: { 'pt-BR': 'On fire', en: 'On fire', es: 'On fire' }, team: { 'pt-BR': 'Embalado', en: 'On a run', es: 'En racha' } };
  $: text = TEXT[kind][language];
</script>

<span class="heat {kind}" class:label title={label ? undefined : text}>
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={kind === 'fire' ? 'M13 1c1 5 7 7 7 14a8 8 0 0 1-16 0c0-4 2-6 4-9c0 3 1 4 2 5c2-3 3-6 3-10z' : 'M12 2l9 9v5l-9-9l-9 9v-5zM12 11l9 9v2h-3l-6-6l-6 6H3v-2z'} /></svg>
  {#if label}<b>{text}</b>{:else}<em>{text}</em>{/if}
</span>

<style>
  .heat { display: inline-flex; flex: none; align-items: center; gap: 4px; color: var(--gold, #d9a441); vertical-align: middle; }
  .heat.team { color: var(--accent); }
  .heat.label { padding: 4px 7px; border: 1px solid color-mix(in srgb, currentColor 60%, transparent); background: color-mix(in srgb, currentColor 14%, var(--surface)); }
  .heat b { font: 800 12px/1 var(--body); white-space: nowrap; }
  em { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
