<script lang="ts">
  // Os seus rivais: em que pé está cada rivalidade, o placar entre os times e onde ele joga agora (rivals.ts).
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { RivalView } from '$lib/game/playerCareer/rivals';

  export let rivals: RivalView[];
  export let onTeam: (orgId: string) => void;
</script>

{#if rivals.length}
  <section class="cx-panel" aria-label="Seus rivais">
    <header class="cx-head"><h2 class="cx-title">Seus rivais</h2></header>
    <ul>
      {#each rivals as rival (rival.nick)}
        <li class:next={rival.next}>
          <TeamBadge orgId={rival.org?.id ?? null} name={rival.org?.name ?? ''} size="sm" />
          <p>
            <b>{rival.nick}</b><small class:hot={rival.stage !== 'Provocação'}>{rival.stage}</small>
            {#if rival.org}<button type="button" class="cx-link" on:click={() => rival.org && onTeam(rival.org.id)}>{rival.org.name}</button>{/if}
            <span class:cx-bad={rival.next}>{rival.note}</span>
          </p>
          <span class="score" title="Séries entre os times: suas vitórias e as do rival" aria-label={`${rival.score[0]} vitórias suas, ${rival.score[1]} do rival`}>{rival.score[0]}<i>x</i>{rival.score[1]}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 12px; }
  li + li { border-top: 1px solid var(--line); }
  li.next { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-2) 55%, transparent); }
  li :global(.team-badge) { width: 26px; height: 26px; }
  p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; min-width: 0; margin: 0; }
  b { font: 800 16px/1.25 var(--body); overflow-wrap: anywhere; }
  small { color: var(--muted); font: 600 13px/1.3 var(--body); }
  small.hot { color: var(--accent-2); }
  p span { flex: 1 0 100%; color: var(--muted); font: 500 13px/1.4 var(--body); }
  p span.cx-bad { color: var(--accent-2); }
  .score { font: 900 28px/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .score i { margin: 0 4px; color: var(--muted); font: 600 16px/1 var(--display); }
</style>
