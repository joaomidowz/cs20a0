<script lang="ts">
  import { getCatalogContext } from '$lib/game/catalogContext';
  import PlayerAvatar from './PlayerAvatar.svelte';
  import { getSelectedRoleLabel } from '$lib/game/roleRules';
  import { showsFullIntel } from '$lib/game/teamViews';
  import type { GameMode, HistoricalTeam, OrgStyle, Player, SelectedPlayer } from '$lib/game/types';

  export let selectedPlayers: SelectedPlayer[] = [];
  export let style: OrgStyle = 'balanced';
  export let styleLocked = false;
  export let styleLabel = '';
  export let mode: GameMode = 'premier';
  export let revealed = false;
  export let label = 'HUD da organização';
  export let onOpen: (player: Player) => void = () => {};
  export let offlineEffects = false;
  export let recentPickId: string | null = null;
  export let celebrate = false;
  /** Catálogo a usar no lugar do core (online: coleção + core, porque a Fila Draft traz cartas da expansão). */
  export let players: ReadonlyMap<string, Player> | null = null;
  export let teams: ReadonlyMap<string, HistoricalTeam> | null = null;

  // The offline page sets the run's catalog; without one (/online) this is core, exactly the dataset of today.
  const catalog = getCatalogContext();
  $: playerById = players ?? $catalog.playerById;
  $: teamById = teams ?? $catalog.teamById;
  $: lineup = selectedPlayers.map((selected) => ({ selected, player: playerById.get(selected.playerId) }));
</script>

<section class="hud panel" class:offline-hud-complete={offlineEffects && celebrate && selectedPlayers.length === 5}>
  <div class="section-heading">
    <div>
      <h2>{label}</h2>
    </div>
    <p class="hud-side">{#if styleLocked}<span>{styleLabel || style}</span>{/if}<span class="counter">{selectedPlayers.length}/5</span></p>
  </div>

  <div class="slots">
    {#each Array(5) as _, index}
      {@const item = lineup[index]}
      <button style={`--lineup-delay:${index * 85}ms`} class:filled={Boolean(item?.player)} class:offline-slot-arrival={offlineEffects && item?.player?.id === recentPickId} data-draft-slot={offlineEffects ? index : undefined} class="slot" type="button" disabled={!item?.player} on:click={() => item?.player && onOpen(item.player)}>
        {#if item?.player}
          {@const team = item.player.teamId ? teamById.get(item.player.teamId) : null}
          <span class="slot-index">0{index + 1}</span>
          <span class="slot-face"><PlayerAvatar player={item.player} /></span>
          <strong>{item.player.nickname ?? 'Unknown'}</strong>
          <small>{item.player.id.startsWith('secret-') ? 'SECRET' : team?.name ?? 'Time'} · {item.player.year ?? '—'}</small>
          <span class="slot-title">{getSelectedRoleLabel(item.selected)}</span>
          {#if showsFullIntel(mode) || revealed}<b>{item.player.overall ?? 70}</b>{:else}<b>??</b>{/if}
        {:else}
          <span class="slot-index">0{index + 1}</span>
          <strong class="question">?</strong>
        {/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .hud-side { display: flex; align-items: center; gap: 14px; margin: 0; color: var(--muted); font: 700 1rem/1 var(--body); }
  .slot-face { position: relative; z-index: 1; display: block; }
  .slot.filled strong { margin-top: 12px; }
</style>
