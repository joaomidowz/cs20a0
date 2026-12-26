// src/lib/game/visuals/eventLogo.ts
// Qual logo identifica um campeonato, pelo começo (ou pela marca) do nome dele no calendário. Uma por circuito: todas as
// etapas do CCT da região usam a mesma. As imagens ficam em licensed-images.json (kind "event"), no mesmo uso nominativo das logos
// dos times (docs/permissions/granted/fair-use-basis.md). Marca de casa de aposta fica de fora de propósito.
import { licensedImageFor, type LicensedImageEntry } from './licensed';

const EVENT_BRANDS: Array<[RegExp, string]> = [
  [/^(IEM|Intel Extreme Masters)\b/i, 'iem'],
  [/^BLAST Bounty/i, 'blastbounty'],
  [/^BLAST Open/i, 'blastopen'],
  [/^BLAST Rivals/i, 'blastrivals'],
  [/^BLAST/i, 'blast'],
  [/^PGL Major Singapore/i, 'pglsingapore'],
  [/^PGL\b/i, 'pgl'],
  [/^ESL Pro League\b/i, 'eslpro'],
  [/ESL Challenger/i, 'eslch'],
  [/^ESL Meisterschaft/i, 'eslmei'],
  [/^Mistrzostwa Polski/i, 'polski'],
  [/^StarLadder/i, 'starladder'],
  [/^CS Asia Championships/i, 'csac'],
  [/^Perfect World/i, 'perfectworld'],
  [/^FiRe(LEAGUE|SPORTS)/i, 'fireleague'],
  [/^Esports World Cup/i, 'ewc'],
  [/^XSE Pro League/i, 'xse'],
  [/^FISSURE/i, 'fissure'],
  [/\bCCT (South America|SA)\b/, 'cctsa'],
  [/\bCCT (North America|NA)\b/, 'cctna'],
  [/\bCCT\b/, 'cct'],
  [/\bCBCS\b/, 'cbcs'],
  [/Gamers Club Masters/i, 'gamersclub'],
  [/Gamers Club/i, 'gcliga'],
  [/^KaBuM/i, 'kabum'],
  [/^RedZone/i, 'redzone'],
  [/^Gamergy/i, 'gamergy'],
  [/^Aorus/i, 'aorus'],
  [/^YaLLa/i, 'yalla'],
  [/^United21/i, 'united21'],
  [/^ESEA\b/, 'esea'],
  [/^Gamegune/i, 'gamegune'],
  [/^WePlay/i, 'weplay'],
  [/^Mistgames/i, 'mistgames'],
  [/^Svenska Elitserien/i, 'elitserien'],
  [/^UKIC\b/, 'ukic'],
  [/^Elisa/i, 'elisa'],
  [/^ACE\b/, 'ace'],
  [/^fragster/i, 'fragster'],
  [/^Mythic Cup/i, 'mythic'],
  [/^Fragadelphia/i, 'fragadelphia'],
  [/^EAGLE (NA|Masters)/, 'eagle'],
  [/^Asian Champions League/i, 'acl'],
  [/^eXTREMESLAND/i, 'extremesland'],
  [/^LPL\b/, 'lpl'],
  [/^MESA\b/, 'mesa'],
  [/^Skyesports/i, 'skyesports'],
  [/^5E\b/, 'e5'],
  [/^RES\b/, 'res'],
  [/^(EPL\b|European Pro League)/, 'epl'],
  [/^DreamHack/i, 'dreamhack']
];

export const eventBrandOf = (name: string): string | null => EVENT_BRANDS.find(([pattern]) => pattern.test(name.trim()))?.[1] ?? null;

export const eventLogoFor = (name: string | null | undefined): LicensedImageEntry | null => (name ? licensedImageFor('event', eventBrandOf(name)) : null);
