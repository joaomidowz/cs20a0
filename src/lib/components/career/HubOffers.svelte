<script lang="ts" context="module">
  export interface OfferCard {
    key: string;
    /** Escudo; null na lan house. */
    orgId: string | null;
    orgName: string;
    /** "Renovar", "Mesmo nível", "Sobe para Tier S". */
    label: string;
    title: string;
    /** A opção que mantém ou promove: leva a cor. */
    main: boolean;
    facts: Array<{ label: string; value: string; warn?: boolean }>;
    salary: string | null;
    /** O verbo do botão: Renovar, Assinar, Ficar, Voltar. */
    verb: string;
    run: () => void;
  }
</script>

<script lang="ts">
  // As propostas do fim de temporada: uma carta por time, os mesmos dados na mesma ordem para dar para comparar. No celular
  // cada proposta é uma linha com o escudo, o que muda e o salário.
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';

  export let title: string;
  export let sub = '';
  export let offers: OfferCard[] = [];
  export let onRetire: () => void;
  export let desk = false;
  export let phone = false;
</script>

<section class="offers cx-panel" class:desk class:phone id="propostas" tabindex="-1" aria-label="Janela de mercado">
  {#if !phone}<header class="cx-head"><h2 class="cx-title">{title}</h2><p class="cx-sub">{sub}</p></header>{/if}
  <ul style={`--n: ${Math.min(5, Math.max(3, offers.length))}`}>
    {#each offers as offer (offer.key)}
      <li>
        <button type="button" class:main={offer.main} on:click={offer.run}>
          <span class="top"><TeamBadge orgId={offer.orgId} name={offer.orgName} size="md" /><span class="who"><small>{offer.label}</small><b>{offer.title}</b></span></span>
          <span class="facts">{#each offer.facts as fact (fact.label)}<span><i>{fact.label}</i><b class:cx-bad={fact.warn}>{fact.value}</b></span>{/each}</span>
          <span class="end">{#if offer.salary}<span class="pay"><b>{offer.salary}</b><i>por mês</i></span>{/if}<span class="verb">{offer.verb}</span></span>
        </button>
      </li>
    {/each}
  </ul>
  <footer><span>Quer parar por aqui? A carreira fecha com o que você construiu.</span><button type="button" class="cx-link quit" on:click={onRetire}>Pendurar o mouse</button></footer>
</section>

<style>
  .offers { display: grid; align-content: start; outline: none; scroll-margin-top: 84px; }
  ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 8px; margin: 0; padding: 10px 12px; list-style: none; }
  li { display: grid; min-width: 0; }
  li button { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 10px; min-width: 0; padding: 12px; border: 1px solid color-mix(in srgb, var(--muted) 40%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
  li button.main { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--surface-2)); }
  .top { display: grid; grid-template-columns: 38px minmax(0, 1fr); align-items: center; gap: 10px; }
  .top :global(.team-badge) { width: 38px; height: 38px; }
  .who { display: grid; gap: 3px; min-width: 0; }
  small { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .main small { color: var(--accent); }
  .who b { font: 900 25px/1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .facts { display: grid; align-content: start; gap: 6px; }
  .facts > span { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; min-width: 0; }
  i { color: var(--muted); font: 500 13px/1.3 var(--body); font-style: normal; }
  .facts b { min-width: 0; font: 600 14px/1.3 var(--body); text-align: right; overflow-wrap: anywhere; }
  .end { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-top: 10px; border-top: 1px solid var(--line); }
  .pay { display: grid; gap: 3px; }
  .pay b { font: 900 22px/.95 var(--display); font-variant-numeric: tabular-nums; }
  .pay i { font-size: 12px; line-height: 1; }
  .verb { display: inline-flex; align-items: center; min-height: 34px; margin-left: auto; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); font: 700 14px/1 var(--body); }
  .main .verb { border-color: var(--accent); background: var(--accent); color: #0c0f04; }
  :global(:root[data-theme='light']) .main .verb { color: #fff; }
  footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 14px; padding: 2px 12px; border-top: 1px solid var(--line); color: var(--muted); font: 500 13px/1.4 var(--body); }
  .quit { color: var(--danger); }

  .desk { grid-template-rows: auto minmax(0, 1fr) auto; min-height: 0; align-content: stretch; }
  .desk ul { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
  .phone ul { grid-template-columns: minmax(0, 1fr); padding: 8px; }
  .phone li button { gap: 8px; padding: 10px; }
  .phone .facts { display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .phone .facts > span { justify-content: flex-start; gap: 5px; }
  .phone .facts b { font-size: 13px; text-align: left; }
  .phone .end { padding-top: 8px; }
  .phone .verb { min-height: 40px; }
  .phone .pay { display: flex; align-items: baseline; gap: 5px; }

  @media (min-width: 761px) and (max-width: 1699px) {
    .desk li button { padding: 10px; }
    .desk .top { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .desk .who b { font-size: 21px; }
    .desk .facts > span { flex-wrap: wrap; justify-content: flex-start; gap: 0 6px; }
    .desk .facts b { font-size: 13px; text-align: left; }
    .desk .pay b { font-size: 19px; }
    .desk .verb { padding: 0 11px; }
    .desk ul { gap: 6px; padding: 8px; }
  }
  /* Janela muito baixa: a aba já diz que são as propostas, o escudo divide a linha com o nome e a lista rola por dentro. */
  @media (min-width: 761px) and (max-height: 699px) {
    .desk { contain: size; min-height: 260px; }
    .desk ul { overflow-y: auto; }
    .desk .cx-head { display: none; }
    .desk .top { grid-template-columns: 28px minmax(0, 1fr); }
    .desk .top :global(.team-badge) { width: 28px; height: 28px; }
    .desk li button { gap: 8px; }
    .desk .who b { font-size: 19px; }
  }
  @media (hover: hover) and (pointer: fine) { li button:hover { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 5%, var(--surface-2)); } }
  @media (prefers-reduced-motion: reduce) { li button { transition: none; } }
</style>
