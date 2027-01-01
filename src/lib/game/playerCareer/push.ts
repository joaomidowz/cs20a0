// src/lib/game/playerCareer/push.ts
// O embalo dentro do campeonato: você on fire, o time embalado e o empurrão do azarão. Tudo sai das séries que já
// acabaram, então a mesma chave dá sempre o mesmo embalo, e nada aqui olha para jogo que ainda não passou na tela.
import type { CampaignMajorState } from '../campaign-major';
import { aggregatePlayerLines } from '../majorAwards';
import { toResult } from '../online/tournament-engine';
import type { SeriesResult } from '../types';
import { canonicalOrgId, circuitClock } from './circuit';
import type { PlayerCareerState } from './engine';
import { playedEvents } from './milestones';
import { rankingInputs, teamRankOf } from './ranking';

/** O seu time dentro da conta: a chave usa outro id para ele. */
export const MINE = 'me';
/** O embalo acumulado: vai de uma série para a outra e de um stage do Major para o próximo. */
export interface Heat {
  /** Empurrão do azarão guardado, e o rating que o trouxe (`last`: do campeonato passado). */
  drive: number;
  rating?: number;
  last?: boolean;
  /** Vocês acabaram de derrubar este time como azarão: vale só para a série seguinte. */
  giant?: string;
  /** Pontos de sequência de cada time; de TEAM_HOT para cima está embalado. */
  teams: Record<string, number>;
  /** Séries boas seguidas de cada player; de FIRE.games para cima está on fire. */
  players: Record<string, number>;
}
/** O embalo que vale na série de hoje (fica guardado no dia). */
export interface Push {
  /** Vocês são o azarão (underdog): estudar vale mais. `run`: porque eles ganharam os três últimos campeonatos. */
  under?: boolean;
  run?: boolean;
  drive?: number;
  rating?: number;
  last?: boolean;
  /** Quem está on fire (ids dos players). */
  fire?: { us: string[]; them: string[] };
  /** O gigante que vocês derrubaram na série de antes. */
  giant?: string;
  /** Times embalados na chave, e os que chegaram embalados e já perderam. */
  hot?: string[];
  cold?: string[];
}

/** Só empurra contra time mais forte (`gap` de força), nunca fecha a distância toda, e jogar mal gasta quase tudo. */
export const DRIVE = { gap: 0.5, share: 0.75, max: 1.5, good: 1.3, bad: 1, step: 0.3, last: 0.4, drop: 0.3, study: 0.3 };
/** Azarão: a média do time mais de `gap` abaixo e fora do top `top`, ou o outro lado com `run` campeonatos ganhos em seguida. */
export const UNDERDOG = { gap: 10, top: 10, run: 3 };
export const FIRE = { games: 2, on: 1.25, off: 1, me: 0.3, mate: 0.15, foe: 0.2 };
export const TEAM_HOT = 4;
const TEAM_EDGE = 0.3;
/** O teto da soma de todos os embalos numa série. */
export const PUSH_CAP = { us: 1.5, them: 0.6 };
/** As finais de Major perdidas em seguida, desde o último título de Major: o grupo já conhece o palco. Vale só na final. */
export const SCAR = { step: 0.6, max: 1.8 };
export function majorScar(state: PlayerCareerState): number {
  let lost = 0;
  for (const { result } of playedEvents(state)) if (result.tier === 'Major') lost = result.placement === 'Campeão' ? 0 : result.placement === 'Vice' ? lost + 1 : lost;
  return lost;
}
export const scarEdge = (lost: number): number => Math.min(SCAR.max, round2(lost * SCAR.step));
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

/** O time ganhou os três últimos campeonatos que jogou? */
export function onTitleRun(state: PlayerCareerState, orgId: string): boolean {
  const id = canonicalOrgId(orgId);
  const places = rankingInputs(state, circuitClock(state)).map((result, index) => ({ at: result.season * 12 + result.month, index, place: result.placements.find((entry) => canonicalOrgId(entry.orgId) === id)?.place }))
    .filter((entry) => entry.place !== undefined).sort((a, b) => b.at - a.at || b.index - a.index).slice(0, UNDERDOG.run);
  return places.length === UNDERDOG.run && places.every((entry) => entry.place === 1);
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

/** A média de overall dos cinco de cada time da chave, pelos elencos que estão em quadra (sem elenco conhecido: null). */
export function averagesOf(campaign: CampaignMajorState): (id: string) => number | null {
  const known = new Map<string, number>();
  for (const { config } of campaign.engine.rounds.flatMap((round) => round.series)) for (const side of ['a', 'b'] as const) {
    const five = config.rosters?.[side]?.players ?? [];
    if (five.length) known.set((side === 'a' ? config.teamA : config.teamB).id, five.reduce((sum, player) => sum + Number(player.overall ?? 70), 0) / five.length);
  }
  return (id) => known.get(id) ?? null;
}
/** Quanto a média de um time está abaixo da do outro (0 quando não dá para saber). */
const below = (overall: (id: string) => number | null, low: string, high: string) => {
  const [a, b] = [overall(low), overall(high)];
  return a === null || b === null ? 0 : b - a;
};

/** O seu time é azarão contra este? null: não. `run`: porque ele ganhou os três últimos campeonatos. */
export function underdogTo(state: PlayerCareerState, campaign: CampaignMajorState, mine: string, against: string, overall = averagesOf(campaign)): 'behind' | 'run' | null {
  const power = (id: string) => campaign.engine.byId.get(id)?.team.power ?? 0;
  if (power(against) - power(mine) < DRIVE.gap) return null;
  return isUnder(below(overall, mine, against), () => teamRankOf(state, state.orgId), () => onTitleRun(state, against));
}
// Ranking e campeonatos do mundo só são contados quando o rival é mesmo mais forte.
const isUnder = (behind: number, rank?: () => number | null, run?: () => boolean): 'behind' | 'run' | null =>
  behind > UNDERDOG.gap && (rank?.() ?? 999) > UNDERDOG.top ? 'behind' : run?.() ? 'run' : null;

/** O embalo depois de todas as séries já encerradas desta chave. */
export function heatAfter(state: PlayerCareerState, campaign: CampaignMajorState, start: Heat): Heat {
  const heat: Heat = { ...start, teams: { ...start.teams }, players: { ...start.players } };
  const me = `${state.seed}:me`;
  const idOf = (id: string) => (id === 'user' || id === campaign.userTeamId ? MINE : canonicalOrgId(id));
  const overall = averagesOf(campaign);
  // A rodada aberta fica de fora: os jogos dos outros já estão decididos no motor, mas ainda não passaram na tela.
  const open = campaign.engine.rounds.at(-1)?.series ?? [];
  const unseen = new Set(open.some((series) => series.phase !== 'finished') ? open.map((series) => series.config.id) : []);
  for (const series of toResult(campaign.engine).rounds.flatMap((round) => round.series)) {
    if (unseen.has(series.id) || !series.winnerId || !series.maps.length) continue;
    const [win, lose] = series.winnerId === series.teamA.id ? [series.teamA.id, series.teamB.id] : [series.teamB.id, series.teamA.id];
    heat.teams[idOf(win)] = Math.min(TEAM_HOT + 1, (heat.teams[idOf(win)] ?? 0) + (below(overall, win, lose) > UNDERDOG.gap ? 2 : 1));
    heat.teams[idOf(lose)] = 0;
    if (idOf(win) === MINE && underdogTo(state, campaign, win, lose, overall)) heat.giant = series.teamA.id === lose ? series.teamA.name : series.teamB.name;
    else if (idOf(win) === MINE || idOf(lose) === MINE) delete heat.giant;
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
export function pushFor(campaign: CampaignMajorState, heat: Heat, start: Heat, sides: { mine: string; against: string; us: string[]; them: string[]; rank?: () => number | null; run?: () => boolean }): Push {
  const power = (id: string) => campaign.engine.byId.get(id)?.team.power ?? 0;
  const overall = averagesOf(campaign);
  const gap = power(sides.against) - power(sides.mine);
  const under = gap >= DRIVE.gap ? isUnder(below(overall, sides.mine, sides.against), sides.rank, sides.run) : null;
  const lit = (ids: string[]) => ids.filter((id) => (heat.players[id] ?? 0) >= FIRE.games);
  const fire = { us: lit(sides.us), them: lit(sides.them) };
  const hot = Object.keys(heat.teams).filter((id) => heat.teams[id] >= TEAM_HOT);
  const cold = Object.keys(start.teams).filter((id) => start.teams[id] >= TEAM_HOT && !hot.includes(id));
  const drive = under ? round2(Math.min(heat.drive, gap * DRIVE.share)) : 0;
  return {
    ...(under ? { under: true, ...(under === 'behind' ? {} : { run: true }) } : {}),
    ...(drive >= 0.1 ? { drive, rating: heat.rating, ...(heat.last ? { last: true } : {}) } : {}),
    ...(fire.us.length || fire.them.length ? { fire } : {}), ...(hot.length ? { hot } : {}), ...(heat.giant ? { giant: heat.giant } : {}), ...(cold.length ? { cold } : {})
  };
}

const meOf = (id: string) => id.endsWith(':me');
export const onFire = (push: Push | undefined): boolean => Boolean(push?.fire?.us.some(meOf));
export const teamHot = (push: Push | undefined, id: string): boolean => Boolean(push?.hot?.includes(id === MINE ? MINE : canonicalOrgId(id)));

/** Quanto o embalo soma de cada lado, com teto. `studied`: você estudou o adversário de hoje. */
export function pushEdges(push: Push | undefined, against: string, studied: boolean): { us: number; them: number } {
  if (!push) return { us: 0, them: 0 };
  const mates = push.fire?.us.filter((id) => !meOf(id)).length ?? 0;
  const us = (push.drive ?? 0) + (push.under && studied ? DRIVE.study : 0) + (onFire(push) ? FIRE.me : 0) + mates * FIRE.mate + (teamHot(push, MINE) || push.giant ? TEAM_EDGE : 0);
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
