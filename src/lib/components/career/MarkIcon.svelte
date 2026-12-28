<script lang="ts" context="module">
  import type { Mark } from '$lib/game/playerCareer/core';
  const PATHS: Record<Mark, string> = {
    estrela: 'M12 2.500l2.900 6.300 6.800.8-5 4.700 1.300 6.800-6-3.400-6 3.400 1.300-6.800-5-4.700 6.800-.8z',
    core: 'M12 2l9 5v10l-9 5-9-5V7zM12 8l3.500 2v4L12 16l-3.500-2v-4z',
    igl: 'M3 10v4h4l7 5V5l-7 5zM18 8c2 2 2 6 0 8',
    awp: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 1v8M12 15v8M1 12h8M15 12h8',
    emprestado: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4'
  };
</script>

<script lang="ts">
  // O selo quadrado de cada papel no time (core.ts MARKS).
  import { MARKS } from '$lib/game/playerCareer/core';
  export let mark: Mark;
</script>

<span class="mark {mark}" title={`${MARKS[mark].label}: ${MARKS[mark].text}`} role="img" aria-label={MARKS[mark].label}><svg viewBox="0 0 24 24" fill={mark === 'estrela' ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter" aria-hidden="true"><path d={PATHS[mark]} /></svg></span>

<style>
  .mark { --tone: var(--text); display: grid; flex: none; place-items: center; box-sizing: border-box; width: var(--mark, 22px); height: var(--mark, 22px); padding: 3px; border: 1px solid color-mix(in srgb, var(--tone) 70%, transparent); background: color-mix(in srgb, var(--surface) 86%, transparent); color: var(--tone); }
  .estrela { --tone: #ffcc55; } .core { --tone: var(--accent); }
  :global(:root[data-theme='light']) .estrela { --tone: #8a5a00; }
  svg { display: block; width: 100%; height: 100%; }
</style>
