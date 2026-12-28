// src/lib/game/playerCareer/riseRules.ts
// Os números do Tier A que sobe com você (rise.ts). Não importa nada: o mundo (world.ts) também usa.

/** Pontos por ano (`star` e `good` são o seu rating na temporada), o máximo de cada um, o overall em que para e a parte da média
 *  do núcleo com que o reforço já chega: time em alta atrai gente melhor. */
export const RISE = { star: 1.25, good: 1.1, fast: 4, slow: 2, max: 12, cap: 90, join: 0.5 };
/** Um overall com os pontos do núcleo: tem teto e nunca piora ninguém. */
export const risenTo = (overall: number, points: number): number => Math.max(overall, Math.min(RISE.cap, overall + points));
