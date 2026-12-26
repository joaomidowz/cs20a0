<script lang="ts">
  // O calendário da temporada em linhas: o campeonato da vez aceso, o que já foi com a colocação e o rating. Abre com um
  // pedaço em volta do atual; "Ver a temporada toda" mostra o resto.
  import './hub.css';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import { eventLogoFor } from '$lib/game/visuals/eventLogo';
  import type { CalendarEntry } from '$lib/game/playerCareer/engine';
  import { MONTH_LABEL } from '$lib/game/playerCareer/calendar';
  import { calendarWindow, placePt } from './hubView';

  export let entries: CalendarEntry[];
  export let current: number;
  export let title: string;
  export let count: string;
  /** O campeonato da vez parou no meio (dá para continuar). */
  export let paused = false;
  export let tierOf: (entry: CalendarEntry) => string;
  export let nameOf: (name: string) => string;
  /** Colocação curta ("Semi") e a chave de cor dela. */
  export let placeOf: (entry: CalendarEntry) => { label: string; key: string } | null;
  export let modes: ReadonlyArray<{ value: string; label: string }>;
  export let mode: string;
  export let onMode: (value: string) => void;
  export let onOpen: (index: number) => void;
  /** Quantas linhas aparecem antes do "Ver a temporada toda". */
  export let size = 7;
  /** O que a escolha de ritmo faz, em uma frase. */
  export let paceNote = '';

  let all = false;
  $: slice = all ? { from: 0, to: entries.length } : calendarWindow(entries.length, current, size);
  $: shown = entries.slice(slice.from, slice.to);
</script>

<section class="cal cx-panel" data-tour="ano" aria-label="Calendário da temporada">
  <header class="cx-head"><h2 class="cx-title">{title}</h2><p class="cx-sub">{count}</p></header>
  <ol>
    {#each shown as entry, offset (entry.index)}
      {@const index = slice.from + offset}
      {@const place = placeOf(entry)}
      {@const now = index === current}
      <li>
        <button type="button" class="ev" class:now class:played={Boolean(entry.result)} aria-current={now ? 'step' : undefined} on:click={() => onOpen(index)} aria-label={`${entry.name}${place ? `, ${place.label}` : now ? ', o próximo' : ''}: ver detalhes`}>
          <span class="month">{entry.month ? MONTH_LABEL[entry.month - 1] : index + 1}</span>
          <span class="mark">{#if eventLogoFor(entry.name)}<EventLogo name={entry.name} size="sm" />{:else}<i aria-hidden="true">{entry.tier === 'Major' ? 'M' : entry.tier}</i>{/if}</span>
          <span class="name"><b>{nameOf(entry.name)}</b><small class:major={entry.tier === 'Major'}>{tierOf(entry)}{entry.location ? `, ${placePt(entry.location)}` : ''}</small></span>
          {#if place}<span class="place place-{place.key}">{place.label}{#if entry.result && !entry.result.benched && !entry.result.skipped}<small>{entry.result.rating.toFixed(2)}</small>{/if}</span>
          {:else if now}<span class="place next">{paused ? 'Em andamento' : 'Próximo'}</span>{/if}
        </button>
      </li>
    {/each}
  </ol>
  {#if entries.length > slice.to - slice.from || all}
    <button type="button" class="cx-link more" aria-expanded={all} on:click={() => (all = !all)}>{all ? 'Mostrar só em volta do próximo' : `Ver a temporada toda (${entries.length})`}</button>
  {/if}
  <div class="pace">
    <span id="pace-label">Como jogar a temporada{#if paceNote}<b>{paceNote}</b>{/if}</span>
    <div role="group" aria-labelledby="pace-label">
      {#each modes as option (option.value)}<button type="button" aria-pressed={mode === option.value} on:click={() => onMode(option.value)}>{option.label}</button>{/each}
    </div>
  </div>
</section>

<style>
  .cal { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  ol { margin: 0; padding: 0; list-style: none; }
  li + li { border-top: 1px solid var(--line); }
  .ev { display: grid; grid-template-columns: 34px 28px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 12px; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
  .month { color: var(--muted); font: 800 17px/1 var(--display); text-transform: uppercase; }
  /* Sem logo registrada, a letra do tier guarda o lugar. */
  .mark i { display: grid; place-items: center; width: var(--mark, 28px); height: var(--mark, 28px); box-shadow: inset 0 0 0 1px var(--line); color: var(--muted); font: 800 16px/1 var(--display); }
  .name { display: grid; gap: 2px; min-width: 0; }
  .name b { overflow: hidden; font: 700 14px/1.25 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .name small { overflow: hidden; color: var(--muted); font: 500 12px/1.3 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .name small.major { color: var(--gold); font-weight: 700; }
  .ev.played b { color: var(--muted); font-weight: 600; }
  .ev.now { background: color-mix(in srgb, var(--accent) 11%, var(--surface)); }
  .ev.now .month, .next { color: var(--accent); }
  .ev:focus-visible { outline-offset: -3px; }
  .place { display: grid; justify-items: end; gap: 2px; color: var(--place, var(--muted)); font: 700 13px/1.2 var(--body); white-space: nowrap; }
  .place.next { color: var(--accent); }
  .place small { color: var(--muted); font: 600 12px/1.2 var(--body); font-variant-numeric: tabular-nums; }
  .place-Campeão { --place: var(--gold); }
  .place-Vice { --place: var(--vice); }
  .place-Semis { --place: var(--semi); }
  .place-Quartas, .place-Suica { --place: var(--quarter); }
  .more { justify-self: start; margin: 0 12px; }

  .pace { display: grid; gap: 6px; padding: 10px 12px 12px; border-top: 1px solid var(--line); }
  .pace > span { color: var(--muted); font: 600 13px/1.3 var(--body); }
  .pace > span b { display: block; margin-top: 2px; color: var(--text); font: 600 14px/1.35 var(--body); }
  .pace > div { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border: 1px solid var(--line); }
  .pace button { min-height: 36px; padding: 0 4px; border: 0; background: var(--surface-2); color: var(--muted); font: 700 13px/1.15 var(--body); cursor: pointer; }
  .pace button + button { border-left: 1px solid var(--line); }
  .pace button[aria-pressed='true'] { background: color-mix(in srgb, var(--accent) 14%, var(--surface-2)); box-shadow: inset 0 0 0 1px var(--accent); color: var(--accent); }

  @media (hover: hover) and (pointer: fine) {
    .ev:hover { background: var(--surface-2); }
    .ev.now:hover { background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
    .pace button:hover { color: var(--text); }
  }
  :global(:root[data-theme='light']) .pace button[aria-pressed='true'] { color: var(--text); }
  /* Celular: logo maior e o nome inteiro, em até duas linhas. */
  @media (max-width: 680px) {
    .ev { --mark: 36px; grid-template-columns: 32px 36px minmax(0, 1fr) auto; min-height: 56px; }
    .mark :global(.event-logo) { --s: 36px; }
    .name b { display: -webkit-box; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  }
  @media (max-width: 680px), (pointer: coarse) { .pace button { min-height: 44px; } }
</style>
