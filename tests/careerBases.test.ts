// tests/careerBases.test.ts
// Bases, empréstimos e intocáveis: a base alimenta o time de cima, o empréstimo dura um ano e o time é montado em volta de
// até três nomes. O save antigo só entra na regra na temporada seguinte.
import { describe, expect, it } from 'vitest';
import { memberNick } from '../src/lib/game/playerCareer/data';
import { teamTags, yourCore, youAreCore } from '../src/lib/game/playerCareer/core';
import { createPlayerCareer, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { ensureSquad, registerWorldGates } from '../src/lib/game/playerCareer/squad';
import { sceneFor } from '../src/lib/game/playerCareer/startScene';
import { CORE_LIMIT, coreNicksIn, loansIn, worldHistory, worldRosterIn } from '../src/lib/game/playerCareer/world';

const YEARS = [1, 2, 3, 4];
const nicks = (seed: string, season: number, orgId: string) => worldRosterIn(seed, season, orgId).map((member) => memberNick(member));
const create = (seed: string) => createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed });

describe('bases, empréstimos e intocáveis', () => {
  const state = create('bases-a');
  registerWorldGates(state);
  const { seed } = state;

  it('syph0 começa emprestado pela Spirit Academy na Nemiga', () => {
    expect(loansIn(seed, 1)).toMatchObject([{ nick: 'syph0', academyId: 'spirit-academy-2026', toId: 'nemiga-gaming-2026' }]);
    expect(teamTags(state, 'nemiga-gaming-2026').find((entry) => entry.nick === 'syph0')).toMatchObject({ tag: 'Emprestado', text: 'É da Spirit Academy e joga aqui até o fim do ano.' });
  });

  it('ZywOo e apEX, KSCERATO e yuurih começam intocáveis', () => {
    expect(coreNicksIn(seed, 1, 'vitality-2026')).toEqual(expect.arrayContaining(['ZywOo', 'apEX']));
    expect(coreNicksIn(seed, 1, 'furia-2026')).toEqual(expect.arrayContaining(['KSCERATO', 'yuurih']));
  });

  it('no máximo três por time, só nos dois níveis de cima, e quem é intocável segue no time o ano inteiro', () => {
    for (const season of YEARS) for (const org of sceneFor(seed, season).orgs) {
      const core = coreNicksIn(seed, season, org.id);
      expect(core.length).toBeLessThanOrEqual(CORE_LIMIT[org.level] ?? 0);
      const five = nicks(seed, season, org.id);
      for (const nick of core) expect(five).toContain(nick);
    }
  });

  it('todo time com cinco e ninguém em dois lugares; o emprestado joga onde diz e some da lista no ano seguinte', () => {
    for (const season of YEARS) {
      const seen = new Set<string>();
      for (const org of sceneFor(seed, season).orgs) {
        const five = nicks(seed, season, org.id);
        expect(five).toHaveLength(5);
        for (const nick of five) { expect(seen.has(nick.toLowerCase())).toBe(false); seen.add(nick.toLowerCase()); }
      }
      for (const loan of loansIn(seed, season)) {
        expect(nicks(seed, season, loan.toId)).toContain(loan.nick);
        if (season < 4) expect(loansIn(seed, season + 1).some((next) => next.key === loan.key)).toBe(false);
      }
    }
  });

  it('alguém sobe da base em quatro anos', () => {
    expect(YEARS.flatMap((season) => worldHistory(seed, season).benchMoves.filter((move) => move.kind === 'academyUp')).length).toBeGreaterThan(3);
  });

  it('save antigo: o ano aberto fica igual e a regra só vale no próximo', () => {
    const old = create('bases-old');
    delete old.basesFrom;
    registerWorldGates(old);
    const before = sceneFor(old.seed, 1).orgs.map((org) => nicks(old.seed, 1, org.id).join());
    const opened = ensureSquad({ ...old, orgId: 'furia-2026' });
    expect(opened.basesFrom).toBe(2);
    expect(sceneFor(old.seed, 1).orgs.map((org) => nicks(old.seed, 1, org.id).join())).toEqual(before);
    expect(coreNicksIn(old.seed, 1, 'vitality-2026')).toEqual([]);
    expect(loansIn(old.seed, 1)).toEqual([]);
    expect(yourCore(opened)).toBeNull();
  });

  it('você vira intocável com dois anos de casa, entre os melhores e com o coach', () => {
    const base = { ...state, orgId: 'furia-2026', seasonNumber: 2, overall: 99, history: [{ seasonNumber: 1, orgId: 'furia-2026', tournaments: [] }] } as unknown as PlayerCareerState;
    registerWorldGates(base);
    expect(teamTags(base, base.orgId).length).toBeLessThanOrEqual(4);
    const trust = (coachTrust: number) => ({ ...base, life: { ...(base.life ?? {}), coachTrust } }) as PlayerCareerState;
    expect(youAreCore(trust(80))).toBe(true);
    expect(youAreCore(trust(20))).toBe(false);
    expect(youAreCore({ ...trust(80), history: [] })).toBe(false);
  });
});
