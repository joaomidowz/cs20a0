<script lang="ts">
  // Os 4 parceiros ao lado da sua carta: o quinteto inteiro à vista em qualquer largura, sem rolar de lado. A carta
  // abre a ficha; Conversar fica sempre embaixo dela.
  import './hub.css';
  import CareerCard from '$lib/components/CareerCard.svelte';
  import type { PlayerHonors } from '$lib/game/playerCareer/honors';
  import type { CardInfo } from '$lib/game/playerCareer/scout';
  import { synergyBump, type SquadMate } from '$lib/game/playerCareer/squad';
  import type { Mark } from '$lib/game/playerCareer/core';
  import HubCoach from './HubCoach.svelte';
  import type { CoachView } from './HubTabs.svelte';
  import type { Player } from '$lib/game/types';

  export let teamName: string;
  /** "Call em português, você nativo". */
  export let call: { text: string; warn: boolean; title: string } | null = null;
  export let mates: SquadMate[];
  /** Os ícones de cada parceiro (core.ts squadMarks), pelo nick em minúsculas. */
  export let marks: Record<string, Mark[]> = {};
  export let roleOf: (player: Player) => string;
  export let profileOf: ((player: Player) => CardInfo) | null = null;
  export let honorsOf: (nick: string | null | undefined) => PlayerHonors | null;
  export let notice: { id: string; who: string; text: string; tone: 'good' | 'bad' | 'neutral' } | null = null;
  export let onNoticeClose: () => void = () => {};
  /** Quem chegou nesta temporada e de onde veio (squad.ts squadChanges), pelo nick em minúsculas. */
  export let arrivals: Record<string, string> = {};
  export let onOpen: (mate: SquadMate) => void;
  export let onChat: (mateId: string) => void;
  /** O parceiro cansado nesta semana (health.ts): o botão dele abre a ajuda. */
  export let tired: { id: string; help: () => void } | null = null;
  /** Banco, troca de função e pedido para sair: só o que dá para fazer agora. */
  export let actions: Array<{ key: string; label: string; title: string; tone?: 'bench' | 'leave'; run: () => void }> = [];

  /** Central em uma tela: os botões do elenco sobem para o cabeçalho e as cartas enchem a altura do painel. */
  export let desk = false;
  /** Celular: uma faixa por parceiro, com a foto e a relação em barra. */
  export let phone = false;
  /** O coach: quinta carta no computador, uma linha em cima do time no celular. */
  export let coach: CoachView | null = null;
  export let coachTip: string | null = null;
  export let coachSaid: string | null = null;
  export let tips = true;
  export let onCoach: () => void = () => {};
  export let onTips: () => void = () => {};

  /** Estrela e core: no celular o botão fica no topo, ao lado do nome do time. */
  $: who = actions.find((action) => action.key === 'core') ?? null;
  const bumpText = (bump: number) => (bump ? `, ${bump > 0 ? '+' : '−'}${Math.abs(bump)} em quadra` : '');
</script>

<section class="squad cx-panel" class:desk class:phone data-tour="time" aria-label="Elenco">
  <header class="cx-head">
    <h2 class="cx-title">{teamName}</h2>
    {#if call}<p class="cx-sub" class:cx-bad={call.warn} title={call.title}>{call.text}</p>{/if}
    {#if desk && actions.length}{@render buttons(actions)}{/if}
    {#if !desk && who}<button type="button" class="cx-btn who" title={who.title} on:click={who.run}>{who.label}</button>{/if}
  </header>
  {#if coach && !desk}<div class="coach-row"><HubCoach {coach} kind="row" tip={phone ? null : coachTip} onTalk={onCoach} /></div>{/if}
  <ul class="five" class:coached={Boolean(coach && desk)}>
    {#each mates as mate (mate.player.id)}
      {@const bump = synergyBump(mate.relationship)}
      {@const tone = bump > 0 ? 'good' : bump < 0 ? 'bad' : ''}
      {@const fresh = arrivals[(mate.player.nickname ?? '').toLowerCase()] ?? ''}
      <li class:fresh={Boolean(fresh)}>
        <CareerCard size={phone ? 'tile' : 'lineup'} player={mate.player} roleLabel={roleOf(mate.player)} profile={profileOf?.(mate.player) ?? null} caption={fresh || (profileOf ? '' : teamName)} honors={honorsOf(mate.player.nickname)} marks={marks[(mate.player.nickname ?? '').toLowerCase()] ?? []} onOpen={() => onOpen(mate)} notice={notice?.id === mate.player.id ? notice : null} {onNoticeClose}>
          <div class="bond" title={`Relação ${mate.relationship} de 100${bumpText(bump)}`}>
            <span class="bond-line"><span class="wide">Relação</span><span class="tight">Rel.</span><b class={bump > 0 ? 'cx-good' : bump < 0 ? 'cx-bad' : ''}>{mate.relationship}{#if bump}<small>{bump > 0 ? '+' : '−'}{Math.abs(bump)}</small>{/if}</b></span>
            <span class="cx-bar {tone}" aria-hidden="true"><i style={`width: ${mate.relationship}%`}></i></span>
          </div>
          {#if tired?.id === mate.player.id}<button type="button" class="cx-btn talk leave" title="Cansado: veja como ajudar" on:click={tired.help} aria-label={`${mate.player.nickname} está cansado: ajudar`}>Cansado</button>
          {:else}<button type="button" class="cx-btn talk" on:click={() => onChat(mate.player.id)} aria-label={`Conversar com ${mate.player.nickname}`}><span class="wide">Conversar</span><span class="tight">Falar</span></button>{/if}
        </CareerCard>
      </li>
    {/each}
    {#if coach && desk}<li><HubCoach {coach} kind="card" tip={coachTip} said={coachSaid} {tips} onTalk={onCoach} {onTips} /></li>{/if}
  </ul>
  {#if !desk && actions.length}{@render buttons(actions.filter((action) => action !== who))}{/if}
</section>

{#snippet buttons(list: typeof actions)}
  <div class="actions">
    {#each list as action (action.key)}
      <button type="button" class="cx-btn {action.tone ?? ''}" title={action.title} on:click={action.run}>{action.label}</button>
    {/each}
  </div>
{/snippet}

<style>
  .five { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 10px 12px; list-style: none; }
  .five > li { display: grid; min-width: 0; }
  /* Nome de time comprido desce para a segunda linha em vez de cortar. */
  .fresh :global(.cap:not(.meta)) { overflow: visible; color: var(--accent); font-weight: 700; line-height: 1.2; white-space: normal; }
  .five.coached { grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(176px, 224px); }
  .coach-row { padding: 8px 8px 0; }
  /* Notebook: com o coach na fila as cartas estreitam, então o pé delas fala curto. */
  @media (max-width: 1699px) {
    .five.coached { grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(158px, .95fr); }
    .coached .wide { display: none; }
    .coached .tight { display: inline; }
    .coached :global(.size-lineup .pos) { max-width: none; }
  }
  .squad:not(.desk) .cx-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; } .squad:not(.desk) .cx-head > .cx-sub { grid-column: 1 / -1; grid-row: 2; } .who { grid-row: 1; grid-column: 2; min-height: 44px; }
  .bond { display: grid; gap: 5px; min-width: 0; }
  .bond-line { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; color: var(--muted); font: 600 12px/1.2 var(--body); }
  .bond-line b { color: var(--text); font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
  .bond-line b.cx-good { color: var(--accent); }
  .bond-line b.cx-bad { color: var(--accent-2); }
  .bond-line small { margin-left: 4px; font: 700 11px/1 var(--body); }
  .talk { width: 100%; }
  .tight { display: none; }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 12px; }

  .desk { display: grid; grid-template-rows: auto minmax(0, 1fr); grid-template-columns: minmax(0, 1fr); }
  @media (max-width: 1599px) { .desk .actions { gap: 4px; } .desk .actions .cx-btn { padding-inline: 7px; } }
  .desk .cx-head { flex-wrap: nowrap; justify-content: flex-start; }
  .desk .cx-title { flex: none; max-width: 38%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .desk .cx-sub { flex: 0 1 auto; min-width: 0; margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
  /* Sem foto: o ícone inteiro entre o overall e o nick, nunca atrás dos números. */
  .desk :global(.size-lineup .photo.drawn) { top: 12%; width: 100%; height: 50%; opacity: .8; -webkit-mask-image: linear-gradient(to bottom, #000 60%, transparent 100%); mask-image: linear-gradient(to bottom, #000 60%, transparent 100%); }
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

  /* Janela de 900 a 1000 de altura: os seis atributos voltam para uma linha para tudo caber sem rolar. */
  @media (min-width: 1700px) and (max-height: 999px) {
    .five.coached { grid-template-columns: repeat(4, minmax(0, 1fr)) 184px; }
    @container (min-width: 205px) { .desk :global(.size-lineup .stats) { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 3px; } }
  }

  .phone .five { grid-template-columns: minmax(0, 1fr); gap: 6px; padding: 8px; }
  .phone .bond-line { font-size: 13px; }
  .phone .bond-line b { font-size: 19px; }
  .phone .talk { min-height: 40px; margin-top: 8px; padding: 0; }
  .phone .wide { display: inline; }
  .phone .bond .tight, .phone .talk .wide { display: none; }
  .phone .talk .tight { display: inline; }
  .phone .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }

  @media (max-width: 760px) {
    .five { gap: 5px; padding: 8px; }
    .actions { padding: 0 8px 8px; }
    .actions .cx-btn { flex: 1 1 auto; }
  }
  @media (max-width: 600px) {
    .squad:not(.phone) .five { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .squad:not(.phone) .talk { padding: 0 4px; }
    .squad:not(.phone) .wide { display: none; }
    .squad:not(.phone) .tight { display: inline; }
  }
</style>
