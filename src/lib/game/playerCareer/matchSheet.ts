// src/lib/game/playerCareer/matchSheet.ts
// A ficha de uma partida: os mapas e os números dos dez. Vale para um jogo do dia (até onde ele chegou) e, em listas
// curtas, para as suas partidas de campeonatos já encerrados (cabe no save).
import { aggregatePlayerLines } from '../majorAwards';
import type { MapId, SeriesResult } from '../types';

export interface SheetLine { nick: string; kills: number; deaths: number; assists: number; adr: number; rating: number; me: boolean }
export interface MatchSheet {
  a: { id: string; name: string; score: number; lines: SheetLine[] };
  b: { id: string; name: string; score: number; lines: SheetLine[] };
  bestOf: number;
  maps: Array<{ mapId: MapId | null; a: number; b: number; done: boolean }>;
}

/** [nick, kills, mortes, assistências, ADR, rating x100, 1 se é você]. */
export type PackedLine = [string, number, number, number, number, number, number?];
/** A partida guardada, o seu lado primeiro: mapas [mapa, vocês, eles], as linhas de vocês e as deles. */
export interface PackedMatch { m: Array<[string, number, number]>; u: PackedLine[]; t: PackedLine[] }

export function sheetOf(series: SeriesResult, options: { me?: string; nick?: string; names?: Record<string, { id: string; name: string }> } = {}): MatchSheet {
  const lines = aggregatePlayerLines([series]);
  const side = (team: SeriesResult['teamA'], score: number) => ({
    id: options.names?.[team.id]?.id ?? team.id, name: options.names?.[team.id]?.name ?? team.name, score,
    lines: lines.filter((line) => line.teamId === team.id).map((line): SheetLine => {
      const me = line.playerId === options.me;
      return { nick: me ? options.nick ?? line.name : line.name, kills: line.kills, deaths: line.deaths, assists: line.assists ?? 0, adr: Math.round(line.adr ?? 0), rating: line.rating, me };
    }).sort((left, right) => right.rating - left.rating)
  });
  return {
    a: side(series.teamA, series.scoreA), b: side(series.teamB, series.scoreB), bestOf: series.bestOf,
    maps: series.maps.map((map) => ({ mapId: map.mapId ?? null, a: map.scoreA, b: map.scoreB, done: Boolean(map.winnerId) }))
  };
}

const pack = (line: SheetLine): PackedLine => [line.nick, line.kills, line.deaths, line.assists, line.adr, Math.round(line.rating * 100), ...(line.me ? [1] as const : [])] as PackedLine;
const unpack = (line: PackedLine): SheetLine => ({ nick: line[0], kills: line[1], deaths: line[2], assists: line[3], adr: line[4], rating: line[5] / 100, me: line[6] === 1 });

export function packMatch(series: SeriesResult, mine: 'a' | 'b', me: string, nick: string): PackedMatch {
  const sheet = sheetOf(series, { me, nick });
  const [us, them] = mine === 'a' ? [sheet.a, sheet.b] : [sheet.b, sheet.a];
  return { m: sheet.maps.map((map) => [map.mapId ?? '', mine === 'a' ? map.a : map.b, mine === 'a' ? map.b : map.a]), u: us.lines.map(pack), t: them.lines.map(pack) };
}

export function unpackMatch(match: PackedMatch, us: { id: string; name: string }, them: { id: string; name: string }): MatchSheet {
  const won = match.m.filter(([, ours, theirs]) => ours > theirs).length;
  return {
    a: { ...us, score: won, lines: match.u.map(unpack) }, b: { ...them, score: match.m.length - won, lines: match.t.map(unpack) }, bestOf: match.m.length,
    maps: match.m.map(([mapId, a, b]) => ({ mapId: (mapId || null) as MapId | null, a, b, done: true }))
  };
}
