<script lang="ts">
  // Os seus rivais: em que pé está cada rivalidade, o placar entre os times e onde ele joga agora (rivals.ts).
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { RivalView } from '$lib/game/playerCareer/rivals';

  export let rivals: RivalView[];
  export let onTeam: (orgId: string) => void;
  /** Central em uma tela: uma linha por rival, e o lugar dele existe mesmo sem nenhum. */
  export let desk = false;

  $: ahead = rivals.filter((rival) => rival.next).length;
</script>

{#if rivals.length || desk}
  <section class="cx-panel" class:desk aria-label="Seus rivais">
    <header class="cx-head"><h2 class="cx-title">Seus rivais</h2>{#if desk && ahead}<p class="cx-sub">{ahead === rivals.length ? (ahead === 1 ? 'Está na próxima chave' : `Os ${ahead} estão na próxima chave`) : `${ahead} na próxima chave`}</p>{/if}</header>
    {#if !rivals.length}<p class="none"><b>Ninguém ainda.</b> Quem te tirar de uma semi ou final pode virar o primeiro.</p>{/if}
    <ul>
      {#each rivals as rival (rival.nick)}
        <li class:next={rival.next} title={desk ? rival.note : undefined}>
          <TeamBadge orgId={rival.org?.id ?? null} name={rival.org?.name ?? ''} size="sm" />
          <p>
            <b>{rival.nick}</b><small class:hot={rival.stage !== 'Provocação'}>{rival.stage}</small>
            {#if rival.org}<button type="button" class="cx-link" on:click={() => rival.org && onTeam(rival.org.id)}>{rival.org.name}</button>{/if}
            {#if !desk || !rival.org}<span class:cx-bad={rival.next}>{rival.note}</span>{/if}
          </p>
          <span class="score" title="Séries entre os times: suas vitórias e as do rival" aria-label={`${rival.score[0]} vitórias suas, ${rival.score[1]} do rival`}>{rival.score[0]}<i>x</i>{rival.score[1]}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .none { display: block; padding: 12px; color: var(--muted); font: 500 14px/1.45 var(--body); }
  .none b { color: var(--text); font: 700 14px/1.45 var(--body); }
  .desk li { padding: 7px 12px; }
  .desk li.next { box-shadow: inset 3px 0 0 var(--accent-2); }
  .desk li p { gap: 0 6px; }
  .desk li b { flex: 1 0 100%; }
  /* Notebook: a aba já diz que são os rivais. */
  @media (max-height: 899px) { .desk .cx-title { display: none; } .desk .cx-head { min-height: 32px; } .desk .cx-head:not(:has(.cx-sub)) { display: none; } }
  .desk .cx-link { min-height: 20px; color: var(--muted); font-weight: 600; text-decoration-color: color-mix(in srgb, var(--muted) 50%, transparent); }
  /* No celular a linha inteira do time vira alvo do dedo, sem engordar a lista. */
  @media (max-width: 760px) {
    .desk li { position: relative; min-height: 48px; }
    .desk .cx-link::after { content: ''; position: absolute; inset: 0; }
  }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 12px; }
  li + li { border-top: 1px solid var(--line); }
  li.next { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-2) 55%, transparent); }
  li :global(.team-badge) { width: 26px; height: 26px; }
  p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; min-width: 0; margin: 0; }
  b { font: 800 16px/1.25 var(--body); overflow-wrap: anywhere; }
  small { color: var(--muted); font: 600 13px/1.3 var(--body); }
  small.hot { color: var(--accent-2); }
  p span { flex: 1 0 100%; color: var(--muted); font: 500 13px/1.4 var(--body); }
  p span.cx-bad { color: var(--accent-2); }
  .score { font: 900 28px/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .score i { margin: 0 4px; color: var(--muted); font: 600 16px/1 var(--display); }
</style>
