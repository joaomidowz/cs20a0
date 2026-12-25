<script lang="ts">
  // As duas metas do ano num painel só (Central em uma tela): a do clube e a sua. Sem a sua escolhida, as três opções
  // ficam aqui; no notebook elas abrem numa janela.
  import './hub.css';
  import type { ClubGoal, PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { yearOfSeason } from '$lib/game/playerCareer/world';
  import { GOAL_LEVEL_LABEL, goalOptions, goalProgress, goalReward, type PersonalGoal } from '$lib/game/playerCareer/personalGoals';

  export let state: PlayerCareerState;
  export let goal: ClubGoal | null;
  export let teamName: string;
  /** Pouca altura: uma linha por meta e as opções atrás de um botão. */
  export let tight = false;
  /** Celular: as duas lado a lado; tocar abre os detalhes. */
  export let phone = false;
  /** A organização em risco ou já acabada (engine.ts, crisisLine). */
  export let crisis: { short: string; text: string } | null = null;
  export let onPick: (goal: PersonalGoal) => void;
  export let onOpen: () => void;

  $: progress = goalProgress(state);
  $: options = progress ? [] : goalOptions(state);
  $: warning = goal?.warning ?? null;
  $: target = (warning?.target ?? goal?.target ?? 0).toFixed(2);
  $: average = warning ? warning.average : goal?.average ?? null;
  $: tone = warning || goal?.status === 'risco' ? 'cx-bad' : goal?.status === 'cumprida' ? 'cx-good' : '';
  $: line = !goal ? '' : warning ? `Chegue lá ${warning.left > 1 ? `nos próximos ${warning.left} campeonatos` : 'no próximo campeonato'}, ou o ${teamName} te corta.`
    : goal.status === 'cumprida' ? (goal.titles ? 'O título já garante a sua vaga.' : 'Fechando o ano assim, a vaga é sua.')
    : goal.project ? `Vaga segura até o fim de ${yearOfSeason(goal.project.until)}, com o ${goal.project.mentor}.`
    : goal.status === 'risco' ? `Abaixo de ${goal.floor.toFixed(2)} sem título é dispensa.`
    : 'Um título também garante a vaga.';
  const prize = (option: PersonalGoal) => { const reward = goalReward(state, option.level); return `Moral +${reward.morale}, +${reward.fame.toLocaleString('pt-BR')} fãs`; };
</script>

{#if phone && (goal || progress || options.length)}
  <section class="pair cx-panel" class:solo={!goal || !(progress || options.length)} aria-label="Suas metas" data-tour="metas">
    {#if goal}
      <button type="button" on:click={onOpen}><span>Meta do clube: rating {target}</span><b class={crisis ? 'cx-bad' : tone}>{crisis ? crisis.short : warning ? `Prazo: ${warning.left} ${warning.left > 1 ? 'campeonatos' : 'campeonato'}` : average !== null ? `Você tem ${average.toFixed(2)}` : 'Ainda sem jogo'}</b></button>
    {/if}
    {#if progress}
      <button type="button" on:click={onOpen}><span>Sua: {progress.goal.text.charAt(0).toLowerCase()}{progress.goal.text.slice(1)}</span><b class:cx-good={progress.tone === 'good'}>{progress.line}</b></button>
    {:else if options.length}
      <button type="button" class="pick" on:click={onOpen}><span>Sua meta do ano</span><b class="cx-good">Escolher</b></button>
    {/if}
  </section>
{:else if goal || progress || options.length}
  <section class="goals cx-panel" class:tight aria-label="Suas metas" data-tour="metas">
    {#if !tight}<header class="cx-head"><h2 class="cx-title">{options.length ? 'Escolha a sua meta' : 'Suas metas'}</h2><button type="button" class="cx-link" on:click={onOpen}>Detalhes</button></header>{/if}
    {#if goal}
      <div class="row">
        <p class="what"><b>Clube: rating {target}</b>{#if average !== null}<span class="now {tone}">{average.toFixed(2)}</span>{/if}</p>
        {#if crisis}<p class="cx-bad">{tight ? crisis.short : crisis.text}</p>{:else if !tight && !options.length || warning}<p class={warning || goal.status === 'risco' ? 'cx-bad' : ''}>{line}</p>{/if}
      </div>
    {/if}
    {#if progress}
      <div class="row">
        <p class="what"><b title={progress.goal.text}>Sua: {progress.goal.text.charAt(0).toLowerCase()}{progress.goal.text.slice(1)}</b></p>
        {#if !tight}<p class:cx-good={progress.tone === 'good'}>{progress.line}</p>{:else}<span class="cx-bar {progress.tone === 'good' ? 'good' : ''}" title={progress.line}><i style={`width: ${progress.fill}%`}></i></span>{/if}
      </div>
    {:else if options.length && tight}
      <button type="button" class="cx-btn choose" on:click={onOpen}>Escolha a sua meta</button>
    {:else if options.length}
      <div class="options" role="group" aria-label="Escolha a sua meta do ano">
        {#each options as option (option.level)}
          <button type="button" title={prize(option)} on:click={() => onPick(option)}><small class={option.level}>{GOAL_LEVEL_LABEL[option.level]}</small><b>{option.text}</b></button>
        {/each}
      </div>
    {/if}
  </section>
{/if}

<style>
  .goals { display: grid; align-content: start; }
  .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pair.solo { grid-template-columns: minmax(0, 1fr); }
  .pair button { display: grid; align-content: center; gap: 4px; min-width: 0; min-height: 52px; padding: 8px 12px; border: 0; background: none; color: var(--text); text-align: left; cursor: pointer; }
  .pair button + button { border-left: 1px solid var(--line); }
  .pair span { overflow: hidden; color: var(--muted); font: 600 13px/1.25 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .pair b { display: -webkit-box; overflow: hidden; font: 700 14px/1.25 var(--body); -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .pair .pick { background: color-mix(in srgb, var(--accent) 8%, var(--surface)); }
  .row { display: grid; gap: 2px; padding: 7px 12px; }
  .row + .row, .row + .options { border-top: 1px solid var(--line); }
  p { margin: 0; color: var(--muted); font: 500 13px/1.35 var(--body); }
  p.cx-good { color: var(--accent); font-weight: 600; }
  p.cx-bad { color: var(--accent-2); }
  .what { display: flex; justify-content: space-between; gap: 10px; color: var(--text); font-size: 14px; }
  .what b { font-weight: 700; }
  .now { font: 800 18px/1 var(--display); font-variant-numeric: tabular-nums; }
  .cx-head { min-height: 38px; }
  .cx-head .cx-link { min-height: 26px; }
  .options { display: grid; gap: 4px; padding: 6px 8px 8px; }
  .options button { display: grid; grid-template-columns: 54px minmax(0, 1fr); align-items: center; gap: 8px; min-height: 31px; padding: 2px 8px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  .options small { color: var(--muted); font: 600 12px/1.2 var(--body); }
  .options small.puxada { color: var(--gold); }
  .options small.ousada { color: var(--accent-2); }
  .options b { font: 700 13px/1.25 var(--body); }
  .tight .row { gap: 3px; padding: 4px 9px 3px; }
  .tight .what { font-size: 12.5px; }
  .tight .what b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tight .now { font-size: 16px; }
  .tight .row + .row { border-top: 0; padding-top: 0; padding-bottom: 7px; }
  .choose { margin: 0 8px 7px; min-height: 28px; border-color: var(--accent); }
  @media (hover: hover) and (pointer: fine) { .options button:hover { border-color: var(--accent); } }
  @media (pointer: coarse) { .options button { min-height: 44px; } }
</style>
