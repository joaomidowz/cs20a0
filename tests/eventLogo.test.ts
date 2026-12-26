// tests/eventLogo.test.ts
// A logo de cada campeonato sai do nome dele: a marca certa, uma por circuito, e nunca a de casa de aposta.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { eventBrandOf, eventLogoFor } from '../src/lib/game/visuals/eventLogo';
import { LICENSED_IMAGES } from '../src/lib/game/visuals/licensed';

describe('logo do campeonato', () => {
  it('acha a marca pelo nome do calendário', () => {
    const brands: Record<string, string> = {
      'IEM Cologne Major 2026': 'iem', 'Intel Extreme Masters Kraków 2027': 'iem', 'BLAST.tv Austin Major': 'blast', 'BLAST Bounty Winter': 'blastbounty', 'PGL Major Singapore': 'pglsingapore', 'PGL Bucharest': 'pgl',
      'ESL Pro League 2026': 'eslpro', 'Qualificatória aberta ESL Challenger SA': 'eslch', 'Seletiva aberta CCT SA · 2': 'cctsa', 'CCT European Finals': 'cct', 'Seletiva aberta do CBCS 2026': 'cbcs',
      'Liga Gamers Club Série B 2026': 'gcliga', 'Circuito Gamers Club Masters': 'gamersclub', 'EPL World Series SA': 'epl', 'KaBuM! Legends Open 2027': 'kabum', 'ACE North American Masters': 'ace'
    };
    for (const [name, brand] of Object.entries(brands)) expect(eventBrandOf(name), name).toBe(brand);
  });

  it('não usa logo de casa de aposta, nem inventa para campeonato sem marca conhecida', () => {
    for (const name of ['Stake Ranked', 'Thunderpick World Championship', 'BetBoom Dacha Europe', '1win Private Club Cup', 'Roobet Cup Europe', "Bally's Esports Open", 'Copa Sul-Americana de CS', '']) expect(eventLogoFor(name), name).toBeNull();
  });

  it('toda logo registrada é de uma marca que o calendário usa', () => {
    const source = LICENSED_IMAGES.entries.filter((entry) => entry.kind === 'event');
    expect(source.length).toBeGreaterThan(0);
    const text = readFileSync('src/lib/game/visuals/eventLogo.ts', 'utf8');
    for (const entry of source) expect(text, entry.key).toContain(`'${entry.key}'`);
    for (const entry of source) expect(entry.file).toMatch(/^licensed\/events\/[a-z0-9]+\.(webp|svg|png)$/);
  });
});
