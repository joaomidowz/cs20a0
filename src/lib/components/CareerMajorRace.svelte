<script lang="ts">
  // A corrida para o próximo Major (races.ts): as vagas da sua região com quem sentaria em cada uma hoje, o corte e quanto falta para você.
  import TeamBadge from './TeamBadge.svelte';
  import { MAJOR_REGION_LABEL, type MajorRegion } from '$lib/game/playerCareer/majorSlots';
  import type { PlayerCareerState } from '$lib/game/playerCareer/engine';
  import { titleThatCovers, type MajorRace } from '$lib/game/playerCareer/races';

  export let race: MajorRace;
  /** A carreira: com ela a frase usa o que os últimos campeões ganharam de verdade. */
  export let state: PlayerCareerState | null = null;
  export let onTeam: (orgId: string) => void = () => {};

  const OF_REGION: Record<MajorRegion, string> = { eu: 'da Europa', am: 'das Américas', asia: 'da Ásia' };
  const points = (value: number) => value.toLocaleString('pt-BR');
  const many = (value: number) => (value === 1 ? '1 ponto' : `${points(value)} pontos`);
  const STAGES = [3, 2, 1] as const;
  /** O líder disparado da região já aparece nas vagas: aqui fica só quem briga. */
  $: rows = race.rows.filter((_, index) => !(index === 0 && race.rows[1]?.gap));
  $: cut = rows.findIndex((row) => !row.in);
  $: stages = STAGES.map((stage) => ({ stage, seats: race.seats.filter((seat) => seat.stage === stage) })).filter(({ seats }) => seats.length);
</script>

<div class="race">
  <header>
    <h3>{race.event} {race.year}</h3>
    <p>{race.invites} vagas, todas pelo ranking. {race.slots} são {OF_REGION[race.region]}.</p>
  </header>

  {#if race.mine}
    <section class="status" class:out={!race.mine.in} aria-label="A sua situação hoje">
      <strong class="place">{race.mine.rank}º</strong>
      <div>
        <b>{race.mine.in ? `Dentro, no Stage ${race.mine.stage}` : 'Fora do Major'}</b>
        <span>Sua posição no ranking {OF_REGION[race.region]}. No geral, {race.mine.world}º.</span>
      </div>
      <p>
        {#if race.mine.in}Folga de <b>{many(race.mine.points)}</b> sobre o primeiro de fora.
        {:else}{race.mine.points === 1 ? 'Falta' : 'Faltam'} <b>{many(race.mine.points)}</b> para a vaga. {titleThatCovers(race.mine.points, state) ?? ''}{/if}
      </p>
    </section>
  {:else}
    <section class="status out"><p><b>Você ainda não tem time no ranking.</b> O caminho para o Major começa com um contrato.</p></section>
  {/if}

  <section aria-label={`Vagas ${OF_REGION[race.region]}`}>
    <h4>Quem iria hoje</h4>
    {#each stages as { stage, seats } (stage)}
      <div class="stage">
        <span class="label">Stage {stage}<small>{seats.length === 1 ? '1 vaga' : `${seats.length} vagas`}</small></span>
        <ul>
          {#each seats as seat (seat.orgId)}
            <li><button type="button" class="seat" class:you={seat.mine} title={seat.name} on:click={() => onTeam(seat.orgId)} aria-label={`${seat.rank}º, ${seat.name}${seat.mine ? ', seu time' : ''}. Abrir o time`}><TeamBadge id={seat.orgId} name={seat.name} size="md" /><i>{seat.rank}</i></button></li>
          {/each}
        </ul>
      </div>
    {/each}
  </section>

  <section aria-label="Perto do corte">
    <h4>Briga pela vaga</h4>
    <ol>
      {#each rows as row, index (row.orgId)}
        {#if index === cut}<li class="cut"><span>Corte da região</span></li>{/if}
        <li class:you={row.mine} class:off={!row.in} class:gap={row.gap && index > 0 && index !== cut}>
          <button type="button" class="row" on:click={() => onTeam(row.orgId)} aria-label={`${row.rank}º da região e ${row.world}º no geral, ${row.name}, ${many(row.points)}. Abrir o time`}>
            <span class="rk">{row.rank}</span><TeamBadge id={row.orgId} name={row.name} size="sm" /><b>{row.name}{row.mine ? ' · você' : ''}<small>{row.world}º no geral</small></b><span class="pts">{points(row.points)}</span>
          </button>
        </li>
      {/each}
    </ol>
  </section>

  <section aria-label="Vagas por região">
    <h4>Vagas por região</h4>
    <ul class="regions">
      {#each race.regions as line (line.region)}
        <li class:on={line.region === race.region}><b>{MAJOR_REGION_LABEL[line.region]}</b><strong>{line.total}</strong><span>Stage 3: {line.stage3}</span><span>Stage 2: {line.stage2}</span><span>Stage 1: {line.stage1}</span></li>
      {/each}
    </ul>
    <p class="note">As vagas dos Stages 2 e 3 mudam com o resultado do Major anterior.</p>
  </section>
</div>

<style>
  .race { display: grid; gap: 22px; min-width: 0; font-variant-numeric: tabular-nums; }
  h3, h4, p, ul, ol { margin: 0; padding: 0; }
  ul, ol { list-style: none; }
  h3 { color: var(--text); font: 900 26px/1.05 var(--display); text-transform: uppercase; text-wrap: balance; }
  header p, .note { margin-top: 6px; color: var(--muted); font: 500 14px/1.45 var(--body); }
  h4 { margin-bottom: 10px; color: var(--text); font: 800 16px/1.2 var(--display); text-transform: uppercase; }
  small { display: block; color: var(--muted); font: 500 12px/1.3 var(--body); text-transform: none; }

  .status { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 4px 16px; padding: 16px; background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--text); }
  .status.out { background: color-mix(in srgb, var(--accent-2) 10%, transparent); }
  .place { color: var(--accent); font: 900 56px/.9 var(--display); }
  .status div b { display: block; font: 900 21px/1.1 var(--display); text-transform: uppercase; }
  .status div span { color: var(--muted); font: 500 13px/1.4 var(--body); }
  .status p { grid-column: 1 / -1; margin-top: 8px; font: 500 14px/1.45 var(--body); }
  .status p b { color: var(--accent); font-weight: 800; }

  .status.out .place, .status.out p b { color: var(--accent-2); }

  .stage { display: grid; grid-template-columns: 72px minmax(0, 1fr); align-items: start; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
  .label { padding-top: 5px; color: var(--text); font: 700 14px/1.3 var(--body); }
  .stage ul { display: grid; grid-template-columns: repeat(auto-fill, 48px); gap: 6px; }
  .seat { position: relative; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 1px solid var(--line); background: none; cursor: pointer; }
  .seat i { position: absolute; right: 0; bottom: 0; min-width: 16px; padding: 2px 3px; background: #0b0e10; color: var(--text); font: 700 11px/1 var(--body); text-align: center; }
  .seat:hover { border-color: var(--text); }
  .seat.you { border: 2px solid var(--accent); }
  .seat.you i { background: var(--accent); color: #0b0e10; }

  .row { display: grid; grid-template-columns: 28px 26px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 6px 8px 6px 4px; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); text-align: left; cursor: pointer; }
  .row:hover { background: color-mix(in srgb, var(--text) 5%, transparent); }
  .row b { overflow: hidden; font: 800 15px/1.2 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .rk { color: var(--muted); font: 900 17px/1 var(--display); text-align: right; }
  .pts { font: 800 16px/1 var(--display); }
  .off .pts { color: var(--muted); }
  .you .row { background: color-mix(in srgb, var(--accent) 10%, transparent); }
  .you .row b, .you .rk, .you .pts { color: var(--accent); }
  .you .row small { color: var(--muted); }
  .gap { margin-top: 8px; border-top: 1px dashed var(--line); }
  .cut { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; padding: 10px 0; color: var(--accent-2); font: 700 13px/1.3 var(--body); }
  .cut::after { height: 2px; background: var(--accent-2); content: ''; }

  .regions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: var(--line); border: 1px solid var(--line); }
  .regions li { display: grid; gap: 2px; padding: 12px 10px; background: var(--surface); color: var(--muted); font: 500 13px/1.4 var(--body); }
  .regions b { color: var(--text); font: 700 14px/1.2 var(--body); }
  .regions strong { margin-bottom: 4px; color: var(--text); font: 900 30px/1 var(--display); }
  .regions .on b, .regions .on strong { color: var(--accent); }

  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
