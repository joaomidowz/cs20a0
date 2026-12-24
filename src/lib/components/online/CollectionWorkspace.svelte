<script lang="ts">
  import { showToast as notifyToast } from '$lib/game/notifications';
  import { insufficientCoinsMessage } from '$lib/game/notificationCopy';
  import { beforeNavigate, goto } from '$app/navigation';
  import { uiCopy } from '$lib/game/online/ui-copy';
  import StoreNav from './StoreNav.svelte';
  import SelectionSheet from './SelectionSheet.svelte';
  export let section: 'team' | 'store' = 'team';
  $: u = (key: Parameters<typeof uiCopy>[1]) => uiCopy($language, key);
  import { onMount, tick } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import { fade } from 'svelte/transition';
  import AnimatedNumber from '$lib/components/ui/AnimatedNumber.svelte';
  import { playGameSound } from '$lib/game/offlineAudio';
  import PageLayout from '$lib/components/PageLayout.svelte';
  import BuyCoins from '$lib/components/online/BuyCoins.svelte';
  import PromosPanel from '$lib/components/online/PromosPanel.svelte';
  import PackSelect from './PackSelect.svelte';
  import TeamPackSelect from './TeamPackSelect.svelte';
  import StyledSelect from './StyledSelect.svelte';
  import PackCase from '$lib/components/online/PackCase.svelte';
  import PackOdds from '$lib/components/online/PackOdds.svelte';
  import PackReveal from '$lib/components/online/PackReveal.svelte';
  import RankBadge from '$lib/components/online/RankBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import CollectionCard from '$lib/components/online/CollectionCard.svelte';
  import CollectionCardSheet from '$lib/components/online/CollectionCardSheet.svelte';
  import { COLLECTION_YEARS, collectionCoachById, collectionOrganizations, collectionOrganizationKeyByTeamId, collectionPlayerById as playerById, collectionPlayers as players, collectionTeamById as teamById, collectionTeams } from '$lib/game/online/collection-pool';
  import CoachCard from '$lib/components/online/CoachCard.svelte';
  import MiniCard from '$lib/components/online/MiniCard.svelte';
  import { applyCoachToTeam, coachAffinity } from '$lib/game/dynasty/coach';
  import { AccountError, accountUser, authFetch, loadAccount } from '$lib/game/online/account';
  import { buyLineupSlot, buyPack, fetchCollection, lineupLockedIds, openDailyPack, openFreePack, openMajorPack, saveLineup, sellCard, sellCards, setActiveLineup, type CollectionState, type PackOpened, type SavedLineup } from '$lib/game/online/collection';
  import { quickSellCount, quickSellTotal, sellableQuantity, toggleQuickSellQuantity } from '$lib/game/online/quick-sell';
  import { reconcileLineupOwnership } from '$lib/game/online/collection-reconciliation';
  import { boostStore, refreshBoost, buyBoostItems } from '$lib/game/online/boost';
  import { applyCollectionLineup, cardEffects, collectionBaseTeam, collectionRoleLabel, synergyImpact, eligibleRolesOf, isStarEffective, starRoleAllowed, styleReady, synergyOf, themeOf, primaryRoleOf, toSelectedPlayer, type CollectionSlotRole } from '$lib/game/online/collection-lineup';
  import { BOOST_ITEM_PRICE, BOOST_RUNS_PER_ITEM, LINEUP_SLOTS_MAX, LINEUP_SLOT_PRICE, PACK_PRICES, RARITIES, coachSellValue, rarityOf, sellValue, type PackTier } from '$lib/game/online/collection-rules';
  import { getOnlineServerUrl, isOnlineEnabled } from '$lib/game/online/config';
  import { translateOnline } from '$lib/game/online/i18n';
  import { translate } from '$lib/game/i18n';
  import { language, theme } from '$lib/game/pageState';
  import { confirmDialog } from '$lib/game/ui/dialog';
  import { getRoleLabel } from '$lib/game/roleRules';
  import { countryName } from '$lib/game/visuals/flags';
  import { playerCountryOf } from '$lib/game/online/collection-countries';
  import { courtRating, courtRatingDelta } from '$lib/game/powerRating';
  import { withPlayerBand } from '$lib/game/courtPower';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import { ORG_STYLES, type Coach, type LineupSlotRole, type MapId, type OrgStyle, type Player } from '$lib/game/types';
  import { ACTIVE_DUTY_MAPS, MAP_NAMES, getActiveDutyMapsForYear, getDefaultMapSelection, getLineupMapContributors, isValidLineupMapSelection } from '$lib/game/maps';

  $: t = (key: Parameters<typeof translateOnline>[1]) => translateOnline($language, key);
  $: gameT = (key: Parameters<typeof translate>[1]) => translate($language, key);
  const serverUrl = getOnlineServerUrl();
  let reducedMotion = typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  onMount(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => reducedMotion = motionQuery.matches;
    motionQuery.addEventListener('change', updateMotion);
    return () => motionQuery.removeEventListener('change', updateMotion);
  });
  /** Troca de vaga: a grade que sai desliza 2% e desfoca, a que entra chega do outro lado; a saída não pega clique. */
  const slotsSwap = (_node: Element, { out = false } = {}) => ({
    duration: reducedMotion ? 0 : 150,
    easing: cubicOut,
    css: (t: number, u: number) => `opacity: ${t}; transform: translateX(${(out ? -u : u) * 2}%); filter: blur(${u * 2}px);${out ? ' pointer-events: none;' : ''}`
  });
  const ROLES: LineupSlotRole[] = ['igl', 'awper', 'entry', 'lurker', 'support', 'rifler'];
  const YEARS = COLLECTION_YEARS;

  let state: CollectionState | null = null;
  let loading = true;
  let error = '';
  let busy = false;
  let loadedLineup = false;
  let allowLeave = false;
  let choosingSlot: number | null = null;
  let pickerQuery = '';
  let pickerTeamFilter = '';
  let pickerCountryFilter = '';
  let pickerYearFilter = '';
  let pickerCandidate: Player | null = null;
  $: pickerTeamOptions = [{ value: '', label: t('all') }, ...collectionOrganizations.filter((organization) => owned.some((player) => collectionOrganizationKeyByTeamId.get(player.teamId ?? '') === organization.key)).map((organization) => ({ value: organization.key, label: organization.name }))];
  $: pickerPlayers = owned.filter(player => !lineupIds.has(player.id)
    && (!pickerTeamFilter || collectionOrganizationKeyByTeamId.get(player.teamId ?? '') === pickerTeamFilter)
    && (!pickerCountryFilter || playerCountryOf(player) === pickerCountryFilter)
    && (!pickerYearFilter || String(player.year) === pickerYearFilter)
    && (!pickerQuery.trim() || (player.nickname ?? player.id).toLowerCase().includes(pickerQuery.trim().toLowerCase())));
  function openSlot(index: number) { choosingSlot = index; pickerQuery = ''; pickerTeamFilter = ''; pickerCountryFilter = ''; pickerYearFilter = ''; pickerCandidate = null; }
  function applyPick() {
    if (choosingSlot === null || !pickerCandidate) return;
    swapIn = pickerCandidate; swapInto(choosingSlot);
    choosingSlot = null; pickerCandidate = null;
  }
  beforeNavigate((navigation) => {
    if (!dirty || allowLeave) return;
    navigation.cancel();
    if (navigation.type === 'leave') return;
    if (navigation.to?.url) void confirmDialog({ title: u('leaveTitle'), body: u('leaveBody'), confirmLabel: u('discard'), cancelLabel: t('cancel'), tone: 'danger' }).then(async confirmed => {
      if (confirmed) { allowLeave = true; await goto(navigation.to!.url); allowLeave = false; }
    });
  });
  async function saveAndPlay() {
    if (dirty || !lineupAt(state, activeTab)) { if (!await persistLineup()) return; }
    // Playing takes the team just saved: the tab becomes the active slot before leaving.
    if (activeSlot !== activeTab) {
      try { await setActiveLineup(serverUrl, activeTab); await refresh(); } catch (caught) { fail(caught); return; }
    }
    allowLeave = true; await goto('/online');
  }
  let detailsPlayer: Player | null = null;
  let quickSellMode = false;
  let quickSellSelection = new Map<string, number>();

  // Pack reveal: three roulette spins, then the cards.
  type RevealCard = { kind: 'player'; player: Player; quantity: number } | { kind: 'coach'; coach: Coach; quantity: number };
  let reveal: { cards: RevealCard[]; duplicates: Set<string>; coins: number; tier: PackTier; key: number; done: boolean } | null = null;
  let coachId: string | null = null;

  // Lineup builder. Each tab is one lineup slot: the builder below edits the tab's team.
  let activeTab = 0;
  /** Short "what each style is for" cheat sheet, toggled by the info button next to the label. */
  let stylesHelp = false;
  let slots: Array<Player | null> = [null, null, null, null, null];
  let roles: Array<CollectionSlotRole | null> = [null, null, null, null, null];
  let starPlayerId: string | null = null;
  let style: OrgStyle = 'balanced';
  let eraYear = YEARS.at(-1) ?? 2026;
  let functionPackRole: LineupSlotRole = 'rifler';
  let teamPackOrganization = collectionOrganizations[0]?.key ?? '';

  // Filters.
  let query = '';
  let filterYear = '';
  let filterRole = '';
  let filterRarity = '';
  let filterTeam = '';
  let filterCountry = '';

  $: filtersOn = Boolean(query.trim() || filterYear || filterRole || filterRarity || filterTeam || filterCountry);
  const clearFilters = () => { query = ''; filterYear = ''; filterRole = ''; filterRarity = ''; filterTeam = ''; filterCountry = ''; };
  const showToast = (message: string, kind: 'success' | 'info' | 'warning' | 'error' = 'success') => notifyToast({ message, kind });
  const fail = (caught: unknown) => {
    if (caught instanceof AccountError) {
      error = caught.code === 'NO_PACKS_LEFT' ? t('noPacksLeft') : caught.code === 'INSUFFICIENT_COINS' ? insufficientCoinsMessage($language) : caught.code === 'IN_LINEUP' ? t('inLineup') : caught.message;
      showToast(error, caught.code === 'INSUFFICIENT_COINS' ? 'warning' : 'error');
      return;
    }
    error = t('connectionFailed');
    showToast(error, 'error');
  };

  $: owned = state ? state.players.map((item) => playerById.get(item.playerId)).filter((player): player is Player => Boolean(player)) : [];
  $: ownedCoaches = state ? state.players.map((item) => collectionCoachById.get(item.playerId)).filter((coach): coach is Coach => Boolean(coach)).sort((a, b) => b.overall - a.overall) : [];
  $: quantityById = new Map((state?.players ?? []).map((item) => [item.playerId, item.quantity ?? 1]));
  $: quickSellLocked = new Set(lineupLockedIds(state));
  // Última cópia presa numa line SALVA (qualquer aba): o servidor recusa a venda com IN_LINEUP. Em vez de um
  // botão que sempre falha (o único caminho no celular, onde o rodapé some), a UI mostra o motivo.
  $: sellLockedIds = new Set([...quickSellLocked].filter((id) => sellableQuantity(quantityById.get(id) ?? 0, true) === 0));
  $: quickSellUnits = quickSellCount(quickSellSelection);
  $: quickSellCoins = quickSellTotal(quickSellSelection, (id) => {
    const coach = collectionCoachById.get(id);
    const player = playerById.get(id);
    return coach ? coachSellValue(coach) : player ? sellValue(player) : 0;
  });
  $: cardTeamOptions = [{ value: '', label: t('all') }, ...collectionOrganizations.filter((organization) =>
    owned.some((player) => collectionOrganizationKeyByTeamId.get(player.teamId ?? '') === organization.key)
    || ownedCoaches.some((coach) => collectionOrganizationKeyByTeamId.get(coach.teamId) === organization.key)
  ).map((organization) => ({ value: organization.key, label: organization.name }))];
  // Coach não tem país: com o filtro de nacionalidade ativo, a seção de coaches some em vez de ignorá-lo.
  $: visibleCoaches = ownedCoaches.filter((coach) => !filterCountry && (!filterTeam || collectionOrganizationKeyByTeamId.get(coach.teamId) === filterTeam));
  $: countryOptions = [{ value: '', label: t('all') }, ...[...new Set(owned.map((player) => playerCountryOf(player)).filter((code): code is string => Boolean(code)))]
    .map((code) => ({ value: code, label: countryName(code, $language) }))
    .sort((a, b) => a.label.localeCompare(b.label, $language))];
  const roleOptionsOf = (slot: Player) => eligibleRolesOf(slot).map((role) => ({ value: role as string, label: collectionRoleLabel(role) }));
  $: coachOptions = [{ value: '', label: t('pickCoach') }, ...ownedCoaches.map((coach) => ({ value: coach.id, label: coach.name, caption: `${coach.year} · ${coach.overall}` }))];
  $: yearOptions = [{ value: '', label: t('all') }, ...YEARS.map((year) => ({ value: String(year), label: String(year) }))];
  $: roleFilterOptions = [{ value: '', label: t('all') }, ...ROLES.map((role) => ({ value: role, label: getRoleLabel(role) }))];
  $: rarityOptions = [{ value: '', label: t('all') }, ...RARITIES.map((rarity) => ({ value: rarity, label: rarity }))];
  $: activeCoach = coachId ? collectionCoachById.get(coachId) ?? null : null;
  $: coachBonus = activeCoach && complete ? coachAffinity(activeCoach, lineupPlayers, collectionTeams) : 0;
  $: ownedIds = new Set(owned.map((player) => player.id));
  $: lineupIds = new Set(slots.filter((slot): slot is Player => Boolean(slot)).map((player) => player.id));
  $: visible = owned
    .filter((player) => !filterCountry || playerCountryOf(player) === filterCountry)
    .filter((player) => !filterYear || String(player.year) === filterYear)
    .filter((player) => !filterRole || primaryRoleOf(player) === filterRole)
    .filter((player) => !filterRarity || rarityOf(player) === filterRarity)
    .filter((player) => !filterTeam || collectionOrganizationKeyByTeamId.get(player.teamId ?? '') === filterTeam)
    .filter((player) => !query.trim() || (player.nickname ?? player.id).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0));
  $: complete = slots.every(Boolean) && roles.every(Boolean);
  $: lineupPlayers = slots.filter((slot): slot is Player => Boolean(slot));
  $: lineupRoles = roles.filter((role): role is CollectionSlotRole => Boolean(role));
  $: synergy = complete ? synergyOf({ players: lineupPlayers, roles: lineupRoles, starPlayerId, style, coachId }) : [];
  $: starOk = complete && isStarEffective(lineupPlayers, starPlayerId, lineupRoles);
  /** The star is set but plays support or pure IGL: it cannot carry the team from there. */
  $: starRoleBlocked = complete && Boolean(starPlayerId) && !starRoleAllowed(lineupRoles[lineupPlayers.findIndex((player) => player.id === starPlayerId)]);
  $: baseTeam = complete ? collectionBaseTeam(lineupPlayers, style, lineupPlayers.map((player, index) => toSelectedPlayer(player.id, lineupRoles[index])), 'preview') : null;
  $: synergized = baseTeam ? applyCollectionLineup(baseTeam, { players: lineupPlayers, roles: lineupRoles, starPlayerId, style, coachId }) : null;
  $: readyStyle = styleReady({ players: lineupPlayers, roles: lineupRoles, starPlayerId, style });
  $: themes = complete ? themeOf({ players: lineupPlayers, roles: lineupRoles, starPlayerId, style, coachId }) : [];
  /** The tight level names the theme ("Mesmo time"); the loose one says so ("Mesma organização"). */
  const themeTitle = (key: string, line: { exact: boolean } | undefined): string => {
    if (line && !line.exact && key === 'theme_team') return t('syn_theme_team_org');
    if (line && !line.exact && key === 'theme_country') return t('syn_theme_country_bloc');
    if (line && !line.exact && key === 'theme_year') return t('syn_theme_year_era');
    return t(`syn_${key}` as Parameters<typeof t>[0]);
  };
  /** The org slug back to the name people know it by ("ninjasinpyjamas" → "Ninjas in Pyjamas"). */
  const orgDisplayName = (slug: string): string =>
    collectionTeams.find((team) => (team.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '') === slug)?.name ?? slug;
  /** "…: SK 2017 · 5 cartas" — the name comes from the data, the label from the language. */
  const themeLabel = (key: string, line: { theme: string; count: number; exact: boolean } | undefined): string => {
    if (!line) return '';
    const name = key === 'theme_country'
      ? (line.exact ? countryName(line.theme, $language) : t(`bloc_${line.theme}` as Parameters<typeof t>[0]))
      : key === 'theme_team'
        ? (line.exact ? teamById.get(line.theme)?.name ?? line.theme : orgDisplayName(line.theme))
        : line.theme;
    return `: ${name} · ${line.count} ${t('themeCards')}`;
  };
  let teamSection: HTMLElement | null = null;
  let shopSection: HTMLElement | null = null;
  let shopTop: HTMLElement | null = null;
  let cardsSection: HTMLElement | null = null;
  const scrollTo = (element: HTMLElement | null) => setTimeout(() => element?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  /** Power on screen is the court power, the number that actually plays (src/lib/game/courtPower.ts). One decimal: at the top the differences are tenths. */
  const oneDecimal = (value: number) => value.toLocaleString($language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmt = (value: number) => oneDecimal(courtRating(value));
  const signed = (value: number) => `${value >= 0 ? '+' : ''}${oneDecimal(value)}`;
  /** The soft ceiling the server applies before the match (no floor, 99.9 at the top), so the builder shows the number that actually plays. */
  $: preview = (() => {
    const withCoach = synergized && activeCoach ? applyCoachToTeam(synergized, activeCoach, coachBonus) : synergized;
    return withCoach ? { ...withCoach, power: withPlayerBand(withCoach.power) } : withCoach;
  })();
  // The saved team of the OPEN tab, built the same way, so the player sees what changes before saving.
  /** The lineup saved in a slot (null: the slot is free). */
  const lineupAt = (collection: CollectionState | null, index: number): SavedLineup | null =>
    (collection?.lineups ?? (collection?.lineup ? [collection.lineup] : [])).find((lineup) => (lineup.slotIndex ?? 0) === index) ?? null;
  $: unlockedSlots = Math.min(state?.unlockedSlots ?? 2, LINEUP_SLOTS_MAX);
  $: activeSlot = state?.activeSlot ?? 0;
  $: savedLineup = lineupAt(state, activeTab);
  $: savedPlayers = savedLineup ? savedLineup.playerIds.map((id) => playerById.get(id)).filter((player): player is Player => Boolean(player)) : [];
  $: savedTeam = (() => {
    if (!savedLineup || savedPlayers.length !== 5) return null;
    const input = { players: savedPlayers, roles: savedLineup.roles, starPlayerId: savedLineup.starPlayerId, style: savedLineup.style, coachId: savedLineup.coachId };
    const built = applyCollectionLineup(collectionBaseTeam(savedPlayers, savedLineup.style, savedPlayers.map((player, index) => toSelectedPlayer(player.id, savedLineup.roles[index])), 'preview'), input);
    const coach = savedLineup.coachId ? collectionCoachById.get(savedLineup.coachId) ?? null : null;
    const withCoach = coach ? applyCoachToTeam(built, coach, coachAffinity(coach, savedPlayers, collectionTeams)) : built;
    // O poder salvo usa o mesmo teto macio da prévia e do servidor da partida.
    return { ...withCoach, power: withPlayerBand(withCoach.power) };
  })();
  const lineupKey = (ids: Array<string | null>, assigned: Array<string | null>, star: string | null, coach: string | null, orgStyle: string, maps: string[]) => JSON.stringify([ids, assigned, star, coach, orgStyle, maps]);
  $: dirty = loadedLineup && section === 'team' && lineupKey(slots.map(slot => slot?.id ?? null), roles, starPlayerId, coachId, style, mapPicks) !== lineupKey(savedLineup?.playerIds ?? [null,null,null,null,null], savedLineup?.roles ?? [null,null,null,null,null], savedLineup?.starPlayerId ?? null, savedLineup?.coachId ?? null, savedLineup?.style ?? 'balanced', savedLineup?.mapPreferences ?? []);
  $: comparison = savedTeam && preview && dirty ? [
    { label: t('power'), before: courtRating(savedTeam.power), after: courtRating(preview.power), digits: 1 },
    { label: t('mentalStat'), before: savedTeam.mental, after: preview.mental, digits: 1 },
    { label: t('clutchStat'), before: savedTeam.clutch, after: preview.clutch, digits: 1 },
    { label: t('consistencyStat'), before: savedTeam.consistency ?? 0, after: preview.consistency ?? 0, digits: 1 }
  ] : [];
  $: leavingPlayers = dirty ? savedPlayers.filter((player) => !lineupIds.has(player.id)) : [];
  $: joiningPlayers = dirty && savedLineup ? lineupPlayers.filter((player) => !savedLineup.playerIds.includes(player.id)) : [];
  $: effects = complete ? cardEffects({ players: lineupPlayers, roles: lineupRoles, starPlayerId, style, coachId }) : {};
  const PACK_LABEL: Record<PackTier, Parameters<typeof translateOnline>[1]> = { basic: 'packBasic', funcao: 'packFuncao', coach: 'packCoach', time: 'packTime', prata: 'packPrata', ouro: 'packOuro', supremo: 'packSupremo', global: 'packGlobal', era: 'packEra', diamante: 'packDiamante', icone: 'packIcone' };
  $: selectedPackOrganization = collectionOrganizations.find((organization) => organization.key === teamPackOrganization);
  $: teamPackPrice = selectedPackOrganization?.price ?? PACK_PRICES.time;
  const teamPackRarityLabel = (rarity: 'standard' | 'elite' | 'legendary') => t(rarity === 'legendary' ? 'packTimeLegendary' : rarity === 'elite' ? 'packTimeElite' : 'packTimeStandard');
  $: oddsLabels = { heading: t('oddsTitle'), first: t('slotFirst'), others: t('slotOthers'), all: t('oddsAll'), coach: t('oddsCoach'), note: t('oddsNote'), close: t('close') };
  // Escada de colocações da Caixa do Major: virou dica do ⓘ — o card em si só aparece quando há caixa selada.
  $: majorLadderHint = `${gameT('placementChampion')} → ${t('packGlobal')} · ${gameT('placementRunnerUp')} → ${t('packSupremo')} · ${gameT('placement3to4')} → ${t('packOuro')} · ${gameT('placement5to8')} → ${t('packPrata')} · ${gameT('placementStage3')} → ${t('packBasic')}`;
  const teamNameOf = (player: Player) => teamById.get(player.teamId ?? '')?.name ?? '';
  /** Each line in rating points, measured by taking it away: a percentage says little under the court curve. */
  $: impact = baseTeam && complete ? synergyImpact(baseTeam, { players: lineupPlayers, roles: lineupRoles, starPlayerId, style, coachId }) : {};
  $: synergyTotal = baseTeam && synergized ? courtRatingDelta(baseTeam.power, synergized.power) : 0;
  $: packsLeft = state ? Math.max(0, state.packsToday.granted - state.packsToday.opened) : 0;

  function hydrateLineup(saved: SavedLineup | null) {
    if (!saved) {
      slots = [null, null, null, null, null];
      roles = [null, null, null, null, null];
      starPlayerId = null;
      coachId = null;
      style = 'balanced';
      mapPicks = [];
      return;
    }
    slots = saved.playerIds.map((id) => playerById.get(id) ?? null);
    roles = [...saved.roles];
    starPlayerId = saved.starPlayerId;
    coachId = saved.coachId ?? null;
    style = saved.style;
    mapPicks = saved.mapPreferences ? [...saved.mapPreferences] : [];
  }

  async function refresh() {
    try {
      state = await fetchCollection(serverUrl);
      // First load opens on the ACTIVE slot: the team that plays now.
      if (!slots.some(Boolean)) { activeTab = state?.activeSlot ?? 0; hydrateLineup(lineupAt(state, activeTab)); }
      // A restored page or stale draft must never keep a sold card in the editable lineup.
      const reconciled = reconcileLineupOwnership({
        playerIds: slots.map((player) => player?.id ?? null), roles, starPlayerId, coachId, mapPreferences: mapPicks
      }, new Set(state.players.map((item) => item.playerId)));
      slots = reconciled.playerIds.map((id) => id ? playerById.get(id) ?? null : null);
      roles = [...reconciled.roles];
      starPlayerId = reconciled.starPlayerId;
      coachId = reconciled.coachId;
      mapPicks = [...reconciled.mapPreferences];
    } catch (caught) { fail(caught); }
  }

  /** Switches the tab being edited; unsaved work is asked about, never silently dropped. */
  async function switchTab(index: number) {
    if (index === activeTab || index >= LINEUP_SLOTS_MAX) return;
    if (dirty && !await confirmDialog({ title: u('leaveTitle'), body: u('leaveBody'), confirmLabel: u('discard'), cancelLabel: t('cancel'), tone: 'danger' })) return;
    activeTab = index;
    hydrateLineup(lineupAt(state, index));
  }

  /** Buys the next locked slot (one-off charge per slot). */
  async function buySlot() {
    if (busy || unlockedSlots >= LINEUP_SLOTS_MAX) return;
    if (!await confirmDialog({ title: u('confirmBuy'), body: `${t('lineupSlotBuy')} · ${LINEUP_SLOT_PRICE.toLocaleString($language)} coins`, confirmLabel: t('buy'), cancelLabel: t('cancel') })) return;
    error = ''; busy = true;
    try { await buyLineupSlot(serverUrl); showToast(t('lineupSlotBought')); await refresh(); } catch (caught) { fail(caught); } finally { busy = false; }
  }

  /** Makes this tab's slot the one that plays (queue, solo and rooms take it). */
  async function useThisLineup() {
    if (busy || activeSlot === activeTab) return;
    if (dirty && !await persistLineup()) return;
    error = ''; busy = true;
    try { await setActiveLineup(serverUrl, activeTab); showToast(t('lineupInUseToast')); await refresh(); } catch (caught) { fail(caught); } finally { busy = false; }
  }

  /** Qual caixa da loja está abrindo (treme e levanta a tampa): a clicada, até o reveal terminar. O PackReveal então pula a caixa dele. */
  let openingCase: string | null = null;
  /** Descrição longa do boost: vive no "?" do card, não na cara dele. */
  let boostInfo = false;
  async function runReveal(open: () => Promise<PackOpened>, tier: PackTier, free = false, source: string = tier) {
    if (busy) return;
    // A Caixa Time cobra pela organização escolhida (15k/30k/50k): o diálogo tem que mostrar o MESMO preço que o servidor debita.
    const confirmPrice = tier === 'time' ? teamPackPrice : PACK_PRICES[tier];
    if (tier !== 'basic' && !free && !await confirmDialog({ title: u('confirmBuy'), body: t(PACK_LABEL[tier]) + ' · ' + confirmPrice.toLocaleString($language) + ' coins', confirmLabel: t('buy'), cancelLabel: t('cancel') })) return;
    error = ''; busy = true;
    openingCase = source;
    try {
      const result = await open();
      const packCounts = new Map<string, number>();
      for (const id of result.players) packCounts.set(id, (packCounts.get(id) ?? 0) + 1);
      const cards: RevealCard[] = result.players.flatMap((id): RevealCard[] => {
        const quantity = (quantityById.get(id) ?? 0) + (packCounts.get(id) ?? 0);
        const coach = collectionCoachById.get(id); if (coach) return [{ kind: 'coach', coach, quantity }];
        const player = playerById.get(id); return player ? [{ kind: 'player', player, quantity }] : [];
      });
      // The tier comes from the RESULT: the Major crate is chosen by the server (the oldest sealed run) and may
      // differ from what the card showed a moment before.
      reveal = { cards, duplicates: new Set(result.duplicates), coins: result.coinsFromDupes, tier: result.tier, key: Date.now(), done: false };
      await tick(); scrollTo(shopSection);
      await refresh();
    } catch (caught) { openingCase = null; fail(caught); } finally { busy = false; }
  }

  /** Caixa do Major: the oldest sealed run decides the tier (Prata/Ouro/Supremo/Global/Básica), never the client. */
  $: majorPackTier = state?.majorPackTier ?? null;
  async function openMajorCrate() {
    if (busy || !majorPackTier) return;
    await runReveal(() => openMajorPack(serverUrl), majorPackTier, true, 'major');
  }

  /** Aviso do Major: uma vez por CONTA neste navegador, marcado como visto NO MOMENTO em que aparece
   * (não quando fecha — assim F5 com o modal aberto não o traz de volta). A chave versionada (v1)
   * permite rearmar o aviso numa campanha futura; outra conta logada no mesmo navegador vê uma vez. */
  const MAJOR_NOTICE_KEY = 'cs13a0:major-pack-notice:v1';
  let majorNotice = false;
  const majorNoticeSeenFor = () => { try { return localStorage.getItem(MAJOR_NOTICE_KEY); } catch { return 'skip'; } };
  $: if (section === 'store' && $accountUser && state && state.majorPacks === 0 && majorNoticeSeenFor() !== $accountUser.id) {
    majorNotice = true;
    try { localStorage.setItem(MAJOR_NOTICE_KEY, $accountUser.id); } catch { /* storage optional */ }
  }
  function dismissMajorNotice(goPlay = false) {
    majorNotice = false;
    if (goPlay) void goto('/online');
  }

  const teaserPool = players.filter((_, index) => index % 7 === 0).map((player) => ({ id: player.id, avatar: (player.nickname ?? '?').slice(0, 2).toUpperCase(), title: player.nickname ?? player.id, subtitle: `${player.year ?? ''} · ${rarityOf(player)}` }));
  const coachTeamName = (coach: Coach) => teamById.get(coach.teamId)?.name ?? '';

  const PAYMENT_TEXT = {
    'pt-BR': { checking: 'Confirmando pagamento…', credited: 'Pagamento aprovado', waiting: 'Pagamento em análise · as coins caem sozinhas quando aprovar', failed: 'Pagamento não concluído' },
    en: { checking: 'Confirming payment…', credited: 'Payment approved', waiting: 'Payment under review · coins land by themselves once approved', failed: 'Payment not completed' },
    es: { checking: 'Confirmando pago…', credited: 'Pago aprobado', waiting: 'Pago en revisión · las coins llegan solas al aprobarse', failed: 'Pago no completado' }
  } as const;
  const paymentLanguage = () => ($language in PAYMENT_TEXT ? $language : 'pt-BR') as keyof typeof PAYMENT_TEXT;
  let confirmingPayment = false;

  /** Back from the checkout: asks the server to re-check this account's open purchases, a few times while the payment settles. */
  async function confirmPayment() {
    if (confirmingPayment) return;
    confirmingPayment = true;
    const text = PAYMENT_TEXT[paymentLanguage()];
    const before = state?.wallet ?? 0;
    showToast(text.checking, 'info');
    try {
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const result = await authFetch<{ credited: number; coins: number; pending: number }>(serverUrl, '/shop/reconcile', { method: 'POST', body: {} }).catch(() => null);
        await refresh();
        const gained = (state?.wallet ?? 0) - before;
        if ((result && result.credited > 0) || gained > 0) { showToast(`✓ ${text.credited} · +${Math.max(gained, result?.coins ?? 0).toLocaleString($language)} ${t('coins')}`); return; }
        if (result && result.pending === 0 && attempt > 0) break;
        await new Promise((resolve) => setTimeout(resolve, 6000));
      }
      showToast(text.waiting, 'info');
    } finally { confirmingPayment = false; }
  }

  async function sell(player: Player) {
    const confirmed = await confirmDialog({ title: `${t('sell')} ${player.nickname ?? player.id}?`, body: `+${sellValue(player).toLocaleString($language)} ${t('coins')} · ${player.year ?? ''} · ${rarityOf(player)}`, confirmLabel: t('sell'), cancelLabel: t('cancel'), tone: 'danger' });
    if (!confirmed) return;
    error = ''; busy = true;
    try { await sellCard(serverUrl, player.id); showToast(`+${sellValue(player)} ${t('coins')}`); await refresh(); } catch (caught) { fail(caught); } finally { busy = false; }
  }

  async function sellCoach(coach: Coach) {
    const confirmed = await confirmDialog({ title: `${t('sell')} ${coach.name}?`, body: `+${coachSellValue(coach).toLocaleString($language)} ${t('coins')} · COACH ${coach.year}`, confirmLabel: t('sell'), cancelLabel: t('cancel'), tone: 'danger' });
    if (!confirmed) return;
    error = ''; busy = true;
    try { await sellCard(serverUrl, coach.id); showToast(`+${coachSellValue(coach)} ${t('coins')}`); await refresh(); } catch (caught) { fail(caught); } finally { busy = false; }
  }

  function toggleQuickSell(cardId: string) {
    const maximum = sellableQuantity(quantityById.get(cardId) ?? 0, quickSellLocked.has(cardId));
    if (!maximum) { showToast(t('quickSellBlocked'), 'info'); return; }
    quickSellSelection = toggleQuickSellQuantity(quickSellSelection, cardId, maximum);
  }

  function cancelQuickSell() {
    quickSellMode = false;
    quickSellSelection = new Map();
  }

  async function confirmQuickSell() {
    if (!quickSellUnits) return;
    const body = t('quickSellConfirm').replace('{n}', String(quickSellUnits)).replace('{coins}', quickSellCoins.toLocaleString($language));
    if (!await confirmDialog({ title: t('quickSellConfirmTitle'), body, confirmLabel: t('sell'), cancelLabel: t('cancel'), tone: 'danger' })) return;
    const units = quickSellUnits;
    const coins = quickSellCoins;
    error = ''; busy = true;
    try {
      await sellCards(serverUrl, [...quickSellSelection].map(([cardId, quantity]) => ({ cardId, quantity })));
      cancelQuickSell();
      showToast(t('quickSellSuccess').replace('{n}', String(units)).replace('{coins}', coins.toLocaleString($language)));
      await refresh();
    } catch (caught) { fail(caught); await refresh(); } finally { busy = false; }
  }

  function addToLineup(player: Player) {
    if (lineupIds.has(player.id)) return;
    const index = slots.findIndex((slot) => !slot);
    if (index < 0) return;
    slots[index] = player;
    const eligible = eligibleRolesOf(player);
    roles[index] = eligible.includes(primaryRoleOf(player)) ? primaryRoleOf(player) : eligible[0] ?? 'rifler';
    slots = [...slots]; roles = [...roles];
    // Colocar carta é feedback leve: toast sem som + `pick`; `success` fica para salvar/comprar/vender.
    showToast(t('addToLineup'), 'info');
    playGameSound('pick');
  }

  // Team maps: three picks among the maps the five cards played in their years. Bans stay automatic (the team bans what
  // it knows least); in a manual room the player vetoes live, as before.
  let mapPicks: MapId[] = [];
  $: mapContributors = getLineupMapContributors(lineupPlayers, collectionTeams);
  $: defaultMaps = complete ? [...getDefaultMapSelection(lineupPlayers, collectionTeams)] : [];
  $: coachMaps = new Set<MapId>(activeCoach ? getActiveDutyMapsForYear(activeCoach.year) : []);
  $: mapsValid = mapPicks.length === 3 && isValidLineupMapSelection(mapPicks, lineupPlayers, collectionTeams);
  // Picks that stop making sense for a new five fall back to the default instead of blocking the save.
  $: if (complete && mapPicks.length && !mapPicks.every((mapId) => mapContributors[mapId]?.length)) mapPicks = [];
  $: effectiveMaps = mapsValid ? mapPicks : defaultMaps;
  function toggleMap(mapId: MapId) {
    const current = mapPicks.length ? mapPicks : [];
    mapPicks = current.includes(mapId) ? current.filter((item) => item !== mapId) : current.length >= 3 ? current : [...current, mapId];
  }

  /** Fast swap: a card waiting for the slot it takes. */
  let swapIn: Player | null = null;
  const roleFor = (player: Player): CollectionSlotRole => { const eligible = eligibleRolesOf(player); return eligible.includes(primaryRoleOf(player)) ? primaryRoleOf(player) : eligible[0] ?? 'rifler'; };

  function startSwap(player: Player) {
    swapIn = player;
  }

  /** Puts the waiting card in this slot; it keeps the slot's role when it can play it, so the team shape survives the swap. */
  function swapInto(index: number) {
    if (!swapIn) return;
    const leaving = slots[index];
    if (leaving?.id === starPlayerId) starPlayerId = null;
    const keptRole = roles[index];
    slots[index] = swapIn;
    roles[index] = keptRole && eligibleRolesOf(swapIn).includes(keptRole) ? keptRole : roleFor(swapIn);
    slots = [...slots]; roles = [...roles];
    showToast(`${swapIn.nickname ?? swapIn.id} ⇄ ${leaving?.nickname ?? '—'}`, 'info');
    playGameSound('pick');
    swapIn = null;
  }

  function removeFromLineup(index: number) {
    if (slots[index]?.id === starPlayerId) starPlayerId = null;
    slots[index] = null; roles[index] = null;
    slots = [...slots]; roles = [...roles];
  }

  async function persistLineup() {
    if (!complete || busy) { error = t('lineupIncomplete'); return false; }
    error = ''; busy = true;
    try {
      await saveLineup(serverUrl, { playerIds: lineupPlayers.map((player) => player.id), roles: lineupRoles, starPlayerId, coachId, style, mapPreferences: mapsValid ? mapPicks : null }, activeTab);
      showToast(t('lineupSaved'));
      await refresh();
      hydrateLineup(lineupAt(state, activeTab));
      return true;
    } catch (caught) { fail(caught); return false; } finally { busy = false; }
  }

  onMount(async () => {
    try {
      await loadAccount(serverUrl);
      if ($accountUser) { await refresh(); loadedLineup = true; if (section === 'store') void refreshBoost(serverUrl); }
      const payment = new URLSearchParams(window.location.search).get('pagamento');
      if (payment && section === 'team') { allowLeave = true; await goto('/online/store?pagamento=' + encodeURIComponent(payment), { replaceState: true }); return; }
      if (payment) {
        // The query string is only a hint of where the buyer came from: the server re-checks the payment itself.
        history.replaceState(null, '', window.location.pathname);
        if ($accountUser && payment !== 'falhou') void confirmPayment(); else showToast(PAYMENT_TEXT[paymentLanguage()].failed, 'error');
      }
    } catch (caught) { fail(caught); } finally { loading = false; }
  });

  // Boost de farm: item consumível da loja — cada um resolve 10 majors solo instantâneas (zero pontos).
  async function buyBoost(quantity: number) {
    if (busy) return;
    if (!await confirmDialog({ title: t('boostTitle'), body: `${t('buy')} ${quantity} × ${BOOST_ITEM_PRICE.toLocaleString($language)} coins`, confirmLabel: t('buy'), cancelLabel: t('cancel') })) return;
    error = ''; busy = true;
    try {
      const result = await buyBoostItems(serverUrl, quantity);
      showToast(`+${quantity} ${t('boostTitle')} · ${t('boostStock').replace('{n}', String(result.stock))}`);
    } catch (caught) { fail(caught); } finally { busy = false; }
  }
</script>

<svelte:head>
  <title>{section === 'store' ? 'Store' : t('myTeam')} · cs13a0</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<PageLayout wide language={$language} theme={$theme} onLanguage={(value) => $language = value} onTheme={() => $theme = $theme === 'dark' ? 'light' : 'dark'}>
  <section class="collection">
    {#if error}<p class="online-error inline-error" role="alert"><span>{error}</span>{#if !state && !loading}<button class="secondary small" type="button" on:click={() => refresh()}>{u('retry')}</button>{:else}<button class="ghost small" type="button" on:click={() => error = ''}>×</button>{/if}</p>{/if}
    <header class="screen-header centered">
      <span class="eyebrow">ONLINE · {t('collection').toUpperCase()}</span>
      <h1>{section === 'store' ? 'Store' : t('myTeam')}</h1>
      <p>{section === 'store' ? u('storeHint') : u('teamHint')}</p>
    </header>

    {#if !isOnlineEnabled()}
      <section class="panel box"><p>{t('accountsDisabled')}</p></section>
    {:else if loading}
      <section class="panel box" aria-busy="true"><p role="status">{u('loading')}</p></section>
    {:else if !$accountUser}
      <section class="panel box"><p>{t('loginFirst')}</p><a class="primary link" href={section === 'store' ? '/online/conta?next=/online/store' : '/online/conta?next=/online/colecao'}>{t('goAccount')}</a></section>
    {:else if state}

      {#if section === 'store'}<StoreNav language={$language} />
      <!-- Caixa do Major: prêmio da run em andamento — o topo da Store é DELE, antes até do BuyCoins. Só existe
           quando há caixa selada (sem major em casa, a seção inteira some). A escada de colocações virou dica do ⓘ. -->
      {#if (state.majorPacks ?? 0) > 0}
        <article class="pack premium major-pack {majorPackTier ?? ''}" class:sealed={!majorPackTier}>
          <PackOdds tier={majorPackTier ?? 'global'} title={t(majorPackTier ? PACK_LABEL[majorPackTier] : 'packGlobal')} labels={oddsLabels} hint={majorLadderHint} />
          <div class="major-case">
            <PackCase tier={majorPackTier ?? 'basic'} size="lg" label={majorPackTier ? t(PACK_LABEL[majorPackTier]) : 'MAJOR'} opening={openingCase === 'major'} />
            {#if majorPackTier}
              <button class="primary" type="button" disabled={busy} on:click={openMajorCrate}>{t('openPack')}</button>
            {/if}
          </div>
          <div class="premium-info">
            <strong>{t('majorPack')}</strong>
            <small>{majorPackTier ? `${t(PACK_LABEL[majorPackTier])} · ${t('majorPackReady')}` : t('majorPackEmpty')}</small>
          </div>
        </article>
      {/if}
      <BuyCoins {serverUrl} language={$language} />{:else}
      <div class="team-links"><button class="primary" type="button" disabled={!complete || busy} on:click={saveAndPlay}>{dirty ? u('savePlay') : t('playOnline')}</button><button class="secondary" type="button" on:click={() => scrollTo(cardsSection)}>{t('myCards')}</button></div>{/if}
      <div class="columns">
        {#if section === 'store'}
        <section class="panel shop" bind:this={shopTop}>
          <div class="section-heading"><div><span class="eyebrow">{t('shop').toUpperCase()}</span><h2>{t('shop')}</h2></div></div>
          <PromosPanel {serverUrl} language={$language} wallet={state.wallet} {busy} onBought={() => refresh()} />
          <article class="pack basic daily-pack">
              <PackOdds tier="basic" title={t('packBasic')} labels={oddsLabels} />
              <PackCase tier="basic" label={t('packBasic')} opening={openingCase === 'basic'} />
              <div class="daily-info"><strong>{t('packBasic')}</strong>
              <small>{packsLeft}/{state.packsToday.granted} · {t('packsToday').toLowerCase()}</small></div>
              <button class="primary" type="button" disabled={busy || packsLeft <= 0} on:click={() => runReveal(() => openDailyPack(serverUrl), 'basic')}>{packsLeft > 0 ? t('openPack') : t('noPacksLeft')}</button>
            </article>
          <div class="shop-grid">
            {#each ['prata', 'ouro'] as name}
              {@const tier = name as 'prata' | 'ouro'}
              <article class="pack {tier}">
                <PackOdds {tier} title={t(PACK_LABEL[tier])} labels={oddsLabels} />
                <PackCase {tier} label={t(PACK_LABEL[tier])} opening={openingCase === tier} />
                <strong>{t(PACK_LABEL[tier])}</strong>
                {#if state.freePacks?.[tier]}
                  <span class="price">{t('free')}</span>
                  <button class="secondary" type="button" disabled={busy} on:click={() => runReveal(() => openFreePack(serverUrl, tier), tier, true)}>{t('openPack')}</button>
                {:else}
                  <span class="price"><i></i>{PACK_PRICES[tier].toLocaleString($language)}</span>
                  <button class="secondary" type="button" disabled={busy || state.wallet < PACK_PRICES[tier]} on:click={() => runReveal(() => buyPack(serverUrl, tier), tier)}>{t('buy')}</button>
                {/if}
              </article>
            {/each}
            <article class="pack funcao">
              <PackOdds tier="funcao" title={t('packFuncao')} labels={oddsLabels} />
              <PackCase tier="funcao" label={getRoleLabel(functionPackRole)} opening={openingCase === 'funcao'} />
              <strong>{t('packFuncao')}</strong>
              <span class="price"><i></i>{PACK_PRICES.funcao.toLocaleString($language)}</span>
              <PackSelect value={functionPackRole} options={ROLES.map((role) => ({ key: role, name: getRoleLabel(role), caption: t('packFuncao') }))} label={t('packFuncaoHint')} searchLabel={t('search')} emptyLabel={t('selectNoResults')} tone="function" disabled={busy} onSelect={(role) => functionPackRole = role as LineupSlotRole} />
              <button class="secondary" type="button" disabled={busy || state.wallet < PACK_PRICES.funcao} on:click={() => runReveal(() => buyPack(serverUrl, 'funcao', undefined, functionPackRole), 'funcao')}>{t('buy')}</button>
            </article>
            <article class="pack coach">
              <PackOdds tier="coach" title={t('packCoach')} labels={oddsLabels} hint={t('packCoachHint')} />
              <PackCase tier="coach" label={t('packCoach')} opening={openingCase === 'coach'} />
              <strong>{t('packCoach')}</strong>
              <span class="price"><i></i>{PACK_PRICES.coach.toLocaleString($language)}</span>
              <button class="secondary" type="button" disabled={busy || state.wallet < PACK_PRICES.coach} on:click={() => runReveal(() => buyPack(serverUrl, 'coach'), 'coach')}>{t('buy')}</button>
            </article>
            <article class="pack time team-{selectedPackOrganization?.rarity ?? 'standard'}">
              <PackOdds tier="time" title={t('packTime')} labels={oddsLabels} />
              <PackCase tier="time" label={selectedPackOrganization?.name ?? t('packTime')} opening={openingCase === 'time'} />
              <strong>{t('packTime')}</strong>
              <span class="price"><i></i>{teamPackPrice.toLocaleString($language)} · {selectedPackOrganization ? teamPackRarityLabel(selectedPackOrganization.rarity) : ''}</span>
              <TeamPackSelect bind:value={teamPackOrganization} label={t('packTimeHint')} searchLabel={t('search')} emptyLabel={t('noResults')} rarityLabel={teamPackRarityLabel} disabled={busy} />
              <button class="secondary" type="button" disabled={busy || !teamPackOrganization || state.wallet < teamPackPrice} on:click={() => runReveal(() => buyPack(serverUrl, 'time', undefined, undefined, teamPackOrganization), 'time')}>{t('buy')}</button>
            </article>
            <article class="pack era">
              <PackOdds tier="era" title={t('packEra')} labels={oddsLabels} />
              <PackCase tier="era" label={String(eraYear)} opening={openingCase === 'era'} />
              <strong>{t('packEra')}</strong>
              <span class="price"><i></i>{PACK_PRICES.era.toLocaleString($language)}</span>
              <PackSelect value={eraYear} options={YEARS.map((year) => ({ key: year, name: String(year), caption: t('packEra') }))} label={t('packEraHint')} searchLabel={t('search')} emptyLabel={t('selectNoResults')} tone="era" disabled={busy} onSelect={(year) => eraYear = Number(year)} />
              <button class="secondary" type="button" disabled={busy || state.wallet < PACK_PRICES.era} on:click={() => runReveal(() => buyPack(serverUrl, 'era', eraYear), 'era')}>{t('buy')}</button>
            </article>
          </div>
          <!-- Consumíveis: itens de uso, não caixas — o boost mora aqui, fora do grid de packs, compacto (~110px no
               celular, uma linha no desktop): preço/estoque na meta, botões embaixo no celular. A descrição longa fica no "?" . -->
          <h3 class="subhead consumables-head">{t('consumables').toUpperCase()}</h3>
          <article class="consumable boost-item">
            <div class="boost-glyph" aria-hidden="true">
              <svg viewBox="0 0 24 24" role="img"><path d="M13 2 3 14h7l-1 8 12-14h-8l0-6z" /></svg>
              <b>×{BOOST_RUNS_PER_ITEM}</b>
            </div>
            <div class="boost-info">
              <strong>{t('boostTitle')}</strong>
              <span class="boost-meta">
                <i class="coin" aria-hidden="true"></i><b>{BOOST_ITEM_PRICE.toLocaleString($language)}</b>
                <em>· {t('boostStock').replace('{n}', String($boostStore?.stock ?? 0))}{#if $boostStore} · {$boostStore.runsToday}/{$boostStore.dailyCap} hoje{/if}</em>
              </span>
            </div>
            <div class="boost-buy">
              <button class="secondary" type="button" disabled={busy || state.wallet < BOOST_ITEM_PRICE} on:click={() => void buyBoost(1)}>{t('buy')} 1</button>
              <button class="secondary" type="button" disabled={busy || state.wallet < BOOST_ITEM_PRICE * 5} on:click={() => void buyBoost(5)}>{t('buy')} 5</button>
            </div>
            <button class="info-btn" type="button" aria-expanded={boostInfo} aria-label={t('boostTitle')} on:click={() => boostInfo = !boostInfo}>?</button>
            {#if boostInfo}<p class="boost-hint-info">{t('boostHint')} {t('boostNoPoints')}</p>{/if}
          </article>
          <h3 class="subhead premium-head">{t('premium').toUpperCase()}</h3>
          <div class="premium-grid">
            {#each ['diamante', 'icone'] as name}
              {@const tier = name as 'diamante' | 'icone'}
              <article class="pack premium {tier}">
                <PackOdds {tier} title={t(PACK_LABEL[tier])} labels={oddsLabels} hint={t(tier === 'icone' ? 'packIconeHint' : 'packDiamanteHint')} />
                <PackCase {tier} size="lg" label={t(PACK_LABEL[tier])} opening={openingCase === tier} />
                <div class="premium-info">
                  <strong>{t(PACK_LABEL[tier])}</strong>
                  <span class="price"><i></i>{PACK_PRICES[tier].toLocaleString($language)}</span>
                  <button class="primary" type="button" disabled={busy || state.wallet < PACK_PRICES[tier]} on:click={() => runReveal(() => buyPack(serverUrl, tier), tier)}>{t('buy')}</button>
                </div>
              </article>
            {/each}
          </div>
          {#if reveal}
            <div bind:this={shopSection}>
              {#key reveal.key}
                <PackReveal cards={reveal.cards} duplicates={reveal.duplicates} tier={reveal.tier} caseLabel={reveal.tier === 'era' ? String(eraYear) : reveal.tier === 'funcao' ? getRoleLabel(functionPackRole) : reveal.tier === 'time' ? selectedPackOrganization?.name ?? t('packTime') : t(PACK_LABEL[reveal.tier])} language={$language}
                  labels={{ fresh: t('newCard'), duplicate: t('duplicateCard'), skip: t('skipReveal'), rolling: t('revealing') }} teasers={teaserPool} playerTeam={teamNameOf} coachTeam={coachTeamName}
                  caseAlreadyOpened={openingCase !== null}
                  onOpen={(selected) => detailsPlayer = selected} onDone={() => { if (reveal) reveal = { ...reveal, done: true }; openingCase = null; }} />
              {/key}
              {#if reveal.done && reveal.coins > 0}<p class="note dupes">{reveal.duplicates.size} {t('dupesToCoins')} +{reveal.coins.toLocaleString($language)} {t('coins')}</p>{/if}
            </div>
          {/if}
        </section>

        {:else}
        <section class="panel team" bind:this={teamSection}>
          <div class="section-heading"><div><span class="eyebrow">{t('myTeam').toUpperCase()}</span><h2>{t('myTeam')}</h2></div>{#if preview}<strong class="power">{t('power')} <AnimatedNumber value={courtRating(preview.power)} language={$language} />
            <!-- O poder que joga é o do time SALVO: sem este aviso, o jogador lê 98 na tela e vê 92 na partida. -->
            {#if dirty && savedTeam}{@const [unsavedBefore, unsavedAfter] = t('unsavedPower').split('{n}')}<em class="unsaved" out:fade={{ duration: reducedMotion ? 0 : 150 }}>{unsavedBefore}<AnimatedNumber value={courtRating(savedTeam.power)} language={$language} />{unsavedAfter ?? ''}</em>{/if}</strong>{/if}</div>
          <!-- Lineup slots: two free, the rest bought once. Each tab is an independent team; the game plays the active one. -->
          <div class="lineup-tabs" role="tablist" aria-label={t('lineupSlots')}>
            {#each Array(LINEUP_SLOTS_MAX) as _, index}
              {#if index < unlockedSlots}
                <button type="button" role="tab" aria-selected={activeTab === index} class:active={activeTab === index} on:click={() => switchTab(index)}>
                  <b>{index + 1}</b>
                  {#if activeSlot === index}<em class="in-use">{t('lineupInUse')}</em>{/if}
                  {#if !lineupAt(state, index)}<small>{t('lineupEmptyTab')}</small>{/if}
                </button>
              {:else}
                <button type="button" class="locked" disabled={busy || state.wallet < LINEUP_SLOT_PRICE} title={`${t('lineupSlotBuy')} · ${LINEUP_SLOT_PRICE.toLocaleString($language)} coins`} on:click={() => buySlot()}>
                  🔒 {index + 1} · {LINEUP_SLOT_PRICE.toLocaleString($language)}
                </button>
              {/if}
            {/each}
            {#if activeSlot !== activeTab && (savedLineup || complete)}
              <button type="button" class="use-here" disabled={busy || (!complete && !savedLineup)} on:click={() => useThisLineup()}>{t('useLineup')}</button>
            {/if}
          </div>
          {#if swapIn}<p class="swap-banner" role="status"><span>⇄ {t('swapChoose')} <b>{swapIn.nickname ?? swapIn.id}</b></span><button class="ghost small" type="button" on:click={() => swapIn = null}>{t('cancel')}</button></p>{/if}
          <div class="slots-stage">
          {#key activeTab}
          <div class="slots" in:slotsSwap out:slotsSwap={{ out: true }}>
            {#each slots as slot, index}
              <div class="slot" class:filled={Boolean(slot)}>
                {#if slot}
                  <div class="slot-desk">
                    <CollectionCard player={slot} teamName={teamNameOf(slot)} language={$language} compact inLineup star={slot.id === starPlayerId && starOk} effect={effects[slot.id] ?? null}>
                      <button class="ghost small" type="button" class:active={slot.id === starPlayerId} on:click={() => starPlayerId = starPlayerId === slot.id ? null : slot.id}>★ {t('star')}</button>
                      <button class="ghost small" type="button" on:click={() => removeFromLineup(index)}>{t('removeFromLineup')}</button>
                    </CollectionCard>
                  </div>
                  <!-- Phone: one compact row per slot (mini card left, actions right). -->
                  <div class="slot-row">
                    <MiniCard id={slot.id} language={$language} layout="row" star={slot.id === starPlayerId && starOk} onClick={() => detailsPlayer = slot} />
                    <div class="row-actions">
                      <StyledSelect ariaLabel={t('role')} options={roleOptionsOf(slot)} value={roles[index] ?? ''} onSelect={(next) => { roles[index] = next as CollectionSlotRole; roles = [...roles]; }} />
                      <div class="row-buttons">
                        <button class="icon" type="button" class:active={slot.id === starPlayerId} aria-pressed={slot.id === starPlayerId} aria-label={`${t('star')}: ${slot.nickname ?? slot.id}`} title={t('star')} on:click={() => starPlayerId = starPlayerId === slot.id ? null : slot.id}>★</button>
                        <button class="icon" type="button" aria-label={`${u('replace')}: ${slot.nickname ?? slot.id}`} title={u('replace')} on:click={() => openSlot(index)}>⇄</button>
                        <button class="icon" type="button" aria-label={`${t('removeFromLineup')}: ${slot.nickname ?? slot.id}`} title={t('removeFromLineup')} on:click={() => removeFromLineup(index)}>✕</button>
                      </div>
                    </div>
                  </div>
                  {#if swapIn}<button class="primary small swap-here" type="button" on:click={() => swapInto(index)}>{t('swapHere')} {slot.nickname ?? slot.id}</button>{/if}
                  <div class="slot-desk">
                    <button class="secondary small" type="button" on:click={() => openSlot(index)}>{u('replace')}</button>
                    <StyledSelect label={t('role')} options={roleOptionsOf(slot)} value={roles[index] ?? ''} onSelect={(next) => { roles[index] = next as CollectionSlotRole; roles = [...roles]; }} />
                  </div>
                  <p class="slot-notes">
                    {#if slot.id === starPlayerId}<span class={starOk ? 'gold' : 'bad'}>★ {starOk ? t('noteStarOn') : starRoleBlocked ? t('starRoleBlocked') : t('noteStarOff')}</span>{/if}
                  </p>
                {:else}
                  {#if swapIn}<button class="primary small swap-here" type="button" on:click={() => swapInto(index)}>{t('swapHere')}</button>{/if}
                  <button type="button" class="empty" on:click={() => openSlot(index)}>+ {u('chooseCard')}</button>
                {/if}
              </div>
            {/each}
          </div>
          {/key}
          </div>
          <p class="note">{t('starHint')}</p>
          {#if starPlayerId && complete && !starOk}<p class="warn">{starRoleBlocked ? t('starRoleBlocked') : t('starInactive')}</p>{/if}

          <div class="details">
            <div class="detail-box coach-slot">
              <span class="label">COACH · {t('coachBonus')}</span>
              {#if activeCoach}
                <div class="slot-desk">
                  <CoachCard coach={activeCoach} teamName={coachTeamName(activeCoach)} active affinity={coachBonus > 0}>
                    <button class="ghost small" type="button" on:click={() => coachId = null}>{t('removeFromLineup')}</button>
                    {#if (quantityById.get(activeCoach.id) ?? 1) > 1}<button class="ghost small" type="button" disabled={busy} on:click={() => sellCoach(activeCoach)}>{t('sell')} · {coachSellValue(activeCoach)}</button>{/if}
                  </CoachCard>
                </div>
                <div class="slot-row coach-row">
                  <MiniCard id={activeCoach.id} language={$language} layout="row" />
                  <button class="icon" type="button" aria-label={`${t('removeFromLineup')}: ${activeCoach.name}`} title={t('removeFromLineup')} on:click={() => coachId = null}>✕</button>
                </div>
                {#if preview && synergized}
                  <ul class="stat-list">
                    <li><span>{t('power')}</span><b class:up={preview.power > synergized.power}>{signed(courtRatingDelta(synergized.power, preview.power))}</b></li>
                    {#if coachBonus > 0}<li><span>{t('coachAffinity')}</span><b class="up">+{(coachBonus * 100).toFixed(2)}%</b></li>{/if}
                    <li><span>{t('mentalStat')}</span><b>{preview.mental - synergized.mental >= 0 ? '+' : ''}{(preview.mental - synergized.mental).toFixed(1)}</b></li>
                    <li><span>{t('consistencyStat')}</span><b>{(preview.consistency ?? 0) - (synergized.consistency ?? 0) >= 0 ? '+' : ''}{((preview.consistency ?? 0) - (synergized.consistency ?? 0)).toFixed(1)}</b></li>
                  </ul>
                {/if}
              {:else if ownedCoaches.length}
                <StyledSelect options={coachOptions} value={coachId ?? ''} onSelect={(next) => coachId = next || null} />
                <p class="note">{t('noCoachBonus')}</p>
              {:else}
                <p class="note">{t('noCoach')}</p>
              {/if}
              {#if complete}
                <details class="maps-acc">
                  <summary><span>{t('teamMaps')}</span><b>{effectiveMaps.map((mapId) => MAP_NAMES[mapId]).join(' · ')}</b><em>{mapPicks.length ? '' : 'auto'}</em></summary>
                  <div class="map-grid">
                    {#each ACTIVE_DUTY_MAPS.filter((mapId) => (mapContributors[mapId]?.length ?? 0) > 0) as mapId}
                      {@const count = mapContributors[mapId].length}
                      {@const chosen = (mapPicks.length ? mapPicks : effectiveMaps).includes(mapId)}
                      <button type="button" class="map" class:chosen disabled={!chosen && mapPicks.length >= 3} on:click={() => toggleMap(mapId)} title={mapContributors[mapId].map((player) => player.nickname).join(', ')}>{#if mapImageSrc(mapId)}<img src={mapImageSrc(mapId)} alt="" width="28" height="16" loading="lazy" decoding="async" />{/if}{MAP_NAMES[mapId]} <small>{count}/5{#if coachMaps.has(mapId)} · C{/if}</small></button>
                    {/each}
                  </div>
                  <p class="note">{mapPicks.length === 0 ? t('teamMapsAuto') : mapsValid ? t('teamMapsHint') : t('teamMapsPick')}</p>
                  {#if mapPicks.length}<button class="ghost small" type="button" on:click={() => mapPicks = []}>{t('teamMapsReset')}</button>{/if}
                </details>
              {/if}
            </div>

            <div class="detail-box">
              <span class="label with-info">{t('style')}<button type="button" class="info-btn" aria-expanded={stylesHelp} aria-label={t('style')} title="?" on:click={() => stylesHelp = !stylesHelp}>?</button></span>
              <!-- Seis estilos: duas linhas de três (o grid de coluna única do app.css cortava o EQUIILIBRADO). -->
              <div class="segmented-control styles-grid">{#each ORG_STYLES as option}<button type="button" class:active={style === option} on:click={() => style = option}>{gameT(option)}</button>{/each}</div>
              {#if stylesHelp}
                <ul class="styles-help">
                  {#each ORG_STYLES as option}
                    <li class:active={style === option}><b>{gameT(option)}</b> — {gameT(`${option}Desc` as Parameters<typeof gameT>[0])} <em>{t(`styleReq_${option}` as Parameters<typeof t>[0])}</em></li>
                  {/each}
                </ul>
              {/if}
              <p class="note" class:warn={complete && !readyStyle}>{t(`styleReq_${style}` as Parameters<typeof t>[0])}</p>
              <span class="label">{t('synergy')}</span>
              {#if synergy.length}
                <ul class="synergy">
                  {#each synergy as line (line.key)}
                    {@const theme = line.key.startsWith('theme_') ? themes.find((item) => item.key === line.key) : undefined}
                    {@const bad = line.power < 0 || line.court < 0 || line.mental < 0 || line.consistency < 0 || line.key.endsWith('_off')}
                    <li class:up={!bad && (line.power > 0 || line.mental > 0 || line.clutch > 0)} class:down={bad}>
                      <span>{bad ? '▼' : '▲'} {line.key.startsWith('theme_') ? themeTitle(line.key, theme) + themeLabel(line.key, theme) : t(`syn_${line.key}` as Parameters<typeof t>[0])}</span>
                      <b>{line.power || line.court ? `${signed(impact[line.key] ?? 0)} ${t('ratingPoints')}` : ''}{line.mental ? ` ${line.mental > 0 ? '+' : ''}${line.mental} mental` : ''}{line.clutch ? ` +${line.clutch} clutch` : ''}{line.consistency ? ` ${line.consistency} cons.` : ''}</b>
                    </li>
                  {/each}
                  <li class="total"><span>{t('synergy')}</span><b>{signed(synergyTotal)} {t('ratingPoints')}</b></li>
                </ul>
              {:else}
                <p class="note">{t('lineupIncomplete')}</p>
              {/if}
            </div>

            <div class="detail-box">
              <span class="label">{t('teamStats')}</span>
              {#if baseTeam && synergized && preview}
                <ul class="stat-list">
                  <li><span>Base</span><b>{fmt(baseTeam.power)}</b></li>
                  <li><span>+ {t('synergy')}</span><b class:up={synergized.power > baseTeam.power}>{fmt(synergized.power)}</b></li>
                  <li><span>+ COACH</span><b class:up={preview.power > synergized.power}>{fmt(preview.power)}</b></li>
                  <li class="final"><span>{t('power')}</span><b>{fmt(preview.power)}</b></li>
                  <li><span>{t('mentalStat')}</span><b>{preview.mental.toFixed(1)}</b></li>
                  <li><span>{t('clutchStat')}</span><b>{preview.clutch.toFixed(1)}</b></li>
                  <li><span>{t('consistencyStat')}</span><b>{(preview.consistency ?? 0).toFixed(1)}</b></li>
                </ul>
              {:else}
                <p class="note">{t('lineupIncomplete')}</p>
              {/if}
              {#if comparison.length}
                <div class="compare-block" out:fade={{ duration: reducedMotion ? 0 : 150 }}>
                <span class="label">{t('compareTitle')}</span>
                <ul class="stat-list compare">
                  {#each comparison as row}
                    {@const delta = row.after - row.before}
                    <li><span>{row.label}</span><b>{row.before.toFixed(row.digits)} → {row.after.toFixed(row.digits)} <em class:up={delta > 0} class:down={delta < 0}>{delta > 0 ? '+' : ''}{delta.toFixed(row.digits)}</em></b></li>
                  {/each}
                  {#if leavingPlayers.length}<li><span>{t('compareOut')}</span><b class="down">{leavingPlayers.map((player) => player.nickname ?? player.id).join(', ')}</b></li>{/if}
                  {#if joiningPlayers.length}<li><span>{t('compareIn')}</span><b class="up">{joiningPlayers.map((player) => player.nickname ?? player.id).join(', ')}</b></li>{/if}
                </ul>
                </div>
              {/if}
              <button class="primary" type="button" disabled={busy || !complete} on:click={() => persistLineup()}>{t('saveLineup')}</button>
            </div>
          </div>
        </section>
        {/if}
      </div>

      {#if section !== 'store'}
      <section class="panel cards" class:quick-selling={quickSellMode} bind:this={cardsSection}>
        <div class="section-heading"><div><span class="eyebrow">{t('myCards').toUpperCase()}</span><h2>{t('myCards')} <small>{visible.length}/{owned.length}</small></h2></div><button class={quickSellMode ? 'secondary small' : 'ghost small'} type="button" disabled={busy} on:click={() => quickSellMode ? cancelQuickSell() : quickSellMode = true}>{quickSellMode ? t('cancel') : t('quickSell')}</button></div>
        <div class="filters">
          <label><span>{t('search')}</span><input bind:value={query} /></label>
          <StyledSelect label={u('team')} options={cardTeamOptions} value={filterTeam} onSelect={(next) => filterTeam = next} />
          <StyledSelect label={t('filterCountry')} options={countryOptions} value={filterCountry} onSelect={(next) => filterCountry = next} />
          <StyledSelect label={t('filterYear')} options={yearOptions} value={filterYear} onSelect={(next) => filterYear = next} />
          <StyledSelect label={t('filterRole')} options={roleFilterOptions} value={filterRole} onSelect={(next) => filterRole = next} />
          <StyledSelect label={t('filterRarity')} options={rarityOptions} value={filterRarity} onSelect={(next) => filterRarity = next} />
          {#if filtersOn}<button class="ghost small clear-filters" type="button" on:click={clearFilters}>{u('clear')}</button>{/if}
        </div>
        {#if visibleCoaches.length}
          <h3 class="subhead">COACHES <small>{visibleCoaches.length}</small></h3>
          <div class="player-grid">
            {#each visibleCoaches as coach (coach.id)}
              <CoachCard {coach} teamName={coachTeamName(coach)} active={coach.id === coachId} quantity={quantityById.get(coach.id) ?? 1} selectable={quickSellMode} selectedQuantity={quickSellSelection.get(coach.id) ?? 0} selectionDisabled={quickSellMode && sellableQuantity(quantityById.get(coach.id) ?? 0, quickSellLocked.has(coach.id)) === 0} selectionLabel={t('quickSellBlocked')} onOpen={quickSellMode ? (selected) => toggleQuickSell(selected.id) : null}>
                {#if coach.id === coachId}
                  <button class="ghost small" type="button" on:click={() => coachId = null}>{t('removeFromLineup')}</button>
                  {#if (quantityById.get(coach.id) ?? 1) > 1}<button class="ghost small" type="button" disabled={busy} on:click={() => sellCoach(coach)}>{t('sell')} · {coachSellValue(coach)}</button>{/if}
                {:else}
                  <button class="ghost small" type="button" on:click={() => { coachId = coach.id; scrollTo(teamSection); }}>{t('addToLineup')}</button>
                  {#if sellLockedIds.has(coach.id)}
                    <span class="sell-locked" title={t('sellLockedTitle')}>{t('sellLockedHint')}</span>
                  {:else}
                    <button class="ghost small" type="button" disabled={busy} on:click={() => sellCoach(coach)}>{t('sell')} · {coachSellValue(coach)}</button>
                  {/if}
                {/if}
              </CoachCard>
            {/each}
          </div>
          <h3 class="subhead">{t('myCards').toUpperCase()}</h3>
        {/if}
        {#if !visible.length}
          <p class="note">{u('noCards')}</p>{#if filtersOn}<button class="secondary" type="button" on:click={clearFilters}>{u('clear')}</button>{:else}<a class="secondary link" href="/online/store">Store →</a>{/if}
        {:else}
          <!-- Phone: four dense cards per row; the footer buttons hide and the same actions open in the card sheet. -->
          <div class="player-grid dense-grid">
            {#each visible as player (player.id)}
              <CollectionCard {player} dense teamName={teamNameOf(player)} language={$language} quantity={quantityById.get(player.id) ?? 1} inLineup={lineupIds.has(player.id)} star={player.id === starPlayerId && starOk} effect={effects[player.id] ?? null} selectable={quickSellMode} selectedQuantity={quickSellSelection.get(player.id) ?? 0} selectionDisabled={quickSellMode && sellableQuantity(quantityById.get(player.id) ?? 0, quickSellLocked.has(player.id)) === 0} selectionLabel={t('quickSellBlocked')} onOpen={(selected) => quickSellMode ? toggleQuickSell(selected.id) : detailsPlayer = selected}>
                {#if lineupIds.has(player.id)}
                  <button class="ghost small" type="button" on:click={() => removeFromLineup(slots.findIndex((slot) => slot?.id === player.id))}>{t('removeFromLineup')}</button>
                  {#if (quantityById.get(player.id) ?? 1) > 1}<button class="ghost small" type="button" disabled={busy} on:click={() => sell(player)}>{t('sell')} · {sellValue(player)}</button>{/if}
                {:else}
                  {#if slots.every(Boolean)}
                    <button class="ghost small" type="button" disabled={busy} on:click={() => startSwap(player)}>⇄ {t('swap')}</button>
                  {:else}
                    <button class="ghost small" type="button" disabled={busy} on:click={() => addToLineup(player)}>{t('addToLineup')}</button>
                  {/if}
                  {#if sellLockedIds.has(player.id)}
                    <span class="sell-locked" title={t('sellLockedTitle')}>{t('sellLockedHint')}</span>
                  {:else}
                    <button class="ghost small" type="button" disabled={busy} on:click={() => sell(player)}>{t('sell')} · {sellValue(player)}</button>
                  {/if}
                {/if}
              </CollectionCard>
            {/each}
          </div>
        {/if}
      </section>
      {/if}
    {/if}
    {#if section === 'team' && state && dirty && !quickSellMode}
      <div class="save-bar" out:fade={{ duration: reducedMotion ? 0 : 150 }}><span>{complete ? u('unsaved') : u('remaining')}</span><button type="button" class="primary" disabled={busy || !complete} on:click={() => persistLineup()}>{busy ? u('saving') : t('saveLineup')}</button></div>
    {/if}
    {#if quickSellMode}
      <div class="quick-sell-bar" role="region" aria-label={t('quickSell')}>
        <button class="ghost" type="button" disabled={busy} on:click={cancelQuickSell}>{t('cancel')}</button>
        <strong>{quickSellUnits} {t('myCards').toLowerCase()} <span>{quickSellCoins.toLocaleString($language)} {t('coins')}</span></strong>
        <button class="primary" type="button" disabled={busy || quickSellUnits === 0} on:click={confirmQuickSell}>{busy ? u('saving') : t('sell')}</button>
      </div>
    {/if}

  </section>
</PageLayout>
{#if choosingSlot !== null}
  <SelectionSheet title={u('chooseCard')} closeLabel={t('close')} onClose={() => { choosingSlot = null; pickerCandidate = null; }}>
    <label class="picker-search">{t('search')}<input type="search" bind:value={pickerQuery} /></label>
    <div class="picker-filters">
      <StyledSelect label={u('team')} options={pickerTeamOptions} value={pickerTeamFilter} onSelect={(next) => pickerTeamFilter = next} />
      <StyledSelect label={t('filterCountry')} options={countryOptions} value={pickerCountryFilter} onSelect={(next) => pickerCountryFilter = next} />
      <StyledSelect label={t('filterYear')} options={yearOptions} value={pickerYearFilter} onSelect={(next) => pickerYearFilter = next} />
    </div>
    {#if pickerCandidate}<div class="pick-review"><span>{slots[choosingSlot]?.nickname ?? t('slotEmpty')} → <b>{pickerCandidate.nickname}</b></span><button class="primary" type="button" on:click={applyPick}>{u('replace')}</button></div>{/if}
    <div class="picker-grid">{#each pickerPlayers as player (player.id)}<CollectionCard {player} teamName={teamNameOf(player)} language={$language} compact><button class="secondary small" type="button" on:click={() => pickerCandidate = player}>{u('chooseCard')}</button></CollectionCard>{/each}</div>
    {#if !pickerPlayers.length}<p>{u('noCards')}</p>{/if}
  </SelectionSheet>
{/if}
{#if swapIn && choosingSlot === null}
  <SelectionSheet title={t('swapChoose') + ' · ' + (swapIn.nickname ?? '')} closeLabel={t('cancel')} onClose={() => swapIn = null}>
    <div class="picker-grid">{#each slots as player, index}{#if player}<CollectionCard {player} teamName={teamNameOf(player)} language={$language} compact><button class="secondary small" type="button" on:click={() => swapInto(index)}>{u('replace')} {player.nickname}</button></CollectionCard>{/if}{/each}</div>
  </SelectionSheet>
{/if}

{#if detailsPlayer}
  {@const sheetPlayer = detailsPlayer}
  {@const sheetInLineup = lineupIds.has(sheetPlayer.id)}
  {@const sheetCopies = quantityById.get(sheetPlayer.id) ?? 0}
  {@const sheetActions = section === 'team' && Boolean(state) && sheetCopies > 0}
  <CollectionCardSheet player={sheetPlayer} teamName={teamNameOf(sheetPlayer)} language={$language} showActions={sheetActions} labels={{ close: t('close'), attributes: t('sheetAttributes'), roles: t('sheetRoles'), awards: t('sheetAwards'), value: t('sheetValue'), sell: t('sell'), coins: t('coins') }} onClose={() => detailsPlayer = null}>
    <!-- Same actions as the card footer; on a phone the dense grid hides the footer, so this is the only place they live. -->
    <svelte:fragment slot="actions">
      {#if sheetActions}
        {#if sheetInLineup}
          <button class="secondary small" type="button" on:click={() => { removeFromLineup(slots.findIndex((slot) => slot?.id === sheetPlayer.id)); detailsPlayer = null; }}>{t('removeFromLineup')}</button>
          {#if sheetCopies > 1}<button class="ghost small" type="button" disabled={busy} on:click={() => { detailsPlayer = null; sell(sheetPlayer); }}>{t('sell')} · {sellValue(sheetPlayer)}</button>
          {:else if sellLockedIds.has(sheetPlayer.id)}<span class="sell-locked" title={t('sellLockedTitle')}>{t('sellLockedHint')}</span>{/if}
        {:else}
          {#if slots.every(Boolean)}
            <button class="primary small" type="button" disabled={busy} on:click={() => { startSwap(sheetPlayer); detailsPlayer = null; scrollTo(teamSection); }}>⇄ {t('swap')}</button>
          {:else}
            <button class="primary small" type="button" disabled={busy} on:click={() => { addToLineup(sheetPlayer); detailsPlayer = null; }}>{t('addToLineup')}</button>
          {/if}
          {#if sellLockedIds.has(sheetPlayer.id)}
            <span class="sell-locked" title={t('sellLockedTitle')}>{t('sellLockedHint')}</span>
          {:else}
            <button class="ghost small" type="button" disabled={busy} on:click={() => { detailsPlayer = null; sell(sheetPlayer); }}>{t('sell')} · {sellValue(sheetPlayer)}</button>
          {/if}
        {/if}
      {/if}
    </svelte:fragment>
  </CollectionCardSheet>
{/if}
{#if section === 'store'}
  <Modal open={majorNotice} title={t('majorPack')} onClose={() => dismissMajorNotice()}>
    <p>{t('majorPackNotice')}</p>
    <ul class="major-legend">
      <li><RankBadge tier="global" />{gameT('placementChampion')} · {t('packGlobal')}</li>
      <li><RankBadge tier="supremo" />{gameT('placementRunnerUp')} · {t('packSupremo')}</li>
      <li><RankBadge tier="ouro" />{gameT('placement3to4')} · {t('packOuro')}</li>
      <li><RankBadge tier="prata" />{gameT('placement5to8')} · {t('packPrata')}</li>
      <li><i class="none"></i>{gameT('placementStage3')} · {t('packBasic')}</li>
    </ul>
    <div slot="actions" class="notice-actions">
      <button class="secondary" type="button" on:click={() => dismissMajorNotice()}>{t('close')}</button>
      <button class="primary" type="button" on:click={() => dismissMajorNotice(true)}>{t('majorPackNoticeCta')}</button>
    </div>
  </Modal>
{/if}
<style>
  .collection { display: grid; gap: 18px; padding: 28px 0 70px; }
  .box { display: grid; gap: 12px; padding: 22px; }
  .link { display: inline-flex; align-items: center; justify-content: center; min-height: 46px; padding: 0 16px; text-decoration: none; }
  .columns { display: grid; gap: 18px; }
  .shop, .team, .cards { display: grid; gap: 16px; padding: 22px; align-content: start; }
  .shop-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
  .consumables-head { margin-top: 8px; color: #5dffbf; }
  /* Compacto (~110px no celular, uma linha no desktop): glifo 44 + título/meta(preço·estoque) + botões.
     A descrição longa vive no "?" (.boost-hint-info); o card não cresce por causa dela. */
  .consumable { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 12px 44px 12px 14px; border: 1px solid color-mix(in srgb, #5dffbf 45%, var(--line)); background: radial-gradient(ellipse at 0% 50%, color-mix(in srgb, #5dffbf 10%, var(--surface-2)), var(--surface) 65%); }
  .boost-glyph { position: relative; display: grid; place-items: center; width: 44px; height: 44px; flex: none; border: 1px solid color-mix(in srgb, #5dffbf 55%, var(--line)); background: color-mix(in srgb, #5dffbf 10%, var(--surface)); }
  .boost-glyph svg { width: 24px; height: 24px; fill: #5dffbf; filter: drop-shadow(0 0 8px color-mix(in srgb, #5dffbf 60%, transparent)); }
  .boost-glyph b { position: absolute; right: 3px; bottom: 1px; color: #5dffbf; font: 900 .54rem/1 Inter, Arial, sans-serif; letter-spacing: .06em; }
  .boost-info { display: grid; gap: 3px; flex: 1 1 140px; min-width: 0; }
  .boost-info strong { font: 900 1rem/1 'Arial Narrow', Impact, sans-serif; letter-spacing: .04em; text-transform: uppercase; }
  .boost-meta { display: inline-flex; align-items: center; gap: 5px; min-width: 0; overflow: hidden; white-space: nowrap; color: var(--accent); font-size: .74rem; font-weight: 800; font-variant-numeric: tabular-nums; }
  .boost-meta .coin { flex: none; width: 11px; height: 11px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ffe9a8, #d9a441 60%, #8a5d10); }
  .boost-meta em { overflow: hidden; color: var(--muted); font-style: normal; font-weight: 700; font-size: .68rem; text-overflow: ellipsis; }
  .boost-buy { display: flex; align-items: center; gap: 8px; margin-left: auto; }
  .boost-buy button { min-width: 0; min-height: 40px; padding: 0 14px; font-size: .7rem; }
  .consumable .info-btn { position: absolute; top: 10px; right: 10px; }
  .boost-hint-info { flex-basis: 100%; margin: 0; color: var(--muted); font-size: .72rem; line-height: 1.45; }
  @media (max-width: 720px) { .boost-buy { flex-basis: 100%; margin-left: 0; } .boost-buy button { flex: 1; min-height: 38px; } }
  .shop-grid > .pack { display: flex; flex-direction: column; align-items: center; gap: 14px; min-height: 330px; padding: 26px 20px 20px; border-top: 2px solid color-mix(in srgb, var(--tint) 65%, var(--line)); }
  .shop-grid > .pack > button { margin-top: auto; }
  .pack.funcao { --tint: #5dffbf; } .pack.coach { --tint: #ff9c52; }
  .pack.time { --tint: #aab8c6; } .pack.time.team-elite { --tint: #b68aff; box-shadow: inset 0 0 32px #b68aff0b; } .pack.time.team-legendary { --tint: #f2c14e; box-shadow: inset 0 0 38px #f2c14e12, 0 0 24px #f2c14e12; }
  .pack.daily-pack { grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; text-align: left; padding: 12px 38px 12px 18px; }
  .daily-info { display: grid; justify-self: start; gap: 8px; }
  .pack.daily-pack > button { width: auto; min-width: 200px; margin: 0; }
  @media (max-width: 600px) { .pack.daily-pack { grid-template-columns: auto minmax(0, 1fr); padding: 16px; } .pack.daily-pack > button { grid-column: 1 / -1; width: 100%; } }
  .premium-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
  .premium-head { margin-top: 8px; color: #d9a441; }
  .pack { position: relative; display: grid; gap: 10px; align-content: start; justify-items: center; padding: 18px 16px 16px; border: 1px solid var(--line); background: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--tint, var(--accent)) 12%, var(--surface-2)), var(--surface) 70%); text-align: center; transition: border-color .2s ease, transform .2s ease; }
  .pack:hover { border-color: var(--tint, var(--accent)); }
  .pack.basic { --tint: var(--accent); }
  .pack.prata { --tint: #c9d1d9; } .pack.ouro { --tint: #ffc94d; } .pack.supremo { --tint: #93a2ff; } .pack.global { --tint: #ffd24d; } .pack.era { --tint: #a66bff; } .pack.diamante { --tint: #5ad1ff; } .pack.icone { --tint: #ff5ad8; }
  .pack strong { font: 900 1.45rem/1 'Arial Narrow', Impact, sans-serif; letter-spacing: .05em; text-transform: uppercase; }
  .pack small { color: var(--muted); font-size: .7rem; line-height: 1.4; }
  .pack button { width: 100%; margin-top: auto; min-height: 46px; padding: 0 12px; font-size: .72rem; }
  .price { display: inline-flex; align-items: center; gap: 7px; padding: 5px 12px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); font-size: .8rem; font-weight: 800; } .price i { width: 12px; height: 12px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #ffe9a8, #d9a441 60%, #8a5d10); }
  .pack.premium { grid-template-columns: auto minmax(0, 1fr); align-items: center; justify-items: stretch; gap: 22px; padding: 22px 26px; border-color: color-mix(in srgb, var(--tint) 55%, var(--line)); text-align: left; box-shadow: 0 0 30px color-mix(in srgb, var(--tint) 12%, transparent); }
  .premium-info { display: grid; gap: 10px; justify-items: start; } .premium-info strong { font-size: 2rem; } .premium-info small { color: var(--text); font-size: .85rem; }
  .major-case { display: grid; gap: 14px; justify-items: center; align-content: center; }
  .major-case button { width: min(260px, 100%); margin: 0; }
  .major-pack.sealed { --tint: #97a1ab; }
  .major-pack.sealed :global(.case) { --case-hi: #b9c2c9; --case-a: #7e8891; --case-b: #57606a; --case-c: #3a434c; --case-glow: #cdd4da; opacity: .8; }
  .notice-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; width: 100%; }
  .notice-actions button { min-height: 46px; }
  .dupes { text-align: center; padding-top: 8px; }
  .filters input { min-height: 42px; padding: 0 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  /* As grades que saem e entram ocupam a mesma célula: nada empurra o layout durante o crossfade. */
  .slots-stage { display: grid; overflow: visible; }
  .slots-stage > .slots { grid-area: 1 / 1; }
  .slots { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; overflow: visible; }
  .compare-block { display: grid; gap: 12px; }
  .lineup-tabs { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .lineup-tabs button { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; font-size: .78rem; font-weight: 700; cursor: pointer; }
  .lineup-tabs button.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
  .lineup-tabs button.locked { color: var(--muted); font-weight: 600; }
  .lineup-tabs button:disabled { opacity: .45; cursor: default; }
  .lineup-tabs em.in-use { color: #d9a441; font-size: .56rem; font-weight: 800; font-style: normal; letter-spacing: .08em; }
  .lineup-tabs small { color: var(--muted); font-size: .6rem; font-weight: 600; }
  .lineup-tabs .use-here { margin-left: auto; border-color: #d9a441; color: #ffd36b; }
  .details { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; padding-top: 18px; border-top: 1px solid var(--line); }
  .detail-box { display: grid; gap: 12px; align-content: start; padding: 16px; border: 1px solid var(--line); background: var(--surface-2); }
  .detail-box .label { color: var(--muted); font-size: .58rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
  .label.with-info { display: flex; align-items: center; gap: 6px; }
  .info-btn { display: inline-grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); color: var(--muted); font-size: .66rem; font-weight: 800; cursor: pointer; }
  .info-btn[aria-expanded='true'] { color: var(--accent); border-color: var(--accent); }
  /* Seis estilos em DUAS linhas de três; o global é uma coluna só e cortava os rótulos longos. */
  .styles-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-auto-flow: row; }
  .styles-grid button { overflow-wrap: anywhere; }
  .styles-help { display: grid; gap: 5px; margin: 0; padding: 10px; border: 1px solid var(--line); background: var(--surface); list-style: none; }
  .styles-help li { color: var(--muted); font-size: .68rem; line-height: 1.45; }
  .styles-help b { color: var(--text); }
  .styles-help em { font-style: normal; color: var(--accent); }
  .styles-help li.active b { color: var(--accent); }
  .stat-list { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .stat-list li { display: flex; justify-content: space-between; gap: 8px; padding: 7px 10px; background: var(--surface); font-size: .76rem; }
  .stat-list b.up { color: var(--accent); } .stat-list li.final { border: 1px solid color-mix(in srgb, #d9a441 55%, var(--line)); background: color-mix(in srgb, #d9a441 8%, var(--surface)); font-weight: 900; }
  .slot { display: grid; gap: 6px; align-content: start; min-width: 0; overflow: visible; }
  .empty { display: grid; place-items: center; min-height: 230px; background: transparent; color: var(--muted); font-size: .8rem; border: 1px dashed var(--line); }
  .small { min-height: 36px; padding: 0 8px; font-size: .6rem; }
  .ghost.active { color: #d9a441; border-color: #d9a441; }
  .maps-acc { border: 1px solid var(--line); background: var(--surface); }
  .maps-acc summary { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: baseline; padding: 9px 10px; cursor: pointer; font-size: .74rem; list-style-position: inside; }
  .maps-acc summary span { color: var(--muted); font-size: .58rem; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; } .maps-acc summary b { font-weight: 800; } .maps-acc summary em { color: var(--accent); font-size: .58rem; font-style: normal; font-weight: 800; text-transform: uppercase; }
  .maps-acc[open] summary { border-bottom: 1px solid var(--line); }
  .maps-acc .note, .maps-acc > button { margin: 0 10px 10px; } .maps-acc .note { font-size: .68rem; }
  .map-grid { display: flex; flex-wrap: wrap; gap: 5px; padding: 10px; }
  .map { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 9px 0 4px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface-2); color: var(--text); font: inherit; font-size: .7rem; font-weight: 700; cursor: pointer; }
  .map img { width: 28px; height: 16px; border-radius: 999px; object-fit: cover; opacity: .9; }
  .map small { color: var(--muted); font-size: .58rem; }
  .map.chosen { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); } .map.chosen small { color: var(--accent); }
  .map:disabled { opacity: .4; cursor: default; }
  .swap-banner { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin: 0; padding: 10px 12px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface-2)); font-size: .82rem; } .swap-banner b { color: var(--accent); }
  .swap-here { width: 100%; animation: swap-pulse 1.1s ease-in-out infinite; }
  @keyframes swap-pulse { 50% { box-shadow: 0 0 18px color-mix(in srgb, var(--accent) 55%, transparent); } }
  .slot-notes { display: grid; gap: 2px; margin: 0; font-size: .64rem; font-weight: 800; } .slot-notes .bad { color: #ff9b90; } .slot-notes .gold { color: #ffd36b; }
  .compare em { font-style: normal; margin-left: 6px; color: var(--muted); } .compare em.up, .compare b.up { color: var(--accent); } .compare em.down, .compare b.down { color: #ff9b90; }
  /* Lineup: desktop keeps the big cards; the phone swaps them for a compact row per slot. */
  .slot-desk { display: contents; }
  .slot-row { display: none; }
  .slot :global(footer) { flex-direction: column; }
  .slot :global(footer button) { width: 100%; min-width: 0; }
  @media (max-width: 720px) {
    /* Time compacto: poder, os cinco titulares e o coach cabem numa tela de celular sem rolar. */
    .collection { padding-bottom: calc(170px + env(safe-area-inset-bottom)); }
    .slot-desk { display: none; }
    .slot { gap: 4px; }
    .slot-row { display: grid; grid-template-columns: minmax(0, 1fr) 116px; align-items: stretch; gap: 5px; min-width: 0; }
    .slot-row.coach-row { grid-template-columns: minmax(0, 1fr) 36px; }
    .row-actions { display: grid; grid-template-rows: auto auto; gap: 3px; min-width: 0; }
    .row-actions :global(.styled-select .trigger) { min-height: 30px; padding: 0 6px; }
    .row-actions :global(.styled-select .value) { font-size: .66rem; }
    .row-actions :global(.styled-select .menu) { left: auto; right: 0; min-width: 200px; }
    .row-buttons { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px; }
    .icon { display: grid; place-items: center; min-width: 0; min-height: 30px; padding: 0; border: 1px solid var(--line); border-radius: 0; background: var(--surface-2); color: var(--text); font-size: .9rem; font-weight: 900; cursor: pointer; }
    .icon:hover { border-color: var(--accent); }
    .icon.active { border-color: #d9a441; color: #ffd36b; background: color-mix(in srgb, #d9a441 14%, var(--surface)); }
    .slot .empty { min-height: 44px; }
    .slot-notes { font-size: .58rem; }
    .slot-notes:empty { display: none; }
    /* O eyebrow duplica o título e o h2 gigante empurra a line para fora da tela. */
    .team .section-heading .eyebrow { display: none; }
    .team .section-heading h2 { margin: 0; font-size: 1.05rem; }
    .team .power { font-size: 1.15rem; }
    .team .power .unsaved { margin-top: 2px; font-size: .6rem; }
    .lineup-tabs { gap: 4px; }
    .lineup-tabs button { min-height: 30px; padding: 0 9px; font-size: .7rem; }
    .team > .note { font-size: .62rem; line-height: 1.35; }
  }
  @media (prefers-reduced-motion: reduce) { .swap-here { animation: none; } }
  .note { margin: 0; color: var(--muted); font-size: .78rem; line-height: 1.5; }
  .warn { margin: 0; color: var(--accent-2); font-size: .78rem; font-weight: 700; }
  .coach-slot { display: grid; gap: 8px; } .coach-slot .label { color: var(--muted); font-size: .58rem; font-weight: 800; text-transform: uppercase; }
  .subhead { margin: 6px 0 0; color: var(--muted); font-size: .7rem; letter-spacing: .14em; } .subhead small { color: var(--accent); }
  .synergy { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .synergy li { display: flex; justify-content: space-between; gap: 8px; padding: 7px 10px; border: 1px solid var(--line); background: var(--surface-2); font-size: .74rem; }
  .synergy li.up { border-color: color-mix(in srgb, var(--accent) 55%, var(--line)); } .synergy li.down { border-color: color-mix(in srgb, var(--danger) 55%, var(--line)); } .synergy li.total { border-color: color-mix(in srgb, #d9a441 55%, var(--line)); background: color-mix(in srgb, #d9a441 8%, var(--surface-2)); font-weight: 800; }
  .power { color: var(--accent); font: 900 1.5rem/1 'Arial Narrow', Impact, sans-serif; }
  .power .unsaved { display:block; margin-top:4px; color: var(--accent-2); font: 700 .68rem/1.2 system-ui, sans-serif; font-style: normal; letter-spacing:.04em; }
  .filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; } .filters label { display: grid; gap: 4px; } .filters span { color: var(--muted); font-size: .58rem; font-weight: 800; text-transform: uppercase; }
  .cards :global(.player-grid) { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px 12px; padding-top: 8px; }
  .online-error { padding: 12px; border: 1px solid var(--danger); color: #ff9b90; }
  @media (max-width: 1100px) { .slots { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); } }
  @media (max-width: 760px) { .shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  @media (max-width: 720px) {
    /* Premium em duas colunas também no celular: mesma compactação do shop-grid, case lg cabe (128px) com folga. */
    .premium-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .pack.premium { grid-template-columns: 1fr; justify-items: center; text-align: center; gap: 8px; padding: 16px 8px 10px; }
    .premium-info { justify-items: center; gap: 8px; }
    .premium-info strong { font-size: 1.1rem; }
    .pack.premium :global(.case) { width: min(128px, 100%); height: auto; aspect-ratio: 128 / 122; }
  }

  .team-links { display: flex; flex-wrap: wrap; gap: 8px; }
  .save-bar { position: sticky; bottom: 12px; z-index: 20; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; border: 1px solid var(--accent); background: var(--surface); }
  .save-bar span { font-size: .875rem; }
  .quick-selling :global(.player-grid footer) { display: none; }
  .quick-sell-bar { position: fixed; left: max(12px, env(safe-area-inset-left)); right: max(12px, env(safe-area-inset-right)); bottom: calc(76px + env(safe-area-inset-bottom)); z-index: 45; display: grid; grid-template-columns: minmax(92px, auto) 1fr minmax(92px, auto); align-items: center; gap: 10px; max-width: 760px; margin: 0 auto; padding: 10px; border: 1px solid var(--accent); background: var(--surface); box-shadow: 0 12px 32px rgb(0 0 0 / .35); }
  .quick-sell-bar button { min-height: 44px; }
  .quick-sell-bar strong { display: grid; justify-items: center; gap: 2px; font-size: .82rem; text-align: center; font-variant-numeric: tabular-nums; }
  .quick-sell-bar strong span { color: var(--accent); font-size: .72rem; }
  .picker-grid { display: grid; grid-template-columns: repeat(auto-fill,minmax(160px,1fr)); gap: 12px; }
  .sell-locked { display: grid; place-items: center; min-height: 44px; padding: 4px 8px; border: 1px dashed var(--line); color: var(--muted); font-size: .6rem; font-weight: 800; letter-spacing: .06em; line-height: 1.3; text-align: center; text-transform: uppercase; }
  .picker-search { display: grid; gap: 8px; margin-bottom: 16px; }
  .picker-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-bottom: 16px; }
  .picker-search input { min-height: 48px; font-size: 16px; background: var(--surface-2); color: var(--text); border: 1px solid var(--line); padding: 10px; }
  .pick-review { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 12px; margin-bottom: 12px; background: var(--surface); border: 1px solid var(--accent); }
  .inline-error { position: sticky; top: 140px; z-index: 21; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0; background: var(--surface); }
  .clear-filters { align-self: end; }
  .small { min-height: 44px; font-size: .8rem; }
  @media(max-width:720px) {
    .collection { padding-top: 8px; }
    .save-bar { position: fixed; left: 0; right: 0; bottom: calc(65px + env(safe-area-inset-bottom)); }
    .team, .cards, .shop { padding: 14px; }
    .team { gap: 8px; padding: 10px 10px 14px; }
    .details { grid-template-columns: minmax(0, 1fr); }
    .slots { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .team-links > * { flex: 1 1 auto; }
    .picker-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
    /* Collection like a card game: four thumbnails per row, coaches two. Actions live in the sheet. */
    .cards :global(.player-grid) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding-top: 4px; }
    .cards :global(.player-grid.dense-grid) { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
    .cards .filters { gap: 6px; }
    /* Store: smaller cases, two per row down to the narrowest phones, no fixed height pushing the buttons apart. */
    .shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .shop-grid > .pack { gap: 8px; min-height: 0; padding: 16px 8px 10px; }
    .shop-grid > .pack > strong { font-size: .8rem; text-align: center; }
    .shop-grid > .pack > button { width: 100%; min-height: 40px; }
    .daily-pack { gap: 8px; padding: 14px 10px; }
    .quick-selling { padding-bottom: 118px; }
    .quick-sell-bar { left: 0; right: 0; bottom: calc(64px + env(safe-area-inset-bottom)); grid-template-columns: 82px 1fr 82px; border-width: 1px 0 0; }
    .quick-sell-bar button { padding-inline: 8px; }
  }
</style>
