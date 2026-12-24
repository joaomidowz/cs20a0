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

  const bumpText = (bump: number) => (bump ? `, ${bump > 0 ? '+' : '−'}${Math.abs(bump)} em quadra` : '');
</script>

<section class="squad cx-panel" aria-label="Elenco">
  <header class="cx-head">
    <h2 class="cx-title">{teamName}</h2>
    {#if call}<p class="cx-sub" class:cx-bad={call.warn} title={call.title}>{call.text}</p>{/if}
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
  {#if actions.length}
    <div class="actions">
      {#each actions as action (action.key)}
        <button type="button" class="cx-btn {action.tone ?? ''}" title={action.title} on:click={action.run}>{action.label}</button>
      {/each}
    </div>
  {/if}
</section>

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
