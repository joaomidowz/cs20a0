<script lang="ts">
  // O jogador sem foto: busto desenhado a partir do nick (playerIcon.ts). A cor vem de `color` de quem usa.
  import { playerIcon } from '$lib/game/visuals/playerIcon';

  export let nick: string | null | undefined = '';

  $: look = playerIcon(nick);
</script>

<svg class="player-icon" viewBox="0 0 64 64" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
  {#if look.hair === 'comprido'}<path class="hair" d="M16 42C13 20 18 5 32 5s19 15 16 37l-7 3H23z" />{/if}
  <path class="shirt" d="M4 64c0-13 9-18 20-21h16c11 3 20 8 20 21z" />
  <path class="neck" d="M25.5 33h13v9.5c0 3.5-3 5.5-6.5 5.5s-6.5-2-6.5-5.5z" />
  <path class="skin" d="M19.5 22C19.5 13 24.500 8 32 8s12.500 5 12.500 14c0 10-5.500 17.500-12.500 17.500S19.500 32 19.500 22z" />
  {#if look.beard}<path class="hair" d="M19.600 24c1.400 4 3.400 5 6.400 4.400 4-1 8-1 12 0 3 .6 5-.4 6.400-4.400 0 9.500-5.400 16.500-12.400 16.500S19.600 33.500 19.600 24z" />{/if}
  {#if look.glasses}<path class="line" d="M22 22.500h8v5h-8zM34 22.500h8v5h-8zM30 24h4" />{/if}
  {#if look.hair === 'curto'}<path class="hair" d="M18.500 23C17 11 23 5.500 32 5.500S47 11 45.500 23l-2.300-1c0-4-1-6.500-3.200-8-5 1.600-11 1.600-16 0-2.200 1.500-3.200 4-3.200 8z" />
  {:else if look.hair === 'raspado'}<path class="hair soft" d="M19.500 20C19.500 12 24.500 7.500 32 7.500S44.500 12 44.500 20c-1.500-4-4-6-12.500-6s-11 2-12.500 6z" />
  {:else if look.hair === 'franja'}<path class="hair" d="M17.500 25C15 11 22 4.500 33 4.500c10 0 15 7 13.500 20l-2.700-3c-.3-2.500-1-4-2.300-5.500-3 3-9 4.500-15 4-3-.2-5 1.500-5.500 5z" />
  {:else if look.hair === 'cacheado'}<g class="hair"><circle cx="20.500" cy="17" r="5.500" /><circle cx="25" cy="10.500" r="6" /><circle cx="33" cy="8.500" r="6.500" /><circle cx="40" cy="12" r="6" /><circle cx="44" cy="18" r="5" /></g>
  {:else if look.hair === 'comprido'}<path class="hair" d="M18 26C17 12 23 5.500 32 5.500S47 12 46 26c-2-5-5-9-8-11.500-4 3-15 4-20 11.500z" />
  {:else if look.hair === 'bone'}<path class="cap" d="M18.500 19C18.500 10 24 5 32 5s13.500 5 13.500 14z" /><path class="brim" d="M17.500 18.500H43c5 0 9 1.500 10.500 4.500H17.500z" />
  {:else if look.hair === 'touca'}<path class="cap" d="M18 20C18 9 23.500 3.500 32 3.500S46 9 46 20z" /><path class="brim" d="M17 17.500h30v6H17z" />
  {:else}<path class="hair" d="M19 22c-1.500-6 0-10 4-12 2-5 8-7.500 14-6 6 1 9.500 6 8.500 12-.3 2.500-.7 4-1.200 6-1-4-3-6.500-5.800-7.500-5 1.500-10 1-13.500-.5-3 1.500-5 4-6 8z" />{/if}
  {#if look.headset}<path class="band" d="M17 25C15.500 9 23 3 32 3s16.500 6 15 22" /><path class="cup" d="M14 21.500h6v11h-6zM44 21.500h6v11h-6z" /><path class="line" d="M17 32.500c0 5 4 7.500 10 7.500" />{/if}
</svg>

<style>
  .player-icon { display: block; width: 100%; height: 100%; }
  .skin { fill: color-mix(in srgb, currentColor 82%, #0c1114); }
  .neck { fill: color-mix(in srgb, currentColor 58%, #0c1114); }
  .shirt { fill: color-mix(in srgb, currentColor 34%, #0c1114); }
  .hair { fill: color-mix(in srgb, currentColor 14%, #0c1114); }
  .soft { fill: color-mix(in srgb, currentColor 40%, #0c1114); }
  .cap { fill: color-mix(in srgb, currentColor 48%, #0c1114); }
  .brim { fill: color-mix(in srgb, currentColor 28%, #0c1114); }
  .band, .line { fill: none; stroke: color-mix(in srgb, currentColor 10%, #0c1114); stroke-width: 2.4; }
  .line { stroke-width: 1.8; }
  .cup { fill: color-mix(in srgb, currentColor 10%, #0c1114); }
</style>
