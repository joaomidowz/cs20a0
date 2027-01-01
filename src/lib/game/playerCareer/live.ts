// src/lib/game/playerCareer/live.ts
// A ponte entre a Carreira de Jogador e o motor de Major do jogo: cada campeonato é um evento de 8 no engine
// real (série a série, mapa a mapa, round a round — o mesmo do modo manager), com elencos da cena real
// convertidos pra entidades do motor. No ROUND DECISIVO do mapa (match point/prorrogação) a simulação PARA e a
// decisão vem pra VOCÊ: uma situação da matriz da sua função (decisions.ts), 3 alternativas — o edge inclina a
// probabilidade e o RNG do motor decide o round.
// Números de gameplay dos rivais são DERIVADOS da faixa do nível (mecânica, como no mundo gerado); identidade
// (nick/país/nascimento) vem da coleta real e nunca é inventada.
import {
  advanceCampaignMajor,
  applyCampaignVeto,
  autoDecideCampaign,
  campaignPlayedSeries,
  createCampaignMajor, restoreCampaignSeries,
  currentCampaignSeries,
  pendingCampaignDecision,
  stepCampaignSeries,
  type CampaignMajorState
} from '../campaign-major';
import type { LiveSeriesState } from '../online/live-series';
import { requestTimeout, type MapState } from '../rounds';
import type { ClutchProfile, ClutchSituation, ReadQuality } from './decisions';
import type { CoachTip } from './midround/coachTalk';
import { CareerDesk, startsHalf, type DeskMoment } from './midround/desk';
import { ranking, plainProfile, type CallProfile, type PlayType } from './midround/odds';
import type { PlayEffect } from './midround/plays';
import { pauseAfterFor, pauseHabitOf } from './midround/pause';
import { callProfileOf } from './midround/profile';
import { gunName, verdictLine, whatHappened } from './midround/story';
import type { TacticBook } from './midround/tactics';
import type { Timing } from './midround/timing';
import { MAP_NAMES } from '../maps';
import { comebackOf, comebackWeight } from './broadcast';
import { duelsOf, eventFactsOf, packStats, type EventFacts, type PackedStats } from './eventStats';
import type { MapId, ClutchIntent, HistoricalTeam, Language, MajorTournament, OrgStyle, Player, PlayerRunStats, RoundDetail, SelectedPlayer, SeriesResult, TeamSide } from '../types';
import { createRunStats } from '../runStats';
import { aggregatePlayerLines, computeMajorAwards, fieldRatingBaseline } from '../majorAwards';
import { toResult } from '../online/tournament-engine';
import { calculateHistoricalTeamPower, createSeededRng, orientSeriesToTeam } from '../simulation';
import { sceneFor, teamNameOf } from './startScene';
import { orgIn } from './world';
import { canonicalOrgId, circuitClock, worldEventByKey, worldEventOfEntry, worldFieldOf } from './circuit';
import { QUALIFIER_FORMAT, asQualifierResult, entryKind, qualifierField, userQualifierRegion } from './qualifiers';
import { rankOrderAt } from './ranking';
import { regionOf, type Region, hasThirdPlace } from './calendar';
import { npcLanguagePenalty } from './language';
import { randomNick } from './extraTeams';
import { applyCareerMapProfiles } from './careerMaps';
import { memberCatalogOverall, memberNick, ORG_BASE_POWER, orgLanguage, rosterBySlot, sceneOrgById, type SceneOrg } from './data';
import type { BracketLine, CalendarEntry, EventMvp, EventPlays, PlayerCareerState, PlayerRole, PlayHighlight, TournamentResult } from './engine';
import { levelIn, orgOf } from './engine';
import { careerMonth, careerPool } from './mapRotation';
import { arcPowerOf, eventArcOf, type EventArc } from './form';
import { orgBondPower } from './cohesion';
import { COMEBACK_LIFT_MAP, COMEBACK_LIFT_SERIES, MAJOR_WEIGHT, MAX_COMEBACK_LIFT } from './tuning';
// Ciclo deliberado (só em nível de função): o squad é a fonte única dos parceiros (com sinergia).
import { coachOfOrg } from './coaches';
import { fieldOrg } from './diary';
import { catchUpDiary } from './living';
import { careerCoachOf, matesOf, myPlayerOf, realArrival } from './squad';
import { packMatch } from './matchSheet';
import { DUO_EDGE, duoOf } from './friends';
import { dayTuner, type DayLog } from './dayEvents';
import { averagesOf, underdogTo } from './push';
import { RIVAL_DRAW_CHANCE, rivalOrgsMet } from './rivals';
import { tidePower } from './tides';
import { zebraActive, zebraPower } from './zebra';

/** Mesmo formato de evento da carreira manager: 8 times, tudo BO3. */
export const SCENE_EVENT_FORMAT = { quarterfinal: 3, semifinal: 3, final: 3 } as const;
/** Faixa do motor por nível de time. A Elite do Tier S (0) entra como 'S'; sem a chave, caía em 'underdog' fora do Major. */
const ENGINE_TIER: Record<number, string> = { 0: 'S', 1: 'contender', 2: 'contender', 3: 'playoff-team', 4: 'dangerous-underdog', 5: 'underdog' };
export const SLOTS: PlayerRole[] = ['igl', 'awper', 'entry', 'lurker', 'support'];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const ROLE_SHAPE: Record<PlayerRole, Partial<Record<'firepower' | 'clutch' | 'entry' | 'awp' | 'support' | 'igl' | 'experience' | 'consistency' | 'mental', number>>> = {
  awper: { awp: 14, firepower: 4, clutch: 5, igl: -10, support: -8, entry: -6 },
  rifler: { firepower: 6, consistency: 6, clutch: 2, igl: -3, awp: -6 },
  entry: { entry: 13, firepower: 8, igl: -8, awp: -10, support: -4, clutch: -3 },
  igl: { igl: 13, support: 5, mental: 8, experience: 6, firepower: -6, entry: -4, awp: -12 },
  lurker: { clutch: 12, firepower: 7, consistency: 5, igl: -6, support: -4, awp: -8 },
  support: { support: 13, igl: 4, mental: 4, entry: -6, awp: -8, firepower: -4 }
};

/** Um jogador do motor: overall + 9 atributos moldados pela função, determinístico por seed. */
export function enginePlayer(id: string, nick: string, overall: number, role: PlayerRole, rng: () => number): Player {
  const shape = ROLE_SHAPE[role];
  const noise = () => Math.round((rng() - 0.5) * 6);
  const attr = (key: keyof typeof shape) => clamp(overall + (shape[key] ?? 0) + noise(), 40, 99);
  return {
    id, nickname: nick, baseId: id, teamId: null, year: null,
    role, eligibleSlotRoles: [role], overall, rarity: 'rare',
    firepower: attr('firepower'), clutch: attr('clutch'), entry: attr('entry'), awp: attr('awp'),
    support: attr('support'), igl: attr('igl'), experience: clamp(overall - 4 + noise(), 40, 99),
    consistency: attr('consistency'), mental: attr('mental')
  };
}

/** Elenco do motor de uma org da cena: nicks REAIS onde a coleta trouxe, força derivada da faixa do nível. */
export function sceneOrgEnginePlayers(org: SceneOrg, seasonKey: string): Player[] {
  const rng = createSeededRng(`${seasonKey}:org:${org.id}`);
  // Base pelo ranking real (Vitality acima de Passion UA); sem ranking, a faixa do nível.
  const base = org.power ?? ORG_BASE_POWER[org.level] ?? 60;
  // Cada nick na posição da função real dele (ZywOo no AWP, apEX no IGL), não na ordem do elenco.
  const bySlot = rosterBySlot(org, SLOTS);
  // Elenco misto com inglês fraco se comunica pior: −1 de força para todos.
  const commsPenalty = npcLanguagePenalty(org.roster, orgLanguage(org));
  return SLOTS.map((role, index) => {
    const member = bySlot[index];
    const nick = member ? memberNick(member) : `${org.name} ${index + 1}`;
    const noise = Math.round((rng() - 0.5) * 8);
    // Quem está no catálogo joga perto do overall real dele (60% real, 40% a base do time); no mundo da carreira o
    // overall é o da temporada (o jovem cresce, o veterano cai).
    const real = member ? member.overall ?? memberCatalogOverall(member) : null;
    // Na temporada 1 a força do time (ranking real) puxa 40% da carta; com o mundo andando, o que vale é o jogador de
    // hoje (o peso do time cai até 15%): veterano de time forte não fica inflado pela força dos colegas.
    const season = org.season ?? 1;
    const teamWeight = Math.max(0.15, 0.4 - (season - 1) * 0.05);
    const overall = clamp((real !== null ? Math.round(real * (1 - teamWeight) + base * teamWeight) : Math.round(base) + noise) - commsPenalty, 40, 99);
    const player = enginePlayer(`${org.id}:${role}`, nick, overall, role, rng);
    // baseId do catálogo (ou o nick) para a foto licenciada aparecer na carta.
    return member && !member.generated ? { ...player, baseId: member.catalogBaseId ?? nick.toLowerCase() } : player;
  });
}

/** O time da cena no formato do motor; `level` é o nível de hoje (currentLevelOf). Sem ele, o do objeto. */
export function sceneOrgToEngineTeam(org: SceneOrg, players: Player[], level: number = org.level): HistoricalTeam {
  const preview = Math.round(players.reduce((sum, player) => sum + (player.overall ?? 60), 0) / Math.max(1, players.length));
  return { id: org.id, name: org.name, year: null, players: players.map((player) => player.id), tier: ENGINE_TIER[level] ?? 'underdog', teamPowerPreview: preview, style: null };
}

/** O time do jogador criado: sua carta (com bônus de treino) + os 4 parceiros com sinergia aplicada. */
export function userEnginePlayers(state: PlayerCareerState): Player[] {
  // No banco: o substituto joga na sua função, um pouco abaixo do seu nível.
  if ((state.benchedEvents ?? 0) > 0) {
    const rng = createSeededRng(`${state.seed}:sub:${state.seasonNumber}`);
    const target = Math.max(45, state.overall - 2);
    // De preferência um real sem time dessa função e desse nível.
    const real = realArrival(state, state.role, target);
    const sub = enginePlayer(`${state.seed}:sub`, real?.nick ?? randomNick(`${state.seed}:sub:${state.seasonNumber}`), real?.overall ?? target, state.role, rng);
    return [sub, ...matesOf(state).map((mate) => mate.player)];
  }
  return [myPlayerOf(state), ...matesOf(state).map((mate) => mate.player)];
}

export function lineupOf(players: Player[]): SelectedPlayer[] {
  return players.map((player) => ({ playerId: player.id, selectedSlotRole: (player.role ?? 'support') as SelectedPlayer['selectedSlotRole'] }));
}

export interface SceneEventField {
  campaign: CampaignMajorState;
  userPlayers: Player[];
}

/** Os 7 rivais de um campeonato (orgs reais do nível ±1) e seus elencos — sorteio por seed, então a chave é
 *  a mesma antes de jogar (detalhe do calendário) e na hora de jogar (startSceneEvent). */
export type MajorStageKey = 'stage1' | 'stage2' | 'stage3';
export const NEXT_STAGE: Record<MajorStageKey, MajorStageKey | null> = { stage1: 'stage2', stage2: 'stage3', stage3: null };
export const STAGE_NAME: Record<MajorStageKey, string> = { stage1: 'Stage 1', stage2: 'Stage 2', stage3: 'Stage 3' };

export interface EventSetup {
  /** Fase suíça de 16 antes (ou no lugar) do mata-mata. */
  swiss: boolean;
  /** Stage 1/2 do Major: só a suíça (3 vitórias avança, 3 derrotas cai). */
  swissOnly: boolean;
  opponents: number;
  /** Faixa da pirâmide de onde vêm os rivais. */
  levels: [number, number];
  finalBestOf: 3 | 5;
  stage: MajorStageKey | null;
}

/** Como o campeonato é disputado: mata-mata de 8, suíça de 16 ou o stage do Major. */
export function eventSetup(state: PlayerCareerState, eventIndex: number, stage: MajorStageKey | null = null): EventSetup {
  const entry = state.calendar?.[eventIndex];
  const level = orgOf(state.orgId, state).level;
  if (entry?.format === 'major') {
    // Um campeonato só com os 3 stages (o motor roda Stage 1, 2 e 3 e os playoffs); `stage` é onde você entra.
    const current = stage ?? 'stage3';
    const levels: [number, number] = current === 'stage3' ? [0, 1] : current === 'stage2' ? [1, 2] : [2, 3];
    return { swiss: true, swissOnly: false, opponents: 15, levels, finalBestOf: 5, stage: current };
  }
  if (entry?.format === 'swiss16') return { swiss: true, swissOnly: false, opponents: 15, levels: [level - 1, level + 1], finalBestOf: entry.finalBestOf ?? 5, stage: null };
  return { swiss: false, swissOnly: false, opponents: 7, levels: [level - 1, level + 1], finalBestOf: entry?.finalBestOf ?? 3, stage: null };
}

/** O adversário como ele chega no campeonato: o elenco do mês, com quem está fora e a fase de cada um (diary.ts). */
export const rivalOrgOf = (state: PlayerCareerState, org: SceneOrg, eventIndex: number): SceneOrg =>
  fieldOrg(state.seed, state.seasonNumber, state.calendar?.[eventIndex]?.month ?? careerMonth(state), orgIn(state.seed, state.seasonNumber, org.id, state.realYear && state.seasonNumber === 1 ? state.calendar?.[eventIndex]?.month : undefined) ?? org);

export function sceneEventOpponents(state: PlayerCareerState, eventIndex: number, stage: MajorStageKey | null = null) {
  const setup = eventSetup(state, eventIndex, stage);
  const seed = `${state.seed}:event:${state.seasonNumber}:${eventIndex}${stage ? `:${stage}` : ''}`;
  const rng = createSeededRng(`${seed}:field`);
  // Quanto do campo é da sua região: lan house e tier C só região; tier B maioria; tier A regional meio a meio;
  // elite internacional e Major, o mundo todo.
  const entry = state.calendar?.[eventIndex];
  const userLevel = orgOf(state.orgId, state).level;
  const share = entry?.format === 'major' ? 0
    : userLevel >= 4 ? 1
    : userLevel === 3 ? 0.7
    : userLevel === 2 ? 0.5
    : 0;
  const home = userRegion(state);
  const regional = Math.round(setup.opponents * share);
  const inBand = (low: number, high: number, local: boolean | null) => sceneFor(state.seed, state.seasonNumber).orgs.filter((org) =>
    org.id !== state.orgId && levelIn(state, org) >= low && levelIn(state, org) <= high && (local === null || (org.region === home) === local));
  // Rivais da faixa do evento; se faltar gente (Tier S tem 8 times), abre a faixa um degrau por vez.
  const widen = (local: boolean | null, needed: number) => {
    let [low, high] = setup.levels;
    let pool = inBand(low, high, local);
    while (pool.length < needed && (low > 0 || high < 4)) {
      low = Math.max(0, low - 1);
      high = Math.min(4, high + 1);
      pool = inBand(low, high, local);
    }
    return pool;
  };
  const picked: SceneOrg[] = [];
  const rostersOf = () => new Map(picked.map((org) => [org.id, sceneOrgEnginePlayers(rivalOrgOf(state, org, eventIndex), seed)]));
  // Major: cada stage pelo ranking, como no real (o top 8 só entra no Stage 3).
  if (entry?.format === 'major' && setup.stage) {
    picked.push(...majorStageField(state, setup.stage, rng, eventIndex));
    return { seed, picked, rosters: rostersOf() };
  }
  // Qualificatória: você e os 7 melhores da sua região que não foram convidados para o campeonato grande.
  const qualifierOf = entry && entryKind(entry) === 'qualifier' && entry.qualifiesFor ? worldEventByKey(state, entry.qualifiesFor) : null;
  if (qualifierOf) {
    const me = canonicalOrgId(state.orgId);
    for (const orgId of qualifierField(state, qualifierOf, userQualifierRegion(state), true)) {
      const org = orgId === me ? undefined : sceneOrgById.get(orgId);
      if (org) picked.push(org);
    }
    return { seed, picked, rosters: rostersOf() };
  }
  // Campeonato do circuito mundial (Tier S e Tier A): a chave é a do mundo (convites pelo ranking do mês anterior e as
  // vagas de qualificatória), o mesmo campeonato que o circuito joga quando você não está nele.
  const world = entry ? worldEventOfEntry(state, entry) : null;
  if (world) {
    const me = canonicalOrgId(state.orgId);
    for (const slot of worldFieldOf(state, world)) {
      const org = slot.orgId === me ? undefined : sceneOrgById.get(slot.orgId);
      if (org) picked.push(org);
    }
    return { seed, picked, rosters: rostersOf() };
  }
  const draw = (pool: SceneOrg[], until: number) => {
    const available = pool.filter((org) => !picked.includes(org));
    while (picked.length < until && available.length) picked.push(available.splice(Math.floor(rng() * available.length), 1)[0]);
  };
  if (regional > 0) draw(widen(true, regional), regional);
  // O resto vem de fora da região (ou de qualquer lugar, se a região não fechar a chave).
  if (share < 1) draw(widen(share > 0 ? false : null, setup.opponents - picked.length), setup.opponents);
  draw(widen(null, setup.opponents), setup.opponents);
  // Rival com placar aberto e no nível do campeonato: metade das vezes ele entra no lugar de outro. O sorteio é à parte
  // (sem rival, a chave é a de sempre) e só olha quem já te enfrentou: uma provocação de última hora não muda a chave.
  const rivalRng = createSeededRng(`${seed}:rival-draw`);
  const [low, high] = setup.levels;
  const rivals = rivalOrgsMet(state).filter((org) => org.id !== state.orgId && !picked.some((team) => team.id === org.id)
    && levelIn(state, org) >= low && levelIn(state, org) <= high && (share < 1 || org.region === home));
  if (rivals.length && picked.length && rivalRng() < RIVAL_DRAW_CHANCE) {
    picked[Math.floor(rivalRng() * picked.length)] = rivals[Math.floor(rivalRng() * rivals.length)];
  }
  // Elencos da temporada (o mundo troca jogadores entre temporadas).
  return { seed, picked, rosters: rostersOf() };
}

export interface SceneFieldTeam {
  orgId: string;
  name: string;
  level: number;
  /** Média de overall dos 5 que entram em quadra (o seu time já com a sinergia). */
  overall: number;
  isUser: boolean;
}

/** O Major do seu calendário em questão: o do índice pedido, o que está em andamento ou o próximo. */
function userMajorEntry(state: PlayerCareerState, eventIndex?: number): CalendarEntry | null {
  const calendar = state.calendar ?? [];
  if (eventIndex !== undefined) return calendar[eventIndex]?.format === 'major' ? calendar[eventIndex] : null;
  const current = state.liveEvent ? calendar[state.liveEvent.eventIndex] : undefined;
  if (current?.format === 'major') return current;
  return calendar.find((entry) => entry.format === 'major' && entry.status === 'UPCOMING') ?? null;
}

const orgsOf = (ids: string[], userOrg: string): SceneOrg[] => ids.flatMap((orgId) => {
  const org = orgId === userOrg ? undefined : sceneOrgById.get(orgId);
  return org ? [org] : [];
});

/** A chave do Major mundial do seu calendário, na ordem do ranking e sem o seu time (os convites e o stage de cada um
 *  saem dela). Sem Major no calendário, o ranking inteiro. */
export function majorRanking(state: PlayerCareerState, eventIndex?: number): SceneOrg[] {
  const entry = userMajorEntry(state, eventIndex);
  const event = entry ? worldEventOfEntry(state, entry) : null;
  const ids = event ? worldFieldOf(state, event).map((slot) => slot.orgId) : rankOrderAt(state, circuitClock(state));
  return orgsOf(ids, canonicalOrgId(state.orgId));
}

/** A sua posição na chave do Major mundial (0 = primeiro do ranking), ou -1 fora dela. */
function majorWorldPosition(state: PlayerCareerState, eventIndex?: number): number {
  const entry = userMajorEntry(state, eventIndex);
  const event = entry ? worldEventOfEntry(state, entry) : null;
  const me = canonicalOrgId(state.orgId);
  return event ? worldFieldOf(state, event).findIndex((slot) => slot.orgId === me) : -1;
}

/**
 * Os 15 rivais de cada stage do Major pela ordem da chave (8 do Stage 3, 8 do Stage 2 e 16 do Stage 1, majorSlots.ts):
 * quem entra direto naquele stage e quem pode subir do stage de baixo.
 */
const MAJOR_FIELD: Record<MajorStageKey, { direct: [number, number]; rest: [number, number] }> = {
  stage3: { direct: [0, 8], rest: [8, 24] },
  stage2: { direct: [8, 16], rest: [16, 40] },
  stage1: { direct: [16, 26], rest: [26, 64] }
};

export function majorStageField(state: PlayerCareerState, stage: MajorStageKey, rng: () => number, eventIndex?: number): SceneOrg[] {
  const ranking = majorRanking(state, eventIndex);
  const { direct, rest } = MAJOR_FIELD[stage];
  const picked = ranking.slice(direct[0], direct[1]);
  const pool = ranking.slice(rest[0], rest[1]);
  while (picked.length < 15 && pool.length) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return picked;
}

/** Os times de um campeonato para a tela de detalhe: a chave (8 ou 16) ou, no Major, os 3 stages pelo ranking. */
export function eventTeams(state: PlayerCareerState, eventIndex: number): Array<{ label: string; teams: SceneFieldTeam[] }> {
  const entry = state.calendar?.[eventIndex];
  if (entry?.format !== 'major') return [{ label: 'A chave', teams: sceneEventField(state, eventIndex) }];
  const entryStage = majorEntryStage(state, eventIndex);
  const ranking = majorRanking(state, eventIndex);
  const seed = `${state.seed}:event:${state.seasonNumber}:${eventIndex}:major`;
  const average = (org: SceneOrg) => {
    const players = sceneOrgEnginePlayers(rivalOrgOf(state, org, eventIndex), seed);
    return Math.round(players.reduce((sum, player) => sum + (player.overall ?? 60), 0) / Math.max(1, players.length));
  };
  const userOrg = orgOf(state.orgId, state);
  const me: SceneFieldTeam = { orgId: state.orgId, name: userOrg.name, level: userOrg.level, overall: Math.round(userEnginePlayers(state).reduce((sum, player) => sum + (player.overall ?? 60), 0) / 5), isUser: true };
  const groups: Array<{ stage: MajorStageKey; size: number }> = [{ stage: 'stage3', size: 8 }, { stage: 'stage2', size: 8 }, { stage: 'stage1', size: 16 }];
  let cursor = 0;
  return groups.map(({ stage, size }) => {
    const take = size - (entryStage === stage ? 1 : 0);
    const teams = ranking.slice(cursor, cursor + take).map((org) => ({ orgId: org.id, name: org.name, level: levelIn(state, org), overall: average(org), isUser: false }));
    cursor += take;
    const label = stage === 'stage3' ? 'Stage 3 · quem entra direto' : stage === 'stage2' ? 'Stage 2 · quem entra no meio' : 'Stage 1 · quem abre o Major';
    return { label, teams: (entryStage === stage ? [...teams, me] : teams).sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name)) };
  });
}

/** Quem espera direto no Stage 3. */
export const majorInvites = (state: PlayerCareerState, eventIndex?: number): SceneOrg[] => majorRanking(state, eventIndex).slice(0, 8);

/** A região do seu time (lan house: a do seu país). */
export function userRegion(state: PlayerCareerState): Region {
  const org = sceneOrgById.get(state.orgId);
  return org?.region ?? regionOf(org?.country ?? state.country);
}

/** A chave de 8 do campeonato, do mais forte pro mais fraco — o que o detalhe do calendário mostra. */
export function sceneEventField(state: PlayerCareerState, eventIndex: number, stage: MajorStageKey | null = null): SceneFieldTeam[] {
  const { picked, rosters } = sceneEventOpponents(state, eventIndex, stage);
  const average = (players: Player[]) => Math.round(players.reduce((sum, player) => sum + (player.overall ?? 60), 0) / Math.max(1, players.length));
  const userOrg = orgOf(state.orgId, state);
  const teams: SceneFieldTeam[] = [
    { orgId: state.orgId, name: userOrg.name, level: userOrg.level, overall: average(userEnginePlayers(state)), isUser: true },
    ...picked.map((org) => ({ orgId: org.id, name: org.name, level: levelIn(state, org), overall: average(rosters.get(org.id) ?? []), isUser: false }))
  ];
  return teams.sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name));
}

/** Um campeonato da temporada no motor de Major: chave de 8 com rivais reais do nível ±1. */
/** O Major inteiro pelo ranking: quantos times entram em cada stage (o seu lugar sai da conta do seu stage). */
function majorFullField(state: PlayerCareerState, eventIndex: number, seed: string) {
  const field = majorRanking(state, eventIndex);
  const inField = new Set(field.map((org) => org.id));
  const me = canonicalOrgId(state.orgId);
  // Folga: o motor às vezes derruba um gigante um stage abaixo (até 2 por stage) e repõe com o de baixo; os 5 seguintes
  // do ranking (2 no Stage 2 e 3 no Stage 1) cobrem qualquer sorteio.
  const spare = orgsOf(rankOrderAt(state, circuitClock(state)).filter((orgId) => !inField.has(orgId)), me).slice(0, 5);
  const picked = [...field, ...spare];
  const rosters = new Map(picked.map((org) => [org.id, sceneOrgEnginePlayers(rivalOrgOf(state, org, eventIndex), seed)]));
  // O stage de cada um sai da posição na chave do Major mundial: 8 no Stage 3, 8 no Stage 2, o resto
  // abre no Stage 1 (a sua vaga ocupa uma posição).
  const userPosition = majorWorldPosition(state, eventIndex);
  const tierAt = (rank: number) => {
    if (rank >= field.length) return rank - field.length < 2 ? 'contender' : 'underdog';
    const position = userPosition >= 0 && rank >= userPosition ? rank + 1 : rank;
    return position < 8 ? 'S' : position < 16 ? 'contender' : 'underdog';
  };
  return { picked, rosters, tierAt };
}

/** Força de time que vem da relação média com os parceiros: (média − 60) × 0.04, de −1.5 a +1.2. */
export function chemistryEdge(state: PlayerCareerState): number {
  const mates = matesOf(state);
  if (!mates.length) return 0;
  const average = mates.reduce((sum, mate) => sum + mate.relationship, 0) / mates.length;
  const duo = duoOf(state);
  const together = Boolean(duo && mates.some((mate) => mate.player.nickname?.toLowerCase() === duo.nick.toLowerCase()));
  return Math.max(-1.5, Math.min(1.2, (average - 60) * 0.04)) + (together ? DUO_EDGE : 0);
}

/** Quanto a forma de um campeonato muda a força de cada time (±). */
export const EVENT_FORM_SWING = 3.5;
/** Até quanto o mais forte do campeonato abre do segundo sem desconto, e quanto vale o que passar disso. */
export const SUPERTEAM_EDGE = 1.5;
export const SUPERTEAM_DAMPING = 0.35;
/** Com o seu time já o mais forte do campeonato, cada parceiro conta estes pontos a menos na força do time. Só na conta:
 *  a carta deles não muda e o seu jogador não perde nada (pedido do dono: títulos de quem treina perto de 46%). */
export const FAVORITE_MATES_OFF = 0.5;

/** Quantos Majors você já ganhou até aqui (as temporadas fechadas e o que já passou desta). */
export const majorsWon = (state: Pick<PlayerCareerState, 'history' | 'calendar'>): number =>
  state.history.flatMap((log) => log.tournaments).filter((result) => result.tier === 'Major' && result.placement === 'Campeão').length +
  (state.calendar ?? []).filter((entry) => entry.format === 'major' && entry.result?.placement === 'Campeão').length;

/** Pontos que cada parceiro conta a menos na força do time neste campeonato (só na conta, as cartas não mudam). */
export function matesOff(state: Pick<PlayerCareerState, 'history' | 'calendar'>, isMajor: boolean, favorite: boolean): number {
  const base = favorite ? FAVORITE_MATES_OFF : 0;
  if (!isMajor) return base;
  return base + Math.min(MAJOR_WEIGHT.max, (favorite ? MAJOR_WEIGHT.favorite : 0) + MAJOR_WEIGHT.title * majorsWon(state));
}

/** O mesmo jogador com alguns pontos a menos em tudo o que entra na força do time. */
const DIMMED = ['overall', 'firepower', 'clutch', 'entry', 'awp', 'support', 'igl', 'experience', 'consistency', 'mental'] as const;
const dimmed = (player: Player, points: number): Player =>
  ({ ...player, ...Object.fromEntries(DIMMED.map((key) => [key, Number(player[key] ?? 60) - points])) });

export function startSceneEvent(state: PlayerCareerState, eventIndex: number, played?: Record<string, unknown>, stage: MajorStageKey | null = null, arc: EventArc = eventArcOf(state, eventIndex)): SceneEventField {
  const field = buildSceneEvent(state, eventIndex, played, stage, arc, false);
  const saved = played ? Object.keys(played).length : 0;
  if (field.campaign.restoredSeriesIds.length >= saved) return field;
  // Save de antes da correção: ao retomar, os jogos dos outros eram refeitos com a força crua dos times e a chave podia
  // mudar no meio. Se a chave de hoje não encaixa todas as séries, vale a que guardar mais.
  const old = buildSceneEvent(state, eventIndex, played, stage, arc, true);
  return old.campaign.restoredSeriesIds.length > field.campaign.restoredSeriesIds.length ? old : field;
}

function buildSceneEvent(state: PlayerCareerState, eventIndex: number, played: Record<string, unknown> | undefined, stage: MajorStageKey | null, arc: EventArc, oldRestore: boolean): SceneEventField {
  const setup = eventSetup(state, eventIndex, stage);
  const entry = state.calendar?.[eventIndex];
  const isMajor = entry?.format === 'major' && Boolean(setup.stage);
  const regular = isMajor ? null : sceneEventOpponents(state, eventIndex, stage);
  const seed = regular?.seed ?? `${state.seed}:event:${state.seasonNumber}:${eventIndex}:major`;
  const major = isMajor ? majorFullField(state, eventIndex, seed) : null;
  const picked = major?.picked ?? regular!.picked;
  const rosters = major?.rosters ?? regular!.rosters;
  const userPlayers = userEnginePlayers(state);
  const opponents = picked.map((org, rank) => {
    const team = sceneOrgToEngineTeam(org, rosters.get(org.id)!, levelIn(state, org));
    return major ? { ...team, tier: major.tierAt(rank) } : team;
  });
  const allPlayers = [...userPlayers, ...picked.flatMap((org) => rosters.get(org.id) ?? [])];
  const pool = careerPool(state, state.year, entry?.month ?? careerMonth(state));
  const campaign = createCampaignMajor(userPlayers, 'balanced', opponents, allPlayers, seed, lineupOf(userPlayers), {
    // Suíça de 16 (mata-mata depois, final MD5) ou direto no mata-mata de 8 com a final do evento.
    // Qualificatória: quartas em MD1, semi e final em MD3.
    ...(setup.swiss ? {} : { playoffEntry: entry && entryKind(entry) === 'qualifier' ? { ...QUALIFIER_FORMAT } : { ...SCENE_EVENT_FORMAT, final: setup.finalBestOf } }),
    ...(isMajor ? { dynastyEntryStage: setup.stage! } : {}),
    ...(hasThirdPlace(entry) ? { thirdPlace: true } : {}),
    dynastyRules: 2,
    dynastyPlan: { style: 'balanced', tactic: 'standard', study: false },
    // Os 7 mapas do competitivo no mês do campeonato (mapRotation.ts).
    neutralMapPool: pool.maps,
    ...(played && oldRestore ? { played: played as never } : {})
  });
  // Cada time com o seu perfil de mapas (o seu com o treino): veto e bônus de força no mapa jogado.
  applyCareerMapProfiles(campaign, state.orgId, state.year, pool.maps, state.mapTraining ?? {}, pool.fresh);
  // O SeriesViewer pinta "seu time" pelo isUser: marca a org no engine (vale pra TODAS as séries futuras,
  // que copiam o time da org) e a série que já abriu na criação da chave.
  const organization = campaign.engine.byId.get(campaign.userTeamId);
  // O seu time com o nome da sua org em todas as telas (tabela, chave, visão do Major), não o "yourOrg" do motor.
  const userOrg = orgOf(state.orgId, state);
  const userName = userOrg.name;
  // O seu time na MESMA régua dos rivais: a força sai da conta dos times da cena (média dos jogadores, química
  // padrão, elenco completo). Antes saía da conta da Dinastia, que deixava o time do jogador 5 a 8 pontos acima de
  // um time do computador com os mesmos jogadores (FURIA com você ganhava 72% dos Tier S; sem você, uns 40%).
  const fair = calculateHistoricalTeamPower(sceneOrgToEngineTeam({ ...(userOrg as SceneOrg), id: campaign.userTeamId, name: userName }, userPlayers), allPlayers);
  // Sem estilo, como os rivais: o 'balanced' da Dinastia dava ao seu time pistol e dia ruim melhores que os deles.
  // Química do elenco: o que você constrói com os parceiros vale força de time (relação média 60 é neutra; 90 dá
  // +1.2; abaixo de 40 tira). É a alavanca que fica na sua mão, junto com as calls e o próprio overall.
  const level = { name: userName, isUser: true, power: fair.power + chemistryEdge(state), mental: fair.mental, clutch: fair.clutch, experience: fair.experience, consistency: fair.consistency, style: undefined };
  if (organization) {
    organization.name = userName;
    organization.team = { ...organization.team, ...level };
  }
  // Forma do campeonato: cada time (o seu também) chega um pouco acima ou abaixo, fixo pela seed. Gera zebra e
  // impede que o mais forte ganhe sempre.
  const formOf = (teamId: string) => (createSeededRng(`${seed}:form:${teamId}`)() - 0.5) * 2 * EVENT_FORM_SWING;
  for (const org of campaign.engine.byId.values()) org.team = { ...org.team, power: org.team.power + formOf(org.id) + (arc.bond === undefined || org.id === campaign.userTeamId ? 0 : orgBondPower(state.seed, org.id, state.seasonNumber, entry?.month ?? careerMonth(state))) };
  // Supertime não ganha tudo: o que o mais forte abre acima de 2 pontos sobre o segundo conta pela metade
  // (vale para qualquer time, o seu ou um da cena).
  const ranked = [...campaign.engine.byId.values()].sort((a, b) => b.team.power - a.team.power);
  const ceiling = (ranked[1]?.team.power ?? 0) + SUPERTEAM_EDGE;
  if (ranked[0] && ranked[1] && ranked[0].team.power > ceiling) ranked[0].team = { ...ranked[0].team, power: ceiling + (ranked[0].team.power - ceiling) * SUPERTEAM_DAMPING };
  // O arco da carreira (form.ts): a fase do bloco soma ou tira força do seu time; o estudo dos rivais vale nas séries
  // contra você e, como o seu time só joga as próprias séries, entra como desconto na sua força. Os dois depois do teto
  // do supertime, para o time dominante sentir o arco inteiro. O arco vem congelado do save no evento em andamento.
  const off = matesOff(state, isMajor, ranked[0]?.id === campaign.userTeamId);
  const mineNow = campaign.engine.byId.get(campaign.userTeamId);
  if (off && mineNow) {
    const weaker = new Map(userPlayers.slice(1).map((mate) => [mate.id, dimmed(mate, off)]));
    const lighter = calculateHistoricalTeamPower(sceneOrgToEngineTeam({ ...(userOrg as SceneOrg), id: campaign.userTeamId, name: userName }, userPlayers), allPlayers.map((player) => weaker.get(player.id) ?? player));
    mineNow.team = { ...mineNow.team, power: mineNow.team.power - Math.max(0, fair.power - lighter.power) };
  }
  // Os outros times também têm fase e também são estudados (tides.ts).
  for (const org of campaign.engine.byId.values()) {
    const by = org.id === campaign.userTeamId ? 0 : tidePower(state.seed, org.id, state.seasonNumber, entry?.month ?? careerMonth(state));
    if (by) org.team = { ...org.team, power: org.team.power + by };
  }
  // A zebra (zebra.ts), a mesma do mundo: o seu time também pode ser ela. Qualificatória fica de fora.
  if (zebraActive(state, state.seasonNumber) && entry && entryKind(entry) !== 'qualifier') {
    for (const org of campaign.engine.byId.values()) {
      const up = zebraPower(seed, org.id, org.id === campaign.userTeamId ? userPlayers : rosters.get(org.id) ?? [], entry.tier);
      if (up) org.team = { ...org.team, power: org.team.power + up };
    }
  }
  const arcPower = arcPowerOf(arc);
  const userEngineOrg = campaign.engine.byId.get(campaign.userTeamId);
  if (arcPower && userEngineOrg) userEngineOrg.team = { ...userEngineOrg.team, power: userEngineOrg.team.power + arcPower };
  // A pausa de cada coach (midround/pause.ts), com a fase do time: a sua vem do arco; a deles, da forma no campeonato.
  for (const org of campaign.engine.byId.values()) {
    const mine = org.id === campaign.userTeamId;
    const form = formOf(org.id);
    const mood = mine ? (arc.phase === 'alta' ? 1 : arc.phase === 'baixa' ? -1 : 0) : form > EVENT_FORM_SWING / 2 ? 1 : form < -EVENT_FORM_SWING / 2 ? -1 : 0;
    org.team = { ...org.team, timeoutAfter: pauseAfterFor(pauseHabitOf(state.seed, mine ? careerCoachOf(state) : coachOfOrg(state.seed, state.seasonNumber, org.id)), mood) };
  }
  for (const standing of campaign.engine.standings) if (standing.organizationId === campaign.userTeamId) standing.name = userName;
  const openSeries = currentCampaignSeries(campaign);
  if (openSeries) {
    const synced = (team: typeof openSeries.config.teamA) => {
      const current = campaign.engine.byId.get(team.id)?.team;
      return team.id === campaign.userTeamId ? { ...team, ...level, power: current?.power ?? team.power, timeoutAfter: current?.timeoutAfter } : current ? { ...team, power: current.power, timeoutAfter: current.timeoutAfter } : team;
    };
    openSeries.config.teamA = synced(openSeries.config.teamA);
    openSeries.config.teamB = synced(openSeries.config.teamB);
  }
  // As séries já jogadas voltam depois do ajuste das forças: os jogos dos outros saem iguais aos da primeira vez.
  return { campaign: played && !oldRestore ? restoreCampaignSeries(campaign, played as never) : campaign, userPlayers };
}

const isUserSeries = (campaign: CampaignMajorState, live: LiveSeriesState) =>
  live.config.teamA.id === campaign.userTeamId || live.config.teamB.id === campaign.userTeamId;

/**
 * O fôlego de quem está atrás, só para o seu time e só ao vivo (os números em tuning.ts): o bastante para você sentir que
 * dá pra buscar, nunca para a virada vir de presente. Na frente ou empatado, zero: o adversário não ganha nada parecido.
 */
export function comebackLiftFor(live: LiveSeriesState, userSide: TeamSide): number {
  const map = live.current?.state;
  if (!map) return 0;
  const mapDeficit = userSide === 'a' ? map.scoreB - map.scoreA : map.scoreA - map.scoreB;
  const seriesDeficit = userSide === 'a' ? live.scoreB - live.scoreA : live.scoreA - live.scoreB;
  const mapLift = mapDeficit >= 6 ? COMEBACK_LIFT_MAP[6] : mapDeficit >= 3 ? COMEBACK_LIFT_MAP[3] : 0;
  return Math.min(MAX_COMEBACK_LIFT, mapLift + (seriesDeficit > 0 ? COMEBACK_LIFT_SERIES : 0));
}

/** O que a temporada sabe sobre você na hora da escolha: função, você no dia do jogo e as situações já usadas. */
export interface SceneClutchContext {
  role: PlayerRole;
  seed: string;
  usedSituationIds: string[];
  /** Sem ele, os atributos saem da sua carta no elenco (forma, fase e entrosamento ficam neutros). */
  profile?: CallProfile;
  /** O IGL é você, mas ninguém está na tela para pedir timeout (medição): o time pede sozinho. */
  autoTimeout?: boolean;
  /** A língua das situações novas, e as suas jogadas passadas (o rival lembra das repetidas). */
  language?: Language;
  habits?: readonly string[];
  /** O caderno de táticas do time (playbook.ts). */
  tactics?: TacticBook;
  /** Você é o IGL e quer fazer o veto: o campeonato espera o seu ban ou pick. */
  veto?: boolean;
}

/** O round parou para você: a situação da sua função, os fatos na tela e o que pesa em cada opção. */
export interface SceneClutchMoment extends Omit<DeskMoment, 'context' | 'seed'> {
  /** A língua em que o resultado é contado (sem ela, português). */
  language?: Language;
  series: LiveSeriesState;
  mapIndex: number;
  /** Seed do sorteio/resolve: mesma carreira, mesmo round, mesma consequência. */
  drawSeed: string;
}

export interface SceneStepResult {
  campaign: CampaignMajorState;
  /** Escolha sua pendente (o time NÃO decide por você). */
  clutch: SceneClutchMoment | null;
  /** É a sua vez no veto. */
  veto?: boolean;
}

export interface SceneVeto { available: MapId[]; steps: NonNullable<SeriesResult['veto']>; action: 'ban' | 'pick' }

/** O veto da sua série esperando você (null quando não é a vez do seu time, ou você está no banco). */
export function sceneVetoOf(campaign: CampaignMajorState): SceneVeto | null {
  const pending = pendingCampaignDecision(campaign);
  const live = currentCampaignSeries(campaign);
  if (!live || pending?.kind !== 'veto' || pending.teamId !== campaign.userTeamId) return null;
  const side = live.config.teamA.id === campaign.userTeamId ? 'a' : 'b';
  if (!live.config.rosters?.[side]?.players.some((player) => player.id.endsWith(':me'))) return null;
  return { available: [...pending.available], steps: [...(live.veto?.steps ?? [])], action: pending.action };
}

/** O seu ban ou pick. O rival responde na mesma hora. */
export const playSceneVeto = (campaign: CampaignMajorState, veto: SceneVeto, mapId: MapId): CampaignMajorState => applyCampaignVeto(campaign, veto.action, mapId);

/** A mesa do mapa que está rolando na sua série (midround/desk.ts): criada antes do primeiro round de cada mapa. */
export function deskOf(campaign: CampaignMajorState): { desk: CareerDesk; map: MapState; live: LiveSeriesState } | null {
  const live = currentCampaignSeries(campaign);
  const map = live?.current?.state;
  if (!live || !map || !isUserSeries(campaign, live)) return null;
  if (map.rules instanceof CareerDesk) return { desk: map.rules, map, live };
  const { a, b } = map.teams;
  if (map.rounds.length || !a.roster || !b.roster) return null;
  const side: TeamSide = live.config.teamA.id === campaign.userTeamId ? 'a' : 'b';
  // No banco quem joga é o substituto: o mapa roda igual, sem escolha sua.
  const me = map.teams[side].roster?.players.find((player) => player.id.endsWith(':me'))?.id ?? null;
  const desk = new CareerDesk(`${live.config.seed}:desk:${live.current!.index}`, side, me, { a: a.roster, b: b.roster });
  map.rules = desk;
  return { desk, map, live };
}

/** Final, ou jogo da suíça que classifica ou elimina: é onde cabem mais escolhas. */
export function isBigMatch(campaign: CampaignMajorState, live: LiveSeriesState): boolean {
  if (live.config.phase === 'final' || live.config.phase === 'thirdPlace') return true;
  const stage = userStage(campaign);
  if (!stage || live.config.phase !== stage) return false;
  const { wins, losses } = swissRecord(campaign, stage);
  return wins === 2 || losses === 2;
}

/** Um passo do evento: as outras séries rodam sozinhas; a sua anda um round por vez e para quando a escolha é sua. */
export function stepSceneEvent(campaign: CampaignMajorState, ctx?: SceneClutchContext): SceneStepResult {
  let next = campaign;
  for (let guard = 0; guard < 40; guard += 1) {
    const pending = pendingCampaignDecision(next);
    if (!pending) break;
    if (ctx?.veto && sceneVetoOf(next)) return { campaign: next, clutch: null, veto: true };
    next = autoDecideCampaign(next);
  }
  const live = currentCampaignSeries(next);
  if (live && live.phase !== 'finished') {
    const table = live.phase === 'live' ? deskOf(next) : null;
    if (table) {
      const { desk, map } = table;
      const moment = desk.advance(map, {
        context: ctx ? { role: ctx.role, usedSituationIds: ctx.usedSituationIds, big: isBigMatch(next, live), ...(ctx.language ? { language: ctx.language } : {}), ...(ctx.habits ? { habits: ctx.habits } : {}), ...(ctx.tactics ? { tactics: ctx.tactics } : {}), ...(ctx.profile ? { me: ctx.profile } : {}) } : null,
        comeback: ctx ? comebackLiftFor(live, desk.mine) : 0,
        // Quem não é o IGL (ou está simulando) tem um IGL que pede timeout na hora dele.
        autoPause: !ctx || ctx.role !== 'igl' || Boolean(ctx.autoTimeout)
      });
      if (moment) {
        const { context: { language }, seed, ...rest } = moment;
        const view = language ? { ...rest, language } : rest;
        return { campaign: next, clutch: { ...view, series: live, mapIndex: live.current?.index ?? 0, drawSeed: seed } };
      }
    }
    return { campaign: stepCampaignSeries(next), clutch: null };
  }
  return { campaign: advanceCampaignMajor(next), clutch: null };
}

/** O IGL pede timeout: vale no próximo round. Com um round em andamento, fica pedido para o seguinte. */
export function callSceneTimeout(campaign: CampaignMajorState): boolean {
  const table = deskOf(campaign);
  if (!table) return false;
  const { desk, map } = table;
  if (map.finished || map.pendingTimeout === desk.mine || desk.pauseNext || map.teams[desk.mine].timeoutsRemaining <= 0) return false;
  // Com o round em andamento, ou com o timeout deles já marcado, o seu entra na fila e vale no round seguinte.
  if (map.draft || map.pendingTimeout) desk.pauseNext = true;
  else return requestTimeout(map, map.teams[desk.mine].team.id);
  return true;
}

/** O timeout do IGL agora: dá para pedir, já foi pedido ou acabou neste half (null fora do mapa ou no banco). */
export function sceneTimeoutOf(campaign: CampaignMajorState): 'ready' | 'asked' | 'gone' | null {
  const table = deskOf(campaign);
  if (!table || !table.desk.meId || table.map.finished) return null;
  const { desk, map } = table;
  if (desk.pauseNext || map.pendingTimeout === desk.mine) return 'asked';
  return map.teams[desk.mine].timeoutsRemaining > 0 ? 'ready' : 'gone';
}

/** Você passou a vez: o round segue como já ia seguir. */
export function skipSceneClutch(campaign: CampaignMajorState): void {
  const table = deskOf(campaign);
  table?.desk.skip(table.map);
}

export interface SceneClutchPlay { choice: 0 | 1 | 2 }

export interface SceneClutchOutcome {
  campaign: CampaignMajorState;
  /** O round foi do seu time? */
  won: boolean;
  /** O tipo da jogada escolhida (em time, na leitura, no duelo, segura ou guardar). */
  type: PlayType;
  profile: ClutchProfile;
  /** Suas eliminações no round, e quantas vieram depois da escolha. */
  kills: number;
  killsAfter: number;
  /** A escolha foi certa, razoável ou errada; qual era a certa e por quê. */
  quality: ReadQuality;
  best: 0 | 1 | 2;
  reason: string;
  /** O rival acertou a resposta dele e cortou parte do seu ganho. */
  answered: boolean;
  /** A jogada saiu na hora? Null quando não depende disso. */
  timing: Timing | null;
  /** O que o coach tinha indicado na pausa (null quando ele não falou). */
  coach: CoachTip | null;
  /** Sem a sua escolha o round acabava do outro jeito. */
  flipped: 'won' | 'lost' | null;
  effect: PlayEffect | null;
  /** O que a escolha mandou você fazer, e o que de fato aconteceu com você no round. */
  intent: ClutchIntent;
  survived: boolean;
  planted: boolean;
  defused: boolean;
  /** Seu utilitário abriu a kill de um parceiro. */
  assisted: boolean;
  /** Para a tela: por que a escolha foi boa ou ruim, e o que aconteceu no round. */
  verdict: string;
  happened: string[];
  detail: RoundDetail | null;
}

/** A sua escolha: o round continua dali (ou começa, quando ela é de antes do round) e fecha. */
export function playClutchRound(campaign: CampaignMajorState, moment: SceneClutchMoment, play: SceneClutchPlay): SceneClutchOutcome {
  const table = deskOf(campaign);
  let stepped = campaign;
  const played = table?.desk.play(table.map, play.choice, () => { stepped = stepCampaignSeries(campaign); }) ?? null;
  const intent = moment.situation.alternatives[play.choice].intent;
  if (!table || !played) return { campaign, won: false, type: 'safe', profile: 'solid', kills: 0, killsAfter: 0, quality: 'ok', best: 0, reason: '', answered: false, timing: null, coach: null, flipped: null, effect: null, intent, survived: true, planted: false, defused: false, assisted: false, verdict: '', happened: [], detail: null };
  const { detail, verdict, effect, flipped, brokeRun } = played;
  const mine = (id: string | undefined) => id !== undefined && id === table.desk.meId;
  const kills = detail?.kills.filter((kill) => mine(kill.killerId)).length ?? 0;
  const { desk, map } = table;
  const { best } = verdict;
  const hand = desk.myKit();
  const sameHalf = !map.finished && !startsHalf(map.rounds.length);
  const happened = detail ? whatHappened({
    meId: desk.meId ?? '', mine: desk.mine, detail, seen: moment.kills.length, intent, effect, flipped, answered: verdict.answered, brokeRun,
    inside: moment.cut !== null, wasAlive: moment.facts.alive,
    next: sameHalf ? { money: Math.round(map.teams[desk.mine].money), gun: hand?.gun ? gunName(hand.model ?? hand.gun) : null } : null,
    language: moment.language
  }) : [];
  return {
    campaign: stepped,
    won: detail?.winner === table.desk.mine,
    type: verdict.type, profile: verdict.profile, quality: verdict.quality, best: verdict.best, reason: verdict.reason, answered: verdict.answered, timing: verdict.timing, coach: moment.coach, flipped, effect, intent,
    kills, killsAfter: kills - moment.kills.filter((kill) => mine(kill.killerId)).length,
    survived: !detail?.kills.some((kill) => mine(kill.victimId)),
    planted: mine(detail?.bomb?.plantedById),
    defused: mine(detail?.bomb?.defusedById),
    assisted: Boolean(detail?.kills.some((kill) => mine(kill.flashAssistId))),
    verdict: verdictLine(verdict.quality, moment.options[play.choice], { text: moment.situation.alternatives[best].text, view: moment.options[best] }, verdict.timing, moment.language), happened, detail
  };
}

export interface SceneRunResult extends SceneStepResult {
  /** Rounds corridos até a pausa (clutch) ou o fim do evento/série do usuário. */
  roundsPlayed: number;
}

/**
 * O fluxo do 13a0: o campeonato CORRE sozinho, round a round, e PARA no meio do round quando a escolha é sua. Sem ctx
 * (simulação), roda até o fim.
 */
export function runSceneEvent(campaign: CampaignMajorState, ctx?: SceneClutchContext, maxRounds = 4000): SceneRunResult {
  let current = campaign;
  let roundsPlayed = 0;
  for (let guard = 0; guard < maxRounds; guard += 1) {
    const step = stepSceneEvent(current, ctx);
    current = step.campaign;
    if (step.clutch) return { ...step, roundsPlayed };
    if (current.finished) return { campaign: current, clutch: null, roundsPlayed };
    roundsPlayed += 1;
  }
  return { campaign: current, clutch: null, roundsPlayed };
}

/** Serialização do evento em andamento no padrão do modo manager (séries fechadas → rebuild determinístico). */
export const serializeSceneEvent = (campaign: CampaignMajorState): Record<string, unknown> => campaignPlayedSeries(campaign) as unknown as Record<string, unknown>;

/** Colocação do run do motor → rótulo da carreira. */
export function placementLabel(placement: string): TournamentResult['placement'] {
  if (placement === 'placementChampion') return 'Campeão';
  if (placement === 'placementRunnerUp') return 'Vice';
  if (placement === 'placement3to4') return 'Semis';
  if (placement === 'placementStage3') return 'Fase suíça';
  if (placement === 'placementStage2') return 'Stage 2';
  if (placement === 'placementStage1') return 'Stage 1';
  return 'Quartas';
}

/** Ordem das colocações, da pior para a melhor (cores e comparação). */
export const PLACEMENT_ORDER = ['Não classificado', 'Stage 1', 'Stage 2', 'Fase suíça', 'Quartas', 'Semis', 'Vice', 'Campeão'];

/** O que a campanha anterior do Major (stages já jogados) soma ao fechamento. */
export interface StageCarry { wins: number; losses: number }

export interface SceneEventOutcome {
  result: TournamentResult;
  stats: PlayerRunStats[];
  players: Player[];
}

const isUserTeam = (campaign: CampaignMajorState, id: string) => id === 'user' || id === campaign.userTeamId;

/** A chave do run vem sem os rounds dos jogos dos outros, e "os melhores até agora" só contava os mapas contra você. Aqui
 *  cada jogo ganha o kill feed de volta, só dos rounds que já estão nele (o jogo ao vivo já vem cortado no relógio). */
export function withKillFeed(campaign: CampaignMajorState, tournament: MajorTournament): MajorTournament {
  const played = new Map(toResult(campaign.engine).rounds.flatMap((round) => round.series.map((series) => [series.id, series] as const)));
  return { ...tournament, rounds: tournament.rounds.map((round) => ({ ...round, series: round.series.map((series) => {
    const real = played.get(series.id);
    if (!real || series.maps.every((map) => map.details)) return series;
    const maps = orientSeriesToTeam(real, series.teamA.id).maps;
    return { ...series, maps: series.maps.map((map, index) => ({ ...map, details: maps[index]?.details?.slice(0, map.rounds.length) })) };
  }) })) };
}

/** Os prêmios do campeonato até agora (MVP e os melhores pelo kill feed do que já passou na tela). */
export function awardsSoFar(tournament: MajorTournament) {
  // Quem chama manda o campeonato já cortado no relógio (eventDay.ts): round que não passou na tela não conta.
  return computeMajorAwards(tournament.rounds, tournament.championId);
}

export interface EventAwards { champion?: string; mvp?: EventMvp; plays?: EventPlays; bracket?: BracketLine[]; highlights?: PlayHighlight[]; opponents?: TournamentResult['opponents']; stages?: TournamentResult['stages']; placements?: TournamentResult['placements']; topPlayers?: TournamentResult['topPlayers']; lines?: TournamentResult['lines']; facts?: EventFacts; me?: PackedStats; big?: TournamentResult['big'] }

/**
 * Prêmios do evento pelo kill feed de TODAS as séries (o motor joga o campo inteiro): campeão, MVP (o mesmo
 * cálculo do modo online), suas jogadas e o mata-mata completo. Stage 1/2 do Major não têm final: só jogadas.
 */
export function eventAwards(state: PlayerCareerState, campaign: CampaignMajorState): EventAwards {
  const result = toResult(campaign.engine);
  const myTeam = teamNameOf(state.orgId) ?? 'Lan House do Bairro';
  const nameOf = (team: { id: string; name: string }) => (isUserTeam(campaign, team.id) ? myTeam : team.name);
  const series = result.rounds.flatMap((round) => round.series);
  const final = series.find((item) => item.phase === 'final');
  const championId = final ? final.winnerId : null;
  const fourth = fourthOf(result.rounds);
  const awards = computeMajorAwards(result.rounds, championId);
  const me = `${state.seed}:me`;
  const plays = countPlays(series, me);
  const highlights = playHighlights(series, me, campaign, myTeam);
  const averages = averagesOf(campaign);
  const opponents = series
    .filter((item) => item.winnerId && (isUserTeam(campaign, item.teamA.id) || isUserTeam(campaign, item.teamB.id)))
    .map((item) => {
      const userIsA = isUserTeam(campaign, item.teamA.id);
      return {
        team: userIsA ? item.teamB.name : item.teamA.name, won: isUserTeam(campaign, item.winnerId), phase: item.phase,
        score: userIsA ? `${item.scoreA}-${item.scoreB}` : `${item.scoreB}-${item.scoreA}`,
        ...(isUserTeam(campaign, item.winnerId) && underdogTo(state, campaign, (userIsA ? item.teamA : item.teamB).id, (userIsA ? item.teamB : item.teamA).id, averages) ? { giant: true } : {}),
        sheet: packMatch(item, userIsA ? 'a' : 'b', me, state.nick)
      };
    });
  // Major: a tabela final de cada stage (para rever o Major depois).
  const stages = result.stages?.map((entry) => ({
    stage: entry.stage,
    standings: entry.standings.map((standing) => ({
      name: isUserTeam(campaign, standing.organizationId) ? myTeam : standing.name, wins: standing.wins, losses: standing.losses, status: standing.status,
      ...(isUserTeam(campaign, standing.organizationId) ? { you: true } : {})
    }))
  }));
  const bracket: BracketLine[] = series
    .filter((item): item is typeof item & { phase: BracketLine['phase'] } => item.phase === 'quarterfinal' || item.phase === 'semifinal' || item.phase === 'thirdPlace' || item.phase === 'final')
    .map((item) => ({
      phase: item.phase, a: nameOf(item.teamA), b: nameOf(item.teamB), scoreA: item.scoreA, scoreB: item.scoreB,
      aWon: item.winnerId === item.teamA.id,
      ...(isUserTeam(campaign, item.teamA.id) ? { you: 'a' as const } : isUserTeam(campaign, item.teamB.id) ? { you: 'b' as const } : {})
    }));
  const ranked = awards?.topPlayers ?? [];
  const runnerUpId = final ? (final.winnerId === final.teamA.id ? final.teamB.id : final.teamA.id) : null;
  const pick = pickEventMvp(ranked, championId, runnerUpId) ?? awards?.mvp ?? null;
  const mvp = final && pick
    ? { nick: pick.playerId === me ? state.nick : pick.name, team: isUserTeam(campaign, pick.teamId) ? myTeam : pick.teamName, rating: pick.rating, ...(pick.playerId === me ? { you: true } : {}) }
    : undefined;
  // A colocação de cada time (o seu com o id da sua org): o ranking usa a chave inteira dos seus campeonatos.
  const orgOfTeam = (teamId: string) => (isUserTeam(campaign, teamId) ? state.orgId : teamId);
  const placements = final
    ? result.campaigns.map((entry) => ({ orgId: orgOfTeam(entry.organizationId), place: entry.organizationId === fourth ? 4 : ENGINE_PLACE[entry.placement] ?? 25 })).sort((a, b) => a.place - b.place || a.orgId.localeCompare(b.orgId))
    : [];
  const topPlayers = final ? ranked.map((award) => ({ nick: award.playerId === me ? state.nick : award.name, orgId: orgOfTeam(award.teamId), rating: Math.round(award.rating * 100) / 100 })) : [];
  // Todos que jogaram, na régua do MVP (o mesmo campo inteiro): o rating da temporada no ranking de jogadores.
  const awardLines = final ? aggregatePlayerLines(series) : [];
  const packed = packStats(series, awardLines);
  const lines = awardLines.map((line) => ({ nick: line.playerId === me ? state.nick : line.name, orgId: orgOfTeam(line.teamId), rating: Math.round(line.rating * 100) / 100, rounds: line.rounds, s: packed(line) }));
  const mine = awardLines.find((line) => line.playerId === me);
  return {
    ...(final ? { champion: nameOf(final.winnerId === final.teamA.id ? final.teamA : final.teamB) } : {}),
    ...(mvp ? { mvp } : {}),
    ...(plays.aces + plays.quads + plays.clutches > 0 ? { plays } : {}),
    ...(bracket.length ? { bracket } : {}),
    ...(highlights.length ? { highlights } : {}),
    ...(opponents.length ? { opponents } : {}),
    ...(stages?.length ? { stages } : {}),
    ...(placements.length ? { placements } : {}),
    ...(topPlayers.length ? { topPlayers } : {}),
    ...(placements.length ? { duels: duelsOf(series, placements, orgOfTeam) } : {}),
    ...(lines.length ? { lines, facts: eventFactsOf(series, orgOfTeam) } : {}),
    ...(mine ? { me: packed(mine), big: bigGamesOf(state, campaign, series, me) } : {})
  };
}

/** O seu rating no mata-mata e contra o top 5 do ranking, na mesma régua do campeonato inteiro. */
function bigGamesOf(state: PlayerCareerState, campaign: CampaignMajorState, series: SeriesResult[], me: string): NonNullable<TournamentResult['big']> {
  const baseline = fieldRatingBaseline(series);
  const top = new Set(rankOrderAt(state, circuitClock(state)).filter((orgId) => orgId !== state.orgId).slice(0, 5));
  const yours = series.filter((item) => isUserTeam(campaign, item.teamA.id) || isUserTeam(campaign, item.teamB.id));
  const line = (games: SeriesResult[]): [number, number] | undefined => {
    const mine = aggregatePlayerLines(games, { baseline }).find((entry) => entry.playerId === me);
    return mine?.rounds ? [mine.rounds, Math.round(mine.rating * 100) / 100] : undefined;
  };
  const playoff = line(yours.filter((item) => item.phase === 'quarterfinal' || item.phase === 'semifinal' || item.phase === 'thirdPlace' || item.phase === 'final'));
  const top5 = line(yours.filter((item) => top.has(item.teamA.id) || top.has(item.teamB.id)));
  return { all: line(yours) ?? [0, 0], ...(playoff ? { playoff } : {}), ...(top5 ? { top5 } : {}) };
}

/** Quem perdeu a disputa de 3º lugar, onde ela existe. */
export function fourthOf(rounds: Array<{ series: SeriesResult[] }>): string | null {
  const match = rounds.flatMap((round) => round.series).find((series) => series.phase === 'thirdPlace');
  return match?.winnerId ? (match.winnerId === match.teamA.id ? match.teamB.id : match.teamA.id) : null;
}

/** Colocação do motor → posição (1, 2, 3-4, 5-8, 9-16, 17-24, 25-32). */
export const ENGINE_PLACE: Record<string, number> = { placementChampion: 1, placementRunnerUp: 2, placement3to4: 3, placement5to8: 5, placementStage3: 9, placementStage2: 17, placementStage1: 25 };

/** MVP de evento sai do campeão; o vice só leva se jogou muito mais (0.15 de rating acima do melhor campeão). */
export function pickEventMvp<T extends { teamId: string; rating: number }>(ranked: T[], championId: string | null, runnerUpId: string | null): T | null {
  const bestChampion = ranked.find((award) => award.teamId === championId);
  const bestRunnerUp = ranked.find((award) => award.teamId === runnerUpId);
  return bestChampion && bestRunnerUp && bestRunnerUp.rating >= bestChampion.rating + 0.15 ? bestRunnerUp : bestChampion ?? bestRunnerUp ?? null;
}

const HIGHLIGHT_WEIGHT = (highlight: PlayHighlight) =>
  highlight.kind === 'ace' ? 100 : highlight.kind === 'comeback' ? comebackWeight(highlight.from ?? '0-0') : highlight.kind === 'clutch' ? 40 + (highlight.against ?? 1) * 12 : highlight.kind === 'quad' ? 50 : 20;

/** As suas melhores jogadas do evento: tipo, mapa, round e contra quem (ace primeiro, depois clutch difícil, quad). */
function playHighlights(series: SeriesResult[], playerId: string, campaign: CampaignMajorState, myTeam: string): PlayHighlight[] {
  const list: PlayHighlight[] = [];
  for (const item of series) {
    const opponent = isUserTeam(campaign, item.teamA.id) ? item.teamB.name : isUserTeam(campaign, item.teamB.id) ? item.teamA.name : null;
    if (!opponent) continue;
    const side: TeamSide = isUserTeam(campaign, item.teamA.id) ? 'a' : 'b';
    for (const map of item.maps) {
      const from = comebackOf(map.rounds, side);
      if (!from || !map.details?.some((round) => round.kills.some((kill) => kill.killerId === playerId || kill.victimId === playerId))) continue;
      list.push({ kind: 'comeback', kills: 0, from: from.join('-'), map: map.mapId ? MAP_NAMES[map.mapId] ?? map.mapId : `Mapa ${map.map}`, round: from[0] + from[1], opponent });
    }
    for (const map of item.maps) for (const round of map.details ?? []) {
      const highlight = round.highlight;
      if (!highlight || highlight.playerId !== playerId) continue;
      // Ganhar no relógio não é clutch de verdade.
      if (highlight.kind === 'clutch' && round.ending === 'time') continue;
      list.push({
        kind: highlight.kind, kills: highlight.kills, ...(highlight.against ? { against: highlight.against } : {}),
        map: map.mapId ? MAP_NAMES[map.mapId] ?? map.mapId : `Mapa ${map.map}`, round: round.number, opponent: opponent === myTeam ? item.teamB.name : opponent
      });
    }
  }
  return list.filter((highlight) => highlight.kind !== 'triple').sort((a, b) => HIGHLIGHT_WEIGHT(b) - HIGHLIGHT_WEIGHT(a)).slice(0, 8);
}

/** Ace, quad e clutch seus, contados direto dos destaques dos rounds do kill feed. */
function countPlays(series: SeriesResult[], playerId: string): EventPlays {
  const plays = { aces: 0, quads: 0, clutches: 0 };
  for (const item of series) for (const map of item.maps) for (const round of map.details ?? []) {
    const highlight = round.highlight;
    if (!highlight || highlight.playerId !== playerId) continue;
    if (highlight.kind === 'clutch' && round.ending === 'time') continue;
    if (highlight.kind === 'ace') plays.aces += 1;
    else if (highlight.kind === 'quad') plays.quads += 1;
    else if (highlight.kind === 'clutch') plays.clutches += 1;
  }
  return plays;
}

/** O fechamento de um campeonato jogado (ao vivo ou simulado): colocação, seu rating do kill feed e W-L. */
export function sceneEventResult(state: PlayerCareerState, eventIndex: number, campaign: CampaignMajorState, stage: MajorStageKey | null = null, carry: StageCarry = { wins: 0, losses: 0 }): SceneEventOutcome {
  const players = userEnginePlayers(state);
  const userSeries = campaign.run.matches.filter((series) => isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id));
  const stats = createRunStats(players, campaign.run, `${state.seed}:event:${state.seasonNumber}:${eventIndex}`, lineupOf(players));
  const mine = stats.find((stat) => stat.playerId === `${state.seed}:me`);
  const decided = userSeries.filter((series) => series.winnerId);
  const wins = decided.filter((series) => isUserTeam(campaign, series.winnerId)).length;
  // Stage 1/2 do Major acabam na suíça: a colocação é o stage em que você caiu.
  const placement = placementLabel(campaign.run.placement);
  const entry = state.calendar?.[eventIndex];
  const full: TournamentResult = {
    name: entry?.name ?? `Campeonato ${eventIndex + 1}`,
    placement,
    rating: Number((mine?.runRating ?? 0.95).toFixed(2)),
    seriesWins: wins + carry.wins,
    seriesLosses: decided.length - wins + carry.losses,
    ...(entry?.tier ? { tier: entry.tier } : {}),
    orgId: state.orgId,
    ...(entry?.month ? { month: entry.month } : {}),
    ...eventAwards(state, campaign),
    // No banco: o time jogou sem você; não conta no seu rating, no HLTV nem no prêmio.
    ...((state.benchedEvents ?? 0) > 0 ? { benched: true, skipped: true } : {})
  };
  // Qualificatória: passou ou não; não é título nem MVP (qualifiers.ts).
  return { result: entry && entryKind(entry) === 'qualifier' ? asQualifierResult(state, entry, full) : full, stats, players };
}

/** Roda o resto do campeonato sem pausas (os rounds seguem sem escolha sua). */
export function finishSceneEvent(campaign: CampaignMajorState, maxSteps = 8000, calls?: HeadlessCalls, tune?: (campaign: CampaignMajorState) => void): CampaignMajorState {
  let current = campaign;
  if (!calls || calls.policy === 'none') {
    for (let guard = 0; guard < maxSteps && !current.finished; guard += 1) { tune?.(current); current = stepSceneEvent(current).campaign; }
    return current;
  }
  // Com política: o campeonato para nas suas calls e a política escolhe (medição/calibração, sem tela).
  const used: string[] = [];
  const profile = calls.profile ?? plainProfile(calls.playerOverall, calls.matesOverall, calls.chemistry, calls.role === 'igl');
  for (let guard = 0; guard < maxSteps && !current.finished; guard += 1) {
    tune?.(current);
    const step = stepSceneEvent(current, { role: calls.role, seed: calls.seed, usedSituationIds: used, profile, autoTimeout: true });
    if (!step.clutch) { current = step.campaign; continue; }
    used.push(step.clutch.situation.id);
    const outcome = playClutchRound(step.campaign, step.clutch, { choice: headlessChoice(calls, step.clutch) });
    calls.onCall?.({ seriesId: step.clutch.series.config.id, won: outcome.won });
    current = outcome.campaign;
  }
  return current;
}

/** Como a medição decide as calls: sem call, ao acaso, sempre a certa, sempre a errada ou sempre o mesmo estilo. */
export type CallPolicy = 'none' | 'random' | 'best' | 'worst' | 'style';
export interface HeadlessCalls {
  policy: CallPolicy;
  role: PlayerRole;
  seed: string;
  playerOverall: number;
  matesOverall: number;
  chemistry: number | null;
  /** Você no dia do jogo; sem ele, sai dos três números acima. */
  profile?: CallProfile;
  /** Para 'style': o perfil que você sempre escolhe. */
  style?: ClutchSituation['alternatives'][number]['profile'];
  /** Medição: avisa cada call jogada (a série e se o round foi seu). */
  onCall?: (call: { seriesId: string; won: boolean }) => void;
  /** Medição: o que você faz no dia de cada série (estudar, treinar...). Sem ele, o dia passa em branco. */
  onDay?: (log: DayLog, key: string) => DayLog;
}

function headlessChoice(calls: HeadlessCalls, moment: SceneClutchMoment): 0 | 1 | 2 {
  const order = ranking(moment.options);
  if (calls.policy === 'best') return order[0];
  if (calls.policy === 'worst') return order[order.length - 1];
  if (calls.policy === 'style') return Math.max(0, moment.situation.alternatives.findIndex((alternative) => alternative.profile === (calls.style ?? 'solid'))) as 0 | 1 | 2;
  return Math.floor(createSeededRng(`${moment.drawSeed}:policy`)() * order.length) as 0 | 1 | 2;
}

/** Simula um campeonato inteiro (ou o resto dele, a partir de um save) e devolve o fechamento. */
export function simulateSceneEvent(now: PlayerCareerState, eventIndex: number, played?: Record<string, unknown>, fromStage: MajorStageKey | null = null, carry: StageCarry = { wins: 0, losses: 0 }, calls?: HeadlessCalls, arc: EventArc = eventArcOf(now, eventIndex)): SceneEventOutcome & { campaign: CampaignMajorState | null } {
  // Fora da página ninguém garante o diário do mundo em dia antes do campeonato: aqui ele fica.
  const state = catchUpDiary(now);
  const entry = state.calendar?.[eventIndex];
  const policy = calls && calls.policy !== 'none' && !calls.profile ? { ...calls, profile: callProfileOf(state, arc) } : calls;
  if (entry?.format === 'major') {
    const stage: MajorStageKey | null = fromStage ?? majorEntryStage(state, eventIndex);
    if (!stage) return { ...notQualified(state, eventIndex), campaign: null };
    const campaign = finishSceneEvent(startSceneEvent(state, eventIndex, played, stage, arc).campaign, 8000, policy, dayTuner(state, eventIndex, stage, undefined, undefined, calls?.onDay));
    return { ...sceneEventResult(state, eventIndex, campaign, stage, carry), campaign };
  }
  const campaign = finishSceneEvent(startSceneEvent(state, eventIndex, played, null, arc).campaign, 8000, policy, dayTuner(state, eventIndex, null, undefined, undefined, calls?.onDay));
  return { ...sceneEventResult(state, eventIndex, campaign), campaign };
}

/** Major sem vaga: o time não chegou no ranking; fica no calendário como "Não classificado". */
export function notQualified(state: PlayerCareerState, eventIndex: number): SceneEventOutcome {
  return {
    result: { name: state.calendar?.[eventIndex]?.name ?? 'Major', placement: 'Não classificado', rating: 0, seriesWins: 0, seriesLosses: 0, skipped: true, tier: 'Major', orgId: state.orgId, ...(state.calendar?.[eventIndex]?.month ? { month: state.calendar[eventIndex].month } : {}) },
    stats: [],
    players: []
  };
}

/** "Só as finais": simula até a sua série da final começar; se você cair antes, o campeonato acaba ali. */
export function advanceToFinal(campaign: CampaignMajorState, maxSteps = 8000, tune?: (campaign: CampaignMajorState) => void): CampaignMajorState {
  let current = campaign;
  for (let guard = 0; guard < maxSteps && !current.finished; guard += 1) {
    const live = currentCampaignSeries(current);
    if (live && live.config.phase === 'final' && isUserSeries(current, live)) return current;
    tune?.(current);
    current = stepSceneEvent(current).campaign;
  }
  return current;
}

export type BracketStage = 'swiss' | 'quarterfinal' | 'semifinal' | 'thirdPlace' | 'final';
export interface BracketStep {
  stage: BracketStage;
  label: string;
  status: 'won' | 'lost' | 'live' | 'next' | 'out';
  opponent: string | null;
  /** Placar em mapas do seu lado primeiro ("2-1"). */
  score: string | null;
}

const STAGE_LABEL: Record<BracketStage, string> = { swiss: 'Suíça', quarterfinal: 'Quartas', semifinal: 'Semis', thirdPlace: '3º lugar', final: 'Final' };

/** Onde você está na chave: as 3 fases com adversário, placar e o que já passou. */
export function userBracketPath(campaign: CampaignMajorState): BracketStep[] {
  // Série que acabou mas ainda não foi confirmada conta como decidida, não como "ao vivo".
  const current = currentCampaignSeries(campaign);
  const live = current && current.phase !== 'finished' ? current : null;
  const done = new Map<string, SeriesResult>();
  for (const series of campaign.run.matches) {
    // Só séries decididas: a que está rolando (ou mal abriu) aparece como "ao vivo", não como derrota.
    if (!series.winnerId || (live && series.id === live.config.id)) continue;
    if (isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id)) done.set(series.phase, series);
  }
  let eliminated = false;
  // Suíça jogo a jogo enquanto o stage corre (3 vitórias classifica, 3 derrotas cai). No Major, os stages já
  // jogados viram um bloco cada ("Stage 1 · 3-1"); passou para o mata-mata, a suíça toda vira bloco.
  const multiStage = Boolean(campaign.run.entryStage);
  const userMatches = campaign.run.matches.filter((series) => isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id));
  const inSwiss = Boolean(live && SWISS_PHASES.includes(live.config.phase as MajorStageKey) && isUserSeries(campaign, live));
  const reachedPlayoffs = userMatches.some((series) => !SWISS_PHASES.includes(series.phase as MajorStageKey)) || Boolean(live && isUserSeries(campaign, live) && !inSwiss);
  const swissSteps: BracketStep[] = [];
  const stagesPlayed = SWISS_PHASES.filter((phase) => userMatches.some((series) => series.phase === phase) || (inSwiss && live!.config.phase === phase));
  const nowStage = userStage(campaign);
  for (const phase of stagesPlayed) {
    const record = swissRecord(campaign, phase);
    const stageLabel = multiStage ? STAGE_NAME[phase] : STAGE_LABEL.swiss;
    if (record.losses >= 3) eliminated = true;
    const finishedStage = record.wins >= 3 || record.losses >= 3;
    if (phase !== nowStage || (finishedStage && (reachedPlayoffs || record.wins >= 3) && !(inSwiss && live!.config.phase === phase))) {
      swissSteps.push({ stage: 'swiss', label: stageLabel, status: record.wins >= 3 ? 'won' : 'lost', opponent: record.wins >= 3 ? 'Classificado' : 'Eliminado', score: `${record.wins}-${record.losses}` });
      continue;
    }
    const decided = userMatches.filter((series) => series.phase === phase && series.winnerId && !(live && series.id === live.config.id));
    decided.forEach((series, index) => {
      const userIsA = isUserTeam(campaign, series.teamA.id);
      swissSteps.push({
        stage: 'swiss', label: `${multiStage ? `${stageLabel} · ` : ''}Rodada ${index + 1}`, status: isUserTeam(campaign, series.winnerId) ? 'won' : 'lost',
        opponent: userIsA ? series.teamB.name : series.teamA.name,
        score: userIsA ? `${series.scoreA}-${series.scoreB}` : `${series.scoreB}-${series.scoreA}`
      });
    });
    if (inSwiss && live!.config.phase === phase) {
      const userIsA = live!.config.teamA.id === campaign.userTeamId;
      swissSteps.push({
        stage: 'swiss', label: `${multiStage ? `${stageLabel} · ` : ''}Rodada ${decided.length + 1} · ${record.wins}-${record.losses}`, status: 'live',
        opponent: userIsA ? live!.config.teamB.name : live!.config.teamA.name,
        score: userIsA ? `${live!.scoreA}-${live!.scoreB}` : `${live!.scoreB}-${live!.scoreA}`
      });
    }
  }
  // Perdeu a semi num campeonato com disputa de 3º lugar: é ela que entra no lugar da final.
  const bronze = campaign.engine.options.thirdPlace && done.has('semifinal') && !isUserTeam(campaign, done.get('semifinal')!.winnerId);
  return [...swissSteps, ...(['quarterfinal', 'semifinal', bronze ? 'thirdPlace' : 'final'] as BracketStage[]).map((stage): BracketStep => {
    const series = done.get(stage);
    if (series) {
      const userIsA = isUserTeam(campaign, series.teamA.id);
      const won = isUserTeam(campaign, series.winnerId);
      if (!won) eliminated = true;
      return {
        stage, label: STAGE_LABEL[stage], status: won ? 'won' : 'lost',
        opponent: userIsA ? series.teamB.name : series.teamA.name,
        score: userIsA ? `${series.scoreA}-${series.scoreB}` : `${series.scoreB}-${series.scoreA}`
      };
    }
    if (live && live.config.phase === stage && isUserSeries(campaign, live)) {
      const userIsA = live.config.teamA.id === campaign.userTeamId;
      return {
        stage, label: STAGE_LABEL[stage], status: 'live',
        opponent: userIsA ? live.config.teamB.name : live.config.teamA.name,
        score: userIsA ? `${live.scoreA}-${live.scoreB}` : `${live.scoreB}-${live.scoreA}`
      };
    }
    return { stage, label: STAGE_LABEL[stage], status: eliminated && stage !== 'thirdPlace' ? 'out' : 'next', opponent: null, score: null };
  })];
}

const SWISS_PHASES: MajorStageKey[] = ['stage1', 'stage2', 'stage3'];

/** O stage suíço em que você está (ou o último que jogou); null fora da suíça. */
export function userStage(campaign: CampaignMajorState): MajorStageKey | null {
  const live = currentCampaignSeries(campaign);
  if (live && isUserSeries(campaign, live) && SWISS_PHASES.includes(live.config.phase as MajorStageKey)) return live.config.phase as MajorStageKey;
  const mine = campaign.run.matches.filter((series) => SWISS_PHASES.includes(series.phase as MajorStageKey) && (isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id)));
  return (mine.at(-1)?.phase as MajorStageKey | undefined) ?? null;
}

/** Você já saiu do campeonato (3 derrotas num stage ou derrota no mata-mata)? O resto roda sem você. */
export function userOut(campaign: CampaignMajorState): boolean {
  if (campaign.finished) return true;
  const live = currentCampaignSeries(campaign);
  if (live && isUserSeries(campaign, live) && live.phase !== 'finished') return false;
  const mine = campaign.run.matches.filter((series) => series.winnerId && (isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id)));
  // Quem perde a semi ainda joga pelo 3º lugar, onde ele existe.
  if (campaign.engine.options.thirdPlace && mine.at(-1)?.phase === 'semifinal' && !isUserTeam(campaign, mine.at(-1)!.winnerId)) return false;
  if (mine.some((series) => series.phase === 'thirdPlace' || (!SWISS_PHASES.includes(series.phase as MajorStageKey) && !isUserTeam(campaign, series.winnerId)))) return true;
  const stage = userStage(campaign);
  return stage ? swissRecord(campaign, stage).losses >= 3 : false;
}

/** Sua campanha num stage suíço (Major e eventos de 16): só séries decididas (a que está rolando não conta). */
export function swissRecord(campaign: CampaignMajorState, stage: MajorStageKey = userStage(campaign) ?? 'stage3'): { wins: number; losses: number } {
  const live = currentCampaignSeries(campaign);
  const decided = campaign.run.matches.filter((series) => series.phase === stage && series.winnerId
    && !(live && series.id === live.config.id && live.phase !== 'finished')
    && (isUserTeam(campaign, series.teamA.id) || isUserTeam(campaign, series.teamB.id)));
  const wins = decided.filter((series) => isUserTeam(campaign, series.winnerId)).length;
  return { wins, losses: decided.length - wins };
}

/** O campeonato (ou o stage do Major) acabou para você? Stage 1/2 terminam na suíça. */
export function eventDone(campaign: CampaignMajorState, setup: EventSetup): boolean {
  if (campaign.finished) return true;
  // Major: caiu num stage (ou no mata-mata), o resto do Major roda sem tela no fechamento.
  if (setup.stage && !setup.swissOnly) return userOut(campaign);
  if (!setup.swissOnly) return false;
  const record = swissRecord(campaign);
  return record.wins >= 3 || record.losses >= 3;
}

/** Saiu da suíça classificado (3 vitórias)? */
export const advancedFromSwiss = (campaign: CampaignMajorState): boolean => swissRecord(campaign).wins >= 3;

/** Roda até o fim do stage (suíça) ou do campeonato, sem pausas. */
export function finishSceneStage(campaign: CampaignMajorState, setup: EventSetup, maxSteps = 12000, tune?: (campaign: CampaignMajorState) => void): CampaignMajorState {
  let current = campaign;
  for (let guard = 0; guard < maxSteps && !eventDone(current, setup); guard += 1) { tune?.(current); current = stepSceneEvent(current).campaign; }
  return current;
}

/**
 * Entrada no Major pela chave do Major mundial (o ranking do mês anterior, com o corte por região): os 8 primeiros da
 * chave entram no Stage 3, os 8 seguintes no Stage 2, o resto no Stage 1; fora da chave, sem vaga. `eventIndex`: o Major do calendário (padrão: o que está
 * em andamento ou o próximo).
 */
export function majorEntryStage(state: PlayerCareerState, eventIndex?: number): MajorStageKey | null {
  if (!sceneOrgById.get(state.orgId)) return null;
  const position = majorWorldPosition(state, eventIndex);
  return position < 0 ? null : position < 8 ? 'stage3' : position < 16 ? 'stage2' : 'stage1';
}
