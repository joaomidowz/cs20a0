<script lang="ts">
  // Como foi o ano que fechou: quanto você subiu, onde o time parou em cada campeonato e o que ficou para o próximo.
  import './hub.css';
  import { moreBelow } from './moreBelow';
  import type { YearNote } from '$lib/game/playerCareer/yearReview';

  export let year: number;
  export let from: number;
  export let to: number;
  export let rating: number;
  export let titles = 0;
  /** Os campeonatos do ano, com a colocação. No computador eles já estão na linha de cima. */
  export let places: Array<{ name: string; label: string; key: string }> = [];
  export let notes: YearNote[] = [];
  /** Abre a notícia de uma nota na central. */
  export let onNews: ((key: string) => void) | null = null;
  /** Abre o Top 20 da HLTV do ano. */
  export let onTop: (() => void) | null = null;
  export let onRetire: (() => void) | null = null;
  /** Os melhores do ano, quando sobra lugar na tela. */
  export let best: Array<{ nick: string; team: string; note: string; you: boolean }> = [];
  export let desk = false;

  /** No celular a lista abre curta: as suas primeiras notas e as primeiras do mundo. O resto fica em "Ver mais". */
  const PHONE_YOURS = 4;
  const PHONE_WORLD = 2;
  let all = false;
  $: brief = [...notes.filter((note) => !note.world).slice(0, PHONE_YOURS), ...notes.filter((note) => note.world).slice(0, PHONE_WORLD)];
  $: shown = desk || all ? notes : brief;
  $: hidden = notes.length - shown.length;
</script>

<section class="year cx-panel" class:desk aria-label={`Como foi ${year}`}>
  <header class="cx-head"><h2 class="cx-title">Como foi {year}</h2>{#if onTop}<button type="button" class="cx-link" on:click={onTop}>Ver Top 20 da HLTV</button>{/if}</header>
  <div class="in" use:moreBelow>
    {#if !desk}
      <div class="swing">
        <p class="big" aria-label={`Overall de ${from} para ${to}`}><span>{from}</span><svg width="22" height="16" viewBox="0 0 56 40" fill="none" stroke="currentColor" stroke-width="5" aria-hidden="true"><path d="M2 20h46M34 6l14 14-14 14" /></svg><b class={to > from ? 'cx-good' : to < from ? 'cx-bad' : ''}>{to}</b></p>
        <p class="with"><b>Rating {rating.toFixed(2)}</b><span>{titles ? `${titles} ${titles > 1 ? 'títulos' : 'título'}` : 'Sem título'}</span></p>
      </div>
      {#if places.length}<ol class="places">{#each places as place}<li class={`place-${place.key}`} title={place.name}>{place.label}</li>{/each}</ol>{/if}
    {/if}
    {#if notes.length}
      <ul>
        {#each shown as note (note.key)}
          <li>
            {#if note.news && onNews}<button type="button" on:click={() => note.news && onNews?.(note.news)}><b class={note.tone ? `cx-${note.tone}` : ''}>{note.title}</b><span>{note.text}</span></button>
            {:else}<b class={note.tone ? `cx-${note.tone}` : ''}>{note.title}</b><span>{note.text}</span>{/if}
          </li>
        {/each}
      </ul>
      {#if hidden > 0}<button type="button" class="cx-link more" on:click={() => (all = true)}>Ver mais {hidden}</button>{/if}
    {:else}<p class="none">Um ano sem susto: nada pendente para o próximo.</p>{/if}
    {#if best.length}
      <h3>Os melhores do mundo em {year}</h3>
      <ol class="best">{#each best as player, index (player.nick)}<li class:you={player.you}><i>{index + 1}</i><b>{player.nick}</b><span>{player.team}</span><em>{player.note}</em></li>{/each}</ol>
    {/if}
  </div>
  {#if onRetire}<footer><span>Quer parar por aqui? A carreira fecha com o que você construiu.</span><button type="button" class="cx-link quit" on:click={onRetire}>Pendurar o mouse</button></footer>{/if}
</section>

<style>
  .year { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  /* Enche o que sobra da coluna e rola por dentro: um ano cheio de assunto não empurra a página. */
  .desk { grid-template-rows: auto minmax(0, 1fr) auto; align-content: stretch; min-height: 190px; contain: size; }
  .desk .in { min-height: 0; overflow-y: auto; }
  p { margin: 0; }
  .swing { display: flex; align-items: center; gap: 18px; padding: 10px 12px; }
  .big { display: flex; align-items: center; gap: 9px; color: var(--muted); font: 900 40px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .big b { font: inherit; }
  .with { display: grid; gap: 3px; font: 500 14px/1.3 var(--body); }
  .with b { font: 700 14px/1.3 var(--body); }
  .with span { color: var(--muted); }
  .places { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 4px; margin: 0; padding: 0 12px 10px; list-style: none; }
  .places li { display: grid; place-items: center; min-height: 32px; padding: 0 4px; border: 1px solid color-mix(in srgb, var(--place, var(--line)) 60%, var(--line)); color: var(--place, var(--muted)); font: 800 15px/1 var(--display); text-align: center; text-transform: uppercase; }
  .place-Campeão { --place: var(--gold); background: color-mix(in srgb, var(--gold) 14%, transparent); }
  .place-Vice { --place: var(--vice); }
  .place-Semis { --place: var(--semi); }
  .place-Quartas, .place-Suica { --place: var(--quarter); }
  ul { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; }
  ul li { display: grid; align-content: start; gap: 2px; padding: 9px 12px; border-top: 1px solid var(--line); }
  .desk ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .desk ul li:nth-child(-n + 2) { border-top: 0; }
  .desk ul li:nth-child(even) { border-left: 1px solid var(--line); }
  /* A nota que abre uma notícia ocupa a célula inteira: o dedo acerta em qualquer lugar dela. */
  li button { display: grid; align-content: start; gap: 2px; min-height: 44px; margin: -9px -12px; padding: 9px 12px; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
  li button b::after { content: '›'; margin-left: 6px; color: var(--accent); }
  li button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .more { margin: 0 12px; }
  @media (hover: hover) and (pointer: fine) { li button:hover b { color: var(--accent); } }
  ul b { font: 700 15px/1.35 var(--body); }
  ul span { color: var(--muted); font: 500 14px/1.4 var(--body); overflow-wrap: anywhere; }
  h3 { margin: 0; padding: 12px 12px 4px; border-top: 1px solid var(--line); color: var(--muted); font: 600 13px/1.3 var(--body); }
  .best { display: grid; grid-auto-flow: column; grid-template-rows: repeat(3, auto); grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0 0 6px; list-style: none; }
  .best li { display: grid; grid-template-columns: 22px auto minmax(0, 1fr) auto; align-items: baseline; gap: 10px; padding: 5px 12px; }
  .best i { color: var(--muted); font: 900 19px/1 var(--display); font-style: normal; }
  .best b { font: 700 15px/1.3 var(--body); }
  .best span { overflow: hidden; color: var(--muted); font: 500 13px/1.3 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .best em { color: var(--muted); font: 600 13px/1.3 var(--body); font-style: normal; font-variant-numeric: tabular-nums; }
  .best .you b, .best .you i { color: var(--accent); }
  .none { padding: 12px; color: var(--muted); font: 500 14px/1.45 var(--body); }
  footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 14px; padding: 2px 12px; border-top: 1px solid var(--line); color: var(--muted); font: 500 13px/1.4 var(--body); }
  .quit { color: var(--danger); }
</style>
