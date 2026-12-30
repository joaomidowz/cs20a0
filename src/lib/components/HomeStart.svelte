<script lang="ts">
  // A página inicial: os dois modos principais em cartões grandes e os outros em caixas menores embaixo.
  // Entrar em qualquer um abre a prateleira de modos (ModeShelf), já na caixa daquele modo.
  import { onMount, tick } from 'svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import ModeShelf from '$lib/components/ModeShelf.svelte';
  import { CAREER_SAVE_KEY, HOME_CHOICES, HOME_MENUS, homeCopy, menuOf, readSavedCareer, type HomeChoice, type HomeMenu, type SavedCareer } from '$lib/game/homeCopy';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import type { GameMode, Language } from '$lib/game/types';

  export let language: Language;
  export let online = true;
  /** Modo aberto na prateleira; null mostra a página. Quem guarda é a página, para o voltar do navegador funcionar. */
  export let choice: HomeChoice | null = null;
  export let onEnter: (choice: HomeChoice) => void;
  export let onChoice: (choice: HomeChoice) => void;
  export let onBack: () => void;
  export let onMode: (mode: GameMode) => void;
  /** Nome de quem já entrou na conta; null para quem não entrou. */
  export let accountName: string | null = null;

  const OTHERS = ['premier', 'faceit', 'pro', 'dynasty', 'room'] as const;
  const CARDS = ['s1mple-feliz', 'fallen-feliz', 'zywoo-feliz'];

  let career: SavedCareer | null = null;
  let root: HTMLElement;
  /** De onde a pessoa saiu pelo teclado: ao voltar, o foco volta para o mesmo modo. */
  let from: HomeChoice | null = null;

  onMount(() => {
    try { career = readSavedCareer(localStorage.getItem(CAREER_SAVE_KEY)); } catch { /* sem armazenamento, é como não ter carreira */ }
  });

  $: copy = homeCopy(language);
  let options: readonly HomeMenu[] = HOME_MENUS;
  $: options = online ? HOME_MENUS : HOME_MENUS.filter((id) => id !== 'online');
  $: others = OTHERS.filter((id) => options.includes(menuOf(id)));

  async function open(event: MouseEvent, id: HomeChoice) {
    onEnter(id);
    // Clique vindo do teclado: o foco entra no botão de jogar da prateleira.
    if (event.detail !== 0) return;
    from = id;
    await tick();
    root?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true });
  }
  async function leave() {
    onBack();
    if (!from) return;
    const id = from;
    from = null;
    await new Promise((done) => window.setTimeout(done, 60));
    root?.querySelector<HTMLElement>(`[data-mode="${id}"]`)?.focus({ preventScroll: true });
  }
</script>

<div class="home" bind:this={root}>
  {#if choice}
    <ModeShelf {choice} menus={options} {language} {career} {accountName} {onChoice} onBack={leave} {onMode}><slot /></ModeShelf>
  {/if}
  <div class="scene" aria-hidden="true" hidden={choice !== null} style={`background-image: url(${mapImageSrc('inferno')})`}></div>

  <section class="start" hidden={choice !== null}>
    <h1>{copy.headline} <em>{copy.headlineEnd}</em></h1>

    {#if career?.active}
      <a class="resume" href="/player-career">
        <TeamBadge id={career.orgId} orgId={career.orgId} name={career.orgName} size="md" />
        <span><b>{career.nick}</b><small>{career.next ? `${copy.next}: ${career.next}` : career.orgName}</small></span>
        <strong>{career.overall}</strong>
        <em><i>{copy.resume}</i><i aria-hidden="true">{copy.resumeShort}</i></em>
      </a>
    {/if}

    <div class="main" class:alone={!online}>
      <button type="button" class="card player" data-mode="player" on:click={(event) => open(event, 'player')}>
        <span class="art" aria-hidden="true">
          <i class="map" style={`background-image: url(${mapImageSrc('inferno')})`}></i>
          <img src="/licensed/home/molodoy-mvp.webp" alt="" decoding="async" />
          <i class="trophy"></i>
        </span>
        <span class="body"><small>{copy.menus.career.title}</small><strong>{copy.choices.player.title}</strong><span>{copy.choices.player.text}</span></span>
        <span class="foot">{copy.play}</span>
      </button>
      {#if online}
        <button type="button" class="card account" data-mode="account" on:click={(event) => open(event, 'account')}>
          <span class="art" aria-hidden="true"><span class="cards">{#each CARDS as nick}<img src={`/licensed/home/${nick}.webp`} alt="" decoding="async" />{/each}</span></span>
          <span class="body"><small>{copy.menus.online.title}</small><strong>{copy.choices.account.title}</strong><span>{copy.accountText}</span></span>
          <span class="foot">{copy.play}</span>
        </button>
      {/if}
    </div>

    <div class="others" role="group" aria-labelledby="home-others">
      <p id="home-others">{copy.others}</p>
      {#each others as id (id)}
        <button type="button" class={id} data-mode={id} on:click={(event) => open(event, id)}><b>{copy.choices[id].title}</b><small>{copy.hints[id]}</small></button>
      {/each}
    </div>

    <!-- Todos os modos em texto desde o começo: é o que o buscador lê da página inicial. -->
    <div hidden><p>{copy.lead}</p><ul>{#each options.flatMap((id) => HOME_CHOICES[id]) as id}<li><h2>{copy.choices[id].title}</h2><p>{copy.choices[id].text} {copy.choices[id].short}</p></li>{/each}</ul></div>
  </section>
</div>

<style>
  /* O palco é escuro nos dois temas, como a Transmissão. */
  .home { --text: #f4f8f9; --muted: #a9b5bc; --line: #46535c; --surface: #0f1519; --surface-2: #18212a; --accent: #c8ff32; --gold: #ffc83d; position: relative; overflow: hidden; background: #080a0c; color: var(--text); isolation: isolate; }
  .scene { position: absolute; inset: -30px; z-index: -1; background-position: center; background-size: cover; filter: blur(9px) brightness(.24); }
  .home [hidden] { display: none; }

  .start { display: flex; flex-direction: column; gap: clamp(10px, 1.8dvh, 18px); box-sizing: border-box; width: min(1872px, calc(100% - 64px)); height: calc(100dvh - 68px); min-height: 540px; max-height: 1100px; margin-inline: auto; padding: clamp(12px, 2.4dvh, 26px) 0 clamp(14px, 2.6dvh, 28px); }
  h1 { flex: none; margin: 0; font: 900 clamp(34px, min(4vw, 6.4dvh), 76px)/1.02 var(--display); letter-spacing: 0; text-transform: uppercase; text-wrap: balance; }
  h1 em { color: var(--accent); font-style: normal; }

  /* Quem já tem carreira volta para ela com um toque. */
  .resume { display: flex; flex: none; align-items: center; gap: 14px; min-height: 60px; box-sizing: border-box; padding: 6px 6px 6px 10px; border: 1px solid #5b6a73; background: rgb(15 21 25 / .92); color: var(--text); text-decoration: none; }
  .resume span:not(:global(.team-badge)) { display: grid; flex: 1; gap: 3px; min-width: 0; }
  .resume b { font: 900 24px/1 var(--display); text-transform: uppercase; }
  .resume small { color: var(--muted); text-transform: capitalize; font: 500 14px/1.2 var(--body); }
  .resume b, .resume small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .resume strong { color: var(--accent); font: 900 34px/.9 var(--display); font-variant-numeric: tabular-nums; }
  .resume em { display: grid; flex: none; align-self: stretch; place-items: center; min-height: 48px; padding: 0 18px; background: var(--accent); color: #0c0f04; font: 900 19px/1 var(--display); font-style: normal; text-transform: uppercase; }

  .resume i { font-style: normal; }
  .resume i:last-child { display: none; }

  .main { display: grid; flex: 1; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: clamp(12px, 1.2vw, 20px); min-height: 0; }
  .main.alone { grid-template-columns: minmax(0, 1fr); }
  .card { --tone: var(--accent); --ink: #0c0f04; position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; min-width: 0; min-height: 0; padding: 0; overflow: hidden; border: 3px solid var(--tone); background: #0c1216; color: var(--text); text-align: left; cursor: pointer; isolation: isolate; }
  .card.account { --tone: var(--gold); --ink: #171003; background: #17120b; }
  .art { position: absolute; inset: 0 0 var(--foot); z-index: -1; display: block; container-type: size; }
  .card { --foot: clamp(50px, 8dvh, 78px); container: card / size; }
  .map { position: absolute; inset: 0; background-position: center; background-size: cover; }
  .player .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgb(10 16 20 / .82) 0, rgb(10 16 20 / .45) 42%, transparent 66%), linear-gradient(transparent 40%, rgb(10 16 20 / .8) 86%, #0a1014); }
  .player img { position: absolute; z-index: 1; right: 5%; bottom: 0; width: auto; height: 94%; -webkit-mask-image: linear-gradient(#000 84%, transparent); mask-image: linear-gradient(#000 84%, transparent); }
  /* Cartão mais alto que largo (tablet em pé): a foto sobe, para o texto não cair em cima das medalhas. */
  @container (max-aspect-ratio: 1 / 1) { .player img { right: 0; bottom: 25%; height: min(72%, 112cqw); } }
  /* A folha do troféu tem 24 quadros de 320x400; aqui fica o primeiro, parado. */
  .trophy { --t: min(18cqw, 40cqh); position: absolute; z-index: 1; top: 7cqh; left: 5cqw; width: var(--t); height: calc(var(--t) * 1.25); background: url('/career/trophies/major.webp') 0 0 / calc(var(--t) * 24) 100% no-repeat; }
  .cards { position: absolute; top: 6cqh; left: 50%; display: flex; gap: 2cqw; translate: -50%; }
  .cards img { box-sizing: border-box; width: min(20cqw, 32cqh); aspect-ratio: 3 / 4; border: 2px solid var(--gold); background: #2b2210; object-fit: cover; object-position: top; }
  .body { display: grid; align-self: end; gap: clamp(4px, .8dvh, 8px); padding: 0 clamp(16px, 1.6vw, 30px) clamp(10px, 1.8dvh, 20px); }
  .body small { color: var(--tone); font: 700 clamp(14px, 1.8dvh, 18px)/1 var(--body); }
  .body strong { font: 900 clamp(44px, min(5.4vw, 10dvh), 104px)/.88 var(--display); text-transform: uppercase; white-space: nowrap; }
  .body span { color: #dbe3e7; font: 500 clamp(15px, 2dvh, 20px)/1.3 var(--body); text-wrap: pretty; }
  .foot { display: flex; align-items: center; height: var(--foot); padding: 0 clamp(16px, 1.6vw, 30px); background: var(--tone); color: var(--ink); font: 900 clamp(26px, 4.2dvh, 40px)/1 var(--display); text-transform: uppercase; }

  .others { display: grid; flex: none; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; grid-template-rows: auto auto; gap: 8px clamp(8px, .9vw, 16px); }
  .others p { grid-row: 1; grid-column: 1; margin: 0; color: #b9c4ca; font: 600 15px/1.2 var(--body); }
  .others button { --tone: #e6ebec; grid-row: 2; display: grid; align-content: center; gap: 4px; min-width: 0; min-height: clamp(56px, 9dvh, 84px); padding: 6px 14px 6px 18px; border: 1px solid var(--line); border-left: 0; background: var(--surface); box-shadow: inset 6px 0 var(--tone); color: var(--text); text-align: left; cursor: pointer; }
  .others .faceit { --tone: #8d9aa1; } .others .pro { --tone: #c8ff32; } .others .dynasty { --tone: #f1d27a; } .others .room { --tone: #4a66ff; }
  .others b { font: 900 clamp(20px, min(3.6dvh, 2.4vw), 34px)/1 var(--display); text-transform: uppercase; white-space: nowrap; }
  .others small { overflow: hidden; color: var(--muted); font: 500 14px/1.2 var(--body); text-overflow: ellipsis; white-space: nowrap; }

  .card:focus-visible, .others button:focus-visible, .resume:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
  @media (hover: hover) {
    .card:hover { border-color: #fff; } .card:hover .foot { background: #fff; color: #0b0f12; }
    .others button:hover { border-color: #fff; background: var(--surface-2); }
    .resume:hover { border-color: var(--accent); }
  }

  /* Tela em pé: um cartão embaixo do outro, com a pessoa à direita do texto. */
  @media (max-width: 860px) {
    .start { gap: 10px; width: calc(100% - 32px); min-height: 520px; max-height: 960px; padding: 12px 0 14px; }
    h1 { font-size: min(8.2vw, 46px); }
    .resume { gap: 10px; min-height: 54px; }
    .resume b { font-size: 20px; }
    .resume strong { font-size: 28px; }
    .resume em i:first-child { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .resume em i:last-child { display: block; }
    .resume em { min-height: 42px; padding: 0 12px; font-size: 17px; }
    .main { grid-template-columns: minmax(0, 1fr); grid-auto-rows: minmax(0, 1fr); gap: 10px; }
    .card { --foot: 46px; border-width: 2px; }
    .map { left: 36%; }
    .player .art::after { background: linear-gradient(90deg, #0c1216 36%, rgb(12 18 22 / .5) 62%, transparent); }
    .player img { right: 0; height: 95%; }
    .trophy { display: none; }
    .cards { right: 10px; left: auto; gap: 4px; top: 12px; translate: none; }
    .cards img { width: min(16cqw, 22cqh); }
    .body { gap: 5px; padding: 0 14px 10px; }
    .body small { font-size: 14px; }
    .body strong { font-size: min(12.4vw, 60px); }
    .body span { max-width: 56%; font-size: 14px; }
    .player .body span { max-width: 46%; }
    .account .body span { max-width: none; }
    .foot { padding: 0 14px; font-size: 25px; }
    .others { grid-template-columns: repeat(6, minmax(0, 1fr)); grid-template-rows: none; grid-auto-flow: row; gap: 8px; }
    .others p, .others button { grid-row: auto; }
    .others p { grid-column: 1 / -1; font-size: 14px; }
    .others button { grid-column: span 2; min-height: 46px; padding: 4px 8px 4px 15px; }
    .others .dynasty, .others .room { grid-column: span 3; }
    .others b { font-size: 23px; }
    .others small { display: none; }
  }
  /* Celular baixo: some primeiro o rótulo, depois o texto; o nome do modo e o botão sempre cabem. */
  @container card (max-height: 196px) { .body small { display: none; } }
  @container card (max-height: 176px) { .body span { display: none; } }
  @container card (max-height: 176px) and (max-width: 520px) { .body strong { font-size: 8.6vw; } .cards { top: 50%; translate: 0 -50%; } .cards img { width: min(10.5cqw, 58cqh); } }
  /* Celular deitado: os dois cartões lado a lado e os outros modos numa linha só. */
  @media (max-height: 480px) and (orientation: landscape) {
    .start { gap: 8px; min-height: 316px; padding: 8px 0 10px; }
    .start:has(.resume) { min-height: 372px; }
    h1 { font-size: 28px; }
    .resume { min-height: 48px; }
    .main { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: auto; }
    .main.alone { grid-template-columns: minmax(0, 1fr); }
    .card { --foot: 42px; }
    .card .body strong { font-size: min(5.2vw, 44px); }
    .account .cards { top: 10px; translate: none; }
    .account .cards img { width: min(13cqw, 25cqh); }
    .others { grid-template-columns: none; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; }
    .others p { display: none; }
    .others button, .others .dynasty, .others .room { grid-row: 1; grid-column: auto; min-height: 46px; padding: 4px 6px 4px 14px; }
    .others b { font-size: clamp(18px, 2.5vw, 23px); }
    .others small { display: none; }
  }
</style>
