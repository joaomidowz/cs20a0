// tests/playerCareerHub.test.ts
// A Central do jogador (src/lib/components/career/hubView.ts): o texto de cada indicador tem de dizer o mesmo efeito que
// o motor aplica, e a meta de acesso tem de bater com orgLevelChange.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { calendarWindow, climbGoal, countryPt, placePt, fieldStrength, indicatorsOf, headlinesOf, majorRecapOf, newsOf, rankNeighbours, shortEvent } from '../src/lib/components/career/hubView';
import { orgLevelChange, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { fatiguePenalty, moraleBump } from '../src/lib/game/playerCareer/squad';
import type { RankedTeam } from '../src/lib/game/playerCareer/ranking';
import type { WorldEventRow, WorldEventsView, WorldMoveGroup } from '../src/lib/game/playerCareer/worldView';

const input = { form: 0, mental: 68, mentalPhase: 0, fatigue: 0, morale: 60, moraleShift: 0 };
const pick = (key: string, patch: Partial<typeof input> & { knock?: string } = {}) => indicatorsOf({ ...input, ...patch }).find((item) => item.key === key)!;

describe('os 4 indicadores', () => {
  it('são forma, mental, cansaço e moral, todos com o que muda no próximo jogo', () => {
    const items = indicatorsOf(input);
    expect(items.map((item) => item.label)).toEqual(['Forma', 'Mental', 'Cansaço', 'Moral']);
    for (const item of items) expect(item.meaning.length).toBeGreaterThan(10);
  });

  it('o cansaço promete exatamente o desconto do motor', () => {
    for (let fatigue = 0; fatigue <= 100; fatigue += 5) {
      const cut = fatiguePenalty(fatigue);
      const item = pick('cansaco', { fatigue });
      expect(item.tone === 'bad').toBe(cut > 0);
      if (cut) expect(item.meaning).toContain(`−${cut} de overall`);
      else expect(item.meaning).not.toMatch(/−\d/);
    }
    expect(pick('cansaco', { fatigue: 70 }).meaning).toContain('treino pela metade');
    expect(pick('cansaco', { fatigue: 65 }).meaning).not.toContain('treino');
  });

  it('a moral promete o que ela soma no Mental', () => {
    for (let morale = 0; morale <= 100; morale += 4) {
      const shift = moraleBump(morale);
      const item = pick('moral', { morale, moraleShift: shift });
      expect(item.tone).toBe(shift > 0 ? 'good' : shift < 0 ? 'bad' : 'neutral');
      if (shift) expect(item.meaning).toContain(`${shift > 0 ? '+' : '−'}${Math.abs(shift)} de Mental`);
    }
  });

  it('forma e Mental dizem o sinal e o valor', () => {
    expect(pick('forma', { form: -2, knock: 'Dor no punho' }).meaning).toBe('−2 de overall só no próximo, pela dor no punho.');
    expect(pick('forma', { form: 3 }).value).toBe('+3');
    expect(pick('mental', { mentalPhase: -1 }).tone).toBe('bad');
  });
});

describe('a chave do próximo campeonato', () => {
  const field = [
    { orgId: 'a', name: 'Alfa', overall: 74, isUser: false },
    { orgId: 'me', name: 'Meu', overall: 70, isUser: true },
    { orgId: 'b', name: 'Beta', overall: 66, isUser: false }
  ];
  it('diz a sua posição de força e quem bater', () => {
    const strength = fieldStrength(field)!;
    expect(strength.line).toBe('Vocês são a 2ª força entre 3 times.');
    expect(strength.rival?.name).toBe('Alfa');
    expect(strength.bars.filter((bar) => bar.mine)).toHaveLength(1);
    expect(fieldStrength([field[1], field[2]])!.line).toContain('favoritos');
  });
  it('sem o seu time na chave não inventa posição', () => expect(fieldStrength([field[0], field[2]])).toBeNull());
});

describe('ranking e calendário', () => {
  const ranked = Array.from({ length: 12 }, (_, index): RankedTeam => ({ orgId: `t${index + 1}`, name: `T${index + 1}`, rank: index + 1, points: 100 - index, delta: 0, tier: 'C', level: 4, region: 'sa' }));
  it('mostra os vizinhos do seu time, sem sair das pontas', () => {
    expect(rankNeighbours(ranked, 't6').map((team) => team.rank)).toEqual([4, 5, 6, 7, 8]);
    expect(rankNeighbours(ranked, 't1').map((team) => team.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(rankNeighbours(ranked, 't12').map((team) => team.rank)).toEqual([8, 9, 10, 11, 12]);
  });
  it('a janela do calendário sempre contém o campeonato da vez', () => {
    for (let current = 0; current < 12; current += 1) {
      const { from, to } = calendarWindow(12, current);
      expect(to - from).toBe(7);
      expect(current >= from && current < to).toBe(true);
    }
    expect(calendarWindow(5, 0)).toEqual({ from: 0, to: 5 });
  });
});

describe('meta para subir de tier', () => {
  const result = (placement: string, tier: TournamentResult['tier'] = 'C'): TournamentResult => ({ name: 'x', placement, rating: 1, seriesWins: 0, seriesLosses: 0, tier });
  const season = (titles: number, runnerUps: number, total = 10) => [
    ...Array.from({ length: titles }, () => result('Campeão')), ...Array.from({ length: runnerUps }, () => result('Vice')),
    ...Array.from({ length: total - titles - runnerUps }, () => result('Semis'))
  ];
  it('bate com a regra do motor', () => {
    expect(climbGoal(4, [], 10)!.text).toBe('3 títulos, ou 2 títulos e 5 finais.');
    expect(orgLevelChange(4, season(3, 0))).toBe(3);
    expect(orgLevelChange(4, season(2, 3))).toBe(3);
    expect(orgLevelChange(4, season(2, 2))).toBe(4);
    expect(climbGoal(3, [], 10)!.text).toBe('3 títulos e 5 finais.');
    expect(orgLevelChange(3, season(3, 2))).toBe(2);
    expect(orgLevelChange(3, season(3, 1))).toBe(3);
    expect(climbGoal(2, [], 10)!.text).toContain('4 títulos, ou 3 títulos e 5 finais');
    expect(orgLevelChange(2, season(4, 0))).toBe(1);
    expect(orgLevelChange(2, season(3, 2))).toBe(1);
    expect(orgLevelChange(1, [...season(0, 0, 9), result('Vice', 'Major')])).toBe(0);
  });
  it('não existe na lan house nem na Elite', () => {
    expect(climbGoal(5, [], 6)).toBeNull();
    expect(climbGoal(0, [], 10)).toBeNull();
  });
  it('conta títulos e finais já feitos', () => expect(climbGoal(4, season(1, 1, 4), 10)).toMatchObject({ titles: 1, finals: 2, played: 4 }));
});

describe('notícias do mundo', () => {
  const row = (patch: Partial<WorldEventRow>): WorldEventRow => ({ key: 'k', name: 'IEM Cracóvia', tier: 'S', tierLabel: 'Tier S', month: 2, monthLabel: 'Fev', status: 'done', field: '', mine: null, myPlacement: null, champion: null, runnerUp: null, mvp: null, evps: [], ...patch });
  const view = (done: WorldEventRow[], upcoming: WorldEventRow[] = []): WorldEventsView => ({ season: 1, year: 2026, month: 2, done, upcoming, computing: 0 });
  const champion = { orgId: 'furia', name: 'FURIA', mine: false };
  it('campeão com MVP, e nada de quem ainda está calculando', () => {
    const lines = newsOf(view([row({ champion, mvp: { nick: 'molodoy', team: 'FURIA', orgId: 'furia', rating: 1.32, you: false } }), row({ key: 'c', status: 'computing' })]), []);
    expect(lines).toHaveLength(1);
    expect(lines[0].detail).toBe('Campeão do IEM Cracóvia. MVP molodoy, 1.32');
  });
  it('o mercado entra sem empurrar os resultados para fora, e respeita o limite', () => {
    const moves: WorldMoveGroup[] = [{ kind: 'troca', label: 'Trocas', lines: ['a', 'b', 'c'].map((nick) => ({ key: nick, nick, orgId: null, orgName: 'X', detail: 'X → Y', note: '', rank: 1 })) }];
    const lines = newsOf(view(['1', '2', '3', '4', '5', '6'].map((key) => row({ key, champion }))), moves, 5);
    expect(lines).toHaveLength(5);
    expect(lines.filter((line) => line.tag === 'Mercado')).toHaveLength(2);
  });
  it('sem resultado ainda, mostra o que vem aí', () => {
    expect(newsOf(view([], [row({ status: 'upcoming' })]), [])[0].detail).toBe('Tier S, ainda vai rolar');
  });
});

describe('manchetes e resumo do Major', () => {
  const line = (nick: string, patch = {}) => ({ key: nick, nick, orgId: null, orgName: 'X', detail: '', note: '', rank: 1, ...patch });
  it('só o que tem manchete, o mais pesado primeiro, um por nick', () => {
    const moves: WorldMoveGroup[] = [
      { kind: 'troca', label: '', lines: [line('comum'), line('donk', { headline: 'donk troca Spirit por Vitality', weight: 137 })] },
      { kind: 'banco', label: '', lines: [line('rival', { headline: 'rival fica sem time', weight: 280 }), line('donk', { key: 'donk2', headline: 'outra', weight: 90 })] }
    ];
    expect(headlinesOf(moves).map((item) => item.title)).toEqual(['rival fica sem time', 'donk troca Spirit por Vitality']);
  });
  const major = { key: 'm', name: 'IEM Cologne Major', tier: 'Major', tierLabel: 'Major', month: 6, monthLabel: 'Jun', status: 'done', field: '', mine: null, myPlacement: null, champion: { orgId: 'furia', name: 'FURIA', mine: false }, runnerUp: null, mvp: null, evps: [] } as WorldEventRow;
  const seen = (month: number, row = major): WorldEventsView => ({ season: 1, year: 2026, month, done: [row], upcoming: [], computing: 0 });
  it('sai por 2 meses, com o mapa da troca, e espera o campeão', () => {
    expect(majorRecapOf(seen(7), () => ({ out: 'overpass', in: 'cache' }))).toMatchObject({ name: 'IEM Cologne Major 2026', maps: 'Sai Overpass, entra Cache' });
    expect(majorRecapOf(seen(7), () => null)?.maps).toBe('Os 7 mapas continuam');
    expect(majorRecapOf(seen(7), () => undefined)?.maps).toBeNull();
    expect(majorRecapOf(seen(9), () => null)).toBeNull();
    expect(majorRecapOf(seen(7, { ...major, champion: null }), () => null)).toBeNull();
  });
});

describe('país em português', () => {
  it('traduz o nome da coleta só na tela', () => {
    expect(countryPt('Brazil')).toBe('Brasil');
    expect(countryPt('Terra do Nunca')).toBe('Terra do Nunca');
    expect(placePt('Rotterdam, Netherlands')).toBe('Roterdã, Países Baixos');
    expect(placePt('Atlanta, United States')).toBe('Atlanta, EUA');
    expect(placePt('Colônia, Alemanha')).toBe('Colônia, Alemanha');
    expect(placePt('Online / LAN rotativa')).toBe('Online / LAN rotativa');
  });
});

describe('a Central em uma tela', () => {
  it('encurta o nome do campeonato para a linha da temporada, sem perder de qual ele é', () => {
    expect(shortEvent('Intel Extreme Masters Kraków 2026')).toBe('IEM Kraków');
    expect(shortEvent('IEM Cologne Major 2026')).toBe('Cologne Major');
    expect(shortEvent('PGL Major Singapore 2026')).toBe('PGL Major Singapore');
    expect(shortEvent('Intel Extreme Masters Atlanta 2027 · qualificatória América do Norte')).toBe('Qualify IEM Atlanta');
    expect(shortEvent('Liga Gamers Club Série A · Copa 2026')).toBe('Liga GC Série A, Copa');
    expect(shortEvent('Circuito amador da lan house · Etapa 1 2026')).toBe('Etapa 1');
  });

  it('vale no computador em toda fase fora do jogo: semana, propostas e virada do ano', () => {
    const page = readFileSync('src/routes/player-career/+page.svelte', 'utf8');
    expect(page).toContain("viewWidth >= 1240 && viewHeight >= 580 && career?.status === 'ACTIVE' && !live && !career.pendingDraw?.length");
    // A barra do site some só nela, e o que morava nela (idioma, tema, histórico) vai para o menu.
    expect(page).toMatch(/\{#if !oneScreen[^}]*\}\s*<Navbar/);
    expect(page).toContain('$: oneScreen = desk || liveDesk;');
    for (const part of ['<span>Idioma</span>', "'Usar tema claro'", 'href="/changelog"']) expect(page).toContain(part);
    // A ficha e as metas por extenso continuam a um clique.
    expect(page).toContain('onFile={() => (fileOpen = true)}');
    expect(page).toContain('onOpen={() => (goalsOpen = true)}');
  });
});
