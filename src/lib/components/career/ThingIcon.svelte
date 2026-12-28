<script lang="ts" context="module">
  // Os desenhos da vitrine: traço de 24x24, um por tipo de coisa.
  import type { ThingKind } from '$lib/game/playerCareer/shop';
  const PATHS: Record<ThingKind, string> = {
    setup: 'M3 4h18v12H3zM9 20h6M12 16v4M7 8h4M7 11h7',
    roupa: 'M8 3L2 7l2 5 3-1v10h10V11l3 1 2-5-6-4c-1 2-7 2-8 0z',
    relogio: 'M8 7l1-5h6l1 5M8 17l1 5h6l1-5M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 9v3l2 1.500',
    carro: 'M2 17v-5l3-1 3-5h8l4 5 2 1v5h-3M8 17h7M5 17h-3M9 6v5h9M6.500 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
    casa: 'M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6',
    viagem: 'M4 8h16v12H4zM9 8V4h6v4M8 8v12M16 8v12',
    familia: 'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM17 11a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM2 20c0-5 2-7 6-7s6 2 6 7M15 14c4-.5 7 1.500 7 6',
    time: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12h8M12 8v8',
    pet: 'M12 12c-3 0-6 3-6 6 0 3 4 2 6 2s6 1 6-2c0-3-3-6-6-6zM5 9v2M9.500 5v3M14.500 5v3M19 9v2',
    colecao: 'M4 9h16v12H4zM2 5h20v4H2zM9 13h6',
    doacao: 'M12 13L6.500 7.500a3.500 3.500 0 0 1 5.500-4 3.500 3.500 0 0 1 5.500 4zM2 15h5l4 2h5l5-3M2 21h13l7-5',
    saude: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'
  };
</script>

<script lang="ts">
  export let kind: ThingKind;
</script>

<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" aria-hidden="true"><path d={PATHS[kind]} /></svg>

<style>
  svg { display: block; width: 100%; height: 100%; }
</style>
