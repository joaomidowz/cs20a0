// src/lib/game/playerCareer/tides.ts
// Altos e baixos de todo time, não só do seu: a fase do trimestre, o quanto os rivais já estudaram o time e o jogo novo de
// quem se cansou de ser lido. Quem decide é o fim de cada mês (tideTurn.ts) e fica anotado no diário do save (diary.ts);
// aqui é só a leitura, então reabrir a carreira dá sempre o mesmo mundo. O seu time tem o arco dele (form.ts).
import { diaryAt, diaryOf, entryAt, type DiaryEntry } from './diary';
import type { FormPhase } from './form';

export interface Tide {
  phase: FormPhase;
  /** Força que a fase soma ou tira. */
  power: number;
  /** Força que os rivais tiram por já conhecerem o time. */
  study: number;
  /** Mudou o jogo há pouco: quem estudou o time começa de novo. */
  fresh: boolean;
}
/** Força que a alta soma e a baixa tira. */
export const TIDE_POWER = 1.5;
const CALM: Tide = { phase: 'normal', power: 0, study: 0, fresh: false };

/** O que vale no mês `at` (só o que foi anotado antes dele). */
export function readTides(log: ReadonlyArray<DiaryEntry>, at: number): Map<string, Tide> {
  const now = new Map<string, Tide>();
  for (const entry of log) {
    if (!entry.o || entry.u === undefined || entry.u < at || entryAt(entry) >= at) continue;
    const tide = now.get(entry.o) ?? CALM;
    if (entry.k === 'forte' || entry.k === 'queda') now.set(entry.o, { ...tide, phase: entry.k === 'forte' ? 'alta' : 'baixa', power: entry.k === 'forte' ? TIDE_POWER : -TIDE_POWER });
    else if (entry.k === 'lido') now.set(entry.o, { ...tide, study: -(entry.p ?? 0) });
    else if (entry.k === 'reinventa') now.set(entry.o, { ...tide, fresh: true });
  }
  return now;
}

const cache = new WeakMap<DiaryEntry[], Map<number, Map<string, Tide>>>();
/** A fase de um time num mês desta carreira (`orgId` canônico). */
export function tideOf(seed: string, orgId: string, season: number, month: number): Tide {
  const log = diaryOf(seed);
  const at = diaryAt(season, month);
  const known = cache.get(log) ?? new Map<number, Map<string, Tide>>();
  cache.set(log, known);
  if (!known.has(at)) known.set(at, readTides(log, at));
  return known.get(at)!.get(orgId) ?? CALM;
}
/** Quanto a fase e o estudo dos rivais mexem na força do time naquele mês. */
export const tidePower = (seed: string, orgId: string, season: number, month: number): number => { const tide = tideOf(seed, orgId, season, month); return tide.power - tide.study; };
