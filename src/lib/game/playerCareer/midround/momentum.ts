// src/lib/game/playerCareer/midround/momentum.ts
// O embalo do round decisivo, dos dois lados. Quem ganha um round que podia acabar com ele, quebra uma sequência ou ganha
// estando muito atrás empurra os próximos três rounds, cada vez menos. Acaba se perder ou se o outro lado pedir timeout, e
// não renova quando ele acerta a resposta. É daqui que saem as viradas de 5-12 e 1-12, sem nenhum round garantido.
import type { RoundScore, TeamSide } from '../../types';
import { RUN_EDGE, RUN_FADE, RUN_REPLY } from '../tuning';

export interface MomentumRun { side: TeamSide; /** Quantos rounds ele ainda empurra. */ left: number }

const other = (side: TeamSide): TeamSide => (side === 'a' ? 'b' : 'a');
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Rounds para fechar: 13 no tempo normal; na prorrogação, 4 do bloco. */
export function pointsToWin(rounds: RoundScore[]): Record<TeamSide, number> {
  const now = rounds.at(-1) ?? { a: 0, b: 0 };
  if (rounds.length < 24) return { a: 13 - now.a, b: 13 - now.b };
  const start = 24 + Math.floor((rounds.length - 24) / 6) * 6;
  const before = rounds[start - 1];
  return { a: 4 - (now.a - before.a), b: 4 - (now.b - before.b) };
}

const lossesInRow = (rounds: RoundScore[], side: TeamSide): number => {
  let count = 0;
  for (let index = rounds.length - 1; index >= 0; index -= 1) {
    if (rounds[index][side] > (rounds[index - 1]?.[side] ?? 0)) break;
    count += 1;
  }
  return count;
};

/** O que faz do próximo round um round decisivo para este lado (null quando é um round comum). */
export function decisiveFor(rounds: RoundScore[], side: TeamSide): 'match-point' | 'streak' | 'behind' | null {
  const left = pointsToWin(rounds);
  if (left[other(side)] === 1 || left[side] === 1) return 'match-point';
  const now = rounds.at(-1) ?? { a: 0, b: 0 };
  if (lossesInRow(rounds, side) >= 3) return 'streak';
  if (now[other(side)] - now[side] >= 5) return 'behind';
  return null;
}

/** Chance de o outro lado acertar a resposta (time mais forte acerta mais). `gap` é a força dele menos a sua. */
export const replyChance = (gap: number): number => clamp(RUN_REPLY.base + gap * RUN_REPLY.perPoint, RUN_REPLY.min, RUN_REPLY.max);

/** O embalo depois de um round: nasce, encolhe ou acaba. `before` são os rounds antes dele. */
export function runAfter(run: MomentumRun | null, before: RoundScore[], winner: TeamSide, gap: number, luck: number): MomentumRun | null {
  const alive = run && run.side === winner && run.left > 1 ? { side: run.side, left: run.left - 1 } : null;
  if (!decisiveFor(before, winner)) return alive;
  // O rival acertou a resposta: o embalo não renova, e o que já vinha segue acabando.
  if (luck < replyChance(gap)) return alive;
  return { side: winner, left: RUN_FADE.length };
}

/** Quanto o embalo empurra o próximo round deste lado. */
export const runEdge = (run: MomentumRun | null, side: TeamSide): number =>
  !run ? 0 : (run.side === side ? 1 : -1) * RUN_EDGE * RUN_FADE[RUN_FADE.length - run.left];
