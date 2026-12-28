<script lang="ts">
  // A vitrine: até quatro coisas que só ficam até o próximo campeonato. A regra mora em shop.ts.
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { dollars } from '$lib/game/playerCareer/purse';
  import { KIND_LABEL, promise, shelfViews } from '$lib/game/playerCareer/shop';
  import ThingIcon from './ThingIcon.svelte';

  export let career: PlayerCareerState;
  /** A que espera o segundo toque. */
  export let sure: string | null = null;
  export let onBuy: (id: string, usd: number) => void;
  $: views = shelfViews(career);
</script>

{#if views.length}
  <section aria-labelledby="shelf-title">
    <header><h3 id="shelf-title">Na vitrine</h3><span>Muda a cada campeonato</span></header>
    <ul>
      {#each views as view (view.item.id)}
        <li class:mine={view.owned} class:bad={view.bad}>
          <i class="art"><ThingIcon kind={view.item.kind} /></i>
          <p><small>{KIND_LABEL[view.item.kind]}</small><b>{view.item.text}</b><span>{view.item.hint}</span></p>
          <p class="fx">{#each promise(view.item.fx) as line (line)}<em>{line}</em>{:else}<em>Só estilo</em>{/each}{#if view.item.dud}<em class="risk">Pode ser furada</em>{/if}</p>
          {#if view.owned}<strong>{view.bad ? 'Foi furada' : 'Comprado'}</strong>
          {:else}<button type="button" class:sure={sure === view.item.id} disabled={view.missing > 0} on:click={() => onBuy(view.item.id, view.item.usd)}><span>{view.missing ? 'Faltam' : sure === view.item.id ? 'Confirmar' : 'Comprar'}</span><span>{dollars(view.missing || view.item.usd)}</span></button>{/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  section { display: grid; gap: 8px; }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  h3 { margin: 0; font: 800 24px/1 var(--display); text-transform: uppercase; }
  header span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-rows: auto 1fr auto auto; gap: 8px; padding: 10px; border: 1px solid var(--line); background: var(--surface-2); }
  .art { display: block; box-sizing: border-box; height: 84px; padding: 16px; border: 1px solid var(--line); background: color-mix(in srgb, var(--accent) 7%, var(--surface)); color: var(--accent); }
  p { display: grid; align-content: start; gap: 3px; margin: 0; }
  p small { color: var(--accent); font: 700 12px/1.2 var(--body); }
  p b { font: 700 16px/1.2 var(--body); overflow-wrap: anywhere; } p span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .fx { display: flex; flex-wrap: wrap; gap: 4px; }
  em { padding: 3px 6px; background: color-mix(in srgb, var(--accent) 14%, transparent); font: 600 12px/1.2 var(--body); } .risk { background: color-mix(in srgb, var(--accent-2) 20%, transparent); }
  button, strong { display: grid; place-items: center; box-sizing: border-box; min-height: 44px; padding: 4px 6px; font: 700 14px/1.15 var(--body); text-align: center; }
  button { display: flex; flex-wrap: wrap; align-content: center; justify-content: center; gap: 0 5px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 9%, var(--surface-2)); color: var(--text); cursor: pointer; }
  button span { white-space: nowrap; }
  button:disabled { border-color: var(--line); background: var(--surface); color: var(--muted); cursor: not-allowed; }
  .sure { background: var(--accent); color: #0c0f04; } :global(:root[data-theme='light']) .sure { color: #fff; }
  strong { color: var(--accent); } .mine { border-color: color-mix(in srgb, var(--accent) 60%, var(--line)); }
  .bad { border-color: var(--accent-2); } .bad strong { color: var(--accent-2); } .bad .art { color: var(--muted); }
  @media (max-width: 760px) {
    ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; } li { padding: 8px; gap: 6px; } .art { height: 52px; padding: 9px; }
    p b { font-size: 15px; } button { flex-direction: column; align-items: center; min-height: 48px; } strong { min-height: 48px; } h3 { font-size: 21px; }
  }
  @media (hover: hover) and (pointer: fine) { button:not(:disabled):hover { background: color-mix(in srgb, var(--accent) 22%, var(--surface-2)); } .sure:not(:disabled):hover { background: var(--accent); } }
</style>
