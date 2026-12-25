<script lang="ts">
  // A corrida para o próximo Major (races.ts): quem entraria hoje, a linha de corte e quanto falta para você.
  import TeamBadge from './TeamBadge.svelte';
  import { titleThatCovers, type MajorRace } from '$lib/game/playerCareer/races';

  export let race: MajorRace;
  export let onTeam: (orgId: string) => void = () => {};

  const points = (value: number) => value.toLocaleString('pt-BR');
  const many = (value: number) => (value === 1 ? '1 ponto' : `${points(value)} pontos`);
  $: cut = race.rows.findIndex((row) => !row.in);
</script>

<p class="note">Se os convites do {race.event} {race.year} saíssem hoje: os {race.invites} primeiros do ranking entram direto, e mais {race.qualifierSlots} vagas saem da qualificatória.</p>
{#if race.mine}
  <p class="mine" class:out={!race.mine.in}>
    {#if race.mine.in}<b>Você está dentro, em {race.mine.rank}º.</b> A folga sobre o primeiro de fora é de {many(race.mine.points)}.
    {:else}<b>Você está em {race.mine.rank}º e hoje iria para a qualificatória.</b> {race.mine.points === 1 ? 'Falta' : 'Faltam'} {many(race.mine.points)} para o convite. {titleThatCovers(race.mine.points) ?? ''}{/if}
  </p>
{:else}
  <p class="mine out"><b>Você ainda não tem time no ranking.</b> O caminho para o Major começa com um contrato.</p>
{/if}
<ol>
  {#each race.rows as row, index (row.orgId)}
    {#if index === cut}<li class="cut">Linha de corte: daqui para baixo é qualificatória</li>{/if}
    <li class:you={row.mine} class:gap={row.gap && index !== cut}>
      <button type="button" on:click={() => onTeam(row.orgId)} aria-label={`${row.rank}º ${row.name}, ${many(row.points)}. Abrir o time`}>
        <span class="rk">{row.rank}</span><TeamBadge id={row.orgId} name={row.name} size="sm" highlight={row.mine} /><b>{row.name}{row.mine ? ' · você' : ''}</b><span class="pts">{points(row.points)}</span>
      </button>
    </li>
  {/each}
</ol>

<style>
  .note, .mine { margin: 0; color: var(--muted); font: 500 14px/1.5 var(--body); }
  .mine { padding: 12px; border: 1px solid var(--accent); color: var(--text); }
  .mine b { color: var(--accent); }
  .mine.out { border-color: var(--accent-2); }
  .mine.out b { color: var(--accent-2); }
  ol { display: grid; margin: 0; padding: 0; list-style: none; }
  .cut { padding: 8px 4px; border-bottom: 1px solid var(--accent-2); color: var(--accent-2); font: 700 13px/1.3 var(--body); }
  .gap { margin-top: 10px; border-top: 1px dashed var(--line); }
  button { display: grid; grid-template-columns: 28px 26px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 46px; padding: 6px 4px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); text-align: left; cursor: pointer; }
  button:hover { background: color-mix(in srgb, var(--accent) 6%, transparent); }
  .rk { color: var(--muted); font: 900 17px/1 var(--display); font-variant-numeric: tabular-nums; text-align: right; }
  b { overflow: hidden; font: 800 15px/1.2 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .mine b { font: inherit; font-weight: 700; text-transform: none; white-space: normal; }
  .you b { color: var(--accent); }
  .pts { font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
</style>
