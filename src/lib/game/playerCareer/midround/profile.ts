// src/lib/game/playerCareer/midround/profile.ts
// Você no dia do jogo, do jeito que as escolhas enxergam: a carta que entra em quadra, a sua forma e o cansaço, o
// entrosamento, a fase do time, o idioma e quem comanda.
import { playedCount, type PlayerCareerState } from '../engine';
import type { EventArc } from '../form';
import { careerCoachOf, matesOf, myLanguageFit, myPlayerOf, trainingWindowOf } from '../squad';
import type { CallProfile } from './odds';

/** As cartas da semana em que você estuda o jogo deles: valem para o campeonato seguinte. */
export const STUDY_CARDS = ['coach-anti', 'demos-rivais'];

export function callProfileOf(state: PlayerCareerState, arc: Pick<EventArc, 'phase'> | null): CallProfile {
  const me = myPlayerOf(state);
  const mates = matesOf(state);
  const overall = me.overall ?? state.overall;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  const leader = mates.find((mate) => mate.player.role === 'igl');
  return {
    overall,
    aim: me.firepower ?? overall, awp: me.awp ?? overall, clutch: me.clutch ?? overall, mental: me.mental ?? overall,
    consistency: me.consistency ?? overall, igl: me.igl ?? overall, entry: me.entry ?? overall, support: me.support ?? overall,
    form: Math.max(-3, Math.min(3, state.form ?? 0)), fatigue: state.fatigue ?? 0,
    bond: mean(mates.map((mate) => mate.relationship)),
    phase: arc?.phase === 'alta' ? 1 : arc?.phase === 'baixa' ? -1 : 0,
    speaks: myLanguageFit(state).penalty === 0,
    mates: mean(mates.map((mate) => mate.player.overall ?? 70)),
    leader: leader?.player.igl ?? 78,
    captain: state.role === 'igl',
    role: state.role,
    coach: careerCoachOf(state)?.tactics ?? null,
    studied: STUDY_CARDS.some((id) => state.agendaUsed?.[id] === playedCount(state)),
    // O ensaio é desta semana, e a função ainda é a mesma.
    drilled: Boolean(state.playbook?.drill) && state.playbook!.drill === `${state.role}:${trainingWindowOf(state)}`
  };
}
