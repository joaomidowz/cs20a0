<script lang="ts">
  // A moldura da partida fora da Carreira (Normal, Ranked, Pro, Dinastia e online): a faixa de cima com AO VIVO, a fase e
  // os controles, e a Transmissão enchendo o resto da janela. A partida fica em uma tela só e nada muda de lugar; no
  // celular em pé a mesma faixa se divide em três linhas (fase, abas e, embaixo, a mão). Com `open` (plano da série, Major,
  // time) a página volta a rolar.
  import { onMount, type Snippet } from 'svelte';
  import { CAST_COPY } from '$lib/game/castCopy';
  import type { Language } from '$lib/game/types';

  export let language: Language = 'pt-BR';
  /** A fase com a campanha nela: "Stage 3 · 2-1". */
  export let title: string;
  export let step = '';
  export let over = false;
  export let open = false;
  /** Quem controla é o host e você não é: o estado aparece em texto, sem botão apagado. */
  export let state = '';
  export let head: Snippet | null = null;
  export let tabs: Snippet | null = null;
  export let mode: Snippet | null = null;
  export let gear: Snippet | null = null;
  /** No celular, a linha embaixo da partida: velocidade, pausa e o botão do momento. */
  export let hand: Snippet | null = null;
  export let children: Snippet | null = null;

  let root: HTMLElement;
  let top = 0;
  $: copy = CAST_COPY[language].frame;

  /** Onde a moldura começa, contado por offsetTop: a entrada animada da página não entra na conta. */
  function measure() {
    let at = 0;
    for (let node: HTMLElement | null = root; node; node = node.offsetParent as HTMLElement | null) at += node.offsetTop;
    top = at;
  }

  onMount(() => {
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(document.body);
    return () => watch.disconnect();
  });
</script>

<svelte:window on:resize={measure} />

<section class="match-frame" class:open bind:this={root} style={`--top: ${top}px`}>
  <div class="strip">
    <div class="head">
      <span class="tag" class:over>{#if !over}<i></i>{/if}{over ? copy.over : copy.live}</span>
      <h1>{title}</h1>
      {#if step}<span class="step">{step}</span>{/if}
      {#if head}{@render head()}{/if}
    </div>
    <div class="tabs">{#if tabs}{@render tabs()}{/if}</div>
    <div class="mode">{#if mode}{@render mode()}{/if}</div>
    {#if state}<span class="state">{state}</span>{/if}
    <div class="hand">{#if hand}{@render hand()}{/if}</div>
    <div class="gear">{#if gear}{@render gear()}{/if}</div>
  </div>
  <div class="body">{#if children}{@render children()}{/if}</div>
</section>

<style>
  .match-frame { --gear-size: 36px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box; width: min(1872px, calc(100% - 24px)); height: max(520px, calc(100dvh - var(--top, 69px))); margin-inline: auto; padding: 10px 0 12px; }
  .match-frame.open { height: auto; min-height: calc(100dvh - var(--top, 69px)); }
  /* No claro, os tons da Carreira um passo mais escuros: texto pequeno passa de 4,5:1 também em cima de --surface-2. */
  :global(:root[data-theme='light']) .match-frame { --muted: #566069; --accent: #4f6900; --accent-2: #b03a0c; --danger: #b4231c; }

  .strip { position: relative; z-index: 6; display: flex; flex: none; align-items: center; gap: 12px; height: 52px; padding: 0 8px 0 14px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
  .strip > * { flex: none; }
  .strip > div:empty { display: none; }
  .strip .head { display: flex; flex: 1 1 0; align-items: center; gap: 12px; min-width: 0; }
  .head > :global(*) { flex: none; }
  .tag { display: inline-flex; align-items: center; gap: 7px; color: var(--danger); font: 900 12px/1 var(--body); letter-spacing: .14em; white-space: nowrap; }
  .tag i { width: 8px; height: 8px; background: var(--danger); animation: blink 1.2s infinite; }
  .tag.over { color: var(--accent); }
  @keyframes blink { 50% { opacity: .3; } }
  h1 { flex: 0 1 auto; min-width: 0; margin: 0; overflow: hidden; color: var(--text); font: 800 20px/1.1 var(--display); letter-spacing: 0; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .step { padding: 5px 9px; border: 1px solid var(--line); color: var(--text); font: 700 13px/1 var(--body); white-space: nowrap; }
  .state { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .hand { display: flex; align-items: center; gap: 12px; }
  .gear { order: 1; }
  .hand { order: 2; }

  /* Os controles que cada modo põe na faixa. */
  .strip :global(.segmented-control) { gap: 3px; padding: 1px; }
  .strip :global(.segmented-control button) { min-width: 66px; min-height: 32px; padding: 0 8px; font: 700 12px/1 var(--body); letter-spacing: .02em; }
  .strip :global(.gear-button) { min-height: var(--gear-size); border-radius: 0; }
  .strip :global(.frame-btn) { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 36px; min-height: 36px; margin: 0; padding: 0 14px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); border-radius: 0; background: var(--surface-2); color: var(--text); font: 700 13px/1.1 var(--body); letter-spacing: .02em; white-space: nowrap; cursor: pointer; }
  .strip :global(.frame-btn:hover:not(:disabled)) { border-color: var(--accent); color: var(--accent); }
  .strip :global(.frame-btn:disabled) { border-style: dashed; background: transparent; color: var(--muted); cursor: default; }
  .strip :global(.frame-btn.icon) { width: 36px; padding: 0; }
  .strip :global(.frame-btn.icon svg) { width: 18px; height: 18px; }
  .strip :global(.frame-btn[aria-pressed='true']) { border-color: var(--accent); color: var(--accent); }
  .strip :global(.frame-btn.link) { padding: 0 6px; border-color: transparent; background: none; color: var(--muted); }
  .strip :global(.frame-btn.link.armed) { border-color: var(--accent-2); color: var(--accent-2); }
  /* O botão do momento (iniciar, pular, próxima) ocupa sempre o mesmo lugar. */
  .strip :global(.frame-btn.moment) { width: 158px; padding: 0 6px; white-space: normal; }
  .strip :global(.frame-btn.go:not(:disabled)) { border-color: var(--accent); background: var(--accent); color: #0c0f04; font-weight: 800; }
  :global(:root[data-theme='light']) .strip :global(.frame-btn.go:not(:disabled)) { color: #fff; }
  .strip :global(.frame-btn.go.warn:not(:disabled)) { border-color: var(--accent-2); background: var(--accent-2); color: #140602; }
  :global(:root[data-theme='light']) .strip :global(.frame-btn.go.warn:not(:disabled)) { color: #fff; }

  .body { flex: 1 1 0; min-width: 0; min-height: 0; }
  .body > :global(.on-air) { height: 100%; min-height: 0; }
  .open > .body { flex: 1 0 auto; }
  .open > .body > :global(.on-air) { height: auto; }
  /* O que rola: plano da série, o Major inteiro, o time. */
  .body > :global(.on-page) { display: grid; gap: 14px; width: min(1180px, 100%); margin: 6px auto 48px; }
  .body > :global([hidden]) { display: none; }

  @media (max-width: 1499px) {
    .strip, .hand, .strip .head { gap: 10px; }
    h1 { font-size: 18px; }
    .strip :global(.segmented-control button) { min-width: 56px; padding: 0 6px; font-size: 11.5px; }
    .strip :global(.frame-btn.moment) { width: 142px; }
  }
  @media (max-height: 899px) {
    .match-frame { gap: 8px; padding: 6px 0 8px; }
    .strip { height: 44px; }
  }

  /* Celular e tablet em pé: a faixa vira a moldura. Fase e engrenagem, abas e modo, a partida, e o que a mão usa embaixo. */
  @media (max-width: 1023px) {
    .match-frame, .match-frame.open { --gear-size: 40px; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: 40px 44px minmax(0, 1fr) 50px; gap: 6px; width: 100%; height: max(470px, calc(100dvh - var(--top, 69px))); padding: 6px 8px calc(8px + env(safe-area-inset-bottom)); }
    .match-frame.open { grid-template-rows: 40px 44px minmax(min-content, 1fr); height: auto; }
    .strip { display: contents; }
    .strip .head { grid-area: 1 / 1 / auto / -1; gap: 9px; padding: 0 calc(var(--gear-size) + 8px) 0 4px; }
    .strip .gear { position: relative; z-index: 6; grid-area: 1 / 2; justify-self: end; }
    .strip .tabs { grid-area: 2 / 1; }
    .strip .mode { grid-area: 2 / 2; }
    .strip .hand { position: relative; z-index: 6; display: flex; grid-area: 4 / 1 / auto / -1; gap: 6px; min-width: 0; }
    .strip .state { grid-area: 2 / 2; align-self: center; max-width: 170px; padding-left: 8px; font-size: 12px; text-align: right; }
    .open .strip .hand { display: none; }
    .body { grid-area: 3 / 1 / auto / -1; }
    h1 { font-size: 19px; }
    .strip :global(.segmented-control) { width: 100%; height: 100%; }
    .strip :global(.segmented-control button) { min-width: 0; min-height: 0; padding: 0 8px; font-size: 12px; }
    .strip :global(.frame-btn) { height: 40px; }
    .hand :global(.segmented-control) { flex: 1 1 0; width: auto; height: 50px; }
    .hand :global(.segmented-control button) { padding: 0 2px; font-size: 12.5px; letter-spacing: 0; text-transform: none; }
    .hand :global(.frame-btn) { height: 50px; min-height: 50px; }
    .hand :global(.frame-btn.icon) { flex: none; width: 50px; }
    .strip .hand :global(.frame-btn.moment) { flex: 0 0 124px; width: 124px; line-height: 1.15; white-space: normal; }
  }
  /* Quem não controla a velocidade tem a linha de baixo só para os dois botões: eles dividem a largura. */
  @media (max-width: 1023px) {
    .strip .hand:not(:has(:global(.segmented-control))) > :global(*) { flex: 1 1 0; width: auto; }
    .strip .hand:not(:has(:global(.segmented-control))) :global(.frame-btn.matches.matches) { width: 100%; }
    .strip .hand:not(:has(:global(.segmented-control))) :global(.matches span) { display: inline; }
  }
  /* Com o botão "Sala" ao lado, a faixa mais apertada solta o MD: a tira de mapas embaixo já mostra quantos são. */
  @media (max-width: 479px), (min-width: 1024px) and (max-width: 1279px) { .strip .head:has(:global(.room-chip)) .step { display: none; } }
  @media (max-width: 1023px) and (max-height: 599px) {
    .match-frame { gap: 4px; padding-block: 4px; }
  }

  /* Partida na tela inteira: o rodapé do site volta quando a página rola. O online perde a largura e a folga da página. */
  :global(body:has(.match-frame:not(.open)) .site-footer) { display: none; }
  :global(main.page-content.wide.shell:has(.match-frame)) { width: 100%; max-width: none; min-height: 0; padding: 0; }
  @media (max-width: 1023px) and (max-height: 599px) { :global(body:has(.match-frame:not(.open)) .nav) { display: none; } }
  @media (prefers-reduced-motion: reduce) { .tag i { animation: none; } }
</style>
