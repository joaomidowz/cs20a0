<script lang="ts">
  // Como foi o ano que fechou: quanto você subiu, onde o time parou em cada campeonato e o que ficou para o próximo.
  import './hub.css';
  import EventLogo from '$lib/components/EventLogo.svelte';
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { eventLogoFor } from '$lib/game/visuals/eventLogo';
  import FactIcon from './FactIcon.svelte';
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
  /** No celular a tela tem duas partes: o resumo ('top') vem antes das propostas e as notas ('notes'), depois. */
  export let part: 'all' | 'top' | 'notes' = 'all';
  export let nick = '';
  export let photo: string | null = null;
  export let team: { id: string; name: string } | null = null;
  /** Posição no ranking da HLTV do ano. */
  export let rank: number | null = null;

  /** No celular a lista abre curta: as suas primeiras notas e as primeiras do mundo. O resto fica em "Ver mais". */
  const PHONE_YOURS = 4;
  const PHONE_WORLD = 2;
  let all = false;
  $: brief = [...notes.filter((note) => !note.world).slice(0, PHONE_YOURS), ...notes.filter((note) => note.world).slice(0, PHONE_WORLD)];
  $: shown = desk || all ? notes : brief;
  $: hidden = notes.length - shown.length;
  const COUNTED: Array<[string, string, string]> = [['Campeão', 'título', 'títulos'], ['Vice', 'vice', 'vices'], ['Semis', 'semi', 'semis']];
  $: tally = COUNTED.map(([key, one, many]) => ({ key, many, one, count: places.filter((place) => place.key === key).length })).filter((item) => item.count);
</script>

{#if !desk && part !== 'notes'}
  <section class="recap cx-panel" class:won={titles > 0} aria-label={`Seu ${year}`}>
    <div class="cover">
      <div class="face" class:drawn={!photo} aria-hidden="true">{#if photo}<img src={photo} alt="" />{:else}<PlayerIcon {nick} />{/if}</div>
      <div class="told">
        <h2>Seu {year}</h2>
        {#if team}<p class="club"><TeamBadge id={team.id} orgId={team.id} name={team.name} size="sm" />{team.name}</p>{/if}
        <p class="big" aria-label={`Overall de ${from} para ${to}`}><span>{from}</span><svg width="24" height="17" viewBox="0 0 56 40" fill="none" stroke="currentColor" stroke-width="6" aria-hidden="true"><path d="M2 20h46M34 6l14 14-14 14" /></svg><b class={to > from ? 'cx-good' : to < from ? 'cx-bad' : ''}>{to}</b></p>
      </div>
    </div>
    <dl class="sums">
      <div><dt>Rating</dt><dd>{rating.toFixed(2)}</dd></div>
      <div class:gold={titles > 0}><dt>{titles === 1 ? 'Título' : 'Títulos'}</dt><dd>{titles}</dd></div>
      <div class:gold={rank !== null && rank <= 20}><dt>HLTV</dt><dd>{rank ? `${rank}º` : 'Fora'}</dd></div>
    </dl>
    {#if places.length}
      <h3 class="list-head">Seus campeonatos{#if tally.length}<span>{tally.map((item) => `${item.count} ${item.count > 1 ? item.many : item.one}`).join(', ')}</span>{/if}</h3>
      <ol class="places">{#each places as place}<li class={`place-${place.key}`} title={place.name}>{#if eventLogoFor(place.name)}<EventLogo name={place.name} size="sm" />{:else}<i class="cup"><FactIcon name="titulos" /></i>{/if}<span>{place.name}</span><b>{place.label}</b></li>{/each}</ol>
    {/if}
  </section>
{/if}

{#if desk || part !== 'top'}
<section class="year cx-panel" class:desk aria-label={`Como foi ${year}`}>
  <header class="cx-head"><h2 class="cx-title">{desk ? `Como foi ${year}` : `O que marcou ${year}`}</h2>{#if onTop}<button type="button" class="cx-link" on:click={onTop}>Ver Top 20 da HLTV</button>{/if}</header>
  <div class="in" use:moreBelow>
    {#if notes.length}
      <ul>
        {#each shown as note (note.key)}
          <li>
            {#if note.news && onNews}<button type="button" on:click={() => note.news && onNews?.(note.news)}><i class="ico {note.tone}"><FactIcon name={note.key.split(':')[0]} /></i><b class={note.tone ? `cx-${note.tone}` : ''}>{note.title}</b><span>{note.text}</span></button>
            {:else}<i class="ico {note.tone}"><FactIcon name={note.key.split(':')[0]} /></i><b class={note.tone ? `cx-${note.tone}` : ''}>{note.title}</b><span>{note.text}</span>{/if}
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
{/if}

<style>
  .year { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  /* Enche o que sobra da coluna e rola por dentro: um ano cheio de assunto não empurra a página. */
  .desk { grid-template-rows: auto minmax(0, 1fr) auto; align-content: stretch; min-height: 190px; contain: size; }
  .desk .in { min-height: 0; overflow-y: auto; }
  p { margin: 0; }
  .recap { overflow: hidden; }
  .cover { position: relative; display: grid; grid-template-columns: 132px minmax(0, 1fr); background: linear-gradient(115deg, color-mix(in srgb, var(--accent) 24%, var(--surface)), var(--surface) 62%); }
  .won .cover { background: linear-gradient(115deg, color-mix(in srgb, var(--gold) 36%, var(--surface)), var(--surface) 62%); }
  .face { position: relative; min-height: 146px; overflow: hidden; color: var(--muted); }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .face.drawn { display: grid; align-items: end; padding: 12px 6px 0; }
  .told { display: grid; align-content: center; gap: 9px; min-width: 0; padding: 12px; }
  h2 { margin: 0; }
  .told h2 { font: 900 40px/.85 var(--display); text-transform: uppercase; }
  .club { display: flex; align-items: center; gap: 8px; font: 700 14px/1.2 var(--body); }
  .big { display: flex; align-items: center; gap: 9px; color: var(--muted); font: 900 44px/.85 var(--display); font-variant-numeric: tabular-nums; }
  .big b { font: inherit; }
  .sums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border-block: 1px solid var(--line); }
  .sums div { display: grid; gap: 4px; padding: 10px 6px; text-align: center; }
  .sums div + div { border-left: 1px solid var(--line); }
  .sums dt { color: var(--muted); font: 500 13px/1.1 var(--body); }
  .sums dd { order: -1; margin: 0; font: 900 28px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .sums .gold dd { color: var(--gold); }
  .list-head { display: flex; justify-content: space-between; gap: 10px; padding: 10px 12px 6px; border: 0; color: var(--text); font: 700 14px/1.3 var(--body); }
  .list-head span { color: var(--muted); font-weight: 500; }
  .places { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr)); gap: 0 12px; margin: 0; padding: 0 12px 8px; list-style: none; }
  .places li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 38px; border-top: 1px solid var(--line); font: 600 14px/1.2 var(--body); }
  .places li > span:not(:global(.event-logo)) { grid-column: 2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cup { display: grid; place-items: center; width: 28px; height: 28px; background: var(--surface-2); color: var(--muted); }
  .cup :global(svg) { width: 17px; height: 17px; }
  .places b { grid-column: 3; color: var(--place, var(--muted)); font: 800 17px/1 var(--display); text-transform: uppercase; }
  .ico { display: grid; grid-row: 1 / 3; place-items: center; width: 36px; height: 36px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); }
  .ico.good { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); color: var(--accent); }
  .ico.bad { border-color: color-mix(in srgb, var(--accent-2) 55%, var(--line)); color: var(--accent-2); }
  .place-Campeão { --place: var(--gold); }
  .place-Vice { --place: var(--vice); }
  .place-Semis { --place: var(--semi); }
  .place-Quartas, .place-Suica { --place: var(--quarter); }
  ul { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; }
  ul li { display: grid; grid-template-columns: 36px minmax(0, 1fr); align-content: start; gap: 2px 12px; padding: 9px 12px; border-top: 1px solid var(--line); }
  .desk ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .desk ul li:nth-child(-n + 2) { border-top: 0; }
  .desk ul li:nth-child(even) { border-left: 1px solid var(--line); }
  /* A nota que abre uma notícia ocupa a célula inteira: o dedo acerta em qualquer lugar dela. */
  li button { display: grid; grid-column: 1 / -1; grid-template-columns: 36px minmax(0, 1fr); align-content: start; gap: 2px 12px; min-height: 44px; margin: -9px -12px; padding: 9px 12px; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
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
