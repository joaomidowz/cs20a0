<script lang="ts">
  // Palpites do Major (pickem.ts): quatro semifinalistas e o campeão. Vale medalha, nunca dinheiro.
  import TeamBadge from './TeamBadge.svelte';
  import { MEDAL_LABEL, PICKS, type MajorPick, type PickBoard } from '$lib/game/playerCareer/pickem';
  import { sceneOrgById } from '$lib/game/playerCareer/data';

  export let board: PickBoard | null = null;
  export let past: MajorPick[] = [];
  export let onSave: (semis: string[], champion: string) => void = () => {};

  let semis: string[] = [];
  let champion = '';
  let key = '';
  $: if (board && board.key !== key) { key = board.key; semis = board.pick?.semis ?? []; champion = board.pick?.champion ?? ''; }

  const nameOf = (orgId: string) => sceneOrgById.get(orgId)?.name ?? orgId;
  function toggle(orgId: string) {
    if (semis.includes(orgId)) { semis = semis.filter((item) => item !== orgId); if (champion === orgId) champion = ''; }
    else if (semis.length < PICKS) semis = [...semis, orgId];
  }
  $: ready = semis.length === PICKS && Boolean(champion);
  $: saved = Boolean(board?.pick && board.pick.champion === champion && semis.length === PICKS && board.pick.semis.every((orgId) => semis.includes(orgId)));
  $: done = past.filter((pick) => pick.medal !== undefined).reverse();
  const resultOf = (pick: MajorPick) => `${pick.hits} de ${PICKS} semifinalistas${pick.champ ? ' e o campeão' : ''}`;
</script>

{#if board}
  <p class="note">Escolha os quatro semifinalistas do {board.event} {board.year} e, entre eles, o campeão. Dá para trocar até o Major começar.</p>
  <ul class="teams" aria-label="Times convidados">
    {#each board.teams as team (team.orgId)}
      <li><button type="button" class:on={semis.includes(team.orgId)} aria-pressed={semis.includes(team.orgId)} disabled={semis.length >= PICKS && !semis.includes(team.orgId)} on:click={() => toggle(team.orgId)}>
        <TeamBadge id={team.orgId} name={team.name} size="sm" highlight={team.mine} /><b>{team.name}</b><small>{team.rank ? `${team.rank}º` : ''}</small>
      </button></li>
    {/each}
  </ul>
  <div class="final">
    <h4>Quem levanta a taça?</h4>
    {#if semis.length}
      <div class="champs">{#each semis as orgId (orgId)}<button type="button" class:on={champion === orgId} aria-pressed={champion === orgId} on:click={() => (champion = orgId)}><TeamBadge id={orgId} name={nameOf(orgId)} size="sm" /><b>{nameOf(orgId)}</b></button>{/each}</div>
    {:else}<p class="note">Toque nos times acima para montar as semifinais.</p>{/if}
    <button type="button" class="save" disabled={!ready || saved} on:click={() => onSave(semis, champion)}>{saved ? 'Palpite guardado' : semis.length < PICKS ? `Faltam ${PICKS - semis.length} de ${PICKS}` : champion ? 'Guardar palpite' : 'Escolha o campeão'}</button>
  </div>
  <p class="note">Ouro: o campeão e mais dois semifinalistas. Prata: o campeão, ou três semifinalistas. Bronze: dois semifinalistas.</p>
{:else}
  <p class="note">Os palpites estão fechados. Eles abrem de novo quando houver um Major pela frente na temporada.</p>
{/if}
{#if done.length}
  <h4>Palpites anteriores</h4>
  <ul class="past">
    {#each done as pick (pick.key)}<li><b class="medal {pick.medal ?? 'none'}">{pick.medal ? MEDAL_LABEL[pick.medal] : 'Sem medalha'}</b><span>{pick.event}<small>{resultOf(pick)}. Seu campeão: {nameOf(pick.champion)}.</small></span></li>{/each}
  </ul>
{/if}

<style>
  h4 { margin: 0; font: 900 18px/1.1 var(--display); text-transform: uppercase; }
  .note { margin: 0; color: var(--muted); font: 500 14px/1.5 var(--body); }
  .teams { display: grid; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
  .teams button, .champs button { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; min-height: 46px; padding: 6px 10px; border: 1px solid var(--line); background: none; color: var(--text); text-align: left; cursor: pointer; }
  .teams button:hover:not(:disabled), .champs button:hover { border-color: var(--accent); }
  .teams button:disabled { opacity: .45; cursor: default; }
  .on { border-color: var(--accent) !important; background: color-mix(in srgb, var(--accent) 12%, transparent) !important; }
  button b { overflow: hidden; font: 800 15px/1.2 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  small { color: var(--muted); font: 500 12px/1.35 var(--body); }
  .final { display: grid; gap: 10px; padding: 14px; border: 1px solid var(--line); }
  .champs { display: grid; grid-template-columns: repeat(auto-fit, minmax(158px, 1fr)); gap: 6px; }
  .save { min-height: 46px; padding: 0 18px; border: 0; background: var(--accent); color: var(--on-accent, #0b0f0d); font: 800 16px/1 var(--body); cursor: pointer; }
  .save:disabled { background: var(--surface-2); color: var(--muted); cursor: default; }
  .past { display: grid; margin: 0; padding: 0; list-style: none; }
  .past li { display: grid; grid-template-columns: 104px minmax(0, 1fr); align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); font: 600 15px/1.3 var(--body); }
  .past small { display: block; margin-top: 3px; }
  .medal { font: 900 17px/1 var(--display); text-transform: uppercase; }
  .ouro { color: var(--gold, #d9a441); }
  .prata { color: #c3ccd1; }
  .bronze { color: #c98a5a; }
  .none { color: var(--muted); font-size: 14px; }
</style>
