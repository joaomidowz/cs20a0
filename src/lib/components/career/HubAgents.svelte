<script lang="ts">
  // Os empresários: o seu, quem já te procurou (com o que faz de bom e o defeito, antes de assinar) e quem falta aparecer.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import './hub.css';
  import { AGENTS, AGENT_KINDS, agentPercent, agentsFor, canSwapAgent } from '$lib/game/playerCareer/agents';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { walletOf, type AgentKind } from '$lib/game/playerCareer/purse';

  export let career: PlayerCareerState;
  export let onHire: (kind: AgentKind) => void;
  export let onFire: () => void;

  $: mine = walletOf(career).agent?.kind ?? null;
  $: open = agentsFor(career);
  $: list = [...open.filter((kind) => kind === mine), ...open.filter((kind) => kind !== mine)];
  $: away = AGENT_KINDS.filter((kind) => !open.includes(kind));
  $: swap = canSwapAgent(career);
</script>

<div class="agents">
  <p class="rule">A comissão sai do salário dos contratos que você assinar com seu empresário. {swap ? 'Dá para contratar uma vez por ano.' : 'Neste ano você já contratou: outro, só no ano que vem.'}</p>
  {#if list.length}
    <ul>
      {#each list as kind (kind)}
        {@const agent = AGENTS[kind]}
        <li class:mine={kind === mine}>
          <span class="face" aria-hidden="true"><PlayerIcon nick={agent.name} woman={agent.woman} /></span>
          <p class="who"><b>{agent.name}</b><span>{agent.style}</span></p>
          <p class="cut"><b>{agentPercent(kind)}</b><span>do salário</span></p>
          <p class="pro"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span><span class="read">Bom: </span>{agent.good}</span></p>
          <p class="con"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg><span><span class="read">Ruim: </span>{agent.bad}</span></p>
          <p class="came">{agent.came}.</p>
          {#if kind === mine}<button type="button" class="cx-btn leave" on:click={onFire}>Dispensar</button>
          {:else}<button type="button" class="cx-btn hire" disabled={!swap} on:click={() => onHire(kind)}>{mine ? 'Trocar' : 'Contratar'}</button>{/if}
        </li>
      {/each}
    </ul>
  {/if}
  {#if away.length}
    <h3>Ainda não te procuraram</h3>
    <ul class="away">{#each away as kind (kind)}<li><b>{AGENTS[kind].style}</b><span>{AGENTS[kind].need}</span></li>{/each}</ul>
  {/if}
</div>

<style>
  .agents { display: grid; gap: 10px; }
  p, ul, h3 { margin: 0; padding: 0; list-style: none; }
  .rule { color: var(--muted); font: 500 13px/1.4 var(--body); }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 8px; }
  li { display: grid; grid-template-columns: 52px minmax(0, 1fr) auto; grid-template-rows: 56px auto 1fr auto; gap: 7px 10px; border: 1px solid var(--line); background: var(--surface); }
  li.mine { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--surface)); }
  .face { display: grid; align-items: end; overflow: hidden; background: var(--surface-2); color: var(--muted); }
  .mine .face { color: var(--accent); }
  .who { display: grid; align-content: center; gap: 4px; min-width: 0; }
  .who b { font: 800 21px/1 var(--display); text-transform: uppercase; }
  .who span, .cut span { color: var(--muted); font: 500 13px/1.1 var(--body); }
  .cut { display: grid; align-content: center; justify-items: end; gap: 3px; padding-right: 12px; }
  .cut b { font: 900 25px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .pro, .con { display: grid; grid-column: 1 / -1; grid-template-columns: 16px minmax(0, 1fr); gap: 8px; padding: 0 12px; font: 500 14px/1.35 var(--body); }
  svg { width: 16px; height: 16px; margin-top: 1px; fill: none; stroke: currentColor; stroke-width: 3.5; }
  .pro svg { color: var(--accent); } .con svg { color: var(--accent-2); }
  .came { grid-column: 1 / 3; align-self: center; padding: 0 0 10px 12px; color: var(--muted); font: 500 13px/1.3 var(--body); }
  li .cx-btn { align-self: end; margin: 0 10px 10px 0; min-width: 104px; }
  .hire:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .read { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  h3 { padding-top: 4px; font: 700 14px/1.3 var(--body); }
  .away { gap: 0 16px; }
  .away li { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; padding: 8px 0; border: 0; border-top: 1px solid var(--line); background: none; font: 600 13px/1.3 var(--body); }
  .away span { color: var(--muted); font-weight: 500; text-align: right; }
</style>
