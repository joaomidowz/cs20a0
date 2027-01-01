// src/lib/game/playerCareer/tideTurn.ts
// O fim do mês nos altos e baixos dos times (tides.ts). De três em três meses cada time do topo entra em alta, segue normal
// ou cai; quem ganhou demais no último ano desgasta: perde a alta mais fácil e cai mais. Todo mês os rivais leem mais um
// pouco quem domina, com a mesma conta que eles fazem com o seu time, e o time lido demais pode mudar o jogo. Time com IGL e
// coach bons (teamRead.ts) sai melhor da fase ruim, é menos lido e muda o jogo mais cedo.
import { worldResultsUntil } from './circuit';
import { diaryAt, seasonOfAt, type DiaryEntry } from './diary';
import type { PlayerCareerState } from './engine';
import { formTransition, LOST_FINAL_WEIGHT, type FormPhase } from './form';
import { readTides } from './tides';
import { READ_EDGE, teamReadOf } from './teamRead';
import { ARC_TUNING } from './tuning';
import { tidesActive } from './world';

/** `rank`: até que posição o time tem fase. `wear`: a partir de que domínio o desgaste começa e em quanto ele fica inteiro.
 *  `fresh`: lido a partir de `from`, a chance por mês de mudar o jogo, quantos meses dura e quanto do estudo sobra. */
export const TIDE = { rank: 48, wear: { from: 0.25, span: 0.35, normal: 0.6 }, least: 0.5, events: 3, fresh: { from: 2, chance: 0.25, months: 3, left: 0.4 } };
const PHASES: FormPhase[] = ['alta', 'normal', 'baixa'];

type Placed = { at: number; place: number };
const dominance = (list: Placed[]): number => (list.length ? list.reduce((sum, { place }) => sum + (place === 1 ? 1 : place === 2 ? LOST_FINAL_WEIGHT : 0), 0) / list.length : 0);

/** As colocações do time nos 12 meses que acabam antes do mês pedido, da mais antiga para a mais nova. */
function lastYear(state: PlayerCareerState, orgId: string, at: number): Placed[] {
  const season = seasonOfAt(at);
  return [season - 1, season].filter((year) => year > 0).flatMap((year) => worldResultsUntil(state, year, 12)).flatMap((result) => {
    const when = diaryAt(result.season, result.month);
    const line = when < at && when >= at - 12 ? result.placements.find((entry) => entry.orgId === orgId) : undefined;
    return line ? [{ at: when, place: line.place }] : [];
  }).sort((a, b) => a.at - b.at);
}
/** O quanto o time mandou no último ano, de 0 a 1 (título vale 1, final perdida 0,4), com pelo menos três campeonatos. */
export function ruleOf(state: PlayerCareerState, orgId: string, season: number, month: number): number {
  const list = lastYear(state, orgId, diaryAt(season, month));
  return list.length < TIDE.events ? 0 : dominance(list);
}

interface TideMonth { state: PlayerCareerState; season: number; month: number; at: number; log: DiaryEntry[]; order: string[]; mine: string; add(entry: Omit<DiaryEntry, 's' | 'm'>): void; rng(topic: string): () => number }

export function orgTides(ctx: TideMonth) {
  const next = ctx.at + 1;
  if (!tidesActive(ctx.state.seed, seasonOfAt(next))) return;
  const now = readTides(ctx.log, ctx.at);
  const chain = formTransition(ARC_TUNING.stay);
  for (const orgId of ctx.order.slice(0, TIDE.rank)) {
    if (orgId === ctx.mine) continue;
    const played = lastYear(ctx.state, orgId, next);
    const rule = played.length < TIDE.events ? 0 : dominance(played);
    const tide = now.get(orgId);
    const brain = ctx.month % 3 === 0 || rule ? teamReadOf(ctx.state.seed, ctx.season, orgId, ctx.month).edge : 0;
    if (ctx.month % 3 === 0) {
      const row = { ...chain[tide?.phase ?? 'normal'] };
      const wear = Math.min(1, Math.max(0, (rule - TIDE.wear.from) / TIDE.wear.span));
      const tired = { alta: row.alta * wear, normal: row.normal * wear * TIDE.wear.normal };
      row.alta -= tired.alta;
      row.normal -= tired.normal;
      row.baixa += tired.alta + tired.normal;
      const lift = brain > 0 ? Math.min(row.baixa, READ_EDGE.phase * brain) : -Math.min(row.alta, READ_EDGE.phase * -brain);
      row.alta += lift;
      row.baixa -= lift;
      let roll = ctx.rng(`fase:${orgId}`)();
      const phase = PHASES.find((name) => (roll -= row[name]) < 0) ?? 'normal';
      if (phase !== 'normal') ctx.add({ k: phase === 'alta' ? 'forte' : 'queda', o: orgId, u: ctx.at + 3, ...(phase === 'baixa' && wear > 0.3 ? { y: 1 as const } : {}) });
    }
    if (!rule) continue;
    const read = (1 - READ_EDGE.study * brain) * Math.min(ARC_TUNING.studyMax, ARC_TUNING.studyBlock * Math.max(0, dominance(played.slice(-3)) - ARC_TUNING.blockFloor) + ARC_TUNING.studySeason * Math.max(0, rule - ARC_TUNING.seasonFloor));
    let fresh = readTides(ctx.log, next).get(orgId)?.fresh ?? false;
    if (!fresh && read >= TIDE.fresh.from && ctx.rng(`jogo-novo:${orgId}`)() < TIDE.fresh.chance * (1 + READ_EDGE.fresh * brain)) {
      fresh = true;
      ctx.add({ k: 'reinventa', o: orgId, u: ctx.at + TIDE.fresh.months });
    }
    const study = Math.round(read * (fresh ? TIDE.fresh.left : 1) * 10) / 10;
    if (study >= TIDE.least) ctx.add({ k: 'lido', o: orgId, p: -study, u: next });
  }
}
