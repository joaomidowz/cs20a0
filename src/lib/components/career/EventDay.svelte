<script lang="ts">
  // O dia do campeonato, antes da sua série: o seu jogo com horário, a ocorrência e o que fazer com ela, uma ação e os
  // outros jogos do dia. Só mostra o que já aconteceu até o relógio da tela.
  import './hub.css';
  import type { Snippet } from 'svelte';
  import PlayerIcon from '$lib/components/PlayerIcon.svelte';
  import TeamBadge from '$lib/components/TeamBadge.svelte';
  import HeatBadge from './HeatBadge.svelte';
  import EventHeadlines from './EventHeadlines.svelte';
  import type { Headline } from '$lib/game/playerCareer/eventNews';
  import { moreBelow } from './moreBelow';
  import { getMapName } from '$lib/game/maps';
  import { choiceOf, choicesOf, occurrenceText, sayDay, DAY_TRAIN, LOAD_STEPS, readToday, loadToday, SKILL_TEXT, EARLY_BEFORE, SLEEPS, sleepEffect, type SleepKind, type DayActKind, type DayChoice, type DayTarget, type DayLater, type DayLog } from '$lib/game/playerCareer/dayEvents';
  import { MEDIA_POSE, MEDIA_TONE, NOISE, NOISE_PICKS, NOISE_TEXT, POSES, TONES, type MediaPose, type MediaTone, type NoisePick } from '$lib/game/playerCareer/arena';
  import { SIGN, SIGN_PICKS, type SignPick } from '$lib/game/playerCareer/fanDay';
  import { MINE, onFire, pushEdges, teamHot } from '$lib/game/playerCareer/push';
  import { clockLabel, type EventDayView } from '$lib/game/playerCareer/eventDay';
  import { hitEdge, type StudyFinding } from '$lib/game/playerCareer/teamStudy';
  import { scarEdge } from '$lib/game/playerCareer/push';
  import type { TrainedAttribute } from '$lib/game/playerCareer/engine';
  import type { Language } from '$lib/game/types';

  interface Side { id: string; name: string }
  interface Face { id: string; nick: string; photo: string | null; me: boolean; fire?: boolean }
  export let view: EventDayView;
  export let log: DayLog;
  export let us: Side;
  export let them: Side;
  /** "Quartas de final MD3". */
  export let phase: string;
  /** O id do seu time dentro da chave (o escudo sai de `us`). */
  export let teamId: string;
  /** O que o coach achou do adversário, quando houve estudo ou dica. */
  export let finding: StudyFinding | null = null;
  /** Times da chave que ainda dá para estudar, sem o de hoje. */
  export let others: Side[] = [];
  export let mates: Array<{ id: string; nick: string; relationship: number; photo: string | null }> = [];
  export let foe: { rival: string | null; friend: string | null } = { rival: null, friend: null };
  export let language: Language = 'pt-BR';
  export let onPick: (key: string) => void;
  export let onAct: (kind: DayActKind, target?: DayTarget) => void;
  /** As habilidades que dá para afiar hoje, com quanto você tem em cada uma. */
  export let skills: Array<{ key: TrainedAttribute; value: number }> = [];
  /** Como você chega: os mesmos números da Central. `pending`: o que os dias já somaram no cansaço e entra no fim. */
  export let body: { fatigue: number; mental: number; phase: number; pending: number };
  /** Só no primeiro jogo do campeonato grande: como foi a noite de véspera. */
  export let onSleep: (kind: SleepKind) => void = () => {};
  export let onSign: (pick: SignPick) => void = () => {};
  export let onNoise: (pick: NoisePick) => void = () => {};
  export let onMedia: (tone: MediaTone, pose: MediaPose) => void = () => {};
  /** Primeiro jogo do mata-mata: a foto do dia de mídia volta no telão. */
  export let shown: MediaPose | null = null;
  /** Que horas são em casa, quando não é a mesma. */
  export let home: number | null = null;
  /** O que já aconteceu no campeonato: quem caiu, quem passou. */
  export let news: Headline[] = [];
  export let onGo: () => void;
  export let onGame: (id: string) => void;
  /** Os dez de hoje, com foto. */
  export let lineups: { us: Face[]; them: Face[] } = { us: [], them: [] };
  /** No celular o botão de ir pro jogo mora no pé da tela. */
  export let go = true;
  /** Só no Major: em que stage o campeonato está. */
  export let stages: Array<{ label: string; now: boolean; done: boolean }> = [];
  /** Só no Major: o ranking e o mundo. */
  export let ranking: Snippet | null = null;
  export let world: Snippet | null = null;
  /** O estudo que pode falhar e a mão quente já valem nesta temporada. */
  export let tides = false;

  const COPY = {
    'pt-BR': {
      day: 'Dia', yours: 'Seu jogo', go: 'Ir pro jogo', what: 'O que você faz?', done: 'Resolvido', act: 'Sua ação do dia', one: 'Uma por dia', games: 'Jogos do dia', inFor: (n: string) => `no lugar de ${n}`, ranking: 'Ranking', world: 'Mundo', tabs: 'Partes do dia',
      force: 'Força', fatigue: 'Cansaço', mental: 'Mental', morale: 'Moral', bond: 'Elenco', fame: 'Fãs', odds: (n: number) => `${n}% de dar certo`, hit: { full: (n: string) => `O estudo pegou em cheio: vocês leram a ${n}.`, part: (n: string) => `O estudo pegou em parte. Algumas jogadas da ${n} vocês já conhecem.`, miss: (n: string) => `O estudo não pegou: a ${n} joga diferente do que vocês viram.`, changed: (n: string) => `A ${n} mudou o jogo. O que vocês estudaram já não vale.` }, scar: (n: number) => n === 1 ? 'Vocês perderam a última final de Major. O grupo já conhece este palco.' : `Vocês perderam ${n} finais de Major seguidas. O grupo já conhece este palco.`, warm: 'A mão esquentou: o time entra mais forte.', cold: 'A mão não esquentou: ajuda pouco.', upTo: 'Até', later: 'Força vale neste jogo. O resto entra no fim do campeonato.',
      train: 'Treinar', study: 'Estudar', rest: 'Descansar', taunt: 'Provocar', talk: 'Conversar', skill: 'Afiar o quê?', sharp: 'Afia hoje', team: 'Time à escolha', risk: 'Pode dar ruim', relation: 'Relação', trained: (n: string) => `Treinou ${n} para o jogo de hoje.`, you: 'Como você chega', all: 'Cansaço geral', load: 'No campeonato', loads: ['Inteiro', 'Cansado', 'Moído'], heavy: 'hoje', worn: ['Descansado', 'Rodando', 'Cansado', 'Exausto'], phases: ['Fase ruim', 'Fase normal', 'Fase boa'], ovr: 'Overall', end: 'no fim',
      whom: 'Com quem?', which: 'Qual time?', today: 'hoje', back: 'Voltar', soon: 'A seguir', live: 'Ao vivo', over: 'Encerrado',
      crowd: 'A provocação levantou a torcida. Eles não ligaram.', hurt: (n: string) => `A provocação pegou: ${n} entra pressionada.`, woke: (n: string) => `Saiu caro: ${n} entra mordida.`,
      rested: 'Você descansou e chega inteiro.', talked: (n: string) => `Você e ${n} se acertaram.`, studied: (n: string) => `Você e o coach estudaram a ${n}.`, keep: 'Vale se vocês caírem contra ela.',
      more: 'Mais embaixo', analyst: (n: string) => `${n}, a análise do staff, separou o ponto fraco deles.`, coach: 'O que o coach achou', strong: 'Mapa forte', weak: 'Mapa fraco', opener: 'Abre os rounds', tip: (n: string) => `${n} já jogou contra eles aqui e te passou a letra.`, rival: (n: string) => `Seu rival ${n} está do outro lado.`, friend: (n: string) => `Seu amigo ${n} está do outro lado.`,
      push: 'Embalo', drive: (r: string) => `Azarão embalado: seu ${r} puxou o time.`, driveLast: (r: string) => `Azarão embalado: você vem de ${r} no último campeonato.`, driveRun: (r: string) => `Seu ${r} deixou o time confiante para encarar quem só ganha.`, under: 'Vocês são o azarão. Estudar esse time vale mais.', skid: (n: number, t: string) => `Você perdeu as últimas ${n} séries para a ${t}. Estudar esse time vale mais.`, run: 'Eles ganharam os três últimos campeonatos. Estudar esse time vale mais.', lit: 'Você está on fire. Uma série ruim apaga.', litThem: (n: string) => `On fire: ${n}`, giant: (n: string) => `Vocês derrubaram a ${n}. O time entra embalado hoje.`, hot: 'Vocês vêm embalados. Uma derrota corta.', hotThem: (n: string) => `${n} vem embalada.`, scout: (n: string) => `Um olheiro da ${n} veio ver a final. Jogue bem e a chance de proposta cresce.`, and: ' e ',
      good: 'Deu certo.', bad: 'Não deu certo.', none: 'Dia normal, sem problema nenhum.'
    },
    en: {
      day: 'Day', yours: 'Your match', go: 'Go to the match', what: 'What do you do?', done: 'Handled', act: 'Your move today', one: 'One per day', games: 'Matches today', inFor: (n: string) => `in for ${n}`, ranking: 'Ranking', world: 'World', tabs: 'Parts of the day',
      force: 'Strength', fatigue: 'Fatigue', mental: 'Mental', morale: 'Morale', bond: 'Squad', fame: 'Fans', odds: (n: number) => `${n}% to work`, hit: { full: (n: string) => `The study paid off: you read ${n}.`, part: (n: string) => `The study paid off in part. You know some of what ${n} runs.`, miss: (n: string) => `The study missed: ${n} plays differently from what you saw.`, changed: (n: string) => `${n} changed their game. What you studied no longer holds.` }, scar: (n: number) => n === 1 ? 'You lost the last Major final. The group knows this stage now.' : `You lost ${n} Major finals in a row. The group knows this stage now.`, warm: 'Your aim is hot: the team comes in stronger.', cold: 'Your aim never warmed up: it helps a little.', upTo: 'Up to', later: 'Strength counts in this match. The rest lands when the event ends.',
      train: 'Train', study: 'Study', rest: 'Rest', taunt: 'Taunt', talk: 'Talk', skill: 'Sharpen what?', sharp: 'Sharp today', team: 'Pick a team', risk: 'May backfire', relation: 'Bond', trained: (n: string) => `${n} sharpened for today's match.`, you: 'How you arrive', all: 'Career fatigue', load: 'This event', loads: ['Fresh', 'Tired', 'Worn out'], heavy: 'today', worn: ['Rested', 'Rolling', 'Tired', 'Exhausted'], phases: ['Bad spell', 'Normal spell', 'Good spell'], ovr: 'Overall', end: 'at the end',
      whom: 'With whom?', which: 'Which team?', today: 'today', back: 'Back', soon: 'Up next', live: 'Live', over: 'Final',
      crowd: 'The trash talk got the crowd going. They did not care.', hurt: (n: string) => `It landed: ${n} comes in under pressure.`, woke: (n: string) => `It backfired: ${n} comes in fired up.`,
      rested: 'You rested and arrive fresh.', talked: (n: string) => `You and ${n} cleared the air.`, studied: (n: string) => `You and the coach studied ${n}.`, keep: 'It counts if you draw them.',
      more: 'More below', analyst: (n: string) => `${n} from the analysis staff found their weak spot.`, coach: 'What the coach found', strong: 'Strong map', weak: 'Weak map', opener: 'Opens rounds', tip: (n: string) => `${n} already played them here and gave you the read.`, rival: (n: string) => `Your rival ${n} is on the other side.`, friend: (n: string) => `Your friend ${n} is on the other side.`,
      push: 'Momentum', drive: (r: string) => `Underdog on a roll: your ${r} carried the team.`, driveLast: (r: string) => `Underdog on a roll: you had a ${r} at the last event.`, driveRun: (r: string) => `Your ${r} gave the team belief against the side that keeps winning.`, under: 'You are the underdog. Studying them is worth more.', skid: (n: number, t: string) => `You lost your last ${n} series against ${t}. Studying them is worth more.`, run: 'They won their last three events. Studying them is worth more.', lit: 'You are on fire. One bad series puts it out.', litThem: (n: string) => `On fire: ${n}`, giant: (n: string) => `You just took down ${n}. The team rides that high today.`, hot: 'Your team is on a run. One loss ends it.', hotThem: (n: string) => `${n} are on a run.`, scout: (n: string) => `A ${n} scout came to see the final. Play well and an offer gets more likely.`, and: ' and ',
      good: 'It worked.', bad: 'It did not work.', none: 'A normal day, no trouble at all.'
    },
    es: {
      day: 'Día', yours: 'Tu partida', go: 'Ir a la partida', what: '¿Qué haces?', done: 'Resuelto', act: 'Tu acción del día', one: 'Una por día', games: 'Partidas del día', inFor: (n: string) => `por ${n}`, ranking: 'Ranking', world: 'Mundo', tabs: 'Partes del día',
      force: 'Fuerza', fatigue: 'Cansancio', mental: 'Mental', morale: 'Moral', bond: 'Equipo', fame: 'Fans', odds: (n: number) => `${n}% de que salga bien`, hit: { full: (n: string) => `El estudio salió perfecto: leyeron a ${n}.`, part: (n: string) => `El estudio salió en parte. Ya conocen algunas jugadas de ${n}.`, miss: (n: string) => `El estudio no salió: ${n} juega distinto a lo que vieron.`, changed: (n: string) => `${n} cambió su juego. Lo que estudiaron ya no vale.` }, scar: (n: number) => n === 1 ? 'Perdieron la última final de Major. El grupo ya conoce este escenario.' : `Perdieron ${n} finales de Major seguidas. El grupo ya conoce este escenario.`, warm: 'La puntería se encendió: el equipo entra más fuerte.', cold: 'La puntería no se encendió: ayuda poco.', upTo: 'Hasta', later: 'La fuerza vale en esta partida. El resto entra al terminar el torneo.',
      train: 'Entrenar', study: 'Estudiar', rest: 'Descansar', taunt: 'Provocar', talk: 'Conversar', skill: '¿Afinar qué?', sharp: 'Afina hoy', team: 'Equipo a elegir', risk: 'Puede salir mal', relation: 'Relación', trained: (n: string) => `Entrenaste ${n} para la partida de hoy.`, you: 'Cómo llegas', all: 'Cansancio general', load: 'En el torneo', loads: ['Entero', 'Cansado', 'Molido'], heavy: 'hoy', worn: ['Descansado', 'En ritmo', 'Cansado', 'Agotado'], phases: ['Mala racha', 'Racha normal', 'Buena racha'], ovr: 'Overall', end: 'al final',
      whom: '¿Con quién?', which: '¿Qué equipo?', today: 'hoy', back: 'Volver', soon: 'A continuación', live: 'En vivo', over: 'Terminada',
      crowd: 'La provocación levantó a la afición. A ellos les dio igual.', hurt: (n: string) => `Les afectó: ${n} entra con presión.`, woke: (n: string) => `Salió caro: ${n} entra con más ganas.`,
      rested: 'Descansaste y llegas entero.', talked: (n: string) => `Tú y ${n} lo hablaron.`, studied: (n: string) => `Tú y el coach estudiaron a ${n}.`, keep: 'Vale si les toca enfrentarlos.',
      more: 'Más abajo', analyst: (n: string) => `${n}, del análisis del staff, encontró su punto débil.`, coach: 'Lo que vio el coach', strong: 'Mapa fuerte', weak: 'Mapa débil', opener: 'Abre las rondas', tip: (n: string) => `${n} ya jugó contra ellos aquí y te pasó el dato.`, rival: (n: string) => `Tu rival ${n} está del otro lado.`, friend: (n: string) => `Tu amigo ${n} está del otro lado.`,
      push: 'Impulso', drive: (r: string) => `No favorito en racha: tu ${r} cargó al equipo.`, driveLast: (r: string) => `No favorito en racha: vienes de ${r} en el último torneo.`, driveRun: (r: string) => `Tu ${r} le dio confianza al equipo contra el que no para de ganar.`, under: 'No son favoritos. Estudiarlos vale más.', skid: (n: number, t: string) => `Perdiste las últimas ${n} series contra ${t}. Estudiarlos vale más.`, run: 'Ellos ganaron los tres últimos torneos. Estudiarlos vale más.', lit: 'Estás on fire. Una mala serie lo apaga.', litThem: (n: string) => `On fire: ${n}`, giant: (n: string) => `Acaban de tumbar a ${n}. El equipo entra en racha hoy.`, hot: 'Vienen en racha. Una derrota la corta.', hotThem: (n: string) => `${n} viene en racha.`, scout: (n: string) => `Un ojeador de ${n} vino a ver la final. Juega bien y crece la chance de una oferta.`, and: ' y ',
      good: 'Salió bien.', bad: 'No salió bien.', none: 'Un día normal, sin problemas.'
    }
  };
  const NIGHT = {
    'pt-BR': { title: 'A noite de véspera', early: 'O jogo é cedo: a noite pesa.', late: 'O jogo é tarde: qualquer rotina serve.', none: 'Nada muda', cedo: 'Dormir cedo', normal: 'Rotina de sempre', servidor: 'Ficar no servidor' },
    en: { title: 'The night before', early: 'It is an early match: the night matters.', late: 'It is a late match: any routine works.', none: 'No change', cedo: 'Sleep early', normal: 'Usual routine', servidor: 'Stay on the server' },
    es: { title: 'La noche anterior', early: 'El partido es temprano: la noche pesa.', late: 'El partido es tarde: cualquier rutina sirve.', none: 'Nada cambia', cedo: 'Dormir temprano', normal: 'Rutina de siempre', servidor: 'Quedarse en el servidor' }
  };
  const JET = {
    'pt-BR': { home: (time: string) => `${time} em casa`, title: 'Fuso', us: (zones: number, left: number) => `Vocês ainda sentem os ${zones} fusos da viagem. ${left === 1 ? 'Passa amanhã' : `Passa em ${left} dias`}.`, them: (n: string) => `${n} também sente a viagem.`, only: (n: string) => `${n} veio de longe e ainda sente o fuso. Vocês não.` },
    en: { home: (time: string) => `${time} at home`, title: 'Jet lag', us: (zones: number, left: number) => `You still feel the ${zones} time zones of the trip. ${left === 1 ? 'Gone tomorrow' : `Gone in ${left} days`}.`, them: (n: string) => `${n} feel the trip too.`, only: (n: string) => `${n} came from far away and still feel it. You do not.` },
    es: { home: (time: string) => `${time} en casa`, title: 'Jet lag', us: (zones: number, left: number) => `Todavía sienten los ${zones} husos del viaje. ${left === 1 ? 'Se pasa mañana' : `Se pasa en ${left} días`}.`, them: (n: string) => `${n} también siente el viaje.`, only: (n: string) => `${n} vino de lejos y todavía lo siente. Ustedes no.` }
  };
  $: jetCopy = JET[language];
  $: jet = log.jet;
  $: jetLine = !jet ? '' : jet.us ? [jetCopy.us(Math.round(Math.abs(jet.zones ?? 0)), jet.left ?? 1), ...(jet.them ? [jetCopy.them(them.name)] : [])].join(' ') : jetCopy.only(them.name);
  $: copy = COPY[language];
  $: night = NIGHT[language];
  $: kickoff = mine?.start ?? view.now;
  let tab: 'games' | 'ranking' | 'world' = 'games';
  let asking: 'train' | 'study' | 'talk' | null = null;
  let broken: Record<string, boolean> = {};

  $: mine = view.games.find((game) => game.mine);
  $: occ = log.occ ? occurrenceText(log.occ, them.name, language) : null;
  $: choices = choicesOf(log);
  $: picked = choiceOf(log);
  $: hours = [...new Set(view.games.map((game) => game.start))].map((start) => ({ start, games: view.games.filter((game) => game.start === start) }));
  $: seat = (team: { id: string; name: string }): Side => (team.id === teamId || team.id === 'user' ? us : team);
  $: act = log.act;
  $: studiedName = act?.orgId === log.against ? them.name : others.find((team) => team.id === act?.orgId)?.name ?? studied;
  /** O nome de quem acabou de ser estudado: ele sai da lista de opções. */
  let studied = '';
  $: result = !act ? null
    : act.kind === 'train' ? { text: `${copy.trained(act.skill ? sayDay(SKILL_TEXT[act.skill], language) : '')}${act.hot === undefined ? '' : ` ${act.hot ? copy.warm : copy.cold}`}`, tone: act.hot === false ? 'plain' : 'good' }
    : act.kind === 'rest' ? { text: copy.rested, tone: 'good' }
    : act.kind === 'talk' ? { text: copy.talked(act.who ?? ''), tone: 'good' }
    : act.kind === 'study' && act.hit ? { text: copy.hit[act.hit](them.name), tone: act.hit === 'full' ? 'good' : act.hit === 'part' ? 'plain' : 'bad' }
    : act.kind === 'study' ? { text: `${copy.studied(studiedName)}${act.orgId === log.against ? '' : ` ${copy.keep}`}`, tone: 'good' }
    : act.result === 'hurt' ? { text: copy.hurt(them.name), tone: 'good' } : act.result === 'woke' ? { text: copy.woke(them.name), tone: 'bad' } : { text: copy.crowd, tone: 'plain' };

  const signed = (value: number) => `${value > 0 ? '+' : '−'}${Math.abs(value).toLocaleString(language === 'en' ? 'en-US' : 'pt-BR')}`;
  const laterChips = (later: DayLater | undefined) => (['fatigue', 'morale', 'bond', 'fame'] as const).flatMap((key) => (later?.[key] ? [{ text: `${copy[key]} ${signed(later[key]!)}`, bad: (later[key]! > 0) === (key === 'fatigue') }] : []));
  const chipsOf = (choice: DayChoice) => [
    ...(choice.odds ? [{ text: copy.odds(Math.round(choice.odds * 100)), bad: false }] : []),
    ...(choice.us ? [{ text: `${copy.force} ${signed(choice.us)}`, bad: choice.us < 0 }] : []),
    ...(choice.odds && choice.miss ? [{ text: `${copy.bad.replace('.', '')}: ${signed(choice.miss)}`, bad: true }] : []),
    ...laterChips(choice.later)
  ];
  const nightChips = (kind: SleepKind, start: number) => {
    const { us: force, later } = sleepEffect(kind, start);
    const list = [...(force ? [{ text: `${copy.force} ${signed(force)}`, bad: force < 0 }] : []), ...laterChips(later)];
    return list.length ? list : [{ text: night.none, bad: false }];
  };
  $: push = log.push;
  $: studiedToday = readToday(log);
  $: hit = log.studied ? log.hit : undefined;
  $: edges = pushEdges(push, log.against, studiedToday);
  $: scar = log.scar ? scarEdge(log.scar) : 0;
  $: rate = (push?.rating ?? 0).toFixed(2).replace('.', language === 'en' ? '.' : ',');
  $: litNames = lineups.them.filter((face) => face.fire).map((face) => face.nick);
  /** Só o que é verdade hoje, o de vocês primeiro. */
  $: pushLines = [
    ...(push?.drive ? [{ kind: 'fire' as const, text: push.run ? copy.driveRun(rate) : push.last ? copy.driveLast(rate) : copy.drive(rate), foe: false }] : []),
    ...(onFire(push) ? [{ kind: 'fire' as const, text: copy.lit, foe: false }] : []),
    ...(push?.giant ? [{ kind: 'team' as const, text: copy.giant(push.giant), foe: false }] : teamHot(push, MINE) ? [{ kind: 'team' as const, text: copy.hot, foe: false }] : []),
    ...(push?.under && !studiedToday ? [{ kind: null, text: push.run ? copy.run : copy.under, foe: false }] : []),
    ...(log.scar ? [{ kind: 'fire' as const, text: copy.scar(log.scar), foe: false }] : []),
    ...(log.skid && !studiedToday ? [{ kind: null, text: copy.skid(log.skid, them.name), foe: false }] : []),
    ...(teamHot(push, them.id) ? [{ kind: 'team' as const, text: copy.hotThem(them.name), foe: true }] : []),
    ...(litNames.length ? [{ kind: 'fire' as const, text: copy.litThem(litNames.length > 1 ? `${litNames.slice(0, -1).join(', ')}${copy.and}${litNames.at(-1)}` : litNames[0]), foe: true }] : [])
  ];
  $: tired = loadToday(log);
  /** Os degraus da Central (hubView.ts): 60 tira 1 de overall, 80 tira 2. */
  $: worn = body.fatigue >= 80 ? 3 : body.fatigue >= 60 ? 2 : body.fatigue >= 30 ? 1 : 0;
  $: perks = {
    train: [{ text: tides ? `${DAY_TRAIN.hot.chance * 100}%: ${copy.force} ${signed(DAY_TRAIN.hot.us)}` : copy.sharp, bad: false }, { text: `${copy.fatigue} ${signed(DAY_TRAIN.fatigue)}`, bad: true }],
    study: [{ text: tides && !log.studied ? `${copy.upTo} ${signed(hitEdge('full', true))}` : copy.team, bad: false }],
    rest: [{ text: `${copy.fatigue} ${signed(-6)}`, bad: false }],
    taunt: [{ text: `${copy.morale} ${signed(1)}`, bad: false }, { text: copy.risk, bad: true }],
    talk: [{ text: `${copy.relation} ${signed(5)}`, bad: false }]
  };
  const ACTS: Array<{ kind: DayActKind; icon: string }> = [
    { kind: 'train', icon: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 6a6 6 0 1 0 0 12a6 6 0 0 0 0-12z' },
    { kind: 'study', icon: 'M4 5h11v14H4zM15 8h5v11h-5M7 9h5M7 12h5' },
    { kind: 'rest', icon: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z' }, { kind: 'taunt', icon: 'M4 5h16v11H9l-5 4zM9 9h6M9 12h4' }, { kind: 'talk', icon: 'M8 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M2 20c0-4 2.700-6 6-6s6 2 6 6M16 4.500a3.500 3.500 0 0 1 0 6.500M17.500 14.500c2.700.6 4.500 2.500 4.500 5.500' }
  ];
  const ARENA = {
    'pt-BR': { late: (a: string, b: string) => `O jogo de antes demorou. O seu passou de ${a} para ${b}.`, held: (a: string, b: string) => `A programação atrasou. O seu jogo passou de ${a} para ${b}.`, noise: 'O barulho da arena', photo: 'Dia de mídia: a foto', video: 'Dia de mídia: o vídeo', done: 'Dia de mídia feito', took: (p: string, v: string) => `foto ${p}, vídeo ${v}`, step: 'de 2', big: (p: string) => `Sua foto está no telão: ${p}.`, none: 'Não muda a força' },
    en: { late: (a: string, b: string) => `The previous match ran long. Yours moved from ${a} to ${b}.`, held: (a: string, b: string) => `The schedule is running late. Your match moved from ${a} to ${b}.`, noise: 'The arena noise', photo: 'Media day: the photo', video: 'Media day: the video', done: 'Media day done', took: (p: string, v: string) => `${p} photo, ${v} video`, step: 'of 2', big: (p: string) => `Your photo is on the big screen: ${p}.`, none: 'No change in strength' },
    es: { late: (a: string, b: string) => `El partido anterior se alargó. El tuyo pasó de ${a} a ${b}.`, held: (a: string, b: string) => `La programación se retrasó. Tu partido pasó de ${a} a ${b}.`, noise: 'El ruido de la arena', photo: 'Día de medios: la foto', video: 'Día de medios: el video', done: 'Día de medios listo', took: (p: string, v: string) => `foto ${p}, video ${v}`, step: 'de 2', big: (p: string) => `Tu foto está en la pantalla gigante: ${p}.`, none: 'No cambia la fuerza' }
  } as const;
  $: arena = ARENA[language === 'en' || language === 'es' ? language : 'pt-BR'];
  const FANS = {
    'pt-BR': { queue: 'Fila de autógrafos', sub: 'A fila dá a volta no saguão. Você tem uma hora.', desk: 'Mesa de análise', fav: (t: string) => `A mesa aposta em ${t}`, even: 'A mesa não crava ninguém', form: 'Neste campeonato', best: 'Melhor mapa', met: 'Entre vocês', never: 'nunca se enfrentaram', last: (right: boolean, t: string) => `Contra ${t}, a mesa ${right ? 'acertou' : 'errou'}.`, tired: 'Cansaço' },
    en: { queue: 'Autograph line', sub: 'The line goes around the lobby. You have one hour.', desk: 'Analyst desk', fav: (t: string) => `The desk picks ${t}`, even: 'The desk has no favorite', form: 'This event', best: 'Best map', met: 'Head to head', never: 'first meeting', last: (right: boolean, t: string) => `Against ${t}, the desk got it ${right ? 'right' : 'wrong'}.`, tired: 'Fatigue' },
    es: { queue: 'Fila de autógrafos', sub: 'La fila da la vuelta al vestíbulo. Tienes una hora.', desk: 'Mesa de análisis', fav: (t: string) => `La mesa elige a ${t}`, even: 'La mesa no ve favorito', form: 'En este torneo', best: 'Mejor mapa', met: 'Entre ustedes', never: 'nunca se enfrentaron', last: (right: boolean, t: string) => `Contra ${t}, la mesa ${right ? 'acertó' : 'falló'}.`, tired: 'Cansancio' }
  } as const;
  $: fanCopy = FANS[language === 'en' || language === 'es' ? language : 'pt-BR'];
  $: desk = log.desk;
  const signChips = (pick: SignPick) => [...gains({ fame: SIGN[pick].fame / 1.3, morale: 0, bond: SIGN[pick].bond }), ...(SIGN[pick].fatigue ? [{ text: `${fanCopy.tired} +${SIGN[pick].fatigue}`, bad: true }] : [])];
  let pose: MediaPose | null = null;
  const gains = (item: { fame: number; morale: number; bond: number }) => (['fame', 'morale', 'bond'] as const).filter((key) => item[key]).map((key) => ({ text: key === 'fame' ? `${copy.fame} ${'+'.repeat(item.fame > 1 ? 3 : item.fame > 0.5 ? 2 : 1)}` : `${copy[key]} +${item[key]}`, bad: false }));
  const poseName = (key: MediaPose) => sayDay(POSES.find((item) => item.key === key)!.text, language);
  function choose(kind: DayActKind) {
    if (kind === 'train' || kind === 'study' || kind === 'talk') asking = kind;
    else onAct(kind);
  }
  function study(team: Side) { studied = team.name; onAct('study', { orgId: team.id, name: team.name }); asking = null; }
  function train(skill: TrainedAttribute) { onAct('train', { skill }); asking = null; }
  function talk(mateId: string) { onAct('talk', { mateId }); asking = null; }
</script>

{#snippet chips(list: Array<{ text: string; bad: boolean }>)}{#if list.length}<span class="chips">{#each list as chip}<i class:bad={chip.bad}>{chip.text}</i>{/each}</span>{/if}{/snippet}

<section class="day" use:moreBelow={{ label: copy.more }} aria-label={`${copy.day} ${view.day}`}>
  <div class="main" use:moreBelow={{ label: copy.more }}>
    <header class="match">
      <div class="club"><TeamBadge id={us.id} orgId={us.id} name={us.name} size="xl" /><b>{us.name}</b>{#if teamHot(push, MINE)}<HeatBadge kind="team" label {language} />{/if}</div>
      <div class="when"><small>{copy.day} {view.day}</small><strong>{clockLabel(mine?.start ?? view.now)}</strong>{#if home !== null}<small class="home">{jetCopy.home(clockLabel(home))}</small>{/if}<span>{phase}</span></div>
      <div class="club"><TeamBadge id={them.id} orgId={them.id} name={them.name} size="xl" /><b>{them.name}</b>{#if teamHot(push, them.id)}<HeatBadge kind="team" label {language} />{/if}</div>
    </header>
    <dl class="body" class:three={log.load !== undefined} aria-label={copy.you}>
      <div class:bad={worn >= 2}><dt>{copy.all}</dt><dd><strong>{body.fatigue}</strong><span>{copy.worn[worn]}</span></dd><i class="bar" aria-hidden="true"><i style:width={`${body.fatigue}%`}></i></i>{#if worn >= 2}<small>{copy.ovr} {signed(worn === 3 ? -2 : -1)}</small>{:else if body.pending}<small class="plain">{signed(body.pending)} {copy.end}</small>{/if}</div>
      <div class:bad={body.phase < 0}><dt>{copy.mental}</dt><dd><strong>{body.mental}</strong><span>{copy.phases[Math.sign(body.phase) + 1]}</span></dd><i class="bar" aria-hidden="true"><i style:width={`${body.mental}%`}></i></i></div>
      {#if log.load !== undefined}<div class:warm={tired.step === 1} class:bad={tired.step === 2}><dt>{copy.load}</dt><dd><b>{copy.loads[tired.step]}</b></dd><i class="bar" aria-hidden="true"><i style:width={`${Math.min(100, (tired.load / (LOAD_STEPS[1].from + 4)) * 100)}%`}></i></i>{#if tired.us}<small>{copy.force} {signed(tired.us)} {copy.heavy}</small>{/if}</div>{/if}
    </dl>
    {#if stages.length}<ol class="stages">{#each stages as stage (stage.label)}<li class:now={stage.now} class:done={stage.done} aria-current={stage.now ? 'step' : undefined}>{stage.label}</li>{/each}</ol>{/if}
    {#if foe.rival}<p class="fact hot">{copy.rival(foe.rival)}</p>{:else if foe.friend}<p class="fact">{copy.friend(foe.friend)}</p>{/if}

    {#if view.late && view.planned !== undefined && mine}<p class="fact">{(log.occ?.wait ? arena.held : arena.late)(clockLabel(view.planned), clockLabel(mine.start))}</p>{/if}
    {#if shown && !log.mediaDay}<p class="fact seen">{arena.big(poseName(shown).toLowerCase())}</p>{/if}
    {#if jet}<div class="fact jet"><p><b>{jetCopy.title}.</b> {jetLine}</p>{@render chips([...(jet.us ? [{ text: `${us.name} ${signed(-jet.us)}`, bad: true }] : []), ...(jet.them ? [{ text: `${them.name} ${signed(-jet.them)}`, bad: false }] : [])])}</div>{/if}
    {#if log.scout}<p class="fact seen">{copy.scout(log.scout.name)}</p>{/if}
    {#if pushLines.length}
      <section class="cx-panel">
        <header class="cx-head"><h2 class="cx-title">{copy.push}</h2>{@render chips([...(edges.us + scar ? [{ text: `${us.name} ${signed(Math.round((edges.us + scar) * 100) / 100)}`, bad: false }] : []), ...(edges.them ? [{ text: `${them.name} ${signed(edges.them)}`, bad: true }] : [])])}</header>
        <div class="push">{#each [pushLines.filter((line) => !line.foe), pushLines.filter((line) => line.foe)] as side, index}{#if side.length}<ul class:foe={index === 1}>{#each side as line (line.text)}<li>{#if line.kind}<HeatBadge kind={line.kind} {language} />{/if}<span>{line.text}</span></li>{/each}</ul>{/if}{/each}</div>
      </section>
    {/if}

    {#if log.sleep}<p class="fact" role="status">{night.title}: {night[log.sleep.kind].toLowerCase()}.</p>
    {:else if log.eve}
      <section class="cx-panel night">
        <header class="cx-head"><h2 class="cx-title">{night.title}</h2><p class="cx-sub">{kickoff < EARLY_BEFORE ? night.early : night.late}</p></header>
        <div class="options" role="group" aria-label={night.title}>{#each SLEEPS as kind (kind)}<button type="button" class="opt" on:click={() => onSleep(kind)}><b>{night[kind]}</b>{@render chips(nightChips(kind, kickoff))}</button>{/each}</div>
      </section>
    {/if}

    {#if log.arena?.media}<p class="fact" role="status">{arena.done}: {arena.took(poseName(log.arena.media.pose).toLowerCase(), sayDay(TONES.find((item) => item.key === log.arena?.media?.tone)!.text, language).toLowerCase())}.</p>
    {:else if log.mediaDay}
      <section class="cx-panel night">
        <header class="cx-head"><h2 class="cx-title">{pose ? arena.video : arena.photo}</h2><p class="cx-sub">{pose ? 2 : 1} {arena.step}</p></header>
        {#if pose}
          <div class="options" role="group" aria-label={arena.video}>{#each TONES as tone (tone.key)}<button type="button" class="opt" on:click={() => onMedia(tone.key, pose!)}><b>{sayDay(tone.text, language)}</b>{@render chips(gains(MEDIA_TONE[tone.key]))}</button>{/each}</div>
        {:else}
          <div class="options" role="group" aria-label={arena.photo}>{#each POSES as item (item.key)}<button type="button" class="opt" on:click={() => (pose = item.key)}><b>{sayDay(item.text, language)}</b>{@render chips(gains(MEDIA_POSE[item.key]))}</button>{/each}</div>
        {/if}
      </section>
    {/if}
    {#if desk}
      <section class="cx-panel desk-line">
        <header class="cx-head"><h2 class="cx-title">{fanCopy.desk}</h2><p class="cx-sub">{desk.fav ? fanCopy.fav(desk.fav === 'us' ? us.name : them.name) : fanCopy.even}</p></header>
        <dl class="finding">
          {#if desk.form.some(Boolean)}<div><dt>{fanCopy.form}</dt><dd>{desk.form[0]}-{desk.form[1]} x {desk.form[2]}-{desk.form[3]}</dd></div>{/if}
          {#if desk.best}<div><dt>{fanCopy.best}</dt><dd>{getMapName(desk.best[0])} x {getMapName(desk.best[1])}</dd></div>{/if}
          <div><dt>{fanCopy.met}</dt><dd>{desk.met[0] + desk.met[1] ? `${desk.met[0]} x ${desk.met[1]}` : fanCopy.never}</dd></div>
        </dl>
        {#if log.deskLast}<p class="told">{fanCopy.last(log.deskLast.right, log.deskLast.team)}</p>{/if}
      </section>
    {/if}
    {#if log.arena?.sign}<p class="fact" role="status">{fanCopy.queue}: {sayDay(SIGN[log.arena.sign].text, language).toLowerCase()}.</p>
    {:else if log.queue}
      <section class="cx-panel night">
        <header class="cx-head"><h2 class="cx-title">{fanCopy.queue}</h2><p class="cx-sub">{fanCopy.sub}</p></header>
        <div class="options" role="group" aria-label={fanCopy.queue}>{#each SIGN_PICKS as pick (pick)}<button type="button" class="opt" on:click={() => onSign(pick)}><b>{sayDay(SIGN[pick].text, language)}</b>{@render chips(signChips(pick))}</button>{/each}</div>
      </section>
    {/if}
    {#if log.noise}
      {#if log.arena?.noise}<p class="fact" role="status">{arena.noise}: {sayDay(NOISE_PICKS.find((item) => item.key === log.arena?.noise)!.text, language).toLowerCase()}.</p>
      {:else}
        <section class="cx-panel">
          <header class="cx-head"><h2 class="cx-title">{arena.noise}</h2><p class="cx-sub">{sayDay(NOISE_TEXT[log.noise], language)}</p></header>
          <div class="options two" role="group" aria-label={arena.noise}>{#each NOISE_PICKS as item (item.key)}{@const force = NOISE[item.key][log.noise]}<button type="button" class="opt" on:click={() => onNoise(item.key)}><b>{sayDay(item.text, language)}</b>{@render chips([{ text: force ? `${copy.force} ${signed(force)}` : arena.none, bad: force < 0 }])}</button>{/each}</div>
        </section>
      {/if}
    {/if}

    {#if occ}
      <section class="cx-panel occ" class:ours={log.occ?.side === 'us'}>
        <header class="cx-head"><h2 class="cx-title">{occ.title}</h2>{#if picked}<p class="cx-sub">{copy.done}</p>{/if}</header>
        <p class="told">{occ.text}</p>
        {#if picked}
          <p class="result" class:good={log.lucky === true} class:bad={log.lucky === false} role="status"><b>{sayDay(picked.text, language)}.</b> {log.lucky === true ? copy.good : log.lucky === false ? copy.bad : ''}</p>
        {:else if choices.length}
          <div class="options" role="group" aria-label={copy.what}>
            {#each choices as choice (choice.key)}<button type="button" class="opt" on:click={() => onPick(choice.key)}><b>{sayDay(choice.text, language)}</b>{@render chips(chipsOf(choice))}</button>{/each}
          </div>
          <p class="note">{copy.later}</p>
        {/if}
      </section>
    {/if}

    {#if finding || log.tip || log.analyst || hit}
      <section class="cx-panel">
        <header class="cx-head"><h2 class="cx-title">{copy.coach}</h2>{#if hit && hitEdge(hit, log.late)}{@render chips([{ text: `${copy.force} ${signed(hitEdge(hit, log.late))}`, bad: false }])}{/if}</header>
        {#if hit}<p class="result" class:good={hit === 'full'} class:bad={hit === 'miss' || hit === 'changed'} role="status">{copy.hit[hit](them.name)}</p>{/if}
        {#if log.tip}<p class="told">{copy.tip(log.tip)}</p>{:else if log.analyst}<p class="told">{copy.analyst(log.analyst)}</p>{/if}
        {#if finding}<dl class="finding"><div><dt>{copy.strong}</dt><dd>{getMapName(finding.strong)}</dd></div><div><dt>{copy.weak}</dt><dd class="weak">{getMapName(finding.weak)}</dd></div><div><dt>{copy.opener}</dt><dd>{finding.opener}</dd></div></dl>{/if}
      </section>
    {/if}

    <section class="cx-panel">
      <header class="cx-head"><h2 class="cx-title">{act || !asking ? copy.act : asking === 'train' ? copy.skill : asking === 'study' ? copy.which : copy.whom}</h2>{#if asking && !act}<button type="button" class="cx-btn" on:click={() => (asking = null)}>{copy.back}</button>{:else if !act}<p class="cx-sub">{copy.one}</p>{/if}</header>
      {#if result}
        <p class="result" class:good={result.tone === 'good'} class:bad={result.tone === 'bad'} role="status">{result.text}</p>
      {:else if asking === 'train'}
        <div class="skills" role="group" aria-label={copy.skill}>
          {#each skills as skill (skill.key)}<button type="button" class="person skill" on:click={() => train(skill.key)}><b>{sayDay(SKILL_TEXT[skill.key], language)}</b><strong>{skill.value}{#if skill.value < 99}<i aria-hidden="true">›</i><em>{Math.min(99, skill.value + DAY_TRAIN.sharp)}</em>{/if}</strong></button>{/each}
        </div>
      {:else if asking === 'study'}
        <div class="people" role="group" aria-label={copy.which}>
          {#if !log.studied}<button type="button" class="person first" on:click={() => study(them)}><TeamBadge id={them.id} orgId={them.id} name={them.name} size="sm" /><b>{them.name}</b><small>{copy.today}</small></button>{/if}
          {#each others as team (team.id)}<button type="button" class="person" on:click={() => study(team)}><TeamBadge id={team.id} orgId={team.id} name={team.name} size="sm" /><b>{team.name}</b></button>{/each}
        </div>
      {:else if asking === 'talk'}
        <div class="people" role="group" aria-label={copy.whom}>
          {#each mates as mate (mate.id)}
            <button type="button" class="person" on:click={() => talk(mate.id)}><span class="face" aria-hidden="true">{#if mate.photo && !broken[mate.id]}<img src={mate.photo} alt="" on:error={() => (broken = { ...broken, [mate.id]: true })} />{:else}<PlayerIcon nick={mate.nick} />{/if}</span><b>{mate.nick}</b><small>{Math.round(mate.relationship)}</small></button>
          {/each}
        </div>
      {:else}
        <div class="acts">
          {#each ACTS as item (item.kind)}
            <button type="button" class="act" disabled={item.kind === 'study' && Boolean(log.studied) && !others.length} on:click={() => choose(item.kind)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" aria-hidden="true"><path d={item.icon} /></svg><b>{copy[item.kind]}</b>{@render chips(perks[item.kind])}</button>
          {/each}
        </div>
      {/if}
    </section>
    {#if lineups.us.length}
      <section class="lineups" aria-label={`${us.name} x ${them.name}`}>
        {#each [{ team: us, faces: lineups.us, side: 'us' }, { team: them, faces: lineups.them, side: 'them' }] as row (row.side)}
          <ul class:foe={row.side === 'them'} aria-label={row.team.name}>
            {#each row.faces as face (face.id)}
              {@const hit = log.occ?.side === row.side && (log.occ.nick === face.nick || log.occ.sub?.nick === face.nick)}
              {@const out = hit && log.occ?.sub ? log.occ.sub : null}
              <li class:me={face.me} class:hit class:lit={face.fire && !out}>
                {#if !out && face.photo && !broken[face.id]}<img src={face.photo} alt="" decoding="async" on:error={() => (broken = { ...broken, [face.id]: true })} />{:else}<span class="blank" aria-hidden="true"><PlayerIcon nick={out ? out.sub : face.nick} /></span>{/if}
                <b>{out ? out.sub : face.nick}{#if face.fire && !out}&nbsp;<HeatBadge kind="fire" {language} />{/if}</b>{#if out}<small>{copy.inFor(out.nick)}</small>{/if}
              </li>
            {/each}
          </ul>
        {/each}
      </section>
    {/if}
    {#if go}<button type="button" class="cx-cta go" on:click={onGo}>{copy.go}</button>{/if}
  </div>

  <aside class="side" use:moreBelow={{ label: copy.more }}>
    {#if ranking || world}
      <nav class="tabs" aria-label={copy.tabs}>
        <button type="button" aria-pressed={tab === 'games'} on:click={() => (tab = 'games')}>{copy.games}</button>
        {#if ranking}<button type="button" aria-pressed={tab === 'ranking'} on:click={() => (tab = 'ranking')}>{copy.ranking}</button>{/if}
        {#if world}<button type="button" aria-pressed={tab === 'world'} on:click={() => (tab = 'world')}>{copy.world}</button>{/if}
      </nav>
    {/if}
    {#if tab === 'ranking' && ranking}{@render ranking()}
    {:else if tab === 'world' && world}{@render world()}
    {:else}
      <section class="cx-panel games">
        <header class="cx-head"><h2 class="cx-title">{copy.games}</h2></header>
        <ol>
          {#each hours as hour (hour.start)}
            <li class:past={hour.start < (mine?.start ?? 0)} class:mine={hour.start === mine?.start}>
              <time>{clockLabel(hour.start)}</time>
              <div>
                {#each hour.games as game (game.id)}
                  {@const a = seat(game.series.teamA)}
                  {@const b = seat(game.series.teamB)}
                  <button type="button" class="game" class:me={game.mine} class:next={game.status === 'next'} disabled={game.status === 'next'} on:click={() => onGame(game.id)}>
                    <span class="team"><TeamBadge id={a.id} orgId={a.id} name={a.name} size="sm" /><b class:won={game.status === 'done' && game.series.winnerId === game.series.teamA.id}>{a.name}</b></span>
                    <span class="score">{#if game.status === 'next'}<i>x</i>{:else}{game.series.scoreA}<i>x</i>{game.series.scoreB}{/if}<small class:live={game.status === 'live'}>{game.status === 'next' ? (game.mine ? copy.yours : copy.soon) : game.status === 'live' ? copy.live : copy.over}</small></span>
                    <span class="team right"><b class:won={game.status === 'done' && game.series.winnerId === game.series.teamB.id}>{b.name}</b><TeamBadge id={b.id} orgId={b.id} name={b.name} size="sm" /></span>
                  </button>
                {/each}
              </div>
            </li>
          {/each}
        </ol>
      </section>
      <EventHeadlines items={news} {us} {teamId} {language} />
    {/if}
  </aside>
</section>

<style>
  .day { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 10px; height: 100%; min-height: 0; }
  .main { --more-bottom: 68px; }
  .main, .side { display: flex; flex-direction: column; gap: 10px; min-width: 0; min-height: 0; overflow-y: auto; }
  .match { display: grid; flex: none; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 18px 12px 16px; border: 1px solid var(--line); background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 14%, var(--surface)), var(--surface) 45%, var(--surface) 55%, color-mix(in srgb, var(--accent-2) 14%, var(--surface))); }
  .club { display: grid; justify-items: center; gap: 8px; min-width: 0; text-align: center; }
  .club :global(.team-badge) { width: 72px; height: 72px; }
  .club b { max-width: 100%; font: 800 22px/1 var(--display); text-transform: uppercase; overflow-wrap: anywhere; }
  .when { display: grid; justify-items: center; gap: 4px; text-align: center; }
  .jet { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; } .jet p { flex: 1 1 220px; margin: 0; }
  .when small { color: var(--muted); font: 700 13px/1.2 var(--body); }
  .when strong { font: 900 64px/.86 var(--display); font-variant-numeric: tabular-nums; }
  .when span { font: 700 14px/1.2 var(--body); }
  .fact { flex: none; margin: 0; padding: 9px 12px; border: 1px solid var(--line); background: var(--surface); font: 600 14px/1.35 var(--body); }
  .fact.hot { border-color: color-mix(in srgb, var(--accent-2) 55%, var(--line)); color: var(--accent-2); }
  .fact.seen { border-color: color-mix(in srgb, var(--gold, #d9a441) 60%, var(--line)); }
  .push { display: flex; gap: 8px 20px; padding: 10px 12px 12px; }
  .push ul { display: grid; flex: 1 1 0; align-content: start; gap: 6px; min-width: 0; margin: 0; padding: 0; list-style: none; }
  .push ul.foe { flex-grow: .7; color: var(--accent-2); }
  .push li { display: flex; align-items: baseline; gap: 7px; min-width: 0; padding: 0; border: 0; font: 600 14px/1.35 var(--body); }
  .push li :global(.heat) { align-self: center; }
  .main > .cx-panel { flex: none; }
  .occ.ours { border-color: color-mix(in srgb, var(--accent-2) 55%, var(--line)); }
  .told { margin: 0; padding: 12px 12px 2px; font: 600 16px/1.4 var(--body); }
  .occ:not(.ours) .told { padding-bottom: 12px; }
  .options, .acts { display: grid; gap: 8px; padding: 10px 12px 12px; }
  .options { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .options.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .acts { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .skills { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding: 10px 12px 12px; }
  .skill strong i { margin: 0 5px; color: var(--muted); font-style: normal; } .skill strong em { color: var(--accent); font-style: normal; }
  .skill { justify-content: space-between; } .skill strong { font: 900 22px/1 var(--display); font-variant-numeric: tabular-nums; }
  .body { display: grid; flex: none; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; border: 1px solid var(--line); background: var(--surface); }
  .body.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .body > div { display: grid; align-content: start; gap: 6px; min-width: 0; padding: 9px 12px 10px; } .body > div + div { border-left: 1px solid var(--line); }
  .body dt { color: var(--muted); font: 600 13px/1.2 var(--body); }
  .body dd { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; min-height: 26px; margin: 0; font: 600 13px/1.2 var(--body); }
  .body strong { font: 900 28px/.92 var(--display); font-variant-numeric: tabular-nums; } .body dd b { font: 800 22px/1.18 var(--display); text-transform: uppercase; }
  .body small { color: var(--accent-2); font: 700 13px/1.2 var(--body); } .body small.plain { color: var(--muted); }
  .bar { display: block; height: 6px; background: var(--surface-2); } .bar i { display: block; height: 100%; background: var(--accent); transition: width 240ms ease-out; }
  .warm .bar i { background: var(--warn, #e0a030); } .bad > .bar i { background: var(--accent-2); } .body .bad strong, .body .bad b { color: var(--accent-2); }
  .opt, .act, .person { min-width: 0; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms ease-out; }
  .opt { display: grid; align-content: space-between; gap: 10px; min-height: 84px; padding: 10px; }
  .opt b, .act b { font: 700 15px/1.25 var(--body); }
  .act { display: flex; flex-direction: column; gap: 7px; min-height: 112px; padding: 10px; }
  .act .chips { margin-top: auto; }
  .act svg { color: var(--accent); }
  .opt:active, .act:active, .person:active { transform: scale(.98); }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chips i { padding: 3px 6px; background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent); font: 700 12px/1.2 var(--body); font-style: normal; }
  .chips i.bad { background: color-mix(in srgb, var(--accent-2) 15%, transparent); color: var(--accent-2); }
  .note { margin: 0; padding: 0 12px 12px; color: var(--muted); font: 500 13px/1.4 var(--body); }
  .result { margin: 0; padding: 12px; font: 600 16px/1.4 var(--body); }
  .result.good { color: var(--accent); } .result.bad { color: var(--accent-2); }
  .people { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; padding: 10px 12px 12px; }
  .person { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 4px 10px; }
  .person.first { border-color: var(--accent); }
  .person b { flex: 1 1 0; min-width: 0; overflow: hidden; font: 700 15px/1.2 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .person small { color: var(--muted); font: 600 13px/1 var(--body); }
  .person :global(.team-badge), .face { flex: none; width: 28px; height: 28px; }
  .face { display: grid; place-items: center; overflow: hidden; background: var(--surface); }
  .face img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .finding { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; }
  .finding div { padding: 10px 12px; } .finding div + div { border-left: 1px solid var(--line); }
  .finding dt { color: var(--muted); font: 600 13px/1.3 var(--body); }
  .finding dd { margin: 3px 0 0; font: 800 20px/1.1 var(--display); overflow-wrap: anywhere; }
  .finding .weak { color: var(--accent); }
  .go { position: sticky; bottom: 0; z-index: 2; flex: none; width: 100%; min-height: 60px; margin-top: auto; box-shadow: 0 0 0 6px var(--bg); }
  .main { scrollbar-width: thin; }
  .lineups { display: grid; flex: 1 1 0; grid-template-rows: repeat(2, minmax(104px, 1fr)); gap: 6px; min-height: 214px; max-height: 420px; }
  .lineups ul { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; min-height: 0; margin: 0; padding: 0; list-style: none; }
  .lineups li { position: relative; display: flex; flex-direction: column; justify-content: flex-end; min-width: 0; min-height: 0; overflow: hidden; border: 1px solid var(--line); border-bottom: 3px solid color-mix(in srgb, var(--accent) 55%, var(--line)); background: linear-gradient(color-mix(in srgb, var(--accent) 5%, var(--surface)), color-mix(in srgb, var(--accent) 16%, var(--surface))); }
  .lineups .foe li { border-bottom-color: color-mix(in srgb, var(--accent-2) 55%, var(--line)); background: linear-gradient(color-mix(in srgb, var(--accent-2) 5%, var(--surface)), color-mix(in srgb, var(--accent-2) 16%, var(--surface))); }
  .lineups img, .lineups .blank { position: absolute; inset: 0 0 24px; width: 100%; height: calc(100% - 24px); object-fit: cover; object-position: 50% 8%; }
  .lineups .blank { display: grid; place-items: center; color: var(--muted); }
  .lineups .blank :global(svg) { width: auto; height: 74%; }
  .lineups b { position: relative; padding: 5px 4px; overflow: hidden; background: var(--surface); font: 700 13px/1.1 var(--body); text-align: center; text-overflow: ellipsis; white-space: nowrap; }
  .lineups small { position: relative; padding: 0 4px 4px; overflow: hidden; background: var(--surface); color: var(--accent-2); font: 600 11.5px/1.1 var(--body); text-align: center; text-overflow: ellipsis; white-space: nowrap; }
  .lineups li.me b { color: var(--accent); }
  .lineups li.lit { border-color: color-mix(in srgb, var(--gold, #d9a441) 70%, var(--line)); }
  .lineups li.hit { border-color: var(--accent-2); }

  .tabs { display: grid; flex: none; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: 6px; }
  .tabs button { min-height: 42px; border: 1px solid var(--line); background: var(--surface); color: var(--muted); font: 700 14px/1.1 var(--body); cursor: pointer; }
  .tabs button[aria-pressed='true'] { border-color: var(--accent); color: var(--text); }
  .act:disabled { border-style: dashed; color: var(--muted); cursor: default; }
  .stages { display: grid; flex: none; grid-auto-columns: minmax(0, 1fr); grid-auto-flow: column; gap: 4px; }
  .stages li { display: block; padding: 8px 4px; border: 0; border-top: 3px solid var(--line); color: var(--muted); font: 700 13px/1.1 var(--body); text-align: center; }
  .stages li.done { border-color: var(--muted); } .stages li.now { border-color: var(--accent); color: var(--text); }
  ol { margin: 0; padding: 0; list-style: none; }
  li { display: grid; grid-template-columns: 62px minmax(0, 1fr); }
  li + li { border-top: 1px solid var(--line); }
  time { padding: 17px 0 0 12px; font: 800 20px/1 var(--display); font-variant-numeric: tabular-nums; }
  li.past time { color: var(--muted); } li.mine time { color: var(--accent); }
  li > div { display: grid; gap: 6px; padding: 6px 10px 6px 0; }
  .game { display: grid; grid-template-columns: minmax(0, 1fr) 84px minmax(0, 1fr); align-items: center; gap: 6px; width: 100%; min-height: 48px; padding: 4px 8px; border: 1px solid color-mix(in srgb, var(--muted) 45%, var(--line)); background: var(--surface-2); color: var(--text); cursor: pointer; }
  .game.next { border-color: var(--line); background: transparent; cursor: default; opacity: 1; }
  .game.me { border-color: var(--accent); }
  .team { display: flex; align-items: center; gap: 7px; min-width: 0; } .team.right { justify-content: flex-end; }
  .team :global(.team-badge) { flex: none; width: 26px; height: 26px; }
  .team b { min-width: 0; overflow: hidden; color: var(--muted); font: 700 14px/1.2 var(--body); text-overflow: ellipsis; white-space: nowrap; }
  .team b.won, .me .team b, .next .team b { color: var(--text); }
  .score { font: 900 22px/1 var(--display); font-variant-numeric: tabular-nums; text-align: center; }
  .score i { margin: 0 4px; color: var(--muted); font: 600 14px/1 var(--display); }
  .score small { display: block; margin-top: 2px; color: var(--muted); font: 600 11.5px/1.1 var(--body); } .score small.live { color: var(--accent-2); }

  @media (max-width: 1239px) { .lineups { flex: none; height: 260px; } .day { grid-template-columns: minmax(0, 1fr); height: auto; } .main, .side { overflow: visible; } }
  @media (min-width: 1240px) and (max-height: 829px) { .main { gap: 8px; } .go { min-height: 52px; } .told { padding-top: 9px; } .opt { min-height: 72px; } .match { padding: 8px 12px; } .club :global(.team-badge) { width: 52px; height: 52px; } .when strong { font-size: 48px; } .act { min-height: 98px; } }
  @media (max-width: 760px) {
    .day { display: block; height: 100%; overflow-y: auto; }
    .side { margin-top: 8px; } .main { gap: 8px; }
    .match { gap: 6px; padding: 12px 8px; } .club :global(.team-badge) { width: 52px; height: 52px; } .club b { font-size: 17px; } .when strong { font-size: 46px; } .when span { font-size: 13px; }
    .lineups { grid-template-rows: repeat(2, minmax(0, 1fr)); height: 190px; min-height: 0; gap: 4px; } .lineups ul { gap: 4px; } .lineups b { padding: 4px 2px; font-size: 12px; } .lineups img, .lineups .blank { inset-block-end: 22px; height: calc(100% - 22px); }
    .options { grid-template-columns: minmax(0, 1fr); } .opt { min-height: 60px; gap: 6px; } .night .options { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .acts { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; } .act { grid-column: span 2; } .act:nth-child(n + 4) { grid-column: span 3; min-height: 88px; }
    .skills { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .body > div { padding: 8px 8px 9px; } .body dd { display: grid; align-content: start; min-height: 44px; }
    .people { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    li { grid-template-columns: 52px minmax(0, 1fr); } time { padding-left: 8px; font-size: 18px; } li > div { padding-right: 6px; }
    .game { grid-template-columns: minmax(0, 1fr) 62px minmax(0, 1fr); padding: 4px 6px; } .team { gap: 5px; } .team b { font-size: 13px; }
  }
  @media (hover: hover) and (pointer: fine) { .opt:hover, .act:hover, .person:hover, .game:hover:not(:disabled) { border-color: var(--accent); } }
  @media (prefers-reduced-motion: reduce) { .opt, .act, .person { transition: none; } .opt:active, .act:active, .person:active { transform: none; } }
</style>
