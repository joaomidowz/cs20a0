<script lang="ts">
  // A virada do elenco: a estrela que veio, o parceiro que um time grande quer e o que aconteceu depois da sua resposta.
  import NewsFace from './NewsFace.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import { orgOf, type PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { answerWanted, SALE_GROWTH, seeTurn, stayChance, turnWaiting } from '$lib/game/playerCareer/squadTurn';

  export let career: PlayerCareerState;
  export let onChange: (next: PlayerCareerState) => void;
  $: what = turnWaiting(career);
  $: star = career.squadTurn?.star;
  $: wanted = career.squadTurn?.wanted;
  $: mine = orgOf(career.orgId, career);
  $: chance = what === 'grande' ? stayChance(career) : 0;
  const mood = (value: number) => (value >= 0.65 ? 'Vocês são próximos: ele tende a te ouvir.' : value >= 0.45 ? 'Ele gosta daqui, mas a proposta mexeu com ele.' : 'Vocês não são tão próximos: vai ser difícil segurar.');
</script>

{#if what === 'estrela' && star}
  <div class="who"><NewsFace big item={{ nick: star.nick, orgId: career.orgId, orgName: mine.name }} />
    <div><h2>{star.nick} veio jogar com você</h2><p class="path"><TeamBadge orgId={star.fromId} name={star.fromName} size="sm" /><span>{star.fromName}</span><b aria-label="para">→</b><TeamBadge orgId={career.orgId} name={mine.name} size="sm" /><span>{mine.name}</span></p></div></div>
  <p>O seu ano chamou atenção. Ele chega com {star.overall} de overall, e {star.out} vai para a {star.fromName}.</p>
  <div class="row one"><button class="cx-btn go" data-autofocus on:click={() => onChange(seeTurn(career))}>Bora</button></div>
{:else if what === 'grande' && wanted}
  <div class="who"><NewsFace big item={{ nick: wanted.nick, orgId: career.orgId, orgName: mine.name }} />
    <div><h2>A {wanted.toName} quer {wanted.nick}</h2><p class="path"><TeamBadge orgId={career.orgId} name={mine.name} size="sm" /><span>{mine.name}</span><b aria-label="para">→</b><TeamBadge orgId={wanted.toId} name={wanted.toName} size="sm" /><span>{wanted.toName}</span></p></div></div>
  <p>Ele evoluiu do seu lado e já está em {wanted.overall}. Eles pagam US$ {wanted.usd.toLocaleString('pt-BR')} ao clube, que investe em quem fica, e {wanted.standIn} vem no lugar.</p>
  <p class="mood">{mood(chance)}</p>
  <div class="row"><button class="cx-btn" on:click={() => onChange(answerWanted(career, false))}>Deixar ir</button><button class="cx-btn go" data-autofocus on:click={() => onChange(answerWanted(career, true))}>Pedir para ficar</button></div>
{:else if what === 'fim' && wanted}
  <div class="who"><NewsFace big item={{ nick: wanted.nick, orgId: wanted.end === 'ficou' ? career.orgId : wanted.toId, orgName: wanted.end === 'ficou' ? mine.name : wanted.toName }} />
    <div><h2>{wanted.end === 'ficou' ? `${wanted.nick} fica` : `${wanted.nick} foi para a ${wanted.toName}`}</h2></div></div>
  <p>{wanted.end === 'ficou' ? 'Ele te ouviu e recusou a proposta. Moral +3 e vocês ficaram mais próximos.' : wanted.end === 'saiu' ? `Você pediu, mas ele quis o desafio. ${wanted.standIn} chega no lugar. Moral −3.` : `Você deu força para ele ir. ${wanted.standIn} chega no lugar.`}</p>
  {#if wanted.end !== 'ficou'}<p class="mood">A grana da venda ajudou o clube: quem ficou evolui +{SALE_GROWTH}.</p>{/if}
  <div class="row one"><button class="cx-btn go" data-autofocus on:click={() => onChange(seeTurn(career))}>Continuar</button></div>
{/if}

<style>
  .who { display: grid; grid-template-columns: 96px minmax(0, 1fr); align-items: center; gap: 14px; }
  .who > div { display: grid; gap: 8px; min-width: 0; }
  h2 { margin: 0; font: 900 32px/.98 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  p { margin: 0; color: var(--text); font: 500 15px/1.45 var(--body); }
  .path { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--muted); font: 600 14px/1.2 var(--body); } .path b { color: var(--accent); }
  .mood { padding: 10px 12px; border-left: 3px solid var(--accent); background: var(--surface-2); font-weight: 600; }
  .row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; } .row.one { grid-template-columns: 1fr; }
  .row .cx-btn { min-height: 48px; }
  .go { border-color: var(--accent); background: var(--accent); color: #0c0f04; } :global(:root[data-theme='light']) .go { color: #fff; }
  @media (max-width: 480px) { h2 { font-size: 27px; } .who { grid-template-columns: 84px minmax(0, 1fr); --face: 84px; } }
  @media (hover: hover) and (pointer: fine) { .go:hover:not(:disabled) { color: #0c0f04; } }
</style>
