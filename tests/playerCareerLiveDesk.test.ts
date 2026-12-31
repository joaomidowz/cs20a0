// A partida em uma tela no computador: nada muda de lugar entre round, decisão, resultado, fim do mapa e fim da série, e
// a página não rola sozinha. A medida de verdade é no navegador; aqui fica o contrato que segura isso no código.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = source('src/routes/player-career/+page.svelte');
const cast = source('src/lib/components/live/LiveCast.svelte');
const over = source('src/lib/components/career/EventOver.svelte');
const between = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

describe('a partida em uma tela', () => {
  it('vale nas mesmas janelas da Central em uma tela, só que com o campeonato rodando', () => {
    const size = "viewWidth >= 1240 && viewHeight >= 580 && career?.status === 'ACTIVE'";
    expect(page).toContain(`$: desk = Boolean(${size} && !live &&`);
    expect(page).toContain(`$: liveDesk = Boolean(${size} && career.calendar && live &&`);
    // Computador e celular em pé: a transmissão. Tablet e celular deitado seguem com o visualizador da série.
    expect(page.match(/<div class="live-mid">\{@render cast\(\)\}<\/div>/g)).toHaveLength(2);
    expect(page.match(/<SeriesViewer/g)).toHaveLength(1);
  });

  it('o round novo começa com os dez de pé: o feed zera antes de alguém contar as kills', () => {
    const reset = cast.indexOf('$: reveal(shown ?');
    expect(reset).toBeGreaterThan(0);
    // Toda conta reativa que usa o andamento do feed vem depois dele.
    expect(cast.slice(0, reset)).not.toMatch(/\$: [^\n]*shown(Events|Kills)/);
    expect(cast.indexOf('$: shownKills =')).toBeGreaterThan(reset);
  });

  it('no celular em pé a partida também tem tamanho fixo, com os controles embaixo', () => {
    expect(page).toMatch(/\$: livePhone = Boolean\(viewWidth > 0 && viewWidth < 680 && viewHeight >= 500 && [^;]*career\.calendar && live &&/);
    expect(page).toContain('$: liveFixed = liveDesk || livePhone;');
    expect(page).toContain('if (liveFixed) return;');
    const foot = page.slice(page.indexOf('<div class="fone-foot">'), page.indexOf('{:else if phone}', page.indexOf('<div class="fone-foot">')));
    // Um lugar só para o que você aperta: fechar, continuar, a call automática ou a velocidade.
    for (const part of ['over.cta.run', 'continueAfterCall', 'callModePick()', 'skipClutch', 'setSpeed', 'pauseRun', 'askSimulateRest']) expect(foot).toContain(part);
    // Um toque errado não simula: todos os botões perguntam antes (três na partida, três no dia do jogo).
    expect(page).not.toContain('on:click={simulateRest}');
    expect(page.match(/on:click=\{askSimulateRest\}/g)).toHaveLength(6);
    expect(page).toContain('.phone.in-match .central { display: flex; flex-direction: column; gap: 6px; height: 100dvh; }');
  });

  it('no celular a partida tem uma barra só, com a logo do campeonato, e o fim não repete o que ela diz', () => {
    expect(page.match(/\{@render careerMenu\(\)\}/g)).toHaveLength(2);
    expect(page).toMatch(/\{#if !livePhone\}\s*<header class="topline">/);
    const bar = between(page, '<div class="fone-bar">', '<div class="fone-foot">');
    for (const part of ['<EventLogo', 'timeoutBtn(', 'overviewOpen = true', 'careerMenu()', '{:else if !ending && !dayOpen}']) expect(bar).toContain(part);
    expect(page).toContain('.fone-live.ended { grid-template-rows: 54px minmax(0, 1fr) 50px; }');
  });

  it('os dois elencos têm a mesma largura: o mapa fica no centro da janela', () => {
    const columns = [...cast.matchAll(/grid-template-columns: (clamp\([^)]*\)|\d+px) minmax\(0, 1fr\) (clamp\([^)]*\)|\d+px)/g)];
    expect(columns.length).toBeGreaterThan(0);
    for (const [, left, right] of columns) expect(left).toBe(right);
  });

  it('a página nunca rola até a decisão nela; fora dela, só quando o painel não está à vista', () => {
    const scroll = between(page, 'function scrollToPanel', '\n  }');
    expect(scroll).toContain('if (liveFixed) return;');
    expect(scroll.indexOf('if (liveFixed) return;')).toBeLessThan(scroll.indexOf('scrollIntoView'));
    expect(scroll).toContain('if (box.top >= 0 && box.bottom <= window.innerHeight) return;');
    expect(between(page, 'function focusInside', '\n  }')).toContain('focus({ preventScroll: true })');
  });

  it('Pausar e Continuar dividem o mesmo lugar, e o fim do campeonato entra no palco', () => {
    const bar = between(page, '<div class="live-bar">', '<div class="live-mid">');
    expect(bar.match(/live-go"/g)).toHaveLength(2);
    expect(bar).toContain('disabled={!running}');
    expect(page).toContain('<EventOver {...ending.view} cta={livePhone ? null : over.cta} />');
    // O resto do campeonato roda numa cópia montada do save: olhar o fim não muda a carreira.
    expect(page).toContain('finishSceneEvent(startSceneEvent(career, liveIndex, serializeSceneEvent(live), liveStage, liveArc ?? undefined).campaign)');
    expect(page).toContain('if (ending?.outcome) { finalizeEvent(liveIndex, ending.outcome); return; }');
  });
});

describe('a transmissão', () => {
  it('na call o round ainda não rolou: os dez de pé e nenhum feed do round passado', () => {
    expect(cast).toContain('castLines(details, committed, board ? null : shown, shownKills)');
    expect(cast).toContain('{#if shown && !feedOff && !board}');
  });

  it('o feed usa os ícones do CS2 e a arma que a tela mostra, igual nos três lugares', () => {
    for (const path of ['src/lib/components/live/LiveCast.svelte', 'src/lib/components/RoundFeed.svelte', 'src/lib/components/RoundDetailContent.svelte']) {
      const text = source(path);
      expect(text, path).toMatch(/\{@const gun = shownWeapon\(kill, \w+\)\}/);
      expect(text, path).toContain('{@html WEAPON_ICONS[gun]}');
      expect(text, path).toContain('KILL_FLAG_ICONS');
    }
  });

  it('cantos retos, sem borda redonda nem sombra colorida', () => {
    for (const text of [cast, over]) expect(text).not.toMatch(/border-radius: (?!0)/);
  });
});
