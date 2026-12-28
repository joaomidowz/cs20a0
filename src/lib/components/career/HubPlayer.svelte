<script lang="ts">
  // Você na Central: a sua carta grande e os 4 indicadores que mexem no próximo jogo, cada um com o efeito escrito.
  // Os outros 11 números moram nas abas (HubTabs).
  import './hub.css';
  import CareerCard from '$lib/components/CareerCard.svelte';
  import type { PlayerHonors } from '$lib/game/playerCareer/honors';
  import type { CardInfo } from '$lib/game/playerCareer/scout';
  import type { Player } from '$lib/game/types';
  import type { Mark } from '$lib/game/playerCareer/core';
  import type { Indicator } from './hubView';

  export let player: Player;
  export let roleLabel: string;
  export let profile: CardInfo | null = null;
  export let caption = '';
  export let trained: Partial<Record<string, number>> | null = null;
  export let honors: PlayerHonors | null = null;
  export let marks: Mark[] = [];
  export let notice: { who: string; text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;
  export let onNoticeClose: () => void = () => {};
  export let onOpen: () => void;
  /** "Em formação": a fase da carreira, na porta da tela de evolução. */
  export let phase: string;
  /** O que o treino já somou: "Mira +2". */
  export let gains: string[] = [];
  export let onEvolution: () => void;
  export let indicators: Indicator[];
  /** Central em uma tela: a carta ocupa a sobra da coluna, os indicadores ficam só com número, estado e barra. */
  export let desk = false;
  /** Celular: a carta com as duas portas, o espaço do coach e os 4 números numa linha (tocar explica). */
  export let phone = false;
  export let fire = false;
  export let onFile: () => void = () => {};
  /** Corpo e staff: o estado do punho e quem ajuda; `alert` quando algo pede resposta. */
  export let bodyDoor: { state: string; staff: string; alert: boolean; run: () => void } | null = null;
  let told: string | null = null;
  $: explained = indicators.find((item) => item.key === told) ?? null;
</script>

<div class="you" class:desk class:phone>
  <div class="card" data-tour="carta">
  <CareerCard {player} {fire} me={true} size="hub" {roleLabel} {profile} {caption} {trained} {honors} {marks} {onOpen} {notice} {onNoticeClose}>
    {#if desk || phone}
      <div class="doors">
        <button type="button" class="cx-btn file" title="Contrato, coach, imagem e vida" on:click={onFile}>Ficha completa</button>
        <button type="button" class="cx-btn" title={[phase, ...gains].join(', ')} on:click={onEvolution}>Evolução</button>
      </div>
    {:else}
    <button type="button" class="evo" on:click={onEvolution}>
      <span>Evolução</span><b>{phase}{#if gains.length}<em>{gains.slice(0, 2).join(', ')}{gains.length > 2 ? ` e mais ${gains.length - 2}` : ''}</em>{/if}</b>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </button>
    {/if}
  </CareerCard>
  </div>
  <slot />

  {#if phone}
    <div class="strip cx-panel" role="group" aria-label="Como você chega no próximo jogo">
      {#each indicators as item (item.key)}
        <button type="button" class={item.tone} aria-expanded={told === item.key} on:click={() => (told = told === item.key ? null : item.key)}><span>{item.label}</span><b>{item.value}</b><i class="cx-bar {item.tone}" class:mid={item.centered} aria-hidden="true"><i style={item.centered ? (item.tone === 'bad' ? `right: 50%; left: auto; width: ${item.fill / 2}%` : `left: 50%; width: ${item.fill / 2}%`) : `width: ${item.fill}%`}></i></i></button>
      {/each}
      {#if explained}<p role="status"><b>{explained.label}: {explained.state.toLowerCase()}.</b> {explained.meaning}</p>{/if}
    </div>
  {:else}
  <dl class="now cx-panel" aria-label="Como você chega no próximo jogo">
    {#each indicators as item (item.key)}
      <div class="ind {item.tone}" title={desk ? item.meaning : undefined}>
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
        {#if !desk}<dd class="why">{item.meaning}</dd>{/if}
      </div>
    {/each}
  </dl>
  {/if}
  {#if bodyDoor}
    <button type="button" class="body-door" class:alert={bodyDoor.alert} on:click={bodyDoor.run}><b>Corpo</b><span>{bodyDoor.state}</span><i>{bodyDoor.staff}</i><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
  {/if}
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

  /* Central em uma tela: a carta estica até onde a coluna deixar, com os atributos sempre no pé. */
  .you.desk { grid-template-rows: minmax(0, 1fr) auto; align-content: stretch; }
  .card { display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; min-height: 0; }
  .doors { display: grid; grid-template-columns: 1.5fr minmax(0, 1fr); gap: 6px; padding: 6px 0 8px; }
  .doors .cx-btn { padding: 0 6px; }
  /* A porta da ficha é a que mais gente não achava: ela leva a cor. */
  .doors .file { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 9%, var(--surface-2)); }

  .body-door { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 36px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 600 13px/1.2 var(--body); text-align: left; cursor: pointer; }
  .body-door b { font-weight: 700; } .body-door span { color: var(--accent); font-weight: 700; } .body-door i { min-width: 0; margin-left: auto; overflow: hidden; color: var(--muted); font-style: normal; text-overflow: ellipsis; white-space: nowrap; } .body-door svg { flex: none; }
  .body-door.alert { border-color: var(--accent-2); } .body-door.alert span { color: var(--accent-2); }
  .body-door:active { transform: scale(.98); }
  @media (hover: hover) and (pointer: fine) { .body-door:hover { border-color: var(--accent); } }
  @media (max-width: 960px), (pointer: coarse) { .body-door { grid-column: 1 / -1; min-height: 46px; font-size: 14px; } }

  .phone { gap: 8px; }
  .phone .doors { padding: 2px 0 4px; }
  .phone :global(.size-hub .foot) { padding: 6px 12px; }
  .phone :global(.size-hub .face) { gap: 8px 12px; padding: 10px 12px; }
  .phone :global(.size-hub .ovr) { font-size: 58px; }
  /* Sem foto: o ícone inteiro no alto, ao lado da raridade, sem ir para trás dos números. */
  .phone :global(.size-hub .photo.drawn) { top: 6px; right: 76px; width: 74px; height: 74px; opacity: .9; -webkit-mask-image: none; mask-image: none; }
  .phone :global(.size-hub .meta .dot) { margin-right: 4px; }
  .phone :global(.size-hub .meta .call) { margin-left: 6px; }
  .strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .strip button { display: grid; justify-items: center; gap: 4px; min-width: 0; min-height: 62px; padding: 9px 10px; border: 0; background: none; color: var(--text); cursor: pointer; }
  .strip button + button { border-left: 1px solid var(--line); }
  .strip button[aria-expanded='true'] { background: var(--surface-2); }
  .strip .cx-bar { width: 100%; height: 4px; }
  .strip .mid::after { inset: -2px auto -2px 50%; }
  .strip span { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .strip b { font: 900 23px/.95 var(--display); font-variant-numeric: tabular-nums; }
  .strip .good b { color: var(--accent); }
  .strip .bad b { color: var(--accent-2); }
  .strip p { grid-column: 1 / -1; margin: 0; padding: 9px 12px; border-top: 1px solid var(--line); font: 500 14px/1.4 var(--body); }
  .strip p b { font: 700 14px/1.4 var(--body); }
  .desk :global(.size-hub .face) { grid-template-rows: auto minmax(0, 1fr) auto auto; gap: 10px; padding: 14px 14px 10px; }
  .desk :global(.size-hub .id) { align-self: end; }
  .desk :global(.size-hub .ovr) { font-size: 78px; }
  .desk :global(.size-hub .stat) { padding: 5px 2px; }
  .desk .ind { grid-template-columns: auto minmax(0, 1fr) auto; gap: 3px 10px; padding: 7px 12px 9px; }
  .desk .ind .state { grid-column: 2; justify-self: start; }
  .desk .ind .val { grid-column: 3; }
  .desk .ind .val { font-size: 26px; }
  @media (max-height: 1079px) {
    .desk :global(.size-hub .face) { gap: 7px; padding: 10px 12px 8px; }
    .desk :global(.size-hub .ovr) { font-size: 56px; }
    .desk :global(.size-hub .nick) { font-size: clamp(20px, calc((100cqi - 34px) / var(--len) / .47), 30px); }
    .desk :global(.size-hub .stat) { gap: 1px; padding: 4px 2px; }
    .desk :global(.size-hub .stat .v) { font-size: 20px; }
    .desk :global(.size-hub .foot) { padding: 4px 10px; }
    .doors { padding: 2px 0; }
    .desk .doors .cx-btn { min-height: 32px; }
    .desk .ind { padding: 5px 12px 7px; }
    .desk .ind .val { font-size: 23px; }
  }
  @media (max-height: 899px), (max-width: 1499px) {
    .you.desk { gap: 8px; }
    .desk :global(.size-hub .foot) { padding-inline: 8px; }
    .desk .doors .cx-btn { padding: 0 2px; font-size: 12px; }
  }
  /* Notebook: os quatro em duas colunas. */
  @media (max-height: 899px) {
    .desk :global(.size-hub .face) { gap: 6px; padding: 8px 10px 6px; }
    .desk :global(.size-hub .ovr) { font-size: 50px; }
    .desk :global(.size-hub .nick) { font-size: clamp(18px, calc((100cqi - 34px) / var(--len) / .47), 26px); }
    .desk :global(.size-hub .stats) { gap: 3px; }
    .desk :global(.size-hub .stat) { padding: 3px 2px; }
    .desk :global(.size-hub .stat .v) { font-size: 19px; }
    .desk .now { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .desk .ind { grid-template-columns: minmax(0, 1fr) auto; gap: 3px 4px; padding: 5px 9px 8px; }
    .desk .ind .val { grid-column: 2; min-width: 0; }
    .desk .ind + .ind { border-top: 0; }
    .desk .ind:nth-child(even) { border-left: 1px solid var(--line); }
    .desk .ind:nth-child(n + 3) { border-top: 1px solid var(--line); }
    .desk .ind .state { display: none; }
    .desk .ind .val { font-size: 22px; }
    .desk .ind dt { font-size: 13px; }
  }

  /* Altura curta para a coluna: nome e valor do atributo na mesma linha. */
  @media (max-height: 719px), (min-height: 925px) and (max-height: 975px) {
    .desk :global(.size-hub .stat) { display: flex; align-items: center; justify-content: space-between; padding: 2px 7px; }
    .desk :global(.size-hub .stat .v small) { display: none; }
  }

  @media (max-height: 719px) { .desk .ind { padding: 4px 9px 6px; } }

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
