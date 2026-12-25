<script lang="ts">
  import { onMount } from 'svelte';
  import { getCatalogContext } from '$lib/game/catalogContext';
  import { playerTitle } from '$lib/game/data';
  import { translate, translateTitle } from '$lib/game/i18n';
  import { getPickReasonText } from '$lib/game/pickPresentation';
  import { getPlayerPlaystyle } from '$lib/game/playstyle';
  import { getEligibleSlotRoles, getRoleLabel, validatePlayerPick } from '$lib/game/roleRules';
  import { showsFullIntel } from '$lib/game/teamViews';
  import type { GameMode, Language, LineupSlotRole, Player, SelectedPlayer } from '$lib/game/types';
  import CountryFlag from './CountryFlag.svelte';
  import PlayerAvatar from './PlayerAvatar.svelte';

  export let player: Player;
  export let mode: GameMode;
  export let language: Language = 'en';
  export let draftComplete = false;
  export let lineup: SelectedPlayer[] = [];
  export let playerLookup: (id: string) => Player | undefined;
  export let unlimitedRoles = false;
  export let allowDualRole = false;
  export let onConfirm: (player: Player, role: LineupSlotRole, secondaryRole?: LineupSlotRole) => void = () => {};
  export let onClose: () => void = () => {};

  // Country comes from the page's catalog; career world cards never resolve, so the career sheet shows no flag.
  const catalog = getCatalogContext();
  $: country = $catalog.playerCountry(player);
  $: team = player.teamId ? $catalog.teamById.get(player.teamId) : null;
  $: teamLabel = team ? `${team.name}${player.year ? ` ${player.year}` : ''}` : (player.teamId ?? '');
  // Os mesmos nomes de atributo da Carreira.
  const ATTRIBUTES = {
    'pt-BR': { firepower: 'Mira', clutch: 'Clutch', entry: 'Entrada', awp: 'AWP', support: 'Suporte', igl: 'IGL', experience: 'Experiência', consistency: 'Consistência', mental: 'Mental' },
    en: { firepower: 'Firepower', clutch: 'Clutch', entry: 'Entry', awp: 'AWP', support: 'Support', igl: 'IGL', experience: 'Experience', consistency: 'Consistency', mental: 'Mental' },
    es: { firepower: 'Puntería', clutch: 'Clutch', entry: 'Entrada', awp: 'AWP', support: 'Apoyo', igl: 'IGL', experience: 'Experiencia', consistency: 'Consistencia', mental: 'Mental' }
  } as const;
  $: eligibleRoles = getEligibleSlotRoles(player);
  $: detailsValidation = validatePlayerPick(player, lineup, undefined, playerLookup, { unlimitedRoles });
  $: dualRoleOptions = allowDualRole && eligibleRoles.length >= 2 && eligibleRoles.length <= 4
    ? eligibleRoles.flatMap((first, index) => eligibleRoles.slice(index + 1).map((second) => [first, second] as [LineupSlotRole, LineupSlotRole]))
    : [];
  $: showFullIntel = showsFullIntel(mode) || draftComplete;
  $: rarity = (player.rarity ?? 'common').toLowerCase().replace(/[^a-z0-9_-]/g, '');

  let closeButton: HTMLButtonElement | null = null;

  // Keys inside the dialog stay inside it, except Escape, which must still close the sheet.
  function handleSheetKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      onClose();
      return;
    }
    event.stopPropagation();
  }

  onMount(() => {
    document.body.classList.add('modal-open');
    closeButton?.focus();
    return () => document.body.classList.remove('modal-open');
  });

  function vagueTraits() {
    const playstyle = getPlayerPlaystyle(player);
    const traits = [translate(language, playstyle === 'aggressive' ? 'veryAggressive' : playstyle === 'tactical' ? 'tacticalProfile' : 'consistentPlayer')];
    if ((player.clutch ?? 0) >= 92) traits.push(translate(language, 'greatClutch'));
    if ((player.role ?? '').includes('awp')) traits.push(translate(language, 'mainAwper'));
    if (traits.length === 1) traits.push(translate(language, 'versatileProfile'));
    return traits;
  }
</script>

<svelte:window on:keydown={(event) => event.key === 'Escape' && onClose()} />

<div class="sheet-backdrop" role="presentation" on:click={onClose}>
  <div class="player-sheet {mode === 'faceit' && !draftComplete ? 'rarity-hidden' : `rarity-${rarity}`}" role="dialog" aria-modal="true" aria-label={`Detalhes de ${player.nickname}`} tabindex="-1" on:click|stopPropagation on:keydown={handleSheetKeydown}>
    <button class="sheet-close" type="button" bind:this={closeButton} aria-label={translate(language, 'close')} on:click={onClose}>×</button>
    <div class="sheet-player">
      <PlayerAvatar {player} variant="huge" />
      <div>
        <span class="eyebrow"><CountryFlag code={country} {language} /> {#if showFullIntel}{player.rarity ?? 'common'}{' · '}{/if}{teamLabel}</span>
        <h2>{player.nickname ?? 'Unknown'}</h2>
        <p>{translateTitle(language, playerTitle(player))} · {player.role ?? 'rifler'}</p>
      </div>
      <strong>{showFullIntel ? player.overall ?? 70 : '??'}</strong>
    </div>
    {#if showFullIntel}
      <div class="attribute-grid">
        {#each Object.entries(ATTRIBUTES[language] ?? ATTRIBUTES.en) as [attribute, label]}
          <div><span>{label}</span><b>{player[attribute as keyof Player] ?? 70}</b><i><em style={`width:${Number(player[attribute as keyof Player] ?? 70)}%`}></em></i></div>
        {/each}
      </div>
      {#if player.traits?.length}<div class="trait-list">{#each player.traits.slice(0, 4) as trait}<span>{trait}</span>{/each}{#if player.traits.length > 4}<span>+{player.traits.length - 4}</span>{/if}</div>{/if}
    {:else}
      <div class="blind-intel"><span class="eyebrow">{translate(language, 'hiddenStats')}</span>{#each vagueTraits() as trait}<strong>{trait}</strong>{/each}</div>
    {/if}
    {#if !draftComplete}
      <div class="role-picker">
        <span class="eyebrow">{translate(language, 'howUsePlayer')}</span>
        <h3>{player.nickname} · {translate(language, 'assignedRole')}</h3>
        {#if !detailsValidation.ok}<p class="pick-blocked-reason">{getPickReasonText(language, detailsValidation.reason)}</p>{/if}
        {#if unlimitedRoles}<p class="free-roles-hint">{translate(language, 'freeRolesHint')}</p>{/if}
        <div>
          {#each eligibleRoles as role}
            {@const roleValidation = validatePlayerPick(player, lineup, role, playerLookup, { unlimitedRoles })}
            <button class="{eligibleRoles.length === 1 ? 'primary' : 'secondary'} role-option" type="button" disabled={!roleValidation.ok} on:click={() => onConfirm(player, role)}>
              <span>{translate(language, eligibleRoles.length === 1 ? 'addAs' : 'useAs')} {getRoleLabel(role)}</span>
              {#if !roleValidation.ok}<small>{getPickReasonText(language, roleValidation.reason)}</small>{/if}
            </button>
          {/each}
        </div>
        {#if dualRoleOptions.length && detailsValidation.ok}
          <span class="eyebrow dual-role-label">{translate(language, 'dualRoleHint')}</span>
          <div>
            {#each dualRoleOptions as [first, second]}
              <button class="secondary role-option dual" type="button" on:click={() => onConfirm(player, first, second)}>
                <span>{translate(language, 'useAs')} {getRoleLabel(first)} · {getRoleLabel(second)}</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</div>
