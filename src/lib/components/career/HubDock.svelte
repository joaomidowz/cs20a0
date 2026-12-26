<script lang="ts" context="module">
  export type PhoneView = 'inicio' | 'treino' | 'time' | 'ano' | 'mundo';
</script>

<script lang="ts">
  // O pé da Central no celular: o botão de jogar e, embaixo dele, as cinco abas. Fica sempre no alcance do dedão; em Início
  // o botão é grande, nas outras abas ele divide a linha com o próximo campeonato.
  import './hub.css';

  interface Action { label: string; run: () => void; disabled?: boolean }
  export let view: PhoneView;
  export let onView: (view: PhoneView) => void;
  /** Blocos de treino livres e avisos por aba. */
  export let marks: Partial<Record<PhoneView, { text: string; title: string }>> = {};
  export let hidden: PhoneView[] = [];
  export let cta: Action | null = null;
  export let alt: Action | null = null;
  /** "Próximo, out" e o nome do campeonato. */
  export let next: { when: string; title: string } | null = null;

  const TABS: Array<{ key: PhoneView; label: string; icon: string }> = [
    { key: 'inicio', label: 'Início', icon: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
    { key: 'treino', label: 'Treino', icon: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14M12 2v5M12 17v5M2 12h5M17 12h5' },
    { key: 'time', label: 'Time', icon: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3.5 3.5 0 0 1 0 6.5M18 13.5a5 5 0 0 1 3 4.5v2' },
    { key: 'ano', label: 'Ano', icon: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5' },
    { key: 'mundo', label: 'Mundo', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3z' }
  ];
  /** Ao lado do nome do campeonato cabe uma palavra: Jogar, Simular, Continuar, Abrir. */
  const short = (label: string) => /^(Jogar|Simular|Continuar|Abrir)\b/.exec(label)?.[0] ?? label;
</script>

<div class="dock">
  {#if cta}
    <div class="play" data-tour="jogar">
      {#if view === 'inicio'}
        <button type="button" class="cx-cta main" disabled={cta.disabled} on:click={cta.run}>{cta.label}</button>
        {#if alt}<button type="button" class="cx-btn" on:click={alt.run}>{alt.label.replace('Só simular', 'Simular').replace('Jogar ao vivo', 'Ao vivo')}</button>{/if}
      {:else}
        {#if next}<p><span>{next.when}</span><b>{next.title}</b></p>{/if}
        <button type="button" class="cx-cta side" disabled={cta.disabled} aria-label={cta.label} on:click={cta.run}>{short(cta.label)}</button>
      {/if}
    </div>
  {/if}
  <nav aria-label="Partes da Central">
    {#each TABS.filter((tab) => !hidden.includes(tab.key)) as tab (tab.key)}
      <button type="button" aria-current={view === tab.key ? 'page' : undefined} data-tour={`aba-${tab.key}`} on:click={() => onView(tab.key)}>
        <span class="icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" aria-hidden="true"><path d={tab.icon} /></svg>
          {#if marks[tab.key]}<i title={marks[tab.key]?.title}>{marks[tab.key]?.text}</i>{/if}
        </span>
        {tab.label}
      </button>
    {/each}
  </nav>
</div>

<style>
  .dock { position: fixed; inset: auto 0 0; z-index: 40; border-top: 1px solid var(--line); background: var(--surface); }
  .play { display: flex; align-items: center; gap: 8px; min-height: 62px; box-sizing: border-box; padding: 8px 10px; background: var(--surface); }
  .main { flex: 1; min-width: 0; min-height: 46px; padding: 4px 10px; font-size: 23px; white-space: nowrap; }
  .play .cx-btn { flex: none; min-height: 46px; padding: 0 18px; }
  .side { flex: none; min-width: 124px; min-height: 46px; padding: 4px 14px; font-size: 22px; }
  .play p { display: grid; flex: 1; gap: 3px; min-width: 0; margin: 0; }
  .play p span { color: var(--accent); font: 700 13px/1.2 var(--body); }
  .play p b { overflow: hidden; font: 700 15px/1.25 var(--body); text-overflow: ellipsis; white-space: nowrap; }

  nav { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
  nav button { display: grid; justify-items: center; align-content: center; gap: 4px; min-width: 0; min-height: 58px; padding: 4px 2px; border: 0; background: none; box-shadow: none; color: var(--muted); font: 600 12px/1.2 var(--body); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  nav button[aria-current='page'] { box-shadow: inset 0 3px 0 var(--accent); color: var(--accent); font-weight: 700; }
  nav button:focus-visible { outline-offset: -3px; }
  .icon { position: relative; display: block; height: 22px; transition: transform 120ms cubic-bezier(.23, 1, .32, 1); }
  nav button:active .icon { transform: scale(.9); }
  @media (prefers-reduced-motion: reduce) { .icon { transition: none; } nav button:active .icon { transform: none; } }
  .icon i { position: absolute; top: -3px; left: 15px; display: grid; place-items: center; min-width: 17px; height: 17px; box-sizing: border-box; padding: 0 3px; background: var(--accent); color: #0c0f04; font: 800 12px/1 var(--body); font-style: normal; }
  :global(:root[data-theme='light']) .icon i { color: #fff; }
  @media (max-width: 359px) { .main { font-size: 20px; } .play .cx-btn { padding: 0 12px; } .side { min-width: 104px; } }
</style>
