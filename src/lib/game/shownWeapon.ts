import type { BuyType, RoundDetail, RoundKill, TeamSide, Weapon } from './types';

/**
 * The weapon a kill shows on screen. The engine plays with 14 weapons, one per kind of buy (its headshot rate, kill reward
 * and flags come from them). Here each of them opens into the guns that share that buy in CS2: M4A1-S or M4A4, MAC-10 or
 * another SMG, USP-S or P2000, and so on. Nothing is drawn from the match: the choice comes from who shot and in which
 * round, so the same kill always shows the same gun, scores and saves do not change and the online server is not involved.
 */
export type ShownWeapon = Weapon
  | 'm4a4' | 'ssg08' | 'aug' | 'sg553' | 'mp7' | 'mp5' | 'ump45' | 'p90' | 'bizon' | 'p2000' | 'dualies' | 'cz75' | 'r8'
  | 'xm1014' | 'mag7' | 'nova' | 'sawedoff' | 'zeus' | 'he' | 'molotov' | 'incendiary';

type Options = Array<[ShownWeapon, number]>;
type ShownRound = Pick<RoundDetail, 'number' | 'sideA'> & Partial<Pick<RoundDetail, 'economy'>>;

/** 0 to 1, always the same for the same text (FNV-1a with a final mix). */
function roll(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
  return ((hash ^ (hash >>> 15)) >>> 0) / 0x100000000;
}

function choose(options: Options, value: number): ShownWeapon {
  let left = value * options.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [weapon, weight] of options) { left -= weight; if (left < 0) return weapon; }
  return options[0][0];
}

/** Guns bought with the same money as the engine's weapon. The usual gun keeps the first place of its list, and the others
 *  are frequent enough to be noticed in a series: UMP, Scout, Berettas and Five-SeveN before the rest. */
function optionsFor(weapon: Weapon, buy: BuyType, side: 'ct' | 't'): Options | null {
  switch (weapon) {
    case 'ak47': return [['ak47', 96], ['sg553', 4]];
    case 'galil': return [['galil', 66], ['ssg08', 18], ['ump45', 16]];
    case 'famas': return [['famas', 65], ['ssg08', 19], ['ump45', 16]];
    case 'mp9': return [['mp9', 52], ['ump45', 16], ['mp7', 9], ['mp5', 5], ['p90', 4], ['xm1014', 6], ['mag7', 6], ['nova', 2]];
    case 'mac10': return [['mac10', 56], ['ump45', 18], ['mp7', 7], ['mp5', 4], ['p90', 4], ['bizon', 3], ['xm1014', 5], ['sawedoff', 3]];
    // Pistol round: a Deagle is all of the money, most of the team buys Berettas or a P250.
    case 'deagle':
      if (buy === 'pistol') return [['deagle', 30], ['dualies', 42], ['p250', 28]];
      // Full buy: the pistol pulled when the rifle runs dry. Short of money: the round of the Scout too.
      if (buy === 'full') return [['deagle', 46], [side === 'ct' ? 'fiveseven' : 'tec9', 25], ['p250', 14], ['dualies', 12], ['r8', 3]];
      return [['deagle', 60], ['ssg08', 26], ['dualies', 11], ['r8', 3]];
    case 'p250': return side === 'ct'
      ? [['p250', 42], ['fiveseven', 28], ['dualies', 20], ['cz75', 10]]
      : [['p250', 48], ['tec9', 20], ['dualies', 22], ['cz75', 10]];
    case 'fiveseven': return [['fiveseven', 92], ['cz75', 8]];
    case 'tec9': return [['tec9', 90], ['cz75', 10]];
    // The rare kill without a gun: nearly all of them are grenades, a knife is an event.
    case 'knife': return [['he', 50], [side === 'ct' ? 'incendiary' : 'molotov', 32], ['zeus', 13], ['knife', 5]];
    default: return null;
  }
}

/** The exact gun behind the engine's weapon for someone who bought it: the player career decides it at the buy, so a gun
 *  that is kept stays the same gun round after round. */
export function gunBought(weapon: Weapon, buy: BuyType, side: 'ct' | 't', playerId: string, seed: string): ShownWeapon {
  if (weapon === 'm4a1') return roll(`${seed}:${playerId}:m4`) < 0.03 ? 'aug' : roll(`${playerId}:m4`) < 0.4 ? 'm4a4' : 'm4a1';
  if (weapon === 'usp') return roll(`${playerId}:pistol`) < 0.1 ? 'p2000' : 'usp';
  const options = optionsFor(weapon, buy, side);
  return options ? choose(options, roll(`${seed}:${playerId}:${weapon}`)) : weapon;
}

export function shownWeapon(kill: RoundKill, round: ShownRound): ShownWeapon {
  if (kill.gun) return kill.gun as ShownWeapon;
  const team: TeamSide = kill.killerSide;
  const side = team === 'a' ? round.sideA : round.sideA === 'ct' ? 't' : 'ct';
  // A player keeps the same M4 and the same starting pistol for life.
  if (kill.weapon === 'm4a1') return roll(`${kill.killerId}:${round.number}:m4`) < 0.03 ? 'aug' : roll(`${kill.killerId}:m4`) < 0.4 ? 'm4a4' : 'm4a1';
  if (kill.weapon === 'usp') return roll(`${kill.killerId}:pistol`) < 0.1 ? 'p2000' : 'usp';
  // In the air it is a blade or a Zeus: a grenade has no jump.
  const options = kill.weapon === 'knife' && kill.airborne ? [['zeus', 75], ['knife', 25]] as Options : optionsFor(kill.weapon, round.economy?.[team]?.buy ?? 'full', side);
  if (!options) return kill.weapon;
  // One gun per player per round; grenades and blades are per kill.
  return choose(options, roll(`${kill.killerId}:${round.number}:${kill.weapon}${kill.weapon === 'knife' ? `:${kill.victimId}` : ''}`));
}
