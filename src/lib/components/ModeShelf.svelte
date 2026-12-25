<script lang="ts">
  // Os modos como jogos na prateleira: a caixa escolhida sai girando, solta o disco e mostra o que é aquele modo.
  // Setas, arrastar para o lado ou um toque na prateleira trocam a caixa. Quem está nas capas muda a cada visita.
  import { onMount, tick } from 'svelte';
  import { fly } from 'svelte/transition';
  import GameBox from '$lib/components/GameBox.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { drawCoverCast } from '$lib/game/coverCast';
  import { HOME_CHOICES, homeCopy, menuOf, type HomeChoice, type HomeMenu, type SavedCareer } from '$lib/game/homeCopy';
  import type { GameMode, Language } from '$lib/game/types';

  export let choice: HomeChoice;
  export let menus: readonly HomeMenu[];
  export let language: Language;
  export let career: SavedCareer | null = null;
  export let accountName: string | null = null;
  export let onChoice: (choice: HomeChoice) => void;
  export let onBack: () => void;
  export let onMode: (mode: GameMode) => void;

  const COLORS: Record<HomeChoice, { bg: string; ink: string }> = {
    premier: { bg: '#e6ebec', ink: '#0b0f12' }, faceit: { bg: '#0b0e10', ink: '#f4f8f9' }, pro: { bg: '#c8ff32', ink: '#0b0f05' },
    dynasty: { bg: '#0f3a2d', ink: '#f1d27a' }, player: { bg: '#12283f', ink: '#8ff2ff' }, room: { bg: '#2340e0', ink: '#ffffff' }, account: { bg: '#17120b', ink: '#ffd24d' }
  };
  const cast = drawCoverCast();
  let stage: HTMLElement;
  let code = '';
  let swipe: number | null = null;
  let calm = false;

  $: copy = homeCopy(language);
  $: item = copy.choices[choice];
  $: menu = menuOf(choice);
  $: all = menus.flatMap((id) => HOME_CHOICES[id]);

  onMount(() => {
    calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // As outras capas chegam antes de alguém pedir, para a caixa nunca girar em branco.
    for (const star of Object.values(cast.stars)) new Image().src = star.cutout;
  });

  async function go(to: HomeChoice) {
    if (to === choice) return;
    const inside = (document.activeElement as HTMLElement | null)?.classList.contains('go');
    onChoice(to);
    if (inside) { await tick(); stage?.querySelector<HTMLElement>('.go')?.focus({ preventScroll: true }); }
  }
  const step = (by: number) => go(all[(all.indexOf(choice) + by + all.length) % all.length]);
  function keys(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (event.altKey || event.ctrlKey || event.metaKey || target.closest('input, select, textarea, [role="dialog"]')) return;
    if (event.key === 'Escape') onBack();
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); void step(event.key === 'ArrowLeft' ? -1 : 1); }
    else if (event.key === 'Enter' && target === document.body && !event.repeat) { event.preventDefault(); stage.querySelector<HTMLElement>('.go')?.click(); }
  }
  let swiped = false;
  function press(event: PointerEvent) { swiped = false; swipe = event.pointerType === 'mouse' || (event.target as HTMLElement).closest('input') ? null : event.clientX; }
  function lift(event: PointerEvent) {
    if (swipe === null) return;
    const by = event.clientX - swipe;
    swipe = null;
    if (Math.abs(by) > 44) { swiped = true; void step(by > 0 ? -1 : 1); }
  }
  /** Quem arrastou para trocar de caixa não quis apertar o que estava embaixo do dedo. */
  function guard(event: MouseEvent) { if (swiped) { swiped = false; event.preventDefault(); event.stopPropagation(); } }
  /** Só letras e números, em maiúsculas: o campo nunca guarda o que o servidor recusaria. */
  function typeCode(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    code = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    input.value = code;
  }
</script>

<svelte:window on:keydown={keys} />

<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events -->
<div class="studio" bind:this={stage} on:pointerdown={press} on:pointerup={lift} on:pointercancel={() => (swipe = null)} on:click|capture={guard}>
  <div class="stage">
    <div class="top">
      <button type="button" class="back" on:click={onBack}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg>{copy.back}</button>
      <div class="menus" role="group" aria-label={copy.allModes}>{#each menus as id}<button type="button" aria-pressed={id === menu} on:click={() => { if (id !== menu) void go(HOME_CHOICES[id][0]); }}>{copy.menus[id].title}</button>{/each}</div>
      <!-- A engrenagem só vale para as partidas do Manager. O lugar fica guardado para nada andar ao trocar. -->
      <div class="gear" class:off={menu !== 'manager'}><slot /></div>
    </div>

    <div class="show">
      {#key choice}<div class="spot" out:fly={{ y: 160, duration: calm ? 0 : 200 }}><GameBox {choice} {cast} {language} colors={COLORS[choice]} /></div>{/key}
    </div>

    {#key choice}
      <section class="about {choice}">
        <h1 style={`--len: ${item.title.length}`}>{item.title}</h1>
        {#if choice === 'player' && career}
          <div class="you">
            <TeamBadge id={career.orgId} orgId={career.orgId} name={career.orgName} size="lg" />
            <span><b style={`--len: ${Math.max(5, career.nick.length)}`}>{career.nick}</b><small>{career.active ? (career.next ? `${copy.next}: ${career.next}` : career.orgName) : copy.finished}</small></span>
            <strong>{career.overall}</strong>
          </div>
        {:else}<p class="text">{item.text}</p>{/if}
        <dl>{#each item.facts as [label, value]}<div><dt>{label}</dt><dd>{value}</dd></div>{/each}</dl>
        {#if choice === 'player'}
          <a class="go" href="/player-career">{career ? (career.active ? copy.resume : copy.seeCareer) : item.cta}{#if copy.careerLanguage}<small>{copy.careerLanguage}</small>{/if}</a>
        {:else if choice === 'room'}
          <a class="go" href="/online#sala">{item.cta}</a>
          <form class="code" on:submit|preventDefault={() => { if (code.length === 8) window.location.href = `/online?room=${code}`; }}>
            <label for="home-code">{copy.roomCode}</label>
            <span class="cells">
              {#each Array(8) as _, cell}<i class:on={cell < code.length} aria-hidden="true">{code[cell] ?? ''}</i>{/each}
              <input id="home-code" value={code} on:input={typeCode} maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" />
            </span>
            <button type="submit" disabled={code.length !== 8}>{copy.join}</button>
          </form>
        {:else if choice === 'account'}
          <a class="go" href={accountName ? '/online' : '/online/conta'}>{accountName ? copy.findMatch : item.cta}{#if accountName}<small>{copy.playingAs} {accountName}</small>{/if}</a>
        {:else}
          {@const mode = choice}
          <button class="go" type="button" aria-label={`${item.cta}: ${item.title}`} on:click={() => onMode(mode)}>{item.cta}</button>
        {/if}
      </section>
    {/key}
  </div>

  <nav class="shelf" aria-label={copy.allModes}>
    <div>{#each all as id (id)}<button type="button" class:on={id === choice} aria-current={id === choice ? 'true' : undefined} style={`--bg: ${COLORS[id].bg}; --ink: ${COLORS[id].ink}`} on:click={() => go(id)}><i></i><span>{copy.choices[id].title}</span></button>{/each}</div>
  </nav>
</div>

<style>
  /* Estúdio claro, nos dois temas: é a luz que faz as caixas parecerem objetos. */
  .studio { --text: #0b0f12; --muted: #46535b; --line: #8d9aa1; --surface: #f4f7f8; --surface-2: #dfe5e7; --accent: #0b0f12; display: grid; grid-template-rows: minmax(0, 1fr) auto; height: calc(100dvh - 68px); min-height: 560px; overflow: hidden; background: linear-gradient(#dfe5e7, #c9d2d6 78%, #b9c4c9); color: #0b0f12; touch-action: pan-y; }
  .stage { display: grid; grid-template: 'show top' auto 'show about' minmax(0, 1fr) / minmax(0, 1.32fr) minmax(0, 1fr); gap: 0 clamp(20px, 3vw, 64px); width: min(1720px, calc(100% - 96px)); min-height: 0; margin-inline: auto; }

  .top { grid-area: top; display: flex; align-items: center; gap: 12px 26px; min-width: 0; padding-top: clamp(14px, 2.8dvh, 30px); }
  .back { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 18px 0 12px; border: 2px solid #0b0f12; background: none; color: #0b0f12; font: 700 15px/1 var(--body); cursor: pointer; }
  .back svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 3; }
  .menus { display: flex; gap: clamp(14px, 1.6vw, 30px); min-width: 0; }
  .menus button { min-height: 48px; padding: 4px 0 0; border: 0; border-bottom: 4px solid transparent; background: none; color: #46535b; font: 800 24px/1 var(--display); cursor: pointer; }
  .menus button[aria-pressed='true'] { border-color: #0b0f12; color: #0b0f12; }
  .gear { margin-left: auto; }
  .gear.off { visibility: hidden; }

  .show { grid-area: show; position: relative; min-width: 0; min-height: 0; container-type: size; }
  .spot { position: absolute; inset: 0; }

  .about { grid-area: about; display: flex; flex-direction: column; justify-content: center; min-width: 0; min-height: 0; padding: 8px 0 14px; container-type: inline-size; }
  .about > * { animation: enter .42s cubic-bezier(.2, .8, .2, 1) backwards; }
  .about > :nth-child(2) { animation-delay: .06s; } .about > :nth-child(3) { animation-delay: .12s; } .about > :nth-child(4) { animation-delay: .18s; } .about > :nth-child(5) { animation-delay: .24s; }
  h1 { margin: 0 0 0 -3px; font: 900 min(calc(100cqw / var(--len) / .54), 21dvh, 190px)/.88 var(--display); letter-spacing: -.01em; text-transform: uppercase; white-space: nowrap; }
  .text { max-width: 36ch; margin: clamp(10px, 2dvh, 20px) 0 clamp(12px, 2.2dvh, 24px); font: 500 clamp(17px, 2.5dvh, 23px)/1.42 var(--body); text-wrap: pretty; }
  dl { margin: 0 0 clamp(14px, 2.6dvh, 28px); font: 500 clamp(15px, 2dvh, 18px)/1.25 var(--body); }
  dl div { display: flex; justify-content: space-between; gap: 20px; padding: clamp(7px, 1.35dvh, 14px) 0; border-top: 2px solid #a3b0b6; }
  dt { color: #3f4b53; }
  dd { margin: 0; font-weight: 700; text-align: right; }
  .go { display: flex; align-items: center; justify-content: center; gap: 16px; min-height: clamp(54px, 8.6dvh, 76px); padding: 8px 20px; border: 0; background: #0b0f12; color: #fff; font: 900 clamp(26px, 4.2dvh, 38px)/1 var(--display); text-decoration: none; text-transform: uppercase; cursor: pointer; }
  .go small { font: 600 14px/1.25 var(--body); text-transform: none; }
  .go:focus-visible, .back:focus-visible, .menus button:focus-visible, .shelf button:focus-visible { outline: 3px solid #0b0f12; outline-offset: 4px; }
  @media (hover: hover) { .go:hover { background: #c8ff32; color: #0b0f05; } .back:hover { background: #0b0f12; color: #fff; } .menus button:hover { color: #0b0f12; } }

  .you { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 14px; margin: clamp(10px, 2dvh, 20px) 0; padding: 12px 16px; background: #12283f; color: #fff; }
  .you span { display: grid; gap: 3px; min-width: 0; }
  .you b { overflow: hidden; color: #8ff2ff; font: 900 min(34px, calc((100cqw - 190px) / var(--len) / .52))/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .you small { overflow: hidden; font: 600 14px/1.3 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .you strong { font: 900 56px/.85 var(--display); }

  .code { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 14px; margin-top: 12px; }
  .code label { font: 700 15px/1.2 var(--body); }
  .cells { position: relative; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 4px; }
  .cells i { display: grid; place-items: center; height: 48px; background: #fff; color: #1226a0; font: 900 28px/1 var(--display); }
  .cells i.on { box-shadow: inset 0 -4px #2340e0; }
  .cells input { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; color: transparent; font-size: 16px; caret-color: transparent; cursor: text; }
  .cells input:focus-visible { outline: 3px solid #2340e0; outline-offset: 2px; }
  .code button { min-width: 84px; min-height: 48px; border: 2px solid #46535b; background: none; color: #0b0f12; font: 700 15px/1 var(--body); }
  .code button:not(:disabled) { border-color: #2340e0; background: #2340e0; color: #fff; cursor: pointer; }

  .shelf { position: relative; padding: 0 0 clamp(16px, 3dvh, 34px); }
  .shelf::before { content: ''; position: absolute; inset: auto 0 0; height: clamp(16px, 3dvh, 34px); border-top: 4px solid #f4f7f8; background: #8d9aa1; }
  .shelf > div { display: flex; align-items: flex-end; justify-content: space-between; gap: 6px; width: min(1720px, calc(100% - 96px)); margin-inline: auto; }
  .shelf button { position: relative; flex: 1 1 auto; display: flex; align-items: center; gap: 10px; min-width: 0; height: clamp(48px, 7dvh, 64px); padding: 0 14px; border: 0; background: var(--bg); color: var(--ink); font: 900 clamp(19px, 1.85vw, 30px)/1 var(--display); text-transform: uppercase; white-space: nowrap; cursor: pointer; transition: height .28s cubic-bezier(.3, 1.4, .5, 1); }
  .shelf i { flex: none; width: 7px; height: 52%; background: currentColor; }
  .shelf button.on { z-index: 1; height: clamp(60px, 9dvh, 84px); outline: 4px solid #0b0f12; outline-offset: 3px; }
  @media (hover: hover) { .shelf button:not(.on):hover { height: clamp(54px, 8dvh, 74px); } }

  @keyframes enter { from { opacity: 0; translate: 0 22px; } }

  /* Largura curta: a seta sozinha já diz voltar. */
  @media (max-width: 1240px) { .back { width: 48px; padding: 0; justify-content: center; gap: 0; font-size: 0; } .top { gap: 16px; } }

  /* Tela em pé: a caixa em cima, o que ela é embaixo e as lombadas em pé na prateleira. */
  @media (max-width: 860px), (max-aspect-ratio: 1/1) {
    .stage { grid-template: 'top' auto 'show' minmax(0, 1fr) 'about' auto / minmax(0, 1fr); gap: 0; width: calc(100% - 32px); }
    .top { gap: 14px; padding-top: 10px; }
    .back { width: 44px; min-height: 44px; }
    .menus { flex: 1; justify-content: center; gap: 18px; }
    .menus button { min-height: 44px; font-size: 22px; }
    .gear { --gear-size: 44px; margin: 0; }
    .show { --room: 500; margin-top: 8px; }
    .show :global(.rig) { --disc: 104; }
    .about { display: block; padding: 6px 0 12px; }
    h1 { font-size: min(calc(100cqw / var(--len) / .54), 52px); text-align: center; }
    .text { min-height: 4.05em; max-width: 40ch; margin: 6px auto 12px; font-size: 16px; line-height: 1.35; text-align: center; }
    dl { display: none; }
    .go { width: 100%; min-height: 56px; font-size: 28px; }
    .you { margin: 8px 0 12px; padding: 8px 12px; }
    .code { grid-template-columns: minmax(0, 1fr) auto; gap: 6px 8px; margin-top: 8px; }
    .code label { grid-column: 1 / -1; font-size: 14px; }
    .cells i { height: 44px; font-size: 24px; }
    .code button { min-height: 44px; }
    .room .text { min-height: 0; }

    .shelf { padding-bottom: 12px; }
    .shelf::before { height: 12px; border-top-width: 3px; }
    .shelf > div { justify-content: center; gap: 4px; width: calc(100% - 16px); max-width: 620px; padding-top: 6px; }
    .shelf button { flex: 1 1 0; justify-content: center; height: 112px; padding: 8px 0 0; font-size: 18px; }
    .shelf button.on { height: 122px; outline-width: 3px; outline-offset: 1px; }
    .shelf span { writing-mode: vertical-rl; }
    .shelf i { position: absolute; top: 0; left: 0; width: 100%; height: 8px; background: #050607; }
  }
  @media (max-width: 860px) and (max-height: 720px) { .text { display: none; } h1 { margin-bottom: 8px; font-size: min(calc(100cqw / var(--len) / .54), 40px); } .shelf button { height: 100px; font-size: 16px; } .shelf button.on { height: 108px; } }
  /* Notebook baixo: o texto e o botão bastam, o resto está no verso da caixa. */
  @media (max-height: 660px) and (min-width: 861px) { dl { display: none; } }
  @media (prefers-reduced-motion: reduce) { .about > * { animation: none; } .shelf button { transition: none; } }
</style>
