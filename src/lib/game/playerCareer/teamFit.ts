// src/lib/game/playerCareer/teamFit.ts
// O encaixe quando você chega num time: gente do seu país, a língua da call, amigo no elenco e um pouco de sorte (às vezes o
// santo não bate). Mexe na relação com que você começa com cada parceiro, e é ela que dá entrosamento (live.ts chemistryEdge,
// squad.ts synergyBump). Ir para o melhor time do mundo só ajuda se vocês se entenderem; elenco bom e unido rende mais que os dois.
import { createSeededRng } from '../simulation';
import { orgLanguage } from './data';
import type { PlayerCareerState } from './engine';
import { friendsAt } from './friends';
import { LANGUAGE_LABEL, myFluency } from './language';
import { orgIn, tidesActive } from './world';

/** Pontos de relação na chegada. `country`: com o elenco todo do seu país (sem ninguém, `alone`); `friend`: por amigo, até dois;
 *  `tongue`: call numa língua que você fala mal; `luck`: o quanto a sorte mexe para cada lado. */
export const FIT = { country: 11, alone: -3, friend: 5, friends: 2, tongue: -7, fluent: 70, luck: 10, good: 1.5, hard: -3.5 };
export type FitLevel = 'bom' | 'normal' | 'dificil';
export interface TeamFit { /** O que dá para saber antes de assinar. */ known: number; /** Com a sorte junto: o que entra na relação. */ value: number; level: FitLevel; why: string }
/** A chegada no time em que você está (vai no save). */
export interface Arrival { orgId: string; value: number }
export const FIT_LABEL: Record<FitLevel, string> = { bom: 'Bom', normal: 'Normal', dificil: 'Difícil' };

/** O encaixe num time. Sem os altos e baixos ligados, ou sem time de verdade: null. */
export function teamFitOf(state: PlayerCareerState, orgId: string): TeamFit | null {
  if (!tidesActive(state.seed, state.seasonNumber + 1)) return null;
  const org = orgIn(state.seed, state.seasonNumber, orgId, 12);
  if (!org?.roster.length) return null;
  const five = org.roster.slice(0, 5);
  const mine = five.filter((member) => member.country === state.country).length;
  const friends = friendsAt(state, orgId).length;
  const language = orgLanguage(org);
  const lost = myFluency(state, language) < FIT.fluent;
  const known = FIT.alone + FIT.country * mine / five.length + FIT.friend * Math.min(FIT.friends, friends) + (lost ? FIT.tongue : 0);
  const luck = (createSeededRng(`${state.seed}:encaixe:${orgId}:${state.seasonNumber}`)() * 2 - 1) * FIT.luck;
  const why = [
    mine ? `${mine} do seu país` : 'ninguém do seu país',
    friends ? `${friends} ${friends > 1 ? 'amigos' : 'amigo'} lá` : '',
    lost ? `call em ${(LANGUAGE_LABEL[language] ?? 'outra língua').toLowerCase()}` : ''
  ].filter(Boolean).join(', ');
  return { known, value: Math.round(known + luck), level: known >= FIT.good ? 'bom' : known <= FIT.hard ? 'dificil' : 'normal', why };
}
export const arrivalAt = (state: PlayerCareerState, orgId: string): { arrival?: Arrival } => { const fit = teamFitOf(state, orgId); return fit ? { arrival: { orgId, value: fit.value } } : {}; };
