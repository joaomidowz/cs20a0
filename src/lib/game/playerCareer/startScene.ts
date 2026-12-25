// src/lib/game/playerCareer/startScene.ts
// De que cena cada temporada da carreira parte. O mundo é recalculado da seed a partir da cena da temporada 1, então
// trocar a cena (o ranking da HLTV de 21/12/2026) reescreveria os elencos das temporadas que um save já jogou. Por isso a
// cena de novembro ficou congelada (career-scene-2026-11.game.json, scripts/freeze-career-scene.ts) e a carreira que
// começou nela só passa para a de agora, e para a regra "do Tier B para cima só gente real", numa temporada guardada no
// save (realSceneFrom; world.ts registerRealScene). Carreira nova, simulação e testes usam a cena de agora desde a 1.
import rawLegacy from '$lib/data/cs/career-scene-2026-11.game.json';
import type { Region } from './calendar';
import { orgIdOfShirt, setShirts, shirtAt, shirtNow, shirtsStamp, type Shirt } from './shirts';
import { identityOf, initialBenches, initialFreeAgents, orgIdentity, sceneOrgById, sceneOrgs, type OrgIdentity, type SceneOrg, type SceneRosterMember } from './data';

export interface StartScene {
  orgs: SceneOrg[];
  get(orgId: string): SceneOrg | undefined;
  /** A cara do time (núcleo nacional) no elenco de partida desta cena. */
  identity(orgId: string): OrgIdentity;
  benches(): Map<string, SceneRosterMember[]>;
  freeAgents(): Array<{ member: SceneRosterMember; level: number }>;
}

/** A cena de agora (data.ts). */
export const currentScene: StartScene = {
  orgs: sceneOrgs,
  get: (orgId) => sceneOrgById.get(orgId),
  identity: orgIdentity,
  benches: initialBenches,
  freeAgents: initialFreeAgents
};

type PackedMember = [nick: string, country: string | null, birthDate: string | null, roles: string[], catalogBaseId: string | null, prospect: 0 | 1 | null, generated: 0 | 1, catalogOverall: number | null];
type PackedOrg = [id: string, name: string, level: number, country: string | null, region: Region | null, worldRank: number | null, worldPoints: number | null, power: number | null, roster: PackedMember[]];
interface PackedScene { orgs: PackedOrg[]; aliases: Record<string, string>; benches: Array<[string, PackedMember[]]>; free: Array<[PackedMember, number]> }

const unpack = ([nick, country, birthDate, roles, catalogBaseId, prospect, generated, catalogOverall]: PackedMember): SceneRosterMember => ({
  nick, country, birthDate, roles, catalogBaseId, prospect: prospect === null ? null : prospect === 1,
  ...(generated ? { generated: true } : {}),
  // O overall da carta naquele dia: rebalancear o catálogo não muda as temporadas já jogadas.
  ...(catalogOverall !== null ? { catalogOverall } : {})
});
/** Quem estava no banco ou sem time já entrava na cena com o overall da carta. */
const unpackOutside = (packed: PackedMember): SceneRosterMember => {
  const member = unpack(packed);
  return member.catalogOverall === undefined ? member : { ...member, overall: member.catalogOverall };
};

let legacy: StartScene | null = null;
/** A cena de novembro de 2026 (montada só quando um save antigo precisa dela). */
export function legacyScene(): StartScene {
  if (legacy) return legacy;
  const file = rawLegacy as unknown as PackedScene;
  const orgs = file.orgs.map(([id, name, level, country, region, worldRank, worldPoints, power, roster]): SceneOrg => {
    const now = sceneOrgById.get(id);
    return {
      id, name, level, country, calendarDensity: now?.calendarDensity ?? 10, tournaments: now?.tournaments ?? [], sources: now?.sources ?? [],
      roster: roster.map(unpack), worldRank, worldPoints, ...(power !== null ? { power } : {}), ...(region ? { region } : {})
    };
  });
  const byId = new Map(orgs.map((org) => [org.id, org]));
  const identities = new Map<string, OrgIdentity>();
  const get = (orgId: string) => byId.get(orgId) ?? byId.get(file.aliases[orgId] ?? '') ?? byId.get(sceneOrgById.get(orgId)?.id ?? '');
  legacy = {
    orgs,
    get,
    identity(orgId) {
      const org = get(orgId);
      if (!org) return orgIdentity(orgId);
      const identity = identities.get(org.id) ?? identityOf(org);
      identities.set(org.id, identity);
      return identity;
    },
    benches: () => new Map(file.benches.map(([orgId, members]) => [orgId, members.map(unpackOutside)])),
    freeAgents: () => file.free.map(([member, level]) => ({ member: unpackOutside(member), level }))
  };
  return legacy;
}

const realFrom = new Map<string, number>();

/** Guarda desde que temporada a carreira usa a cena de agora; devolve se mudou. Quem chama é world.ts
 *  (registerRealScene), que também joga fora os mundos já calculados. */
export function setRealSceneStart(seed: string, from: number): boolean {
  if (realSceneStart(seed) === from) return false;
  realFrom.set(seed, from);
  return true;
}
export const realSceneStart = (seed: string): number => realFrom.get(seed) ?? 1;

/** A temporada já é da cena de agora (e da regra "só gente real do Tier B para cima")? */
export const usesRealScene = (seed: string, season: number): boolean => season >= realSceneStart(seed);

/** Os times que mudaram de nível em cada virada: temporada que começa -> time -> nível novo (orgLife.ts escreve, o save guarda). */
export type SceneLevels = Readonly<Record<number, Readonly<Record<string, number>>>>;
const levels = new Map<string, { signature: string; bySeason: SceneLevels; seasons: number[] }>();
/** A cena de cada temporada com os níveis e as camisas desta carreira. */
const dressed = new Map<string, Map<number, StartScene>>();
const levelLine = (line: Readonly<Record<string, number>> | undefined) => Object.entries(line ?? {}).map(([id, level]) => `${id}=${level}`).sort().join(',');

/** Guarda os níveis do save. Devolve a primeira temporada que mudou (null: nada mudou); quem chama é world.ts
 *  (registerSceneLevels), que joga fora os mundos dali em diante. */
export function setSceneLevels(seed: string, bySeason: SceneLevels = {}): number | null {
  const seasons = Object.keys(bySeason).map(Number).sort((a, b) => a - b);
  const signature = seasons.map((season) => `${season}@${levelLine(bySeason[season])}`).join('|');
  const before = levels.get(seed);
  if ((before?.signature ?? '') === signature) return null;
  const changed = [...new Set([...(before?.seasons ?? []), ...seasons])].sort((a, b) => a - b).find((season) => levelLine(before?.bySeason[season]) !== levelLine(bySeason[season]));
  if (signature) levels.set(seed, { signature, bySeason, seasons });
  else levels.delete(seed);
  dressed.delete(seed);
  return changed ?? 1;
}
/** Guarda as camisas do save (shirts.ts). Devolve a primeira temporada que começa com um nome diferente. */
export function setSceneShirts(seed: string, list: readonly Shirt[]): number | null {
  const at = setShirts(seed, list);
  if (at === null) return null;
  dressed.delete(seed);
  return Math.floor((at - 1) / 12) + 1;
}
export const sceneStamp = (seed: string): string => `${levels.get(seed)?.signature ?? '-'}:${shirtsStamp(seed)}`;

/** A cena com os times que subiram ou caíram no nível novo e cada vaga com o nome que tinha em janeiro daquela temporada. */
function dress(seed: string, season: number): StartScene {
  const known = dressed.get(seed)?.get(season);
  if (known) return known;
  const now = new Map<string, number>();
  const entry = levels.get(seed);
  for (const from of entry?.seasons ?? []) if (from <= season) for (const [id, level] of Object.entries(entry!.bySeason[from])) now.set(id, level);
  let changed = false;
  const orgs = currentScene.orgs.map((org) => {
    const level = now.get(org.id) ?? org.level;
    const name = shirtAt(seed, org.id, season * 12 + 1)?.name ?? org.name;
    if (level === org.level && name === org.name) return org;
    changed = true;
    return { ...org, level, name };
  });
  const byId = new Map(orgs.map((org) => [org.id, org]));
  const scene: StartScene = changed ? { ...currentScene, orgs, get: (orgId) => { const org = currentScene.get(orgId); return org && byId.get(org.id); } } : currentScene;
  dressed.set(seed, (dressed.get(seed) ?? new Map()).set(season, scene));
  return scene;
}

/** A cena de que a temporada parte, com o nível e o nome de cada time naquela temporada. */
export function sceneFor(seed: string, season: number): StartScene {
  if (!usesRealScene(seed, season)) return legacyScene();
  return levels.has(seed) || shirtsStamp(seed) !== '-' ? dress(seed, season) : currentScene;
}

/** O nome de um time nesta carreira no mês pedido; sem mês, o de hoje na carreira aberta. */
export function teamNameOf(orgId: string, when?: { seed: string; season: number; month: number }): string | undefined {
  const org = sceneOrgById.get(orgId);
  if (!org) return undefined;
  return (when ? shirtAt(when.seed, org.id, when.season * 12 + when.month) : shirtNow(org.id))?.name ?? org.name;
}

/** O time na cena da temporada; time que só existe na de agora também é achado (a tela pode abrir a ficha dele). */
export const sceneOrgIn = (seed: string, season: number, orgId: string): SceneOrg | undefined => sceneFor(seed, season).get(orgId) ?? sceneOrgById.get(orgId);

const names = new Map(sceneOrgs.map((org) => [org.name.toLowerCase(), org.id]));
let oldNames: Map<string, string> | null = null;
/** O time pelo nome: o de agora ou, em resultado guardado antes de um rebrand, o da cena de novembro. */
export function orgIdByName(name: string): string | undefined {
  const key = name.toLowerCase();
  const now = orgIdOfShirt(name) ?? names.get(key);
  if (now) return now;
  oldNames ??= new Map(legacyScene().orgs.map((org) => [org.name.toLowerCase(), sceneOrgById.get(org.id)?.id ?? org.id]));
  return oldNames.get(key);
}
