<script lang="ts">
  // A logo do campeonato ao lado do nome dele, num quadrado de ponta a ponta (a arte já traz o fundo dela). Sem logo registrada, não ocupa lugar.
  import { eventLogoFor } from '$lib/game/visuals/eventLogo';
  import { licensedImageSrc } from '$lib/game/visuals/licensed';

  export let name = '';
  export let size: 'sm' | 'md' | 'lg' = 'md';

  $: logo = eventLogoFor(name);
</script>

{#if logo}<span class="event-logo {size}" aria-hidden="true"><img src={licensedImageSrc(logo)} alt="" decoding="async" /></span>{/if}

<style>
  .event-logo { --s: 44px; display: inline-grid; flex: none; place-items: center; box-sizing: border-box; width: var(--s); height: var(--s); background: #fff; }
  .event-logo.sm { --s: 28px; }
  .event-logo.lg { --s: 60px; }
  img { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: contain; }
</style>
