// src/lib/game/playerCareer/midround/wallet.ts
// A economia da carreira, jogador por jogador: cada um dos 10 tem dinheiro, arma, colete e kit. Quem sobrevive fica com
// a arma, quem morre compra de novo, quem tem sobra dropa para quem falta. O tipo de compra do time sai do que os cinco
// têm na mão, e a arma do feed é a que o jogador comprou, guardou ou pegou do chão.
//
// Preços e prêmios do CS2, conferidos em 25/12/2026:
//   preços: https://www.csdb.gg/economy-guide (revisado em 13/07/2026); prêmios, bônus de derrota e US$ 50 por TR
//   derrubado: https://prosettings.net/blog/cs2-economy-guide/ e
//   https://dust2.us/news/63719/how-does-the-new-cs2-economy-change-affect-the-ct-side ; bônus de plant perdido em US$ 600
//   desde a atualização de 23/05/2024. MP9, Deagle, P250, Five-SeveN, Tec-9 e colete sozinho não estão nessas páginas: vale
//   o preço conhecido do jogo.
import { gunBought, type ShownWeapon } from '../../shownWeapon';
import type { SeededRng } from '../../simulation';
import type { BuyType, MapSide, Player, RoundEnding, RoundKill, TeamEconomy, Weapon } from '../../types';

export const START_MONEY = 800;
export const OVERTIME_MONEY = 10000;
export const MAX_MONEY = 16000;
export const WIN_REWARD: Record<RoundEnding, number> = { elimination: 3250, time: 3250, bomb: 3500, defuse: 3500 };
/** Cada half começa um degrau acima: perder o pistol paga 1.900. Vitória desce um degrau. */
export const LOSS_BONUS = [1400, 1900, 2400, 2900, 3400];
export const PLANT_LOST_BONUS = 600;
export const BOMB_REWARD = 300;
export const CT_KILL_BONUS = 50;
export const KILL_REWARD: Record<Weapon, number> = {
  ak47: 300, m4a1: 300, famas: 300, galil: 300, awp: 100, usp: 300, glock: 300, deagle: 300,
  fiveseven: 300, p250: 300, tec9: 300, mac10: 600, mp9: 600, knife: 300
};
export const PRICE: Record<Weapon, number> = {
  ak47: 2700, m4a1: 2900, famas: 2050, galil: 1800, awp: 4750, usp: 0, glock: 0, deagle: 700,
  fiveseven: 500, p250: 300, tec9: 500, mac10: 1050, mp9: 1250, knife: 0
};
export const ARMOR_PRICE = 1000;
export const KIT_PRICE = 400;
export const NADES_PRICE = 700;

/** O que o IGL (ou o time sozinho) manda comprar. `mixed` é a compra parcial: SMG, pistola boa e colete. */
export type TeamPlan = 'eco' | 'force' | 'mixed';
/** O que o jogador faz com o próprio dinheiro quando a escolha é dele. */
export type OwnPlan = 'save' | 'rifle' | 'smg' | 'pistol' | 'armor' | 'nades' | 'scout' | 'give' | 'all-in';

export interface Kit {
  id: string;
  money: number;
  /** Arma principal na mão; null é só a pistola. */
  gun: Weapon | null;
  /** O modelo exato da arma, para o feed e para a tela. */
  model: ShownWeapon | null;
  pistol: Weapon;
  pistolModel: ShownWeapon;
  armor: boolean;
  defuser: boolean;
  /** Granadas: 0 sem nada, 1 completo. */
  nades: number;
  /** A arma veio do chão (do adversário ou de um parceiro que caiu). */
  picked: boolean;
  /** A arma veio de drop neste round. */
  dropped: boolean;
  /** Chegou neste round com a arma do round passado. */
  kept: boolean;
}

const RIFLES: Weapon[] = ['ak47', 'm4a1', 'awp', 'galil', 'famas'];
export const isRifle = (gun: Weapon | null): boolean => gun !== null && RIFLES.includes(gun);
/** Quanto cada arma vale no round, com colete (1 = AK ou M4). */
const GUN_VALUE: Partial<Record<Weapon, number>> = { ak47: 1, m4a1: 1, awp: 1.1, galil: 0.84, famas: 0.84, mp9: 0.6, mac10: 0.6, deagle: 0.44, tec9: 0.34, fiveseven: 0.34, p250: 0.28 };
const BARE_VALUE = 0.17;
const NO_ARMOR = 0.7;

export const freshKit = (id: string, side: MapSide, money = START_MONEY): Kit => ({
  id, money, gun: null, model: null, pistol: side === 'ct' ? 'usp' : 'glock', pistolModel: side === 'ct' ? 'usp' : 'glock',
  armor: false, defuser: false, nades: 0, picked: false, dropped: false, kept: false
});

export const kitValue = (kit: Kit): number => {
  const base = Math.max(kit.gun ? GUN_VALUE[kit.gun] ?? BARE_VALUE : 0, GUN_VALUE[kit.pistol] ?? BARE_VALUE);
  return base * (kit.armor ? 1 : NO_ARMOR) * (0.96 + 0.04 * kit.nades);
};

/** Vantagem de round do que o time tem na mão, na régua do motor (compra cheia 0,35, eco perto de 0). */
export const teamEdge = (kits: Kit[]): number => 0.35 * (kits.reduce((sum, kit) => sum + kitValue(kit), 0) / Math.max(1, kits.length) - 0.1) / 0.9;

const average = (kits: Kit[], value: (kit: Kit) => number) => kits.reduce((sum, kit) => sum + value(kit), 0) / Math.max(1, kits.length);
export const teamMoney = (kits: Kit[]): number => average(kits, (kit) => kit.money);
/** Dinheiro mais o que já está na mão: é o que decide a compra do time. */
export const teamWealth = (kits: Kit[]): number => average(kits, (kit) => kit.money + (kit.gun ? PRICE[kit.gun] : 0) + (kit.armor ? ARMOR_PRICE * 0.6 : 0));

export interface BuyContext {
  side: MapSide;
  pistolRound: boolean;
  /** Não existe round seguinte para guardar: fim de half ou match point contra. */
  allIn: boolean;
  plan: TeamPlan | null;
  /** O eco do round passado foi de propósito: agora o time compra assim que der. */
  savedForBuy: boolean;
  awpers: string[];
  own?: { id: string; plan: OwnPlan } | null;
  seed: string;
  rng: SeededRng;
}

const setGun = (kit: Kit, gun: Weapon, context: BuyContext, buy: BuyType) => {
  kit.gun = gun;
  kit.model = gunBought(gun, buy, context.side, kit.id, context.seed);
  kit.picked = false;
  kit.kept = false;
};
const setPistol = (kit: Kit, pistol: Weapon, context: BuyContext, buy: BuyType) => {
  kit.pistol = pistol;
  kit.pistolModel = gunBought(pistol, buy, context.side, kit.id, context.seed);
};
const pay = (kit: Kit, price: number): boolean => {
  if (kit.money < price) return false;
  kit.money -= price;
  return true;
};
const armorUp = (kit: Kit) => { if (!kit.armor && pay(kit, ARMOR_PRICE)) kit.armor = true; };
const extras = (kit: Kit, side: MapSide, keep = 0) => {
  if (side === 'ct' && !kit.defuser && kit.money - KIT_PRICE >= keep && pay(kit, KIT_PRICE)) kit.defuser = true;
  const spare = Math.max(0, Math.min(NADES_PRICE * (1 - kit.nades), kit.money - keep));
  if (spare >= 200) { kit.money -= spare; kit.nades = Math.min(1, kit.nades + spare / NADES_PRICE); }
};

const rifleOf = (side: MapSide): Weapon => (side === 'ct' ? 'm4a1' : 'ak47');
const cheapRifleOf = (side: MapSide): Weapon => (side === 'ct' ? 'famas' : 'galil');
const smgOf = (side: MapSide): Weapon => (side === 'ct' ? 'mp9' : 'mac10');
const goodPistolOf = (side: MapSide): Weapon => (side === 'ct' ? 'fiveseven' : 'tec9');

function spendAll(kit: Kit, context: BuyContext) {
  const { side } = context;
  if (!isRifle(kit.gun)) {
    const need = kit.armor ? 0 : ARMOR_PRICE;
    if (kit.money >= PRICE[rifleOf(side)] + need) { pay(kit, PRICE[rifleOf(side)]); setGun(kit, rifleOf(side), context, 'force'); }
    else if (kit.money >= PRICE[cheapRifleOf(side)] + need) { pay(kit, PRICE[cheapRifleOf(side)]); setGun(kit, cheapRifleOf(side), context, 'force'); }
    else if (!kit.gun && kit.money >= PRICE[smgOf(side)] + need) { pay(kit, PRICE[smgOf(side)]); setGun(kit, smgOf(side), context, 'force'); }
    else if (!kit.gun && kit.money >= PRICE.deagle + need) { pay(kit, PRICE.deagle); setPistol(kit, 'deagle', context, 'force'); }
    else if (!kit.gun && kit.money >= PRICE.p250 + need) { pay(kit, PRICE.p250); setPistol(kit, 'p250', context, 'force'); }
  }
  armorUp(kit);
  if (!kit.gun && kit.pistol !== 'deagle' && kit.money >= PRICE[goodPistolOf(side)] && context.rng() < 0.6) { pay(kit, PRICE[goodPistolOf(side)]); setPistol(kit, goodPistolOf(side), context, 'force'); }
  extras(kit, side);
}

function saveUp(kit: Kit, context: BuyContext) {
  if (kit.gun || kit.money < PRICE.p250 || context.rng() >= 0.45) return;
  // Eco é eco: no máximo uma pistola barata, e só se não atrapalhar a compra seguinte.
  if (kit.money >= 700 && context.rng() < 0.35) { pay(kit, PRICE[goodPistolOf(context.side)]); setPistol(kit, goodPistolOf(context.side), context, 'eco'); }
  else { pay(kit, PRICE.p250); setPistol(kit, 'p250', context, 'eco'); }
}

function mixedBuy(kit: Kit, context: BuyContext) {
  if (!kit.gun && kit.money >= PRICE[smgOf(context.side)] + ARMOR_PRICE + 900) { pay(kit, PRICE[smgOf(context.side)]); setGun(kit, smgOf(context.side), context, 'force'); }
  else if (!kit.gun && kit.money >= PRICE.p250) { pay(kit, PRICE.p250); setPistol(kit, 'p250', context, 'force'); }
  armorUp(kit);
}

function fullBuy(kits: Kit[], context: BuyContext) {
  const { side } = context;
  const rifle = rifleOf(side);
  // O AWPer com dinheiro compra a AWP mesmo com um rifle na mão (que vai para quem está sem) ou sem sobrar para o colete.
  const awper = kits.find((kit) => context.awpers.includes(kit.id) && kit.money >= PRICE.awp);
  if (awper && !kits.some((kit) => kit.gun === 'awp') && context.rng() < 0.85) {
    const mate = isRifle(awper.gun) ? kits.find((kit) => kit !== awper && !isRifle(kit.gun)) : undefined;
    if (mate) { mate.gun = awper.gun; mate.model = awper.model; mate.kept = false; mate.dropped = true; }
    pay(awper, PRICE.awp);
    setGun(awper, 'awp', context, 'full');
  }
  for (const kit of kits) {
    const need = kit.armor ? 0 : ARMOR_PRICE;
    if (!isRifle(kit.gun) && kit.money >= PRICE[rifle] + need) { pay(kit, PRICE[rifle]); setGun(kit, rifle, context, 'full'); }
  }
  // Quem sobra dropa para quem falta: o mais rico primeiro.
  for (const poor of kits.filter((kit) => !isRifle(kit.gun)).sort((left, right) => right.money - left.money)) {
    const rich = kits.filter((kit) => kit !== poor && kit.money >= PRICE[rifle]).sort((left, right) => right.money - left.money)[0];
    if (!rich) break;
    pay(rich, PRICE[rifle]);
    setGun(poor, rifle, context, 'full');
    poor.dropped = true;
  }
  for (const kit of kits) { if (!isRifle(kit.gun)) spendAll(kit, context); armorUp(kit); extras(kit, side); }
}

function pistolBuy(kit: Kit, context: BuyContext) {
  const roll = context.rng();
  if (roll < 0.55) { kit.money -= 650; kit.armor = true; }
  else if (roll < 0.75) { pay(kit, PRICE.p250); setPistol(kit, 'p250', context, 'pistol'); extras(kit, context.side, 0); }
  else if (roll < 0.87) { pay(kit, PRICE.deagle); setPistol(kit, 'deagle', context, 'pistol'); }
  else extras(kit, context.side, 0);
}

/** A escolha do próprio jogador entra no lugar do que o time faria com o dinheiro dele. */
function ownBuy(kit: Kit, plan: OwnPlan, kits: Kit[], context: BuyContext) {
  const { side } = context;
  if (plan === 'save') return;
  if (plan === 'give') {
    const mate = kits.filter((other) => other !== kit && !isRifle(other.gun))[0];
    if (mate && kit.gun) { mate.gun = kit.gun; mate.model = kit.model; mate.dropped = true; kit.gun = null; kit.model = null; }
    else if (mate && pay(kit, PRICE[rifleOf(side)])) { setGun(mate, rifleOf(side), context, 'force'); mate.dropped = true; }
    if (pay(kit, PRICE.p250)) setPistol(kit, 'p250', context, 'force');
    armorUp(kit);
    return;
  }
  if (plan === 'rifle' && !isRifle(kit.gun)) {
    const gun = kit.money >= PRICE[rifleOf(side)] ? rifleOf(side) : cheapRifleOf(side);
    if (pay(kit, PRICE[gun])) setGun(kit, gun, context, 'force');
  }
  if (plan === 'scout' && !isRifle(kit.gun) && pay(kit, 1700)) { setGun(kit, cheapRifleOf(side), context, 'force'); kit.model = 'ssg08'; }
  if (plan === 'smg' && !kit.gun && pay(kit, PRICE[smgOf(side)])) setGun(kit, smgOf(side), context, 'force');
  if (plan === 'pistol' && !kit.gun && pay(kit, PRICE.deagle)) setPistol(kit, 'deagle', context, 'force');
  if (plan === 'nades') { extras(kit, side); return; }
  if (plan === 'all-in') { spendAll(kit, context); return; }
  armorUp(kit);
}

/** O time vai de compra cheia, força ou eco? As faixas são as do motor (eco abaixo de 1.900, força até 3.600), contando
 *  a arma que já está na mão. */
export function buyStance(kits: Kit[], context: BuyContext): 'full' | TeamPlan {
  const wealth = teamWealth(kits);
  if (context.plan) return context.plan;
  if (wealth >= 3600 || (context.savedForBuy && wealth >= 3300)) return 'full';
  if (context.allIn) return 'force';
  if (wealth < 1900) return 'eco';
  return wealth >= 3300 && context.rng() < 0.3 ? 'eco' : 'force';
}

/** Compra do time inteiro: gasta de cada um e devolve o resumo que o resto do jogo já entende. */
export function buyRound(kits: Kit[], context: BuyContext): { economy: TeamEconomy; stance: 'pistol' | 'full' | TeamPlan } {
  const money = Math.round(teamMoney(kits));
  for (const kit of kits) {
    kit.dropped = false;
    kit.kept = kit.gun !== null;
  }
  const own = context.own ? kits.find((kit) => kit.id === context.own!.id) : undefined;
  const rest = own ? kits.filter((kit) => kit !== own) : kits;
  const keptAwp = kits.some((kit) => kit.gun === 'awp');
  if (context.pistolRound) {
    if (own) {
      if (context.own!.plan === 'armor') { own.money -= 650; own.armor = true; }
      else ownBuy(own, context.own!.plan, kits, context);
    }
    for (const kit of rest) pistolBuy(kit, context);
    return { economy: { buy: 'pistol', awp: false, money }, stance: 'pistol' };
  }
  const stance = buyStance(kits, context);
  if (own) ownBuy(own, context.own!.plan, kits, context);
  if (stance === 'full') fullBuy(rest, context);
  else for (const kit of rest) (stance === 'force' ? spendAll : stance === 'mixed' ? mixedBuy : saveUp)(kit, context);
  const awp = kits.some((kit) => kit.gun === 'awp');
  // Quantos estão armados de verdade: é daí que sai o nome da compra.
  const armed = kits.filter((kit) => isRifle(kit.gun) && kit.armor).length;
  const guns = kits.filter((kit) => kit.gun !== null).length;
  const buy: BuyType = armed >= 4 ? 'full' : stance === 'eco' && guns <= 2 ? 'eco' : guns >= 1 || average(kits, kitValue) >= 0.27 ? 'force' : 'eco';
  return { economy: { buy, awp: awp && !keptAwp, ...(awp && keptAwp ? { awpKept: true } : {}), money }, stance };
}

const better = (left: Weapon | null, right: Weapon | null) => (left ? GUN_VALUE[left] ?? 0 : 0) > (right ? GUN_VALUE[right] ?? 0 : 0) + 0.15;

/** Pega a arma de quem acabou de cair, quando ela é bem melhor que a dele: sempre igual para a mesma kill. */
const PICKUP_CHANCE = 0.45;

/** As mãos de todo mundo depois das kills: quem morreu largou tudo, quem matou pode ter trocado de arma. */
export function handsAfter(kits: Record<'a' | 'b', Kit[]>, kills: Array<Pick<RoundKill, 'killerId' | 'victimId' | 'killerSide'>>, luck: (key: string) => number): Map<string, Kit> {
  const hands = new Map<string, Kit>();
  for (const kit of [...kits.a, ...kits.b]) hands.set(kit.id, { ...kit });
  for (const kill of kills) {
    const killer = hands.get(kill.killerId);
    const victim = hands.get(kill.victimId);
    if (killer && victim && victim.gun && better(victim.gun, killer.gun) && luck(`${kill.killerId}:${kill.victimId}`) < PICKUP_CHANCE) {
      killer.gun = victim.gun;
      killer.model = victim.model;
      killer.picked = true;
      killer.kept = false;
    }
    if (victim) { victim.gun = null; victim.model = null; victim.armor = false; victim.defuser = false; victim.nades = 0; }
  }
  return hands;
}

export interface Payday {
  winner: 'a' | 'b';
  ending: RoundEnding;
  sides: Record<'a' | 'b', MapSide>;
  kills: RoundKill[];
  plantedById?: string;
  defusedById?: string;
}

/** Paga o round e deixa cada um com o que sobrou na mão. Devolve o degrau novo do bônus de derrota de cada time. */
export function settleRound(kits: Record<'a' | 'b', Kit[]>, steps: Record<'a' | 'b', number>, pay: Payday, luck: (key: string) => number): Record<'a' | 'b', number> {
  const hands = handsAfter(kits, pay.kills, luck);
  const dead = new Set(pay.kills.map((kill) => kill.victimId));
  const next = { ...steps };
  // As armas largas de quem caiu do lado perdedor: ficam no chão para o vencedor vivo.
  const ground = kits[pay.winner === 'a' ? 'b' : 'a'].filter((kit) => dead.has(kit.id) && isRifle(kit.gun)).map((kit) => ({ gun: kit.gun, model: kit.model }));
  for (const side of ['a', 'b'] as const) {
    const won = side === pay.winner;
    const mapSide = pay.sides[side];
    const enemyDown = pay.kills.filter((kill) => kill.killerSide === side).length;
    const team = !won && mapSide === 't' && pay.plantedById ? PLANT_LOST_BONUS : 0;
    const bonus = LOSS_BONUS[Math.min(LOSS_BONUS.length - 1, steps[side])];
    for (const kit of kits[side]) {
      const hand = hands.get(kit.id)!;
      const alive = !dead.has(kit.id);
      let income = won ? WIN_REWARD[pay.ending] : pay.ending === 'time' && mapSide === 't' && alive ? 0 : bonus + team;
      for (const kill of pay.kills) if (kill.killerId === kit.id) income += KILL_REWARD[kill.weapon];
      if (mapSide === 'ct') income += CT_KILL_BONUS * enemyDown;
      if (kit.id === pay.plantedById || kit.id === pay.defusedById) income += BOMB_REWARD;
      Object.assign(kit, hand, { money: Math.min(MAX_MONEY, kit.money + income), nades: alive ? hand.nades * 0.4 : 0, dropped: false });
      if (!alive) { kit.pistol = mapSide === 'ct' ? 'usp' : 'glock'; kit.pistolModel = kit.pistol as ShownWeapon; }
      if (won && alive && !isRifle(kit.gun) && ground.length) {
        const found = ground.shift()!;
        kit.gun = found.gun;
        kit.model = found.model;
        kit.picked = true;
      }
    }
    next[side] = won ? Math.max(0, steps[side] - 1) : Math.min(LOSS_BONUS.length - 1, steps[side] + 1);
  }
  return next;
}

/** O AWPer do time: a função, ou quem é bom de AWP. */
export const awpersOf = (players: Player[]): string[] => {
  const byRole = players.filter((player) => player.role === 'awper');
  return (byRole.length ? byRole : players.filter((player) => (player.awp ?? 0) >= 85)).map((player) => player.id);
};
