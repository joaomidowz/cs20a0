// src/lib/game/playerCareer/midround/generator.ts
// Monta uma situação nova com o que é verdade no instante: a adversidade, onde você está e três jogadas de tipos
// diferentes, escritas na língua do jogo. Sem três jogadas possíveis não sai nada, e entra uma das 330.
import { createSeededRng, type SeededRng } from '../../simulation';
import type { Language } from '../../types';
import type { ClutchAlternative, ClutchProfile, ClutchSituation } from '../decisions';
import type { PlayerRole } from '../engine';
import { ADVERSITIES, adversityOf, type AdversityId } from './adversities';
import type { MomentFacts } from './facts';
import { moveOf, type MoveContext, type MoveId, type Say } from './moves';
import type { PlayType } from './odds';
import { peeksFor, placeText, type Place } from './places';
import type { Nade, Scene } from './scene';

export const LANG: Record<Language, 0 | 1 | 2> = { 'pt-BR': 0, en: 1, es: 2 };
const PROFILE: Record<PlayType, ClutchProfile> = { team: 'team', read: 'read', duel: 'gamble', safe: 'solid', save: 'solid' };
const NADE: Record<Nade, Say> = { S: ['smoke', 'smoke', 'smoke'], F: ['flash', 'flash', 'flash'], M: ['molotov', 'molly', 'molo'] };
const NADE_THE: Record<Nade, Say> = { S: ['a smoke', 'the smoke', 'la smoke'], F: ['a flash', 'the flash', 'la flash'], M: ['a molotov', 'the molly', 'la molo'] };
const AND: Say = ['e', 'and', 'y'];
const KIT: Record<'me' | 'mate' | 'none', Say> = {
  me: ['O kit é seu.', 'You have the kit.', 'El kit es tuyo.'],
  mate: ['O parceiro tem kit.', 'Your teammate has a kit.', 'Tu compañero tiene kit.'],
  none: ['Ninguém tem kit.', 'Nobody has a kit.', 'Nadie tiene kit.']
};

/** Um fato da cena que ajuda ou atrapalha uma jogada: pesa pouco e aparece no resultado. */
export interface SceneFactor { value: number; text: string }

export const isGenerated = (id: string): boolean => id.startsWith('g:');
/** As partes de uma situação nova: `g:adversidade:posição:jogadas:frase`. */
export function partsOf(id: string): { adversity: string; place: string; moves: string; phrase: string } | null {
  const [mark, adversity, place, moves, phrase] = id.split(':');
  return mark === 'g' ? { adversity, place, moves, phrase } : null;
}

/** O que a carreira lembra: as situações que já caíram, da mais antiga para a mais nova. */
export interface Rest { adversity: number; place: number; moves: number; phrase: number; same: number }
/** Por quantas escolhas cada coisa descansa. */
export const REST: Rest = { same: 60, adversity: 8, place: 6, moves: 5, phrase: 20 };

function ageOf(used: readonly string[], match: (parts: NonNullable<ReturnType<typeof partsOf>>) => boolean, window: number): number | null {
  for (let back = 1; back <= Math.min(window, used.length); back += 1) {
    const parts = partsOf(used[used.length - back]);
    if (parts && match(parts)) return back;
  }
  return null;
}

/** Perto de 0 quando acabou de aparecer; volta a 1 depois do descanso. */
const rested = (used: readonly string[], match: Parameters<typeof ageOf>[1], window: number): number => {
  const age = ageOf(used, match, window);
  return age === null ? 1 : 0.02 + 0.1 * (age / window);
};

function draw<T>(rng: SeededRng, list: readonly T[], weight: (entry: T) => number): T | null {
  const total = list.reduce((sum, entry) => sum + weight(entry), 0);
  if (!list.length || total <= 0) return null;
  let cursor = rng() * total;
  return list.find((entry) => { cursor -= weight(entry); return cursor <= 0; }) ?? list[list.length - 1];
}

const listOf = (nades: readonly Nade[], lang: 0 | 1 | 2): string => {
  const names = [...new Set(nades)].map((nade) => NADE[nade][lang]);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} ${AND[lang]} ${names.at(-1)}` : names[0] ?? '';
};

/** Preenche a frase. Null quando falta um pedaço (sem outra posição por perto, por exemplo). */
export function fill(template: string, context: MoveContext, language: Language, gun: string, nade: Nade | null, extra: Record<string, string> = {}): string | null {
  const { f, s } = context;
  const lang = LANG[language];
  const places: Record<string, Place | null> = { p: s.place, q: s.near, e: s.facing };
  let missing = false;
  const text = template.replace(/\{(\w+)(?::(\w+))?\}/g, (_, slot: string, form?: string) => {
    if (slot in places) { const place = places[slot]; if (place) return placeText(place, language, form); missing = true; return ''; }
    if (slot === 'n') { if (nade) return form === 'o' ? NADE_THE[nade][lang] : NADE[nade][lang]; missing = true; return ''; }
    if (slot === 'mine') { if (s.mine.length) return listOf(s.mine, lang); missing = true; return ''; }
    const values: Record<string, string | number> = {
      site: s.site, other: s.site === 'A' ? 'B' : 'A', u: f.us, v: f.them, l: f.left, r: f.score.us + f.score.them + 1, hp: s.hp, k: f.myKills, gun, ...extra,
      kit: KIT[f.defuser ? 'me' : s.mateKit ? 'mate' : 'none'][lang]
    };
    return String(values[slot]);
  });
  return missing ? null : `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

const nadeFor = (id: MoveId, { s }: MoveContext): Nade | null => {
  const move = moveOf(id);
  return move.nades?.find((nade) => (move.shared ? s.team : s.mine).includes(nade)) ?? null;
};

/** O IGL dá ordem; os outros (e o IGL nas jogadas que são só dele) fazem. Morto, só ordem. */
const saysOf = (id: MoveId, context: MoveContext): Say[] => {
  const move = moveOf(id);
  const { say, order } = context.f.side === 'ct' && move.ct ? { ...move, ...move.ct } : move;
  if (!context.f.alive) return order ?? [];
  return context.igl && order && move.type === 'team' ? order : say;
};

const possible = (id: MoveId, context: MoveContext): boolean => moveOf(id).when(context) && (!moveOf(id).nades || nadeFor(id, context) !== null) && saysOf(id, context).some((say) => fill(say[0], context, 'pt-BR', '', nadeFor(id, context)) !== null);

const contextOf = (facts: MomentFacts, scene: Scene, role: PlayerRole): MoveContext => ({ f: facts, s: scene, igl: role === 'igl' });

/** As adversidades que são verdade agora e têm três jogadas de tipos diferentes. */
export function adversitiesFor(role: PlayerRole, facts: MomentFacts, scene: Scene): AdversityId[] {
  if (facts.kind === 'buy' || !scene.place || (!facts.alive && role !== 'igl')) return [];
  const context = contextOf(facts, scene, role);
  return (Object.keys(ADVERSITIES) as AdversityId[]).filter((id) => {
    const adversity = adversityOf(id);
    if (adversity.side !== '*' && adversity.side !== facts.side) return false;
    if (!adversity.kinds.includes(facts.kind) || !adversity.when(context)) return false;
    if (!facts.alive && !adversity.dead) return false;
    if (adversity.must && !possible(adversity.must, context)) return false;
    if (adversity.spots) return peeksFor(scene.map, facts.side, facts.awp).length >= 2;
    return new Set(adversity.moves.filter((move) => possible(move, context)).map((move) => moveOf(move).type)).size >= (adversity.options ?? 3);
  });
}

const FACTOR: Record<string, Say> = {
  nade: ['Você tinha a granada certa', 'You had the right grenade', 'Tenías la granada justa'],
  known: ['Eles sabiam onde você estava', 'They knew where you were', 'Sabían dónde estabas'],
  far: ['O time estava longe', 'The team was too far away', 'El equipo estaba lejos'],
  hurt: ['Com pouca vida, o duelo é deles', 'Low on HP, the duel is theirs', 'Con poca vida, el duelo es de ellos'],
  help: ['Com pouca vida, ajudar rende mais', 'Low on HP, helping pays off more', 'Con poca vida, ayudar rinde más'],
  awp: ['A AWP deles estava na linha', 'Their AWP had the line', 'La AWP de ellos tenía la línea'],
  read: ['Vocês já sabiam o que eles iam fazer', 'You already knew what they would do', 'Ya sabían lo que iban a hacer'],
  same: ['Eles repetem porque está dando certo', 'They repeat it because it works', 'Repiten porque les funciona'],
  late: ['O tempo estava justo para rodar', 'There was barely time to rotate', 'El tiempo era justo para rotar'],
  many: ['Com gente a mais, entrar junto resolve', 'With the numbers, going together wins it', 'Con ventaja, entrar juntos lo resuelve'],
  throwaway: ['Ir sozinho joga a vantagem fora', 'Going alone throws the advantage away', 'Ir solo tira la ventaja'],
  bare: ['Ninguém cobria o defuse', 'Nobody was covering the defuse', 'Nadie cubría el defuse'],
  trick: ['Atrás em gente, enganar vale mais', 'Outnumbered, a trick is worth more', 'Con menos gente, engañar vale más'],
  ticking: ['O defuse já tinha começado', 'The defuse had already started', 'El defuse ya había empezado'],
  empty: ['O outro lado ficou aberto', 'The other side was open', 'El otro lado quedó abierto'],
  trade: ['Tinha parceiro ali para tradar', 'You had a teammate there to trade', 'Tenías a alguien ahí para tradear'],
  flow: ['Eles vinham jogando por ali', 'They had been playing through there', 'Venían jugando por ahí'],
  dry: ['Eles não vinham jogando por ali', 'They had not been playing through there', 'No venían jugando por ahí'],
  sneak: ['Longe do bomb, ninguém esperava você', 'Away from the site, nobody expected you', 'Lejos del bomb, nadie te esperaba'],
  ready: ['Eles já miravam o mesmo lugar', 'They were already aiming at that spot', 'Ya apuntaban al mismo lugar'],
  expected: ['Eles já esperavam isso de você', 'They were expecting that from you', 'Ya esperaban eso de ti']
};

/** De TR, longe do bomb da jogada: o gap é de quem lurka. */
const farFromSite = ({ f, s }: MoveContext): boolean => f.side === 't' && s.zone !== s.site;

/** Pickar num lugar: conta por onde eles vêm jogando (de CT) e se tem parceiro por perto. */
function spotFactors(spot: Place, { f, s }: MoveContext, language: Language, expected: boolean): SceneFactor[] {
  const say = (key: keyof typeof FACTOR) => FACTOR[key][LANG[language]];
  const out: SceneFactor[] = [];
  if (f.side === 'ct' && s.lately) out.push(spot.zones.includes(s.lately) ? { value: BIG, text: say('flow') } : { value: -SMALL, text: say('dry') });
  if (spot.zones.includes(s.zone)) out.push({ value: SMALL, text: say('trade') });
  if (expected) out.push({ value: -BIG, text: say('expected') });
  return out;
}

/** O tamanho de cada fato: no lugar do sorteio de ±0,08 que as situações antigas usam. */
const SMALL = 0.05;
const BIG = 0.08;

function factorsOf(adversity: AdversityId, id: MoveId, context: MoveContext, language: Language, expected: boolean): SceneFactor[] {
  const { f, s } = context;
  const { type, nades } = moveOf(id);
  const out: SceneFactor[] = [];
  const add = (value: number, key: keyof typeof FACTOR) => out.push({ value, text: FACTOR[key][LANG[language]] });
  if (nades && id !== 'guardaNade') add(SMALL, 'nade');
  if (adversity === 'descoberto') { if (id === 'muda' || id === 'recua') add(BIG, 'known'); if (id === 'segura') add(-BIG, 'known'); }
  if (adversity === 'isolado') { if (type === 'read') add(SMALL, 'far'); if (type === 'team') add(-SMALL, 'far'); }
  if (f.alive && s.hp <= 40) { if (type === 'duel') add(-BIG, 'hurt'); if (id === 'flashparc' || id === 'isca' || id === 'recua') add(SMALL, 'help'); }
  if (adversity === 'awp_deles') { if (['flashabre', 'muda', 'vira', 'smokefecha'].includes(id)) add(SMALL, 'awp'); if (id === 'abre') add(-BIG, 'awp'); }
  if (adversity === 'rival_repetiu') { if (type === 'read' || id === 'rota') add(BIG, 'read'); if (id === 'segura') add(-SMALL, 'same'); }
  if (id === 'vira' && f.left < 42) add(-BIG, 'late');
  if (adversity === 'retake_vant') { if (id === 'retake' || id === 'divide') add(BIG, 'many'); if (type === 'duel') add(-BIG, 'throwaway'); }
  if (adversity === 'retake_desv' && id === 'fakeC4') add(BIG, 'trick');
  if (id === 'defusa' && f.them >= 2) add(-BIG, 'bare');
  if (adversity === 'ultimo' && f.them >= 2 && id === 'fakeC4') add(SMALL, 'trick');
  if (adversity === 'defuse_som') { if (type === 'duel' || id === 'molo' || id === 'flashparc') add(BIG, 'ticking'); if (type === 'read' || id === 'segura') add(-BIG, 'ticking'); }
  if ((adversity === 'ouviu_rotacao' || adversity === 'util_cedo') && ['avanca', 'junto', 'vira', 'corta'].includes(id)) add(SMALL, 'empty');
  if (id === 'arrisca' && farFromSite(context)) add(SMALL, 'sneak');
  if (id === 'repick') add(-SMALL, 'ready');
  if (expected) add(-BIG, 'expected');
  return out;
}

/** As que perguntam onde pickar. */
export const PICKS: AdversityId[] = ['onde_pickar', 'pick_awp'];

export interface GenerateInput {
  role: PlayerRole;
  facts: MomentFacts;
  scene: Scene;
  language: Language;
  gunName: string;
  seed: string;
  /** Entrosamento do time: time novo erra mais smoke e queima mais parceiro. */
  bond: number;
  used: readonly string[];
  /** Jogadas suas que este rival já viu demais. */
  expected?: readonly string[];
  /** Só estas adversidades. */
  only?: readonly AdversityId[];
}

/** Uma situação nova para o instante, ou null. `attempt` troca o sorteio quando as opções saíram desiguais demais. */
export function generate(input: GenerateInput, attempt = 0): ClutchSituation | null {
  const { role, facts, scene, language, used } = input;
  const context = contextOf(facts, scene, role);
  const rng = createSeededRng(`${input.seed}:generate`);
  const place = scene.place?.id ?? '';
  const adversity = draw(rng, adversitiesFor(role, facts, scene).filter((id) => !input.only || input.only.includes(id)), (id) => {
    const { weight = 1, clumsy } = adversityOf(id);
    const nerves = clumsy ? (input.bond < 50 ? 1.6 : input.bond > 75 ? 0.5 : 1) : 1;
    return weight * nerves * rested(used, (parts) => parts.adversity === id, REST.adversity) * rested(used, (parts) => parts.adversity === id && parts.place === place, REST.same);
  });
  if (!adversity) return null;
  const { moves, say, dead, spots, must, options: count = 3 } = adversityOf(adversity);
  const fits = (says: readonly Say[], nade: Nade | null) => says.flatMap((entry, index) => (fill(entry[0], context, 'pt-BR', input.gunName, nade) === null ? [] : [index]));

  const says = facts.alive ? say : dead!;
  const phrase = draw(rng, fits(says, null), (index) => rested(used, (parts) => parts.adversity === adversity && parts.phrase.startsWith(String(index)), REST.phrase));
  if (phrase === null) return null;

  const text = fill(says[phrase][LANG[language]], context, language, input.gunName, null)!;
  if (spots) return spotSituation(input, context, adversity, phrase, text, attempt);

  // Três tipos diferentes (dois no gap), uma jogada de cada, em ordem embaralhada.
  const dice = createSeededRng(`${input.seed}:moves:${attempt}`);
  const open = moves.filter((move) => possible(move, context));
  const types = [...new Set(open.map((move) => moveOf(move).type))];
  const chosen: MoveId[] = [];
  if (must) { chosen.push(must); types.splice(types.indexOf(moveOf(must).type), 1); }
  while (chosen.length < count && types.length) {
    const [type] = types.splice(Math.floor(dice() * types.length), 1);
    const move = draw(dice, open.filter((entry) => moveOf(entry).type === type), (entry) => rested(used, (parts) => parts.moves.split('+').includes(entry), REST.moves) + 0.25);
    if (move) chosen.push(move);
  }
  if (chosen.length < count) return null;
  // A jogada prometida entrou primeiro: sorteia o lugar dela.
  if (must) chosen.splice(Math.floor(dice() * count), 0, ...chosen.splice(0, 1));

  const alternatives = chosen.map((id): ClutchAlternative => {
    const move = moveOf(id);
    const nade = nadeFor(id, context);
    const options = saysOf(id, context);
    const index = fits(options, nade);
    const text = fill(options[index[Math.floor(dice() * index.length)]][LANG[language]], context, language, input.gunName, nade)!;
    return {
      text, profile: PROFILE[move.type], intent: move.intent, ...(move.saveAll ? { saveAll: true } : {}),
      factors: factorsOf(adversity, id, context, language, Boolean(input.expected?.includes(id)))
    };
  });
  return {
    id: `g:${adversity}:${place}:${chosen.join('+')}:${phrase}`, role, side: facts.side,
    text, alternatives
  };
}

/** Onde pickar: dois lugares de verdade do mapa e "só cravar", em ordem embaralhada. */
function spotSituation({ role, facts, scene, language, seed, used, expected }: GenerateInput, context: MoveContext, adversity: AdversityId, phrase: number, text: string, attempt: number): ClutchSituation {
  const dice = createSeededRng(`${seed}:spots:${attempt}`);
  const spots = peeksFor(scene.map, facts.side, facts.awp);
  const key = (spot: Place) => `pick@${spot.id}`;
  const next = () => draw(dice, spots.filter((spot) => !chosen.includes(spot)), (spot) => rested(used, (parts) => parts.moves.split('+').includes(key(spot)), REST.moves) + 0.25)!;
  const chosen: Place[] = [];
  chosen.push(next());
  chosen.push(next());
  const say = (id: MoveId, at: MoveContext) => fill(moveOf(id).say[0][LANG[language]], at, language, '', null)!;
  const rows: Array<{ id: string; alternative: ClutchAlternative }> = chosen.map((spot) => ({
    id: key(spot),
    alternative: { text: say('pick', { ...context, s: { ...scene, facing: spot } }), profile: 'gamble', intent: 'kill', factors: spotFactors(spot, context, language, Boolean(expected?.includes(key(spot)))) }
  }));
  rows.splice(Math.floor(dice() * 3), 0, { id: 'crava', alternative: { text: say('crava', context), profile: 'solid', intent: 'hold', factors: factorsOf(adversity, 'crava', context, language, Boolean(expected?.includes('crava'))) } });
  return { id: `g:${adversity}:${scene.place!.id}:${rows.map((entry) => entry.id).join('+')}:${phrase}`, role, side: facts.side, text, alternatives: rows.map((entry) => entry.alternative) };
}
