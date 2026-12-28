<script lang="ts">
  // Quem é quem no time: a estrela, o core, o IGL e os emprestados, com o ícone que aparece na carta de cada um.
  import { holdsCore, MARKS, teamTags, type Mark } from '$lib/game/playerCareer/core';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import MarkIcon from './MarkIcon.svelte';

  export let career: PlayerCareerState;
  export let orgId: string;
  /** Os ícones por nick em minúsculas (core.ts squadMarks) e os nicks como se escrevem. */
  export let marks: Record<string, Mark[]>;
  export let nicks: string[];
  /** Só um jogador: sem a linha do core vazio. */
  export let solo = false;

  $: with_ = (mark: Mark) => nicks.filter((nick) => marks[nick.toLowerCase()]?.includes(mark));
  $: loans = teamTags(career, orgId).filter((entry) => entry.tag === 'Emprestado');
  $: rows = (Object.keys(MARKS) as Mark[]).map((mark) => ({ mark, who: with_(mark) })).filter((row) => row.who.length || (row.mark === 'core' && !solo));
  const about = (mark: Mark, who: string[]) => {
    if (mark === 'emprestado') return loans.filter((loan) => who.includes(loan.nick)).map((loan) => loan.text).join(' ') || MARKS[mark].text;
    if (mark === 'core' && !who.length) return 'Elenco novo: ninguém virou core ainda.';
    if (mark === 'core') return holdsCore(orgId) ? 'O time é montado em volta, e o clube segura.' : 'O time é montado em volta, mas o clube vende se a proposta for boa.';
    return MARKS[mark].text;
  };
</script>

{#if rows.length}
  <ul aria-label="Quem é quem no time">
    {#each rows as row (row.mark)}
      <li class:none={!row.who.length}><MarkIcon mark={row.mark} /><p><span>{MARKS[row.mark].label}</span><b>{row.who.join(', ') || 'Ninguém'}</b><small>{about(row.mark, row.who)}</small></p></li>
    {/each}
  </ul>
{/if}

<style>
  ul { --mark: 34px; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; padding: 9px 10px; border: 1px solid var(--line); background: var(--surface); }
  p { display: grid; gap: 2px; margin: 0; } span { color: var(--muted); font: 700 12px/1.2 var(--body); } b { font: 800 16px/1.2 var(--body); overflow-wrap: anywhere; } small { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .none b { color: var(--muted); }
</style>
