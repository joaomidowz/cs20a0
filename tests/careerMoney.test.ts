import { describe, expect, it } from 'vitest';
import { momentNow } from '../src/lib/game/playerCareer/arena';
import { yearSalary } from '../src/lib/game/playerCareer/contracts';
import { acceptOffer, createPlayerCareer, recordEventResult, startSeason, type CareerOffer, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { eventGains, settleEvent } from '../src/lib/game/playerCareer/eventClose';
import { agentReady, askChance, askOffer, buy, buyViews, BUYS, canAsk, comfortOf, fireAgent, hasSetup, hireAgent, settleFamily } from '../src/lib/game/playerCareer/money';
import { AGENT_CUT, payday, STICKERS, walletOf, type AgentKind } from '../src/lib/game/playerCareer/purse';
import { agentsCalling, agentsFor, seeAgents, settleAgent } from '../src/lib/game/playerCareer/agents';

const base = (patch: Partial<PlayerCareerState> = {}): PlayerCareerState => ({
  ...startSeason({ ...createPlayerCareer({ nick: 'Bolso', country: 'BR', role: 'rifler', seed: 'dinheiro' } as never), pendingDraw: null, orgId: 'furia-2026', overall: 84 } as PlayerCareerState), money: 500000, ...patch
});
const result = (placement: string, patch: Partial<TournamentResult> = {}) => ({ name: 'Teste', tier: 'Major', placement, rating: 1.1, overallDelta: 0, ...patch }) as TournamentResult;
const offer = (patch: Partial<CareerOffer> = {}): CareerOffer => ({ orgId: 'mibr-2026', orgName: 'MIBR', orgLevel: 2, salaryUsd: 10000, years: 2, ...patch });

describe('dinheiro', () => {
  it('compra desconta do caixa, anota no extrato e não mexe no overall', () => {
    const state = base();
    for (const key of ['setup', 'fisio', 'apartamento', 'casa'] as const) {
      const done = buy(state, key).state;
      expect(done.money).toBe(500000 - BUYS[key].usd);
      expect(done.overall).toBe(state.overall);
      expect(walletOf(done).log!.at(-1)!.usd).toBe(-BUYS[key].usd);
      expect(buyViews(done).find((item) => item.key === key)!.owned).toBeTruthy();
      expect(buy(done, key).state).toBe(done);
    }
    expect(hasSetup(buy(state, 'setup').state)).toBe(true);
    expect(comfortOf(buy(buy(state, 'fisio').state, 'apartamento').state)).toBe(5);
    expect(buy(base({ money: 10 }), 'setup').state.money).toBe(10);
  });

  it('apartamento só vale no time em que você alugou', () => {
    expect(comfortOf({ ...buy(base(), 'apartamento').state, orgId: 'mibr-2026' })).toBe(0);
  });

  it('a família só vale no campeonato comprado, e a arena rende mais', () => {
    const state = base({ wallet: { family: { season: 1, index: 4 } }, morale: 50 });
    expect(settleFamily(state, 3, result('Campeão')).state).toBe(state);
    const arena = settleFamily(state, 4, result('Semis'));
    const early = settleFamily(state, 4, result('Fase suíça'));
    expect(arena.state.morale).toBe(56);
    expect(early.state.morale).toBe(52);
    expect(walletOf(arena.state).family).toBeUndefined();
  });

  it('save antigo recebe o prêmio cheio; carreira nova divide com o clube', () => {
    const entry = { tier: 'S', format: 'swiss' } as never;
    // Ano normal (até 12 campeonatos). No ano cheio o clube fica com 15% a mais, em qualquer carreira (purse.ts PACKED_CUT).
    const normal = { vrsFrom: 99 };
    expect(payday(base({ ...normal, wallet: undefined }), entry, result('Campeão'), 10000)).toMatchObject({ club: 0, prize: 10000 });
    expect(payday(base(normal), entry, result('Campeão'), 10000)).toMatchObject({ club: 2000, prize: 8000 });
    expect(payday(base({ wallet: undefined }), entry, result('Campeão'), 10000)).toMatchObject({ club: 1500, prize: 8500 });
    expect(walletOf(createPlayerCareer({ nick: 'x', country: 'BR', role: 'rifler', seed: 'a' } as never)).split).toBe(true);
  });

  it('adesivo só em Major jogado, e campanha melhor paga mais', () => {
    const major = { tier: 'Major', format: 'major' } as never;
    const order = ['Stage 1', 'Stage 2', 'Fase suíça', 'Quartas', 'Semis', 'Vice', 'Campeão'].map((place) => payday(base(), major, result(place), 0).sticker);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.at(-1)).toBe(STICKERS['Campeão']);
    expect(payday(base(), major, result('Campeão', { benched: true }), 0).sticker).toBe(0);
    expect(payday(base(), { tier: 'S' } as never, result('Campeão'), 0).sticker).toBe(0);
  });

  it('a tela do fim soma o mesmo que entra no caixa', () => {
    const state = base({ wallet: { split: true, agent: { kind: 'midia', since: 1 } }, fame: 80000 });
    const index = state.calendar!.find((entry) => entry.status === 'UPCOMING' && entry.kind !== 'qualifier')!.index;
    const entry = state.calendar![index];
    const end = result('Campeão', { name: entry.name, tier: entry.tier });
    const before = state.money!;
    const paid = recordEventResult(state, index, end).money! - before;
    expect(paid).toBeGreaterThan(0);
    const keys = eventGains(state, index, end).map((gain) => gain.key);
    expect(keys).toContain('patrocinio');
    expect(settleEvent(state, index, end).state.money! - before).toBe(paid);
  });
});

describe('contraproposta', () => {
  it('pedir nunca piora nem some com a proposta, e só dá para pedir uma vez', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 60; i += 1) for (const kind of ['salario', 'multa', 'bonus', 'curto'] as const) {
      const state = base({ seed: `n${i}`, pendingOffers: [offer()] });
      const done = askOffer(state, 'mibr-2026', kind);
      const [after] = done.pendingOffers!;
      seen.add(`${kind}:${after.talk!.got}`);
      expect(after.salaryUsd).toBeGreaterThanOrEqual(10000);
      expect(canAsk(after)).toBe(false);
      expect(askOffer(done, 'mibr-2026', 'salario')).toBe(done);
      expect(askOffer(state, 'mibr-2026', kind)).toEqual(done);
    }
    for (const kind of ['salario', 'multa', 'bonus']) for (const got of ['sim', 'meio', 'nao']) expect(seen).toContain(`${kind}:${got}`);
    expect(seen).not.toContain('curto:meio');
  });

  it('o que foi negociado vai para o contrato', () => {
    const state = base({ pendingOffers: [offer({ bonusUsd: 5000, buyoutCut: 0.4 })] });
    const plain = acceptOffer(base({ pendingOffers: [offer()] }), 'mibr-2026').contract!;
    const contract = acceptOffer(state, 'mibr-2026').contract!;
    expect(contract.bonusUsd).toBe(5000);
    expect(contract.buyoutUsd).toBeLessThan(plain.buyoutUsd);
    expect(contract.agentCut).toBeUndefined();
  });
});

describe('empresário', () => {
  it('cada um chega de um jeito, avisa uma vez e continua disponível', () => {
    expect(agentsFor(base({ orgId: 'lan-house', fame: 90000 }))).toEqual([]);
    const state = base({ fame: 12000 });
    expect(agentsFor(state)).toEqual(expect.arrayContaining(['amigo', 'festas', 'enrolado']));
    expect(agentsFor(state)).not.toContain('tubarao');
    expect(hireAgent(state, 'tubarao').state).toBe(state);
    expect(agentsCalling(state).length).toBeGreaterThan(0);
    const seen = seeAgents(state);
    expect(agentsCalling(seen)).toEqual([]);
    expect(seeAgents(seen)).toBe(seen);
    expect(agentsFor({ ...seen, fame: 0 })).toContain('festas');
  });

  it('dispensar pode sempre, contratar outro só no ano que vem', () => {
    const hired = hireAgent(base({ fame: 50000 }), 'festas').state;
    const fired = fireAgent(hired).state;
    expect(walletOf(fired).agent).toBeUndefined();
    expect(hireAgent(fired, 'calmo').state).toBe(fired);
    expect(hireAgent({ ...fired, seasonNumber: fired.seasonNumber + 1 }, 'calmo').state.wallet?.agent?.kind).toBe('calmo');
    const old = base({ fame: 50000, wallet: { agent: { kind: 'midia', since: 1 } } });
    expect(hireAgent(old, 'calmo').state).toBe(old);
  });

  it('o arriscado às vezes ajuda e às vezes atrapalha, sem mudar ao recarregar nem mexer no overall', () => {
    const notes = (kind: AgentKind) => Array.from({ length: 60 }, (_, index) => {
      const state = base({ fame: 50000, wallet: { agent: { kind, since: 1 } } });
      const once = settleAgent(state, index, result('Quartas'));
      expect(settleAgent(state, index, result('Quartas'))).toEqual(once);
      expect(once.state.overall).toBe(state.overall);
      return once.note ?? '';
    });
    for (const [kind, good, bad] of [['enrolado', 'patrocínio', 'esqueceu'], ['festas', 'patrocínio', 'três eventos']] as const) {
      const all = notes(kind);
      expect(all.some((note) => note.includes(good))).toBe(true);
      expect(all.some((note) => note.includes(bad))).toBe(true);
      expect(all.some((note) => !note)).toBe(true);
    }
    expect(notes('tubarao').some((note) => note.includes('coach'))).toBe(true);
    expect(settleAgent(base({ money: 0, wallet: { agent: { kind: 'enrolado', since: 1 } } }), 1, result('Quartas')).state.money).toBeGreaterThanOrEqual(0);
  });

  it('o tubarão consegue mais, mas um não baixa a proposta', () => {
    const talks = Array.from({ length: 60 }, (_, index) => {
      const state = base({ seed: `mesa-${index}`, pendingOffers: [offer()], wallet: { agent: { kind: 'tubarao', since: 1 } } });
      return askOffer(state, 'mibr-2026', 'multa').pendingOffers![0];
    });
    const no = talks.filter((item) => item.talk!.got === 'nao');
    expect(no.length).toBeGreaterThan(0);
    expect(no.every((item) => item.salaryUsd === 9200)).toBe(true);
    expect(talks.filter((item) => item.talk!.got !== 'nao').every((item) => item.salaryUsd === 10000)).toBe(true);
  });

  it('só aparece para quem é conhecido, troca uma vez por ano e cobra só em contrato novo', () => {
    expect(agentReady(base({ orgId: 'lan-house', fame: 90000 }))).toBe(false);
    const state = base({ fame: 50000, pendingOffers: [offer()] });
    const hired = hireAgent(state, 'calmo').state;
    expect(hireAgent(hired, 'midia').state).toBe(hired);
    expect(askChance(hired, 'multa')).toBeGreaterThan(askChance(state, 'multa'));
    const contract = acceptOffer(hired, 'mibr-2026').contract!;
    expect(contract.agentCut).toBe(AGENT_CUT);
    expect(yearSalary(contract, contract.from)).toBe(Math.round(contract.salaryUsd * 12 * (1 - AGENT_CUT)));
    expect(hired.contract).toBe(state.contract);
  });
});

it('sem mesa de partida não há momento, com ou sem setup', () => {
  expect(momentNow({ phase: 'finished' } as never, null, 'x', undefined, false, true)).toBeNull();
});
