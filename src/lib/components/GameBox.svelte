<script lang="ts">
  // A caixinha de um modo: sai da prateleira girando, para de frente e solta o disco. Um toque mostra o verso;
  // com o mouse dá para girar segurando.
  import { onMount } from 'svelte';
  import GameCover from '$lib/components/GameCover.svelte';
  import type { CoverCast } from '$lib/game/coverCast';
  import { homeCopy, type HomeChoice } from '$lib/game/homeCopy';
  import type { Language } from '$lib/game/types';

  export let choice: HomeChoice;
  export let cast: CoverCast;
  export let language: Language;
  export let colors: { bg: string; ink: string };

  /** Giro dado pela pessoa, em graus: 0 é a capa, 180 o verso. */
  let turn = 0;
  let from: { x: number; turn: number } | null = null;
  let moved = false;
  let away = false;
  const uid = `disc-${Math.random().toString(36).slice(2, 8)}`;

  $: copy = homeCopy(language);
  $: item = copy.choices[choice];
  $: back = Math.abs(Math.round(turn / 180)) % 2 === 1;
  $: ring = `${item.title.toUpperCase()}  CS13A0  `.repeat(2);

  function press(event: PointerEvent) {
    moved = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    from = { x: event.clientX, turn };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function drag(event: PointerEvent) {
    if (!from) return;
    const by = event.clientX - from.x;
    if (Math.abs(by) > 5) moved = true;
    if (moved) turn = from.turn + by * 0.6;
  }
  function drop() {
    if (from && moved) turn = Math.round(turn / 180) * 180;
    from = null;
  }
  function flip() {
    if (moved) { moved = false; return; }
    turn += turn > 0 ? -180 : 180;
  }
  onMount(() => {
    const seen = () => { away = document.hidden; };
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  });
</script>

<div class="rig" class:held={from !== null && moved} class:away style={`--bg: ${colors.bg}; --ink: ${colors.ink}`}>
  <i class="shade"></i>
  <div class="disc" class:hide={back} aria-hidden="true">
    <svg viewBox="0 0 400 400">
      <defs><path id={uid} d="M200 200 m-142 0 a142 142 0 1 1 284 0 a142 142 0 1 1 -284 0" /></defs>
      <circle cx="200" cy="200" r="198" fill="#0b0f12" /><circle cx="200" cy="200" r="190" fill="var(--bg)" />
      <path d="M200 10 A190 190 0 0 1 390 200 L200 200Z" fill="#fff" opacity=".16" /><path d="M200 390 A190 190 0 0 1 10 200 L200 200Z" fill="#000" opacity=".12" />
      <text fill="var(--ink)" textLength="860" lengthAdjust="spacing"><textPath href={`#${uid}`}>{ring}</textPath></text>
      <circle cx="200" cy="200" r="66" fill="#c5cdd1" /><circle cx="200" cy="200" r="58" fill="var(--bg)" /><circle cx="200" cy="200" r="26" fill="#d9dee0" />
    </svg>
  </div>
  <button type="button" class="box" aria-label={copy.flip} aria-pressed={back} on:pointerdown={press} on:pointermove={drag} on:pointerup={drop} on:pointercancel={drop} on:click={flip}>
    <span class="idle"><span class="fly"><span class="turn" style={`--turn: ${turn}deg`}>
      <span class="face front"><GameCover {choice} {cast} {language} /><i class="gloss"></i></span>
      <span class="face rear">
        <b>{item.title}</b>
        <span class="about">{item.text}</span>
        <span class="facts">{#each item.facts as [label, value]}<span><small>{label}</small><strong>{value}</strong></span>{/each}</span>
        <span class="fine">{copy.fine}</span>
      </span>
      <span class="face spine"><i></i><b>{item.title}</b></span>
      <span class="face side"></span><span class="face lid"></span><span class="face base"></span>
    </span></span></span>
  </button>
</div>

<style>
  /* `--b` é um ponto do desenho da caixa (386 x 548 x 46) e sai do espaço que o palco der. */
  .rig { --b: min(calc(100cqh / 650), calc(100cqw / var(--room, 640))); position: absolute; top: 50%; left: 50%; width: calc(var(--b) * var(--room, 640)); height: calc(var(--b) * 548); translate: -50% -50%; }
  .box { position: absolute; top: 0; left: calc(var(--b) * 4); display: block; width: calc(var(--b) * 386); height: calc(var(--b) * 548); padding: 0; border: 0; background: none; color: inherit; cursor: grab; perspective: calc(var(--b) * 1500); text-align: left; -webkit-tap-highlight-color: transparent; }
  .held .box { cursor: grabbing; }
  .box:focus-visible { outline: 3px solid #0b0f12; outline-offset: 10px; }
  .idle, .fly, .turn { position: absolute; inset: 0; transform-style: preserve-3d; }
  .idle { animation: sway 3.4s ease-in-out 1.6s infinite alternate both; }
  .fly { animation: leave 1.5s cubic-bezier(.25, .7, .2, 1) both; }
  .turn { transform: rotateY(var(--turn)); transition: transform .7s cubic-bezier(.3, 1.2, .4, 1); }
  .held .turn { transition: none; }
  .held .idle, .away .idle { animation-play-state: paused; }

  .face { position: absolute; top: 50%; left: 50%; display: block; overflow: hidden; width: calc(var(--b) * 386); height: calc(var(--b) * 548); margin: calc(var(--b) * -274) 0 0 calc(var(--b) * -193); backface-visibility: hidden; }
  .front { transform: translateZ(calc(var(--b) * 23)); }
  .gloss { position: absolute; inset: 0; background: linear-gradient(100deg, rgb(255 255 255 / .26), transparent 26%, transparent 70%, rgb(0 0 0 / .14)); box-shadow: inset 0 0 0 calc(var(--b) * 2) rgb(5 6 7 / .55); }
  .rear { padding: calc(var(--b) * 26) calc(var(--b) * 28); background: var(--bg); color: var(--ink); transform: rotateY(180deg) translateZ(calc(var(--b) * 23)); }
  .rear > b { display: block; font: 900 calc(var(--b) * 62)/.9 var(--display); text-transform: uppercase; white-space: nowrap; }
  .about { display: block; margin: calc(var(--b) * 12) 0 calc(var(--b) * 16); font: 500 calc(var(--b) * 20)/1.35 var(--body); }
  .facts, .facts > span { display: block; }
  .facts > span { padding: calc(var(--b) * 6) 0; border-top: calc(var(--b) * 2) solid; }
  .facts small { display: block; font: 600 calc(var(--b) * 19)/1.2 var(--body); }
  .facts strong { font: 900 calc(var(--b) * 32)/1.1 var(--display); }
  .fine { position: absolute; right: calc(var(--b) * 28); bottom: calc(var(--b) * 20); left: calc(var(--b) * 28); font: 500 calc(var(--b) * 13)/1.35 var(--body); }
  .spine, .side { width: calc(var(--b) * 46); margin-left: calc(var(--b) * -23); }
  .spine { background: var(--bg); color: var(--ink); transform: rotateY(-90deg) translateZ(calc(var(--b) * 193)); }
  .spine i { position: absolute; inset: 0 0 auto; height: 10%; background: #050607; }
  .spine b { position: absolute; top: 13%; left: 50%; font: 900 calc(var(--b) * 34)/1 var(--display); text-transform: uppercase; white-space: nowrap; transform: rotate(90deg) translateY(-50%); transform-origin: 0 0; }
  .side { background: #11171b; transform: rotateY(90deg) translateZ(calc(var(--b) * 193)); }
  .lid, .base { height: calc(var(--b) * 46); margin-top: calc(var(--b) * -23); }
  .lid { background: #1a2126; transform: rotateX(90deg) translateZ(calc(var(--b) * 274)); }
  .base { background: #0b0f12; transform: rotateX(-90deg) translateZ(calc(var(--b) * 274)); }

  .disc { position: absolute; top: calc(var(--b) * 86); left: calc(var(--b) * var(--disc, 244)); width: calc(var(--b) * 392); transition: translate .5s cubic-bezier(.3, .9, .3, 1); animation: roll .8s cubic-bezier(.2, .8, .2, 1) 1.3s backwards; }
  .disc.hide { translate: calc(var(--b) * var(--disc, 244) * -.72) 0; }
  .disc svg { display: block; width: 100%; animation: spin 1.8s cubic-bezier(.15, .7, .2, 1) 1.3s backwards; rotate: 8deg; }
  .disc text { font: 900 62px/1 var(--display); }
  .shade { position: absolute; right: 0; bottom: calc(var(--b) * -24); left: calc(var(--b) * -20); height: calc(var(--b) * 28); background: radial-gradient(50% 50% at 50% 50%, rgb(20 28 34 / .42), transparent); animation: settle .7s ease 1s backwards; }

  @keyframes leave {
    0% { transform: translate3d(calc(var(--b) * -200), calc(var(--b) * 520), calc(var(--b) * -260)) rotateY(90deg); }
    20% { transform: translate3d(calc(var(--b) * -60), calc(var(--b) * -20), calc(var(--b) * 60)) rotateX(-4deg) rotateY(90deg); }
    62% { transform: translate3d(0, 0, calc(var(--b) * 40)) rotateX(3deg) rotateY(-200deg); }
    100% { transform: rotateY(-360deg); }
  }
  @keyframes sway { from { transform: rotateX(2deg) rotateY(18deg) translateY(calc(var(--b) * 4)); } to { transform: rotateX(2deg) rotateY(32deg) translateY(calc(var(--b) * -6)); } }
  /* Nasce escondido atrás da caixa parada, nunca do outro lado dela. */
  @keyframes roll { 0% { translate: calc(var(--b) * var(--disc, 244) * -1) 0; opacity: 0; } 4% { opacity: 1; } }
  @keyframes spin { from { transform: rotate(-560deg); } }
  @keyframes settle { from { opacity: 0; transform: scaleX(.2); } }
  @media (prefers-reduced-motion: reduce) { .fly, .disc, .disc svg, .shade { animation: none; } .idle { animation: none; transform: rotateX(2deg) rotateY(24deg); } .turn, .disc { transition: none; } }
</style>
