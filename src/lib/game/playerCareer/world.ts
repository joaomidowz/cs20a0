// src/lib/game/playerCareer/world.ts
// O mundo gira: a cada temporada da sua carreira os OUTROS times também trocam jogadores. Trocas entre times de
// níveis vizinhos, na mesma função (o mais forte tende a subir), sorteadas pela seed da carreira e acumuladas
// temporada a temporada. Elencos, adversários, a vaga que você toma e as ofertas leem o elenco da temporada.
// E todo mundo envelhece pelo MESMO motor de idade do seu jogador: o jovem cresce rumo ao teto (se render), o
// veterano cai. As promessas curadas (career-prospects.game.json) estreiam na base e podem virar estrela ou não.
import rawProspects from '$lib/data/cs/career-prospects.game.json';
import { applyAging } from '../career/aging';
import { createSeededRng } from '../simulation';
import { regionOf } from './calendar';
import { academiesOf, academyParentOf, announcedRetirementYear, guaranteedUntil, calibration, coreCountryOf, isAgeEstimated, keepsIdentity, memberBirthYear, memberBornFor, memberCatalogOverall, memberNick, memberRoles, nationOf, ORG_BASE_POWER, REAL_ONLY_LEVEL, sceneOrgById, withEstimates, type SceneOrg, type SceneRosterMember } from './data';
import { currentScene, legacyScene, realSceneStart, sceneFor, sceneOrgIn, setRealSceneStart, usesRealScene, type StartScene, sceneStamp, setSceneLevels, setSceneShirts, teamNameOf, type SceneLevels } from './startScene';
import { rosters2026 } from './real2026';
import type { Shirt } from './shirts';
import type { CareerMember } from './engine';
import type { DuoMove } from './friends';
import { risenTo } from './riseRules';

export interface SceneTransfer {
  season: number;
  nick: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  /** Quem fez o caminho contrário na troca. */
  swappedNick: string;
  /** Mês da janela do meio do ano (sem: na virada). */
  month?: number;
}

export interface SceneRetirement {
  season: number;
  nick: string;
  orgName: string;
  age: number;
  /** A idade é estimada (o nascimento real não é conhecido): a tela não mostra como fato. */
  ageEstimated?: boolean;
  /** Quem entrou no lugar (subiu de um time de baixo ou da base). */
  replacement: string;
}

/** Promessa que estreou num time (vinda da base real curada). */
export interface SceneDebut {
  season: number;
  nick: string;
  orgId: string;
  orgName: string;
  age: number;
  overall: number;
}

/** Desenvolvimento de cada jogador do mundo: overall da temporada, teto oculto e ritmo. */
interface MemberDev { overall: number; potential: number; rate: number }

/** Quem está fora dos 5 titulares: no banco de um time ou sem time (free agent), desde que temporada. */
export interface BenchEntry {
  member: SceneRosterMember;
  since: number;
  /** Free agent: o nível do último time (onde ele procura vaga). */
  level?: number;
}

/** O que aconteceu com quem estava no banco ou sem time na virada. */
export interface SceneBenchMove {
  season: number;
  nick: string;
  /** promoted: voltou a ser titular · benched: perdeu a vaga e foi para o banco · signed: outro time contratou do banco ·
   *  released: dispensado, virou free agent · faSigned: free agent contratado · retired: pendurou fora dos titulares ·
   *  contractEnd: o contrato acabou, o time não renovou e ele virou free agent (swappedNick: quem entrou). */
  kind: 'promoted' | 'benched' | 'signed' | 'released' | 'faSigned' | 'retired' | 'contractEnd'
    /** Bases: subiu para o time principal · emprestado por um ano · voltou do empréstimo · ficou de vez onde estava emprestado. */
    | 'academyUp' | 'loaned' | 'loanBack' | 'loanBought';
  orgId: string | null;
  orgName: string | null;
  /** De onde saiu (contratado do banco de outro time). */
  fromId?: string;
  fromName?: string;
  /** Quem perdeu a vaga para ele (foi para o banco). */
  swappedNick?: string;
}

/** Contrato de um titular do mundo: com que time e até que temporada (estimado pela seed; o real não é público). */
export interface NpcContract {
  orgId: string;
  until: number;
}

/** Um garoto da base jogando emprestado noutro time até o fim da temporada `until`. */
export interface WorldLoan {
  nick: string; key: string; academyId: string; parentId: string; toId: string; until: number;
  /** Era reserva do time de cima (sem base no meio: `academyId` e `parentId` são o mesmo time). */
  bench?: boolean;
}

interface WorldSeason {
  /** Os intocáveis da temporada (memberKey) e quem está emprestado; vazios antes de a regra das bases valer. */
  core: ReadonlySet<string>;
  loans: readonly WorldLoan[];
  rosters: Map<string, SceneRosterMember[]>;
  /** Contrato de cada titular (chave: memberKey). Só metadado: os elencos não dependem dele quando o banco está desligado. */
  contracts: Map<string, NpcContract>;
  /** Banco de cada time (fora dos 5 titulares). */
  benches: Map<string, BenchEntry[]>;
  /** Sem time: dispensados que esperam proposta. */
  freeAgents: BenchEntry[];
  benchMoves: SceneBenchMove[];
  transfers: SceneTransfer[];
  retirements: SceneRetirement[];
  debuts: SceneDebut[];
  /** Overall e teto por jogador (chave estável: nick + catálogo + nascimento). */
  dev: Map<string, MemberDev>;
  /** Overall da temporada anterior, para mostrar quem subiu. */
  previousOverall: Map<string, number>;
}

interface CuratedProspect {
  nick: string;
  /** Link HLTV da promessa; null quando o arquivo não tem (nocries). */
  hltv: string | null;
  /** Idade em 2026. */
  age: number;
  /** Nascimento real, quando a promessa tem (nocries); sem ele, 1º de março do ano que a idade dá. */
  birthDate?: string;
  role: string;
  overall: number;
  potentialRange: [number, number];
  developmentRate: number;
  region: string;
  country: string | null;
  referenceTeam: string | null;
  /** Nota do dono sobre a origem do jogador (só texto, não muda nada no jogo). */
  note?: string;
}
const PROSPECTS = (rawProspects as unknown as { prospects: CuratedProspect[] }).prospects;
/** Promessa da base real (curada), com ou sem link HLTV. */
const isCurated = (member: SceneRosterMember): boolean => Boolean(member.curated || member.hltv);
/** Nascimento da promessa: o real quando o arquivo tem; senão, pela idade de 2026. */
const curatedBirthDate = (kid: CuratedProspect, year: number): string => kid.birthDate ?? `${year - (kid.age + (year - 2026))}-03-01`;
const PROSPECT_REGION: Record<string, ReturnType<typeof regionOf>[]> = { Europe: ['eu'], 'North America': ['na'], 'South America': ['sa'], Asia: ['asia'], Oceania: ['oce'] };

export const memberKey = (member: SceneRosterMember) => `${member.nick.toLowerCase()}:${member.catalogBaseId ?? ''}:${member.birthDate ?? ''}`;

/** Folga até o teto pela idade: aos 16-19 até +22, aos 24+ quase nada (quem já chegou, chegou). */
function headroom(age: number | null, rng: () => number): number {
  if (age === null) return Math.round(rng() * 2);
  if (age <= 19) return 6 + Math.round(rng() * 16);
  if (age <= 21) return 4 + Math.round(rng() * 10);
  if (age <= 23) return 1 + Math.round(rng() * 6);
  if (age <= 26) return Math.round(rng() * 3);
  return 0;
}

/** Quanto um veterano do mundo perde por ano, no mínimo (a mesma régua da sua carreira). */
export const veteranDecline = (age: number): number => (age >= 38 ? 3 : age >= 35 ? 2 : age >= 29 ? 1 : 0);

/**
 * O que a curva do mundo não tira do veterano e a régua da carreira tira, somado até a idade: a curva calibrada fica
 * em ~0 aos 29-30 e −1 dos 31 em diante, e a régua pede −1 dos 29 aos 34, −2 dos 35 aos 37 e −3 dos 38 em diante.
 * Aplicado só na leitura do elenco (a história do mundo continua a mesma).
 */
export function veteranGap(age: number): number {
  let gap = 0;
  for (let at = 29; at <= age; at += 1) gap += at <= 30 ? 1 : at <= 34 ? 0 : at <= 37 ? 1 : 2;
  return gap;
}

/** Cache pelo próprio mapa de elencos: o mundo da seed e cada registro de vagas têm o seu mapa, então registrar
 *  vagas novas nunca devolve o desgaste calculado para as vagas antigas (a sessão fica igual ao recarregar). */
const agedRead = new WeakMap<Map<string, SceneRosterMember[]>, Map<string, SceneRosterMember[]>>();
/** Os elencos com o desgaste de veterano no número. */
function withVeteranGap(season: number, rosters: Map<string, SceneRosterMember[]>): Map<string, SceneRosterMember[]> {
  const cached = agedRead.get(rosters);
  if (cached) return cached;
  const year = yearOfSeason(season);
  const adjusted = new Map([...rosters].map(([id, roster]) => [id, roster.map((member) => {
    const born = memberBornFor(member);
    if (born === null || member.overall === undefined) return member;
    const gap = veteranGap(year - born);
    return gap > 0 ? { ...member, overall: Math.max(40, member.overall - gap) } : member;
  })]));
  agedRead.set(rosters, adjusted);
  return adjusted;
}

/** Ano real da temporada N da carreira (a 1 é 2026). */
export const yearOfSeason = (season: number) => 2025 + season;
const seasonOfYear = (year: number) => year - 2025;

/** Quem anunciou a aposentadoria e ainda não parou: chance mínima de parar a cada virada. */
export const ANNOUNCED_RETIRE_CHANCE = 0.7;

/** Chance de pendurar na virada da temporada: nada antes dos 33, sobe 12 pontos por ano, certo aos 38. */
export const npcRetireChance = (age: number): number => (age >= 38 ? 1 : age >= 33 ? 0.15 + (age - 33) * 0.12 : 0);

/** Teto do jogador inventado enquanto ele não pode sair do Tier C (até INVENTED_RISE_SEASON): não vira craque lá. */
export const INVENTED_CEILING = 76;

/** Desta temporada em diante o inventado, que segue nascendo só no Tier C, pode subir (decisão do dono, 2026-12-24): os
 *  reais que o jogo conhece já envelheceram, e o topo não pode virar um time de quarentões. */
export const INVENTED_RISE_SEASON = 13;
export const inventedRises = (season: number): boolean => season >= INVENTED_RISE_SEASON;

/** Jogador inventado (vaga sem jogador real ou jovem criado pelo mundo): do Tier B para cima ele não joga até INVENTED_RISE_SEASON. */
export const isInvented = (member: SceneRosterMember): boolean => Boolean(member.generated);

/** Nascimento de quem é inventado e não tem data: fixo pelo nick (17 a 24 anos em 2026). */
export const inventedBorn = (seed: string, nick: string): number => 2026 - (17 + Math.floor(createSeededRng(`${seed}:born:${nick.toLowerCase()}`)() * 8));

/** Com a regra "só gente real", o veterano real do Tier B e do Tier C estica a carreira (é a cena semiprofissional): a
 *  mesma régua, 3 anos depois. No Tier S e no Tier A ela não muda. */
export const LOWER_TIER_EXTRA_YEARS = 3;
export const realRetireChance = (age: number, level: number): number => npcRetireChance(level >= 3 ? age - LOWER_TIER_EXTRA_YEARS : age);

const SYLLABLES = ['ka', 'zo', 'ri', 'vex', 'lu', 'dra', 'ny', 'xo', 'ten', 'mi', 'zer', 'ko', 'sa', 'fy', 'ru', 'ghost', 'nik', 'lo', 'bru', 'tz'];

const rollNick = (rng: () => number) => {
  const parts = 2 + Math.floor(rng() * 2);
  return Array.from({ length: parts }, () => SYLLABLES[Math.floor(rng() * SYLLABLES.length)]).join('') + (rng() < 0.3 ? String(Math.floor(rng() * 9) + 1) : '');
};

/** Idade com que o jovem gerado estreia. */
const DEBUT_AGE = 18;
/** Quando o inventado pode subir, um em cada RAISED_TALENT_ODDS jovens do Tier C é talento de verdade: sem isso o topo não
 *  se renova quando os craques reais param. */
const RAISED_TALENT_ODDS = 3;
const raisedTalent = (rng: () => number): number => (rng() < 1 / RAISED_TALENT_ODDS ? 10 + Math.round(rng() * 12) : 0);

/** Jovem da base que sobe para fechar o elenco (nick gerado; jogador fictício do mundo da carreira). O nick nunca
 *  repete o de alguém em `taken` (todos os elencos da virada): a busca e as vagas acham o jogador pelo nick. */
function prospect(rng: () => number, country: string | null, role: string | null, year: number, level: number, dev: Map<string, MemberDev>, taken: Set<string>, real = false): SceneRosterMember {
  let nick = rollNick(rng);
  for (let tries = 0; tries < 8 && taken.has(nick.toLowerCase()); tries += 1) nick = rollNick(rng);
  while (taken.has(nick.toLowerCase())) nick += String(Math.floor(rng() * 9) + 1);
  taken.add(nick.toLowerCase());
  const member: SceneRosterMember = { nick, country, birthDate: `${year - DEBUT_AGE}-06-01`, roles: role ? [role] : [], catalogBaseId: null, prospect: true, ...(real ? { generated: true } : {}) };
  // Começa abaixo da faixa do time que o subiu; o teto é sorteado (pode estourar ou travar).
  const overall = Math.max(45, (ORG_BASE_POWER[Math.min(4, level)] ?? 66) - 4 - Math.round(rng() * 6));
  const rises = real && inventedRises(year - yearOfSeason(1) + 1);
  const growth = headroom(18, rng) + (rises ? raisedTalent(rng) : 0);
  dev.set(memberKey(member), { overall, potential: Math.min(real && !rises ? INVENTED_CEILING : 97, overall + growth), rate: 0.9 + rng() * 0.3 });
  return { ...member, overall };
}

/** Trocas por temporada no mundo todo (cerca de 1 a cada 10 times). */
export const TRANSFERS_PER_SEASON = 18;

const cache = new Map<string, WorldSeason>();

/**
 * Desde que temporada o banco se mexe (volta ao titular, troca de time, dispensa, free agent) em cada carreira. O mundo
 * é recalculado da seed e não fica no save: ligar o banco numa temporada já vista reescreveria os elencos que o jogador
 * já viu. Por isso a regra liga numa temporada guardada no save (carreira nova: 2; save antigo: a seguinte à de
 * quando ele abriu esta versão). Sem registro (simulação, testes), o banco só aparece e não se mexe.
 */
const benchStart = new Map<string, number>();
const benchActive = (seed: string, season: number) => season >= (benchStart.get(seed) ?? Infinity);

/**
 * Desde que temporada o fim de contrato dos jogadores do mundo tira gente dos times (trava própria, pela mesma razão do
 * banco): um save que já jogava com o banco ligado não pode ver as temporadas dele mudarem quando os contratos chegaram.
 * Vale só onde o banco também vale.
 */
const contractStart = new Map<string, number>();
const contractsActive = (seed: string, season: number) => benchActive(seed, season) && season >= (contractStart.get(seed) ?? Infinity);

/**
 * Regras do mundo, versão 2 (2026-11-13): o fim de contrato nunca tira os 3 melhores do time (estrela não fica sem
 * renovação) e o free agent forte é disputado pelos times de cima. Liga numa temporada guardada no save (carreira nova:
 * 2; save de antes: a seguinte), para não reescrever temporada já jogada.
 */
const rulesStart = new Map<string, number>();
const rulesV2 = (seed: string, season: number) => season >= (rulesStart.get(seed) ?? Infinity);

/**
 * A janela de transferências do fim do ano (2026-12-25): cada time troca em média 2 dos 5 titulares por temporada, como na
 * vida real (os elencos de 2016 a 2026 do catálogo dão 1,5 no top 16 e 2,2 logo abaixo). Liga numa temporada guardada no
 * save (carreira nova: 2; save de antes: a seguinte), para não reescrever temporada já jogada.
 */
const windowStart = new Map<string, number>();
/** Temporada em que as organizações vivas (parte 4) passam a valer nesta carreira. */
const orgLifeStart = new Map<string, number>();
export const orgLifeActive = (seed: string, season: number) => season >= (orgLifeStart.get(seed) ?? Infinity);
/** Temporada em que o contrato garantido (career-birth-years.game.json) passa a valer nesta carreira. */
const guaranteedStart = new Map<string, number>();
export const windowActive = (seed: string, season: number) => season >= (windowStart.get(seed) ?? Infinity);

/** O seu time em cada virada e as posições que a janela não mexe nele: a sua e as de quem você trouxe. O save guarda no
 *  fechamento da temporada (squadHolds): o que você fizer depois não muda uma virada que já aconteceu. */
export interface SquadHold {
  orgId: string;
  slots: number[];
  /** O nível do time nesta carreira (o ranking pode ter levado ele acima do catálogo): é nele que o clube contrata. */
  level?: number;
  /** Quem mudou de time por causa das suas vagas (seatMove): a troca deles já foi contada, a janela não faz outra. */
  stays?: string[];
}
const squadHolds = new Map<string, { signature: string; bySeason: Readonly<Record<number, SquadHold>> }>();
const holdSignature = (hold: SquadHold | undefined) => (hold ? `${hold.orgId}@${hold.slots.join(',')}@${hold.level ?? ''}@${(hold.stays ?? []).join(',')}` : '');

/** Jogadores do mundo que a sua carreira contratou (sem time → seu reserva ou seu time): o mundo não os oferece mais a
 *  ninguém a partir da temporada seguinte à contratação. */
const careerTaken = new Map<string, string>();

/**
 * Times do Tier C que a sua carreira subiu, e desde que temporada (`orgId@temporada`): dali em diante neles também só
 * joga gente real, como em todo time do Tier B para cima.
 */
const promotedOrgs = new Map<string, string>();
function promotedIn(seed: string, season: number): Set<string> {
  const signature = promotedOrgs.get(seed);
  if (!signature) return new Set();
  return new Set(signature.split('|').map((entry) => entry.split('@')).filter(([, since]) => Number(since) <= season).map(([orgId]) => orgId));
}

/** A página registra os times do Tier C que a carreira subiu (engine.ts, realOrgs). */
export function registerPromotedOrgs(seed: string, since: Readonly<Record<string, number>>) {
  const signature = Object.entries(since).map(([orgId, season]) => `${sceneOrgById.get(orgId)?.id ?? orgId}@${season}`).sort().join('|');
  if ((promotedOrgs.get(seed) ?? '') === signature) return;
  if (signature) promotedOrgs.set(seed, signature);
  else promotedOrgs.delete(seed);
  forgetWorld(seed);
}

/** A página registra a temporada do save em que a cena de agora (e a regra "só gente real") passa a valer; sem o campo,
 *  desde a primeira. */
export function registerRealScene(seed: string, from: number | undefined) {
  if (setRealSceneStart(seed, from ?? 1)) forgetWorld(seed);
}

/** Em que times não nasce inventado nesta temporada (nenhum, antes de a regra valer): a vaga vem do banco, dos sem time ou
 *  de um time de baixo. */
function bornBelowIn(seed: string, season: number): (org: SceneOrg) => boolean {
  if (!usesRealScene(seed, season)) return () => false;
  const promoted = promotedIn(seed, season);
  return (org) => org.level <= REAL_ONLY_LEVEL || promoted.has(org.id);
}

/** Em que times só joga gente real nesta temporada (nenhum, antes de a regra valer e depois de o inventado poder subir). */
function realOnlyIn(seed: string, season: number): (org: SceneOrg) => boolean {
  if (inventedRises(season) || !usesRealScene(seed, season)) return () => false;
  return bornBelowIn(seed, season);
}

/** Tudo o que decide o mundo desta seed: os mundos guardados (aqui e em quem lê daqui) valem enquanto isto não muda. */
const gateStamp = (seed: string): string =>
  `${benchStart.get(seed) ?? '-'}:${contractStart.get(seed) ?? '-'}:${rulesStart.get(seed) ?? '-'}:${realSceneStart(seed)}:${promotedOrgs.get(seed) ?? '-'}:${careerTaken.get(seed) ?? '-'}:${windowStart.get(seed) ?? '-'}:${guaranteedStart.get(seed) ?? '-'}:${orgLifeStart.get(seed) ?? '-'}:${basesStart.get(seed) ?? '-'}:${realYear.has(seed) ? '2026' : '-'}`;

/** O carimbo de quem guarda contas do mundo inteiro (ranking, coaches): conta também o seu time em cada virada. */
export const worldStamp = (seed: string): string => `${gateStamp(seed)}:${sceneStamp(seed)}:${squadHolds.get(seed)?.signature ?? '-'}:${midYear.get(seed)?.signature ?? '-'}`;

/**
 * O meio do ano (living.ts, o diário do mundo): em julho alguns times trocam titulares. O elenco da temporada tem então duas
 * fases, até julho e depois dele. `wishes` são os boatos certos do fim do ano: a troca que a virada da temporada seguinte
 * tenta primeiro. Vem do save: sem diário, o mundo é o de sempre.
 */
export const MID_YEAR_MONTH = 7;
export interface MidMove {
  /** Troca já anunciada de verdade (real2026.ts). */
  real?: boolean;
  season: number;
  nick: string;
  /** De onde ele sai; null: estava aposentado e voltou. */
  fromId: string | null;
  toId: string;
  /** Quem faz o caminho contrário (ou perde a vaga para quem voltou). */
  with: string;
}
interface MidYear { signature: string; moves: ReadonlyArray<MidMove>; wishes: ReadonlyArray<MidMove> }
const midYear = new Map<string, MidYear>();
const midSignature = (move: MidMove) => `${move.season}@${move.nick}@${move.fromId ?? '-'}@${move.toId}@${move.with}`;

export function registerMidYear(seed: string, moves: ReadonlyArray<MidMove>, wishes: ReadonlyArray<MidMove>) {
  const signature = moves.length || wishes.length ? `${moves.map(midSignature).join('|')}#${wishes.map(midSignature).join('|')}` : '';
  const before = midYear.get(seed);
  if ((before?.signature ?? '') === signature) return;
  // Julho da temporada N muda o mundo da N+1 em diante; o desejo da virada N, o da N.
  const known = new Set([...(before?.moves ?? []).map((move) => `m${midSignature(move)}`), ...(before?.wishes ?? []).map((move) => `w${midSignature(move)}`)]);
  const next = new Set([...moves.map((move) => `m${midSignature(move)}`), ...wishes.map((move) => `w${midSignature(move)}`)]);
  const touched = [
    ...[...(before?.moves ?? []), ...moves].map((move) => ({ id: `m${midSignature(move)}`, since: move.season + 1 })),
    ...[...(before?.wishes ?? []), ...wishes].map((move) => ({ id: `w${midSignature(move)}`, since: move.season }))
  ].filter(({ id }) => !known.has(id) || !next.has(id)).map(({ since }) => since);
  if (signature) midYear.set(seed, { signature, moves, wishes });
  else midYear.delete(seed);
  forgetWorld(seed, Math.min(...touched));
}

/** Carreiras que jogam 2026 como foi (real2026.ts): em que mês da primeira temporada elas estão (12 depois dela), e os
 *  times por onde você passou, que ficam no elenco de dezembro. */
const realYear = new Map<string, number>();
const realFixed = new Map<string, ReadonlySet<string>>();
export function registerRealYear(seed: string, month: number | undefined, yours: string[] = []) {
  const known = realFixed.get(seed);
  if (realYear.get(seed) === month && known?.size === new Set(yours).size && yours.every((orgId) => known.has(orgId))) return;
  if (month === undefined) realYear.delete(seed);
  else realYear.set(seed, month);
  realFixed.set(seed, new Set(yours));
  overlaid.delete(seed);
  placed.delete(seed);
}
/** Este elenco muda mês a mês com a história de 2026? */
const inRealYear = (seed: string, season: number) => season === 1 && realYear.has(seed);

/** Trocar a trava descarta os mundos e elencos guardados dessa seed, a partir da temporada que mudou. */
function forgetWorld(seed: string, since = 1) {
  for (const key of [...cache.keys()]) if (key.startsWith(`${seed}:`) && Number(key.slice(seed.length + 1).split(':')[0]) >= since) cache.delete(key);
  // As vagas e os membros foram calculados sobre o mundo antigo: o próximo registro refaz.
  seatRegistry.delete(seed);
  overlaid.delete(seed);
  placed.delete(seed);
}

/** A página registra a temporada do save em que as regras v2 do mundo passam a valer. */
export function registerWorldRules(seed: string, from: number | undefined) {
  const current = rulesStart.get(seed);
  if (from === undefined ? current === undefined : current === from) return;
  if (from === undefined) rulesStart.delete(seed);
  else rulesStart.set(seed, from);
  forgetWorld(seed);
}

/** A página registra a temporada do save em que a janela de transferências passa a valer, e o seu time em cada virada. */
export function registerTransferWindow(seed: string, from: number | undefined, holds: Readonly<Record<number, SquadHold>> = {}) {
  const signature = from === undefined ? '' : Object.entries(holds).map(([season, hold]) => `${season}@${holdSignature(hold)}`).sort().join('|');
  const before = squadHolds.get(seed);
  if (windowStart.get(seed) === from && (before?.signature ?? '') === signature) return;
  // Só a temporada que fechou agora entrou: os mundos das anteriores continuam valendo.
  const seasons = [...new Set([...Object.keys(before?.bySeason ?? {}), ...Object.keys(holds)].map(Number))].sort((a, b) => a - b);
  const since = windowStart.get(seed) === from ? seasons.find((season) => holdSignature(before?.bySeason[season]) !== holdSignature(holds[season])) ?? 1 : 1;
  if (from === undefined) windowStart.delete(seed);
  else windowStart.set(seed, from);
  if (signature) squadHolds.set(seed, { signature, bySeason: holds });
  else squadHolds.delete(seed);
  forgetWorld(seed, since);
}

/** A página registra a temporada do save em que o contrato garantido passa a valer (undefined: nunca). */
export function registerGuaranteed(seed: string, from: number | undefined) {
  if (guaranteedStart.get(seed) === from) return;
  if (from === undefined) guaranteedStart.delete(seed);
  else guaranteedStart.set(seed, from);
  forgetWorld(seed);
}

/** A página registra a temporada do save em que as organizações vivas passam a valer. */
export function registerOrgLife(seed: string, from: number | undefined) {
  if (orgLifeStart.get(seed) === from) return;
  if (from === undefined) orgLifeStart.delete(seed);
  else orgLifeStart.set(seed, from);
  forgetWorld(seed);
}

const basesStart = new Map<string, number>();
const basesActive = (seed: string, season: number) => season >= (basesStart.get(seed) ?? Infinity) && usesRealScene(seed, season);
/** A página registra a temporada do save em que as bases, os empréstimos e os intocáveis passam a valer. */
export function registerBases(seed: string, from: number | undefined) {
  if (basesStart.get(seed) === from) return;
  if (from === undefined) basesStart.delete(seed);
  else basesStart.set(seed, from);
  forgetWorld(seed);
}

const tidesStart = new Map<string, number>();
/** Altos e baixos de todo time (tides.ts) e os empréstimos de reserva já valem nesta temporada? */
export const tidesActive = (seed: string, season: number) => season >= (tidesStart.get(seed) ?? Infinity) && usesRealScene(seed, season);
/** A página registra a temporada do save em que os altos e baixos e os empréstimos de reserva passam a valer. */
export function registerTides(seed: string, from: number | undefined) {
  if (tidesStart.get(seed) === from) return;
  if (from === undefined) tidesStart.delete(seed);
  else tidesStart.set(seed, from);
  forgetWorld(seed);
}

/** A página registra os times que mudaram de nível em cada virada: os mundos de antes da primeira mudança continuam valendo. */
export function registerSceneLevels(seed: string, bySeason: SceneLevels | undefined) {
  const since = setSceneLevels(seed, bySeason);
  if (since !== null) forgetWorld(seed, since);
}

/** Os elencos que se desfizeram na virada (a organização acabou e ninguém comprou os cinco): temporada que começa -> times. */
const folds = new Map<string, { signature: string; bySeason: Map<number, string[]> }>();
/** O diário registra as camisas e os elencos desfeitos: tudo vale do começo da temporada seguinte à anotação. */
export function registerShirts(seed: string, shirts: readonly Shirt[], folded: ReadonlyArray<{ season: number; orgId: string }>) {
  const since = setSceneShirts(seed, shirts);
  const signature = folded.map(({ season, orgId }) => `${season}@${orgId}`).join('|');
  const before = folds.get(seed);
  const changed = (before?.signature ?? '') !== signature;
  if (changed) {
    const bySeason = new Map<number, string[]>();
    for (const { season, orgId } of folded) bySeason.set(season, [...(bySeason.get(season) ?? []), orgId]);
    if (signature) folds.set(seed, { signature, bySeason });
    else folds.delete(seed);
  }
  // O elenco desfeito sempre vem com uma camisa nova no mesmo mês: a primeira camisa que mudou já cobre os dois.
  if (since !== null || changed) forgetWorld(seed, since ?? 1);
}
const foldedIn = (seed: string, season: number): string[] => folds.get(seed)?.bySeason.get(season) ?? [];

const NOBODY: ReadonlySet<string> = new Set();
/** Quem não sai do time nesta temporada: o elenco de 2026 de quem o garantiu, menos quem já não está mais lá. */
function boundIn(seed: string, season: number, rosters: ReadonlyMap<string, SceneRosterMember[]>): ReadonlySet<string> {
  const from = guaranteedStart.get(seed);
  if (from === undefined || season < from) return NOBODY;
  const bound = new Set<string>();
  for (const org of sceneFor(seed, 1).orgs) {
    const until = guaranteedUntil(org.id);
    if (until === null || yearOfSeason(season) > until) continue;
    const start = new Set(org.roster.map((member) => memberKey(member)));
    for (const member of rosters.get(org.id) ?? []) if (start.has(memberKey(member))) bound.add(memberKey(member));
  }
  return bound;
}

/** A troca tira do time alguém com contrato garantido? */
const losesBound = (bound: ReadonlySet<string>, was: SceneRosterMember[], now: SceneRosterMember[]): boolean =>
  bound.size > 0 && was.some((member) => bound.has(memberKey(member)) && !now.includes(member));

/** A página registra quem a carreira tirou do mercado do mundo (nick e temporada da contratação). */
export function registerCareerTaken(seed: string, taken: ReadonlyArray<{ nick: string; since: number }>) {
  const signature = [...taken].map((entry) => `${entry.nick.toLowerCase()}@${entry.since}`).sort().join('|');
  if ((careerTaken.get(seed) ?? '') === signature) return;
  if (signature) careerTaken.set(seed, signature);
  else careerTaken.delete(seed);
  forgetWorld(seed);
}

/** Os nicks que a carreira já tinha tirado do mercado antes desta temporada. */
function takenBefore(seed: string, season: number): Set<string> {
  const signature = careerTaken.get(seed);
  if (!signature) return new Set();
  return new Set(signature.split('|').map((entry) => entry.split('@')).filter(([, since]) => Number(since) < season).map(([nick]) => nick));
}

/** A página registra a temporada do save em que os contratos do mundo passam a valer. */
export function registerContractStart(seed: string, from: number | undefined) {
  const current = contractStart.get(seed);
  if (from === undefined ? current === undefined : current === from) return;
  if (from === undefined) contractStart.delete(seed);
  else contractStart.set(seed, from);
  forgetWorld(seed);
}

/** A página registra a temporada do save; trocar o valor descarta os mundos e elencos guardados dessa seed. */
export function registerBenchStart(seed: string, from: number | undefined) {
  const current = benchStart.get(seed);
  if (from === undefined ? current === undefined : current === from) return;
  if (from === undefined) benchStart.delete(seed);
  else benchStart.set(seed, from);
  forgetWorld(seed);
}
/** Mundos guardados (cada um tem o desenvolvimento de ~1300 jogadores): uma carreira usa poucos; a simulação, milhares. */
const CACHE_LIMIT = 256;
function remember(key: string, world: WorldSeason) {
  cache.set(key, world);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
}

const strength = (member: SceneRosterMember, org: SceneOrg) => member.overall ?? memberCatalogOverall(member) ?? org.power ?? 70;

/** O elenco com `incoming` no lugar de `out` (a mesma posição): é este elenco que a regra de identidade conta. */
const swapIn = (roster: SceneRosterMember[], out: SceneRosterMember, incoming: SceneRosterMember) => roster.map((member) => (member === out ? incoming : member));

/** Os nicks de todos os elencos (minúsculos), para o jovem gerado não repetir ninguém. */
const nicksOf = (rosters: Map<string, SceneRosterMember[]>) => new Set([...rosters.values()].flatMap((roster) => roster.map((member) => member.nick.toLowerCase())));

/** O desenvolvimento de partida (2026) de todo jogador da cena: overall, teto oculto e ritmo, com rng por jogador (a ordem
 *  não muda o de ninguém). */
function startingDev(seed: string, scene: StartScene, rosters: Map<string, SceneRosterMember[]>, benches: Map<string, SceneRosterMember[]>, free: Array<{ member: SceneRosterMember; level: number }>, real: boolean): Map<string, MemberDev> {
  const dev = new Map<string, MemberDev>();
  const year = yearOfSeason(1);
  const add = (member: SceneRosterMember, base: number) => {
    const key = memberKey(member);
    if (dev.has(key)) return;
    const rng = createSeededRng(`${seed}:dev:${key}`);
    const born = memberBornFor(member);
    const overall = memberCatalogOverall(member) ?? Math.round(base);
    // Inventado não passa do teto do Tier C, onde ele vai jogar a vida toda.
    dev.set(key, { overall, potential: Math.min(real && isInvented(member) ? INVENTED_CEILING : 99, overall + headroom(born === null ? null : year - born, rng)), rate: 0.85 + rng() * 0.35 });
  };
  // Quem começa sem time ganha o desenvolvimento na base do último nível dele.
  for (const { member, level } of free) add(member, ORG_BASE_POWER[level] ?? 66);
  for (const org of scene.orgs) for (const member of [...(rosters.get(org.id) ?? []), ...(benches.get(org.id) ?? [])]) add(member, org.power ?? ORG_BASE_POWER[org.level] ?? 66);
  return dev;
}

/** Na temporada em que o inventado pode subir, quem ainda é jovem troca o teto do Tier C por um de verdade. */
function liftCeilings(seed: string, year: number, members: SceneRosterMember[], dev: Map<string, MemberDev>) {
  for (const member of members) {
    const born = memberBornFor(member);
    const key = memberKey(member);
    const current = dev.get(key);
    if (!isInvented(member) || born === null || !current) continue;
    const rng = createSeededRng(`${seed}:dev:${key}:sobe`);
    const potential = Math.min(97, current.overall + headroom(year - born, rng) + (year - born <= 22 ? raisedTalent(rng) : 0));
    if (potential > current.potential) dev.set(key, { ...current, potential });
  }
}

/** O mundo da temporada 1: a cena coletada, com o teto oculto de cada um sorteado pela seed da carreira. */
function baseWorld(seed: string): WorldSeason {
  const real = usesRealScene(seed, 1);
  const scene = sceneFor(seed, 1);
  const startBenches = scene.benches();
  const startFree = scene.freeAgents();
  // Quem é inventado também tem idade (fixa pela seed): cresce até o teto do Tier C e um dia para.
  const lent = real && basesStart.get(seed) === 2 ? START_LOANS.filter((loan) => scene.get(loan.toId)?.roster.some((member) => sameNick(member, loan.nick))) : [];
  const rosters = new Map(scene.orgs.map((org) => [org.id, real
    ? org.roster.map((member) => (isInvented(member) && memberBornFor(member) === null ? { ...member, birthGuess: inventedBorn(seed, member.nick) } : member))
    : org.roster]));
  for (const loan of lent) rosters.set(loan.toId, rosters.get(loan.toId)!.map((member) => (sameNick(member, loan.nick) ? { ...member, birthDate: loan.birthDate, roles: [loan.role] } : member)));
  const dev = startingDev(seed, scene, rosters, startBenches, startFree, real);
  const withDev = (member: SceneRosterMember) => {
    const overall = dev.get(memberKey(member))?.overall;
    return overall === undefined || overall === member.overall ? member : { ...member, overall };
  };
  const benches = new Map([...startBenches].map(([orgId, members]) => [orgId, members.map((member) => ({ member: withDev(member), since: 1 }))]));
  const freeAgents = startFree.map(({ member, level }) => ({ member: withDev(member), since: 1, level }));
  return { rosters, contracts: signContracts(seed, 1, rosters, new Map(), true), benches, freeAgents, benchMoves: [], transfers: [], retirements: [], debuts: [], dev, previousOverall: new Map(), core: lent.length ? coreIn(seed, 1, scene, rosters, rosters) : NOBODY,
    loans: lent.map(({ nick, academyId, toId }) => ({ nick, key: memberKey(rosters.get(toId)!.find((member) => sameNick(member, nick))!), academyId, parentId: academyParentOf(academyId)!, toId, until: 1 })) };
}

/** O que uma virada do mundo carrega: a cena da temporada e quem pode jogar em cada time. */
interface Turn {
  season: number;
  year: number;
  scene: StartScene;
  /** A regra "do Tier B para cima só gente real" já vale nesta temporada desta carreira. */
  real: boolean;
  /** Time em que não nasce inventado: Tier S, A e B, e o Tier C que a sua carreira subiu. */
  bornBelow(org: SceneOrg): boolean;
  /** Dos times de `bornBelow`, os que também não aceitam inventado vindo de baixo (até INVENTED_RISE_SEASON). */
  realOnly(org: SceneOrg): boolean;
  /** Esse jogador pode jogar nesse time? (inventado, só no Tier C; depois de INVENTED_RISE_SEASON sobe quem já jogou um ano lá) */
  allows(member: SceneRosterMember, org: SceneOrg): boolean;
  /** Os times que brigam por título: quando um titular para, buscam alguém do nível dele (signContender). */
  contenders: ReadonlySet<string>;
  /** Quem tem contrato garantido (boundIn): não para, não é trocado e nenhum time tira. */
  bound: ReadonlySet<string>;
  /** Intocável ou emprestado: nenhum time tira, mas ele pode parar de jogar (sai daqui na hora). Vazio antes da regra das bases. */
  held: Set<string>;
  /** As bases alimentam o time de cima nesta temporada? */
  bases: boolean;
  /** O time mantém a cara dele (identidade da cena da temporada) e quem tem contrato garantido? */
  keeps(orgId: string, before: SceneRosterMember[], after: SceneRosterMember[]): boolean;
  /** Quantos reais ainda podem parar nesta virada sem faltar gente para as vagas do Tier B para cima. */
  retireLeft: number;
  /** Os times um ou dois níveis abaixo de cada nível, de onde a vaga tira gente (fillSeat). */
  donors: Map<number, SceneOrg[]>;
}

/** O que a virada vai mudando enquanto preenche vagas. */
interface Market {
  rosters: Map<string, SceneRosterMember[]>;
  benches: Map<string, BenchEntry[]>;
  free: BenchEntry[];
  dev: Map<string, MemberDev>;
  taken: Set<string>;
  moves: SceneBenchMove[];
  rng: () => number;
  /** O banco e os sem time se mexem nesta temporada? */
  market: boolean;
  /** Quem para nesta virada: ninguém contrata. */
  leaving: Set<SceneRosterMember>;
  /** Os reais de cada nível no começo da virada, do mais forte ao mais fraco (rankedAt); quem mudou de time nela não
   *  muda de novo. */
  ranked?: Map<number, Ranked[]>;
}

interface Ranked { donor: SceneOrg; candidate: SceneRosterMember; power: number; role: string | null }
/** Os reais (e, desde INVENTED_RISE_SEASON, os inventados) dos times desse nível, do mais forte ao mais fraco. */
function rankedAt(turn: Turn, market: Market, level: number): Ranked[] {
  if (!market.ranked) {
    market.ranked = new Map();
    for (const donor of turn.scene.orgs) for (const candidate of market.rosters.get(donor.id) ?? []) {
      if (isInvented(candidate) && !inventedRises(turn.season)) continue;
      const list = market.ranked.get(donor.level);
      const entry = { donor, candidate, power: strength(candidate, donor), role: mainRole(candidate) };
      if (list) list.push(entry);
      else market.ranked.set(donor.level, [entry]);
    }
    for (const list of market.ranked.values()) list.sort((left, right) => right.power - left.power);
  }
  return market.ranked.get(level) ?? [];
}

const mainRoles = new WeakMap<SceneRosterMember, string | null>();
/** A função principal do jogador (guardada: a virada pergunta milhares de vezes). */
function mainRole(member: SceneRosterMember): string | null {
  let role = mainRoles.get(member);
  if (role === undefined) mainRoles.set(member, (role = memberRoles(member)[0] ?? null));
  return role;
}

/** Quantos reais na ativa o mundo guarda para cada vaga do Tier B para cima: abaixo disso o veterano segue mais um ano
 *  (o jogo não conhece todo jovem real que ainda vai aparecer, e a vaga dele não pode ir para um inventado). */
export const REAL_RESERVE = 1.25;

/** Na troca de geração (de INVENTED_RISE_SEASON em diante): quantos reais param por virada, no máximo, e a idade em que o
 *  real para de qualquer jeito. Sem o limite, a geração inteira de 2026 sai em três temporadas e o topo despenca. */
const HANDOVER_RETIREMENTS = 110;
const HANDOVER_LAST_AGE = 41;

/** O real pode parar agora? Conta a parada. */
function mayRetire(turn: Turn, member: SceneRosterMember): boolean {
  if (!turn.real || isInvented(member)) return true;
  if (turn.retireLeft <= 0) return false;
  turn.retireLeft -= 1;
  return true;
}

/**
 * Preenche a vaga de `leaving` e devolve quem entrou (null: ninguém pode). No Tier C entra um real sem time ou nasce um
 * inventado. Do Tier B para cima só entra gente real: do próprio banco, sem time ou de um time de baixo, que então preenche
 * a vaga dele do mesmo jeito, até a corrente chegar no Tier C (é só lá que nasce inventado). Primeiro alguém da função que
 * mantém a cara do time; sem ninguém, a função cede antes da identidade.
 */
function fillSeat(turn: Turn, market: Market, org: SceneOrg, leaving: SceneRosterMember, filler: SceneRosterMember | null = null): SceneRosterMember | null {
  const { rosters, rng } = market;
  const roster = rosters.get(org.id) ?? [];
  const role = memberRoles(leaving)[0] ?? null;
  const put = (incoming: SceneRosterMember) => {
    rosters.set(org.id, swapIn(roster, leaving, incoming));
    return incoming;
  };
  const contender = turn.contenders.has(org.id) && turn.bornBelow(org);
  const outside = market.market && !contender ? fromOutside(turn, org, roster, leaving, role, market.benches, market.free, market.moves) : null;
  if (outside) {
    market.free = market.free.filter((entry) => entry.member !== outside);
    return put(outside);
  }
  if (!turn.bornBelow(org)) {
    // O inventado que estava acima do Tier C desce para esta vaga; senão nasce um jovem do país do núcleo do time.
    if (filler && turn.keeps(org.id, roster, swapIn(roster, leaving, filler))) return put(filler);
    return put(prospect(rng, coreCountryOf(org.id, roster, leaving.country, turn.scene.identity(org.id)), role, turn.year, org.level, market.dev, market.taken, true));
  }
  const can = (other: SceneRosterMember, sameRole: boolean) =>
    turn.allows(other, org) && (!sameRole || !role || mainRole(other) === role) && !market.leaving.has(other) && !turn.bound.has(memberKey(other)) && !turn.held.has(memberKey(other)) && !roster.includes(other);
  // A identidade só olha o país de quem entra: uma conta por país basta para o mundo inteiro.
  const byCountry = new Map<string | null, boolean>();
  const keepsCore = (other: SceneRosterMember) => {
    const country = nationOf(other);
    let keeps = byCountry.get(country);
    if (keeps === undefined) byCountry.set(country, (keeps = turn.keeps(org.id, roster, swapIn(roster, leaving, other))));
    return keeps;
  };
  const take = (donor: SceneOrg, candidate: SceneRosterMember) => (fillSeat(turn, market, donor, candidate, filler) ? put(candidate) : null);
  const gives = (donor: SceneOrg) => donor.level > org.level || (donor.level === org.level && !turn.bornBelow(donor));
  if (turn.bases) {
    // A vaga aberta olha primeiro a própria base.
    const floor = strength(leaving, org) - (contender ? KID_GAP.contender : KID_GAP.other);
    const kids = academiesOf(org.id).flatMap((id) => {
      const academy = turn.scene.get(id);
      return academy ? (rosters.get(academy.id) ?? []).map((kid) => ({ academy, kid, power: strength(kid, academy) })) : [];
    }).filter(({ kid, power }) => power >= floor && fitsRole(kid, role) && can(kid, false) && keepsCore(kid)).sort((a, b) => b.power - a.power);
    for (const { academy, kid } of kids) if (take(academy, kid)) {
      market.moves.push({ season: turn.season, nick: memberNick(kid), kind: 'academyUp', orgId: org.id, orgName: org.name, fromId: academy.id, fromName: academy.name, swappedNick: memberNick(leaving) });
      turn.held.add(memberKey(kid));
      const ready = dress(kid, role);
      rosters.set(org.id, swapIn(rosters.get(org.id)!, kid, ready));
      return ready;
    }
  }
  if (contender) {
    const signed = signContender(turn, market, org, leaving, (other) => can(other, true) && keepsCore(other), (donor, candidate) => gives(donor) && take(donor, candidate) !== null, put);
    if (signed) return signed;
  }
  // Um time sorteado um ou dois níveis abaixo, como sempre foi.
  let near = turn.donors.get(org.level);
  if (!near) turn.donors.set(org.level, (near = turn.scene.orgs.filter((donor) => gives(donor) && donor.level <= org.level + 2)));
  for (let tries = 0; tries < 6 && near.length; tries += 1) {
    const donor = near[Math.floor(rng() * near.length)];
    const candidate = (rosters.get(donor.id) ?? []).find((other) => can(other, true) && keepsCore(other));
    if (candidate && take(donor, candidate)) return candidate;
  }
  // O sorteio não achou: o melhor de baixo (o nível mais perto primeiro); depois sem exigir a função; por fim, a identidade.
  for (const [sameRole, sameCore] of [[true, true], [false, true], [true, false], [false, false]] as const) {
    let tried = 0;
    // Sem ninguém do país do núcleo, vem alguém da região do time antes de alguém de fora.
    for (const fromRegion of sameCore ? [null] : [true, false]) {
      // No Tier C (time que você subiu) quem cede a vaga é outro time do Tier C.
      for (let level = Math.min(4, org.level + 1); level <= 4; level += 1) {
        for (const { donor, candidate, role: own } of rankedAt(turn, market, level)) {
          if (tried >= 12) break;
          if ((sameRole && role && own !== role) || (sameCore && !keepsCore(candidate))) continue;
          if (!can(candidate, false) || !gives(donor) || !rosters.get(donor.id)?.includes(candidate)) continue;
          if (fromRegion !== null && fromRegion !== (nationOf(candidate) !== null && regionOf(nationOf(candidate)) === org.region)) continue;
          if (take(donor, candidate)) return candidate;
          tried += 1;
        }
      }
    }
    const free = market.market ? market.free.filter((entry) => can(entry.member, sameRole) && (!sameCore || keepsCore(entry.member))).sort((left, right) => strength(right.member, org) - strength(left.member, org))[0] : undefined;
    if (!free) continue;
    market.free = market.free.filter((entry) => entry !== free);
    market.moves.push({ season: turn.season, nick: memberNick(free.member), kind: 'faSigned', orgId: org.id, orgName: org.name, swappedNick: memberNick(leaving) });
    return put(free.member);
  }
  return null;
}

/** Até quanto o garoto da base pode render abaixo de quem ele substitui: o time que briga por título espera menos. */
const KID_GAP = { contender: 3, other: 7 };
/** Sem função definida na coleta, o garoto serve em qualquer uma, menos de AWP e de IGL. */
const fitsRole = (member: SceneRosterMember, role: string | null): boolean => { const own = mainRole(member); return !role || own === role || (own === null && !['awper', 'igl'].includes(role)); };

/** Quem sobe sem função conhecida assume a da vaga. */
const dress = (kid: SceneRosterMember, role: string | null): SceneRosterMember => (mainRole(kid) === null && role ? { ...kid, roles: [role] } : kid);

/** Quantos times brigam por título (os mais fortes da temporada que acabou). */
export const CONTENDERS = 8;
/** Entre os melhores que servem, qual o time leva: quase sempre o primeiro, às vezes o segundo ou o terceiro. */
const CONTENDER_PICK = [0.6, 0.25, 0.15];
/** O substituto pode ser até isto melhor que quem saiu: o time grande se mantém, não vira seleção. */
const CONTENDER_GAIN = 2;

/** Os times mais fortes da temporada passada, e o seu se ele joga no Tier S. */
function contendersIn(scene: StartScene, rosters: ReadonlyMap<string, SceneRosterMember[]>, mine: SquadHold | null): ReadonlySet<string> {
  const power = (org: SceneOrg) => {
    const roster = rosters.get(org.id) ?? [];
    return roster.length ? roster.reduce((sum, member) => sum + strength(member, org), 0) / roster.length : 0;
  };
  const top = scene.orgs.map((org) => ({ id: org.id, power: power(org) })).sort((a, b) => b.power - a.power).slice(0, CONTENDERS).map((org) => org.id);
  const yours = mine ? scene.get(mine.orgId) : undefined;
  return new Set(yours && (mine!.level ?? yours.level) <= 1 ? [...top, yours.id] : top);
}

/**
 * A vaga num time que briga por título: olha o próprio banco, quem está sem time e os titulares até dois níveis abaixo, na
 * mesma função e com a cara do time, e leva um dos três mais fortes. Sem ninguém assim, a vaga segue a regra comum.
 */
function signContender(turn: Turn, market: Market, org: SceneOrg, leaving: SceneRosterMember, fits: (other: SceneRosterMember) => boolean, take: (donor: SceneOrg, candidate: SceneRosterMember) => boolean, put: (incoming: SceneRosterMember) => SceneRosterMember): SceneRosterMember | null {
  const { season } = turn;
  const role = mainRole(leaving);
  const cap = strength(leaving, org) + CONTENDER_GAIN;
  const options: Array<{ member: SceneRosterMember; power: number; sign: () => boolean }> = [];
  const add = (member: SceneRosterMember, power: number, sign: () => boolean) => { if (power <= cap && !isInvented(member) && fits(member)) options.push({ member, power, sign }); };
  if (market.market) {
    for (const entry of market.benches.get(org.id) ?? []) add(entry.member, strength(entry.member, org), () => {
      market.benches.set(org.id, (market.benches.get(org.id) ?? []).filter((other) => other !== entry));
      market.moves.push({ season, nick: memberNick(entry.member), kind: 'promoted', orgId: org.id, orgName: org.name, swappedNick: memberNick(leaving) });
      return true;
    });
    for (const entry of market.free) add(entry.member, strength(entry.member, org), () => {
      market.free = market.free.filter((other) => other !== entry);
      market.moves.push({ season, nick: memberNick(entry.member), kind: 'faSigned', orgId: org.id, orgName: org.name, swappedNick: memberNick(leaving) });
      return true;
    });
  }
  for (let level = org.level + 1; level <= Math.min(4, org.level + 2); level += 1) {
    let found = 0;
    for (const { donor, candidate, power, role: own } of rankedAt(turn, market, level)) {
      if (found >= CONTENDER_PICK.length) break; // a lista vem do mais forte ao mais fraco
      if (own !== role || !market.rosters.get(donor.id)?.includes(candidate)) continue;
      const before = options.length;
      add(candidate, power, () => take(donor, candidate));
      found += options.length - before;
    }
  }
  options.sort((a, b) => b.power - a.power);
  let roll = market.rng();
  const first = Math.max(0, CONTENDER_PICK.findIndex((chance) => (roll -= chance) < 0));
  for (const option of [...options.slice(first, first + 1), ...options.slice(0, 3)]) {
    if (option.sign()) return market.rosters.get(org.id)!.includes(option.member) ? option.member : put(option.member);
  }
  return null;
}

/**
 * Aposentadorias com a regra "só gente real": sorteia quem quer parar, deixa ir primeiro os mais velhos (até o limite
 * que não esvazia as vagas do Tier B para cima) e preenche cada vaga com fillSeat. Antes disso, tira de cima quem não podia
 * estar lá: o inventado de um save que acabou de entrar na regra ou do time do Tier C que você subiu.
 */
function realTurn(turn: Turn, market: Market, retirements: SceneRetirement[]): BenchEntry[] {
  const { rosters, rng } = market;
  const { scene, season, year } = turn;
  for (const org of scene.orgs) {
    if (!turn.realOnly(org)) continue;
    for (const member of [...(rosters.get(org.id) ?? [])]) if (isInvented(member)) fillSeat(turn, market, org, member, member);
  }
  market.ranked = undefined;
  // Depois da primeira virada ninguém mais "cobre" a vaga que a HLTV não listava: é o time dele.
  if (season === 2) for (const [id, roster] of rosters) {
    if (roster.some((member) => member.coverOf)) rosters.set(id, roster.map(({ coverOf: _coverOf, ...member }) => member));
  }
  const people = [...[...rosters.values()].flat(), ...[...market.benches.values()].flat().map((entry) => entry.member), ...market.free.map((entry) => entry.member)];
  const seats = scene.orgs.filter((org) => turn.bornBelow(org)).length * 5;
  // Depois que o inventado pode subir, a geração de 2026 para aos poucos, os mais velhos primeiro.
  turn.retireLeft = inventedRises(season) ? HANDOVER_RETIREMENTS : Math.max(0, people.filter((member) => !isInvented(member)).length - Math.ceil(seats * REAL_RESERVE));
  const wants: Array<{ org: SceneOrg; member: SceneRosterMember; age: number; announced: boolean }> = [];
  for (const org of scene.orgs) for (const member of rosters.get(org.id) ?? []) {
    const born = memberBornFor(member);
    if (born === null) continue;
    const age = year - born;
    const announcedYear = announcedRetirementYear(member);
    const announced = announcedYear !== null && year >= announcedYear;
    const chance = isInvented(member) ? npcRetireChance(age) : realRetireChance(age, org.level);
    if (rng() < (announced ? Math.max(ANNOUNCED_RETIRE_CHANCE, chance) : chance) && !turn.bound.has(memberKey(member))) wants.push({ org, member, age, announced });
  }
  const stopping = wants.sort((a, b) => Number(b.announced) - Number(a.announced) || b.age - a.age).filter(({ member, age }) => (inventedRises(season) && age >= HANDOVER_LAST_AGE) || mayRetire(turn, member));
  for (const { member } of stopping) { market.leaving.add(member); turn.held.delete(memberKey(member)); }
  for (const { org, member, age } of stopping) {
    const replacement = fillSeat(turn, market, org, member);
    if (!replacement) continue; // ninguém real para a vaga: ele joga mais um ano
    retirements.push({ season, nick: memberNick(member), orgName: org.name, age, ...(isAgeEstimated(member) ? { ageEstimated: true } : {}), replacement: memberNick(replacement) });
  }
  return market.free;
}

/** Quem começa 2026 emprestado de verdade, com a idade e a função que a coleta não tinha. */
const START_LOANS = [{ nick: 'syph0', academyId: 'spirit-academy-2026', toId: 'nemiga-gaming-2026', birthDate: '2008-07-12', role: 'rifler' }];
/** Os intocáveis que todo mundo conhece: enquanto estiverem no time, ele é montado em volta deles. */
const KNOWN_CORE: Record<string, string[]> = { 'vitality-2026': ['zywoo', 'apex'], 'furia-2026': ['kscerato', 'yuurih'], 'spirit-2026': ['donk'] };
/** Quantos intocáveis um time tem, no máximo, por nível (Elite e Tier S). */
export const CORE_LIMIT = [3, 2];
const CORE_FLOOR = 85;
/** A proposta enorme que nem o intocável recusa: chance por ano. */
const HUGE_OFFER = { known: 0.03, other: 0.1 };

/** Os intocáveis da temporada: os conhecidos e os mais fortes de quem já estava no time no ano passado. */
function coreIn(seed: string, season: number, scene: StartScene, rosters: ReadonlyMap<string, SceneRosterMember[]>, before: ReadonlyMap<string, SceneRosterMember[]>): ReadonlySet<string> {
  const core = new Set<string>();
  for (const org of scene.orgs) {
    const limit = CORE_LIMIT[org.level];
    if (!limit) continue;
    const was = new Set((before.get(org.id) ?? []).map((member) => memberKey(member)));
    const known = (member: SceneRosterMember) => Boolean(KNOWN_CORE[org.id]?.includes(member.nick.toLowerCase()));
    const stars = (rosters.get(org.id) ?? []).filter((member) => was.has(memberKey(member)) && !member.careerMade && !member.transferListed && !isInvented(member) && (known(member) || strength(member, org) >= CORE_FLOOR))
      .sort((a, b) => Number(known(b)) - Number(known(a)) || strength(b, org) - strength(a, org)).slice(0, limit);
    for (const member of stars) {
      const key = memberKey(member);
      if (season > 1 && createSeededRng(`${seed}:proposta-enorme:${season}:${key}`)() < (known(member) ? HUGE_OFFER.known : HUGE_OFFER.other)) continue;
      core.add(key);
    }
  }
  return core;
}

const KID_AGE = 22;
const LOAN_AGE = 20;
const PROMOTION_CHANCE = 0.6;
const LOAN_OUT_CHANCE = 0.35;
const LOANS_LIMIT = 8;
const LOAN_BUY_CHANCE = 0.3;
/** Com os altos e baixos ligados, a base empresta mais gente e para mais perto. Vale também para o garoto criado pelo mundo e
 *  até os 26 anos: lá por 2030 os reais da base já passaram dos 22, e sem isso ninguém mais saía emprestado. */
const TIDE_LOANS = { age: 26, chance: 0.9, limit: 12, kids: 4 };
/** O reserva que sai para jogar: de que níveis, até que idade, a chance e quantos no mundo por ano. */
const BENCH_LOANS = { level: 3, age: 32, chance: 0.9, limit: 14, tries: 40, keep: 0.5 };

/**
 * A virada das bases, depois das aposentadorias: quem estava emprestado sobe, volta ou fica de vez; o garoto pronto toma a
 * vaga do mais fraco da função no time de cima; e alguns saem por um ano para jogar num time menor. Devolve os empréstimos
 * novos. `mine` protege a sua vaga e quem está no time por sua causa.
 */
function academyTurn(turn: Turn, seed: string, market: Market, previous: readonly WorldLoan[], mine: SquadHold | null): WorldLoan[] {
  const { scene, season, year } = turn;
  const { rosters, benches, moves, dev } = market;
  const rng = createSeededRng(`${seed}:bases:${season}`);
  const mineId = mine ? scene.get(mine.orgId)?.id ?? null : null;
  const yours = (orgId: string, member: SceneRosterMember) => orgId === mineId && (mine!.slots.includes((rosters.get(orgId) ?? []).indexOf(member)) || (mine!.stays ?? []).includes(member.nick.toLowerCase()));
  const move = (kid: SceneRosterMember, kind: SceneBenchMove['kind'], org: SceneOrg, from: SceneOrg | undefined, out?: SceneRosterMember) =>
    moves.push({ season, nick: memberNick(kid), kind, orgId: org.id, orgName: org.name, ...(from ? { fromId: from.id, fromName: from.name } : {}), ...(out ? { swappedNick: memberNick(out) } : {}) });
  /** O mais fraco da função que pode sair para ele entrar, sem o time perder a cara nem um intocável. */
  const seatFor = (org: SceneOrg, kid: SceneRosterMember): SceneRosterMember | null => {
    const roster = rosters.get(org.id) ?? [];
    if (!turn.allows(kid, org) || roster.some((member) => sameNick(member, kid.nick))) return null;
    return roster.filter((member) => fitsRole(kid, mainRole(member)) && !member.careerMade && !turn.held.has(memberKey(member)) && !turn.bound.has(memberKey(member)) && !yours(org.id, member) && turn.keeps(org.id, roster, swapIn(roster, member, kid)))
      .sort((a, b) => strength(a, org) - strength(b, org))[0] ?? null;
  };
  /** Ele entra no lugar de `out`, que vai para o banco de lá; a vaga que ele deixa é preenchida pela regra comum. */
  const enter = (org: SceneOrg, kid: SceneRosterMember, out: SceneRosterMember, from: SceneOrg): boolean => {
    if (!fillSeat(turn, market, from, kid)) return false;
    // A corrente que preencheu a vaga pode ter mexido no time: confere de novo.
    const roster = rosters.get(org.id) ?? [];
    if (!roster.includes(out)) return false;
    rosters.set(org.id, swapIn(roster, out, dress(kid, mainRole(out))));
    if (!isInvented(out)) benches.set(org.id, [...(benches.get(org.id) ?? []), { member: out, since: season }]);
    market.ranked = undefined;
    return true;
  };
  const settled = new Set<string>();
  const tides = tidesActive(seed, season);
  /** O reserva emprestado: toma a vaga no time dele, fica onde está ou volta para o banco. */
  const benchLoanEnd = (loan: WorldLoan) => {
    const [club, home] = [scene.get(loan.toId), scene.get(loan.parentId)];
    const player = club && (rosters.get(club.id) ?? []).find((member) => memberKey(member) === loan.key);
    if (!club || !player) return;
    settled.add(loan.key);
    const power = strength(player, club);
    const top = home && !yours(club.id, player) ? seatFor(home, player) : null;
    if (home && top && power > strength(top, home) && enter(home, player, top, club)) { move(player, 'loanBack', home, club, top); return; }
    const five = rosters.get(club.id)!;
    const good = power >= five.reduce((sum, member) => sum + strength(member, club), 0) / five.length;
    const room = home && home.id !== mineId && (benches.get(home.id) ?? []).length < BENCH_LIMIT;
    if (!room || yours(club.id, player) || rng() < (good ? BENCH_LOANS.keep : LOAN_BUY_CHANCE) || !fillSeat(turn, market, club, player)) {
      if ((rosters.get(club.id) ?? []).includes(player)) move(player, 'loanBought', club, home);
      return;
    }
    benches.set(home.id, [...(benches.get(home.id) ?? []), { member: player, since: season }]);
    market.ranked = undefined;
    move(player, 'loanBack', home, club);
  };
  // 1) Quem estava emprestado.
  for (const loan of previous) {
    if (loan.bench) { benchLoanEnd(loan); continue; }
    const [club, academy, parent] = [scene.get(loan.toId), scene.get(loan.academyId), scene.get(loan.parentId)];
    const kid = club && (rosters.get(club.id) ?? []).find((member) => memberKey(member) === loan.key);
    if (!club || !kid) continue;
    settled.add(loan.key);
    const power = strength(kid, club);
    const top = parent && seatFor(parent, kid);
    if (parent && top && power >= strength(top, parent) - 2 && enter(parent, kid, top, club)) { move(kid, 'academyUp', parent, club, top); continue; }
    const five = rosters.get(club.id)!;
    const good = power >= five.reduce((sum, member) => sum + strength(member, club), 0) / five.length;
    const back = academy && seatFor(academy, kid);
    // Bem acima da base e sem vaga em cima: o time do empréstimo compra. Senão, volta para casa.
    if (good || !academy || !back || rng() < LOAN_BUY_CHANCE || !enter(academy, kid, back, club)) { if ((rosters.get(club.id) ?? []).includes(kid)) move(kid, 'loanBought', club, academy); continue; }
    move(kid, 'loanBack', academy, club, back);
  }
  const ageOf = (member: SceneRosterMember) => { const born = memberBornFor(member); return born === null ? 99 : year - born; };
  const kidsOf = (parent: SceneOrg, oldest: number) => academiesOf(parent.id).flatMap((id) => {
    const academy = scene.get(id);
    return academy ? (rosters.get(academy.id) ?? []).filter((kid) => ageOf(kid) <= oldest && !settled.has(memberKey(kid)) && !kid.careerMade && !yours(academy.id, kid)).map((kid) => ({ academy, kid, power: strength(kid, academy), potential: dev.get(memberKey(kid))?.potential ?? 0 })) : [];
  });
  const parents = scene.orgs.filter((org) => academiesOf(org.id).length).map((org) => ({ org, roll: rng() })).sort((a, b) => a.roll - b.roll).map(({ org }) => org);
  // 2) O garoto pronto sobe: um por time.
  for (const parent of parents) {
    if (moves.some((entry) => entry.kind === 'academyUp' && entry.orgId === parent.id) || rng() >= PROMOTION_CHANCE) continue;
    const gap = turn.contenders.has(parent.id) ? KID_GAP.contender : KID_GAP.other;
    for (const { academy, kid, power, potential } of kidsOf(parent, KID_AGE).sort((a, b) => b.power - a.power)) {
      const out = seatFor(parent, kid);
      if (!out || power < strength(out, parent) - gap || potential < strength(out, parent) || !enter(parent, kid, out, academy)) continue;
      settled.add(memberKey(kid));
      move(kid, 'academyUp', parent, academy, out);
      break;
    }
  }
  // 3) Os empréstimos do ano: para um time da região, do nível da base ou um acima, que não seja base de ninguém.
  const loans: WorldLoan[] = [];
  for (const parent of parents) {
    if (loans.length >= (tides ? TIDE_LOANS.limit : LOANS_LIMIT) || rng() >= (tides ? TIDE_LOANS.chance : LOAN_OUT_CHANCE)) continue;
    const kids = kidsOf(parent, tides ? TIDE_LOANS.age : LOAN_AGE).filter(({ kid }) => tides || !isInvented(kid)).sort((a, b) => b.potential - a.potential).slice(0, tides ? TIDE_LOANS.kids : 1);
    for (const { academy, kid, power } of kids) {
      const clubs = scene.orgs.filter((org) => org.id !== mineId && org.region === academy.region && !academyParentOf(org.id) && !academiesOf(org.id).length && [academy.level, academy.level - 1, ...(tides ? [academy.level + 1] : [])].includes(org.level))
        .map((org) => ({ org, roll: rng() })).sort((a, b) => a.roll - b.roll);
      const club = clubs.slice(0, tides ? BENCH_LOANS.tries : 12).find(({ org }) => {
        const out = seatFor(org, kid);
        if (!out || power < strength(out, org) - 5 || !enter(org, kid, out, academy)) return false;
        loans.push({ nick: memberNick(kid), key: memberKey(kid), academyId: academy.id, parentId: parent.id, toId: org.id, until: season });
        turn.held.add(memberKey(kid));
        move(kid, 'loaned', org, academy, out);
        return true;
      });
      if (club) break;
    }
  }
  // Quem mudou de casa agora não muda de novo na mesma virada.
  for (const key of settled) turn.held.add(key);
  return loans;
}

/**
 * Os empréstimos de reserva, depois do banco: quem está no banco de um time de cima sai por um ano para ser titular num time
 * do mesmo nível ou até dois abaixo, no lugar do mais fraco da função, que vai para o banco de lá. O seu time fica de fora.
 */
function benchLoans(turn: Turn, seed: string, rosters: Map<string, SceneRosterMember[]>, benches: Map<string, BenchEntry[]>, moves: SceneBenchMove[], mineId: string | null): WorldLoan[] {
  const { scene, season, year } = turn;
  const rng = createSeededRng(`${seed}:emprestimo-banco:${season}`);
  const loans: WorldLoan[] = [];
  const waiting = scene.orgs.filter((org) => org.level <= BENCH_LOANS.level && org.id !== mineId)
    .flatMap((org) => (benches.get(org.id) ?? []).map((entry) => ({ org, entry, roll: rng() }))).sort((a, b) => a.roll - b.roll);
  for (const { org, entry } of waiting) {
    if (loans.length >= BENCH_LOANS.limit) break;
    const { member } = entry;
    const born = memberBornFor(member);
    if (rng() >= BENCH_LOANS.chance || isInvented(member) || member.careerMade || turn.held.has(memberKey(member)) || (born !== null && year - born > BENCH_LOANS.age)) continue;
    const clubs = scene.orgs.filter((to) => to.id !== mineId && to.id !== org.id && to.level >= org.level && to.level <= org.level + 2 && !academyParentOf(to.id) && (benches.get(to.id) ?? []).length < BENCH_LIMIT)
      .map((to) => ({ to, roll: rng() })).sort((a, b) => a.roll - b.roll).slice(0, BENCH_LOANS.tries);
    for (const { to } of clubs) {
      const roster = rosters.get(to.id) ?? [];
      if (!turn.allows(member, to) || roster.some((other) => sameNick(other, memberNick(member)))) continue;
      const out = roster.filter((other) => fitsRole(member, mainRole(other)) && !other.careerMade && !turn.held.has(memberKey(other)) && !turn.bound.has(memberKey(other)) && turn.keeps(to.id, roster, swapIn(roster, other, member)))
        .sort((a, b) => strength(a, to) - strength(b, to))[0];
      if (!out || strength(member, to) <= strength(out, to)) continue;
      rosters.set(to.id, swapIn(roster, out, dress(member, mainRole(out))));
      if (!isInvented(out)) benches.set(to.id, [...(benches.get(to.id) ?? []), { member: out, since: season }]);
      benches.set(org.id, (benches.get(org.id) ?? []).filter((other) => other !== entry));
      loans.push({ nick: memberNick(member), key: memberKey(member), academyId: org.id, parentId: org.id, toId: to.id, until: season, bench: true });
      turn.held.add(memberKey(member));
      moves.push({ season, nick: memberNick(member), kind: 'loaned', orgId: to.id, orgName: to.name, fromId: org.id, fromName: org.name, swappedNick: memberNick(out) });
      break;
    }
  }
  return loans;
}

/** Os cinco de uma organização que acabou vão para o mercado, sem time; a vaga de cada um é preenchida pela regra comum. */
function foldTeam(turn: Turn, market: Market, org: SceneOrg): BenchEntry[] {
  const five = [...(market.rosters.get(org.id) ?? [])];
  for (const member of five) { market.leaving.add(member); turn.held.delete(memberKey(member)); }
  const gone: BenchEntry[] = [];
  for (const member of five) {
    if (!fillSeat(turn, market, org, member)) continue; // ninguém para a vaga: ele fica com a organização nova
    if (!isInvented(member) || !turn.bornBelow(org)) gone.push({ member, since: turn.season, level: org.level });
  }
  market.ranked = undefined;
  return [...market.free, ...gone];
}

/** Quem está na lista de transferências (com fonte, career-bench.game.json) é o primeiro a trocar de time: vai para um do
 *  mesmo nível ou vizinho, trocado por alguém da função com a força mais parecida. */
function moveListed(turn: Turn, rng: () => number, rosters: Map<string, SceneRosterMember[]>, transfers: SceneTransfer[], moved: Set<string>, traded: Set<string>) {
  const { scene, season } = turn;
  for (const from of scene.orgs) for (const listed of [...(rosters.get(from.id) ?? [])]) {
    if (!listed.transferListed) continue;
    const { transferListed: _listed, ...player } = listed;
    const fromRoster = rosters.get(from.id) ?? [];
    const role = memberRoles(player)[0] ?? null;
    const options = scene.orgs.flatMap((to) => {
      if (to.id === from.id || Math.abs(to.level - from.level) > 1) return [];
      const toRoster = rosters.get(to.id) ?? [];
      return toRoster.filter((other) => !isInvented(other) && !other.transferListed && !moved.has(other.nick) && memberRoles(other)[0] === role
        && turn.keeps(to.id, toRoster, swapIn(toRoster, other, player)) && turn.keeps(from.id, fromRoster, swapIn(fromRoster, listed, other)))
        .map((partner) => ({ to, partner, gap: strength(player, from) - strength(partner, to) }));
    }).filter(({ gap }) => gap >= 0).sort((a, b) => a.gap - b.gap).slice(0, 5); // ninguém solta um melhor por quem está à venda
    const pick = options[Math.floor(rng() * options.length)];
    if (!pick) { rosters.set(from.id, swapIn(fromRoster, listed, player)); continue; }
    rosters.set(from.id, swapIn(fromRoster, listed, pick.partner));
    rosters.set(pick.to.id, swapIn(rosters.get(pick.to.id) ?? [], pick.partner, player));
    moved.add(player.nick);
    moved.add(pick.partner.nick);
    traded.add(from.id);
    transfers.push({ season, nick: memberNick(player), fromId: from.id, fromName: from.name, toId: pick.to.id, toName: pick.to.name, swappedNick: memberNick(pick.partner) });
  }
}

/**
 * O mundo de um save que começou na cena de novembro, pronto para a primeira virada com a cena de agora. Nada do que ele
 * jogou muda: os elencos dele seguem. Entram os times novos do ranking, os jogadores reais que o mundo dele não tinha (sem
 * time, com a idade de hoje), as idades estimadas e a diferença que o rebalanceamento deu na carta de cada um. Os
 * inventados ganham a marca; quem estiver do Tier B para cima perde a vaga na virada (realTurn).
 */
function adoptRealScene(seed: string, season: number, old: WorldSeason): WorldSeason {
  const legacy = legacyScene();
  const last = season - 1;
  const known = new Set(PROSPECTS.map((kid) => kid.nick.toLowerCase()));
  const start = [...legacy.orgs.flatMap((org) => org.roster), ...[...legacy.benches().values()].flat(), ...legacy.freeAgents().map((entry) => entry.member)];
  for (const member of start) if (!member.generated) known.add(member.nick.toLowerCase());
  const dev = new Map(old.dev);
  const adopt = (member: SceneRosterMember): SceneRosterMember => {
    const { catalogOverall: frozen, ...rest } = member;
    const key = memberKey(member);
    const current = dev.get(key);
    if (isInvented(member) || !known.has(member.nick.toLowerCase())) {
      if (current) dev.set(key, { ...current, potential: Math.max(current.overall, Math.min(inventedRises(season) ? 99 : INVENTED_CEILING, current.potential)) });
      return { ...rest, generated: true, ...(memberBornFor(rest) === null ? { birthGuess: inventedBorn(seed, rest.nick) } : {}) };
    }
    const next = withEstimates(rest);
    if (!current) return next;
    const now = memberCatalogOverall(rest);
    const delta = frozen !== undefined && now !== null ? now - frozen : 0;
    const overall = Math.max(40, Math.min(99, current.overall + delta));
    let potential = Math.max(overall, Math.min(99, current.potential + delta));
    // Quem não tinha idade não crescia nem caía: agora tem (estimada) e ganha a folga dela.
    if (memberBornFor(member) === null && memberBornFor(next) !== null) potential = Math.min(99, overall + headroom(yearOfSeason(last) - memberBornFor(next)!, createSeededRng(`${seed}:dev:${key}:idade`)));
    dev.set(key, { ...current, overall, potential });
    return { ...next, ...(next.overall !== undefined ? { overall } : {}) };
  };
  const seen = new Set<string>();
  const enter = (member: SceneRosterMember) => { seen.add(member.nick.toLowerCase()); return member; };
  const rosters = new Map<string, SceneRosterMember[]>();
  for (const org of currentScene.orgs) {
    const roster = old.rosters.get(org.id);
    if (roster) rosters.set(org.id, roster.map((member) => enter(adopt(member))));
  }
  const benches = new Map([...old.benches].filter(([orgId]) => rosters.has(orgId)).map(([orgId, entries]) => [orgId, entries.map((entry) => ({ ...entry, member: enter(adopt(entry.member)) }))]));
  const freeAgents = old.freeAgents.map((entry) => ({ ...entry, member: enter(adopt(entry.member)) }));
  // Time que virou o mesmo de outro num rebrand: quem jogava nele fica sem time.
  for (const org of legacy.orgs) if (!rosters.has(org.id)) for (const member of [...(old.rosters.get(org.id) ?? []), ...(old.benches.get(org.id) ?? []).map((entry) => entry.member)]) {
    if (known.has(member.nick.toLowerCase()) && !seen.has(member.nick.toLowerCase())) freeAgents.push({ member: enter(adopt(member)), since: last, level: org.level });
  }
  // Os reais que o mundo dele não tinha, menos quem já parou nesta carreira, envelhecidos até a temporada passada.
  const stopped = new Set<string>();
  for (let at = 2; at <= last; at += 1) {
    const world = sceneWorld(seed, at);
    for (const entry of world.retirements) stopped.add(entry.nick.toLowerCase());
    for (const move of world.benchMoves) if (move.kind === 'retired') stopped.add(move.nick.toLowerCase());
  }
  const base = currentScene.freeAgents();
  const arrivals: Array<{ member: SceneRosterMember; level: number; orgId: string | null }> = [
    ...currentScene.orgs.flatMap((org) => org.roster.map((member) => ({ member, level: org.level, orgId: rosters.has(org.id) ? null : org.id }))),
    ...[...currentScene.benches()].flatMap(([orgId, members]) => members.map((member) => ({ member, level: currentScene.get(orgId)?.level ?? 3, orgId: null }))),
    ...base.map(({ member, level }) => ({ member, level, orgId: null }))
  ].filter(({ member }) => !isInvented(member) && !seen.has(member.nick.toLowerCase()) && !stopped.has(member.nick.toLowerCase())
    && yearOfSeason(last) - (memberBornFor(member) ?? 2000) < 38);
  const start2026 = startingDev(seed, currentScene, new Map(currentScene.orgs.map((org) => [org.id, org.roster])), currentScene.benches(), base, true);
  let grown = new Map<string, MemberDev>();
  for (const { member } of arrivals) grown.set(memberKey(member), start2026.get(memberKey(member))!);
  const newcomers = arrivals.map(({ member }) => member);
  for (let at = 2; at <= last; at += 1) grown = ageWorld(seed, at, new Map(), grown, newcomers);
  const taken = new Set([...seen, ...newcomers.map((member) => member.nick.toLowerCase())]);
  const byOrg = new Map<string, SceneRosterMember[]>();
  for (const { member, level, orgId } of arrivals) {
    if (seen.has(member.nick.toLowerCase())) continue;
    enter(member);
    const { coverOf: _coverOf, transferListed: _listed, ...rest } = member;
    const entry = grown.get(memberKey(member));
    if (entry) dev.set(memberKey(member), entry);
    const ready = entry ? { ...rest, overall: entry.overall } : rest;
    if (orgId) byOrg.set(orgId, [...(byOrg.get(orgId) ?? []), ready]);
    else freeAgents.push({ member: ready, since: last, level });
  }
  // Os times novos: quem do elenco deles não está em outro time neste mundo, e a base para o resto.
  const rng = createSeededRng(`${seed}:cena-nova:${season}`);
  for (const org of currentScene.orgs) {
    if (rosters.has(org.id)) continue;
    const roster = byOrg.get(org.id) ?? [];
    const open = org.roster.filter((member) => !roster.some((other) => sameNick(other, memberNick(member))));
    rosters.set(org.id, [...roster, ...open.map((member) => prospect(rng, coreCountryOf(org.id, roster, org.country), memberRoles(member)[0] ?? null, yearOfSeason(last), 4, dev, taken, true))]);
  }
  return { ...old, rosters: new Map(currentScene.orgs.map((org) => [org.id, rosters.get(org.id)!])), benches, freeAgents, dev };
}

/** Um ano a mais para todo mundo: o motor de idade do jogador, com a forma da temporada sorteada (quem rende
 *  abaixo de 1.00 quase não cresce: é daí que sai a promessa que não vingou). */
function ageWorld(seed: string, season: number, rosters: Map<string, SceneRosterMember[]>, previous: Map<string, MemberDev>, outside: SceneRosterMember[] = []): Map<string, MemberDev> {
  const dev = new Map(previous);
  const year = yearOfSeason(season);
  const seen = new Set<string>();
  // Quem está no banco ou sem time envelhece igual (rng por jogador: a ordem não muda o de ninguém).
  for (const roster of [...rosters.values(), outside]) {
    for (const member of roster) {
      const key = memberKey(member);
      if (seen.has(key)) continue;
      seen.add(key);
      const current = dev.get(key);
      const born = memberBornFor(member);
      if (!current || born === null) continue;
      const rng = createSeededRng(`${seed}:form:${season}:${key}`);
      const aged = applyAging({
        entity: { id: key, age: year - 1 - born, overall: current.overall, truePotential: current.potential, developmentRate: current.rate, runRating: 0.95 + rng() * 0.12 },
        calibration,
        seasonKey: `${seed}:world:${season}`
      });
      // A história do mundo (quem envelhece, troca, aposenta, estreia) NÃO muda com ajustes de balanço: ela é
      // recalculada da seed a cada vez, então mexer aqui reescreveria o elenco de saves que já existem. O desgaste de
      // veterano entra só na leitura (rostersOf), no número que vai para a carta e para o motor.
      dev.set(key, { ...current, overall: aged.entity.overall });
    }
  }
  return dev;
}

/** Cada membro do elenco carrega o overall da temporada. */
const withOverall = (rosters: Map<string, SceneRosterMember[]>, dev: Map<string, MemberDev>) =>
  new Map([...rosters].map(([id, roster]) => [id, roster.map((member) => {
    const overall = dev.get(memberKey(member))?.overall;
    return overall === undefined || overall === member.overall ? member : { ...member, overall };
  })]));

/** O mundo na temporada N da carreira (a 1 é a cena coletada, sem trocas). Evolui pelo nível BASE do catálogo
 *  (`org.level`), nunca pelo nível desta carreira (a fonte única de tiers.ts): aposentadoria, trocas entre níveis
 *  vizinhos, olheiros e a vaga de quem cede o lugar a você dependem só da seed, então uma temporada não depende do
 *  resultado da outra (D6). As exceções ficam gravadas no save a cada virada: o seu time na janela de transferências
 *  (squadHolds) e os times que subiram ou caíram de nível (sceneFor, orgLife.ts). Quem mostra o mundo na tela é que passa
 *  o nível de hoje (headlineTransfers). */
export function sceneWorld(seed: string, season: number): WorldSeason {
  const key = `${seed}:${season}:${gateStamp(seed)}`;
  const cached = cache.get(key);
  if (cached) return cached;
  if (season <= 1) {
    const base = baseWorld(seed);
    remember(key, base);
    return base;
  }
  const real = usesRealScene(seed, season);
  const scene = sceneFor(seed, season);
  const before = lateWorld(seed, season - 1);
  // Save antigo entrando na cena de agora: o mundo que ele jogou até aqui segue, com os times e os jogadores reais novos.
  const previous = real && !usesRealScene(seed, season - 1) ? adoptRealScene(seed, season, before) : before;
  const rosters = new Map([...previous.rosters].map(([id, roster]) => [id, [...roster]]));
  const rng = createSeededRng(`${seed}:world:${season}`);
  const transfers: SceneTransfer[] = [];
  const retirements: SceneRetirement[] = [];
  const debuts: SceneDebut[] = [];
  const year = yearOfSeason(season);
  const benches = new Map([...previous.benches].map(([id, entries]) => [id, [...entries]]));
  // Quem a sua carreira contratou numa temporada anterior saiu do mercado do mundo.
  const gone = takenBefore(seed, season);
  let freeAgents = previous.freeAgents.filter((entry) => !gone.has(entry.member.nick.toLowerCase()));
  const benchMoves: SceneBenchMove[] = [];
  const active = benchActive(seed, season);
  const contractsOn = contractsActive(seed, season);
  // 0) Todo mundo fica um ano mais velho (cresce ou cai) antes do mercado.
  const outside = [...[...benches.values()].flat(), ...freeAgents].map((entry) => entry.member);
  const dev = ageWorld(seed, season, rosters, previous.dev, outside);
  if (real && season === INVENTED_RISE_SEASON) liftCeilings(seed, year, [...[...rosters.values()].flat(), ...outside], dev);
  for (const [id, roster] of withOverall(rosters, dev)) rosters.set(id, roster);
  const refresh = (entry: BenchEntry): BenchEntry => {
    const overall = dev.get(memberKey(entry.member))?.overall;
    return overall === undefined || overall === entry.member.overall ? entry : { ...entry, member: { ...entry.member, overall } };
  };
  for (const [id, entries] of benches) benches.set(id, entries.map(refresh));
  freeAgents = freeAgents.map(refresh);
  const realOnly = realOnlyIn(seed, season);
  const bornBelow = bornBelowIn(seed, season);
  const bound = boundIn(seed, season, rosters);
  // Quem é intocável neste ano sai do elenco do ano passado; o emprestado que ainda tem contrato também não se mexe.
  const bases = basesActive(seed, season);
  const core = bases ? coreIn(seed, season, scene, rosters, previous.rosters) : NOBODY;
  const held = new Set(core);
  const turn: Turn = {
    season, year, scene, real, realOnly, bornBelow,
    bound, held, bases,
    contenders: orgLifeActive(seed, season) ? contendersIn(scene, previous.rosters, squadHolds.get(seed)?.bySeason[season] ?? null) : NOBODY,
    keeps: (orgId, was, now) => !losesBound(bound, was, now) && !losesBound(held, was, now) && keepsIdentity(orgId, was, now, scene.identity(orgId)),
    allows: (member, org) => !isInvented(member) || (!realOnly(org) && !(real && bornBelow(org) && year - (memberBornFor(member) ?? year) <= DEBUT_AGE)),
    retireLeft: Infinity,
    donors: new Map()
  };
  // Com a regra "só gente real", as promessas estreiam antes do mercado: quem perdeu a vaga para uma delas não some, fica
  // sem time e pode ser contratado nesta mesma virada.
  if (season === 2 && real) {
    const displaced = placeProspects(turn, seed, rosters, dev, debuts, (nick) => {
      const other = (entry: BenchEntry) => entry.member.nick.toLowerCase() !== nick.toLowerCase();
      freeAgents = freeAgents.filter(other);
      for (const [id, entries] of benches) if (!entries.every(other)) benches.set(id, entries.filter(other));
    });
    if (active) freeAgents = [...freeAgents, ...displaced];
  }
  const taken = nicksOf(rosters);
  // Com o banco ligado, o jovem gerado também não pode repetir o nick de quem está no banco ou sem time.
  if (contractsOn || real) for (const entry of [...[...benches.values()].flat(), ...freeAgents]) taken.add(entry.member.nick.toLowerCase());
  // 0b) A organização acabou e ninguém comprou os cinco: cada um vai para o mercado e a nova dona da vaga monta outro time.
  if (real) for (const orgId of foldedIn(seed, season)) {
    const org = scene.get(orgId);
    if (org) freeAgents = foldTeam(turn, { rosters, benches, free: freeAgents, dev, taken, moves: benchMoves, rng: createSeededRng(`${seed}:fim:${season}:${orgId}`), market: active, leaving: new Set() }, org);
  }
  // 1) Aposentadorias: veterano sai; entra o melhor da mesma função de um time de baixo (só se o time mantém a
  //    identidade com ele dentro), e esse time sobe um jovem da base do país do núcleo dele.
  if (real) freeAgents = realTurn(turn, { rosters, benches, free: freeAgents, dev, taken, moves: benchMoves, rng, market: active, leaving: new Set() }, retirements);
  else for (const org of scene.orgs) {
    for (const member of [...(rosters.get(org.id) ?? [])]) {
      const born = memberBirthYear(member);
      if (born === null) continue;
      const age = year - born;
      // Quem anunciou que para tem 70% ou mais de pendurar a cada virada (FalleN ainda pode jogar mais um ano).
      const announced = announcedRetirementYear(member);
      const chance = announced !== null && year >= announced ? Math.max(ANNOUNCED_RETIRE_CHANCE, npcRetireChance(age)) : npcRetireChance(age);
      if (rng() >= chance || turn.bound.has(memberKey(member))) continue;
      // O elenco de agora (pode já ter quem entrou no lugar de outro veterano nesta virada).
      const roster = rosters.get(org.id) ?? [];
      const role = memberRoles(member)[0] ?? null;
      const donors = scene.orgs.filter((candidate) => candidate.level === org.level + 1 || candidate.level === org.level + 2);
      let replacement: SceneRosterMember | null = active ? fromOutside(turn, org, roster, member, role, benches, freeAgents, benchMoves) : null;
      if (replacement) freeAgents = freeAgents.filter((entry) => entry.member !== replacement);
      for (let tries = 0; tries < 6 && !replacement; tries += 1) {
        const donor = donors[Math.floor(rng() * donors.length)];
        if (!donor) break;
        const donorRoster = rosters.get(donor.id) ?? [];
        const candidate = donorRoster.find((other) => (role ? memberRoles(other)[0] === role : true) && !roster.includes(other) && turn.keeps(org.id, roster, swapIn(roster, member, other)));
        if (!candidate) continue;
        replacement = candidate;
        rosters.set(donor.id, swapIn(donorRoster, candidate, prospect(rng, coreCountryOf(donor.id, donorRoster, candidate.country, scene.identity(donor.id)), role, year, donor.level, dev, taken)));
      }
      replacement ??= prospect(rng, coreCountryOf(org.id, roster, member.country, scene.identity(org.id)), role, year, org.level, dev, taken);
      rosters.set(org.id, swapIn(roster, member, replacement));
      retirements.push({ season, nick: memberNick(member), orgName: org.name, age, replacement: memberNick(replacement) });
    }
  }
  // 1b) As bases: quem volta de empréstimo, quem sobe e quem sai para jogar um ano fora.
  let loans: WorldLoan[] = [];
  if (bases) {
    const market: Market = { rosters, benches, free: freeAgents, dev, taken, moves: benchMoves, rng: createSeededRng(`${seed}:bases-vagas:${season}`), market: active, leaving: new Set() };
    loans = academyTurn(turn, seed, market, previous.loans, squadHolds.get(seed)?.bySeason[season] ?? null);
    freeAgents = market.free;
  }
  // 2) Na primeira virada, as promessas curadas estreiam na base da região (ou no time de referência real).
  if (season === 2 && !real) placeProspects(turn, seed, rosters, dev, debuts);
  // 3) Olheiros: o jovem que estourou toma a vaga do mais fraco da mesma função um degrau acima.
  const moved = new Set<string>();
  // Quem acabou de vender alguém da lista não perde também a estrela para o olheiro na mesma virada (m0NESY na Falcons).
  const traded = new Set<string>();
  // A troca que já foi anunciada de verdade (real2026.ts) sai antes de tudo, menos se mexe no seu time.
  const wishes = (midYear.get(seed)?.wishes ?? []).filter((wish) => wish.season === season);
  const mine = squadHolds.get(seed)?.bySeason[season] ?? null;
  for (const wish of wishes) {
    const [from, to] = [scene.get(wish.fromId ?? ''), scene.get(wish.toId)];
    if (!wish.real || !from || !to || [from, to].some((org) => mine && org.id === scene.get(mine.orgId)?.id)) continue;
    const pair = swapPair(turn, rosters, new Set(), from, wish.nick, to, wish.with, true);
    if (!pair) continue;
    moved.add(pair.player.nick).add(pair.partner.nick);
    transfers.push({ season, nick: memberNick(pair.player), fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, swappedNick: memberNick(pair.partner) });
  }
  if (real) moveListed(turn, rng, rosters, transfers, moved, traded);
  promoteRisers(turn, rng, rosters, transfers, moved, traded);
  // Com a regra "só gente real", quem o olheiro subiu não gasta o limite das trocas entre times.
  const limit = TRANSFERS_PER_SEASON + (real ? transfers.length : 0);
  for (let attempt = 0; attempt < TRANSFERS_PER_SEASON * 4 && transfers.length < limit; attempt += 1) {
    const from = scene.orgs[Math.floor(rng() * scene.orgs.length)];
    const fromRoster = rosters.get(from.id) ?? [];
    const player = fromRoster[Math.floor(rng() * fromRoster.length)];
    if (!player || moved.has(player.nick)) continue;
    const role = memberRoles(player)[0] ?? null;
    const targets = scene.orgs.filter((org) => org.id !== from.id && Math.abs(org.level - from.level) <= 1);
    const to = targets[Math.floor(rng() * targets.length)];
    if (!to) continue;
    const toRoster = rosters.get(to.id) ?? [];
    const partner = toRoster.find((member) => !moved.has(member.nick) && (role ? memberRoles(member)[0] === role : !memberRoles(member).length));
    if (!partner || !turn.allows(player, to) || !turn.allows(partner, from)) continue;
    // Os dois times mantêm a identidade contando o elenco DEPOIS da troca (3+ do país do núcleo, 3+ sul-americanos).
    const toAfter = swapIn(toRoster, partner, player);
    const fromAfter = swapIn(fromRoster, player, partner);
    if (!turn.keeps(to.id, toRoster, toAfter) || !turn.keeps(from.id, fromRoster, fromAfter)) continue;
    // A coleta já lista alguns jogadores em dois elencos (trocas de 2026): nunca cria duplicata nova.
    if (toRoster.some((member) => member.nick === player.nick) || fromRoster.some((member) => member.nick === partner.nick)) continue;
    // Subir de nível exige ser o melhor dos dois; senão a troca não sai.
    if (to.level < from.level && strength(player, from) < strength(partner, to)) continue;
    if (from.level < to.level && strength(partner, to) < strength(player, from)) continue;
    rosters.set(from.id, fromAfter);
    rosters.set(to.id, toAfter);
    moved.add(player.nick);
    moved.add(partner.nick);
    transfers.push({ season, nick: memberNick(player), fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, swappedNick: memberNick(partner) });
  }
  // 4) O banco e os sem time (só nas temporadas em que a regra está ligada para esta carreira).
  if (active) {
    // 4a) Fim de contrato: quem terminou o contrato na temporada passada e o time não renovou vira free agent.
    const v2 = rulesV2(seed, season);
    if (contractsOn) freeAgents = contractMarket(turn, seed, rosters, previous.rosters, previous.contracts, benches, freeAgents, benchMoves, dev, taken, v2);
    freeAgents = benchMarket(turn, seed, rosters, benches, freeAgents, benchMoves, v2);
    // 4b) O reserva que não achou vaga sai emprestado por um ano.
    if (bases && tidesActive(seed, season)) loans = [...loans, ...benchLoans(turn, seed, rosters, benches, benchMoves, mine ? scene.get(mine.orgId)?.id ?? null : null)];
  }
  // 5) A janela de transferências: as trocas que faltam para cada time mudar perto de 2 titulares no ano.
  if (windowActive(seed, season)) transferWindow(turn, seed, previous, rosters, transfers, mine, wishes.filter((wish) => !wish.real));
  const previousOverall = new Map([...previous.dev].map(([memberId, entry]) => [memberId, entry.overall]));
  // 6) Contratos: quem segue no mesmo time mantém o dele; quem chegou (ou renovou) assina um novo nesta temporada.
  const contracts = signContracts(seed, season, rosters, previous.contracts, false);
  const world = { rosters, contracts, benches, freeAgents, benchMoves, transfers, retirements, debuts, dev, previousOverall, core, loans };
  remember(key, world);
  return world;
}

/** Regras v2: daqui para cima o time sempre renova. */
const STAR_RENEWAL = 90;
/** Chance de o time não renovar com quem terminou o contrato (base; o mais fraco do time e o veterano saem mais). */
const NPC_LEAVE_CHANCE = 0.05;
const NPC_LEAVE_WEAKEST = 0.07;
const NPC_LEAVE_VETERAN = 0.05;

/** Duração do contrato de um titular do mundo: jovem assina mais longo, veterano mais curto (rng por jogador). */
function npcContractYears(seed: string, key: string, season: number, age: number | null): number {
  const rng = createSeededRng(`${seed}:npc-contract:${key}:${season}`);
  if (age === null) return 1 + Math.floor(rng() * 3);
  if (age <= 21) return rng() < 0.7 ? 3 : 2;
  if (age <= 27) return rng() < 0.5 ? 2 : rng() < 0.5 ? 3 : 1;
  if (age <= 31) return rng() < 0.6 ? 1 : 2;
  return 1;
}

/**
 * Os contratos da temporada: quem segue no mesmo time com contrato em dia mantém o dele; quem chegou, renovou ou não
 * tinha assina um novo a partir de `season`. Na temporada 1 (a cena de 2026) cada um já está no meio de um contrato:
 * o que falta é sorteado (1 a 3 temporadas). Só metadado: não muda elenco nem consome o rng do mundo.
 */
function signContracts(seed: string, season: number, rosters: Map<string, SceneRosterMember[]>, previous: Map<string, NpcContract>, start: boolean): Map<string, NpcContract> {
  const year = yearOfSeason(season);
  const contracts = new Map<string, NpcContract>();
  const bound = boundIn(seed, season, rosters);
  for (const [orgId, roster] of rosters) {
    for (const member of roster) {
      const key = memberKey(member);
      const before = previous.get(key);
      if (before && before.orgId === orgId && before.until >= season) {
        contracts.set(key, before);
        continue;
      }
      const born = memberBornFor(member);
      const years = npcContractYears(seed, key, season, born === null ? null : year - born);
      // Na cena de 2026 o contrato já está correndo: falta de 1 até a duração toda.
      const left = start ? 1 + Math.floor(createSeededRng(`${seed}:npc-contract-left:${key}`)() * years) : years;
      const until = season + left - 1;
      contracts.set(key, { orgId, until: bound.has(key) ? Math.max(until, seasonOfYear(guaranteedUntil(orgId) ?? 0)) : until });
    }
  }
  return contracts;
}

/**
 * Fim de contrato no mundo (só com o banco ligado, rng próprio): quem terminou o contrato na temporada passada renova na
 * maioria das vezes; senão sai como free agent e o time põe no lugar o melhor sem time da função, alguém do banco ou um
 * jovem da base. Se ninguém mantém a identidade do time, ele renova.
 */
function contractMarket(turn: Turn, seed: string, rosters: Map<string, SceneRosterMember[]>, before: Map<string, SceneRosterMember[]>, contracts: Map<string, NpcContract>, benches: Map<string, BenchEntry[]>, freeAgents: BenchEntry[], moves: SceneBenchMove[], dev: Map<string, MemberDev>, taken: Set<string>, v2 = false): BenchEntry[] {
  const { season, year } = turn;
  const rng = createSeededRng(`${seed}:contract-market:${season}`);
  let free = [...freeAgents];
  for (const org of turn.scene.orgs) {
    const roster = rosters.get(org.id) ?? [];
    // Só quem já estava no time na temporada passada: quem chegou nesta virada assina contrato novo.
    const stayed = new Set((before.get(org.id) ?? []).map((member) => memberKey(member)));
    const ranked = [...roster].sort((left, right) => strength(left, org) - strength(right, org));
    const weakest = ranked[0];
    // Regras v2: os 3 melhores do time e qualquer estrela (90+) sempre renovam (estrela não fica sem contrato).
    const core = v2 ? new Set([...ranked.slice(-3), ...ranked.filter((member) => strength(member, org) >= STAR_RENEWAL)]) : new Set<SceneRosterMember>();
    for (const member of [...roster]) {
      const contract = contracts.get(memberKey(member));
      if (!contract || contract.orgId !== org.id || contract.until !== season - 1 || member.careerMade || !stayed.has(memberKey(member)) || core.has(member) || turn.held.has(memberKey(member))) continue;
      const born = memberBornFor(member);
      const age = born === null ? null : year - born;
      const chance = NPC_LEAVE_CHANCE + (member === weakest ? NPC_LEAVE_WEAKEST : 0) + (age !== null && age >= 30 ? NPC_LEAVE_VETERAN : 0);
      if (rng() >= chance) continue;
      const current = rosters.get(org.id) ?? [];
      const role = memberRoles(member)[0] ?? null;
      const fits = (candidate: SceneRosterMember) => turn.allows(candidate, org) && (role ? memberRoles(candidate)[0] === role : true) && turn.keeps(org.id, current, swapIn(current, member, candidate));
      // O melhor sem time da função (do nível vizinho), depois o banco do próprio time, depois um jovem da base.
      // Quem acabou de ficar sem time nesta virada espera a próxima janela (nada de o mesmo time recontratar quem saiu).
      const freeOne = free.filter((entry) => entry.since !== season && Math.abs((entry.level ?? org.level) - org.level) <= 1 && fits(entry.member)).sort((left, right) => (turn.real ? Number(isInvented(left.member)) - Number(isInvented(right.member)) : 0) || strength(right.member, org) - strength(left.member, org))[0];
      const benchOne = (benches.get(org.id) ?? []).find((entry) => fits(entry.member));
      let incoming: SceneRosterMember | null = freeOne?.member ?? benchOne?.member ?? null;
      if (freeOne) free = free.filter((entry) => entry !== freeOne);
      else if (benchOne) benches.set(org.id, (benches.get(org.id) ?? []).filter((entry) => entry !== benchOne));
      else if (!turn.bornBelow(org)) {
        const kid = prospect(rng, coreCountryOf(org.id, current, member.country, turn.scene.identity(org.id)), role, year, org.level, dev, taken, turn.real);
        incoming = fits(kid) ? kid : null;
      }
      if (!incoming) continue; // ninguém mantém a identidade (ou, do Tier B para cima, ninguém real livre): renova
      rosters.set(org.id, swapIn(current, member, incoming));
      free.push({ member, since: season, level: org.level });
      moves.push({ season, nick: memberNick(member), kind: 'contractEnd', orgId: org.id, orgName: org.name, swappedNick: memberNick(incoming) });
    }
  }
  return free;
}

/** Quanto a mais o reserva precisa render para tomar a vaga do titular da função. */
const RECLAIM_MARGIN = 1;
/** Chance por virada de o reserva melhor que o titular voltar ao time. */
const RECLAIM_CHANCE = 0.5;
/** Chance por virada de outro time contratar quem está no banco. */
const SIGN_CHANCE = 0.35;
/** Chance por virada de o banco virar dispensa (e depois de 2 temporadas parado, a dispensa é certa). */
const RELEASE_CHANCE = 0.25;
const RELEASE_AFTER = 2;
/** Chance por virada de um free agent achar time. */
const FA_SIGN_CHANCE = 0.45;
/** A partir dessa idade quem está sem time pendura mais cedo. */
const FA_RETIRE_AGE = 30;
/** Quantos cabem no banco de um time; quem passa disso é dispensado. */
const BENCH_LIMIT = 2;

/** Na aposentadoria, o time olha primeiro para o próprio banco e depois para os sem time da mesma função. */
function fromOutside(turn: Turn, org: SceneOrg, roster: SceneRosterMember[], leaving: SceneRosterMember, role: string | null, benches: Map<string, BenchEntry[]>, freeAgents: BenchEntry[], moves: SceneBenchMove[]): SceneRosterMember | null {
  const { season } = turn;
  const fits = (entry: BenchEntry) => turn.allows(entry.member, org) && (role ? memberRoles(entry.member)[0] === role : true) && turn.keeps(org.id, roster, swapIn(roster, leaving, entry.member));
  const own = (benches.get(org.id) ?? []).find(fits);
  if (own) {
    benches.set(org.id, (benches.get(org.id) ?? []).filter((entry) => entry !== own));
    moves.push({ season, nick: memberNick(own.member), kind: 'promoted', orgId: org.id, orgName: org.name, swappedNick: memberNick(leaving) });
    return own.member;
  }
  const options = freeAgents.filter((entry) => Math.abs((entry.level ?? org.level) - org.level) <= 1 && fits(entry));
  // Com a regra "só gente real", o melhor real sem time vem antes de qualquer inventado.
  const free = turn.real ? options.sort((left, right) => Number(isInvented(left.member)) - Number(isInvented(right.member)) || strength(right.member, org) - strength(left.member, org))[0] : options[0];
  if (!free) return null;
  moves.push({ season, nick: memberNick(free.member), kind: 'faSigned', orgId: org.id, orgName: org.name, swappedNick: memberNick(leaving) });
  return free.member;
}

/**
 * A virada do banco, com rng próprio (o mercado principal não muda de ordem): quem está no banco se aposenta, volta ao
 * time se rende mais que o titular da função, é contratado por outro time do mesmo nível ou vizinho (o titular que perde
 * a vaga vai para o banco de lá) ou é dispensado e vira free agent. O free agent acha time do mesmo jeito ou pendura.
 */
/** Regras v2: free agent desse nível é disputado (quase sempre acha time, e time de cima). */
const STAR_FREE_AGENT = 85;
const STAR_FA_SIGN_CHANCE = 0.9;

function benchMarket(turn: Turn, seed: string, rosters: Map<string, SceneRosterMember[]>, benches: Map<string, BenchEntry[]>, freeAgents: BenchEntry[], moves: SceneBenchMove[], v2 = false): BenchEntry[] {
  const { season, year, scene } = turn;
  const rng = createSeededRng(`${seed}:bench:${season}`);
  const ageOf = (member: SceneRosterMember) => {
    const born = memberBornFor(member);
    return born === null ? null : year - born;
  };
  // O empurrão extra de quem está sem time só vale para quem já passou dos 30 (jovem sem time espera proposta).
  const retires = (member: SceneRosterMember, extra = 0) => {
    const age = ageOf(member);
    const stops = age !== null && rng() < Math.min(1, npcRetireChance(age) + (age >= FA_RETIRE_AGE ? extra : 0));
    return stops && mayRetire(turn, member);
  };
  /** O titular mais fraco da função no time (e se a troca mantém a identidade dele). */
  const weakestFor = (orgId: string, member: SceneRosterMember) => {
    const org = scene.get(orgId);
    const roster = rosters.get(orgId) ?? [];
    const role = memberRoles(member)[0] ?? null;
    if (!org || !turn.allows(member, org) || roster.some((other) => sameNick(other, memberNick(member)))) return null;
    // A vaga da mesma função; se o time não tem ninguém nela, disputa com quem não tem função definida na coleta.
    const sameRole = roster.filter((other) => (role ? memberRoles(other)[0] === role : true) && !other.careerMade);
    const same = sameRole.length ? sameRole : roster.filter((other) => !memberRoles(other).length && !other.careerMade);
    const weakest = [...same].sort((left, right) => strength(left, org) - strength(right, org))[0];
    if (!weakest || strength(member, org) < strength(weakest, org) + RECLAIM_MARGIN) return null;
    return turn.keeps(orgId, roster, swapIn(roster, weakest, member)) ? { org, roster, weakest } : null;
  };
  const bench = (orgId: string, member: SceneRosterMember) => benches.set(orgId, [...(benches.get(orgId) ?? []), { member, since: season }]);
  const signInto = (target: { org: SceneOrg; roster: SceneRosterMember[]; weakest: SceneRosterMember }, member: SceneRosterMember) => {
    rosters.set(target.org.id, swapIn(target.roster, target.weakest, member));
    bench(target.org.id, target.weakest);
    moves.push({ season, nick: memberNick(target.weakest), kind: 'benched', orgId: target.org.id, orgName: target.org.name });
  };
  let free = [...freeAgents];
  for (const org of scene.orgs) {
    for (const entry of [...(benches.get(org.id) ?? [])]) {
      if (entry.since === season) continue; // acabou de chegar ao banco nesta virada
      const leave = () => benches.set(org.id, (benches.get(org.id) ?? []).filter((other) => other !== entry));
      if (retires(entry.member)) {
        leave();
        moves.push({ season, nick: memberNick(entry.member), kind: 'retired', orgId: org.id, orgName: org.name });
        continue;
      }
      const back = weakestFor(org.id, entry.member);
      if (back && rng() < RECLAIM_CHANCE) {
        leave();
        signInto(back, entry.member);
        moves.push({ season, nick: memberNick(entry.member), kind: 'promoted', orgId: org.id, orgName: org.name, swappedNick: memberNick(back.weakest) });
        continue;
      }
      if (rng() < SIGN_CHANCE) {
        const targets = scene.orgs.filter((other) => other.id !== org.id && Math.abs(other.level - org.level) <= 1);
        const pickTarget = targets[Math.floor(rng() * targets.length)];
        const target = pickTarget ? weakestFor(pickTarget.id, entry.member) : null;
        if (target) {
          leave();
          signInto(target, entry.member);
          moves.push({ season, nick: memberNick(entry.member), kind: 'signed', orgId: target.org.id, orgName: target.org.name, fromId: org.id, fromName: org.name, swappedNick: memberNick(target.weakest) });
          continue;
        }
      }
      if (season - entry.since >= RELEASE_AFTER || rng() < RELEASE_CHANCE) {
        leave();
        free.push({ member: entry.member, since: season, level: org.level });
        moves.push({ season, nick: memberNick(entry.member), kind: 'released', orgId: null, orgName: null, fromId: org.id, fromName: org.name });
      }
    }
  }
  const next: BenchEntry[] = [];
  for (const entry of free) {
    if (entry.since === season) {
      next.push(entry);
      continue;
    }
    // Sem time pendura mais cedo (e quem ficou 2 temporadas sem proposta, mais ainda).
    if (retires(entry.member, season - entry.since >= RELEASE_AFTER ? 0.3 : 0.1)) {
      moves.push({ season, nick: memberNick(entry.member), kind: 'retired', orgId: null, orgName: null });
      continue;
    }
    const star = v2 && (entry.member.overall ?? memberCatalogOverall(entry.member) ?? 0) >= STAR_FREE_AGENT;
    if (rng() < (star ? STAR_FA_SIGN_CHANCE : FA_SIGN_CHANCE)) {
      const level = entry.level ?? 3;
      // Estrela sem time: os times de cima (do nível dele para cima) disputam; o primeiro em que ele é titular leva.
      const targets = star ? scene.orgs.filter((org) => org.level <= level + 1) : scene.orgs.filter((org) => Math.abs(org.level - level) <= 1);
      const order = star ? [...targets].map((org) => ({ org, roll: rng() })).sort((left, right) => left.org.level - right.org.level || left.roll - right.roll).map((item) => item.org) : [];
      const pickTarget = star ? undefined : targets[Math.floor(rng() * targets.length)];
      const target = star ? order.map((org) => weakestFor(org.id, entry.member)).find(Boolean) ?? null : pickTarget ? weakestFor(pickTarget.id, entry.member) : null;
      if (target) {
        signInto(target, entry.member);
        moves.push({ season, nick: memberNick(entry.member), kind: 'faSigned', orgId: target.org.id, orgName: target.org.name, swappedNick: memberNick(target.weakest) });
        continue;
      }
    }
    next.push(entry);
  }
  // Banco cheio (depois de todas as contratações da virada, que mandam o titular que perdeu a vaga para o banco): quem
  // está lá há mais tempo é dispensado.
  for (const org of scene.orgs) {
    const crowd = benches.get(org.id) ?? [];
    if (crowd.length <= BENCH_LIMIT) continue;
    const out = [...crowd].sort((left, right) => left.since - right.since).slice(0, crowd.length - BENCH_LIMIT);
    benches.set(org.id, crowd.filter((entry) => !out.includes(entry)));
    for (const entry of out) {
      next.push({ member: entry.member, since: season, level: org.level });
      moves.push({ season, nick: memberNick(entry.member), kind: 'released', orgId: null, orgName: null, fromId: org.id, fromName: org.name });
    }
  }
  return next;
}

/** As 19 promessas curadas entram no lugar do mais fraco da função num time da região (CCT/GC ou Challenger). */
function placeProspects(turn: Turn, seed: string, rosters: Map<string, SceneRosterMember[]>, dev: Map<string, MemberDev>, debuts: SceneDebut[], leaveOutside?: (nick: string) => void): BenchEntry[] {
  const { season, year, scene } = turn;
  const displaced: BenchEntry[] = [];
  const onRoster = turn.real ? nicksOf(rosters) : new Set<string>();
  const playing = (kid: CuratedProspect) => onRoster.has(kid.nick.toLowerCase());
  // Primeiro quem já joga na cena (vira promessa e não perde a vaga para outra promessa), depois quem estreia.
  const kids = turn.real ? [...PROSPECTS].sort((a, b) => Number(playing(b)) - Number(playing(a))) : PROSPECTS;
  for (const kid of kids) {
    const rng = createSeededRng(`${seed}:prospect:${kid.nick}`);
    // Já está na cena (gtw na RED Canids Academy, rkzinho no Players): vira promessa ali mesmo, sem cópia.
    const already = [...rosters].find(([, roster]) => roster.some((member) => member.nick.toLowerCase() === kid.nick.toLowerCase()));
    if (already) {
      const [orgId, roster] = already;
      const [low, high] = kid.potentialRange;
      rosters.set(orgId, roster.map((member) => {
        if (member.nick.toLowerCase() !== kid.nick.toLowerCase()) return member;
        const current = dev.get(memberKey(member));
        // A cena sem nascimento nem função (k0gaSs na Spirit Academy, do ranking da HLTV): vale a da promessa curada,
        // senão o garoto não tem idade para crescer.
        const curated: SceneRosterMember = {
          ...member,
          birthDate: member.birthDate ?? curatedBirthDate(kid, year),
          roles: member.roles.length ? member.roles : [kid.role],
          prospect: true,
          curated: true,
          ...(kid.hltv ? { hltv: kid.hltv } : {})
        };
        dev.set(memberKey(curated), { overall: current?.overall ?? kid.overall, potential: Math.max(current?.overall ?? kid.overall, low + Math.round(rng() * (high - low))), rate: kid.developmentRate });
        return curated;
      }));
      continue;
    }
    const age = kid.age + (year - 2026);
    const member: SceneRosterMember = { nick: kid.nick, country: kid.country, birthDate: curatedBirthDate(kid, year), roles: [kid.role], catalogBaseId: null, prospect: true, curated: true, ...(kid.hltv ? { hltv: kid.hltv } : {}) };
    // Sai o mais fraco da função cujo lugar a promessa pode ocupar sem o time perder a identidade.
    const outIn = (org: SceneOrg): SceneRosterMember | undefined => {
      const roster = rosters.get(org.id) ?? [];
      const sameRole = roster.filter((other) => memberRoles(other)[0] === kid.role);
      const options = (sameRole.length ? sameRole : roster).filter((other) => !isCurated(other));
      return [...options]
        // A promessa real toma antes a vaga de um inventado (com a regra "só gente real").
        .sort((a, b) => (turn.real ? Number(isInvented(b)) - Number(isInvented(a)) : 0) || (a.overall ?? memberCatalogOverall(a) ?? 0) - (b.overall ?? memberCatalogOverall(b) ?? 0))
        .find((other) => turn.keeps(org.id, roster, swapIn(roster, other, member)));
    };
    const reference = kid.referenceTeam ? scene.orgs.find((org) => org.name.toLowerCase() === kid.referenceTeam!.toLowerCase() && org.level >= 3) : undefined;
    const regions = PROSPECT_REGION[kid.region] ?? ['eu'];
    const pool = scene.orgs.filter((org) => org.level >= 3 && org.level <= 4 && regions.includes(regionOf(org.country)));
    // O time de referência real primeiro; senão um sorteado da região e, se ele não pode, o próximo da lista.
    let org = reference && outIn(reference) ? reference : undefined;
    if (!org && pool.length) {
      const start = Math.floor(rng() * pool.length);
      org = pool.map((_, index) => pool[(start + index) % pool.length]).find((candidate) => outIn(candidate) !== undefined);
    }
    if (!org) continue;
    const roster = rosters.get(org.id) ?? [];
    const out = outIn(org);
    if (!out) continue;
    // Estava no banco ou sem time: sai de lá, para não ficar em dois lugares.
    leaveOutside?.(kid.nick);
    // O teto sai da faixa do olheiro: nesta carreira ele pode virar estrela, ou parar no meio do caminho.
    const [low, high] = kid.potentialRange;
    const potential = low + Math.round(rng() * (high - low));
    dev.set(memberKey(member), { overall: kid.overall, potential, rate: kid.developmentRate });
    rosters.set(org.id, swapIn(roster, out, { ...member, overall: kid.overall }));
    debuts.push({ season, nick: kid.nick, orgId: org.id, orgName: org.name, age, overall: kid.overall });
    if (!isInvented(out)) displaced.push({ member: out, since: season, level: org.level });
  }
  return displaced;
}

/** Até quando o olheiro sobe alguém, e quantos por temporada. */
const RISER_AGE = 23;
const RISERS_PER_SEASON = 10;
/** Com a regra "só gente real" não nasce craque inventado: quem sustenta o topo é o real que se destacou embaixo, então o
 *  olheiro olha mais gente e até mais tarde. */
const REAL_RISER_AGE = 27;
/** Quantos sobem saindo de cada nível (do Tier S fora do top 8 até o Tier C), no máximo um por time: o top 8 não desmonta
 *  de uma vez os times logo abaixo dele. */
const REAL_RISERS_BY_LEVEL: Record<number, number> = { 1: 3, 2: 5, 3: 8, 4: 10 };

/** O jovem que já joga mais que o pior da função no degrau de cima sobe. */
function promoteRisers(turn: Turn, rng: () => number, rosters: Map<string, SceneRosterMember[]>, transfers: SceneTransfer[], moved: Set<string>, traded: Set<string>) {
  const { season, year, scene } = turn;
  const quota = { ...REAL_RISERS_BY_LEVEL };
  const byId = new Map(scene.orgs.map((org) => [org.id, org]));
  const risers: Array<{ org: SceneOrg; member: SceneRosterMember }> = [];
  for (const [id, roster] of rosters) {
    const org = byId.get(id);
    if (!org || org.level === 0) continue;
    for (const member of roster) {
      const born = memberBornFor(member);
      // Inventado não sobe do Tier C até INVENTED_RISE_SEASON.
      if (born !== null && year - born <= (turn.real ? REAL_RISER_AGE : RISER_AGE) && member.overall !== undefined && !(turn.real && isInvented(member) && (!inventedRises(season) || year - born <= DEBUT_AGE))) risers.push({ org, member });
    }
  }
  risers.sort((a, b) => (b.member.overall ?? 0) - (a.member.overall ?? 0));
  let promoted = 0;
  // Um time que trocou sai da lista (`traded`): o mais fraco de cada função não muda enquanto ele está nela.
  const weakestOf = new Map<string, SceneRosterMember | null>();
  const weakestIn = (to: SceneOrg, toRoster: SceneRosterMember[], role: string | undefined) => {
    const key = `${to.id}:${role}`;
    const known = turn.real ? weakestOf.get(key) : undefined;
    if (known !== undefined) return known;
    const found = toRoster.filter((other) => memberRoles(other)[0] === role).sort((a, b) => strength(a, to) - strength(b, to))[0] ?? null;
    weakestOf.set(key, found);
    return found;
  };
  for (const { org, member } of risers) {
    if (!turn.real && promoted >= RISERS_PER_SEASON) break;
    if (turn.real && (!quota[org.level] || traded.has(org.id) || moved.has(member.nick))) continue;
    const role = memberRoles(member)[0];
    const fromRoster = rosters.get(org.id) ?? [];
    if (!fromRoster.includes(member)) continue;
    const targets = scene.orgs.filter((candidate) => candidate.level === org.level - 1 && !traded.has(candidate.id));
    const offset = Math.floor(rng() * Math.max(1, targets.length));
    for (let index = 0; index < targets.length; index += 1) {
      const to = targets[(index + offset) % targets.length];
      const toRoster = rosters.get(to.id) ?? [];
      const weakest = weakestIn(to, toRoster, role);
      if (!weakest || strength(member, org) < strength(weakest, to) + 2) continue;
      const toAfter = swapIn(toRoster, weakest, member);
      const fromAfter = swapIn(fromRoster, member, weakest);
      if (!turn.allows(weakest, org) || !turn.keeps(to.id, toRoster, toAfter) || !turn.keeps(org.id, fromRoster, fromAfter)) continue;
      if (toRoster.some((other) => other.nick === member.nick) || fromRoster.some((other) => other.nick === weakest.nick)) continue;
      rosters.set(org.id, fromAfter);
      rosters.set(to.id, toAfter);
      transfers.push({ season, nick: memberNick(member), fromId: org.id, fromName: org.name, toId: to.id, toName: to.name, swappedNick: memberNick(weakest) });
      promoted += 1;
      if (turn.real) {
        quota[org.level] -= 1;
        for (const id of [org.id, to.id]) traded.add(id);
        for (const nick of [member.nick, weakest.nick]) moved.add(nick);
      }
      break;
    }
  }
}

/** Quantos titulares cada time troca no ano (chance de 0, 1, 2, 3 e 4): média 2. No seu time chega sempre alguém, e nunca
 *  os quatro parceiros de uma vez. */
const WINDOW_CHANGES = [0.08, 0.23, 0.32, 0.26, 0.11];
const WINDOW_CHANGES_YOURS = [0, 0.28, 0.44, 0.28];
/** A diferença de overall numa troca: primeiro entre parecidos (o time grande não desmonta nem vira seleção), depois até o
 *  dobro. */
const WINDOW_GAPS = [3, 6];
/** Estrela muda menos de time. */
const WINDOW_STAR = 90;
const WINDOW_STAR_WEIGHT = 0.4;
/** Quem acabou de chegar (trocou na virada passada) quase sempre fica mais um ano, e nunca volta direto para o time de onde
 *  saiu. */
const WINDOW_SETTLING_WEIGHT = 0.15;

function changesFor(chances: number[], roll: number): number {
  let left = roll;
  for (let count = 0; count < chances.length; count += 1) {
    left -= chances[count];
    if (left < 0) return count;
  }
  return chances.length - 1;
}

/**
 * A janela do fim do ano, depois de aposentadorias, olheiros, contratos e banco: cada time tem quantos titulares muda no
 * ano; o que já mudou na virada conta, e o resto sai em trocas um por um, na mesma função e entre times do mesmo nível ou
 * vizinhos. Entre níveis diferentes o mais forte sobe. Ninguém muda duas vezes no mesmo ano, os dois times mantêm a cara
 * e, do Tier B para cima, só entra gente real. No seu time (`mine`) a sua posição não conta e quem chega é real sempre
 * que há um.
 */
function transferWindow(turn: Turn, seed: string, previous: WorldSeason, rosters: Map<string, SceneRosterMember[]>, transfers: SceneTransfer[], mine: SquadHold | null, wishes: ReadonlyArray<MidMove> = []) {
  const { season, scene } = turn;
  const rng = createSeededRng(`${seed}:janela:${season}`);
  const mineId = mine ? scene.get(mine.orgId)?.id ?? null : null;
  const held = (orgId: string, slot: number) => orgId === mineId && mine!.slots.includes(slot);
  const stays = new Set(mine?.stays ?? []);
  const levelIn = (org: SceneOrg) => (org.id === mineId ? mine!.level ?? org.level : org.level);
  // De onde cada um saiu na virada passada.
  const cameFrom = new Map(previous.transfers.flatMap((move) => [[move.nick.toLowerCase(), move.fromId], [move.swappedNick.toLowerCase(), move.toId]] as Array<[string, string]>));
  const left = new Map<string, number>();
  const settled = new Set<SceneRosterMember>();
  const market = new Map<string, Seat[]>();
  for (const org of scene.orgs) {
    const roster = rosters.get(org.id) ?? [];
    const was = new Set((previous.rosters.get(org.id) ?? []).map((member) => memberKey(member)));
    let changed = 0;
    roster.forEach((member, slot) => {
      const arrived = !was.has(memberKey(member));
      if (arrived && !held(org.id, slot)) changed += 1;
      if (arrived || member.careerMade || turn.bound.has(memberKey(member)) || turn.held.has(memberKey(member)) || held(org.id, slot) || stays.has(member.nick.toLowerCase())) { settled.add(member); return; }
      const key = seatKey(levelIn(org), mainRole(member));
      const seat = { org, member, power: strength(member, org) };
      const list = market.get(key);
      if (list) list.push(seat);
      else market.set(key, [seat]);
    });
    // O que o time já trocou em julho entra na conta do ano.
    const july = previous.transfers.filter((move) => move.month !== undefined && (move.fromId === org.id || move.toId === org.id)).length;
    left.set(org.id, changesFor(org.id === mineId ? WINDOW_CHANGES_YOURS : WINDOW_CHANGES, rng()) - changed - july);
  }
  const swapFor = swapFinder({ turn, rosters, rng, market, settled, cameFrom, levelIn, open: (orgId) => (left.get(orgId) ?? 0) > 0 });
  // O boato certo do fim do ano sai primeiro, se os dois ainda estão onde estavam e a troca respeita as regras.
  for (const wish of wishes) {
    const from = wish.fromId ? scene.get(wish.fromId) : undefined;
    const to = scene.get(wish.toId);
    if (!from || !to) continue;
    const pair = swapPair(turn, rosters, settled, from, wish.nick, to, wish.with);
    if (!pair) continue;
    for (const id of [from.id, to.id]) left.set(id, (left.get(id) ?? 0) - 1);
    settled.add(pair.player).add(pair.partner);
    transfers.push({ season, nick: memberNick(pair.player), fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, swappedNick: memberNick(pair.partner) });
  }
  // O seu time escolhe primeiro (sempre acha com quem trocar); depois, de cima para baixo, em ordem sorteada.
  const order = scene.orgs.map((org) => ({ org, roll: rng() })).sort((a, b) => Number(b.org.id === mineId) - Number(a.org.id === mineId) || a.org.level - b.org.level || a.roll - b.roll);
  for (const { org } of order) {
    const yours = org.id === mineId;
    // Quem sai: sorteado, e a estrela e quem acabou de chegar saem menos.
    const weightOf = (member: SceneRosterMember) => (strength(member, org) >= WINDOW_STAR ? WINDOW_STAR_WEIGHT : 1) * (cameFrom.has(member.nick.toLowerCase()) ? WINDOW_SETTLING_WEIGHT : 1);
    const leaving = (rosters.get(org.id) ?? []).filter((member) => !settled.has(member))
      .map((member) => ({ member, roll: rng() ** (1 / weightOf(member)) }))
      .sort((a, b) => b.roll - a.roll);
    for (const { member } of leaving) {
      if ((left.get(org.id) ?? 0) <= 0) break;
      if (settled.has(member)) continue;
      const deal = swapFor(member, org, yours);
      if (!deal) continue;
      const fromRoster = rosters.get(org.id)!;
      const toRoster = rosters.get(deal.org.id)!;
      rosters.set(org.id, swapIn(fromRoster, member, deal.member));
      rosters.set(deal.org.id, swapIn(toRoster, deal.member, member));
      for (const id of [org.id, deal.org.id]) left.set(id, (left.get(id) ?? 0) - 1);
      settled.add(member).add(deal.member);
      transfers.push({ season, nick: memberNick(member), fromId: org.id, fromName: org.name, toId: deal.org.id, toName: deal.org.name, swappedNick: memberNick(deal.member) });
    }
  }
}

/** Um titular no mercado da janela, com a força dele no time de agora. */
interface Seat { org: SceneOrg; member: SceneRosterMember; power: number }
const seatKey = (level: number, role: string | null) => `${level}:${role ?? ''}`;

interface SwapRules {
  turn: Turn;
  rosters: Map<string, SceneRosterMember[]>;
  rng: () => number;
  /** Quem pode mudar, por nível e função. */
  market: Map<string, Seat[]>;
  /** Quem já mudou, ou não muda. */
  settled: Set<SceneRosterMember>;
  /** De onde cada um saiu na última janela: ele não volta direto. */
  cameFrom: Map<string, string>;
  levelIn(org: SceneOrg): number;
  /** Esse time ainda pode trocar alguém? */
  open(orgId: string): boolean;
}

/** Acha com quem trocar um titular: na mesma função, entre times do mesmo nível ou vizinhos, com força parecida. */
function swapFinder({ turn, rosters, rng, market, settled, cameFrom, levelIn, open }: SwapRules) {
  const around = new Map<string, Seat[]>();
  /** Os titulares da função no nível e nos vizinhos (a lista é a mesma a janela inteira). */
  const nearby = (level: number, role: string | null): Seat[] => {
    const key = seatKey(level, role);
    let list = around.get(key);
    if (!list) around.set(key, (list = [level - 1, level, level + 1].flatMap((at) => market.get(seatKey(at, role)) ?? [])));
    return list;
  };
  return (member: SceneRosterMember, org: SceneOrg, yours: boolean): Seat | null => {
    const power = strength(member, org);
    const role = mainRole(member);
    const roster = rosters.get(org.id)!;
    const nick = member.nick.toLowerCase();
    const level = levelIn(org);
    const near = nearby(level, role);
    // De um ponto sorteado da lista, o primeiro par bom: força parecida, quem não acabou de chegar e, no seu time, gente real.
    const start = Math.floor(rng() * near.length);
    let best: Seat | null = null;
    let bestRank = Infinity;
    for (let index = 0; index < near.length && bestRank > 0; index += 1) {
      const seat = near[(start + index) % near.length];
      if (seat.org.id === org.id || settled.has(seat.member) || (!yours && !open(seat.org.id))) continue;
      const gap = seat.power - power;
      const size = Math.abs(gap);
      if (size > WINDOW_GAPS[1] || (levelIn(seat.org) > level && gap < 0) || (levelIn(seat.org) < level && gap > 0)) continue;
      const theirNick = seat.member.nick.toLowerCase();
      const rank = (size <= WINDOW_GAPS[0] ? 0 : 1) + (cameFrom.has(theirNick) ? 2 : 0) + (yours && isInvented(seat.member) ? 4 : 0);
      if (rank >= bestRank || cameFrom.get(nick) === seat.org.id || cameFrom.get(theirNick) === org.id) continue;
      if (!turn.allows(seat.member, org) || !turn.allows(member, seat.org)) continue;
      const other = rosters.get(seat.org.id)!;
      if (other.some((mate) => mate.nick.toLowerCase() === nick) || roster.some((mate) => mate.nick.toLowerCase() === theirNick)) continue;
      if (!turn.keeps(org.id, roster, swapIn(roster, member, seat.member)) || !turn.keeps(seat.org.id, other, swapIn(other, seat.member, member))) continue;
      best = seat;
      bestRank = rank;
    }
    return best;
  };
}

/** Troca dois titulares pelo nick, se os dois ainda estão nesses times e a troca respeita as regras (a que já foi anunciada
 *  de verdade só precisa dos dois livres). */
function swapPair(turn: Turn, rosters: Map<string, SceneRosterMember[]>, settled: Set<SceneRosterMember>, from: SceneOrg, nick: string, to: SceneOrg, other: string, real = false): { player: SceneRosterMember; partner: SceneRosterMember } | null {
  const fromRoster = rosters.get(from.id) ?? [];
  const toRoster = rosters.get(to.id) ?? [];
  const player = fromRoster.find((member) => sameNick(member, nick));
  const partner = toRoster.find((member) => sameNick(member, other));
  if (!player || !partner || player.careerMade || partner.careerMade) return null;
  if (!real && (settled.has(player) || settled.has(partner))) return null;
  if (!turn.allows(player, to) || !turn.allows(partner, from)) return null;
  if (toRoster.some((member) => sameNick(member, nick)) || fromRoster.some((member) => sameNick(member, other))) return null;
  const fromAfter = swapIn(fromRoster, player, partner);
  const toAfter = swapIn(toRoster, partner, player);
  if (!real && (!turn.keeps(from.id, fromRoster, fromAfter) || !turn.keeps(to.id, toRoster, toAfter))) return null;
  rosters.set(from.id, fromAfter);
  rosters.set(to.id, toAfter);
  return { player, partner };
}

// ---------------------------------------------------------------------------------------------------------------
// O meio do ano: a janela de julho e o elenco depois dela.

/** As regras de uma temporada que já começou (a mesma régua da virada). */
function turnOf(seed: string, season: number, bound: ReadonlySet<string>, held: Set<string>): Turn {
  const real = usesRealScene(seed, season);
  const scene = sceneFor(seed, season);
  const realOnly = realOnlyIn(seed, season);
  const bornBelow = bornBelowIn(seed, season);
  const year = yearOfSeason(season);
  return {
    season, year, scene, real, realOnly, bornBelow,
    bound, held, bases: false,
    contenders: NOBODY,
    keeps: (orgId, was, now) => !losesBound(bound, was, now) && !losesBound(held, was, now) && keepsIdentity(orgId, was, now, scene.identity(orgId)),
    allows: (member, org) => !isInvented(member) || (!realOnly(org) && !(real && bornBelow(org) && year - (memberBornFor(member) ?? year) <= DEBUT_AGE)),
    retireLeft: 0,
    donors: new Map()
  };
}

export interface MidYearPlan {
  /** Os times que podem trocar, na ordem em que escolhem (o time dominado primeiro). */
  orgs: ReadonlyArray<{ orgId: string; chance: number }>;
  /** Trocas que saem primeiro, se ainda valem (os boatos certos). */
  wishes: ReadonlyArray<MidMove>;
  /** Nicks (minúsculos) que não entram em negócio: quem ainda está fora. */
  out?: ReadonlySet<string>;
  limit: number;
  mine: SquadHold | null;
  /** Quem parou na última virada e quer voltar. */
  comeback?: string | null;
}

/** O mercado aberto numa temporada em andamento: quem chegou na virada, as suas vagas e quem você trouxe não mudam. */
function openMarket(seed: string, season: number, month: number, mine: SquadHold | null, rng: () => number, open: (orgId: string) => boolean) {
  const world = worldWhen(seed, season, month);
  const turn = turnOf(seed, season, boundIn(seed, season, world.rosters), new Set([...world.core, ...world.loans.map((loan) => loan.key)]));
  const rosters = new Map(world.rosters);
  const mineId = mine ? turn.scene.get(mine.orgId)?.id ?? null : null;
  const stays = new Set(mine?.stays ?? []);
  const levelIn = (org: SceneOrg) => (org.id === mineId ? mine!.level ?? org.level : org.level);
  const cameFrom = new Map(world.transfers.flatMap((move) => [[move.nick.toLowerCase(), move.fromId], [move.swappedNick.toLowerCase(), move.toId]] as Array<[string, string]>));
  const settled = new Set<SceneRosterMember>();
  const market = new Map<string, Seat[]>();
  for (const org of turn.scene.orgs) (rosters.get(org.id) ?? []).forEach((member, slot) => {
    const nick = member.nick.toLowerCase();
    if (cameFrom.has(nick) || member.careerMade || turn.bound.has(memberKey(member)) || turn.held.has(memberKey(member)) || stays.has(nick) || (org.id === mineId && mine!.slots.includes(slot))) { settled.add(member); return; }
    const key = seatKey(levelIn(org), mainRole(member));
    market.set(key, [...(market.get(key) ?? []), { org, member, power: strength(member, org) }]);
  });
  return { turn, rosters, mineId, settled, find: swapFinder({ turn, rosters, rng, market, settled, cameFrom, levelIn, open }) };
}

/** A janela de julho: as trocas desta temporada, na ordem em que saem. Só sorteia: quem grava é o diário. */
export function midYearWindow(seed: string, season: number, plan: MidYearPlan): MidMove[] {
  const rng = createSeededRng(`${seed}:julho:${season}`);
  const busy = new Set<string>();
  const { turn, rosters, mineId, settled, find } = openMarket(seed, season, MID_YEAR_MONTH, plan.mine, rng, (orgId) => !busy.has(orgId));
  if (plan.out?.size) for (const roster of rosters.values()) for (const member of roster) if (plan.out.has(memberNick(member).toLowerCase())) settled.add(member);
  const moves: MidMove[] = [];
  const close = (from: SceneOrg, player: SceneRosterMember, to: SceneOrg, partner: SceneRosterMember) => {
    settled.add(player).add(partner);
    busy.add(from.id).add(to.id);
    moves.push({ season, nick: memberNick(player), fromId: from.id, toId: to.id, with: memberNick(partner) });
  };
  for (const wish of plan.wishes) {
    const from = wish.fromId ? turn.scene.get(wish.fromId) : undefined;
    const to = turn.scene.get(wish.toId);
    if (!from || !to || busy.has(from.id) || busy.has(to.id)) continue;
    const pair = swapPair(turn, rosters, settled, from, wish.nick, to, wish.with);
    if (pair) close(from, pair.player, to, pair.partner);
  }
  // Quem parou na virada e volta: para um time da lista, no lugar do mais fraco da função.
  if (plan.comeback) {
    const back = comebackMember(seed, season, plan.comeback);
    const role = back && mainRole(back);
    for (const { orgId } of back ? plan.orgs : []) {
      const org = turn.scene.get(orgId);
      const roster = org && rosters.get(org.id);
      if (!org || !roster || org.id === mineId || busy.has(org.id) || roster.some((member) => sameNick(member, plan.comeback!))) continue;
      const weakest = roster.filter((member) => mainRole(member) === role && !settled.has(member)).sort((a, b) => strength(a, org) - strength(b, org))[0];
      if (!weakest || strength(weakest, org) >= back!.overall! || strength(weakest, org) < back!.overall! - 10 || !turn.keeps(org.id, roster, swapIn(roster, weakest, back!))) continue;
      busy.add(org.id);
      moves.push({ season, nick: memberNick(back!), fromId: null, toId: org.id, with: memberNick(weakest) });
      break;
    }
  }
  for (const { orgId, chance } of plan.orgs) {
    const roll = rng();
    const org = turn.scene.get(orgId);
    if (moves.length >= plan.limit || !org || busy.has(org.id) || roll >= chance) continue;
    // Sai antes quem rende menos, com um pouco de sorte no meio.
    const leaving = (rosters.get(org.id) ?? []).filter((member) => !settled.has(member))
      .map((member) => ({ member, order: strength(member, org) + rng() * 8 })).sort((a, b) => a.order - b.order);
    for (const { member } of leaving) {
      const deal = find(member, org, org.id === mineId);
      if (!deal) continue;
      rosters.set(org.id, swapIn(rosters.get(org.id)!, member, deal.member));
      rosters.set(deal.org.id, swapIn(rosters.get(deal.org.id)!, deal.member, member));
      close(org, member, deal.org, deal.member);
      break;
    }
  }
  return moves;
}

/** Para onde um titular iria hoje (o boato nasce daqui: troca possível, nunca inventada). null: ninguém serve. */
export function possibleMove(seed: string, season: number, month: number, orgId: string, nick: string, mine: SquadHold | null, salt: string): MidMove | null {
  const { turn, rosters, mineId, settled, find } = openMarket(seed, season, month, mine, createSeededRng(`${seed}:destino:${salt}`), () => true);
  const org = turn.scene.get(orgId);
  const member = org && (rosters.get(org.id) ?? []).find((entry) => sameNick(entry, nick));
  if (!org || !member || settled.has(member) || org.id === mineId) return null;
  const deal = find(member, org, false);
  return deal && deal.org.id !== mineId ? { season, nick: memberNick(member), fromId: org.id, toId: deal.org.id, with: memberNick(deal.member) } : null;
}

const lateWorlds = new WeakMap<WorldSeason, { signature: string; world: WorldSeason }>();
/** O mundo da temporada depois de julho (sem troca registrada, é o mesmo da virada). */
function lateWorld(seed: string, season: number): WorldSeason {
  const world = sceneWorld(seed, season);
  const moves = (midYear.get(seed)?.moves ?? []).filter((move) => move.season === season);
  if (!moves.length) return world;
  const signature = moves.map(midSignature).join('|');
  const cached = lateWorlds.get(world);
  if (cached?.signature === signature) return cached.world;
  const scene = sceneFor(seed, season);
  const rosters = new Map(world.rosters);
  const contracts = new Map(world.contracts);
  const dev = new Map(world.dev);
  const transfers = [...world.transfers];
  const freeAgents = [...world.freeAgents];
  const sign = (member: SceneRosterMember, orgId: string) => contracts.set(memberKey(member), { orgId, until: season + 1 });
  for (const move of moves) {
    const to = scene.get(move.toId);
    const toRoster = to && rosters.get(to.id);
    const partner = toRoster?.find((member) => sameNick(member, move.with));
    if (!to || !toRoster || !partner) continue;
    if (move.fromId === null) {
      const back = comebackMember(seed, season, move.nick);
      if (!back) continue;
      rosters.set(to.id, swapIn(toRoster, partner, back));
      dev.set(memberKey(back), { overall: back.overall!, potential: back.overall!, rate: 1 });
      sign(back, to.id);
      if (!isInvented(partner)) freeAgents.push({ member: partner, since: season, level: to.level });
      continue;
    }
    const from = scene.get(move.fromId);
    const fromRoster = from && rosters.get(from.id);
    const player = fromRoster?.find((member) => sameNick(member, move.nick));
    if (!from || !fromRoster || !player) continue;
    rosters.set(from.id, swapIn(fromRoster, player, partner));
    rosters.set(to.id, swapIn(toRoster, partner, player));
    sign(player, to.id);
    sign(partner, from.id);
    transfers.push({ season, month: MID_YEAR_MONTH, nick: memberNick(player), fromId: from.id, fromName: from.name, toId: to.id, toName: to.name, swappedNick: memberNick(partner) });
  }
  const late = { ...world, rosters, contracts, dev, transfers, freeAgents };
  lateWorlds.set(world, { signature, world: late });
  return late;
}

/** Quanto quem ficou meio ano parado volta abaixo de quando parou. */
const COMEBACK_RUST = 2;
/** Quem parou na última virada, como voltaria agora; null se ele não estava em time nenhum. */
export function comebackMember(seed: string, season: number, nick: string): SceneRosterMember | null {
  if (season < 2) return null;
  for (const [orgId, roster] of lateWorld(seed, season - 1).rosters) {
    const member = roster.find((entry) => sameNick(entry, nick));
    const org = member && sceneFor(seed, season - 1).get(orgId);
    if (member && org) return { ...member, overall: strength(member, org) - COMEBACK_RUST };
  }
  return null;
}

/** O mundo da temporada no mês: até julho o da virada, depois o da janela; sem mês, o de agora (o fim, se já passou). */
const worldWhen = (seed: string, season: number, month?: number): WorldSeason => (month !== undefined && month <= MID_YEAR_MONTH ? sceneWorld(seed, season) : lateWorld(seed, season));

/** Quem cedeu a vaga para você não fica parado: assina com um time do mesmo nível (ou um abaixo) que joga na
 *  mesma função, trocando com o mais fraco dela. O trocado vira o reserva do seu time (e volta a jogar quando você
 *  sai). A página registra as vagas da carreira; sem registro (simulação, testes) o mundo é só o da seed. */
export interface SeatMove { season: number; nick: string; fromId: string; fromName: string; toId: string; toName: string; standIn: string; /** Depois da janela de julho. */ late?: boolean; /** A troca não foi pela sua vaga (friends.ts, squadTurn.ts). */ why?: 'dupla' | 'estrela' | 'grande'; rise?: number }

const seatRegistry = new Map<string, { seats: string; members: string; moves: SeatMove[]; careerMembers: CareerMember[] }>();
const overlaid = new Map<string, Map<number, Map<string, SceneRosterMember[]>>>();
/** Elencos com os membros da carreira por cima, por seed e temporada (refeitos a cada registro novo). */
const placed = new Map<string, Map<number, Map<string, SceneRosterMember[]>>>();
const sameNick = (member: SceneRosterMember, nick: string) => memberNick(member).toLowerCase() === nick.toLowerCase();

function seatMove(seed: string, seat: { orgId: string; nick: string; season?: number; late?: boolean }): SeatMove | null {
  const season = Math.max(1, seat.season ?? 1);
  // Vaga tomada depois de julho: o elenco é o de depois da janela.
  const world = seat.late ? lateWorld(seed, season) : sceneWorld(seed, season);
  const scene = sceneFor(seed, season);
  const realOnly = realOnlyIn(seed, season);
  const from = scene.get(seat.orgId);
  const leaving = from ? (world.rosters.get(from.id) ?? []).find((member) => sameNick(member, seat.nick)) : undefined;
  if (!from || !leaving) return null;
  const role = memberRoles(leaving)[0] ?? null;
  const power = strength(leaving, from);
  const bound = boundIn(seed, season, world.rosters);
  const fromRoster = world.rosters.get(from.id) ?? [];
  const rng = createSeededRng(`${seed}:seat-move:${from.id}:${seat.nick.toLowerCase()}:${season}`);
  for (const level of [from.level, from.level + 1, from.level - 1]) {
    const options = scene.orgs.flatMap((org) => {
      if (org.id === from.id || org.level !== level) return [];
      const roster = world.rosters.get(org.id) ?? [];
      const weakest = roster.filter((member) => (role ? memberRoles(member)[0] === role : true)).sort((a, b) => strength(a, org) - strength(b, org))[0];
      if (!weakest || bound.has(memberKey(weakest)) || strength(weakest, org) >= power || roster.some((member) => sameNick(member, seat.nick))) return [];
      // Quem vem para o seu time no lugar dele também passa pela regra de identidade (dos dois lados).
      const fits = keepsIdentity(org.id, roster, swapIn(roster, weakest, leaving), scene.identity(org.id)) && keepsIdentity(from.id, fromRoster, swapIn(fromRoster, leaving, weakest), scene.identity(from.id));
      // Do Tier B para cima só gente real, também nesta troca.
      if ((isInvented(leaving) && realOnly(org)) || (isInvented(weakest) && realOnly(from))) return [];
      return fits ? [{ org, weakest }] : [];
    });
    if (!options.length) continue;
    const { org, weakest } = options[Math.floor(rng() * options.length)];
    return { season, nick: memberNick(leaving), fromId: from.id, fromName: from.name, toId: org.id, toName: org.name, standIn: memberNick(weakest), ...(seat.late ? { late: true } : {}) };
  }
  return null;
}

/** Registra as vagas que a carreira tomou e os membros criados nela (a página chama a cada mudança; repetir é de
 *  graça). Sem registro (simulação, testes) o mundo é só o da seed. */
export function registerSeats(seed: string, seats: ReadonlyArray<{ orgId: string; nick: string; season?: number; late?: boolean }>, careerMembers: ReadonlyArray<CareerMember> = [], duos: ReadonlyArray<DuoMove> = []) {
  const seatSignature = [...seats.map((seat) => `${seat.orgId}:${seat.nick}:${seat.season ?? 1}${seat.late ? ':late' : ''}`), ...duos.map((duo) => `dupla:${duo.nick}:${duo.standIn}:${duo.season}`)].join('|');
  const memberSignature = careerMembers.map((member) => `${member.orgId}:${member.slot}:${member.since}:${member.nick}:${member.role}:${member.overall}`).join('|');
  const current = seatRegistry.get(seed);
  if (current?.seats === seatSignature && current.members === memberSignature) return;
  placed.delete(seed);
  if (current?.seats === seatSignature) {
    seatRegistry.set(seed, { ...current, members: memberSignature, careerMembers: [...careerMembers] });
    return;
  }
  const moves: SeatMove[] = [];
  for (const seat of seats) {
    const move = seatMove(seed, seat);
    if (move && !moves.some((other) => other.nick.toLowerCase() === move.nick.toLowerCase())) moves.push(move);
  }
  // A dupla que foi com você: troca de lugar com quem estava na vaga dela.
  for (const duo of duos) moves.push({ season: duo.season, nick: duo.nick, standIn: duo.standIn, fromId: duo.fromId, fromName: sceneOrgById.get(duo.fromId)?.name ?? '', toId: duo.toId, toName: sceneOrgById.get(duo.toId)?.name ?? '', why: duo.why ?? 'dupla', ...(duo.rise ? { rise: duo.rise } : {}), ...(duo.late ? { late: true } : {}) });
  seatRegistry.set(seed, { seats: seatSignature, members: memberSignature, moves, careerMembers: [...careerMembers] });
  overlaid.delete(seed);
}

export const seatMovesOf = (seed: string): SeatMove[] => seatRegistry.get(seed)?.moves ?? [];

/** Os elencos da temporada com as trocas das suas vagas por cima (quem saiu está no time novo), sem os membros da
 *  carreira: a base do seu time (que lê os membros do save) e da força dos times. */
const agedSeatRostersOf = (seed: string, season: number, month?: number) => withVeteranGap(season, seatRostersOf(seed, season, month));
/** A fase do ano na chave dos elencos guardados: antes ou depois de julho. */
const phaseKey = (season: number, month?: number) => season * 2 + (month !== undefined && month <= MID_YEAR_MONTH ? 0 : 1);
/** Em 2026 como foi, cada mês tem o seu elenco. */
const rosterPhase = (seed: string, season: number, month?: number) => (inRealYear(seed, season) ? -100 - (month ?? realYear.get(seed)!) : phaseKey(season, month));

/** Os elencos que o mundo mostra: as trocas das suas vagas e os membros criados na sua carreira nas posições deles. */
function rostersOf(seed: string, season: number, month?: number): Map<string, SceneRosterMember[]> {
  const aged = agedSeatRostersOf(seed, season, month);
  const members = seatRegistry.get(seed)?.careerMembers ?? [];
  if (!members.length) return aged;
  const bySeason = placed.get(seed) ?? new Map<number, Map<string, SceneRosterMember[]>>();
  placed.set(seed, bySeason);
  const cached = bySeason.get(rosterPhase(seed, season, month));
  if (cached) return cached;
  const rosters = placeCareerMembers(aged, members, season);
  bySeason.set(rosterPhase(seed, season, month), rosters);
  return rosters;
}

/** Os membros da carreira nas posições deles, a partir da temporada em que entraram. Quem cobre uma posição herda
 *  as funções de quem estava nela: joga a mesma posição no motor (a função natural dele fica no save). */
export function placeCareerMembers(rosters: Map<string, SceneRosterMember[]>, members: ReadonlyArray<CareerMember>, season: number): Map<string, SceneRosterMember[]> {
  const active = members.filter((member) => member.since <= season);
  if (!active.length) return rosters;
  const next = new Map(rosters);
  for (const member of active) {
    const id = next.has(member.orgId) ? member.orgId : sceneOrgById.get(member.orgId)?.id ?? member.orgId;
    const roster = next.get(id);
    const covered = roster?.[member.slot];
    if (!roster || !covered) continue;
    const roles = memberRoles(covered);
    const made: SceneRosterMember = { nick: member.nick, country: member.country, ...(member.bornEstimated ? { birthDate: null, birthGuess: member.born } : { birthDate: `${member.born}-07-01` }), roles: roles.length ? roles : [member.role], catalogBaseId: null, prospect: null, overall: member.overall, careerMade: true };
    next.set(id, roster.map((other, index) => (index === member.slot ? made : other)));
  }
  return next;
}

/** O id com que o time aparece nos elencos da temporada (um id antigo cai no time que ficou). */
const rosterKey = (seed: string, season: number, orgId: string): string => sceneOrgIn(seed, season, orgId)?.id ?? orgId;

/** O elenco do mundo do time na temporada (com as trocas das vagas, sem os membros da carreira). */
export function worldRosterIn(seed: string, season: number, orgId: string, month?: number): SceneRosterMember[] {
  return agedSeatRostersOf(seed, season, month).get(rosterKey(seed, season, orgId)) ?? sceneOrgById.get(orgId)?.roster ?? [];
}

/** A posição (índice no elenco) de um jogador do mundo no time, procurando da temporada `season` para trás: as trocas
 *  do mundo põem quem chega no mesmo índice de quem sai. -1 se ele nunca esteve no time. */
export function slotOfNick(seed: string, season: number, orgId: string, nick: string): number {
  for (let at = season; at >= 1; at -= 1) {
    const index = worldRosterIn(seed, at, orgId).findIndex((member) => sameNick(member, nick));
    if (index >= 0) return index;
  }
  return -1;
}

/** A posição, no mundo sem as trocas das suas vagas, de quem cedeu o lugar a você quando você chegou. */
export function seatSlotOf(seed: string, seat: { orgId: string; nick: string; season?: number }): number {
  const since = Math.max(1, seat.season ?? 1);
  const slotIn = (world: WorldSeason) => (world.rosters.get(rosterKey(seed, since, seat.orgId)) ?? []).findIndex((member) => sameNick(member, seat.nick));
  const early = slotIn(sceneWorld(seed, since));
  const at = early >= 0 ? early : slotIn(lateWorld(seed, since));
  return at >= 0 ? at : slotOfNick(seed, since, seat.orgId, seat.nick);
}

/** O time do mundo em que o jogador está na temporada (sem os membros da carreira); null se em nenhum. */
export function worldOrgOfNick(seed: string, season: number, nick: string, month?: number): string | null {
  for (const [orgId, roster] of agedSeatRostersOf(seed, season, month)) if (roster.some((member) => sameNick(member, nick))) return orgId;
  return null;
}

/** Os elencos da temporada com as trocas das suas vagas (sem o desgaste de leitura). */
function seatRostersOf(seed: string, season: number, month?: number): Map<string, SceneRosterMember[]> {
  const real = inRealYear(seed, season);
  const world = worldWhen(seed, season, month).rosters;
  const base = real ? rosters2026(world, month ?? realYear.get(seed)!, realFixed.get(seed)) : world;
  const early = month !== undefined && month <= MID_YEAR_MONTH;
  const moves = seatMovesOf(seed).filter((move) => move.season < season || (move.season === season && !(early && move.late)));
  if (!moves.length) return base;
  const bySeason = overlaid.get(seed) ?? new Map<number, Map<string, SceneRosterMember[]>>();
  overlaid.set(seed, bySeason);
  const cached = bySeason.get(rosterPhase(seed, season, month));
  if (cached) return cached;
  const rosters = new Map(base);
  const scene = sceneFor(seed, season);
  const realOnly = realOnlyIn(seed, season);
  const blocked = (member: SceneRosterMember, orgId: string) => {
    const org = scene.get(orgId);
    return isInvented(member) && org !== undefined && realOnly(org);
  };
  const find = (nick: string) => [...rosters].find(([, roster]) => roster.some((member) => sameNick(member, nick)));
  for (const move of moves) {
    const leaving = find(move.nick);
    const coming = find(move.standIn);
    if (!leaving || !coming || leaving[0] === coming[0]) continue;
    const [fromId, fromRoster] = leaving;
    const [toId, toRoster] = coming;
    const found = fromRoster.find((member) => sameNick(member, move.nick))!;
    // O parceiro que evoluiu do seu lado chega ao time novo com o que ganhou.
    const player = move.rise && found.overall !== undefined ? { ...found, overall: risenTo(found.overall, move.rise) } : found;
    const standIn = toRoster.find((member) => sameNick(member, move.standIn))!;
    const fromAfter = swapIn(fromRoster, found, standIn);
    const toAfter = swapIn(toRoster, standIn, player);
    // O mundo andou desde a troca: se nesta temporada ela tira a identidade de um dos times, ela não vale.
    if (!keepsIdentity(fromId, fromRoster, fromAfter, scene.identity(fromId)) || !keepsIdentity(toId, toRoster, toAfter, scene.identity(toId))) continue;
    // Nem se ela põe um inventado do Tier B para cima (um dos dois subiu de time depois).
    if (blocked(player, toId) || blocked(standIn, fromId)) continue;
    rosters.set(fromId, fromAfter);
    rosters.set(toId, toAfter);
  }
  bySeason.set(rosterPhase(seed, season, month), rosters);
  return rosters;
}

/** Quem nenhuma troca da carreira tira do lugar (nicks minúsculos): intocável, emprestado ou de elenco garantido. */
export function unmovableIn(seed: string, season: number): Set<string> {
  const world = sceneWorld(seed, season);
  const fixed = new Set<string>([...world.core, ...world.loans.map((loan) => loan.key), ...boundIn(seed, season, world.rosters)]);
  return new Set([...world.rosters.values()].flat().filter((member) => fixed.has(memberKey(member))).map((member) => memberNick(member).toLowerCase()));
}
/** Os dois podem trocar de time sem quebrar a identidade de nenhum e sem inventado onde só joga gente real? */
export function swapFits(seed: string, season: number, orgA: string, nickA: string, orgB: string, nickB: string): boolean {
  const [a, b] = [rosterKey(seed, season, orgA), rosterKey(seed, season, orgB)];
  const [rosterA, rosterB] = [worldRosterIn(seed, season, a), worldRosterIn(seed, season, b)];
  const [one, two] = [rosterA.find((member) => sameNick(member, nickA)), rosterB.find((member) => sameNick(member, nickB))];
  if (!one || !two || a === b) return false;
  const scene = sceneFor(seed, season);
  const realOnly = realOnlyIn(seed, season);
  const blocked = (member: SceneRosterMember, orgId: string) => { const org = scene.get(orgId); return isInvented(member) && org !== undefined && realOnly(org); };
  return !blocked(one, b) && !blocked(two, a) && keepsIdentity(a, rosterA, swapIn(rosterA, one, two), scene.identity(a)) && keepsIdentity(b, rosterB, swapIn(rosterB, two, one), scene.identity(b));
}

/** O elenco do time na temporada N da carreira (no mês, se ele vier: em julho os times trocam). */
export function rosterIn(seed: string, season: number, orgId: string, month?: number): SceneRosterMember[] {
  return rostersOf(seed, season, month).get(rosterKey(seed, season, orgId)) ?? sceneOrgById.get(orgId)?.roster ?? [];
}

/** Todos os elencos da temporada (com as trocas das suas vagas): para a busca de jogador. */
export const worldRosters = (seed: string, season: number, month?: number) => rostersOf(seed, season, month);
export const worldHistory = (seed: string, season: number) => {
  const world = lateWorld(seed, season);
  return { transfers: world.transfers, retirements: world.retirements, debuts: world.debuts, benchMoves: world.benchMoves };
};

/** O banco do time na temporada (fora dos 5 titulares), com o overall da temporada. */
export const benchIn = (seed: string, season: number, orgId: string): BenchEntry[] => outsideIn(seed, season, sceneWorld(seed, season).benches.get(rosterKey(seed, season, orgId)) ?? []);
/** Em 2026 como foi, quem ainda era titular em algum time naquele mês não está no banco nem sem time. */
function outsideIn(seed: string, season: number, entries: BenchEntry[]): BenchEntry[] {
  if (!entries.length || !inRealYear(seed, season)) return entries;
  const playing = nicksOf(seatRostersOf(seed, season));
  return entries.filter((entry) => !playing.has(entry.member.nick.toLowerCase()));
}

/** O contrato do jogador do mundo na temporada (até quando e com que time), ou null se ele não é titular. */
export const npcContractIn = (seed: string, season: number, member: SceneRosterMember): NpcContract | null => lateWorld(seed, season).contracts.get(memberKey(member)) ?? null;

/** Quem está sem time na temporada (dispensados à espera de proposta). */
export const freeAgentsIn = (seed: string, season: number): BenchEntry[] => outsideIn(seed, season, lateWorld(seed, season).freeAgents);

/** Média dos 5 melhores do elenco (a força que entra em quadra). */
export function topFive(roster: SceneRosterMember[], org: SceneOrg): number | null {
  const values = roster.map((member) => strength(member, org)).sort((a, b) => b - a).slice(0, 5);
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

/**
 * A força do time na temporada N: a da coleta (2026, que já carrega o ranking real) mais o quanto o elenco de hoje
 * mudou em relação ao de 2026. Quem envelheceu ou perdeu estrela cai no ranking; quem contratou bem ou viu a base
 * crescer sobe. Na temporada 1 é exatamente a da coleta.
 */
export function orgPowerIn(seed: string, season: number, orgId: string, month?: number): number | undefined {
  const org = sceneOrgIn(seed, season, orgId);
  if (!org || org.power === undefined || season <= 1) return org?.power;
  const start = topFive(org.roster, org);
  const now = topFive(worldRosterIn(seed, season, org.id, month), org);
  if (start === null || now === null) return org.power;
  return Math.round((org.power + (now - start)) * 10) / 10;
}

/** O time como ele está na temporada N (mesmo time, elenco atualizado pelas trocas e força pelo elenco de hoje). */
export function orgIn(seed: string, season: number, orgId: string, month?: number): SceneOrg | undefined {
  const org = sceneOrgIn(seed, season, orgId);
  if (!org) return undefined;
  const power = orgPowerIn(seed, season, org.id, month);
  return { ...org, name: teamNameOf(org.id, { seed, season, month: month ?? 12 })!, roster: rosterIn(seed, season, org.id, month), season, ...(power !== undefined ? { power } : {}) };
}

/**
 * O time na temporada N como o circuito do mundo e o ranking o veem: o elenco da seed (com o desgaste de veterano), sem
 * as trocas das suas vagas. Assim o campeão de um campeonato do mundo depende só da seed e dos seus resultados, nunca
 * da ordem em que as vagas foram registradas na página.
 */
export function worldOrgIn(seed: string, season: number, orgId: string, month?: number): SceneOrg | undefined {
  const org = sceneOrgIn(seed, season, orgId);
  if (!org) return undefined;
  const world = worldWhen(seed, season, month).rosters;
  const roster = withVeteranGap(season, inRealYear(seed, season) ? rosters2026(world, month ?? realYear.get(seed)!) : world).get(org.id) ?? org.roster;
  const start = topFive(org.roster, org);
  const now = topFive(roster, org);
  const power = org.power === undefined || season <= 1 || start === null || now === null ? org.power : Math.round((org.power + (now - start)) * 10) / 10;
  return { ...org, name: teamNameOf(org.id, { seed, season, month: month ?? 12 })!, roster, season, ...(power !== undefined ? { power } : {}) };
}

/** As trocas mais chamativas da temporada: times de tier mais alto primeiro. `levelOf` é o nível que a tela mostra
 *  (a página passa o nível de hoje, de tiers.ts); sem ele, o nível base do catálogo. */
export function headlineTransfers(seed: string, season: number, limit = 6, levelOf: (orgId: string) => number = (id) => sceneOrgById.get(id)?.level ?? 9): SceneTransfer[] {
  return sceneWorld(seed, season).transfers.slice()
    .sort((a, b) => Math.min(levelOf(a.fromId), levelOf(a.toId)) - Math.min(levelOf(b.fromId), levelOf(b.toId)))
    .slice(0, limit);
}

/** Quem pendurou o mouse no mundo na virada para a temporada N (mais velhos e de tier alto primeiro). A manchete diz a
 *  idade, então quem só tem idade estimada fica de fora. */
export function headlineRetirements(seed: string, season: number, limit = 4): SceneRetirement[] {
  return sceneWorld(seed, season).retirements.filter((entry) => !entry.ageEstimated).sort((a, b) => b.age - a.age).slice(0, limit);
}

export interface RisingProspect {
  nick: string;
  age: number;
  overall: number;
  /** Quanto subiu desde a temporada anterior. */
  delta: number;
  orgId: string;
  orgName: string;
  /** Promessa da base real (identidade curada, link HLTV). */
  curated: boolean;
}

/** As promessas da cena na temporada N: até 21 anos (idade conhecida, nunca a estimada) e gente real, as curadas
 *  primeiro, depois quem mais subiu. */
export function risingProspects(seed: string, season: number, limit = 4): RisingProspect[] {
  if (season <= 1) return [];
  const world = sceneWorld(seed, season);
  const year = yearOfSeason(season);
  const byId = new Map(sceneFor(seed, season).orgs.map((org) => [org.id, org]));
  const list: RisingProspect[] = [];
  const seen = new Set<string>();
  for (const [orgId, roster] of world.rosters) {
    const org = byId.get(orgId);
    if (!org) continue;
    for (const member of roster) {
      const born = memberBirthYear(member);
      const key = memberKey(member);
      if (born === null || year - born > 21 || seen.has(key) || member.overall === undefined || isInvented(member)) continue;
      seen.add(key);
      const before = world.previousOverall.get(key);
      list.push({ nick: memberNick(member), age: year - born, overall: member.overall, delta: before === undefined ? 0 : member.overall - before, orgId: org.id, orgName: org.name, curated: isCurated(member) });
    }
  }
  return list.sort((a, b) => Number(b.curated) - Number(a.curated) || b.overall - a.overall || b.delta - a.delta).slice(0, limit);
}

/** Quem estreou vindo da base real na virada para a temporada N. */
export const sceneDebuts = (seed: string, season: number): SceneDebut[] => (season <= 1 ? [] : sceneWorld(seed, season).debuts);


/** Os intocáveis deste time na temporada (nicks). */
export function coreNicksIn(seed: string, season: number, orgId: string, month?: number): string[] {
  const world = worldWhen(seed, season, month);
  // O elenco de verdade do mês: quem saiu do time por causa da sua vaga não conta mais.
  if (!world.core.size) return [];
  const own = new Set((world.rosters.get(rosterKey(seed, season, orgId)) ?? []).map((member) => memberKey(member)).filter((key) => world.core.has(key)));
  return rosterIn(seed, season, orgId, month).filter((member) => own.has(memberKey(member))).map((member) => memberNick(member));
}
/** Quem joga emprestado na temporada. */
export const loansIn = (seed: string, season: number): readonly WorldLoan[] => sceneWorld(seed, season).loans;
