// src/lib/game/playerCareer/data.ts
// Cena real 2026 + calibração real de aging, exportadas pelo Studio (export-career-player-data.mjs). O catálogo é
// read-only; a carreira do jogador vive no save. Países e elencos vêm da coleta Liquipedia (CC-BY-SA 3.0); o que
// não foi coletado é null — nunca estimado.
import rawScene from '$lib/data/cs/career-scene.game.json';
import rawCalibration from '$lib/data/cs/career-calibration.game.json';
import rawPlayers from '$lib/data/cs/players.game.json';
import type { AgingCalibration } from '../career/aging';
import type { PlayerRole } from './engine';
import { regionOf, type Region } from './calendar';
import rawResolutions from '$lib/data/cs/career-roster-resolutions.game.json';
import rawFills from '$lib/data/cs/career-slot-fills.game.json';
import rawOverrides from '$lib/data/cs/career-roster-overrides.game.json';
import rawIdentities from '$lib/data/cs/identities.game.json';
import rawBirthYears from '$lib/data/cs/career-birth-years.game.json';
import rawRealRanking from '$lib/data/cs/career-hltv-ranking.game.json';
import rawBench from '$lib/data/cs/career-bench.game.json';
import rawAcademies from '$lib/data/cs/career-academies.game.json';
import rawRealPlayers from '$lib/data/cs/career-real-players.game.json';
import { countryOfFlag, teamLanguage, type Language } from './language';
import { countryFromTournaments, extraSceneOrgs, generatedRoster, isProspectNick, orgNationOf, reserveLookalikes, reserveNicks, setStayRule, sheetRosterFor } from './extraTeams';

export interface SceneTournamentRef { name: string; tier: string; placement: string | null }
export interface SceneRosterMember {
  nick: string;
  country: string | null;
  birthDate: string | null;
  roles: string[];
  catalogBaseId: string | null;
  prospect: boolean | null;
  /** Overall da temporada no mundo da carreira (evolui com a idade; ausente na cena coletada = catálogo). */
  overall?: number;
  /** Overall da carta na cena congelada de um save antigo (startScene.ts); ausente = o catálogo de agora. */
  catalogOverall?: number;
  /** Identidade curada de promessa (link HLTV), quando o jogador veio da base real. */
  hltv?: string;
  /** Promessa da base real curada (career-prospects.game.json), com ou sem link HLTV. */
  curated?: boolean;
  /** Jogador inventado (vaga sem jogador real conhecido ou jovem criado pelo mundo): só pode jogar no Tier C. */
  generated?: boolean;
  /** Ano de nascimento ESTIMADO (pelo id da HLTV, career-real-players.game.json), só quando o real não é conhecido. O mundo
   *  usa para envelhecer o jogador; a tela nunca mostra como fato (memberAgeEstimate). */
  birthGuess?: number;
  /** País ESTIMADO (o núcleo do time), só quando `country` é null. Vale para a identidade dos times, não como fato. */
  countryGuess?: string;
  /** Cobre uma vaga que a HLTV não lista neste time (id): escolha do jogo, não é contratação anunciada. */
  coverOf?: string;
  /** Na lista de transferências (banco com fonte em career-bench.game.json): é o primeiro a sair na virada. */
  transferListed?: boolean;
  /** Criado na sua carreira (reserva promovido, substituto): membro do time no lugar de quem estava na posição. */
  careerMade?: boolean;
}
export interface SceneOrg {
  id: string;
  name: string;
  level: number; // 1 = Major · 2 = EPL/IEM/EWC · 3 = Contenders/Bounty/Thunderpick · 4 = CCT/GC
  country: string | null;
  calendarDensity: number;
  tournaments: SceneTournamentRef[];
  roster: SceneRosterMember[];
  sources: Array<{ tournament?: string; url?: string }>;
  /** Posição no ranking real (HLTV de 21/12/2026), quando o time aparece nele. */
  worldRank?: number | null;
  /** Pontos do time no ranking real (HLTV de 21/12/2026): a base do ranking no começo da carreira. */
  worldPoints?: number | null;
  /** Força base do time no motor (média do quinteto antes dos jogadores reais do catálogo). */
  power?: number;
  /** Região do circuito (pelo país; sem país, pelo circuito que o time jogou). */
  region?: Region;
  /** Temporada da carreira em que o elenco está (orgIn): o peso da força do time na carta cai com o tempo. */
  season?: number;
}
interface SceneFile {
  referenceYear: number;
  summary: { orgs: number; rosterMembers: number; rosterMembersWithBirthDate: number; coveragePct: number };
  orgs: SceneOrg[];
}

export const scene = rawScene as unknown as SceneFile;

/** Faixa de força base por nível da pirâmide (mecânica derivada; o elenco do catálogo ajusta quando existe). */
export const ORG_BASE_POWER: Record<number, number> = { 0: 91, 1: 87, 2: 82, 3: 74, 4: 66, 5: 58 };


/** "Team Vitality" e "Vitality" são o mesmo time: o nome sem "team" e sem pontuação é a chave. */
const teamKey = (name: string) => name.toLowerCase().replace(/^team\s+/, '').replace(/\s+(team|gaming|esports?|club)$/, '').replace(/[^a-z0-9]/g, '');

/** Jogador repetido (trocou de time no meio de 2026): fica só no time que o usuário escolheu. */
const STAY_AT = new Map(Object.entries((rawResolutions as { stayAt: Record<string, string> }).stayAt).map(([nick, team]) => [nick.toLowerCase(), teamKey(team)]));
const staysIn = (nick: string, teamName: string): boolean | undefined => {
  const key = STAY_AT.get(nick.toLowerCase());
  return key === undefined ? undefined : key === teamKey(teamName);
};

/** Função escrita de qualquer jeito ("rifle", "AWPer", "lurk", "Suporte") para uma chave só. */
const roleId = (raw: string | undefined) => {
  const value = (raw ?? '').toLowerCase();
  if (value.startsWith('awp')) return 'awper';
  if (value.startsWith('igl') || value.includes('leader')) return 'igl';
  if (value.startsWith('entry')) return 'entry';
  if (value.startsWith('sup')) return 'support';
  if (value.startsWith('lurk')) return 'lurker';
  return 'rifler';
};

interface SlotFill { team: string; slotRole: string; nick: string; country: string | null; birthYear: number | null; /** Função nova, quando o usuário indicou outra. */ role?: string }
const FILLS = (rawFills as unknown as { fills: SlotFill[] }).fills;

/** Troca nomes gerados pelas sugestões do usuário, só quando o jogador está livre (não joga em outro time, não foi
 *  resolvido para outro time e não é uma promessa curada). A vaga certa é a da mesma função. */
function applyFills(orgs: Map<string, SceneOrg>) {
  const taken = new Set<string>();
  for (const org of orgs.values()) for (const member of org.roster) if (!member.generated) taken.add(member.nick.toLowerCase());
  for (const fill of FILLS) {
    const nick = fill.nick.toLowerCase();
    const org = orgs.get(teamKey(fill.team));
    if (!org || taken.has(nick) || isProspectNick(fill.nick) || staysIn(fill.nick, fill.team) === false) continue;
    const slots = org.roster.filter((member) => member.generated);
    const slot = slots.find((member) => roleId(member.roles[0]) === roleId(fill.slotRole)) ?? slots[0];
    if (!slot) continue;
    taken.add(nick);
    const member: SceneRosterMember = { nick: fill.nick, country: fill.country, birthDate: fill.birthYear ? `${fill.birthYear}-07-01` : null, roles: fill.role ? [roleId(fill.role)] : slot.roles, catalogBaseId: null, prospect: null };
    orgs.set(teamKey(fill.team), { ...org, roster: org.roster.map((other) => (other === slot ? member : other)) });
  }
}

interface RosterOverride { team: string; members: Array<{ nick: string; country?: string | null; role?: string }> }
const OVERRIDES = (rawOverrides as unknown as { teams: RosterOverride[] }).teams;
const LINEUP_ROLES = ['igl', 'awp', 'entry', 'support', 'lurker'];

/**
 * Elencos atuais informados pelo usuário (Legacy, ODDIK, Folha Amarela…): vencem coleta, planilhas e resoluções.
 * Quem já existe na cena leva os dados dele (catálogo, nascimento, função); quem sai de outro time abre vaga
 * com a mesma função.
 */
function applyOverrides(orgs: Map<string, SceneOrg>, known: Map<string, SceneRosterMember>) {
  const claimed = new Map<string, string>();
  for (const override of OVERRIDES) for (const member of override.members) claimed.set(member.nick.toLowerCase(), teamKey(override.team));
  for (const [key, org] of orgs) {
    const kept = org.roster.filter((member) => (claimed.get(member.nick.toLowerCase()) ?? key) === key);
    if (kept.length === org.roster.length) continue;
    const gone = org.roster.filter((member) => !kept.includes(member)).map((member) => member.roles[0] ?? 'rifler');
    orgs.set(key, { ...org, roster: generatedRoster(org.name, orgNationOf(kept), [], kept, gone) });
  }
  for (const override of OVERRIDES) {
    const key = teamKey(override.team);
    const org = orgs.get(key);
    if (!org) continue;
    const members = override.members.map((entry): SceneRosterMember => {
      const base = known.get(entry.nick.toLowerCase());
      const roles = entry.role ? [entry.role] : base?.roles.length ? base.roles : [];
      return base
        ? { ...base, nick: entry.nick, country: entry.country ?? base.country, roles, generated: undefined }
        : { nick: entry.nick, country: entry.country ?? null, birthDate: null, roles, catalogBaseId: null, prospect: null };
    });
    // Quem veio sem função ganha uma das que faltam na lineup.
    const free = LINEUP_ROLES.filter((role) => !members.some((member) => roleId(member.roles[0]) === roleId(role)));
    const roster = members.map((member) => (member.roles.length ? member : { ...member, roles: [free.shift() ?? 'rifler'] }));
    orgs.set(key, { ...org, roster });
  }
}

/** Tira de cada time quem fica em outro e completa a vaga com a mesma função (nome gerado). Time que perde 4 ou
 *  5 é cópia de outro na coleta (Luminosity com a lineup do Monte): some, e o id aponta para onde o elenco foi. */
function applyStayRules(org: SceneOrg): SceneOrg | { duplicateOf: string; id: string } {
  const kept = org.roster.filter((member) => staysIn(member.nick, org.name) !== false);
  if (kept.length === org.roster.length) return org;
  const gone = org.roster.filter((member) => !kept.includes(member));
  if (org.roster.length >= 4 && gone.length >= 4) {
    const targets = new Map<string, number>();
    for (const member of gone) {
      const target = STAY_AT.get(member.nick.toLowerCase());
      if (target) targets.set(target, (targets.get(target) ?? 0) + 1);
    }
    return { id: org.id, duplicateOf: [...targets].sort((a, b) => b[1] - a[1])[0][0] };
  }
  return { ...org, roster: generatedRoster(org.name, orgNationOf(kept), [], kept, gone.map((member) => member.roles[0] ?? 'rifler')) };
}

/** Um time do ranking mundial real (HLTV de 21/12/2026), já casado com a cena por scripts/apply-hltv-ranking.ts. */
export interface RealRankingTeam {
  rank: number;
  /** Nome na HLTV. */
  name: string;
  points: number;
  change: string;
  /** Org da cena que é este time (id estável para os saves) ou o id do time novo. */
  orgId: string;
  /** Nome novo da org (rebrand: 3DMAX virou Envy); ausente = a org mantém o nome do jogo. */
  rename?: string;
  /** Time que o jogo não tinha: nível pelo ranking (D11/D12), país do núcleo e região. */
  newOrg?: { level: number; country: string | null; region: Region };
  /** O elenco da HLTV com a identidade conhecida de cada um (país, nascimento, funções, catálogo); `formerNick` é
   *  a grafia antiga na cena (dev1ce virou device). Menos de 5: o gerador completa. */
  roster: Array<SceneRosterMember & { formerNick?: string }>;
}
export interface RealRankingFile {
  source: string;
  teams: RealRankingTeam[];
  /** Times do ranking anterior que saíram da lista: seguem na cena, sem posição, com quem não foi para outro time. */
  former?: RealRankingTeam[];
  /** Ids de orgs fundidas (duplicadas) para a org que ficou: saves antigos continuam achando o time. */
  aliases: Record<string, string>;
}
export const realRanking = rawRealRanking as unknown as RealRankingFile;

/** Nicks de todo jogador do ranking real: o gerador nunca cria um sósia deles. */
const REAL_RANKING_NICKS = [...realRanking.teams, ...(realRanking.former ?? [])].flatMap((team) => team.roster.flatMap((member) => [member.nick, ...(member.formerNick ? [member.formerNick] : [])]));

/** Tier S: os 8 melhores do ranking real; tier 1: do 9º ao 16º (finalistas e semifinalistas de Major, top da HLTV). */
export const TIER_S_RANK = 8;
export const ELITE_RANK = 16;

/** Força de um time do Tier A que está no ranking real: cai 0,4 por posição depois do 16º, nunca abaixo de 78. */
const tierAPower = (rank: number) => Math.max(78, 84 - (rank - ELITE_RANK) * 0.4);

/** Nível base mínimo pelo ranking real fora do top 16 (D11): do 17º ao 30º, Tier A (nível 2); do 31º ao 60º,
 *  Tier B (nível 3). null: o top 16 segue a regra de cima e quem está abaixo do 60º não tem piso. */
export function rankFloorLevel(rank: number | null): number | null {
  if (rank === null || rank <= ELITE_RANK || rank > 60) return null;
  return rank <= 30 ? 2 : 3;
}

/** Time subestimado na coleta (Fnatic, Imperial e Virtus.pro vieram no Tier C) sobe para o nível que o ranking real
 *  pede, com a força desse nível. Só sobe: quem já está no nível ou acima não muda. */
export function liftByRealRank(org: SceneOrg): SceneOrg {
  const rank = org.worldRank ?? null;
  const floor = rankFloorLevel(rank);
  if (floor === null || org.level <= floor) return org;
  const power = floor === 2 ? tierAPower(rank!) : ORG_BASE_POWER[floor];
  return { ...org, level: floor, power: Math.round(power * 10) / 10 };
}

/**
 * A cena coletada marca como nível 1 todo mundo que jogou o Major (36 times, de Vitality a Rare Atom) e tem
 * times duplicados ("Team Vitality" no 2, "Vitality" no 1). Aqui: um time por nome (fica o de nível mais alto),
 * nível 1 só para o top 16 do ranking real, o resto do Major desce para o 2, e a força segue o ranking.
 */
/** Região de um time: pelo país; sem país, pelo circuito dos campeonatos coletados (CCT South America…). */
function regionOfOrg(org: SceneOrg): Region {
  if (org.country) return regionOf(org.country);
  const names = org.tournaments.map((tournament) => tournament.name).join(' ');
  if (/South America/i.test(names)) return 'sa';
  if (/North America/i.test(names)) return 'na';
  if (/Oceania/i.test(names)) return 'oce';
  if (/Asia/i.test(names)) return 'asia';
  return 'eu';
}

/** Quanto o time já jogou de alto nível na coleta: o melhor tier de campeonato (S > A > B > C) e quantos jogou. */
const TOURNAMENT_TIER_SCORE: Record<string, number> = { S: 40, A: 30, B: 20, C: 10 };
const sceneScore = (org: SceneOrg) =>
  Math.max(0, ...org.tournaments.map((tournament) => TOURNAMENT_TIER_SCORE[tournament.tier] ?? 5)) + org.tournaments.length;

/**
 * Pirâmide por região: a coleta tem 71 times de CCT/GC na América do Sul para 8 no Challenger, e a Oceania tem 2
 * Challengers. Cada região ganha um mínimo de Tier 2 e Challenger, subindo os times da região que jogaram mais
 * alto (academias não sobem). A Europa já tem pirâmide cheia e não mexe.
 */
const REGION_FLOOR: Record<Region, { 2: number; 3: number }> = { sa: { 2: 8, 3: 16 }, na: { 2: 6, 3: 10 }, asia: { 2: 6, 3: 12 }, oce: { 2: 3, 3: 6 }, eu: { 2: 0, 3: 0 } };
function rebalanceTiers(orgs: SceneOrg[]): SceneOrg[] {
  const levels = new Map(orgs.map((org) => [org.id, org.level]));
  for (const region of Object.keys(REGION_FLOOR) as Region[]) {
    for (const level of [2, 3] as const) {
      const here = orgs.filter((org) => org.region === region && levels.get(org.id) === level).length;
      const candidates = orgs
        .filter((org) => org.region === region && levels.get(org.id) === level + 1 && realCount(org) >= REAL_CORE && !/academy|junior|talent|nxt/i.test(org.name))
        .sort((a, b) => sceneScore(b) - sceneScore(a) || a.name.localeCompare(b.name));
      for (const org of candidates.slice(0, Math.max(0, REGION_FLOOR[region][level] - here))) levels.set(org.id, level);
    }
  }
  return orgs.map((org) => {
    const level = levels.get(org.id)!;
    return level === org.level ? org : { ...org, level, power: ORG_BASE_POWER[level] };
  });
}

const IDENTITY_COUNTRY = (rawIdentities as unknown as { players: Record<string, { country?: string | null }> }).players;

/** País pelo arquivo de identidades do jogo (yuurih, KSCERATO e FalleN vieram sem país na coleta). */
const identityCountry = (member: SceneRosterMember): string | null =>
  countryOfFlag(IDENTITY_COUNTRY[(member.catalogBaseId ?? member.nick).toLowerCase()]?.country);

/** Quem veio sem país na coleta ganha o do arquivo de identidades, quando ele tem; o resto continua null. */
const withKnownCountry = (member: SceneRosterMember): SceneRosterMember => {
  if (member.country) return member;
  const country = identityCountry(member);
  return country ? { ...member, country } : member;
};

/** Até este nível (Tier S, A e B) só joga gente real; inventado, só no Tier C (decisão do dono, 2026-12-24). */
export const REAL_ONLY_LEVEL = 3;
/** Quantos jogadores reais um time precisa ter para seguir no Tier B ou acima (as outras vagas são cobertas por gente
 *  real); com menos, começa no Tier C. */
export const REAL_CORE = 3;
const realCount = (org: SceneOrg) => org.roster.filter((member) => !member.generated).length;

function dropWithoutRealCore(org: SceneOrg): SceneOrg {
  return org.level > REAL_ONLY_LEVEL || realCount(org) >= REAL_CORE ? org : { ...org, level: 4, power: ORG_BASE_POWER[4] };
}

/** Um jogador real em career-real-players.game.json (scripts/build-career-real-players.ts). */
export interface RealPlayerEntry { nick: string; country: string | null; birthDate: string | null; roles: string[]; catalogBaseId: string | null }
interface RealPlayersFile {
  /** Estimativas por nick (minúsculo), só para o que não é conhecido: `born` pelo id da HLTV, `country` pelo time. */
  estimates: Record<string, { born?: number; country?: string }>;
  /** Vagas que a HLTV não lista (Tier S, A e B), cobertas por gente real: do próprio banco, da base ou sem time. */
  seats: Array<{ orgId: string; via: 'banco' | 'ex-titular' | 'base' | 'sem time'; player: RealPlayerEntry }>;
  /** Reais sem time na cena do jogo em 2026 (a situação real deles não foi conferida), com o nível onde procuram vaga. */
  free: Array<{ level: number; player: RealPlayerEntry }>;
}
const realPlayers = rawRealPlayers as unknown as RealPlayersFile;

/** Leva as estimativas (idade e país) para quem não tem o dado real, sempre nos campos de estimativa. */
export function withEstimates(member: SceneRosterMember): SceneRosterMember {
  if (member.generated || member.careerMade) return member;
  const guess = realPlayers.estimates[member.nick.toLowerCase()];
  if (!guess) return member;
  const born = guess.born !== undefined && !member.birthDate ? guess.born : undefined;
  const country = guess.country !== undefined && !member.country ? guess.country : undefined;
  return born === undefined && country === undefined ? member : { ...member, ...(born !== undefined ? { birthGuess: born } : {}), ...(country !== undefined ? { countryGuess: country } : {}) };
}

/** Quem está na lista de transferências do time (banco com fonte): cobre a vaga, mas é o primeiro a sair. */
const TRANSFER_LISTED = new Set((rawBench as { bench: Array<{ orgId: string; nick: string; transferListed?: boolean }> }).bench.filter((entry) => entry.transferListed).map((entry) => `${entry.orgId}:${entry.nick.toLowerCase()}`));

/** As vagas abertas do Tier S, A e B com os jogadores reais do arquivo, na função da vaga quando ele não tem uma. Quem veio
 *  da base abre a vaga dele lá (Tier C, com nick gerado). */
function coverSeats(orgs: SceneOrg[]): SceneOrg[] {
  const covers = new Map<string, RealPlayersFile['seats']>();
  for (const seat of realPlayers.seats) covers.set(seat.orgId, [...(covers.get(seat.orgId) ?? []), seat]);
  const starters = new Map(orgs.flatMap((org) => org.roster.filter((member) => !member.generated).map((member) => [member.nick.toLowerCase(), org.id] as const)));
  const lent = new Set<string>();
  const covered = orgs.map((org): SceneOrg => {
    if (org.level > REAL_ONLY_LEVEL) return org;
    const queue = (covers.get(org.id) ?? []).filter((seat) => seat.via === 'base' || !starters.has(seat.player.nick.toLowerCase()));
    if (!queue.length) return org;
    return {
      ...org,
      roster: org.roster.map((member) => {
        if (!member.generated) return member;
        const seat = queue.shift();
        if (!seat) return member;
        const key = seat.player.nick.toLowerCase();
        if (starters.has(key)) lent.add(`${starters.get(key)}:${key}`);
        return {
          ...seat.player, prospect: null, roles: seat.player.roles.length ? seat.player.roles : member.roles, coverOf: org.id,
          ...(TRANSFER_LISTED.has(`${org.id}:${key}`) ? { transferListed: true } : {})
        };
      })
    };
  });
  return covered.map((org) => {
    const gone = org.roster.filter((member) => member.coverOf !== org.id && lent.has(`${org.id}:${member.nick.toLowerCase()}`));
    const kept = gone.length ? org.roster.filter((member) => !gone.includes(member)) : org.roster;
    const roster = gone.length ? generatedRoster(org.name, orgNationOf(kept), [], kept, gone.map((member) => member.roles[0] ?? 'rifler')) : kept;
    return { ...org, roster: roster.map(withEstimates) };
  });
}

/** Posição e pontos do ranking real por org (o id que a cena usa). */
const REAL_RANK = new Map(realRanking.teams.map((team) => [team.orgId, team]));

const LINEUP_SLOTS = ['igl', 'awp', 'entry', 'support', 'lurker'];

/** Completa até 5 o elenco que a HLTV listou com 3 ou 4: as vagas que faltam ganham as funções que ninguém cobre. */
function filledRoster(name: string, members: SceneRosterMember[]): SceneRosterMember[] {
  if (members.length >= 5) return members;
  const covered = new Set(members.map((member) => roleId(member.roles[0])));
  const missing = LINEUP_SLOTS.filter((role) => !covered.has(roleId(role)));
  return generatedRoster(name, orgNationOf(members), [], members, missing);
}

/**
 * Aplica o ranking real (D12) sobre a cena: cada time do ranking fica com o elenco da HLTV (e o nome novo, no
 * rebrand), os times novos entram com o nível do ranking, e quem saiu de um time fora do ranking para um time do
 * ranking abre vaga com a mesma função (nome gerado). Quem estava num time do ranking e não aparece em nenhum sai do
 * mundo. Nenhuma org some: os ids continuam os mesmos para os saves.
 */
export function applyRealRanking(orgs: SceneOrg[], file: RealRankingFile): SceneOrg[] {
  const listed = [...file.teams, ...(file.former ?? [])];
  const byOrg = new Map(listed.map((team) => [team.orgId, team]));
  const claimed = new Set(listed.flatMap((team) => team.roster.flatMap((member) => [member.nick, member.formerNick ?? member.nick].map((nick) => nick.toLowerCase()))));
  const rosterOf = (team: RealRankingTeam, name: string) => filledRoster(name, team.roster.map(({ formerNick: _former, ...member }) => member));
  const known = new Set(orgs.map((org) => org.id));
  const updated = orgs.map((org): SceneOrg => {
    const team = byOrg.get(org.id);
    if (team) {
      const name = team.rename ?? org.name;
      return { ...org, name, roster: rosterOf(team, name) };
    }
    const kept = org.roster.filter((member) => !claimed.has(member.nick.toLowerCase()));
    if (kept.length === org.roster.length) return org;
    const gone = org.roster.filter((member) => !kept.includes(member)).map((member) => member.roles[0] ?? 'rifler');
    return { ...org, roster: generatedRoster(org.name, orgNationOf(kept), [], kept, gone) };
  });
  const added = listed.filter((team) => team.newOrg && !known.has(team.orgId)).map((team): SceneOrg => ({
    id: team.orgId,
    name: team.name,
    level: team.newOrg!.level,
    country: team.newOrg!.country,
    calendarDensity: team.newOrg!.level === 2 ? 9 : 10,
    tournaments: [],
    roster: rosterOf(team, team.name),
    sources: [{ tournament: 'Ranking mundial da HLTV (2026)', url: 'https://www.hltv.org/ranking/teams' }],
    region: team.newOrg!.region
  }));
  return [...updated, ...added];
}

/** Times que a coleta trouxe sem país (e alguns, por isso, na região errada). BORRACHEIROS foi o dono do jogo que apontou;
 *  os outros, pelos jogadores de país conhecido ou que vieram de times brasileiros. */
const ORG_COUNTRY: Record<string, string> = Object.fromEntries([
  'borracheiros-2026', 'guara-esports-2026', 'joga-de-terno-2026', 'alzon-2026', 'red-feet-2026', 'herewegoagain-2026', 'magicos-2026',
  'internet-kings-2026', 'lospegadinhas-2026', 'sukeban-2026', 'your-end-2026-11', 'sementes-do-mal-2026-11', 'underworld-2026'
].map((id) => [id, 'Brazil']));

const normalized = (() => {
  const byKey = new Map<string, SceneOrg>();
  const alias = new Map<string, string>();
  // Times coletados sem elenco: a planilha do usuário, ou jogadores gerados (país pelo circuito que jogaram).
  reserveNicks(scene.orgs.flatMap((org) => org.roster.map((member) => member.nick)));
  // O gerador não cria sósia de ninguém real: cena, catálogo inteiro (lendas incluídas), sugestões e promessas.
  reserveLookalikes([
    ...scene.orgs.flatMap((org) => org.roster.map((member) => member.nick)),
    ...(rawPlayers as Array<{ nickname?: string }>).flatMap((player) => (player.nickname ? [player.nickname] : [])),
    ...FILLS.map((fill) => fill.nick),
    ...REAL_RANKING_NICKS
  ]);
  setStayRule(staysIn);
  const collected = scene.orgs.map((org): SceneOrg => {
    if (org.roster.length >= 5) return org;
    const country = org.country ?? countryFromTournaments(org);
    return { ...org, country, roster: sheetRosterFor(org.name) ?? generatedRoster(org.name, country, [], org.roster) };
  });
  // Os times do guia de campeonatos que a coleta não trouxe, com a planilha de elencos do usuário.
  const collectedKeys = new Set(collected.map((org) => teamKey(org.name)));
  const extras = extraSceneOrgs((name) => collectedKeys.has(teamKey(name)));
  const duplicates: Array<{ id: string; duplicateOf: string }> = [];
  for (const resolved of [...collected, ...extras].map(applyStayRules)) {
    if ('duplicateOf' in resolved) { duplicates.push(resolved); continue; }
    const org = resolved;
    const key = teamKey(org.name);
    const kept = byKey.get(key);
    if (!kept) { byKey.set(key, org); continue; }
    const [winner, loser] = org.level < kept.level ? [org, kept] : [kept, org];
    byKey.set(key, winner);
    alias.set(loser.id, winner.id);
  }
  for (const duplicate of duplicates) {
    const target = byKey.get(duplicate.duplicateOf);
    if (target) alias.set(duplicate.id, target.id);
  }
  applyFills(byKey);
  // Os dados de cada jogador conhecido (o da coleta primeiro, que tem catálogo e nascimento).
  const known = new Map<string, SceneRosterMember>();
  for (const org of [...scene.orgs, ...byKey.values()]) for (const member of org.roster) {
    const key = member.nick.toLowerCase();
    if (!member.generated && (!known.has(key) || (!known.get(key)!.catalogBaseId && member.catalogBaseId))) known.set(key, member);
  }
  applyOverrides(byKey, known);
  const before = [...byKey.values()];
  // O ranking real (D12; hoje o de 21/12/2026) vence tudo o que veio antes: elencos, nomes e times novos. Org que virou
  // a mesma de outra num rebrand (KOI ficou com o elenco da Iberian Soul) sai, e o id dela abre a que ficou.
  for (const [from, to] of Object.entries(realRanking.aliases)) alias.set(from, to);
  const orgs = applyRealRanking(before.filter((org) => !(org.id in realRanking.aliases)), realRanking).map((org): SceneOrg => {
    const real = REAL_RANK.get(org.id);
    const rank = real?.rank ?? null;
    const elite = rank !== null && rank <= ELITE_RANK;
    const level = elite ? (rank! <= TIER_S_RANK ? 0 : 1) : org.level === 1 ? 2 : org.level;
    const power = elite ? 92.5 - rank! * 0.5 : level === 2 && rank !== null ? tierAPower(rank) : ORG_BASE_POWER[level];
    const country = org.country ?? ORG_COUNTRY[org.id] ?? null;
    return { ...org, country, roster: org.roster.map(withKnownCountry), level, worldRank: rank, worldPoints: real?.points ?? null, power: Math.round(power * 10) / 10, region: ORG_COUNTRY[org.id] && !org.country ? regionOf(country) : org.region ?? regionOfOrg(org) };
  });
  // Time sem base de jogadores reais desce para o Tier C antes da pirâmide por região (que só sobe quem tem a base). O
  // piso do ranking real vem por último.
  const open = rebalanceTiers(orgs.map(dropWithoutRealCore)).map(liftByRealRank);
  return { orgs: coverSeats(open), open, alias, before };
})();

export const sceneOrgs = normalized.orgs;
/** A cena com as vagas ainda abertas (antes de career-real-players.game.json): só para o script que as cobre. */
export const sceneWithOpenSeats: readonly SceneOrg[] = normalized.open;
/** A cena antes do ranking real (coleta, planilhas, resoluções e elencos informados): só para o script que casa o
 *  ranking da HLTV com a cena (scripts/apply-hltv-ranking.ts). O jogo lê `sceneOrgs`. */
export const sceneBeforeRealRanking: readonly SceneOrg[] = normalized.before;

interface BenchFileEntry { orgId: string; nick: string; /** Na lista de transferências do time. */ transferListed?: boolean }
interface FreeAgentFileEntry { nick: string; lastOrgId: string }
const benchFile = rawBench as { bench: BenchFileEntry[]; freeAgents?: FreeAgentFileEntry[] };

/** A identidade do jogador na coleta da cena (país, nascimento, função): primeiro no time indicado, depois em qualquer um
 *  (quem foi para o banco de outro time). Quem já é titular em algum time não entra no banco nem fica sem time. */
function collectedMember(nick: string, orgId: string, starters: Set<string>): SceneRosterMember | null {
  const key = nick.toLowerCase();
  if (starters.has(key)) return null;
  const inOrg = sceneBeforeRealRanking.find((candidate) => candidate.id === orgId)?.roster.find((member) => member.nick.toLowerCase() === key && !member.generated);
  const found = inOrg ?? sceneBeforeRealRanking.flatMap((org) => org.roster).find((member) => member.nick.toLowerCase() === key && !member.generated);
  if (!found) return null;
  const overall = memberCatalogOverall(found);
  return { ...found, ...(overall !== null ? { overall } : {}) };
}

/** Um jogador que não é titular em dezembro de 2026 (banco, sem time ou parado), para os elencos do começo do ano. */
export const pastMember = (nick: string): SceneRosterMember | null => {
  if (!pastMembers.has(nick)) {
    const member = collectedMember(nick, '', new Set()) ?? UNCOLLECTED[nick];
    pastMembers.set(nick, member ? withEstimates(member) : null);
  }
  return pastMembers.get(nick)!;
};
const pastMembers = new Map<string, SceneRosterMember | null>();
/** Titular de 2026 que a coleta não trouxe (idade não publicada). */
const UNCOLLECTED: Record<string, SceneRosterMember | undefined> = {
  Alkaren: { nick: 'Alkaren', country: 'Kazakhstan', birthDate: null, roles: ['awp'], catalogBaseId: null, prospect: null }
};

const startersOfScene = () => new Set(sceneOrgs.flatMap((org) => org.roster.map((member) => member.nick.toLowerCase())));

/** Quem está no banco de cada time no começo da carreira (career-bench.game.json): o ranking da HLTV só traz os 5
 *  titulares, então quem foi para o banco sumia do mundo. */
export function initialBenches(): Map<string, SceneRosterMember[]> {
  const benches = new Map<string, SceneRosterMember[]>();
  const starters = startersOfScene();
  const seen = new Set<string>();
  for (const entry of benchFile.bench) {
    const org = sceneOrgById.get(entry.orgId);
    const member = org ? collectedMember(entry.nick, org.id, starters) : null;
    if (!org || !member || seen.has(member.nick.toLowerCase())) continue;
    seen.add(member.nick.toLowerCase());
    benches.set(org.id, [...(benches.get(org.id) ?? []), withEstimates(member)]);
  }
  return benches;
}

/** Quem começa a carreira sem time (free agent), com o nível do último time (onde ele procura vaga). */
export function initialFreeAgents(): Array<{ member: SceneRosterMember; level: number }> {
  const starters = startersOfScene();
  const benched = new Set(benchFile.bench.map((entry) => entry.nick.toLowerCase()));
  const seen = new Set<string>();
  const free: Array<{ member: SceneRosterMember; level: number }> = [];
  for (const entry of benchFile.freeAgents ?? []) {
    const key = entry.nick.toLowerCase();
    if (benched.has(key) || seen.has(key)) continue;
    const member = collectedMember(entry.nick, entry.lastOrgId, starters);
    if (!member) continue;
    seen.add(key);
    free.push({ member: withEstimates(member), level: sceneOrgById.get(entry.lastOrgId)?.level ?? 3 });
  }
  for (const { player, level } of realPlayers.free) {
    const key = player.nick.toLowerCase();
    if (starters.has(key) || benched.has(key) || seen.has(key)) continue;
    seen.add(key);
    const member: SceneRosterMember = { ...player, prospect: null };
    const overall = memberCatalogOverall(member);
    free.push({ member: withEstimates(overall === null ? member : { ...member, overall }), level });
  }
  return free;
}

/** País do jogador para a call e para a carta: o da coleta; sem ele, o do catálogo do jogo (ZywOo, apEX e ropz
 *  vieram sem país) e, por fim, o do time (BORRACHEIROS sem nenhum país é brasileiro). O mundo (trocas e times
 *  nacionais) lê o da coleta completado pelo arquivo de identidades (withKnownCountry), nunca o do time. */
export function memberCountryIn(member: SceneRosterMember, org?: { country: string | null } | null): string | null {
  if (member.country) return member.country;
  return identityCountry(member) ?? member.countryGuess ?? org?.country ?? null;
}

/** O elenco com o país de todos resolvido (para o idioma da call). */
export const resolvedRoster = (org: { roster: SceneRosterMember[]; country: string | null }): SceneRosterMember[] =>
  org.roster.map((member) => (member.country ? member : { ...member, country: memberCountryIn(member, org) }));
const orgsById = new Map(sceneOrgs.map((org) => [org.id, org]));
/** Busca por id; ids de times duplicados (saves antigos) caem no time que ficou. */
export const sceneOrgById = {
  get: (id: string): SceneOrg | undefined => orgsById.get(id) ?? orgsById.get(normalized.alias.get(id) ?? ''),
  has: (id: string): boolean => orgsById.has(id) || normalized.alias.has(id)
};
export const calibration = rawCalibration as unknown as AgingCalibration;

export const orgsByLevel = (level: number): SceneOrg[] => sceneOrgs.filter((org) => org.level === level);
export const sceneCountries = [...new Set(sceneOrgs.map((org) => org.country).filter((country): country is string => Boolean(country)))].sort();


/** Como a função do jogo casa com as funções escritas na Liquipedia (infobox roles). */
export const ROLE_ALIASES: Record<PlayerRole, string[]> = {
  awper: ['awp', 'awper', 'sniper'],
  rifler: ['rifler', 'rifle'],
  entry: ['entry', 'entry fragger', 'aggressive'],
  igl: ['igl', 'in-game leader', 'captain'],
  lurker: ['lurk', 'lurker'],
  support: ['support', 'suporte']
};

const ROLES = Object.keys(ROLE_ALIASES) as PlayerRole[];

/** Overall do jogador no catálogo (o ano mais recente), para pôr a força real dele em quadra. */
const CATALOG_OVERALL: Map<string, number> = (() => {
  const latest = new Map<string, { year: number; overall: number }>();
  for (const player of rawPlayers as Array<{ baseId?: string; overall?: number; year?: number }>) {
    const baseId = player.baseId?.toLowerCase();
    if (!baseId || typeof player.overall !== 'number') continue;
    const year = player.year ?? 0;
    const current = latest.get(baseId);
    if (!current || year >= current.year) latest.set(baseId, { year, overall: player.overall });
  }
  return new Map([...latest].map(([baseId, entry]) => [baseId, entry.overall]));
})();

/** Primeiro ano do jogador no catálogo (estreia no topo), por baseId. */
const CATALOG_FIRST_YEAR: Map<string, number> = (() => {
  const first = new Map<string, number>();
  for (const player of rawPlayers as Array<{ baseId?: string; year?: number }>) {
    const baseId = player.baseId?.toLowerCase();
    if (!baseId || !player.year) continue;
    first.set(baseId, Math.min(first.get(baseId) ?? 9999, player.year));
  }
  return first;
})();

/** Mediana real de idade de estreia no topo (calibração da carreira). */
const ENTRY_AGE = 22;

/**
 * Ano de nascimento: o da coleta (Liquipedia) ou, sem ele, uma ESTIMATIVA pela estreia no catálogo (estreia
 * aos 22, a mediana real). FalleN estreia em 2013 no catálogo, o que dá 1991, o ano real. Sem nenhum dos dois, null.
 */
/** Ano em que o jogador apareceu no topo (primeiro ano no catálogo), quando ele está no catálogo. */
export const memberDebutYear = (member: SceneRosterMember): number | null =>
  (member.catalogBaseId ? CATALOG_FIRST_YEAR.get(member.catalogBaseId.toLowerCase()) ?? null : null);

const BIRTH = rawBirthYears as unknown as { players: Record<string, number>; announcedRetirement: Record<string, number | string>; guaranteedContract: Record<string, number | string>; mentor: Record<string, string> };
const birthKey = (member: SceneRosterMember) => (member.catalogBaseId ?? member.nick).toLowerCase();

/** Ano a partir do qual o jogador já falou em parar (FalleN em 2027; o contrato garantido segura até ele acabar); null para quem não anunciou. */
export function announcedRetirementYear(member: SceneRosterMember): number | null {
  const year = BIRTH.announcedRetirement[birthKey(member)] ?? BIRTH.announcedRetirement[member.nick.toLowerCase()];
  return typeof year === 'number' ? year : null;
}

/** Até que ano (inclusive) o time garantiu o elenco inteiro; null para quem não garantiu. */
export function guaranteedUntil(orgId: string): number | null {
  const year = BIRTH.guaranteedContract[orgId];
  return typeof year === 'number' ? year : null;
}

/** Os times que têm um veterano formando gente nova (id). */
export const MENTOR_ORGS: readonly string[] = Object.keys(BIRTH.mentor).filter((key) => key !== '_sobre');

/** O veterano que forma gente nova no time, se ele está neste elenco. */
export function mentorIn(org: Pick<SceneOrg, 'id' | 'roster'>): SceneRosterMember | null {
  const nick = BIRTH.mentor[org.id];
  return (nick && org.roster.find((member) => memberNick(member) === nick)) || null;
}

/** De quem pode ser a vaga que se abre para você: com o mentor no time, só a de quem é de fora do país do núcleo (ou,
 *  se não há ninguém de fora, a de qualquer um menos ele). */
export function openSeatsOf(org: Pick<SceneOrg, 'id' | 'roster'>): SceneRosterMember[] {
  const mentor = mentorIn(org);
  if (!mentor) return org.roster;
  const nation = orgIdentity(org.id).nation;
  const foreign = org.roster.filter((member) => member !== mentor && nationOf(member) !== nation);
  return foreign.length ? foreign : org.roster.filter((member) => member !== mentor);
}

export function memberBirthYear(member: SceneRosterMember): number | null {
  if (member.birthDate) return Number(member.birthDate.slice(0, 4));
  const known = BIRTH.players[birthKey(member)] ?? BIRTH.players[member.nick.toLowerCase()];
  if (known) return known;
  const first = member.catalogBaseId ? CATALOG_FIRST_YEAR.get(member.catalogBaseId.toLowerCase()) : undefined;
  return first ? first - ENTRY_AGE : null;
}

/** O país que conta para a identidade dos times: o real ou, sem ele, o estimado (countryGuess). Não é para mostrar. */
export const nationOf = (member: SceneRosterMember): string | null => member.country ?? member.countryGuess ?? null;

/** Ano de nascimento para o mundo envelhecer o jogador: o conhecido ou, sem ele, o estimado. */
export const memberBornFor = (member: SceneRosterMember): number | null =>
  (member.birthDate ? null : member.birthGuess) ?? memberBirthYear(member); // a estimativa só existe quando o ano não é conhecido

/** A idade do jogador é estimada? (pelo id da HLTV ou pela estreia no catálogo, sem nascimento conhecido) */
export function isAgeEstimated(member: SceneRosterMember): boolean {
  if (member.birthDate || BIRTH.players[birthKey(member)] || BIRTH.players[member.nick.toLowerCase()]) return false;
  return memberBornFor(member) !== null;
}

/** País do time: o de 3+ jogadores do elenco (time nacional, ex. MongolZ, TYLOO); misto = null (internacional). */
export function orgNation(roster: SceneRosterMember[]): string | null {
  const counts = new Map<string, number>();
  for (const member of roster) {
    const country = nationOf(member);
    if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
  }
  const [country, count] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [null, 0];
  return country && count >= 3 ? country : null;
}

/** Faz sentido o jogador desse país ir para esse time? Time nacional só leva do próprio país (sem país conhecido não
 *  passa); misto aceita todos. */
export function nationFits(roster: SceneRosterMember[], country: string | null | undefined): boolean {
  const nation = orgNation(roster);
  return !nation || nation === country;
}

/** Quantos do país (ou da América do Sul) um time com identidade mantém no elenco. */
export const IDENTITY_CORE = 3;

/** A cara do time, tirada do elenco de partida (temporada 1). */
export interface OrgIdentity {
  /** País de 3+ jogadores do elenco de partida (FURIA e paiN brasileiras, MongolZ mongol). */
  nation: string | null;
  /** Time da região SA: mantém sul-americanos, brasileiros ou não. */
  southAmerican: boolean;
}

const isSouthAmerican = (country: string | null | undefined): boolean => Boolean(country) && regionOf(country) === 'sa';

const identities = new Map<string, OrgIdentity>();
/** A identidade do time pelo elenco de partida (o de sceneOrgs, com os países do arquivo de identidades). */
export function orgIdentity(orgId: string): OrgIdentity {
  const org = sceneOrgById.get(orgId);
  if (!org) return { nation: null, southAmerican: false };
  const cached = identities.get(org.id);
  if (cached) return cached;
  const identity = identityOf(org);
  identities.set(org.id, identity);
  return identity;
}

/** A identidade de um elenco de partida (o país estimado de quem não tem o real conta: é o do próprio núcleo). */
export const identityOf = (org: Pick<SceneOrg, 'roster' | 'region'>): OrgIdentity => ({ nation: orgNation(org.roster), southAmerican: org.region === 'sa' });

/** Quantos do elenco contam para a identidade. Jogador sem país conhecido não conta para nada. */
export function identityCounts(identity: OrgIdentity, roster: SceneRosterMember[]): { nation: number; southAmerican: number } {
  let nation = 0;
  let southAmerican = 0;
  for (const member of roster) {
    const country = nationOf(member);
    if (identity.nation && country === identity.nation) nation += 1;
    if (isSouthAmerican(country)) southAmerican += 1;
  }
  return { nation, southAmerican };
}

/**
 * O time continua com a cara dele depois da mudança? Conta o elenco DEPOIS da troca (nunca "o elenco menos quem
 * sai"): pelo menos 3 do país do núcleo e, na região SA, pelo menos 3 sul-americanos. Time que já estava abaixo de
 * 3 (elenco de partida sem país conhecido) não pode cair mais.
 */
export function keepsIdentity(orgId: string, before: SceneRosterMember[], after: SceneRosterMember[], identity: OrgIdentity = orgIdentity(orgId)): boolean {
  if (!identity.nation && !identity.southAmerican) return true;
  const was = identityCounts(identity, before);
  const now = identityCounts(identity, after);
  const holds = (key: 'nation' | 'southAmerican') => now[key] >= Math.min(IDENTITY_CORE, was[key]);
  return (!identity.nation || holds('nation')) && (!identity.southAmerican || holds('southAmerican'));
}

/** O país de quem sobe da base para o time: o do núcleo nacional; num time sul-americano sem núcleo, um
 *  sul-americano (o mais comum do elenco, ou Brasil); no resto, o país sugerido. */
export function coreCountryOf(orgId: string, roster: SceneRosterMember[], fallback: string | null, identity: OrgIdentity = orgIdentity(orgId)): string | null {
  if (identity.nation) return identity.nation;
  if (!identity.southAmerican || isSouthAmerican(fallback)) return fallback;
  const counts = new Map<string, number>();
  for (const member of roster) {
    const country = nationOf(member);
    if (country && isSouthAmerican(country)) counts.set(country, (counts.get(country) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? 'Brazil';
}

const startingLanguage = new Map<string, Language>();
/** O idioma da call de um time da cena: o do elenco de partida, até o elenco inteiro passar a falar outra língua. */
export function orgLanguage(org: { id: string; roster: SceneRosterMember[]; country: string | null }): Language {
  const start = sceneOrgById.get(org.id);
  if (!start) return teamLanguage(resolvedRoster(org));
  let starting = startingLanguage.get(start.id);
  if (starting === undefined) {
    starting = teamLanguage(resolvedRoster(start));
    startingLanguage.set(start.id, starting);
  }
  return teamLanguage(resolvedRoster(org), starting);
}

export function memberCatalogOverall(member: SceneRosterMember): number | null {
  if (member.catalogOverall !== undefined) return member.catalogOverall;
  return member.catalogBaseId ? CATALOG_OVERALL.get(member.catalogBaseId.toLowerCase()) ?? null : null;
}

/** A nota de IGL mais recente de quem já foi IGL no catálogo, por baseId. */
const CATALOG_CALLING: Map<string, number> = new Map(
  (rawPlayers as Array<{ baseId?: string; year?: number | null; role?: string; igl?: number }>).filter((player) => player.baseId && player.role?.includes('igl') && player.igl)
    .sort((a, b) => (a.year ?? 0) - (b.year ?? 0)).map((player) => [player.baseId!.toLowerCase(), player.igl!])
);
/** O quanto este jogador sabe comandar. Real: a nota do catálogo, que não cai com a idade (ler o jogo não depende da mira);
 *  os outros, pelo overall. */
export const callingOf = (baseId: string | null | undefined, overall: number): number => (baseId ? CATALOG_CALLING.get(baseId.toLowerCase()) : undefined) ?? Math.min(99, overall + 8);
export const memberCalling = (member: SceneRosterMember): number => callingOf(member.catalogBaseId, Number(member.overall ?? memberCatalogOverall(member) ?? 70));

/** Grafia do nick no catálogo do jogo (ZywOo, apEX), por baseId. */
const CATALOG_NICK: Map<string, string> = new Map(
  (rawPlayers as Array<{ baseId?: string; nickname?: string }>).filter((player) => player.baseId && player.nickname).map((player) => [player.baseId!.toLowerCase(), player.nickname!])
);

/** O nick como o jogo escreve: a coleta às vezes vem em minúsculas ("zywoo"); o catálogo corrige a grafia. */
export function memberNick(member: SceneRosterMember): string {
  const catalog = member.catalogBaseId ? CATALOG_NICK.get(member.catalogBaseId.toLowerCase()) : undefined;
  return catalog && catalog.toLowerCase() === member.nick.toLowerCase() ? catalog : member.nick;
}

/** Função do jogador no catálogo do jogo (o ano mais recente), para quem a coleta da cena trouxe sem função. */
const CATALOG_ROLE: Map<string, PlayerRole> = (() => {
  const latest = new Map<string, { year: number; role: PlayerRole }>();
  for (const player of rawPlayers as Array<{ baseId?: string; role?: string; year?: number }>) {
    const baseId = player.baseId?.toLowerCase();
    const role = player.role?.split('-')[0] as PlayerRole | undefined;
    if (!baseId || !role || !ROLES.includes(role)) continue;
    const year = player.year ?? 0;
    const current = latest.get(baseId);
    if (!current || year >= current.year) latest.set(baseId, { year, role });
  }
  return new Map([...latest].map(([baseId, entry]) => [baseId, entry.role]));
})();

/** As funções conhecidas de um jogador da cena: as da coleta (na ordem) ou, sem nenhuma, a do catálogo. */
const rolesFromScene = new WeakMap<string[], PlayerRole[]>();
export function memberRoles(member: SceneRosterMember): PlayerRole[] {
  const known = rolesFromScene.get(member.roles);
  if (known) return known;
  const fromScene = member.roles
    .map((listed) => ROLES.find((role) => ROLE_ALIASES[role].includes(listed.toLowerCase().trim())))
    .filter((role): role is PlayerRole => Boolean(role));
  if (fromScene.length) {
    const roles = [...new Set(fromScene)];
    rolesFromScene.set(member.roles, roles);
    return roles;
  }
  const fromCatalog = member.catalogBaseId ? CATALOG_ROLE.get(member.catalogBaseId.toLowerCase()) : undefined;
  return fromCatalog ? [fromCatalog] : [];
}

/** O elenco nas posições do motor (IGL, AWPer, Entry, Lurker, Suporte) pela função real de cada um; quem não
 *  tem função conhecida completa as posições que sobrarem, na ordem do elenco. */
export function rosterBySlot(org: SceneOrg, slots: readonly PlayerRole[]): Array<SceneRosterMember | undefined> {
  const placed: Array<SceneRosterMember | undefined> = slots.map(() => undefined);
  const used = new Set<SceneRosterMember>();
  const place = (match: (member: SceneRosterMember, slot: PlayerRole) => boolean) => {
    slots.forEach((slot, index) => {
      if (placed[index]) return;
      const member = org.roster.find((candidate) => !used.has(candidate) && match(candidate, slot));
      if (member) { placed[index] = member; used.add(member); }
    });
  };
  place((member, slot) => memberRoles(member)[0] === slot); // função principal
  place((member, slot) => memberRoles(member).includes(slot)); // função secundária
  place(() => true); // o resto, na ordem do elenco
  return placed;
}

const academyLinks = (rawAcademies as { academies: Array<{ academyId: string; parentId: string }> }).academies;
const parentByAcademy = new Map(academyLinks.map((link) => [link.academyId, link.parentId]));

/** O time principal da academia (MOUZ NXT → MOUZ); null se o time não é academia de ninguém. */
export const academyParentOf = (orgId: string): string | null => parentByAcademy.get(sceneOrgById.get(orgId)?.id ?? orgId) ?? null;

/** As academias de um time principal (o Spirit tem duas). */
export const academiesOf = (parentId: string): string[] => academyLinks.filter((link) => link.parentId === (sceneOrgById.get(parentId)?.id ?? parentId)).map((link) => link.academyId);

/** Todas as academias ligadas a um time principal. */
export const academyIds = (): string[] => academyLinks.map((link) => link.academyId);
