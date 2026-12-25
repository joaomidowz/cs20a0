// src/lib/game/playerCareer/midround/scene.ts
// A cena do round: em que bomb é a jogada, onde você está, quem leva a C4, as granadas de cada um e a sua vida. É uma
// camada por cima da linha do tempo (timeline.ts): sai da seed e do que já aconteceu, nunca muda quem ganha. Mesmo round,
// mesma cena. As situações, novas e antigas, só dizem o que ela confirma.
import { createSeededRng, type SeededRng } from '../../simulation';
import type { MapId, MapSide, Player, RoundKill, TeamSide } from '../../types';
import type { PlayerRole } from '../engine';
import { placesFor, type Place, type Site, type Zone } from './places';
import type { Plant, RoundCut } from './timeline';
import type { Kit } from './wallet';

export type Nade = 'S' | 'F' | 'M';
export type BombState = 'me' | 'mate' | 'them' | 'down' | 'planted';

export interface Scene {
  map: MapId | null;
  /** O bomb da jogada: o do plant ou o que o TR procura neste round. */
  site: Site;
  /** A sua zona e a sua posição (null em mapa sem posições escritas). */
  zone: Zone;
  place: Place | null;
  /** Outra posição do seu lado, perto da sua, e uma onde eles podem estar. */
  near: Place | null;
  facing: Place | null;
  bomb: BombState;
  /** As suas granadas e as do time vivo (com as suas). */
  mine: Nade[];
  team: Nade[];
  hp: number;
  /** A função do último parceiro que caiu, quando a última kill foi deles. */
  fell: PlayerRole | null;
  /** Kit no chão, e kit com um parceiro vivo. */
  kitDown: boolean;
  mateKit: boolean;
  /** Segundos desde a última kill (ou desde o começo). */
  quiet: number;
  /** Em quantos dos últimos rounds deste lado o rival fez a mesma coisa. */
  repeats: number;
  theirNades: boolean;
  /** A última kill do round foi sua, agora há pouco. */
  fresh: boolean;
  /** O bomb que eles jogaram nos dois últimos rounds deste half (null se variou). */
  lately: Site | null;
}

export interface SceneInput {
  seed: string;
  index: number;
  map: MapId | undefined;
  role: PlayerRole;
  side: MapSide;
  mine: TeamSide;
  meId: string;
  cut: RoundCut;
  plant: Plant | null;
  kills: RoundKill[];
  players: Record<TeamSide, Player[]>;
  /** O que cada um comprou, e o que tem na mão agora. */
  kits: Record<TeamSide, Kit[]>;
  hands: Map<string, Kit>;
}

const pick = <T>(rng: SeededRng, list: readonly T[]): T | null => (list.length ? list[Math.floor(rng() * list.length)] : null);
const HALF = 12;

/** O bomb de cada round. O rival tem um lado preferido por half e volta nele em dois de cada três rounds. */
export function siteOf(seed: string, index: number): Site {
  const half = index < HALF ? 0 : index < HALF * 2 ? 1 : 2 + Math.floor((index - HALF * 2) / 3);
  const love: Site = createSeededRng(`${seed}:scene:love:${half}`)() < 0.5 ? 'A' : 'B';
  return createSeededRng(`${seed}:scene:site:${index}`)() < 0.64 ? love : love === 'A' ? 'B' : 'A';
}

function repeatsOf(seed: string, index: number): number {
  const start = index < HALF ? 0 : index < HALF * 2 ? HALF : HALF * 2 + 3 * Math.floor((index - HALF * 2) / 3);
  let count = 0;
  for (let before = index - 1; before >= start && siteOf(seed, before) === siteOf(seed, index); before -= 1) count += 1;
  return count;
}

function latelyOf(seed: string, index: number): Site | null {
  const start = index < HALF ? 0 : index < HALF * 2 ? HALF : HALF * 2 + 3 * Math.floor((index - HALF * 2) / 3);
  return index - 2 >= start && siteOf(seed, index - 1) === siteOf(seed, index - 2) ? siteOf(seed, index - 1) : null;
}

/** As granadas que o dinheiro comprou, com o segundo em que cada uma sai da mão. O suporte leva mais flash e segura mais. */
export function nadesOf(seed: string, index: number, kit: Kit, role: string | undefined): Array<{ nade: Nade; until: number }> {
  if (kit.nades < 0.25) return [];
  const rng = createSeededRng(`${seed}:scene:nades:${index}:${kit.id}`);
  const full: Nade[] = role === 'support' ? ['S', 'F', 'M', 'F'] : rng() < 0.6 ? ['S', 'F', 'M'] : ['F', 'S', 'F'];
  const count = kit.nades >= 0.9 ? full.length : kit.nades >= 0.5 ? 2 : 1;
  const bag = count === 1 ? [full[Math.floor(rng() * 3)]] : full.slice(0, count);
  return bag.map((nade) => ({ nade, until: 18 + rng() * 100 + (role === 'support' ? 18 : 0) }));
}

const ZONES: Zone[] = ['A', 'M', 'B'];

function zoneOf(input: SceneInput, site: Site): Zone {
  const { seed, index, role, side, cut } = input;
  const rng = createSeededRng(`${seed}:scene:zone:${index}:${cut.planted ? 'p' : 'o'}`);
  const roll = rng();
  if (cut.planted) return roll < 0.8 ? site : 'M';
  if (side === 'ct') {
    // O CT tem um lugar por half; quando o tempo passa ou alguém cai, ele já está mais perto da jogada.
    const home = pick(createSeededRng(`${seed}:scene:home:${index < HALF ? 0 : 1}`), role === 'awper' ? ['A', 'M', 'M', 'B'] as Zone[] : ZONES)!;
    return cut.index >= 2 && roll < 0.55 ? site : home;
  }
  if (role === 'lurker') return roll < 0.5 ? 'M' : roll < 0.85 ? (site === 'A' ? 'B' : 'A') : site;
  return cut.second < 45 && roll < 0.35 ? 'M' : site;
}

export function sceneOf(input: SceneInput): Scene {
  const { seed, index, map, side, mine, meId, cut, plant, kills, players, kits, hands } = input;
  const rival: TeamSide = mine === 'a' ? 'b' : 'a';
  const attackers: TeamSide = side === 't' ? mine : rival;
  const site = siteOf(seed, index);
  const zone = zoneOf(input, site);
  const spot = createSeededRng(`${seed}:scene:spot:${index}:${cut.planted ? 'p' : 'o'}:${zone}`);
  const zoned = placesFor(map, side, cut.planted, zone);
  const place = pick(spot, zoned.length ? zoned : placesFor(map, side, cut.planted, site));
  const near = pick(spot, zoned.filter((entry) => entry !== place));
  const theirs = placesFor(map, side === 't' ? 'ct' : 't', cut.planted, zone);
  const facing = pick(spot, theirs.filter((entry) => entry !== place && entry !== near));

  const dead = new Map(kills.map((kill) => [kill.victimId, kill.second]));
  const alive = (team: TeamSide) => players[team].filter((player) => !dead.has(player.id));

  // A C4: quem planta é quem levava, a não ser que ela tenha caído antes e outro pegou.
  const carry = createSeededRng(`${seed}:scene:bomb:${index}`);
  const first = pick(carry, players[attackers])!;
  const lost = carry() < 0.55 || !plant;
  const planter = plant?.byId ?? null;
  const planterDown = planter !== null && dead.has(planter);
  const carrier = lost || planterDown ? first.id : planter!;
  let bomb: BombState;
  if (cut.planted) bomb = 'planted';
  else {
    const fell = dead.get(carrier);
    const back = 6 + carry() * 26;
    const holder = fell === undefined ? carrier : cut.second - fell >= back ? (planter && !dead.has(planter) ? planter : pick(carry, alive(attackers))?.id ?? null) : null;
    bomb = holder === null ? 'down' : attackers === rival ? 'them' : holder === meId ? 'me' : 'mate';
  }

  const bag = (team: TeamSide, id: string): Nade[] => {
    const kit = kits[team].find((entry) => entry.id === id);
    if (!kit || dead.has(id)) return [];
    return nadesOf(seed, index, kit, players[team].find((player) => player.id === id)?.role ?? undefined).filter((entry) => entry.until > cut.second).map((entry) => entry.nade);
  };
  const myNades = bag(mine, meId);
  const teamNades = [...myNades, ...alive(mine).filter((player) => player.id !== meId).flatMap((player) => bag(mine, player.id))];

  // A vida: quem ganhou duelo quase nunca sai inteiro.
  const blood = createSeededRng(`${seed}:scene:hp:${index}`);
  let hp = 100;
  for (const kill of kills) {
    if (kill.killerId === meId) { const roll = blood(); hp -= roll < 0.35 ? 0 : 20 + Math.floor(blood() * 65); }
    else if (kill.killerSide === rival && blood() < 0.12) hp -= 10 + Math.floor(blood() * 40);
  }
  hp = Math.max(6, hp);

  const last = kills.at(-1);
  const victim = last && last.killerSide === rival ? players[mine].find((player) => player.id === last.victimId) : undefined;
  return {
    map: map ?? null, site, zone, place, near, facing, bomb, mine: myNades, team: teamNades, hp,
    fell: (victim?.role as PlayerRole | undefined) ?? null,
    kitDown: kits[mine].some((kit) => kit.defuser && dead.has(kit.id)),
    mateKit: alive(mine).some((player) => player.id !== meId && Boolean(hands.get(player.id)?.defuser)),
    quiet: cut.second - (last?.second ?? 0), repeats: repeatsOf(seed, index),
    theirNades: kits[rival].some((kit) => kit.nades >= 0.25),
    fresh: last?.killerId === meId && cut.second - last.second <= 6, lately: latelyOf(seed, index)
  };
}
