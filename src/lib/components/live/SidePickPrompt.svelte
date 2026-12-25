<script lang="ts">
  import { onMount } from 'svelte';
  import { translate } from '$lib/game/i18n';
  import { getMapName } from '$lib/game/maps';
  import { playGameSound } from '$lib/game/offlineAudio';
  import type { Language, MapId, MapSide } from '$lib/game/types';

  export let mapId: MapId | null = null;
  export let decider = false;
  export let countdown = '';
  export let language: Language = 'pt-BR';
  export let onPick: (side: MapSide) => void = () => {};

  $: t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  // A decisão chegou: um chamado ao abrir e um tique por segundo nos últimos 3 s da contagem.
  onMount(() => playGameSound('attention'));
  let lastTickSecond = -1;
  $: {
    const seconds = Number.parseInt(countdown, 10);
    if (Number.isFinite(seconds) && seconds > 0 && seconds <= 3 && seconds !== lastTickSecond) { lastTickSecond = seconds; playGameSound('tick'); }
  }
</script>

<section class="decision-prompt panel" role="dialog" aria-live="assertive">
  <header><div><span class="eyebrow">{mapId ? getMapName(mapId) : t('map')}</span><h2>{t('pickSide')}</h2><p>{decider ? t('pickSideDecider') : t('pickSideHint')}</p></div>{#if countdown}<b class="countdown">{countdown}</b>{/if}</header>
  <div class="decision-options">
    <button class="primary" type="button" on:click={() => onPick('ct')}>{t('sideCt')}</button>
    <button class="secondary" type="button" on:click={() => onPick('t')}>{t('sideT')}</button>
  </div>
</section>

<style>
  .decision-prompt{display:grid;gap:14px;margin:0 0 14px;padding:18px;border-color:var(--accent);animation:promptIn 220ms var(--ease-out-strong) both}
  .decision-prompt header{display:flex;align-items:start;justify-content:space-between;gap:12px}.decision-prompt h2{margin:4px 0 0;font-size:1.5rem}.decision-prompt p{margin:6px 0 0;color:var(--muted);font-size:.8rem;line-height:1.4}
  .countdown{color:var(--accent);font:900 2rem var(--display);font-variant-numeric:tabular-nums}
  .decision-options{display:grid;grid-template-columns:1fr 1fr;gap:10px}.decision-options button{min-height:52px}
  @keyframes promptFade{from{opacity:0}}
  @keyframes promptIn{from{transform:translateY(30%) scale(.97);opacity:0}}
  @media (prefers-reduced-motion:reduce){.decision-prompt{animation:none}}
  @media(max-width:679px){.decision-prompt{gap:9px;margin-bottom:8px;padding:10px}.decision-prompt h2{font-size:1.1rem}.decision-prompt p{margin-top:3px;font-size:.75rem}.decision-options{grid-template-columns:1fr 1fr;gap:6px}.decision-options button{min-height:48px;padding:7px 9px}}
  /* Por cima do mapa da Transmissão (o quadro se chama "lance"): no centro dele, com as cores de fundo escuro. */
  @container lance (min-width: 0) {
    .decision-prompt{--muted:#b3bdc4;--text:#edf2f3;--surface:#101418;--surface-2:#161b20;--line:#283139;--accent:#c8ff32;--accent-2:#ff7134;grid-template-rows:auto auto;align-content:center;gap:clamp(8px,4cqh,22px);min-height:100%;margin:0;padding:clamp(10px,4cqh,24px) clamp(12px,5cqw,64px);border:0;background:none;color:#edf2f3}
    .decision-prompt{animation-name:promptFade}
    .decision-options .primary{color:#0c0f04}
    .decision-prompt header{position:relative;display:block;text-align:center}
    .decision-prompt h2{margin-top:clamp(2px,1cqh,8px);font:900 clamp(24px,11cqh,60px)/.95 var(--display);text-transform:uppercase}
    .decision-prompt p{max-width:62ch;margin:clamp(4px,2cqh,12px) auto 0;font-size:clamp(12.5px,3.4cqh,15px)}
    .countdown{display:block;margin-top:clamp(2px,1cqh,8px);font-size:clamp(22px,8cqh,40px);line-height:1}
    .decision-options button{min-height:clamp(48px,17cqh,92px)}
  }
</style>
