// tests/careerPlayerPhotos.test.ts
// Fotos do pacote do dono (ranking mundial de novembro de 2026): cada entrada aponta para um WebP leve que existe, e
// todo jogador real dos times do top 60 tem foto na carta da Carreira (a mesma busca da CareerCard: baseId do
// catálogo ou o nick em minúsculas).
import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { memberNick, realRanking, sceneOrgById } from '../src/lib/game/playerCareer/data';
import players from '../src/lib/data/cs/players.game.json';
import expansion from '../src/lib/data/cs/players.expansion.game.json';
import { LICENSED_IMAGES, careerPhotoFor, playerPhotoFor } from '../src/lib/game/visuals/licensed';

const PACK = LICENSED_IMAGES.entries.filter((entry) => entry.kind === 'player' && entry.attribution.includes('pacote do dono, ranking mundial 2026-11'));
/** Fora do pacote de novembro (entraram no top 60 ou cobrem vaga nele em dezembro): fica o fundo da carta. */
const WITHOUT_PHOTO = ['HooXi', 'mhL', 'Ag1l', 'gtw', 'fl1peR', 'tired73', 'NxStep'];
/** Cartas de 2026 de quem não está no pacote (sem time no ranking de novembro ou sem foto na HLTV): foto geral ou avatar. */
const CARDS_WITHOUT_2026 = [
  'hooxi', 'jabbi', 'maj3r', 'snax', 'n1ssim', 'brnz4n', 'kl1m', 'snappi', 'vsm', 'piriajr', 'marek', 'tiger', 'launx', 'bymas', 'nota', 'osee', 'tjp', 'fer',
  'hen1', 'nekiz', 'luken', 'jota', 'ksloks', 'history', 'anlelele'
].map((baseId) => `${baseId}-2026`);
const is2026 = (entry: { attribution: string } | null) => !!entry?.attribution.includes('pacote do dono, ranking mundial 2026-11');

describe('fotos dos jogadores de 2026', () => {
  it('cada foto do pacote é um WebP que existe em static/ e tem até 15 KB', () => {
    expect(PACK.length).toBeGreaterThan(700);
    for (const entry of PACK) {
      expect(entry.file).toMatch(/^licensed\/players\/[a-z0-9_-]+\.webp$/);
      const file = join('static', entry.file);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, file).toBeLessThanOrEqual(15 * 1024);
    }
  });

  it('todo jogador real dos times do top 60 tem foto na carta', () => {
    const missing: string[] = [];
    for (const team of realRanking.teams.filter((entry) => entry.rank <= 60)) {
      const org = sceneOrgById.get(team.orgId)!;
      for (const member of org.roster.filter((candidate) => !candidate.generated)) {
        const photo = careerPhotoFor({ baseId: member.catalogBaseId ?? member.nick.toLowerCase(), nickname: memberNick(member) });
        if (!photo) missing.push(member.nick);
      }
    }
    expect(missing).toEqual(WITHOUT_PHOTO);
  });

  it('só estas cartas de 2026 ficam sem foto de 2026 (quem não está no pacote)', () => {
    const missing = players.filter((card) => card.year === 2026 && !is2026(playerPhotoFor(card))).map((card) => card.id);
    expect(missing.sort()).toEqual([...CARDS_WITHOUT_2026].sort());
  });

  it('toda foto de um ano pertence a uma carta desse ano ou, em 2026, a alguém do pacote', () => {
    const cards = [...players, ...expansion];
    for (const entry of LICENSED_IMAGES.entries.filter((candidate) => candidate.kind === 'player' && /-20\d{2}$/.test(candidate.key))) {
      const known = cards.some((card) => card.id === entry.key || `${card.baseId}-${card.year}` === entry.key);
      expect(known || (entry.key.endsWith('-2026') && is2026(entry)), entry.key).toBe(true);
    }
  });

  it('a Carreira mostra a mesma foto de 2026 que a carta de 2026', () => {
    for (const card of players.filter((entry) => entry.year === 2026 && !CARDS_WITHOUT_2026.includes(entry.id))) {
      expect(careerPhotoFor(card), card.id).toEqual(playerPhotoFor(card));
    }
  });

  it('id trocado no catálogo não leva a foto de outro jogador', () => {
    // No catálogo, o id da HLTV de JDC é o de xertioN e o de dexter é o de siuhy.
    const file = (baseId: string) => careerPhotoFor({ baseId })?.file;
    expect(file('jdc')).toBe('licensed/players/jdc-2026.webp');
    expect(file('xertion')).toBe('licensed/players/xertion-2026.webp');
    expect(file('dexter')).toBe('licensed/players/dexter-2026.webp');
    expect(file('siuhy')).toBe('licensed/players/siuhy-2026.webp');
    expect(file('mixwell')).not.toContain('2026');
  });

  it('a foto de 2026 não passa para a carta de outro ano quando existe uma geral mais antiga', () => {
    expect(playerPhotoFor({ id: 'fallen-2026', baseId: 'fallen' })?.file).toBe('licensed/players/fallen-2026.webp');
    expect(playerPhotoFor({ id: 'fallen-2015', baseId: 'fallen' })?.file).not.toContain('2026');
  });
});
