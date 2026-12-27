<script lang="ts">
  // A contraproposta: uma conversa por proposta, quatro pedidos, e a resposta na hora. A regra mora em money.ts.
  import './hub.css';
  import type { CareerOffer, PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { AGENTS, askChance, asksFor, ASKS, dollars, type AskKind } from '$lib/game/playerCareer/money';
  import { agentPercent } from '$lib/game/playerCareer/agents';
  import { walletOf } from '$lib/game/playerCareer/purse';

  export let career: PlayerCareerState;
  export let offer: CareerOffer;
  export let onAsk: (kind: AskKind) => void;

  $: agent = walletOf(career).agent;
  const odds = (chance: number) => (chance >= 0.6 ? 'boa chance' : chance >= 0.35 ? 'meio a meio' : 'difícil');
</script>

<div class="bargain">
  <p>Você faz <b>um pedido</b>. Eles podem topar, chegar na metade ou dizer não. {agent?.kind === 'tubarao' ? `Com ${AGENTS.tubarao.name}, um não baixa a proposta de ${dollars(offer.salaryUsd)} por mês em 8%.` : `A proposta de ${dollars(offer.salaryUsd)} por mês não some.`}</p>
  <div class="asks">
    {#each asksFor(offer) as kind (kind)}
      <button type="button" on:click={() => onAsk(kind)}><b>{ASKS[kind].text}</b><small>{ASKS[kind].hint}</small><i>{odds(askChance(career, kind))}</i></button>
    {/each}
  </div>
  <p class="who">{agent ? `${AGENTS[agent.kind].name} fala por você e fica com ${agentPercent(agent.kind)} do salário.` : 'Sem empresário, quem fala é você.'} O ano que você fez pesa na resposta.</p>
</div>

<style>
  .bargain { display: grid; gap: 12px; } p { margin: 0; font: 500 15px/1.4 var(--body); } .who { color: var(--muted); font-size: 13px; }
  .asks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  button { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 5px; min-height: 104px; padding: 11px 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  button b { font: 700 16px/1.2 var(--body); } small { color: var(--muted); font: 500 13px/1.35 var(--body); } i { color: var(--accent); font: 700 13px/1.2 var(--body); }
  @media (hover: hover) and (pointer: fine) { button:hover { border-color: var(--accent); } }
</style>
