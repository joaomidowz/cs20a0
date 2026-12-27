<script lang="ts">
  // A rotina do time numa janela: o dia de treino em passos (um de cada vez), o ritmo da semana e as férias. A regra mora
  // em routine.ts.
  import './hub.css';
  import { ATTR_LABEL, type AgendaChip } from '$lib/game/playerCareer/agenda';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { getMapName } from '$lib/game/maps';
  import { tacticById } from '$lib/game/playerCareer/playbook';
  import { aloneSkill, answerHome, BLOCKS, BREAKS, choosePace, dayNow, GOALS, PACES, pickBlock, startDay, takeBreak, type BreakKind, type OwnBlock, type Pace, type RoutineResult, type RoutineView, type ScrimGoal } from '$lib/game/playerCareer/routine';
  import { blocksLeft } from '$lib/game/playerCareer/agenda';
  import { baseOf, TRAVEL, type TripLink, type TripWhen } from '$lib/game/playerCareer/travel';
  import { chooseLink, chooseWhen, linkReady, LINKS, WHEN, whenReady } from '$lib/game/playerCareer/tripChoice';
  import { answerFan, answerStorm, FAN_ANSWERS, FAN_TEXT, STORM_ANSWERS, stormAnswers, type FanAnswer } from '$lib/game/playerCareer/fans';
  import { livesAbroad } from '$lib/game/playerCareer/life';
  import { orgOf } from '$lib/game/playerCareer/engine';

  export let career: PlayerCareerState;
  export let view: RoutineView;
  export let onChange: (next: PlayerCareerState) => void;
  export let onClose: () => void;

  let said: { line: string; chips: AgendaChip[] } | null = null;
  function apply(result: RoutineResult) { said = { line: result.line, chips: result.chips }; onChange(result.state); }
  const chipText = (chip: AgendaChip) => `${chip.label} ${chip.value > 0 ? '+' : '−'}${Math.abs(chip.value).toLocaleString('pt-BR')}`;
  const chipBad = (chip: AgendaChip) => (chip.kind === 'fatigue' ? chip.value > 0 : chip.value < 0);

  $: day = dayNow(career);
  $: skill = aloneSkill(career);
  $: tactic = day?.tactic ? tacticById(day.tactic) : null;
  $: over = Boolean(day?.block && day.home !== 'espera');
  $: igl = career.role === 'igl';
  $: away = livesAbroad(career, (orgOf(career.orgId, career) as { region?: string }).region);
  $: agenda = [
    { at: '11:00', name: 'Reunião', note: day ? GOALS[day.goal].text : 'Agora', done: Boolean(day) },
    { at: '12:00', name: 'Scrim da manhã', scrim: day?.scrims[0], done: Boolean(day) },
    { at: '14:00', name: 'Almoço', note: '', done: Boolean(day) },
    { at: '15:00', name: 'Scrim da tarde', scrim: day?.scrims[1], done: Boolean(day) },
    { at: '18:00', name: 'Revisão e seu horário', note: day?.block ? BLOCKS[day.block].text : day ? 'Agora' : '', done: Boolean(day?.block) }
  ];
  $: link = linkReady(career);
  $: trip = whenReady(career);
  $: blocks = blocksLeft(career);
  const FAN_KEYS = Object.keys(FAN_ANSWERS) as FanAnswer[];
  $: hard = career.fans?.hard;
  $: storm = career.fans?.storm;
  $: moment = hard?.open ?? hard?.log.at(-1)?.kind;
  const LINK_KEYS = Object.keys(LINKS) as TripLink[];
  const WHEN_KEYS = Object.keys(WHEN) as TripWhen[];
  const GOAL_KEYS = Object.keys(GOALS) as ScrimGoal[];
  const BLOCK_KEYS = Object.keys(BLOCKS) as OwnBlock[];
  const PACE_KEYS = Object.keys(PACES) as Pace[];
  const BREAK_KEYS = Object.keys(BREAKS) as BreakKind[];
</script>

{#snippet told()}
  {#if said}<p class="said" role="status"><b>{said.line}</b>{#if said.chips.length}<span>{#each said.chips as chip}<i class:bad={chipBad(chip)}>{chipText(chip)}</i>{/each}</span>{/if}</p>{/if}
{/snippet}

<div class="routine">
  {#if view === 'fa' && hard}
    {#if moment}<p class="lead">{FAN_TEXT[moment](hard, career.nick)}</p>{/if}
    {@render told()}
    {#if hard.open}<div class="picks">{#each FAN_KEYS as key (key)}<button type="button" class="pick" on:click={() => apply(answerFan(career, key))}><b>{FAN_ANSWERS[key].text}</b><small>{FAN_ANSWERS[key].hint}</small></button>{/each}</div>
    {:else}<button type="button" class="cx-btn" on:click={onClose}>Fechar</button>{/if}
  {:else if view === 'comentarios' && storm}
    <p class="lead">O time caiu cedo e as suas redes encheram de comentários pesados.{#if storm.mate}&nbsp;{storm.mate.nick} teve a menor nota da última série e também virou assunto.{/if}</p>
    {@render told()}
    {#if storm.open}<div class="picks" class:two={stormAnswers(career).length > 3}>{#each stormAnswers(career) as key (key)}<button type="button" class="pick" on:click={() => apply(answerStorm(career, key))}><b>{key === 'defender' ? `Defender ${storm.mate?.nick} em público` : STORM_ANSWERS[key].text}</b><small>{STORM_ANSWERS[key].hint}</small></button>{/each}</div>
    {:else}<button type="button" class="cx-btn" on:click={onClose}>Fechar</button>{/if}
  {:else if view === 'dia'}
    <ol class="agenda" aria-label="Agenda do dia">
      {#each agenda as item (item.at)}
        <li class:done={item.done} class:now={item.note === 'Agora'}>
          <time>{item.at}</time><b>{item.name}</b>
          {#if item.scrim}<span class="score" class:won={item.scrim.us > item.scrim.them}><small>{getMapName(item.scrim.map)}, {item.scrim.team}</small><strong>{item.scrim.us} a {item.scrim.them}</strong></span>
          {:else if item.note}<span class="note">{item.note}</span>{/if}
        </li>
      {/each}
    </ol>
    {@render told()}
    {#if !day}
      <h3>Para que servem os scrims de hoje?</h3>
      <div class="picks two">{#each GOAL_KEYS as key (key)}<button type="button" class="pick" on:click={() => apply(startDay(career, key))}><b>{GOALS[key].text}</b><small>{GOALS[key].hint}</small></button>{/each}</div>
      <p>Um dia de treino por campeonato. Não gasta bloco, cansaço +3.</p>
    {:else}
      <section class="coach"><h3>Revisão do coach</h3><p>{day.coach}</p>{#if tactic && !said}<p>Jogada testada: <b>{tactic.name['pt-BR']}</b>, na {getMapName(tactic.map)}.</p>{/if}</section>
      {#if !day.block}
        <h3>O fim do dia é seu</h3>
        <div class="picks">{#each BLOCK_KEYS as key (key)}<button type="button" class="pick" on:click={() => apply(pickBlock(career, key))}><b>{BLOCKS[key].text}</b><small>{key === 'sozinho' ? (skill ? `${ATTR_LABEL[skill]} +1, cansaço +4` : 'Habilidades no teto, só cansa') : BLOCKS[key].hint}</small></button>{/each}</div>
      {:else if day.home === 'espera'}
        <h3>Lição de casa</h3>
        <p>O treino foi ruim. Dá para corrigir hoje, ou deixar para amanhã sem perder nada.</p>
        <div class="picks two">
          <button type="button" class="pick" on:click={() => apply(answerHome(career, true))}><b>Fazer agora</b><small>{day.tactic ? 'A jogada melhora de novo' : 'Forma +1'}, cansaço +5</small></button>
          <button type="button" class="pick" on:click={() => apply(answerHome(career, false))}><b>Deixar para amanhã</b><small>Nada muda</small></button>
        </div>
      {/if}
      {#if over}<button type="button" class="cx-cta" on:click={onClose}>Fechar o dia</button>{/if}
    {/if}
  {:else}
    {@render told()}
    {#if said}<button type="button" class="cx-cta" on:click={onClose}>Voltar para a Central</button>
    {:else if view === 'ritmo'}
      <p>{igl ? 'Vem campeonato grande. Você é o IGL: quanto o time treina nesta semana?' : 'Vem campeonato grande. Dê a sua opinião: a palavra final é do coach.'}</p>
      <div class="picks">{#each PACE_KEYS as key (key)}<button type="button" class="pick" on:click={() => apply(choosePace(career, key))}><b>{PACES[key].text}</b><small>{PACES[key].hint}</small></button>{/each}</div>
      <p>Não gasta bloco. Se você não escolher, a semana é normal.</p>
    {:else if view === 'emenda' && link}
      <p>Vocês foram longe em <b>{link.from.name}</b> e o próximo já é em <b>{link.to.name}</b>. Como você passa esses dias?</p>
      <div class="picks">{#each LINK_KEYS as key (key)}<button type="button" class="pick" disabled={key === 'livre' && blocks < TRAVEL.cost.livre} on:click={() => apply(chooseLink(career, key))}><b>{LINKS[key].text}</b><small>{key === 'casa' && !away ? 'Descansar a cabeça em casa. Cansaço +4' : key === 'direto' && !away ? 'O corpo já sai de lá, sem voltar ao fuso de casa' : LINKS[key].hint}</small></button>{/each}</div>
      <p>Se você não escolher, o time volta para casa e nada muda.</p>
    {:else if view === 'viagem' && trip}
      <p class="route"><b>{trip.from.name}</b><span>{Math.abs(trip.zones).toLocaleString('pt-BR')} fusos para {trip.zones > 0 ? 'leste' : 'oeste'}</span><b>{trip.to.name}</b></p>
      <p>{trip.zones > 0 ? 'Para leste o corpo demora mais para acertar.' : 'Para oeste o corpo acerta mais rápido.'} O fuso pesa nos primeiros jogos e some com os dias.</p>
      <div class="picks">{#each WHEN_KEYS as key (key)}<button type="button" class="pick" disabled={key === 'cedo' && blocks < TRAVEL.cost.cedo} on:click={() => apply(chooseWhen(career, key))}><b>{key === 'casa' && trip.from.name !== baseOf(career.orgId).name ? `Treinar em ${trip.from.name} até o fim` : WHEN[key].text}</b><small>{WHEN[key].hint}</small></button>{/each}</div>
      <p>Se você não escolher, vocês vão na data normal.</p>
    {:else}
      <p>O calendário parou. É uma vez por ano, e vale até o próximo campeonato.</p>
      <div class="picks">{#each BREAK_KEYS as key (key)}<button type="button" class="pick" on:click={() => apply(takeBreak(career, key))}><b>{key === 'casa' && !away ? 'Ficar com a família' : BREAKS[key].text}</b><small>{key === 'casa' && !away ? 'Cansaço −20, moral +3' : BREAKS[key].hint}</small></button>{/each}</div>
    {/if}
  {/if}
</div>

<style>
  .routine { display: grid; gap: 12px; min-width: 0; }
  h3 { margin: 0; font: 800 20px/1.1 var(--display); text-transform: uppercase; }
  p { margin: 0; color: var(--muted); font: 500 14px/1.4 var(--body); } p b { color: var(--text); }
  .agenda { display: grid; margin: 0; padding: 0; border: 1px solid var(--line); list-style: none; }
  .agenda li { display: grid; grid-template-columns: 58px minmax(0, 1fr) auto; align-items: center; gap: 4px 10px; min-height: 42px; padding: 5px 12px; color: var(--muted); }
  .agenda li + li { border-top: 1px solid var(--line); }
  .agenda time { font: 800 20px/1 var(--display); font-variant-numeric: tabular-nums; }
  .agenda b { font: 700 15px/1.2 var(--body); }
  .agenda .done, .agenda .now { color: var(--text); } .agenda .now { box-shadow: inset 4px 0 0 var(--accent); } .agenda .now .note { color: var(--accent); }
  .note { font: 600 13px/1.2 var(--body); text-align: right; }
  .score { display: flex; align-items: baseline; gap: 10px; min-width: 0; text-align: right; }
  .score small { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .score strong { min-width: 62px; color: var(--accent-2); font: 900 22px/1 var(--display); font-variant-numeric: tabular-nums; } .score.won strong { color: var(--accent); }
  .lead { margin: 0; color: var(--text); font: 600 16px/1.45 var(--body); }
  .said { display: grid; gap: 6px; padding: 10px 12px; border: 1px solid var(--accent); color: var(--text); } .said b { font: 700 15px/1.35 var(--body); }
  .said span { display: flex; flex-wrap: wrap; gap: 4px; }
  .said i { padding: 3px 6px; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font: 700 13px/1.2 var(--body); font-style: normal; } .said i.bad { background: color-mix(in srgb, var(--accent-2) 15%, transparent); color: var(--accent-2); }
  .coach { display: grid; gap: 6px; } .coach p:first-of-type { color: var(--text); font-size: 15px; }
  .route { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 10px 12px; border: 1px solid var(--line); } .route b { font: 800 20px/1.1 var(--display); text-transform: uppercase; } .route span { flex: 1; min-width: 110px; padding: 2px 0; border-block: 1px solid var(--line); text-align: center; }
  .pick:disabled { opacity: .5; cursor: not-allowed; }
  .picks { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .picks.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pick { display: grid; align-content: start; gap: 6px; min-width: 0; min-height: 72px; padding: 11px 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms ease-out; }
  .pick b { font: 700 16px/1.2 var(--body); } .pick small { color: var(--muted); font: 500 13px/1.35 var(--body); }
  .pick:active { transform: scale(.98); }
  @media (max-width: 760px) {
    .picks { grid-template-columns: minmax(0, 1fr); } .picks.two { grid-template-columns: repeat(2, minmax(0, 1fr)); } .pick { min-height: 54px; padding-block: 8px; gap: 3px; }
    .score { display: grid; gap: 1px; justify-items: end; } .score strong { min-width: 0; }
    .agenda li { grid-template-columns: 52px minmax(0, 1fr) auto; min-height: 34px; padding: 3px 10px; } .routine { gap: 10px; }
  }
  @media (hover: hover) and (pointer: fine) { .pick:hover { border-color: var(--accent); } }
  @media (prefers-reduced-motion: reduce) { .pick { transition: none; } .pick:active { transform: none; } }
</style>
