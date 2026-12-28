<script lang="ts">
  // "Meu dinheiro": o caixa, as compras, o empresário e o extrato, um de cada vez para caber numa tela. A regra mora em money.ts.
  import './hub.css';
  import { ATTR_LABEL, type AgendaChip } from '$lib/game/playerCareer/agenda';
  import { orgOf, type PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { buy, buyViews, dollars, fireAgent, hireAgent, type BuyKey, type MoneyResult } from '$lib/game/playerCareer/money';
  import { CLUB_CUT, walletOf } from '$lib/game/playerCareer/purse';
  import { seeAgents } from '$lib/game/playerCareer/agents';
  import { buyThing, openShop } from '$lib/game/playerCareer/shop';
  import HubAgents from './HubAgents.svelte';
  import HubShelf from './HubShelf.svelte';
  import HubThings from './HubThings.svelte';

  export let career: PlayerCareerState;
  export let onChange: (next: PlayerCareerState) => void;

  /** A aba que abre primeiro: o aviso e a ficha caem direto no empresário. */
  export let start: Tab = 'comprar';

  type Tab = 'comprar' | 'coisas' | 'empresario' | 'extrato';
  const TABS: Array<{ key: Tab; label: string }> = [{ key: 'comprar', label: 'Comprar' }, { key: 'coisas', label: 'Coisas' }, { key: 'empresario', label: 'Empresário' }, { key: 'extrato', label: 'Extrato' }];
  let tab: Tab = start;
  let said: { line: string; chips: AgendaChip[] } | null = null;
  /** Compra cara pede um segundo toque. */
  let sure: BuyKey | string | null = null;
  const ASK_ABOVE = 100000;
  const ASK_THING = 10000;
  function apply(result: MoneyResult) { said = { line: result.line, chips: result.chips }; sure = null; onChange(result.state); }
  function take(key: BuyKey, usd: number) { if (usd >= ASK_ABOVE && sure !== key) sure = key; else apply(buy(career, key)); }
  function takeThing(id: string, usd: number) { if (usd >= ASK_THING && sure !== id) sure = id; else apply(buyThing(career, id)); }
  function go(next: Tab) { tab = next; said = null; sure = null; }
  // Abriu a loja: a vitrine desta semana fica guardada, para o caixa não trocar as ofertas.
  $: if (tab === 'comprar') { const open = openShop(career); if (open !== career) onChange(open); }
  // Abriu a aba, viu quem te procurou: o aviso some.
  $: if (tab === 'empresario') { const seen = seeAgents(career); if (seen !== career) onChange(seen); }
  const signed = (chip: AgendaChip) => `${chip.label} ${chip.value > 0 ? '+' : '−'}${Math.abs(chip.value).toLocaleString('pt-BR')}`;

  $: wallet = walletOf(career);
  $: items = buyViews(career);
  $: lines = [...(wallet.log ?? [])].reverse().slice(0, 8);
  $: contract = career.contract && career.contract.orgId === career.orgId ? career.contract : null;
  $: yearOf = (season: number) => career.year + season - career.seasonNumber;
</script>

<div class="money">
  <div class="top">
    <p class="cash"><span>No caixa</span><b>{(career.money ?? 0) < 0 ? '−' : ''}{dollars(career.money ?? 0)}</b></p>
    <dl>
      <div><dt>Salário</dt><dd>{contract ? `${dollars(contract.salaryUsd)} por mês` : 'nenhum'}</dd></div>
      {#if wallet.split && career.orgId !== 'lan-house'}<div><dt>Prêmio</dt><dd>{CLUB_CUT * 100}% da sua parte fica com o {orgOf(career.orgId, career).name}</dd></div>{/if}
    </dl>
  </div>
  <div class="tabs" role="tablist" aria-label="Meu dinheiro">
    {#each TABS as item (item.key)}<button type="button" role="tab" aria-selected={tab === item.key} class:on={tab === item.key} on:click={() => go(item.key)}>{item.label}</button>{/each}
  </div>
  {#if said}<p class="said" role="status"><b>{said.line}</b>{#if said.chips.length}<span>{#each said.chips as chip (chip.label)}<i>{signed(chip)}</i>{/each}</span>{/if}</p>{/if}

  {#if tab === 'comprar'}
    <HubShelf {career} {sure} onBuy={takeThing} />
    <h3>Sempre à venda</h3>
    <ul>
      {#each items as item (item.key)}
        <li class:mine={item.owned}>
          <span><b>{item.text}</b><small>{item.hint}</small></span>
          {#if item.owned}<em>{item.owned}</em>
          {:else}<button type="button" class="act" class:sure={sure === item.key} disabled={Boolean(item.off)} title={item.off ?? undefined} on:click={() => take(item.key, item.usd)}><b>{sure === item.key ? 'Confirmar' : dollars(item.usd)}</b>{#if item.off}<small>{item.off}</small>{/if}</button>{/if}
        </li>
      {/each}
    </ul>
    <p class="foot">Nada aqui sobe o overall. É conforto, cabeça e corpo.</p>
  {:else if tab === 'coisas'}
    <HubThings {career} />
  {:else if tab === 'empresario'}
    <HubAgents {career} onHire={(kind) => apply(hireAgent(career, kind))} onFire={() => apply(fireAgent(career))} />
  {:else if lines.length}
    <ol>{#each lines as line, index (index)}<li><time>{yearOf(line.season)}</time><span>{line.label}</span><b class:out={line.usd < 0}>{line.usd < 0 ? '−' : '+'}{dollars(line.usd)}</b></li>{/each}</ol>
  {:else}<p class="empty"><b>Nada por aqui ainda.</b>Prêmio, salário e compra aparecem nesta lista.</p>{/if}
</div>

<style>
  .money { display: grid; gap: 12px; }
  p, dl, dd, ul, ol { margin: 0; padding: 0; list-style: none; }
  .top { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 8px 24px; padding-bottom: 12px; border-bottom: 1px solid var(--line); }
  .cash { display: grid; gap: 4px; } .cash span, dt { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .cash b { font: 900 44px/.9 var(--display); font-variant-numeric: tabular-nums; }
  dl { display: grid; gap: 4px; } dl div { display: flex; gap: 8px; } dd { font: 600 14px/1.3 var(--body); }
  .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  h3 { margin: 4px 0 0; font: 800 24px/1 var(--display); text-transform: uppercase; }
  .tabs button { min-height: 44px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 700 15px/1 var(--body); cursor: pointer; }
  .tabs .on { border-color: var(--accent); box-shadow: inset 0 -3px 0 var(--accent); }
  .said { display: grid; gap: 6px; padding: 10px 12px; border: 1px solid var(--accent); font: 700 15px/1.35 var(--body); }
  .said span { display: flex; flex-wrap: wrap; gap: 4px; } .said i { padding: 3px 6px; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font: 700 13px/1.2 var(--body); }
  ul { display: grid; gap: 6px; }
  ul li { display: grid; grid-template-columns: minmax(0, 1fr) 148px; align-items: center; gap: 12px; min-height: 62px; padding: 8px 8px 8px 12px; border: 1px solid var(--line); }
  ul li.mine { border-color: color-mix(in srgb, var(--accent) 60%, var(--line)); }
  ul li > span { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; } ul li > span small { flex-basis: 100%; color: var(--muted); font: 500 13px/1.35 var(--body); }
  ul li > span b { font: 700 16px/1.25 var(--body); } ul li > span i { color: var(--muted); font: 600 13px/1.25 var(--body); }
  em { color: var(--accent); font: 700 14px/1.25 var(--body); text-align: center; }
  .act { display: grid; align-content: center; justify-items: center; gap: 2px; width: 100%; min-height: 46px; padding: 4px 8px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 9%, var(--surface-2)); color: var(--text); cursor: pointer; }
  .act b { font: 700 15px/1.1 var(--body); font-variant-numeric: tabular-nums; white-space: nowrap; } .act small { font: 500 12px/1.2 var(--body); white-space: nowrap; }
  .act:disabled { border-color: var(--line); background: var(--surface-2); color: var(--muted); cursor: not-allowed; }
  .act.sure { background: var(--accent); color: #0c0f04; } :global(:root[data-theme='light']) .act.sure { color: #fff; }
  .foot { color: var(--muted); font: 500 13px/1.4 var(--body); }
  .empty { display: grid; gap: 4px; padding: 16px 12px; border: 1px solid var(--line); color: var(--muted); font: 500 14px/1.4 var(--body); } .empty b { color: var(--text); font: 700 16px/1.3 var(--body); }
  ol li { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: baseline; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--line); font: 600 14px/1.3 var(--body); }
  time { color: var(--muted); font-variant-numeric: tabular-nums; } ol b { color: var(--accent); font: 800 19px/1 var(--display); font-variant-numeric: tabular-nums; } ol b.out { color: var(--accent-2); }
  @media (max-width: 760px) {
    .tabs { grid-template-columns: 1fr 1fr 1.25fr 1fr; gap: 4px; } .tabs button { padding: 0 2px; font-size: 14px; } h3 { font-size: 21px; }
    .money { gap: 9px; } .cash b { font-size: 36px; } .top { padding-bottom: 9px; }
    ul li { grid-template-columns: minmax(0, 1fr) 118px; gap: 8px; min-height: 56px; padding: 6px 6px 6px 10px; } ul li > span b { font-size: 15px; } ul li > span small { font-size: 12.5px; line-height: 1.3; }
  }
  @media (hover: hover) and (pointer: fine) { .tabs button:hover, .act:not(:disabled):hover { border-color: var(--accent); } }
</style>
