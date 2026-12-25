<script lang="ts">
  // Os prêmios da Carreira (monthAwards.ts): o mês por função com os indicados e o time do mês, a noite de prêmios do ano
  // fechado, com o Top 20 revelado do 20º ao 1º, e quantos prêmios já são seus.
  import { onDestroy } from 'svelte';
  import './career/hub.css';
  import CareerHltvTop from './CareerHltvTop.svelte';
  import NewsFace from './career/NewsFace.svelte';
  import { sceneOrgById } from '$lib/game/playerCareer/data';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { AWARD_LABEL, monthAwardsOf, myAwardCount, yearAwardsOf, type AwardWindow, type Nominee } from '$lib/game/playerCareer/monthAwards';
  import { careerClock } from '$lib/game/playerCareer/worldView';

  export let state: PlayerCareerState;
  /** Muda quando o mundo termina de calcular mais um campeonato. */
  export let tick = 0;

  const STEP_MS = 650;
  let chosen: string | null = null;
  let from = 21;
  let timer: ReturnType<typeof setInterval> | null = null;

  /** O ano do relógio e o anterior: na virada, os meses do ano que acabou continuam na tela. */
  function read(_tick: number, current: PlayerCareerState): { windows: AwardWindow[]; year: AwardWindow | null } {
    const clock = careerClock(current);
    const now = monthAwardsOf(current, clock.season);
    const last = clock.season - 1;
    return { windows: (now.length || last < 1 ? now : monthAwardsOf(current, last)).slice().reverse(), year: yearAwardsOf(current, clock.season) ?? (last < 1 ? null : yearAwardsOf(current, last)) };
  }
  $: ({ windows, year } = read(tick, state));
  $: months = windows.map((window) => ({ key: `${window.season}:${window.from}`, label: window.label, window }));
  $: night = year ? [{ key: 'ano', label: `Ano ${year.label}`, window: year }] : [];
  // Abre no mais novo: na virada é a noite de prêmios; com o ano andando, o último mês fechado.
  $: options = year && windows[0]?.season > year.season ? [...months, ...night] : [...night, ...months];
  $: open = options.find((option) => option.key === chosen) ?? options[0] ?? null;
  $: counted = myAwardCount(state);
  $: log = open?.key === 'ano' ? state.history.find((entry) => entry.seasonNumber === open?.window.season) ?? null : null;

  const teamOf = (orgId: string) => sceneOrgById.get(orgId)?.name ?? '';
  const face = (nominee: Nominee) => ({ nick: nominee.nick, orgId: nominee.orgId, orgName: teamOf(nominee.orgId), you: nominee.you });
  const nameOf = (nominee: Nominee) => (nominee.you ? `${nominee.nick} (você)` : nominee.nick);

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }
  function reveal() {
    stop();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { from = 1; return; }
    from = 20;
    timer = setInterval(() => { from -= 1; if (from <= 1) stop(); }, STEP_MS);
  }
  function skip() {
    stop();
    from = 1;
  }
  onDestroy(stop);
</script>

{#if counted.length}
  <p class="counted">Seus prêmios do mês na carreira: {counted.map((award) => `${AWARD_LABEL[award.key]} ${award.times}x`).join(', ')}.</p>
{/if}

{#if open}
  <div class="periods" role="group" aria-label="Escolher o período">
    {#each options as option (option.key)}<button type="button" class:on={option.key === open.key} aria-pressed={option.key === open.key} on:click={() => (chosen = option.key)}>{option.label}</button>{/each}
  </div>

  <section aria-labelledby="awards-title">
    <h4 id="awards-title">{open.key === 'ano' ? `Noite de prêmios ${open.window.label}` : `Prêmios de ${open.window.label}`}</h4>
    <ul class="awards">
      {#each open.window.awards as award (award.key)}
        {@const [winner, ...others] = award.nominees}
        <li class:you={winner.you}>
          <NewsFace item={face(winner)} />
          <span class="copy">
            <small>{AWARD_LABEL[award.key]}</small>
            <b>{nameOf(winner)}</b>
            <span>{winner.why}</span>
            {#if others.length}<span class="others">Indicados: {others.map(nameOf).join(', ')}</span>{/if}
          </span>
        </li>
      {/each}
    </ul>
  </section>

  <section aria-labelledby="awards-team">
    <h4 id="awards-team">{open.key === 'ano' ? 'Time do ano' : 'Time do mês'}</h4>
    <ul class="five">
      {#each open.window.team as member (member.nick)}
        <li class:you={member.you}><NewsFace item={face(member)} big /><b>{member.nick}</b><small>{AWARD_LABEL[member.role]}, {teamOf(member.orgId)}</small></li>
      {/each}
    </ul>
  </section>

  {#if log?.hltvTop?.length}
    <section aria-label={`Top 20 de ${log.year}`}>
      {#if from > 20}
        <p class="best">O melhor jogador do ano é o 1º do Top 20.</p>
        <button type="button" class="cx-cta" on:click={reveal}>Revelar o Top 20</button>
      {:else}
        {#if from > 1}<button type="button" class="cx-btn" on:click={skip}>Pular para o 1º</button>{/if}
        <CareerHltvTop year={log.year} top={log.hltvTop} rookie={from === 1 ? log.rookie ?? null : null} myRank={log.hltvRank ?? null} myRating={log.seasonRating} compact={true} {from} />
      {/if}
    </section>
  {/if}
{:else}
  <p class="empty">Os prêmios saem quando todos os campeonatos do mês terminam. Os próximos aparecem aqui.</p>
{/if}

<style>
  .counted { margin: 0; color: var(--accent); font: 700 14px/1.4 var(--body); }
  .best { margin: 6px 0 0; font: 500 14px/1.4 var(--body); }
  .periods { display: flex; flex-wrap: wrap; gap: 4px; }
  .periods button { min-height: 44px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 700 14px/1 var(--body); cursor: pointer; }
  .periods button::first-letter { text-transform: uppercase; }
  .periods button.on { border-color: var(--accent); color: var(--text); }
  section { display: grid; gap: 10px; min-width: 0; }
  section > button { justify-self: start; }
  h4 { margin: 6px 0 0; font: 900 20px/1.1 var(--display); text-transform: uppercase; }
  ul { margin: 0; padding: 0; list-style: none; }
  .awards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap: 0 24px; }
  .awards li { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 12px; padding: 10px 4px; border-top: 1px solid var(--line); }
  .copy { display: grid; gap: 2px; min-width: 0; font: 500 14px/1.4 var(--body); }
  .copy small, .five small { color: var(--muted); font: 700 12px/1.3 var(--body); }
  .copy b, .five b { font: 900 20px/1.1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .copy .others { color: var(--muted); font-size: 13px; }
  .you b { color: var(--accent); }
  .five { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 14px 10px; }
  .five li { display: grid; align-content: start; gap: 5px; min-width: 0; }
  .empty { margin: 0; padding: 12px; border: 1px dashed var(--line); color: var(--muted); font: 500 14px/1.5 var(--body); }
</style>
