// Cada módulo da Carreira abre sozinho: um import em círculo só quebra conforme quem carrega primeiro.
import { readdirSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

it('nenhum módulo depende da ordem de carga', async () => {
  const broken: string[] = [];
  for (const file of readdirSync('src/lib/game/playerCareer').filter((name) => name.endsWith('.ts') && !name.endsWith('.worker.ts'))) {
    vi.resetModules();
    try { await import(`../src/lib/game/playerCareer/${file.slice(0, -3)}.ts`); } catch (error) { broken.push(`${file}: ${(error as Error).message}`); }
  }
  expect(broken).toEqual([]);
}, 120000);
