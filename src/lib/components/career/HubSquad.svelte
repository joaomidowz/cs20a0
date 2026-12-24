<script lang="ts">
  // Os 4 parceiros ao lado da sua carta: o quinteto inteiro à vista em qualquer largura, sem rolar de lado. A carta
  // abre a ficha; Conversar fica sempre embaixo dela.
  import './hub.css';
  import CareerCard from '$lib/components/CareerCard.svelte';
  import type { PlayerHonors } from '$lib/game/playerCareer/honors';
  import type { CardInfo } from '$lib/game/playerCareer/scout';
  import { synergyBump, type SquadMate } from '$lib/game/playerCareer/squad';
  import type { Player } from '$lib/game/types';

  export let teamName: string;
  /** "Call em português, você nativo". */
  export let call: { text: string; warn: boolean; title: string } | null = null;
  export let mates: SquadMate[];
  export let roleOf: (player: Player) => string;
  export let profileOf: ((player: Player) => CardInfo) | null = null;
  export let honorsOf: (nick: string | null | undefined) => PlayerHonors | null;
  export let notice: { id: string; who: string; text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;
  export let onNoticeClose: () => void = () => {};
  export let onOpen: (mate: SquadMate) => void;
  export let onChat: (mateId: string) => void;
  /** Banco, troca de função e pedido para sair: só o que dá para fazer agora. */
  export let actions: Array<{ key: string; label: string; title: string; tone?: 'bench' | 'leave'; run: () => void }> = [];

  /** Central em uma tela: os botões do elenco sobem para o cabeçalho e as cartas enchem a altura do painel. */
  export let desk = false;

  const bumpText = (bump: number) => (bump ? `, ${bump > 0 ? '+' : '−'}${Math.abs(bump)} em quadra` : '');
</script>

<section class="squad cx-panel" class:desk aria-label="Elenco">
  <header class="cx-head">
    <h2 class="cx-title">{teamName}</h2>
    {#if call}<p class="cx-sub" class:cx-bad={call.warn} title={call.title}>{call.text}</p>{/if}
    {#if desk && actions.length}{@render buttons()}{/if}
  </header>
  <ul class="five">
    {#each mates as mate (mate.player.id)}
      {@const bump = synergyBump(mate.relationship)}
      {@const tone = bump > 0 ? 'good' : bump < 0 ? 'bad' : ''}
      <li>
        <CareerCard size="lineup" player={mate.player} roleLabel={roleOf(mate.player)} profile={profileOf?.(mate.player) ?? null} caption={profileOf ? '' : teamName} honors={honorsOf(mate.player.nickname)} onOpen={() => onOpen(mate)} notice={notice?.id === mate.player.id ? notice : null} {onNoticeClose}>
          <div class="bond" title={`Relação ${mate.relationship} de 100${bumpText(bump)}`}>
            <span class="bond-line"><span class="wide">Relação</span><span class="tight">Rel.</span><b class={bump > 0 ? 'cx-good' : bump < 0 ? 'cx-bad' : ''}>{mate.relationship}{#if bump}<small>{bump > 0 ? '+' : '−'}{Math.abs(bump)}</small>{/if}</b></span>
            <span class="cx-bar {tone}" aria-hidden="true"><i style={`width: ${mate.relationship}%`}></i></span>
          </div>
          <button type="button" class="cx-btn talk" on:click={() => onChat(mate.player.id)} aria-label={`Conversar com ${mate.player.nickname}`}><span class="wide">Conversar</span><span class="tight">Falar</span></button>
        </CareerCard>
      </li>
    {/each}
  </ul>
  {#if !desk && actions.length}{@render buttons()}{/if}
</section>

{#snippet buttons()}
  <div class="actions">
    {#each actions as action (action.key)}
      <button type="button" class="cx-btn {action.tone ?? ''}" title={action.title} on:click={action.run}>{action.label}</button>
    {/each}
  </div>
{/snippet}

<style>
  .five { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 10px 12px; list-style: none; }
  .five > li { display: grid; min-width: 0; }
  .bond { display: grid; gap: 5px; min-width: 0; }
  .bond-line { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; color: var(--muted); font: 600 12px/1.2 var(--body); }
  .bond-line b { color: var(--text); font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
  .bond-line b.cx-good { color: var(--accent); }
  .bond-line b.cx-bad { color: var(--accent-2); }
  .bond-line small { margin-left: 4px; font: 700 11px/1 var(--body); }
  .talk { width: 100%; }
  .tight { display: none; }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 12px; }

  .desk { display: grid; grid-template-rows: auto minmax(0, 1fr); }
  .desk .cx-head { flex-wrap: nowrap; justify-content: flex-start; }
  .desk .cx-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .desk .cx-sub { margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .desk .actions { flex: none; flex-wrap: nowrap; padding: 0; }
  .desk .actions .cx-btn { min-height: 30px; }
  .desk .cx-title + .actions { margin-left: auto; }
  .desk .five { min-height: 0; }
  /* A foto aparece inteira à direita; overall, nick e atributos ficam por cima. */
  .desk :global(.size-lineup .face) { grid-template-rows: auto minmax(0, 1fr) auto; gap: 8px; padding: 12px; }
  .desk :global(.size-lineup .id) { align-self: end; justify-self: start; max-width: 100%; }
  .desk :global(.size-lineup .ovr) { font-size: clamp(44px, 6.4dvh, 72px); }
  .desk :global(.size-lineup .nick) { font-size: clamp(18px, calc((100cqi - 26px) / var(--len) / .47), 34px); line-height: 1.05; }
  .desk :global(.size-lineup .photo) { width: 74%; height: 100%; opacity: .92; -webkit-mask-image: linear-gradient(to left, #000 52%, transparent 98%), linear-gradient(to bottom, #000 58%, rgb(0 0 0 / 30%) 86%, transparent 100%); mask-image: linear-gradient(to left, #000 52%, transparent 98%), linear-gradient(to bottom, #000 58%, rgb(0 0 0 / 30%) 86%, transparent 100%); }
  .desk :global(.size-lineup .mono) { font-size: 120px; }
  .desk :global(.size-lineup .rar) { background: color-mix(in srgb, var(--surface) 82%, transparent); }
  .desk :global(.size-lineup .stat) { background: color-mix(in srgb, var(--bg) 80%, transparent); }
  /* O idioma está na ficha: aqui ficam a bandeira, a idade e a etiqueta da call. */
  .desk :global(.size-lineup .meta :is(.lang, .dot)) { display: none; }
  @media (max-height: 1079px) { .desk .five { padding-block: 8px; } .desk :global(.size-lineup .face) { gap: 5px; padding: 9px 12px; } }
  .desk :global(.size-lineup .foot) { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 7px 10px; }
  .desk .talk { min-height: 32px; padding: 0 10px; }
  /* Tema claro: nick escuro em cima de camisa escura não se lê; ele ganha um fundo. */
  :global(:root[data-theme='light']) .desk :global(.size-lineup .id) { margin-left: -6px; padding: 3px 6px; background: color-mix(in srgb, var(--surface) 84%, transparent); }
  @container (min-width: 236px) { .desk :global(.size-lineup .stats) { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
  @container (max-width: 206px) { .desk :global(.size-lineup .foot) { gap: 7px; padding: 6px 7px; } }

  @media (max-width: 760px) {
    .five { gap: 5px; padding: 8px; }
    .actions { padding: 0 8px 8px; }
    .actions .cx-btn { flex: 1 1 auto; }
  }
  @media (max-width: 600px) {
    .five { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .talk { padding: 0 4px; }
    .wide { display: none; }
    .tight { display: inline; }
  }
</style>
