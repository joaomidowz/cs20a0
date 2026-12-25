<script lang="ts">
  // Os números do ano: os seus (worldNumbers.ts myNumbersOf) e os líderes do mundo por estatística.
  import TeamBadge from './TeamBadge.svelte';
  import { sceneOrgById } from '$lib/game/playerCareer/data';
  import { LEADERS, LEADER_KEYS, leadersOf, type DuelRow, type MyNumbers, type PlayerTotals } from '$lib/game/playerCareer/worldNumbers';

  export let mine: MyNumbers | null = null;
  export let totals: PlayerTotals[] = [];
  export let nick: string;

  $: boards = LEADER_KEYS.map((key) => ({ key, meta: LEADERS[key], rows: leadersOf(totals, key, 5) }));
  $: groups = mine ? [{ title: 'Duelo de abertura', rows: mine.opening }, { title: 'Clutch', rows: mine.clutches }] : [];
  const shareOf = (row: DuelRow) => (row.share === null ? 'sem duelo' : `${row.share}%`);
</script>

<section aria-labelledby="numbers-mine">
  <h4 id="numbers-mine">Seus números no ano</h4>
  {#if mine}
    <dl class="basics">{#each [...mine.basics, ...mine.awp] as [label, value] (label)}<div><dt>{label}</dt><dd>{value}</dd></div>{/each}</dl>
    <div class="duels">
      {#each groups as group (group.title)}
        <table>
          <caption>{group.title}</caption>
          <thead><tr><th scope="col">Situação</th><th scope="col">Ganhos</th><th scope="col">Perdidos</th><th scope="col">Aproveitamento</th></tr></thead>
          <tbody>{#each group.rows as row (row.label)}<tr><th scope="row">{row.label}</th><td>{row.won}</td><td>{row.lost}</td><td>{shareOf(row)}</td></tr>{/each}</tbody>
        </table>
      {/each}
    </div>
  {:else}
    <p>Os seus números aparecem depois do primeiro campeonato do ano.</p>
  {/if}
</section>

<section aria-labelledby="numbers-world">
  <h4 id="numbers-world">Líderes do mundo</h4>
  {#if totals.length}
    <div class="boards">
      {#each boards as board (board.key)}
        <div class="board">
          <h5>{board.meta.label}</h5>
          <ol>
            {#each board.rows as row (row.nick)}
              <li class:you={row.nick.toLowerCase() === nick.toLowerCase()}><TeamBadge orgId={row.orgId} name={sceneOrgById.get(row.orgId)?.name ?? ''} size="sm" /><b>{row.nick}</b><span>{board.meta.format(row.value)}</span></li>
            {/each}
          </ol>
        </div>
      {/each}
    </div>
  {:else}
    <p>Os líderes aparecem quando o primeiro campeonato do mundo no ano terminar.</p>
  {/if}
</section>

<style>
  section { display: grid; gap: 10px; min-width: 0; }
  section + section { margin-top: 10px; }
  h4 { margin: 0; font: 900 20px/1.1 var(--display); text-transform: uppercase; }
  h5, caption { margin: 0; padding: 0 0 6px; color: var(--muted); font: 700 13px/1.3 var(--body); text-align: left; }
  p { margin: 0; color: var(--muted); font: 500 14px/1.5 var(--body); }
  .basics { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 1px; margin: 0; padding: 1px; }
  .basics div { padding: 10px 12px; box-shadow: 0 0 0 1px var(--line); }
  .basics dt { color: var(--muted); font: 600 12px/1.3 var(--body); }
  .basics dd { margin: 4px 0 0; font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .duels, .boards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); align-items: start; gap: 18px 24px; }
  table { width: 100%; border-collapse: collapse; font: 600 14px/1.3 var(--body); font-variant-numeric: tabular-nums; }
  th, td { padding: 7px 4px; border-top: 1px solid var(--line); text-align: right; }
  th:first-child { text-align: left; }
  thead th { border-top: 0; color: var(--muted); font-size: 12px; }
  ol { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 8px; min-height: 36px; border-top: 1px solid var(--line); font: 600 14px/1.3 var(--body); }
  li b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  li span { font-variant-numeric: tabular-nums; }
  li.you b, li.you span { color: var(--accent); }
</style>
