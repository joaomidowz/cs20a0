<script lang="ts">
  // Tela Mundo da Carreira: notícias, números, prêmios, rankings (times, jogadores e a corrida do Major), trocas e os
  // campeonatos de Major, Tier S e Tier A do mundo. Os dados saem de worldView.ts (puro); aqui é só desenho. Resultado
  // só até o mês da sua temporada; o campeonato que o circuito ainda calcula em segundo plano mostra carregamento na
  // própria linha, e a tela relê o cache a cada 2 s sem travar nada.
  import { onMount, tick as settle } from 'svelte';
  import CareerHltvTop from './CareerHltvTop.svelte';
  import TeamBadge from './TeamBadge.svelte';
  import HeatBadge from './career/HeatBadge.svelte';
  import CareerEventStars from './CareerEventStars.svelte';
  import CareerNews from './CareerNews.svelte';
  import CareerNumbers from './CareerNumbers.svelte';
  import CareerAwards from './CareerAwards.svelte';
  import CareerMajorRace from './CareerMajorRace.svelte';
  import CareerCurve from './CareerCurve.svelte';
  import CareerCompare from './CareerCompare.svelte';
  import { ratingCurve, type RatingCurve } from '$lib/game/playerCareer/compare';
  import CareerPickem from './CareerPickem.svelte';
  import { pickBoard, type PickBoard } from '$lib/game/playerCareer/pickem';
  import { careerNews, type NewsItem } from '$lib/game/playerCareer/news';
  import { myNumbersOf, seasonTotals, type MyNumbers, type PlayerTotals } from '$lib/game/playerCareer/worldNumbers';
  import { honorsIndex, type PlayerHonors } from '$lib/game/playerCareer/honors';
  import { playerRankingView, type PlayerRankingView } from '$lib/game/playerCareer/playerRanking';
  import { eventSwings, teamRanking, vrsActive } from '$lib/game/playerCareer/ranking';
  import { marketView, type MarketView } from '$lib/game/playerCareer/marketView';
  import { mySheet, type PlayerSheet } from '$lib/game/playerCareer/playerSheet';
  import { bigGames, type BigGames } from '$lib/game/playerCareer/headToHead';
  import { majorRace, topStreak, type MajorRace, type TopStreak } from '$lib/game/playerCareer/races';
  import {
    careerClock,
    rankingView,
    worldEventsView,
    worldMovesView,
    type RankingView,
    type WorldEventRow,
    type WorldEventsView,
    type WorldMoveGroup
  } from '$lib/game/playerCareer/worldView';
  import { orgOf, type PlayerCareerState } from '$lib/game/playerCareer/engine';

  export let state: PlayerCareerState;
  /** Abre a ficha do time (a mesma do adversário). */
  export let onTeam: (orgId: string) => void = () => {};
  /** Guarda o palpite do próximo Major. */
  export let onPick: (semis: string[], champion: string) => void = () => {};
  /** A aba e a notícia que já abrem (um toque na Central). */
  export let start: WorldTab = 'noticias';
  /** Qual ranking já vem aberto na aba Ranking. */
  export let startBoard: Board = 'times';
  export let newsKey: string | null = null;
  /** Times embalados agora. */
  export let hot: ReadonlySet<string> | null = null;

  const TABS = [
    { key: 'noticias', label: 'Notícias' },
    { key: 'numeros', label: 'Números' },
    { key: 'premios', label: 'Prêmios' },
    { key: 'ranking', label: 'Ranking' },
    { key: 'trocas', label: 'Trocas' },
    { key: 'campeonatos', label: 'Campeonatos' }
  ] as const;
  type WorldTab = (typeof TABS)[number]['key'];
  const BOARDS = [{ key: 'times', label: 'Times' }, { key: 'jogadores', label: 'Jogadores' }, { key: 'major', label: 'Corrida do Major' }, { key: 'palpites', label: 'Palpites' }] as const;
  type Board = (typeof BOARDS)[number]['key'];
  const MARKET = [{ key: 'trocas', label: 'Trocas' }, { key: 'emprestados', label: 'Emprestados' }, { key: 'contratos', label: 'Contratos' }, { key: 'livres', label: 'Sem time' }] as const;
  let desk: (typeof MARKET)[number]['key'] = 'trocas';
  let market: MarketView | null = null;
  const RANKING_TOP = 30;
  const MONTH_NAME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  let tab: WorldTab = start;
  /** A notícia aberta veio da aba Trocas: o voltar leva para lá. */
  let fromMoves = false;
  let world: HTMLElement;
  let movesAt = 0;
  /** A janela que rola por baixo desta tela. */
  const scroller = () => world?.closest('.modal') ?? null;
  async function openMove(key: string) {
    movesAt = scroller()?.scrollTop ?? 0;
    newsKey = key;
    fromMoves = true;
    tab = 'noticias';
    await settle();
    scroller()?.scrollTo({ top: 0 });
  }
  async function backToMoves() {
    tab = 'trocas';
    newsKey = null;
    fromMoves = false;
    await settle();
    scroller()?.scrollTo({ top: movesAt });
  }
  let board: Board = startBoard;
  let showAll = false;
  let tick = 0;
  let events: WorldEventsView | null = null;
  let ranking: RankingView | null = null;
  let top: PlayerRankingView | null = null;
  let moves: WorldMoveGroup[] = [];
  let news: NewsItem[] = [];
  let mine: MyNumbers | null = null;
  let sheet: PlayerSheet | null = null;
  let big: BigGames[] = [];
  let race: MajorRace | null = null;
  let picks: PickBoard | null = null;
  let curve: RatingCurve | null = null;
  let leader: TopStreak | null = null;
  let totals: PlayerTotals[] = [];
  let honors: Map<string, PlayerHonors> | null = null;

  /** Relê a aba aberta e os campeonatos (que dizem se ainda há resultado calculando). Só leitura de cache. */
  function refresh(_tick: number, active: WorldTab, list: Board, current: PlayerCareerState, all: boolean) {
    const shows = (wanted: Board) => active === 'ranking' && list === wanted;
    events = worldEventsView(current);
    ranking = shows('times') ? rankingView(teamRanking(current, careerClock(current)), current.orgId, all ? Number.POSITIVE_INFINITY : RANKING_TOP) : null;
    leader = shows('times') ? topStreak(current) : null;
    race = shows('major') ? majorRace(current) : null;
    curve = active === 'numeros' ? ratingCurve(current) : null;
    picks = shows('palpites') ? pickBoard(current) : null;
    top = shows('jogadores') ? playerRankingView(current) : null;
    honors = shows('jogadores') ? honorsIndex(current) : null;
    moves = active === 'trocas' ? worldMovesView(current) : [];
    market = active === 'trocas' ? marketView(current) : null;
    news = active === 'noticias' ? careerNews(current, newsKey, true) : [];
    mine = active === 'numeros' ? myNumbersOf(current) : null;
    sheet = active === 'numeros' ? mySheet(current) : null;
    big = active === 'numeros' ? bigGames(current) : [];
    totals = active === 'numeros' ? seasonTotals(current, careerClock(current).season) : [];
  }
  $: refresh(tick, tab, board, state, showAll);
  $: honorsOf = (nick: string): PlayerHonors | null => honors?.get(nick.toLowerCase()) ?? null;
  $: until = !events ? '' : events.month === 0 ? 'Pré-temporada' : events.month >= 12 ? 'Temporada encerrada' : `Até ${MONTH_NAME[events.month - 1]}`;

  /** Os pontos de um campeonato aberto, do que mais ganhou ao que mais perdeu. */
  let openPoints: string | null = null;
  function pointsOf(row: WorldEventRow) {
    if (!events) return [];
    return eventSwings(state, { season: events.season, month: row.month, name: row.name }).map((line) => ({ ...line, name: orgOf(line.orgId, state).name, mine: line.orgId === state.orgId })).sort((a, b) => b.points - a.points);
  }
  const signed = (points: number) => (points > 0 ? `+${points}` : points < 0 ? `−${Math.abs(points)}` : '0');
  const PLACE = (place: number) => (place === 1 ? 'Campeão' : place === 2 ? 'Vice' : place <= 4 ? 'Semis' : place <= 8 ? 'Quartas' : place <= 16 ? 'Top 16' : place <= 24 ? 'Top 24' : 'Top 32');
  $: modern = events ? vrsActive(state, events.season) : false;

  onMount(() => {
    const timer = setInterval(() => {
      if ((events && events.computing > 0) || (top && top.pending > 0)) tick += 1;
    }, 2000);
    return () => clearInterval(timer);
  });

  const monthsAt = (first: TopStreak) => `${first.atLeast ? 'há pelo menos' : 'há'} ${first.months === 1 ? '1 mês' : `${first.months} meses`}`;
  const youLine = (row: WorldEventRow) => (row.mine === 'qualifier' ? 'Sua qualificatória' : row.myPlacement ? `Você: ${row.myPlacement}` : 'No seu calendário');
  const rankLabel = (row: RankingView['rows'][number]) =>
    `${row.rank}º ${row.name}, ${row.tierLabel}, ${row.pointsLabel} pontos${row.trend === 'up' ? `, subiu ${Math.abs(row.delta)}` : row.trend === 'down' ? `, caiu ${Math.abs(row.delta)}` : ''}. Abrir o time`;
</script>

<div class="world" bind:this={world}>
  <div class="world-tabs" role="tablist" aria-label="Seções do Mundo">
    {#each TABS as item (item.key)}
      <button type="button" role="tab" id={`world-tab-${item.key}`} aria-selected={tab === item.key} aria-controls="world-panel" class:on={tab === item.key} on:click={() => { tab = item.key; newsKey = null; fromMoves = false; }}>{item.label}</button>
    {/each}
  </div>

  <div class="world-panel" id="world-panel" role="tabpanel" aria-labelledby={`world-tab-${tab}`}>
    {#if tab === 'noticias'}
      <CareerNews items={news} nick={state.nick} openKey={newsKey} onBack={fromMoves ? backToMoves : null} />
    {:else if tab === 'numeros'}
      <CareerNumbers {mine} {totals} {sheet} {big} role={state.role} nick={state.nick}>
        {#if curve}<CareerCurve {curve} />{/if}
        <CareerCompare {state} />
      </CareerNumbers>
    {:else if tab === 'premios'}
      <CareerAwards {state} {tick} />
    {:else if tab === 'ranking'}
      <div class="boards" role="group" aria-label="Escolher o ranking">
        {#each BOARDS as option (option.key)}<button type="button" class:on={board === option.key} aria-pressed={board === option.key} on:click={() => (board = option.key)}>{option.label}</button>{/each}
      </div>
      {#if board === 'palpites'}
      <CareerPickem board={picks} past={state.pickem ?? []} onSave={onPick} />
      {:else if ranking}
      {#if leader && leader.months > 0}<p class="world-lead"><b>{leader.name}</b> é o número 1 {monthsAt(leader)}. O {leader.second} vem atrás, a {leader.lead.toLocaleString('pt-BR')} {leader.lead === 1 ? 'ponto' : 'pontos'}.</p>{/if}
      {#if modern}<p class="world-note"><b>Ranking cs13a0.org.</b> {until}. Conta o que o time fez em 12 meses, com peso maior no que é recente, e a força de cada adversário: perder para quem está em cima custa pouco, perder para quem está embaixo custa caro. O número colorido é o que mudou no mês.</p>
      {:else}<p class="world-note">{until}. Pontos dos últimos 12 meses pelo tier do campeonato, a colocação e a força do elenco. Toque num time para ver o elenco.</p>{/if}
      <ol class="rank-list">
        {#each ranking.rows as row (row.orgId)}
          <li class:mine={row.mine} class:gap={row.gap}>
            <button type="button" class="rank-row" aria-label={rankLabel(row)} on:click={() => onTeam(row.orgId)}>
              <span class="rk">{row.rank}</span>
              <span class="trend {row.trend}">
                {#if row.trend === 'up'}
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 5l8 11H4z" /></svg>
                {:else if row.trend === 'down'}
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 19L4 8h16z" /></svg>
                {:else}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M6 12h12" /></svg>
                {/if}
                {#if row.trend !== 'same'}<span>{row.deltaLabel}</span>{/if}
              </span>
              <TeamBadge id={row.orgId} name={row.name} size="sm" highlight={row.mine} />
              <span class="rk-name">
                <b>{row.name}{row.mine ? ' · você' : ''}{#if hot?.has(row.orgId)}&nbsp;<HeatBadge kind="team" />{/if}</b>
                <small>{row.tierLabel} · <abbr title={row.regionName}>{row.regionLabel}</abbr></small>
              </span>
              <span class="rk-pts">{row.pointsLabel}{#if row.swing}<small class="swing" class:up={row.swing > 0} class:down={row.swing < 0}>{row.swingLabel}</small>{:else}<small>pts</small>{/if}</span>
            </button>
          </li>
        {/each}
      </ol>
      {#if ranking.total > RANKING_TOP}
        <button type="button" class="world-more" on:click={() => (showAll = !showAll)}>{showAll ? `Mostrar só o top ${RANKING_TOP}` : `Ver os ${ranking.total} times`}</button>
      {/if}
      {:else if top}
      <p class="world-note">{until}. Ranking dos últimos 12 meses: anda no fim de cada bloco de campeonatos{top.blocksTotal ? ` (${top.blocksClosed} de ${top.blocksTotal} blocos fechados)` : ''}{top.baseWeight > 0 ? `; o ranking real da HLTV ainda pesa ${Math.round(top.baseWeight * 100)}%` : ''}.{top.pending ? ` ${top.pending} campeonato${top.pending === 1 ? '' : 's'} do mundo ainda calculando: o ranking muda quando terminarem.` : ''}</p>
      <CareerHltvTop year={top.year} top={top.rows} myRank={top.myRank} live={true} compact={true} {honorsOf} />
      {:else if race}
      <CareerMajorRace {race} {state} {onTeam} />
      {/if}
    {:else if tab === 'trocas'}
      <div class="boards" role="group" aria-label="Escolher a lista">
        {#each MARKET as option (option.key)}<button type="button" class:on={desk === option.key} aria-pressed={desk === option.key} on:click={() => (desk = option.key)}>{market && option.key === 'emprestados' ? `${option.label} (${market.loans.length})` : option.label}</button>{/each}
      </div>
      {#if desk === 'emprestados' && market}
        {#if !market.loans.length}<p class="world-empty">Ninguém emprestado em {market.year}.</p>
        {:else}
          <p class="world-note">Quem joga emprestado em {market.year}. No fim ele volta para o dono, ou o time fica com ele de vez.</p>
          <ul class="deal-list">
            {#each market.loans as loan (loan.key)}
              <li class:mine={loan.mine}>
                <button type="button" on:click={() => onTeam(loan.toId)}>
                  <TeamBadge id={loan.toId} name={loan.to} size="sm" highlight={loan.mine} />
                  <span class="mv-copy"><b>{loan.nick}{#if loan.overall}<i>{loan.overall}</i>{/if}</b><span>Joga na {loan.to}</span><small>É da {loan.owner}{loan.bench ? '' : ' (base)'}</small></span>
                  <span class="due">até<b>{loan.until}</b></span>
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      {:else if desk === 'contratos' && market}
        <p class="world-note">Até quando vai o contrato de cada titular. Em laranja, acaba no fim de {market.year}: renova, troca de time ou fica livre.</p>
        <ul class="deal-teams">
          {#each market.teams as team (team.orgId)}
            <li class:mine={team.mine}>
              <button type="button" class="deal-head" on:click={() => onTeam(team.orgId)}><TeamBadge id={team.orgId} name={team.name} size="sm" highlight={team.mine} /><b>{team.rank}º {team.name}</b><small>{team.ending ? `${team.ending} no fim` : 'Ninguém no fim'}</small></button>
              <ul class="deal-five">
                {#each team.players as player (player.key)}
                  <li class:last={player.last}><b>{player.nick}</b><span>{player.owner ? `Emprestado pela ${player.owner}, até ${player.until}` : player.until === null ? 'Sem prazo conhecido' : player.last ? `Acaba em ${player.until}` : `${player.renewed ? 'Renovou' : 'Contrato'} até ${player.until}`}</span></li>
                {/each}
              </ul>
            </li>
          {/each}
        </ul>
      {:else if desk === 'livres' && market}
        {#if !market.free.length}<p class="world-empty">Ninguém conhecido sem time.</p>
        {:else}
          <p class="world-note">Os melhores sem time agora. Um time com vaga pode assinar com eles na virada.</p>
          <ul class="deal-free">{#each market.free as player (player.key)}<li><b>{player.nick}</b><span>{player.overall ?? ''}</span></li>{/each}</ul>
        {/if}
      {:else if !moves.length}
        <p class="world-empty">Nenhuma troca no mundo até agora.</p>
      {:else}
        {#each moves as group (group.kind)}
          <section class="moves" aria-label={group.label}>
            <h4 class="world-h">{group.label}<small>{group.lines.length}</small></h4>
            <ul class="move-list">
              {#each group.lines as line (line.key)}
                <li class="move {group.kind}">
                  <button type="button" on:click={() => void openMove(line.newsKey)}>
                    {#if line.orgId}<TeamBadge id={line.orgId} name={line.orgName} size="sm" />{:else}<span class="mv-dot" aria-hidden="true"></span>{/if}
                    <span class="mv-copy"><b>{line.nick}</b><span>{line.detail}</span><small>{line.note}</small></span>
                    <span class="mv-more">Notícia</span>
                  </button>
                </li>
              {/each}
            </ul>
          </section>
        {/each}
      {/if}
    {:else if tab === 'campeonatos' && events}
      <p class="world-note">{until}. Majors, Tier S e Tier A do mundo em {events.year}. Resultado só do que já aconteceu no seu calendário.</p>
      <section class="evs" aria-label="Campeonatos já jogados">
        <h4 class="world-h">Já jogados<small>{events.done.length}</small></h4>
        {#if !events.done.length}
          <p class="world-empty">Nenhum campeonato do mundo terminou ainda nesta temporada.</p>
        {:else}
          <ul class="ev-list">
            {#each events.done as row (row.key)}
              <li class="ev" class:mine={row.mine !== null}>
                <div class="ev-head">
                  <span class="ev-when">{row.monthLabel}</span>
                  <b class="ev-name">{row.name}</b>
                  <span class="ev-tier" class:major={row.tier === 'Major'}>{row.tierLabel}</span>
                  {#if row.mine}<span class="ev-you">{youLine(row)}</span>{/if}
                </div>
                {#if row.status === 'computing'}
                  <p class="ev-loading" role="status"><i aria-hidden="true"></i>Calculando o resultado</p>
                {:else}
                  <dl class="ev-podium">
                    {#if row.champion}
                      <div class="champ"><dt>Campeão</dt><dd>{#if row.champion.orgId}<TeamBadge id={row.champion.orgId} name={row.champion.name} size="sm" highlight={row.champion.mine} />{/if}<b>{row.champion.name}</b></dd></div>
                    {/if}
                    {#if row.runnerUp}
                      <div><dt>Vice</dt><dd>{#if row.runnerUp.orgId}<TeamBadge id={row.runnerUp.orgId} name={row.runnerUp.name} size="sm" highlight={row.runnerUp.mine} />{/if}<b>{row.runnerUp.name}</b></dd></div>
                    {/if}
                  </dl>
                  <CareerEventStars mvp={row.mvp} evps={row.evps} compact={true} />
                  {#if modern}
                    <button type="button" class="ev-points-btn" aria-expanded={openPoints === row.key} on:click={() => (openPoints = openPoints === row.key ? null : row.key)}>{openPoints === row.key ? 'Fechar os pontos' : 'Pontos no ranking'}</button>
                    {#if openPoints === row.key}
                      <ol class="ev-points">{#each pointsOf(row) as line (line.orgId)}<li class:mine={line.mine}><TeamBadge id={line.orgId} name={line.name} size="sm" highlight={line.mine} /><b>{line.name}</b><small>{PLACE(line.place)}</small><strong class:up={line.points > 0} class:down={line.points < 0}>{signed(line.points)}</strong></li>{/each}</ol>
                    {/if}
                  {/if}
                {/if}
              </li>
            {/each}
          </ul>
        {/if}
      </section>
      <section class="evs" aria-label="Próximos campeonatos">
        <h4 class="world-h">Próximos<small>{events.upcoming.length}</small></h4>
        {#if !events.upcoming.length}
          <p class="world-empty">O circuito do mundo desta temporada acabou. Os próximos aparecem na virada do ano.</p>
        {:else}
          <ul class="ev-list">
            {#each events.upcoming as row (row.key)}
              <li class="ev upcoming" class:mine={row.mine !== null}>
                <div class="ev-head">
                  <span class="ev-when">{row.monthLabel}</span>
                  <b class="ev-name">{row.name}</b>
                  <span class="ev-tier" class:major={row.tier === 'Major'}>{row.tierLabel}</span>
                  {#if row.mine}<span class="ev-you">{youLine(row)}</span>{/if}
                </div>
                <p class="ev-field">{row.field}</p>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
  </div>
</div>

<style>
  .world { display: grid; gap: 12px; min-width: 0; }
  /* Celular: 2 colunas, nada corta nem rola de lado. Fica presa no topo do modal ao rolar a lista. */
  .world-tabs { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding-block: 4px 8px; border-bottom: 1px solid var(--line); background: var(--surface); }
  .world-tabs button { min-width: 0; min-height: 40px; padding: 6px 8px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 800 12px/1.15 var(--body); letter-spacing: .06em; text-align: center; text-transform: uppercase; overflow-wrap: anywhere; cursor: pointer; transition: border-color .14s ease, color .14s ease; }
  .world-tabs button:hover { color: var(--text); }
  .world-tabs button.on { border-color: var(--accent); color: var(--text); box-shadow: inset 0 -2px 0 var(--accent); }
  .world-panel { display: grid; gap: 10px; min-width: 0; }
  .rk-pts .swing { font-weight: 700; }
  .swing.up, .ev-points .up { color: var(--accent); }
  .swing.down, .ev-points .down { color: var(--accent-2); }
  .ev-points-btn { justify-self: start; min-height: 40px; margin-top: 8px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 700 13px/1 var(--body); cursor: pointer; }
  .ev-points-btn:hover { border-color: var(--accent); }
  .ev-points { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 0 16px; margin: 8px 0 0; padding: 0; list-style: none; }
  .ev-points li { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 36px; border-bottom: 1px solid var(--line); font: 500 13px/1.3 var(--body); }
  .ev-points b { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ev-points small { color: var(--muted); }
  .ev-points strong { min-width: 44px; text-align: right; font-variant-numeric: tabular-nums; }
  .deal-list, .deal-teams, .deal-five, .deal-free { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .deal-list button, .deal-head { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 8px 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 500 14px/1.35 var(--body); text-align: left; cursor: pointer; }
  .deal-list button:hover, .deal-head:hover { border-color: var(--accent); }
  .deal-list .mine button, .deal-teams .mine .deal-head { border-color: var(--accent); }
  .deal-list .mv-copy { flex: 1 1 auto; min-width: 0; }
  .deal-list i { margin-left: 6px; color: var(--muted); font-style: normal; font-weight: 600; }
  .due { display: grid; justify-items: end; color: var(--muted); font-size: 12px; }
  .due b { color: var(--text); font-size: 16px; font-variant-numeric: tabular-nums; }
  .deal-head b { flex: 1 1 auto; min-width: 0; }
  .deal-head small { color: var(--muted); }
  .deal-teams { gap: 14px; }
  .deal-five { grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 0 14px; padding: 4px 10px 0; }
  .deal-five li { display: grid; gap: 1px; padding: 6px 0; border-bottom: 1px solid var(--line); font: 500 13px/1.35 var(--body); }
  .deal-five span { color: var(--muted); }
  .deal-five .last span { color: var(--accent-2); font-weight: 700; }
  .deal-free { grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr)); gap: 0 14px; }
  .deal-free li { display: flex; justify-content: space-between; gap: 8px; min-height: 38px; align-items: center; border-bottom: 1px solid var(--line); font: 500 14px/1.3 var(--body); }
  .deal-free span { color: var(--muted); font-variant-numeric: tabular-nums; }
  .boards { display: flex; flex-wrap: wrap; gap: 4px; }
  .boards button { min-height: 44px; padding: 0 12px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 700 14px/1 var(--body); cursor: pointer; }
  .boards button.on { border-color: var(--accent); color: var(--text); }
  .world-lead { margin: 0; font: 500 14px/1.5 var(--body); }
  .world-lead b { color: var(--accent); }
  .world-note { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.45; }
  .world-empty { margin: 0; padding: 12px; border: 1px dashed var(--line); color: var(--muted); font-size: 13px; }
  .world-h { display: flex; align-items: baseline; gap: 8px; margin: 4px 0 6px; color: var(--muted); font: 800 12px/1.2 var(--body); letter-spacing: .12em; text-transform: uppercase; }
  .world-h small { color: var(--text); font-size: 12px; }
  .world-more { justify-self: center; min-height: 40px; padding: 0 14px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 700 12px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
  .world-more:hover { border-color: var(--accent); color: var(--accent); }

  .rank-list { display: grid; margin: 0; padding: 0; list-style: none; }
  .rank-list li.gap { margin-top: 10px; border-top: 1px dashed var(--line); }
  .rank-row { display: grid; grid-template-columns: 24px 38px 26px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; min-height: 46px; padding: 6px 4px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .rank-row:hover { background: color-mix(in srgb, var(--accent) 6%, transparent); }
  .mine .rank-row { background: color-mix(in srgb, var(--accent) 12%, transparent); border-bottom-color: var(--accent); }
  .rk { color: var(--muted); font: 900 17px/1 var(--display); font-variant-numeric: tabular-nums; text-align: right; }
  .trend { display: inline-flex; align-items: center; gap: 2px; font: 700 11px/1 var(--body); font-variant-numeric: tabular-nums; }
  .trend svg { flex: none; width: 10px; height: 10px; }
  .trend.up { color: var(--accent); }
  .trend.down { color: var(--accent-2); }
  .trend.same { color: var(--muted); }
  .rk-name { display: grid; gap: 2px; min-width: 0; }
  .rk-name b { overflow: hidden; font: 800 15px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .mine .rk-name b { color: var(--accent); }
  .rk-name small { overflow: hidden; color: var(--muted); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
  .rk-name abbr { text-decoration: none; }
  .rk-pts { display: grid; justify-items: end; gap: 2px; font: 800 16px/1 var(--display); font-variant-numeric: tabular-nums; }
  .rk-pts small { color: var(--muted); font: 700 11px/1 var(--body); letter-spacing: .06em; text-transform: uppercase; }

  .moves { display: grid; gap: 2px; }
  .move-list { display: grid; margin: 0; padding: 0; list-style: none; }
  .move { border-bottom: 1px solid var(--line); }
  .move button { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: start; gap: 10px; width: 100%; min-height: 44px; padding: 8px 4px; border: 0; background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .move button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .mv-more { padding: 4px 8px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--accent); font: 700 12px/1.3 var(--body); }
  .move.vaga { padding-left: 8px; border-left: 3px solid var(--accent); }
  .mv-dot { width: 26px; height: 26px; border: 1px dashed var(--line); }
  .mv-copy { display: grid; gap: 2px; min-width: 0; }
  .mv-copy b { font: 800 15px/1.1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .mv-copy span { font-size: 13px; overflow-wrap: anywhere; }
  .mv-copy small { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }

  .evs { display: grid; gap: 2px; }
  .ev-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .ev { display: grid; gap: 8px; padding: 10px 12px; border: 1px solid var(--line); border-left-width: 3px; background: var(--surface-2); }
  .ev.mine { border-left-color: var(--accent); }
  .ev.upcoming { background: transparent; }
  .ev-head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: baseline; gap: 4px 10px; }
  .ev-when { color: var(--muted); font: 800 12px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; }
  .ev-name { min-width: 0; font: 800 17px/1.1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .ev-tier { padding: 3px 6px; border: 1px solid var(--line); color: var(--muted); font: 800 11px/1 var(--body); letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
  .ev-tier.major { border-color: var(--gold, #d9a441); color: var(--gold, #d9a441); }
  .ev-you { grid-column: 1 / -1; color: var(--accent); font: 700 12px/1.2 var(--body); }
  .ev-podium { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 6px 14px; margin: 0; }
  .ev-podium div { display: grid; gap: 3px; min-width: 0; }
  .ev-podium dt { color: var(--muted); font: 800 11px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; }
  .ev-podium dd { display: flex; align-items: center; gap: 6px; min-width: 0; margin: 0; }
  .ev-podium dd b { min-width: 0; overflow: hidden; font: 800 15px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .ev-podium .champ dt { color: var(--gold, #d9a441); }
  .ev-field { margin: 0; color: var(--muted); font-size: 13px; }
  .ev-loading { display: flex; align-items: center; gap: 10px; margin: 0; color: var(--muted); font-size: 13px; }
  .ev-loading i { position: relative; flex: none; width: 64px; height: 6px; overflow: hidden; background: color-mix(in srgb, var(--line) 80%, transparent); }
  .ev-loading i::after { content: ''; position: absolute; inset: 0; width: 40%; background: var(--accent); animation: world-load 1.1s ease-in-out infinite; }
  @keyframes world-load { from { transform: translateX(-100%); } to { transform: translateX(250%); } }

  @media (min-width: 560px) {
    .world-tabs { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  }
  /* Celular: as seções em duas linhas e os rankings em uma, para a lista aparecer sem rolar. */
  @media (max-width: 559px) {
    .world-tabs { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
    .world-tabs button { padding: 6px 4px; font-size: 11.5px; letter-spacing: 0; }
    .boards { display: grid; grid-template-columns: auto auto auto auto; }
    .boards button { min-width: 0; padding: 0 4px; font-size: 13px; line-height: 1.15; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ev-loading i::after { width: 100%; opacity: .4; animation: none; }
  }
</style>
