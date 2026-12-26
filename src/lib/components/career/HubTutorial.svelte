<script lang="ts" context="module">
  export interface TourStep {
    key: string;
    /** O valor de data-tour do pedaço da tela que o passo mostra. */
    target: string;
    title: string;
    text: string;
    /** Deixa o alvo à vista (troca de aba) antes de medir. */
    before?: () => void;
  }
</script>

<script lang="ts">
  // O tutorial do começo da carreira: apaga a tela, acende um pedaço dela por vez e diz para que serve. Não simula nada:
  // aponta para os botões de verdade, onde quer que eles estejam nesta largura. Pular sai na hora, em qualquer passo.
  import './hub.css';
  import { onMount, tick } from 'svelte';

  export let steps: TourStep[];
  export let onClose: () => void;

  let at = 0;
  let hole: { top: number; left: number; width: number; height: number } | null = null;
  let panel: HTMLElement | null = null;
  let place = '';
  $: step = steps[at];
  $: last = at >= steps.length - 1;

  const find = () => document.querySelector<HTMLElement>(`[data-tour='${step.target}']`);

  /** Onde a tela acaba para este alvo: no celular o pé fixo tapa o que está atrás dele. */
  function floorOf(node: HTMLElement | null): number {
    const dock = document.querySelector<HTMLElement>('.dock');
    return dock && node && !dock.contains(node) ? dock.getBoundingClientRect().top : window.innerHeight;
  }

  /** O painel vai para o lado do alvo que ele menos tapa; no empate, embaixo, em cima, à direita, à esquerda. */
  function measure() {
    const box = find()?.getBoundingClientRect();
    if (!panel) return;
    const gap = 12;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
    if (!box || !box.width) {
      hole = null;
      place = `top: ${Math.max(gap, (view.height - size.height) / 2)}px; left: ${(view.width - size.width) / 2}px`;
      return;
    }
    hole = { top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 };
    const clampX = (x: number) => Math.max(gap, Math.min(view.width - size.width - gap, x));
    const clampY = (y: number) => Math.max(gap, Math.min(view.height - size.height - gap, y));
    const middleX = clampX(box.left + box.width / 2 - size.width / 2);
    const covered = (spot: { x: number; y: number }) =>
      Math.max(0, Math.min(spot.x + size.width, box.right) - Math.max(spot.x, box.left)) * Math.max(0, Math.min(spot.y + size.height, box.bottom) - Math.max(spot.y, box.top));
    const spot = [
      { x: middleX, y: clampY(box.bottom + gap) },
      { x: middleX, y: clampY(box.top - size.height - gap) },
      { x: clampX(box.right + gap), y: clampY(box.top) },
      { x: clampX(box.left - size.width - gap), y: clampY(box.top) }
    ].reduce((best, next) => (covered(next) < covered(best) ? next : best));
    place = `top: ${Math.round(spot.y)}px; left: ${Math.round(spot.x)}px`;
  }

  async function show(index: number) {
    at = index;
    steps[index].before?.();
    await tick();
    const node = find();
    const floor = floorOf(node);
    const box = node?.getBoundingClientRect();
    if (box && (box.top < 0 || box.bottom > floor)) window.scrollBy({ top: box.top - Math.max(58, (floor - box.height) / 2), behavior: 'instant' });
    // Tela baixa: sem lugar para o painel em cima nem embaixo, sobe a página até o alvo encostar na barra do topo.
    const now = node?.getBoundingClientRect();
    const need = (panel?.offsetHeight ?? 0) + 24;
    if (now && now.top < need && window.innerHeight - now.bottom < need) window.scrollBy({ top: now.top - 58, behavior: 'instant' });
    await tick();
    measure();
  }

  const next = () => (last ? onClose() : void show(at + 1));

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Enter' && event.target === panel) { event.preventDefault(); next(); return; }
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); return; }
    if (event.key !== 'Tab' || !panel) return;
    const stops = [...panel.querySelectorAll<HTMLElement>('button')];
    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (document.activeElement === edge || (event.shiftKey && document.activeElement === panel)) { event.preventDefault(); stops[event.shiftKey ? stops.length - 1 : 0].focus(); }
  }

  onMount(() => {
    panel?.focus({ preventScroll: true });
    void show(0);
    // Rolar a página ou virar o celular muda o alvo de lugar.
    const again = () => measure();
    window.addEventListener('resize', again);
    window.addEventListener('scroll', again, { passive: true });
    return () => { window.removeEventListener('resize', again); window.removeEventListener('scroll', again); };
  });
</script>

<!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
<div class="tour" class:blind={!hole} role="dialog" aria-modal="true" aria-labelledby="tour-title" tabindex="-1" on:keydown={onKey}>
  {#if hole}<span class="hole" aria-hidden="true" style={`top: ${hole.top}px; left: ${hole.left}px; width: ${hole.width}px; height: ${hole.height}px`}></span>{/if}
  <section class="panel" tabindex="-1" bind:this={panel} style={place}>
    <p class="count"><span>Passo {at + 1} de {steps.length}</span><button type="button" class="skip" on:click={onClose}>{last ? 'Fechar' : 'Pular tutorial'}</button></p>
    {#key step.key}<h2 id="tour-title">{step.title}</h2>{/key}
    <p class="text" aria-live="polite">{step.text}</p>
    <ol class="track" aria-hidden="true">{#each steps as item, index (item.key)}<li class:on={index <= at}></li>{/each}</ol>
    <button type="button" class="cx-cta" on:click={next}>{last ? 'Começar' : 'Próximo'}</button>
  </section>
</div>

<style>
  .tour { position: fixed; inset: 0; z-index: 70; outline: none; }
  .tour.blind { background: rgb(4 6 8 / 82%); }
  /* A sombra enorme é o escuro da tela; o buraco dela é o alvo. */
  .hole { position: absolute; box-shadow: 0 0 0 200vmax rgb(4 6 8 / 82%); outline: 1px solid var(--accent); pointer-events: none; }
  .panel { outline: none; position: absolute; display: grid; gap: 10px; box-sizing: border-box; width: min(420px, calc(100vw - 24px)); padding: 14px 16px 16px; border: 1px solid var(--accent); background: var(--surface); box-shadow: 0 18px 44px rgb(0 0 0 / 45%); }
  .count { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0; }
  .count span { color: var(--accent); font: 700 14px/1.2 var(--body); }
  .skip { min-height: 44px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--muted); font: 600 14px/1.2 var(--body); cursor: pointer; }
  h2 { margin: 0; font: 900 32px/1 var(--display); text-transform: uppercase; }
  .text { margin: 0; font: 500 16px/1.45 var(--body); }
  .track { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; margin: 0; padding: 0; list-style: none; }
  .track li { height: 4px; background: var(--line); }
  .track li.on { background: var(--accent); }
  @media (hover: hover) and (pointer: fine) { .skip:hover { color: var(--text); } }
  @media (prefers-reduced-motion: no-preference) {
    h2 { animation: step-in 200ms cubic-bezier(.23, 1, .32, 1); }
    @keyframes step-in { from { opacity: 0; transform: translateX(10px); } }
    .hole { transition: top 220ms cubic-bezier(.23, 1, .32, 1), left 220ms cubic-bezier(.23, 1, .32, 1), width 220ms cubic-bezier(.23, 1, .32, 1), height 220ms cubic-bezier(.23, 1, .32, 1); }
  }
</style>
