<script lang="ts">
  // A temporada em uma linha (Central em uma tela): um campeonato por casa, com mês, colocação e rating. A casa acesa abre
  // no painel de baixo: o próximo, com o botão de jogar, ou o que você clicou, com o que já se sabe dele.
  import './hub.css';
  import type { ComponentProps } from 'svelte';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import type { CalendarEntry } from '$lib/game/playerCareer/engine';
  import { MONTH_LABEL } from '$lib/game/playerCareer/calendar';
  import HubNext from './HubNext.svelte';
  import { shortEvent } from './hubView';

  /** O topo da fase (o mesmo do HubNext): próximo campeonato, temporada fechando ou entre temporadas. */
  export let top: ComponentProps<HubNext>;
  export let entries: CalendarEntry[] = [];
  export let current: number;
  /** O campeonato da vez parou no meio (dá para continuar). */
  export let paused = false;
  export let nameOf: (name: string) => string;
  /** Colocação curta ("Semi") e a chave de cor dela. */
  export let placeOf: (entry: CalendarEntry) => { label: string; key: string } | null;
  /** Tier, formato e local de um campeonato que não é o da vez. */
  export let factsOf: (entry: CalendarEntry) => string[];
  export let onRival: ((orgId: string) => void) | null = null;
  /** Sem ela, o ano já fechou: dá para ver o resultado de cada um, mas a chave não abre mais. */
  export let onOpen: ((index: number) => void) | null = null;
  export let modes: ReadonlyArray<{ value: string; label: string }>;
  export let mode: string;
  export let onMode: (value: string) => void;

  let picked: number | null = null;
  // O calendário andou: a linha volta para o campeonato da vez.
  let seen = -1;
  $: if (current !== seen) { seen = current; picked = null; }
  $: shown = picked !== null && picked !== current ? entries[picked] ?? null : null;
  $: place = shown ? placeOf(shown) : null;
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
</script>

<section class="season cx-panel" data-tour="ano" aria-label="Temporada">
  {#if entries.length}
    <ol style={`--n: ${entries.length}`}>
      {#each entries as entry, index (entry.index)}
        {@const done = placeOf(entry)}
        {@const now = index === current}
        {@const open = shown ? picked === index : now}
        <li>
          <button type="button" class:open class:now class:played={Boolean(entry.result)} aria-pressed={open} aria-current={now ? 'step' : undefined} title={nameOf(entry.name)} aria-label={`${nameOf(entry.name)}${done ? `, ${done.label}` : now ? ', o próximo' : ''}`} on:click={() => (picked = now ? null : index)}>
            <span class="month">{entry.month ? MONTH_LABEL[entry.month - 1] : index + 1}</span>
            {#if done}<b class="place-{done.key}">{done.label}</b>{:else if now}<b class="next">{paused ? 'Agora' : 'Próximo'}</b>{:else if entry.tier === 'Major'}<b class="major">Major</b>{/if}
            <span class="name">{shortEvent(nameOf(entry.name))}</span>
            {#if entry.result && !entry.result.benched && !entry.result.skipped}<small>{entry.result.rating.toFixed(2)}</small>{/if}
          </button>
        </li>
      {/each}
    </ol>
  {/if}

  {#if shown}
    <div class="other">
      <div class="copy">
        <h2><EventLogo name={shown.name} />{nameOf(shown.name)}</h2>
        <p class="facts">{factsOf(shown).join(' · ')}</p>
        {#if shown.result}
          <p><b class="badge place-{place?.key}">{place?.label}</b>{shown.result.benched ? (place?.label === 'Descanso' ? 'Você descansou: o staff pediu.' : 'Você ficou no banco.') : shown.result.skipped ? 'Você não jogou.' : `${plural(shown.result.seriesWins, 'vitória', 'vitórias')}, ${plural(shown.result.seriesLosses, 'derrota', 'derrotas')}. Seu rating: ${shown.result.rating.toFixed(2)}.`}{#if shown.result.mvp}{' '}{shown.result.mvp.you ? 'Você foi o MVP.' : `MVP ${shown.result.mvp.nick} (${shown.result.mvp.team}).`}{/if}</p>
        {/if}
      </div>
      {#if onOpen}<button type="button" class="cx-btn" on:click={() => shown && onOpen?.(shown.index)}>{shown.result ? 'Ver chave e jogos' : 'Ver detalhes'}</button>{/if}
      <button type="button" class="cx-btn" on:click={() => (picked = null)}>{entries[current] && !entries[current].result ? 'Voltar ao próximo' : 'Voltar'}</button>
    </div>
  {:else}
    <HubNext {...top} {onRival} dock={false} desk={entries.length > 0}>
      <svelte:fragment slot="extra"><slot name="extra" /></svelte:fragment>
      <svelte:fragment slot="side">
        <slot name="report" />
        {#if entries[current] && !entries[current].result}
          <div class="pace">
            <span id="desk-pace">Como jogar a temporada</span>
            <div role="group" aria-labelledby="desk-pace">{#each modes as option (option.value)}<button type="button" aria-pressed={mode === option.value} on:click={() => onMode(option.value)}>{option.label}</button>{/each}</div>
          </div>
        {/if}
      </svelte:fragment>
    </HubNext>
  {/if}
</section>

<style>
  .season { --lit: color-mix(in srgb, var(--accent) 8%, var(--surface)); border-color: color-mix(in srgb, var(--muted) 40%, var(--line)); background: var(--lit); }
  ol { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); margin: 0; padding: 0; background: var(--surface); list-style: none; }
  li + li { border-left: 1px solid var(--line); }
  li button { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: center; gap: 5px 8px; width: 100%; height: 62px; padding: 0 12px; border: 0; border-top: 3px solid transparent; border-bottom: 1px solid var(--line); background: none; color: var(--text); text-align: left; cursor: pointer; transition: background-color 160ms ease; }
  li button:focus-visible { outline-offset: -3px; }
  /* A casa aberta perde a linha de baixo e emenda no painel. */
  li button.open { border-top-color: var(--accent); border-bottom-color: transparent; background: var(--lit); }
  .month { font: 900 21px/1 var(--display); text-transform: uppercase; }
  .played .month { color: var(--muted); }
  .now .month, .next { color: var(--accent); }
  li b { align-self: end; color: var(--place, var(--muted)); font: 800 16px/1.1 var(--display); text-transform: uppercase; white-space: nowrap; }
  li b.next { color: var(--accent); }
  li b.major { color: var(--gold); }
  .name { grid-column: 1; overflow: hidden; font: 600 13px/1.3 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .name:last-child { grid-column: 1 / -1; }
  .played .name { color: color-mix(in srgb, var(--text) 72%, var(--muted)); }
  li small { color: var(--muted); font: 600 13px/1.3 var(--body); font-variant-numeric: tabular-nums; text-align: right; }
  .place-Campeão { --place: var(--gold); }
  .place-Vice { --place: var(--vice); }
  .place-Semis { --place: var(--semi); }
  .place-Quartas, .place-Suica { --place: var(--quarter); }

  .other { display: flex; align-items: center; gap: 10px; min-height: 124px; padding: 8px 18px; }
  .copy { display: grid; flex: 1; gap: 7px; min-width: 0; }
  h2 { display: flex; align-items: center; gap: 12px; margin: 0; font: 900 clamp(32px, 2.6vw, 52px)/.95 var(--display); text-transform: uppercase; }
  .copy p { margin: 0; font: 500 14px/1.4 var(--body); }
  .copy .facts { color: var(--muted); }
  .badge { margin-right: 10px; color: var(--place, var(--text)); font: 900 20px/.8 var(--display); text-transform: uppercase; }

  .pace { display: grid; justify-items: end; gap: 6px; }
  .pace > span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .pace > div { display: flex; border: 1px solid var(--line); }
  .pace button { min-height: 36px; padding: 0 12px; border: 0; background: var(--surface-2); color: var(--muted); font: 700 13px/1.15 var(--body); white-space: nowrap; cursor: pointer; }
  .pace button + button { border-left: 1px solid var(--line); }
  .pace button[aria-pressed='true'] { background: color-mix(in srgb, var(--accent) 14%, var(--surface-2)); box-shadow: inset 0 0 0 1px var(--accent); color: var(--accent); }
  :global(:root[data-theme='light']) .pace button[aria-pressed='true'] { color: var(--text); }

  @media (max-height: 899px), (max-width: 1499px) {
    li button { gap: 2px 6px; height: 48px; padding: 0 9px; }
    .month { font-size: 17px; }
    li b { font-size: 14px; }
    .name, li small { font-size: 12px; }
    .other { min-height: 90px; padding: 5px 14px; }
    .copy { gap: 4px; }
    h2 { font-size: 32px; }
    .copy p { font-size: 13px; }
    .pace > span { display: none; }
    .pace button { min-height: 34px; padding: 0 10px; font-size: 12px; }
  }
  @media (hover: hover) and (pointer: fine) {
    li button:hover:not(.open) { background: var(--surface-2); }
    .pace button:hover { color: var(--text); }
  }
  @media (pointer: coarse) { .pace button { min-height: 44px; } }
  @media (prefers-reduced-motion: reduce) { li button { transition: none; } }
</style>
