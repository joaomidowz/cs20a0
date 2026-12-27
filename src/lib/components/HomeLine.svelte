<script lang="ts">
  // A line impossível em cinco faixas, como a escalação da transmissão. `show` é o que o formato deixa ver na hora do
  // draft: tudo, sem os números, ou só o nick. As medidas saem do tamanho da caixa, então serve do celular à tela cheia.
  import { homeLine } from '$lib/game/homeLine';

  export let show: 'all' | 'blind' | 'nick' = 'all';
</script>

<div class="box">
  <ul class={show}>
    {#each homeLine as player (player.id)}
      <li style={`--tint: ${player.tint}`}>
        {#if show !== 'nick'}<img src={player.photo} alt="" decoding="async" />{/if}
        <span>{player.nick}{#if show !== 'nick'}<small>{player.year}</small>{/if}</span>
        {#if show !== 'nick'}<b>{show === 'all' ? player.overall : '?'}</b>{/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .box { height: 100%; container-type: size; }
  ul { display: grid; grid-template-rows: repeat(5, minmax(0, 1fr)); gap: 3px; height: 100%; margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 34cqw minmax(0, 1fr) auto; align-items: center; gap: 4cqw; min-height: 0; padding-right: 4cqw; overflow: hidden; background: linear-gradient(90deg, var(--tint), color-mix(in srgb, var(--tint) 30%, #18222a) 58%); }
  img { width: 100%; height: 100%; min-height: 0; object-fit: cover; object-position: 50% 14%; }
  span { display: grid; gap: .6cqh; overflow: hidden; color: #fff; font: 900 min(8cqh, 10cqw)/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  small { color: #a9b5bc; font: 600 max(12px, 2.6cqh)/1 var(--body); }
  b { color: #fff; font: 900 min(12cqh, 14cqw)/.9 var(--display); }
  .blind b { color: #7f8d95; }
  .nick li { grid-template-columns: minmax(0, 1fr); padding-left: 6cqw; }
  .nick span { font-size: min(10cqh, 13cqw); }

  /* Caixa deitada: os cinco lado a lado; nick e overall dividem o rodapé e o rosto fica livre. */
  @container (min-aspect-ratio: 5/4) {
    ul:not(.nick) { grid-template: minmax(0, 1fr) / repeat(5, minmax(0, 1fr)); }
    ul:not(.nick) li { position: relative; background: linear-gradient(170deg, var(--tint), color-mix(in srgb, var(--tint) 38%, #0b0f12)); grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) auto; align-items: end; gap: 0 4px; padding: 0 5px 5px; }
    ul:not(.nick) img { position: absolute; inset: 0; object-position: 50% 0; }
    ul:not(.nick) li::after { content: ''; position: absolute; inset: 52% 0 0; background: linear-gradient(transparent, rgb(8 10 12 / .94) 62%); }
    ul:not(.nick) span, ul:not(.nick) b { z-index: 1; grid-row: 2; line-height: 1; }
    ul:not(.nick) span { font-size: clamp(12px, 3.1cqw, 18px); }
    ul:not(.nick) b { font-size: clamp(18px, 4.7cqw, 28px); line-height: .84; }
    ul:not(.nick) small { display: none; }
  }

  /* Cinco colunas finas (a capa no celular): o nick em cima do número, inteiro. */
  @container (min-aspect-ratio: 5/4) and (max-width: 420px) {
    ul:not(.nick) li { grid-template: minmax(0, 1fr) auto auto / minmax(0, 1fr); justify-items: center; gap: 4px; }
    ul:not(.nick) b { grid-row: 3; }
    ul:not(.nick) span { max-width: 100%; }
  }

  /* Caixa estreita (o cartão no celular): rosto e número; o nick não caberia legível. */
  @container (max-width: 200px) {
    li { grid-template-columns: minmax(0, 1fr) auto; gap: 6px; padding-right: 8px; }
    .all span, .blind span { display: none; }
    b { font-size: min(17cqh, 24px); }
    .nick li { padding-left: 10px; }
    .nick span { font-size: 17px; }
  }
</style>
