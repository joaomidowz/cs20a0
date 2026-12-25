// src/lib/game/playerCareer/callStory.ts
// O round seu que vira assunto depois do campeonato: o clutch que você ganhou, o risco que deu certo ou o erro num round
// que decidia. Só fato do jogo. A entrevista, a conversa com o time e a live puxam daqui, uma vez cada.
import { MAP_NAMES } from '../maps';
import type { Language, MapId } from '../types';
import type { ReadQuality } from './decisions';
import type { PlayerCareerState } from './engine';
import type { MomentFacts } from './midround/facts';
import { partsOf } from './midround/generator';

export type StoryKind = 'lance' | 'risco' | 'erro';
export type StoryPlace = 'press' | 'talk' | 'stream';
export interface CallStory {
  /** temporada:índice do campeonato. */
  key: string;
  kind: StoryKind;
  map: string;
  round: number;
  /** "1x3": quantos vivos de cada lado quando você escolheu. */
  alive: string;
  team: string;
  /** Onde já virou assunto. */
  told?: StoryPlace[];
}

const RISKS = new Set(['arrisca', 'repick', 'pick', 'sozinho', 'atras']);
const WORTH: Record<StoryKind, number> = { lance: 3, risco: 1, erro: 2 };

export interface StoryCall {
  key: string;
  situationId: string;
  choice: number;
  facts: Pick<MomentFacts, 'us' | 'them' | 'alive' | 'kind'>;
  won: boolean;
  quality: ReadQuality;
  /** Round que decidia o mapa. */
  deciding: boolean;
  mapId: string | undefined;
  round: number;
  team: string;
}

/** Este round rende assunto? */
export function storyOf(call: StoryCall): CallStory | null {
  const { facts, won, quality, deciding } = call;
  if (facts.kind === 'buy' || !facts.alive) return null;
  const move = partsOf(call.situationId)?.moves.split('+')[call.choice]?.split('@')[0] ?? '';
  const kind: StoryKind | null = facts.us === 1 && facts.them >= 2 && won ? 'lance'
    : deciding && !won && quality === 'bad' ? 'erro'
      : deciding && won && RISKS.has(move) ? 'risco' : null;
  if (!kind) return null;
  return { key: call.key, kind, map: call.mapId ? MAP_NAMES[call.mapId as MapId] ?? call.mapId : '', round: call.round, alive: `${facts.us}x${facts.them}`, team: call.team };
}

/** Fica o mais forte do campeonato: clutch com mais gente contra ganha dos outros. */
export function betterStory(now: CallStory | undefined, next: CallStory | null): CallStory | undefined {
  if (!next || !next.map) return now;
  if (!now || now.key !== next.key) return next;
  const worth = (story: CallStory) => WORTH[story.kind] * 10 + (story.kind === 'lance' ? Number(story.alive.split('x')[1]) : 0);
  return worth(next) > worth(now) ? next : now;
}

/** O assunto deste campeonato, se ainda não foi usado neste lugar. */
export function storyFor(state: PlayerCareerState, place: StoryPlace, key?: string): CallStory | null {
  const story = state.calls?.story;
  return story && (!key || story.key === key) && !story.told?.includes(place) ? story : null;
}

export const tellStory = (state: PlayerCareerState, place: StoryPlace): PlayerCareerState => {
  const story = state.calls?.story;
  return story ? { ...state, calls: { ...state.calls, story: { ...story, told: [...(story.told ?? []), place] } } } : state;
};

export const fillStory = (text: string, story: Pick<CallStory, 'map' | 'round' | 'alive' | 'team'>, who = ''): string =>
  text.replace(/\{(map|round|alive|team|who)\}/g, (_, slot: 'map' | 'round' | 'alive' | 'team' | 'who') => (slot === 'who' ? who : String(story[slot])));

/** Quem do time puxa o assunto: conta o que a pessoa quer, sem fala entre aspas. */
export const TALK_LINES: Record<Language, Record<StoryKind, string[]>> = {
  'pt-BR': {
    lance: ['{who} abriu a demo no round {round} da {map} e quer entender o seu {alive}.', '{who} parou a demo no {alive} da {map} e quer treinar essa situação com o time.', '{who} quer saber o que você ouviu antes de ganhar o {alive} na {map}.'],
    risco: ['{who} viu o risco que você tomou no round {round} da {map}. Deu certo, e o assunto é quando repetir.', '{who} quer transformar aquele lance do round {round} da {map} em jogada do time.'],
    erro: ['{who} parou a demo no round {round} da {map}. O round decidia, e a sua escolha não ajudou.', '{who} quer rever com você o {alive} perdido na {map}, contra {team}.', '{who} separou o round {round} da {map} para vocês olharem juntos.']
  },
  en: {
    lance: ['{who} has the demo open on round {round} of {map} and wants to understand your {alive}.', '{who} paused the demo on your {alive} on {map} and wants to practice that spot with the team.', '{who} wants to know what you heard before winning the {alive} on {map}.'],
    risco: ['{who} saw the risk you took on round {round} of {map}. It worked, and now the question is when to do it again.', '{who} wants to turn that round {round} play on {map} into a team play.'],
    erro: ['{who} paused the demo on round {round} of {map}. It was a deciding round, and your choice did not help.', '{who} wants to go over the {alive} you lost on {map} against {team}.', '{who} picked round {round} of {map} for you two to review.']
  },
  es: {
    lance: ['{who} abrió la demo en la ronda {round} de {map} y quiere entender tu {alive}.', '{who} paró la demo en tu {alive} de {map} y quiere entrenar esa situación con el equipo.', '{who} quiere saber qué escuchaste antes de ganar el {alive} en {map}.'],
    risco: ['{who} vio el riesgo que tomaste en la ronda {round} de {map}. Salió bien, y ahora el tema es cuándo repetirlo.', '{who} quiere convertir esa jugada de la ronda {round} de {map} en una jugada del equipo.'],
    erro: ['{who} paró la demo en la ronda {round} de {map}. Era una ronda decisiva, y tu elección no ayudó.', '{who} quiere revisar contigo el {alive} perdido en {map}, contra {team}.', '{who} separó la ronda {round} de {map} para verla juntos.']
  }
};

type AnswerKey = 'ouvir' | 'propor' | 'firme';
/** `boa`: lance ou risco que deu certo. `ruim`: o erro. */
export const TALK_ANSWERS: Record<Language, Record<'boa' | 'ruim', Record<AnswerKey, string[]>>> = {
  'pt-BR': {
    boa: { ouvir: ['Explicar o que você viu', 'Dizer que a info do time ajudou'], propor: ['Treinar essa situação com o time', 'Montar uma jogada em cima disso'], firme: ['Dizer que foi leitura sua', 'Pedir mais liberdade para arriscar'] },
    ruim: { ouvir: ['Assumir o erro', 'Ouvir o que daria para fazer'], propor: ['Repetir o round no treino', 'Combinar a call para a próxima'], firme: ['Dizer que faria de novo', 'Dizer que faltou apoio'] }
  },
  en: {
    boa: { ouvir: ['Explain what you saw', "Say the team's info helped"], propor: ['Practice that spot with the team', 'Build a play around it'], firme: ['Say it was your read', 'Ask for more freedom to take risks'] },
    ruim: { ouvir: ['Own the mistake', 'Listen to what could be done'], propor: ['Replay the round in practice', 'Agree on the call for next time'], firme: ["Say you'd do it again", 'Say you had no support'] }
  },
  es: {
    boa: { ouvir: ['Explicar lo que viste', 'Decir que la info del equipo ayudó'], propor: ['Entrenar esa situación con el equipo', 'Armar una jugada a partir de eso'], firme: ['Decir que fue lectura tuya', 'Pedir más libertad para arriesgar'] },
    ruim: { ouvir: ['Asumir el error', 'Escuchar qué se podía hacer'], propor: ['Repetir la ronda en el entrenamiento', 'Acordar la call para la próxima'], firme: ['Decir que lo harías de nuevo', 'Decir que faltó apoyo'] }
  }
};

export const STREAM_LINES: Record<Language, Record<StoryKind, string[]>> = {
  'pt-BR': {
    lance: ['O chat só queria falar do {alive} na {map}.', 'O clipe do {alive} na {map} rodou a live inteira.'],
    risco: ['O chat pediu para você explicar o risco do round {round} da {map}.'],
    erro: ['O chat não perdoou o round {round} da {map}, e você entrou na brincadeira.']
  },
  en: {
    lance: ['Chat only wanted to talk about the {alive} on {map}.', 'The {alive} clip from {map} played all stream long.'],
    risco: ['Chat asked you to explain the risk on round {round} of {map}.'],
    erro: ['Chat did not let round {round} of {map} go, and you played along.']
  },
  es: {
    lance: ['El chat solo quería hablar del {alive} en {map}.', 'El clip del {alive} en {map} se vio todo el stream.'],
    risco: ['El chat te pidió explicar el riesgo de la ronda {round} de {map}.'],
    erro: ['El chat no perdonó la ronda {round} de {map}, y te sumaste a la broma.']
  }
};
