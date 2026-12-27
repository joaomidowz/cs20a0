// src/lib/game/playerCareer/bodyState.ts
// O que o save guarda do corpo (health.ts tem as regras). Fica à parte para o motor da carreira ler sem importar a semana.
export type PlanKind = 'psicologo' | 'fisio' | 'sono';
export interface BodyState {
  /** 0 bem, 1 incômodo, 2 dor. */
  pain?: 0 | 1 | 2;
  /** Campeonatos seguidos que você começou cansado. */
  strain?: number;
  /** Semana em que o incômodo pede resposta; some quando você escolhe. */
  ask?: string;
  /** Semana em que você diminuiu o treino: o incômodo não vira dor. */
  light?: string;
  plan?: { kind: PlanKind; done: number; window?: string };
  /** O bônus de fechar as quatro semanas, até o fim da temporada. */
  plus?: { kind: PlanKind; season: number };
  /** O staff avisou: se o próximo campeonato fechar igual, você descansa um. */
  warned?: { season: number; index: number };
  /** O campeonato que o staff tirou de você. `ask`: você ainda pode pedir para jogar. */
  rest?: { season: number; index: number; ask?: boolean; plead?: 'sim' | 'nao' };
  /** Um parceiro cansado nesta semana, e o que você fez. */
  mate?: { id: string; nick: string; window: string; did?: 'jantar' | 'folga' | 'espaco'; ok?: boolean };
}

/** Cada degrau de dor soma isto na chance de lesão do fim do ano; tratamento fechado na temporada tira o mesmo. */
export const INJURY_STEP = 0.05;
export const injuryShift = (body: BodyState | undefined, season: number): number => ((body?.pain ?? 0) - (body?.plus?.season === season ? 1 : 0)) * INJURY_STEP;
/** Nas férias o corpo descansa: fica só o tratamento começado. */
export const bodyNextYear = (body: BodyState | undefined): BodyState | undefined => (body?.plan ? { plan: { kind: body.plan.kind, done: body.plan.done } } : undefined);
/** O parceiro cansado de `window` que ninguém ajudou. */
export const mateStillTired = (body: BodyState | undefined, window: string | null): boolean => Boolean(body?.mate && window && body.mate.window === window && !body.mate.ok);
