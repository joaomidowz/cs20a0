// src/lib/game/playerCareer/midround/sceneRules.ts
// O que as situações antigas dizem de granada, posição, vida e C4, conferido com a cena. "Você tem a única smoke do time"
// só cai quando é verdade. Quem não está na tabela não cita nada disso.
import type { MomentFacts } from './facts';
import type { Nade, Scene } from './scene';

type Check = (scene: Scene, facts: MomentFacts) => boolean;
const count = (list: readonly Nade[], nade: Nade) => list.filter((entry) => entry === nade).length;
const has = (nade: Nade): Check => ({ mine }) => mine.includes(nade);
const team = (nade: Nade): Check => ({ team: all }) => all.includes(nade);

const CHECKS: Record<string, { check: Check; label: string }> = {
  S: { check: has('S'), label: 'você com smoke' },
  F: { check: has('F'), label: 'você com flash' },
  M: { check: has('M'), label: 'você com molotov' },
  N: { check: ({ mine }) => mine.length > 0, label: 'você com granada' },
  SM: { check: ({ mine }) => mine.includes('S') || mine.includes('M'), label: 'você com smoke ou molotov' },
  tS: { check: team('S'), label: 'o time com smoke' },
  tF: { check: team('F'), label: 'o time com flash' },
  tN: { check: ({ team: all }) => all.length > 0, label: 'o time com granada' },
  F2: { check: ({ team: all }) => count(all, 'F') >= 2, label: 'duas flashes no time' },
  none: { check: ({ team: all }) => all.length === 0, label: 'ninguém do time com granada' },
  noF: { check: ({ mine }) => !mine.includes('F'), label: 'você sem flash' },
  oneF: { check: ({ mine }) => count(mine, 'F') === 1, label: 'você com uma flash' },
  lastF: { check: ({ mine, team: all }) => count(mine, 'F') === 1 && count(all, 'F') === 1, label: 'a última flash do time com você' },
  onlyS: { check: ({ mine, team: all }) => count(mine, 'S') === 1 && count(all, 'S') === 1, label: 'a única smoke do time com você' },
  allN: { check: ({ mine, team: all }) => mine.length >= 2 && mine.length === all.length, label: 'todas as granadas do time com você' },
  theirs: { check: ({ theirNades }) => theirNades, label: 'eles com granada' },
  mid: { check: ({ zone }) => zone === 'M', label: 'você no meio do mapa' },
  site: { check: ({ zone, site }) => zone === site, label: 'você no lado da jogada' },
  split: { check: ({ zone, site }) => site === 'A' && zone === 'B', label: 'o time no A e você no B' },
  low: { check: ({ hp }) => hp <= 25, label: 'você com 25 de vida ou menos' },
  well: { check: ({ hp }) => hp >= 65, label: 'você com 65 de vida ou mais' },
  full: { check: ({ hp }) => hp === 100, label: 'você com a vida cheia' },
  down: { check: ({ bomb }) => bomb === 'down', label: 'a C4 no chão, sem plant' },
  carried: { check: ({ bomb }) => bomb === 'them', label: 'a C4 na mão de um deles' },
  kitdown: { check: ({ kitDown }) => kitDown, label: 'um kit no chão' },
  theirawp: { check: (_, { theirAwp }) => theirAwp, label: 'a AWP deles viva' }
};

const NEEDS: Record<string, string> = {
  'awper-3': 'theirs tF', 'awper-6': 'mid tF tS', 'awper-13': 'tS', 'awper-14': 'mid', 'awper-16': 'site', 'awper-17': 'theirs', 'awper-23': 'theirs',
  'awper-24': 'mid tF', 'awper-27': 'tF', 'awper-31': 'tS', 'awper-37': 'tS', 'awper-41': 'tN',
  'lurker-3': 'F', 'lurker-4': 'split', 'lurker-18': 'mid', 'lurker-31': 'mid', 'lurker-38': 'mid',
  'entry-1': 'tF tN', 'entry-3': 'theirs', 'entry-6': 'tF', 'entry-7': 'F', 'entry-8': 'low', 'entry-9': 'N', 'entry-11': 'tF tS', 'entry-13': 'F',
  'entry-14': 'tN', 'entry-15': 'N', 'entry-16': 'noF tF', 'entry-18': 'tF', 'entry-21': 'theirs', 'entry-27': 'F2', 'entry-30': 'F', 'entry-34': 'F',
  'entry-35': 'mid', 'entry-37': 'theirs', 'entry-42': 'N', 'entry-44': 'full',
  'support-1': 'F S', 'support-2': 'SM', 'support-3': 'oneF', 'support-4': 'M', 'support-5': 'F S', 'support-6': 'F SM', 'support-7': 'M S', 'support-8': 'N',
  'support-9': 'F S', 'support-10': 'M S F', 'support-11': 'F', 'support-12': 'allN', 'support-13': 'S', 'support-15': 'M', 'support-16': 'N', 'support-19': 'F S',
  'support-21': 'N', 'support-22': 'M', 'support-23': 'lastF', 'support-24': 'N', 'support-25': 'F', 'support-27': 'F M', 'support-28': 'low N', 'support-29': 'N',
  'support-32': 'S mid', 'support-33': 'F', 'support-34': 'onlyS', 'support-35': 'N', 'support-37': 'M', 'support-40': 'F M', 'support-43': 'M',
  'rifler-4': 'N', 'rifler-5': 'low', 'rifler-7': 'N', 'rifler-8': 'N', 'rifler-9': 'F S', 'rifler-11': 'mid', 'rifler-15': 'F', 'rifler-16': 'N', 'rifler-19': 'N',
  'rifler-21': 'site', 'rifler-22': 'mid', 'rifler-24': 'F', 'rifler-32': 'mid', 'rifler-33': 'theirs', 'rifler-36': 'N', 'rifler-37': 'well', 'rifler-39': 'carried',
  'rifler-41': 'M', 'rifler-45': 'N',
  'igl-5': 'tN', 'igl-22': 'tN', 'igl-27': 'tN', 'igl-37': 'tN',
  'all-3': 'site N', 'all-5': 'down', 'all-8': 'mid tS tF', 'all-9': 'tF', 'all-10': 'S', 'all-13': 'none', 'all-14': 'mid', 'all-15': 'theirs', 'all-17': 'M',
  'all-20': 'theirs', 'all-21': 'N', 'all-24': 'N', 'all-25': 'M', 'all-28': 'onlyS theirawp', 'all-29': 'kitdown'
};

const tokensOf = (id: string): string[] => NEEDS[id]?.split(' ') ?? [];

/** O que o texto antigo cita existe na cena? Antes do round não há cena, e nada é barrado. */
export const sceneAllows = (id: string, facts: MomentFacts): boolean => !facts.scene || tokensOf(id).every((token) => CHECKS[token].check(facts.scene!, facts));
export const sceneNeeds = (id: string): string[] => tokensOf(id).map((token) => CHECKS[token].label);
/** "Está com 15 HP" vira a vida que a cena deu. */
export const withRealHp = (text: string, scene: Scene | undefined): string => (scene ? text.replace(/\b\d+ HP\b/, `${scene.hp} HP`) : text);
