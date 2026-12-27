<script lang="ts">
  import { slotName } from '$lib/game/dynasty/teamLabel';
  import TeamBadge from './TeamBadge.svelte';
  import HeatBadge from './career/HeatBadge.svelte';
  import type { BracketColumn } from '$lib/game/majorOverview';

  export let columns: BracketColumn[] = [];
  export let userTeamId = '';
  export let userTeamName: string | undefined = undefined;
  export let championId: string | null = null;
  export let labels: { quarterfinal: string; semifinal: string; thirdPlace?: string; final: string; tbd: string; live: string; pending: string };
  export let onTeam: (teamId: string) => void = () => {};
  /** When provided, live matches become buttons that open that series. */
  export let onSeries: ((seriesId: string) => void) | null = null;

  /** Horário de quem ainda vai jogar, e se jogo encerrado também abre (Carreira). */
  export let times: ReadonlyMap<string, string> | null = null;
  export let openDone = false;
  /** Times embalados (Carreira). */
  export let hot: ReadonlySet<string> | null = null;

  const watchable = (match: BracketColumn['matches'][number]) => Boolean(onSeries) && match.id !== null && (match.status === 'live' || (openDone && match.status === 'completed'));
  const openSeries = (match: BracketColumn['matches'][number]) => { if (match.id) onSeries?.(match.id); };
  const onSeriesKey = (event: KeyboardEvent, match: BracketColumn['matches'][number]) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    openSeries(match);
  };
</script>

<!-- Chave de oito. No celular é uma escada: um jogo por linha, quartas à esquerda, semi no meio e final à direita, cada um
     entre os dois jogos que o alimentam; assim o nome do time cabe inteiro ao lado da logo. Com espaço, três colunas. -->
<div class="frame">
  <div class="bracket" role="region" aria-label={labels.final}>
    {#each columns as column (column.phase)}
      <section class="bracket-column {column.phase}" aria-label={labels[column.phase]}>
        <header aria-hidden="true">{labels[column.phase]}</header>
        {#each column.matches as match, index (match.id ?? `${column.phase}-${index}`)}
          {@const mine = Boolean(userTeamId) && (match.a.id === userTeamId || match.b.id === userTeamId)}
          {@const through = match.status === 'completed' && ((match.a.id === userTeamId && match.a.winner) || (match.b.id === userTeamId && match.b.winner))}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <article class="bracket-match at-{index}" class:low={index % 2 === 1} class:live={match.status === 'live'} class:tbd={match.status === 'tbd'} class:quiet={match.status === 'completed' || match.status === 'tbd'} class:mine class:through class:watchable={watchable(match)} role={watchable(match) ? 'button' : undefined} tabindex={watchable(match) ? 0 : undefined} aria-label={watchable(match) ? `${match.a.name ? slotName(match.a.id, match.a.name, userTeamId, userTeamName) : labels.tbd} x ${match.b.name ? slotName(match.b.id, match.b.name, userTeamId, userTeamName) : labels.tbd}` : undefined} on:click={() => watchable(match) && openSeries(match)} on:keydown={(event) => watchable(match) && onSeriesKey(event, match)}>
            <p class="bracket-top"><span class="phase">{labels[column.phase]}</span>{#if match.status === 'live'}<b>{labels.live}</b>{:else if match.status === 'pending'}<span>{(match.id && times?.get(match.id)) || labels.pending}</span>{/if}</p>
            {#each [match.a, match.b] as slot}
              {#if slot.id}
                <button type="button" class="bracket-slot" class:winner={slot.winner} class:loser={match.status === 'completed' && !slot.winner} class:user={slot.id === userTeamId} class:champion={column.phase === 'final' && slot.id === championId} disabled={slot.id === userTeamId} on:click|stopPropagation={() => slot.id && onTeam(slot.id)}>
                  <TeamBadge id={slot.id} name={slot.name ?? ''} />{#if hot?.has(slot.id)}<span class="named"><em>{slotName(slot.id, slot.name ?? '', userTeamId, userTeamName)}</em><HeatBadge kind="team" /></span>{:else}<span>{slot.name ? slotName(slot.id, slot.name, userTeamId, userTeamName) : slot.name}</span>{/if}{#if slot.score !== null}<b>{slot.score}</b>{/if}
                </button>
              {:else}
                <div class="bracket-slot empty"><i></i><span>{labels.tbd}</span></div>
              {/if}
            {/each}
          </article>
        {/each}
      </section>
    {/each}
  </div>
</div>

<style>
  .frame{container-type:inline-size;min-width:0}
  /* Todo jogo tem a mesma altura: é dela que saem as linhas de ligação. */
  .bracket{--h:88px;--gap:8px;--step:calc(var(--h) + var(--gap));display:grid;grid-template-columns:repeat(100,minmax(0,1fr));grid-auto-rows:var(--h);gap:var(--gap) 0;min-width:0}
  .bracket-column{--fall:calc(var(--h) / 2 + var(--gap));display:contents}.bracket-column.semifinal{--fall:calc(var(--h) / 2 + var(--gap) + var(--step))}
  .bracket-column>header{display:none}
  .bracket-match{--rail:var(--line);position:relative;display:grid;grid-template-rows:20px 1fr 1fr;box-sizing:border-box;min-width:0;padding:3px 10px 4px;border:1px solid var(--line);background:var(--surface-2)}
  .quarterfinal .bracket-match{grid-column:1/75}.semifinal .bracket-match{grid-column:13/88}.final .bracket-match{grid-column:26/101}
  .thirdPlace .bracket-match{grid-column:26/101;grid-row:8;border-color:color-mix(in srgb,var(--gold) 40%,var(--line))}.quarterfinal .at-0{grid-row:1}.semifinal .at-0{grid-row:2}.quarterfinal .at-1{grid-row:3}.final .at-0{grid-row:4}.quarterfinal .at-2{grid-row:5}.semifinal .at-1{grid-row:6}.quarterfinal .at-3{grid-row:7}

  /* Ligação: sai do meio do jogo e desce (ou sobe) até o jogo que ele alimenta. */
  .bracket-column:not(.final):not(.thirdPlace) .bracket-match::after{content:'';position:absolute;top:50%;left:calc(100% + 1px);box-sizing:border-box;width:6cqw;height:var(--fall);border:solid var(--rail);border-width:2px 2px 0 0;pointer-events:none}
  .bracket-column:not(.final):not(.thirdPlace) .bracket-match.low::after{top:auto;bottom:50%;border-width:0 2px 2px 0}
  .bracket-match.through{--rail:var(--accent)}

  .bracket-match.mine{border-color:color-mix(in srgb,var(--accent) 55%,var(--line));background:color-mix(in srgb,var(--accent) 6%,var(--surface-2))}
  .bracket-match.live{border-color:var(--accent);box-shadow:inset 3px 0 var(--accent)}
  .bracket-match.tbd{background:none}
  .bracket-match.watchable{cursor:pointer}.bracket-match.watchable:hover,.bracket-match.watchable:focus-visible{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,var(--surface-2))}.bracket-match.watchable:focus-visible{outline:2px solid var(--accent);outline-offset:1px}

  .bracket-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0;color:var(--muted);font:600 12px/1 var(--body);white-space:nowrap}
  .bracket-top b{color:var(--live,#ff7676);font-weight:800}
  .bracket-slot{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:9px;min-width:0;min-height:0;padding:0;border:0;color:var(--text);background:transparent;font:inherit;text-align:left;cursor:pointer}
  .bracket-slot :global(.team-badge){width:24px;height:24px}
  .bracket-slot:disabled{cursor:default;opacity:1}.bracket-slot:not(:disabled):hover span{text-decoration:underline;text-underline-offset:3px}
  .bracket-slot:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
  .bracket-slot>span:not(.team-badge){overflow:hidden;font:700 14px/1.2 var(--body);text-overflow:ellipsis;white-space:nowrap}
  .bracket-slot b{min-width:12px;font:900 21px/1 var(--display);text-align:right}
  .bracket-slot.loser{color:var(--muted)}.bracket-slot.loser :global(.team-badge){opacity:.55}
  .bracket-slot.user{color:var(--accent)}
  .bracket-slot.champion{color:var(--gold)}
  .bracket-slot.empty{cursor:default}.bracket-slot.empty i{box-sizing:border-box;width:24px;height:24px;border:1px dashed color-mix(in srgb,var(--muted) 45%,var(--line))}
  .bracket-slot.empty>span{color:var(--muted);font-weight:500}
  :global(:root[data-theme='light']) .bracket-top b{color:var(--danger)}

  /* Três colunas: o jogo fica centrado entre os dois que o alimentam. */
  @container (min-width:640px){
    .bracket{--h:84px;--col-gap:36px;--gap:12px;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:auto;grid-auto-rows:calc((var(--h) - var(--gap)) / 2);gap:var(--gap) var(--col-gap)}
    .bracket-column>header{display:block;grid-row:1;padding-bottom:7px;border-bottom:2px solid var(--line);color:var(--muted);font:800 20px/1 var(--display);text-transform:uppercase}
    .quarterfinal>header{grid-column:1}.semifinal>header{grid-column:2}.final>header{grid-column:3;border-color:var(--gold);color:var(--gold)}
    .quarterfinal .bracket-match{grid-column:1}.semifinal .bracket-match{grid-column:2}.final .bracket-match{grid-column:3}
    .quarterfinal .at-0{grid-row:2/span 2}.quarterfinal .at-1{grid-row:4/span 2}.quarterfinal .at-2{grid-row:6/span 2}.quarterfinal .at-3{grid-row:8/span 2}
    .thirdPlace .bracket-match{grid-column:3;grid-row:8/span 2}.thirdPlace.bracket-column .bracket-match,.thirdPlace .bracket-match.quiet{grid-template-rows:18px 1fr 1fr;padding-block:3px 4px}.thirdPlace .bracket-top,.thirdPlace .quiet .bracket-top{display:flex;justify-content:space-between}.thirdPlace .bracket-top .phase{display:inline}.thirdPlace>header{display:none!important}
    .semifinal .at-0{grid-row:3/span 2}.semifinal .at-1{grid-row:7/span 2}.final .at-0{grid-row:5/span 2}
    .bracket-top{justify-content:flex-end}.bracket-top .phase,.quiet .bracket-top{display:none}.bracket-match.quiet{grid-template-rows:1fr 1fr;padding-block:7px}
    .bracket-column:not(.final):not(.thirdPlace) .bracket-match::after{width:calc(var(--col-gap) / 2)}
    .bracket-column{--fall:calc(var(--step) / 2 + 1px)}.bracket-column.semifinal{--fall:calc(var(--step) + 1px)}
    .semifinal .bracket-match::before,.final .bracket-match::before{content:'';position:absolute;top:50%;right:calc(100% + 1px);width:calc(var(--col-gap) / 2);height:2px;background:var(--rail-in,var(--line));pointer-events:none}
    .bracket-match.mine{--rail-in:var(--accent)}
  }
  .named{display:flex;align-items:center;gap:4px}.named em{min-width:0;overflow:hidden;font-style:normal;text-overflow:ellipsis}
</style>
