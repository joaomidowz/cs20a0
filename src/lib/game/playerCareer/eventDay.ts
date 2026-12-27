// src/lib/game/playerCareer/eventDay.ts
// O campeonato em dias. O motor joga as outras séries da rodada de uma vez; aqui cada uma ganha horário e só aparece até
// onde o relógio da sua partida chegou. Puro: só lê as séries prontas, nada muda resultado.
import { createSeededRng } from '../simulation';
import type { MajorTournament, MapResult, SeriesResult } from '../types';

/** Minutos de um round (com freeze e replay), da pausa entre mapas e do intervalo entre uma leva de jogos e a outra. */
export const ROUND_MINUTES = 2;
export const MAP_BREAK = 10;
const SLOT_MINUTES = 180;
const FIRST_SLOT = 11 * 60;
/** Dois jogos ao mesmo tempo, um em cada palco. */
const STAGES = 2;

/** Até onde a sua partida já passou na tela. `rounds`: rounds fechados do mapa `map`. */
export interface SeenUntil { seriesId: string; map: number; rounds: number }

export interface DayGame { id: string; start: number; status: 'done' | 'live' | 'next'; series: SeriesResult; mine: boolean }
export interface EventDayView {
  /** O dia do campeonato (1 é o primeiro). */
  day: number;
  /** O relógio do dia, em minutos desde a meia-noite. */
  now: number;
  games: DayGame[];
  /** Quantos minutos o seu jogo começou depois do marcado, e para que horas ele estava marcado. */
  late?: number;
  planned?: number;
  /** O campeonato até este minuto: nada depois do relógio entra. */
  tournament: MajorTournament;
}

export const clockLabel = (minutes: number): string => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(Math.floor(minutes) % 60).padStart(2, '0')}`;

/** Um mapa cortado depois de `rounds` rounds: sem vencedor enquanto não acabou. */
function cutMap(map: MapResult, rounds: number): MapResult {
  if (rounds >= map.rounds.length) return map;
  const last = map.rounds[rounds - 1];
  const { comeback: _comeback, halves: _halves, ...rest } = map;
  return { ...rest, rounds: map.rounds.slice(0, rounds), details: map.details?.filter((detail) => detail.number <= rounds), scoreA: last?.a ?? 0, scoreB: last?.b ?? 0, winnerId: '', overtime: rounds > 24 };
}

/** A série até o mapa `map` com `rounds` rounds nele. */
export function cutSeries(series: SeriesResult, map: number, rounds: number): SeriesResult {
  const maps = series.maps.slice(0, map + 1).map((item, index) => (index < map ? item : cutMap(item, rounds))).filter((item) => item.rounds.length);
  const won = (id: string) => maps.filter((item) => item.winnerId === id).length;
  const [scoreA, scoreB] = [won(series.teamA.id), won(series.teamB.id)];
  const over = Math.max(scoreA, scoreB) > series.bestOf / 2;
  return { ...series, maps, scoreA, scoreB, winnerId: over ? series.winnerId : '' };
}

const mapMinutes = (map: MapResult) => map.rounds.length * ROUND_MINUTES + MAP_BREAK;
export const seriesMinutes = (series: SeriesResult): number => series.maps.reduce((sum, map) => sum + mapMinutes(map), 0);

/** A série depois de `minutes` minutos de jogo. */
export function seriesAt(series: SeriesResult, minutes: number): SeriesResult {
  let left = Math.max(0, minutes);
  for (let index = 0; index < series.maps.length; index += 1) {
    const map = series.maps[index];
    if (left < map.rounds.length * ROUND_MINUTES) return cutSeries(series, index, Math.floor(left / ROUND_MINUTES));
    left -= mapMinutes(map);
    if (left < 0) return cutSeries(series, index, map.rounds.length);
  }
  return series;
}

/** O horário de cada série da rodada: dois jogos por vez, em ordem sorteada pela seed do campeonato. */
export function kickoffs(series: ReadonlyArray<Pick<SeriesResult, 'id'>>, seed: string): Map<string, number> {
  const order = series.map((item) => ({ id: item.id, key: createSeededRng(`${seed}:horario:${item.id}`)() })).sort((a, b) => a.key - b.key || a.id.localeCompare(b.id));
  const slots = Math.ceil(order.length / STAGES);
  // Poucos jogos: o dia começa mais tarde. Final é à noite.
  const first = Math.max(FIRST_SLOT, 20 * 60 - (slots - 1) * SLOT_MINUTES);
  return new Map(order.map((item, index) => [item.id, first + Math.floor(index / STAGES) * SLOT_MINUTES]));
}

/** Ninguém entra no palco antes de o jogo anterior acabar: prorrogação e terceiro mapa longo empurram a fila. O seu jogo
 *  só empurra o próximo pelo que já passou na tela. `held` é a programação atrasada do seu dia. */
export function pushedBack(series: ReadonlyArray<SeriesResult>, planned: Map<string, number>, mineId: string, minePlayed: number, held = 0): Map<string, number> {
  const free: number[] = [];
  return new Map([...planned].map(([id, hour], index) => {
    const start = Math.ceil(Math.max(hour, free[index % STAGES] ?? 0) / 5) * 5 + (id === mineId ? held : 0);
    const game = series.find((item) => item.id === id);
    free[index % STAGES] = start + (id === mineId ? minePlayed : game?.maps.length ? seriesMinutes(game) : 0);
    return [id, start];
  }));
}

/**
 * O dia da sua série. `seen` diz até onde ela passou na tela (sem ele, ela ainda não começou): os jogos que começaram
 * junto andam no mesmo relógio, os de antes já acabaram e os de depois só têm horário.
 */
export function eventDayOf(tournament: MajorTournament, mySeriesId: string, seed: string, options: { seen?: SeenUntil | null; done?: boolean; firstDay?: number; held?: number } = {}): EventDayView | null {
  const at = tournament.rounds.findIndex((round) => round.series.some((series) => series.id === mySeriesId));
  if (at < 0) return null;
  const round = tournament.rounds[at];
  const mine = round.series.find((series) => series.id === mySeriesId)!;
  const seen = options.seen?.seriesId === mySeriesId ? options.seen : null;
  const mineCut = options.done ? mine : seen ? cutSeries(mine, seen.map, seen.rounds) : cutSeries(mine, 0, 0);
  const played = seen || options.done ? mineCut.maps.reduce((sum, map) => sum + map.rounds.length * ROUND_MINUTES + (map.winnerId ? MAP_BREAK : 0), 0) : 0;
  const planned = kickoffs(round.series, seed);
  const starts = pushedBack(round.series, planned, mySeriesId, played, options.held);
  const start = starts.get(mySeriesId)!;
  const late = start - planned.get(mySeriesId)!;
  const now = start + played;
  const games = round.series.map((series): DayGame => {
    const kickoff = starts.get(series.id)!;
    if (series.id === mySeriesId) return { id: series.id, start: kickoff, status: options.done ? 'done' : seen ? 'live' : 'next', series: mineCut, mine: true };
    const elapsed = now - kickoff;
    // A última pausa não segura o fim do jogo.
    if (elapsed >= seriesMinutes(series) - MAP_BREAK && (elapsed > 0 || kickoff < start)) return { id: series.id, start: kickoff, status: 'done', series, mine: false };
    if (elapsed <= 0) return { id: series.id, start: kickoff, status: 'next', series: cutSeries(series, 0, 0), mine: false };
    return { id: series.id, start: kickoff, status: 'live', series: seriesAt(series, elapsed), mine: false };
  }).sort((a, b) => a.start - b.start || Number(b.mine) - Number(a.mine) || a.id.localeCompare(b.id));
  // MD1 rolando: na chave o placar é o de rounds (o de mapas seria 0 a 0 até o fim).
  const shown = new Map(games.map((game) => [game.id, game.status === 'live' && game.series.bestOf === 1 && game.series.maps[0] ? { ...game.series, scoreA: game.series.maps[0].scoreA, scoreB: game.series.maps[0].scoreB } : game.series]));
  return {
    day: (options.firstDay ?? 1) + at, now, games, ...(late > 0 ? { late, planned: planned.get(mySeriesId)! } : {}),
    tournament: { ...tournament, championId: options.done ? tournament.championId : null, awards: null, rounds: [...tournament.rounds.slice(0, at), { ...round, series: round.series.map((series) => shown.get(series.id) ?? series) }] }
  };
}
