// src/lib/game/playerCareer/eventStats.ts
// Os números completos de um campeonato: a linha de cada jogador numa lista curta (cabe no cache e no save) e os fatos
// das séries que viram notícia (quem eliminou quem, as viradas e os mapas ganhos e perdidos em ordem). Puro: só lê o
// kill feed que o motor já produziu, nada aqui muda resultado.
import type { MapId, MajorPlayerAward, SeriesResult, TeamSide } from '../types';
import { comebackOf } from './broadcast';

/** A ordem é o formato gravado: campo novo entra sempre no FIM, e nenhum sai nem troca de lugar. */
export const STAT_KEYS = [
  'rounds', 'maps', 'kills', 'deaths', 'assists', 'headshots', 'damage', 'utilityDamage', 'kastRounds',
  'openKillsCt', 'openKillsT', 'openDeathsCt', 'openDeathsT', 'tradeKills', 'tradedDeaths', 'flashAssists',
  'awpKills', 'awpOpenings', 'noscopes', 'triples', 'quads', 'aces',
  'won1', 'won2', 'won3', 'won4', 'won5', 'lost1', 'lost2', 'lost3', 'lost4', 'lost5'
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type PackedStats = number[];

const AT = Object.fromEntries(STAT_KEYS.map((key, index) => [key, index])) as Record<StatKey, number>;
/** Lê um número da linha. Linha antiga, sem o campo: 0. */
export const statOf = (packed: PackedStats | undefined, key: StatKey): number => packed?.[AT[key]] ?? 0;
export const sumStats = (left: PackedStats, right: PackedStats): PackedStats => STAT_KEYS.map((_, index) => (left[index] ?? 0) + (right[index] ?? 0));
export const emptyStats = (): PackedStats => STAT_KEYS.map(() => 0);

const lineKey = (teamId: string, playerId: string) => `${teamId}\u0000${playerId}`;
const otherSide = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
const TEAM_SIZE = 5;

/** A linha curta de cada jogador. `awards` é o aggregatePlayerLines das mesmas séries (rounds, dano, KAST). */
export function packStats(series: SeriesResult[], awards: MajorPlayerAward[]): (award: MajorPlayerAward) => PackedStats {
  const lines = new Map<string, PackedStats>();
  for (const award of awards) {
    const line = emptyStats();
    line[AT.rounds] = award.rounds;
    line[AT.maps] = award.mapsPlayed;
    line[AT.kills] = award.kills;
    line[AT.deaths] = award.deaths;
    line[AT.assists] = award.assists ?? 0;
    line[AT.headshots] = award.headshots;
    line[AT.utilityDamage] = Math.round((award.utilityDamage ?? 0) * award.rounds);
    line[AT.damage] = Math.round((award.adr ?? 0) * award.rounds);
    line[AT.kastRounds] = Math.round(((award.kast ?? 0) / 100) * award.rounds);
    line[AT.flashAssists] = award.flashAssists ?? 0;
    line[AT.triples] = award.multiKills.triple;
    line[AT.quads] = award.multiKills.quad;
    line[AT.aces] = award.multiKills.ace;
    lines.set(lineKey(award.teamId, award.playerId), line);
  }
  for (const item of series) {
    const teamOf = (side: TeamSide) => (side === 'a' ? item.teamA.id : item.teamB.id);
    for (const map of item.maps) {
      const details = map.details ?? [];
      // Quem jogou o mapa: todo mundo que matou, morreu ou ajudou nele.
      const roster: Record<TeamSide, Set<string>> = { a: new Set(), b: new Set() };
      for (const detail of details) for (const kill of detail.kills) {
        roster[kill.killerSide].add(kill.killerId);
        roster[otherSide(kill.killerSide)].add(kill.victimId);
        if (kill.assistId) roster[kill.killerSide].add(kill.assistId);
      }
      const bump = (side: TeamSide, playerId: string, key: StatKey) => {
        const line = lines.get(lineKey(teamOf(side), playerId));
        if (line) line[AT[key]] += 1;
      };
      for (const detail of details) {
        const alive: Record<TeamSide, Set<string>> = { a: new Set(roster.a), b: new Set(roster.b) };
        const last: Partial<Record<TeamSide, { playerId: string; against: number }>> = {};
        detail.kills.forEach((kill, index) => {
          const side = kill.killerSide;
          const victimSide = otherSide(side);
          const killerIsCt = (side === 'a') === (detail.sideA === 'ct');
          if (index === 0) {
            bump(side, kill.killerId, killerIsCt ? 'openKillsCt' : 'openKillsT');
            bump(victimSide, kill.victimId, killerIsCt ? 'openDeathsT' : 'openDeathsCt');
          }
          if (kill.weapon === 'awp') {
            bump(side, kill.killerId, 'awpKills');
            if (index === 0) bump(side, kill.killerId, 'awpOpenings');
          }
          if (kill.noscope) bump(side, kill.killerId, 'noscopes');
          // Troca pela ordem: vingou o parceiro na kill seguinte. O relógio não serve para comparar, porque nas séries
          // que o mundo joga sozinho as kills saem espaçadas e quase nunca cabem na janela de segundos do rating.
          const before = detail.kills[index - 1];
          if (before && before.killerSide === victimSide && before.killerId === kill.victimId) {
            bump(side, kill.killerId, 'tradeKills');
            bump(side, before.victimId, 'tradedDeaths');
          }
          alive[victimSide].delete(kill.victimId);
          // Clutch: o último vivo de um time inteiro conhecido, contra quem ainda está de pé (1v1 conta para os dois).
          for (const mine of ['a', 'b'] as const) {
            const against = alive[otherSide(mine)].size;
            if (last[mine] || roster[mine].size !== TEAM_SIZE || alive[mine].size !== 1 || against < 1) continue;
            last[mine] = { playerId: [...alive[mine]][0], against: Math.min(TEAM_SIZE, against) };
          }
        });
        for (const mine of ['a', 'b'] as const) {
          const clutch = last[mine];
          if (clutch) bump(mine, clutch.playerId, `${detail.winner === mine ? 'won' : 'lost'}${clutch.against}` as StatKey);
        }
      }
    }
  }
  return (award) => lines.get(lineKey(award.teamId, award.playerId)) ?? emptyStats();
}

/** Uma série que pode virar notícia. `out`: quem perdeu saiu do campeonato. `back`: a maior virada de mapa da série. */
export interface EventMatch {
  phase: SeriesResult['phase'];
  winner: string;
  loser: string;
  score: string;
  out: boolean;
  back?: { orgId: string; map: MapId | null; from: string; to: string };
}
/** `maps`: os mapas de cada time em ordem, "W" ganho e "L" perdido. */
export interface EventFacts { matches: EventMatch[]; maps: Record<string, string> }

/** Todas as séries em ordem, para o ranking (vrs.ts): a posição de quem ganhou e de quem perdeu na lista de colocações. */
export function duelsOf(series: SeriesResult[], placements: ReadonlyArray<{ orgId: string }>, orgOf: (teamId: string) => string = (id) => id): number[] {
  const at = new Map(placements.map((entry, index) => [entry.orgId, index]));
  return series.flatMap((item) => {
    const [winner, loser] = [at.get(orgOf(item.winnerId)), at.get(orgOf(item.winnerId === item.teamA.id ? item.teamB.id : item.teamA.id))];
    return item.winnerId && winner !== undefined && loser !== undefined ? [winner, loser] : [];
  });
}

const SWISS_LOSSES_OUT = 3;
const isPlayoff = (phase: SeriesResult['phase']) => phase === 'quarterfinal' || phase === 'semifinal' || phase === 'thirdPlace' || phase === 'final';

/** Os fatos do campeonato, com o id de cada time passado por `orgOf` (o seu time tem outro id dentro do motor). Só
 *  entram as séries que eliminaram alguém ou tiveram virada; o resto não vira notícia. */
export function eventFactsOf(series: SeriesResult[], orgOf: (teamId: string) => string = (id) => id): EventFacts {
  const matches: EventMatch[] = [];
  const maps: Record<string, string> = {};
  const losses = new Map<string, number>();
  for (const item of series) {
    if (!item.winnerId) continue;
    const winnerIsA = item.winnerId === item.teamA.id;
    const winner = orgOf(item.winnerId);
    const loser = orgOf(winnerIsA ? item.teamB.id : item.teamA.id);
    let back: EventMatch['back'];
    let gap = 0;
    for (const map of item.maps) {
      const [a, b] = [orgOf(item.teamA.id), orgOf(item.teamB.id)];
      if (!map.winnerId) continue;
      const aWon = map.winnerId === item.teamA.id;
      maps[a] = `${maps[a] ?? ''}${aWon ? 'W' : 'L'}`;
      maps[b] = `${maps[b] ?? ''}${aWon ? 'L' : 'W'}`;
      const side: TeamSide = aWon ? 'a' : 'b';
      const worst = comebackOf(map.rounds, side);
      if (worst && worst[1] - worst[0] > gap) {
        gap = worst[1] - worst[0];
        back = { orgId: aWon ? a : b, map: map.mapId ?? null, from: `${worst[0]}-${worst[1]}`, to: aWon ? `${map.scoreA}-${map.scoreB}` : `${map.scoreB}-${map.scoreA}` };
      }
    }
    const key = `${item.phase}\u0000${loser}`;
    losses.set(key, (losses.get(key) ?? 0) + 1);
    const out = isPlayoff(item.phase) || losses.get(key) === SWISS_LOSSES_OUT;
    if (!out && !back) continue;
    matches.push({ phase: item.phase, winner, loser, score: winnerIsA ? `${item.scoreA}-${item.scoreB}` : `${item.scoreB}-${item.scoreA}`, out, ...(back ? { back } : {}) });
  }
  return { matches, maps };
}
