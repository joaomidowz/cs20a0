// src/lib/game/playerCareer/vrs.ts
// A pontuação do ranking de times, um pouco da HLTV e um pouco da Valve (VRS). Da HLTV: as conquistas dos últimos 12 meses
// perdendo peso depressa (metade a cada 4 meses) e a forma dos últimos 2 meses. Da Valve: a escala (400 a 2000), e cada
// série dos últimos 6 meses mexe nos pontos conforme a força do adversário: perder para quem está lá em cima custa quase
// nada, perder para quem está lá embaixo custa caro. Aqui é só conta; quem junta os resultados é o ranking.ts.

/** Um campeonato já fechado. `age`: há quantos meses. `duels`: as séries em ordem, [quem ganhou, quem perdeu]. */
export interface VrsEvent { age: number; points: number; places: Array<{ orgId: string; share: number }>; duels: ReadonlyArray<readonly [string, string]>; /** Qual das séries foi a final: quem perde a final não perde pontos. */ final?: number }

export const VRS = {
  low: 400, high: 2000,
  /** A conquista cai pela metade a cada `half` meses; nos últimos `form.months` ela vale mais. */
  half: 4, form: { months: 2, extra: 0.5 },
  /** O 3º maior é a régua (a Valve usa o 5º): quem passa dela ganha pouco, então o líder não dispara. */
  ruler: 3, over: 0.06, bend: 0.6,
  /** Um título de Tier S: em janeiro de 2026, com quase nada jogado, a régua não fica menor que isto. */
  least: 600,
  /** Cada série: quantos pontos ela pode mexer, e a diferença de pontos que vira 10 para 1 de favoritismo. */
  k: 40, scale: 400,
  /** Com quantas séries o que o time fez pesa tanto quanto o elenco no papel. */
  trust: 5
};
/** O peso da série pela idade em meses (Valve): cheio no mês, some em seis. */
export const DUEL_WEIGHT = [1, 0.9, 0.7, 0.5, 0.3, 0.1];
export const deedWeight = (age: number): number => (age < 0 || age >= 12 ? 0 : 0.5 ** (age / VRS.half) * (1 + (age < VRS.form.months ? VRS.form.extra : 0)));

/** A curva da Valve (1/(1+|log10|)) aberta na escala: 1 é a régua, um décimo dela fica uns 540 pontos abaixo. */
export function vrsPoints(ratio: number): number {
  if (ratio <= 0) return VRS.low;
  const curve = ratio > 1 ? 1 + VRS.over * Math.log2(ratio) : (1 / (1 - Math.log10(ratio))) ** VRS.bend;
  return VRS.low + (VRS.high - VRS.low) * curve;
}
/** Os pontos que a força do elenco pede, pela posição dela entre todos (os valores da Valve em 7/12/2026). */
const PAPER: ReadonlyArray<readonly [number, number]> = [[1, 1900], [5, 1800], [10, 1680], [20, 1500], [30, 1400], [50, 1240], [75, 1080], [100, 1000], [200, 750], [400, 500]];
export function paperPoints(rank: number): number {
  const next = PAPER.findIndex(([at]) => at >= rank);
  if (next === 0) return PAPER[0][1];
  if (next < 0) return PAPER.at(-1)![1];
  const [[a, high], [b, low]] = [PAPER[next - 1], PAPER[next]];
  return high + ((low - high) * (rank - a)) / (b - a);
}

export interface VrsTable { points: Map<string, number>; ruler: number }
/** Os pontos de cada time. `paper`: de onde ele parte (o elenco no papel, e no começo da carreira o ranking real). `fixed`: a
 *  régua de outra tabela, para comparar as duas sem que o campeonato dos outros mude a conta. */
export function vrsTable(events: VrsEvent[], paper: Map<string, number>, fixed?: number): VrsTable {
  const deeds = new Map<string, number>();
  const games = new Map<string, number>();
  for (const event of events) {
    const weight = event.points * deedWeight(event.age);
    for (const { orgId, share } of event.places) deeds.set(orgId, (deeds.get(orgId) ?? 0) + weight * share);
    const seen = Math.max(0, 12 - event.age) / 12;
    const count = new Map(event.places.map(({ orgId }) => [orgId, 0]));
    for (const duel of event.duels) for (const orgId of duel) count.set(orgId, (count.get(orgId) ?? 0) + 1);
    // Resultado antigo só guarda as eliminações: quem jogou o campeonato fez pelo menos duas séries.
    for (const [orgId, played] of count) games.set(orgId, (games.get(orgId) ?? 0) + Math.max(2, played) * seen);
  }
  const ruler = fixed ?? Math.max(VRS.least, [...deeds.values()].sort((a, b) => b - a)[VRS.ruler - 1] ?? 0);
  const table = new Map([...paper].map(([orgId, start]) => {
    const known = games.get(orgId) ?? 0;
    return [orgId, start + (vrsPoints((deeds.get(orgId) ?? 0) / ruler) - start) * (known / (known + VRS.trust))] as const;
  }));
  for (const event of [...events].sort((a, b) => b.age - a.age)) {
    const weight = DUEL_WEIGHT[event.age] ?? 0;
    if (weight) for (const [index, [winner, loser]] of event.duels.entries()) {
      const [up, down] = [table.get(winner), table.get(loser)];
      if (up === undefined || down === undefined) continue;
      const moved = (VRS.k * weight) / (1 + 10 ** ((up - down) / VRS.scale));
      table.set(winner, up + moved);
      if (index !== event.final) table.set(loser, Math.max(0, down - moved));
    }
  }
  return { points: table, ruler };
}
