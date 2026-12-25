// src/lib/game/playerCareer/playerSheet.ts
// A ficha de estilo: 7 notas de 0 a 100, como a HLTV faz. Cada nota diz quanto do circuito mundial o jogador deixa para
// trás naquele fundamento (50 é a metade da tabela), e vem com a média de quem tem a mesma função.
import { circuitClock } from './circuit';
import type { PlayerCareerState, PlayerRole } from './engine';
import { statOf, type PackedStats, type StatKey } from './eventStats';
import { clutchPoints, rolesIn } from './monthAwards';
import { myTotals, openDeaths, openKills, regulars, seasonTotals, clutchesLost, clutchesWon, type PlayerTotals } from './worldNumbers';

export type SheetKey = 'fogo' | 'espaco' | 'troca' | 'abertura' | 'clutch' | 'awp' | 'utilitaria';
export interface SheetNote { key: SheetKey; label: string; about: string; value: number; /** A média de quem tem a sua função no mundo. */ peers: number | null }
export interface PlayerSheet { notes: SheetNote[]; /** A temporada com que você foi comparado. */ season: number }

/** Menos que isto é amostra pequena demais para uma nota. */
export const SHEET_ROUNDS = 100;
/** O mundo precisa ter gente para comparar: sem isso vale a temporada passada. */
const SHEET_FIELD = 40;

type Metric = (s: PackedStats) => number;
const per = (...keys: StatKey[]): Metric => (s) => keys.reduce((sum, key) => sum + statOf(s, key), 0) / Math.max(1, statOf(s, 'rounds'));
const share = (won: number, lost: number) => (won + 4) / (won + lost + 8);
const NOTES: Record<SheetKey, { label: string; about: string; metrics: Metric[] }> = {
  fogo: { label: 'Poder de fogo', about: 'Kills, dano e rounds com 3 ou mais kills', metrics: [per('kills'), per('damage'), per('triples', 'quads', 'aces')] },
  espaco: { label: 'Abrir espaço', about: 'Ir primeiro e morrer com alguém para trocar', metrics: [(s) => (openKills(s) + openDeaths(s)) / Math.max(1, statOf(s, 'rounds')), per('tradedDeaths')] },
  troca: { label: 'Troca', about: 'Vingar o parceiro na kill seguinte', metrics: [per('tradeKills')] },
  abertura: { label: 'Abertura', about: 'Primeira kill do round e duelo de abertura ganho', metrics: [per('openKillsCt', 'openKillsT'), (s) => share(openKills(s), openDeaths(s))] },
  clutch: { label: 'Clutch', about: 'Ganhar sozinho, do 1v1 ao 1v5', metrics: [(s) => clutchPoints(s) / Math.max(1, statOf(s, 'rounds')), (s) => share(clutchesWon(s), clutchesLost(s))] },
  awp: { label: 'AWP', about: 'Kills e aberturas de AWP', metrics: [per('awpKills'), per('awpOpenings')] },
  utilitaria: { label: 'Utilitária', about: 'Dano de granada e flash que vira kill', metrics: [per('utilityDamage'), per('flashAssists')] }
};
/** O nome da função no meio de uma frase. */
export const ROLE_NAME: Record<PlayerRole, string> = { awper: 'AWPer', rifler: 'rifler', entry: 'entry', igl: 'IGL', lurker: 'lurker', support: 'suporte' };
const KEYS = Object.keys(NOTES) as SheetKey[];
export const SHEET_NOTES = KEYS.map((key) => ({ key, label: NOTES[key].label, about: NOTES[key].about }));

/** Quanto da lista fica abaixo do valor, de 0 a 100 (empate conta metade). */
function percentile(values: number[], value: number): number {
  let below = 0;
  for (const other of values) below += other < value ? 1 : other === value ? 0.5 : 0;
  return (below / values.length) * 100;
}

/** As notas de cada linha contra o campo inteiro. */
function notesOf(field: PlayerTotals[]): (s: PackedStats) => Record<SheetKey, number> {
  const columns = KEYS.map((key) => NOTES[key].metrics.map((metric) => field.map((entry) => metric(entry.s))));
  return (s) => Object.fromEntries(KEYS.map((key, index) => {
    const { metrics } = NOTES[key];
    return [key, Math.round(metrics.reduce((sum, metric, column) => sum + percentile(columns[index][column], metric(s)), 0) / metrics.length)];
  })) as Record<SheetKey, number>;
}

/** Os regulares da temporada (ou da passada, se esta mal começou), sem você, e a conta das notas contra eles. */
export function sheetField(state: PlayerCareerState): { season: number; field: PlayerTotals[]; score: (s: PackedStats) => Record<SheetKey, number> } | null {
  const now = circuitClock(state).season;
  const me = state.nick.toLowerCase();
  const found = [now, now - 1].map((season) => ({ season, field: regulars(seasonTotals(state, season)).filter((entry) => entry.nick.toLowerCase() !== me) })).find(({ field }) => field.length >= SHEET_FIELD);
  return found ? { ...found, score: notesOf(found.field) } : null;
}

/** A sua ficha na temporada; null com poucos rounds ou sem mundo para comparar. */
export function mySheet(state: PlayerCareerState): PlayerSheet | null {
  const mine = myTotals(state);
  if (!mine || statOf(mine, 'rounds') < SHEET_ROUNDS) return null;
  const found = sheetField(state);
  if (!found) return null;
  const { score } = found;
  const roles = new Map<string, Map<string, PlayerRole>>();
  const peers = found.field.filter(({ nick, orgId }) => {
    if (!roles.has(orgId)) roles.set(orgId, rolesIn(state, found.season, orgId));
    return roles.get(orgId)!.get(nick.toLowerCase()) === state.role;
  }).map((entry) => score(entry.s));
  const values = score(mine);
  return {
    season: found.season,
    notes: SHEET_NOTES.map(({ key, label, about }) => ({ key, label, about, value: values[key], peers: peers.length ? Math.round(peers.reduce((sum, entry) => sum + entry[key], 0) / peers.length) : null }))
  };
}
