// src/lib/game/playerCareer/headToHead.ts
// O seu retrospecto contra cada time e os times em que você já jogou. Sai das séries que o save já guarda (opponents).
// Também soma o seu rating em jogo grande: mata-mata e contra o top 5.
import { orgOf, type PlayerCareerState } from './engine';
import { playedEvents } from './milestones';
import { yearOfSeason } from './world';

export interface HeadToHead {
  team: string;
  won: number;
  lost: number;
  /** A última série entre vocês. */
  last: { event: string; year: number; won: boolean; score: string | null };
  /** Você já jogou neste time. */
  former: boolean;
}

/** Os nomes dos times em que você jogou antes do de agora. */
export function formerTeams(state: PlayerCareerState): Set<string> {
  const teams = playedEvents(state).map(({ orgId, result }) => result.orgId ?? orgId);
  const now = orgOf(state.orgId).name;
  return new Set([...state.history.map((log) => log.orgId), ...teams].filter((orgId) => orgId !== 'lan-house').map((orgId) => orgOf(orgId).name).filter((name) => name !== now));
}

/** Do time que você mais enfrentou ao que menos enfrentou. */
export function headToHead(state: PlayerCareerState): HeadToHead[] {
  const former = formerTeams(state);
  const heads = new Map<string, HeadToHead>();
  for (const { season, result } of playedEvents(state)) for (const game of result.opponents ?? []) {
    const head = heads.get(game.team) ?? { team: game.team, won: 0, lost: 0, last: { event: '', year: 0, won: false, score: null }, former: former.has(game.team) };
    head[game.won ? 'won' : 'lost'] += 1;
    head.last = { event: result.name, year: yearOfSeason(season), won: game.won, score: game.score ?? null };
    heads.set(game.team, head);
  }
  return [...heads.values()].sort((a, b) => b.won + b.lost - (a.won + a.lost) || a.team.localeCompare(b.team));
}

export interface BigGames { label: string; rating: number; rounds: number }
/** O seu rating em jogo grande na carreira, para comparar com o de sempre. Vazio até o primeiro campeonato com a conta. */
export function bigGames(state: PlayerCareerState): BigGames[] {
  const results = playedEvents(state).map(({ result }) => result).filter((result) => result.big);
  const sum = (label: string, key: 'all' | 'playoff' | 'top5'): BigGames[] => {
    const lines = results.flatMap((result) => (result.big![key] ? [result.big![key]!] : []));
    const rounds = lines.reduce((total, [played]) => total + played, 0);
    return rounds ? [{ label, rounds, rating: Math.round((lines.reduce((total, [played, rating]) => total + played * rating, 0) / rounds) * 100) / 100 }] : [];
  };
  const [all] = sum('Todos os jogos', 'all');
  // Quem só jogou mata-mata não tem o que comparar: a linha igual ao total não aparece.
  return all ? [all, ...[...sum('Mata-mata', 'playoff'), ...sum('Contra o top 5', 'top5')].filter((part) => part.rounds < all.rounds)] : [];
}
