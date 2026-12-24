<script lang="ts">
  // A sua meta da temporada: três opções para escolher e, depois, o quanto já veio (personalGoals.ts).
  import './hub.css';
  import { GOAL_LEVEL_LABEL, GOAL_MISS_MORALE, goalOptions, goalProgress, goalReward, type PersonalGoal } from '$lib/game/playerCareer/personalGoals';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';

  export let state: PlayerCareerState;
  export let onPick: (goal: PersonalGoal) => void;

  $: progress = goalProgress(state);
  $: options = progress ? [] : goalOptions(state);
  const prize = (goal: PersonalGoal) => {
    const reward = goalReward(state, goal.level);
    return `Moral +${reward.morale}, +${reward.fame.toLocaleString('pt-BR')} fãs`;
  };
</script>

{#if progress}
  <section class="aim cx-panel" class:done={progress.goal.status === 'cumprida'} aria-label="Sua meta">
    <header><h2>Sua meta</h2><span>{GOAL_LEVEL_LABEL[progress.goal.level]}</span></header>
    <b class="what">{progress.goal.text}</b>
    <span class="cx-bar {progress.tone === 'good' ? 'good' : ''}" aria-hidden="true"><i style={`width: ${progress.fill}%`}></i></span>
    <p class:cx-good={progress.tone === 'good'}>{progress.line}</p>
  </section>
{:else if options.length}
  <section class="aim cx-panel" aria-label="Escolha a sua meta" data-tour="metas">
    <header><h2>Escolha a sua meta</h2><span>vale até o fim do ano</span></header>
    <div class="options">
      {#each options as goal (goal.level)}
        <button type="button" class="option {goal.level}" on:click={() => onPick(goal)}>
          <small>{GOAL_LEVEL_LABEL[goal.level]}</small><b>{goal.text}</b><span>{prize(goal)}</span>
        </button>
      {/each}
    </div>
    <p>Se não bater, moral −{GOAL_MISS_MORALE}. Dá para escolher até a metade da temporada.</p>
  </section>
{/if}

<style>
  .aim { display: grid; gap: 8px; padding: 12px; }
  .aim.done { border-color: color-mix(in srgb, var(--accent) 60%, var(--line)); }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  h2 { margin: 0; font: 700 14px/1.3 var(--body); }
  header span { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .what { font: 800 18px/1.25 var(--body); }
  p { margin: 0; color: var(--muted); font: 500 13px/1.45 var(--body); }
  p.cx-good { color: var(--accent); }
  .options { display: grid; gap: 6px; }
  .option { display: grid; grid-template-columns: 62px minmax(0, 1fr); gap: 1px 10px; min-height: 52px; padding: 8px 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms cubic-bezier(.23, 1, .32, 1); }
  .option small { grid-row: 1 / span 2; align-self: center; color: var(--muted); font: 700 13px/1.2 var(--body); }
  .option.puxada small { color: var(--gold); }
  .option.ousada small { color: var(--accent-2); }
  .option b { font: 700 15px/1.3 var(--body); }
  .option span { color: var(--muted); font: 500 13px/1.35 var(--body); }
  .option:active { transform: scale(.98); }
  @media (hover: hover) and (pointer: fine) { .option:hover { border-color: var(--accent); } }
  @media (prefers-reduced-motion: reduce) { .option { transition: none; } .option:active { transform: none; } }
</style>
