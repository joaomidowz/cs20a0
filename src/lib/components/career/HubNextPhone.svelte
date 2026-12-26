<script lang="ts">
  // O que vem agora, no celular: o cartaz do campeonato. A logo e o nome em cima; embaixo a chave inteira por força, uma
  // barra por time, com a sua acesa. O botão de jogar não mora aqui, fica preso embaixo (HubDock).
  import './hub.css';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { FieldStrength } from './hubView';

  export let when: string;
  export let title: string;
  export let facts: string[] = [];
  export let strength: FieldStrength | null = null;
  /** O seu time, para o confronto com quem está na frente. */
  export let team: { orgId: string; name: string } | null = null;
  export let warn: string | null = null;
  export let status: string | null = null;
  export let onRival: ((orgId: string) => void) | null = null;
  /** Abre a ficha do campeonato (formato, prêmio e times). */
  export let onOpen: (() => void) | null = null;
</script>

<section class="next cx-panel" aria-label={`${when}: ${title}`}>
  <div class="bill">
    <EventLogo name={title} size="lg" />
    <div class="what">
      <p class="when">{when}</p>
      <h2>{#if onOpen}<button type="button" on:click={onOpen} title="Ver formato, prêmio e times">{title}</button>{:else}{title}{/if}</h2>
    </div>
  </div>
  {#if facts.length}<ul class="facts">{#each facts.slice(0, 4) as fact}<li>{fact}</li>{/each}</ul>{/if}
  {#if strength}
    <div class="field">
      <div class="bars" class:many={strength.bars.length > 16} aria-hidden="true">{#each strength.bars as bar}<i class:mine={bar.mine} style={`height: ${bar.height}%`}></i>{/each}</div>
      <div class="sides">
        <p class="mine">{#if team}<TeamBadge orgId={team.orgId} name={team.name} />{/if}<span><small>{strength.rank === 1 ? 'Favoritos' : `${strength.rank}ª força`} de {strength.total}</small><b>{team?.name ?? 'Seu time'}</b></span></p>
        {#if strength.rival}
          {@const rival = strength.rival}
          <button type="button" class="rival" on:click={() => onRival?.(rival.orgId)}><TeamBadge orgId={rival.orgId} name={rival.name} /><span><small>{strength.rank === 1 ? 'Quem ameaça' : 'Para bater'}</small><b>{rival.name}</b></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        {/if}
      </div>
    </div>
  {/if}
  {#if warn}<p class="cx-bad">{warn}</p>{/if}
  <slot />
  {#if status}<p class="status" role="status">{status}</p>{/if}
</section>

<style>
  .next { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; padding: 12px; }
  p { margin: 0; font: 500 14px/1.4 var(--body); }
  .bill { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .bill :global(.event-logo) { --s: 72px; }
  .what { display: grid; gap: 5px; min-width: 0; }
  .when { color: var(--accent); font: 800 16px/1 var(--display); text-transform: uppercase; }
  h2 { margin: 0; font: 900 clamp(24px, 7.6vw, 31px)/1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  h2 button { padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; text-transform: inherit; cursor: pointer; }
  .facts { display: flex; flex-wrap: wrap; gap: 2px 14px; margin: 0; padding: 0; color: var(--muted); font: 600 13px/1.35 var(--body); list-style: none; }

  /* A chave por força: da mais forte (esquerda) para a mais fraca. A sua é a única acesa. */
  .field { display: grid; gap: 8px; }
  .bars { display: flex; align-items: flex-end; gap: 4px; height: 38px; border-bottom: 1px solid var(--line); }
  .bars.many { gap: 2px; }
  .bars i { flex: 1; min-width: 0; background: color-mix(in srgb, var(--muted) 34%, var(--surface)); }
  .bars i.mine { background: var(--accent); }
  .sides { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 8px; }
  .sides > * { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 44px; }
  .sides span { display: grid; gap: 2px; min-width: 0; }
  .sides > * > span:not(.team-badge) { flex: 1; }
  .rival svg { flex: none; color: var(--muted); }
  .sides small { color: var(--muted); font: 600 12px/1.2 var(--body); }
  .sides b { font: 800 18px/1.02 var(--display); overflow-wrap: break-word; }
  .mine small { color: var(--accent); }
  .rival { padding: 5px 8px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }

  .cx-bad { color: var(--accent-2); font-weight: 600; }
  .status { color: var(--muted); }
</style>
