// scripts/freeze-career-scene.ts
// Congela a cena da Carreira (times, níveis, elencos, banco e sem time) num arquivo compacto, antes de uma atualização
// do ranking. O mundo da carreira é recalculado da seed a partir da cena da temporada 1: sem a cena antiga, um save em
// andamento teria as temporadas já jogadas reescritas pela cena nova. Quem lê é src/lib/game/playerCareer/startScene.ts.
//   npx tsx scripts/freeze-career-scene.ts
// O arquivo atual é a cena de novembro de 2026 (commit 922f236). Rodar de novo congela a cena de AGORA: só faça isso
// na próxima atualização, junto com uma trava nova no save.
// O overall do catálogo e a função de quem veio sem função vão junto: mexer nas cartas não muda o passado dos saves.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { initialBenches, initialFreeAgents, memberCatalogOverall, memberRoles, realRanking, sceneOrgs, type SceneRosterMember } from '../src/lib/game/playerCareer/data';

const OUTPUT = path.resolve(import.meta.dirname, '..', 'src/lib/data/cs/career-scene-2026-11.game.json');

/** [nick, país, nascimento, funções, baseId do catálogo, promessa (1/0/null), gerado, overall do catálogo] */
const pack = (member: SceneRosterMember) => [
  member.nick, member.country, member.birthDate, member.roles.length ? member.roles : memberRoles(member), member.catalogBaseId,
  member.prospect === null ? null : member.prospect ? 1 : 0, member.generated ? 1 : 0, memberCatalogOverall(member)
];
const file = {
  _sobre: 'Cena da Carreira congelada (novembro de 2026), para os saves que começaram nela. Gerado por scripts/freeze-career-scene.ts; não editar.',
  orgs: sceneOrgs.map((org) => [org.id, org.name, org.level, org.country, org.region ?? null, org.worldRank ?? null, org.worldPoints ?? null, org.power ?? null, org.roster.map(pack)]),
  aliases: realRanking.aliases,
  benches: [...initialBenches()].map(([orgId, members]) => [orgId, members.map(pack)]),
  free: initialFreeAgents().map(({ member, level }) => [pack(member), level])
};
writeFileSync(OUTPUT, `${JSON.stringify(file)}\n`);
console.log(`Gravado: ${path.basename(OUTPUT)} (${file.orgs.length} times, ${file.benches.length} bancos, ${file.free.length} sem time)`);
