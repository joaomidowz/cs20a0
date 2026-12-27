<script lang="ts">
  // A ficha de uma partida: placar, mapas e os números dos dez. Serve para um jogo rolando (até onde o relógio chegou),
  // para um jogo encerrado do dia e para as suas partidas de campeonatos passados.
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { getMapName } from '$lib/game/maps';
  import type { MatchSheet, SheetLine } from '$lib/game/playerCareer/matchSheet';
  import type { Language } from '$lib/game/types';
  import { mapImageSrc } from '$lib/game/visuals/maps';

  export let sheet: MatchSheet;
  export let language: Language = 'pt-BR';
  /** A partida ainda está rolando. */
  export let live = false;
  export let photoOf: (nick: string, me: boolean) => string | null = () => null;

  const COPY = {
    'pt-BR': { live: 'Ao vivo', over: 'Encerrada', assists: 'Assist.', player: 'Jogador', you: 'você', soon: 'Os números aparecem quando o primeiro round acabar.', maps: 'Mapas', now: 'Rolando' },
    en: { live: 'Live', over: 'Final', assists: 'Assists', player: 'Player', you: 'you', soon: 'Numbers show up once the first round ends.', maps: 'Maps', now: 'Playing' },
    es: { live: 'En vivo', over: 'Terminada', assists: 'Asist.', player: 'Jugador', you: 'tú', soon: 'Los números aparecen cuando termine la primera ronda.', maps: 'Mapas', now: 'En juego' }
  };
  $: copy = COPY[language];
  $: rating = (value: number) => (language === 'en' ? value.toFixed(2) : value.toFixed(2).replace('.', ','));
  let broken: Record<string, boolean> = {};
</script>

{#snippet board(side: { name: string; lines: SheetLine[] }, foe: boolean)}
  <table class:foe>
    <thead><tr><th scope="col">{side.name}</th><th scope="col">K-D</th><th scope="col" class="extra">{copy.assists}</th><th scope="col">ADR</th><th scope="col">Rating</th></tr></thead>
    <tbody>
      {#each side.lines as line (line.nick)}
        {@const photo = photoOf(line.nick, line.me)}
        <tr class:me={line.me}>
          <th scope="row"><span><i class="face" aria-hidden="true">{#if photo && !broken[line.nick]}<img src={photo} alt="" decoding="async" on:error={() => (broken = { ...broken, [line.nick]: true })} />{:else}<PlayerIcon nick={line.nick} />{/if}</i><b>{line.nick}</b>{#if line.me}<small>{copy.you}</small>{/if}</span></th>
          <td>{line.kills}-{line.deaths}</td><td class="extra soft">{line.assists}</td><td>{line.adr}</td>
          <td class="rate" class:hot={line.rating >= 1.1} class:cold={line.rating < 0.9}>{rating(line.rating)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

<div class="sheet">
  <div class="result">
    <span class="club"><TeamBadge id={sheet.a.id} orgId={sheet.a.id} name={sheet.a.name} size="lg" /><b>{sheet.a.name}</b></span>
    <strong><span class:up={sheet.a.score > sheet.b.score}>{sheet.a.score}</span><i>x</i><span class:up={sheet.b.score > sheet.a.score}>{sheet.b.score}</span><small class:live>{live ? copy.live : copy.over}</small></strong>
    <span class="club right"><TeamBadge id={sheet.b.id} orgId={sheet.b.id} name={sheet.b.name} size="lg" /><b>{sheet.b.name}</b></span>
  </div>
  {#if sheet.maps.length}
    <ol class="maps" aria-label={copy.maps} style={`--maps: ${sheet.maps.length}`}>
      {#each sheet.maps as map, index (index)}
        <li class:playing={!map.done}>
          {#if map.mapId && mapImageSrc(map.mapId)}<i class="art" style={`background-image: url(${mapImageSrc(map.mapId)})`} aria-hidden="true"></i>{/if}
          <span><b>{getMapName(map.mapId ?? undefined, index + 1)}</b>{#if !map.done}<small>{copy.now}</small>{/if}</span><strong>{map.a}-{map.b}</strong>
        </li>
      {/each}
    </ol>
  {/if}
  {#if sheet.a.lines.length}<div class="tables">{@render board(sheet.a, false)}{@render board(sheet.b, true)}</div>{:else}<p class="soon">{copy.soon}</p>{/if}
</div>

<style>
  .sheet { display: grid; gap: 12px; min-width: 0; }
  .result { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--line); background: var(--surface-2); }
  .club { display: flex; align-items: center; gap: 10px; min-width: 0; } .club.right { flex-direction: row-reverse; text-align: right; }
  .club b { min-width: 0; font: 900 clamp(18px, 2.4vw, 28px)/1 var(--display); overflow-wrap: anywhere; text-transform: uppercase; }
  .result > strong { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 2px 10px; color: var(--muted); font: 900 44px/.9 var(--display); font-variant-numeric: tabular-nums; text-align: center; }
  .result i { font-size: 24px; font-style: normal; } .up { color: var(--accent); }
  .result small { grid-column: 1 / -1; color: var(--muted); font: 700 12px/1.2 var(--body); } .result small.live { color: var(--accent-2); }
  .maps { display: grid; grid-template-columns: repeat(var(--maps), minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; list-style: none; }
  .maps li { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 58px; padding: 0 12px; overflow: hidden; border: 1px solid var(--line); background: #11161a; color: #edf2f3; }
  .maps li.playing { border-color: var(--accent-2); }
  .maps .art { position: absolute; inset: 0; background-position: center; background-size: cover; opacity: .34; }
  .maps li > :not(.art) { position: relative; } .maps span { display: grid; gap: 3px; min-width: 0; }
  .maps b { overflow: hidden; font: 800 18px/1 var(--display); text-overflow: ellipsis; text-transform: uppercase; } .maps small { color: #ffb08f; font: 700 12px/1 var(--body); }
  .maps strong { font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .tables { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  table { width: 100%; border-spacing: 0; table-layout: fixed; }
  thead th { height: 28px; padding: 0 6px; border-bottom: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); color: var(--muted); font: 600 12px/1 var(--body); text-align: right; }
  thead th:first-child { width: 44%; overflow: hidden; color: var(--accent); font: 800 17px/1.1 var(--display); text-align: left; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .foe thead th:first-child { color: color-mix(in srgb, var(--danger) 74%, var(--text)); }
  td, tbody th { height: 38px; padding: 0 6px; border-bottom: 1px solid var(--line); font: 600 14px/1.1 var(--body); font-variant-numeric: tabular-nums; text-align: right; }
  tbody th { text-align: left; } tbody th span { display: flex; align-items: center; gap: 8px; min-width: 0; }
  tbody th b { overflow: hidden; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; } tbody th small { color: var(--accent); font: 700 12px/1 var(--body); }
  .face { flex: none; width: 28px; height: 28px; overflow: hidden; background: #2b373f; color: #a9b6be; } .face img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  .me .face { background: #235b67; color: #8ff2ff; }
  tr.me > * { background: color-mix(in srgb, var(--accent) 9%, var(--surface)); }
  .soft { color: var(--muted); } .rate { font: 900 20px/1 var(--display); } .rate.hot { color: var(--accent); } .rate.cold { color: color-mix(in srgb, var(--danger) 74%, var(--text)); }
  .soon { margin: 0; padding: 16px; border: 1px solid var(--line); color: var(--muted); font: 500 14px/1.4 var(--body); }
  @media (max-width: 679px) {
    .tables { grid-template-columns: minmax(0, 1fr); } .extra { display: none; }
    .result { gap: 6px; padding: 10px 8px; } .club, .club.right { flex-direction: column; gap: 6px; text-align: center; } .club b { font-size: 16px; } .result > strong { font-size: 38px; gap: 2px 6px; }
    .maps li { flex-direction: column; justify-content: center; gap: 4px; min-height: 60px; padding: 6px; text-align: center; } .maps b { font-size: 15px; } .maps strong { font-size: 20px; }
  }
</style>
