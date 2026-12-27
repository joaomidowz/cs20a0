<script lang="ts">
  // O começo da carreira em páginas, uma decisão por vez: primeiro o jogador inteiro (nick, país, função, idade e origem),
  // por último as propostas dos times. As regras moram em engine.ts (originsFor, drawStartingOptions): cada idade abre
  // as suas origens, a função decide de quem é a vaga e a base de um time só chama quem tem até 18. Nada é salvo antes do último passo.
  import { tick } from 'svelte';
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { countryPt } from './hubView';
  import { orgLanguage, sceneCountries, sceneOrgById } from '$lib/game/playerCareer/data';
  import { ARCHETYPES, ROLE_META, START_AGES, createPlayerCareer, drawStartingOptions, originsFor, type PlayerArchetype, type PlayerRole } from '$lib/game/playerCareer/engine';
  import { LANGUAGE_LABEL, flagOf, nativeLanguage } from '$lib/game/playerCareer/language';
  import { PHENOM, bornPhenom } from '$lib/game/playerCareer/phenom';
  import { teamTierLabel } from '$lib/game/playerCareer/tiers';

  export let nick = '';
  export let onRoll: () => void;
  export let onStart: (pick: { nick: string; country: string; role: PlayerRole; archetype: PlayerArchetype; age: number; seed: string; orgId: string }) => void;

  const STEPS = [
    { key: 'nick', label: 'Nick', title: 'Como te chamam no servidor?' },
    { key: 'pais', label: 'País', title: 'De onde você vem?' },
    { key: 'funcao', label: 'Função', title: 'O que você joga?' },
    { key: 'idade', label: 'Idade', title: 'Com quantos anos?' },
    { key: 'origem', label: 'Origem', title: 'Que jogador você é?' },
    { key: 'propostas', label: 'Propostas', title: 'Quem te chamou' }
  ] as const;
  const COUNTRIES = sceneCountries.map((value) => ({ value, label: countryPt(value), flag: flagOf(value) })).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  const ROLE_KEYS = Object.keys(ROLE_META) as PlayerRole[];
  const AGE_NOTE: Record<number, string> = {
    16: 'O máximo de anos pela frente. Começa cru.',
    17: 'Ainda cedo. É a idade com mais origens.',
    18: 'Último ano em que uma base te chama.',
    19: 'Mais pronto, com menos tempo de treino rápido.',
    20: 'Pronto para jogar. A janela é curta.'
  };

  // O sorteio dos times é um só por criação: voltar uma página não troca as opções.
  const seed = `pc-${Date.now().toString(36)}`;
  let step = 0;
  let country = '';
  let role: PlayerRole | '' = '';
  let orgId = '';
  let age: number | null = null;
  let archetype: PlayerArchetype | '' = '';
  let search = '';
  let heading: HTMLElement | null = null;

  const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  $: found = COUNTRIES.filter((item) => plain(item.label).includes(plain(search.trim())));
  // 1 em 20 dos que começam aos 16 ou 17: a origem escolhida dá lugar ao Fenômeno, e quem chama é time maior.
  $: phenom = age !== null && bornPhenom(seed, age);
  $: born = phenom && role && age !== null ? createPlayerCareer({ nick, country, role, archetype: 'fenomeno', age, seed }).overall : 0;
  $: teams = country && role && age !== null ? drawStartingOptions(seed, country, role, age, phenom) : [];
  $: team = teams.find((option) => option.orgId === orgId) ?? null;
  $: origins = age === null ? [] : originsFor(age);
  // O que mudou numa página anterior derruba só o que deixou de valer.
  $: if (archetype && !origins.includes(archetype)) archetype = '';

  $: ready = [Boolean(nick.trim()), Boolean(country), Boolean(role), age !== null, Boolean(archetype), Boolean(team)];
  $: last = step === STEPS.length - 1;
  $: chosen = [nick.trim(), country && countryPt(country), role && ROLE_META[role].label, age !== null && `${age} anos`, archetype && ARCHETYPES[last && phenom ? 'fenomeno' : archetype].label, team?.name];
  $: soFar = chosen.slice(0, step + 1).filter(Boolean).join(', ');

  const ceilingOf = (key: PlayerArchetype) => {
    const top = ARCHETYPES[key].potential[1];
    return top >= 95 ? 'de estrela' : top >= 92 ? 'alto' : top >= 88 ? 'bom' : 'limitado';
  };
  function go(next: number) {
    step = next;
    void tick().then(() => { window.scrollTo({ top: 0, behavior: 'instant' }); heading?.focus({ preventScroll: true }); });
  }
  function advance() {
    if (!ready[step]) return;
    if (!last) { go(step + 1); return; }
    if (role && archetype && age !== null && team) onStart({ nick, country, role, archetype: phenom ? 'fenomeno' : archetype, age, seed, orgId });
  }
</script>

<form class="start cx-panel" on:submit|preventDefault={advance}>
  <ol class="steps" aria-label="Passos da criação">
    {#each STEPS as item, index (item.key)}
      <li class:on={index === step} class:done={index < step} aria-current={index === step ? 'step' : undefined}>
        <button type="button" disabled={index >= step} on:click={() => go(index)}>{item.label}</button>
      </li>
    {/each}
  </ol>

  <div class="body">
    <h1 tabindex="-1" bind:this={heading}>{STEPS[step].title}</h1>

    {#if step === 0}
      <p class="lede">Da lan house ao Major: os campeonatos rodam round a round, e o round decisivo é seu.</p>
      <label class="nick-field">Nick
        <input bind:value={nick} maxlength="16" placeholder="Seu nick" autocomplete="off" spellcheck="false" />
      </label>
      <button type="button" class="cx-btn" on:click={onRoll}>Sortear outro nick</button>
    {:else if step === 1}
      <p class="lede">O país decide os times que te chamam e a língua que você fala.</p>
      <label class="search">Buscar país
        <input type="search" bind:value={search} placeholder="Ex.: Brasil" autocomplete="off" on:keydown={(event) => { if (event.key === 'Enter' && found.length === 1) country = found[0].value; }} />
      </label>
      <div class="grid countries">
        {#each found as item (item.value)}
          <button type="button" class="pick row" class:on={country === item.value} aria-pressed={country === item.value} on:click={() => (country = item.value)}>
            {#if item.flag}<img src={`/flags/${item.flag}.svg`} alt="" width="24" height="18" />{/if}<b>{item.label}</b>
          </button>
        {:else}<p class="lede">Nenhum país com esse nome.</p>{/each}
      </div>
    {:else if step === 2}
      <p class="lede">Você toma a vaga de quem joga nessa função. Dá para trocar uma vez por temporada.</p>
      <div class="grid roles">
        {#each ROLE_KEYS as key (key)}
          <button type="button" class="pick" class:on={role === key} aria-pressed={role === key} on:click={() => (role = key)}><b>{ROLE_META[key].label}</b><span>{ROLE_META[key].blurb}</span></button>
        {/each}
      </div>
    {:else if step === 3}
      <p class="lede">A idade decide as origens da próxima página. Até os 21 o treino rende mais rápido.</p>
      <div class="grid ages">
        {#each START_AGES as value (value)}
          <button type="button" class="pick age" class:on={age === value} aria-pressed={age === value} on:click={() => (age = value)}>
            <b>{value}</b><span>{AGE_NOTE[value]}</span>
            <span class="opens">{originsFor(value).map((key) => ARCHETYPES[key].label).join(', ')}</span>
          </button>
        {/each}
      </div>
    {:else if step === 4}
      <p class="lede">As origens de quem começa aos {age}. O teto exato só a carreira revela.</p>
      <div class="grid origins">
        {#each origins as key (key)}
          <button type="button" class="pick" class:on={archetype === key} aria-pressed={archetype === key} on:click={() => (archetype = key)}>
            <b>{ARCHETYPES[key].label}</b><span>{ARCHETYPES[key].blurb}</span>
            <span class="facts"><i>Começa entre <strong>{ARCHETYPES[key].startOverall[0]} e {ARCHETYPES[key].startOverall[1]}</strong></i><i>Teto <strong>{ceilingOf(key)}</strong></i></span>
          </button>
        {/each}
      </div>
    {:else}
      {#if phenom}
        <section class="phenom" aria-label="Você nasceu Fenômeno">
          <b class="ovr">{born}</b>
          <div>
            <p class="odds">1 em 20</p>
            <h2>Você nasceu Fenômeno</h2>
            <p>Começa com {born} de overall, teto de lenda e time grande na porta.</p>
            <p>Agora segura: nos {PHENOM.seasons} primeiros anos, temporada ruim derruba o dobro, os rivais já viram as suas demos e a imprensa cansa.</p>
          </div>
        </section>
      {/if}
      <p class="lede">As propostas para {nick.trim()}, {age} anos. Em time de outra língua vocês rendem menos até você aprender.</p>
      <div class="grid teams">
        {#each teams as option (option.orgId)}
          {@const org = sceneOrgById.get(option.orgId)}
          {@const spoken = org ? orgLanguage(org) : null}
          <button type="button" class="pick team" class:lan={option.kind === 'lan-house'} class:on={orgId === option.orgId} aria-pressed={orgId === option.orgId} on:click={() => (orgId = option.orgId)}>
            {#if option.kind === 'real'}<TeamBadge id={option.orgId} name={option.name} size="lg" />{/if}
            <b>{option.name}</b>
            <span class="level">{option.academyOf ? `Base do ${option.academyOf}` : `${teamTierLabel(option.level)}${option.country ? `, ${countryPt(option.country)}` : ''}`}</span>
            <span>{#if option.seat}Vaga de <strong>{option.seat.nick}</strong>,{:else}Sem contrato,{/if}{' '}{option.density} campeonatos por temporada.</span>
            {#if spoken}<span class:foreign={spoken !== nativeLanguage(country)}>Call em {LANGUAGE_LABEL[spoken]}{spoken !== nativeLanguage(country) ? ', outra língua' : ''}</span>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <footer>
    <p aria-live="polite">{soFar || 'Escolha para continuar'}</p>
    <div>
      {#if step > 0}<button type="button" class="cx-btn back" on:click={() => go(step - 1)}>Voltar</button>{/if}
      <button type="submit" class="cx-cta" disabled={!ready[step]}>{last ? (team?.kind === 'lan-house' ? 'Começar na lan' : 'Assinar') : 'Continuar'}</button>
    </div>
  </footer>
</form>

<style>
  .start { display: grid; grid-template-rows: auto 1fr auto; max-width: 980px; min-height: min(640px, 78vh); margin: 0 auto; }
  .steps { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); margin: 0; padding: 0; border-bottom: 1px solid var(--line); list-style: none; }
  .steps button { width: 100%; min-height: 48px; padding: 0 4px; border: 0; border-bottom: 3px solid transparent; background: none; color: var(--muted); font: 700 14px/1 var(--body); }
  .steps .done button { border-bottom-color: color-mix(in srgb, var(--accent) 45%, var(--line)); color: var(--text); cursor: pointer; }
  .steps .on button { border-bottom-color: var(--accent); color: var(--text); opacity: 1; }

  .body { display: grid; align-content: start; justify-items: start; gap: 16px; min-width: 0; padding: clamp(18px, 3.4vw, 40px); }
  h1 { margin: 0; font: 900 clamp(38px, 5vw, 60px)/.95 var(--display); text-transform: uppercase; overflow-wrap: anywhere; outline: 0; }
  .lede { max-width: 60ch; margin: 0; color: var(--muted); font-size: 16px; line-height: 1.5; }
  label { display: grid; gap: 6px; width: min(100%, 440px); color: var(--muted); font: 600 14px/1.3 var(--body); }
  input { box-sizing: border-box; width: 100%; min-width: 0; min-height: 48px; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); border-radius: 0; background: var(--surface-2); color: var(--text); font: 600 16px/1.2 var(--body); }
  .nick-field input { min-height: 68px; font: 900 34px/1 var(--display); }

  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; width: 100%; }
  .countries { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .ages { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .pick { display: grid; align-content: start; justify-items: start; gap: 8px; min-width: 0; min-height: 52px; padding: 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
  .pick.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 9%, var(--surface-2)); box-shadow: inset 0 0 0 1px var(--accent); }
  .pick:disabled { border-style: dashed; background: none; cursor: default; opacity: .55; }
  .pick b { min-width: 0; font: 800 22px/1.05 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .pick.on b { color: var(--accent); }
  .pick span { color: var(--muted); font: 500 14px/1.4 var(--body); }
  .pick strong { color: var(--text); font: inherit; font-weight: 700; }
  .row { grid-template-columns: auto minmax(0, 1fr); align-content: center; align-items: center; gap: 10px; padding: 8px 12px; }
  .row b { font: 600 15px/1.2 var(--body); text-transform: none; }
  .row img { width: 24px; height: 18px; border: 1px solid var(--line); object-fit: cover; }
  .age b { font-size: 48px; line-height: .9; }
  .pick .opens, .pick .level { color: var(--text); font-weight: 600; }
  .pick .foreign { color: var(--accent-2); }
  .facts { display: flex; flex-wrap: wrap; gap: 4px 14px; }
  .facts i { font-style: normal; }
  .phenom { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 12px 24px; box-sizing: border-box; width: 100%; padding: 18px 22px; border: 1px solid var(--gold, #e3b341); background: color-mix(in srgb, var(--gold, #e3b341) 9%, var(--surface-2)); }
  .phenom .ovr { color: var(--gold, #e3b341); font: 900 clamp(72px, 10vw, 112px)/.85 var(--display); font-variant-numeric: tabular-nums; }
  .phenom h2 { margin: 2px 0 8px; font: 900 clamp(26px, 3.4vw, 38px)/1 var(--display); text-transform: uppercase; }
  .phenom p { max-width: 62ch; margin: 0; color: var(--text); font: 500 15px/1.45 var(--body); }
  .phenom p + p { margin-top: 4px; color: var(--muted); }
  .phenom .odds { color: var(--gold, #e3b341); font-weight: 700; }

  .lan { border-style: dashed; }
  .lan.on { border-style: solid; }

  footer { display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 12px clamp(18px, 3.4vw, 40px); border-top: 1px solid var(--line); background: var(--surface); }
  footer p { min-width: 0; margin: 0; color: var(--muted); font: 500 14px/1.4 var(--body); }
  footer div { display: flex; flex: none; gap: 8px; }
  .back { min-height: 52px; }

  @media (hover: hover) and (pointer: fine) { .pick:hover:not(:disabled):not(.on) { border-color: color-mix(in srgb, var(--accent) 50%, var(--line)); } }
  @media (max-width: 860px) { .ages, .countries { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 680px) {
    .start { min-height: 0; margin-bottom: 118px; }
    .steps { grid-template-columns: repeat(6, auto); }
    .steps button { min-height: 44px; padding: 0 2px; font-size: 12px; }
    .body { gap: 14px; padding: 18px 14px; }
    .grid { grid-template-columns: minmax(0, 1fr); }
    .countries { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .age { grid-template-columns: 58px minmax(0, 1fr); gap: 2px 12px; }
    .age b { grid-row: span 2; align-self: center; }
    .team { grid-template-columns: auto minmax(0, 1fr); gap: 4px 12px; }
    .team :global(.team-badge) { grid-row: span 4; align-self: center; }
    .phenom { gap: 12px 14px; padding: 14px; }
    .team.lan { grid-template-columns: minmax(0, 1fr); }
    /* O botão fica preso embaixo: a escolha acontece com ele sempre à vista. */
    footer { position: fixed; inset: auto 0 0; z-index: 40; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 8px 12px calc(10px + env(safe-area-inset-bottom)); }
    footer p { overflow: hidden; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
    footer div { min-width: 0; }
    footer .cx-cta { flex: 1; }
  }
  @media (prefers-reduced-motion: reduce) { .pick { transition: none; } }
</style>
