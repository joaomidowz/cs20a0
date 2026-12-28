// src/lib/game/playerCareer/upsets.ts
// Quem derrubou quem: o seu time batendo os primeiros do mundo (ou caindo para um azarão) e os favoritos que saem cedo do
// Major. Vale também com o campeonato ainda rolando, só com as séries que você já terminou.
import { canonicalOrgId, type CircuitClock, type WorldEventResult } from './circuit';
import type { PlayerCareerState, TournamentResult } from './engine';
import type { SeriesResult } from '../types';

/** O time que vira notícia ao cair, a distância mínima no ranking e a posição de onde a sua derrota já surpreende (só para time fora do top `out`). */
export const GIANT = { top: 3, gap: 3, fall: 5, under: 8, out: 10 };

export interface OwnGame { opponent: string; won: boolean; phase: string; score: string; giant?: boolean }
export interface OwnUpset extends OwnGame { kind: 'venceu' | 'caiu'; mine: number; theirs: number }

/** As séries suas que viram notícia pelo ranking de antes do campeonato: no máximo uma vitória e uma derrota. */
export function ownUpsets(games: OwnGame[], me: string, rank: (orgId: string) => number): OwnUpset[] {
  const mine = rank(me);
  const wins = games.filter((game) => game.won && (game.giant || (rank(game.opponent) <= GIANT.top && mine - rank(game.opponent) >= GIANT.gap)))
    .map((game, index) => ({ game, index })).sort((a, b) => rank(a.game.opponent) - rank(b.game.opponent) || b.index - a.index).slice(0, 1);
  const falls = games.filter((game) => !game.won && mine <= GIANT.fall && rank(game.opponent) - mine >= GIANT.under && rank(game.opponent) > GIANT.out).slice(-1);
  return [...wins.map(({ game }) => ({ ...game, kind: 'venceu' as const })), ...falls.map((game) => ({ ...game, kind: 'caiu' as const }))]
    .map((game) => ({ ...game, mine, theirs: rank(game.opponent) }));
}

/** As suas séries do campeonato em andamento, já terminadas. O save guarda cada uma com o seu lado primeiro. */
export function liveGames(state: PlayerCareerState): OwnGame[] {
  return Object.values((state.liveEvent?.played ?? {}) as Record<string, SeriesResult>).flatMap((series): OwnGame[] => {
    if (!series?.winnerId || !series.teamA || !series.teamB) return [];
    return [{ opponent: canonicalOrgId(series.teamB.id), won: series.winnerId === series.teamA.id, phase: series.phase, score: `${series.scoreA}-${series.scoreB}` }];
  });
}

/** As suas séries de um campeonato encerrado, com o id de cada adversário. */
export const playedGames = (result: TournamentResult, idOf: (name: string) => string | undefined): OwnGame[] =>
  (result.opponents ?? []).flatMap((game): OwnGame[] => { const id = idOf(game.team); return id ? [{ opponent: canonicalOrgId(id), won: game.won, phase: game.phase ?? '', score: game.score ?? '', ...(game.giant ? { giant: true } : {}) }] : []; });

export interface Flop { orgId: string; place: number; rank: number }
const FLOPS_KEPT = 2;

/** Os favoritos que saíram cedo: no Major, top 8 antes do último stage ou top 3 antes do mata-mata; no Tier S, top 3 antes dele. */
export function flopsOf(tier: string, field: number, places: WorldEventResult['placements'], rank: (orgId: string) => number): Flop[] {
  if (field <= 8 || (tier !== 'Major' && tier !== 'S')) return [];
  return places.map(({ orgId, place }) => ({ orgId, place, rank: rank(orgId) }))
    .filter((entry) => (entry.place >= 9 && entry.rank <= 3) || (tier === 'Major' && entry.place >= 17 && entry.rank <= 8))
    .sort((a, b) => a.rank - b.rank).slice(0, FLOPS_KEPT);
}
export const flopStage = (tier: string, place: number): string => (tier !== 'Major' || place < 17 ? 'na fase suíça' : place >= 25 ? 'no Stage 1' : 'no Stage 2');

/** O último Major da temporada antes da janela em que o time ficou fora do mata-mata. */
export function majorFall(results: WorldEventResult[], orgId: string, before: CircuitClock): { name: string; place: number } | null {
  const major = results.filter((result) => result.tier === 'Major' && result.month <= before.month).sort((a, b) => b.month - a.month)[0];
  const place = major?.placements.find((entry) => entry.orgId === orgId)?.place;
  return major && place && place >= 9 ? { name: major.name, place } : null;
}
