<script lang="ts">
  import { page } from '$app/stores';
  import type { Language } from '$lib/game/types';
  import { uiCopy } from '$lib/game/online/ui-copy';
  export let language: Language;
  /** Some só no celular (a barra fixa), quando a tela traz a própria barra de rodapé. */
  export let hidden = false;
  $: path = $page.url.pathname;
  $: links = [
    { href: '/online', label: uiCopy(language, 'play'), icon: 'M7 4.5v15l12.5-7.5z', active: path === '/online' },
    { href: '/online/colecao', label: uiCopy(language, 'team'), icon: 'M4 4h7v16H4zM13 4h7v16h-7zM6 15h3M15 15h3', active: path === '/online/colecao' },
    { href: '/online/store', label: 'Store', icon: 'M5 8h14l1 12H4zM8.5 8a3.5 3.5 0 0 1 7 0', active: path.startsWith('/online/store') || path === '/online/upgrader' || path === '/online/trocas' },
    { href: '/online/conta', label: uiCopy(language, 'account'), icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c.6-4 3.6-6 8-6s7.400 2 8 6', active: path === '/online/conta' }
  ];
</script>

<nav class="online-nav" class:hidden aria-label="Online">
  {#each links as link}<a href={link.href} aria-current={link.active ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={link.icon} /></svg>{link.label}</a>{/each}
</nav>

<style>
  .online-nav { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 6px; border: 1px solid var(--line); background: var(--surface); margin-bottom: 16px; }
  a { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; color: var(--muted); text-decoration: none; font: 700 .9375rem/1 var(--body); }
  a[aria-current] { background: var(--surface-2); color: var(--accent); box-shadow: inset 0 -2px var(--accent); }
  a:hover { color: var(--text); } a:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
  @media (max-width: 720px) {
    .online-nav { position: fixed; inset: auto 0 0; z-index: 30; margin: 0; border-width: 1px 0 0; padding: 4px 6px calc(4px + env(safe-area-inset-bottom)); }
    a { flex-direction: column; gap: 2px; min-height: 56px; font-size: .8125rem; }
    .online-nav.hidden { display: none; }
  }
</style>
