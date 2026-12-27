<script lang="ts">
  // A página inicial como o menu de um console: em cima o título e o radar com uma partida rolando, embaixo o carrossel
  // com as três opções. Entrar em uma abre a prateleira de modos (ModeShelf), já na caixa daquela opção.
  import { onMount, tick } from 'svelte';
  import HeroLive from '$lib/components/HeroLive.svelte';
  import HomeLine from '$lib/components/HomeLine.svelte';
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import ModeShelf from '$lib/components/ModeShelf.svelte';
  import { CURRENT_CATALOG_VERSION, getCatalog } from '$lib/game/catalog';
  import { CAREER_SAVE_KEY, HOME_CHOICES, HOME_MENUS, homeCopy, menuOf, readSavedCareer, type HomeChoice, type HomeMenu, type SavedCareer } from '$lib/game/homeCopy';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import type { GameMode, Language } from '$lib/game/types';

  export let language: Language;
  export let online = true;
  /** Modo aberto na prateleira; null mostra o carrossel. Quem guarda é a página, para o voltar do navegador funcionar. */
  export let choice: HomeChoice | null = null;
  export let onEnter: (choice: HomeChoice) => void;
  export let onChoice: (choice: HomeChoice) => void;
  export let onBack: () => void;
  export let onMode: (mode: GameMode) => void;
  /** Nome de quem já entrou na conta; null para quem não entrou. */
  export let accountName: string | null = null;

  // O mesmo catálogo das páginas de times e jogadores, para os números daqui e de lá nunca discordarem.
  const { teams, players } = getCatalog(CURRENT_CATALOG_VERSION);
  const count = (value: number) => value.toLocaleString(language);
  const years = teams.map((team) => team.year).filter((year): year is number => typeof year === 'number');
  const span = `${Math.min(...years)}–${Math.max(...years)}`;
  const PLACES: Record<HomeMenu, string> = { manager: 'mirage', career: 'inferno', online: 'nuke' };

  /** Quem já sentou na sala de exemplo; as outras vagas ficam abertas. */
  const SEATED = ['nando', 'pixel', 'lobo', 'vini', 'kaz', 'tuta', 'rafa', 'ghost', 'bento'];

  let career: SavedCareer | null = null;
  let now = 0;
  let reel: HTMLElement;
  let root: HTMLElement;
  let byKeys = false;
  let drag = 0;
  let dragFrom: number | null = null;
  let dragged = false;

  onMount(() => {
    try { career = readSavedCareer(localStorage.getItem(CAREER_SAVE_KEY)); } catch { /* sem armazenamento, é como não ter carreira */ }
  });

  $: copy = homeCopy(language);
  let options: readonly HomeMenu[] = HOME_MENUS;
  $: options = online ? HOME_MENUS : HOME_MENUS.filter((id) => id !== 'online');
  // Trocou de grupo na prateleira ou entrou por fora: ao voltar, o carrossel está na opção certa.
  $: if (choice) now = Math.max(0, options.indexOf(menuOf(choice)));
  /** Lugar de cada opção: 0 é a do meio, -1 e 1 as vizinhas. Dá a volta. */
  $: place = (index: number) => ((index - now + options.length + 1) % options.length) - 1;

  const turn = (by: number) => { now = (now + by + options.length) % options.length; };
  const open = (index: number) => onEnter(HOME_CHOICES[options[index]][0]);
  /** No teclado, o foco acompanha: entra no botão de jogar e volta para a opção de onde saiu. */
  async function enterByKeys() { byKeys = true; open(now); await tick(); root?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true }); }
  async function leave() {
    onBack();
    if (!byKeys) return;
    byKeys = false;
    await new Promise((done) => window.setTimeout(done, 60));
    reel?.querySelectorAll<HTMLElement>('.tile')[now]?.focus({ preventScroll: true });
  }
  function pick(event: MouseEvent, index: number) {
    if (dragged) return;
    if (event.detail === 0) { now = index; void enterByKeys(); return; }
    // No celular a vizinha é só uma beirada: o toque traz para o meio. Com o mouse ela está inteira na tela e abre direto.
    if (index !== now && window.matchMedia('(max-width: 720px)').matches) { now = index; return; }
    now = index;
    open(index);
  }
  function keys(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (choice || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || target.closest('input, select, textarea, [role="dialog"]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1);
      if (reel?.contains(document.activeElement)) reel.querySelectorAll<HTMLElement>('.tile')[now]?.focus({ preventScroll: true });
    } else if (event.key === 'Enter' && target === document.body) {
      // Sem isto o mesmo Enter apertaria também a escolha que acabou de receber o foco.
      event.preventDefault();
      if (!event.repeat) void enterByKeys();
    }
  }
  function press(event: PointerEvent) { dragged = false; if (event.pointerType !== 'mouse') dragFrom = event.clientX; }
  function slide(event: PointerEvent) {
    if (dragFrom === null) return;
    drag = event.clientX - dragFrom;
    if (Math.abs(drag) > 8) dragged = true;
  }
  function drop() {
    if (dragFrom === null) return;
    if (Math.abs(drag) > 44) turn(drag > 0 ? -1 : 1);
    drag = 0;
    dragFrom = null;
  }
</script>

<svelte:window on:keydown={keys} />

<div class="home" bind:this={root}>
  {#if choice}
    <ModeShelf {choice} menus={options} {language} {career} {accountName} {onChoice} onBack={leave} {onMode}><slot /></ModeShelf>
  {/if}
  <!-- O carrossel continua no HTML enquanto a prateleira está aberta: voltar é instantâneo e o radar não recomeça. -->
  <div class="scene" aria-hidden="true" hidden={choice !== null}>
    {#each options as id}<i class:on={options[now] === id} style={`background-image: url(${mapImageSrc(PLACES[id])})`}></i>{/each}
  </div>

  <section class="start" class:back={career?.active} hidden={choice !== null}>
    <header>
        <div class="say">
          <h1 class:long={copy.headline.length > 39}>{copy.headline} <em>{copy.headlineEnd}</em></h1>
          <p class="lead">{copy.lead}</p>
          <p class="links">
            <a href="/teams">{count(teams.length)} {copy.teams}</a>
            <a href="/players">{count(players.length)} {copy.players}</a>
            <a href="/teams#year-2016">{span}</a>
          </p>
        </div>
      <HeroLive {language} />
    </header>

    {#if career?.active}
      <a class="resume" href="/player-career">
        <TeamBadge id={career.orgId} orgId={career.orgId} name={career.orgName} size="md" />
        <span><b>{career.nick}</b><small>{career.next ? `${copy.next}: ${career.next}` : career.orgName}</small></span>
        <strong>{career.overall}</strong>
        <em>{copy.resume}</em>
      </a>
    {/if}

    <div class="reel" class:held={dragFrom !== null} bind:this={reel} role="group" style={`--drag: ${drag}px`} on:pointerdown={press} on:pointermove={slide} on:pointerup={drop} on:pointercancel={drop} on:pointerleave={drop}>
      {#each options as id, index (id)}
        {@const item = copy.menus[id]}
        {@const at = place(index)}
        <button type="button" class="tile {id}" class:now={at === 0} style={`--at: ${at}`} on:click={(event) => pick(event, index)} on:focus={(event) => { if (event.currentTarget.matches(':focus-visible')) now = index; }}>
          <span class="art" style={`background-image: url(${mapImageSrc(PLACES[id])})`} aria-hidden="true">
            {#if id === 'manager'}<HomeLine />
            {:else if id === 'career'}
              <img class="pro" src="/licensed/cutouts/yuurih.webp" alt="" decoding="async" />
              <span class="steps">{#each copy.steps as step, h}<i style={`--h: ${h}`}>{step}</i>{/each}</span>
              <span class="trophy"></span>
            {:else}
              <span class="seats"><i>{copy.you}</i>{#each Array(15) as _, seat}<i class:taken={SEATED[seat]}>{#if SEATED[seat]}<PlayerIcon nick={SEATED[seat]} />{/if}</i>{/each}</span>
            {/if}
          </span>
          <span class="body">
            <small>{item.kicker}</small>
            <strong>{item.title}</strong>
            <span class="text">{item.text}</span>
          </span>
          <span class="foot"><b>{copy.enter}</b><span>{item.kinds}</span></span>
        </button>
      {/each}
    </div>
    <div class="hints">
      <button type="button" class="arrow left" aria-label={copy.previous} on:click={() => turn(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg></button>
      <span class="dots" aria-hidden="true">{#each options as id, index}<i class:on={index === now}></i>{/each}</span>
      <button type="button" class="arrow right" aria-label={copy.following} on:click={() => turn(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" /></svg></button>
      <span class="keys"><kbd>←</kbd><kbd>→</kbd> {copy.pickHint} <kbd>Enter</kbd> {copy.enter.toLowerCase()}</span>
    </div>

    <!-- Todos os modos em texto desde o começo: é o que o buscador lê da página inicial. -->
    <ul hidden>{#each options.flatMap((id) => HOME_CHOICES[id]) as id}<li><h2>{copy.choices[id].title}</h2><p>{copy.choices[id].text} {copy.choices[id].short}</p></li>{/each}</ul>
  </section>
</div>

<style>
  /* O palco é escuro nos dois temas, como a Transmissão. */
  .home { --text: #f4f8f9; --muted: #a9b5bc; --line: #303b43; --surface: #0f1519; --surface-2: #18212a; --accent: #c8ff32; position: relative; overflow: hidden; background: #080a0c; color: var(--text); isolation: isolate; }
  .scene, .scene i { position: absolute; inset: 0; z-index: -1; }
  .scene i { inset: -30px; background-position: center; background-size: cover; filter: blur(9px); opacity: 0; transition: opacity .5s ease; }
  .scene i.on { opacity: .5; }
  .scene::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(8 10 12 / .86), rgb(8 10 12 / .5) 62%, rgb(8 10 12 / .66)), linear-gradient(transparent 60%, #080a0c); }

  .start { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: clamp(230px, 35dvh, 400px) minmax(0, 1fr) auto; gap: 18px; width: min(1872px, calc(100% - 48px)); height: calc(100dvh - 68px); min-height: 640px; max-height: 1100px; margin-inline: auto; padding: 18px 0 16px; }
  .home [hidden] { display: none; }
  .start.back { grid-template-rows: clamp(200px, 26dvh, 340px) auto minmax(0, 1fr) auto; }

  /* Quem já joga não precisa da explicação: o espaço vai para as capas. */
  .back .lead { display: none; }
  .back h1 { font-size: clamp(40px, min(4.4vw, 6.6dvh), 80px); }

  /* Quem já tem carreira volta para ela com um toque. */
  .resume { display: flex; align-items: center; justify-self: center; gap: 14px; width: min(720px, 100%); min-height: 60px; box-sizing: border-box; padding: 6px 6px 6px 10px; border: 1px solid #5b6a73; background: rgb(15 21 25 / .92); color: var(--text); text-decoration: none; }
  .resume span:not(:global(.team-badge)) { display: grid; flex: 1; gap: 3px; min-width: 0; }
  .resume b { font: 900 24px/1 var(--display); text-transform: uppercase; }
  .resume small { color: var(--muted); text-transform: capitalize; font: 500 13px/1.2 var(--body); }
  .resume b, .resume small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .resume strong { color: var(--accent); font: 900 34px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .resume em { display: grid; flex: none; align-self: stretch; place-items: center; min-height: 48px; padding: 0 18px; background: var(--accent); color: #0c0f04; font: 900 19px/1 var(--display); font-style: normal; text-transform: uppercase; }
  .resume:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (hover: hover) { .resume:hover { border-color: var(--accent); } }

  header { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 32px; min-width: 0; min-height: 0; }
  .say { display: grid; align-content: center; gap: clamp(8px, 1.5dvh, 16px); min-width: 0; }
  h1 { max-width: 9.9em; margin: 0; font: 900 clamp(48px, min(5.3vw, 9.1dvh), 98px)/1.04 var(--display); letter-spacing: 0; text-transform: uppercase; }
  h1 em { display: block; color: var(--accent); font-style: normal; }
  .lead { max-width: 58ch; margin: 0; color: #ced6da; font: 500 clamp(14px, 1.7dvh, 18px)/1.4 var(--body); }
  .links { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; }
  .links a { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border: 1px solid #5b6a73; background: rgb(8 10 12 / .5); color: var(--text); font: 600 14px/1.2 var(--body); text-decoration: none; white-space: nowrap; }
  .links a:hover { border-color: var(--accent); color: var(--accent); }

  /* Carrossel: a do meio inteira, as duas vizinhas menores atrás dela. */
  .reel { position: relative; min-height: 0; container-type: size; touch-action: pan-y; }
  .tile { --w: min(44cqw, 150cqh); position: absolute; top: 6px; bottom: 6px; left: 50%; display: grid; grid-template-rows: minmax(0, 1fr) auto auto; width: var(--w); padding: 0; border: 1px solid var(--line); background: var(--surface); color: var(--text); text-align: left; cursor: pointer; user-select: none; -webkit-user-select: none;
    translate: calc(-50% + var(--at) * (50cqw - var(--w) * .41) + var(--drag)) 0; scale: .82; transition: translate .42s cubic-bezier(.2, .8, .2, 1), scale .42s cubic-bezier(.2, .8, .2, 1), filter .3s ease; filter: brightness(.6); }
  .tile.now { z-index: 2; scale: 1; filter: none; outline: 3px solid #fff; outline-offset: 3px; box-shadow: 0 24px 70px rgb(0 0 0 / .6); }
  @media (hover: hover) { .tile:not(.now):hover { filter: brightness(.9); } }
  .held .tile { transition-duration: 0s; }

  .art { position: relative; display: block; min-height: 0; overflow: hidden; background-color: #18222a; background-position: center; background-size: cover; container-type: size; isolation: isolate; }
  .art::before { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(180deg, rgb(8 10 12 / .35), rgb(8 10 12 / .78)); }
  /* O player embaixo da escada olha para cima, para a taça. */
  .pro { position: absolute; bottom: 0; left: -4cqw; width: auto; height: min(96%, 74cqw); max-width: none; }
  .steps { position: absolute; inset: auto 0 0; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); align-items: end; gap: 4px; height: 62%; padding: 0 16px; }
  .steps i { display: grid; align-content: end; height: calc(24% + var(--h) * 15.2%); padding: 0 4px 9px; overflow: hidden; background: rgb(48 62 71 / .86); color: #dbe3e7; font: 700 13px/1.1 var(--body); text-align: center; }
  .steps i:last-child { background: var(--accent); color: #0c0f04; }
  /* A folha do troféu tem 24 quadros de 320x400; aqui fica o primeiro, parado, em cima do degrau do Major. */
  .trophy { --t: min(20cqw, 29cqh); position: absolute; right: calc(16px + (100cqw - 52px) / 12 - var(--t) / 2); bottom: calc(62% - 2cqh); width: var(--t); height: calc(var(--t) * 1.25); background: url('/career/trophies/major.webp') 0 0 / calc(var(--t) * 24) 100% no-repeat; }
  @container (max-height: 150px) { .steps i { font-size: 0; } }
  .seats { position: absolute; top: 50%; left: 50%; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 1.4cqw; width: min(84cqw, 300cqh); translate: -50% -50%; }
  .seats i { display: grid; place-items: center; aspect-ratio: 1; border: 1px dashed #93a0a8; background: rgb(8 10 12 / .5); color: #06222a; font: 700 min(14px, 2.6cqw)/1 var(--body); }
  .seats .taken { align-items: end; overflow: hidden; border: 0; background: #2a3841; color: #9fb0b9; }
  .seats i:first-child { border: 0; background: #8ff2ff; }

  .body { display: grid; gap: 6px; padding: 16px 22px 14px; }
  .body small { color: var(--accent); font: 700 14px/1 var(--body); }
  .body strong { font: 900 clamp(46px, min(5vw, 8.4dvh), 92px)/.88 var(--display); text-transform: uppercase; }
  .text { color: #ced6da; font: 500 16px/1.4 var(--body); text-wrap: pretty; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: clamp(50px, 6dvh, 64px); padding: 8px 22px; border-top: 1px solid var(--line); background: var(--surface-2); font: 600 15px/1.25 var(--body); }
  .foot b { font: 900 26px/1 var(--display); text-transform: uppercase; }
  .foot span { text-align: right; }
  .now .foot { background: var(--accent); color: #0c0f04; }

  .arrow { display: grid; place-items: center; width: 56px; height: 44px; padding: 0; border: 1px solid #5b6a73; background: rgb(8 10 12 / .86); color: #fff; cursor: pointer; }
  .arrow:focus-visible, .arrow:active { border-color: #fff; background: #fff; color: #0b0f12; outline: 0; }
  @media (hover: hover) { .arrow:hover { border-color: #fff; background: #fff; color: #0b0f12; } }
  .arrow svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2.8; }

  .hints { position: relative; display: flex; align-items: center; justify-content: center; gap: 16px; min-height: 44px; margin: 0; color: var(--muted); font: 600 14px/1 var(--body); }
  .dots { display: flex; gap: 8px; }
  .dots i { width: 34px; height: 4px; background: #46535c; transition: background .2s ease; }
  .dots i.on { background: #fff; }
  .keys { position: absolute; right: 0; }
  kbd { display: inline-block; min-width: 26px; margin: 0 2px 0 8px; padding: 6px 7px; border: 1px solid #5b6a73; color: var(--text); font: 700 13px/1 var(--body); text-align: center; }
  @media (hover: none) { .keys { display: none; } }

  @media (max-width: 1180px) and (min-width: 721px) {
    .tile { --w: 58cqw; }
    h1, .back h1 { font-size: clamp(34px, 4.3vw, 52px); }
    .lead { max-width: 40ch; }
  }
  @media (max-width: 960px) and (min-width: 721px) { .lead { max-width: 34ch; } .keys { display: none; } }

  /* Celular: a do meio ocupa a largura e as vizinhas aparecem na beirada; arrasta para o lado. */
  @media (max-width: 720px) {
    .start { grid-template-rows: 204px minmax(0, 1fr) auto; gap: 14px; width: calc(100% - 24px); min-height: 600px; max-height: 860px; padding: 12px 0 10px; }
    header { position: relative; display: block; }
    .say { position: relative; z-index: 1; display: block; max-width: 262px; }
    .lead, .links { display: none; }
    h1 { max-width: 6.7em; font-size: 37px; }
    .back h1 { font-size: 37px; }
    h1.long { font-size: 31px; }
    .start.back { grid-template-rows: 204px auto minmax(0, 1fr) auto; }
    .resume { gap: 10px; min-height: 56px; }
    .resume b { font-size: 20px; }
    .resume strong { font-size: 28px; }
    .resume em { padding: 0 12px; font-size: 16px; }
    .reel { margin-inline: -12px; }
    .tile { --w: 80cqw; translate: calc(-50% + var(--at) * 78cqw + var(--drag)) 0; scale: .92; }
    .tile.now { outline-width: 2px; }
    .body { padding: 12px 16px; }
    .body strong { font-size: 52px; }
    .text { font-size: 15px; }
    .foot { min-height: 54px; padding: 8px 16px; font-size: 14px; }
    .steps { gap: 3px; padding: 0 10px; }
    .steps i { padding: 0 1px 6px; font-size: 12px; }
    .trophy { right: calc(10px + (100cqw - 35px) / 12 - var(--t) / 2); }
    .seats { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; width: min(62cqw, 88cqh); }
    .seats i { font-size: 12px; }
    .keys { display: none; }
  }
  @media (prefers-reduced-motion: reduce) { .tile, .scene i { transition: none; } }
</style>
