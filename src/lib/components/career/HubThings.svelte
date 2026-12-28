<script lang="ts">
  // "Minhas coisas": tudo o que você comprou na vitrine, em grade.
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { ownedThings } from '$lib/game/playerCareer/shop';
  import ThingIcon from './ThingIcon.svelte';

  export let career: PlayerCareerState;
  $: things = ownedThings(career);
</script>

{#if things.length}
  <p class="count">{things.length === 1 ? 'Uma coisa sua' : `${things.length} coisas suas`}</p>
  <ul>
    {#each things as thing (thing.id)}
      <li class:bad={thing.bad}><i><ThingIcon kind={thing.kind} /></i><b>{thing.text}</b><small>{thing.bad ? 'Furada, ' : ''}{thing.year}{thing.times > 1 ? ` · ${thing.times} vezes` : ''}</small></li>
    {/each}
  </ul>
{:else}<p class="empty"><b>Nada comprado ainda.</b>O que você levar da vitrine fica guardado aqui.</p>{/if}

<style>
  .count { margin: 0; color: var(--muted); font: 600 14px/1.3 var(--body); }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 34px minmax(0, 1fr); align-items: center; gap: 2px 10px; min-height: 58px; padding: 8px; border: 1px solid var(--line); background: var(--surface-2); }
  i { grid-row: 1 / 3; height: 34px; color: var(--accent); } b { align-self: end; font: 700 14px/1.2 var(--body); overflow-wrap: anywhere; } small { align-self: start; color: var(--muted); font: 500 12px/1.2 var(--body); }
  .bad i { color: var(--accent-2); }
  .empty { display: grid; gap: 4px; margin: 0; padding: 16px 12px; border: 1px solid var(--line); color: var(--muted); font: 500 14px/1.4 var(--body); } .empty b { color: var(--text); font: 700 16px/1.3 var(--body); }
</style>
