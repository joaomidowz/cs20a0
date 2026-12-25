// src/lib/game/playerCareer/midround/timeline.ts
// O relógio do round da carreira. O motor diz quem ganhou, como acabou e a ordem das kills; aqui cada coisa ganha o seu
// segundo (kills, plant, defuse) e o round pode parar no meio e continuar com quem está vivo. Regras que nunca quebram: a
// C4 só entra com TR vivo, só explode 40 segundos depois e com CT vivo, só é desarmada por CT vivo, morto não mata.
import { assistFor, HEADSHOT_RATE, hotHand, killerWeight, killFlags, pickHighlight, roleOf, victimWeight, type RoundDraft } from '../../rounds';
import type { SeededRng } from '../../simulation';
import type { MapSide, Player, Roster, RoundEnding, RoundKill, TeamSide, Weapon } from '../../types';
import { BOMB_SECONDS, ROUND_SECONDS } from './clock';

export { BOMB_SECONDS, ROUND_SECONDS };

const other = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const nickOf = (player: Player) => player.nickname?.trim() || player.id;
const drawOne = <T,>(rng: SeededRng, list: T[], weight: (item: T) => number): T => {
  let cursor = rng() * list.reduce((sum, item) => sum + weight(item), 0);
  for (const item of list) { cursor -= weight(item); if (cursor <= 0) return item; }
  return list[list.length - 1];
};

export interface Plant { /** Quantas kills já tinham saído. */ index: number; second: number; byId: string }

export interface RoundCut {
  /** Kills que já aconteceram. */
  index: number;
  second: number;
  planted: boolean;
  plantSecond: number | null;
}

type Rosters = Record<TeamSide, Roster>;
export const tSideOf = (sides: Record<TeamSide, MapSide>): TeamSide => (sides.a === 't' ? 'a' : 'b');

/** Vivos de cada lado depois de cada kill (posição 0 é o começo do round). */
export function aliveSteps(kills: Array<Pick<RoundKill, 'killerSide'>>): Array<Record<TeamSide, number>> {
  const steps = [{ a: 5, b: 5 }];
  for (const kill of kills) {
    const last = steps[steps.length - 1];
    steps.push({ ...last, [other(kill.killerSide)]: last[other(kill.killerSide)] - 1 });
  }
  return steps;
}

export const aliveAfter = (roster: Roster, kills: RoundKill[]): Player[] => {
  const dead = new Set(kills.map((kill) => kill.victimId));
  return roster.players.filter((player) => !dead.has(player.id));
};

const PLANT_WEIGHT = [1, 2, 4, 5, 4, 3, 2, 1, 1];
/** O TR que elimina os CTs já tinha plantado em pouco mais da metade das vezes. */
const PLANT_BEFORE_WIPE = 0.55;

const sorted = (rng: SeededRng, count: number, from: number, to: number) => Array.from({ length: count }, () => from + rng() * Math.max(1, to - from)).sort((left, right) => left - right);

/** Dá o segundo de cada kill e escreve a bomba do round recém-aberto. */
export function layTimeline(draft: RoundDraft, rosters: Rosters, rng: SeededRng): Plant | null {
  const t = tSideOf(draft.sides);
  const ct = other(t);
  const count = draft.kills.length;
  const steps = aliveSteps(draft.kills);
  // C4 que explode com os cinco CTs mortos, ou tempo que acaba com os cinco TRs mortos, é eliminação.
  if ((draft.ending === 'bomb' && steps[count][ct] === 0) || (draft.ending === 'time' && steps[count][t] === 0)) draft.ending = 'elimination';
  const both = steps.flatMap((step, index) => (step[t] > 0 && step[ct] > 0 ? [index] : []));
  const wants = draft.ending === 'bomb' || draft.ending === 'defuse' || (draft.ending === 'elimination' && draft.winner === t && rng() < PLANT_BEFORE_WIPE);
  const plantIndex = wants && both.length ? drawOne(rng, both, (index) => PLANT_WEIGHT[index] ?? 1) : null;
  if (plantIndex === null) {
    const limit = draft.ending === 'time' ? 113 : 104;
    sorted(rng, count, 12, limit).forEach((second, index) => { draft.kills[index].second = Math.round(second); });
    draft.bomb = null;
    return null;
  }
  const plantSecond = Math.round(clamp(40 + plantIndex * 5 + rng() * 42, 40, 108));
  sorted(rng, plantIndex, 12, plantSecond - 3).forEach((second, index) => { draft.kills[index].second = Math.round(second); });
  sorted(rng, count - plantIndex, plantSecond + 3, plantSecond + (draft.ending === 'defuse' ? 27 : 36)).forEach((second, index) => { draft.kills[plantIndex + index].second = Math.round(second); });
  const planter = drawOne(rng, aliveAfter(rosters[t], draft.kills.slice(0, plantIndex)), () => 1);
  const plant = { index: plantIndex, second: plantSecond, byId: planter.id };
  writeBomb(draft, plant, rosters, rng, null);
  return plant;
}

/** Escreve quem plantou e, se foi o caso, quem desarmou e quando. */
function writeBomb(draft: RoundDraft, plant: Plant | null, rosters: Rosters, rng: SeededRng, defuserId: string | null) {
  if (!plant) { draft.bomb = null; return; }
  const t = tSideOf(draft.sides);
  const ct = other(t);
  const planter = rosters[t].players.find((player) => player.id === plant.byId);
  draft.bomb = { plantedById: plant.byId, plantedByName: planter ? nickOf(planter) : plant.byId, plantSecond: plant.second };
  if (draft.ending !== 'defuse') return;
  const alive = aliveAfter(rosters[ct], draft.kills);
  const defuser = alive.find((player) => player.id === defuserId) ?? drawOne(rng, alive, () => 1);
  const last = Math.max(plant.second, draft.kills.at(-1)?.second ?? 0);
  draft.bomb.defusedById = defuser.id;
  draft.bomb.defusedByName = nickOf(defuser);
  draft.bomb.defuseSecond = Math.round(clamp(last + 6 + rng() * 5, plant.second + 7, plant.second + BOMB_SECONDS - 1));
}

/** O que a escolha manda você fazer daqui para a frente. */
export type RoundAct = 'kill' | 'save' | 'plant' | 'defuse' | 'support' | 'hold' | 'none';

export interface ResumeInput {
  draft: RoundDraft;
  cut: RoundCut;
  plant: Plant | null;
  /** Quem leva o round depois da escolha. */
  winner: TeamSide;
  me: { id: string; side: TeamSide; act: RoundAct } | null;
  /** Quem do seu lado guarda a arma: não pode morrer (a sua, a de todo mundo ou só as boas). */
  safe?: string[];
  rosters: Rosters;
  /** 0 a 1: o seu duelo contra eles. */
  duel: number;
  weapon: (side: TeamSide, killer: Player, kills: RoundKill[], rng: SeededRng) => { weapon: Weapon; gun?: string };
  killFactor: (side: TeamSide, player: Player, kills: RoundKill[]) => number;
  awpHolder: (side: TeamSide, kills: RoundKill[]) => string | null;
  rng: SeededRng;
}

/** Continua o round do ponto em que parou, com quem está vivo, e reescreve o rascunho até o fim. Devolve a C4. */
export function resumeRound(input: ResumeInput): Plant | null {
  const { draft, cut, winner, me, rosters, rng } = input;
  const loser = other(winner);
  const t = tSideOf(draft.sides);
  const ct = other(t);
  const kills = draft.kills.slice(0, cut.index);
  const alive: Record<TeamSide, Player[]> = { a: aliveAfter(rosters.a, kills), b: aliveAfter(rosters.b, kills) };
  const act = me && alive[me.side].some((player) => player.id === me.id) ? me.act : 'none';
  let plant: Plant | null = cut.planted && input.plant ? input.plant : null;

  // Quem não pode morrer: quem guardou a arma e quem desarmou.
  const safe = new Set(input.safe ?? []);
  const saving = Boolean(me && me.side === loser && safe.size);
  if (me && act === 'defuse' && winner === me.side) safe.add(me.id);

  // Como o round pode acabar daqui, e se ainda vai ter plant.
  let ending: RoundEnding;
  let plantsLater = false;
  const wipe = alive[loser].length <= 1 ? 0.8 : alive[loser].length === 2 ? 0.62 : 0.5;
  if (winner === t) {
    if (plant) ending = saving || rng() >= wipe ? 'bomb' : 'elimination';
    else { ending = saving || rng() >= wipe ? 'bomb' : 'elimination'; plantsLater = ending === 'bomb' || act === 'plant' || rng() < 0.45; }
  } else if (plant) ending = 'defuse';
  else {
    const roll = rng();
    plantsLater = act === 'plant' ? rng() < 0.55 : !saving && roll < 0.22;
    ending = plantsLater ? 'defuse' : saving || roll > 0.86 ? 'time' : 'elimination';
  }
  // Tarde demais para plantar: o relógio decide.
  if (plantsLater && cut.second > ROUND_SECONDS - 6) {
    plantsLater = false;
    ending = winner === t ? 'elimination' : saving ? 'time' : ending === 'defuse' ? 'elimination' : ending;
  }

  const enemies = alive[loser].filter((player) => !safe.has(player.id)).length;
  let winnerKills = ending === 'elimination' ? alive[loser].length : Math.min(enemies, Math.floor(rng() * alive[loser].length));
  if (ending === 'elimination' && enemies < alive[loser].length) { winnerKills = enemies; ending = winner === t ? (plant || plantsLater ? 'bomb' : 'elimination') : plant || plantsLater ? 'defuse' : 'time'; }
  const loserRoom = Math.max(0, alive[winner].filter((player) => !safe.has(player.id)).length - (safe.size && [...safe].some((id) => alive[winner].some((player) => player.id === id)) ? 0 : 1));
  const loserKills = saving ? Math.min(loserRoom, rng() < 0.25 ? 1 : 0) : Math.min(loserRoom, Math.floor(rng() * (Math.min(alive[loser].length, loserRoom) + 1)));
  const order: TeamSide[] = [...Array<TeamSide>(Math.max(0, winnerKills - (ending === 'elimination' ? 1 : 0))).fill(winner), ...Array<TeamSide>(loserKills).fill(loser)];
  for (let cursor = order.length - 1; cursor > 0; cursor -= 1) {
    const target = Math.floor(rng() * (cursor + 1));
    [order[cursor], order[target]] = [order[target], order[cursor]];
  }
  if (ending === 'elimination') order.push(winner);

  // "Ir para o duelo" quer dizer que o próximo duelo é seu: você derruba ou cai nele.
  let myDuel: 'win' | 'lose' | null = null;
  if (me && act === 'kill') {
    const mine = me.side;
    const wins = rng() < clamp((mine === winner ? 0.66 : 0.2) + (input.duel - 0.5) * 0.6, 0.12, 0.9);
    const first = order.indexOf(wins ? mine : other(mine));
    if (first > 0) { order.splice(first, 1); order.unshift(wins ? mine : other(mine)); }
    if (first >= 0 && !(ending === 'elimination' && order.at(-1) !== winner)) myDuel = wins ? 'win' : 'lose';
    // Reordenar não pode deixar o perdedor matar depois de eliminado: o último tiro é sempre do vencedor.
    if (ending === 'elimination' && order.at(-1) !== winner) { const last = order.lastIndexOf(winner); order.splice(last, 1); order.push(winner); myDuel = null; }
  }

  // O relógio do que falta: plant (se ainda vem) e cada kill no seu segundo.
  const limit = plant ? plant.second + BOMB_SECONDS - 3 : ROUND_SECONDS - 2;
  const start = Math.min(cut.second + 2, limit - 1);
  let plantAt: number | null = null;
  if (!plant && plantsLater) {
    // Quem escolheu plantar planta agora; senão a C4 entra em algum momento com os dois lados vivos.
    const until = act === 'plant' ? 0 : order.length;
    const left = { a: alive.a.length, b: alive.b.length };
    const slots = [0];
    for (let index = 0; index < until; index += 1) { left[other(order[index])] -= 1; if (left[t] > 0 && left[ct] > 0) slots.push(index + 1); else break; }
    plantAt = slots[Math.floor(rng() * slots.length)];
  }
  const before = plantAt === null ? order.length : plantAt;
  const plantSecond = plantAt === null ? null : Math.round(clamp(cut.second + 5 + before * 5 + rng() * 12, cut.second + 4, ROUND_SECONDS - 1));
  const beforeTimes = sorted(rng, before, start, plantSecond === null ? limit : plantSecond - 1);
  const afterTimes = plantSecond === null ? [] : sorted(rng, order.length - before, plantSecond + 3, plantSecond + BOMB_SECONDS - (ending === 'defuse' ? 10 : 4));
  const times = [...beforeTimes, ...afterTimes].map(Math.round);
  if (plant && ending === 'defuse') times.forEach((time, index) => { times[index] = Math.min(time, plant!.second + BOMB_SECONDS - 9); });

  const killsBy = new Map<string, number>();
  for (const kill of kills) killsBy.set(kill.killerId, (killsBy.get(kill.killerId) ?? 0) + 1);
  const doPlant = (index: number) => {
    if (plantSecond === null) return;
    const planter = act === 'plant' && me ? alive[t].find((player) => player.id === me.id) : undefined;
    plant = { index: kills.length, second: plantSecond, byId: (planter ?? drawOne(rng, alive[t], () => 1)).id };
    void index;
  };
  order.forEach((side, index) => {
    if (index === plantAt) doPlant(index);
    const enemy = other(side);
    const shooters = alive[side];
    const targets = alive[enemy].filter((player) => !safe.has(player.id));
    if (!shooters.length || !targets.length) return;
    const awp = input.awpHolder(side, kills);
    const duelNow = index === 0 && myDuel && me;
    const killer = (duelNow && myDuel === 'win' && side === me!.side ? shooters.find((player) => player.id === me!.id) : undefined)
      ?? drawOne(rng, shooters, (player) => killerWeight(player, awp === player.id, roleOf(player, rosters[side])) * hotHand(player, killsBy.get(player.id) ?? 0) * input.killFactor(side, player, kills) * (me && player.id === me.id && saving ? 0.15 : 1));
    const victim = (duelNow && myDuel === 'lose' && enemy === me!.side ? targets.find((player) => player.id === me!.id) : undefined)
      // Quem segura ou joga de apoio se expõe menos na próxima troca.
      ?? drawOne(rng, targets, (player) => victimWeight(player) * (me && player.id === me.id && index === 0 && (act === 'hold' || act === 'support') ? 0.5 : 1));
    alive[enemy] = alive[enemy].filter((player) => player.id !== victim.id);
    const { weapon, gun } = input.weapon(side, killer, kills, rng);
    const kill: RoundKill = {
      killerId: killer.id, killerName: nickOf(killer), killerSide: side, victimId: victim.id, victimName: nickOf(victim),
      weapon, ...(gun ? { gun } : {}), headshot: rng() < HEADSHOT_RATE[weapon], second: times[index],
      ...killFlags(weapon, rng), ...assistFor(killer, alive[side], rosters[side], rng)
    };
    // Apoiar é abrir a kill do parceiro com a sua utilidade.
    if (me && act === 'support' && side === me.side && killer.id !== me.id && alive[side].some((player) => player.id === me.id) && !kills.slice(cut.index).some((entry) => entry.flashAssistId === me.id)) {
      const mine = rosters[side].players.find((player) => player.id === me.id)!;
      kill.flashAssistId = me.id;
      kill.flashAssistName = nickOf(mine);
      if (kill.assistId === me.id) { delete kill.assistId; delete kill.assistName; }
    }
    kills.push(kill);
    killsBy.set(killer.id, (killsBy.get(killer.id) ?? 0) + 1);
  });
  if (plantAt !== null && !plant) doPlant(order.length);

  draft.winner = winner;
  draft.ending = ending;
  draft.kills = kills;
  // As contas finais mandam: ninguém explode, desarma ou elimina o que não existe.
  if (!alive[loser].length && ending !== 'elimination' && !(winner === ct && plant)) draft.ending = 'elimination';
  if (draft.ending === 'elimination' && alive[loser].length) draft.ending = winner === t ? 'bomb' : plant ? 'defuse' : 'time';
  if (draft.ending === 'bomb' && !plant) {
    // Ganhou pela C4 sem ter plantado ainda: planta agora, com quem está vivo.
    const second = Math.min(ROUND_SECONDS - 1, Math.max(cut.second + 4, (kills.at(-1)?.second ?? cut.second) + 3));
    plant = { index: kills.length, second, byId: drawOne(rng, alive[t], () => 1).id };
  }
  Object.assign(draft, roundFeats(kills, winner, rosters));
  writeBomb(draft, plant, rosters, rng, act === 'defuse' && me && winner === me.side ? me.id : null);
  return plant;
}

/** Clutch, destaque e baixas do vencedor, contados das kills que ficaram. */
export function roundFeats(kills: RoundKill[], winner: TeamSide, rosters: Rosters): Pick<RoundDraft, 'clutch' | 'winnerDeaths' | 'highlight' | 'multiKill'> {
  const loser = other(winner);
  let clutch: { player: Player; against: number; kills: number } | null = null;
  const steps = aliveSteps(kills);
  kills.forEach((kill, index) => {
    if (clutch) { if (kill.killerSide === winner) clutch.kills += 1; return; }
    if (kill.killerSide === loser && steps[index + 1][winner] === 1 && steps[index + 1][loser] >= 2) {
      clutch = { player: aliveAfter(rosters[winner], kills.slice(0, index + 1))[0], against: steps[index + 1][loser], kills: 0 };
    }
  });
  return { clutch: clutch !== null, winnerDeaths: kills.filter((kill) => kill.killerSide === loser).length, ...pickHighlight(kills, winner, clutch) };
}
