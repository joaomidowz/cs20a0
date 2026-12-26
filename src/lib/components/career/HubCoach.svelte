<script lang="ts">
  // O coach à vista na Central: nome, a dica da semana na voz dele e o botão de conversar. No computador é a quinta
  // carta do time; no celular e nos painéis estreitos, uma linha. Os atributos dele continuam na ficha completa.
  import './hub.css';
  import type { CoachView } from './HubTabs.svelte';

  export let coach: CoachView;
  /** A dica de agora; null quando as dicas estão desligadas. */
  export let tip: string | null = null;
  /** O que ele acabou de dizer na conversa: toma o lugar da dica. */
  export let said: string | null = null;
  export let tips = true;
  export let onTalk: () => void;
  export let onTips: () => void = () => {};
  /** 'card' no quinteto do computador, 'row' no celular, 'line' no pé do treino. */
  export let kind: 'card' | 'row' | 'line' = 'row';

  $: left = coach.talksLeft === 0 ? 'Vocês já conversaram 3 vezes nesta temporada.'
    : coach.talksLeft === 1 ? 'Falta 1 conversa nesta temporada.' : `Faltam ${coach.talksLeft} conversas nesta temporada.`;
  $: trust = coach.trust === null ? '' : `Confia em você: ${coach.trust}. `;
  $: tone = coach.trust === null ? '' : coach.trust >= 70 ? 'good' : coach.trust < 35 ? 'bad' : '';
</script>

<section class="coach {kind}" data-tour="coach" aria-label={`Coach ${coach.name}`}>
  {#if kind === 'card'}
    <header><span>Coach</span><button type="button" class="off" aria-pressed={tips} on:click={onTips}>{tips ? 'Desligar dicas' : 'Ligar dicas'}</button></header>
    <p class="who"><b>{coach.name}</b><span>{coach.meta ? `${coach.meta}, ` : ''}overall {coach.overall}</span></p>
    <p class="say" aria-live="polite">{#if said}{said}{:else if tip}“{tip}”{:else}{left}{/if}</p>
    {#if coach.trust !== null}
      <div class="trust"><span>Confia em você</span><b class={tone ? `cx-${tone}` : ''}>{coach.trust}</b><span class="cx-bar {tone}" aria-hidden="true"><i style={`width: ${coach.trust}%`}></i></span></div>
    {/if}
    <button type="button" class="cx-btn talk" disabled={!coach.talksLeft} on:click={onTalk} title="3 conversas por temporada">Conversar ({coach.talksLeft} de 3)</button>
  {:else}
    <p class="say" aria-live="polite"><b>Coach {coach.name}</b><span>{#if said && kind === 'line'}{said}{:else if tip}{tip}{:else}{trust}{left}{/if}</span></p>
    <button type="button" class="cx-btn talk" disabled={!coach.talksLeft} on:click={onTalk} title="3 conversas por temporada" aria-label={`Falar com o coach, ${left.toLowerCase()}`}>Falar ({coach.talksLeft})</button>
  {/if}
</section>

<style>
  .coach { min-width: 0; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface)); }
  p { margin: 0; }
  .talk { border-color: var(--accent); }
  .talk:disabled { border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); }

  .row, .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 12px; }
  .row { padding: 9px 10px 9px 12px; }
  .row .say { display: grid; gap: 3px; font: 500 14px/1.35 var(--body); }
  .row .say b { color: var(--accent); font: 800 18px/1 var(--display); text-transform: uppercase; }
  .row .talk { padding: 0 14px; font-size: 14px; }

  .line { padding: 5px 8px 5px 12px; border-width: 1px 0 0; }
  .line .say { overflow: hidden; font: 500 13px/1.35 var(--body); }
  .line .say span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .line .say b { float: left; margin-right: 8px; color: var(--accent); }
  .line .talk { min-height: 30px; padding: 0 12px; }

  .card .talk { padding: 0 4px; white-space: nowrap; }
  .card { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-width: 2px; }
  .card header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .card header > span { color: var(--accent); font: 800 18px/1 var(--display); text-transform: uppercase; }
  .off { min-height: 24px; padding: 0 8px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--muted); font: 600 12px/1.2 var(--body); cursor: pointer; }
  .who { display: grid; gap: 4px; }
  .who b { overflow: hidden; font: 900 30px/1.02 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .who span { color: var(--muted); font: 500 12.5px/1.25 var(--body); }
  .card .say { flex: 1 1 0; display: grid; align-content: center; min-height: 0; overflow-y: auto; font: 600 15px/1.4 var(--body); }
  .trust { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px; align-items: baseline; color: var(--muted); font: 600 12.5px/1.2 var(--body); }
  .trust b { color: var(--text); font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
  .trust b.cx-good { color: var(--accent); }
  .trust b.cx-bad { color: var(--accent-2); }
  .trust .cx-bar { grid-column: 1 / -1; }

  @media (hover: hover) and (pointer: fine) { .off:hover { color: var(--text); } }
  @media (pointer: coarse) { .off { min-height: 44px; } }
  @media (min-width: 761px) and (max-height: 1079px) {
    .card { gap: 6px; padding: 9px 11px; }
    .who b { font-size: 24px; }
    .card .say { font-size: 13.5px; line-height: 1.35; }
    .card .talk { min-height: 32px; }
  }
</style>
