// src/lib/game/playerCareer/push.ts
// O embalo dentro do campeonato: você on fire, o time embalado e o empurrão do azarão. Tudo sai das séries que já
// acabaram, então a mesma chave dá sempre o mesmo embalo, e nada aqui olha para jogo que ainda não passou na tela.
import type { CampaignMajorState } from '../campaign-major';
import { aggregatePlayerLines } from '../majorAwards';
import { toResult } from '../online/tournament-engine';
import type { SeriesResult } from '../types';
import { canonicalOrgId, circuitClock } from './circuit';
import type { PlayerCareerState } from './engine';
import { rankingInputs } from './ranking';

/** O seu time dentro da conta: a chave usa outro id para ele. */
export const MINE = 'me';
/** O embalo acumulado: vai de uma série para a outra e de um stage do Major para o próximo. */
export interface Heat {
  /** Empurrão do azarão guardado, e o rating que o trouxe (`last`: do campeonato passado). */
  drive: number;
  rating?: number;
  last?: boolean;
  /** Pontos de sequência de cada time; de TEAM_HOT para cima está embalado. */
  teams: Record<string, number>;
  /** Séries boas seguidas de cada player; de FIRE.games para cima está on fire. */
  players: Record<string, number>;
}
/** O embalo que vale na série de hoje (fica guardado no dia). */
export interface Push {
  /** O adversário é mais forte: estudar vale mais. */
  under?: boolean;
  drive?: number;
  rating?: number;
  last?: boolean;
  /** Quem está on fire (ids dos players). */
  fire?: { us: string[]; them: string[] };
  /** Times embalados na chave, e os que chegaram embalados e já perderam. */
  hot?: string[];
  cold?: string[];
}

/** Só empurra contra time mais forte (`gap` de força), nunca fecha a distância toda, e jogar mal gasta quase tudo. */
export const DRIVE = { gap: 0.5, share: 0.75, max: 1.5, good: 1.3, bad: 1, step: 0.3, last: 0.4, drop: 0.3, study: 0.3 };
export const FIRE = { games: 2, on: 1.25, off: 1, me: 0.3, mate: 0.15, foe: 0.2 };
export const TEAM_HOT = 4;
const TEAM_EDGE = 0.3;
/** O teto da soma de todos os embalos numa série. */
export const PUSH_CAP = { us: 1.5, them: 0.6 };
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Times que chegam embalados: ganharam o último campeonato, ou fizeram a final dos dois últimos, há no máximo três meses. */
export function seasonHot(state: PlayerCareerState): Set<string> {
  const now = circuitClock(state);
  const last = new Map<string, number[]>();
  const recent = rankingInputs(state, now).map((result, index) => ({ result, index, age: (now.season - result.season) * 12 + now.month - result.month }))
    .filter((entry) => entry.age >= 0 && entry.age <= 3).sort((a, b) => a.age - b.age || b.index - a.index);
  for (const { result } of recent) for (const { orgId, place } of result.placements) {
    const id = canonicalOrgId(orgId);
    const places = last.get(id) ?? [];
    if (places.length < 2) last.set(id, [...places, place]);
  }
  return new Set([...last].filter(([, [first, second]]) => first === 1 || (first === 2 && second !== undefined && second <= 2)).map(([id]) => id));
}

/** Como o campeonato começa: quem chega embalado, e um pouco do que você carregou no anterior. */
export function startHeat(state: PlayerCareerState): Heat {
  const previous = (state.calendar ?? []).filter((entry) => entry.status === 'PLAYED' && entry.result && !entry.result.skipped).at(-1)?.result;
  const carried = previous && previous.rating >= DRIVE.good ? { drive: DRIVE.last, rating: previous.rating, last: true } : { drive: 0 };
  const mine = canonicalOrgId(state.orgId);
  return { ...carried, teams: Object.fromEntries([...seasonHot(state)].map((id) => [id === mine ? MINE : id, TEAM_HOT])), players: {} };
}

const ratings = new WeakMap<object, Map<string, Array<{ id: string; rating: number }>>>();
function ratingsOf(campaign: CampaignMajorState, series: SeriesResult) {
  const known = ratings.get(campaign.engine) ?? new Map<string, Array<{ id: string; rating: number }>>();
  ratings.set(campaign.engine, known);
  const lines = known.get(series.id) ?? aggregatePlayerLines([series]).map((line) => ({ id: line.playerId, rating: line.rating }));
  known.set(series.id, lines);
  return lines;
}

/** O embalo depois de todas as séries já encerradas desta chave. */
export function heatAfter(state: PlayerCareerState, campaign: CampaignMajorState, start: Heat): Heat {
  const heat: Heat = { ...start, teams: { ...start.teams }, players: { ...start.players } };
  const me = `${state.seed}:me`;
  const idOf = (id: string) => (id === 'user' || id === campaign.userTeamId ? MINE : canonicalOrgId(id));
  const power = (id: string) => campaign.engine.byId.get(id)?.team.power ?? 0;
  // A rodada aberta fica de fora: os jogos dos outros já estão decididos no motor, mas ainda não passaram na tela.
  const open = campaign.engine.rounds.at(-1)?.series ?? [];
  const unseen = new Set(open.some((series) => series.phase !== 'finished') ? open.map((series) => series.config.id) : []);
  for (const series of toResult(campaign.engine).rounds.flatMap((round) => round.series)) {
    if (unseen.has(series.id) || !series.winnerId || !series.maps.length) continue;
    const [win, lose] = series.winnerId === series.teamA.id ? [series.teamA.id, series.teamB.id] : [series.teamB.id, series.teamA.id];
    heat.teams[idOf(win)] = Math.min(TEAM_HOT + 1, (heat.teams[idOf(win)] ?? 0) + (power(lose) - power(win) >= DRIVE.gap ? 2 : 1));
    heat.teams[idOf(lose)] = 0;
    for (const line of ratingsOf(campaign, series)) {
      const run = heat.players[line.id] ?? 0;
      heat.players[line.id] = line.rating >= FIRE.on ? Math.min(FIRE.games, run + 1) : run >= FIRE.games && line.rating >= FIRE.off ? run : 0;
      if (line.id !== me) continue;
      if (line.rating >= DRIVE.good) Object.assign(heat, { drive: Math.min(DRIVE.max, heat.drive + DRIVE.step + Math.min(0.4, line.rating - DRIVE.good)), rating: round2(line.rating), last: false });
      else if (line.rating < DRIVE.bad) heat.drive *= DRIVE.drop;
    }
  }
  return heat;
}

/** O embalo da série que vai começar. */
export function pushFor(campaign: CampaignMajorState, heat: Heat, start: Heat, sides: { mine: string; against: string; us: string[]; them: string[] }): Push {
  const power = (id: string) => campaign.engine.byId.get(id)?.team.power ?? 0;
  const gap = power(sides.against) - power(sides.mine);
  const lit = (ids: string[]) => ids.filter((id) => (heat.players[id] ?? 0) >= FIRE.games);
  const fire = { us: lit(sides.us), them: lit(sides.them) };
  const hot = Object.keys(heat.teams).filter((id) => heat.teams[id] >= TEAM_HOT);
  const cold = Object.keys(start.teams).filter((id) => start.teams[id] >= TEAM_HOT && !hot.includes(id));
  const drive = gap >= DRIVE.gap ? round2(Math.min(heat.drive, gap * DRIVE.share)) : 0;
  return {
    ...(gap >= DRIVE.gap ? { under: true } : {}),
    ...(drive >= 0.1 ? { drive, rating: heat.rating, ...(heat.last ? { last: true } : {}) } : {}),
    ...(fire.us.length || fire.them.length ? { fire } : {}), ...(hot.length ? { hot } : {}), ...(cold.length ? { cold } : {})
  };
}

const meOf = (id: string) => id.endsWith(':me');
export const onFire = (push: Push | undefined): boolean => Boolean(push?.fire?.us.some(meOf));
export const teamHot = (push: Push | undefined, id: string): boolean => Boolean(push?.hot?.includes(id === MINE ? MINE : canonicalOrgId(id)));

/** Quanto o embalo soma de cada lado, com teto. `studied`: você estudou o adversário de hoje. */
export function pushEdges(push: Push | undefined, against: string, studied: boolean): { us: number; them: number } {
  if (!push) return { us: 0, them: 0 };
  const mates = push.fire?.us.filter((id) => !meOf(id)).length ?? 0;
  const us = (push.drive ?? 0) + (push.under && studied ? DRIVE.study : 0) + (onFire(push) ? FIRE.me : 0) + mates * FIRE.mate + (teamHot(push, MINE) ? TEAM_EDGE : 0);
  const them = (push.fire?.them.length ?? 0) * FIRE.foe + (teamHot(push, against) ? TEAM_EDGE : 0);
  return { us: round2(Math.min(PUSH_CAP.us, us)), them: round2(Math.min(PUSH_CAP.them, them)) };
}
/** O embalo do dia mais recente do campeonato em andamento: é o que a carta, a chave e o ranking mostram. */
export const pushNow = (days: Record<string, { push?: Push }> | undefined): Push | undefined => Object.values(days ?? {}).at(-1)?.push;
/** Os times embalados agora, com o seu pelo id da organização. */
export function hotTeams(state: PlayerCareerState, push: Push | undefined): Set<string> {
  const mine = canonicalOrgId(state.orgId);
  const own = (id: string) => (id === MINE ? mine : id);
  const hot = seasonHot(state);
  for (const id of push?.cold ?? []) hot.delete(own(id));
  for (const id of push?.hot ?? []) hot.add(own(id));
  return hot;
}
