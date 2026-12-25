// src/lib/game/playerCareer/midround/coachTalk.ts
// O coach só fala na pausa. No timeout, de qualquer um dos lados, ele indica uma das opções da sua próxima escolha. Todo
// coach fala; o que tem mais tática acerta mais, e nenhum acerta sempre.
import { COACH_TIP } from '../tuning';
import { TIE, type OptionView } from './odds';

export interface CoachTip {
  choice: 0 | 1 | 2;
  /** A indicação era a melhor opção. A tela só conta depois da escolha. */
  right: boolean;
}

/** De quantas em quantas ele acerta, pela tática (0 a 1). */
export const coachReads = (tactics: number): number =>
  Math.max(COACH_TIP.min, Math.min(COACH_TIP.max, COACH_TIP.base + (tactics - COACH_TIP.from) * COACH_TIP.perPoint));

/** Como a ficha do coach descreve isso, sem número. */
export const coachReadsLabel = (tactics: number): string => {
  const reads = coachReads(tactics);
  return reads >= 0.78 ? 'acerta quase sempre' : reads >= 0.6 ? 'acerta mais do que erra' : reads >= 0.5 ? 'acerta metade das vezes' : 'erra mais do que acerta';
};

export function coachTipFor(options: readonly OptionView[], tactics: number, rng: () => number): CoachTip {
  const order = ([0, 1, 2] as Array<0 | 1 | 2>).sort((left, right) => options[right].fit - options[left].fit);
  // Quase empate com a melhor também é indicação certa: a escolha valeria como boa.
  const wrong = order.filter((choice) => options[order[0]].fit - options[choice].fit >= TIE);
  const right = rng() < coachReads(tactics) || !wrong.length;
  return { choice: right ? order[0] : wrong[Math.floor(rng() * wrong.length)], right };
}

/** Depois da escolha: a indicação dele era boa? */
export const coachOutcome = (name: string, tip: CoachTip, choice: 0 | 1 | 2): string =>
  tip.choice === choice ? `Você seguiu ${name}, que ${tip.right ? 'acertou' : 'errou'} a leitura.` : tip.right ? `${name} tinha indicado a melhor.` : `A que ${name} indicou também não era a melhor.`;
