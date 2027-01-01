<script lang="ts">
  // O seu time no ranking do mundo, com os vizinhos de cima e de baixo e o que falta para subir de tier na virada.
  // Relê enquanto o circuito ainda calcula os campeonatos do mês (circuitRunner).
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import HeatBadge from './HeatBadge.svelte';
  import { circuitProgress } from '$lib/game/playerCareer/circuitRunner';
  import { sceneOrgById } from '$lib/game/playerCareer/data';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { teamRanking, type RankedTeam } from '$lib/game/playerCareer/ranking';
  import { careerClock } from '$lib/game/playerCareer/worldView';
  import { rankNeighbours, type ClimbGoal } from './hubView';

  export let state: PlayerCareerState;
  export let teamName: string;
  export let tierLabel: string;
  export let climb: ClimbGoal | null = null;
  export let onTeam: (orgId: string) => void;
  export let desk = false;
  export let hot: ReadonlySet<string> | null = null;

  let table: RankedTeam[] = [];
  let rank: RankedTeam | null = null;
  function refresh(_tick: number, current: PlayerCareerState) {
    const ranked = teamRanking(current, careerClock(current));
    const mine = sceneOrgById.get(current.orgId)?.id ?? current.orgId;
    rank = ranked.find((team) => team.orgId === mine) ?? null;
    table = rankNeighbours(ranked, mine);
  }
  $: refresh($circuitProgress.tick, state);
</script>

<section class="cx-panel" class:desk aria-label="Seu time no ranking">
  <header class="cx-head"><h2 class="cx-title">{rank ? `${rank.rank}º do mundo` : 'Fora do ranking'}</h2><p class="cx-sub">{teamName}, {tierLabel}</p></header>
  <ol class="rank">
    {#each table as team (team.orgId)}
      <li class:mine={team.orgId === rank?.orgId}>
        <button type="button" on:click={() => onTeam(team.orgId)} aria-label={`${team.rank}º ${team.name}, ${team.points} pontos. Abrir o time`}>
          <span class="pos">{team.rank}</span>
          <TeamBadge id={team.orgId} name={team.name} size="sm" />
          <b>{team.name}</b>{#if hot?.has(team.orgId)}<HeatBadge kind="team" />{/if}
          {#if team.delta}<span class="delta {team.delta > 0 ? 'cx-good' : 'cx-bad'}">{team.delta > 0 ? '+' : '−'}{Math.abs(team.delta)}</span>{/if}
          <span class="pts">{team.points.toLocaleString('pt-BR')}{#if team.swing}<i class={team.swing > 0 ? 'cx-good' : 'cx-bad'}>{team.swing > 0 ? '+' : '−'}{Math.abs(team.swing)}</i>{:else} pts{/if}</span>
        </button>
      </li>
    {/each}
  </ol>
  {#if climb}
    <p class="climb"><b>Para subir de tier:</b> {climb.text}{#if climb.played}<span>Até aqui: {climb.titles} título{climb.titles === 1 ? '' : 's'} e {climb.finals} fina{climb.finals === 1 ? 'l' : 'is'} em {climb.played} campeonato{climb.played === 1 ? '' : 's'}.</span>{/if}</p>
  {/if}
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; }
  .rank { margin: 0; padding: 0; list-style: none; }
  .rank li + li { border-top: 1px solid var(--line); }
  .rank button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 40px; padding: 4px 12px; border: 0; background: none; color: var(--text); font: 500 14px/1.3 var(--body); text-align: left; cursor: pointer; }
  .rank button:focus-visible { outline-offset: -3px; }
  .rank :global(.team-badge) { width: 22px; height: 22px; }
  .rank b { flex: 0 1 auto; min-width: 0; overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
  .pos { min-width: 30px; color: var(--muted); font: 800 17px/1 var(--display); font-variant-numeric: tabular-nums; }
  .pts { margin-left: auto; }
  .pts, .delta { font: 600 13px/1 var(--body); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .pts { color: var(--muted); }
  .pts i { margin-left: 6px; font-style: normal; }
  .mine { background: color-mix(in srgb, var(--accent) 11%, var(--surface)); }
  .mine b { font-weight: 800; }
  .mine .pos { color: var(--accent); }
  .climb { margin: 0; padding: 10px 12px; border-top: 1px solid var(--line); color: var(--muted); font: 500 13px/1.45 var(--body); }
  .climb b { color: var(--text); }
  .climb span { display: block; margin-top: 3px; }

  .desk .rank button { min-height: 36px; padding-block: 3px; }
  .desk .climb { padding-block: 7px; line-height: 1.35; }
  @media (max-height: 1079px) { .desk .rank button { min-height: 32px; } }

  @media (hover: hover) and (pointer: fine) { .rank button:hover { background: var(--surface-2); } }
  @media (max-width: 760px), (pointer: coarse) { .rank button, .desk .rank button { min-height: 44px; } }
</style>
