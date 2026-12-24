// tests/playerCareerMobile.test.ts
// D10: a Carreira no celular. Contrato do código (como em mobileMatchPresentation.test.ts): o botão de Títulos, a aba
// certa da sala de troféus e as regras de CSS que tiram o corte a 375px e 320px. A conferência de verdade é no
// navegador (plano 2026-11-09-carreira-08, "Como conferir no navegador").
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const PAGE = 'src/routes/player-career/+page.svelte';
/** As peças da Central do jogador (o hub entre campeonatos mora nelas; a página só monta os dados). */
const hub = (name: string) => source(`src/lib/components/career/${name}`);
/** O último bloco de celular do <style> da página: vem depois das regras base, então é ele que vale no celular. */
const lastPhoneBlock = (text: string) => text.slice(text.lastIndexOf('@media (max-width: 680px) {'), text.lastIndexOf('</style>'));

describe('botão de Títulos (D10)', () => {
  it('abre a sala de troféus numa aba escolhida: Títulos pelo trilho, Prêmios pelo "Ver Top 20"', () => {
    const page = source(PAGE);
    expect(page).toMatch(/function openTrophies\(tab: RoomTab = 'titulos'\) \{\s*roomTab = tab;/);
    expect(page).not.toContain('on:click={openTrophies}');
    expect(page).not.toContain("roomTab = 'premios'; openTrophies()");
    expect(page.match(/openTrophies\('premios'\)/g)).toHaveLength(2);
  });

  it('mora na aba Carreira com o número, o que tem na estante e um botão com texto', () => {
    const page = source(PAGE);
    expect(page).toContain("key: 'titulos', label: 'Títulos', value: String(shelfNow.total)");
    expect(page).toContain("action: { label: 'Abrir sala de troféus', run: () => openTrophies() }");
    expect(hub('HubTabs.svelte')).toContain('<button type="button" class="cx-link" on:click={row.action.run}>{row.action.label}</button>');
  });
});

describe('Central do jogador no celular', () => {
  it('o próximo passo vem antes de tudo e tem um botão só; fora da tela, ele aparece preso embaixo', () => {
    const page = source(PAGE);
    expect(page.indexOf('<HubNext {...top}')).toBeLessThan(page.indexOf('{@render you()}'));
    const next = hub('HubNext.svelte');
    expect(next.match(/class="cx-cta main"/g)).toHaveLength(1);
    expect(next).toContain('docked = !entry.isIntersecting && entry.boundingClientRect.top < 0;');
    expect(next).toContain('{#if dock && docked && cta && !cta.disabled}');
    expect(next).toContain('  .dock { display: none; }');
  });

  it('quatro abas no celular, uma parte por vez; no computador elas somem', () => {
    const page = source(PAGE);
    expect(page).toContain('  .hub-nav { display: none; }');
    for (const view of ['eu', 'time', 'treino', 'ano']) expect(page).toContain(`.floor[data-view='${view}'] :is(`);
    expect(page).toContain('$: hubTabbed = Boolean(career && !live && !career.pendingOffers);');
  });

  it('no celular cada parceiro é uma linha e a fala abre embaixo dele, sem cobrir a carta', () => {
    const card = source('src/lib/components/CareerCard.svelte');
    const phone = card.slice(card.lastIndexOf('@media (max-width: 600px) {'));
    expect(phone).toContain('.size-lineup .notice { position: relative; inset: auto; grid-column: 1 / -1;');
    expect(hub('HubSquad.svelte')).toContain('    .five { grid-template-columns: minmax(0, 1fr); gap: 6px; }');
  });

  it('o quinteto fica inteiro à vista: 4 colunas no computador, sem faixa rolando de lado', () => {
    const squad = hub('HubSquad.svelte');
    expect(squad).toContain('.five { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));');
    expect(squad).not.toMatch(/overflow-x|scroll-snap/);
    expect(source('src/lib/components/CareerCard.svelte')).toContain('@container (max-width: 135px) {');
  });

  it('alvos de 44px no toque em toda a Central', () => {
    expect(hub('hub.css')).toMatch(/@media \(max-width: 680px\), \(pointer: coarse\) \{\s*\.cx-btn, \.cx-link \{ min-height: 44px; \}/);
    expect(hub('HubWeek.svelte')).toMatch(/@media \(max-width: 680px\), \(pointer: coarse\) \{\s*\.skills button, \.map \{ min-height: 44px; \}/);
    expect(hub('HubCalendar.svelte')).toMatch(/@media \(max-width: 680px\), \(pointer: coarse\) \{ \.pace button \{ min-height: 44px; \} \}/);
    expect(hub('HubTabs.svelte')).toContain('.tabs button { min-width: 0; min-height: 44px;');
  });

  it('as abas são abas de verdade: papéis, painel ligado e setas do teclado', () => {
    const tabs = hub('HubTabs.svelte');
    for (const part of ['role="tablist"', 'role="tab"', 'role="tabpanel"', 'aria-selected={tab === item.key}', 'tabindex={tab === item.key ? 0 : -1}', "event.key === 'ArrowRight'", "event.key === 'Home'"]) expect(tabs).toContain(part);
  });

  it('a linha do último campeonato quebra e o texto encolhe', () => {
    const report = hub('HubReport.svelte');
    expect(report).toContain('.report { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; min-width: 0;');
    expect(report).toContain('p { display: flex; flex: 1 1 200px; flex-wrap: wrap;');
  });

  it('os rótulos com til e acento não são cortados: nenhum rótulo da Central esconde a altura da linha', () => {
    for (const name of ['HubPlayer.svelte', 'HubTabs.svelte']) {
      const labels = hub(name).match(/^\s*\.(?:ind|rows|guide) dt \{[^}]*\}/gm) ?? [];
      expect(labels.length).toBeGreaterThan(0);
      for (const rule of labels) expect(rule).not.toContain('overflow: hidden');
    }
  });
});

describe('ao vivo sem corte no celular', () => {
  it('a faixa ao vivo quebra linha e o chip do rival encolhe com reticências', () => {
    const block = lastPhoneBlock(source(PAGE));
    expect(block).toContain('.live-strip { flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; padding-block: 6px 12px; }');
    expect(block).toContain('.live-strip strong { flex: 1 0 100%; order: 1; }');
    expect(block).toContain('.rival-chip { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }');
  });

  it('o cartão de mapa deixa o texto encolher (as reticências do "Pick · time" funcionam)', () => {
    expect(source('src/lib/components/SeriesViewer.svelte')).toContain('.decided-map-list article>div{min-width:0}');
  });
});

describe('sala de troféus e tabela de temporadas no celular', () => {
  it('as abas da sala quebram linha e têm 44px de toque no celular', () => {
    const page = source(PAGE);
    expect(page).toContain('.room-tabs { display: flex; flex-wrap: wrap; gap: 4px; border-bottom: 1px solid var(--line); }');
    expect(lastPhoneBlock(page)).toContain('.room-tabs button { display: inline-flex; align-items: center; box-sizing: border-box; min-height: 44px; padding: 0 10px; }');
  });

  it('sem o cabeçalho da tabela (até 760px), Títulos e MVPs ganham rótulo na própria célula', () => {
    const page = source(PAGE);
    expect(page.match(/<span class="st-num" role="cell"><span class="st-cap">Títulos<\/span>/g)).toHaveLength(2);
    expect(page.match(/<span class="st-num" role="cell"><span class="st-cap">MVPs<\/span>/g)).toHaveLength(2);
    expect(page).toContain('  .st-cap { display: none; }');
    expect(page).toContain('    .st-cap { display: inline; color: var(--muted); font: 800 10px/1 var(--body); letter-spacing: .1em; text-transform: uppercase; }');
  });
});

describe('nick longo, modais e grades em 320px', () => {
  it('nick longo quebra no sorteio e na aposentadoria; o título do confirmar cabe', () => {
    const page = source(PAGE);
    // O sorteio usa o topo da Central: o nick entra no título dele.
    expect(hub('HubNext.svelte')).toMatch(/\.title \{[^}]*overflow-wrap: anywhere; \}/);
    expect(page).toContain('.retired-head { min-width: 0; }');
    expect(page).toContain('.retired-head h1 { font-size: clamp(64px, 12vw, 140px); line-height: .8; overflow-wrap: anywhere; }');
    expect(page).toContain('.modal.confirm h2 { font-size: 36px; overflow-wrap: anywhere; }');
    expect(lastPhoneBlock(page)).toContain('.modal.confirm h2 { font-size: 28px; }');
  });

  it('grades com coluna mínima nunca passam da largura da tela', () => {
    const page = source(PAGE);
    for (const column of ['minmax(min(220px, 100%), 1fr)', 'minmax(min(210px, 100%), 1fr)', 'minmax(min(100%, 210px), 1fr)']) expect(page).toContain(column);
    expect(hub('HubTabs.svelte')).toContain('minmax(min(100%, 200px), 1fr)');
    expect(page).not.toMatch(/minmax\((?:260|220|210)px, 1fr\)/);
  });

  it('os números do parceiro no relatório viram linhas até 520px', () => {
    const report = source('src/lib/components/CareerEventReport.svelte');
    expect(report).toContain('.er-mini div { display: grid; gap: 2px; min-width: 0; padding: 4px 6px; border: 1px solid var(--line); background: var(--surface); }');
    expect(report).toContain('    .er-mini { grid-template-columns: minmax(0, 1fr); gap: 2px; }');
  });
});

describe('símbolos de títulos e MVPs na carta de 128px do celular', () => {
  it('a linha de cima da carta cabe na carta e os símbolos quebram em duas linhas quando não cabem', () => {
    expect(source('src/lib/components/CareerCard.svelte')).toContain('.top { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; min-width: 0; }');
    expect(source('src/lib/components/CareerHonors.svelte')).toContain('.honors { display: inline-flex; flex: none; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 3px 6px; box-sizing: border-box; max-width: 100%;');
  });
});

describe('ranking de jogadores da tela Mundo no celular', () => {
  it('o nick não some atrás dos símbolos: a linha respira menos e os símbolos descem quando não cabem', () => {
    const top = source('src/lib/components/CareerHltvTop.svelte');
    expect(top).toContain('.who-top { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 6px; min-width: 0; }');
    expect(top).toContain('    .hltv-list li { grid-template-columns: 24px auto minmax(0, 1fr) 60px; gap: 6px; padding: 6px 4px; }');
  });
});

describe('criação em páginas', () => {
  it('primeiro o jogador, por último as propostas; uma decisão por página, com o botão preso embaixo no celular', () => {
    const start = hub('CareerStart.svelte');
    const labels = [...start.matchAll(/\{ key: '\w+', label: '([^']+)'/g)].map((match) => match[1]);
    expect(labels).toEqual(['Nick', 'País', 'Função', 'Idade', 'Origem', 'Propostas']);
    expect(start).toContain('footer { position: fixed; inset: auto 0 0;');
    expect(source(PAGE)).toContain('<CareerStart bind:nick onRoll={rollNick} onStart={start} />');
  });
});

describe('round decisivo cabe na tela do celular', () => {
  it('a dica de cada call fica atrás de um toque no celular (e no title da call); no computador o botão some', () => {
    const page = source(PAGE);
    expect(page).toContain('let callHints = false;');
    expect(page).toContain('<p class="clutch-ctx" class:hints-only={!clutchCtx}>');
    expect(page).toContain('<button type="button" class="hints-btn" aria-expanded={callHints} aria-controls="clutch-calls" on:click={() => (callHints = !callHints)}>');
    expect(page).toContain('<div class="calls" class:hints-open={callHints} id="clutch-calls">');
    expect(page).toContain('title={RISK[alternative.profile].hint}');
    expect(page).toContain('.hints-btn, .clutch-ctx.hints-only { display: none; }');
    const block = lastPhoneBlock(page);
    expect(block).toContain('.call .risk-hint { display: none; font-size: 12px; line-height: 1.3; }');
    expect(block).toContain('.calls.hints-open .call .risk-hint { display: block; }');
    expect(block).toContain('.clutch-ctx.hints-only { display: flex; }');
    expect(block).toMatch(/\.hints-btn \{ display: inline-flex;[^}]*min-height: 44px;/);
  });

  it('calls com 52px de toque, situação menor e lados com dinheiro numa linha só', () => {
    const block = lastPhoneBlock(source(PAGE));
    expect(block).toContain('.call { grid-template-columns: 72px minmax(0, 1fr); align-content: center; gap: 4px 10px; min-height: 52px; padding: 8px 10px; }');
    expect(block).toContain('.call b { font-size: 18px; line-height: 1; }');
    expect(block).toContain('.clutch-q h2 { font-size: 25px; }');
    expect(block).toContain('.board { grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; padding-bottom: 8px; }');
    expect(block).toContain('.board .label { grid-column: auto; grid-row: auto;');
    expect(block).toContain('.clutch-foot { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }');
  });

  it('no celular o painel encosta embaixo da tela para o placar do mapa ficar à vista', () => {
    const page = source(PAGE);
    expect(page).toContain("const phone = window.matchMedia('(max-width: 680px)').matches && node.offsetHeight < window.innerHeight - 80;");
    expect(page).toContain("node.scrollIntoView({ behavior: 'smooth', block: phone ? 'end' : 'center' });");
  });
});

describe('semana de treino no celular', () => {
  it('uma atividade por linha e as habilidades em 2 colunas: nada espremido', () => {
    const week = hub('HubWeek.svelte');
    const block = week.slice(week.lastIndexOf('@media (max-width: 680px) {'));
    expect(block).toContain('.cards { grid-template-columns: minmax(0, 1fr); gap: 6px; }');
    expect(block).toContain('.skills { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }');
  });

  it('diz quanto falta para +1 de overall e quais cartas contam', () => {
    const week = hub('HubWeek.svelte');
    expect(week).toContain('para +1 de overall');
    expect(week).toContain('{#if climbing && card.effects.trainStep}');
  });

  it('o contato inteiro continua no title da carta', () => {
    expect(hub('HubWeek.svelte')).toContain("${contact ? ` Com ${contact.nick} (${contact.org}).` : ''}");
  });

  it('nenhum texto da Central abaixo de 11px', () => {
    for (const name of ['HubNext.svelte', 'HubReport.svelte', 'HubPlayer.svelte', 'HubSquad.svelte', 'HubWeek.svelte', 'HubTabs.svelte', 'HubCalendar.svelte', 'HubRanking.svelte', 'HubNews.svelte', 'hub.css']) {
      for (const [, size] of hub(name).matchAll(/font(?:-size)?:[^;}]*?([\d.]+)px/g)) expect(Number(size), name).toBeGreaterThanOrEqual(11);
    }
  });
});
