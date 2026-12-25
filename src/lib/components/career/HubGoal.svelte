<script lang="ts">
  // A meta do clube: a mesma régua que o motor usa para renovar, dispensar e cortar (engine.ts, clubGoal). Diz o número,
  // onde você está e o que acontece se não chegar; com o aviso do clube correndo, o prazo toma o lugar da meta.
  import './hub.css';
  import type { ClubGoal } from '$lib/game/playerCareer/engine';
  import { yearOfSeason } from '$lib/game/playerCareer/world';

  export let goal: ClubGoal;
  export let teamName: string;
  /** A organização em risco ou já acabada (engine.ts, crisisLine). */
  export let crisis: { short: string; text: string } | null = null;

  const num = (value: number) => value.toFixed(2);
  $: warning = goal.warning;
  $: target = warning ? warning.target : goal.target;
  $: current = warning ? warning.average : goal.average;
  $: tone = warning ? 'bad' : goal.status === 'cumprida' ? 'good' : goal.status === 'risco' ? 'bad' : '';
  /** A barra vai de 0,40 abaixo a 0,20 acima da meta: o risco vertical marca a meta. */
  const fillOf = (value: number, mark: number) => Math.max(3, Math.min(100, ((value - (mark - 0.4)) / 0.6) * 100));
  $: line = warning
    ? `Média ${num(warning.target)} ou mais ${warning.left > 1 ? `nos próximos ${warning.left} campeonatos` : 'no próximo campeonato'}, ou o ${teamName} te corta.`
    : goal.status === 'cumprida' ? (goal.titles ? 'O título já garante a sua vaga no fim do ano.' : 'Se fechar o ano assim, a vaga é sua.')
    : goal.project ? `Vaga segura até o fim de ${yearOfSeason(goal.project.until)}: você veio aprender com o ${goal.project.mentor}.`
    : goal.status === 'risco' ? `Fechar o ano abaixo de ${num(goal.floor)} sem título é dispensa.`
    : goal.status === 'abaixo' ? 'Ainda não segura a vaga. Um título também resolve.'
    : `Fechar o ano com ${num(goal.target)} ou ganhar um título segura a sua vaga.`;
</script>

<section class="goal cx-panel {tone}" aria-label="Meta do clube">
  <header><h2>{warning ? 'O clube deu um prazo' : 'Meta do clube'}</h2><span>rating <b>{num(target)}</b></span></header>
  {#if current !== null}
    <div class="track" aria-hidden="true"><span class="cx-bar {tone}"><i style={`width: ${fillOf(current, target)}%`}></i></span></div>
  {/if}
  <p>{#if current !== null}<b class={tone === 'good' ? 'cx-good' : tone === 'bad' ? 'cx-bad' : ''}>Você está em {num(current)}.</b>{' '}{/if}{line}</p>
  {#if crisis}<p class="cx-bad">{crisis.text}</p>{/if}
</section>

<style>
  .goal { display: grid; gap: 8px; padding: 12px; }
  .goal.bad { border-color: color-mix(in srgb, var(--accent-2) 60%, var(--line)); }
  header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
  h2 { margin: 0; font: 700 14px/1.3 var(--body); }
  header span { color: var(--muted); font: 600 13px/1.2 var(--body); white-space: nowrap; }
  header b { margin-left: 4px; color: var(--text); font: 900 24px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .track { position: relative; }
  .track::after { content: ''; position: absolute; inset: -3px auto -3px 66.67%; width: 2px; background: var(--text); }
  p { margin: 0; color: var(--muted); font: 500 13px/1.45 var(--body); }
  p b { color: var(--text); }
  p.cx-bad { color: var(--accent-2); }
</style>
