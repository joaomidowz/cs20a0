// src/lib/game/playerCareer/midround/tactics.ts
// A tática dentro do round. O time chama uma jogada do caderno (playbook.ts) e a tela só diz o nome dela: a sua parte está
// entre as opções, junto com a parte de outra jogada e com sair da call. Quem estudou lembra. Aqui também moram a call do
// IGL antes do round e a conversa do intervalo. A tática nunca muda quem ganha sozinha: ela muda o quanto a escolha pesa.
import { createSeededRng } from '../../simulation';
import type { ClutchIntent, Language, MapId, MapSide } from '../../types';
import type { ClutchAlternative, ClutchSituation } from '../decisions';
import type { PlayerRole } from '../engine';
import type { TacticView } from '../playbook';
import type { MomentFacts } from './facts';
import { fill, LANG, partsOf } from './generator';
import type { Say } from './moves';
import type { CallProfile } from './odds';
import type { Nade, Scene } from './scene';

/** O caderno do time, do jeito que a mesa do mapa usa. */
export interface TacticBook {
  /** As táticas deste mapa e lado, com a parte da sua função. */
  views(map: MapId, side: MapSide): TacticView[];
  /** A call do time (ou a que o IGL escolheu). */
  call(map: MapId, side: MapSide, salt: string, id?: string): TacticView | null;
  /** O time usou a tática neste round. */
  used(id: string, won: boolean, match: string, round: number): void;
  /** Você decorou jogadas deste rival quando jogava lá. */
  knows(rivalId: string): boolean;
}

/** O que a escolha muda fora da chance do round. */
export type TacticEffect = { kind: 'call' | 'prefer'; id: string };

const isPart = (move: string) => move.startsWith('parte@');
const LEAVES = new Set(['sozinho', 'atras']);
/** A jogada escolhida numa situação de tática: seguiu a call, saiu dela, ou outra coisa. */
export function tacticChoice(situationId: string, choice: number): 'seguiu' | 'saiu' | null {
  const parts = partsOf(situationId);
  const move = parts?.adversity === 'tatica' ? parts.moves.split('+')[choice] ?? '' : '';
  return isPart(move) ? 'seguiu' : LEAVES.has(move) ? 'saiu' : null;
}

const T_SAYS: Say[] = [
  ['Chamaram {tac}. Qual é a sua parte?', 'The call is {tac}. What is your job?', 'La call es {tac}. ¿Cuál es tu parte?'],
  ['A call é {tac}, e você está {p:em}.', 'The call is {tac}, and you are {p:em}.', 'La call es {tac}, y estás {p:em}.'],
  ['{tac}, faltam {l} segundos. O que você faz?', '{tac}, {l} seconds left. What do you do?', '{tac}, quedan {l} segundos. ¿Qué haces?']
];
const CT_SAYS: Say[] = [
  ['Combinaram {tac}. Qual é a sua parte?', 'The setup is {tac}. What is your job?', 'La defensa es {tac}. ¿Cuál es tu parte?'],
  ['O combinado é {tac}, e você está {p:em}.', 'The setup is {tac}, and you are {p:em}.', 'Lo hablado es {tac}, y estás {p:em}.'],
  ['Round {r}, {tac}. O que você faz?', 'Round {r}, {tac}. What do you do?', 'Ronda {r}, {tac}. ¿Qué haces?']
];
const SWAPPED: Say = ['O coach trocou no intervalo. Agora é {tac}.', 'The coach switched it at the half. Now it is {tac}.', 'El coach cambió en el descanso. Ahora es {tac}.'];
const ENTRY: Say = ['A call é {tac}, mas o entry caiu.', 'The call is {tac}, but the entry is down.', 'La call es {tac}, pero cayó el entry.'];
const FEWER: Say = ['A call é {tac}, mas já são {u} contra {v}.', 'The call is {tac}, but it is already {u} against {v}.', 'La call es {tac}, pero ya son {u} contra {v}.'];

const OUT: Record<'sozinho' | 'atras' | 'cancela', { type: 'gamble' | 'read' | 'team'; intent: ClutchIntent; say: [Say, Say]; order?: Say }> = {
  sozinho: { type: 'gamble', intent: 'kill', say: [['Largar a call e pickar {e:em}', 'Leave the call and peek {e}', 'Dejar la call y pickear {e}'], ['Sair do combinado e pickar {e:em}', 'Leave the setup and peek {e}', 'Salir de lo hablado y pickear {e}']] },
  atras: { type: 'read', intent: 'kill', say: [['Ficar para trás e pegar a rotação', 'Stay behind and catch the rotation', 'Quedarte atrás y cazar la rotación'], ['Sair do combinado e buscar info', 'Leave the setup and look for info', 'Salir de lo hablado y buscar info']] },
  cancela: { type: 'team', intent: 'support', say: [['Pedir para segurar e mudar a call', 'Ask to hold and change the call', 'Pedir que frenen y cambien la call'], ['Pedir para o time se arrumar de novo', 'Ask the team to set up again', 'Pedir que el equipo se rearme']], order: ['Cancelar e mudar a call', 'Cancel it and change the call', 'Cancelar y cambiar la call'] }
};

const WHY = {
  known: ['O time tem essa jogada decorada', 'The team knows this play by heart', 'El equipo se sabe esa jugada de memoria'],
  trained: ['O time já treinou essa jogada', 'The team has practiced this play', 'El equipo ya entrenó esa jugada'],
  fresh: ['A jogada ainda é nova para o time', 'The play is still new to the team', 'La jugada todavía es nueva para el equipo'],
  studied: ['Era a sua parte, e você sabia', 'It was your job, and you knew it', 'Era tu parte, y la sabías'],
  mine: ['Era a sua parte na jogada', 'It was your job in the play', 'Era tu parte en la jugada'],
  burned: ['Eles já conheciam essa jogada', 'They already knew this play', 'Ya conocían esa jugada'],
  broken: ['A jogada tinha perdido gente', 'The play had already lost people', 'La jugada ya había perdido gente'],
  other: ['Essa era a sua parte em {tac}', 'That was your job in {tac}', 'Esa era tu parte en {tac}'],
  hot: ['Você estava quente, e deu para ir sozinho', 'You were hot enough to go alone', 'Estabas encendido y podías ir solo'],
  read: ['Você já sabia por onde eles iam', 'You already knew where they would go', 'Ya sabías por dónde iban'],
  alone: ['O time foi para um lado e você para o outro', 'The team went one way and you went the other', 'El equipo fue para un lado y tú para el otro'],
  dead: ['A jogada não servia mais', 'The play was no longer good', 'La jugada ya no servía'],
  fine: ['A jogada ainda estava de pé', 'The play was still on', 'La jugada seguía en pie'],
  cheap: ['Pedia pouca granada, e o dinheiro era curto', 'It needed few grenades, and money was tight', 'Pedía pocas granadas, y había poco dinero'],
  costly: ['Faltava dinheiro para as granadas dela', 'There was no money for its grenades', 'Faltaba dinero para sus granadas'],
  loaded: ['Vocês tinham granada para a jogada inteira', 'You had the grenades for the whole play', 'Tenían granadas para toda la jugada'],
  worked: ['Ela já entrou neste mapa', 'It already worked on this map', 'Ya funcionó en este mapa'],
  failed: ['Ela já falhou neste mapa', 'It already failed on this map', 'Ya falló en este mapa'],
  slide: ['O time vinha caindo em sequência', 'The team was on a losing run', 'El equipo venía perdiendo seguido'],
  calmed: ['O time não estava nervoso', 'The team was not shaken', 'El equipo no estaba nervioso'],
  heard: ['O time escuta você', 'The team listens to you', 'El equipo te escucha'],
  deaf: ['Cobrar um time que ainda se conhece pesa', 'Pushing a team that is still bonding hurts', 'Exigirle a un equipo que recién se conoce pesa'],
  broke: ['O que vocês tinham não estava entrando', 'What you had was not working', 'Lo que tenían no funcionaba'],
  close: ['O placar não pedia tanto', 'The score did not ask for that much', 'El marcador no pedía tanto']
} satisfies Record<string, Say>;

const BIG = 0.08;
const SMALL = 0.05;
/** Seguir a call certa rende mais na média; lembrar da parte errada custa. */
const PART_EDGE = 0.1;
const WRONG_PART = -0.22;
/** Sair da call sem nada no round que peça isso: nem a estrela paga essa conta. */
const NO_REASON = -0.32;
/** Quanto o domínio do time faz a escolha certa pesar, e quanto muda a chance de ela sair na hora. */
export const LEVEL_BOOST = { nova: { impact: 1, timing: -0.05 }, treinada: { impact: 1.06, timing: 0 }, decorada: { impact: 1.12, timing: 0.03 } } as const;
export const IGL_BOOST = 1.2;
const PART_TIMING = { nova: 0, treinada: 0.03, decorada: 0.06 } as const;

const boostOf = (view: TacticView, igl: boolean) => ({
  impact: view.burned ? 1 : igl && view.level === 'decorada' ? IGL_BOOST : LEVEL_BOOST[view.level].impact,
  timing: LEVEL_BOOST[view.level].timing + PART_TIMING[view.partLevel]
});

/** As granadas que a sua parte pede: sem elas na mão, a opção seria mentira. */
function canDo(part: string, scene: Scene): boolean {
  const has = (nade: Nade) => scene.mine.includes(nade);
  if (/smok/i.test(part) && !has('S')) return false;
  if (/bang/i.test(part) && !has('F')) return false;
  if (/molo/i.test(part) && !has('M')) return false;
  return !/flash/i.test(part) || scene.team.includes('F');
}
const intentOf = (part: string): ClutchIntent =>
  /^(Abrir|Entrar|Sair|Pular|Pickar|Brigar|Avançar|Correr|Cruzar)/.test(part) ? 'kill' : /^(Cravar|Segurar|Ficar|Esperar|Cobrir|Cuidar)/.test(part) ? 'hold' : 'support';

export interface TacticInput {
  role: PlayerRole;
  view: TacticView;
  views: TacticView[];
  facts: MomentFacts;
  scene: Scene;
  language: Language;
  seed: string;
  used: readonly string[];
  me: CallProfile;
  /** Nível médio deles. */
  theirs: number;
  /** O coach trocou a jogada no intervalo e esta é a primeira vez dela. */
  swapped: boolean;
  /** Você jogou neste rival e lembra das jogadas dele. */
  knows: boolean;
}

/** Dá para perguntar da tática neste instante? Vivo, sem C4 no chão, com time e tempo para a jogada. */
export const tacticFits = (facts: MomentFacts): boolean =>
  Boolean(facts.scene?.place) && facts.alive && !facts.planted && (facts.kind === 'open' || facts.kind === 'mid') && facts.us >= 3 && facts.left >= 45;

/** Você tem mão para largar a call agora: é estrela perto deles, e está quente no mapa ou no round. */
export const isHot = (me: CallProfile, facts: MomentFacts, theirs: number): boolean =>
  (facts.awp ? me.awp : me.aim) >= theirs + 5 && (facts.myKills >= 1 || (facts.myPace ?? 0) >= 0.85);

export function tacticSituation(input: TacticInput, attempt = 0): ClutchSituation | null {
  const { role, view, facts, scene, language, seed, used, me } = input;
  const lang = LANG[language];
  const part = view.part['pt-BR'];
  if (!canDo(part, scene)) return null;
  const igl = role === 'igl';
  const context = { f: facts, s: scene, igl };
  const { tactic } = view;
  const fewer = facts.us < facts.them;
  const broken = facts.entryDown || fewer;
  const why = (key: keyof typeof WHY, name = tactic.name[language]) => WHY[key][lang].replace('{tac}', name);
  const say = (template: Say) => fill(template[lang], context, language, '', null, { tac: tactic.name[language] });
  const dice = createSeededRng(`${seed}:tactic:${attempt}`);

  const plain = facts.side === 't' ? T_SAYS : CT_SAYS;
  const last = [...used].reverse().find((id) => partsOf(id)?.adversity === 'tatica');
  const open = plain.map((_, index) => index).filter((index) => say(plain[index]) !== null && !(last && partsOf(last)!.phrase === String(index)));
  const phrase = input.swapped ? 's' : fewer ? 'f' : facts.entryDown ? 'e' : String(open[Math.floor(createSeededRng(`${seed}:tactic:say`)() * open.length)] ?? 0);
  const text = say(phrase === 's' ? SWAPPED : phrase === 'f' ? FEWER : phrase === 'e' ? ENTRY : plain[Number(phrase)]);
  if (!text) return null;

  const rows: Array<{ id: string; alternative: ClutchAlternative }> = [];
  const factors = [
    view.burned ? { value: -BIG, text: why('burned') } : view.level === 'decorada' ? { value: BIG, text: why('known') } : view.level === 'nova' ? { value: -SMALL, text: why('fresh') } : null,
    { value: SMALL, text: why(view.partLevel === 'nova' ? 'mine' : 'studied') },
    broken ? { value: -BIG, text: why('broken') } : null
  ].flatMap((factor) => factor ?? []);
  rows.push({ id: `parte@${tactic.id}`, alternative: { text: view.part[language], profile: 'team', intent: intentOf(part), factors, offset: PART_EDGE, boost: boostOf(view, igl) } });

  // A parte de outra jogada do mesmo lado: só quem estudou sabe que não é a de agora.
  const others = input.views.filter((other) => other.tactic.id !== tactic.id && other.part['pt-BR'] !== part && canDo(other.part['pt-BR'], scene));
  const other = others[Math.floor(dice() * others.length)];
  const leaving: Array<keyof typeof OUT> = facts.left >= 25 ? ['sozinho', 'atras', 'cancela'] : ['sozinho', 'cancela'];
  // Com a jogada quebrada, mudar a call entra quase sempre; inteira, quase nunca.
  const outs = leaving.map((id) => ({ id, at: dice() * (id === 'cancela' ? (broken || view.burned ? 3 : 0.5) : 1) })).sort((left, right) => right.at - left.at).map(({ id }) => id);
  if (other) rows.push({ id: `outra@${other.tactic.id}`, alternative: { text: other.part[language], profile: 'team', intent: intentOf(other.part['pt-BR']), factors: [{ value: -BIG, text: why('other', other.tactic.name[language]) }], offset: WRONG_PART } });
  for (const id of outs.slice(0, 3 - rows.length)) {
    const out = OUT[id];
    const line = say(igl && out.order ? out.order : out.say[facts.side === 't' ? 0 : 1]);
    if (!line) return null;
    const good = id === 'sozinho' ? isHot(me, facts, input.theirs) : id === 'atras' ? (me.studied || input.knows || (facts.side === 'ct' && scene.lately === scene.site)) && me.mental >= 80 : broken || view.burned;
    const reason = id === 'cancela' ? why(good ? 'dead' : 'fine') : why(good ? (id === 'sozinho' ? 'hot' : 'read') : 'alone');
    rows.push({ id, alternative: { text: line, profile: out.type, intent: out.intent, factors: [{ value: good ? BIG : -BIG, text: reason }], ...(good || id === 'cancela' ? {} : { offset: NO_REASON }) } });
  }
  if (rows.length < 3) return null;
  const order = rows.map((row) => ({ row, at: dice() })).sort((left, right) => left.at - right.at).map(({ row }) => row);
  return { id: `g:tatica:${scene.place!.id}:${order.map((row) => row.id).join('+')}:${phrase}`, role, side: facts.side, text, alternatives: order.map((row) => row.alternative) };
}

const CALL_SAYS: Say[] = [
  ['Round {r}. Que jogada você chama?', 'Round {r}. What do you call?', 'Ronda {r}. ¿Qué jugada pides?'],
  ['O time espera a sua call. Qual?', 'The team is waiting for your call. Which one?', 'El equipo espera tu call. ¿Cuál?']
];
const AFTER_PAUSE: Say = ['Fim do timeout. Que jogada sai agora?', 'Timeout is over. Which play now?', 'Terminó el timeout. ¿Qué jugada sale ahora?'];
/** O que o IGL que estudou a jogada vê embaixo do nome: só o que aconteceu com ela. */
const NOTE: Record<'never' | 'used' | 'burned', Say> = {
  never: ['ainda não usaram', 'not used yet', 'todavía sin usar'],
  used: ['usaram {n}, ganharam {w}', 'used {n}, won {w}', 'usada {n}, ganada {w}'],
  burned: ['o rival já viu', 'they have seen it', 'el rival ya la vio']
};
const noteOf = (view: TacticView, lang: 0 | 1 | 2): string | undefined => {
  if (view.partLevel === 'nova') return undefined;
  const base = view.uses ? NOTE.used[lang].replace('{n}', String(view.uses)).replace('{w}', String(view.wins)) : NOTE.never[lang];
  return view.burned ? `${base}, ${NOTE.burned[lang]}` : base;
};

/** O que cada jogada já fez neste mapa. */
export type TacticLog = ReadonlyArray<{ id: string; won: boolean }>;

const plainFill = (template: Say, language: Language, values: Record<string, string | number>) => template[LANG[language]].replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

/** O IGL escolhe a tática antes do round: três jogadas do caderno, em ordem embaralhada. */
export function callSituation(input: { views: TacticView[]; facts: MomentFacts; language: Language; seed: string; log: TacticLog }): ClutchSituation | null {
  const { views, facts, language, seed, log } = input;
  if (views.length < 3) return null;
  const lang = LANG[language];
  const dice = createSeededRng(`${seed}:call`);
  const picked = views.map((view) => ({ view, at: dice() })).sort((left, right) => left.at - right.at).slice(0, 3).map(({ view }) => view);
  const phrase = Math.floor(dice() * CALL_SAYS.length);
  // Exec cheia pede granada: no pistol e com pouco dinheiro, a jogada simples cabe melhor.
  const round = facts.score.us + facts.score.them;
  const poor = round === 0 || round === 12 || (facts.score.money ?? 0) < 2700;
  const counts = picked.map((view) => view.tactic.nades.length);
  const [fewest, most] = [Math.min(...counts), Math.max(...counts)];
  const nadesOf = (count: number) => (fewest === most ? null : poor ? (count === fewest ? { value: 0.1, text: WHY.cheap[lang] } : count === most ? { value: -0.1, text: WHY.costly[lang] } : null) : count === most ? { value: SMALL, text: WHY.loaded[lang] } : null);
  const alternatives = picked.map((view): ClutchAlternative => {
    const before = [...log].reverse().find((entry) => entry.id === view.tactic.id);
    const factors = [
      view.burned ? { value: -0.1, text: WHY.burned[lang] } : null,
      view.level === 'decorada' ? { value: 0.1, text: WHY.known[lang] } : view.level === 'treinada' ? { value: 0.05, text: WHY.trained[lang] } : { value: -SMALL, text: WHY.fresh[lang] },
      nadesOf(view.tactic.nades.length),
      before ? { value: before.won ? SMALL : -SMALL, text: WHY[before.won ? 'worked' : 'failed'][lang] } : null
    ].flatMap((factor) => factor ?? []);
    const note = noteOf(view, lang);
    return { text: view.tactic.name[language], profile: 'team', intent: 'support', factors, boost: boostOf(view, true), tactic: { kind: 'call', id: view.tactic.id }, ...(note ? { note } : {}) };
  });
  return {
    id: `g:jogada::${picked.map((view) => `call@${view.tactic.id}`).join('+')}:${facts.afterTimeout ? 'p' : phrase}`, role: 'igl', side: facts.side,
    text: plainFill(facts.afterTimeout ? AFTER_PAUSE : CALL_SAYS[phrase], language, { r: facts.score.us + facts.score.them + 1 }), alternatives
  };
}

const HALF_SAY: Say = ['Intervalo, {a} a {b} para eles. O que você faz?', 'Half-time, {a} to {b} for them. What do you do?', 'Descanso, {a} a {b} para ellos. ¿Qué haces?'];
const HALF: Record<'calma' | 'cobra' | 'troca', Say> = {
  calma: ['Acalmar o time', 'Calm the team down', 'Calmar al equipo'],
  cobra: ['Cobrar mais do time', 'Demand more from the team', 'Exigirle más al equipo'],
  troca: ['Mudar a jogada principal para {tac}', 'Switch the main play to {tac}', 'Cambiar la jugada principal a {tac}']
};

/** A conversa do intervalo, só do IGL e só atrás no placar. */
export function halfTalk(input: { views: TacticView[]; facts: MomentFacts; language: Language; seed: string; me: CallProfile; prefer: string | null }): ClutchSituation | null {
  const { views, facts, language, seed, me, prefer } = input;
  const lang = LANG[language];
  const best = [...views].filter((view) => view.tactic.id !== prefer && !view.burned).sort((left, right) => right.points - left.points)[0];
  if (!best) return null;
  const { us, them, lossStreak } = facts.score;
  const factor = (good: boolean, yes: keyof typeof WHY, no: keyof typeof WHY) => [{ value: good ? BIG : -BIG, text: WHY[good ? yes : no][lang] }];
  const rows: Array<{ id: string; alternative: ClutchAlternative }> = [
    { id: 'calma', alternative: { text: HALF.calma[lang], profile: 'solid', intent: 'support', factors: factor(lossStreak >= 3, 'slide', 'calmed'), offset: lossStreak >= 3 ? 0.08 : 0 } },
    { id: 'cobra', alternative: { text: HALF.cobra[lang], profile: 'team', intent: 'support', factors: factor(me.bond >= 65, 'heard', 'deaf') } },
    { id: `troca@${best.tactic.id}`, alternative: { text: plainFill(HALF.troca, language, { tac: best.tactic.name[language] }), profile: 'read', intent: 'support', factors: factor(them - us >= 5, 'broke', 'close'), boost: boostOf(best, true), tactic: { kind: 'prefer', id: best.tactic.id } } }
  ];
  const dice = createSeededRng(`${seed}:half`);
  const order = rows.map((row) => ({ row, at: dice() })).sort((left, right) => left.at - right.at).map(({ row }) => row);
  return { id: `g:intervalo::${order.map((row) => row.id).join('+')}:0`, role: 'igl', side: facts.side, text: plainFill(HALF_SAY, language, { a: them, b: us }), alternatives: order.map((row) => row.alternative) };
}
