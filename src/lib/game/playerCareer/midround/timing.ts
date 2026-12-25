// src/lib/game/playerCareer/midround/timing.ts
// O timing da jogada: escolher certo não basta, ela precisa sair na hora. Em time, depende do entrosamento, da fase e de
// quem comanda; no solo, só de você (Mira, Mental, Clutch, forma e cansaço). Time que não se entende erra mais o tempo, e aí
// a jogada solo de quem tem mão vale mais.
import { TIMING } from '../tuning';
import type { MomentFacts } from './facts';
import type { CallProfile, PlayType } from './odds';

export type Timing = 'on' | 'off';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const skill = (value: number, middle = 78, span = 14) => clamp((value - middle) / span, -1, 1);

/** Chance de a jogada sair na hora certa. Guardar não depende de tempo. */
export function timingChance(type: PlayType, me: CallProfile, facts: Pick<MomentFacts, 'awp' | 'us' | 'kind'>): number {
  if (type === 'save') return 1;
  const tired = clamp((me.fatigue - 45) / 40, 0, 1);
  const alone = facts.kind !== 'buy' && facts.us <= 1;
  const value = type === 'team'
    ? TIMING.team + 0.2 * clamp((me.bond - 55) / 30, -1, 1) + 0.07 * me.phase + 0.05 * skill(me.captain ? me.igl : me.leader, 80, 12) - (me.speaks ? 0 : 0.14) - (alone ? 0.25 : 0)
    : type === 'read' ? TIMING.solo + 0.09 * skill(me.mental) + 0.05 * skill(me.clutch) + 0.01 * me.form - 0.06 * tired
      : type === 'duel' ? TIMING.solo + 0.1 * skill(facts.awp ? me.awp : me.aim) + 0.04 * skill(me.mental) + 0.013 * me.form - 0.06 * tired
        : TIMING.safe + 0.05 * skill(me.consistency);
  return clamp(value, TIMING.min, TIMING.max);
}

/** O que saiu fora da hora, por tipo de jogada. */
export const LATE_LINE: Record<Exclude<PlayType, 'save'>, string> = {
  team: 'o time não entrou junto',
  read: 'você se mexeu tarde',
  duel: 'você abriu tarde',
  safe: 'a posição demorou a fechar'
};
