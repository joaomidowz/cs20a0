// scripts/import-player-photos.ts
// Fotos dos jogadores dos times do ranking mundial de novembro de 2026 (pacote do dono) para
// static/licensed/players/<chave>.webp, registradas em src/lib/data/licensed-images.json do mesmo jeito das fotos que
// já existiam (tipo `player`, chave = baseId do catálogo ou o nick em minúsculas, que é o que a carta procura).
//   npx tsx scripts/import-player-photos.ts <pasta-fotos-do-pacote>
// Arquivos do pacote: <Time_Com_Underscore>/<nick>_<id do jogador>.png (200x200). Casamento: pelo id do jogador no
// catálogo do jogo (hltvPlayerId) e, sem ele, pelo nick dentro do elenco do time na cena. Só entra quem está no elenco
// daquele time na cena (ou tem carta no catálogo pelo id): xará de outro time nunca leva a foto errada.
// O elenco de cada time vem da cena da Carreira, do ranking da HLTV de 21/12/2026 (docs/superpowers/specs/hltv-2026-12)
// e das cartas de 2026: qualquer um dos três prova que aquele nick, naquele time, é o jogador do catálogo.
// Conversão: scripts/convert-player-photos.py (Pillow), WebP de 200px com até 15 KB. Jogador que já tinha uma foto
// geral de antes deste pacote (sem ano comprovado) fica com ela nas cartas antigas e ganha a de 2026 em
// `<baseId>-2026`, que as cartas de 2026 e a Carreira procuram primeiro. Rodar de novo refaz só as entradas do pacote.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import rawPlayers from '../src/lib/data/cs/players.game.json';
import rawExpansion from '../src/lib/data/cs/players.expansion.game.json';
import rawTeams from '../src/lib/data/cs/teams.game.json';
import { realRanking, sceneOrgById } from '../src/lib/game/playerCareer/data';
import type { LicensedImageEntry, LicensedImagesFile } from '../src/lib/game/visuals/licensed';

const ROOT = path.resolve(import.meta.dirname, '..');
const PACK = process.argv[2];
if (!PACK) throw new Error('uso: npx tsx scripts/import-player-photos.ts <pasta-fotos-do-pacote>');
const LICENSED = path.join(ROOT, 'src/lib/data/licensed-images.json');
const TARGET = 'licensed/players';
/** Marca das entradas deste pacote (o resto do arquivo não é tocado). */
const SOURCE = 'pacote do dono, ranking mundial 2026-11';

const file = JSON.parse(readFileSync(LICENSED, 'utf8')) as LicensedImagesFile;
const ours = (entry: LicensedImageEntry) => entry.attribution.includes(SOURCE);
for (const entry of file.entries.filter((candidate) => candidate.kind === 'player' && ours(candidate))) rmSync(path.join(ROOT, 'static', entry.file), { force: true });
const kept = file.entries.filter((entry) => !(entry.kind === 'player' && ours(entry)));
const taken = new Set(kept.map((entry) => `${entry.kind}:${entry.key}`));

const folderKey = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const teamByFolder = new Map(realRanking.teams.map((team) => [folderKey(team.name), team]));
/** Ids do catálogo por jogador. O id sozinho não basta: alguns estão trocados no catálogo (o de xertioN está em JDC, o de
 *  siuhy em dexter), então só vale quando o nick também bate. */
const catalogByHltv = new Map<string, string>();
interface Card { id: string; baseId?: string; nickname: string; year: number; teamId: string; hltvPlayerId?: number | string | null }
const cards = [...(rawPlayers as unknown as Card[]), ...(rawExpansion as unknown as Card[])];
for (const player of cards) {
  if (player.hltvPlayerId && player.baseId) catalogByHltv.set(`${player.hltvPlayerId}:${folderKey(player.nickname)}`, player.baseId.toLowerCase());
}
/** Cartas de 2026 por time e nick: "3dmax:graviti" -> baseId. */
const teamNames = new Map((rawTeams as Array<{ id: string; name: string }>).map((team) => [team.id, team.name]));
const cardByTeamNick = new Map(cards.filter((card) => card.year === 2026 && card.baseId).map((card) => [`${folderKey(teamNames.get(card.teamId) ?? '')}:${card.nickname.toLowerCase()}`, card.baseId!.toLowerCase()]));
/** Times em que o id aparece no ranking de dezembro (quem trocou de time depois do pacote). */
const december = JSON.parse(readFileSync(path.join(ROOT, 'docs/superpowers/specs/hltv-2026-12/ranking.json'), 'utf8')) as { teams: Array<{ name: string; players: string[]; hltvIds: number[] }> };
const decemberById = new Map(december.teams.flatMap((team) => team.hltvIds.map((id, index) => [String(id), { team: folderKey(team.name), nick: team.players[index].toLowerCase() }] as const)));
/** Nome de arquivo seguro para a chave ("tier0 s" vira "tier0-s"). */
const fileSlug = (key: string) => key.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'jogador';

interface Photo { src: string; key: string; alias?: string; rank: number; label: string; team: string }
const photos = new Map<string, Photo>();
const report = { matched: 0, byId: 0, kept: [] as string[], unmatched: [] as string[], duplicates: [] as string[] };
for (const folder of readdirSync(PACK).sort()) {
  const team = teamByFolder.get(folderKey(folder));
  if (!team) throw new Error(`pasta ${folder} não é um time do ranking`);
  const org = sceneOrgById.get(team.orgId)!;
  for (const name of readdirSync(path.join(PACK, folder)).sort()) {
    const match = /^(.+)_(\d+)\.png$/.exec(name);
    if (!match) continue;
    // O pacote troca espaço por "_" no nome do arquivo ("Temny_Prince" é o Temny Prince).
    const [, fileNick, hltvId] = match;
    const nick = fileNick.replace(/_/g, ' ');
    const catalog = catalogByHltv.get(`${hltvId}:${folderKey(nick)}`);
    const member = org.roster.find((candidate) => !candidate.generated && ((catalog && candidate.catalogBaseId?.toLowerCase() === catalog) || [nick, fileNick].some((spelling) => candidate.nick.toLowerCase() === spelling.toLowerCase())));
    const spellings = [...new Set([nick.toLowerCase(), fileNick.toLowerCase()])];
    const later = decemberById.get(hltvId);
    const laterOrg = later ? teamByFolder.get(later.team) : undefined;
    const laterMember = later && laterOrg ? sceneOrgById.get(laterOrg.orgId)?.roster.find((candidate) => !candidate.generated && candidate.catalogBaseId && candidate.nick.toLowerCase() === later.nick) : undefined;
    const card = [...spellings.map((spelling) => `${folderKey(folder)}:${spelling}`), ...(later ? [`${later.team}:${later.nick}`] : [])].map((spelling) => cardByTeamNick.get(spelling)).find(Boolean);
    const key = catalog ?? member?.catalogBaseId?.toLowerCase() ?? card ?? laterMember?.catalogBaseId?.toLowerCase() ?? member?.nick.toLowerCase();
    const label = `${nick} (${team.name})`;
    if (!key) { report.unmatched.push(label); continue; }
    if (catalog && key === catalog) report.byId += 1;
    if (taken.has(`player:${key}`)) report.kept.push(label);
    const seen = photos.get(key);
    // Mesmo jogador em duas pastas: vale a do time em que ele joga na cena (senão, a do melhor ranking).
    if (seen && (!member || seen.rank < team.rank)) { report.duplicates.push(`${label}: fica ${seen.label}`); continue; }
    if (seen) report.duplicates.push(`${seen.label}: fica ${label}`);
    // Nick que a cena escreve de outro jeito ("kair0n-"): a Carreira procura por ele quando o membro não tem baseId.
    const sceneKey = member && !member.catalogBaseId ? member.nick.toLowerCase() : undefined;
    photos.set(key, { src: path.join(PACK, folder, name), key, alias: sceneKey && sceneKey !== key && !taken.has(`player:${sceneKey}`) ? sceneKey : undefined, rank: member ? 0 : team.rank, label, team: team.name });
  }
}

const used = new Set<string>();
const jobs: Array<{ src: string; dst: string }> = [];
const added: LicensedImageEntry[] = [];
for (const photo of [...photos.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  // A foto geral de antes do pacote continua valendo para as cartas de outros anos: a de 2026 entra na chave do ano.
  const key = taken.has(`player:${photo.key}`) ? `${photo.key}-2026` : photo.key;
  let slug = `${fileSlug(photo.key)}-2026`;
  for (let index = 2; used.has(slug); index += 1) slug = `${fileSlug(photo.key)}-2026-${index}`;
  used.add(slug);
  const target = `${TARGET}/${slug}.webp`;
  jobs.push({ src: photo.src, dst: path.join(ROOT, 'static', target) });
  for (const entryKey of photo.alias ? [key, photo.alias] : [key]) added.push({
    kind: 'player',
    key: entryKey,
    file: target,
    license: {
      holder: 'N/A — sem permissão concedida pelo jogador',
      type: 'fair use editorial / figura pública, sem consentimento',
      scope: 'Identificação visual do jogador no contexto da própria carreira competitiva; não implica endosso nem afiliação',
      grantedAt: '2026-11-09',
      evidence: 'player-photos-fair-use-basis.md'
    },
    attribution: `Foto do jogador em contexto competitivo, uso editorial sem consentimento · ${SOURCE} · no elenco de ${photo.team}`
  });
}
report.matched = added.length;

const result = JSON.parse(execFileSync('python3', [path.join(ROOT, 'scripts/convert-player-photos.py')], { input: JSON.stringify(jobs), maxBuffer: 1 << 20 }).toString()) as { count: number; bytes: number; largest: number };
writeFileSync(LICENSED, `${JSON.stringify({ ...file, entries: [...kept, ...added] }, null, 2)}\n`);

const list = (title: string, items: string[]) => console.log(`${title}: ${items.length}${items.length && (process.env.VERBOSE === '1' || items.length <= 30) ? `\n  ${items.join('\n  ')}` : ''}`);
console.log(`Fotos novas: ${report.matched} (${report.byId} pelo id do catálogo); ${result.count} WebP, ${(result.bytes / 1024 / 1024).toFixed(2)} MB, maior ${(result.largest / 1024).toFixed(1)} KB`);
list('Jogador com foto geral mais antiga (mantida nas cartas de outros anos)', report.kept);
list('Sem jogador na cena nem carta pelo id (fica sem foto)', report.unmatched);
list('Mesmo jogador em duas pastas', report.duplicates);
