import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(path, 'utf8');
const page = read('src/routes/player-career/+page.svelte');

describe('propostas com imagem', () => {
  it('sorteio, meio e fim de temporada usam o mesmo topo de proposta', () => {
    expect(read('src/lib/components/career/HubOffers.svelte')).toContain('<OfferBanner look={offer.look}');
    expect(page).toContain('<HubOffers bare');
    expect(page).toMatch(/pendingDraw as option[\s\S]{0,300}<OfferBanner look=\{offerLook\(career/);
  });
  it('a bandeira só entra com maioria do mesmo país; elenco misto mostra a região', () => {
    expect(page).toContain('many >= 3');
    expect(page).toContain('flag: flagOf(home)');
    expect(read('src/lib/components/career/OfferBanner.svelte')).toContain("look.country ? look.region : 'Elenco misto'");
  });
  it('o que decide continua escrito: vaga, contrato, multa, teto e salário', () => {
    const cards = page.slice(page.indexOf('function moveCards('), page.indexOf('function offerCards('));
    for (const part of ["'Vaga de'", "'Contrato'", "'Paga de multa'", "'Leva você até'", "'Projeto'", 'salaryUsd', 'refuseMove', "takeMove('lan-house')"]) expect(cards).toContain(part);
  });
});
