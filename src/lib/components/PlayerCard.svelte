<script lang="ts">
  import { getCatalogContext } from '$lib/game/catalogContext';
  import { playerTitle } from '$lib/game/data';
  import { translate, translateTitle } from '$lib/game/i18n';
  import { showsFullIntel } from '$lib/game/teamViews';
  import type { GameMode, Language, Player } from '$lib/game/types';
  import CountryFlag from './CountryFlag.svelte';
  import PlayerAvatar from './PlayerAvatar.svelte';

  export let player: Player;
  export let mode: GameMode = 'premier';
  export let revealed = false;
  export let compact = false;
  export let blockedReason = '';
  export let language: Language = 'en';
  export let onOpen: (player: Player) => void = () => {};

  // Country comes from the page's catalog (core on /online: never a flag there); career world cards never resolve.
  const catalog = getCatalogContext();
  $: country = $catalog.playerCountry(player);
  $: showNumbers = showsFullIntel(mode) || revealed;
  $: rarity = (player.rarity ?? 'common').toLowerCase();
  $: showRarity = showsFullIntel(mode) || revealed;

  function openCard() {
    if (!blockedReason || window.matchMedia('(max-width: 679px)').matches) onOpen(player);
  }
</script>

<button
  type="button"
  class:compact
  class:blocked={Boolean(blockedReason)}
  class="player-card {showRarity ? `rarity-${rarity}` : 'rarity-hidden'}"
  on:click={openCard}
  aria-disabled={Boolean(blockedReason)}
  aria-label={`${translate(language, 'openPlayerDetails')}: ${player.nickname ?? player.id}`}
>
  {#if !compact}<span class="card-face"><PlayerAvatar {player} bare /></span>{/if}
  <span class="player-topline" class:bare={!compact}>
    {#if compact}<PlayerAvatar {player} />{/if}
    {#if player.id.startsWith('secret-')}<span class="secret-label">SECRET</span>{:else if showRarity}<span class="rarity-label">{rarity}</span>{/if}
  </span>
  <span class="player-name">{player.nickname ?? 'Unknown'}</span>
  <span class="player-title">{translateTitle(language, playerTitle(player))}</span>
  <span class="player-meta"><CountryFlag code={country} {language} /> {player.role ?? 'rifler'} · {player.year ?? '—'}</span>
  {#if blockedReason}<span class="blocked-badge">{blockedReason}</span>{/if}
  {#if showNumbers}
    <span class="overall"><small>OVR</small> {player.overall ?? 70}</span>
  {:else}
    <span class="overall hidden"><small>OVR</small> ??</span>
  {/if}
</button>

<style>
  /* A foto grande no canto, como na Transmissão. As fotos têm 200 px: o tamanho para aí, para não borrar. */
  .player-card:not(.compact) { overflow: hidden; }
  .card-face { position: absolute; top: 0; right: 0; width: min(76%, 210px); aspect-ratio: 1; -webkit-mask-image: linear-gradient(90deg, transparent, #000 34%), linear-gradient(#000 52%, transparent); mask-image: linear-gradient(90deg, transparent, #000 34%), linear-gradient(#000 52%, transparent); -webkit-mask-composite: source-in; mask-composite: intersect; pointer-events: none; }
  .player-topline, .player-name, .player-title, .player-meta { position: relative; z-index: 1; }
  .player-topline.bare { justify-content: flex-start; }
  /* Nome embaixo, fora do rosto; o overall fica no canto direito da mesma linha. */
  .player-card:not(.compact) .player-name { margin-top: auto; padding-top: 96px; font-size: 1.75rem; line-height: 1; }
  .player-card:not(.compact) .player-title { min-height: 0; margin-top: 4px; }
  .player-card:not(.compact) .player-meta { margin-top: 6px; }
  /* Duas cartas por linha no celular: o overall vai para cima, como na carta da Carreira, e o nome fica com a linha toda. */
  @media (max-width: 679px) { .player-card:not(.compact) .overall { top: 28px; right: auto; bottom: auto; left: 13px; } }
  .player-card:not(.compact) .blocked-badge { margin-top: 6px; padding: 0 44px 0 0; }
</style>
