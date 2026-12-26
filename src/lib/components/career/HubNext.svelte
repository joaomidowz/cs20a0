<script lang="ts">
  // O topo da Carreira em qualquer fase: o que vem agora e UM botão. Entre temporadas, antes do campeonato, com um
  // campeonato parado no meio, com a temporada fechando e com proposta na mesa, o lugar e o desenho são os mesmos.
  // No celular, quando o botão sai da tela, ele aparece preso embaixo (nunca os dois ao mesmo tempo).
  import './hub.css';
  import { onMount } from 'svelte';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { FieldStrength } from './hubView';

  interface Action { label: string; run: () => void; disabled?: boolean }

  /** O canhoto: a fase em cima ("Próximo"), o mês ou a temporada grande e o ano embaixo. */
  export let mark: { top: string; big: string; bottom: string };
  export let title: string;
  /** Tier, formato, local, prêmio: o que já se sabe, na ordem de importância. */
  export let facts: string[] = [];
  export let strength: FieldStrength | null = null;
  export let onRival: ((orgId: string) => void) | null = null;
  export let cta: Action | null = null;
  export let alt: Action | null = null;
  /** Recado da fase: vaga conquistada, mundo calculando, no banco. */
  export let status: string | null = null;
  export let warn: string | null = null;
  /** Troféu do organizador, só em Major e Tier S. */
  export let trophy: { art: string; height: number } | null = null;
  export let heading: 'h1' | 'h2' = 'h2';
  /** O botão preso embaixo no celular. Desligado quando o botão só leva para um lugar desta mesma página. */
  export let dock = true;
  /** Dentro da linha da temporada (Central em uma tela): o mês já está na linha, então o canhoto some e o painel é baixo. */
  export let desk = false;

  let button: HTMLElement | null = null;
  let docked = false;
  onMount(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const watcher = new IntersectionObserver(([entry]) => { docked = !entry.isIntersecting && entry.boundingClientRect.top < 0; });
    if (button) watcher.observe(button);
    return () => watcher.disconnect();
  });
</script>

<section class="next cx-panel" class:prized={Boolean(trophy)} class:desk aria-label={`${mark.top}: ${title}`}>
  <div class="mark" aria-hidden="true"><span>{mark.top}</span><b class:long={mark.big.length > 4}>{mark.big}</b><small>{mark.bottom}</small></div>

  <div class="copy">
    <svelte:element this={heading} class="title"><EventLogo name={title} />{title}</svelte:element>
    {#if facts.length}<ul class="facts" aria-label="Detalhes">{#each facts as fact}<li>{fact}</li>{/each}</ul>{/if}
    {#if strength}
      <p class="strength">
        <span class="bars" aria-hidden="true">{#each strength.bars as bar}<i class:mine={bar.mine} style={`--h:${bar.height}%`}></i>{/each}</span>
        <span>{strength.line}{#if strength.rival}{' '}{strength.rank === 1 ? 'Quem ameaça' : 'Para bater'}:{' '}{#if onRival}<button type="button" class="rival" on:click={() => strength?.rival && onRival?.(strength.rival.orgId)}><TeamBadge id={strength.rival.orgId} name={strength.rival.name} size="sm" />{strength.rival.name}</button>{:else}{strength.rival.name}{/if}{' '}({strength.rival.overall}).{/if}</span>
      </p>
    {/if}
    <slot name="extra" />
  </div>

  {#if trophy}<span class="trophy" aria-hidden="true" style={`--sheet: url('/career/trophies/${trophy.art}.webp'); --fh: ${trophy.height}`}></span>{/if}

  <slot name="side" />
  <div class="act" data-tour="jogar" bind:this={button}>
    {#if warn}<p class="warn">{warn}</p>{/if}
    {#if cta}<button type="button" class="cx-cta main" disabled={cta.disabled} on:click={cta.run}>{cta.label}</button>{/if}
    {#if alt}<button type="button" class="cx-btn" on:click={alt.run}>{alt.label}</button>{/if}
  </div>

  {#if status}<p class="status" role="status">{status}</p>{/if}
  <slot name="report" />
</section>

{#if dock && docked && cta && !cta.disabled}
  <div class="dock"><span>{title}</span><button type="button" class="cx-cta" on:click={cta.run}>{cta.label}</button></div>
{/if}

<style>
  .next { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px 20px; padding: 14px 18px; border-color: color-mix(in srgb, var(--muted) 40%, var(--line)); }
  .next.prized { grid-template-columns: auto minmax(0, 1fr) auto auto; }

  /* Canhoto do ingresso: fase, mês e ano. */
  .mark { display: grid; align-content: center; justify-items: center; gap: 3px; align-self: stretch; min-width: 92px; padding: 6px 18px 6px 0; border-right: 1px dashed color-mix(in srgb, var(--muted) 55%, var(--line)); }
  .mark span { color: var(--accent); font: 700 12px/1.2 var(--body); white-space: nowrap; }
  .mark b { font: 900 52px/.86 var(--display); text-transform: uppercase; }
  .mark b.long { font-size: 34px; line-height: 1; }
  .mark small { color: var(--muted); font: 600 12px/1.2 var(--body); font-variant-numeric: tabular-nums; }

  .copy { display: grid; grid-template-columns: minmax(0, 1fr); gap: 7px; min-width: 0; }
  .title { display: flex; align-items: center; gap: 12px; margin: 0; font: 900 clamp(26px, 3vw, 44px)/.95 var(--display); letter-spacing: .003em; text-transform: uppercase; text-wrap: balance; overflow-wrap: anywhere; }
  /* O ponto fica antes de cada item e é cortado no começo da linha: nunca sobra pendurado quando quebra. */
  .facts { display: flex; flex-wrap: wrap; gap: 2px 0; margin: 0; padding: 0; overflow: clip; color: var(--muted); font: 500 14px/1.35 var(--body); list-style: none; }
  .facts li { margin: 0 16px 0 -16px; padding-left: 16px; }
  .facts li::before { content: '·'; display: inline-block; width: 16px; margin-left: -16px; text-align: center; }
  .facts li:first-child { color: var(--text); font-weight: 700; }

  .strength { display: flex; align-items: center; gap: 10px; margin: 0; font: 500 14px/1.4 var(--body); }
  .bars { display: flex; flex: none; align-items: flex-end; gap: 2px; height: 22px; }
  .bars i { width: 5px; height: var(--h); background: color-mix(in srgb, var(--muted) 60%, var(--line)); }
  .bars i.mine { background: var(--accent); }
  .rival { position: relative; display: inline-flex; align-items: center; gap: 5px; padding: 0; border: 0; background: none; color: var(--text); font: inherit; font-weight: 700; text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--muted) 70%, transparent); text-underline-offset: 3px; vertical-align: middle; cursor: pointer; }
  .rival::after { content: ''; position: absolute; inset: -12px -4px; }
  .rival :global(.team-badge) { width: 18px; height: 18px; }

  .trophy { --w: 72px; width: var(--w); height: calc(var(--fh) / 320 * var(--w)); max-height: 104px; background: var(--sheet) 0 0 / calc(var(--w) * 24) 100% no-repeat; }

  .act { display: grid; gap: 6px; min-width: 252px; }
  .act .main { white-space: nowrap; }
  .act .cx-btn { border-color: transparent; background: transparent; color: var(--muted); }
  .warn { margin: 0; color: var(--accent-2); font: 700 13px/1.35 var(--body); }
  .status { grid-column: 1 / -1; margin: 0; padding: 9px 12px; background: color-mix(in srgb, var(--accent) 10%, var(--surface)); color: var(--text); font: 600 14px/1.4 var(--body); }

  .dock { display: none; }

  .next.desk { display: flex; gap: 10px 24px; min-height: 124px; padding: 8px 18px; border: 0; background: none; flex-wrap: wrap; }
  .next.desk .mark { display: none; }
  .next.desk .copy { display: flex; flex: 1 1 380px; flex-wrap: wrap; align-items: center; gap: 7px 14px; }
  .next.desk .title, .next.desk .facts { flex: 1 0 100%; }
  .next.desk .title { font-size: clamp(32px, 2.6vw, 52px); }
  .next.desk .trophy { --w: 58px; max-height: 92px; }
  .next.desk .act { gap: 2px; min-width: 0; }
  .next.desk .act .main { min-height: 56px; padding-inline: 30px; font-size: 26px; }
  .next.desk .act .cx-btn { min-height: 28px; }
  .next.desk .status { flex: 1 0 100%; padding: 6px 12px; }
  /* Notebook: a mesma faixa, mais baixa. */
  @media (max-height: 899px), (max-width: 1499px) {
    .next.desk { gap: 6px 14px; min-height: 90px; padding: 5px 14px; }
    .next.desk .copy { gap: 4px 12px; }
    .next.desk .title { font-size: 32px; }
    .next.desk .facts, .next.desk .strength { font-size: 13px; }
    .next.desk .bars { height: 16px; }
    .next.desk .trophy { --w: 42px; max-height: 68px; }
    .next.desk .act .main { min-height: 44px; padding-inline: 20px; font-size: 21px; }
    .next.desk .act .cx-btn { min-height: 24px; }
  }

  /* Janela bem baixa: cada assunto numa linha só, para a faixa não crescer em cima do resto. */
  @media (max-height: 699px) {
    .next.desk .copy { row-gap: 3px; }
    .next.desk .facts { height: 18px; overflow: hidden; }
    .next.desk .strength { flex: 1 0 100%; min-width: 0; }
    .next.desk .strength > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .next.desk .bars { display: none; }
  }

  @media (hover: hover) and (pointer: fine) {
    .act .cx-btn:hover { border-color: var(--line); color: var(--text); }
    .rival:hover { color: var(--accent); }
  }

  @media (max-width: 1100px) {
    .act { min-width: 216px; }
    .act .main { padding-inline: 10px; font-size: 20px; }
    .next { gap: 10px 16px; }
  }

  /* Celular: canhoto ao lado do nome, detalhes embaixo e os dois botões numa linha. */
  @media (max-width: 760px) {
    .next, .next.prized { grid-template-columns: auto minmax(0, 1fr); gap: 10px 12px; padding: 12px; }
    .mark { min-width: 64px; padding: 2px 12px 2px 0; }
    .mark b { font-size: 36px; }
    .mark b.long { font-size: 24px; }
    .title { font-size: 25px; }
    .copy { gap: 6px; }
    .facts { font-size: 13px; }
    .strength { font-size: 13px; }
    .bars { display: none; }
    .trophy { display: none; }
    .act { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 8px; min-width: 0; }
    .act .main { flex: 1 1 180px; font-size: 22px; white-space: normal; }
    .act .cx-btn { flex: 0 1 auto; min-height: 52px; border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); color: var(--text); }
    .warn { flex: 1 1 100%; }

    .dock { position: fixed; inset: auto 0 0; z-index: 40; display: flex; align-items: center; gap: 12px; padding: 8px 12px calc(8px + env(safe-area-inset-bottom)); border-top: 1px solid var(--line); background: var(--surface); box-shadow: 0 -10px 24px rgb(0 0 0 / 28%); animation: dock-in 200ms cubic-bezier(.23, 1, .32, 1); }
    .dock span { flex: 1; min-width: 0; overflow: hidden; font: 800 16px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
    .dock .cx-cta { flex: none; min-height: 46px; padding-inline: 16px; font-size: 18px; }
  }
  @keyframes dock-in { from { opacity: 0; transform: translateY(100%); } }
  @media (prefers-reduced-motion: reduce) { .dock { animation: none; } }
</style>
