// src/lib/game/playerCareer/orgLife.ts
// A vida das organizações (parte 4 do mundo vivo). Primeiro, a subida e a queda de tier: na virada do ano, quem terminou mal no
// ranking troca de nível com quem terminou bem no degrau de baixo. O nível novo vai para o save (orgTiers) e chega ao mundo
// por sceneFor (startScene.ts): o mundo continua sem ler o ranking. A quantidade de times em cada nível não muda.
// Depois, as que acabam: risco, aviso, fim, e o que acontece com os cinco. Isso mora no diário (diary.ts) e chega às telas
// pela camisa de cada vaga (shirts.ts).
import { worldResultsUntil } from './circuit';
import { projectOf } from './contracts';
import { academyParentOf, guaranteedUntil, sceneOrgById, sceneOrgs, type SceneOrg } from './data';
import type { DiaryEntry, DiaryKind } from './diary';
import type { PlayerCareerState } from './engine';
import { newOrgName } from './orgNames';
import { sceneFor } from './startScene';
import { MID_YEAR_MONTH, orgLifeActive, yearOfSeason } from './world';

/** Quantos times cabem até cada nível (Elite, Tier S, Tier A, Tier B): o tamanho de cada tier no começo da carreira. */
export const LEVEL_EDGE: readonly number[] = [0, 1, 2, 3].map((level) => sceneOrgs.filter((org) => org.level <= level).length);
/** Quantas posições o que sobe precisa estar à frente do que cai. O ranking de baixo é apertado: sem esta folga, um
 *  resultado só decidiria a queda. */
export const EDGE_GAP: readonly number[] = [4, 8, 20, 50];

/**
 * Os times que mudam de nível na virada para a próxima temporada. `order` é o ranking de times do fim do ano (a página passa
 * quando o circuito do mundo fechou). De cima para baixo, em cada degrau: o pior colocado que ficou fora dele troca com o
 * melhor de baixo que terminou dentro. Quem desabou desce mais de um degrau de uma vez; quem sobe, um por ano. O seu time
 * segue a regra dele (engine.ts finishSeason) e só fica anotado.
 */
export function nextOrgTiers(state: PlayerCareerState, order: readonly string[], yours: { orgId: string; level: number } | null): Record<string, number> {
  const next = state.seasonNumber + 1;
  if (!orgLifeActive(state.seed, next)) return {};
  const scene = sceneFor(state.seed, state.seasonNumber);
  const mine = yours ? sceneOrgById.get(yours.orgId)?.id ?? null : null;
  const rank = new Map(order.map((id, index) => [id, index + 1]));
  const before = new Map(scene.orgs.map((org) => [org.id, org.level]));
  const level = new Map(before);
  const placed = scene.orgs.filter((org) => org.id !== mine && rank.has(org.id)).map((org) => ({ id: org.id, rank: rank.get(org.id)! }));
  LEVEL_EDGE.forEach((edge, upper) => {
    const falling = placed.filter((org) => level.get(org.id) === upper && org.rank > edge).sort((a, b) => b.rank - a.rank);
    const rising = placed.filter((org) => level.get(org.id) === upper + 1 && before.get(org.id) === upper + 1 && org.rank <= edge).sort((a, b) => a.rank - b.rank);
    for (let index = 0; index < Math.min(falling.length, rising.length); index += 1) {
      if (falling[index].rank - rising[index].rank < EDGE_GAP[upper]) break;
      level.set(falling[index].id, upper + 1);
      level.set(rising[index].id, upper);
    }
  });
  if (mine && yours) level.set(mine, Math.min(4, yours.level));
  return Object.fromEntries([...level].filter(([id, now]) => now !== before.get(id)));
}

// ---------------------------------------------------------------------------------------------------------------
// Organizações que acabam. Uma vez por mês, com o mês fechado (living.ts): nenhuma acaba no meio de um campeonato.

/** O que o sorteio precisa saber do mês (living.ts, Month). */
export interface FateMonth {
  state: PlayerCareerState;
  season: number;
  month: number;
  at: number;
  log: DiaryEntry[];
  add(entry: Omit<DiaryEntry, 's' | 'm'>): void;
  order: string[];
  rank(orgId: string): number;
  mine: string;
  rng(topic: string): () => number;
}

/** A última posição do Tier A e onde começa a zona de queda dos gigantes. */
export const TIER_A_LAST = LEVEL_EDGE[2];
export const DANGER_FROM = 41;
const TOP = LEVEL_EDGE[1];
/** Gigante em risco: a chance de o futuro virar assunto quando ele cai na regra, e a de acabar em cada mês depois de uma janela inteira. */
const GIANT_CRISIS = 0.6;
const GIANT_END = 0.12;
/** Time comum: a chance de um novo entrar em risco no mês e o que acontece em cada mês depois do aviso. */
const SMALL_CRISIS = 0.55;
const SMALL_END = 0.35;
const SMALL_SAFE = 0.15;
/** O seu time comum: por mês, com resultado normal e com resultado ruim. */
const YOURS_CRISIS = 0.006;
const YOURS_CRISIS_BAD = 0.015;
/** O elenco sem organização é comprado na janela de julho; na virada do ano, se ninguém compra, cada um vai para o mercado. */
const BOUGHT_JULY = 0.5;
const BOUGHT_DECEMBER = 0.65;
/** De cada compra: uma organização desta carreira que volta, ou (raro) um time menor da região que fica com os cinco. */
const RETURNS = 0.25;
const TAKEOVER = 0.08;
const LAST_END_MONTH = 11;
const YOUR_LAST_END_MONTH = 9;

/** Base, time feminino e elenco que já está sem organização não têm história própria para acabar. */
const SUB_TEAM = /^ex-|academy|academia|junior|young|talent|nxt|female/i;
const canonical = (orgId: string) => sceneOrgById.get(orgId)?.id ?? orgId;
const FATES: ReadonlySet<DiaryKind> = new Set<DiaryKind>(['crise', 'firme', 'acaba', 'compra', 'desfaz']);
/** Em que pé está a organização de uma vaga: a última anotação sobre ela (null: nada aconteceu, ou já passou). */
export function orgStatusOf(log: readonly DiaryEntry[] | undefined, orgId: string): DiaryEntry | null {
  const last = log?.filter((entry) => entry.o === orgId && FATES.has(entry.k)).at(-1);
  return last && (last.k === 'crise' || last.k === 'acaba') ? last : null;
}

/** Gigante: começou a carreira no top 16 ou já fechou duas temporadas nele. */
export const isGiant = (log: readonly DiaryEntry[], orgId: string): boolean =>
  (sceneOrgById.get(orgId)?.level ?? 9) <= 1 || log.filter((entry) => entry.k === 'posto' && entry.o === orgId && entry.a! <= TOP).length >= 2;

/** Os times que ganharam algum campeonato nos últimos 12 meses. */
function recentChampions(state: PlayerCareerState, season: number, month: number): Set<string> {
  const won = new Set<string>();
  for (const result of worldResultsUntil(state, season, month)) if (result.champion) won.add(result.champion);
  if (season > 1) for (const result of worldResultsUntil(state, season - 1, 12)) if (result.champion && result.month > month) won.add(result.champion);
  // Os seus títulos fora do circuito do mundo também contam.
  const yours = [...(state.calendar ?? []).flatMap((entry) => (entry.result ? [entry.result] : [])), ...(state.history.at(-1)?.tournaments ?? []).filter((result) => (result.month ?? 0) > month)];
  for (const result of yours) if (result.placement === 'Campeão' && !result.skipped) won.add(canonical(result.orgId ?? state.orgId));
  return won;
}

/** Quem não pode acabar agora: campeão recente, elenco com contrato garantido e o time do seu projeto. */
function protectedOrgs(ctx: FateMonth): Set<string> {
  const safe = recentChampions(ctx.state, ctx.season, ctx.month);
  for (const org of sceneOrgs) if ((guaranteedUntil(org.id) ?? 0) >= yearOfSeason(ctx.season)) safe.add(org.id);
  if (projectOf(ctx.state)) safe.add(ctx.mine);
  return safe;
}

export function orgFates(ctx: FateMonth, pressed: (orgId: string) => boolean): void {
  const { state, season, month, at, log } = ctx;
  if (!orgLifeActive(state.seed, month === 12 ? season + 1 : season)) return;
  const safe = protectedOrgs(ctx);
  const age = (entry: DiaryEntry) => at - (entry.s * 12 + entry.m);
  const status = new Map(sceneOrgs.flatMap((org) => { const now = orgStatusOf(log, org.id); return now ? [[org.id, now] as const] : []; }));
  const yours = season === state.seasonNumber && state.status === 'ACTIVE' ? canonical(state.orgId) : null;
  /** O seu clube só acaba depois da reunião e com temporada pela frente: dá para escolher o que fazer. */
  const mayEnd = (orgId: string) => month <= (orgId === yours ? YOUR_LAST_END_MONTH : LAST_END_MONTH) && (orgId !== yours || (['reuniao', 'ficou'].includes(state.clubCrisis?.stage ?? '') && !state.pendingMove && Boolean(state.calendar?.some((entry) => entry.status === 'UPCOMING'))));
  if (orgLifeActive(state.seed, season)) {
    // 1) O elenco sem organização: comprado em julho ou no fim do ano, ou cada um para o seu lado.
    if (month === MID_YEAR_MONTH || month === 12) for (const [orgId, entry] of status) if (entry.k === 'acaba' && age(entry) >= 1) settleFive(ctx, orgId, orgId === yours, status);
    // 2) Quem está em risco: acaba, se acerta ou segue na dúvida.
    for (const [orgId, entry] of status) {
      if (entry.k !== 'crise' || age(entry) < 1) continue;
      const roll = ctx.rng(`crise:${orgId}`)();
      const giant = isGiant(log, orgId);
      if (safe.has(orgId)) ctx.add({ k: 'firme', o: orgId });
      else if (giant ? month > MID_YEAR_MONTH && mayEnd(orgId) && roll < GIANT_END : mayEnd(orgId) && roll < SMALL_END) endOrg(ctx, orgId);
      else if (!giant && roll >= 1 - SMALL_SAFE) ctx.add({ k: 'firme', o: orgId });
    }
    // 3) Um time comum entra em risco: resultado ruim pesa, mas pode ser puro azar.
    if (month <= 10) {
      const rng = ctx.rng('crise');
      if (rng() < SMALL_CRISIS) {
        const mineRegion = sceneOrgById.get(ctx.mine)?.region;
        const options = sceneFor(state.seed, season).orgs.filter((org) => org.id !== yours && !status.has(org.id) && !safe.has(org.id) && !isGiant(log, org.id) && ctx.rank(org.id) > TOP && !academyParentOf(org.id) && !SUB_TEAM.test(org.name)
          && !log.some((entry) => entry.o === org.id && FATES.has(entry.k) && age(entry) < 24));
        const weight = (org: SceneOrg) => ([3, 3, 3, 2, 1][org.level] ?? 1) * (pressed(org.id) ? 3 : 1) * (org.region === mineRegion ? 2 : 1);
        let roll = rng() * options.reduce((sum, org) => sum + weight(org), 0);
        const chosen = options.find((org) => (roll -= weight(org)) < 0);
        if (chosen) ctx.add({ k: 'crise', o: chosen.id });
      }
      if (yours && sceneOrgById.has(yours) && !status.has(yours) && !safe.has(yours) && !isGiant(log, yours) && month < YOUR_LAST_END_MONTH - 1 && ctx.rng('crise-voce')() < (pressed(yours) ? YOURS_CRISIS_BAD : YOURS_CRISIS)) ctx.add({ k: 'crise', o: yours });
    }
  }
  if (month === 12) closeRanks(ctx, safe);
}

/** Fim do ano: guarda a posição de quem importa para a regra dos gigantes e abre (ou fecha) o risco deles. */
function closeRanks(ctx: FateMonth, safe: ReadonlySet<string>): void {
  const { log, season } = ctx;
  for (const orgId of ctx.order) {
    const rank = ctx.rank(orgId);
    const giant = isGiant(log, orgId);
    const falling = giant && rank >= DANGER_FROM;
    const again = log.some((entry) => entry.k === 'posto' && entry.o === orgId && entry.s === season - 1 && entry.a! >= DANGER_FROM);
    if (falling || (!giant && rank <= TOP)) ctx.add({ k: 'posto', o: orgId, a: rank });
    if (!giant) continue;
    const now = orgStatusOf(log, orgId);
    if (now?.k === 'acaba') continue;
    const risky = !safe.has(orgId) && (rank > TIER_A_LAST || (falling && again));
    if (risky && !now && ctx.rng(`gigante:${orgId}`)() < GIANT_CRISIS) ctx.add({ k: 'crise', o: orgId });
    else if (now?.k === 'crise' && !risky) ctx.add({ k: 'firme', o: orgId });
  }
}

const nameNow = (ctx: FateMonth, orgId: string): string => ctx.log.filter((entry) => entry.o === orgId && entry.w && (entry.k === 'acaba' || entry.k === 'compra' || entry.k === 'desfaz')).at(-1)?.w ?? sceneOrgById.get(orgId)!.name;
/** O escudo que a vaga usa hoje: o de catálogo, o de uma organização que mudou de vaga, ou nenhum (gerado). */
function logoNow(ctx: FateMonth, orgId: string): string | undefined {
  const last = ctx.log.filter((entry) => entry.o === orgId && (entry.k === 'acaba' || entry.k === 'compra' || entry.k === 'desfaz')).at(-1);
  return last ? last.t : orgId;
}

/** A organização sai do jogo e os cinco seguem juntos com nome provisório. A base acaba junto com o time principal. */
function endOrg(ctx: FateMonth, orgId: string): void {
  ctx.add({ k: 'acaba', o: orgId, w: `ex-${nameNow(ctx, orgId)}` });
  for (const org of sceneOrgs) if (academyParentOf(org.id) === orgId && org.id !== ctx.mine && orgStatusOf(ctx.log, org.id)?.k !== 'acaba') ctx.add({ k: 'acaba', o: org.id, w: `ex-${nameNow(ctx, org.id)}`, f: 'base' });
}

/** Alguém fica com os cinco, ou cada um vai para o mercado e a vaga ganha uma organização nova com outro elenco. */
function settleFive(ctx: FateMonth, orgId: string, yours: boolean, status: ReadonlyMap<string, DiaryEntry>): void {
  const { log, month } = ctx;
  const rng = ctx.rng(`cinco:${orgId}`);
  const region = sceneOrgById.get(orgId)!.region ?? 'eu';
  const bought = yours || rng() < (month === 12 ? BOUGHT_DECEMBER : BOUGHT_JULY);
  if (!bought && month !== 12) return;
  const worn = new Set(sceneOrgs.map((org) => nameNow(ctx, org.id).toLowerCase()));
  if (bought && !yours && rng() < TAKEOVER) {
    const rank = ctx.rank(orgId);
    const buyers = ctx.order.filter((id) => ctx.rank(id) > rank + 8 && ctx.rank(id) <= rank + 80 && id !== ctx.mine && !status.has(id) && !academyParentOf(id) && !orgStatusOf(log, id) && (sceneOrgById.get(id)?.region ?? 'eu') === region
      && !sceneOrgs.some((org) => academyParentOf(org.id) === id));
    const buyer = buyers[Math.floor(rng() * buyers.length)];
    if (buyer) {
      const name = nameNow(ctx, buyer);
      const logo = logoNow(ctx, buyer);
      ctx.add({ k: 'compra', o: orgId, w: name, ...(logo ? { t: logo } : {}), f: 'elenco' });
      ctx.add({ k: 'acaba', o: buyer, w: `ex-${name}`, f: 'vendeu' });
      return;
    }
  }
  // Uma que acabou nesta carreira, há pelo menos um ano, na mesma região, e que ninguém usa hoje.
  const gone = log.filter((entry) => entry.k === 'acaba' && entry.f === undefined && ctx.at - (entry.s * 12 + entry.m) >= 12 && (sceneOrgById.get(entry.o!)?.region ?? 'eu') === region && !worn.has(entry.w!.slice(3).toLowerCase()));
  const back = gone.length && rng() < RETURNS ? gone[Math.floor(rng() * gone.length)] : null;
  const name = back ? back.w!.slice(3) : newOrgName(rng, region, new Set([...worn, ...log.flatMap((entry) => (entry.w && (entry.k === 'compra' || entry.k === 'desfaz') ? [entry.w.toLowerCase()] : []))]));
  // O escudo da que volta: o de catálogo, se o nome ainda era o dela.
  const logo = back && sceneOrgById.get(back.o!)?.name === name ? back.o : undefined;
  ctx.add({ k: bought ? 'compra' : 'desfaz', o: orgId, w: name, ...(logo ? { t: logo } : {}), ...(back ? { f: 'volta' } : {}) });
}
