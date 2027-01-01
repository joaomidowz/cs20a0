// src/lib/game/playerCareer/diary.ts
// O diário do mundo: o que aconteceu fora das partidas em cada mês desta carreira (lesão, banco, fase, coach demitido, boato,
// troca de julho). Mora no save, só cresce e nunca é refeito: o mundo joga um mês, living.ts anota, e o mês seguinte já lê
// a anotação. Aqui ficam o formato e a leitura; quem sorteia é living.ts.
import { memberCatalogOverall, memberNick, type SceneOrg, type SceneRosterMember } from './data';
import { createSeededRng } from '../simulation';
import { openShirts } from './shirts';
import { benchIn, freeAgentsIn, registerMidYear, registerShirts, type MidMove } from './world';

/** Fica fora (outro joga no lugar): lesao, banco, pausa, visto. Mexe no rendimento: alta, baixa, funcao, deslumbre, briga,
 *  atraso, polemica. `volta`: saiu da fase ruim antes da hora. `risco`, `alivio` e `coach`: o cargo em risco, salvo e perdido. `boato` e `fim`: o boato e o
 *  desfecho dele. `troca` e `retorno`: a janela de julho. As organizações (orgLife.ts): `crise` e `firme`, o futuro do time em
 *  dúvida e o alívio; `acaba`, a organização sai e os cinco seguem com nome provisório; `compra`, outra fica com eles; `desfaz`,
 *  ninguém comprou e cada um vai para o mercado; `posto`, a posição no fim do ano (só memória, não vira notícia). Os altos e
 *  baixos do time inteiro (tides.ts): `forte` e `queda`, a fase do trimestre (`y` 1: foi o desgaste de ganhar demais); `lido`,
 *  quanto os rivais já estudaram o time; `reinventa`, o time mudou o jogo e o estudo dos outros recomeça. */
export type DiaryKind =
  | 'lesao' | 'banco' | 'pausa' | 'visto' | 'alta' | 'baixa' | 'funcao' | 'deslumbre' | 'briga' | 'atraso' | 'polemica' | 'volta'
  | 'risco' | 'alivio' | 'coach' | 'boato' | 'fim' | 'troca' | 'retorno'
  | 'crise' | 'firme' | 'acaba' | 'compra' | 'desfaz' | 'posto'
  | 'forte' | 'queda' | 'lido' | 'reinventa';
/** De que é o boato: uma troca, o cargo do coach, alguém indo para o banco, ou você. */
export type RumourKind = 'troca' | 'coach' | 'banco' | 'voce';

/** Uma anotação. Os nomes são curtos porque ela vai para o save. */
export interface DiaryEntry {
  /** Temporada e mês em que aconteceu (vale para os campeonatos do mês seguinte em diante). */
  s: number;
  m: number;
  k: DiaryKind;
  /** O time. */
  o?: string;
  /** De quem é: o nick do jogador ou o nome do coach. */
  n?: string;
  /** Quem entra: quem cobre a vaga, o coach novo, quem veio na troca ou o nome novo do time. */
  w?: string;
  /** O time de destino. Na `compra`, o id de catálogo de quem é o escudo (sem ele, o escudo é gerado). */
  t?: string;
  /** Último mês em que vale (diaryAt). */
  u?: number;
  /** Quanto muda o overall de quem joga enquanto vale. */
  p?: number;
  /** De que é o boato. */
  b?: RumourKind;
  /** No boato, se ele é verdade; no desfecho, se foi confirmado. */
  y?: 0 | 1;
  /** Coach novo: a idade, e se é ex-jogador ('ex'), estava sem time ('livre') ou é nome novo ('novo'). No desfecho do boato de banco, 'saiu': mudou de time antes. */
  a?: number;
  /** Nas organizações: 'base' (acabou junto com o time principal), 'elenco' (um time que já existia comprou os cinco), 'vendeu'
   *  (a vaga que esse time deixou) e 'volta' (uma que tinha acabado nesta carreira). */
  f?: 'ex' | 'livre' | 'novo' | 'saiu' | 'base' | 'elenco' | 'vendeu' | 'volta' | 'real';
}
export interface WorldDiary {
  /** Até que mês o mundo já foi anotado (diaryAt). */
  upTo: number;
  log: DiaryEntry[];
}

/** O nome de cada mês no meio de uma frase. */
export const MONTH_WORDS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Um mês da carreira num número só: a ordem dos meses é a ordem dos números. */
export const diaryAt = (season: number, month: number): number => season * 12 + month;
export const seasonOfAt = (at: number): number => Math.floor((at - 1) / 12);
export const monthOfAt = (at: number): number => ((at - 1) % 12) + 1;
export const entryAt = (entry: DiaryEntry): number => diaryAt(entry.s, entry.m);

export const ABSENCES: ReadonlySet<DiaryKind> = new Set<DiaryKind>(['lesao', 'banco', 'pausa', 'visto']);
export const SLUMPS: ReadonlySet<DiaryKind> = new Set<DiaryKind>(['baixa', 'funcao', 'deslumbre', 'briga', 'atraso', 'polemica']);
export const isPhase = (kind: DiaryKind): boolean => kind === 'alta' || SLUMPS.has(kind);

const NONE: DiaryEntry[] = [];
const diaries = new Map<string, DiaryEntry[]>();
/** O diário registrado desta carreira (a página registra a cada mudança do save, junto das travas do mundo). */
export const diaryOf = (seed: string): DiaryEntry[] => diaries.get(seed) ?? NONE;

const midMoveOf = (entry: DiaryEntry): MidMove => ({ season: entry.s, nick: entry.n!, fromId: entry.k === 'retorno' ? null : entry.o!, toId: entry.t!, with: entry.w! });
/** O boato certo do fim do ano: a troca que a virada seguinte tenta primeiro. */
const isWish = (entry: DiaryEntry) => entry.k === 'boato' && entry.b === 'troca' && entry.y === 1 && entry.m > 7;

/** Registra o diário do save: as trocas de julho e os boatos certos mudam os elencos do mundo. Repetir é de graça. */
export function registerDiary(seed: string, log: DiaryEntry[] = NONE): void {
  openShirts(seed);
  if (diaryOf(seed) === log) return;
  if (log.length) diaries.set(seed, log);
  else diaries.delete(seed);
  registerMidYear(seed,
    log.filter((entry) => entry.k === 'troca' || entry.k === 'retorno').map(midMoveOf),
    log.filter(isWish).map((entry) => ({ ...midMoveOf(entry), season: entry.s + 1, ...(entry.f === 'real' ? { real: true } : {}) })));
  registerShirts(seed,
    log.filter((entry) => entry.k === 'acaba' || entry.k === 'compra' || entry.k === 'desfaz').map((entry) => ({ orgId: entry.o!, at: entryAt(entry), name: entry.w!, ...(entry.t ? { logo: entry.t } : {}) })),
    log.filter((entry) => entry.k === 'desfaz').map((entry) => ({ season: entry.s + 1, orgId: entry.o! })));
}

/** O que vale num mês: por jogador (nick em minúsculas) e por time. */
export interface LivingNow { players: Map<string, DiaryEntry>; orgs: Map<string, DiaryEntry> }
const nowCache = new WeakMap<DiaryEntry[], Map<number, LivingNow>>();
/** O que está valendo no mês `at`: o que foi anotado antes dele e ainda não acabou. */
export function livingAt(log: DiaryEntry[], at: number): LivingNow {
  const known = nowCache.get(log) ?? new Map<number, LivingNow>();
  nowCache.set(log, known);
  const cached = known.get(at);
  if (cached) return cached;
  const now = readLiving(log, at);
  known.set(at, now);
  return now;
}

/** A mesma leitura sem guardar nada: para a lista do mês que ainda está sendo escrito (living.ts). */
export function readLiving(log: ReadonlyArray<DiaryEntry>, at: number): LivingNow {
  const now: LivingNow = { players: new Map(), orgs: new Map() };
  for (const entry of log) {
    if (entryAt(entry) >= at) continue;
    if (entry.k === 'volta') now.players.delete(entry.n!.toLowerCase());
    if (entry.u === undefined || entry.u < at) continue;
    if (entry.k === 'coach') now.orgs.set(entry.o!, entry);
    else if (entry.n && (ABSENCES.has(entry.k) || isPhase(entry.k))) now.players.set(entry.n.toLowerCase(), entry);
  }
  return now;
}

const overallOf = (member: SceneRosterMember, org: SceneOrg) => member.overall ?? memberCatalogOverall(member) ?? org.power ?? 70;
const shifted = (member: SceneRosterMember, org: SceneOrg, by: number): SceneRosterMember => ({ ...member, overall: Math.max(40, Math.min(99, overallOf(member, org) + by)) });

/** Quem pode cobrir a vaga: do banco do time ou sem time, na mesma função. */
export function coverOptions(seed: string, season: number, orgId: string): SceneRosterMember[] {
  return [...benchIn(seed, season, orgId), ...freeAgentsIn(seed, season)].map((entry) => entry.member);
}

/** O time como ele entra em quadra no mês: quem está fora dá lugar a quem cobre, e a fase de cada um mexe no overall. */
export function fieldOrg(seed: string, season: number, month: number, org: SceneOrg): SceneOrg {
  const now = livingAt(diaryOf(seed), diaryAt(season, month));
  const team = now.orgs.get(org.id)?.p ?? 0;
  if (!team && !org.roster.some((member) => now.players.has(memberNick(member).toLowerCase()))) return org;
  const nicks = new Set(org.roster.map((member) => memberNick(member).toLowerCase()));
  const roster = org.roster.map((member) => {
    const entry = now.players.get(memberNick(member).toLowerCase());
    const by = team + (entry?.p ?? 0);
    if (entry?.w && ABSENCES.has(entry.k) && !member.careerMade && !nicks.has(entry.w.toLowerCase())) {
      const cover = coverOptions(seed, season, org.id).find((option) => memberNick(option).toLowerCase() === entry.w!.toLowerCase());
      // Quem cobre joga na posição de quem saiu.
      if (cover) return shifted({ ...cover, roles: member.roles }, org, team);
    }
    return by ? shifted(member, org, by) : member;
  });
  return { ...org, roster };
}

/** Um sorteio do diário, fixo pela carreira, pelo mês e pelo assunto (um assunto novo não muda o sorteio dos outros). */
export const diaryRng = (seed: string, season: number, month: number, topic: string) => createSeededRng(`${seed}:diario:${season}:${month}:${topic}`);
