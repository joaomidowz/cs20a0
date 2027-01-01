// src/lib/game/playerCareer/living.ts
// O mundo vivo: fecha um mês de cada vez. Com os campeonatos do mês jogados, olha quem foi bem e quem foi mal, sorteia o
// acaso e anota no diário (diary.ts). O mês seguinte já é jogado com a anotação. Tudo sai da seed e dos resultados: a mesma
// carreira com as mesmas escolhas dá o mesmo mundo. Jogador e time reais: só lesão, banco, fase, pausa, troca e cargo, nunca
// briga, atraso, polêmica nem frase entre aspas. O resto fica para nomes inventados.
import { cachedWorldResults, canonicalOrgId, circuitClock, circuitReady, userEntryOf, userOrgAt, worldEventsOf, worldResult, worldResultsUntil, type WorldEvent, type WorldEventResult } from './circuit';
import { coachOfOrg, coachWorld } from './coaches';
import { projectOf, RENEW_MARGIN } from './contracts';
import { announcedRetirementYear, memberBirthYear, memberNick, memberRoles, sceneOrgById, type SceneRosterMember } from './data';
import { ABSENCES, coverOptions, diaryAt, diaryRng, entryAt, livingAt, MONTH_WORDS, monthOfAt, readLiving, seasonOfAt, SLUMPS, type DiaryEntry, type DiaryKind } from './diary';
import { crisisOf, decentRatingFor, foldedOffers, holdNow, orgOf, recentRating, type ClubCrisis, type PlayerCareerState } from './engine';
import { randomNick } from './extraTeams';
import { lifeOf } from './life';
import { pickOffers, rememberOffers } from './offers';
import { orgFates } from './orgLife';
import { placeShare, rankOrderAt } from './ranking';
import { matesOf, registerCareerWorld } from './squad';
import { LEAVES_2026 } from './real2026';
import { sceneFor } from './startScene';
import { orgTides } from './tideTurn';
import { comebackMember, isInvented, MID_YEAR_MONTH, midYearWindow, npcContractIn, possibleMove, rosterIn, worldHistory, yearOfSeason } from './world';

/** Até que posição do ranking o time entra nas notícias do diário. */
export const LIVING_RANK = 40;
/** Quantos coaches caem por temporada, no máximo. */
export const FIRED_CAP = 8;

/** O mundo vivo já vale nesta temporada desta carreira? */
export const livingIn = (state: PlayerCareerState, season: number): boolean => state.livingWorldFrom !== undefined && season >= state.livingWorldFrom;

const startAt = (state: PlayerCareerState): number => state.diary?.upTo ?? diaryAt(state.livingWorldFrom ?? 1, 0);
const nowAt = (state: PlayerCareerState): number => { const clock = circuitClock(state); return diaryAt(clock.season, clock.month); };

/** O diário já chegou no mês de hoje? */
export const diaryReady = (state: PlayerCareerState): boolean => state.livingWorldFrom === undefined || state.status !== 'ACTIVE' || startAt(state) >= nowAt(state);

/** O mundo está em dia, circuito e diário? A página só abre o próximo campeonato e só fecha o ano assim. */
export const worldReady = (state: PlayerCareerState): boolean => circuitReady(state) && diaryReady(state);

/** Este campeonato do mundo já pode ser jogado? Só com o mês anterior anotado. */
export const diaryAllows = (state: PlayerCareerState, event: WorldEvent): boolean =>
  !livingIn(state, event.season) || state.status !== 'ACTIVE' || startAt(state) >= diaryAt(event.season, event.month) - 1;

/** Todo campeonato do mundo do mês tem resultado? */
const monthPlayed = (state: PlayerCareerState, season: number, month: number): boolean =>
  worldEventsOf(state, season).every((event) => event.month !== month || Boolean(userEntryOf(state, event)?.result) || worldResult(state, event) !== null);

/** Anota os meses que já fecharam, um por um, e devolve a carreira com o diário em dia (a mesma, se não há o que anotar). */
export function advanceDiary(state: PlayerCareerState): PlayerCareerState {
  if (diaryReady(state)) return state;
  const target = nowAt(state);
  let next = state;
  for (let at = startAt(state) + 1; at <= target && monthPlayed(next, seasonOfAt(at), monthOfAt(at)); at += 1) next = closeMonth(next, seasonOfAt(at), monthOfAt(at));
  return next;
}

/** Põe o diário em dia numa carreira em que o circuito do mundo roda (a simulação que só sorteia resultados não tem mundo). */
export const catchUpDiary = (state: PlayerCareerState): PlayerCareerState => (cachedWorldResults(state.seed).length ? advanceDiary(state) : state);

/** Fecha o ano no diário. Temporada sem circuito do mundo passa em branco. */
export function closeDiaryYear(state: PlayerCareerState): PlayerCareerState {
  if (!livingIn(state, state.seasonNumber)) return state;
  const next = catchUpDiary(state);
  const end = diaryAt(state.seasonNumber, 12);
  const closed = startAt(next) >= end ? next : { ...next, diary: { upTo: end, log: next.diary?.log ?? [] } };
  return realNow(closed, closed.seasonNumber) ? leavers2026(closed) : closed;
}

/** Esta temporada segue 2026 como foi? As trocas vêm de real2026.ts: o mundo não inventa troca, banco, coach nem lesão. */
const realNow = (state: PlayerCareerState, season: number) => Boolean(state.realYear) && season === 1;

/** Quem fechou 2026 fora do time titular ganha um destino, que a virada tenta primeiro. */
function leavers2026(state: PlayerCareerState): PlayerCareerState {
  registerCareerWorld(state);
  const log = [...(state.diary?.log ?? [])];
  for (const { nick, orgId, to } of LEAVES_2026) {
    if (orgId === canonicalOrgId(state.orgId) || log.some((entry) => entry.k === 'boato' && entry.b === 'troca' && [entry.n, entry.w].includes(nick))) continue;
    const move = to ? { fromId: orgId, nick, toId: to[0], with: to[1] } : possibleMove(state.seed, 1, 12, orgId, nick, holdNow(state), `2026:${nick}`);
    if (move && move.toId !== canonicalOrgId(state.orgId)) log.push({ s: 1, m: 12, k: 'boato', b: 'troca', o: orgId, n: nick, t: move.toId, w: move.with, y: 1, u: diaryAt(2, 1), ...(to ? { f: 'real' as const } : {}) });
  }
  return { ...state, diary: { upTo: state.diary!.upTo, log } };
}

// ---------------------------------------------------------------------------------------------------------------
// Um mês.

interface Month {
  state: PlayerCareerState;
  season: number;
  month: number;
  at: number;
  /** O diário de antes e o que este mês já anotou. */
  log: DiaryEntry[];
  add(entry: Omit<DiaryEntry, 's' | 'm'>): void;
  order: string[];
  rank(orgId: string): number;
  mine: string;
  rng(topic: string): () => number;
  /** Os campeonatos do mundo terminados neste mês. */
  results: WorldEventResult[];
}

function closeMonth(state: PlayerCareerState, season: number, month: number): PlayerCareerState {
  registerCareerWorld(state);
  const at = diaryAt(season, month);
  const log = [...(state.diary?.log ?? [])];
  const order = rankOrderAt(state, { season, month });
  const ranks = new Map(order.map((orgId, index) => [orgId, index + 1]));
  const ctx: Month = {
    state, season, month, at, log, order,
    add: (entry) => { log.push({ s: season, m: month, ...entry }); },
    rank: (orgId) => ranks.get(orgId) ?? 999,
    mine: userOrgAt(state, season, month),
    rng: (topic) => diaryRng(state.seed, season, month, topic),
    results: worldResultsUntil(state, season, month).filter((result) => result.month === month)
  };
  const pressure = pressures(ctx);
  const real = realNow(state, season);
  if (month === MID_YEAR_MONTH && !real) julyWindow(ctx, pressure);
  if (!real) coaches(ctx, pressure);
  dazzle(ctx);
  orgTides(ctx);
  benchRumours(ctx);
  chance(ctx);
  settleRumours(ctx);
  rumours(ctx, pressure);
  orgFates(ctx, (orgId) => (pressure.get(orgId) ?? 0) >= RISK_AT);
  yourClub(ctx);
  // Mês sem anotação guarda a mesma lista: nada do mundo é refeito.
  const next = { ...ctx.state, diary: { upTo: at, log: log.length === (state.diary?.log.length ?? 0) ? state.diary?.log ?? [] : [...log] } };
  const swapped = month === MID_YEAR_MONTH && season === state.seasonNumber && log.some((entry) => entry.k === 'troca' && entry.s === season && [entry.o, entry.t].includes(canonicalOrgId(state.orgId)));
  const before = swapped ? matesOf(state) : [];
  registerCareerWorld(next);
  if (!swapped) return next;
  // Parceiro novo em julho: vocês ainda não se conhecem.
  const relationships = { ...next.relationships };
  for (const mate of matesOf(next)) if (before.find((other) => other.player.id === mate.player.id)?.player.nickname !== mate.player.nickname) relationships[mate.player.id] = NEW_MATE_BOND;
  return { ...next, relationships };
}

const between = (rng: () => number, low: number, high: number) => low + Math.floor(rng() * (high - low + 1));
/** Sorteio com peso. */
function pick<T>(rng: () => number, items: T[], weight: (item: T) => number): T | null {
  let roll = rng() * items.reduce((sum, item) => sum + weight(item), 0);
  for (const item of items) if ((roll -= weight(item)) < 0) return item;
  return items.at(-1) ?? null;
}
/** Alguma coisa já aconteceu com ele há pouco: a mesma pessoa não vira notícia todo mês. */
const recently = (ctx: Month, nick: string, months = 5) => ctx.log.some((entry) => entry.n?.toLowerCase() === nick.toLowerCase() && ctx.at - entryAt(entry) < months);

/** O negócio de julho que mexeu com ele depois do mês `since` (o elenco registrado só muda quando o mês fecha). */
const movedSince = (ctx: Month, nick: string, since: number) => ctx.log.find((entry) => (entry.k === 'troca' || entry.k === 'retorno') && entryAt(entry) >= since && [entry.n, entry.w].includes(nick));

// ---------------------------------------------------------------------------------------------------------------
// Resultado contra o esperado.

/** A fração dos pontos que se espera de cada posição da chave (a favorita não ganha sempre). */
const EXPECTED = [0.5, 0.4, 0.33, 0.28, 0.22, 0.2, 0.18, 0.16];
const expectedShare = (position: number) => EXPECTED[position] ?? (position < 16 ? 0.1 : 0.05);
const TIER_PRESSURE: Partial<Record<WorldEventResult['tier'], number>> = { Major: 1.3, S: 1, A: 0.7 };
/** Quantos meses contam. */
const PRESSURE_MONTHS = 6;

/** Quanto cada time ficou abaixo do esperado nos últimos meses: a queda nas chaves e no ranking. */
function pressures({ state, season, month, rank, order }: Month): Map<string, number> {
  const total = new Map<string, { value: number; played: number }>();
  for (const [year, until] of [[season - 1, 12], [season, month]] as const) {
    if (year < 1) continue;
    for (const result of worldResultsUntil(state, year, until)) {
      const age = (season - year) * 12 + month - result.month;
      const weight = TIER_PRESSURE[result.tier];
      if (age >= PRESSURE_MONTHS || !weight) continue;
      const before = new Map(rankOrderAt(state, { season: year, month: result.month - 1 }).map((orgId, index) => [orgId, index]));
      [...result.placements].sort((a, b) => (before.get(a.orgId) ?? 999) - (before.get(b.orgId) ?? 999)).forEach(({ orgId, place }, position) => {
        const entry = total.get(orgId) ?? { value: 0, played: 0 };
        entry.value += (expectedShare(position) - placeShare(place)) * weight * (age < 3 ? 1 : 0.6);
        entry.played += 1;
        total.set(orgId, entry);
      });
    }
  }
  const past = month > PRESSURE_MONTHS ? { season, month: month - PRESSURE_MONTHS } : { season: season - 1, month: 12 + month - PRESSURE_MONTHS };
  const was = past.season >= 1 ? new Map(rankOrderAt(state, past).map((orgId, index) => [orgId, index + 1])) : null;
  return new Map(order.slice(0, LIVING_RANK + 20).map((orgId) => {
    const entry = total.get(orgId);
    const drop = was ? Math.log2((rank(orgId) + 8) / ((was.get(orgId) ?? rank(orgId)) + 8)) * 0.5 : 0;
    return [orgId, (entry && entry.played >= 3 ? entry.value : 0) + drop];
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Coaches.

/** A partir daqui o cargo está em risco, e abaixo disto o coach respira. */
export const RISK_AT = 0.21;
const RELIEF_AT = 0.08;
const FIRE_CHANCE = 0.55;
/** Coach novo não cai nos primeiros meses. */
const HONEYMOON = 7;

/** O aviso de cargo em risco que ainda corre neste time. */
const openRisk = (ctx: Month, orgId: string) => {
  const last = ctx.log.filter((entry) => entry.o === orgId && (entry.k === 'risco' || entry.k === 'coach' || entry.k === 'alivio' || (entry.k === 'fim' && entry.b === 'coach'))).at(-1);
  return last?.k === 'risco' && ctx.at - entryAt(last) <= 4 ? last : null;
};
const openRumour = (ctx: Month, test: (entry: DiaryEntry) => boolean) =>
  ctx.log.find((entry, index) => entry.k === 'boato' && test(entry) && !ctx.log.slice(index + 1).some((other) => other.k === 'fim' && other.b === entry.b && other.n === entry.n)) ?? null;

function coaches(ctx: Month, pressure: Map<string, number>) {
  const { state, season, at } = ctx;
  const rng = ctx.rng('coach');
  let fired = ctx.log.filter((entry) => entry.k === 'coach' && entry.s === season).length;
  let warned = 0;
  // Do mais pressionado para o menos: o teto do ano fica com quem mais merece.
  for (const [orgId, value] of [...pressure].sort((a, b) => b[1] - a[1])) {
    if (ctx.rank(orgId) > LIVING_RANK && value < RISK_AT * 1.5) continue;
    const coach = coachOfOrg(state.seed, season, orgId);
    if (!coach) continue;
    const last = ctx.log.filter((entry) => entry.k === 'coach' && entry.o === orgId).at(-1);
    if (last && at - entryAt(last) < HONEYMOON) continue;
    const risk = openRisk(ctx, orgId);
    const rumour = openRumour(ctx, (entry) => entry.b === 'coach' && entry.o === orgId);
    const roll = rng();
    if (risk && at > entryAt(risk) && fired < FIRED_CAP && (rumour ? rumour.y === 1 : value >= RISK_AT * 0.8 && roll < FIRE_CHANCE)) {
      ctx.add({ k: 'coach', o: orgId, n: coach.name, ...newCoach(ctx, orgId, coach.name), p: rng() < 0.55 ? 1 : rng() < 0.55 ? 0 : -1, u: at + 3 });
      fired += 1;
      if (orgId === ctx.mine && orgId === canonicalOrgId(state.orgId)) meetCoach(ctx);
    } else if (risk && !rumour && at > entryAt(risk) && value < RELIEF_AT) {
      ctx.add({ k: 'alivio', o: orgId, n: coach.name });
    } else if (!risk && value >= RISK_AT && warned < 3 && roll < 0.7 && !ctx.log.some((entry) => entry.k === 'risco' && entry.o === orgId && at - entryAt(entry) < 5)) {
      ctx.add({ k: 'risco', o: orgId, n: coach.name });
      warned += 1;
    }
  }
}

/** Quem assume: um coach que está sem time, alguém que acabou de parar de jogar ou um nome novo. */
function newCoach(ctx: Month, orgId: string, out: string): Pick<DiaryEntry, 'w' | 'a' | 'f'> {
  const { state, season } = ctx;
  const rng = ctx.rng(`coach-novo:${orgId}`);
  const year = yearOfSeason(season);
  const world = coachWorld(state.seed, season);
  const taken = new Set([out, ...[...world.coaches.values()].map((coach) => coach.name), ...ctx.log.flatMap((entry) => (entry.k === 'coach' && entry.w ? [entry.w] : []))].map((name) => name.toLowerCase()));
  const roll = rng();
  // Quem caiu neste mesmo mês ainda não tem time novo.
  // O catálogo tem coach real em dois times: quem caiu de um e ainda treina o outro não está livre.
  const working = new Set([...world.coaches.values()].map((coach) => coach.name.toLowerCase()));
  const free = [...world.free.values()].filter((coach) => !working.has(coach.name.toLowerCase()) && !ctx.log.some((entry) => entry.k === 'coach' && entry.n === coach.name && entry.o === orgId) && coach.name !== out);
  if (free.length && roll < 0.5) {
    const coach = free.sort((a, b) => b.overall - a.overall)[between(rng, 0, Math.min(2, free.length - 1))];
    if (!ctx.log.some((entry) => entry.k === 'coach' && entry.s === season && entry.m === ctx.month && entry.w === coach.name)) return { w: coach.name, a: year - coach.born, f: 'livre' };
  }
  const retired = [season, season - 1].filter((past) => past >= 2).flatMap((past) => worldHistory(state.seed, past).retirements.map((entry) => ({ ...entry, age: entry.age + season - past })))
    .filter((entry) => entry.age >= 28 && !taken.has(entry.nick.toLowerCase()) && !ctx.log.some((other) => other.k === 'retorno' && other.n === entry.nick));
  if (retired.length && roll < 0.8) {
    const former = retired[between(rng, 0, retired.length - 1)];
    return { w: former.nick, a: former.age, f: 'ex' };
  }
  let name = randomNick(`${state.seed}:coach-novo:${orgId}:${ctx.at}`);
  while (taken.has(name.toLowerCase())) name = `${name}${between(rng, 1, 9)}`;
  return { w: name, a: between(rng, 32, 44), f: 'novo' };
}

/** Relação com quem chega no seu time em julho. */
export const NEW_MATE_BOND = 40;
/** Confiança com que o coach novo começa: ele ainda não te conhece. */
export const NEW_COACH_TRUST = 40;
/** O coach novo do seu time: a confiança começa do zero e, se você vem mal, ele pode querer outro na sua vaga. */
function meetCoach(ctx: Month) {
  const { state } = ctx;
  const recent = recentRating(state);
  const goal = Number((decentRatingFor(state.role, orgOf(state.orgId, state).level) - RENEW_MARGIN).toFixed(2));
  const doubt = recent && recent.average < goal && !state.clubWarning && !projectOf(state) && ctx.rng('coach-voce')() < 0.5;
  ctx.state = {
    ...state,
    life: { ...lifeOf(state), coachTrust: Math.min(NEW_COACH_TRUST, lifeOf(state).coachTrust) },
    ...(doubt ? { clubWarning: { season: state.seasonNumber, orgId: orgOf(state.orgId, state).id, status: 'aviso' as const, atPlayed: recentRating(state, Infinity)!.played, target: goal, average: recent.average } } : {})
  };
}

/** A organização do seu time: do boato à reunião, e o que acontece com você quando ela acaba ou outra compra o elenco. */
function yourClub(ctx: Month) {
  const { state, season, month } = ctx;
  if (season !== state.seasonNumber || state.status !== 'ACTIVE' || state.orgId === 'lan-house') return;
  const orgId = canonicalOrgId(state.orgId);
  const crisis = crisisOf(state);
  const now = ctx.log.filter((entry) => entry.s === season && entry.m === month && entry.o === orgId);
  const has = (kind: DiaryKind) => now.some((entry) => entry.k === kind);
  const stage = (next: ClubCrisis['stage']): ClubCrisis => ({ orgId, stage: next, season, month });
  if (has('acaba')) {
    const offers = foldedOffers(state, `fim:${season}:${month}`);
    ctx.state = {
      ...state,
      clubCrisis: stage('ficou'),
      clubWarning: null,
      recentOffers: rememberOffers(state, offers),
      pendingMove: { kind: 'folded', average: recentRating(state)?.average ?? 0, offers, reason: `A organização encerrou o time de CS em ${MONTH_WORDS[month - 1]}. O elenco quer seguir junto até alguém comprar os cinco.` }
    };
  } else if (has('compra')) {
    // Comprado em julho: o clube novo paga o resto do ano.
    const owed = state.contract?.owed?.season === season ? state.contract.owed : null;
    ctx.state = { ...state, clubCrisis: null, morale: Math.min(100, (state.morale ?? 60) + 5), ...(owed && state.contract ? { contract: { ...state.contract, owed: { season, months: owed.months + 12 - month } } } : {}) };
  } else if (has('firme')) ctx.state = { ...state, clubCrisis: null, morale: Math.min(100, (state.morale ?? 60) + 3) };
  else if (has('crise')) ctx.state = { ...state, clubCrisis: stage('boato') };
  else if (crisis?.stage === 'boato') ctx.state = { ...state, clubCrisis: stage('reuniao') };
}

// ---------------------------------------------------------------------------------------------------------------
// Deslumbre.

const YOUNG = 21;
const VETERAN = 28;
/** Chance de se perder depois do título, por idade: Major e campeonato Tier S. */
const DAZZLE = { Major: { young: 0.25, prime: 0.1, veteran: 0.05 }, S: { young: 0.08, prime: 0.03, veteran: 0.01 } };
/** O campeonato foi feio: caiu na primeira fase. */
const flopped = (result: WorldEventResult, orgId: string) => {
  const place = result.placements.find((entry) => entry.orgId === orgId)?.place;
  return place !== undefined && place >= (result.field.length <= 8 ? 5 : 9);
};

/** Depois do título grande alguém pode cair de rendimento por uns meses. Uma derrota feia ou o banco acorda antes. */
function dazzle(ctx: Month) {
  const { state, season, at } = ctx;
  const rng = ctx.rng('deslumbre');
  const you = state.nick.toLowerCase();
  for (const entry of readLiving(ctx.log, at + 1).players.values()) {
    if (entry.k !== 'deslumbre' || !entry.o) continue;
    const mine = entry.n!.toLowerCase() === you;
    const ugly = ctx.results.some((result) => flopped(result, entry.o!)) || (mine && (state.benchedEvents ?? 0) > 0);
    if (ugly && rng() < 0.4) ctx.add({ k: 'volta', o: entry.o, n: entry.n });
  }
  for (const result of ctx.results) {
    const odds = result.tier === 'Major' ? DAZZLE.Major : result.tier === 'S' ? DAZZLE.S : null;
    if (!odds || !result.champion) continue;
    const roster = new Map(rosterIn(state.seed, season, result.champion, ctx.month).map((member) => [memberNick(member).toLowerCase(), member]));
    let lost = 0;
    for (const nick of new Set((result.lines ?? []).filter((line) => line.orgId === result.champion).map((line) => line.nick))) {
      const key = nick.toLowerCase();
      const born = roster.get(key) ? memberBirthYear(roster.get(key)!) : null;
      const age = key === you && result.userPlayed ? state.age - (state.seasonNumber - season) : born === null ? null : yearOfSeason(season) - born;
      if (age === null) continue;
      const chanceOf = age <= YOUNG ? odds.young : age >= VETERAN ? odds.veteran : odds.prime;
      if (rng() >= chanceOf || lost >= 2 || recently(ctx, nick, 3)) continue;
      ctx.add({ k: 'deslumbre', o: result.champion, n: nick, p: -between(rng, 3, 5), u: at + between(rng, 2, 4) });
      lost += 1;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// O acaso do mês.

const REAL_CHANCES: Array<[DiaryKind, number]> = [['lesao', 24], ['alta', 24], ['baixa', 22], ['banco', 14], ['funcao', 10], ['pausa', 6]];
const INVENTED_CHANCES: Array<[DiaryKind, number]> = [...REAL_CHANCES, ['briga', 14], ['visto', 14], ['atraso', 12], ['polemica', 12]];
/** Quanto dura cada um (meses) e quanto mexe no overall de quem segue jogando. */
const SPAN: Partial<Record<DiaryKind, [number, number]>> = { lesao: [1, 3], banco: [1, 3], pausa: [2, 4], visto: [1, 1], alta: [2, 3], baixa: [2, 3], funcao: [2, 3], briga: [1, 3], atraso: [1, 2], polemica: [1, 3] };
const SWING: Partial<Record<DiaryKind, [number, number]>> = { alta: [2, 3], baixa: [-4, -2], funcao: [-3, -1], briga: [-3, -2], atraso: [-2, -1], polemica: [-3, -1] };
/** Craque não vai para o banco. */
const BENCH_BELOW = 88;

const mainRoleOf = (member: SceneRosterMember) => memberRoles(member)[0] ?? null;

/** Quem cobre a vaga: do banco do time ou sem time, na mesma função, de preferência do mesmo país. */
function coverFor(ctx: Month, orgId: string, member: SceneRosterMember): string | null {
  const { state, season } = ctx;
  const org = sceneFor(state.seed, season).get(orgId);
  const reserve = state.squadPlan?.reserve?.nick.toLowerCase();
  const covering = new Set(ctx.log.flatMap((entry) => (entry.w && entry.u !== undefined && entry.u >= ctx.at ? [entry.w.toLowerCase()] : [])));
  const hired = new Set((state.careerMembers ?? []).map((entry) => entry.nick.toLowerCase()));
  const bench = coverOptions(state.seed, season, orgId).filter((option) => {
    const key = memberNick(option).toLowerCase();
    return mainRoleOf(option) === mainRoleOf(member) && !covering.has(key) && !hired.has(key) && key !== reserve && (!isInvented(option) || (org?.level ?? 0) >= 4);
  });
  const score = (option: SceneRosterMember) => (option.overall ?? 65) + (option.country === member.country ? 8 : 0);
  const best = bench.sort((a, b) => score(b) - score(a))[0];
  return best ? memberNick(best) : null;
}

/** O acaso pega alguém: anota com a duração, o efeito e quem cobre. false: não serviu. */
function strike(ctx: Month, kind: DiaryKind, orgId: string, member: SceneRosterMember, rng: () => number): boolean {
  const nick = memberNick(member);
  const [low, high] = SPAN[kind]!;
  const swing = SWING[kind];
  const cover = ABSENCES.has(kind) ? coverFor(ctx, orgId, member) : null;
  if (ABSENCES.has(kind) && !cover) return false;
  // Quem está fora volta até o fim do ano: na virada o elenco muda.
  const until = ctx.at + between(rng, low, high);
  const last = diaryAt(ctx.season, 12);
  if (ABSENCES.has(kind) && ctx.at >= last) return false;
  ctx.add({ k: kind, o: orgId, n: nick, u: ABSENCES.has(kind) ? Math.min(until, last) : until, ...(cover ? { w: cover } : {}), ...(swing ? { p: between(rng, swing[0], swing[1]) } : {}) });
  return true;
}

/** De 1 a 3 acasos no mês: quase todos nos times grandes, e às vezes na cena perto de você. */
function chance(ctx: Month) {
  const { state, season, month, order, mine } = ctx;
  const rng = ctx.rng('acaso');
  const count = 1 + (rng() < 0.65 ? 1 : 0) + (rng() < 0.3 ? 1 : 0);
  const top = order.slice(0, LIVING_RANK);
  const level = orgOf(state.orgId, state).level;
  const mineOrg = sceneOrgById.get(mine);
  const near = level >= 3 ? sceneFor(state.seed, season).orgs.filter((org) => org.level === Math.min(4, level) && org.region === mineOrg?.region).map((org) => org.id) : [];
  const stars = new Set((state.rivalNicks ?? []).map((nick) => nick.toLowerCase()));
  for (let done = 0, tries = 0; done < count && tries < count * 6; tries += 1) {
    const local = near.length > 0 && rng() < 0.35;
    const orgId = local ? near[between(rng, 0, near.length - 1)] : pick(rng, top, (id) => 1 / (ctx.rank(id) + 8));
    if (!orgId) return;
    const roster = rosterIn(state.seed, season, orgId, month).filter((member) => !member.careerMade);
    const member = pick(rng, roster, (entry) => (stars.has(memberNick(entry).toLowerCase()) ? 2 : 1));
    if (!member || memberNick(member).toLowerCase() === state.nick.toLowerCase() || recently(ctx, memberNick(member)) || movedSince(ctx, memberNick(member), ctx.at)) continue;
    const kind = pick(rng, isInvented(member) ? INVENTED_CHANCES : REAL_CHANCES, ([, weight]) => weight)![0];
    if (ABSENCES.has(kind) && realNow(state, season) && !isInvented(member)) continue;
    // No seu time ninguém some da escalação por sorteio: só a fase de cada um mexe.
    if (ABSENCES.has(kind) && orgId === mine) continue;
    if (kind === 'banco' && (member.overall ?? 70) >= BENCH_BELOW) continue;
    if (strike(ctx, kind, orgId, member, rng)) done += 1;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Julho.

/** Quantas trocas saem em julho, no máximo, e a chance de um time comum e a do seu. */
const JULY_LIMIT = 13;
const JULY_CHANCE = 0.2;
const JULY_CHANCE_YOURS = 0.4;
const JULY_CHANCE_PRESSED = 0.75;
const COMEBACK_CHANCE = 0.45;
const COMEBACK_AGE = 34;

function julyWindow(ctx: Month, pressure: Map<string, number>) {
  const { state, season, order, mine } = ctx;
  const rng = ctx.rng('julho');
  const pressed = (orgId: string) => (pressure.get(orgId) ?? 0) >= RISK_AT;
  // O time dominado escolhe primeiro; os outros, em ordem sorteada.
  const orgs = order.slice(0, LIVING_RANK).concat(ctx.rank(mine) > LIVING_RANK && sceneOrgById.has(mine) ? [mine] : [])
    .map((orgId) => ({ orgId, chance: orgId === mine ? JULY_CHANCE_YOURS : pressed(orgId) ? JULY_CHANCE_PRESSED : JULY_CHANCE, roll: rng() - (pressed(orgId) ? 1 : 0) }))
    .sort((a, b) => a.roll - b.roll);
  const coachNames = new Set([...coachWorld(state.seed, season).coaches.values()].map((coach) => coach.name.toLowerCase()));
  const back = season >= 2 && rng() < COMEBACK_CHANCE ? worldHistory(state.seed, season).retirements.filter((entry) => {
    const member = entry.age <= COMEBACK_AGE && !coachNames.has(entry.nick.toLowerCase()) ? comebackMember(state.seed, season, entry.nick) : null;
    return member && !isInvented(member) && announcedRetirementYear(member) === null && (member.overall ?? 0) >= 74;
  }) : [];
  const wishes = ctx.log.filter((entry) => entry.k === 'boato' && entry.b === 'troca' && entry.y === 1 && entry.s === season && entry.m < MID_YEAR_MONTH)
    .map((entry) => ({ season, nick: entry.n!, fromId: entry.o!, toId: entry.t!, with: entry.w! }));
  // Quem ainda está fora em agosto não entra em negócio: volta primeiro, no time dele.
  const out = new Set([...readLiving(ctx.log, ctx.at + 1).players].filter(([, entry]) => ABSENCES.has(entry.k)).map(([nick]) => nick));
  const moves = midYearWindow(state.seed, season, { orgs, wishes, out, limit: JULY_LIMIT, mine: holdNow(state), comeback: back.length ? back[between(rng, 0, back.length - 1)].nick : null });
  for (const move of moves) ctx.add(move.fromId === null ? { k: 'retorno', n: move.nick, t: move.toId, w: move.with } : { k: 'troca', o: move.fromId, n: move.nick, t: move.toId, w: move.with });
}

// ---------------------------------------------------------------------------------------------------------------
// Boatos.

/** A chance de o boato ser verdade quando nasce. Uma parte dos certos se perde no caminho. */
const TRUE_CHANCE: Record<NonNullable<DiaryEntry['b']>, number> = { troca: 0.72, coach: 0.6, banco: 0.62, voce: 0.65 };
const RUMOUR_CHANCE = 0.9;
const SECOND_RUMOUR = 0.45;

/** O boato de banco que era verdade: no mês seguinte ele perde a vaga. */
function benchRumours(ctx: Month) {
  const rng = ctx.rng('boato-banco');
  for (const entry of ctx.log.filter((item) => item.k === 'boato' && item.b === 'banco' && item.y === 1 && ctx.at - entryAt(item) === 1)) {
    const member = rosterIn(ctx.state.seed, ctx.season, entry.o!).find((other) => memberNick(other) === entry.n);
    if (member && !movedSince(ctx, entry.n!, entryAt(entry)) && !ctx.log.some((other) => other.n === entry.n && ABSENCES.has(other.k) && (other.u ?? 0) > ctx.at)) strike(ctx, 'banco', entry.o!, member, rng);
  }
}

/** Boato com prazo vencido: confirma ou desmente pelo que aconteceu de verdade. */
function settleRumours(ctx: Month) {
  for (const entry of ctx.log.filter((item) => item.k === 'boato' && item.b !== 'voce' && (item.u ?? 0) <= ctx.at && ctx.at - (item.u ?? 0) < 12)) {
    const index = ctx.log.indexOf(entry);
    if (ctx.log.slice(index + 1).some((other) => other.k === 'fim' && other.b === entry.b && other.n === entry.n)) continue;
    const later = ctx.log.slice(index + 1);
    // A troca de julho acabou de ser anotada (o elenco registrado ainda é o de antes); a da virada já está no elenco.
    const happened = entry.b === 'troca' ? later.some((other) => other.k === 'troca' && other.s === entry.s && ((other.n === entry.n && other.t === entry.t) || (other.w === entry.n && other.o === entry.t)))
        || rosterIn(ctx.state.seed, ctx.season, entry.t!).some((member) => memberNick(member) === entry.n)
      : entry.b === 'coach' ? later.some((other) => other.k === 'coach' && other.o === entry.o)
      : later.some((other) => other.k === 'banco' && other.n === entry.n);
    // O boato de banco de quem mudou de time em julho acaba ali: guarda para onde a pessoa foi.
    const move = entry.b === 'banco' && !happened ? movedSince(ctx, entry.n!, entryAt(entry)) : undefined;
    const to = move ? (move.n === entry.n ? move.t : move.o) : entry.t;
    ctx.add({ k: 'fim', b: entry.b, o: entry.o, n: entry.n, ...(to ? { t: to } : {}), ...(move ? { f: 'saiu' } : {}), y: happened ? 1 : 0 });
  }
}

/** Um ou dois boatos no mês, sempre de um fato: contrato no fim, fase ruim, cargo em risco, time em crise, ou você em alta. */
function rumours(ctx: Month, pressure: Map<string, number>) {
  const rng = ctx.rng('boato');
  const makers = [() => coachRumour(ctx, rng), () => benchRumour(ctx, rng), () => moveRumour(ctx, rng, pressure), () => yourRumour(ctx)];
  const wanted = (rng() < RUMOUR_CHANCE ? 1 : 0) + (rng() < SECOND_RUMOUR ? 1 : 0);
  const order = makers.map((make, index) => ({ make, roll: rng() * [0.8, 0.9, 1, 0.6][index] })).sort((a, b) => a.roll - b.roll);
  let made = 0;
  for (const { make } of order) if (made < wanted && make()) made += 1;
}

const truth = (rng: () => number, kind: NonNullable<DiaryEntry['b']>): 0 | 1 => (rng() < TRUE_CHANCE[kind] ? 1 : 0);

function coachRumour(ctx: Month, rng: () => number): boolean {
  const fired = ctx.log.filter((entry) => entry.k === 'coach' && entry.s === ctx.season).length;
  const risk = ctx.log.filter((entry) => entry.k === 'risco' && openRisk(ctx, entry.o!) === entry && !openRumour(ctx, (other) => other.b === 'coach' && other.o === entry.o))[0];
  if (!risk || fired >= FIRED_CAP - 1) return false;
  ctx.add({ k: 'boato', b: 'coach', o: risk.o, n: risk.n, y: truth(rng, 'coach'), u: ctx.at + 2 });
  return true;
}

function benchRumour(ctx: Month, rng: () => number): boolean {
  if (ctx.month >= 11 || realNow(ctx.state, ctx.season)) return false;
  const bad = [...readLiving(ctx.log, ctx.at + 1).players.values()].filter((entry) => SLUMPS.has(entry.k) && entry.o !== ctx.mine && ctx.rank(entry.o!) <= LIVING_RANK && !movedSince(ctx, entry.n!, entryAt(entry))
    && !ctx.log.some((other) => other.k === 'boato' && other.n === entry.n && ctx.at - entryAt(other) < 8));
  for (const entry of bad) {
    const member = rosterIn(ctx.state.seed, ctx.season, entry.o!).find((other) => memberNick(other) === entry.n);
    if (!member || (member.overall ?? 70) >= BENCH_BELOW || !coverFor(ctx, entry.o!, member)) continue;
    ctx.add({ k: 'boato', b: 'banco', o: entry.o, n: entry.n, y: truth(rng, 'banco'), u: ctx.at + 1 });
    return true;
  }
  return false;
}

function moveRumour(ctx: Month, rng: () => number, pressure: Map<string, number>): boolean {
  const { state, season, month, order, mine, at } = ctx;
  const july = month >= 3 && month < MID_YEAR_MONTH;
  if (realNow(state, season) || (!july && !(month >= 8 && month <= 11))) return false;
  const facts = order.slice(0, LIVING_RANK).filter((orgId) => orgId !== mine).flatMap((orgId) => rosterIn(state.seed, season, orgId, month).filter((member) => !member.careerMade && !isInvented(member)).map((member) => {
    const key = memberNick(member).toLowerCase();
    const slump = readLiving(ctx.log, at + 1).players.get(key);
    const last = npcContractIn(state.seed, season, member)?.until === season;
    const weight = (slump && SLUMPS.has(slump.k) ? 4 : 0) + (last ? 2 : 0) + ((pressure.get(orgId) ?? 0) >= RISK_AT ? 3 : 0);
    return { orgId, member, weight: weight / (ctx.rank(orgId) + 10) };
  })).filter((entry) => entry.weight > 0 && !ctx.log.some((other) => other.k === 'boato' && other.n === memberNick(entry.member) && at - entryAt(other) < 10));
  const hold = holdNow(state);
  for (let tries = 0; tries < 6 && facts.length; tries += 1) {
    const chosen = pick(rng, facts, (entry) => entry.weight)!;
    facts.splice(facts.indexOf(chosen), 1);
    const nick = memberNick(chosen.member);
    const deal = possibleMove(state.seed, season, month, chosen.orgId, nick, hold, `${at}:${nick}`);
    // Quem já está em outro boato aberto não entra em dois.
    if (!deal || ctx.log.some((entry) => entry.k === 'boato' && entry.b === 'troca' && (entry.u ?? 0) > at && [entry.n, entry.w].some((name) => name === deal.nick || name === deal.with))) continue;
    ctx.add({ k: 'boato', b: 'troca', o: deal.fromId!, n: deal.nick, t: deal.toId, w: deal.with, y: truth(rng, 'troca'), u: july ? diaryAt(season, MID_YEAR_MONTH) : diaryAt(season + 1, 1) });
    return true;
  }
  return false;
}

/** Tem time de olho em você: contrato acabando ou fase boa. Vira proposta na janela do fim do ano quando é verdade. */
function yourRumour(ctx: Month): boolean {
  const { state, season, month, mine } = ctx;
  if (state.orgId === 'lan-house' || month < 8 || month > 11 || season !== state.seasonNumber || mine !== canonicalOrgId(state.orgId)) return false;
  if (ctx.log.some((entry) => entry.k === 'boato' && entry.b === 'voce' && entry.s === season)) return false;
  const level = orgOf(state.orgId, state).level;
  const recent = recentRating(state, Infinity);
  const good = recent !== null && recent.average >= decentRatingFor(state.role, level) + 0.04;
  const last = state.contract?.orgId === state.orgId && state.contract.until <= season;
  if (!recent || (!good && !last)) return false;
  const rng = ctx.rng('boato-voce');
  const [offer] = pickOffers(state, rng, [{ levels: good && level > 0 ? [level - 1, level] : [level, level + 1], count: 1, bump: 0 }], { season });
  if (!offer) return false;
  ctx.add({ k: 'boato', b: 'voce', o: canonicalOrgId(state.orgId), n: state.nick, t: offer.orgId, y: truth(rng, 'voce'), u: diaryAt(season, 12) });
  // O coach não gosta de ver o seu nome em outro time.
  const life = lifeOf(state);
  if (!last) ctx.state = { ...state, life: { ...life, coachTrust: Math.max(0, life.coachTrust - 4) } };
  return true;
}

/** O boato certo sobre você nesta temporada: o time que vai fazer proposta. */
export const yourRumourOf = (state: PlayerCareerState): DiaryEntry | null =>
  state.diary?.log.find((entry) => entry.k === 'boato' && entry.b === 'voce' && entry.s === state.seasonNumber) ?? null;

/** Fecha o boato sobre você com o que a janela trouxe. */
export function settleYourRumour(state: PlayerCareerState, rumour: DiaryEntry | null, offered: ReadonlyArray<{ orgId: string }>): PlayerCareerState {
  if (!rumour || !state.diary) return state;
  const entry: DiaryEntry = { s: rumour.s, m: 12, k: 'fim', b: 'voce', o: rumour.o, n: rumour.n, t: rumour.t, y: offered.some((offer) => offer.orgId === rumour.t) ? 1 : 0 };
  return { ...state, diary: { ...state.diary, log: [...state.diary.log, entry] } };
}

/** O seu deslumbre, enquanto dura (a conversa com o coach acorda você antes). */
export function yourSlump(state: PlayerCareerState): DiaryEntry | null {
  if (!state.diary) return null;
  const entry = livingAt(state.diary.log, nowAt(state) + 1).players.get(state.nick.toLowerCase());
  return entry?.k === 'deslumbre' ? entry : null;
}

/** A conversa boa com o coach encerra o deslumbre. */
export function wakeUp(state: PlayerCareerState): PlayerCareerState {
  const slump = yourSlump(state);
  if (!slump || !state.diary) return state;
  const at = Math.max(entryAt(slump), nowAt(state));
  return { ...state, diary: { ...state.diary, log: [...state.diary.log, { s: seasonOfAt(at), m: monthOfAt(at), k: 'volta', o: slump.o, n: slump.n }] } };
}
