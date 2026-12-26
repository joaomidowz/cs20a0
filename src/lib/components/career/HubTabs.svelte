<script lang="ts" context="module">
  import type { Tone } from './hubView';
  /** Um número da ficha com o que ele faz escrito embaixo (no celular não existe dica ao passar o mouse). */
  export interface FactRow { key: string; label: string; value: string; tone?: Tone; meaning: string; fill?: number; action?: { label: string; run: () => void } }
  export interface CoachView { name: string; overall: number; meta: string; attrs: Array<{ label: string; value: number }>; trust: number | null; talksLeft: number; /** Depois de quantos rounds perdidos ele costuma pedir timeout (null: quem pede é você, o IGL). */ pause: number | null; /** Quanto o que ele indica na pausa costuma dar certo. */ reads: string }
  export interface RungView { level: number; label: string; short: string; about: string; here: boolean; been: boolean }
  export interface SeasonRow { key: number; label: string; rating: string; swing: string }
  export type HubTab = 'carreira' | 'time' | 'imagem' | 'vida' | 'taticas';
</script>

<script lang="ts">
  // A ficha em abas: tudo que não muda o próximo jogo na hora. Carreira (valor, caixa, títulos, contrato, pirâmide,
  // temporadas), Time (sinergia, idioma, coach), Táticas (o caderno, HubPlaybook), Imagem (fãs, reputação, pressão) e
  // Vida (corpo e casa).
  import './hub.css';
  import type { Snippet } from 'svelte';
  import HubShape from './HubShape.svelte';
  import { TRAITS, TRAIT_LABEL, type Trait } from '$lib/game/playerCareer/stance';

  export let career: FactRow[];
  export let team: FactRow[];
  export let image: FactRow[];
  export let home: FactRow[];
  /** O seu jeito de ser (stance.ts): o hexágono da aba Imagem. */
  export let shape: { values: Record<Trait, number>; traits: Trait[]; label: string; text: string } | null = null;
  export let coach: CoachView | null = null;
  export let onCoach: () => void = () => {};
  export let rungs: RungView[];
  export let teamName: string;
  export let contract: { text: string; detail: string } | null = null;
  export let guide: Array<{ label: string; about: string; here: boolean }> = [];
  export let seat: { nick: string; went: string | null; open: () => void } | null = null;
  export let seasons: SeasonRow[] = [];
  /** O caderno de táticas; sem ele, a aba não aparece. */
  export let tactics: Snippet | undefined = undefined;

  $: TABS = [
    { key: 'carreira', label: 'Carreira' }, { key: 'time', label: 'Time' }, ...(tactics ? [{ key: 'taticas', label: 'Táticas' }] : []), { key: 'imagem', label: 'Imagem' }, { key: 'vida', label: 'Vida' }
  ] as Array<{ key: HubTab; label: string }>;
  let tab: HubTab = 'carreira';
  let bar: HTMLElement;
  $: rows = tab === 'carreira' ? career : tab === 'time' ? team : tab === 'imagem' ? image : home;

  /** Setas, Home e End andam pelas abas; Tab entra e sai do grupo de uma vez. */
  function onKey(event: KeyboardEvent) {
    const at = TABS.findIndex((item) => item.key === tab);
    const next = event.key === 'ArrowRight' ? at + 1 : event.key === 'ArrowLeft' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    tab = TABS[(next + TABS.length) % TABS.length].key;
    bar.querySelector<HTMLElement>(`#hub-tab-${tab}`)?.focus();
  }
</script>

<section class="file cx-panel" aria-label="Sua ficha">
  <div class="tabs" style={`--tabs: ${TABS.length}`} role="tablist" aria-label="Sua ficha" tabindex="-1" bind:this={bar} on:keydown={onKey}>
    {#each TABS as item (item.key)}
      <button type="button" role="tab" id={`hub-tab-${item.key}`} aria-selected={tab === item.key} aria-controls="hub-panel" tabindex={tab === item.key ? 0 : -1} on:click={() => (tab = item.key)}>{item.label}</button>
    {/each}
  </div>

  <div class="body" id="hub-panel" role="tabpanel" aria-labelledby={`hub-tab-${tab}`}>
    {#if tab === 'taticas'}{@render tactics?.()}{:else}
    <dl class="rows">
      {#each rows as row (row.key)}
        <div>
          <dt>{row.label}</dt>
          <dd class="num {row.tone === 'good' ? 'cx-good' : row.tone === 'bad' ? 'cx-bad' : ''}">{row.value}</dd>
          {#if row.fill !== undefined}<dd class="meter" aria-hidden="true"><span class="cx-bar {row.tone ?? ''}"><i style={`width: ${row.fill}%`}></i></span></dd>{/if}
          <dd class="why">{row.meaning}</dd>
          {#if row.action}<dd class="do"><button type="button" class="cx-link" on:click={row.action.run}>{row.action.label}</button></dd>{/if}
        </div>
      {/each}
    </dl>
    {/if}

    {#if tab === 'imagem' && shape}
      <div class="self">
        <div class="self-shape"><HubShape values={shape.values} mine={shape.traits} /></div>
        <div>
          <p><span>Seu perfil</span><b>{shape.label}</b></p>
          <p class="why">{shape.text} Muda com as escolhas fora do treino e com as entrevistas.</p>
          <ul>{#each TRAITS as trait}<li class:on={shape.traits.includes(trait)}><span>{TRAIT_LABEL[trait]}</span><b>{Math.round(shape.values[trait])}</b></li>{/each}</ul>
        </div>
      </div>
    {/if}

    {#if tab === 'time' && coach}
      <div class="coach">
        <div class="coach-who">
          <span class="coach-ovr">{coach.overall}</span>
          <p><b>{coach.name}</b><span>Coach{coach.meta ? `, ${coach.meta}` : ''}</span></p>
          <button type="button" class="cx-btn" disabled={!coach.talksLeft} on:click={onCoach} title="3 conversas por temporada">Conversar ({coach.talksLeft} de 3)</button>
        </div>
        <ul>
          {#each coach.attrs as attribute}<li><span>{attribute.label}</span><b>{attribute.value}</b><span class="cx-bar" aria-hidden="true"><i style={`width: ${attribute.value}%`}></i></span></li>{/each}
          {#if coach.pause}<li class="trust" title="Em má fase ele para antes; em boa fase, espera mais."><span>Costuma pedir timeout</span><b>depois de {coach.pause} {coach.pause === 1 ? 'round perdido' : 'rounds perdidos'}</b></li>{/if}
          <li class="trust" title="Ele só fala na pausa. Quanto mais tática, mais ele acerta."><span>O que indica na pausa</span><b>{coach.reads}</b></li>
          {#if coach.trust !== null}
            {@const tone = coach.trust >= 70 ? 'good' : coach.trust < 35 ? 'bad' : ''}
            <li class="trust"><span>Confia em você</span><b class={tone ? `cx-${tone}` : ''}>{coach.trust}</b><span class="cx-bar {tone}" aria-hidden="true"><i style={`width: ${coach.trust}%`}></i></span></li>
          {/if}
        </ul>
      </div>
    {/if}

    {#if tab === 'carreira'}
      <div class="path">
        <ol class="rungs" aria-label="A pirâmide da cena">
          {#each rungs as rung (rung.level)}
            <li class:here={rung.here} class:been={rung.been} aria-current={rung.here ? 'step' : undefined} title={rung.about}><span aria-hidden="true">{rung.short}</span><span class="read">{rung.label}{rung.been ? ', já passou' : ''}</span></li>
          {/each}
        </ol>
        <p class="line"><b>{teamName}</b>{#if contract}. {contract.text}.{/if}{#if contract?.detail}<span>{contract.detail}</span>{/if}</p>
        {#if seat}<p class="line">Você tomou a vaga de <button type="button" class="cx-link inline" on:click={seat.open} title="Ver onde ele está">{seat.nick}</button>{#if seat.went}, que foi para a <b>{seat.went}</b>{/if}.</p>{/if}
        <details>
          <summary>O que é cada tier</summary>
          <dl class="guide">{#each guide as item (item.label)}<div class:here={item.here}><dt>{item.label}</dt><dd>{item.about}</dd></div>{/each}</dl>
        </details>
      </div>
      {#if seasons.length}
        <ol class="seasons" aria-label="Últimas temporadas">
          {#each seasons as season (season.key)}<li><span>{season.label}</span><b>{season.rating}</b><span>{season.swing}</span></li>{/each}
        </ol>
      {/if}
    {/if}
  </div>
</section>

<style>
  .tabs { display: grid; grid-template-columns: repeat(var(--tabs, 4), minmax(0, 1fr)); border-bottom: 1px solid var(--line); }
  .tabs button { min-width: 0; min-height: 44px; padding: 0 6px; border: 0; background: none; box-shadow: inset 0 -1px 0 transparent; color: var(--muted); font: 800 17px/1 var(--display); letter-spacing: .02em; text-transform: uppercase; cursor: pointer; transition: color 140ms ease, box-shadow 140ms ease; }
  .tabs button + button { border-left: 1px solid var(--line); }
  .tabs button[aria-selected='true'] { background: var(--surface-2); box-shadow: inset 0 -3px 0 var(--accent); color: var(--text); }
  .tabs button:focus-visible { outline-offset: -3px; }

  .body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 12px; }
  .rows { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr)); gap: 14px 22px; margin: 0; }
  .rows > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: start; align-items: baseline; gap: 5px 10px; min-width: 0; }
  .rows dt { font: 700 14px/1.3 var(--body); }
  .rows dd { margin: 0; }
  .rows .num { font: 800 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .rows .meter, .rows .why, .rows .do { grid-column: 1 / -1; }
  .rows .why { color: var(--muted); font: 500 13px/1.4 var(--body); }

  .self { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); align-items: center; gap: 12px 20px; padding-top: 14px; border-top: 1px solid var(--line); }
  .self-shape { justify-self: center; width: min(100%, 320px); }
  .self p { display: grid; gap: 3px; margin: 0; }
  .self p span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .self p b { font: 800 26px/1 var(--display); text-transform: uppercase; }
  .self .why { margin-top: 6px; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .self ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 18px; margin: 10px 0 0; padding: 0; list-style: none; }
  .self li { display: flex; justify-content: space-between; color: var(--muted); font: 500 14px/1.4 var(--body); }
  .self li.on, .self li b { color: var(--text); font-weight: 700; }

  .coach { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding-top: 14px; border-top: 1px solid var(--line); }
  .coach-who { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .coach-ovr { font: 900 40px/.85 var(--display); font-variant-numeric: tabular-nums; }
  .coach-who p { display: grid; flex: 1; gap: 3px; min-width: 120px; margin: 0; }
  .coach-who b { font: 800 20px/1 var(--display); text-transform: uppercase; }
  .coach-who p span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .coach ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px 18px; margin: 0; padding: 0; list-style: none; }
  .coach li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px; font: 500 13px/1.3 var(--body); }
  .coach li > span:first-child { color: var(--muted); }
  .coach li b { font-variant-numeric: tabular-nums; }
  .coach li .cx-bar { grid-column: 1 / -1; }
  .coach .trust { grid-column: 1 / -1; }

  .path { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding-top: 14px; border-top: 1px solid var(--line); }
  .rungs { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 3px; margin: 0; padding: 0; list-style: none; }
  .rungs li { display: grid; place-items: center; min-height: 32px; border-bottom: 3px solid var(--line); color: var(--muted); font: 800 17px/1 var(--display); text-transform: uppercase; }
  .rungs li.been { border-bottom-color: var(--muted); color: var(--text); }
  .rungs li.here { border-bottom-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--accent); }
  .read { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .line { margin: 0; color: var(--muted); font: 500 14px/1.5 var(--body); }
  .line b { color: var(--text); }
  .line span { display: block; }
  .inline::after { content: ''; position: absolute; inset: -12px -4px; }
  .inline { position: relative; display: inline-flex; min-height: 26px; padding: 0 8px; font: inherit; font-weight: 700; }
  summary { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 600 13px/1.2 var(--body); cursor: pointer; }
  .guide { display: grid; gap: 10px; margin: 0; }
  .guide dt { font: 700 14px/1.3 var(--body); }
  .guide dd { margin: 0; color: var(--muted); font: 500 13px/1.45 var(--body); }
  .guide .here dt { color: var(--accent); }

  .seasons { display: grid; grid-template-columns: minmax(0, 1fr); margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
  .seasons li { display: grid; grid-template-columns: minmax(0, 1fr) auto 64px; align-items: baseline; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); color: var(--muted); font: 500 13px/1.3 var(--body); font-variant-numeric: tabular-nums; }
  .seasons li:last-child { border-bottom: 0; padding-bottom: 0; }
  .seasons span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .seasons b { color: var(--text); font: 800 17px/1 var(--display); }
  .seasons span:last-child { text-align: right; }

  @media (hover: hover) and (pointer: fine) { .tabs button:hover, summary:hover { color: var(--text); } }
  @media (max-width: 680px) { .body { padding: 12px 10px; } }
</style>
