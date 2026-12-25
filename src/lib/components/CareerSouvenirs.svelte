<script lang="ts">
  // A lembrança dos Majors na sala de troféus: um autógrafo por Major jogado e as medalhas dos palpites (pickem.ts).
  import TeamBadge from './TeamBadge.svelte';
  import { MEDAL_LABEL, type MajorSticker, type PickMedal } from '$lib/game/playerCareer/pickem';

  export let stickers: MajorSticker[] = [];
  export let medals: Record<PickMedal, number>;
  export let nick: string;

  $: won = (Object.keys(MEDAL_LABEL) as PickMedal[]).filter((medal) => medals[medal] > 0);
</script>

{#if stickers.length}
  <section aria-labelledby="stickers-title">
    <h3 id="stickers-title">Autógrafos de Major<small>{stickers.length}</small></h3>
    <ul>
      {#each stickers as sticker (sticker.key)}
        <li class:gold={sticker.champion}>
          <TeamBadge orgId={sticker.orgId} name={sticker.team} size="sm" />
          <strong>{nick}</strong>
          <span>{sticker.event} {sticker.year}</span>
          <small>{sticker.champion ? 'Campeão' : sticker.placement} · {sticker.team}</small>
        </li>
      {/each}
    </ul>
  </section>
{/if}
{#if won.length}
  <p class="medals">Palpites do Major: {#each won as medal, index (medal)}{index ? ', ' : ''}<b class={medal}>{medals[medal]} de {MEDAL_LABEL[medal].toLowerCase()}</b>{/each}</p>
{/if}

<style>
  section { display: grid; gap: 10px; }
  h3 { display: flex; align-items: baseline; gap: 8px; margin: 0; font: 900 18px/1.1 var(--display); text-transform: uppercase; }
  h3 small { color: var(--muted); font: inherit; }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
  li { display: grid; justify-items: center; gap: 6px; min-width: 0; padding: 16px 10px 12px; border: 1px solid var(--line); background: var(--surface-2); text-align: center; }
  li.gold { border-color: var(--gold, #d9a441); }
  strong { max-width: 100%; overflow: hidden; font: italic 900 26px/1.05 var(--display); text-overflow: ellipsis; transform: rotate(-4deg); }
  .gold strong { color: var(--gold, #d9a441); }
  span { font: 700 13px/1.25 var(--body); }
  li small { color: var(--muted); font: 500 12px/1.3 var(--body); }
  .medals { margin: 0; color: var(--muted); font: 600 14px/1.5 var(--body); }
  .medals b { color: var(--text); }
  .medals .ouro { color: var(--gold, #d9a441); }
  .medals .prata { color: #c3ccd1; }
  .medals .bronze { color: #c98a5a; }
</style>
