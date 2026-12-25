<script lang="ts">
  import { mapImageSrc } from '$lib/game/visuals/maps';
  import { onMount } from 'svelte';
  import { translate } from '$lib/game/i18n';
  import { MAP_POOL, getMapName } from '$lib/game/maps';
  import { playGameSound } from '$lib/game/offlineAudio';
  import type { Language, MapId, MapVetoStep } from '$lib/game/types';

  export let available: MapId[] = [];
  export let steps: MapVetoStep[] = [];
  export let turnTeamId: string | null = null;
  export let action: 'ban' | 'pick' | null = null;
  export let teamNames: Record<string, string> = {};
  export let myTeamId: string | null = null;
  /** Familiarity (0-100) of the viewer's lineup per map, when known. */
  export let familiarity: Partial<Record<MapId, number>> = {};
  /** Um fato curto por mapa, no lugar de "Disponível" (na carreira: quantas jogadas o time sabe). */
  export let notes: Partial<Record<MapId, string>> = {};
  export let countdown = '';
  export let language: Language = 'pt-BR';
  export let onAction: (mapId: MapId) => void = () => {};

  $: t = (key: Parameters<typeof translate>[1]) => translate(language, key);
  $: myTurn = Boolean(myTeamId && turnTeamId === myTeamId);
  $: stepByMap = new Map(steps.map((step) => [step.mapId, step]));
  $: ordered = [...new Set([...MAP_POOL, ...available, ...steps.map((step) => step.mapId)])].filter((mapId) => stepByMap.has(mapId) || available.includes(mapId));
  $: isMine = (teamId: string | null) => Boolean(teamId && teamId === myTeamId);

  // Passo novo do veto (inclusive do oponente) ganha som: pick sobe, ban desce. A hidratação inicial fica muda.
  let mounted = false;
  let knownSteps = steps.length;
  onMount(() => { knownSteps = steps.length; mounted = true; });
  $: if (mounted) announceSteps(steps);
  function announceSteps(list: MapVetoStep[]) {
    if (list.length > knownSteps) {
      const latest = list[list.length - 1];
      if (latest?.action === 'pick') playGameSound('pick');
      else if (latest?.action === 'ban') playGameSound('coinSpend');
    }
    knownSteps = list.length;
  }
</script>

<section class="veto-board panel" aria-live="polite">
  <header>
    <div><span class="eyebrow">{t('vetoTitle')}</span><h2>{myTurn ? (action === 'pick' ? t('vetoPickNow') : t('vetoBanNow')) : turnTeamId ? `${t('vetoWaiting')} · ${teamNames[turnTeamId] ?? ''}` : t('vetoDecider')}</h2></div>
    {#if turnTeamId}<div class="veto-turn" class:mine={myTurn}><span>{myTurn ? t('vetoYourTurn') : t('vetoOpponentTurn')}</span>{#if countdown}<b>{countdown}</b>{/if}</div>{/if}
  </header>
  <ol class="veto-steps">
    {#each steps as step (step.order)}
      <li class={step.action} class:mine={isMine(step.teamId)}><small>{step.action === 'ban' ? t('vetoBanned') : step.action === 'pick' ? t('vetoPicked') : t('vetoDecider')}</small><strong>{getMapName(step.mapId)}</strong><span>{step.teamId ? teamNames[step.teamId] ?? '' : ''}</span></li>
    {/each}
  </ol>
  <div class="veto-grid">
    {#each ordered as mapId (mapId)}
      {@const step = stepByMap.get(mapId)}
      <button
        type="button"
        class:banned={step?.action === 'ban'}
        class:picked={step?.action === 'pick'}
        class:decider={step?.action === 'decider'}
        class:mine={Boolean(step) && isMine(step?.teamId ?? null)}
        class:selectable={myTurn && !step}
        disabled={!myTurn || Boolean(step)}
        on:click={() => onAction(mapId)}
      >
        {#if mapImageSrc(mapId)}<i class="map-art" style={`background-image:url(${mapImageSrc(mapId)})`} aria-hidden="true"></i>{/if}
        <strong>{getMapName(mapId)}</strong>
        <span>{step ? (step.action === 'ban' ? t('vetoBanned') : step.action === 'pick' ? `${t('vetoPicked')} · ${teamNames[step.teamId ?? ''] ?? ''}` : t('vetoDecider')) : notes[mapId] ?? t('vetoAvailable')}</span>
        {#if familiarity[mapId] !== undefined}<i class="familiarity"><em style={`width:${familiarity[mapId]}%`}></em></i>{/if}
      </button>
    {/each}
  </div>
</section>

<style>
  .veto-board{display:grid;gap:14px;margin-bottom:14px;padding:20px}
  .veto-board header{display:flex;align-items:start;justify-content:space-between;gap:12px}.veto-board h2{margin:4px 0 0;font-size:1.5rem}
  .veto-turn{display:grid;justify-items:end;gap:4px;color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}.veto-turn.mine{color:var(--accent)}.veto-turn b{font:900 1.6rem var(--display);font-variant-numeric:tabular-nums}
  .veto-steps{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}
  .veto-steps li{display:grid;gap:2px;min-width:92px;padding:6px 8px;border:1px solid var(--line);background:var(--surface-2);animation:stepIn var(--dur-ui) var(--ease-out-strong) both}
  .veto-steps li.ban{opacity:.55}.veto-steps li.ban strong{text-decoration:line-through}.veto-steps li.pick{border-color:var(--accent-2)}.veto-steps li.mine{border-color:var(--accent)}.veto-steps li.decider{border-color:var(--text)}
  .veto-steps small{color:var(--muted);font-size:.75rem;font-weight:900;letter-spacing:.03em}.veto-steps strong{font-size:.85rem;text-transform:uppercase}.veto-steps span{overflow:hidden;color:var(--muted);font-size:.75rem;text-overflow:ellipsis;white-space:nowrap}
  .veto-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:7px}
  .veto-grid button{position:relative;isolation:isolate;overflow:hidden;display:grid;align-content:end;gap:4px;min-height:92px;padding:12px;border:1px solid var(--line);color:var(--text);background:var(--surface-2);text-align:left;cursor:default;transition:border-color .15s ease,transform .15s var(--ease-out-strong),opacity .15s ease}
  /* Arte do mapa (2026-10-06): escurecida embaixo para o nome ler; banida fica cinza. */
.veto-grid .map-art{position:absolute;inset:0;z-index:-1;background-size:cover;background-position:center;opacity:.55;transition:opacity .2s ease,filter .2s ease}
.veto-grid .map-art::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgb(0 0 0/.1),rgb(0 0 0/.78) 85%)}
.veto-grid button.banned .map-art{opacity:.25;filter:grayscale(1)}
.veto-grid button.selectable:hover .map-art{opacity:.8}
.veto-grid button strong{font-size:1rem;text-transform:uppercase;text-shadow:0 1px 6px rgb(0 0 0/.6)}.veto-grid button span{color:var(--muted);font-size:.75rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  .veto-grid button.selectable{cursor:pointer;border-color:color-mix(in srgb,var(--accent) 45%,var(--line))}.veto-grid button.selectable:hover{border-color:var(--accent)}@media (hover:hover) and (pointer:fine){.veto-grid button.selectable:hover{transform:translateY(-2px)}}
  .veto-grid button.banned{opacity:.35}.veto-grid button.banned strong{text-decoration:line-through}.veto-grid button.picked{border-color:var(--accent-2)}.veto-grid button.picked span{color:var(--accent-2)}.veto-grid button.mine{border-color:var(--accent)}.veto-grid button.mine span{color:var(--accent)}.veto-grid button.decider{border-color:var(--text)}
  .veto-grid .familiarity{display:block;height:3px;background:var(--line)}.veto-grid .familiarity em{display:block;height:100%;background:var(--accent)}
  /* Por cima do mapa da Transmissão (o quadro se chama "lance"): cabe inteiro na altura que o quadro tiver. */
  @container lance (min-width: 0) {
    .veto-board{--muted:#b3bdc4;--text:#edf2f3;--surface:#101418;--surface-2:#161b20;--line:#283139;--accent:#c8ff32;--accent-2:#ff7134;grid-template-rows:auto auto minmax(0,1fr);gap:clamp(6px,2.4cqh,14px);height:100%;margin:0;padding:clamp(8px,3cqh,18px) clamp(10px,2cqw,20px);border:0;background:rgb(8 10 12/.62);color:#edf2f3}
    .veto-board h2{margin-top:2px;font:900 clamp(20px,7cqh,38px)/1 var(--display);text-transform:uppercase}
    .veto-board header .eyebrow{color:var(--accent)}
    .veto-turn{font-size:12px;letter-spacing:.04em}.veto-turn b{font-size:clamp(20px,6cqh,30px);line-height:1}
    .veto-steps{gap:5px}.veto-steps li{min-width:0;padding:4px 8px;grid-template-columns:auto auto;align-items:baseline;gap:0 6px;background:rgb(16 20 24/.9)}
    .veto-steps small{font-size:11px;letter-spacing:0}.veto-steps strong{font:800 14px/1.2 var(--display)}.veto-steps span{display:none}
    .veto-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:clamp(4px,1.4cqh,8px);min-height:0}
    .veto-grid button{min-height:0;padding:clamp(5px,2cqh,12px)}
    .veto-grid button strong{font:900 clamp(15px,5cqh,24px)/1 var(--display)}.veto-grid button span{overflow:hidden;font-size:11.5px;letter-spacing:0;text-transform:none;text-overflow:ellipsis;white-space:nowrap}
  }
  /* Vez de um, vez do outro: o título fica em uma linha para os mapas não descerem. */
  @container lance (max-width: 479px) { .veto-board header{flex-wrap:nowrap}.veto-board header>div:first-child{min-width:0}.veto-board h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.veto-turn:not(.mine) span{display:none} }
  @container lance (max-height: 420px) { .veto-steps{display:none}.veto-board{grid-template-rows:auto minmax(0,1fr)} }
  @keyframes stepIn{from{transform:translateY(4px);opacity:0}}
  @media (prefers-reduced-motion:reduce){.veto-steps li{animation:none}.veto-grid button.selectable:hover{transform:none}}
</style>
