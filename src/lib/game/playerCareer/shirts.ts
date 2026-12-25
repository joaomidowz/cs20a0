// src/lib/game/playerCareer/shirts.ts
// A camisa de cada vaga (parte 4 do mundo vivo). No mundo, o time é uma vaga fixa com id, país e pontos; a organização é a
// camisa que está nela. Quando uma acaba, a vaga joga com nome provisório até outra comprar o elenco. As trocas vêm do diário
// (diary.ts) e valem do mês seguinte em diante: o que foi ganho antes continua com o nome de antes. Módulo leve, sem dados:
// o escudo (TeamBadge) também lê daqui.

/** `at`: o mês em que foi anotada (temporada * 12 + mês). `logo`: o id de catálogo cujo escudo vale; sem ele, o escudo é gerado. */
export interface Shirt { orgId: string; at: number; name: string; logo?: string }

interface Worn { signature: string; byOrg: Map<string, Shirt[]>; byName: Map<string, Shirt> }
const worn = new Map<string, Worn>();
/** A carreira aberta (a última registrada): é dela o nome de hoje quando quem pergunta só tem o id do time. */
let open: Worn | undefined;

/** Guarda as camisas do save. Devolve o mês da primeira que mudou, ou null se nada mudou. */
export function setShirts(seed: string, list: readonly Shirt[]): number | null {
  const line = (shirt: Shirt) => `${shirt.at}@${shirt.orgId}@${shirt.name}@${shirt.logo ?? ''}`;
  const before = worn.get(seed);
  const signature = list.map(line).join('|');
  open = before;
  if ((before?.signature ?? '') === signature) return null;
  const known = new Set(before?.signature.split('|') ?? []);
  const now = new Set(list.map(line));
  const changed = [...list.filter((shirt) => !known.has(line(shirt))), ...[...(before?.byOrg.values() ?? [])].flat().filter((shirt) => !now.has(line(shirt)))];
  if (!list.length) { worn.delete(seed); open = undefined; }
  else {
    const byOrg = new Map<string, Shirt[]>();
    for (const shirt of [...list].sort((a, b) => a.at - b.at)) byOrg.set(shirt.orgId, [...(byOrg.get(shirt.orgId) ?? []), shirt]);
    open = { signature, byOrg, byName: new Map(list.map((shirt) => [shirt.name.toLowerCase(), shirt])) };
    worn.set(seed, open);
  }
  return Math.min(...changed.map((shirt) => shirt.at));
}

/** Marca qual carreira está aberta (o registro repetido do mesmo save não passa por setShirts). */
export const openShirts = (seed: string): void => { open = worn.get(seed); };

export const shirtsStamp = (seed: string): string => worn.get(seed)?.signature ?? '-';

/** A camisa da vaga no mês `at` (a anotada até o mês anterior); sem nenhuma, o time ainda é o do catálogo. */
export const shirtAt = (seed: string, orgId: string, at: number): Shirt | null => worn.get(seed)?.byOrg.get(orgId)?.filter((shirt) => shirt.at < at).at(-1) ?? null;

/** O nome de hoje na carreira aberta. */
export const shirtNow = (orgId: string): Shirt | null => open?.byOrg.get(orgId)?.at(-1) ?? null;

/** A vaga de um nome que já existiu nesta carreira (para quem guardou só o nome). */
export const orgIdOfShirt = (name: string): string | undefined => open?.byName.get(name.toLowerCase())?.orgId;

/** De quem é o escudo para este nome: undefined, o de sempre; null, gerado pelo nome; texto, o do time daquele id. */
export function badgeOf(name: string): string | null | undefined {
  const shirt = name ? open?.byName.get(name.toLowerCase()) : undefined;
  return shirt ? shirt.logo ?? null : undefined;
}
