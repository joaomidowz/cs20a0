<script lang="ts">
  // As notícias de dentro do campeonato (eventNews.ts), na tela do dia e na visão geral.
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import './hub.css';
  import { HEADLINES, type Headline } from '$lib/game/playerCareer/eventNews';
  import type { Language } from '$lib/game/types';

  export let items: Headline[] = [];
  export let us: { id: string; name: string };
  export let teamId: string;
  export let language: Language = 'pt-BR';
  let all = false;

  const COPY = {
    'pt-BR': { title: 'Notícias do campeonato', day: 'Dia', more: (n: number) => `Ver mais ${n}`, less: 'Ver menos', zebra: 'Zebra', fora: 'Eliminado', passou: 'Classificado', terceiro: '3º lugar' },
    en: { title: 'Event news', day: 'Day', more: (n: number) => `Show ${n} more`, less: 'Show less', zebra: 'Upset', fora: 'Out', passou: 'Through', terceiro: '3rd place' },
    es: { title: 'Noticias del torneo', day: 'Día', more: (n: number) => `Ver ${n} más`, less: 'Ver menos', zebra: 'Sorpresa', fora: 'Eliminado', passou: 'Clasificado', terceiro: '3.er puesto' }
  } as const;
  $: copy = COPY[language === 'en' || language === 'es' ? language : 'pt-BR'];
  $: shown = all ? items : items.slice(0, HEADLINES);
  const crest = (id: string) => (id === teamId ? us.id : id);
</script>

{#if items.length}
  <section class="cx-panel">
    <header class="cx-head"><h2 class="cx-title">{copy.title}</h2></header>
    <ol>
      {#each shown as item (item.id)}
        <li class={item.kind} class:mine={item.mine}>
          <TeamBadge id={crest(item.team.id)} orgId={crest(item.team.id)} name={item.team.name} size="md" />
          <p><b>{item.title}</b><span>{item.text}</span></p>
          <small><i>{copy[item.kind]}</i>{copy.day} {item.day}</small>
        </li>
      {/each}
    </ol>
    {#if items.length > HEADLINES}<button type="button" class="cx-btn" on:click={() => (all = !all)}>{all ? copy.less : copy.more(items.length - HEADLINES)}</button>{/if}
  </section>
{/if}

<style>
  section { flex: none; }
  ol { display: grid; margin: 0; padding: 0; list-style: none; }
  li { --tone: var(--muted); display: grid; grid-template-columns: 34px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 9px 12px; border-top: 1px solid var(--line); }
  li:first-child { border-top: 0; }
  .zebra { --tone: var(--accent-2); } .passou { --tone: var(--accent); } .terceiro { --tone: var(--gold, #d9a441); }
  .mine { background: color-mix(in srgb, var(--accent) 7%, transparent); }
  li :global(.team-badge) { width: 34px; height: 34px; }
  p { display: grid; gap: 3px; min-width: 0; margin: 0; }
  b { font: 700 15px/1.25 var(--body); }
  p span { color: var(--muted); font: 500 13px/1.35 var(--body); }
  small { display: grid; justify-items: end; gap: 4px; color: var(--muted); font: 500 12px/1.2 var(--body); white-space: nowrap; }
  i { color: var(--tone); font: 700 13px/1.2 var(--body); }
  .cx-btn { margin: 0 12px 12px; }
</style>
