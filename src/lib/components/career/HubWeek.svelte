<script lang="ts">
  // A semana até o próximo campeonato: treino livre, as 5 cartas da mesa e o treino de mapa. A regra mora em agenda.ts;
  // aqui ficam só as escolhas em andamento (habilidades marcadas, mapa marcado, blocos em prévia).
  import './hub.css';
  import type { Snippet } from 'svelte';
  import { ATTR_LABEL, BIG_RESTED, BIG_UNITED, CATEGORY_LABEL, FREE_TRAINING_COST, TIRED_AT, TRAINABLE, actionChips, bigPoints, blocksLeft, coachTipsOf, contactOf, costOf, countsForOverall, customTrainingSplit, diminishOf, drawAgenda, isBig, overallPromise, pickedThisWeek, shortWeek, weekBlocks, type AgendaChip } from '$lib/game/playerCareer/agenda';
  import type { MapRating } from '$lib/game/playerCareer/careerMaps';
  import type { MapNotice } from '$lib/game/playerCareer/mapRotation';
  import { STREAK_EVENTS, seasonTrainOf, trainingCapOf, trainProgressOf, type TrainingOutlook } from '$lib/game/playerCareer/growth';
  import type { PlayerCareerState, TrainedAttribute } from '$lib/game/playerCareer/engine';
  import { trainingWindowOf } from '$lib/game/playerCareer/squad';
  import { assignedTactic, levelOfPoints, playbookOf, tacticsOf } from '$lib/game/playerCareer/playbook';
  import { STANCE_PICKS, TRAIT_LABEL, TRAIT_STEP, drawStance, profileOf, stanceChips, stancesPicked, traitsOf } from '$lib/game/playerCareer/stance';
  import type { RoutineView } from '$lib/game/playerCareer/routine';
  import HubShape from './HubShape.svelte';
  import type { MapId } from '$lib/game/types';

  export let career: PlayerCareerState;
  /** O que o treino faz pelo overall agora (growth.ts): quantos já contaram e quantos faltam para o próximo +1. */
  export let outlook: TrainingOutlook | null = null;
  export let maps: MapRating[];
  /** Troca de mapa que vem aí ou que acabou de valer (mapRotation.ts). */
  export let notice: MapNotice | null = null;
  /** O que a última escolha deu, e o último recado do coach. */
  export let line: string | null = null;
  export let chips: AgendaChip[] = [];
  export let coachLine: string | null = null;
  export let onTrain: (skills: TrainedAttribute[]) => void;
  export let onCard: (id: string) => void;
  /** A escolha fora do treino (stance.ts): até duas por semana, sem gastar bloco. */
  export let onStance: (id: string) => void;
  export let onMap: (map: MapId, tactic?: string) => void;
  /** Estudar um time da próxima chave com o coach: abre a lista. null: não há chave ou não cabe mais estudo. */
  export let onStudy: (() => void) | null = null;
  /** Dia de treino, ritmo e férias (routine.ts): cada um só aparece quando dá. */
  export let doors: Array<{ view: RoutineView; label: string; open: boolean }> = [];
  export let onDoor: (view: RoutineView) => void = () => {};
  /** Os times já estudados para a próxima chave. */
  export let studied: string[] = [];
  /** Central em uma tela: nome de cada parte à esquerda, a escolha no meio e o botão à direita; as atividades enchem a sobra. */
  export let desk = false;
  /** Celular: uma parte por vez (habilidades, atividades, escolhas ou mapa), sem rolar três telas. */
  export let phone = false;
  /** Janela baixa: atividades e escolhas dividem a mesma linha, uma de cada vez. */
  export let low = false;
  /** A dica do pé; null quando as dicas estão desligadas. */
  export let tip: string | null = null;
  /** O que a Central põe no pé do painel (a linha do coach no notebook). */
  export let foot: Snippet | undefined = undefined;
  /** Celular: o seu número em cada habilidade, no próprio botão. */
  export let levels: Partial<Record<TrainedAttribute, number | null>> | null = null;
  let part: 'habilidades' | 'atividades' | 'escolhas' | 'mapa' = 'habilidades';

  let outside = false;
  $: shared = desk && low && choices.length > 0;

  let picked: TrainedAttribute[] = [];
  let mapPick: MapId | '' = '';
  /** A jogada do caderno que o treino de mapa também passa. */
  let tacticPick = '';
  /** Blocos que a ação sob o mouse (ou com foco) vai usar: o medidor mostra antes do clique. */
  let preview = 0;

  $: trainingWindow = trainingWindowOf(career);
  $: total = weekBlocks(career);
  /** Dois campeonatos no mesmo mês: 1 bloco e o treino não conta para o +1 (agenda.ts). */
  $: short = shortWeek(career);
  $: left = trainingWindow ? blocksLeft(career) : 0;
  $: open = Boolean(trainingWindow && left > 0);
  $: cards = drawAgenda(career);
  $: tips = coachTipsOf(career);
  $: choices = drawStance(career);
  $: chosen = stancesPicked(career);
  $: profile = profileOf(career);
  $: freeDone = pickedThisWeek(career, 'treino-livre');
  $: split = customTrainingSplit(picked);
  /** Uma sessão por semana conta para o overall, e só sem estar cansado (agenda.ts). */
  $: steppedNow = Boolean(career.week && career.week.window === trainingWindow && career.week.trainStepped);
  $: maxedYear = seasonTrainOf(career).gained >= trainingCapOf(career);
  /** Quadradinhos do próximo +1: aparecem sempre que o treino ainda soma, mesmo quando o +1 só sai no ano que vem
   *  (o treino feito agora fica guardado). Somem só no máximo da carreira e na idade em que o treino só segura. */
  /** O treino já deu todo o teto que podia na carreira. */
  $: topped = Boolean(outlook && (outlook.stage === 'maximo' || (outlook.stage === 'espera' && !outlook.more && !outlook.media)));
  $: steps = !outlook || outlook.stage === 'maximo' || outlook.stage === 'segura' || (outlook.stage === 'espera' && !outlook.more) ? null
    : { need: outlook.need, saved: outlook.usual - outlook.need, done: maxedYear || outlook.stage === 'espera' || outlook.stage === 'time' ? Math.min(outlook.need, trainProgressOf(career)) : outlook.need - outlook.left };
  $: climbing = Boolean(!maxedYear && outlook && (outlook.stage === 'sobe' || outlook.stage === 'fura') && !steppedNow && !short && fatigue < TIRED_AT);
  $: fatigue = career.fatigue ?? 0;
  $: mapOpen = Boolean(trainingWindow && career.mapTrainedWindow !== trainingWindow);
  // Sem escolha, ou o mapa escolhido saiu: sugere o seu mais fraco, menos o que está de saída.
  $: if (maps.length && !maps.some((map) => map.mapId === mapPick)) mapPick = (maps.filter((map) => map.mapId !== notice?.leaving).at(-1) ?? maps[0]).mapId;
  $: tactics = mapPick ? tacticsOf(mapPick) : [];
  $: book = playbookOf(career);
  /** Só o IGL escolhe a jogada; nas outras funções vem a que ele passou. */
  $: assigned = career.role !== 'igl' && mapPick ? assignedTactic(career, mapPick, book) : null;
  const pointsOf = (tactics: typeof book.tactics, id: string) => tactics[id]?.p ?? 0;
  // Sem escolha, ou o mapa mudou: sugere a que está mais perto de decorar.
  $: if (!tactics.some((tactic) => tactic.id === tacticPick)) tacticPick = [...tactics].filter((tactic) => levelOfPoints(pointsOf(book.tactics, tactic.id)) !== 'decorada').sort((a, b) => pointsOf(book.tactics, b.id) - pointsOf(book.tactics, a.id))[0]?.id ?? tactics[0]?.id ?? '';
  // Virou a semana: o que estava marcado não vale mais.
  let seenWindow: string | null = null;
  $: if (trainingWindow !== seenWindow) { seenWindow = trainingWindow; picked = []; preview = 0; }

  $: message = line ?? career.knock ?? (fatigue >= TIRED_AT ? `Cansaço ${fatigue}: treino rende metade. Descansar ajuda.`
    : !open ? 'Semana decidida. A próxima abre depois do campeonato.'
    : short ? 'Semana curta: o próximo campeonato é neste mês. Cabe 1 atividade de 1 bloco, e treinar só mantém a mão, sem contar para o +1.'
    : left < total ? `Ainda cabe${left > 1 ? 'm' : ''} ${left} bloco${left > 1 ? 's' : ''} nesta semana.`
    : 'Monte um treino ou escolha até 3 atividades.');
  $: alarm = !line && Boolean(career.knock || fatigue >= TIRED_AT);

  const chipText = (chip: AgendaChip) => `${chip.value > 0 ? '+' : '−'}${Math.abs(chip.value).toLocaleString('pt-BR')} ${chip.label}`;
  const chipBad = (chip: AgendaChip) => (chip.kind === 'fatigue' ? chip.value > 0 : chip.value < 0);
  const sentence = (text: string) => text.replace(/\.?$/, '.');

  function toggle(attribute: TrainedAttribute) {
    picked = picked.includes(attribute) ? picked.filter((item) => item !== attribute) : picked.length >= 4 ? picked : [...picked, attribute];
  }
  function train() {
    onTrain(picked);
    picked = [];
    preview = 0;
  }
</script>

<section class="week cx-panel" class:desk class:phone data-tour="treino" aria-label="Semana até o próximo campeonato">
  <header class="cx-head">
    <h2 class="cx-title">Treino do mês</h2>
    {#if desk && doors.length}{@render routine()}{/if}
    {#if desk}<div class="lead" aria-live="polite">{#if line || alarm || !open || !outlook || short}{#if steps}{@render squares()}<b class="count">{steps.done} de {steps.need} para +1</b>{/if}{@render said()}{:else}{@render growth()}{/if}</div>{/if}
    <div class="meter" title="Cada ação ocupa blocos da semana. Repetir o mesmo tipo nas últimas 4 semanas rende menos: treino 100%, 85%, 70%; o resto 100%, 65%, 35%. Semana cheia cansa mais." aria-live="polite">
      <span class="pips" aria-hidden="true">{#each Array(total) as _, index}{@const used = index >= left}<i class:used class:preview={!used && preview > 0 && index >= left - preview && preview <= left} class:over={preview > left && !used}></i>{/each}</span>
      <span>{#if preview > 0}{preview > left ? `Não cabe: precisa de ${preview}` : `Usa ${preview}, sobra ${left - preview}`}{:else}<b>{left}</b> de {total} {total > 1 ? 'blocos livres' : 'bloco livre'}{/if}</span>
    </div>
  </header>

  {#if !desk && doors.length}{@render routine()}{/if}
  {#if !desk && !(phone && !line && !alarm && open && !short)}{@render said()}{/if}


  {#if phone}
    <div class="parts" role="group" aria-label="O que treinar">
      <button type="button" aria-pressed={part === 'habilidades'} on:click={() => (part = 'habilidades')}>Habilidades</button>
      <button type="button" aria-pressed={part === 'atividades'} on:click={() => (part = 'atividades')}>Atividades</button>
      {#if choices.length}<button type="button" aria-pressed={part === 'escolhas'} on:click={() => (part = 'escolhas')}>Escolhas</button>{/if}
      <button type="button" aria-pressed={part === 'mapa'} on:click={() => (part = 'mapa')}>Mapa</button>
    </div>
  {/if}

  {#if outlook && !desk && (!phone || part === 'habilidades')}<div class="climb">{@render growth()}</div>{/if}
  {#if !phone || part === 'habilidades'}
  <div class="free">
    <div class="free-head"><b>Treino livre</b><span>{desk && tips.length ? `Coach indica ${tips.map((tip) => ATTR_LABEL[tip]).join(' e ')}` : `${FREE_TRAINING_COST} blocos, até 4`}</span></div>
    <div class="skills" role="group" aria-label="Habilidades para treinar">
      {#each TRAINABLE as attribute}
        <button type="button" aria-pressed={picked.includes(attribute)} class:on={picked.includes(attribute)} class:tip={tips.includes(attribute)} disabled={!open} on:click={() => toggle(attribute)} title={tips.includes(attribute) ? 'O coach indicou treinar' : undefined}>
          <span>{attribute === 'consistency' && !phone ? 'Consist.' : ATTR_LABEL[attribute]}{#if phone && tips.includes(attribute)}<small>o coach pediu</small>{/if}</span>
          {#if phone && levels}{@const level = Math.round(Number(levels[attribute] ?? 0))}<em>{level}{#if split[attribute]}<b>+{split[attribute]}</b>{/if}</em><i class="cx-bar" class:good={picked.includes(attribute)} aria-hidden="true"><i style={`width: ${Math.min(100, level)}%`}></i></i>
          {:else if split[attribute]}<b>+{split[attribute]}</b>{/if}
        </button>
      {/each}
    </div>
    <button type="button" class="cx-btn go" disabled={!open || freeDone || left < FREE_TRAINING_COST || !picked.length} on:click={train} on:mouseenter={() => (preview = freeDone ? 0 : FREE_TRAINING_COST)} on:mouseleave={() => (preview = 0)} on:focus={() => (preview = freeDone ? 0 : FREE_TRAINING_COST)} on:blur={() => (preview = 0)} title={`Ocupa ${FREE_TRAINING_COST} blocos${diminishOf(career, 'treino') < 1 ? `. Muito treino seguido: rende ${Math.round(diminishOf(career, 'treino') * 100)}%` : ''}`}>{phone && open && !freeDone && !picked.length ? 'Escolha até 4 para treinar' : freeDone ? 'Treino feito' : picked.length ? `Treinar (${picked.length})` : 'Treinar'}</button>
  </div>

  {/if}
  {#if (!phone || part === 'atividades') && !(shared && outside)}
  <div class="acts">
  {#if shared}<div class="left">{@render swap()}{@render studyBtn()}</div>{:else if desk}<div class="lab left"><b>Atividades</b><span>Cada quadrado é 1 bloco</span>{@render studyBtn()}</div>{/if}
  <div class="cards">
    {#each cards as card (card.id)}
      {@const cost = costOf(card)}
      {@const done = pickedThisWeek(career, card.id)}
      {@const contact = contactOf(career, card)}
      {@const factor = diminishOf(career, card.category)}
      {@const promise = climbing && !done ? overallPromise(career, card) : null}
      <button type="button" class="wcard" class:done class:nofit={!done && cost > left} disabled={!open || done || cost > left} on:click={() => { onCard(card.id); preview = 0; }} on:mouseenter={() => (preview = done ? 0 : cost)} on:mouseleave={() => (preview = 0)} on:focus={() => (preview = done ? 0 : cost)} on:blur={() => (preview = 0)} title={`${sentence(card.text)}${contact ? ` Com ${contact.nick} (${contact.org}).` : ''}${factor < 1 ? ` Você repetiu esse tipo: rende ${Math.round(factor * 100)}%.` : ''}`} aria-label={`${card.title}: ${sentence(card.text)} Ocupa ${cost} bloco${cost > 1 ? 's' : ''}.`}>
        <span class="wtop"><span>{CATEGORY_LABEL[card.category]}{#if card.risk}<em>risco</em>{/if}</span><span class="cost" title={`Ocupa ${cost} bloco${cost > 1 ? 's' : ''}`}>{#each Array(cost) as _}<i></i>{/each}</span></span>
        <b>{card.title}</b>
        {#if contact}<span class="contact">com {contact.nick} · {contact.org}</span>{/if}
        {#if promise && isBig(card)}{@const big = bigPoints(career, card)}<span class="contact">{big.rested ? 'Descansado' : `Cansaço até ${BIG_RESTED} vale +1`}{big.united ? ', elenco unido' : `, elenco em ${BIG_UNITED} vale +1`}</span>{/if}
        {#if done}<span class="wstate ok">Feito</span>{:else if cost > left && open}<span class="wstate">não cabe</span>{:else if factor < 1}<span class="wstate">rende {Math.round(factor * 100)}%</span>{/if}
        <span class="chips">{#each actionChips(card).slice(0, contact ? 2 : 3) as chip}<i class:neg={chipBad(chip)}>{chipText(chip)}</i>{/each}{#if promise}<i class="counts" title={isBig(card) ? `Leva a semana inteira e sobe o overall de uma vez. Vale 1 a mais com cansaço até ${BIG_RESTED} e 1 a mais com a relação do elenco em ${BIG_UNITED} ou mais.` : 'Pode não ajudar em nada, render o normal ou ajudar muito.'}>{promise[0] === promise[1] ? `+${promise[1]} overall` : `${promise[0]} a ${promise[1]} de overall`}</i>{:else if climbing && countsForOverall(card)}<i class="counts" title="Dá habilidade, então conta como a semana que sobe o overall (uma por semana)">Conta p/ overall</i>{/if}</span>
      </button>
    {/each}
  </div>
  {#if !desk && (onStudy || studied.length)}
    <div class="study">
      <p><b>Estudar um time</b><span>{studied.length ? `Estudado: ${studied.join(' e ')}` : 'Vale se vocês caírem contra ele'}</span></p>
      <button type="button" class="cx-btn" disabled={!onStudy} on:click={() => onStudy?.()} on:mouseenter={() => (preview = onStudy ? 1 : 0)} on:mouseleave={() => (preview = 0)}>{onStudy ? 'Escolher time, 1 bloco' : 'Estudo feito'}</button>
    </div>
  {/if}

  </div>
  {/if}
  {#if choices.length && (!phone || part === 'escolhas') && (!shared || outside)}
  <div class="acts extra" class:alone={shared}>
    {#if shared}{@render swap()}{:else}<div class="lab"><b>Fora do treino</b><span>{desk ? 'Até 2, de graça' : `Faça até ${STANCE_PICKS}: não gasta bloco nem cansa`}</span></div>{/if}
    <div class="cards three">
      {#each choices as card (card.id)}
        {@const done = chosen.includes(card.id)}
        <button type="button" class="wcard" class:done disabled={done || chosen.length >= STANCE_PICKS} title={card.title} on:click={() => onStance(card.id)}>
          <span class="wtop"><span>{TRAIT_LABEL[card.trait]} <b class="pull">+{TRAIT_STEP}</b></span>{#if done}<span class="wstate ok">Feito</span>{/if}</span>
          <b>{card.title}</b>
          <span class="chips">{#each stanceChips(card) as chip}<i class:neg={chipBad(chip)}>{chipText(chip)}</i>{/each}</span>
        </button>
      {/each}
    </div>
    <div class="self" title={profile.text}>
      <div class="shape"><HubShape values={traitsOf(career)} mine={profile.traits} /></div>
      <p class="profile"><span>Seu perfil</span><b>{profile.label}</b><em>{profile.text}</em></p>
    </div>
  </div>
  {/if}
  {#if !phone || part === 'mapa'}
  {#if notice && !desk}<p class="map-news" class:soon={notice.kind === 'vem'}><b>{notice.title}</b> {notice.detail}</p>{/if}
  <div class="maps">
    {#if desk}<div class="lab"><b>Mapa</b>{#if assigned}<span>O IGL passa a jogada</span>{:else}<span>1 por semana<i>, de graça</i></span>{/if}</div>{/if}
    <div class="map-grid" style={`--maps: ${maps.length}`} role="radiogroup" aria-label="Mapa para treinar (mapa bem treinado vira seu pick no veto e dá força quando é jogado)">
      {#each maps as map, index (map.mapId)}
        <button type="button" role="radio" aria-checked={mapPick === map.mapId} class="map" class:on={mapPick === map.mapId} class:top={index < 3} style={`--map: url(/maps/${map.mapId}.webp)`} disabled={!mapOpen} on:click={() => (mapPick = map.mapId)} title={`${map.name}: ${map.score}${map.affinity !== 'EVEN' ? ` (${map.affinity})` : ''}${index < 3 ? ', um dos seus 3 picks' : ''}`}>
          <b>{map.name}</b><span>{map.score}</span>
          <span class="cx-bar" class:good={index < 3} aria-hidden="true"><i style={`width: ${map.score}%`}></i></span>
        </button>
      {/each}
    </div>
    <div class="map-go">
    {#if assigned}<p class="passed" title={`O IGL passou esta jogada: ${assigned.name['pt-BR']}. O treino do mapa já ensina a sua parte.`}><span>O IGL passou</span><b>{#if desk}{assigned.name['pt-BR']}{:else}{assigned.side.toUpperCase()}: {assigned.name['pt-BR']} ({levelOfPoints(pointsOf(book.tactics, assigned.id))}){/if}</b></p>
    {:else if tactics.length}<label><span>Jogada</span><select bind:value={tacticPick} disabled={!mapOpen} title="A jogada do caderno que o treino também passa">
      {#each tactics as tactic (tactic.id)}<option value={tactic.id}>{tactic.side.toUpperCase()}: {tactic.name['pt-BR']} ({levelOfPoints(pointsOf(book.tactics, tactic.id))})</option>{/each}
    </select></label>{/if}
    <button type="button" class="cx-btn go" disabled={!mapOpen || !mapPick} on:click={() => mapPick && onMap(mapPick, tacticPick || undefined)}>{mapOpen ? `Treinar ${maps.find((map) => map.mapId === mapPick)?.name ?? 'mapa'} +8` : 'Mapa treinado'}</button>
    </div>
  </div>
  {/if}

  {#if desk && notice}<p title={`${notice.title} ${notice.detail}`} class="map-news" class:soon={notice.kind === 'vem'}><b>{notice.title}</b> {notice.detail}</p>{/if}
  {#if coachLine}<p class="coach"><b>Coach:</b> {coachLine}</p>{:else if tips.length && !desk && !phone}<p class="coach"><b>Coach indicou:</b> {tips.map((skill) => ATTR_LABEL[skill]).join(' e ')}</p>{/if}
  {#if tip}<p class="tip"><b>Dica</b> {tip}</p>{/if}
  {@render foot?.()}
</section>

{#snippet routine()}
  <div class="doors" class:rows={doors.length > 4} role="group" aria-label="Rotina">{#each doors as door (door.view)}<button type="button" class="cx-btn" class:todo={door.open} on:click={() => onDoor(door.view)}>{door.label}</button>{/each}</div>
{/snippet}
{#snippet said()}
  <p class="message" class:done={Boolean(line)} class:alarm aria-live="polite"><span>{message}</span>{#if chips.length}<span class="chips">{#each chips as chip}<i class:neg={chipBad(chip)}>{chipText(chip)}</i>{/each}</span>{/if}</p>
{/snippet}
{#snippet studyBtn()}
  {#if onStudy || studied.length}<button type="button" class="cx-btn study-side" disabled={!onStudy} title={studied.length ? `Estudado: ${studied.join(' e ')}` : 'Com o coach, usa 1 bloco. Vale se vocês caírem contra ele'} on:click={() => onStudy?.()} on:mouseenter={() => (preview = onStudy ? 1 : 0)} on:mouseleave={() => (preview = 0)}>{onStudy ? 'Estudar um time' : studied.length ? 'Time estudado' : 'Estudar um time'}</button>{/if}
{/snippet}
{#snippet swap()}
  <div class="swap" role="group" aria-label="Cartas da semana">
    <button type="button" aria-pressed={!outside} on:click={() => (outside = false)}>Atividades</button>
    <button type="button" aria-pressed={outside} on:click={() => (outside = true)}>Fora do treino</button>
  </div>
{/snippet}
{#snippet squares()}
  {#if steps}<span class="steps" aria-hidden="true" title={`${steps.done} de ${steps.need} semana${steps.need > 1 ? 's' : ''} de treino para +1 de overall${steps.saved ? `. Boa sequência: normal são ${outlook?.usual}` : ''}`}>{#each Array(steps.need) as _, index}<i class:on={index < steps.done}></i>{/each}</span>{/if}
{/snippet}
{#snippet growth()}
  {#if outlook}
    {@render squares()}
    {#if topped && outlook.top < 99}
      {@const points = outlook.crown ? `Para subir 1: rating 1,30 no ano e top 1 da HLTV${outlook.elite ? `, ou top 5 por mais ${outlook.elite === 1 ? '1 ano' : `${outlook.elite} anos`}` : ''}.` : 'O treino mantém os atributos.'}
      <p title={points}><b>Teto no máximo: {outlook.top}.</b> {desk && outlook.crown ? 'Top 1 do ano com rating 1,30: +1.' : points}</p>
    {:else if maxedYear}
      <p>O treino já rendeu os +{trainingCapOf(career)} desta temporada.{#if steps} <b>Guardado para {career.year + 1}: {steps.done} de {steps.need}.</b>{/if} O resto vem do seu rating no fim do ano.</p>
    {:else if outlook.stage === 'sobe' || outlook.stage === 'fura'}
      <p>{#if outlook.streak}<b class="hot" title={`Semifinal ou melhor nos últimos ${STREAK_EVENTS} campeonatos: o +1 pede ${outlook.need} semana${outlook.need > 1 ? 's' : ''} em vez de ${outlook.usual}`}>Boa sequência</b>{/if}<b>{outlook.left === 1 ? 'Falta 1 semana' : `Faltam ${outlook.left} semanas`}</b> para +1 {outlook.stage === 'fura' ? 'acima do seu teto' : 'de overall'}. {steppedNow ? 'A desta semana já contou.' : fatigue >= TIRED_AT ? 'Cansado assim, o treino não conta.' : outlook.media ? 'Mídia demais: 1 a mais.' : 'Vale treino, PUG, scrim e tudo o que dá habilidade.'}</p>
    {:else if outlook.stage === 'time' && steps}
      <p><b>Este time leva você até {outlook.team}.</b> Para passar disso, só num tier maior. Guardado: {steps.done} de {steps.need}.</p>
    {:else if outlook.stage === 'espera' && outlook.media && steps}
      <p><b>Mídia demais neste ano:</b> o treino só passa do teto em {career.year + 1}. Guardado: {steps.done} de {steps.need}.</p>
    {:else if outlook.stage === 'espera' && steps}
      <p><b>Próximo +1 em {career.year + 1}, sem lesão{outlook.streakOpens ? `, ou já com ${STREAK_EVENTS} semis seguidas` : ''}.</b> Guardado: {steps.done} de {steps.need}.{#if steps.saved} Boa sequência: {steps.need} treinos em vez de {steps.need + steps.saved}.{/if}</p>
    {:else}
      <p>{outlook.stage === 'segura' ? 'Nesta idade o treino segura o overall, sem subir.' : outlook.stage === 'maximo' ? 'Você chegou ao seu máximo. O treino mantém os atributos.' : 'Você já subiu o último ponto acima do seu teto.'}</p>
    {/if}
  {/if}
{/snippet}

<style>
  .doors { display: grid; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: 8px; padding: 10px 12px 0; }
  .doors .cx-btn { min-width: 0; min-height: 44px; padding: 4px 8px; line-height: 1.15; white-space: normal; }
  .doors .todo { border-color: var(--accent); }
  .phone .doors.rows { grid-auto-flow: row; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .phone .doors { padding: 10px; border-bottom: 1px solid var(--line); }
  .desk .doors { flex: none; gap: 6px; padding: 0; } .desk .doors .cx-btn { min-height: 28px; padding: 0 10px; font-size: 13px; white-space: nowrap; }
  .study { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-width: 0; margin-top: 8px; padding: 6px 6px 6px 12px; border: 1px solid var(--line); }
  .study p { display: flex; flex: 1 1 0; flex-wrap: wrap; gap: 0 10px; min-width: 0; margin: 0; }
  .study b { font: 700 14px/1.3 var(--body); } .study span { color: var(--muted); font: 500 13px/1.3 var(--body); }
  .study .cx-btn { flex: none; }
  .left { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .study-side { width: 100%; min-height: 44px; margin-top: auto; padding: 4px 6px; font-size: 13px; line-height: 1.2; white-space: normal; text-align: center; }
  .phone .study { padding: 8px; } .phone .study p { flex-direction: column; }
  .week { display: grid; grid-template-columns: minmax(0, 1fr); container-type: inline-size; }
  .map-news { margin: 10px 0 0; padding: 9px 12px; border-top: 1px solid var(--line); color: var(--muted); font: 500 14px/1.45 var(--body); }
  .map-news b { color: var(--text); font-weight: 700; }
  .map-news.soon b { color: var(--accent); }
  .meter { display: flex; align-items: center; gap: 8px; color: var(--muted); font: 600 13px/1.2 var(--body); }
  .meter b { color: var(--text); font-weight: 800; }
  .pips { display: flex; gap: 3px; }
  .pips i { width: 20px; height: 10px; background: var(--accent); }
  .pips i.used { background: transparent; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted) 60%, var(--line)); }
  .pips i.preview { background: repeating-linear-gradient(135deg, var(--accent) 0 3px, transparent 3px 6px); box-shadow: inset 0 0 0 1px var(--accent); }
  .pips i.over { background: transparent; box-shadow: inset 0 0 0 1px var(--accent-2); }

  .message { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 0; padding: 9px 12px 0; font: 500 14px/1.4 var(--body); }
    .message.done > span:first-child { color: var(--accent); font-weight: 700; }
  .message.alarm > span:first-child { color: var(--accent-2); font-weight: 700; }

  .chips { display: inline-flex; flex-wrap: wrap; gap: 2px 8px; }
  .chips i { color: var(--accent); font: 700 12px/1.3 var(--body); font-style: normal; }
  .chips i.neg { color: var(--accent-2); }
  .chips i.counts { padding: 0 5px; box-shadow: inset 0 0 0 1px var(--accent); }

  .climb { display: flex; align-items: center; gap: 10px; padding: 8px 12px 0; }
  .climb p { margin: 0; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .climb b { color: var(--text); }
  .steps { display: flex; flex: none; gap: 3px; }
  .steps i { width: 14px; height: 14px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted) 70%, var(--line)); }
  .steps i.on { background: var(--accent); box-shadow: none; }
  /* Boa sequência: as semanas que o +1 deixou de pedir ficam riscadas. */
  .climb .hot, .lead .hot { margin-right: 8px; color: var(--accent); }

  .free { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 12px; padding: 10px 12px; }
  .free-head { display: flex; align-items: baseline; gap: 10px; }
  .free-head b { font: 800 17px/1 var(--display); text-transform: uppercase; }
  .free-head span { color: var(--muted); font: 500 12px/1.2 var(--body); white-space: nowrap; }
  .skills { display: grid; grid-column: 1 / -1; grid-row: 2; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
  .skills button { display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0; min-height: 36px; padding: 0 8px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); font: 600 13px/1 var(--body); cursor: pointer; }
  .skills button span { overflow: hidden; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
  .skills button b { color: var(--accent); font: 800 15px/1 var(--display); }
  .skills button.tip::after { content: ''; flex: none; width: 6px; height: 6px; background: var(--accent-2); }
  .skills button.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--surface-2)); box-shadow: inset 0 0 0 1px var(--accent); }
  .skills button:disabled { opacity: .55; cursor: default; }
  .go { min-width: 128px; }

  .cards { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; padding: 0 12px; }
  .wcard { display: grid; align-content: start; gap: 6px; min-width: 0; padding: 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms cubic-bezier(.23, 1, .32, 1); }
  .wcard:active:not(:disabled) { transform: scale(.98); }
  .wcard:disabled { cursor: default; }
  .wcard.nofit, .wcard:disabled:not(.done) { opacity: .5; }
  .wcard.done:disabled { opacity: 1; }
  .wcard.done { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, var(--surface-2)); }
  .wtop { display: flex; align-items: center; justify-content: space-between; gap: 6px; color: var(--muted); font: 600 12px/1.3 var(--body); }
  .wtop .pull { margin-left: 3px; color: var(--accent); font-weight: 700; }
  .wtop em { margin-left: 6px; color: var(--accent-2); font-style: normal; }
  .cost { display: inline-flex; flex: none; gap: 2px; }
  .cost i { width: 9px; height: 9px; background: var(--accent); }
  .wcard > b { font: 800 17px/1.08 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .contact { overflow: hidden; color: var(--muted); font: 500 12px/1.35 var(--body); text-overflow: ellipsis; }
  .wstate { color: var(--accent-2); font: 700 12px/1.2 var(--body); }
  .wstate.ok { color: var(--accent); }

  .maps { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 8px; padding: 10px 12px; }
  .map-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; min-width: 0; }
  .map { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: center; align-items: center; gap: 5px 4px; min-width: 0; padding: 7px 8px; border: 1px solid var(--line); background: linear-gradient(90deg, color-mix(in srgb, var(--surface) 94%, transparent), color-mix(in srgb, var(--surface) 76%, transparent)), var(--map) center / cover; color: var(--text); text-align: left; cursor: pointer; }
  .map b { overflow: hidden; font: 800 14px/1.1 var(--display); text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
  .map > span { font: 700 12px/1 var(--body); font-variant-numeric: tabular-nums; }
  .map .cx-bar { grid-column: 1 / -1; height: 3px; }
  .map.on { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
  .map:disabled { opacity: .7; cursor: default; }
  .maps .go { min-width: 150px; }
  .map-go { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; width: 180px; }
  .map-go label { display: grid; gap: 2px; min-width: 0; color: var(--muted); font: 600 12px/1.2 var(--body); }
  .map-go select { width: 100%; min-width: 0; min-height: 36px; padding: 0 6px; border: 1px solid var(--line); border-radius: 0; background: var(--surface-2); color: var(--text); font: 600 13px/1.2 var(--body); }
  .passed { display: grid; gap: 2px; min-width: 0; margin: 0; color: var(--muted); font: 600 12px/1.2 var(--body); }
  .passed b { overflow: hidden; color: var(--text); font: 600 13px/1.3 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .phone .passed b { font-size: 16px; white-space: normal; }
  .phone .map-go { gap: 8px; width: auto; }
  .phone .map-go select { min-height: 48px; font-size: 16px; }
  .desk .map-go { grid-template-rows: auto minmax(0, 1fr); gap: 3px; width: auto; }
  .desk .map-go label span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .desk .map-go select { min-height: 24px; padding: 0 2px; font-size: 12px; }
  .desk .passed span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .desk .passed b { font-size: 12px; line-height: 24px; }
  .desk .map-go .go { min-height: 26px; padding: 0 4px; font-size: 12px; }

  .coach { margin: 0; padding: 9px 12px; border-top: 1px solid var(--line); font: 500 14px/1.45 var(--body); }
  .coach b { color: var(--accent-2); }

  .tip { margin: 0; padding: 9px 12px; border-top: 1px solid var(--line); font: 500 14px/1.4 var(--body); }
  .tip b { margin-right: 4px; color: var(--accent); }

  .acts { display: contents; }

  /* Fora do treino: três escolhas e o hexágono do seu jeito de ser. */
  .extra { display: grid; gap: 8px; padding: 12px 0; }
  .extra .lab { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; padding: 0 12px; }
  .cards.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .self { display: grid; justify-items: center; gap: 4px; padding: 0 12px; }
  .shape { width: min(100%, 300px); }
  .profile { display: grid; gap: 3px; margin: 0; text-align: center; }
  .profile span { color: var(--muted); font: 500 12px/1.2 var(--body); }
  .profile b { font: 800 17px/1.05 var(--display); text-transform: uppercase; }
  .profile em { color: var(--muted); font: 500 14px/1.4 var(--body); font-style: normal; }

  /* Celular: a parte escolhida ocupa a tela; alvo grande, uma decisão por vez. */
  .parts { display: grid; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; border-bottom: 1px solid var(--line); }
  .phone .message { padding-block: 10px; border-bottom: 1px solid var(--line); }
  .parts button { min-height: 46px; padding: 0 4px; border: 0; background: none; color: var(--muted); font: 800 18px/1 var(--display); text-transform: uppercase; cursor: pointer; }
  .parts button[aria-pressed='true'] { box-shadow: inset 0 -3px 0 var(--accent); color: var(--text); }
  .phone .free { grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 10px; }
  .phone .free-head { display: none; }
  .phone .skills { grid-row: auto; gap: 8px; }
  .phone .skills button { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: center; gap: 8px 6px; min-height: clamp(60px, 8.6dvh, 74px); padding: 8px 12px; font-size: 15px; text-align: left; }
  .phone .skills em { display: flex; align-items: baseline; gap: 4px; font: 900 24px/1 var(--display); font-variant-numeric: tabular-nums; }
  .phone .skills em b { font-size: 17px; }
  .phone .skills .cx-bar { grid-column: 1 / -1; height: 4px; }
  .phone .skills button.tip::after { display: none; }
  .phone .skills button span { overflow: visible; line-height: 1.2; white-space: normal; }
  .phone .skills small { display: block; margin-top: 2px; color: var(--accent); font: 700 13px/1.2 var(--body); }
  .phone .go { min-height: 50px; border-color: var(--accent); font-size: 16px; }
  .phone .go:disabled { border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); }
  .phone .cards { padding: 10px; }
  .phone .extra { gap: 0; padding: 12px 0; }
  .phone .self { grid-template-columns: 192px minmax(0, 1fr); align-items: center; gap: 8px; padding: 0 12px 0 8px; }
  .phone .extra .lab b { display: none; }
  .phone .profile { text-align: left; }
  .phone .profile b { font-size: 22px; }
  .phone .profile em { font-size: 13px; }
  .phone .cards.three { grid-template-columns: minmax(0, 1fr); }
  .phone .wcard { gap: 5px; padding: 10px 12px; }
  .phone .map-news { margin: 0; border-top: 0; border-bottom: 1px solid var(--line); }
  .phone .maps { grid-template-columns: minmax(0, 1fr); padding: 10px; }
  .phone .map-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .phone .map { min-height: 56px; }
  .phone .map b { font-size: 18px; }

  /* Central em uma tela. */
  /* Só as duas fileiras de cartas dividem a sobra da tela. */
  .week.desk { grid-template-rows: min-content min-content auto auto; grid-auto-rows: min-content; }
  .desk .cx-head { flex-wrap: nowrap; }
  .desk .cx-title, .desk .meter { flex: none; }
  .lead { display: flex; flex: 1; align-items: center; justify-content: flex-end; gap: 10px; min-width: 0; }
  .lead p, .lead .message { display: block; min-width: 0; margin: 0; padding: 0; overflow: hidden; color: var(--muted); font: 500 13px/1.4 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .lead b { color: var(--text); }
  .lead .count { flex: none; font: 700 13px/1.4 var(--body); }
  .lead .chips { margin-left: 10px; }
  .desk .free, .desk .acts, .desk .maps { display: grid; grid-template-columns: 122px minmax(0, 1fr) 150px; align-items: stretch; gap: 0 10px; padding: 0 12px; }
  .desk .free { padding-top: 10px; }
  .desk .acts { grid-template-columns: 122px minmax(0, 1fr); padding-block: 10px; }
  .desk .acts.extra { grid-template-columns: 122px minmax(0, 1fr) 190px; padding-top: 0; }
  .desk .acts.extra.alone { padding-top: 5px; }
  .desk .extra .lab { display: grid; padding: 0; }
  .desk .self { align-content: center; gap: 2px; padding: 0; }
  .desk .profile span, .desk .profile em { display: none; }
  .desk .profile b { font-size: 16px; }
  .desk .maps { padding-bottom: 10px; }
  .desk .free-head { display: grid; align-content: start; gap: 4px; }
  .lab { display: grid; align-content: start; gap: 4px; }
  .lab i { font-style: normal; }
  .lab b { font: 800 17px/1 var(--display); text-transform: uppercase; }
  .lab span, .desk .free-head span { color: var(--muted); font: 500 12px/1.3 var(--body); white-space: normal; }
  .desk .skills { grid-column: auto; grid-row: auto; grid-template-columns: repeat(8, minmax(0, 1fr)); }
  .desk .skills button { justify-content: center; min-height: 44px; padding: 0 4px; }
  .desk .cards { padding: 0; }
  .desk .wcard { min-height: 118px; }
  .desk .go { min-width: 0; padding: 0 8px; border-color: var(--accent); }
  .desk .go:disabled { border-color: color-mix(in srgb, var(--muted) 45%, var(--line)); }
  .desk .map-grid { grid-template-columns: repeat(var(--maps, 7), minmax(0, 1fr)); }
  .desk .map { align-content: end; min-height: 62px; }
  .desk .map-news, .desk .coach { margin: 0; padding: 6px 12px; border-top: 1px solid var(--line); font-size: 13px; line-height: 1.4; }
  @container (min-width: 1000px) {
    .desk .wcard { gap: 7px; padding: 12px; }
    .desk .wcard > b { font-size: 21px; }
    .desk .wcard .chips { gap: 4px 10px; }
    .desk .wcard .chips i { font-size: 14px; }
    .desk .map b { font-size: 16px; }
  }
  /* Janela baixa com os dois painéis empilhados. */
  @media (max-height: 1199px) {
    .desk .cx-head { min-height: 38px; padding-block: 4px; }
    .desk .free, .desk .maps { row-gap: 0; }
    .desk .skills button { min-height: 36px; }
    .desk .acts { padding-block: 5px; }
    .desk .acts.extra { padding-top: 0; }
    .desk .maps { padding-bottom: 5px; }
    .desk .wcard { min-height: 92px; gap: 5px; padding: 9px 10px; }
    .desk .wcard > b { font-size: 18px; }
    .desk .wcard .chips { gap: 2px 8px; }
    .desk .wcard .chips i { font-size: 13px; }
    .desk .map { min-height: 48px; }
    .desk .map-news, .desk .coach { padding-block: 4px; }
  }
  @container (max-width: 900px) {
    .desk .free, .desk .maps { grid-template-columns: 84px minmax(0, 1fr) 116px; }
    .desk .acts { grid-template-columns: 84px minmax(0, 1fr); }
    .desk .acts.extra { grid-template-columns: 84px minmax(0, 1fr) 180px; }
    .desk .skills button { font-size: 12px; }
    .desk .skills button, .desk .go { letter-spacing: -.01em; }
    .desk .lab b, .desk .free-head b { font-size: 16px; }
    .desk .wcard { gap: 5px; padding: 8px; }
    .desk .wtop { gap: 4px; letter-spacing: -.01em; }
    .desk .wtop em { margin-left: 4px; }
    .desk .cost i { width: 7px; }
    .desk .wcard > b { font-size: 16px; }
    /* Cartão estreito: o nome do mapa tem a linha dele. */
    .desk .map { gap: 4px 6px; padding: 6px; }
    .desk .map b { grid-column: 1 / -1; }
    .desk .map > span:not(.cx-bar) { grid-column: 2; grid-row: 2; }
    .desk .map .cx-bar { grid-column: 1; grid-row: 2; }
  }
  /* Notebook: a aba já diz que é o treino. */
  @media (max-height: 899px) {
    .desk .cx-title { display: none; }
    .desk .cx-head { min-height: 34px; padding-block: 4px; border-bottom: 0; }
    .lead { justify-content: flex-start; }
    .desk .free { padding-top: 2px; }
    .desk .acts { padding-block: 6px; }
    .desk .acts.extra { padding-top: 0; }
    .desk .skills button { min-height: 36px; }
    .desk .map-news { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }

  /* Janela de navegador em notebook: o nome do mapa já diz tudo. */
  @media (max-height: 767px) {
    .desk .maps .lab span { display: none; }
    .desk .map { min-height: 46px; }
  }
  .swap { display: grid; align-content: start; gap: 6px; }
  .swap button { min-height: 34px; padding: 0 6px; border: 1px solid var(--line); background: none; color: var(--muted); font: 800 15px/1.05 var(--display); text-align: left; text-transform: uppercase; cursor: pointer; }
  .swap button[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 3px 0 0 var(--accent); color: var(--text); }

  /* Janela bem baixa: a semana mais cheia (aviso de mapa, carta de quatro ganhos e a fala do coach) ainda cabe. */
  @media (max-height: 699px) {
    .desk .lab i { display: none; }
    .desk .map { min-height: 42px; gap: 2px 6px; padding: 4px 6px; }
    .desk .wcard { gap: 3px; padding: 6px 8px; }
    .desk .wcard .chips { gap: 0 8px; }
    .desk .acts { padding-block: 6px; }
    .desk .acts.extra { padding-top: 0; }
    .desk .maps { padding-bottom: 6px; }
  }

  @media (hover: hover) and (pointer: fine) {
    .wcard:hover:not(:disabled), .map:hover:not(:disabled), .skills button:hover:not(:disabled) { border-color: var(--accent); }
  }

  @container (min-width: 780px) { .skills { grid-template-columns: repeat(8, minmax(0, 1fr)); } }
  @media (max-width: 960px) and (min-width: 681px) { .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
  @media (max-width: 680px), (pointer: coarse) {
    .skills button, .map { min-height: 44px; }
  }
  @media (max-width: 680px) {
    .pips i { width: 14px; }
    .message, .free, .cards, .maps, .coach { padding-inline: 12px; }
    .free, .maps { padding-block: 14px; }
    .skills { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .skills button { padding: 0 12px; font-size: 14px; }
    /* Uma atividade por linha: o nome respira e o ganho cabe inteiro. */
    .cards { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .cards.three { grid-template-columns: minmax(0, 1fr); }
    .wcard { gap: 6px; padding: 12px; }
    .wcard > b { font-size: 19px; }
    .chips i { font-size: 13px; }
    .maps { grid-template-columns: minmax(0, 1fr); }
    .map-go { width: auto; }
    .map-go select { min-height: 44px; }
    .map-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  }
  @media (prefers-reduced-motion: reduce) { .wcard { transition: none; } .wcard:active:not(:disabled) { transform: none; } }
</style>
