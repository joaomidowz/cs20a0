<script lang="ts" context="module">
  import type { OfferLook } from './OfferBanner.svelte';

  export interface OfferCard {
    key: string;
    /** Escudo; null na lan house. */
    orgId: string | null;
    orgName: string;
    /** Escudo, elenco com você, região e língua da call. */
    look: OfferLook;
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
    /** A dupla nesta proposta: o pedido, ou a resposta do time. */
    duo?: { text: string; brief?: string; ask?: () => void; good?: boolean };
    /** A contraproposta: o botão, ou a resposta. */
    talk?: { text: string; brief?: string; ask?: () => void; good?: boolean };
  }
</script>

<script lang="ts">
  // As propostas do fim de temporada: uma carta por time, os mesmos dados na mesma ordem para dar para comparar. No celular
  // cada proposta é uma linha com o escudo, o que muda e o salário.
  import './hub.css';
  import OfferBanner from './OfferBanner.svelte';

  export let title: string;
  export let sub = '';
  /** A comissão do empresário, dita antes de assinar. */
  export let note = 'Quer parar por aqui? A carreira fecha com o que você construiu.';
  export let offers: OfferCard[] = [];
  export let onRetire: () => void = () => {};
  /** Só as cartas, dentro de uma janela (proposta no meio da temporada). */
  export let bare = false;
  export let desk = false;
  export let phone = false;
  /** Com dupla em alguma proposta, todas guardam o lugar dela: os botões ficam na mesma linha. */
  $: pair = offers.some((offer) => offer.duo || offer.talk);
</script>

<section class="offers" class:cx-panel={!bare} class:bare class:desk class:pair class:phone id={bare ? undefined : 'propostas'} tabindex="-1" aria-label="Janela de mercado">
  {#if !phone && !bare}<header class="cx-head"><h2 class="cx-title">{title}</h2><p class="cx-sub">{sub}</p></header>{/if}
  <ul style={`--n: ${Math.min(5, Math.max(3, offers.length))}`}>
    {#each offers as offer, index (offer.key)}
      <li>
        <button type="button" class:main={offer.main} data-autofocus={bare && index === 0 ? '' : undefined} on:click={offer.run}>
          <OfferBanner look={offer.look} label={offer.label} title={offer.title} up={offer.main} />
          <span class="facts">{#each offer.facts as fact (fact.label)}<span><i>{fact.label}</i><b class:cx-bad={fact.warn}>{fact.value}</b></span>{/each}</span>
          <span class="end">{#if offer.salary}<span class="pay"><b>{offer.salary}</b><i>por mês</i></span>{/if}<span class="verb">{offer.verb}</span></span>
        </button>
        {#if offer.talk || offer.duo}
          <div class="extras" class:both={offer.talk && offer.duo}>
            {#each [offer.talk, offer.duo] as extra, slot (slot)}
              {#if extra?.ask}<button type="button" class="duo ask" title={extra.text} on:click={extra.ask}>{(desk && extra.brief) || extra.text}</button>
              {:else if extra}<p class="duo" class:cx-good={extra.good} role="status">{extra.text}</p>{/if}
            {/each}
          </div>
        {:else if pair && !phone}<span class="duo none" aria-hidden="true"></span>{/if}
      </li>
    {/each}
  </ul>
  {#if !bare}<footer><span>{note}</span><button type="button" class="cx-link quit" on:click={onRetire}>Pendurar o mouse</button></footer>{/if}
</section>

<style>
  .offers { display: grid; align-content: start; outline: none; scroll-margin-top: 84px; }
  ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 8px; margin: 0; padding: 10px 12px; list-style: none; }
  li { display: grid; grid-template-rows: minmax(0, 1fr) auto; min-width: 0; }
  .duo { display: grid; align-items: center; min-height: 44px; margin: 6px 0 0; padding: 4px 12px; border: 1px solid var(--line); background: var(--surface); font: 700 14px/1.25 var(--body); }
  .extras { display: grid; gap: 6px; min-width: 0; } .extras.both { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .extras .duo { padding-inline: 8px; text-align: center; }
  .duo.none { visibility: hidden; }
  li button.duo { border-color: color-mix(in srgb, var(--muted) 55%, var(--line)); background: var(--surface-2); gap: 0; grid-template-rows: auto; padding: 4px 12px; text-align: center; }
  li button { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: 10px; min-width: 0; padding: 12px; border: 1px solid color-mix(in srgb, var(--muted) 40%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
  li button.main { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 7%, var(--surface-2)); }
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
  .bare ul { padding: 0; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); }
  .phone ul { grid-template-columns: minmax(0, 1fr); padding: 8px; }
  .bare.phone ul { padding: 0; }
  .phone li button { gap: 8px; padding: 10px; }
  .phone .facts { display: flex; flex-wrap: wrap; gap: 4px 12px; }
  .phone .facts > span { justify-content: flex-start; gap: 5px; }
  .phone .facts b { font-size: 13px; text-align: left; }
  .phone .end { padding-top: 8px; }
  .phone .verb { min-height: 40px; }
  .phone .pay { display: flex; align-items: baseline; gap: 5px; }

  @media (min-width: 761px) and (max-width: 1699px) {
    .desk li button { padding: 10px; }
    .desk .facts > span { flex-wrap: wrap; justify-content: flex-start; gap: 0 6px; }
    .desk .facts b { font-size: 13px; text-align: left; }
    .desk .pay b { font-size: 19px; }
    .desk .verb { padding: 0 11px; }
    .desk ul { gap: 6px; padding: 8px; }
  }
  /* Notebook com pedido de dupla: a aba já diz que são as propostas, e a linha da dupla cabe sem rolar a página. */
  @media (min-width: 761px) and (max-height: 829px) {
    .desk.pair { grid-template-rows: minmax(0, 1fr) auto; }
    .desk.pair .cx-head { display: none; }
    .desk.pair .duo { font-size: 13px; line-height: 1.15; min-height: 36px; margin-top: 4px; padding-block: 2px; }
    .desk.pair li button:not(.duo) { gap: 6px; padding: 7px; }
    .desk.pair .facts { gap: 3px; } .desk.pair .end { padding-top: 6px; }
    .desk.pair ul { padding-block: 5px; }
    .desk.pair :global(.tag) { min-height: 36px; padding-block: 2px; }
  }
  /* Janela muito baixa: a aba já diz que são as propostas, o escudo divide a linha com o nome e a lista rola por dentro. */
  @media (min-width: 761px) and (max-height: 699px) {
    .desk { contain: size; min-height: 260px; }
    .desk ul { overflow-y: auto; }
    .desk .cx-head { display: none; }
    .desk li button { gap: 8px; }
  }
  @media (hover: hover) and (pointer: fine) { li button:hover { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 5%, var(--surface-2)); } }
  @media (prefers-reduced-motion: reduce) { li button { transition: none; } }
</style>
