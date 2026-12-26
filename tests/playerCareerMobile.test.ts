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
  it('abre a sala de troféus numa aba escolhida: Títulos pelo trilho, Prêmios pelo Top 20 do fim do ano', () => {
    const page = source(PAGE);
    expect(page).toMatch(/function openTrophies\(tab: RoomTab = 'titulos'\) \{\s*roomTab = tab;/);
    expect(page).not.toContain('on:click={openTrophies}');
    expect(page).not.toContain("roomTab = 'premios'; openTrophies()");
    // Um lugar só: o quadro "Como foi o ano", nas propostas e na virada.
    expect(page.match(/openTrophies\('premios'\)/g)).toHaveLength(1);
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

  it('no celular a Central tem cinco abas e o botão de jogar presos embaixo, uma parte por vez', () => {
    const page = source(PAGE);
    const dock = hub('HubDock.svelte');
    for (const view of ['inicio', 'treino', 'time', 'ano', 'mundo']) expect(dock).toContain(`{ key: '${view}', label: `);
    for (const view of ['inicio', 'treino', 'time', 'ano']) expect(page).toContain(`phoneTab === '${view}'}`);
    expect(dock).toContain("aria-current={view === tab.key ? 'page' : undefined}");
    expect(dock).toContain('padding-bottom: env(safe-area-inset-bottom);');
    expect(page).toContain('{#if !oneScreen && !phoneBar}\n<Navbar');
    // O pé fica embaixo de janelas e do tutorial.
    expect(dock).toMatch(/\.dock \{ position: fixed; inset: auto 0 0; z-index: 40;/);
  });

  it('o coach e a ficha completa ficam à vista, e as dicas dá para desligar', () => {
    const page = source(PAGE);
    expect(page).toContain('<HubCoach coach={coachView} kind="row"');
    expect(hub('HubSquad.svelte')).toContain('<HubCoach {coach} kind="card"');
    expect(hub('HubPlayer.svelte')).toContain('class="cx-btn file"');
    expect(page).toMatch(/role="menuitemcheckbox"[^>]*aria-checked=\{help\.tips\}[^>]*on:click=\{toggleTips\}/);
    expect(page).toContain('tipNow = help.tips && career && coachView');
  });

  it('o tutorial abre uma vez, na primeira temporada, e pular vale em qualquer passo', () => {
    const page = source(PAGE);
    const tour = hub('HubTutorial.svelte');
    expect(page).toContain('hubOpen && !help.tutorialSeen && !tourOpen && career?.seasonNumber === 1');
    expect(tour).toContain("{last ? 'Fechar' : 'Pular tutorial'}");
    expect(tour).toContain("if (event.key === 'Escape')");
    // Cada passo aponta para um pedaço que existe na tela.
    const targets = [...page.matchAll(/target: (?:phone \? 'aba-[a-z]+' : )?'([a-z]+)', title:/g)].map((match) => match[1]);
    expect(targets).toEqual(['carta', 'coach', 'treino', 'metas', 'time', 'ano', 'mundo', 'jogar']);
    const parts = ['HubPlayer', 'HubCoach', 'HubWeek', 'HubGoals', 'HubNext', 'HubDock', 'HubSquad', 'HubSeason', 'HubCalendar'].map((name) => hub(`${name}.svelte`)).join('\n') + page;
    // Ele vem antes da conversa do começo do ano.
    expect(page).toContain('!tourDue && !tourOpen && (career.pendingTalk');
    for (const target of targets) expect(parts).toContain(`data-tour="${target}"`);
  });

  it('no meio do round os fatos ficam em uma linha, para as três escolhas caberem na tela', () => {
    const page = source(PAGE);
    expect(page).toMatch(/\.in-match \.clutch\.inside \.known \{ display: grid; grid-auto-flow: column;/);
    expect(page).toContain('{#if !(livePhone && clutch.cut)}<span>{L(\'Você tem\'');
  });

  it('fim e começo de temporada usam a mesma moldura: uma tela no computador, abas no celular', () => {
    const page = source(PAGE);
    expect(page).toMatch(/\$: desk = Boolean\(viewWidth >= 1240 && viewHeight >= 580 && career\?\.status === 'ACTIVE' && !live && !career\.pendingDraw\?\.length\);/);
    expect(page).toMatch(/\$: phone = Boolean\([^;]*!live && !career\.pendingDraw\?\.length\);/);
    // Uma no fim da temporada e outra, só com as cartas, na janela da proposta no meio do ano.
    expect(page.match(/<HubOffers /g)).toHaveLength(2);
    expect(page.match(/<HubOffers bare /g)).toHaveLength(1);
    expect(page.match(/<HubYear /g)).toHaveLength(1);
    expect(page).not.toMatch(/season-close|offers-panel|season-summary/);
    expect(hub('HubYear.svelte')).toContain('contain: size;');
  });

  it('no celular cada parceiro é uma linha e a fala abre embaixo dele, sem cobrir a carta', () => {
    const card = source('src/lib/components/CareerCard.svelte');
    const phone = card.slice(card.lastIndexOf('@media (max-width: 600px) {'));
    expect(phone).toContain('.size-lineup .notice { position: relative; inset: auto; grid-column: 1 / -1;');
    expect(hub('HubSquad.svelte')).toContain('    .squad:not(.phone) .five { grid-template-columns: minmax(0, 1fr); gap: 6px; }');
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
    for (const column of ['minmax(min(220px, 100%), 1fr)', 'minmax(min(210px, 100%), 1fr)']) expect(page).toContain(column);
    for (const column of ['minmax(min(100%, 200px), 1fr)', 'minmax(min(100%, 250px), 1fr)']) expect(hub('HubOffers.svelte')).toContain(column);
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
  it('antes da escolha a tela só mostra fatos: nenhuma seta, nenhum motivo, nada que diga qual é a melhor', () => {
    const page = source(PAGE);
    const start = page.indexOf('{#snippet callPanel()}');
    const panel = page.slice(start, page.indexOf('{/snippet}', start));
    expect(panel).toContain('{#each clutch.known as fact (fact.label)}');
    expect(panel).toContain('{say(PLAY_TYPE[clutch.options[index].type], $game.language)}');
    expect(panel).not.toMatch(/reasons|\.fit|<svg|coach\.right/);
    // O coach só aparece quando falou na pausa.
    expect(panel).toContain('{#if clutch.coach && coachView}');
    expect(lastPhoneBlock(page)).toContain('.known div { flex: 1 0 auto; gap: 2px; padding: 0 5px; }');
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
    expect(week).toContain('climbing && !done ? overallPromise(career, card) : null');
    expect(week).toContain('countsForOverall(card)');
  });

  it('os quadradinhos do próximo +1 não somem quando o teto do ano chega, nem com recado ou cansaço', () => {
    const week = hub('HubWeek.svelte');
    // Só o máximo da carreira e a idade em que o treino só segura ficam sem eles.
    expect(week).toContain("$: steps = !outlook || outlook.stage === 'maximo' || outlook.stage === 'segura' ||");
    expect(week).toContain('{#if steps}{@render squares()}<b class="count">{steps.done} de {steps.need} para +1</b>{/if}{@render said()}');
    expect(week).toContain("<b>Próximo +1 em {career.year + 1}, sem lesão{outlook.streakOpens ? `, ou já com ${STREAK_EVENTS} semis seguidas` : ''}.</b> Guardado: {steps.done} de {steps.need}.");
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

describe('toda ação é botão', () => {
  it('nenhuma ação da Carreira é só texto sublinhado', () => {
    const names = ['hub.css', 'HubCoach', 'HubNext', 'HubNextPhone', 'HubPlaybook', 'HubReport', 'HubRivals', 'HubSquad', 'HubTabs', 'HubTutorial', 'HubYear'];
    for (const name of names) expect(hub(name === 'hub.css' ? name : `${name}.svelte`), name).not.toContain('underline');
    expect(hub('HubNext.svelte')).not.toContain('border-color: transparent');
    expect(hub('HubGoals.svelte')).toContain('.pair .go { padding: 9px 14px; border: 1px solid var(--accent);');
    for (const path of [PAGE, 'src/lib/components/CareerWorld.svelte']) expect(source(path), path).not.toContain('underline');
  });
});

describe('abas do celular com informação em cada linha', () => {
  it('o cartaz mostra a chave por força, com o seu time e quem está na frente', () => {
    const next = hub('HubNextPhone.svelte');
    expect(next).toContain('{#each strength.bars as bar}<i class:mine={bar.mine}');
    expect(next).toContain("{strength.rank === 1 ? 'Quem ameaça' : 'Para bater'}");
    expect(source(PAGE)).toContain('<HubNextPhone team={{ orgId: career.orgId');
  });

  it('cada habilidade do treino traz o seu número e as metas não são cortadas', () => {
    expect(source(PAGE)).toContain('<HubWeek {career} {outlook} levels={myPlayer}');
    expect(hub('HubWeek.svelte')).toContain('{#if phone && levels}');
    expect(hub('HubGoals.svelte')).not.toMatch(/\.pair span \{[^}]*nowrap/);
  });

  it('no time o nick fica embaixo do overall e nunca em cima do rosto', () => {
    const card = source('src/lib/components/CareerCard.svelte');
    expect(card).toContain('.size-tile .top, .size-tile .id { justify-self: start; max-width: calc(100% - 74px);');
    expect(hub('HubSquad.svelte')).toContain('.phone .five { grid-template-columns: minmax(0, 1fr);');
  });

  it('o ranking de jogadores só é calculado com a aba Mundo aberta', () => {
    expect(source(PAGE)).toContain("$: worldNow = career && phone && phoneTab === 'mundo' ? worldFacts(career) : null;");
  });
});
