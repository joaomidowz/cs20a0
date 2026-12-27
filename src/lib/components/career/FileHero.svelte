<script lang="ts">
  // O topo da ficha completa: a sua foto grande, o overall, o time e os números da carreira num olhar.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import './hub.css';
  import type { Language } from '$lib/game/types';
  import MyPhoto from './MyPhoto.svelte';

  export let nick: string;
  export let photo: string | null = null;
  export let overall: number;
  export let team: { id: string; name: string };
  export let role = '';
  export let age: number;
  export let country = '';
  export let flag: string | null = null;
  export let stats: Array<{ label: string; value: string; tone?: 'gold' | '' }> = [];
  /** Os troféus grandes, do mais novo ao mais velho. */
  export let cups: Array<{ art: string; height: number; name: string; year: number }> = [];
  export let onRoom: () => void = () => {};
  export let language: Language = 'pt-BR';

  const SHOWN = 5;
</script>

<section class="id-card" aria-label={`${nick}, ${overall} de overall`}>
  <div class="face" class:drawn={!photo} aria-hidden="true">{#if photo}<img src={photo} alt="" />{:else}<PlayerIcon {nick} />{/if}</div>
  <div class="who">
    <p class="ovr"><b>{overall}</b><span>overall</span></p>
    <h2 id="file-title">{nick}</h2>
    <p class="team"><TeamBadge id={team.id} orgId={team.id} name={team.name} size="sm" /><span>{team.name}</span></p>
    <p class="meta">{#if flag}<img src={`/flags/${flag}.svg`} alt="" width="18" height="13" />{/if}{[role, `${age} anos`, country].filter(Boolean).join(', ')}</p>
  </div>
  <MyPhoto {language} />
  <dl>{#each stats as stat (stat.label)}<div class:gold={stat.tone === 'gold'}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>{/each}</dl>
  <div class="room">
    {#if cups.length}
      <ul aria-label="Seus troféus">{#each cups.slice(0, SHOWN) as cup, index (index)}<li title={`${cup.name}, ${cup.year}`}><span style={`--sheet: url('/career/trophies/${cup.art}.webp'); --fh: ${cup.height}`}></span></li>{/each}{#if cups.length > SHOWN}<li class="rest">+{cups.length - SHOWN}</li>{/if}</ul>
    {:else}<p>Os troféus de Major e Tier S aparecem aqui.</p>{/if}
    <button type="button" class="cx-btn" on:click={onRoom}>Sala de troféus</button>
  </div>
</section>

<style>
  .id-card { display: grid; grid-template-columns: 132px minmax(0, 1fr); border: 1px solid var(--line); background: var(--surface-2); }
  .face { position: relative; grid-row: 1; align-self: stretch; min-height: 156px; overflow: hidden; background: linear-gradient(160deg, color-mix(in srgb, var(--accent) 34%, var(--surface)), var(--surface) 70%); color: var(--muted); }
  .face img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .face.drawn { display: grid; align-items: end; padding: 14px 6px 0; }
  .who { position: relative; display: grid; align-content: end; gap: 7px; min-width: 0; padding: 12px; }
  p, h2 { margin: 0; }
  .ovr { display: flex; align-items: baseline; gap: 7px; color: var(--accent); }
  .ovr b { font: 900 58px/.8 var(--display); font-variant-numeric: tabular-nums; }
  .ovr span { color: var(--muted); font: 600 13px/1 var(--body); }
  h2 { overflow: hidden; font: 900 32px/.95 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .team { display: flex; align-items: center; gap: 8px; min-width: 0; font: 700 15px/1.2 var(--body); }
  .team span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meta { display: flex; align-items: center; gap: 7px; color: var(--muted); font: 500 13px/1.3 var(--body); }
  .meta img { flex: none; object-fit: cover; }
  .id-card > :global(.my-photo) { grid-column: 1 / -1; padding: 10px 12px; border-top: 1px solid var(--line); }
  dl { display: grid; grid-column: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; border-top: 1px solid var(--line); }
  dl div { display: grid; align-content: center; gap: 4px; min-width: 0; padding: 10px 6px; text-align: center; }
  dl div + div { border-left: 1px solid var(--line); }
  dt { color: var(--muted); font: 500 13px/1.1 var(--body); }
  dd { order: -1; margin: 0; font: 900 26px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .gold dd { color: var(--gold); }
  .room { display: flex; grid-column: 1 / -1; align-items: center; justify-content: space-between; gap: 10px; min-height: 64px; padding: 8px 12px; border-top: 1px solid var(--line); background: linear-gradient(90deg, color-mix(in srgb, var(--gold) 14%, transparent), transparent 70%); }
  .room p { color: var(--muted); font: 500 13px/1.35 var(--body); }
  .room .cx-btn { flex: none; }
  .room ul { display: flex; align-items: flex-end; min-width: 0; margin: 0; padding: 0; overflow: hidden; list-style: none; }
  .room li { --w: 36px; flex: none; }
  .room li span { display: block; width: var(--w); height: calc(var(--fh) / 320 * var(--w)); background: var(--sheet) 0 0 / calc(var(--w) * 24) 100% no-repeat; }
  .room .rest { align-self: center; margin-left: 4px; color: var(--muted); font: 900 20px/1 var(--display); }
  @media (min-width: 760px) {
    .id-card { grid-template-columns: 168px minmax(0, 1fr) minmax(0, 1.1fr); }
    .face { grid-row: 1 / 3; min-height: 190px; }
    .id-card > :global(.my-photo) { grid-column: 2; grid-row: 2; }
    dl { grid-column: 3; grid-row: 1; grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 0; border-left: 1px solid var(--line); }
    dl div:nth-child(odd) { border-left: 0; }
    dl div:nth-child(n + 3) { border-top: 1px solid var(--line); }
    .room { grid-column: 3; grid-row: 2; border-left: 1px solid var(--line); }
  }
</style>
