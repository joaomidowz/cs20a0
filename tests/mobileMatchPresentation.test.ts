import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('mobile match presentation contract', () => {
  it('opens round inspection through the shared accessible sheet', () => {
    const strip = source('src/lib/components/RoundStrip.svelte');
    const feed = source('src/lib/components/RoundFeed.svelte');
    const sheet = source('src/lib/components/RoundDetailSheet.svelte');

    expect(strip).toContain('onInspect');
    expect(feed).toContain('mobile-round-summary');
    expect(feed).toContain('onInspect');
    expect(sheet).toContain('aria-modal="true"');
    expect(sheet).toContain('round-sheet-backdrop');
    expect(sheet).toContain('env(safe-area-inset-bottom)');
  });

  it('keeps both viewers dense and maps readable on phones', () => {
    const series = source('src/lib/components/SeriesViewer.svelte');
    const sandbox = source('src/lib/components/SandboxSeriesViewer.svelte');

    for (const viewer of [series, sandbox]) {
      expect(viewer).toContain('RoundDetailSheet');
      expect(viewer).toContain('grid-template-columns:repeat(3,minmax(0,1fr))');
      expect(viewer).not.toContain('@media(max-width:400px){.decided-map-list{grid-template-columns:1fr}}');
    }
  });

  it('does not render locked speed controls to whoever does not control them', () => {
    const online = source('src/routes/online/+page.svelte');
    const offline = source('src/routes/+page.svelte');
    const sandbox = source('src/routes/sandbox/+page.svelte');

    // Fila e convidado: o modo e a velocidade aparecem escritos na faixa; os botões só existem para o host da sala.
    expect(online).toContain("{@const hostControls = isHost && snapshot.origin !== 'queue'}");
    expect(online).toContain("state={hostControls ? '' : snapshot.origin === 'queue'");
    for (const setting of ['simulationMode', 'simulationSpeed']) {
      expect(online).toMatch(new RegExp(`\\{#if hostControls\\}\\s*<SegmentedControl value=\\{snapshot\\?\\.config\\.${setting}`));
      expect(online.match(new RegExp(`configureSimulation\\(\\{ ${setting}:`, 'g'))).toHaveLength(1);
    }
    expect(online).not.toContain('disabled={!isHost} options=');
    expect(offline).toContain('<MatchFrame');
    expect(online).toContain('<MatchFrame');
    expect(sandbox).toContain('compact-match-controls');
  });

  it('stacks mobile controls and keeps every revealed round visible', () => {
    const app = source('src/app.css');
    const frame = source('src/lib/components/live/MatchFrame.svelte');
    const cast = source('src/lib/components/live/LiveCast.svelte');
    const strip = source('src/lib/components/RoundStrip.svelte');

    // Sandbox: os controles empilham. Normal e online: a faixa da partida se divide em linhas em volta do mapa.
    expect(app).toMatch(/\.compact-match-controls\{grid-template-columns:1fr/);
    expect(frame).toContain('grid-template-rows: 40px 44px minmax(0, 1fr) 50px');
    for (const area of ['.strip .tabs { grid-area: 2 / 1; }', '.strip .mode { grid-area: 2 / 2; }']) expect(frame).toContain(area);
    expect(frame).toMatch(/\.strip \.hand \{[^}]*grid-area: 4 \/ 1/);
    // Todo round revelado continua à vista no celular: todas as casas em duas fileiras, sem rolagem para o lado.
    expect(cast).toContain('{#each cells as cell');
    expect(cast).toMatch(/--half: \$\{[^}]*cells\.length \/ 2/);
    expect(cast).toContain('grid-template-columns: repeat(var(--half), minmax(0, 1fr))');
    expect(cast).not.toContain('overflow-x: auto');
    expect(strip).toContain('class:mobile={Boolean(onInspect)}');
    expect(strip).toContain('.round-strip.mobile{display:grid');
    expect(strip).toContain('grid-template-columns:repeat(12,minmax(0,1fr))');
    expect(strip).toContain('@media (max-width:379px)');
    expect(strip).not.toContain('overflow-x:auto');
  });
});
