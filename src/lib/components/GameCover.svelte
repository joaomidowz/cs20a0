<script lang="ts">
  // A capa de um modo, como a de um jogo na loja: a arte mostra a regra do modo e traz um jogador que combina com ele.
  // Desenhada em 386 x 548; `--p` é um ponto desse desenho, então ela serve em qualquer tamanho.
  import type { CoverCast } from '$lib/game/coverCast';
  import { homeCopy, menuOf, type HomeChoice } from '$lib/game/homeCopy';
  import type { Language } from '$lib/game/types';

  export let choice: HomeChoice;
  export let cast: CoverCast;
  export let language: Language;

  $: copy = homeCopy(language);
  $: star = cast.stars[choice];
  $: title = copy.choices[choice].title;
  /** O maior corpo em que o texto cabe na largura dada, em pontos do desenho. */
  const fit = (text: string, width: number, max: number) => Math.min(max, Math.floor(width / (Math.max(1, text.length) * 0.55)));
  $: stats = [[copy.stats.firepower, star.stats.firepower], [copy.stats.entry, star.stats.entry], [copy.stats.awp, star.stats.awp], [copy.stats.clutch, star.stats.clutch]] as Array<[string, number]>;
</script>

<div class="cover {choice}">
  <div class="band"><img src="/brand/cs13a0-wordmark.png" alt="" /><span>{copy.menus[menuOf(choice)].title}</span></div>
  <div class="art">
    {#if choice === 'premier'}
      <b class="ovr">{star.overall}</b>
      <img class="cut" src={star.cutout} alt="" />
      <span class="stats">{#each stats as [label, value], i}<span style={`--v: ${value}; --i: ${i}`}><small>{label}</small><b>{value}</b><i></i></span>{/each}</span>
    {:else if choice === 'faceit'}
      <b class="unknown">??</b>
      <img class="cut" src={star.cutout} alt="" />
    {:else if choice === 'pro'}
      <img class="cut" src={star.cutout} alt="" />
      <img class="cut slit" src={star.cutout} alt="" />
      <span class="floor"></span>
      <b class="nick" style={`--fs: ${fit(star.nick, 350, 118)}`}>{star.nick}</b>
    {:else if choice === 'dynasty'}
      <span class="crest" style={`--crest: url(${cast.crest})`}></span>
      <img class="cut" src={star.cutout} alt="" />
      <span class="trophy"></span>
    {:else if choice === 'player'}
      <b class="mvp">MVP</b>
      <span class="stairs">{#each Array(6) as _, i}<i style={`--i: ${i}`}></i>{/each}</span>
      <img class="cut" src={star.cutout} alt="" />
    {:else if choice === 'room'}
      <span class="cells">{#each cast.code as letter, i}<i style={`--i: ${i}`}>{letter}</i>{/each}</span>
      <img class="cut" src={star.cutout} alt="" />
      <b class="tile">{star.overall}</b>
    {:else}
      <svg class="rays" viewBox="0 0 386 492" aria-hidden="true"><path d="M120 372 -60 0H70z M170 372 118 0h70z M216 372 236 0h84z M262 372 356 0h120z" /></svg>
      {#each cast.cards as card, i (card.id)}<span class="card" style={`--s: ${i ? 1 : -1}`}><img src={card.photo} alt="" /><b>{card.overall}</b><small>{card.nick}</small></span>{/each}
      <img class="cut" src={star.cutout} alt="" />
      <svg class="case" viewBox="0 0 386 150" aria-hidden="true"><path class="rim" d="M22 12h342l14 26H8z" /><path class="face" d="M8 38h370v112H8z" /><path class="rib" d="M58 38h26v112H58z M302 38h26v112h-26z" /><path class="lock" d="M168 30h50v44h-50z" /></svg>
      <b class="tile">{star.overall}</b>
    {/if}
    {#if choice !== 'pro'}<p class="who"><b>{star.nick}</b><span>{choice === 'player' ? cast.mvpOf : star.team}</span></p>{/if}
    <b class="title" style={`--fs: ${fit(title, 350, 116)}`}>{title}</b>
  </div>
</div>

<style>
  .cover { --p: calc(100cqw / 386); container-type: inline-size; width: 100%; aspect-ratio: 386 / 548; overflow: hidden; background: var(--bg); color: var(--ink); user-select: none; }
  .premier { --bg: #e6ebec; --ink: #0b0f12; }
  .faceit { --bg: #0b0e10; --ink: #f4f8f9; }
  .pro { --bg: #c8ff32; --ink: #0b0f05; }
  .dynasty { --bg: #0f3a2d; --ink: #f1d27a; }
  .player { --bg: #12283f; --ink: #8ff2ff; }
  .room { --bg: #2340e0; --ink: #fff; }
  .account { --bg: #17120b; --ink: #ffd24d; }
  .band { display: flex; align-items: center; justify-content: space-between; height: calc(var(--p) * 56); padding: 0 calc(var(--p) * 16) 0 calc(var(--p) * 14); background: #050607; color: #f4f8f9; font: 800 calc(var(--p) * 21)/1 var(--display); }
  .band img { width: auto; height: calc(var(--p) * 28); }
  .art { position: relative; height: calc(var(--p) * 492); overflow: hidden; isolation: isolate; }
  .art > * { position: absolute; }
  b { font-family: var(--display); font-weight: 900; }

  /* Todo recorte vem num quadro 560 x 400 com a cabeça no meio. */
  .cut { --h: 400; top: calc(var(--p) * var(--y, 0)); left: calc(50% + var(--p) * var(--x, 0)); width: calc(var(--p) * var(--h) * 1.4); max-width: none; height: calc(var(--p) * var(--h)); translate: -50% 0; }
  .art::after { content: ''; position: absolute; z-index: 1; inset: auto 0 0; height: calc(var(--p) * 230); background: linear-gradient(transparent, var(--bg) 62%); }
  .title, .who, .stats, .tile, .nick, .case, .trophy { z-index: 2; }
  .title { left: calc(var(--p) * 18); bottom: calc(var(--p) * 14); font-size: calc(var(--p) * var(--fs)); line-height: .84; text-transform: uppercase; white-space: nowrap; }
  .who { left: calc(var(--p) * 20); bottom: calc(var(--p) * 118); display: grid; gap: calc(var(--p) * 3); margin: 0; }
  .who b { font-size: calc(var(--p) * 38); line-height: .9; }
  .who span { font: 600 calc(var(--p) * 16)/1.1 var(--body); }
  .tile { right: calc(var(--p) * 18); bottom: calc(var(--p) * 116); padding: calc(var(--p) * 4) calc(var(--p) * 10) calc(var(--p) * 8); background: var(--ink); color: var(--bg); font-size: calc(var(--p) * 72); line-height: .84; }

  /* Normal: os números à vista. */
  .premier .cut { --h: 400; --x: 56; --y: 10; }
  .premier .art::after { height: calc(var(--p) * 250); background: linear-gradient(transparent, var(--bg) 46%); }
  .ovr { z-index: 1; top: 0; left: 0; padding: calc(var(--p) * 8) calc(var(--p) * 14) calc(var(--p) * 14); background: #c8ff32; font-size: calc(var(--p) * 134); line-height: .8; }
  .stats { right: calc(var(--p) * 18); bottom: calc(var(--p) * 118); left: calc(var(--p) * 176); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: calc(var(--p) * 8) calc(var(--p) * 14); }
  .premier .who { max-width: calc(var(--p) * 146); }
  .stats > span { display: grid; grid-template-columns: 1fr auto; align-items: baseline; }
  .stats small { font: 600 calc(var(--p) * 14)/1 var(--body); }
  .stats b { font-size: calc(var(--p) * 24); line-height: 1; }
  .stats i { grid-column: 1 / -1; height: calc(var(--p) * 5); background: linear-gradient(90deg, #0b0f12 calc(var(--v) * 1%), #b4bfc4 0); transform-origin: 0 0; animation: grow .6s cubic-bezier(.2, .8, .2, 1) calc(1.1s + var(--i) * .08s) backwards; }

  /* Ranked: o rosto aparece, o número não. */
  .faceit .cut { --h: 450; --y: 20; filter: grayscale(1) brightness(.72) contrast(1.15); }
  .unknown { top: calc(var(--p) * 6); right: 0; left: 0; font-size: calc(var(--p) * 430); line-height: .8; letter-spacing: -.02em; text-align: center; text-indent: -.02em; animation: doubt 4.2s steps(1) 1.6s infinite; }

  /* Pro: só o nick. Da pessoa, uma fresta que passa devagar. */
  .pro .cut { --h: 452; --y: 4; filter: brightness(0); }
  .pro .slit { filter: none; clip-path: inset(18% 0 62% 0); animation: slit 8s ease-in-out 1.6s infinite; }
  .pro .art::after { display: none; }
  .floor { z-index: 1; inset: auto 0 0; height: calc(var(--p) * 130); background: var(--bg); }
  .nick { right: 0; bottom: calc(var(--p) * 124); left: 0; padding: calc(var(--p) * 8) 0 calc(var(--p) * 14); background: #0b0f05; color: #c8ff32; font-size: calc(var(--p) * var(--fs)); line-height: .86; text-align: center; white-space: nowrap; }
  

  /* Dinastia: o escudo do time que dominou e a taça girando. */
  .crest { inset: calc(var(--p) * 14) calc(var(--p) * 8) auto; height: calc(var(--p) * 372); background: linear-gradient(#e3bf62, #8d7a3c); mask: var(--crest) 50% 0 / 21% 25% space; }
  .dynasty .cut { --h: 420; --y: 30; }
  .trophy { --t: calc(var(--p) * 118); right: calc(var(--p) * 12); bottom: calc(var(--p) * 104); width: var(--t); height: calc(var(--t) * 1.375); background: url('/career/trophies/pgl-major.webp') 0 0 / calc(var(--t) * 24) 100% no-repeat; animation: turn 3s steps(24) infinite; }

  /* Player: quem foi o melhor do Major, no alto da escada. */
  .mvp { top: calc(var(--p) * 2); right: 0; left: 0; font-size: calc(var(--p) * 222); line-height: .84; text-align: center; }
  .player .cut { --h: 400; --y: 66; }
  .stairs { inset: auto 0 0; display: flex; align-items: flex-end; height: 100%; }
  .stairs i { flex: 1; height: calc(var(--p) * (96 + var(--i) * 36)); background: #234a66; transform-origin: 50% 100%; animation: climb .5s cubic-bezier(.2, .8, .2, 1) calc(1s + var(--i) * .09s) backwards; }
  .stairs i:last-child { background: #3d7f9c; }

  /* Sem conta: o código da sala no painel. */
  .cells { top: calc(var(--p) * 18); right: calc(var(--p) * 18); left: calc(var(--p) * 18); display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: calc(var(--p) * 6); }
  .cells i { display: grid; place-items: center; height: calc(var(--p) * 122); background: linear-gradient(#fff 49.5%, #cdd5f8 49.5% 50.5%, #fff 50.5%); color: #1226a0; font: 900 calc(var(--p) * 104)/1 var(--display); animation: flap .34s ease-in calc(.9s + var(--i) * .11s) backwards; }
  .room .cut { --h: 384; --x: 6; --y: 78; }

  /* Com conta: a carta que sai do pacote. */
  .rays { inset: 0; width: 100%; height: 100%; }
  .rays path { fill: #ffd24d; opacity: .5; animation: glow 3.4s ease-in-out infinite alternate; }
  .account .cut { --h: 372; --y: 6; }
  .account .art::after { display: none; }
  .case { right: 0; bottom: calc(var(--p) * 74); left: 0; width: 100%; height: calc(var(--p) * 150); }
  .rim { fill: #fff3c9; } .face { fill: #4674bd; } .rib { fill: #23406f; } .lock { fill: #ffd24d; }
  .account .title { right: 0; bottom: 0; left: 0; height: calc(var(--p) * 104); padding: calc(var(--p) * 18) calc(var(--p) * 18) 0; background: var(--bg); }
  .account .who { color: #fff; }
  .account .tile { bottom: calc(var(--p) * 118); }
  .card { top: calc(var(--p) * 62); left: 50%; width: calc(var(--p) * 128); height: calc(var(--p) * 196); border: calc(var(--p) * 3) solid #ffd24d; background: #2b2417; color: #ffd24d; transform: translateX(calc(-50% + var(--s) * var(--p) * 122)) rotate(calc(var(--s) * 9deg)); animation: rise .6s cubic-bezier(.3, 1.4, .5, 1) 1.15s backwards; }
  .card img { display: block; width: 100%; height: calc(var(--p) * 150); object-fit: cover; object-position: 50% 10%; }
  .card b { position: absolute; top: 0; left: 0; padding: calc(var(--p) * 2) calc(var(--p) * 6) calc(var(--p) * 4); background: #ffd24d; color: #17120b; font-size: calc(var(--p) * 32); line-height: .86; }
  .card small { display: block; font: 900 calc(var(--p) * 26)/1.45 var(--display); text-align: center; }

  @keyframes grow { from { transform: scaleX(0); } }
  @keyframes doubt { 0%, 100% { opacity: 1; } 46% { opacity: .35; } 49% { opacity: 1; } 53% { opacity: .5; } 55% { opacity: 1; } }
  @keyframes slit { 0%, 45%, 100% { clip-path: inset(18% 0 62% 0); } 62% { clip-path: inset(9% 0 71% 0); } 82% { clip-path: inset(30% 0 50% 0); } }
  @keyframes turn { to { background-position-x: calc(var(--t) * -24); } }
  @keyframes climb { from { transform: scaleY(0); } }
  @keyframes flap { from { transform: rotateX(90deg); } }
  @keyframes glow { from { opacity: .28; } }
  @keyframes rise { from { transform: translate(-50%, 70%) rotate(0deg); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .cover * { animation: none !important; } }
</style>
