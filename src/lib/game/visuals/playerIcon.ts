/**
 * Ícone de quem não tem foto: um busto sem rosto, com cabelo, boné e headset tirados do nick. O mesmo nick dá sempre o
 * mesmo ícone, em qualquer tela. É desenho genérico: não tenta parecer com ninguém.
 */
export const HAIR = ['curto', 'raspado', 'franja', 'cacheado', 'comprido', 'bone', 'touca', 'topete'] as const;
/** Os cabelos do ícone de mulher. */
export const HAIR_WOMAN = ['longo', 'rabo', 'coque', 'chanel', 'ondas', 'franjinha'] as const;
export type Hair = (typeof HAIR)[number] | (typeof HAIR_WOMAN)[number];
export interface PlayerIconParts { hair: Hair; headset: boolean; beard: boolean; glasses: boolean }

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619);
  value = Math.imul(value ^ (value >>> 15), 2246822507);
  return (value ^ (value >>> 13)) >>> 0;
}

export function playerIcon(nick: string | null | undefined, woman = false): PlayerIconParts {
  const seed = hash((nick ?? '').trim().toLowerCase());
  if (woman) return { hair: HAIR_WOMAN[seed % HAIR_WOMAN.length], headset: (seed >>> 5) % 5 < 2, beard: false, glasses: (seed >>> 13) % 4 === 0 };
  return { hair: HAIR[seed % HAIR.length], headset: (seed >>> 5) % 5 < 2, beard: (seed >>> 9) % 4 === 0, glasses: (seed >>> 13) % 6 === 0 };
}
