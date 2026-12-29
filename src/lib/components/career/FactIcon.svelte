<script lang="ts" context="module">
  // Os desenhos da ficha e do fim de ano: traço de 24x24, uma peça por assunto.
  const PATHS: Record<string, string> = {
    titulos: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3v2a4 4 0 0 0 4 4M17 6h4v2a4 4 0 0 1-4 4M12 14v4M8 20h8',
    valor: 'M3 17l6-6 4 4 8-9M15 6h6v6',
    caixa: 'M3 7h18v13H3zM3 7l12-4v4M15 13h6',
    elenco: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 2-6 6-6s6 2 6 6M16 5.500a3 3 0 0 1 0 5.500M17 14c3 .4 5 2.400 5 6',
    idioma: 'M3 4h18v12H10l-5 4v-4H3zM8 10h8',
    fas: 'M12 20L4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6z',
    reputacao: 'M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8z',
    pressao: 'M4 18a9 9 0 1 1 16 0M12 15l4-6M12 15h.01',
    cabeca: 'M9 21v-4H6v-4l-2-1 2-4a7 7 0 1 1 11 6v7M10 9h5M12.500 6.500v5',
    corpo: 'M3 12h4l3-7 4 14 3-7h4',
    saudade: 'M3 11l9-8 9 8M5 10v10h14V10M12 17l-2.500-2.500a1.700 1.700 0 0 1 2.500-2 1.700 1.700 0 0 1 2.500 2z',
    adaptacao: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    visita: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
    onde: 'M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    contrato: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h4',
    hltv: 'M4 20V12h4v8M10 20V5h4v15M16 20v-6h4v6',
    rookie: 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6zM9 12l2 2 4-4',
    tier: 'M4 20h4v-5h4v-5h4V5h4',
    alvo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 1v4M12 19v4M1 12h4M19 12h4',
    treino: 'M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12',
    lesao: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    idade: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
    viagens: 'M2 13l20-8-6 16-4-6zM12 15l10-10',
    noticia: 'M4 5h13v15H4zM17 9h3v11h-3M7 9h7M7 13h7M7 16h4',
    bandeira: 'M5 21V4h13l-3 4 3 4H5'
  };
  const SAME: Record<string, string> = { clube: 'alvo', meta: 'alvo', teto: 'tier', elite: 'tier', cobranca: 'pressao', nucleo: 'elenco', trocas: 'elenco', ingles: 'idioma', projeto: 'contrato', empresario: 'contrato', marcos: 'bandeira', premios: 'titulos', topo: 'hltv', lideres: 'hltv' };
  export const iconKey = (key: string) => (PATHS[key] ? key : SAME[key] ?? 'noticia');
</script>

<script lang="ts">
  export let name = '';
</script>

<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" aria-hidden="true"><path d={PATHS[iconKey(name)]} /></svg>

<style>
  svg { display: block; flex: none; width: 20px; height: 20px; }
</style>
