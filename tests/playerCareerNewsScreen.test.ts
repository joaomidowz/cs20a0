// tests/playerCareerNewsScreen.test.ts
// As telas da parte 1 lidas como texto: 90 graus, sem travessão, sem rolagem lateral e o cartão no tamanho certo.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DASH = /—|--(?!face|line|surface|muted|accent|text|display|body|gold)/;
const FILES = ['CareerNews', 'CareerNumbers', 'career/NewsFace', 'career/NewsShareCard', 'CareerAwards', 'CareerMajorRace'].map((name) => `src/lib/components/${name}.svelte`);

describe('telas de notícias e números', () => {
  it('sem travessão, sem canto redondo e sem rolagem lateral', () => {
    for (const file of FILES) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(DASH);
      expect(text, file).not.toContain('border-radius');
      expect(text, file).not.toContain('overflow-x');
    }
  });

  it('prêmios: indicados, noite de prêmios e o Top 20 do 20º ao 1º com botão de pular', () => {
    const awards = readFileSync(FILES[4], 'utf8');
    for (const text of ['Indicados:', 'Noite de prêmios', 'Time do mês', 'Revelar o Top 20', 'Pular para o 1º', 'prefers-reduced-motion']) expect(awards).toContain(text);
    expect(readFileSync('src/lib/components/CareerHltvTop.svelte', 'utf8')).toContain('export let from = 1;');
  });

  it('a corrida do Major mostra a linha de corte e o que falta', () => {
    const race = readFileSync(FILES[5], 'utf8');
    for (const text of ['Linha de corte', 'hoje iria para a qualificatória', 'para o convite']) expect(race).toContain(text);
  });

  it('os cinco filtros e a imagem de compartilhar', () => {
    const news = readFileSync(FILES[0], 'utf8');
    for (const label of ['Tudo', 'Seu time', 'Mercado', 'Resultados', 'Prêmios']) expect(news).toContain(`label: '${label}'`);
    expect(news).toContain("downloadRunImage('career-news-card', item.key, 'cs13a0-noticia')");
    const card = readFileSync(FILES[3], 'utf8');
    expect(card).toContain('id="career-news-card"');
    expect(card).toContain('width: 540px; height: 675px');
  });
});
