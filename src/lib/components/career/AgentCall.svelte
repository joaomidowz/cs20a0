<script lang="ts">
  // O aviso na Central: um empresário (ou mais de um) quer falar com você. Some quando você abre ou deixa para depois.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import './hub.css';
  import { AGENTS } from '$lib/game/playerCareer/agents';
  import type { AgentKind } from '$lib/game/playerCareer/purse';

  export let kinds: AgentKind[];
  export let onOpen: () => void;
  export let onLater: () => void;
  /** No computador a Central enche a tela: o aviso fica por cima, no canto. */
  export let floating = false;
  $: first = AGENTS[kinds[0]];
</script>

<section class="call cx-panel" class:floating role="status">
  <span class="faces" aria-hidden="true">{#each kinds.slice(0, 3) as kind (kind)}<i><PlayerIcon nick={AGENTS[kind].name} woman={AGENTS[kind].woman} /></i>{/each}</span>
  <p><b>{kinds.length > 1 ? `${kinds.length} empresários te procuraram` : `${first.name} te procurou`}</b><span>{kinds.length > 1 ? 'Eles querem cuidar da sua carreira.' : `Quer cuidar da sua carreira. ${first.came}.`}</span></p>
  <div><button type="button" class="cx-btn" on:click={onLater}>Agora não</button><button type="button" class="cx-btn go" on:click={onOpen}>{kinds.length > 1 ? 'Ver empresários' : 'Ver empresário'}</button></div>
</section>

<style>
  .call { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px 12px; padding: 12px; border-color: var(--accent); }
  .faces { display: flex; }
  .faces i { display: grid; align-items: end; width: 44px; height: 48px; overflow: hidden; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); }
  .faces i + i { margin-left: -14px; }
  p { display: grid; gap: 3px; margin: 0; }
  b { font: 800 20px/1.05 var(--display); text-transform: uppercase; }
  p span { color: var(--muted); font: 500 13px/1.35 var(--body); }
  div { display: grid; grid-column: 1 / -1; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .go { border-color: var(--accent); background: var(--accent); color: #0c0f04; }
  :global(:root[data-theme='light']) .go { color: #fff; }
  .floating { position: fixed; right: 14px; bottom: 142px; z-index: 40; width: 276px; box-shadow: 0 14px 40px rgb(0 0 0 / 55%); }
  .floating div { grid-template-columns: auto minmax(0, 1fr); }
  .floating .cx-btn { padding-inline: 10px; white-space: nowrap; }
  @media (hover: hover) and (pointer: fine) { .go:hover:not(:disabled) { color: #0c0f04; } }
</style>
