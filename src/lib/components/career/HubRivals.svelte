<script lang="ts">
  // Rivais e amigos: em que pé está cada rivalidade, quem ficou para trás e com que placar, e os amigos que seguem com você
  // de time em time (rivals.ts, friends.ts).
  import './hub.css';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import type { FriendView } from '$lib/game/playerCareer/friends';
  import type { OldRival, RivalView } from '$lib/game/playerCareer/rivals';

  export let rivals: RivalView[];
  export let old: OldRival[] = [];
  export let friends: FriendView[] = [];
  export let onTeam: (orgId: string) => void;
  /** Uma noite de jogo por semana, com um amigo. */
  export let canPlay = false;
  export let onPlay: (nick: string) => void = () => {};
  export let onDuo: (nick: string) => void = () => {};
  /** O que a última noite de jogo deu. */
  export let line: string | null = null;
  /** Central em uma tela: uma linha por rival, e o lugar dele existe mesmo sem nenhum. */
  export let desk = false;
  let tab: 'rivals' | 'friends' = 'rivals';

  $: ahead = rivals.filter((rival) => rival.next).length;
</script>

{#if rivals.length || old.length || friends.length || desk}
  <section class="cx-panel" class:desk aria-label="Rivais e amigos">
    <nav class="tabs" aria-label="Rivais ou amigos">
      <button type="button" aria-pressed={tab === 'rivals'} on:click={() => (tab = 'rivals')}>Rivais{#if rivals.length} <b>{rivals.length}</b>{/if}</button>
      <button type="button" aria-pressed={tab === 'friends'} on:click={() => (tab = 'friends')}>Amigos{#if friends.length} <b>{friends.length}</b>{/if}</button>
    </nav>
    {#if tab === 'rivals'}
    {#if desk && ahead}<p class="ahead">{ahead === rivals.length ? (ahead === 1 ? 'Está na próxima chave' : `Os ${ahead} estão na próxima chave`) : `${ahead} na próxima chave`}</p>{/if}
    {#if !rivals.length}<p class="none"><b>Ninguém agora.</b> Quem te tirar de uma semi ou final pode virar um.</p>{/if}
    <ul>
      {#each rivals as rival (rival.nick)}
        <li class:next={rival.next} title={desk ? rival.note : undefined}>
          <TeamBadge orgId={rival.org?.id ?? null} name={rival.org?.name ?? ''} size="sm" />
          <p>
            <b>{rival.nick}</b><small class:hot={rival.stage !== 'Provocação'}>{rival.stage}</small>
            {#if rival.org}<button type="button" class="cx-link" on:click={() => rival.org && onTeam(rival.org.id)}>{rival.org.name}</button>{/if}
            {#if !desk || !rival.org}<span class:cx-bad={rival.next}>{rival.note}</span>{/if}
          </p>
          <span class="score" title="Séries entre os times: suas vitórias e as do rival" aria-label={`${rival.score[0]} vitórias suas, ${rival.score[1]} do rival`}>{rival.score[0]}<i>x</i>{rival.score[1]}</span>
        </li>
      {/each}
    </ul>
    {#if old.length}
      <h3>Ficaram para trás</h3>
      <ul class="old">
        {#each old as rival (rival.nick)}
          <li>
            <TeamBadge orgId={rival.org?.id ?? null} name={rival.org?.name ?? ''} size="sm" />
            <p><b>{rival.nick}</b><small class:cx-good={rival.by === 'me'} class:hot={rival.by === 'him'}>{rival.by === 'me' ? 'Você saiu por cima' : 'Ele saiu por cima'}, {rival.year}</small></p>
            <span class="score" aria-label={`${rival.score[0]} vitórias suas, ${rival.score[1]} do rival`}>{rival.score[0]}<i>x</i>{rival.score[1]}</span>
          </li>
        {/each}
      </ul>
    {/if}
    {:else}
    {#if line}<p class="ahead cx-good" role="status">{line}</p>{/if}
    {#if !friends.length}<p class="none"><b>Ninguém ainda.</b> Parceiro com relação alta vira amigo. Treinar ou conversar com alguém de outro time também abre caminho.</p>{/if}
    <ul>
      {#each friends as friend (friend.nick)}
        <li class="friend" class:pair={friend.duo}>
          <TeamBadge orgId={friend.org?.id ?? null} name={friend.org?.name ?? ''} size="sm" />
          <p>
            <b>{friend.nick}</b><small class:cx-good={friend.duo}>{friend.duo ? 'Sua dupla' : friend.mate ? 'Joga com você' : friend.org?.name ?? 'Sem time'}</small>
            <span class="bond"><span class="cx-bar good" aria-hidden="true"><i style={`width: ${friend.bond}%`}></i></span>Amizade {friend.bond}</span>
          </p>
          {#if friend.score[0] + friend.score[1]}<span class="score" title="Séries entre os times: suas vitórias e as dele">{friend.score[0]}<i>x</i>{friend.score[1]}</span>{/if}
          <div class="do">
            <button type="button" class="cx-btn" disabled={!canPlay} title={canPlay ? 'Moral +2, uma vez por semana' : 'Uma noite por semana'} on:click={() => onPlay(friend.nick)}>Jogar junto</button>
            <button type="button" class="cx-btn" class:on={friend.duo} aria-pressed={friend.duo} disabled={!friend.canDuo && !friend.duo} title={friend.canDuo ? 'Dá para pedir que a dupla vá junto numa proposta' : 'Precisa de amizade 70'} on:click={() => onDuo(friend.nick)}>{friend.duo ? 'Desfazer dupla' : friend.canDuo ? 'Fazer dupla' : 'Dupla com 70'}</button>
          </div>
        </li>
      {/each}
    </ul>
    {/if}
  </section>
{/if}

<style>
  .tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 6px; border-bottom: 1px solid var(--line); }
  .tabs button { min-height: 36px; border: 1px solid var(--line); background: transparent; color: var(--muted); font: 800 18px/1 var(--display); text-transform: uppercase; cursor: pointer; }
  .tabs button b { margin-left: 5px; font: inherit; color: var(--accent); }
  .tabs button[aria-pressed='true'] { border-color: var(--accent); background: var(--surface-2); color: var(--text); }
  .ahead { display: block; margin: 0; padding: 7px 12px; border-bottom: 1px solid var(--line); color: var(--muted); font: 600 13px/1.35 var(--body); }
  .ahead.cx-good { color: var(--accent); }
  h3 { margin: 0; padding: 9px 12px 5px; border-top: 1px solid var(--line); color: var(--muted); font: 700 13px/1.2 var(--body); }
  .old li { padding-block: 6px; } .old .score { font-size: 21px; }
  small.cx-good { color: var(--accent); }
  li.pair { box-shadow: inset 3px 0 0 var(--accent); }
  .bond { display: flex; align-items: center; gap: 8px; } .bond .cx-bar { flex: 1 1 0; }
  .do { display: grid; grid-column: 1 / -1; grid-template-columns: 1fr 1fr; gap: 6px; }
  .do .cx-btn { padding: 0 6px; font-size: 13px; } .do .cx-btn.on { border-color: var(--accent); }
  .none { display: block; padding: 12px; color: var(--muted); font: 500 14px/1.45 var(--body); }
  .none b { color: var(--text); font: 700 14px/1.45 var(--body); }
  .desk li { padding: 7px 12px; }
  .desk li.next { box-shadow: inset 3px 0 0 var(--accent-2); }
  .desk li p { gap: 0 6px; }
  .desk li b { flex: 1 0 100%; }
  .desk .cx-link { min-height: 24px; padding: 0 8px; color: var(--text); font-weight: 600; }
  /* No celular a linha inteira do time vira alvo do dedo, sem engordar a lista. */
  @media (max-width: 760px) {
    .desk li { position: relative; min-height: 48px; }
    .desk .cx-link::after { content: ''; position: absolute; inset: 0; }
    .tabs button { min-height: 44px; }
  }
  ul { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 12px; }
  li + li { border-top: 1px solid var(--line); }
  li.next { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent-2) 55%, transparent); }
  li :global(.team-badge) { width: 26px; height: 26px; }
  p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; min-width: 0; margin: 0; }
  b { font: 800 16px/1.25 var(--body); overflow-wrap: anywhere; }
  small { color: var(--muted); font: 600 13px/1.3 var(--body); }
  small.hot { color: var(--accent-2); }
  p span { flex: 1 0 100%; color: var(--muted); font: 500 13px/1.4 var(--body); }
  p span.cx-bad { color: var(--accent-2); }
  .score { font: 900 28px/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .score i { margin: 0 4px; color: var(--muted); font: 600 16px/1 var(--display); }
</style>
