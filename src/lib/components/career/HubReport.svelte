<script lang="ts">
  // O último campeonato, embaixo do que vem agora: colocação, campanha, rating, MVP e as portas para a chave e os números.
  import './hub.css';
  export let place: string;
  /** Chave de cor da colocação (place-Campeão, place-Semis…). */
  export let placeKey: string;
  export let name: string;
  export let line: string;
  export let rating: string | null = null;
  export let rival: string | null = null;
  /** A meta pessoal batida neste campeonato. */
  export let goal: string | null = null;
  /** Os pontos que o campeonato deu ou tirou do time no ranking. */
  export let swing: number | null = null;
  export let mvp: { text: string; you: boolean } | null = null;
  export let onBracket: (() => void) | null = null;
  export let onStats: (() => void) | null = null;
  /** No painel da temporada (Central em uma tela): um bloco baixo ao lado do próximo campeonato. */
  export let desk = false;
</script>

<div class="report place-{placeKey}" class:desk aria-label="Último campeonato">
  <b class="badge">{place}</b>
  <p><span class="name">{name}</span><span class="nums">{line}{#if rating}, rating <b>{rating}</b>{/if}</span>{#if swing !== null}<span class:cx-good={swing > 0} class:cx-bad={swing < 0}>Ranking: {swing > 0 ? '+' : swing < 0 ? '−' : ''}{Math.abs(swing)} pontos</span>{/if}{#if mvp}<span class:gold={mvp.you}>{mvp.text}</span>{/if}{#if goal}<span class="gold">Meta batida: {goal}</span>{/if}{#if rival}<span class="cx-bad">{rival}</span>{/if}</p>
  {#if onBracket || onStats}
    <span class="links">
      {#if onBracket}<button type="button" class="cx-link" on:click={onBracket}>Chave</button>{/if}
      {#if onStats}<button type="button" class="cx-link" on:click={onStats}>Números</button>{/if}
    </span>
  {/if}
</div>

<style>
  .report { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; min-width: 0; padding-top: 10px; border-top: 1px solid var(--line); }
  .badge { color: var(--place, var(--text)); font: 900 24px/1 var(--display); text-transform: uppercase; }
  p { display: flex; flex: 1 1 200px; flex-wrap: wrap; gap: 0 14px; min-width: 0; margin: 0; color: var(--muted); font: 500 14px/1.45 var(--body); }
  .name { color: var(--text); font-weight: 700; }
  .nums { font-variant-numeric: tabular-nums; }
  .nums b { color: var(--text); }
  .gold { color: var(--gold); font-weight: 700; }
  .links { display: flex; gap: 8px; }
  /* No celular os botões ocupam a linha deles. */
  @media (max-width: 760px) { .links { flex: 1 0 100%; margin-top: 4px; } .links .cx-link { flex: 1; justify-content: center; } }
  .report.desk { flex: 0 1 330px; gap: 2px 12px; padding: 2px 0 2px 16px; border-top: 0; border-left: 1px dashed color-mix(in srgb, var(--muted) 55%, var(--line)); }
  .desk .badge { font-size: 20px; }
  .desk p { display: block; flex: 1 0 100%; order: 1; overflow: hidden; font-size: 13px; line-height: 1.35; }
  .desk p > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .desk p > .cx-bad { display: -webkit-box; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .desk .cx-link { min-height: 26px; padding: 0 8px; }
  .place-Campeão { --place: var(--gold); }
  .place-Vice { --place: var(--vice); }
  .place-Semis { --place: var(--semi); }
  .place-Quartas, .place-Suica { --place: var(--quarter); }
</style>
