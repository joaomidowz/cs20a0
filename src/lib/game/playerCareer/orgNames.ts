// src/lib/game/playerCareer/orgNames.ts
// Os nomes das organizações que nascem nesta carreira: sempre inventados, montados de duas partes por região. Nome que já é
// de um time da cena, ou que já apareceu na carreira, não repete.
import type { Region } from './calendar';
import { sceneOrgs } from './data';

const PARTS: Record<Region, { first: string[]; second: string[]; glue: string }> = {
  sa: { first: ['Maré', 'Serra', 'Vento', 'Porto', 'Vale', 'Farol', 'Pedra', 'Trilha', 'Ponte', 'Costa'], second: ['Norte', 'Sul', 'Azul', 'Livre', 'Central', 'Leste', 'Real'], glue: ' ' },
  na: { first: ['Iron', 'Red', 'Copper', 'Grey', 'Stone', 'Night', 'Tall', 'Amber'], second: ['Harbor', 'Mesa', 'Hollow', 'Ferry', 'Creek', 'Pines', 'Quarry'], glue: ' ' },
  eu: { first: ['Falk', 'Vint', 'Kalt', 'Grau', 'Halv', 'Ost', 'Brin', 'Lind', 'Torr', 'Eld'], second: ['moor', 'haven', 'werk', 'mark', 'holt', 'stern', 'brück', 'dal'], glue: '' },
  asia: { first: ['Jade', 'Silk', 'Paper', 'East', 'Steppe', 'Lotus', 'Amber'], second: ['Harbor', 'Lantern', 'Crane', 'Gate', 'Tide', 'Bridge'], glue: ' ' },
  oce: { first: ['Coral', 'Outback', 'Long', 'Southern', 'Salt'], second: ['Reef', 'Tide', 'Bay', 'Point', 'Gum'], glue: ' ' }
};
/** Todos os nomes possíveis de uma região (para o teste conferir contra a cena). */
export const inventedOrgNames = (region: Region): string[] => PARTS[region].first.flatMap((first) => PARTS[region].second.map((second) => `${first}${PARTS[region].glue}${second}`));

const REAL = new Set(sceneOrgs.map((org) => org.name.toLowerCase()));
/** Um nome livre da região; quando acabam, um já usado ganha um número. */
export function newOrgName(rng: () => number, region: Region, used: ReadonlySet<string>): string {
  const pool = inventedOrgNames(region).filter((name) => !REAL.has(name.toLowerCase()) && !used.has(name.toLowerCase()));
  if (pool.length) return pool[Math.floor(rng() * pool.length)];
  const names = inventedOrgNames(region);
  const base = names[Math.floor(rng() * names.length)];
  let number = 2;
  while (used.has(`${base} ${number}`.toLowerCase())) number += 1;
  return `${base} ${number}`;
}
