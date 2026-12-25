<script lang="ts">
  // Dois jogadores lado a lado (compare.ts). Abre com você contra o maior rating do mundo.
  import TeamBadge from './TeamBadge.svelte';
  import { comparePlayers } from '$lib/game/playerCareer/compare';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';

  export let state: PlayerCareerState;

  let picked: [string | null, string | null] = [null, null];
  $: view = comparePlayers(state, picked[0], picked[1]);
  const choose = (index: 0 | 1, nick: string) => {
    const now: [string | null, string | null] = view ? [view.sides[0].nick, view.sides[1].nick] : [null, null];
    // Escolheu quem já está do outro lado: os dois trocam de lugar.
    if (now[index === 0 ? 1 : 0] === nick) now[index === 0 ? 1 : 0] = now[index];
    now[index] = nick;
    picked = now;
  };
</script>

{#if view}
  <section aria-labelledby="compare-title">
    <h4 id="compare-title">Comparar jogadores<small>{view.year}</small></h4>
    <div class="who">
      {#each view.sides as side, index (index)}
        <label class:right={index === 1}><span class="face"><TeamBadge orgId={side.orgId} name={side.orgName} size="sm" />{side.orgName || 'Sem time'}</span>
          <select aria-label={index ? 'Segundo jogador' : 'Primeiro jogador'} value={side.nick} on:change={(event) => choose(index === 0 ? 0 : 1, event.currentTarget.value)}>
            {#each view.options as nick (nick)}<option value={nick}>{nick}{nick.toLowerCase() === state.nick.toLowerCase() ? ' (você)' : ''}</option>{/each}
          </select>
        </label>
      {/each}
    </div>
    <table>
      <thead class="sr"><tr><th scope="col">{view.sides[0].nick}</th><th scope="col">Número</th><th scope="col">{view.sides[1].nick}</th></tr></thead>
      <tbody>
        {#each [...view.numbers, ...view.notes] as row (row.label)}
          <tr class:first={row === view.notes[0]}><td class:best={row.best === 0}>{row.values[0]}</td><th scope="row">{row.label}</th><td class:best={row.best === 1}>{row.values[1]}</td></tr>
        {/each}
      </tbody>
    </table>
    <p>Da nota de Poder de fogo para baixo, o número diz quantos por cento do circuito o jogador deixa para trás.</p>
  </section>
{/if}

<style>
  section { display: grid; gap: 10px; min-width: 0; margin-top: 10px; }
  h4 { display: flex; align-items: baseline; gap: 8px; margin: 0; font: 900 20px/1.1 var(--display); text-transform: uppercase; }
  h4 small, p { color: var(--muted); font: 500 14px/1.5 var(--body); text-transform: none; }
  p { margin: 0; }
  .who { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
  label { display: grid; gap: 6px; min-width: 0; }
  .face { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--muted); font: 600 13px/1.2 var(--body); }
  .right .face { justify-content: flex-end; }
  select { width: 100%; min-height: 46px; padding: 0 10px; border: 1px solid var(--line); border-radius: 0; background: var(--surface-2); color: var(--text); font: 800 16px/1 var(--display); }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  td { width: 26%; padding: 8px 6px; border-top: 1px solid var(--line); color: var(--muted); font: 800 18px/1 var(--display); }
  td:last-child { text-align: right; }
  td.best { color: var(--accent); }
  tbody th { padding: 8px 6px; border-top: 1px solid var(--line); font: 600 14px/1.25 var(--body); text-align: center; }
  tr.first > * { border-top: 2px solid var(--muted); }
</style>
