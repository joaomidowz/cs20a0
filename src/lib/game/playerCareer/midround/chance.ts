// src/lib/game/playerCareer/midround/chance.ts
// Quanto o que está na tela muda a chance do round: vivos de cada lado, C4 no chão e relógio. Medido no próprio motor da
// carreira, em 5.000 mapas de times iguais (o teste playerCareerMidround confere que continua batendo).

/** % de rounds que o CT ganha entre times iguais: linha = CTs vivos (1 a 5), coluna = TRs vivos (1 a 5). */
const CT_WINS: Record<'open' | 'late' | 'planted', number[][]> = {
  open: [
    [63, 26, 10, 7, 5],
    [90, 61, 42, 30, 20],
    [96, 74, 55, 42, 32],
    [97, 79, 62, 50, 41],
    [97, 82, 67, 58, 49]
  ],
  late: [
    [65, 20, 12, 10, 8],
    [95, 67, 49, 40, 31],
    [98, 77, 57, 45, 40],
    [98, 79, 60, 50, 45],
    [98, 82, 65, 57, 52]
  ],
  planted: [
    [28, 12, 9, 7, 5],
    [61, 33, 27, 22, 16],
    [66, 37, 32, 27, 23],
    [68, 40, 34, 30, 27],
    [71, 44, 37, 33, 30]
  ]
};

const logit = (chance: number) => Math.log(chance / (1 - chance));

/** Chance do round agora: a de antes do round corrigida pelo que está na tela. */
export function chanceNow(before: number, side: 'ct' | 't', planted: boolean, left: number, us: number, them: number): number {
  if (us <= 0) return planted && side === 't' ? 0.3 : 0.02;
  if (them <= 0) return 0.98;
  const table = CT_WINS[planted ? 'planted' : left <= 35 ? 'late' : 'open'];
  const state = side === 'ct' ? table[us - 1][them - 1] / 100 : 1 - table[them - 1][us - 1] / 100;
  return Math.max(0.02, Math.min(0.98, 1 / (1 + Math.exp(-(logit(before) + logit(state))))));
}
