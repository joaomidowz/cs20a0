// src/lib/game/playerCareer/news.ts
// As notícias da carreira: tudo sai do que já aconteceu no mundo e com você, até o relógio (nunca do futuro). Puro e
// determinístico: o mesmo save dá as mesmas notícias. Os componentes só desenham o que sai daqui.
import { AWARD_LABEL, monthAwardsOf, type AwardKey } from './monthAwards';
import { MAP_NAMES } from '../maps';
import { HISTORIC_COMEBACK } from './broadcast';
import { MONTH_LABEL, majorsOf, type EventTier } from './calendar';
import {
  canonicalOrgId, circuitClock, circuitFromOf, clockValue, fieldClock, userOrgAt, worldEventByKey, worldEventByName, worldEventsOf, worldInvites, worldResultsUntil,
  type CircuitClock, type WorldEventResult
} from './circuit';
import { circuitChanges } from './circuitLife';
import { sceneOrgById } from './data';
import { MONTH_WORDS } from './diary';
import { orgOf, type PlayerCareerState, type TournamentResult, placeOf } from './engine';
import type { EventFacts, EventMatch } from './eventStats';
import { pressNews } from './interviews';
import { dynastyNews, livingNews, realNews, tierNews, whereNews } from './livingNews';
import { MEDAL_LABEL, PICKS } from './pickem';
import { ERA, erasOf } from './cohesion';
import { milestoneText, milestoneTitle, milestonesOf, playedEvents } from './milestones';
import { playerRanking, rankingSnapshot } from './playerRanking';
import { moveReasons, moveStory } from './moveStory';
import { rankOrderAt, teamRanking, vrsActive, type RankedTeam } from './ranking';
import { orgIdByName, teamNameOf } from './startScene';
import { flopsOf, flopStage, liveGames, ownUpsets, playedGames, type OwnGame } from './upsets';
import { LEADERS } from './worldNumbers';
import { worldMovesView } from './worldView';
import { seatMovesOf, yearOfSeason } from './world';

export type NewsFilter = 'time' | 'mercado' | 'resultados' | 'premios';
export type NewsKind = 'premio' | 'carrasco' | 'campeao' | 'mvp' | 'zebra' | 'virada' | 'sequencia' | 'topo' | 'previa' | 'sede' | 'mercado' | 'mes' | 'ano' | 'voce' | 'marco' | 'entrevista' | 'palpite' | 'mundo';
export interface NewsItem {
  key: string;
  kind: NewsKind;
  season: number;
  month: number;
  /** "Jun 2027". */
  when: string;
  title: string;
  text: string;
  filters: NewsFilter[];
  /** Quanto a notícia pesa: a capa é a mais pesada das recentes. */
  weight: number;
  orgId: string | null;
  orgName: string;
  /** De quem é a foto, quando a notícia é de um jogador. */
  nick?: string;
  you?: boolean;
  /** O selo: boato (laranja), confirmado (verde) ou o que não se confirmou. */
  tag?: { text: string; tone: 'risk' | 'good' | 'muted' };
  /** Mudança pequena de elenco: fica no filtro Mercado, fora de "Tudo" e da capa. */
  minor?: boolean;
  /** O placar grande da notícia aberta. */
  score?: string;
  /** Os números da notícia aberta. */
  numbers: Array<[string, string]>;
}

/** Quantos meses de notícia ficam na central. */
export const NEWS_MONTHS = 6;
/** Zebra: time fora do top 20 elimina um do top 5. */
export const UPSET_WINNER = 20;
export const UPSET_LOSER = 5;
/** Sequência: mapas sem perder e campeonatos seguidos sem passar de fase. */
export const MAP_STREAKS = [15, 20, 25, 30];
export const SLUMP_EVENTS = 5;
/** Eliminações do mesmo time pelo mesmo adversário, no ano, para virar rivalidade. */
export const NEMESIS_AT = 3;
/** Quantas trocas da virada do ano viram notícia: as mais pesadas. As do seu time entram sempre. */
export const MARKET_KEPT = 20;
/** No Major, a queda de quem está até aqui no ranking sempre sai. */
const MAJOR_FALL = 10;
/** Virada de time que não é o seu: a comum só vira notícia numa final com time deste tamanho; a histórica, em qualquer fase. */
const KNOWN_TEAM = 30;

const TIER_WEIGHT: Record<EventTier, number> = { Major: 120, S: 80, A: 55, B: 30, C: 15 };
const PHASE_TEXT: Record<EventMatch['phase'], string> = { quarterfinal: 'nas quartas', semifinal: 'na semifinal', thirdPlace: 'na disputa de 3º lugar', final: 'na final', stage1: 'no Stage 1', stage2: 'no Stage 2', stage3: 'na fase suíça' };
const MONTH_NAME = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const scoreText = (score: string) => score.replace('-', ' a ');
const whenOf = ({ season, month }: CircuitClock) => (month < 1 ? `Virada de ${yearOfSeason(season)}` : `${MONTH_LABEL[month - 1]} ${yearOfSeason(season)}`);

interface NewsEvent { key: string; name: string; tier: EventTier; season: number; month: number; champion: string; runnerUp: string; mvp: WorldEventResult['mvp']; field: number; places: WorldEventResult['placements']; facts?: EventFacts; ranks: Map<string, number>; own: boolean }

const ranksCache = new WeakMap<string[], Map<string, number>>();
function ranksAt(state: PlayerCareerState, at: CircuitClock): Map<string, number> {
  const order = rankOrderAt(state, at);
  let ranks = ranksCache.get(order);
  if (!ranks) ranksCache.set(order, (ranks = new Map(order.map((orgId, index) => [orgId, index + 1]))));
  return ranks;
}

/** Os campeonatos que já aconteceram na temporada, do mais antigo ao mais novo: o circuito e os seus de fora dele. */
function eventsOf(state: PlayerCareerState, season: number): NewsEvent[] {
  const world = worldResultsUntil(state, season, 12).map((result): NewsEvent => ({
    key: result.key, name: result.name, tier: result.tier, season, month: result.month, champion: result.champion, runnerUp: result.runnerUp, mvp: result.mvp,
    field: result.field.length, places: result.placements, facts: result.facts, ranks: ranksAt(state, fieldClock(state, worldEventByKey(state, result.key)!)), own: result.userPlayed
  }));
  const own = playedEvents(state).filter((entry) => entry.season === season && !worldEventByName(state, season, entry.result.name))
    .map(({ orgId, result }): NewsEvent => ({
      key: `meu:${season}:${result.name}`, name: result.name, tier: result.tier ?? 'C', season, month: result.month ?? 6, champion: '', runnerUp: '', mvp: null,
      field: result.placements?.length ?? 0, places: result.placements ?? [], facts: onlyMine(result.facts, canonicalOrgId(result.orgId ?? orgId)),
      ranks: ranksAt(state, { season, month: Math.max(0, (result.month ?? 6) - 1) }), own: true
    }));
  return [...world, ...own].sort((a, b) => a.month - b.month || a.key.localeCompare(b.key));
}

/** Num regional, só o que envolve o seu time vira notícia. */
const onlyMine = (facts: EventFacts | undefined, mine: string): EventFacts | undefined =>
  facts && { matches: facts.matches.filter((match) => match.winner === mine || match.loser === mine), maps: facts.maps[mine] ? { [mine]: facts.maps[mine] } : {} };

/** Tudo o que dá para contar da temporada do relógio e da anterior, do mais novo ao mais velho. */
function allNews(state: PlayerCareerState, clock: CircuitClock, every = false, keep: string | null = null): NewsItem[] {
  const from = circuitFromOf(state);
  const seasons = [clock.season - 1, clock.season].filter((season) => season >= from);
  const events = seasons.flatMap((season) => eventsOf(state, season));
  const items: NewsItem[] = [];
  // O time pode ter mudado de nome nesta carreira: cada notícia usa o do mês dela.
  let when = clock;
  const nameAt = (orgId: string, at: CircuitClock) => teamNameOf(orgId, { seed: state.seed, ...at }) ?? orgOf(orgId).name;
  const nameOf = (orgId: string) => nameAt(orgId, when);
  const mineAt = (at: CircuitClock) => userOrgAt(state, at.season, at.month);
  const add = (at: CircuitClock, item: Omit<NewsItem, 'season' | 'month' | 'when' | 'orgName' | 'filters'> & { filters: NewsFilter[]; teams?: string[] }) => {
    const { teams = item.orgId ? [item.orgId] : [], ...rest } = item;
    const mine = item.you || teams.includes(mineAt(at));
    items.push({
      ...rest, season: at.season, month: at.month, when: whenOf(at), orgName: item.orgId ? nameAt(item.orgId, at) : '',
      filters: mine ? ['time', ...item.filters] : item.filters, weight: item.weight + (mine ? 25 : 0)
    });
  };

  const streak = new Map<string, number>();
  const slump = new Map<string, number>();
  const knocked = new Map<string, number>();
  for (const event of events) {
    const at = { season: event.season, month: event.month };
    when = at;
    const rank = (orgId: string) => event.ranks.get(orgId) ?? 999;
    const ranked = (orgId: string) => `${nameOf(orgId)} (${rank(orgId)}º)`;
    const base: Array<[string, string]> = [['Campeonato', event.name]];
    if (event.champion) {
      add(at, {
        key: `campeao:${event.key}`, kind: 'campeao', title: `${nameOf(event.champion)} é campeão`, text: `${event.name}. ${event.runnerUp ? `Final contra ${nameOf(event.runnerUp)}.` : ''}`.trim(),
        filters: ['resultados'], weight: TIER_WEIGHT[event.tier], orgId: event.champion, teams: [event.champion, event.runnerUp],
        score: event.facts?.matches.find((match) => match.phase === 'final')?.score,
        numbers: [...base, ...(event.runnerUp ? [['Vice', nameOf(event.runnerUp)] as [string, string]] : []), ...(event.mvp ? [['MVP', `${event.mvp.nick}, ${event.mvp.rating.toFixed(2)}`] as [string, string]] : [])]
      });
      if (event.mvp && (event.tier === 'Major' || event.tier === 'S')) {
        const you = event.own && event.mvp.nick.toLowerCase() === state.nick.toLowerCase();
        add(at, {
          key: `mvp:${event.key}`, kind: 'mvp', title: you ? 'Você é o MVP' : `${event.mvp.nick} é o MVP`, text: `Melhor jogador do ${event.name}, com rating ${event.mvp.rating.toFixed(2)}.`,
          filters: ['premios'], weight: TIER_WEIGHT[event.tier] - 15, orgId: event.mvp.orgId || null, nick: event.mvp.nick, you, numbers: [...base, ['Rating', event.mvp.rating.toFixed(2)]]
        });
      }
    }
    for (const match of event.facts?.matches ?? []) {
      const phase = PHASE_TEXT[match.phase];
      if (match.phase === 'thirdPlace') {
        add(at, {
          key: `terceiro:${event.key}`, kind: 'sequencia', title: `${nameOf(match.winner)} fica em 3º no ${event.name}`, text: `Venceu a ${nameOf(match.loser)} por ${scoreText(match.score)} na disputa de 3º lugar.`,
          filters: ['resultados'], weight: 45 + (event.tier === 'Major' ? 15 : 0), orgId: match.winner, teams: [match.winner, match.loser], score: match.score, numbers: [...base, ['3º lugar', ranked(match.winner)], ['4º lugar', ranked(match.loser)]]
        });
        continue;
      }
      const teams = [match.winner, match.loser];
      if (match.out && rank(match.loser) <= UPSET_LOSER && rank(match.winner) > UPSET_WINNER) {
        add(at, {
          key: `zebra:${event.key}:${match.winner}:${match.loser}`, kind: 'zebra', title: `Zebra: ${nameOf(match.winner)} elimina ${nameOf(match.loser)}`,
          text: `O ${rank(match.winner)}º do mundo tirou o ${rank(match.loser)}º ${phase}: ${scoreText(match.score)}.`, filters: ['resultados'], weight: 90 + (event.tier === 'Major' ? 15 : 0),
          orgId: match.winner, teams, score: match.score, numbers: [...base, ['Quem passou', ranked(match.winner)], ['Quem caiu', ranked(match.loser)]]
        });
      }
      else if (match.out && rank(match.loser) === 1 && rank(match.winner) > UPSET_LOSER && !teams.includes(mineAt(at))) add(at, {
        key: `gigante:${event.key}:${match.winner}`, kind: 'zebra', title: `${nameOf(match.winner)} elimina o número 1`, text: `${nameOf(match.loser)} cai ${phase} do ${event.name}: ${scoreText(match.score)}.`,
        filters: ['resultados'], weight: 82 + (event.tier === 'Major' ? 15 : 0), orgId: match.winner, teams, score: match.score, numbers: [...base, ['Quem passou', ranked(match.winner)], ['Quem caiu', ranked(match.loser)]]
      });
      // Major: a queda de cada grande, fase a fase, mesmo sem zebra. As quedas na suíça já saem como decepção.
      else if (match.out && event.tier === 'Major' && rank(match.loser) <= MAJOR_FALL && !match.phase.startsWith('stage') && match.phase !== 'final' && !teams.includes(mineAt(at))) add(at, {
        key: `queda:${event.key}:${match.loser}`, kind: 'sequencia', title: `${nameOf(match.loser)} está fora do Major`, text: `${rank(match.loser)}º do mundo, caiu ${phase} para a ${nameOf(match.winner)}: ${scoreText(match.score)}.`,
        filters: ['resultados'], weight: 70 - rank(match.loser), orgId: match.loser, teams, score: match.score, numbers: [...base, ['Quem passou', ranked(match.winner)], ['Quem caiu', ranked(match.loser)]]
      });
      // Rivalidade entre os outros: o mesmo time caindo para o mesmo adversário três vezes no ano.
      const pair = `${event.season}:${match.winner}:${match.loser}`;
      if (match.out) knocked.set(pair, (knocked.get(pair) ?? 0) + 1);
      if (match.out && knocked.get(pair) === NEMESIS_AT && Math.min(rank(match.winner), rank(match.loser)) <= KNOWN_TEAM) add(at, {
        // Um time dominante bate todo mundo: uma notícia por ano para ele, e outra só se a vítima for você.
        key: `carrasco:${event.season}:${match.winner}${match.loser === mineAt(at) ? ':voce' : ''}`, kind: 'carrasco', title: `${nameOf(match.winner)} é o carrasco de ${nameOf(match.loser)}`, text: `Pela ${NEMESIS_AT}ª vez no ano, ${nameOf(match.loser)} cai para o mesmo adversário. A última foi ${phase}.`,
        filters: ['resultados'], weight: 60, orgId: match.winner, teams, score: match.score, numbers: [...base, ['Eliminações no ano', String(NEMESIS_AT)]]
      });
      if (!match.back) continue;
      const [behind, ahead] = match.back.from.split('-').map(Number);
      const historic = ahead - behind >= HISTORIC_COMEBACK;
      const known = Math.min(rank(match.winner), rank(match.loser)) <= KNOWN_TEAM;
      const playoff = !match.phase.startsWith('stage');
      const mine = teams.includes(mineAt(at));
      if (!mine && !(known && (historic || match.phase === 'final'))) continue;
      const loser = teams.find((orgId) => orgId !== match.back!.orgId)!;
      const map = match.back.map ? MAP_NAMES[match.back.map] : 'mapa';
      add(at, {
        key: `virada:${event.key}:${match.winner}:${match.loser}`, kind: 'virada', title: `${historic ? 'Virada histórica' : 'Virada'}: ${nameOf(match.back.orgId)} sai de ${match.back.from}`,
        text: `Fechou a ${map} em ${scoreText(match.back.to)} contra ${nameOf(loser)}, ${phase}.`, filters: ['resultados'], weight: (historic ? 85 : 35) + (playoff ? 8 : 0),
        orgId: match.back.orgId, teams, score: match.back.to, numbers: [...base, ['Mapa', map], ['Pior placar', match.back.from], ['Série', `${nameOf(match.winner)} ${match.score}`]]
      });
    }
    for (const [orgId, maps] of Object.entries(event.facts?.maps ?? {})) {
      const before = streak.get(orgId) ?? 0;
      const lost = maps.lastIndexOf('L');
      const now = lost < 0 ? before + maps.length : maps.length - 1 - lost;
      streak.set(orgId, now);
      const step = MAP_STREAKS.filter((value) => value <= now && (lost >= 0 || value > before)).at(-1);
      if (step) add(at, {
        key: `invicto:${event.key}:${orgId}`, kind: 'sequencia', title: `${nameOf(orgId)} não perde há ${now} mapas`, text: `A sequência seguia viva no fim do ${event.name}.`,
        filters: ['resultados'], weight: 65 + step, orgId, numbers: [...base, ['Mapas seguidos', String(now)], ['Ranking', `${rank(orgId)}º`]]
      });
    }
    for (const flop of flopsOf(event.tier, event.field, event.places, rank)) add(at, {
      key: `decepcao:${event.key}:${flop.orgId}`, kind: 'sequencia', title: `${nameOf(flop.orgId)} cai cedo ${event.tier === 'Major' ? 'no Major' : `no ${event.name}`}`,
      text: `Chegou como ${flop.rank}º do mundo e parou ${flopStage(event.tier, flop.place)}${event.tier === 'Major' ? ` do ${event.name}` : ''}.`,
      filters: ['resultados'], weight: 74 + (event.tier === 'Major' ? 15 : 0) - flop.rank, orgId: flop.orgId, numbers: [...base, ['Ranking', `${flop.rank}º`], ['Parou', sentence(flopStage(event.tier, flop.place)).slice(0, -1)]]
    });
    // Sem passar de fase: caiu nas quartas de uma chave de 8 ou antes do mata-mata nas outras.
    for (const { orgId, place } of event.places) {
      const early = place >= (event.field <= 8 ? 5 : 9);
      const run = early ? (slump.get(orgId) ?? 0) + 1 : 0;
      slump.set(orgId, run);
      if (run === SLUMP_EVENTS && (rank(orgId) <= KNOWN_TEAM || orgId === mineAt(at))) add(at, {
        key: `jejum:${event.key}:${orgId}`, kind: 'sequencia', title: `${nameOf(orgId)} em má fase`, text: `São ${run} campeonatos seguidos sem passar da primeira fase. O último foi o ${event.name}.`,
        filters: ['resultados'], weight: 60, orgId, numbers: [...base, ['Campeonatos seguidos', String(run)], ['Ranking', `${rank(orgId)}º`]]
      });
    }
  }

  // O seu time derrubando um dos primeiros do mundo, ou caindo para um azarão: nos encerrados e no que está rolando.
  const upsets = (at: CircuitClock, event: string, major: boolean, me: string, games: OwnGame[], ranks: Map<string, number>) => {
    when = at;
    for (const game of ownUpsets(games, me, (orgId) => ranks.get(orgId) ?? 999)) {
      // A eliminação que já saiu como zebra não sai de novo.
      if (items.some((item) => item.kind === 'zebra' && item.season === at.season && item.month === at.month && item.numbers[0]?.[1] === event && [me, game.opponent].includes(item.orgId ?? '') && item.score && item.text.includes(PHASE_TEXT[game.phase as EventMatch['phase']] ?? ' '))) continue;
      const [us, them] = [nameOf(me), nameOf(game.opponent)];
      const where = PHASE_TEXT[game.phase as EventMatch['phase']];
      const place = `${where ? `${where} do` : 'no'} ${event}`;
      const won = game.kind === 'venceu';
      add(at, {
        key: `gigante:${at.season}:${event}:${game.opponent}:${game.kind}`, kind: 'zebra', title: won ? (game.theirs === 1 ? `${us} derruba o número 1` : `${us} vence a ${them}, ${game.theirs}ª do mundo`) : `${them} surpreende a ${us}`,
        text: won ? `Vitória${game.score ? ` por ${scoreText(game.score)}` : ''} sobre a ${them}, ${place}. Vocês chegaram como ${game.mine}º do ranking.`
          : `Derrota${game.score ? ` por ${scoreText(game.score.split('-').reverse().join('-'))}` : ''} para o ${game.theirs}º do ranking, ${place}.`,
        filters: ['resultados'], weight: (won ? (game.theirs === 1 ? 72 : 60) : 48) + (major ? 15 : 0), orgId: won ? me : game.opponent, teams: [me, game.opponent],
        ...(game.score ? { score: won ? game.score : game.score.split('-').reverse().join('-') } : {}), numbers: [['Campeonato', event], ['Vocês', `${game.mine}º`], [them, `${game.theirs}º`]]
      });
    }
  };
  for (const { season, orgId, result } of playedEvents(state)) {
    if (!seasons.includes(season) || !result.opponents?.length || result.skipped) continue;
    const at = { season, month: result.month ?? 6 };
    const event = worldEventByName(state, season, result.name);
    upsets(at, result.name, result.tier === 'Major', canonicalOrgId(result.orgId ?? orgId), playedGames(result, orgIdByName), ranksAt(state, event ? fieldClock(state, event) : { season, month: Math.max(0, at.month - 1) }));
  }
  const running = state.liveEvent && state.calendar?.[state.liveEvent.eventIndex];
  if (running) {
    const ranks = state.liveEvent!.ranking ? new Map(state.liveEvent!.ranking.map((orgId, index) => [orgId, index + 1])) : ranksAt(state, clock);
    upsets({ season: state.seasonNumber, month: running.month ?? Math.max(1, clock.month) }, running.name, running.tier === 'Major', canonicalOrgId(state.orgId), liveGames(state), ranks);
  }

  when = clock;
  for (const item of [...awardNews(state, seasons), ...topChanges(state, seasons, clock, nameOf), ...rankMoves(state, events, seasons, clock, nameOf), ...monthlyNews(state, events, seasons, clock, nameOf), ...yearNews(state, seasons, clock), ...yourNews(state, seasons, nameOf)]) add(item.at, item);
  for (const item of [...realNews(state, seasons, clock), ...livingNews(state, seasons, nameOf), ...tierNews(state, seasons, nameOf), ...dynastyNews(events, nameOf), ...whereNews(state, seasons, clock, nameOf)]) add(item.at, item);
  for (const item of previewNews(state, clock, events, nameOf)) add(clock, item);
  for (const item of marketNews(state, every, keep, nameOf)) add({ season: state.seasonNumber, month: state.calendar ? 1 : 0 }, item);

  const seen = new Set<string>();
  return items.filter((item) => !seen.has(item.key) && Boolean(seen.add(item.key)))
    .sort((a, b) => clockValue(b) - clockValue(a) || b.weight - a.weight || a.key.localeCompare(b.key));
}

/** A central: os últimos 6 meses. `keep` é a notícia pedida por outra tela, que abre mesmo sendo mais velha;
 *  `every` traz também as mudanças pequenas de elenco (só a tela Mundo precisa delas). */
export function careerNews(state: PlayerCareerState, keep: string | null = null, every = false): NewsItem[] {
  const clock = circuitClock(state);
  const oldest = clock.season * 12 + clock.month - NEWS_MONTHS;
  return allNews(state, clock, every, keep).filter((item) => item.season * 12 + item.month > oldest || item.key === keep);
}

/** As notícias de uma temporada inteira, para o "Como foi" do ano (yearReview.ts). */
export const newsOfYear = (state: PlayerCareerState, season: number): NewsItem[] => allNews(state, circuitClock(state)).filter((item) => item.season === season);

export type Draft = Omit<NewsItem, 'season' | 'month' | 'when' | 'orgName'> & { teams?: string[] };
type Dated = Draft & { at: CircuitClock };

/** Troca no topo do ranking de times (mês a mês) e do de jogadores (a cada bloco de campeonatos fechado). */
function topChanges(state: PlayerCareerState, seasons: number[], clock: CircuitClock, nameOf: (orgId: string) => string): Dated[] {
  const months: Array<CircuitClock & { top: string }> = (state.worldLog ?? []).filter((year) => !seasons.includes(year.season))
    .flatMap((year) => year.tops.map((top, index) => ({ season: year.season, month: index + 1, top })));
  if (seasons[0]) months.push({ season: seasons[0], month: 0, top: rankOrderAt(state, { season: seasons[0], month: 0 })[0] });
  for (const season of seasons) for (let month = 1; month <= (season === clock.season ? clock.month : 12); month += 1) months.push({ season, month, top: rankOrderAt(state, { season, month })[0] });
  const changes: Dated[] = [];
  let since = 0;
  let known = false;
  months.forEach((entry, index) => {
    if (index === 0 || entry.top === months[index - 1].top) return;
    const old = months[index - 1].top;
    const held = index - since;
    // Quem já estava no topo quando a conta começou pode estar lá há mais tempo: sem número de meses.
    const after = known && held > 1 ? `Depois de ${held} meses, ${nameOf(old)} perde o topo.` : `${nameOf(old)} perde o topo.`;
    changes.push({
      at: { season: entry.season, month: entry.month }, key: `topo:${entry.season}:${entry.month}`, kind: 'topo', title: `${nameOf(entry.top)} é o novo número 1`, text: after,
      filters: ['resultados'], weight: 100, orgId: entry.top, teams: [entry.top, old], numbers: [['Novo líder', nameOf(entry.top)], ['Líder anterior', nameOf(old)], ...(known && held > 1 ? [['Meses no topo', String(held)] as [string, string]] : [])]
    });
    since = index;
    known = true;
  });
  // Jogadores: só na temporada do calendário aberto, a única em que o ranking sabe voltar no tempo.
  const points = new Map<number, number>();
  for (const entry of state.calendar ?? []) if (entry.status === 'PLAYED') {
    const snapshot = rankingSnapshot(state, { season: state.seasonNumber, eventIndex: entry.index });
    if (snapshot.lastIndex >= 0) points.set(snapshot.lastIndex, snapshot.month);
  }
  let leader: string | null = null;
  for (const [eventIndex, month] of [...points].sort((a, b) => a[0] - b[0])) {
    const [first, second] = playerRanking(state, { season: state.seasonNumber, eventIndex });
    if (first && leader && first.nick !== leader) changes.push({
      at: { season: state.seasonNumber, month }, key: `topo:jogador:${state.seasonNumber}:${eventIndex}`, kind: 'topo', title: first.you ? 'Você é o número 1 do mundo' : `${first.nick} é o novo número 1 dos jogadores`,
      text: `${leader} perde a liderança do ranking de jogadores.`, filters: ['premios'], weight: 95, orgId: first.teamId ?? null, nick: first.nick, you: first.you,
      numbers: [['Líder', first.nick], ...(second ? [['Segundo', second.nick] as [string, string]] : [])]
    });
    leader = first?.nick ?? leader;
  }
  return changes;
}

/** Os prêmios de cada mês fechado (monthAwards.ts): uma notícia por mês, e outra para cada prêmio seu. */
function awardNews(state: PlayerCareerState, seasons: number[]): Dated[] {
  return seasons.flatMap((season) => monthAwardsOf(state, season).flatMap((window): Dated[] => {
    const at = { season, month: window.to };
    const [best] = window.awards.find((award) => award.key === 'jogador')?.nominees ?? [];
    if (!best) return [];
    const numbers = window.awards.map((award): [string, string] => [AWARD_LABEL[award.key], award.nominees[0].you ? 'Você' : award.nominees[0].nick]);
    const yours = window.awards.filter((award) => award.key !== 'jogador' && award.nominees[0].you);
    return [
      {
        at, key: `premio:${season}:${window.from}`, kind: 'premio', title: best.you ? `Você é o jogador de ${window.label}` : `${best.nick} é o jogador de ${window.label}`, text: `${sentence(best.why)} Veja quem levou em cada função.`,
        filters: ['premios'], weight: best.you ? 100 : 50, orgId: best.orgId, nick: best.nick, you: best.you, numbers
      },
      ...yours.map((award): Dated => ({
        at, key: `premio:${season}:${window.from}:${award.key}`, kind: 'premio', title: `Você é ${AWARD_ARTICLE[award.key]} de ${window.label}`, text: sentence(award.nominees[0].why),
        filters: ['premios'], weight: 90, orgId: award.nominees[0].orgId, nick: state.nick, you: true, numbers: award.nominees.map((nominee, index): [string, string] => [`${index + 1}º`, nominee.you ? 'Você' : nominee.nick])
      }))
    ];
  }));
}
const AWARD_ARTICLE: Record<AwardKey, string> = {
  jogador: 'o jogador', awper: 'o AWPer', entry: 'o entry', rifler: 'o rifler', lurker: 'o lurker', suporte: 'o suporte', igl: 'o IGL', clutcher: 'o clutcher', promessa: 'a promessa'
};
const sentence = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}.`;

/** Quem mais subiu e quem mais caiu no alto do ranking em cada mês com campeonato, com os pontos e o que fez isso. */
const MOVERS = { top: 20, steps: 2, months: NEWS_MONTHS + 1 };
function rankMoves(state: PlayerCareerState, events: NewsEvent[], seasons: number[], clock: CircuitClock, nameOf: (orgId: string) => string): Dated[] {
  return seasons.flatMap((season) => Array.from({ length: 12 }, (_, index) => index + 1).flatMap((month): Dated[] => {
    const at = { season, month };
    if (!vrsActive(state, season) || clockValue(at) > clockValue(clock) || (clock.season - season) * 12 + clock.month - month > MOVERS.months) return [];
    const done = events.filter((event) => event.season === season && event.month === month && event.champion);
    if (!done.length) return [];
    const table = teamRanking(state, at).filter((team) => Math.min(team.rank, team.rank + team.delta) <= MOVERS.top && team.swing !== undefined);
    const told = (team: RankedTeam, up: boolean): Dated[] => {
      const places = done.flatMap((event) => event.places.filter((entry) => entry.orgId === team.orgId).map((entry) => ({ event, place: entry.place }))).sort((a, b) => (up ? a.place - b.place : b.place - a.place));
      const [main] = places;
      const was = team.rank + team.delta;
      const why = !main ? (up ? 'Os rivais perderam pontos.' : 'Não jogou, e os resultados antigos perderam peso.')
        : main.place === 1 ? `Campeão no ${main.event.name}.` : main.place === 2 ? `Vice no ${main.event.name}.` : main.place <= 4 ? `Semifinal no ${main.event.name}.` : main.place <= 8 ? `Quartas no ${main.event.name}.` : `Caiu cedo no ${main.event.name}.`;
      const points = Math.abs(team.swing!).toLocaleString('pt-BR');
      return [{
        at, key: `ranking:${season}:${month}:${up ? 'sobe' : 'cai'}`, kind: 'topo', title: `${nameOf(team.orgId)} ${up ? 'sobe' : 'cai'} de ${was}º para ${team.rank}º`, text: `${why} ${team.swing! >= 0 ? 'Somou' : 'Perdeu'} ${points} ${points === '1' ? 'ponto' : 'pontos'} no mês.`,
        filters: ['resultados'], weight: (up ? 44 : 42) + Math.max(0, 12 - Math.min(was, team.rank)) * 2, orgId: team.orgId, numbers: [['Antes', `${was}º`], ['Agora', `${team.rank}º`], ['Pontos', `${team.swing! >= 0 ? '+' : '−'}${points}`], ['Total', team.points.toLocaleString('pt-BR')]]
      }];
    };
    const up = table.filter((team) => team.delta >= MOVERS.steps && team.swing! > 0).sort((a, b) => b.delta - a.delta || b.swing! - a.swing!)[0];
    const down = table.filter((team) => team.delta <= -MOVERS.steps && team.swing! < 0).sort((a, b) => a.delta - b.delta || a.swing! - b.swing!)[0];
    return [...(up ? told(up, true) : []), ...(down ? told(down, false) : [])];
  }));
}

/** O resumo de cada mês com campeonato terminado; no mês sem campeonato no mundo, como fica o topo do ranking. */
function monthlyNews(state: PlayerCareerState, events: NewsEvent[], seasons: number[], clock: CircuitClock, nameOf: (orgId: string) => string): Dated[] {
  return seasons.flatMap((season) => Array.from({ length: 12 }, (_, index) => index + 1).flatMap((month): Dated[] => {
    const done = events.filter((event) => event.season === season && event.month === month && event.champion);
    if (!done.length) {
      // Campeonato marcado que ainda não terminou de ser calculado não é mês parado.
      if ((season === clock.season && month > clock.month) || worldEventsOf(state, season).some((event) => event.month === month)) return [];
      const [first, second] = rankOrderAt(state, { season, month });
      return [{
        at: { season, month }, key: `mes:${season}:${month}`, kind: 'mes', title: `${MONTH_NAME[month - 1]} sem campeonato grande`, text: `${nameOf(first)} segue em primeiro no ranking, com ${nameOf(second)} em segundo.`,
        filters: ['resultados'], weight: 10, orgId: first, numbers: [['Número 1', nameOf(first)], ['Número 2', nameOf(second)]]
      }];
    }
    const best = done.flatMap((event) => (event.mvp ? [event.mvp] : [])).sort((a, b) => b.rating - a.rating)[0];
    const top = rankOrderAt(state, { season, month })[0];
    const won = new Map<string, string[]>();
    for (const event of done) won.set(event.champion, [...(won.get(event.champion) ?? []), event.name]);
    return [{
      at: { season, month }, key: `mes:${season}:${month}`, kind: 'mes', title: `${MONTH_NAME[month - 1]} em resumo`,
      text: `${[...won].map(([orgId, names]) => `${nameOf(orgId)} levou ${names.join(' e ')}`).join('. ')}. ${nameOf(top)} fecha o mês em primeiro.`,
      filters: ['resultados'], weight: 20, orgId: null, numbers: [['Campeonatos', String(done.length)], ['Número 1', nameOf(top)], ...(best ? [['Melhor MVP', `${best.nick}, ${best.rating.toFixed(2)}`] as [string, string]] : [])]
    }];
  }));
}

/** Janeiro: o ano que passou em números, o Top 20 e as sedes novas dos Majors. */
function yearNews(state: PlayerCareerState, seasons: number[], clock: CircuitClock): Dated[] {
  const found: Dated[] = [];
  for (const season of new Set([...seasons, state.seasonNumber])) {
    const at = season > clock.season ? { season, month: 0 } : { season, month: 1 };
    if (season === clock.season && clock.month < 1) continue;
    const last = state.worldLog?.find((year) => year.season === season - 1);
    if (last) {
      const rating = last.leaders.find((leader) => leader.key === 'rating');
      found.push({
        at, key: `ano:${last.year}`, kind: 'ano', title: `${last.year} em números`, text: rating ? `${rating.nick} fechou o ano com o maior rating do mundo: ${rating.value.toFixed(2)}.` : 'Os líderes do ano no mundo.',
        filters: ['premios'], weight: 70, orgId: rating?.orgId ?? null, ...(rating ? { nick: rating.nick } : {}),
        numbers: last.leaders.map((leader): [string, string] => [LEADERS[leader.key].label, `${leader.nick}, ${LEADERS[leader.key].format(leader.value)}`])
      });
    }
    const log = state.history.find((entry) => entry.seasonNumber === season - 1);
    const first = log?.hltvTop?.[0];
    if (log && first) found.push({
      at, key: `top20:${log.year}`, kind: 'ano', title: first.you ? `Você é o melhor jogador de ${log.year}` : `${first.nick} é o melhor jogador de ${log.year}`,
      text: log.hltvRank ? `Você fechou o ano em ${log.hltvRank}º.` : 'O Top 20 do ano está fechado.', filters: ['premios'], weight: 90, orgId: first.teamId ?? null, nick: first.nick, you: first.you,
      numbers: log.hltvTop!.slice(0, 5).map((player, index): [string, string] => [`${index + 1}º`, player.nick])
    });
    const [now, before] = [majorsOf(yearOfSeason(season)), majorsOf(yearOfSeason(season - 1))];
    const moved = now.filter((event, index) => event.location && event.name !== before[index]?.name);
    if (season > 1 && moved.length) found.push({
      at, key: `sede:${season}`, kind: 'sede', title: `Os Majors de ${yearOfSeason(season)} têm sede nova`, text: `${moved.map((event) => `${event.location!.split(',')[0]} recebe o ${event.name} em ${MONTH_LABEL[event.month - 1]}`).join('. ')}.`,
      filters: ['resultados'], weight: 45, orgId: null, numbers: now.map((event): [string, string] => [MONTH_LABEL[event.month - 1], event.location ?? event.name])
    });
    // Os outros campeonatos: quem muda de cidade e quem dá lugar a um novo (circuitLife.ts).
    for (const change of circuitChanges(state.seed, yearOfSeason(season))) {
      const [from, to] = [change.before.location?.split(',')[0], change.now.location.split(',')[0]];
      const renamed = change.before.name !== change.now.name;
      found.push(change.kind === 'novo' ? {
        at, key: `sede:${season}:${change.slot}`, kind: 'sede', title: `${change.before.name} sai do calendário`, text: `Não acontece mais em ${yearOfSeason(season)}. A data de ${MONTH_WORDS[change.month - 1]} fica com um campeonato novo em ${to}: ${change.now.name}.`,
        filters: ['resultados'], weight: 42, orgId: null, numbers: [['Sai', change.before.name], ['Entra', change.now.name], ['Sede', change.now.location]]
      } : {
        at, key: `sede:${season}:${change.slot}`, kind: 'sede', title: renamed ? `${change.before.name} vira ${change.now.name}` : `${change.now.name} muda para ${to}`, text: `O campeonato de ${MONTH_WORDS[change.month - 1]} troca ${from} por ${to} em ${yearOfSeason(season)}.`,
        filters: ['resultados'], weight: 30, orgId: null, numbers: [['Antes', change.before.location!], ['Agora', change.now.location]]
      });
    }
  }
  return found;
}

/** O que vem no próximo mês com campeonato do mundo: os favoritos e quem chega em alta. */
function previewNews(state: PlayerCareerState, clock: CircuitClock, events: NewsEvent[], nameOf: (orgId: string) => string): Draft[] {
  if (!state.calendar || clock.season !== state.seasonNumber) return [];
  const next = worldEventsOf(state, clock.season).filter((event) => event.month > clock.month);
  return next.filter((event) => event.month === next[0].month).map((event): Draft => {
    const entry = state.calendar!.find((candidate) => candidate.kind !== 'qualifier' && candidate.name === `${event.name} ${yearOfSeason(event.season)}`);
    const { invited } = worldInvites(state, event, Boolean(entry));
    const recent = events.filter((done) => done.champion && (event.season - done.season) * 12 + event.month - done.month <= 3);
    const hot = invited.map((orgId) => ({ orgId, titles: recent.filter((done) => done.champion === orgId).length })).filter((team) => team.titles > 0).sort((a, b) => b.titles - a.titles)[0];
    const [first, second, third] = invited.map(nameOf);
    return {
      key: `previa:${event.key}`, kind: 'previa', title: `Vem aí: ${event.name}`, text: `${first}, ${second} e ${third} chegam como favoritos.${hot ? ` ${nameOf(hot.orgId)} vem de ${hot.titles === 1 ? 'título' : `${hot.titles} títulos`} nos últimos 3 meses.` : ''}`,
      filters: ['resultados'], weight: event.tier === 'Major' ? 60 : 20, orgId: invited[0], ...(entry ? { you: true } : {}),
      numbers: event.format === 'major'
        ? [['Quando', MONTH_LABEL[event.month - 1]], ['Vagas pelo ranking', String(event.invites)]]
        : [['Quando', MONTH_LABEL[event.month - 1]], ['Convidados', String(event.invites)], ['Vagas de qualificatória', String(event.qualifierSlots)]]
    };
  });
}

/** O mercado da virada: as manchetes que a tela Mundo já separa (worldView.ts), com as despedidas. */
function marketNews(state: PlayerCareerState, every: boolean, keep: string | null, nameOf: (orgId: string) => string): Draft[] {
  const all = worldMovesView(state).flatMap((group) => group.lines.map((line) => ({ line, kind: group.kind }))).filter(({ line }) => line.newsKey === line.key);
  // As maiores vão para a capa e para "Tudo"; o resto fica no filtro Mercado e abre pela aba Trocas.
  const seen = new Set<string>((state.diary?.log ?? []).filter((entry) => entry.s === state.seasonNumber && ((entry.k === 'fim' && entry.b === 'troca' && entry.y === 1) || entry.k === 'troca')).flatMap((entry) => [entry.n!, ...(entry.w ? [entry.w] : [])]));
  const main = new Set(all.filter(({ line }) => line.headline && !seen.has(line.nick) && Boolean(seen.add(line.nick)))
    .sort((a, b) => (b.line.weight ?? 0) - (a.line.weight ?? 0))
    .filter(({ line }, index) => index < MARKET_KEPT || line.orgId === state.orgId).map(({ line }) => line.key));
  return all.filter(({ line }) => every || main.has(line.key) || line.key === keep).map(({ line, kind }): Draft => {
    const swap = kind === 'troca';
    const move = { nick: line.nick, season: state.seasonNumber, ...line.move };
    const story = swap ? moveStory(state, move, nameOf) : null;
    // Banco, dispensa e aposentadoria já dizem o que houve na linha; o motivo soma o que se sabia antes.
    const [reason] = story || kind !== 'banco' || !line.move.fromId ? [] : moveReasons(state, move, nameOf).reasons.filter((entry) => entry.label !== 'Contrato no fim');
    return {
      key: line.key, kind: 'mercado', title: line.headline ?? line.title, text: story?.text ?? (reason ? `${line.note} ${reason.text}` : line.note), filters: ['mercado'],
      weight: main.has(line.key) ? Math.min(98, 40 + Math.round((line.weight ?? 0) / 5)) + (kind === 'aposentadoria' ? 5 : 0) : 10, orgId: line.orgId, nick: line.nick,
      numbers: story?.numbers ?? [...(reason ? [['Motivo', reason.label] as [string, string]] : []), [kind === 'aposentadoria' ? 'Último time' : 'Movimento', line.detail]],
      ...(main.has(line.key) ? {} : { minor: true })
    };
  });
}

/** De quem era a sua vaga, para onde ele foi e, se for o caso, o veterano que vai te formar. */
function arrivalText(state: PlayerCareerState, season: number, orgId: string, nameOf: (orgId: string) => string): string {
  const seat = [...state.seatsTaken].reverse().find((taken) => taken.orgId === orgId && taken.season === season);
  if (!seat || seat.nick === 'a definir') return '';
  const move = seatMovesOf(state.seed).find((entry) => entry.fromId === orgId && entry.nick === seat.nick);
  return `${seat.project ? `A ${nameOf(orgId)} apostou em você para aprender com o ${seat.project}. ` : ''}A vaga era de ${seat.nick}${move ? `, que foi para a ${move.toName}` : ''}. `;
}

/** Sobre você: estreia, títulos, sequências, recorde, troca de time e marcos. */
function yourNews(state: PlayerCareerState, seasons: number[], nameOf: (orgId: string) => string): Dated[] {
  const played = playedEvents(state);
  const found: Dated[] = [];
  let titles = 0;
  const former = new Set<string>();
  let best = 0;
  let good = 0;
  let bad = 0;
  played.forEach(({ season, orgId, result }, index) => {
    const at = { season, month: result.month ?? 6 };
    const team = result.orgId ?? orgId;
    const show = seasons.includes(season);
    const push = (key: string, title: string, text: string, weight: number) => {
      if (show) found.push({ at, key: `voce:${key}:${season}:${result.name}`, kind: 'voce', title, text, filters: key === 'titulo' ? ['resultados'] : [], weight, orgId: sceneOrgById.has(team) ? team : null, nick: state.nick, you: true, numbers: numbersOf(result) });
    };
    const previous = played[index - 1];
    if (index === 0) push('estreia', 'A sua estreia', `Primeiro campeonato da carreira: ${result.name}. Você terminou com ${result.placement} e rating ${result.rating.toFixed(2)}.`, 60);
    else if (previous && (previous.result.orgId ?? previous.orgId) !== team) push('time', `Camisa nova: ${nameOf(team)}`, `${arrivalText(state, season, team, nameOf)}O primeiro campeonato pelo time foi o ${result.name}.`, 80);
    if (result.placement === 'Campeão') {
      titles += 1;
      if (titles === 1) push('titulo', 'O seu primeiro título', `Você ganhou o ${result.name} com rating ${result.rating.toFixed(2)}.`, 115);
    }
    const once = previous ? previous.result.orgId ?? previous.orgId : null;
    if (once && once !== team) former.add(nameOf(once));
    former.delete(nameOf(team));
    const reunion = result.opponents?.filter((game) => former.has(game.team)).at(-1);
    if (reunion) push('ex', reunion.won ? `Você vence o ${reunion.team}, seu ex-time` : `${reunion.team} leva a melhor no reencontro`, `${reunion.won ? 'Vitória' : 'Derrota'}${reunion.score ? ` por ${scoreText(reunion.score)}` : ''} contra o time em que você já jogou, no ${result.name}.`, 72);
    if (index >= 5 && result.rating > best) push('recorde', `Rating ${result.rating.toFixed(2)}: recorde seu`, `O melhor campeonato da carreira até aqui. O recorde anterior era ${best.toFixed(2)}.`, 55);
    best = Math.max(best, result.rating);
    good = result.rating >= 1.15 ? good + 1 : 0;
    bad = result.rating < 0.95 ? bad + 1 : 0;
    if (good === 3) push('alta', 'Você está em alta', 'Três campeonatos seguidos com rating de 1.15 para cima.', 50);
    if (bad === 3) push('baixa', 'Fase ruim', 'Três campeonatos seguidos com rating abaixo de 0.95.', 50);
  });
  // O que você disse à imprensa: a única notícia com aspas, porque a frase é sua.
  for (const said of pressNews(state)) if (seasons.includes(said.season)) found.push({
    at: { season: said.season, month: said.month }, key: `entrevista:${said.season}:${said.event}:${said.moment}`, kind: 'entrevista', title: said.title, text: said.text, filters: [], weight: 58,
    orgId: sceneOrgById.has(said.orgId) ? said.orgId : null, nick: state.nick, you: true, numbers: [['Campeonato', said.event], ['Tom', said.tone]]
  });
  for (const pick of state.pickem ?? []) if (pick.medal && seasons.includes(pick.season)) found.push({
    at: { season: pick.season, month: pick.month }, key: `palpite:${pick.key}`, kind: 'palpite', title: `Palpite de ${MEDAL_LABEL[pick.medal].toLowerCase()} no Major`, text: `Você acertou ${pick.hits} dos ${PICKS} semifinalistas do ${pick.event}${pick.champ ? ', e o campeão' : ''}.`,
    filters: ['premios'], weight: 45, orgId: pick.champion, you: true, numbers: [['Seu campeão', nameOf(pick.champion)], ['Semifinalistas certos', `${pick.hits} de ${PICKS}`]]
  });
  for (const era of erasOf(state)) if (seasons.includes(era.sealed.season)) found.push({
    at: { season: era.sealed.season, month: era.sealed.month }, key: `era:${era.orgId}:${era.from}`, kind: 'marco', title: `${nameOf(era.orgId)} vira dinastia`,
    text: `O elenco se manteve e já são ${ERA.titles} títulos grandes em dois anos. O ${era.sealed.event} confirmou a dinastia: agora todo mundo quer derrubar vocês.`, filters: ['premios', 'resultados'], weight: 106,
    orgId: sceneOrgById.has(era.orgId) ? era.orgId : null, nick: state.nick, you: true, numbers: [['Títulos grandes', String(ERA.titles)], ['Campeonato', era.sealed.event]]
  });
  for (const mark of milestonesOf(state)) if (seasons.includes(mark.season)) found.push({
    at: { season: mark.season, month: mark.month }, key: `marco:${mark.kind}:${mark.value}`, kind: 'marco', title: milestoneTitle(mark), text: milestoneText(mark), filters: ['premios'], weight: 65,
    orgId: sceneOrgById.has(mark.orgId) ? mark.orgId : null, nick: state.nick, you: true, numbers: [['Rating médio', mark.rating.toFixed(2)], ...(mark.event ? [['Campeonato', mark.event] as [string, string]] : [])]
  });
  return found;
}

const numbersOf = (result: TournamentResult): Array<[string, string]> => [['Campeonato', result.name], ['Colocação', placeOf(result)], ['Rating', result.rating.toFixed(2)], ['Séries', `${result.seriesWins} a ${result.seriesLosses}`]];

/** A capa: a notícia mais pesada dos dois meses mais novos. */
export function coverOf(items: NewsItem[]): NewsItem | null {
  const newest = items[0];
  if (!newest) return null;
  const at = newest.season * 12 + newest.month;
  return items.filter((item) => at - (item.season * 12 + item.month) <= 1).sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key))[0];
}
export const filterNews = (items: NewsItem[], filter: NewsFilter | 'tudo'): NewsItem[] =>
  (filter !== 'tudo' ? items.filter((item) => item.filters.includes(filter)) : items.some((item) => item.minor) ? items.filter((item) => !item.minor) : items);
