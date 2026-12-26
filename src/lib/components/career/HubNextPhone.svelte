<script lang="ts">
  // O que vem agora, no celular: a fase, o nome e quem ameaça. O botão de jogar não mora aqui, fica preso embaixo (HubDock).
  import './hub.css';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import type { FieldStrength } from './hubView';

  export let when: string;
  export let title: string;
  export let facts: string[] = [];
  export let strength: FieldStrength | null = null;
  export let warn: string | null = null;
  export let status: string | null = null;
  export let onRival: ((orgId: string) => void) | null = null;
  /** Abre a ficha do campeonato (formato, prêmio e times). */
  export let onOpen: (() => void) | null = null;
</script>

<section class="next cx-panel" aria-label={`${when}: ${title}`}>
  <p class="top"><b>{when}</b>{#if facts.length}<span>{facts[0]}</span>{/if}</p>
  <h2><EventLogo name={title} />{#if onOpen}<button type="button" on:click={onOpen} title="Ver formato, prêmio e times">{title}</button>{:else}{title}{/if}</h2>
  {#if strength}
    <p>{strength.rank === 1 ? 'Favoritos' : `${strength.rank}ª força`} entre {strength.total}.{#if strength.rival}{' '}{strength.rank === 1 ? 'Quem ameaça' : 'Para bater'}: <button type="button" class="rival" on:click={() => strength?.rival && onRival?.(strength.rival.orgId)}>{strength.rival.name}</button>{/if}</p>
  {:else if facts.length > 1}<p>{facts.slice(1).join(', ')}</p>{/if}
  {#if warn}<p class="cx-bad">{warn}</p>{/if}
  <slot />
  {#if status}<p class="status" role="status">{status}</p>{/if}
</section>

<style>
  .next { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; padding: 10px 12px; }
  p { margin: 0; font: 500 14px/1.4 var(--body); }
  .top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  .top b { color: var(--accent); font: 800 17px/1 var(--display); text-transform: uppercase; }
  .top span { color: var(--muted); font: 500 14px/1.2 var(--body); }
  h2 { display: flex; align-items: center; gap: 10px; margin: 0; font: 900 clamp(24px, 8vw, 32px)/1 var(--display); text-transform: uppercase; text-wrap: balance; overflow-wrap: anywhere; }
  h2 button { position: relative; min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; text-transform: inherit; cursor: pointer; }
  h2 button::after { content: ''; position: absolute; inset: -8px 0; }
  .rival { position: relative; padding: 0; border: 0; background: none; color: var(--text); font: inherit; font-weight: 700; text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--muted) 70%, transparent); text-underline-offset: 3px; cursor: pointer; }
  .rival::after { content: ''; position: absolute; inset: -12px -4px; }
  .status { padding: 8px 10px; background: color-mix(in srgb, var(--accent) 10%, var(--surface)); font-weight: 600; }
</style>
