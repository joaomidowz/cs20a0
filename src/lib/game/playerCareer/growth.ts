// src/lib/game/playerCareer/growth.ts
// Progressão do SEU jogador na Carreira (decisão D2 de docs/superpowers/specs/2026-11-09-carreira-mundo-vivo-design.md,
// com a regra nova do dono): a temporada só sobe pelo que você fez. O treino soma durante ela (+1 a cada N semanas pela
// idade) e o fechamento soma o desempenho pelo rating da temporada (faixas de −2 a +3, mais +1 de jovem); não existe
// crescimento automático rumo ao teto. O desempenho bom para no teto; antes dos 35 só o rating ruim derruba; depois dos
// 34, temporada boa segura e o resto perde pela idade. O teto do arquétipo (truePotential) continua sorteado na criação;
// o treino sem lesão fura esse teto em até +4 (ceilingBonus), um ponto por temporada (dois em boa sequência), e nada do
// que o treino conquistou é apagado no fim da temporada. Boa sequência (onStreak): semifinal ou melhor nos dois últimos
// campeonatos jogados; nela cada +1 pede metade das semanas. Só vale para você: o mundo (world.ts) e os parceiros
// (advanceRosterLight em engine.ts) seguem no applyAging de career/aging.ts, sem mudança.
// As suas escolhas também pesam: cada nível de time leva até um ponto (TEAM_CEILING), e mídia demais no ano atrasa o treino
// e fecha o teto até a virada (MEDIA_FREE_BLOCKS). Nenhuma das duas tira overall.
import { PHENOM, underHype } from './phenom';
import { createSeededRng } from '../simulation';
import { retirementHazard } from '../career/aging';
import { projectOf } from './contracts';
import { calibration } from './data';
import type { PlayerCareerState, SeasonLog, TournamentResult } from './engine';
import { entryKind } from './qualifiers';
import { crewTrained } from './crew';
import { homeLevelOf } from './tiers';

/** Última idade em que o overall ainda sobe no fechamento e em que o treino ainda fura o teto. */
export const GROWTH_LAST_AGE = 34;
/** Quanto o treino pode furar o teto do arquétipo na carreira inteira. */
export const CEILING_BONUS_CAP = 4;
/** Ano de elite: este rating na temporada E esta posição (ou melhor) na HLTV, até os 34 (a idade nova). Eles sobem o teto mesmo
 *  com o do treino no máximo, mas só até `top` (já com todo o treino): 98 e 99 são de quem nasce com teto quase máximo. `years`: em quantos anos de elite na carreira cai cada +1. Quem é top 5
 *  costuma ficar lá: com +1 todo ano, toda estrela chegava a 99 antes dos 27. */
export const PROVEN = { rating: 1.3, rank: 5, years: [1, 3, 6, 10], top: 97 };
/** Quanto o ano de elite ainda pode somar ao teto do arquétipo, contando que o treino vai dar tudo o que pode. */
const provenRoom = (truePotential: number): number => Math.max(0, PROVEN.top - CEILING_BONUS_CAP - truePotential);
/** Quantos pontos de teto este tanto de anos de elite (sem ser top 1) já deu. */
export const provenPoints = (years: number): number => PROVEN.years.filter((at) => years >= at).length;
/** Os pontos de teto da carreira: cada ano como top 1 do mundo dá 1, sempre; os outros anos de elite sobem a escada. */
export const eliteTotal = (years: number, crowns: number): number => crowns + provenPoints(Math.max(0, years - crowns));
/** O treino rende no máximo isto de overall por temporada (o resto vem do rating no fechamento). */
export const TRAINING_SEASON_CAP = 5;
/** Quanto o treino rende a mais no ano para quem aprende com um veterano (contracts.ts, projectOf). */
export const PROJECT_TRAINING = 2;
/** O máximo que o treino soma nesta temporada. */
export const trainingCapOf = (state: Pick<PlayerCareerState, 'contract' | 'orgId' | 'seasonNumber'>): number => TRAINING_SEASON_CAP + (projectOf(state) ? PROJECT_TRAINING : 0);
/** Quanto o treino passa do teto numa temporada (vira teto novo no fim dela, se não houve lesão). */
export const CEILING_SEASON_ROOM = 1;
/** Em boa sequência cabe o segundo ponto acima do teto na mesma temporada. O total da carreira não muda (CEILING_BONUS_CAP). */
export const CEILING_STREAK_ROOM = 2;
/** Boa sequência: semifinal ou melhor em cada um dos últimos campeonatos jogados, este tanto deles. */
export const STREAK_EVENTS = 2;
/** Até onde cada nível de time leva o seu overall: abaixo do Tier S, uma hora falta adversário. Não derruba quem já passou. */
export const TEAM_CEILING: Record<number, number> = { 5: 78, 4: 82, 3: 88, 2: 94 };
/** Blocos de mídia (live, vídeo, react, publi) que cabem numa temporada sem pesar no treino. */
export const MEDIA_FREE_BLOCKS = 4;
/** Passou disso: cada +1 pede esta semana a mais, e o treino não fura o teto até o ano virar. */
export const MEDIA_EXTRA_WEEKS = 1;
const STREAK_PLACES = ['Semis', 'Vice', 'Campeão'];

// ── Desempenho do fechamento (rating da temporada, 2 casas) ───────────────────────────────────────────────────────
/** Rating abaixo disto: −2 no fechamento. */
export const RATING_MINUS_2_BELOW = 0.75;
/** Rating de 0,75 até abaixo disto: −1. De 0,90 a 1,00 o fechamento não mexe. */
export const RATING_MINUS_1_BELOW = 0.9;
/** Rating acima disto (até 1,10): +1. */
export const RATING_PLUS_1_ABOVE = 1.0;
/** Rating acima disto (até 1,20): +2. */
export const RATING_PLUS_2_ABOVE = 1.1;
/** Rating acima disto: +3. */
export const RATING_PLUS_3_ABOVE = 1.2;
/** Jovem: com até esta idade (a idade nova, depois da virada)... */
export const YOUTH_BONUS_MAX_AGE = 21;
/** ...e rating acima disto, ganha YOUTH_BONUS a mais no fechamento. */
export const YOUTH_BONUS_RATING = 1.1;
export const YOUTH_BONUS = 1;
/** Depois dos 34, rating a partir disto segura o overall (a idade não tira). O desempenho bom não sobe mais. */
export const VETERAN_HOLD_RATING = 1.09;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
/** Rating em centésimos inteiros: as faixas comparam sem erro de ponto flutuante (1,10 é 1,10). */
const hundredths = (rating: number) => Math.round(rating * 100);
const above = (rating: number, limit: number) => hundredths(rating) > hundredths(limit);
const below = (rating: number, limit: number) => hundredths(rating) < hundredths(limit);

/** O desempenho do fechamento pelo rating: abaixo de 0,75 −2; até 0,90 −1; até 1,00 zero; até 1,10 +1; até 1,20 +2; acima +3. */
export const seasonPerformance = (rating: number): number =>
  below(rating, RATING_MINUS_2_BELOW) ? -2
  : below(rating, RATING_MINUS_1_BELOW) ? -1
  : above(rating, RATING_PLUS_3_ABOVE) ? 3
  : above(rating, RATING_PLUS_2_ABOVE) ? 2
  : above(rating, RATING_PLUS_1_ABOVE) ? 1
  : 0;

/** O +1 de jovem: idade nova até 21 e rating acima de 1,10. */
export const youthBonus = (age: number, rating: number): number =>
  age <= YOUTH_BONUS_MAX_AGE && above(rating, YOUTH_BONUS_RATING) ? YOUTH_BONUS : 0;

/** O que a idade tira por temporada depois dos 34 (pela idade nova), se a temporada não foi boa: 35-36 1, 37-38 2, 39+ 3. */
export const ageDecline = (age: number): number => (age <= GROWTH_LAST_AGE ? 0 : age <= 36 ? 1 : age <= 38 ? 2 : 3);

type TeamFields = Pick<PlayerCareerState, 'orgId' | 'orgLevels' | 'seed' | 'seasonNumber'>;
/** Até onde o seu time de hoje leva você. */
export const teamCeilingOf = (state: TeamFields): number => TEAM_CEILING[homeLevelOf(state, state.orgId)] ?? 99;

type MediaFields = Pick<PlayerCareerState, 'seasonMedia' | 'seasonNumber'> & Partial<Pick<PlayerCareerState, 'archetype'>>;
/** Blocos de mídia que cabem neste ano: o Fenômeno tem menos nos anos de cobrança. */
export const mediaFreeOf = (state: MediaFields): number => (state.archetype && underHype({ archetype: state.archetype, seasonNumber: state.seasonNumber }) ? PHENOM.media : MEDIA_FREE_BLOCKS);
/** Blocos de mídia nesta temporada. */
export const mediaBlocksOf = (state: MediaFields): number => (state.seasonMedia?.season === state.seasonNumber ? state.seasonMedia.blocks : 0);
/** Mídia demais neste ano: o treino rende menos. */
export const mediaHeavy = (state: MediaFields): boolean => mediaBlocksOf(state) > mediaFreeOf(state);
/** Soma (ou tira, numa semana fora das redes) blocos de mídia da temporada. */
export const withMedia = (state: PlayerCareerState, blocks: number): PlayerCareerState =>
  ({ ...state, seasonMedia: { season: state.seasonNumber, blocks: Math.max(0, mediaBlocksOf(state) + blocks) } });

type CeilingFields = Pick<PlayerCareerState, 'truePotential' | 'overall' | 'ceilingBonus'>;

/** Teto conquistado pelo treino. Save antigo (sem o campo): o que o overall já passou do teto do arquétipo, até o máximo. */
export const ceilingBonusOf = (state: CeilingFields): number =>
  clamp(state.ceilingBonus ?? state.overall - state.truePotential, 0, CEILING_BONUS_CAP);

/** O teto de hoje: o do arquétipo mais o que o treino conquistou. */
export const careerCeiling = (state: CeilingFields): number => Math.min(99, state.truePotential + ceilingBonusOf(state));

/** Até onde o teto vai só com treino: o do arquétipo (com os anos de elite dentro) mais tudo o que o treino pode conquistar. */
export const trainedTop = (state: Pick<PlayerCareerState, 'truePotential'>): number => Math.min(99, state.truePotential + CEILING_BONUS_CAP);

/** A temporada foi de elite? `age`: a idade nova, depois da virada. Sem a posição da HLTV guardada, não conta. */
export const provenYear = (rating: number, hltvRank: number | null | undefined, age: number): boolean =>
  age <= GROWTH_LAST_AGE && hundredths(rating) >= hundredths(PROVEN.rating) && typeof hltvRank === 'number' && hltvRank <= PROVEN.rank;

/** Ano de elite como o melhor do mundo: dá 1 de teto, sempre. */
export const crownYear = (rating: number, hltvRank: number | null | undefined, age: number): boolean => hltvRank === 1 && provenYear(rating, hltvRank, age);

/** Save de antes dos anos de elite, ou de antes de o top 1 valer sempre: conta uma vez só os anos que já estão no histórico
 *  e paga a diferença. Sobe o teto, nunca o overall. */
export function provenDefaults(state: PlayerCareerState): Pick<PlayerCareerState, 'provenYears' | 'crowns' | 'truePotential' | 'ceilingBonus'> {
  const ceilingBonus = ceilingBonusOf(state);
  if (state.provenYears !== undefined && state.crowns !== undefined) return { provenYears: state.provenYears, crowns: state.crowns, truePotential: state.truePotential, ceilingBonus };
  const aged = (state.history ?? []).filter((log) => log.age !== undefined);
  const crowns = aged.filter((log) => crownYear(log.seasonRating, log.hltvRank, log.age!)).length;
  const counted = aged.filter((log) => provenYear(log.seasonRating, log.hltvRank, log.age!)).length;
  const years = Math.max(counted, state.provenYears ?? 0);
  const gain = Math.min(Math.max(0, eliteTotal(years, crowns) - provenPoints(state.provenYears ?? 0)), provenRoom(state.truePotential));
  return { provenYears: years, crowns, truePotential: state.truePotential + gain, ceilingBonus };
}

type StreakFields = Pick<PlayerCareerState, 'calendar' | 'history'>;

/** Os últimos campeonatos que você jogou, do mais novo para o mais antigo. Atravessa a virada do ano; qualificatória,
 *  banco e campeonato perdido no ranking não contam (nem quebram). */
function lastPlayed(state: StreakFields, count: number): TournamentResult[] {
  const found: TournamentResult[] = [];
  const add = (results: Array<TournamentResult | null | undefined>) => {
    for (let index = results.length - 1; index >= 0 && found.length < count; index -= 1) {
      const result = results[index];
      if (result && !result.skipped) found.push(result);
    }
  };
  add((state.calendar ?? []).map((entry) => (entryKind(entry) === 'event' ? entry.result : null)));
  for (let index = (state.history ?? []).length - 1; index >= 0 && found.length < count; index -= 1) add(state.history[index].tournaments);
  return found;
}

/** Você está em boa sequência: semifinal ou melhor nos últimos STREAK_EVENTS campeonatos. */
export function onStreak(state: StreakFields): boolean {
  const last = lastPlayed(state, STREAK_EVENTS);
  return last.length === STREAK_EVENTS && last.every((result) => STREAK_PLACES.includes(result.placement));
}

/** Quanto o treino ainda pode passar do teto nesta temporada: 1 até os 34 (2 em boa sequência), zero depois ou com o teto
 *  conquistado no máximo. Com mídia demais no ano, também zero. */
export const ceilingRoom = (state: CeilingFields & StreakFields & MediaFields & Pick<PlayerCareerState, 'age'>): number =>
  state.age > GROWTH_LAST_AGE || mediaHeavy(state) ? 0 : Math.min(onStreak(state) ? CEILING_STREAK_ROOM : CEILING_SEASON_ROOM, CEILING_BONUS_CAP - ceilingBonusOf(state));

/** Até onde o treino leva o overall agora: o teto de hoje mais a folga da temporada, sem passar do que o time leva. */
export const trainingCeiling = (state: CeilingFields & StreakFields & MediaFields & TeamFields & Pick<PlayerCareerState, 'age'>): number =>
  Math.min(99, teamCeilingOf(state), careerCeiling(state) + ceilingRoom(state));

/** Semanas de treino para +1 de overall: 2 até os 21, 3 dos 22 aos 30, 4 até os 34, 6 depois. Acima do teto pede mais, e
 *  fica mais difícil com a idade: 3 até os 25, 4 até os 30, 5 até os 34. Em boa sequência, metade (arredonda para cima). */
export const sessionsPerOverall = (age: number, aboveCeiling: boolean, streak = false): number => {
  const weeks = aboveCeiling && age <= GROWTH_LAST_AGE ? (age <= 25 ? 3 : age <= 30 ? 4 : 5) : age <= 21 ? 2 : age <= 30 ? 3 : age <= GROWTH_LAST_AGE ? 4 : 6;
  return streak ? Math.ceil(weeks / 2) : weeks;
};

/** As semanas do próximo +1 na sua situação: idade, teto, boa sequência e mídia demais. */
const weeksFor = (state: PlayerCareerState, above: boolean, streak: boolean): number =>
  sessionsPerOverall(state.age, above, streak) + (mediaHeavy(state) ? MEDIA_EXTRA_WEEKS : 0);

/** Sessões desde o último +1. Save antigo: o resto do contador antigo, que dava +1 a cada 3. */
export const trainProgressOf = (state: Pick<PlayerCareerState, 'trainProgress' | 'trainCount'>): number =>
  state.trainProgress ?? (state.trainCount ?? 0) % 3;

/** O treino da temporada em curso: sessões que contaram e o overall que elas somaram. */
export function seasonTrainOf(state: Pick<PlayerCareerState, 'seasonTrain' | 'seasonNumber'>): { season: number; sessions: number; gained: number } {
  return state.seasonTrain?.season === state.seasonNumber ? state.seasonTrain : { season: state.seasonNumber, sessions: 0, gained: 0 };
}

export interface TrainingSession {
  state: PlayerCareerState;
  overallUp: boolean;
  /** O +1 passou do teto de hoje: vira teto novo no fim da temporada, se não houver lesão. */
  aboveCeiling: boolean;
  /** O treino já deu o máximo da temporada (trainingCapOf): a sessão conta, o overall não sobe mais. */
  seasonCapped: boolean;
}

/**
 * Uma sessão de treino que conta (uma por semana, sem estar cansado): soma o progresso e, completo, dá +1 de overall
 * até o limite do treino. Parado no limite, o progresso fica cheio esperando a folga (teto novo ou o que a idade tirar).
 */
export function countTrainingSession(state: PlayerCareerState): TrainingSession {
  const ceilingBonus = ceilingBonusOf(state);
  const fixed = { ...state, ceilingBonus };
  const above = state.overall >= careerCeiling(fixed);
  const need = weeksFor(state, above, onStreak(state));
  const progress = trainProgressOf(state) + 1;
  const season = seasonTrainOf(state);
  const seasonCapped = season.gained >= trainingCapOf(state);
  const overallUp = progress >= need && state.overall < trainingCeiling(fixed) && !seasonCapped;
  return {
    state: {
      ...fixed,
      ...crewTrained(state),
      trainCount: (state.trainCount ?? 0) + 1,
      // Guarda até o que a semana normal pede: se a boa sequência acabar, o treino feito nela não se perde.
      trainProgress: overallUp ? 0 : Math.min(progress, weeksFor(state, above, false)),
      seasonTrain: { season: state.seasonNumber, sessions: season.sessions + 1, gained: season.gained + (overallUp ? 1 : 0) },
      ...(overallUp ? { overall: state.overall + 1 } : {})
    },
    overallUp,
    aboveCeiling: overallUp && above,
    seasonCapped
  };
}

/** Quanto o treino ainda pode somar agora: o que falta do máximo da temporada e do limite de hoje. */
export const trainingRoom = (state: PlayerCareerState): number =>
  Math.max(0, Math.min(trainingCapOf(state) - seasonTrainOf(state).gained, trainingCeiling({ ...state, ceilingBonus: ceilingBonusOf(state) }) - state.overall));

/** Uma semana que rende overall de uma vez (bootcamp, mentoria que encaixou): soma até `points`, dentro dos mesmos limites
 *  do treino. O progresso do próximo +1 fica guardado como estava. Sem espaço para nenhum ponto, vale como semana comum. */
export function countBigTraining(state: PlayerCareerState, points: number): TrainingSession & { gain: number } {
  const gain = Math.min(points, trainingRoom(state));
  if (gain <= 0) { const session = countTrainingSession(state); return { ...session, gain: session.overallUp ? 1 : 0 }; }
  const fixed = { ...state, ceilingBonus: ceilingBonusOf(state) };
  const season = seasonTrainOf(state);
  return {
    state: { ...fixed, ...crewTrained(state), trainCount: (state.trainCount ?? 0) + 1, overall: state.overall + gain, seasonTrain: { season: state.seasonNumber, sessions: season.sessions + 1, gained: season.gained + gain } },
    overallUp: true,
    aboveCeiling: state.overall + gain > careerCeiling(fixed),
    seasonCapped: false,
    gain
  };
}

export interface CareerGrowthInput {
  seed: string;
  seasonNumber: number;
  /** Idade na temporada que fecha. */
  age: number;
  overall: number;
  truePotential: number;
  ceilingBonus: number;
  /** Média de rating da temporada (base 1.00). */
  seasonRating: number;
  injured: boolean;
  /** Até onde o time da temporada leva você (teamCeilingOf). Sem ele, 99. */
  teamCeiling?: number;
  /** Mídia demais na temporada (mediaHeavy): o que o treino passou do teto não vira teto novo. */
  media?: boolean;
  /** Posição na HLTV no fim do ano: com o rating, decide o ano de elite (provenYear). */
  hltvRank?: number | null;
  /** Anos de elite que a carreira já tinha antes desta temporada. */
  provenYears?: number;
  /** Quantos deles foram como top 1 do mundo. */
  crowns?: number;
  /** Fenômeno nos anos de cobrança (phenom.ts hypeBar): temporada abaixo deste rating custa o dobro e baixa o teto. */
  hype?: number;
}

export interface CareerGrowthOutcome {
  /** Esta temporada foi de elite (conta para o próximo degrau). */
  proven: boolean;
  /** Ano de elite como top 1 do mundo: o teto sobe 1, sempre (até PROVEN.top). */
  crowned: boolean;
  /** Ano de elite: quanto o teto do arquétipo subiu (0 ou 1). */
  provenGain: number;
  /** Quanto o teto do arquétipo baixou nesta temporada (só com `hype`). */
  potentialLoss: number;
  age: number;
  overall: number;
  ceilingBonus: number;
  /** Teto que o treino conquistou nesta temporada. */
  ceilingGain: number;
  /** O treino passou do teto, mas a lesão (ou a mídia demais) segurou: não virou teto novo nesta temporada (o overall fica). */
  ceilingBlocked: boolean;
  /** O que a idade (e a lesão depois dos 30) tirou de fato. */
  ageDecline: number;
  /** Risco real de aposentadoria pela idade, a partir dos 30: só aviso, a decisão é sua. */
  retireHint: boolean;
}

/** Fecha a temporada do seu jogador: teto conquistado, desempenho pelo rating (freado no teto) e idade. Determinístico pela seed. */
export function careerGrowth(input: CareerGrowthInput): CareerGrowthOutcome {
  const rng = createSeededRng(`${input.seed}:season:${input.seasonNumber}:growth`);
  const age = input.age + 1;
  const retireHint = age >= 30 && rng() < retirementHazard(age, input.overall, calibration);

  // 1. Teto conquistado: o que o treino passou do teto vira teto novo, se a temporada foi sem lesão e sem mídia demais.
  const bonusBefore = clamp(input.ceilingBonus, 0, CEILING_BONUS_CAP);
  const overshoot = Math.max(0, input.overall - Math.min(99, input.truePotential + bonusBefore));
  // O segundo ponto só existe se a boa sequência abriu (o treino sozinho passa 1): aqui vale tudo o que ele passou.
  const room = input.age > GROWTH_LAST_AGE ? 0 : Math.min(CEILING_STREAK_ROOM, CEILING_BONUS_CAP - bonusBefore);
  const earned = Math.min(overshoot, room);
  const ceilingGain = input.injured || input.media ? 0 : earned;
  const ceilingBonus = bonusBefore + ceilingGain;
  // O ano de elite abre mais um, com ou sem o do treino no máximo, e o desempenho abaixo já sobe até ele.
  const proven = provenYear(input.seasonRating, input.hltvRank, age);
  const crowned = crownYear(input.seasonRating, input.hltvRank, age);
  const [years, crowns] = [input.provenYears ?? 0, input.crowns ?? 0];
  const provenGain = proven && eliteTotal(years + 1, crowns + (crowned ? 1 : 0)) > eliteTotal(years, crowns) && provenRoom(input.truePotential) > 0 ? 1 : 0;
  const ceiling = Math.min(99, input.truePotential + ceilingBonus + provenGain);

  // 2. Desempenho: o rating da temporada (a lesão pesa nele) pelas faixas, de −2 a +3. Não há crescimento automático.
  const rating = input.seasonRating - (input.injured ? 0.03 + 0.012 * Math.max(0, input.age - 27) : 0);
  const missed = input.hype !== undefined && below(input.seasonRating, input.hype);
  const performance = missed ? Math.min(-1, seasonPerformance(rating)) * 2 : seasonPerformance(rating);

  let delta: number;
  let decline = 0;
  if (age <= GROWTH_LAST_AGE) {
    // 3a. Até os 34: o desempenho bom (com o +1 de jovem) sobe só até o teto de hoje (ou até onde o time leva); no teto ou acima dele, zero, e
    // nada é cortado. O ruim tira de qualquer jeito. A idade não tira nada.
    const gain = Math.max(0, performance) + youthBonus(age, rating);
    delta = Math.min(gain, Math.max(0, Math.min(ceiling, input.teamCeiling ?? 99) - input.overall)) + Math.min(0, performance);
  } else {
    // 3b. Depois dos 34: temporada boa (rating de 1,09 para cima) segura, sem subir; senão a idade tira, e a ruim tira mais.
    decline = hundredths(rating) >= hundredths(VETERAN_HOLD_RATING) ? 0 : ageDecline(age);
    delta = -decline + Math.min(0, performance);
  }
  const injuryLoss = input.injured && input.age >= 30 ? 1 : 0;
  return {
    age,
    proven,
    crowned,
    provenGain,
    potentialLoss: missed ? PHENOM.ceilingLoss : 0,
    overall: clamp(input.overall + delta - injuryLoss, 40, 99),
    ceilingBonus,
    ceilingGain,
    ceilingBlocked: (input.injured || Boolean(input.media)) && earned > 0,
    ageDecline: decline + injuryLoss,
    retireHint
  };
}

/** Saves antigos ganham o teto conquistado (o que já passaram do teto) e o progresso do treino. Nunca mexe no overall. */
export function growthDefaults(state: PlayerCareerState): Pick<PlayerCareerState, 'ceilingBonus' | 'trainProgress'> {
  return { ceilingBonus: ceilingBonusOf(state), trainProgress: trainProgressOf(state) };
}

export interface SeasonSwing {
  /** Overall no começo da temporada, antes do treino dela. */
  start: number;
  end: number;
  /** O que o treino somou durante a temporada. */
  training: number;
  /** O que o fechamento mexeu (desempenho pelo rating, idade, lesão). */
  close: number;
}

/** A temporada em números para a tela. Save antigo sem trainingGain: o começo é o overallBefore. */
export function seasonSwing(log: Pick<SeasonLog, 'overallBefore' | 'overallAfter' | 'trainingGain'>): SeasonSwing {
  const training = log.trainingGain ?? 0;
  return { start: log.overallBefore - training, end: log.overallAfter, training, close: log.overallAfter - log.overallBefore };
}

export type TrainingStage = 'sobe' | 'fura' | 'espera' | 'maximo' | 'segura' | 'time';
export interface TrainingOutlook {
  stage: TrainingStage;
  /** Semanas de treino para o próximo +1, na situação de hoje. */
  need: number;
  /** Quantas faltam. */
  left: number;
  bonus: number;
  /** Em boa sequência: `need` já vem com menos semanas. */
  streak: boolean;
  /** Semanas que o mesmo +1 pede fora da boa sequência. */
  usual: number;
  /** Parado no limite do ano, mas uma boa sequência abre mais um ponto acima do teto ainda nesta temporada. */
  streakOpens: boolean;
  /** Ainda sobra ponto acima do teto para conquistar na carreira (fora o que já subiu nesta temporada). */
  more: boolean;
  /** Mídia demais neste ano: `need` já vem com a semana a mais, e o treino não fura o teto. */
  media: boolean;
  /** O teto com tudo o que o treino pode dar: daqui para cima, só um ano de elite. */
  top: number;
  /** Fechar o ano como top 1 do mundo ainda sobe o teto em 1. */
  crown: boolean;
  /** Quantos anos de elite, sem ser top 1, faltam para o teto subir mais 1 (0: não sobe mais, pela idade, pelo limite de PROVEN.top ou porque já deu tudo). */
  elite: number;
  /** Até onde o time de hoje leva você (no estágio 'time', você já chegou lá). */
  team: number;
}

/** O que o treino faz pelo seu overall agora (tela de Evolução e semana). */
export function trainingOutlook(state: PlayerCareerState): TrainingOutlook {
  const bonus = ceilingBonusOf(state);
  const ceiling = careerCeiling(state);
  const above = state.overall >= ceiling;
  const streak = onStreak(state);
  const usual = weeksFor(state, above, false);
  const need = weeksFor(state, above, streak);
  const media = mediaHeavy(state);
  const team = teamCeilingOf(state);
  const left = Math.max(1, need - trainProgressOf(state));
  const held = state.age <= GROWTH_LAST_AGE && state.overall >= team && state.overall < Math.min(99, state.truePotential + CEILING_BONUS_CAP);
  const stage: TrainingStage = held ? 'time'
    : state.overall < ceiling ? 'sobe'
    : state.overall < trainingCeiling(state) ? 'fura'
    : state.age > GROWTH_LAST_AGE ? 'segura'
    : bonus >= CEILING_BONUS_CAP || state.overall >= 99 ? 'maximo'
    : 'espera';
  const streakOpens = stage === 'espera' && !streak && !media && state.overall < Math.min(99, ceiling + Math.min(CEILING_STREAK_ROOM, CEILING_BONUS_CAP - bonus));
  const more = state.overall < Math.min(99, ceiling + CEILING_BONUS_CAP - bonus);
  const crown = state.age < GROWTH_LAST_AGE && provenRoom(state.truePotential) > 0;
  const plain = Math.max(0, (state.provenYears ?? 0) - (state.crowns ?? 0));
  return { stage, need, left, bonus, streak, usual, streakOpens, more, media, top: trainedTop(state), crown, elite: crown ? Math.max(0, (PROVEN.years.find((at) => at > plain) ?? 0) - plain) : 0, team };
}
