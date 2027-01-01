<script lang="ts">
  // A aba Táticas da ficha: os mapas da rotação, as 4 jogadas de TR e as 3 de CT de cada um, e a ficha da jogada
  // escolhida (desenho, passos, a sua parte, domínio e o placar dela). A regra mora em playbook.ts.
  import './hub.css';
  import { tick } from 'svelte';
  import type { PlayerCareerState, PlayerRole } from '$lib/game/playerCareer/engine';
  import { playedCount } from '$lib/game/playerCareer/engine';
  import { careerPool } from '$lib/game/playerCareer/mapRotation';
  import { careerCoachOf } from '$lib/game/playerCareer/squad';
  import { VETO_TRUST, assignedTactic, canDrillPart, canStudyTactic, canSwapTactic, canVetoMaps, drillPart, knownFrom, mapAfterSwap, playbookOf, reworkedNow, rivalFavorite, sawDemos, studyTactic, swapMap, swapTactic, tacticView, tacticsOf, type TacticLevel, type TacticSide } from '$lib/game/playerCareer/playbook';
  import { lifeOf } from '$lib/game/playerCareer/life';
  import { MAP_NAMES } from '$lib/game/maps';
  import type { Language, MapId } from '$lib/game/types';
  import TacticDrawing from './TacticDrawing.svelte';

  export let career: PlayerCareerState;
  export let language: Language = 'pt-BR';
  /** Os times mais fortes do próximo campeonato: aparecem com as preferidas deles depois das demos. */
  export let rivals: Array<{ orgId: string; name: string }> = [];
  export let onChange: (next: PlayerCareerState) => void;

  const COPY = {
    'pt-BR': {
      maps: 'Mapa', tr: 'TR', ct: 'CT', levels: { nova: 'Nova', treinada: 'Treinada', decorada: 'Decorada' }, burned: 'Manjada',
      burnedWhy: 'Os rivais já conhecem esta jogada. Ela descansa em 2 campeonatos.', never: 'Ainda não usada', used: (uses: number, wins: number) => `Usada ${uses} ${uses === 1 ? 'vez' : 'vezes'}, ganhou ${wins}`,
      mine: 'A sua parte', studied: { nova: 'Você ainda não decorou', treinada: 'Você já estudou', decorada: 'Você sabe de cor' }, steps: 'Passo a passo', others: 'A parte de cada função', nades: { smoke: 'Smoke', flash: 'Flash', molotov: 'Molotov' },
      passed: 'O IGL passou esta. O treino do mapa já ensina a sua parte.', other: (play: string) => `Neste mapa, o IGL passou ${play}. É ela que o treino do mapa ensina.`, studyIgl: 'Estudar a jogada', studyDone: 'Estudo da semana feito', swap: 'Refazer a jogada', suggest: 'Sugerir ao coach refazer', swapDone: 'Troca da semana feita',
      drill: { done: 'Ensaio da semana feito', free: 'De graça, uma vez por semana.', after: 'Ensaiado para o próximo campeonato.', do: { entry: 'Ensaiar a entrada', awper: 'Ensaiar os ângulos de AWP', support: 'Ensaiar as granadas', lurker: 'Ensaiar o lurk', rifler: 'Ensaiar a posição', igl: '' }, gain: { entry: 'acertar o primeiro contato rende mais', awper: 'a sua jogada de AWP sai na hora mais vezes', support: 'acertar a jogada em time rende mais', lurker: 'pegar eles de costas rende mais', rifler: 'segurar a posição de rifle rende mais', igl: '' }, next: 'No próximo campeonato', part: 'e você decora esta parte mais rápido' },
      team: { rule: 'Você não precisa cuidar disto: toda semana, o IGL e o coach refazem as manjadas do mapa mais marcado. O seu trabalho é ensaiar a sua parte.', did: (name: string) => `O IGL e o coach refizeram as manjadas de ${name}` },
      whole: { ask: 'Refazer o mapa inteiro', suggest: 'Sugerir ao coach refazer o mapa', title: (name: string) => `Refazer as 7 jogadas de ${name}?`, why: 'Nenhuma fica manjada, e o placar delas zera. Cada uma desce um nível, e o time precisa treinar de novo.', train: (before: number, after: number) => `Entrosamento de treino no mapa: de ${before} para ${after}.`, once: 'Vale como a troca da semana.', yes: 'Refazer o mapa', yesCoach: 'Sugerir ao coach', no: 'Deixar como está', done: (name: string) => `${name} refeito. Os rivais não conhecem nenhuma destas jogadas.`, refused: 'O coach preferiu manter as jogadas do mapa.' },
      swapWhy: 'A versão nova volta a Nova, com o placar zerado.', swapped: 'Jogada refeita.', refused: 'O coach preferiu manter a jogada.',
      veto: { yours: 'O veto dos mapas é seu.', coach: (now: number, need: number) => `O coach faz o veto dos mapas. Ele passa para você com ${need} de confiança (hoje ${now}).` },
      empty: 'Ainda não há táticas escritas para este mapa.', news: { coach: (name: string) => `${name ? `${name} assumiu` : 'Coach novo'}: jogadas refeitas neste mapa`, parceiro: 'Parceiro novo no time: o domínio caiu um pouco.', time: 'Time novo, caderno novo.' },
      rivals: 'pelas demos', known: 'Você conhece do tempo no time', closed: 'Abre na próxima semana de treino', scheme: 'Esquema fora de escala',
      roles: { entry: 'Entry', support: 'Suporte', rifler: 'Rifler', awper: 'AWPer', lurker: 'Lurker', igl: 'IGL' }
    },
    en: {
      maps: 'Map', tr: 'T', ct: 'CT', levels: { nova: 'New', treinada: 'Practiced', decorada: 'Mastered' }, burned: 'Scouted',
      burnedWhy: 'Rivals already know this play. It cools off after 2 events.', never: 'Not used yet', used: (uses: number, wins: number) => `Used ${uses} ${uses === 1 ? 'time' : 'times'}, won ${wins}`,
      mine: 'Your part', studied: { nova: 'You do not know it by heart yet', treinada: 'You have studied it', decorada: 'You know it by heart' }, steps: 'Step by step', others: 'What each role does', nades: { smoke: 'Smoke', flash: 'Flash', molotov: 'Molotov' },
      passed: 'The IGL picked this one. Map practice already teaches your part.', other: (play: string) => `On this map the IGL picked ${play}. That is the one map practice teaches.`, studyIgl: 'Study the play', studyDone: 'Studied this week', swap: 'Rework the play', suggest: 'Suggest a rework to the coach', swapDone: 'Changed this week',
      drill: { done: 'Rehearsed this week', free: 'Free, once a week.', after: 'Rehearsed for the next event.', do: { entry: 'Rehearse the entry', awper: 'Rehearse the AWP angles', support: 'Rehearse the utility', lurker: 'Rehearse the lurk', rifler: 'Rehearse the position', igl: '' }, gain: { entry: 'getting the first contact right pays more', awper: 'your AWP play comes out on time more often', support: 'getting the team play right pays more', lurker: 'catching them from behind pays more', rifler: 'holding the spot with a rifle pays more', igl: '' }, next: 'At the next event', part: 'and you learn this part faster' },
      team: { rule: 'You do not have to take care of this: every week the IGL and the coach rework the scouted plays on the most marked map. Your job is to rehearse your part.', did: (name: string) => `The IGL and the coach reworked the scouted plays on ${name}` },
      whole: { ask: 'Rework the whole map', suggest: 'Suggest a full map rework', title: (name: string) => `Rework all 7 plays on ${name}?`, why: 'None of them stays scouted, and their records go to zero. Each one drops a level, and the team has to practice again.', train: (before: number, after: number) => `Map practice: from ${before} to ${after}.`, once: 'It counts as the change of the week.', yes: 'Rework the map', yesCoach: 'Suggest it to the coach', no: 'Keep it as it is', done: (name: string) => `${name} reworked. Rivals do not know any of these plays.`, refused: 'The coach chose to keep the plays on this map.' },
      swapWhy: 'The new version goes back to New, with its record at zero.', swapped: 'Play reworked.', refused: 'The coach chose to keep the play.',
      veto: { yours: 'You run the map veto.', coach: (now: number, need: number) => `The coach runs the map veto. It becomes yours at ${need} trust (now ${now}).` },
      empty: 'No tactics written for this map yet.', news: { coach: (name: string) => `${name ? `${name} took over` : 'New coach'}: plays reworked on this map`, parceiro: 'New teammate: the team lost a bit of practice.', time: 'New team, new playbook.' },
      rivals: 'from the demos', known: 'You know from your time there', closed: 'Opens in the next training week', scheme: 'Sketch, not to scale',
      roles: { entry: 'Entry', support: 'Support', rifler: 'Rifler', awper: 'AWPer', lurker: 'Lurker', igl: 'IGL' }
    },
    es: {
      maps: 'Mapa', tr: 'TR', ct: 'CT', levels: { nova: 'Nueva', treinada: 'Entrenada', decorada: 'De memoria' }, burned: 'Leída',
      burnedWhy: 'Los rivales ya conocen esta jugada. Descansa en 2 torneos.', never: 'Sin usar todavía', used: (uses: number, wins: number) => `Usada ${uses} ${uses === 1 ? 'vez' : 'veces'}, ganó ${wins}`,
      mine: 'Tu parte', studied: { nova: 'Todavía no la sabes de memoria', treinada: 'Ya la estudiaste', decorada: 'La sabes de memoria' }, steps: 'Paso a paso', others: 'La parte de cada rol', nades: { smoke: 'Smoke', flash: 'Flash', molotov: 'Molo' },
      passed: 'El IGL pasó esta. El entrenamiento del mapa ya enseña tu parte.', other: (play: string) => `En este mapa el IGL pasó ${play}. Es la que enseña el entrenamiento del mapa.`, studyIgl: 'Estudiar la jugada', studyDone: 'Estudio de la semana hecho', swap: 'Rehacer la jugada', suggest: 'Sugerir al coach rehacerla', swapDone: 'Cambio de la semana hecho',
      drill: { done: 'Ensayo de la semana hecho', free: 'Gratis, una vez por semana.', after: 'Ensayado para el próximo torneo.', do: { entry: 'Ensayar la entrada', awper: 'Ensayar los ángulos de AWP', support: 'Ensayar las granadas', lurker: 'Ensayar el lurk', rifler: 'Ensayar la posición', igl: '' }, gain: { entry: 'acertar el primer contacto rinde más', awper: 'tu jugada de AWP sale a tiempo más veces', support: 'acertar la jugada en equipo rinde más', lurker: 'cazarlos por la espalda rinde más', rifler: 'aguantar la posición con rifle rinde más', igl: '' }, next: 'En el próximo torneo', part: 'y aprendes esta parte más rápido' },
      team: { rule: 'No tienes que ocuparte de esto: cada semana el IGL y el coach rehacen las jugadas leídas del mapa más marcado. Tu trabajo es ensayar tu parte.', did: (name: string) => `El IGL y el coach rehicieron las jugadas leídas de ${name}` },
      whole: { ask: 'Rehacer el mapa entero', suggest: 'Sugerir al coach rehacer el mapa', title: (name: string) => `¿Rehacer las 7 jugadas de ${name}?`, why: 'Ninguna queda leída, y su registro vuelve a cero. Cada una baja un nivel, y el equipo tiene que entrenar de nuevo.', train: (before: number, after: number) => `Entrenamiento del mapa: de ${before} a ${after}.`, once: 'Cuenta como el cambio de la semana.', yes: 'Rehacer el mapa', yesCoach: 'Sugerir al coach', no: 'Dejarlo como está', done: (name: string) => `${name} rehecho. Los rivales no conocen ninguna de estas jugadas.`, refused: 'El coach prefirió mantener las jugadas del mapa.' },
      swapWhy: 'La versión nueva vuelve a Nueva, con el registro en cero.', swapped: 'Jugada rehecha.', refused: 'El coach prefirió mantener la jugada.',
      veto: { yours: 'El veto de mapas es tuyo.', coach: (now: number, need: number) => `El coach hace el veto de mapas. Pasa a ti con ${need} de confianza (hoy ${now}).` },
      empty: 'Todavía no hay tácticas escritas para este mapa.', news: { coach: (name: string) => `${name ? `${name} asumió` : 'Coach nuevo'}: jugadas rehechas en este mapa`, parceiro: 'Compañero nuevo: el dominio bajó un poco.', time: 'Equipo nuevo, cuaderno nuevo.' },
      rivals: 'según las demos', known: 'Lo conoces de tu paso por el equipo', closed: 'Abre en la próxima semana de entrenamiento', scheme: 'Esquema fuera de escala',
      roles: { entry: 'Entry', support: 'Support', rifler: 'Rifler', awper: 'AWPer', lurker: 'Lurker', igl: 'IGL' }
    }
  };
  const SIDES: TacticSide[] = ['tr', 'ct'];
  const ROLES: PlayerRole[] = ['entry', 'support', 'rifler', 'awper', 'lurker', 'igl'];
  const PIPS: Record<TacticLevel, number> = { nova: 1, treinada: 2, decorada: 3 };

  let map: MapId | null = null;
  let openId: string | null = null;
  /** O que a última troca pedida deu, só na ficha em que ela foi pedida. */
  let answer: { id: string; text: string } | null = null;
  /** A troca do mapa inteiro: a pergunta aberta, e o que ela deu neste mapa. */
  let asking = false;
  let mapAnswer: string | null = null;

  $: t = COPY[language] ?? COPY['pt-BR'];
  $: maps = careerPool(career).maps;
  $: if (!map || !maps.includes(map)) map = maps[0] ?? null;
  $: book = playbookOf(career);
  $: views = map ? tacticsOf(map).map((tactic) => tacticView(career, tactic, career.role, book)) : [];
  $: open = views.find((view) => view.tactic.id === openId) ?? views[0] ?? null;
  $: news = book.news && book.news.at === playedCount(career) ? book.news : null;
  $: remade = news?.kind === 'coach' ? views.filter((view) => news.ids?.includes(view.tactic.id)).map((view) => view.tactic.name[language]) : [];
  $: newsLine = !news ? null : news.kind === 'coach' ? (remade.length ? `${t.news.coach(news.name ?? '')}: ${remade.join(', ')}.` : null) : t.news[news.kind];
  $: favorites = map && sawDemos(career) ? rivals.map((rival) => ({ name: rival.name, plays: SIDES.flatMap((side) => rivalFavorite(career, rival.orgId, map!, side) ?? []) })).filter((rival) => rival.plays.length) : [];
  $: remembered = map ? rivals.map((rival) => ({ name: rival.name, plays: knownFrom(career, rival.orgId).filter((tactic) => tactic.map === map) })).filter((rival) => rival.plays.length) : [];
  /** Quem não é IGL joga com o que o IGL e o coach prepararam: a regra, ou o que eles refizeram nesta semana. */
  $: byTeam = reworkedNow(career, book);
  $: teamLine = career.role === 'igl' || !careerCoachOf(career) || !ongoing ? null : byTeam.length ? `${t.team.did(MAP_NAMES[byTeam[0].map])}: ${byTeam.map((tactic) => tactic.name[language]).join(', ')}.` : t.team.rule;
  $: studyOpen = canStudyTactic(career);
  $: drillOpen = canDrillPart(career);
  /** Só o IGL escolhe o que estudar; nas outras funções vem a jogada que ele passou. */
  $: assigned = career.role !== 'igl' && map ? assignedTactic(career, map, book) : null;
  $: swapOpen = canSwapTactic(career);
  $: ongoing = Boolean(career.calendar?.some((entry) => entry.status === 'UPCOMING'));
  $: direct = career.role === 'igl' || !careerCoachOf(career);
  $: vetoLine = career.role !== 'igl' || !careerCoachOf(career) ? null : canVetoMaps(career) ? t.veto.yours : t.veto.coach(Math.round(lifeOf(career).coachTrust), VETO_TRUST);
  $: nades = open ? [...new Set(open.tactic.nades.map((nade) => nade.kind))] : [];

  function pickMap(next: MapId) {
    map = next;
    openId = null;
    answer = null;
    asking = false;
    mapAnswer = null;
  }
  let sheet: HTMLElement;
  /** Abre a ficha; no celular ela fica embaixo da lista, então a tela vai até ela. */
  async function openPlay(id: string) {
    openId = id;
    await tick();
    if (sheet && sheet.getBoundingClientRect().top > window.innerHeight * 0.6) sheet.scrollIntoView({ block: 'start' });
  }
  function swap(id: string) {
    const result = swapTactic(career, id);
    if (result.result === 'fechada') return;
    answer = { id, text: result.result === 'trocada' ? t.swapped : t.refused };
    asking = false;
    onChange(result.state);
  }
  function swapAll(id: MapId) {
    const result = swapMap(career, id);
    asking = false;
    if (result.result === 'fechada') return;
    answer = null;
    mapAnswer = result.result === 'trocada' ? t.whole.done(MAP_NAMES[id]) : t.whole.refused;
    onChange(result.state);
  }
</script>

<div class="book" lang={language}>
  <div class="maps" role="group" aria-label={t.maps}>
    {#each maps as id (id)}<button type="button" aria-pressed={map === id} on:click={() => pickMap(id)}>{MAP_NAMES[id]}</button>{/each}
  </div>

  {#if vetoLine}<p class="note">{vetoLine}</p>{/if}
  {#if newsLine}<p class="note"><b>{newsLine}</b></p>{/if}
  {#if teamLine}<p class="note">{#if byTeam.length}<b>{teamLine}</b>{:else}{teamLine}{/if}</p>{/if}
  {#each favorites as rival (rival.name)}<p class="note"><b>{rival.name}</b>, {t.rivals}: {rival.plays.map((tactic) => `${t[tactic.side]} ${tactic.name[language]}`).join(', ')}.</p>{/each}
  {#each remembered as rival (rival.name)}<p class="note">{t.known} <b>{rival.name}</b>: {rival.plays.map((tactic) => tactic.name[language]).join(', ')}.</p>{/each}

  {#if !views.length}
    <p class="note">{t.empty}</p>
  {:else}
    <div class="cols">
      <div class="lists">
        {#if ongoing && map}
          <div class="whole">
            {#if asking && swapOpen}
              <h3>{t.whole.title(MAP_NAMES[map])}</h3>
              <p class="note">{t.whole.why}{#if career.mapTraining?.[map]}{' '}{t.whole.train(career.mapTraining[map] ?? 0, mapAfterSwap(career, map))}{/if} {t.whole.once}</p>
              <div class="acts">
                <button type="button" class="cx-btn" on:click={() => map && swapAll(map)}>{direct ? t.whole.yes : t.whole.yesCoach}</button>
                <button type="button" class="cx-btn" on:click={() => (asking = false)}>{t.whole.no}</button>
              </div>
            {:else}
              <button type="button" class="cx-btn" disabled={!swapOpen} on:click={() => (asking = true)}>{swapOpen ? (direct ? t.whole.ask : t.whole.suggest) : t.swapDone}</button>
            {/if}
            <p class="after" aria-live="polite">{#if mapAnswer}<b>{mapAnswer}</b>{/if}</p>
          </div>
        {/if}
        {#each SIDES as side (side)}
          <section aria-label={t[side]}>
            <h3>{t[side]}</h3>
            <ul>
              {#each views.filter((view) => view.tactic.side === side) as view (view.tactic.id)}
                <li><button type="button" class="play" aria-pressed={open?.tactic.id === view.tactic.id} on:click={() => openPlay(view.tactic.id)}>
                  <b>{view.tactic.name[language]}</b>
                  <span class="lvl">{#if view.burned}<em>{t.burned}</em>{/if}{t.levels[view.level]}<i class="pips" aria-hidden="true">{#each [1, 2, 3] as step (step)}<i class:on={step <= PIPS[view.level]}></i>{/each}</i></span>
                </button></li>
              {/each}
            </ul>
          </section>
        {/each}
      </div>

      {#if open}
        <article class="sheet" bind:this={sheet} aria-label={open.tactic.name[language]}>
          <header>
            <h3>{open.tactic.name[language]}</h3>
            <p>{t[open.tactic.side]}, {t.levels[open.level].toLowerCase()}. {open.uses ? t.used(open.uses, open.wins) : t.never}.</p>
            {#if open.burned}<p class="hot"><b>{t.burned}.</b> {t.burnedWhy}</p>{/if}
          </header>
          <div class="draw">
            <TacticDrawing tactic={open.tactic} {language} />
            <p class="key">{#each nades as kind (kind)}<span class={kind}><i aria-hidden="true"></i>{t.nades[kind]}</span>{/each}<span>{t.scheme}</span></p>
          </div>
          <div class="mine">
            <h4>{t.mine} <span>{t.roles[career.role]}</span></h4>
            <p>{open.part[language]}</p>
            <small>{t.studied[open.partLevel]}</small>
            {#if career.role !== 'igl' && ongoing}
              <button type="button" class="cx-btn" disabled={!drillOpen} on:click={() => open && onChange(drillPart(career, open.tactic.id))}>{drillOpen ? t.drill.do[career.role] : t.drill.done}</button>
              <small>{#if drillOpen}{t.drill.next}, {t.drill.gain[career.role]}, {t.drill.part}. {t.drill.free}{:else}{t.drill.after}{/if}</small>
            {/if}
          </div>
          <div class="steps">
            <h4>{t.steps}</h4>
            <ol>{#each open.tactic.steps as step}<li>{step[language]}</li>{/each}</ol>
          </div>
          <details>
            <summary>{t.others}</summary>
            <dl>{#each ROLES.filter((role) => role !== career.role) as role (role)}<div><dt>{t.roles[role]}</dt><dd>{open.tactic.parts[role][language]}</dd></div>{/each}</dl>
          </details>
          {#if assigned}<p class="note">{assigned.id === open.tactic.id ? t.passed : t.other(`${t[assigned.side]} ${assigned.name[language]}`)}</p>{/if}
          <div class="acts">
            {#if career.role === 'igl'}<button type="button" class="cx-btn" disabled={!studyOpen} on:click={() => open && onChange(studyTactic(career, open.tactic.id))}>{studyOpen ? t.studyIgl : ongoing ? t.studyDone : t.closed}</button>{/if}
            {#if ongoing}<button type="button" class="cx-btn" disabled={!swapOpen} on:click={() => open && swap(open.tactic.id)}>{swapOpen ? (direct ? t.swap : t.suggest) : t.swapDone}</button>{/if}
          </div>
          <p class="after" aria-live="polite">{#if answer?.id === open.tactic.id}<b>{answer.text}</b>{:else if swapOpen}{t.swapWhy}{/if}</p>
        </article>
      {/if}
    </div>
  {/if}
</div>

<style>
  .book { container-type: inline-size; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; }
  .maps { display: grid; grid-template-columns: repeat(auto-fit, minmax(78px, 1fr)); gap: 4px; }
  .maps button { min-width: 0; min-height: 44px; padding: 0 4px; border: 1px solid var(--line); background: var(--surface-2); color: var(--muted); font: 800 15px/1 var(--display); text-transform: uppercase; cursor: pointer; }
  .maps button[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); color: var(--text); }
  .note { margin: 0; color: var(--muted); font: 500 13px/1.45 var(--body); }
  .note b { color: var(--text); }

  .cols { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
  .lists { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 10px; }
  h3 { margin: 0; font: 800 17px/1.1 var(--display); text-transform: uppercase; }
  .lists h3 { margin-bottom: 4px; color: var(--muted); }
  .whole { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .whole:has(h3) { padding: 12px; border: 1px solid var(--accent); background: var(--surface-2); }
  .whole h3 { margin: 0; color: var(--text); }
  ul { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; }
  .play { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 44px; padding: 6px 10px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; }
  .play b { min-width: 0; font: 700 14px/1.25 var(--body); overflow-wrap: anywhere; }
  .play[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 3px 0 0 var(--accent); }
  .lvl { display: inline-flex; flex: none; align-items: center; gap: 8px; color: var(--muted); font: 600 12px/1.2 var(--body); }
  .lvl em { color: var(--accent-2); font-style: normal; font-weight: 700; }
  .pips { display: inline-flex; gap: 2px; }
  .pips i { width: 8px; height: 8px; background: color-mix(in srgb, var(--muted) 30%, var(--surface)); }
  .pips i.on { background: var(--accent); }

  .sheet { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 12px; min-width: 0; padding: 12px; border: 1px solid var(--line); }
  .sheet h3 { font-size: 24px; }
  .sheet header { display: grid; gap: 4px; }
  .sheet header p { margin: 0; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .sheet .hot b { color: var(--accent-2); }
  .draw { display: grid; gap: 6px; width: 100%; max-width: 420px; margin: 0 auto; }
  .key { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0; color: var(--muted); font: 500 12px/1.3 var(--body); }
  .key span { display: inline-flex; align-items: center; gap: 5px; }
  .key i { width: 9px; height: 9px; background: var(--muted); }
  .key .flash i { background: var(--gold); }
  .key .molotov i { background: var(--accent-2); }
  h4 { margin: 0 0 4px; color: var(--muted); font: 700 13px/1.3 var(--body); }
  .mine { padding: 10px 12px; border-left: 3px solid var(--accent); background: var(--surface-2); }
  .mine h4 span { color: var(--accent); }
  .mine p { margin: 0; font: 700 16px/1.4 var(--body); }
  .mine .cx-btn { width: 100%; margin-top: 10px; }
  .mine small { display: block; margin-top: 4px; color: var(--muted); font: 500 13px/1.3 var(--body); }
  ol { display: grid; gap: 4px; margin: 0; padding-left: 20px; font: 500 14px/1.45 var(--body); }
  summary { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); font: 600 13px/1.2 var(--body); cursor: pointer; }
  dl { display: grid; gap: 8px; margin: 0; }
  dl div { display: grid; grid-template-columns: 70px minmax(0, 1fr); gap: 8px; }
  dt { color: var(--muted); font: 700 13px/1.4 var(--body); }
  dd { margin: 0; font: 500 13px/1.4 var(--body); }
  .acts { display: flex; flex-wrap: wrap; gap: 8px; }
  .acts .cx-btn { flex: 1 1 160px; }
  .after { margin: 0; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .after b { color: var(--text); }
  .after:empty { display: none; }

  @container (min-width: 720px) {
    .cols { grid-template-columns: minmax(230px, 300px) minmax(0, 1fr); }
    .sheet { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px 18px; }
    .sheet header, details, .acts, .after { grid-column: 1 / -1; }
    .draw { grid-row: span 2; }
  }
  @media (hover: hover) and (pointer: fine) { .play:hover, .maps button:hover { border-color: var(--accent); } summary:hover { color: var(--text); } }
</style>
