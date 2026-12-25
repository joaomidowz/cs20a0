// A foto do jogador fica só no navegador: o corte e o que pode voltar do armazenamento.
import { describe, expect, it } from 'vitest';
import { cropOf, isOwnPhoto } from '../src/lib/components/career/myPhoto';

describe('foto do seu jogador', () => {
  it('corta um quadrado dentro da imagem, puxado para o rosto numa foto em pé', () => {
    expect(cropOf(1000, 2000)).toEqual({ x: 0, y: 200, side: 1000 });
    expect(cropOf(2000, 1000)).toEqual({ x: 500, y: 0, side: 1000 });
    expect(cropOf(500, 500)).toEqual({ x: 0, y: 0, side: 500 });
  });
  it('só a imagem que o próprio corte gera entra na tela', () => {
    expect(isOwnPhoto('data:image/webp;base64,AAAA')).toBe(true);
    for (const bad of [null, '', 'https://site.com/a.png', 'data:image/svg+xml;base64,AAAA', 'data:text/html;base64,AAAA', 'data:image/webp;base64,AA"onerror=']) expect(isOwnPhoto(bad)).toBe(false);
  });
});
