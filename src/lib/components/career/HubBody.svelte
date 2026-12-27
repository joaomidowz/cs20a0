<script lang="ts">
  // Corpo e staff: como o corpo está, o que pede resposta agora, o tratamento de quatro semanas e quem trabalha no time.
  // O que tem prazo vem primeiro; o resto é consulta.
  import './hub.css';
  import { blocksLeft } from '$lib/game/playerCareer/agenda';
  import type { PlanKind } from '$lib/game/playerCareer/bodyState';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { answerPain, answerRest, bodyOf, CARE, careMate, PAIN_LABEL, painAsk, painOptions, PLAN_WEEKS, planReady, PLANS, restNow, tiredMate, treatWeek, type CareKind } from '$lib/game/playerCareer/health';
  import { STAFF_META, STAFF_ROLES, staffOf } from '$lib/game/playerCareer/staff';

  export let career: PlayerCareerState;
  export let teamName: string;
  export let onChange: (next: PlayerCareerState) => void;

  let said: string | null = null;
  function apply(result: { state: PlayerCareerState; line: string }) { said = result.line; onChange(result.state); }

  $: body = bodyOf(career);
  $: pain = body.pain ?? 0;
  $: rest = restNow(career);
  $: mate = tiredMate(career);
  $: left = blocksLeft(career);
  $: staff = new Map(staffOf(career).map((member) => [member.role, member.name]));
  $: plus = body.plus?.season === career.seasonNumber ? body.plus : null;
  $: ready = planReady(career);
  const KINDS: PlanKind[] = ['psicologo', 'fisio', 'sono'];
  const CARES: CareKind[] = ['jantar', 'folga', 'espaco'];
  const blocks = (cost: number) => (cost === 0 ? 'Não gasta bloco' : cost === 1 ? '1 bloco' : `${cost} blocos`);
  $: about = pain === 2 ? 'Forma −2 no próximo campeonato e mais chance de lesão no fim do ano.' : pain === 1 && body.light ? 'Menos treino nesta semana: neste campeonato o incômodo não vira dor.' : pain === 1 ? 'Ainda não pesa. Jogar cansado de novo vira dor.' : body.strain ? 'Você começou o último campeonato cansado. Mais um assim e o punho reclama.' : 'Nada incomoda. Com 60 de cansaço em dois campeonatos seguidos, o corpo avisa.';
</script>

<div class="body">
  {#if said}<p class="said" role="status">{said}</p>{/if}

  {#if rest}
    <section class="now">
      <h3>{rest.who} tirou você do {rest.name}</h3>
      <p>Cansaço −30, um reserva joga e a vaga continua sua.</p>
      {#if rest.ask}
        <div class="picks two">
          <button type="button" class="pick main" on:click={() => apply(answerRest(career, false))}><b>Descansar</b><small>Você volta inteiro</small></button>
          <button type="button" class="pick" on:click={() => apply(answerRest(career, true))}><b>Pedir para jogar</b><small>35% de deixarem. A palavra final é deles</small></button>
        </div>
      {/if}
    </section>
  {/if}

  <section>
    <header><h3>Punho</h3><ol class="scale" aria-label={`Punho: ${PAIN_LABEL[pain]}`}>{#each PAIN_LABEL as label, index (label)}<li class:on={index === pain} class={`p${index}`} aria-current={index === pain ? 'true' : undefined}>{label}</li>{/each}</ol></header>
    <p>{about}</p>
    {#if body.warned}<p class="warn">O staff avisou: feche o próximo com menos de 85 de cansaço e sem dor, ou você descansa um.</p>{/if}
    {#if painAsk(career)}
      <div class="picks">
        {#each painOptions(career) as option (option.key)}<button type="button" class="pick" class:main={option.key === 'tratar'} disabled={option.off} on:click={() => apply(answerPain(career, option.key))}><b>{option.text}</b><small>{option.hint}</small><i>{blocks(option.cost)}</i></button>{/each}
      </div>
    {/if}
  </section>

  {#if mate && !mate.done}
    <section>
      <h3>{mate.nick} está cansado</h3>
      <p>Sem ajuda, o clima pode pesar no próximo campeonato.</p>
      <div class="picks">{#each CARES as kind (kind)}<button type="button" class="pick" disabled={CARE[kind].cost > left} on:click={() => apply(careMate(career, kind))}><b>{CARE[kind].text}</b><small>{CARE[kind].hint}</small><i>{blocks(CARE[kind].cost)}</i></button>{/each}</div>
    </section>
  {/if}

  <section>
    <header><h3>Tratamento</h3><span class="left">{plus ? 'Fechado neste ano' : left === 0 ? 'Sem bloco livre nesta semana' : left === 1 ? 'Sobra 1 bloco na semana' : `Sobram ${left} blocos na semana`}</span></header>
    {#if plus}
      <p class="good">{PLANS[plus.kind].label}: {PLANS[plus.kind].plus.replace(/^./, (first) => first.toLowerCase())}.</p>
    {:else}
      <p>Quatro semanas do mesmo, uma por campeonato. Faltou uma, ele espera. Trocar começa de novo.</p>
      <div class="picks">
        {#each KINDS as kind (kind)}
          {@const done = body.plan?.kind === kind ? body.plan.done : 0}
          <button type="button" class="pick" class:main={done > 0} disabled={!ready} on:click={() => apply(treatWeek(career, kind))}>
            <b>{PLANS[kind].label}</b>
            <span class="weeks" aria-label={`${done} de ${PLAN_WEEKS} semanas`}>{#each Array.from({ length: PLAN_WEEKS }, (_, index) => index) as index (index)}<em class:on={index < done}></em>{/each}<u>{done} de {PLAN_WEEKS}</u></span>
            <small>{PLANS[kind].week} por semana. No fim: {PLANS[kind].plus.replace(/ até o fim do ano$/, '').replace(/^./, (first) => first.toLowerCase())}</small>
            <i>{ready ? `${done ? `Fazer a semana ${done + 1}` : 'Começar'}, 1 bloco` : done ? `Semana ${done + 1} depois do campeonato` : 'Depois do campeonato'}</i>
          </button>
        {/each}
      </div>
    {/if}
  </section>

  <section>
    <header><h3>Staff</h3><span class="left">{teamName}</span></header>
    {#if staff.size}
      <ul class="staff">{#each STAFF_ROLES as role (role)}<li class:none={!staff.has(role)}><b>{STAFF_META[role].label}</b><span>{staff.get(role) ?? 'Não tem'}</span>{#if staff.has(role)}<small>{STAFF_META[role].does}</small>{/if}</li>{/each}</ul>
    {:else}<p>Este time não tem staff. Times grandes quase sempre têm.</p>{/if}
  </section>
</div>

<style>
  .body { display: grid; gap: 12px; min-width: 0; }
  section { display: grid; gap: 8px; min-width: 0; padding-top: 12px; border-top: 1px solid var(--line); }
  section:first-child { padding-top: 0; border-top: 0; }
  header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; }
  h3 { margin: 0; font: 800 20px/1.1 var(--display); text-transform: uppercase; }
  p { margin: 0; color: var(--muted); font: 500 14px/1.4 var(--body); }
  .said { padding: 10px 12px; border: 1px solid var(--accent); color: var(--text); font-weight: 700; }
  .warn { color: var(--accent-2); font-weight: 700; } .good { color: var(--accent); font-weight: 700; }
  .now h3 { color: var(--accent-2); }
  .left { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .scale { display: grid; grid-template-columns: repeat(3, minmax(84px, 1fr)); margin: 0; padding: 0; list-style: none; }
  .scale li { padding: 7px 8px; border: 1px solid var(--line); color: var(--muted); font: 700 13px/1 var(--body); text-align: center; } .scale li + li { border-left: 0; }
  .scale .on { background: var(--accent); color: #0c0f04; } .scale .on.p1 { background: var(--gold, #d9a441); } .scale .on.p2 { background: var(--accent-2); }
  :global(:root[data-theme='light']) .scale .on { color: #fff; }
  .picks { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .picks.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pick { display: grid; grid-template-rows: auto; align-content: start; gap: 6px; min-width: 0; min-height: 64px; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms ease-out; }
  .pick.main { border-color: var(--accent); }
  .pick:active:not(:disabled) { transform: scale(.98); }
  .pick:disabled { border-style: dashed; background: transparent; color: var(--muted); cursor: default; }
  .pick b { font: 700 15px/1.2 var(--body); }
  .pick small { color: var(--muted); font: 500 13px/1.35 var(--body); }
  .pick i { align-self: end; color: var(--accent); font: 700 13px/1.2 var(--body); font-style: normal; } .pick:disabled i { color: var(--muted); }
  .weeks { display: flex; align-items: center; gap: 4px; } .weeks em { flex: 1 1 0; height: 6px; background: color-mix(in srgb, var(--muted) 28%, var(--surface)); } .weeks em.on { background: var(--accent); } .weeks u { margin-left: 4px; font: 700 13px/1 var(--body); text-decoration: none; }
  .staff { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
  .staff li { display: grid; align-content: start; gap: 4px; min-width: 0; padding: 9px 10px; border: 1px solid var(--line); }
  .staff b { color: var(--muted); font: 600 13px/1.2 var(--body); } .staff span { font: 800 18px/1.05 var(--display); text-transform: uppercase; } .staff small { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .staff .none { border-style: dashed; } .staff .none span { color: var(--muted); }
  @media (hover: hover) and (pointer: fine) { .pick:hover:not(:disabled) { border-color: var(--accent); } }
  @media (max-width: 760px) {
    .picks, .picks.two { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .staff { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .scale { width: 100%; }
  }
  @media (prefers-reduced-motion: reduce) { .pick { transition: none; } .pick:active:not(:disabled) { transform: none; } }
</style>
