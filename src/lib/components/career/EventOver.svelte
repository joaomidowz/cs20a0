<script lang="ts">
  // O fim do campeonato na Carreira: o time em pôster (você no meio, a medalha em quem foi MVP), o placar da última
  // série jogador por jogador, os mapas, o que você leva e uma frase do coach. Mesma tela para título e para derrota.
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { getMapName } from '$lib/game/maps';
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import type { CastPlayer } from '$lib/game/playerCareer/broadcast';
  import type { EventGain } from '$lib/game/playerCareer/eventClose';
  import type { MapId } from '$lib/game/types';

  interface Stat { id: string; nick: string; photo: string | null; me: boolean; kills: number; deaths: number; assists: number; adr: number; kast: number; rating: number }
  interface Side { crest: string; name: string; score: number; stats: Stat[] }
  interface Action { label: string; run: () => void }

  /** 'title' ganhou o campeonato, 'pass' passou na qualificatória, 'out' ficou pelo caminho. */
  export let mood: 'title' | 'pass' | 'out';
  export let headline: string;
  export let title: string;
  export let story: string | null = null;
  export let trophy: { art: string; height: number } | null = null;
  export let us: Side;
  export let them: Side;
  export let players: CastPlayer[] = [];
  export let mvpNick: string | null = null;
  export let seriesLabel: string;
  export let maps: Array<{ mapId: MapId | undefined; us: number; them: number; note: string }> = [];
  /** Nulo enquanto o resto do campeonato é calculado. */
  export let gains: EventGain[] | null = null;
  export let coach: { name: string; text: string } | null = null;
  export let cta: Action | null = null;

  const decimal = (value: number) => value.toFixed(2).replace('.', ',');
  const initials = (nick: string) => nick.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase() || '?';
  let broken: Record<string, boolean> = {};

  $: ratingOf = new Map(us.stats.map((stat) => [stat.id, stat.rating]));
  /** Você no meio; em volta, do melhor para o pior rating. */
  $: poster = (() => {
    const self = players.find((player) => player.me);
    const rest = players.filter((player) => !player.me).sort((a, b) => (ratingOf.get(b.id) ?? 0) - (ratingOf.get(a.id) ?? 0));
    if (!self) return rest;
    return [rest[2], rest[0], self, rest[1], rest[3]].filter(Boolean);
  })();
  $: art = mapImageSrc(maps.at(-1)?.mapId);
  $: rounds = maps.reduce((sum, map) => sum + map.us + map.them, 0);
</script>

{#snippet face(player: { id: string; nick: string; photo: string | null })}
  {#if player.photo && !broken[player.id]}<img src={player.photo} alt="" decoding="async" on:error={() => (broken = { ...broken, [player.id]: true })} />{:else}<b class="mono">{initials(player.nick)}</b>{/if}
{/snippet}

{#snippet board(side: Side, foe: boolean)}
  <table class:foe>
    <thead><tr><th scope="col">{side.name}</th><th scope="col">K-D</th><th scope="col" class="extra">Assist.</th><th scope="col">ADR</th><th scope="col" class="extra">KAST</th><th scope="col">Rating</th></tr></thead>
    <tbody>
      {#each side.stats as stat (stat.id)}
        <tr class:me={stat.me}>
          <th scope="row"><span><i class="mini" class:own={stat.me} aria-hidden="true">{@render face(stat)}</i><b>{stat.nick}</b>{#if stat.me}<small>você</small>{/if}</span></th>
          <td>{stat.kills}-{stat.deaths}</td><td class="extra soft">{stat.assists}</td><td>{Math.round(stat.adr)}</td><td class="extra soft">{Math.round(stat.kast)}%</td>
          <td class="rate" class:hot={stat.rating >= 1.1} class:cold={stat.rating < 0.9}>{decimal(stat.rating)}</td>
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

<section class="over {mood}" class:many={(gains?.length ?? 0) > 4} aria-label={`${headline}: ${title}`}>
  <header class="bill">
    {#if art}<i class="art" style={`background-image: url(${art})`} aria-hidden="true"></i>{/if}
    <div class="said">
      <div class="cup-line">
        {#if trophy && mood === 'title'}<span class="cup" aria-hidden="true" style={`--sheet: url('/career/trophies/${trophy.art}.webp'); --ratio: ${trophy.height / 320}`}></span>{/if}
        <div><b class="kicker">{headline}</b><h2>{title}</h2></div>
      </div>
      <p class="result">
        <TeamBadge id={us.crest} name={us.name} size="lg" /><b class:up={us.score > them.score}>{us.score}</b><i>x</i><b class:up={them.score > us.score}>{them.score}</b><TeamBadge id={them.crest} name={them.name} size="lg" />
        <span>{seriesLabel} contra {them.name}{#if story}<br />{story}{/if}</span>
      </p>
    </div>
    <div class="team" aria-hidden="true">
      {#each poster as player (player.id)}
        {@const mvp = Boolean(mvpNick) && player.nick.toLowerCase() === mvpNick?.toLowerCase()}
        <figure class:me={player.me} class:mvp>
          {@render face(player)}
          {#if mvp}<span class="medal"></span>{/if}
          <figcaption style={`--len: ${Math.max(6, player.nick.length)}`}><b>{player.nick}</b>{#if ratingOf.has(player.id)}<b class="note" class:hot={(ratingOf.get(player.id) ?? 0) >= 1.1}>{decimal(ratingOf.get(player.id) ?? 0)}</b>{/if}</figcaption>
        </figure>
      {/each}
    </div>
  </header>

  <div class="rows">
    <section class="cx-panel sheet" aria-label="Placar da série">
      <header class="cx-head"><h3 class="cx-title">Placar da série</h3><span class="cx-sub">{maps.length} mapa{maps.length === 1 ? '' : 's'}, {rounds} rounds</span></header>
      {#if us.stats.length}<div class="tables">{@render board(us, false)}{@render board(them, true)}</div>{:else}<p class="cx-sub none">Os números desta série não ficaram guardados.</p>{/if}
    </section>

    <section class="cx-panel played" aria-label="Mapas">
      <header class="cx-head"><h3 class="cx-title">Mapas</h3></header>
      <ol style={`--maps: ${Math.max(1, maps.length)}`}>
        {#each maps as map}
          <li class:won={map.us > map.them}>
            {#if mapImageSrc(map.mapId)}<i class="art" style={`background-image: url(${mapImageSrc(map.mapId)})`} aria-hidden="true"></i>{/if}
            <span><b>{getMapName(map.mapId)}</b><small>{map.note}</small></span><strong>{map.us}-{map.them}</strong>
          </li>
        {/each}
      </ol>
    </section>

    <div class="take">
      <section class="cx-panel gains" aria-label="O que você leva">
        <header class="cx-head"><h3 class="cx-title">O que você leva</h3></header>
        {#if gains}<dl>{#each gains as gain (gain.key)}<div class={gain.key}><dt>{gain.label}</dt><dd class={gain.tone}>{gain.value}</dd></div>{/each}</dl>{:else}<p class="cx-sub none" role="status">Fechando o resto do campeonato…</p>{/if}
      </section>
      {#if coach}<p class="coach"><b>{coach.name}</b><span>{coach.text}</span></p>{/if}
      {#if cta}<button type="button" class="cx-cta" on:click={cta.run}>{cta.label}</button>{/if}
    </div>
  </div>
</section>

<style>
  .over { display: grid; grid-template-rows: minmax(150px, 37vh) minmax(0, 1fr); gap: clamp(6px, .9vh, 10px); height: 100%; min-height: 0; }
  .art { position: absolute; inset: 0; background-position: center; background-size: cover; opacity: .22; }

  .bill { position: relative; display: grid; grid-template-columns: minmax(0, .92fr) minmax(0, 1.08fr); gap: 24px; min-height: 0; padding: 0 clamp(14px, 1.5vw, 28px); overflow: hidden; border: 1px solid var(--line); background: #0d1114; color: #edf2f3; }
  .title .bill { border-color: var(--gold); background: #12160e; }
  .pass .bill { border-color: #6f8f1c; background: #10150b; }
  .said { position: relative; display: grid; align-content: center; gap: clamp(8px, 1.8vh, 18px); min-width: 0; }
  .cup-line { display: flex; align-items: center; gap: 18px; min-width: 0; }
  .cup-line > div { display: grid; gap: clamp(2px, .6vh, 6px); min-width: 0; }
  .cup { --w: clamp(84px, min(9vw, 17vh), 172px); flex: none; width: var(--w); height: calc(var(--w) * var(--ratio)); background: var(--sheet) 0 0 / calc(var(--w) * 24) 100% no-repeat; }
  .kicker { color: #ced6da; font: 900 clamp(18px, 2.9vh, 31px)/1 var(--display); text-transform: uppercase; }
  .title .kicker { color: #e3ad4c; } .pass .kicker { color: #c8ff32; } .out .kicker { color: #ff8f86; }
  .bill h2 { margin: 0; font: 900 clamp(26px, min(3.5vw, 6.2vh), 68px)/.93 var(--display); text-transform: uppercase; text-wrap: balance; overflow-wrap: anywhere; }
  .result { display: flex; align-items: center; gap: clamp(8px, 1vw, 18px); margin: 0; }
  .result > b { color: #98a2a9; font: 900 clamp(40px, 7.4vh, 82px)/.84 var(--display); font-variant-numeric: tabular-nums; }
  .result > b.up { color: #c8ff32; } .out .result > b.up { color: #edf2f3; }
  .result i { color: #98a2a9; font: 800 clamp(22px, 4vh, 44px)/1 var(--display); font-style: normal; }
  .result span:last-child { min-width: 0; color: #ced6da; font: 600 clamp(13px, 1.6vh, 17px)/1.4 var(--body); }

  .team { position: relative; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); align-items: end; gap: 8px; min-height: 0; }
  figure { position: relative; height: 78%; min-width: 0; margin: 0; overflow: hidden; border: 1px solid #56616a; border-bottom: 0; background: #2b373f; container-type: inline-size; }
  figure.me { height: 91%; border-color: #8ff2ff; background: linear-gradient(180deg, #235b67, #11262c); }
  figure.mvp { border: 3px solid #d9a441; border-bottom: 0; }
  figure > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  figure > .mono { position: absolute; inset: 0 0 44px; display: grid; place-items: center; color: #6d7d88; font: 900 62cqw/.8 var(--display); }
  figure.me > .mono { color: #57a5b3; }
  .medal { --w: clamp(34px, 34cqw, 60px); position: absolute; top: 0; right: 6%; width: var(--w); height: calc(var(--w) * 1.25); background: url('/career/trophies/mvp.webp') 0 0 / calc(var(--w) * 24) 100% no-repeat; }
  figcaption { position: absolute; inset: auto 0 0; display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 6px clamp(6px, 6cqw, 12px); background: rgb(11 15 18 / .9); }
  figcaption b { min-width: 0; max-width: 100%; overflow: hidden; font: 900 min(26px, calc((100cqw - 76px) / var(--len) / .47))/1.05 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  figcaption .note { flex: none; font-size: clamp(15px, 14cqw, 26px); font-variant-numeric: tabular-nums; }
  .note.hot { color: #c8ff32; }
  /* Pôster estreito: nick em cima, nota embaixo, igual para os cinco. */
  @container (max-width: 169px) {
    figcaption { flex-direction: column; align-items: flex-start; gap: 0; }
    figcaption b { font-size: min(24px, calc((100cqw - 14px) / var(--len) / .47)); }
    figcaption .note { font-size: 19px; }
  }

  .rows { display: grid; grid-template-columns: minmax(0, 1fr) clamp(220px, 18.8vw, 360px) clamp(290px, 21vw, 400px); gap: 10px; min-height: 0; }
  .rows > * { min-width: 0; min-height: 0; }
  .sheet, .played, .gains { display: grid; grid-template-rows: auto minmax(0, 1fr); min-height: 0; overflow: hidden; }
  .cx-head { min-height: clamp(30px, 4vh, 42px); padding-block: 2px; }
  .none { padding: 14px; }
  .tables { display: grid; grid-template-rows: repeat(2, minmax(0, 1fr)); gap: clamp(2px, .8vh, 10px); min-height: 0; padding: 2px 6px 6px; }
  table { width: 100%; height: 100%; border-spacing: 0; table-layout: fixed; }
  thead th { height: clamp(18px, 2.6vh, 28px); padding: 0 8px; border-bottom: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); color: var(--muted); font: 600 12px/1 var(--body); text-align: right; }
  thead th:first-child { width: 36%; overflow: hidden; color: var(--accent); font: 800 clamp(15px, 1.8vh, 18px)/1.1 var(--display); text-align: left; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .foe thead th:first-child { color: color-mix(in srgb, var(--danger) 74%, var(--text)); }
  td, tbody th { padding: 0 8px; border-bottom: 1px solid var(--line); font: 600 clamp(13px, 1.45vh, 15px)/1.1 var(--body); font-variant-numeric: tabular-nums; text-align: right; }
  tbody tr:last-child > * { border-bottom: 0; }
  tbody th { text-align: left; }
  tbody th span { display: flex; align-items: center; gap: 9px; min-width: 0; }
  tbody th b { overflow: hidden; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
  tbody th small { color: var(--accent); font: 700 12px/1 var(--body); }
  .mini { position: relative; flex: none; width: clamp(18px, 2.7vh, 28px); height: clamp(18px, 2.7vh, 28px); overflow: hidden; background: #2b373f; font-style: normal; }
  .mini :global(img) { width: 100%; height: 100%; object-fit: cover; object-position: 50% 0; }
  .mini :global(.mono) { display: grid; place-items: center; height: 100%; color: #cfd8dd; font: 900 11.5px/1 var(--display); letter-spacing: -.02em; }
  .mini.own { background: #235b67; } .mini.own :global(.mono) { color: #8ff2ff; }
  tr.me > * { background: color-mix(in srgb, var(--accent) 9%, var(--surface)); }
  .soft { color: var(--muted); }
  .rate { font: 900 clamp(17px, 2.2vh, 23px)/1 var(--display); }
  .rate.hot { color: var(--accent); } .rate.cold { color: color-mix(in srgb, var(--danger) 74%, var(--text)); }

  .played ol { display: grid; grid-template-rows: repeat(var(--maps), minmax(0, 150px)); gap: 6px; min-height: 0; margin: 0; padding: 8px; list-style: none; }
  .played li { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 0; padding: 0 14px; overflow: hidden; border: 1px solid var(--line); background: #11161a; color: #edf2f3; }
  .played .art { opacity: .34; }
  .played li > :not(.art) { position: relative; }
  .played span { display: grid; gap: 4px; min-width: 0; }
  .played span b { font: 800 clamp(17px, 2.2vh, 22px)/1 var(--display); text-transform: uppercase; }
  .played small { color: #b8c0c5; font: 600 12.5px/1.2 var(--body); }
  .played strong { flex: none; color: #ff8f86; font: 900 clamp(22px, 3.2vh, 32px)/1 var(--display); font-variant-numeric: tabular-nums; }
  .played .won strong { color: #c8ff32; }

  .take { display: flex; flex-direction: column; gap: clamp(6px, .9vh, 10px); }
  .gains { flex: 1 1 0; }
  dl { display: flex; flex-direction: column; min-height: 0; margin: 0; overflow-y: auto; }
  dl > div { display: flex; flex: 0 1 50px; align-items: center; justify-content: space-between; gap: 12px; min-height: 28px; padding: 0 14px; border-bottom: 1px solid var(--line); }
  dl > div:last-child { border-bottom: 0; }
  dt { color: var(--muted); font: 500 14px/1.2 var(--body); }
  dd { margin: 0; font: 800 clamp(17px, 2.1vh, 22px)/1.05 var(--display); font-variant-numeric: tabular-nums; text-align: right; text-transform: uppercase; }
  dd.good { color: var(--accent); } dd.gold { color: var(--gold); } dd.bad { color: color-mix(in srgb, var(--danger) 74%, var(--text)); }
  .coach { display: grid; flex: none; gap: 4px; margin: 0; padding: clamp(7px, 1.1vh, 12px) 14px; border: 1px solid color-mix(in srgb, var(--accent) 70%, var(--line)); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
  .coach b { color: var(--accent); font: 800 clamp(16px, 1.8vh, 19px)/1 var(--display); text-transform: uppercase; }
  .coach span { font: 600 clamp(13px, 1.4vh, 15px)/1.35 var(--body); }
  .take > .cx-cta { flex: none; width: 100%; min-height: clamp(40px, 5.4vh, 56px); }

  @media (max-width: 1499px) { .extra { display: none; } .bill { gap: 14px; } dt { font-size: 13px; } }
  /* Janela baixa: a frase do coach sai antes de apertar os números. */
  @media (max-height: 699px) { .coach { display: none; } .mini { display: none; } }

  @media (max-width: 679px) {
    .over { grid-template-rows: auto minmax(0, 1fr); gap: 6px; }
    .bill { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 10px 10px 0; }
    .said { gap: 8px; }
    .cup-line { gap: 10px; } .cup { --w: 74px; }
    .kicker { font-size: 17px; } .bill h2 { font-size: 27px; }
    .result { gap: 8px; } .result > b { font-size: 38px; } .result i { font-size: 20px; } .result :global(.team-badge) { width: 30px; height: 30px; } .result span:last-child { font-size: 12.5px; line-height: 1.3; }
    .team { height: clamp(88px, 17vh, 148px); gap: 4px; }
    figcaption { flex-direction: row; justify-content: center; padding: 4px 3px; } figcaption .note { display: none; } figcaption b { font-size: min(15px, calc((100cqw - 8px) / var(--len) / .57)); }
    figure > .mono { inset: 0 0 22px; }
    .rows { display: flex; flex-direction: column; gap: 6px; }
    .take { order: -1; flex: none; } .gains { flex: none; }
    .gains .cx-head, .played .cx-head, .sheet .cx-head { display: none; }
    dl { overflow: visible; } dl > div { flex: none; min-height: 29px; padding: 0 10px; } dt { font-size: 13px; } dd { font-size: 17px; }
    dl .nota { display: none; }
    .coach { display: none; } .take > .cx-cta { display: none; }
    .sheet { flex: 1 1 0; display: block; } .tables { display: block; height: 100%; padding: 0 2px 2px; } .tables .foe { display: none; }
    thead th { height: 22px; padding: 0 6px; font-size: 11.5px; } td, tbody th { padding: 0 6px; font-size: 13px; } .mini { display: block; width: 20px; height: 20px; } .rate { font-size: 17px; }
    .played { flex: none; order: 1; display: block; border: 0; background: none; }
    .played ol { grid-template-columns: repeat(var(--maps), minmax(0, 1fr)); grid-template-rows: 40px; gap: 4px; padding: 0; }
    .played li { padding: 0 8px; } .played small { display: none; } .played span b { overflow: hidden; font-size: 14px; text-overflow: ellipsis; } .played strong { font-size: 18px; }
  }
  /* Celular baixo: fica o que você leva e os pôsteres crescem; o placar da série está em Tabela e chave. */
  @media (max-width: 679px) and (max-height: 695px) {
    .bill { gap: 5px; padding-top: 6px; } .said { gap: 5px; } .cup { --w: 58px; } .bill h2 { font-size: 24px; } .kicker { font-size: 15px; } .result > b { font-size: 32px; } .result span:last-child { font-size: 12px; line-height: 1.2; }
    .over { grid-template-rows: minmax(auto, 1fr) auto; } .bill { grid-template-rows: auto minmax(76px, 1fr); } .team { height: auto; } .sheet { display: none; }
  }
  @media (max-width: 679px) and (max-height: 779px) {
    .many { grid-template-rows: minmax(auto, 1fr) auto; } .many .bill { grid-template-rows: auto minmax(76px, 1fr); } .many .team { height: auto; } .many .sheet { display: none; }
  }
</style>
