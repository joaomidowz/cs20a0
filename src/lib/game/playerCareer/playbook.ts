// src/lib/game/playerCareer/playbook.ts
// O caderno de táticas do seu time. As 56 táticas são dados fixos (playbookData.ts); aqui mora o que muda na carreira:
// quanto o time domina cada uma, quantas vezes usou e ganhou, qual está manjada e o quanto você estudou a sua parte.
// O domínio é do time e a sua parte é sua: coach ou parceiro novo derruba o domínio, nunca o que você estudou.
// Trocar uma tática é refazer a jogada: a versão nova volta a "nova", com o placar zerado, e os rivais não conhecem.
// O round lê e grava por `tacticBookOf` (midround/desk.ts e midround/tactics.ts).
import { createSeededRng } from '../simulation';
import type { MapId, MapSide } from '../types';
import { MAP_TRAIN_STEP } from './careerMaps';
import { playedCount, type PlayerCareerState, type PlayerRole } from './engine';
import { rivalStudyOf } from './form';
import { lifeOf } from './life';
import { tacticChoice, type TacticBook } from './midround/tactics';
import { careerMonth, careerPool } from './mapRotation';
import { TACTICS, type Localized, type Tactic, type TacticSide } from './playbookData';
import { careerCoachOf, matesOf, relationshipOf, trainingWindowOf } from './squad';

export type { Localized, Tactic, TacticSide } from './playbookData';
export type TacticLevel = 'nova' | 'treinada' | 'decorada';

/** O que o save guarda de cada tática. Sem registro: nova, nunca usada. */
export interface TacticRecord {
  /** Pontos de domínio (0 a 5): treino vale 1, uso vale meio. */
  p: number;
  uses?: number;
  wins?: number;
  /** Usos seguidos no mesmo mapa jogado: a chave da partida e quantos. */
  run?: { key: string; n: number; /** Último round contado: mapa jogado de novo depois de fechar a página não conta dobrado. */ r?: number };
  /** Manjada desde este campeonato (contagem da carreira). */
  hot?: number;
  /** Quantas vezes a jogada foi refeita neste time. */
  v?: number;
}

/** A última coisa que mexeu no caderno sem você pedir. */
export interface PlaybookNews { kind: 'coach' | 'parceiro' | 'time'; at: number; name?: string; ids?: string[] }

export interface PlaybookState {
  orgId: string;
  coach: string | null;
  /** Os parceiros (nick em minúsculas) com quem o domínio foi construído. */
  mates: string[];
  tactics: Record<string, TacticRecord>;
  /** O que você estudou da sua parte: "função:tática" → pontos (0 a 5). */
  part: Record<string, number>;
  /** O que você decorou nos times antigos: leitura extra contra eles. */
  known?: Record<string, string[]>;
  /** A semana do último estudo, da última troca pedida e das demos dos rivais. */
  studied?: string;
  /** O ensaio de quem não é IGL: "função:semana". Vale no campeonato dela (midround/profile.ts). */
  drill?: string;
  swapped?: string;
  demos?: string;
  /** O que o IGL e o coach refizeram sozinhos, e em que semana (só para quem não é IGL). */
  rework?: { week: string; ids: string[] };
  news?: PlaybookNews;
}

/** Pontos para cada nível: 2 treinos, e 5 treinos ou 10 usos. */
export const TRAINED_AT = 2;
export const MASTERED_AT = 5;
const USE_POINTS = 0.5;
/** Quantas usadas no mesmo mapa deixam a tática manjada, e quantos campeonatos ela descansa. */
export const BURN_USES = 3;
export const BURN_REST = 2;
/** Refazer o mapa inteiro custa dois treinos do entrosamento nele. */
export const MAP_SWAP_DROP = MAP_TRAIN_STEP * 2;
/** Confiança do coach para ele aceitar a troca que você sugere (quem é IGL troca direto). */
export const SWAP_TRUST = 60;
/** Confiança alta: a partir daqui o coach deixa o IGL fazer o veto. Abaixo disso, o veto é do coach. */
export const VETO_TRUST = 70;
/** Quanto o estudo do IGL e o ensaio das outras funções rendem em relação ao treino de mapa. */
export const IGL_STUDY = 2;

const BY_ID = new Map(TACTICS.map((tactic) => [tactic.id, tactic]));
export const tacticById = (id: string): Tactic | null => BY_ID.get(id) ?? null;
export const tacticsOf = (map: MapId, side?: TacticSide): Tactic[] => TACTICS.filter((tactic) => tactic.map === map && (!side || tactic.side === side));

export const levelOfPoints = (points: number): TacticLevel => (points >= MASTERED_AT ? 'decorada' : points >= TRAINED_AT ? 'treinada' : 'nova');
const cap = (points: number) => Math.max(0, Math.min(MASTERED_AT, points));
/** Desce um nível: decorada vira treinada, treinada vira nova. */
const levelDown = (points: number) => (points >= MASTERED_AT ? TRAINED_AT : 0);
const shuffled = <T>(items: readonly T[], seed: string): T[] => {
  const rng = createSeededRng(seed);
  return items.map((item) => ({ item, at: rng() })).sort((a, b) => a.at - b.at).map(({ item }) => item);
};

const mateNicks = (state: PlayerCareerState): string[] => matesOf(state, careerMonth(state)).map((mate) => (mate.player.nickname ?? mate.player.id).toLowerCase()).sort();

/** O caderno que o time tem quando você abre pela primeira vez: sai da seed. Coach com muita tática já traz jogada
 *  treinada; `trained` conta o treino de mapa que o save já tinha. */
function newPlaybook(state: PlayerCareerState, trained: boolean): PlaybookState {
  const coach = careerCoachOf(state);
  const { maps, fresh } = careerPool(state);
  const tactics: Record<string, TacticRecord> = {};
  for (const map of maps) {
    const house = map === fresh || !coach ? 0 : coach.tactics >= 85 ? 2 : coach.tactics >= 70 ? 1 : 0;
    const training = trained ? state.mapTraining?.[map] ?? 0 : 0;
    // Cada sessão de treino que o mapa já teve (8 pontos) conta uma jogada; a primeira traz duas, uma de cada lado.
    const count = house + (training > 0 ? 1 + Math.ceil(training / 8) : 0);
    const order = (side: TacticSide) => shuffled(tacticsOf(map, side), `${state.seed}:playbook:${state.orgId}:${map}:${side}`);
    const [tr, ct] = [order('tr'), order('ct')];
    const mixed = tr.flatMap((tactic, index) => (ct[index] ? [tactic, ct[index]] : [tactic]));
    for (const tactic of mixed.slice(0, count)) tactics[tactic.id] = { p: TRAINED_AT };
  }
  return { orgId: state.orgId, coach: coach?.id ?? null, mates: mateNicks(state), tactics, part: {} };
}

/** Você trocou de time: caderno novo. O que estava decorado no antigo fica com você, para jogar contra ele. */
function movedPlaybook(state: PlayerCareerState, old: PlaybookState): PlaybookState {
  const learned = Object.entries(old.tactics).filter(([, record]) => levelOfPoints(record.p) === 'decorada').map(([id]) => id);
  const known = { ...(old.known ?? {}), ...(learned.length ? { [old.orgId]: learned } : {}) };
  return { ...newPlaybook(state, false), ...(Object.keys(known).length ? { known } : {}), news: { kind: 'time', at: playedCount(state) } };
}

/** O caderno de agora. Save sem caderno, ou que acabou de trocar de time, ganha um sem precisar gravar antes. */
export function playbookOf(state: PlayerCareerState): PlaybookState {
  const saved = state.playbook;
  if (!saved) return newPlaybook(state, true);
  return saved.orgId === state.orgId ? saved : movedPlaybook(state, saved);
}

const withBook = (state: PlayerCareerState, book: PlaybookState): PlayerCareerState => ({ ...state, playbook: book });
const edit = (book: PlaybookState, id: string, change: (record: TacticRecord) => TacticRecord): PlaybookState =>
  ({ ...book, tactics: { ...book.tactics, [id]: change(book.tactics[id] ?? { p: 0 }) } });
/** A jogada refeita: domínio e placar do zero, e ninguém conhece. */
const redone = (record: TacticRecord): TacticRecord => ({ p: 0, v: (record.v ?? 0) + 1 });
/** A versão nova de uma jogada que o time já sabe fazer: ninguém conhece, e o domínio desce só um nível. */
const renewed = (record: TacticRecord): TacticRecord => ({ ...redone(record), p: levelDown(record.p) });

/** Coach novo: refaz 2 ou 3 das 7 jogadas de cada mapa, e as que ficam descem um nível. */
export function applyNewCoach(state: PlayerCareerState, coachId: string, coachName?: string): PlayerCareerState {
  let book = playbookOf(state);
  const ids: string[] = [];
  for (const map of careerPool(state).maps) {
    const seed = `${state.seed}:playbook-coach:${coachId}:${state.orgId}:${map}`;
    const all = shuffled(tacticsOf(map), seed);
    const count = 2 + Math.floor(createSeededRng(`${seed}:n`)() * 2);
    all.forEach((tactic, index) => {
      if (index < count) { book = edit(book, tactic.id, redone); ids.push(tactic.id); }
      else if (book.tactics[tactic.id]) book = edit(book, tactic.id, (record) => ({ ...record, p: levelDown(record.p) }));
    });
  }
  return withBook(state, { ...book, coach: coachId, news: { kind: 'coach', at: playedCount(state), ...(coachName ? { name: coachName } : {}), ids } });
}

/** Parceiro novo: o time perde um ponto de domínio em tudo por cara nova (até 2). A sua parte fica. */
export function applyNewMates(state: PlayerCareerState, mates: string[]): PlayerCareerState {
  const book = playbookOf(state);
  const drop = Math.min(2, mates.filter((nick) => !book.mates.includes(nick)).length);
  const tactics = drop ? Object.fromEntries(Object.entries(book.tactics).map(([id, record]) => [id, { ...record, p: cap(record.p - drop) }])) : book.tactics;
  return withBook(state, { ...book, mates, tactics, ...(drop ? { news: { kind: 'parceiro' as const, at: playedCount(state) } } : {}) });
}

/** Põe o caderno em dia com o time deste mês: cria, troca de time, coach novo, parceiro novo e mapa que saiu. Nada
 *  mudou: devolve o mesmo estado. Fora da temporada (janela, virada) espera o calendário. */
export function syncPlaybook(state: PlayerCareerState): PlayerCareerState {
  if (state.status !== 'ACTIVE' || !state.calendar?.length) return state;
  let next = state.playbook?.orgId === state.orgId ? state : withBook(state, playbookOf(state));
  const coach = careerCoachOf(next);
  if (coach && coach.id !== next.playbook!.coach) {
    next = next.playbook!.coach ? applyNewCoach(next, coach.id, coach.name) : withBook(next, { ...next.playbook!, coach: coach.id });
  }
  const mates = mateNicks(next);
  if (mates.join('|') !== next.playbook!.mates.join('|')) next = applyNewMates(next, mates);
  // Mapa fora da rotação: a jogada fica guardada com o placar, e se o mapa voltar ela volta como nova.
  const { maps } = careerPool(next);
  const gone = Object.entries(next.playbook!.tactics).filter(([id, record]) => record.p > 0 && !maps.includes(tacticById(id)?.map as MapId));
  if (gone.length) next = withBook(next, { ...next.playbook!, tactics: { ...next.playbook!.tactics, ...Object.fromEntries(gone.map(([id, record]) => [id, { ...record, p: 0 }])) } });
  return teamRework(next);
}

/** Entry, AWPer e as outras funções não cuidam do caderno: uma vez por semana, o IGL e o coach refazem sozinhos as
 *  manjadas do mapa mais marcado. Só as decoradas: a treinada voltaria a nova, pior do que esperar a marca sair. O
 *  treino do mapa não cai, e a troca que você pode sugerir na semana continua sua. */
function teamRework(state: PlayerCareerState): PlayerCareerState {
  const week = trainingWindowOf(state);
  const book = state.playbook!;
  if (!week || state.role === 'igl' || book.rework?.week === week || !careerCoachOf(state)) return state;
  const marked = careerPool(state).maps.map((map) => tacticsOf(map).filter((tactic) => levelOfPoints(book.tactics[tactic.id]?.p ?? 0) === 'decorada' && isBurned(state, tactic.id, book)));
  const ids = marked.reduce((most, list) => (list.length > most.length ? list : most), []).map((tactic) => tactic.id);
  return ids.length ? withBook(state, { ...ids.reduce((current, id) => edit(current, id, renewed), book), rework: { week, ids } }) : state;
}

/** As jogadas que o IGL e o coach refizeram nesta semana. */
export const reworkedNow = (state: PlayerCareerState, book = playbookOf(state)): Tactic[] =>
  book.rework && book.rework.week === trainingWindowOf(state) ? book.rework.ids.flatMap((id) => tacticById(id) ?? []) : [];

/** A tática já foi muito usada no mesmo mapa e ainda não descansou, ou é a mais usada do lado e os rivais do próximo
 *  campeonato estudaram vocês. */
export function isBurned(state: PlayerCareerState, id: string, book = playbookOf(state)): boolean {
  const record = book.tactics[id];
  if (!record) return false;
  if (record.hot !== undefined && playedCount(state) - record.hot < BURN_REST) return true;
  if ((record.uses ?? 0) < BURN_USES) return false;
  const next = state.calendar?.find((entry) => entry.status === 'UPCOMING')?.index;
  if (next === undefined || rivalStudyOf(state, next) <= 0) return false;
  const tactic = tacticById(id)!;
  return tacticsOf(tactic.map, tactic.side).every((other) => (book.tactics[other.id]?.uses ?? 0) <= (record.uses ?? 0));
}

/** Marca a tática como manjada agora (3 usos no mesmo mapa fazem isso sozinhos). */
export const markBurned = (state: PlayerCareerState, id: string): PlayerCareerState =>
  tacticById(id) ? withBook(state, edit(playbookOf(state), id, (record) => ({ ...record, hot: playedCount(state) }))) : state;

/** O time usou a tática num round. `match` identifica o mapa jogado (série e número do mapa): é nele que os usos
 *  seguidos contam para ficar manjada. */
export function registerTacticUse(state: PlayerCareerState, id: string, won: boolean, match: string, round?: number): PlayerCareerState {
  if (!tacticById(id)) return state;
  const seen = playbookOf(state).tactics[id]?.run;
  if (round !== undefined && seen?.key === match && (seen.r ?? 0) >= round) return state;
  let n = 0;
  const book = edit(playbookOf(state), id, (record) => {
    n = record.run?.key === match ? record.run.n + 1 : 1;
    return { ...record, p: cap(record.p + USE_POINTS), uses: (record.uses ?? 0) + 1, wins: (record.wins ?? 0) + (won ? 1 : 0), run: { key: match, n, ...(round !== undefined ? { r: round } : {}) } };
  });
  const next = withBook(state, book);
  return n >= BURN_USES ? markBurned(next, id) : next;
}

/** O treino de mapa da semana também treina uma jogada (squad.ts, trainMap): +1 ponto do time. Quem não é IGL aprende
 *  junto a parte dele na jogada. */
export function trainTactic(state: PlayerCareerState, id: string): PlayerCareerState {
  if (!tacticById(id)) return state;
  const book = edit(playbookOf(state), id, (record) => ({ ...record, p: cap(record.p + 1) }));
  const key = partKey(state.role, id);
  return withBook(state, state.role === 'igl' ? book : { ...book, part: { ...book.part, [key]: cap((book.part[key] ?? 0) + 1) } });
}

const partKey = (role: PlayerRole, id: string) => `${role}:${id}`;
export const partPoints = (book: PlaybookState, role: PlayerRole, id: string): number => book.part[partKey(role, id)] ?? 0;

/** A jogada que o IGL do time passa para a semana neste mapa, para quem não é IGL: a que está mais perto de decorar e não
 *  está manjada. Fixa enquanto o caderno não muda. */
export function assignedTactic(state: PlayerCareerState, map: MapId, book = playbookOf(state)): Tactic | null {
  const points = (tactic: Tactic) => book.tactics[tactic.id]?.p ?? 0;
  const list = shuffled(tacticsOf(map), `${state.seed}:igl-passou:${state.orgId}:${map}`);
  const open = list.filter((tactic) => levelOfPoints(points(tactic)) !== 'decorada');
  const fresh = open.filter((tactic) => !isBurned(state, tactic.id, book));
  const pool = fresh.length ? fresh : open.length ? open : list;
  return pool.reduce<Tactic | null>((best, tactic) => (!best || points(tactic) > points(best) ? tactic : best), null);
}

/** Pode estudar nesta semana? (uma tática por semana, não gasta bloco). Só o IGL estuda por conta própria. */
export const canStudyTactic = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  return Boolean(window && state.status === 'ACTIVE' && state.role === 'igl' && state.playbook?.studied !== window);
};

/** O IGL estuda a jogada inteira: rende o dobro na parte dele e sobe o domínio do time. As outras funções aprendem a
 *  parte delas no treino de mapa (trainTactic). */
export function studyTactic(state: PlayerCareerState, id: string): PlayerCareerState {
  if (!tacticById(id) || !canStudyTactic(state)) return state;
  const book = edit(playbookOf(state), id, (record) => ({ ...record, p: cap(record.p + IGL_STUDY) }));
  const key = partKey(state.role, id);
  return withBook(state, { ...book, part: { ...book.part, [key]: cap((book.part[key] ?? 0) + IGL_STUDY) }, studied: trainingWindowOf(state)! });
}

/** O ensaio da semana, de graça como o estudo do IGL: cada uma das outras funções ensaia a parte dela numa jogada. */
export const canDrillPart = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  return Boolean(window && state.status === 'ACTIVE' && state.role !== 'igl' && !state.playbook?.drill?.endsWith(`:${window}`));
};

/** Ensaiar a sua parte: rende o dobro nela (o domínio do time fica igual), e no campeonato desta semana o acerto no
 *  momento da sua função rende mais (tuning.ts DRILL). */
export function drillPart(state: PlayerCareerState, id: string): PlayerCareerState {
  if (!tacticById(id) || !canDrillPart(state)) return state;
  const book = playbookOf(state);
  const key = partKey(state.role, id);
  return withBook(state, { ...book, part: { ...book.part, [key]: cap((book.part[key] ?? 0) + IGL_STUDY) }, drill: `${state.role}:${trainingWindowOf(state)}` });
}

/** Quem faz o veto: só o IGL com confiança alta do coach. Em qualquer outro caso é o coach (sem tela de escolha). */
export const canVetoMaps = (state: PlayerCareerState): boolean =>
  state.role === 'igl' && Boolean(careerCoachOf(state)) && lifeOf(state).coachTrust >= VETO_TRUST;

export const canSwapTactic = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  return Boolean(window && state.status === 'ACTIVE' && state.playbook?.swapped !== window);
};

export interface SwapOutcome { state: PlayerCareerState; result: 'trocada' | 'recusada' | 'fechada' }

/** A vez da semana de mexer no caderno, para uma jogada ou para um mapa. O IGL troca direto; nas outras funções você
 *  sugere e a confiança do coach decide. Sem coach (lan house), a galera topa. Recusa também gasta a vez da semana. */
function swapWeek(state: PlayerCareerState, change: (state: PlayerCareerState) => PlayerCareerState): SwapOutcome {
  if (!canSwapTactic(state)) return { state, result: 'fechada' };
  const spent = withBook(state, { ...playbookOf(state), swapped: trainingWindowOf(state)! });
  const accepted = state.role === 'igl' || !careerCoachOf(state) || lifeOf(state).coachTrust >= SWAP_TRUST;
  return accepted ? { state: change(spent), result: 'trocada' } : { state: spent, result: 'recusada' };
}

/** Trocar uma tática por uma versão nova: ela volta a "nova". */
export const swapTactic = (state: PlayerCareerState, id: string): SwapOutcome =>
  tacticById(id) ? swapWeek(state, (next) => withBook(next, edit(playbookOf(next), id, redone))) : { state, result: 'fechada' };

/** O treino do mapa depois de refazer tudo nele. */
export const mapAfterSwap = (state: PlayerCareerState, map: MapId): number => Math.max(0, (state.mapTraining?.[map] ?? 0) - MAP_SWAP_DROP);

/** Trocar o mapa inteiro: as 7 jogadas ganham versão nova, sem a marca de manjada e com o placar zerado. O time já sabe
 *  jogar o mapa, então cada uma desce um nível (em vez de voltar do zero) e o entrosamento no mapa cai. */
export function swapMap(state: PlayerCareerState, map: MapId): SwapOutcome {
  const all = tacticsOf(map);
  if (!all.length || !careerPool(state).maps.includes(map)) return { state, result: 'fechada' };
  return swapWeek(state, (next) => {
    const book = all.reduce((current, tactic) => edit(current, tactic.id, renewed), playbookOf(next));
    return { ...withBook(next, book), ...(next.mapTraining?.[map] ? { mapTraining: { ...next.mapTraining, [map]: mapAfterSwap(next, map) } } : {}) };
  });
}

/** Carta "Mudar o playbook": refaz as 2 jogadas que os rivais mais conhecem (as manjadas, depois as mais usadas). */
export function changePlaybook(state: PlayerCareerState): { state: PlayerCareerState; changed: Tactic[] } {
  let book = playbookOf(state);
  const { maps } = careerPool(state);
  const order = shuffled(TACTICS.filter((tactic) => maps.includes(tactic.map)), `${state.seed}:playbook-card:${trainingWindowOf(state)}`)
    .map((tactic) => ({ tactic, burned: isBurned(state, tactic.id, book) ? 1 : 0, uses: book.tactics[tactic.id]?.uses ?? 0, p: book.tactics[tactic.id]?.p ?? 0 }))
    .sort((a, b) => b.burned - a.burned || b.uses - a.uses || b.p - a.p);
  const changed = order.slice(0, 2).map((item) => item.tactic);
  for (const tactic of changed) book = edit(book, tactic.id, redone);
  return { state: withBook(state, book), changed };
}

/** Carta "Estudar as demos deles": nesta semana a aba mostra o que os rivais mais fazem, e vocês acham como tirar a
 *  marca de uma jogada manjada (a de mais domínio). */
export function studyDemos(state: PlayerCareerState): { state: PlayerCareerState; freed: Tactic | null } {
  let book = playbookOf(state);
  const marked = Object.entries(book.tactics)
    .filter(([, record]) => record.hot !== undefined && playedCount(state) - record.hot < BURN_REST)
    .sort((a, b) => b[1].p - a[1].p)[0];
  if (marked) book = edit(book, marked[0], ({ hot: _hot, run: _run, ...record }) => record);
  return { state: withBook(state, { ...book, demos: trainingWindowOf(state) ?? undefined }), freed: marked ? tacticById(marked[0]) : null };
}

/** Vocês viram as demos dos rivais para o próximo campeonato? */
export const sawDemos = (state: PlayerCareerState): boolean => {
  const window = trainingWindowOf(state);
  return Boolean(window && state.playbook?.demos === window);
};

/** A jogada preferida de um rival num mapa e lado, fixa pela carreira, pelo time e pela temporada. */
export const rivalFavorite = (state: Pick<PlayerCareerState, 'seed' | 'seasonNumber'>, orgId: string, map: MapId, side: TacticSide): Tactic | null =>
  shuffled(tacticsOf(map, side), `${state.seed}:rival-playbook:${orgId}:${state.seasonNumber}:${map}:${side}`)[0] ?? null;

/** O que você decorou quando jogava neste time: leitura extra contra ele. */
export const knownFrom = (state: PlayerCareerState, orgId: string): Tactic[] =>
  (playbookOf(state).known?.[orgId] ?? []).flatMap((id) => tacticById(id) ?? []);

/** Uma tática como o seu time a tem hoje. */
export interface TacticView {
  tactic: Tactic;
  /** A parte da função pedida, nas 3 línguas. */
  part: Localized;
  /** Domínio do time, e o quanto você estudou essa parte. */
  level: TacticLevel;
  partLevel: TacticLevel;
  points: number;
  partPoints: number;
  uses: number;
  wins: number;
  burned: boolean;
}

export function tacticView(state: PlayerCareerState, tactic: Tactic, role: PlayerRole = state.role, book = playbookOf(state)): TacticView {
  const record = book.tactics[tactic.id];
  const mine = partPoints(book, role, tactic.id);
  const points = record?.p ?? 0;
  return {
    tactic, part: tactic.parts[role], level: levelOfPoints(points), partLevel: levelOfPoints(mine), points, partPoints: mine,
    uses: record?.uses ?? 0, wins: record?.wins ?? 0, burned: isBurned(state, tactic.id, book)
  };
}

/** Quanto cada nível pesa na escolha da call, e quanto sobra do peso quando está manjada. */
const CALL_WEIGHT: Record<TacticLevel, number> = { nova: 1, treinada: 2, decorada: 3 };
const BURNED_WEIGHT = 0.25;

/**
 * A integração com o round: que tática o time chama neste mapa e lado, e a parte de quem joga nesta função. O mesmo
 * `salt` (a chave do round) dá sempre a mesma call; sem ele, é a preferida do time. `tacticId` é para quando o IGL
 * escolheu. Mapa sem táticas escritas: null.
 */
export function tacticCall(state: PlayerCareerState, map: MapId, side: TacticSide, role: PlayerRole = state.role, options: { salt?: string; tacticId?: string } = {}): TacticView | null {
  const book = playbookOf(state);
  const views = shuffled(tacticsOf(map, side), `${state.seed}:playbook-order:${state.orgId}:${map}:${side}`).map((tactic) => tacticView(state, tactic, role, book));
  if (!views.length) return null;
  const chosen = options.tacticId ? views.find((view) => view.tactic.id === options.tacticId) : null;
  if (chosen) return chosen;
  const weighted = views.map((view) => ({ view, weight: CALL_WEIGHT[view.level] * (view.burned ? BURNED_WEIGHT : 1) }));
  if (options.salt === undefined) return weighted.reduce((best, item) => (item.weight > best.weight ? item : best)).view;
  let roll = createSeededRng(`${state.seed}:playbook-call:${map}:${side}:${options.salt}`)() * weighted.reduce((sum, item) => sum + item.weight, 0);
  for (const item of weighted) {
    roll -= item.weight;
    if (roll < 0) return item.view;
  }
  return weighted.at(-1)!.view;
}

/** Quantas vezes sair da call nas últimas escolhas até o time cansar. */
const SOLO_LIMIT = 3;
const SOLO_WINDOW = 12;

/** O que fica depois de uma escolha de tática. Sair da call e ganhar rende moral com o coach; perder custa mais. Sair
 *  sempre cansa os parceiros. `line` é o recado da tela: o que mudou, sem fala. */
export function afterTacticChoice(state: PlayerCareerState, situationId: string, choice: number, won: boolean): { state: PlayerCareerState; line: string | null } {
  if (tacticChoice(situationId, choice) !== 'saiu') return { state, line: null };
  const life = lifeOf(state);
  const coach = careerCoachOf(state) && state.role !== 'igl';
  let next = coach ? { ...state, life: { ...life, coachTrust: Math.max(0, Math.min(100, life.coachTrust + (won ? 1 : -2))) } } : state;
  // As escolhas já guardadas (a de agora entra depois).
  const solo = (state.calls?.habits ?? []).slice(-SOLO_WINDOW).filter((line) => /\|(sozinho|atras)$/.test(line)).length + 1;
  const tired = solo >= SOLO_LIMIT && !won;
  if (tired) next = { ...next, relationships: { ...next.relationships, ...Object.fromEntries(matesOf(state).map((mate) => [mate.player.id, Math.max(0, relationshipOf(state, mate.player.id) - 1)])) } };
  const line = tired ? 'Você tem saído muito da call, e o time sentiu.' : !coach ? null : won ? 'O coach gostou da iniciativa.' : 'O coach cobrou a saída da call.';
  return { state: next, line };
}

const sideOf = (side: MapSide): TacticSide => (side === 't' ? 'tr' : 'ct');

/** O caderno para a mesa do mapa (midround/desk.ts): lê sempre a carreira de agora e grava cada uso. */
export function tacticBookOf(read: () => PlayerCareerState, write: (next: PlayerCareerState) => void): TacticBook {
  return {
    views: (map, side) => tacticsOf(map, sideOf(side)).map((tactic) => tacticView(read(), tactic)),
    call: (map, side, salt, id) => tacticCall(read(), map, sideOf(side), read().role, { ...(salt ? { salt } : {}), ...(id ? { tacticId: id } : {}) }),
    used: (id, won, match, round) => write(registerTacticUse(read(), id, won, match, round)),
    knows: (rivalId) => knownFrom(read(), rivalId).length > 0
  };
}

/** Quanto falta para o próximo nível, em frase curta (o recado da semana, que é só em português). */
export function progressLine(points: number): string {
  const level = levelOfPoints(points);
  if (level === 'decorada') return 'decorada';
  const target = level === 'nova' ? TRAINED_AT : MASTERED_AT;
  const left = Math.ceil(target - points);
  return `${level}, falta${left > 1 ? 'm' : ''} ${left} treino${left > 1 ? 's' : ''} para ${level === 'nova' ? 'treinada' : 'decorada'}`;
}
