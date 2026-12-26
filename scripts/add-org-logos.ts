// scripts/add-org-logos.ts
// Acrescenta logos de orgs da cena em static/licensed/orgs/ e em src/lib/data/licensed-images.json, sem mexer nas que
// já existem (o import-hltv-logos.ts refaz o pacote inteiro; este só soma).
//   npx tsx scripts/add-org-logos.ts <pasta> [AAAA-MM-DD]
// Arquivos da pasta: <id da org>.<webp|png|svg>, já ajustados para o fundo escuro. Até 100 KB cada.
// Mesma base das outras: uso nominativo, sem permissão da organização (docs/permissions/granted/fair-use-basis.md).
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { sceneOrgById } from '../src/lib/game/playerCareer/data';
import { crestKey } from '../src/lib/game/visuals/crest';
import type { LicensedImagesFile } from '../src/lib/game/visuals/licensed';

const ROOT = path.resolve(import.meta.dirname, '..');
const [PACK, grantedAt = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!PACK) throw new Error('uso: npx tsx scripts/add-org-logos.ts <pasta> [AAAA-MM-DD]');
const LICENSED = path.join(ROOT, 'src/lib/data/licensed-images.json');
const file = JSON.parse(readFileSync(LICENSED, 'utf8')) as LicensedImagesFile;
const taken = new Set(file.entries.map((entry) => `${entry.kind}:${entry.key}`));

/** Só o formato que a extensão diz, e SVG sem script, evento ou link para fora. */
function problemOf(ext: string, bytes: Buffer): string | null {
  if (bytes.length > 100 * 1024) return `${Math.round(bytes.length / 1024)} KB`;
  if (ext === 'webp') return bytes.subarray(8, 12).toString('latin1') === 'WEBP' ? null : 'não é WebP';
  if (ext === 'png') return bytes.subarray(1, 4).toString('latin1') === 'PNG' ? null : 'não é PNG';
  if (ext !== 'svg') return 'formato não aceito';
  const text = bytes.toString('utf8');
  if (!/<svg[\s>]/i.test(text)) return 'não é SVG';
  if (/<script|<foreignObject|\son[a-z]+\s*=/i.test(text)) return 'SVG com script';
  const links = [...text.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)].map((match) => match[1]);
  return links.some((link) => !link.startsWith('#') && !link.startsWith('data:')) ? 'SVG com link externo' : null;
}

const added: string[] = [];
const skipped: string[] = [];
for (const name of readdirSync(PACK).sort()) {
  const ext = path.extname(name).slice(1).toLowerCase();
  const org = sceneOrgById.get(path.basename(name, path.extname(name)));
  if (!org) { skipped.push(`${name}: org não está na cena`); continue; }
  const key = crestKey({ name: org.name });
  if (taken.has(`org:${key}`)) { skipped.push(`${name}: já tem logo`); continue; }
  const problem = problemOf(ext, readFileSync(path.join(PACK, name)));
  if (problem) { skipped.push(`${name}: ${problem}`); continue; }
  const target = `licensed/orgs/${org.id}.${ext}`;
  copyFileSync(path.join(PACK, name), path.join(ROOT, 'static', target));
  taken.add(`org:${key}`);
  file.entries.push({
    kind: 'org',
    key,
    file: target,
    license: {
      holder: 'N/A — sem permissão concedida pela organização',
      type: 'fair use / uso nominativo, sem afiliação',
      scope: 'Identificação visual da organização no cs13a0; não implica endosso, patrocínio ou afiliação',
      grantedAt,
      evidence: 'fair-use-basis.md'
    },
    attribution: `Logo da organização, uso nominativo sem afiliação · logos avulsas ${grantedAt.slice(0, 7)}`
  });
  added.push(`${org.name} → ${target}`);
}
writeFileSync(LICENSED, `${JSON.stringify(file, null, 2)}\n`);
console.log(`Logos novas: ${added.length}\n  ${added.join('\n  ')}`);
if (skipped.length) console.log(`Puladas: ${skipped.length}\n  ${skipped.join('\n  ')}`);
