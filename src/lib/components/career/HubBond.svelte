<script lang="ts">
  // O entrosamento numa janela: a fase do elenco, há quanto tempo cada um joga com você e o caminho até a dinastia. A
  // regra mora em cohesion.ts.
  import './hub.css';
  import { BOND, eraNow, eraProgress, eraYears, monthsText, BOND_LABEL, squadBond, type BondPhase } from '$lib/game/playerCareer/cohesion';
  import MarkIcon from './MarkIcon.svelte';
  import { teamTags, yourCore } from '$lib/game/playerCareer/core';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';

  export let career: PlayerCareerState;
  export let teamName: string;

  const PHASES = Object.keys(BOND_LABEL) as BondPhase[];
  const TEXT: Record<BondPhase, string> = {
    encaixe: 'O elenco ainda está se achando. O time joga um pouco abaixo do que pode.',
    crescendo: 'As jogadas começam a sair sem precisar falar.',
    auge: 'Todo mundo sabe o que o outro vai fazer. É a hora de ganhar tudo.',
    desgaste: 'Muito tempo com o mesmo grupo. O time vai perdendo força até alguma coisa mudar.'
  };
  $: bond = squadBond(career);
  $: tags = teamTags(career, career.orgId).filter((entry) => entry.nick !== career.nick);
  $: core = yourCore(career);
  $: era = eraNow(career);
  $: road = eraProgress(career);
  $: longest = Math.max(BOND.wearAt, ...bond.mates.map((mate) => mate.months));
  $: pace = bond.care >= 0.35 ? 'Elenco unido: o entrosamento cresce mais rápido e o auge dura mais.' : bond.care <= -0.35 ? 'Elenco afastado: o entrosamento cresce devagar e o desgaste chega antes.' : 'Relação média: o entrosamento cresce no ritmo normal.';
  const signed = (value: number) => (value ? `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString('pt-BR')}` : '0');
</script>

<div class="bond-room">
  <ol class="phases" aria-label={`Fase do elenco: ${BOND_LABEL[bond.phase]}`}>
    {#each PHASES as phase (phase)}<li class:now={phase === bond.phase} class:worn={phase === 'desgaste'} aria-current={phase === bond.phase ? 'step' : undefined}>{BOND_LABEL[phase]}</li>{/each}
  </ol>
  <div class="now-line"><strong class:bad={bond.power < 0}>{signed(bond.power)}</strong><p><b>{TEXT[bond.phase]}</b> Força do time nos jogos. {pace}</p></div>

  <section>
    <h3>Tempo com você</h3>
    <ul class="mates">
      {#each bond.mates as mate (mate.id)}
        <li><b>{mate.nick}</b><span class="track" aria-hidden="true"><i style={`width: ${Math.max(2, (mate.months / longest) * 100)}%`}></i></span><span class="time">{monthsText(mate.months)}</span></li>
      {/each}
    </ul>
    <p>Trocar um parceiro refaz parte do caminho. Trocar três é quase começar de novo.</p>
    <p>Conversa, folga e viagem com o time aproximam o elenco.</p>
  </section>

  {#if core || tags.length}
    <section>
      <h3 class="core"><MarkIcon mark="core" />Core do time</h3>
      {#if tags.length}<ul class="tags">{#each tags as entry (entry.nick)}<li class:loan={entry.tag === 'Emprestado'}><b>{entry.nick}</b>{#if entry.tag === 'Emprestado'}<span>{entry.tag}</span><small>{entry.text}</small>{/if}</li>{/each}</ul>{/if}
      {#if core?.on}
        <p><b>Você é do core.</b> {core.held ? 'O clube não te vende, aguenta' : 'O clube ainda pode te vender por uma boa grana, mas aguenta'} uma fase pior antes de rescindir e ouve mais você sobre o elenco.</p>
      {:else if core}
        <p>{tags.length ? 'O clube monta o time em volta deles. Para você entrar nessa lista:' : 'O clube monta o time em volta de poucos nomes. Para ser um deles:'}</p>
        <ul class="steps">{#each core.steps as step (step.label)}<li class:done={step.done}><i aria-hidden="true"></i>{step.label}<span class="sr">{step.done ? ' (feito)' : ' (falta)'}</span></li>{/each}</ul>
      {/if}
    </section>
  {/if}

  <section class="era" class:on={Boolean(era)}>
    <h3>{era ? `A era ${teamName}` : 'Dinastia'}</h3>
    {#if era}
      <p><b>{era.titles} títulos grandes de {eraYears(era)}{era.majors ? `, ${era.majors} ${era.majors > 1 ? 'Majors' : 'Major'}` : ''}.</b> Todo mundo quer derrubar vocês, e os rivais estudam mais.</p>
    {:else}
      <div class="road" style={`--need: ${road.needed}`} role="img" aria-label={`${road.titles} de ${road.needed} títulos`}>{#each Array.from({ length: road.needed }) as _, index}<i class:won={index < road.titles}></i>{/each}</div>
      <p><b>{Math.min(road.titles, road.needed)} de {road.needed} títulos de Major ou Tier S.</b> Precisa ser em dois anos seguidos, com pelo menos quatro dos cinco no time e três títulos no primeiro ano.</p>
    {/if}
  </section>
</div>

<style>
  .bond-room { display: grid; gap: 16px; min-width: 0; }
  h3 { margin: 0; font: 800 20px/1.1 var(--display); text-transform: uppercase; }
  .core { display: flex; align-items: center; gap: 8px; }
  p { margin: 0; color: var(--muted); font: 500 14px/1.4 var(--body); } p b { color: var(--text); }
  section { display: grid; gap: 8px; min-width: 0; }
  .phases { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0; padding: 0; border: 1px solid var(--line); list-style: none; }
  .phases li { padding: 9px 4px; color: var(--muted); font: 700 14px/1.1 var(--body); text-align: center; }
  .phases li + li { border-left: 1px solid var(--line); }
  .phases .now { background: var(--accent); color: var(--bg); } .phases .now.worn { background: var(--accent-2); }
  .now-line { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 14px; }
  .now-line strong { min-width: 70px; color: var(--accent); font: 900 44px/1 var(--display); font-variant-numeric: tabular-nums; } .now-line .bad { color: var(--accent-2); }
  .mates { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .mates li { display: grid; grid-template-columns: minmax(76px, 110px) minmax(0, 1fr) 124px; align-items: center; gap: 10px; }
  .mates b { overflow: hidden; font: 700 15px/1.2 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .track { height: 8px; background: var(--surface-2); } .track i { display: block; height: 100%; background: var(--accent); }
  .time { color: var(--muted); font: 600 13px/1.2 var(--body); text-align: right; }
  .tags, .steps { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .tags { grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); }
  .tags li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; padding: 9px 10px; border: 1px solid var(--line); }
  .tags b { font: 800 15px/1.2 var(--body); } .tags span { padding: 3px 7px; background: var(--accent); color: var(--bg); font: 800 12px/1.1 var(--body); } .tags .loan span { background: var(--surface-2); color: var(--text); }
  .tags small { flex-basis: 100%; color: var(--muted); font: 500 13px/1.35 var(--body); }
  .steps li { display: flex; align-items: center; gap: 9px; color: var(--muted); font: 600 14px/1.3 var(--body); } .steps .done { color: var(--text); }
  .steps i { flex: none; width: 14px; height: 14px; border: 1px solid var(--muted); } .steps .done i { border-color: var(--accent); background: var(--accent); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .era { padding: 12px; border: 1px solid var(--line); } .era.on { border-color: var(--accent); } .era.on h3 { color: var(--accent); }
  .road { display: grid; grid-template-columns: repeat(var(--need), minmax(0, 1fr)); gap: 4px; } .road i { height: 12px; border: 1px solid var(--line); background: var(--surface-2); } .road .won { border-color: var(--accent); background: var(--accent); }
  @media (max-width: 760px) { .bond-room { gap: 13px; } .mates li { grid-template-columns: 96px minmax(0, 1fr) 112px; } .now-line strong { min-width: 58px; font-size: 36px; } }
</style>
