// src/lib/game/playerCareer/phenom.ts
// O Fenômeno: a origem que ninguém escolhe. Quem começa aos 16 ou 17 tem 1 chance em 20 de nascer assim, pronto para um
// time grande (Tier S, A ou B) e com teto de lenda. O preço são dois anos de cobrança: temporada abaixo do esperado custa o dobro
// e baixa o teto, os rivais já conhecem as suas demos, cabe menos mídia no ano e cada campeonato cansa mais.
import { createSeededRng } from '../simulation';
import { ROLE_META, type PlayerCareerState, type PlayerRole } from './engine';

export const PHENOM = {
  /** 1 em 20. */
  chance: 0.05,
  maxAge: 17,
  /** Temporadas de cobrança. */
  seasons: 2,
  /** Rating da temporada abaixo disto (mais o viés da função, ver hypeBar) já é decepção na cobrança. */
  expected: 1.2,
  /** Quanto o teto baixa numa temporada de decepção. */
  ceilingLoss: 4,
  /** Força a mais dos rivais contra o seu time (o estudo do arco). */
  study: 1,
  /** Blocos de mídia que cabem no ano sem atrasar o treino. */
  media: 2,
  /** Cansaço a mais por campeonato: imprensa, foto, autógrafo. */
  fatigue: 4,
  /** Fãs no primeiro dia. */
  fame: 20000
} as const;

/** Sai da seed da criação: voltar uma página ou trocar a origem não sorteia de novo. */
export const bornPhenom = (seed: string, age: number): boolean =>
  age <= PHENOM.maxAge && createSeededRng(`${seed}:fenomeno`)() < PHENOM.chance;

export const isPhenom = (state: Pick<PlayerCareerState, 'archetype'>): boolean => state.archetype === 'fenomeno';
/** Ainda nos anos de cobrança. */
export const underHype = (state: Pick<PlayerCareerState, 'archetype' | 'seasonNumber'>): boolean => isPhenom(state) && state.seasonNumber <= PHENOM.seasons;
/** O rating que cobram do Fenômeno na sua função: do AWPer mais, do IGL menos. */
export const hypeBar = (role: PlayerRole): number => Number((PHENOM.expected + ROLE_META[role].ratingBias).toFixed(2));
