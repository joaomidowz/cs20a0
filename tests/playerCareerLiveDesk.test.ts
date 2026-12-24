// A partida em uma tela no computador: nada muda de lugar entre round, decisão, resultado, fim do mapa e fim da série, e
// a página não rola sozinha. A medida de verdade é no navegador; aqui fica o contrato que segura isso no código.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const page = source('src/routes/player-career/+page.svelte');
const viewer = source('src/lib/components/SeriesViewer.svelte');
const between = (text: string, from: string, to: string) => text.slice(text.indexOf(from), text.indexOf(to, text.indexOf(from)));

describe('a partida em uma tela', () => {
  it('vale nas mesmas janelas da Central em uma tela, só que com o campeonato rodando', () => {
    const size = "viewWidth >= 1240 && viewHeight >= 580 && career?.status === 'ACTIVE'";
    expect(page).toContain(`$: desk = Boolean(${size} && !live &&`);
    expect(page).toContain(`$: liveDesk = Boolean(${size} && career.calendar && live &&`);
    expect(page).toContain('fixed={liveFixed}');
  });

  it('no celular em pé a partida também tem tamanho fixo, com os controles embaixo', () => {
    expect(page).toMatch(/\$: livePhone = Boolean\(viewWidth > 0 && viewWidth < 680 && viewHeight >= 500 && [^;]*career\.calendar && live &&/);
    expect(page).toContain('$: liveFixed = liveDesk || livePhone;');
    expect(page).toContain('if (liveFixed) return;');
    const foot = page.slice(page.indexOf('<div class="fone-foot">'), page.indexOf('{:else if phone}', page.indexOf('<div class="fone-foot">')));
    // Um lugar só para o que você aperta: fechar, continuar, a call automática ou a velocidade.
    for (const part of ['over.cta.run', 'continueAfterCall', 'bind:checked={autoCall}', 'skipClutch', 'setSpeed', 'pauseRun', 'simulateRest']) expect(foot).toContain(part);
    expect(page).toContain('.phone.in-match .central { display: flex; flex-direction: column; gap: 6px; height: 100dvh; }');
  });

  it('as colunas dos lados têm a mesma largura: a partida fica no centro da janela', () => {
    const columns = [...page.matchAll(/\.live-cols \{[^}]*grid-template-columns: (\d+)px minmax\(0, 1fr\) (\d+)px/g)];
    expect(columns).toHaveLength(2);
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
    const bar = between(page, '<div class="live-bar">', '<div class="live-cols">');
    expect(bar.match(/live-go"/g)).toHaveLength(2);
    expect(bar).toContain('disabled={!running}');
    expect(page).toContain('(callOutcome && !outcomeOutside) || overInside)}');
    expect(page).toContain('<div class="live-end"><HubNext {...over} cta={livePhone ? null : over.cta} alt={livePhone ? null : over.alt} dock={false} /></div>');
  });
});

describe('SeriesViewer de tamanho fixo', () => {
  it('é opção de quem usa: online, sandbox e Dinastia seguem com o layout de sempre', () => {
    expect(viewer).toContain('export let fixed = false;');
    for (const user of ['src/lib/components/DynastyCircuit.svelte', 'src/routes/online/+page.svelte', 'src/routes/+page.svelte', 'src/routes/sandbox/+page.svelte']) {
      const text = source(user);
      for (const tag of text.match(/<SeriesViewer[\s\S]*?>/g) ?? []) expect(tag, user).not.toMatch(/\bfixed\b/);
    }
    expect(viewer).toContain('.moment-slot,.strip-slot,.stage-slot{display:contents}');
  });

  it('o mapa não some quando a série acaba e cada parte tem a altura marcada', () => {
    expect(viewer).toContain('{#if fixed || (displayStarted && !displayFinished && currentMap && currentMapScore)}');
    expect(viewer).toContain('grid-template-rows:var(--fx-score) 18px var(--fx-moment) minmax(0,1fr)');
    expect(viewer).toContain('overflow:hidden auto;container:lance / size');
    expect(viewer).toMatch(/\.fixed \.strip-slot :global\(\.round-card\)\{position:absolute/);
  });
});
