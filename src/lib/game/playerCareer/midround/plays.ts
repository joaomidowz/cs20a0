// src/lib/game/playerCareer/midround/plays.ts
// Quando cada uma das 330 situações pode aparecer, e o que cada opção faz de verdade. Uma linha por situação:
//   'id': 'LADO MOMENTOS condições'
// LADO: t (TR), c (CT) ou * (os dois). Exec, rush e entrada são só de TR: com * nenhuma opção pode falar disso. MOMENTOS: b compra, o abertura, m meio, c tempo acabando, p C4 no chão.
// As condições estão em TOKENS; o placar e o dinheiro que o texto cita (pistol, 12 a 12, eco) seguem as regras de
// decisions.ts. `ghost` marca as calls que o IGL ainda passa depois de morto.
import { situationFits, situationNeeds, situationsFor, type ClutchSituation } from '../decisions';
import type { PlayerRole } from '../engine';
import type { MomentFacts, MomentKind } from './facts';
import type { OwnPlan, TeamPlan } from './wallet';
import { sceneAllows, sceneNeeds } from './sceneRules';

const KIND: Record<string, MomentKind> = { b: 'buy', o: 'open', m: 'mid', c: 'clock', p: 'planted' };

type Check = (facts: MomentFacts, role: PlayerRole) => boolean;
const TOKENS: Record<string, { check: Check; label: string }> = {
  // Gente
  last: { check: (f) => f.us === 1 && f.alive, label: 'você é o último vivo' },
  nl: { check: (f) => f.us - (f.alive ? 1 : 0) >= 1, label: 'com pelo menos um parceiro vivo' },
  u2: { check: (f) => f.us === 2, label: '2 vivos do seu lado' },
  u3: { check: (f) => f.us === 3, label: '3 vivos do seu lado' },
  u4: { check: (f) => f.us === 4, label: '4 vivos do seu lado' },
  e1: { check: (f) => f.them === 1, label: '1 inimigo vivo' },
  e2: { check: (f) => f.them === 2, label: '2 inimigos vivos' },
  e3: { check: (f) => f.them === 3, label: '3 inimigos vivos' },
  e4: { check: (f) => f.them === 4, label: '4 inimigos vivos' },
  e5: { check: (f) => f.them === 5, label: '5 inimigos vivos' },
  'e1-2': { check: (f) => f.them >= 1 && f.them <= 2, label: '1 ou 2 inimigos vivos' },
  'e2+': { check: (f) => f.them >= 2, label: '2 ou mais inimigos vivos' },
  'e3+': { check: (f) => f.them >= 3, label: '3 ou mais inimigos vivos' },
  'e4+': { check: (f) => f.them >= 4, label: '4 ou mais inimigos vivos' },
  ad: { check: (f) => f.us > f.them, label: 'com vantagem de gente' },
  ad2: { check: (f) => f.us - f.them >= 2, label: 'com 2 ou mais de vantagem' },
  behind: { check: (f) => f.us < f.them, label: 'com menos gente viva' },
  low: { check: (f) => f.chance < 0.16 && !f.noTomorrow, label: 'round quase perdido e com round seguinte para usar a arma' },
  // Kills
  k0: { check: (f) => f.myKills === 0, label: 'você ainda sem kill no round' },
  fk: { check: (f) => f.first === 'me', label: 'a primeira kill foi sua' },
  lk: { check: (f) => f.last === 'me', label: 'a última kill foi sua' },
  k2: { check: (f) => f.myKills >= 2, label: 'você com 2 ou mais kills no round' },
  od: { check: (f) => f.last === 'them', label: 'um parceiro acabou de cair' },
  usfirst: { check: (f) => f.first === 'me' || f.first === 'us', label: 'a primeira kill foi do seu time' },
  themfirst: { check: (f) => f.first === 'them', label: 'a primeira kill foi deles' },
  entrydown: { check: (f) => f.entryDown, label: 'o entry caiu' },
  entryup: { check: (f) => !f.entryDown, label: 'o entry está vivo' },
  // Armas e dinheiro
  awp: { check: (f) => f.awp, label: 'você de AWP' },
  mawp: { check: (f) => f.mateAwp, label: 'um parceiro de AWP vivo' },
  eawp: { check: (f) => f.theirAwp, label: 'AWP deles viva' },
  awpdown: { check: (f) => f.awpDown && !f.awp, label: 'a AWP de um parceiro caiu' },
  eawpdown: { check: (f) => f.theirAwpDown, label: 'o AWPer deles caiu' },
  rifle: { check: (f) => f.gunPrice >= 1800 && !f.awp, label: 'você de rifle' },
  m4: { check: (f) => f.side === 't' && f.gun === 'm4a1', label: 'você de M4 no lado TR' },
  solo: { check: (f) => f.soloRifle, label: 'só você com arma boa' },
  bare: { check: (f) => !f.armor, label: 'você sem colete' },
  armor: { check: (f) => f.armor, label: 'você de colete' },
  nokit: { check: (f) => !f.defuser, label: 'você sem kit de defuse' },
  drop: { check: (f) => f.dropped, label: 'você recebeu a arma de um parceiro' },
  picked: { check: (f) => f.picked, label: 'você ficou com a arma do adversário' },
  gun: { check: (f) => f.gunPrice >= 1800 || !f.alive, label: 'com arma boa para guardar' },
  noawpmoney: { check: (f) => !f.awp && f.money < 4750, label: 'você sem dinheiro para a AWP' },
  poor: { check: (f) => f.score.money !== null && f.score.money < 2400, label: 'time com pouco dinheiro' },
  richmate: { check: (f) => f.poorMate && f.money >= 3900, label: 'você com sobra e um parceiro sem dinheiro' },
  doubt: { check: (f) => f.doubt, label: 'dinheiro do time em dúvida' },
  tomorrow: { check: (f) => !f.noTomorrow, label: 'nunca no último round do half nem com match point contra' },
  efull: { check: (f) => f.score.theirMoney !== null && f.score.theirMoney >= 3600, label: 'eles com dinheiro de compra cheia' },
  ebroke: { check: (f) => f.theirBuy === 'eco' || f.theirBuy === 'force', label: 'eles sem compra cheia' },
  // Relógio
  t14: { check: (f) => f.left <= 14, label: 'até 14 segundos' },
  t25: { check: (f) => f.left <= 25, label: 'até 25 segundos' },
  t33: { check: (f) => f.left <= 33, label: 'até 33 segundos' },
  t40: { check: (f) => f.left <= 40, label: 'até 40 segundos' },
  early: { check: (f) => f.left >= 55, label: 'com 55 segundos ou mais no relógio' },
  // Placar e história do mapa
  pause: { check: (f) => f.timeoutLeft, label: 'timeout disponível' },
  paused: { check: (f) => f.afterTimeout, label: 'logo depois de um timeout do seu time' },
  lostlast: { check: (f) => f.score.lastWon === false, label: 'depois de perder o round anterior' },
  lost2: { check: (f) => f.score.lossStreak >= 2, label: 'depois de 2 derrotas seguidas' },
  won2: { check: (f) => f.score.winStreak >= 2, label: 'depois de 2 vitórias seguidas' },
  lead1: { check: (f) => f.score.us - f.score.them === 1, label: 'um round na frente' },
  close: { check: (f) => Math.abs(f.score.us - f.score.them) <= 1, label: 'placar com até 1 de diferença' },
  r6: { check: (f) => f.score.round <= 6, label: 'até o round 6' },
  diedfirst: { check: (f) => f.diedFirst, label: 'você foi o primeiro a cair no round passado' },
  badcall: { check: (f) => f.badCall, label: 'a sua última escolha foi ruim' },
  cold: { check: (f) => f.myPace !== null && f.myPace <= 0.6, label: 'você com poucas kills no mapa' },
  hot: { check: (f) => f.myPace !== null && f.myPace >= 0.75, label: 'você com muitas kills no mapa' },
  eawphot: { check: (f) => f.theirAwpPace !== null && f.theirAwpPace >= 0.75, label: 'o AWPer deles com muitas kills' },
  entrycold: { check: (f) => f.entryPace !== null && f.entryPace <= 0.6, label: 'o seu entry com poucas kills' },
  nocaptain: { check: (_, role) => role !== 'igl', label: 'só para quem não é o IGL' },
  ghost: { check: () => true, label: 'vale também com o IGL morto' }
};

const TABLE: Record<string, string> = {
  'awper-1': '* om awp k0', 'awper-2': '* om fk', 'awper-3': '* om nl',
  'awper-4': '* mc u3 e5', 'awper-5': 'c om e3+', 'awper-6': '* om eawp',
  'awper-7': 't om nl', 'awper-8': '* mcp last e2', 'awper-9': 't c nl t25',
  'awper-10': '* mcp awp low', 'awper-11': '* om awp', 'awper-12': '* b noawpmoney',
  'awper-13': '* om awp eawp nl', 'awper-14': '* om awp eawp', 'awper-15': '* om awp fk',
  'awper-16': 'c o awp', 'awper-17': '* om awp nl', 'awper-18': 'c p awp nl',
  'awper-19': 't p awp', 'awper-20': '* bom awp poor', 'awper-21': '* om k0 nl',
  'awper-22': '* mc awpdown', 'awper-23': '* om', 'awper-24': '* o awp k0 nl',
  'awper-25': '* om awp k0 nl', 'awper-26': '* mcp last e1 awp', 'awper-27': '* om ebroke nl',
  'awper-28': 't o nl', 'awper-29': '* mc eawpdown nl', 'awper-30': '* mcp last awp',
  'awper-31': 'c p eawp nl', 'awper-32': 'c om nl', 'awper-33': '* b',
  'awper-34': 'c om', 'awper-35': '* b', 'awper-36': '* om e2+',
  'awper-37': '* om eawp', 'awper-38': 'c om awp nl', 'awper-39': '* cp nl',
  'awper-40': '* b awp picked', 'awper-41': 'c p nl', 'awper-42': 't p awp u2 e2',
  'awper-43': '* b awp cold', 'awper-44': '* om nl', 'awper-45': '* o nl',
  'lurker-1': 't om nl', 'lurker-2': 't om nl e2+', 'lurker-3': 't om',
  'lurker-4': 't om nl', 'lurker-5': '* omc', 'lurker-6': 't mc u3',
  'lurker-7': 't p nl', 'lurker-8': 't omc', 'lurker-9': '* mcp last e3',
  'lurker-10': '* om nl', 'lurker-11': '* om nl', 'lurker-12': '* om',
  'lurker-13': '* om nl', 'lurker-14': 't mc nl', 'lurker-15': '* om nl k0',
  'lurker-16': 't mc nl', 'lurker-17': '* om nl e2+', 'lurker-18': 't om nl',
  'lurker-19': '* om nl', 'lurker-20': '* om eawp nl', 'lurker-21': 't p nl',
  'lurker-22': '* om nl e3+', 'lurker-23': 'c p nl', 'lurker-24': '* omc nl',
  'lurker-25': '* omcp', 'lurker-26': '* omc nl', 'lurker-27': 'c om nl',
  'lurker-28': '* om nl', 'lurker-29': '* cp nl', 'lurker-30': 't p nl',
  'lurker-31': '* omc nl', 'lurker-32': '* om nl', 'lurker-33': 't mc nl',
  'lurker-34': '* om nl e2+', 'lurker-35': '* mcp nl', 'lurker-36': '* b tomorrow',
  'lurker-37': '* om nl', 'lurker-38': '* om eawp', 'lurker-39': '* om bare nl',
  'lurker-40': 'c p nl', 'lurker-41': 't p nl', 'lurker-42': '* o k0',
  'lurker-43': '* omc lk nl', 'lurker-44': 't p nl', 'lurker-45': '* mcp last',
  'entry-1': 't o nl', 'entry-2': 't om nl e2+', 'entry-3': '* om nl',
  'entry-4': 't om nl', 'entry-5': 't om lk nl', 'entry-6': 't omc',
  'entry-7': 't o nl', 'entry-8': 't omc nl', 'entry-9': 'c om nl',
  'entry-10': 't mc nl', 'entry-11': 't o nl', 'entry-12': 't b diedfirst',
  'entry-13': 't om', 'entry-14': 't om nl', 'entry-15': 't om nl',
  'entry-16': 't om nl', 'entry-17': 't om nl e4+', 'entry-18': 't o k0',
  'entry-19': 't om lk nl', 'entry-20': 't bo', 'entry-21': 't om',
  'entry-22': 't om nl', 'entry-23': 't o nl', 'entry-24': 'c p nl',
  'entry-25': 't b tomorrow', 'entry-26': 't b', 'entry-27': 't o nl',
  'entry-28': 't om nl', 'entry-29': 't bo paused', 'entry-30': 't o eawp',
  'entry-31': 't om nl e2+', 'entry-32': 't omc', 'entry-33': 't mc last',
  'entry-34': 't om', 'entry-35': 't o nl', 'entry-36': 't b',
  'entry-37': 't om', 'entry-38': 't omc nl', 'entry-39': 't om nl',
  'entry-40': 't mc nl', 'entry-41': 't mc nl', 'entry-42': 't om',
  'entry-43': 't b lostlast', 'entry-44': 't o armor nl', 'entry-45': 't omc nl',
  'support-1': 't o nl', 'support-2': 't omc od nl', 'support-3': 't omc nl',
  'support-4': 't p nl', 'support-5': '* omc nl', 'support-6': 'c p nl',
  'support-7': 'c om nl', 'support-8': 'c om nl', 'support-9': '* om mawp',
  'support-10': 'c o nl', 'support-11': 't o nl', 'support-12': 'c o nl',
  'support-13': 'c p nl', 'support-14': 't om od nl', 'support-15': 'c p nl',
  'support-16': 'c p last', 'support-17': '* b', 'support-18': 't o nl',
  'support-19': 't om eawp nl', 'support-20': '* o drop', 'support-21': '* om nl',
  'support-22': 'c o nl', 'support-23': 't mc nl', 'support-24': 't omc nl',
  'support-25': 'c p u2', 'support-26': '* om mawp', 'support-27': 't mc nl',
  'support-28': 't omc nl', 'support-29': 'c om nl', 'support-30': 'c p nl',
  'support-31': 't bo paused', 'support-32': '* om nl', 'support-33': 't o nl entryup',
  'support-34': 't mc nl', 'support-35': '* mcp u2 e2', 'support-36': 'c om nl',
  'support-37': 't p nl', 'support-38': '* b', 'support-39': '* bo solo',
  'support-40': '* om nl', 'support-41': '* omc nl', 'support-42': '* b',
  'support-43': 't p', 'support-44': 't bo nl', 'support-45': 't bo',
  'rifler-1': '* omc', 'rifler-2': 't p u2 e2', 'rifler-3': 't om od entrydown nl',
  'rifler-4': 'c om nl', 'rifler-5': '* omc lk nl', 'rifler-6': '* omc nl',
  'rifler-7': '* mcp last e2', 'rifler-8': 'c p nl', 'rifler-9': '* om eawp nl',
  'rifler-10': 'c om nl', 'rifler-11': '* om nl', 'rifler-12': '* om bare nl',
  'rifler-13': '* omc e2+ nl', 'rifler-14': 't bo m4', 'rifler-15': 'c p',
  'rifler-16': '* omc', 'rifler-17': '* om nl', 'rifler-18': '* bo',
  'rifler-19': 'c p nl', 'rifler-20': '* om e2+ nl', 'rifler-21': 'c o',
  'rifler-22': '* mc u2 e2', 'rifler-23': '* omc nl', 'rifler-24': '* om eawp nl rifle',
  'rifler-25': '* bo nl', 'rifler-26': 't mc nl', 'rifler-27': '* om nl',
  'rifler-28': 'c omc', 'rifler-29': 'c mc nl', 'rifler-30': '* o drop',
  'rifler-31': '* b', 'rifler-32': '* om nl', 'rifler-33': '* om nl',
  'rifler-34': '* om nl', 'rifler-35': 't p nl', 'rifler-36': '* o nl',
  'rifler-37': '* omc lk nl', 'rifler-38': 'c bo nl', 'rifler-39': 'c om nl',
  'rifler-40': '* mcp', 'rifler-41': 'c om', 'rifler-42': '* om nl',
  'rifler-43': '* bo solo', 'rifler-44': '* b hot', 'rifler-45': '* mc e1 nl',
  'igl-1': '* b tomorrow', 'igl-2': 't bo ghost', 'igl-3': 't om usfirst ghost',
  'igl-4': 't om themfirst ghost', 'igl-5': 't c t40 ghost', 'igl-6': 't bo ghost',
  'igl-7': '* b tomorrow doubt', 'igl-8': 't b', 'igl-9': 't p u3 e3 ghost',
  'igl-10': 't b', 'igl-11': 't om ghost', 'igl-12': '* b pause',
  'igl-13': 't om ghost', 'igl-14': '* b tomorrow doubt', 'igl-15': 'c b',
  'igl-16': 't b entrycold', 'igl-17': '* b', 'igl-18': 't om ghost',
  'igl-19': '* b eawphot', 'igl-20': 't om', 'igl-21': '* om ghost',
  'igl-22': 't om ghost', 'igl-23': '* mcp low nl gun ghost', 'igl-24': 't b won2',
  'igl-25': 't b', 'igl-26': '* bo', 'igl-27': '* om',
  'igl-28': '* b tomorrow doubt', 'igl-29': '* b', 'igl-30': 'c om ghost',
  'igl-31': 't b doubt', 'igl-32': '* p last', 'igl-33': 't b',
  'igl-34': 't o ghost', 'igl-35': '* b', 'igl-36': '* b',
  'igl-37': 't c ghost', 'igl-38': 'c om early ghost', 'igl-39': 'c om ghost',
  'igl-40': '* b pause lost2', 'igl-41': '* mcp e1-2 ad ghost', 'igl-42': 't om ghost',
  'igl-43': '* b r6', 'igl-44': '* b badcall', 'igl-45': 't b',
  'all-1': 'c p last e2', 'all-2': 'c b tomorrow efull', 'all-3': 'c o nl',
  'all-4': '* b doubt', 'all-5': 't mc od nl', 'all-6': 't b close',
  'all-7': '* b pause', 'all-8': '* om eawp', 'all-9': 'c p u3 e3 t25',
  'all-10': 'c p last e1 t14', 'all-11': 't p u4 e2', 'all-12': '* mcp ad2 nl',
  'all-13': '* omc nl', 'all-14': '* o k0 nl', 'all-15': '* om nl',
  'all-16': 'c b', 'all-17': 'c p', 'all-18': '* om themfirst nl',
  'all-19': '* b doubt', 'all-20': '* om', 'all-21': '* om nl',
  'all-22': 't b', 'all-23': '* p last e3', 'all-24': '* omc',
  'all-25': 'c p nl', 'all-26': 'c b lead1', 'all-27': 't om nl',
  'all-28': 'c om nl', 'all-29': 'c p nl nokit', 'all-30': 'c om nl',
  'all-31': '* om nl nocaptain', 'all-32': '* o', 'all-33': '* bo nl',
  'all-34': 'c om nl', 'all-35': '* b tomorrow doubt', 'all-36': '* cp nl t25',
  'all-37': '* om nl', 'all-38': 't c ad nl', 'all-39': 't om eawp nl',
  'all-40': '* omc nl', 'all-41': 'c p e4', 'all-42': 'c p',
  'all-43': 't bo paused', 'all-44': '* bo nl', 'all-45': '* om nl',
  'all-46': '* om nl', 'all-47': '* bo', 'all-48': '* b richmate',
  'all-49': '* om nl', 'all-50': 't c t25 nl', 'all-51': 't p t33',
  'all-52': '* b lost2', 'all-53': 'c b', 'all-54': 'c p awp',
  'all-55': '* b', 'all-56': 't p behind', 'all-57': 'c o nl',
  'all-58': '* b', 'all-59': '* omcp k2 nl', 'all-60': 't p e1-2 t33'};

export interface PlayRule { side: 't' | 'c' | '*'; kinds: MomentKind[]; tokens: string[] }
export const playRule = (id: string): PlayRule => {
  const [side, moments, ...tokens] = TABLE[id].split(' ');
  return { side: side as PlayRule['side'], kinds: [...moments].map((letter) => KIND[letter]), tokens };
};
export const playRuleIds = (): string[] => Object.keys(TABLE);

/** A situação é verdade agora? Lado, momento, condições e o placar que o texto cita. */
export function playFits(situation: ClutchSituation, facts: MomentFacts, role: PlayerRole): boolean {
  const rule = playRule(situation.id);
  if (rule.side !== '*' && (rule.side === 't') !== (facts.side === 't')) return false;
  if (!rule.kinds.includes(facts.kind)) return false;
  // Morto, só o IGL ainda fala, e só call de time.
  if (facts.kind !== 'buy' && !facts.alive && !(role === 'igl' && rule.tokens.includes('ghost'))) return false;
  // Opção impossível não aparece: guardar pede uma arma e um round seguinte.
  if (facts.noTomorrow && savesSomething(situation, role)) return false;
  return rule.tokens.every((token) => TOKENS[token].check(facts, role)) && situationFits(situation, facts.score) && sceneAllows(situation.id, facts);
}

/** Quanto mais fatos a situação cita, mais ela combina com o que está na tela. */
export const playWeight = (id: string): number => 1 + 1.2 * playRule(id).tokens.filter((token) => token !== 'nl' && token !== 'ghost' && token !== 'tomorrow').length;

/** O que a opção faz fora do round: pausa, compra do time (só o IGL) ou o seu dinheiro. */
export type PlayEffect = { kind: 'timeout' } | { kind: 'team'; plan: TeamPlan } | { kind: 'own'; plan: OwnPlan } | { kind: 'save-all' } | { kind: 'save-guns' };
const team = (plan: TeamPlan): PlayEffect => ({ kind: 'team', plan });
const own = (plan: OwnPlan): PlayEffect => ({ kind: 'own', plan });
const pause: PlayEffect = { kind: 'timeout' };
type Effects = [PlayEffect | null, PlayEffect | null, PlayEffect | null];

/** Calls de time: só o IGL passa. */
const TEAM_EFFECTS: Record<string, Effects> = {
  'igl-1': [null, null, team('eco')],
  'igl-7': [team('eco'), team('force'), team('mixed')],
  'igl-12': [pause, null, null],
  'igl-14': [team('eco'), team('force'), team('mixed')],
  'igl-23': [{ kind: 'save-all' }, null, { kind: 'save-guns' }],
  'igl-28': [team('eco'), team('force'), team('mixed')],
  'igl-31': [team('force'), team('force'), team('force')],
  'igl-40': [pause, null, null],
  'all-2': [team('eco'), team('eco'), team('eco')],
  'all-4': [team('mixed'), team('force'), team('mixed')],
  'all-7': [pause, null, null],
  'all-19': [team('force'), team('mixed'), team('eco')],
  'all-35': [team('eco'), team('force'), team('mixed')],
  'all-41': [{ kind: 'save-all' }, null, null]
};
/** O seu dinheiro e a sua arma: qualquer função. */
const OWN_EFFECTS: Record<string, Effects> = {
  'awper-12': [own('smg'), null, own('scout')],
  'awper-20': [own('save'), null, own('give')],
  'awper-33': [own('scout'), own('scout'), own('scout')],
  'awper-35': [null, own('armor'), null],
  'awper-40': [null, own('give'), null],
  'awper-43': [own('rifle'), null, null],
  'entry-25': [own('nades'), own('save'), own('pistol')],
  'lurker-36': [null, own('save'), null],
  'support-17': [own('give'), own('nades'), own('all-in')],
  'support-39': [null, own('give'), null],
  'support-42': [own('nades'), own('armor'), own('pistol')],
  'rifler-31': [own('rifle'), own('smg'), null],
  'all-48': [own('give'), null, own('give')],
  'all-55': [own('smg'), own('save'), null],
  // A versão do jogador das calls de time.
  'all-2': [null, own('save'), own('pistol')],
  'all-4': [own('smg'), own('rifle'), own('pistol')],
  'all-19': [own('rifle'), own('smg'), own('save')],
  'all-35': [own('save'), own('all-in'), own('pistol')]
};

/** O texto do jogador onde o original é call do IGL: eco, forçar, pausa e "guarda todo mundo" só ele passa. */
const PLAYER_TEXT: Record<string, { text?: string; alternatives: Partial<Record<0 | 1 | 2, string>> }> = {
  'all-2': { alternatives: { 0: 'Jogar colado no time num bombsite só', 1: 'Guardar o seu dinheiro', 2: 'Arriscar de pistola na frente' } },
  'all-4': { text: 'Sua compra no round depois do pistol', alternatives: { 1: 'Comprar rifle com tudo que você tem' } },
  'all-7': { alternatives: { 0: 'Falar com calma e jogar junto' } },
  'all-19': { alternatives: { 1: 'Fazer a sua compra leve e jogar junto', 2: 'Guardar o seu dinheiro' } },
  'all-35': { alternatives: { 0: 'Guardar o seu dinheiro', 1: 'Gastar tudo no segundo round', 2: 'Comprar pistola boa e granadas' } },
  'all-41': { alternatives: { 0: 'Salvar a sua arma' } },
  'support-16': { alternatives: { 1: 'Salvar a sua arma' } },
  'support-17': { alternatives: { 2: 'Gastar tudo o que você tem' } }
};

export const effectOf = (id: string, choice: 0 | 1 | 2, role: PlayerRole): PlayEffect | null =>
  (role === 'igl' ? TEAM_EFFECTS[id]?.[choice] ?? null : null) ?? OWN_EFFECTS[id]?.[choice] ?? null;

const plansOf = (id: string) => (TEAM_EFFECTS[id] ?? []).map((effect) => (effect?.kind === 'team' ? effect.plan : null));
/** Situações em que a escolha é a compra do time (as três opções não compram igual): a pergunta de dinheiro do IGL, uma
 *  por half, fora das 3 escolhas do mapa. */
export const isMoneyCall = (id: string): boolean => plansOf(id).some((plan) => plan !== null) && new Set(plansOf(id)).size > 1;

/** Alguma opção guarda arma ou dinheiro para o round seguinte. */
const savesSomething = (situation: ClutchSituation, role: PlayerRole): boolean => situation.alternatives.some((alternative, index) => {
  const effect = effectOf(situation.id, index as 0 | 1 | 2, role);
  return alternative.intent === 'save' || effect?.kind === 'save-all' || effect?.kind === 'save-guns' || (effect?.kind === 'team' && effect.plan === 'eco') || (effect?.kind === 'own' && effect.plan === 'save');
});

/** A situação com o texto certo para a sua função. */
export function forRole(situation: ClutchSituation, role: PlayerRole): ClutchSituation {
  const mine = role === 'igl' ? undefined : PLAYER_TEXT[situation.id];
  if (!mine) return { ...situation, role };
  return {
    ...situation, role, text: mine.text ?? situation.text,
    alternatives: situation.alternatives.map((alternative, index) => ({ ...alternative, text: mine.alternatives[index as 0 | 1 | 2] ?? alternative.text })) as ClutchSituation['alternatives']
  };
}

/** Todas as situações que cabem agora para a função. */
export const playsFor = (role: PlayerRole, facts: MomentFacts): ClutchSituation[] => situationsFor(role).filter((situation) => playFits(situation, facts, role));

const KIND_LABEL: Record<MomentKind, string> = { buy: 'na compra', open: 'na abertura', mid: 'no meio do round', clock: 'com o tempo acabando', planted: 'com a C4 no chão' };
/** A condição de cada situação em português, para a planilha de conteúdo e a especificação. */
export function playWhen(situation: Pick<ClutchSituation, 'id' | 'text'>): { side: string; moment: string; needs: string } {
  const rule = playRule(situation.id);
  return {
    side: rule.side === 't' ? 'TR' : rule.side === 'c' ? 'CT' : 'qualquer',
    moment: rule.kinds.map((kind) => KIND_LABEL[kind]).join(', '),
    needs: [...rule.tokens.map((token) => TOKENS[token].label), ...situationNeeds(situation), ...sceneNeeds(situation.id)].join('; ')
  };
}
