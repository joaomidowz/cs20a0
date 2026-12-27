// src/lib/game/playerCareer/crowd.ts
// A arena: jogar no seu país ou no país do time empurra um pouco; com a reputação no chão, a arena de um campeonato
// grande vaia. O efeito é pequeno, vale para o time inteiro e fica congelado no arco do campeonato (form.ts).
import { sceneOrgById } from './data';
import type { PlayerCareerState } from './engine';

export type Crowd = 'casa' | 'vaia';
/** Força a mais ou a menos do time no campeonato. A fase boa do time vale bem mais que isto (ARC_TUNING.phasePower). */
export const CROWD_POWER: Record<Crowd, number> = { casa: 0.5, vaia: -0.4 };
/** Reputação de 0 a 100 (começa em 50): daqui para baixo a arena vaia. */
export const BOO_AT = 25;
export const CROWD_LABEL: Record<Crowd, string> = { casa: 'Torcida a favor', vaia: 'Reputação baixa, arena contra' };

/** O país da sede, como o jogo escreve no local, e como ele aparece no cadastro de jogadores e times. */
const HOST: Record<string, string> = {
  Alemanha: 'Germany', Argentina: 'Argentina', Austrália: 'Australia', Bélgica: 'Belgium', Brasil: 'Brazil', China: 'China', Dinamarca: 'Denmark', Espanha: 'Spain', 'Estados Unidos': 'United States',
  Áustria: 'Austria', Canadá: 'Canada', Chile: 'Chile', 'Coreia do Sul': 'South Korea', Itália: 'Italy', Japão: 'Japan', Portugal: 'Portugal', Tailândia: 'Thailand',
  França: 'France', Hungria: 'Hungary', Polônia: 'Poland', 'Reino Unido': 'United Kingdom', Romênia: 'Romania', Singapura: 'Singapore', Ucrânia: 'Ukraine'
};
/** O país onde o campeonato é jogado; null em campeonato online, híbrido ou regional (sem cidade no local). */
export const hostCountry = (location: string | undefined): string | null =>
  !location || /online|híbrido/i.test(location) ? null : HOST[location.split(',').at(-1)!.trim()] ?? null;

/** Quantos fãs em cada país. A soma acompanha o número de fãs da carreira. */
export function fansByCountry(state: PlayerCareerState): Record<string, number> {
  const total = state.fame ?? 0;
  const by = state.fans?.by ?? {};
  const sum = Object.values(by).reduce((all, value) => all + value, 0);
  if (sum > 0) return Object.fromEntries(Object.entries(by).map(([country, value]) => [country, (value / sum) * total]));
  const team = sceneOrgById.get(state.orgId)?.country;
  return team && team !== state.country ? { [state.country]: total * 0.7, [team]: total * 0.3 } : { [state.country]: total };
}
/** País em que você já é querido: a arena fica a favor mesmo longe de casa. */
export const LOVED = { fans: 5000, share: 0.15 };
export function lovedIn(state: PlayerCareerState, country: string): boolean {
  const fans = fansByCountry(state)[country] ?? 0;
  return fans >= LOVED.fans && fans >= (state.fame ?? 0) * LOVED.share;
}

export function crowdOf(state: PlayerCareerState, eventIndex: number): Crowd | null {
  const entry = state.calendar?.[eventIndex];
  if (!entry || entry.kind === 'qualifier' || (entry.tier !== 'Major' && entry.tier !== 'S' && entry.tier !== 'A')) return null;
  const host = hostCountry(entry.location);
  if (!host) return null;
  if ((state.reputation ?? 50) <= BOO_AT) return 'vaia';
  return host === state.country || host === sceneOrgById.get(state.orgId)?.country || lovedIn(state, host) ? 'casa' : null;
}
