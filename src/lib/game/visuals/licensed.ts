import licensedJson from '$lib/data/licensed-images.json';
import { crestKey } from './crest';

/**
 * Licensed image slot. The generated crests and avatars are the default everywhere; a real logo or photo is only
 * shown when `src/lib/data/licensed-images.json` carries an entry with a written license, whose evidence lives in
 * `docs/permissions/granted/`. The file is empty today. `tests/licensedImages.test.ts` checks every entry.
 */
export type LicensedImageKind = 'team' | 'org' | 'player' | 'event';

export interface LicensedImageLicense {
  /** Who granted the license (organization or person). */
  holder: string;
  /** Kind of grant, e.g. "permissão escrita", "CC BY 4.0", "press kit". */
  type: string;
  /** What the grant covers, e.g. "logo no cs13a0, uso não comercial". */
  scope: string;
  /** ISO date of the grant. */
  grantedAt: string;
  /** Path under `docs/permissions/granted/` with the written grant. */
  evidence: string;
}

export interface LicensedImageEntry {
  kind: LicensedImageKind;
  /** `team`: team-year id (`astralis-2016`); `org`: crest key or org id (`astralis`); `player`: base id (`device`) or, for one year only, `<baseId>-<year>` (`device-2016`) or the card id, which win over the base id (see `playerPhotoFor`). */
  key: string;
  /** Path under `static/`, always inside `licensed/` (e.g. `licensed/orgs/astralis.svg`). Never a URL. */
  file: string;
  license: LicensedImageLicense;
  /** Credit line shown in `/credits`. */
  attribution: string;
  /** Arte clara (branca) some na placa clara do escudo: estas ganham a placa escura. */
  backdrop?: 'dark';
}

export interface LicensedImagesFile {
  version: number;
  entries: LicensedImageEntry[];
}

export const LICENSED_IMAGES: LicensedImagesFile = licensedJson as LicensedImagesFile;

const index = new Map(LICENSED_IMAGES.entries.map((entry) => [`${entry.kind}:${entry.key}`, entry]));

export function licensedImageFor(kind: LicensedImageKind, key: string | null | undefined): LicensedImageEntry | null {
  if (!key) return null;
  return index.get(`${kind}:${key}`) ?? null;
}

/** Temporada em que a Carreira começa: é a foto desse ano que a carta procura primeiro. */
export const CAREER_PHOTO_YEAR = 2026;

/** Foto de uma carta: a do próprio id ("fer-luminosity-2016"), a do jogador naquele ano ("fer-2016") e só então a geral
 *  (chave = baseId), que é de outro ano ou sem ano conhecido. O ano sai do fim do id. */
export function playerPhotoFor(player: { id: string; baseId?: string | null }): LicensedImageEntry | null {
  const year = /-(\d{4})$/.exec(player.id)?.[1];
  return licensedImageFor('player', player.id)
    ?? (year && player.baseId ? licensedImageFor('player', `${player.baseId}-${year}`) : null)
    ?? licensedImageFor('player', player.baseId);
}

/** Foto de um jogador real na Carreira: a de 2026 pelo baseId ou pelo nick em minúsculas; sem ela, a geral. */
export function careerPhotoFor(player: { baseId?: string | null; nickname?: string | null }): LicensedImageEntry | null {
  const nick = (player.nickname ?? '').toLowerCase();
  // "huNter-" está guardado como "hunter": o sinal no fim do nick não entra na chave.
  const keys = [player.baseId, nick, nick.replace(/[^\p{L}\p{N}]+$/u, '')].filter((key): key is string => !!key);
  for (const key of [...keys.map((base) => `${base}-${CAREER_PHOTO_YEAR}`), ...keys]) {
    const photo = licensedImageFor('player', key);
    if (photo) return photo;
  }
  return null;
}

/** A foto da SUA carta na Carreira (player:me:<nick>): o nick sem acento e em minúsculas, então "Bodão", "bodão" e
 *  "bodao" acham a mesma foto. Só existe para nick registrado com consentimento do retratado. */
export const ownPhotoFor = (nick: string | null | undefined): LicensedImageEntry | null =>
  licensedImageFor('player', `me:${(nick ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()}`);

/** Same-origin URL of a licensed file (kept local so the share export never needs CORS). */
export const licensedImageSrc = (entry: LicensedImageEntry) => `/${entry.file.replace(/^\/+/, '')}`;

/** A logo de um time no escudo: pela chave do escudo (orgId ou nome); com orgId da cena ("furia-2026"), também pela
 *  chave do nome ("furia"), onde as logos das orgs são registradas; por fim, a do time-ano. */
export function orgLogoFor(input: { orgId?: string | null; name?: string | null; id?: string | null }): LicensedImageEntry | null {
  return licensedImageFor('org', crestKey(input))
    ?? (input.orgId ? licensedImageFor('org', crestKey({ name: input.name, id: input.id })) : null)
    ?? licensedImageFor('team', input.id);
}
