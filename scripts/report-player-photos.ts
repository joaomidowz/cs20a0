// scripts/report-player-photos.ts
// Cobertura de fotos por carta e a lista do que falta, com a mesma busca que o jogo usa (playerPhotoFor).
//   npx tsx scripts/report-player-photos.ts            tabela no terminal e docs/superpowers/specs/fotos-2026-12/faltando.md
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import rawExpansion from '../src/lib/data/cs/players.expansion.game.json';
import rawPlayers from '../src/lib/data/cs/players.game.json';
import rawExpansionTeams from '../src/lib/data/cs/teams.expansion.game.json';
import rawTeams from '../src/lib/data/cs/teams.game.json';
import { playerPhotoFor, type LicensedImageEntry } from '../src/lib/game/visuals/licensed';

interface Card { id: string; baseId: string; nickname: string; year: number; teamId: string }
const cards = [...(rawPlayers as unknown as Card[]), ...(rawExpansion as unknown as Card[])];
const teamNames = new Map([...(rawTeams as Array<{ id: string; name: string }>), ...(rawExpansionTeams as unknown as Array<{ id: string; name: string }>)].map((team) => [team.id, team.name]));
const teamOf = (card: Card) => teamNames.get(card.teamId) ?? card.teamId;
const norm = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Ano comprovado da foto: o da chave (`fer-2016`) ou 2026 para as do pacote do ranking de novembro. */
const photoYear = (entry: LicensedImageEntry) => entry.attribution.includes('ranking mundial 2026-11') ? 2026 : Number(/-(\d{4})$/.exec(entry.key)?.[1] ?? 0) || null;
const photoTeam = (entry: LicensedImageEntry) => / · no elenco de (.+)$/.exec(entry.attribution)?.[1] ?? null;

type Row = { total: number; year: number; team: number; general: number; none: number };
const rows = new Map<number, Row>();
const missing = new Map<number, Map<string, string[]>>();
for (const card of cards) {
  const row = rows.get(card.year) ?? { total: 0, year: 0, team: 0, general: 0, none: 0 };
  rows.set(card.year, row);
  row.total += 1;
  const entry = playerPhotoFor(card);
  if (entry && photoYear(entry) === card.year) {
    row.year += 1;
    const team = photoTeam(entry);
    if (team && norm(team) === norm(teamOf(card))) row.team += 1;
    continue;
  }
  row[entry ? 'general' : 'none'] += 1;
  const byTeam = missing.get(card.year) ?? new Map<string, string[]>();
  missing.set(card.year, byTeam);
  const known = entry ? photoYear(entry) : null;
  byTeam.set(teamOf(card), [...(byTeam.get(teamOf(card)) ?? []), `${card.nickname}${entry ? (known ? ` (mostra a de ${known})` : '') : ' (sem foto)'}`]);
}

const years = [...rows.keys()].sort((a, b) => b - a);
const sum = (field: keyof Row) => years.reduce((total, year) => total + rows.get(year)![field], 0);
const table = [
  '| Ano | Cartas | Foto do ano | Time também confere | Foto geral | Sem foto |', '| --- | --- | --- | --- | --- | --- |',
  ...years.map((year) => { const row = rows.get(year)!; return `| ${year} | ${row.total} | ${row.year} | ${row.team} | ${row.general} | ${row.none} |`; }),
  `| Total | ${sum('total')} | ${sum('year')} | ${sum('team')} | ${sum('general')} | ${sum('none')} |`
];
const sections = years.filter((year) => missing.has(year)).flatMap((year) => [
  `## ${year}`, '', ...[...missing.get(year)!].sort(([a], [b]) => a.localeCompare(b)).map(([team, names]) => `- **${team}**: ${names.sort((a, b) => a.localeCompare(b)).join(', ')}`), ''
]);
const doc = `# Cartas sem foto do próprio ano

Gerado por \`npx tsx scripts/report-player-photos.ts\`; não editar à mão.

Como ler: sem marca, a carta mostra a foto geral do jogador, sem ano comprovado; "mostra a de 2026" quer dizer que a geral dele é a do ranking de novembro de 2026; "sem foto" mostra o avatar gerado. "Time também confere" só conta quando o registro diz em que elenco o jogador estava: a camisa da foto não foi conferida.

${table.join('\n')}

## Por que falta

- **HLTV**: o servidor de imagens respondeu 403 com desafio em 24/12/2026. As fotos de 2026 são as do pacote do dono, do ranking de 02/11/2026; quem entrou num time depois disso ou não estava no ranking ficou de fora.
- **Liquipedia Commons**: a API respondeu 429 em 24/12/2026. Mesmo com acesso, as duas fotos conferidas (uma da ESL, uma da PGL) são "permission", autorizadas só para a Liquipedia, e a ajuda do site diz que reusar essas sem o titular não é legal na maioria dos casos.
- **Wikimedia Commons**: licenças livres e muitas categorias de jogador, mas a API respondeu 429 no começo da listagem. \`scripts/import-year-photos.py\` retoma daí.

${sections.join('\n')}`;
const target = path.resolve(import.meta.dirname, '../docs/superpowers/specs/fotos-2026-12/faltando.md');
mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, `${doc.trimEnd()}\n`);
console.log(table.join('\n'));
