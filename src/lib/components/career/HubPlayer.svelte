<script lang="ts">
  // Você na Central: a sua carta grande e os 4 indicadores que mexem no próximo jogo, cada um com o efeito escrito.
  // Os outros 11 números moram nas abas (HubTabs).
  import './hub.css';
  import CareerCard from '$lib/components/CareerCard.svelte';
  import type { PlayerHonors } from '$lib/game/playerCareer/honors';
  import type { CardInfo } from '$lib/game/playerCareer/scout';
  import type { Player } from '$lib/game/types';
  import type { Indicator } from './hubView';

  export let player: Player;
  export let roleLabel: string;
  export let profile: CardInfo | null = null;
  export let caption = '';
  export let trained: Partial<Record<string, number>> | null = null;
  export let honors: PlayerHonors | null = null;
  export let notice: { who: string; text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;
  export let onNoticeClose: () => void = () => {};
  export let onOpen: () => void;
  /** "Em formação": a fase da carreira, na porta da tela de evolução. */
  export let phase: string;
  /** O que o treino já somou: "Mira +2". */
  export let gains: string[] = [];
  export let onEvolution: () => void;
  export let indicators: Indicator[];
</script>

<div class="you">
  <CareerCard {player} me={true} size="hub" {roleLabel} {profile} {caption} {trained} {honors} {onOpen} {notice} {onNoticeClose}>
    <button type="button" class="evo" on:click={onEvolution}>
      <span>Evolução</span><b>{phase}{#if gains.length}<em>{gains.slice(0, 2).join(', ')}{gains.length > 2 ? ` e mais ${gains.length - 2}` : ''}</em>{/if}</b>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </button>
  </CareerCard>

  <dl class="now cx-panel" aria-label="Como você chega no próximo jogo">
    {#each indicators as item (item.key)}
      <div class="ind {item.tone}">
        <dt>{item.label}</dt>
        <dd class="val">{item.value}</dd>
        <dd class="state">{item.state}</dd>
        <dd class="meter" aria-hidden="true">
          {#if item.centered}
            <span class="cx-bar mid {item.tone}"><i style={item.tone === 'bad' ? `right: 50%; left: auto; width: ${item.fill / 2}%` : `left: 50%; width: ${item.fill / 2}%`}></i></span>
          {:else}
            <span class="cx-bar {item.tone}"><i style={`width: ${item.fill}%`}></i></span>
          {/if}
        </dd>
        <dd class="why">{item.meaning}</dd>
      </div>
    {/each}
  </dl>
</div>

<style>
  .you { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; align-content: start; min-width: 0; }

  .evo { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 0 2px; border: 0; background: none; color: var(--muted); font: 600 13px/1.2 var(--body); text-align: left; cursor: pointer; }
  .evo b { flex: 1; min-width: 0; color: var(--text); font-weight: 700; }
  .evo em { margin-left: 6px; color: var(--accent); font-style: normal; font-weight: 600; }
  .evo svg { flex: none; }

  /* Um painel só, dividido por linhas: os 4 têm o mesmo peso e o resto da ficha não compete. */
  .now { display: grid; margin: 0; }
  .ind { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: baseline; gap: 4px 10px; padding: 10px 12px; }
  .ind + .ind { border-top: 1px solid var(--line); }
  .ind dd { margin: 0; }
  .ind dt { grid-column: 1; grid-row: 1; font: 700 14px/1.3 var(--body); }
  .ind .state { grid-column: 1; grid-row: 1; justify-self: end; color: var(--muted); font: 600 13px/1.3 var(--body); }
  .ind .val { grid-column: 2; grid-row: 1; min-width: 30px; font: 900 28px/.9 var(--display); font-variant-numeric: tabular-nums; text-align: right; }
  .ind .meter, .ind .why { grid-column: 1 / -1; }
  .ind .why { color: var(--muted); font: 500 13px/1.35 var(--body); }
  .ind.good .state, .ind.good .val { color: var(--accent); }
  .ind.bad .state, .ind.bad .val { color: var(--accent-2); }
  .ind.bad .why { color: var(--text); }
  .mid::after { content: ''; position: absolute; inset: -3px auto -3px 50%; width: 1px; background: var(--muted); }

  @media (hover: hover) and (pointer: fine) { .evo:hover b, .evo:hover svg { color: var(--accent); } }
  @media (max-width: 960px), (pointer: coarse) { .evo { min-height: 44px; } }

  /* Tablet: carta e indicadores lado a lado. Celular: carta em cima e os 4 em duas colunas. */
  @media (max-width: 960px) {
    .you { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .now { align-content: stretch; }
  }
  @media (max-width: 760px) {
    .you { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .now { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .ind { align-content: start; gap: 5px 8px; padding: 8px 10px 9px; }
    .ind + .ind { border-top: 0; }
    .ind:nth-child(even) { border-left: 1px solid var(--line); }
    .ind:nth-child(n + 3) { border-top: 1px solid var(--line); }
    .ind .state { display: none; }
    .ind .val { font-size: 24px; }
    .ind .why { font-size: 12.5px; line-height: 1.3; }
  }
</style>
