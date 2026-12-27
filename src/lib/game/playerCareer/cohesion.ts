// src/lib/game/playerCareer/cohesion.ts
// O entrosamento do elenco: há quanto tempo os cinco jogam juntos. O primeiro ano é de encaixe, o segundo e o terceiro
// são o auge, e depois o time desgasta. A conta é por dupla (10 num quinteto): trocar um refaz 4 delas, trocar três
// refaz 9. Tudo sai do que o save já guarda (vagas, histórico e elencos): o mesmo save dá sempre o mesmo número. No seu
// time, a relação com os parceiros acelera ou segura. A dinastia (erasOf) é lida dos seus resultados.
import { memberNick, rosterBySlot, type SceneOrg } from './data';
import type { PlayerCareerState, TournamentResult } from './engine';
import { fiveOf } from './honors';
import { SLOTS } from './live';
import { careerMonth } from './mapRotation';
import { playedEvents } from './milestones';
import { matesOf } from './squad';
import { MID_YEAR_MONTH, orgIn } from './world';

/** Os números do entrosamento. `start`: meses que um elenco já tinha quando a carreira começa (ninguém sai do zero). */
export const BOND = { start: 10, low: -0.5, even: 10, peakAt: 22, peak: 0.9, wearAt: 36, wearSpan: 18, worn: -0.3, careSpeed: 0.25, careWear: 12, careSpan: 30, lookBack: 6 };
/** Dinastia: em dois anos seguidos com pelo menos 4 dos 5, tantos títulos de Major ou Tier S. */
export const ERA = { titles: 7, minYear: 3, core: 4, study: 0.5 };

export type BondPhase = 'encaixe' | 'crescendo' | 'auge' | 'desgaste';
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const round1 = (value: number) => Math.round(value * 10) / 10;
const lower = (nick: string) => nick.toLowerCase();
/** Meses desde o começo da carreira. */
const at = (season: number, month: number) => (season - 1) * 12 + month - 1;

/** Quanto cuidar do grupo muda o ritmo: −1 (elenco brigado) a +1 (elenco unido); relação 60 é neutra. */
export const careOf = (relationship: number): number => clamp((relationship - 60) / BOND.careSpan, -1, 1);

/** Força de time que os meses juntos valem. */
export function bondPower(months: number, care = 0): number {
  const grown = months * (1 + BOND.careSpeed * care);
  if (grown < BOND.even) return BOND.low * (1 - grown / BOND.even);
  const wear = BOND.wearAt + BOND.careWear * care;
  const rising = BOND.peak * Math.min(1, (grown - BOND.even) / (BOND.peakAt - BOND.even));
  if (months <= wear) return rising;
  return Math.max(BOND.worn, rising - (BOND.peak - BOND.worn) * ((months - wear) / BOND.wearSpan));
}

export function bondPhase(months: number, care = 0): BondPhase {
  if (months > BOND.wearAt + BOND.careWear * care) return 'desgaste';
  const grown = months * (1 + BOND.careSpeed * care);
  return grown < BOND.even ? 'encaixe' : grown < BOND.peakAt ? 'crescendo' : 'auge';
}

/** Média das duplas: cada uma vale o tempo de quem chegou por último. */
export function pairMonths(tenures: number[]): number {
  let sum = 0;
  let pairs = 0;
  for (let a = 0; a < tenures.length; a += 1) for (let b = a + 1; b < tenures.length; b += 1) { sum += Math.min(tenures[a], tenures[b]); pairs += 1; }
  return pairs ? sum / pairs : 0;
}

type FiveAt = (season: number, month: number) => string[];

/** Há quantos meses cada um está no time, olhando o elenco de meio em meio ano para trás. */
function tenuresOf(five: string[], season: number, month: number, at0: FiveAt): number[] {
  const now = at(season, month);
  const joined = new Map<string, number>(five.map((nick) => [lower(nick), now]));
  let left = new Set(joined.keys());
  let half = month > MID_YEAR_MONTH ? 2 : 1;
  for (let year = season; left.size && year >= 1 && year > season - BOND.lookBack;) {
    const from = at(year, half === 2 ? MID_YEAR_MONTH + 1 : 1);
    const there = year === season && half === (month > MID_YEAR_MONTH ? 2 : 1) ? left : new Set(at0(year, half === 2 ? 12 : 1).map(lower));
    left = new Set([...left].filter((nick) => there.has(nick)));
    for (const nick of left) joined.set(nick, from);
    if (half === 2) half = 1; else { half = 2; year -= 1; }
  }
  // Quem já estava no primeiro dia da carreira vinha jogando junto.
  return five.map((nick) => { const from = joined.get(lower(nick))!; return now - from + (from === 0 ? BOND.start : 0); });
}

type OrgAt = (seed: string, season: number, orgId: string, month?: number) => SceneOrg | undefined;

/** Os meses juntos de um time do mundo (`orgAt`: orgIn nos seus campeonatos, worldOrgIn no circuito). */
export function orgBondMonths(seed: string, orgId: string, season: number, month: number, orgAt: OrgAt = orgIn): number {
  const five: FiveAt = (year, when) => {
    const org = orgAt(seed, year, orgId, when);
    return org ? rosterBySlot(org, SLOTS).flatMap((member) => (member ? [memberNick(member)] : [])) : [];
  };
  return pairMonths(tenuresOf(five(season, month), season, month, five));
}
export const orgBondPower = (seed: string, orgId: string, season: number, month: number, orgAt: OrgAt = orgIn): number => bondPower(orgBondMonths(seed, orgId, season, month, orgAt));

export interface SquadBond { months: number; power: number; /** 0 a 100, para a barra. */ value: number; phase: BondPhase; care: number; mates: Array<{ id: string; nick: string; months: number }>; }

const barOf = (power: number) => Math.round(clamp((power - BOND.low) / (BOND.peak - BOND.low), 0, 1) * 100);

/** Quando você chegou no time em que está. */
function youSince(state: PlayerCareerState): number {
  const seat = [...(state.seatsTaken ?? [])].reverse().find((taken) => taken.orgId === state.orgId);
  if (seat?.season) return at(seat.season, seat.late ? MID_YEAR_MONTH + 1 : 1);
  let season = state.seasonNumber;
  while (state.history.find((log) => log.seasonNumber === season - 1)?.orgId === state.orgId) season -= 1;
  return at(season, 1);
}

/** O entrosamento do seu time no mês (por padrão, o do próximo campeonato). `without`: como fica se ele sair agora. */
export function squadBond(state: PlayerCareerState, month = careerMonth(state), without?: string): SquadBond {
  const mates = matesOf(state, month);
  const five: FiveAt = (season, when) => fiveOf(state, season, state.orgId, when);
  const nicks = mates.map((mate) => mate.player.nickname ?? '');
  const tenures = tenuresOf(nicks, state.seasonNumber, month, five);
  const you = Math.max(0, at(state.seasonNumber, month) - youSince(state));
  const together = tenures.map((months, index) => (without === mates[index].player.id ? 0 : months));
  const months = pairMonths([you, ...together]);
  const care = careOf(mates.length ? mates.reduce((sum, mate) => sum + mate.relationship, 0) / mates.length : 60);
  const power = bondPower(months, care);
  return {
    months: Math.round(months), power: round1(power), value: barOf(power), phase: bondPhase(months, care), care,
    mates: mates.map((mate, index) => ({ id: mate.player.id, nick: nicks[index], months: Math.min(you, together[index]) }))
  };
}

export interface Era { orgId: string; from: number; to: number; titles: number; majors: number; /** O campeonato que confirmou a dinastia. */ sealed: { season: number; month: number; event: string }; five: string[]; open: boolean }
const big = (result: TournamentResult) => result.tier === 'Major' || result.tier === 'S';

/** As suas dinastias: dois ou mais anos seguidos no mesmo time, com o elenco mantido, ganhando os grandes. */
export function erasOf(state: PlayerCareerState): Era[] {
  const seasons = new Map<number, { orgId: string; wins: TournamentResult[] }>();
  for (const { season, orgId, result } of playedEvents(state)) {
    const row = seasons.get(season) ?? { orgId, wins: [] };
    if (big(result) && result.placement === 'Campeão') row.wins.push(result);
    seasons.set(season, row);
  }
  const eras: Era[] = [];
  let run: number[] = [];
  const kept = (before: number, season: number) => {
    const last = new Set(fiveOf(state, before, seasons.get(before)!.orgId).map(lower));
    return fiveOf(state, season, seasons.get(season)!.orgId).filter((nick) => last.has(lower(nick))).length >= ERA.core;
  };
  const close = () => {
    let open: Era | null = null;
    for (let index = 1; index < run.length; index += 1) {
      const [before, season] = [run[index - 1], run[index]];
      const wins = [...seasons.get(before)!.wins, ...seasons.get(season)!.wins];
      if (open) {
        open.to = season; open.titles += seasons.get(season)!.wins.length; open.majors += seasons.get(season)!.wins.filter((win) => win.tier === 'Major').length;
      } else if (wins.length >= ERA.titles) {
        const seal = wins[ERA.titles - 1];
        const orgId = seasons.get(season)!.orgId;
        open = { orgId, from: before, to: season, titles: wins.length, majors: wins.filter((win) => win.tier === 'Major').length, sealed: { season, month: seal.month ?? 12, event: seal.name }, five: fiveOf(state, season, orgId), open: season === state.seasonNumber };
        eras.push(open);
      }
      if (open) open.open = season === state.seasonNumber;
    }
  };
  for (const season of [...seasons.keys()].sort((a, b) => a - b)) {
    const { orgId, wins } = seasons.get(season)!;
    const last = run.at(-1);
    if (last !== undefined && (last !== season - 1 || seasons.get(last)!.orgId !== orgId || !kept(last, season))) { close(); run = []; }
    // Ano fechado com poucos títulos ainda conta para a dinastia que já vinha, mas é o último dela e não começa outra.
    if (season === state.seasonNumber || wins.length >= ERA.minYear) run.push(season);
    else { if (run.length && wins.length) run.push(season); close(); run = []; }
  }
  close();
  return eras;
}
/** A dinastia em curso, se houver. */
export const eraNow = (state: PlayerCareerState): Era | null => erasOf(state).find((era) => era.open) ?? null;

export const BOND_LABEL: Record<BondPhase, string> = { encaixe: 'Encaixe', crescendo: 'Crescendo', auge: 'Auge', desgaste: 'Desgaste' };
/** "1 ano e 4 meses", "5 meses", "recém-chegado". */
export function monthsText(months: number): string {
  const years = Math.floor(months / 12);
  const rest = Math.round(months % 12);
  const parts = [...(years ? [`${years} ano${years > 1 ? 's' : ''}`] : []), ...(rest ? [`${rest} ${rest > 1 ? 'meses' : 'mês'}`] : [])];
  return parts.join(' e ') || 'chegou agora';
}

/** O caminho até a dinastia: os títulos grandes deste ano e do anterior que contam para ela. */
export function eraProgress(state: PlayerCareerState): { titles: number; needed: number; years: number } {
  const played = playedEvents(state).filter(({ result }) => big(result) && result.placement === 'Campeão');
  const now = played.filter(({ season }) => season === state.seasonNumber).length;
  const before = state.history.at(-1);
  const wins = played.filter(({ season }) => season === state.seasonNumber - 1).length;
  const same = before?.orgId === state.orgId && before.seasonNumber === state.seasonNumber - 1 && wins >= ERA.minYear
    && (() => { const last = new Set(fiveOf(state, before.seasonNumber, state.orgId).map(lower)); return fiveOf(state, state.seasonNumber, state.orgId).filter((nick) => last.has(lower(nick))).length >= ERA.core; })();
  return { titles: now + (same ? wins : 0), needed: ERA.titles, years: same ? 2 : 1 };
}
export const eraYears = (era: Era): string => `${2025 + era.from} a ${2025 + era.to}`;
