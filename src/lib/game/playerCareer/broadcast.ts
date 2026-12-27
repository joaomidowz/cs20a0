// src/lib/game/playerCareer/broadcast.ts
// A partida como transmissão: tudo o que a tela mostra ao vivo (kills e mortes de cada um, quem ainda está vivo no
// round, a faixa de rounds, a fala do coach) contado do que o motor registrou. Nada aqui inventa: sem o dado, sem linha.
import type { Player, RoundDetail, RoundEnding, RoundKill, RoundScore, TeamSide } from '../types';

export interface CastPlayer { id: string; nick: string; photo: string | null; me: boolean; /** On fire neste campeonato. */ fire?: boolean }
export interface CastLine { kills: number; deaths: number; /** Kills no round que está na tela. */ round: number; dead: boolean }

/** Kills e mortes de cada jogador no mapa até agora. `live` é o round que está rolando e `shown`, quantas kills dele já
 *  apareceram no feed: o placar de cada um anda junto com o feed, nunca na frente dele. */
export function castLines(details: RoundDetail[], committed: number, live: Pick<RoundDetail, 'number' | 'kills'> | null, shown: number): Map<string, CastLine> {
  const lines = new Map<string, CastLine>();
  const line = (id: string) => {
    const known = lines.get(id);
    if (known) return known;
    const fresh = { kills: 0, deaths: 0, round: 0, dead: false };
    lines.set(id, fresh);
    return fresh;
  };
  const count = (kill: RoundKill, now: boolean) => {
    const killer = line(kill.killerId);
    const victim = line(kill.victimId);
    killer.kills += 1;
    victim.deaths += 1;
    if (now) { killer.round += 1; victim.dead = true; }
  };
  for (const detail of details) if (detail && detail.number <= committed && detail.number !== live?.number) for (const kill of detail.kills) count(kill, false);
  for (const kill of live?.kills.slice(0, shown) ?? []) count(kill, true);
  return lines;
}

export interface CastCell {
  number: number;
  state: 'won' | 'lost' | 'live' | 'ahead';
  ending: RoundEnding | null;
  /** "4K", "ACE" ou "1v3": o que marcou o round. */
  feat: string | null;
  /** O round da sua call. */
  call: boolean;
}

/** Os 24 rounds do tempo normal, sempre no mesmo lugar; a prorrogação abre mais 6 por vez. */
export function castCells(rounds: RoundScore[], details: RoundDetail[], committed: number, liveNumber: number | null, mine: TeamSide): CastCell[] {
  const last = Math.max(committed, liveNumber ?? 0);
  const total = last <= 24 ? 24 : 24 + Math.ceil((last - 24) / 6) * 6;
  return Array.from({ length: total }, (_, index) => {
    const number = index + 1;
    const round = number <= committed ? rounds[index] : undefined;
    if (!round) return { number, state: number === liveNumber ? 'live' as const : 'ahead' as const, ending: null, feat: null, call: false };
    const before = index > 0 ? rounds[index - 1] : { a: 0, b: 0 };
    const winner: TeamSide = round.a > before.a ? 'a' : 'b';
    const detail = details.find((item) => item?.number === number);
    const kind = detail?.highlight?.kind;
    const feat = detail?.tags.includes('ace') ? 'ACE' : detail?.tags.includes('4k') ? '4K' : kind === 'clutch' && detail?.highlight?.against ? `1v${detail.highlight.against}` : null;
    return { number, state: winner === mine ? 'won' as const : 'lost' as const, ending: detail?.ending ?? null, feat, call: detail?.call?.side === mine };
  });
}

const other = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
export const mySideOf = (detail: Pick<RoundDetail, 'sideA'>, mine: TeamSide) => (mine === 'a' ? detail.sideA : detail.sideA === 'ct' ? 't' : 'ct');

export interface MapFacts {
  rounds: number; won: number;
  ct: [number, number]; t: [number, number];
  pistols: [number, number];
  /** Rounds em que a primeira kill foi de vocês, e quantos deles viraram ponto. */
  opening: [number, number];
  /** Rounds com eco ou compra forçada de vocês. */
  poor: [number, number];
}

/** O que o mapa contou até o round `upTo`, sempre [ganhos, jogados]. */
export function mapFacts(details: RoundDetail[], upTo: number, mine: TeamSide): MapFacts {
  const facts: MapFacts = { rounds: 0, won: 0, ct: [0, 0], t: [0, 0], pistols: [0, 0], opening: [0, 0], poor: [0, 0] };
  const add = (pair: [number, number], won: boolean) => { pair[1] += 1; if (won) pair[0] += 1; };
  for (const detail of details) {
    if (!detail || detail.number > upTo) continue;
    const won = detail.winner === mine;
    facts.rounds += 1;
    if (won) facts.won += 1;
    add(mySideOf(detail, mine) === 'ct' ? facts.ct : facts.t, won);
    if (detail.tags.includes('pistol')) add(facts.pistols, won);
    if (detail.kills[0]?.killerSide === mine) add(facts.opening, won);
    const buy = detail.economy[mine].buy;
    if (buy === 'eco' || buy === 'force') add(facts.poor, won);
  }
  return facts;
}

export interface CoachMoment {
  details: RoundDetail[];
  committed: number;
  mine: TeamSide;
  /** O lado de vocês no round de agora. */
  side: 'ct' | 't' | null;
  /** Só na hora da call: dinheiro por jogador, de vocês e deles. */
  money: { ours: number; theirs: number } | null;
  over: boolean;
}

/** Abaixo disto o time não compra: é o eco do jogo. */
export const ECO_MONEY = 2400;
const SIDE = { ct: 'CT', t: 'TR' } as const;
const record = ([won, played]: [number, number]) => `${won} de ${played}`;

/** A frase do coach na transmissão. Fora da call ela só muda no começo, no round 6, 12, 18 e na prorrogação, para dar
 *  tempo de ler. Na call ela fala do round: dinheiro e como o lado está indo. É dado do mapa, nunca a resposta certa. */
export function coachCastLine({ details, committed, mine, side, money, over }: CoachMoment): string | null {
  const upTo = money || over ? committed : committed - (committed % 6);
  const facts = mapFacts(details, upTo, mine);
  const half = side ? facts[side] : null;
  const sideLine = side && half && half[1] >= 3 ? `De ${SIDE[side]} ganhamos ${record(half)}.` : null;
  if (money) {
    const cash = money.theirs < ECO_MONEY && money.ours >= ECO_MONEY ? 'Eles estão sem dinheiro para comprar.'
      : money.ours < ECO_MONEY && money.theirs >= ECO_MONEY ? 'Estamos sem dinheiro para comprar.'
        : money.ours < ECO_MONEY ? 'Os dois times estão sem dinheiro.' : null;
    return [cash, sideLine].filter(Boolean).join(' ') || `Ganhamos ${record([facts.won, facts.rounds])} neste mapa.`;
  }
  if (!facts.rounds) return 'Mapa começando. Os dois pistols pesam no dinheiro dos rounds seguintes.';
  const lines = [
    facts.pistols[1] >= 2 && facts.pistols[0] !== 1 ? (facts.pistols[0] === 0 ? 'Perdemos os dois pistols deste mapa.' : 'Os dois pistols deste mapa foram nossos.') : null,
    facts.opening[1] >= 4 ? `Quando a primeira kill é nossa, ganhamos ${record(facts.opening)}.` : null,
    facts.poor[1] >= 3 ? `Com pouco dinheiro, ganhamos ${record(facts.poor)}.` : null,
    sideLine
  ].filter((line): line is string => Boolean(line));
  return lines.slice(0, 2).join(' ') || `Ganhamos ${record([facts.won, facts.rounds])} até o round ${upTo}.`;
}

/** Quantos rounds seguidos vocês ganharam (positivo) ou perderam (negativo) até agora. */
export function streakOf(details: RoundDetail[], committed: number, mine: TeamSide): number {
  let streak = 0;
  for (let number = committed; number > 0; number -= 1) {
    const detail = details.find((item) => item?.number === number);
    if (!detail) break;
    const won = detail.winner === mine;
    if (streak !== 0 && won !== streak > 0) break;
    streak += won ? 1 : -1;
  }
  return streak;
}

/** Virada é ganhar depois de estar 5 ou mais atrás; de 9 para cima ela é histórica. */
export const COMEBACK = 5;
export const HISTORIC_COMEBACK = 9;
const gapOf = (from: string) => { const [us, them] = from.split('-').map(Number); return them - us; };
/** O nome da virada no histórico: `from` é o pior placar, com o de vocês primeiro. */
export const comebackLabel = (from: string) => `${gapOf(from) >= HISTORIC_COMEBACK ? 'Virada histórica' : 'Virada'} ${from}`;
/** Quanto ela pesa entre as suas jogadas: a histórica fica logo abaixo do ace; a comum, perto de um clutch 1v2. */
export const comebackWeight = (from: string) => (gapOf(from) >= HISTORIC_COMEBACK ? 95 : 62);

/** A maior virada de vocês num mapa ganho: o pior placar que ele teve, com o de vocês primeiro. */
export function comebackOf(rounds: RoundScore[], mine: TeamSide): [number, number] | null {
  const end = rounds.at(-1);
  if (!end || end[mine] <= end[other(mine)]) return null;
  const worst = rounds.reduce((low, round) => (round[mine] - round[other(mine)] < low[mine] - low[other(mine)] ? round : low), rounds[0]);
  return worst[other(mine)] - worst[mine] >= COMEBACK ? [worst[mine], worst[other(mine)]] : null;
}

export const castPlayer = (player: Pick<Player, 'id' | 'nickname'>, photo: string | null, me = false): CastPlayer => ({ id: player.id, nick: player.nickname ?? '?', photo, me });

export interface SeriesFacts { maps: Array<{ name: string; us: number; them: number; /** Ainda dá para treinar este mapa na semana. */ trainable: boolean }>; pistols: [number, number]; opening: [number, number] }

/** O recado do coach no fim: o mapa perdido (que dá para treinar na semana) ou um número da série. */
export function coachOverLine(facts: SeriesFacts): string | null {
  const lost = facts.maps.filter((map) => map.us < map.them).sort((a, b) => (a.us - a.them) - (b.us - b.them))[0];
  if (lost) return `${lost.name} foi o mapa que mais pesou: ${lost.us}-${lost.them}.${lost.trainable ? ' Dá para treinar esse mapa na semana.' : ''}`;
  if (facts.pistols[1] >= 2 && facts.pistols[0] * 2 <= facts.pistols[1]) return `Ganhamos ${record(facts.pistols)} pistols. Mesmo assim, nenhum mapa escapou.`;
  if (facts.opening[1] >= 4) return `Quando a primeira kill foi nossa, ganhamos ${record(facts.opening)} rounds.`;
  return null;
}
