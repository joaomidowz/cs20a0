// tests/playerCareerOrgLife.test.ts
// Organizações vivas (parte 4): o time que briga por título repõe quem para com alguém do nível dele, quem sobe e quem cai
// de tier na virada, as organizações que acabam e o que acontece quando é a sua.
import { describe, expect, it } from 'vitest';
import { yearSalary } from '../src/lib/game/playerCareer/contracts';
import { guaranteedUntil, memberCatalogOverall, memberNick, memberRoles, sceneOrgById, sceneOrgs, type SceneOrg, type SceneRosterMember } from '../src/lib/game/playerCareer/data';
import { diaryRng, type DiaryEntry } from '../src/lib/game/playerCareer/diary';
import { acceptMove, answerMeeting, canLeaveCrisis, createPlayerCareer, crisisLine, declineMove, foldedOffers, MEETING_TRUST, startSeason, type ClubCrisis, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { lifeOf } from '../src/lib/game/playerCareer/life';
import { nextOrgTiers, orgFates } from '../src/lib/game/playerCareer/orgLife';
import { badgeOf } from '../src/lib/game/playerCareer/shirts';
import { ensureSquad, registerWorldGates } from '../src/lib/game/playerCareer/squad';
import { orgIdByName, sceneFor, teamNameOf } from '../src/lib/game/playerCareer/startScene';
import { CONTENDERS, sceneWorld, yearOfSeason } from '../src/lib/game/playerCareer/world';

const SEEDS = Array.from({ length: 10 }, (_, index) => `org-${index}`);
const fresh = (seed: string) => createPlayerCareer({ seed, nick: 'zz', country: 'Brazil', role: 'rifler' });
const powerOf = (member: SceneRosterMember, org: SceneOrg) => member.overall ?? memberCatalogOverall(member) ?? org.power ?? 70;

/** As vagas de aposentado nos times mais fortes da temporada anterior: quanto o time perdeu em cada uma. */
function holes(state: PlayerCareerState): number[] {
  registerWorldGates(state);
  const lost: number[] = [];
  for (let season = 2; season <= 8; season += 1) {
    const was = sceneWorld(state.seed, season - 1);
    const now = sceneWorld(state.seed, season);
    const { orgs } = sceneFor(state.seed, season);
    const average = (org: SceneOrg) => { const roster = was.rosters.get(org.id) ?? []; return roster.reduce((sum, member) => sum + powerOf(member, org), 0) / Math.max(1, roster.length); };
    for (const org of [...orgs].sort((a, b) => average(b) - average(a)).slice(0, CONTENDERS)) for (const entry of now.retirements.filter((one) => one.orgName === org.name)) {
      const before = was.rosters.get(org.id)!.find((member) => memberNick(member) === entry.nick);
      const after = now.rosters.get(org.id)!.find((member) => memberNick(member) === entry.replacement);
      if (!before || !after) continue; // o substituto já trocou de time na mesma virada
      expect(memberRoles(after)[0], `${state.seed} ${season} ${entry.nick}`).toBe(memberRoles(before)[0]);
      lost.push(powerOf(before, org) - powerOf(after, org));
    }
  }
  return lost;
}
const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;

describe('time que briga por título repõe no nível dele', () => {
  it('perde bem menos força quando um titular para do que na regra antiga', () => {
    const now = SEEDS.flatMap((seed) => holes(fresh(seed)));
    const before = SEEDS.flatMap((seed) => { const { orgLifeFrom: _off, ...old } = fresh(seed); return holes(old); });
    expect(now.length).toBeGreaterThan(15);
    expect(mean(now)).toBeLessThan(mean(before) - 2);
  }, 30_000);

  it('ninguém fica em dois times e o mesmo save dá o mesmo mundo', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      registerWorldGates(fresh(seed));
      const first = JSON.stringify([...sceneWorld(seed, 6).rosters]);
      const { orgLifeFrom: _off, ...old } = fresh(seed);
      registerWorldGates(old);
      sceneWorld(seed, 6);
      registerWorldGates(fresh(seed));
      expect(JSON.stringify([...sceneWorld(seed, 6).rosters])).toBe(first);
      const twice = (season: number) => { const seen = new Map<string, number>(); for (const roster of sceneWorld(seed, season).rosters.values()) for (const member of roster) if (!member.generated) seen.set(member.nick.toLowerCase(), (seen.get(member.nick.toLowerCase()) ?? 0) + 1); return [...seen.values()].filter((count) => count > 1).length; };
      expect(twice(6)).toBeLessThanOrEqual(twice(1));
    }
  }, 30_000);

  it('carreira nova começa na 2ª temporada; save antigo, na próxima', () => {
    const { orgLifeFrom: _off, ...old } = fresh('org-save');
    expect(fresh('org-save').orgLifeFrom).toBe(2);
    expect(ensureSquad({ ...old, seasonNumber: 3, year: 2028 } as PlayerCareerState).orgLifeFrom).toBe(4);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Sobe e desce de tier na virada.

const ordered = (seed: string, season = 1) => [...sceneFor(seed, season).orgs].sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
describe('quem sobe e quem cai de tier', () => {
  const state = fresh('org-tier');
  registerWorldGates(state);
  const base = ordered(state.seed);
  const count = (levels: Record<string, number>) => { const total = new Map<number, number>(); for (const org of base) { const level = levels[org.id] ?? org.level; total.set(level, (total.get(level) ?? 0) + 1); } return JSON.stringify([...total].sort()); };

  it('com cada um no seu lugar ninguém muda', () => {
    expect(nextOrgTiers(state, base.map((org) => org.id), null)).toEqual({});
  });

  it('o pior do Tier A troca com o melhor do Tier B, e a conta por nível não muda', () => {
    const order = base.map((org) => org.id);
    const down = base.filter((org) => org.level === 2).at(-1)!.id;
    const up = base.filter((org) => org.level === 3)[0].id;
    // O do Tier A termina lá embaixo e o do Tier B termina no meio dos melhores.
    const moved = order.filter((id) => id !== down && id !== up);
    moved.splice(20, 0, up);
    moved.splice(110, 0, down);
    const levels = nextOrgTiers(state, moved, null);
    expect(levels[up]).toBe(2);
    expect(levels[down]).toBeGreaterThan(2);
    expect(count(levels)).toBe(count({}));
  });

  it('um degrau curto no ranking não muda o tier', () => {
    const order = base.map((org) => org.id);
    const last = base.filter((org) => org.level === 2).length + base.filter((org) => org.level < 2).length;
    [order[last - 1], order[last]] = [order[last], order[last - 1]];
    expect(nextOrgTiers(state, order, null)).toEqual({});
  });

  it('save antigo, sem a trava, segue sem mudar', () => {
    const { orgLifeFrom: _off, ...old } = state;
    registerWorldGates(old as PlayerCareerState);
    expect(sceneFor(state.seed, 3).orgs.map((org) => org.level)).toEqual(sceneFor(state.seed, 1).orgs.map((org) => org.level));
    registerWorldGates(state);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// As organizações que acabam: o sorteio de um mês, com um ranking montado aqui.

const base = createPlayerCareer({ seed: 'org-fim', nick: 'zz', country: 'Brazil', role: 'rifler' });
const YOURS = 'mibr-2026';
function live(seed: string, years: number, options: { order?: string[]; champion?: string; log?: DiaryEntry[]; crisis?: ClubCrisis['stage'] } = {}) {
  let state: PlayerCareerState = { ...base, seed, orgId: YOURS, pendingDraw: null };
  registerWorldGates(state);
  const log: DiaryEntry[] = [...(options.log ?? [])];
  const order = options.order ?? ordered(seed).map((org) => org.id);
  const rank = new Map(order.map((id, index) => [id, index + 1]));
  for (let season = 1; season <= years; season += 1) for (let month = 1; month <= 12; month += 1) {
    state = { ...state, seasonNumber: season, calendar: [{ status: 'UPCOMING' }] as never, clubCrisis: options.crisis ? { orgId: YOURS, stage: options.crisis, season, month: 1 } : null };
    orgFates({ state, season, month, at: season * 12 + month, log, order, mine: YOURS, rank: (id) => rank.get(id) ?? 999, rng: (topic) => diaryRng(seed, season, month, topic), add: (entry) => { log.push({ s: season, m: month, ...entry }); } }, () => false);
  }
  return log;
}
const at = (entry: DiaryEntry) => entry.s * 12 + entry.m;
const LOGS = Array.from({ length: 24 }, (_, index) => live(`fim-${index}`, 6));

describe('organizações que acabam', () => {
  it('ninguém acaba sem aviso, e todo elenco sem dono é resolvido', () => {
    for (const log of LOGS) for (const entry of log.filter((one) => one.k === 'acaba')) {
      if (!entry.f) expect(log.some((one) => one.k === 'crise' && one.o === entry.o && at(one) < at(entry)), `${entry.o} ${entry.s}/${entry.m}`).toBe(true);
      if (entry.s < 6 || entry.m < 12) expect(log.some((one) => (one.k === 'compra' || one.k === 'desfaz') && one.o === entry.o && at(one) > at(entry)) || entry.s === 6, `${entry.o} ${entry.s}/${entry.m}`).toBe(true);
    }
  });

  it('acabam de 2 a 6 por ano em média, nunca na primeira temporada', () => {
    const ended = LOGS.flatMap((log) => log.filter((entry) => entry.k === 'acaba' && !entry.f));
    expect(ended.every((entry) => entry.s >= 2)).toBe(true);
    const perYear = ended.length / (LOGS.length * 5);
    expect(perYear).toBeGreaterThan(2);
    expect(perYear).toBeLessThan(6);
  });

  it('gigante no topo, elenco com contrato garantido e time de base não acabam', () => {
    for (const log of LOGS) for (const entry of log.filter((one) => one.k === 'crise')) {
      const org = sceneOrgById.get(entry.o!)!;
      expect(org.level, org.name).toBeGreaterThan(1);
      expect(org.name).not.toMatch(/academy|female/i);
      expect((guaranteedUntil(org.id) ?? 0) >= yearOfSeason(entry.s), org.name).toBe(false);
    }
  });

  it('gigante só entra em risco fora do Tier A, ou quase caindo por dois anos seguidos', () => {
    const giant = 'ninjas-in-pyjamas-2026';
    const rest = ordered('gig').map((org) => org.id).filter((id) => id !== giant);
    const placed = (rank: number) => [...rest.slice(0, rank - 1), giant, ...rest.slice(rank - 1)];
    const risks = (rank: number, years: number) => Array.from({ length: 20 }, (_, index) => live(`gig-${index}`, years, { order: placed(rank) }).filter((entry) => entry.k === 'crise' && entry.o === giant));
    expect(risks(30, 5).flat()).toHaveLength(0);
    const near = risks(50, 5).flat();
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((entry) => entry.m === 12 && entry.s >= 2)).toBe(true);
    expect(risks(80, 2).flat().length).toBeGreaterThan(0);
  });

  it('nome novo é inventado: não é o de nenhum time da cena, nem repete na carreira', () => {
    const real = new Set(sceneOrgs.map((org) => org.name.toLowerCase()));
    for (const log of LOGS) {
      const born = log.filter((entry) => (entry.k === 'compra' || entry.k === 'desfaz') && !entry.f).map((entry) => entry.w!.toLowerCase());
      expect(born.filter((name) => real.has(name))).toEqual([]);
      expect(new Set(born).size).toBe(born.length);
    }
  });

  it('o seu clube só acaba depois da reunião', () => {
    const risk: DiaryEntry[] = [{ s: 2, m: 1, k: 'crise', o: YOURS }];
    const ended = (crisis?: ClubCrisis['stage']) => Array.from({ length: 20 }, (_, index) => live(`meu-${index}`, 2, { log: [...risk], crisis }).filter((entry) => entry.k === 'acaba' && entry.o === YOURS)).flat();
    expect(ended('boato')).toHaveLength(0);
    const after = ended('ficou');
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((entry) => entry.m <= 9)).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// O nome, o escudo e o elenco de cada vaga.

describe('a vaga troca de camisa', () => {
  const seed = 'org-camisa';
  const orgId = 'heroic-2026';
  const start: PlayerCareerState = { ...fresh(seed), orgId: YOURS, pendingDraw: null };
  const with_ = (log: DiaryEntry[]) => registerWorldGates({ ...start, seasonNumber: 4, diary: { since: 13, last: 48, log } } as unknown as PlayerCareerState);

  it('cada mês tem o nome dele e o escudo novo não é o antigo', () => {
    with_([{ s: 2, m: 4, k: 'acaba', o: orgId, w: 'ex-HEROIC' }, { s: 2, m: 7, k: 'compra', o: orgId, w: 'Falkholt' }]);
    expect(teamNameOf(orgId, { seed, season: 2, month: 3 })).toBe('HEROIC');
    expect(teamNameOf(orgId, { seed, season: 2, month: 6 })).toBe('ex-HEROIC');
    expect(teamNameOf(orgId, { seed, season: 2, month: 9 })).toBe('Falkholt');
    expect(teamNameOf(orgId)).toBe('Falkholt');
    expect(badgeOf('Falkholt')).toBeNull();
    expect(badgeOf('FURIA')).toBeUndefined();
    expect(orgIdByName('Falkholt')).toBe(orgId);
  });

  it('elenco vendido segue igual; elenco desfeito vai para o mercado e a vaga ganha outros cinco', () => {
    with_([]);
    const natural = sceneWorld(seed, 3).rosters.get(orgId)!.map(memberNick);
    const before = sceneWorld(seed, 2).rosters.get(orgId)!.map(memberNick);
    with_([{ s: 2, m: 4, k: 'acaba', o: orgId, w: 'ex-HEROIC' }, { s: 2, m: 12, k: 'compra', o: orgId, w: 'Falkholt' }]);
    expect(sceneWorld(seed, 3).rosters.get(orgId)!.map(memberNick)).toEqual(natural);
    with_([{ s: 2, m: 4, k: 'acaba', o: orgId, w: 'ex-HEROIC' }, { s: 2, m: 12, k: 'desfaz', o: orgId, w: 'Falkholt' }]);
    const after = sceneWorld(seed, 3).rosters.get(orgId)!.map(memberNick);
    expect(after).toHaveLength(5);
    expect(after.filter((nick) => before.includes(nick)).length).toBeLessThanOrEqual(2);
    expect(sceneWorld(seed, 2).rosters.get(orgId)!.map(memberNick)).toEqual(before);
    with_([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Quando é o seu time.

describe('o seu clube em crise', () => {
  const started = () => { const career = startSeason({ ...fresh('org-voce'), overall: 72, truePotential: 80, orgId: YOURS, pendingDraw: null, drawDone: true }); return { ...career, contract: { orgId: YOURS, until: 2, salaryUsd: 5000, buyoutUsd: 90_000, years: 2 } } as unknown as PlayerCareerState; };
  const crisis = (stage: ClubCrisis['stage'], month = 4): ClubCrisis => ({ orgId: YOURS, stage, season: 1, month });

  it('ficar aproxima o elenco e o coach; pedir para sair traz o agente, sem multa', () => {
    const state = { ...started(), clubCrisis: crisis('reuniao') };
    const stay = answerMeeting(state, 'fica');
    expect(stay.clubCrisis?.stage).toBe('ficou');
    expect(lifeOf(stay).coachTrust).toBe(Math.min(100, lifeOf(state).coachTrust + MEETING_TRUST));
    const leave = answerMeeting(state, 'sai');
    expect(leave.pendingMove?.kind).toBe('request');
    expect(leave.pendingMove?.offers.every((offer) => !offer.buyoutUsd)).toBe(true);
    expect(answerMeeting(stay, 'sai')).toBe(stay);
  });

  it('quem já trocou de time no ano não sai de novo', () => {
    const state = { ...started(), clubCrisis: crisis('reuniao'), movedSeason: 1 };
    expect(canLeaveCrisis(state)).toBe(false);
    expect(answerMeeting(state, 'sai')).toBe(state);
  });

  it('time acabou: seguir junto corta o salário, aceitar proposta ou ficar livre muda de time', () => {
    const base = started();
    const offers = foldedOffers(base, 'fim:1:5');
    expect(offers.length).toBeGreaterThan(0);
    const state: PlayerCareerState = { ...base, clubCrisis: crisis('ficou', 5), pendingMove: { kind: 'folded', average: 1, offers, reason: '' } };
    const together = declineMove(state);
    expect(together.clubCrisis?.stage).toBe('junto');
    expect(together.orgId).toBe(YOURS);
    expect(yearSalary(together.contract!, 1)).toBe(5 * 5000);
    expect(yearSalary(together.contract!, 2)).toBe(12 * 5000);
    const signed = acceptMove(state, offers[0].orgId);
    expect(signed.orgId).toBe(offers[0].orgId);
    expect(signed.clubCrisis).toBeNull();
    expect(acceptMove(state, 'lan-house').orgId).toBe('lan-house');
  });

  it('a linha do painel some quando não há crise', () => {
    expect(crisisLine(started())).toBeNull();
    expect(crisisLine({ ...started(), clubCrisis: crisis('junto') })?.short).toBe('Sem organização');
    expect(crisisLine({ ...started(), clubCrisis: { ...crisis('junto'), orgId: 'outro' } })).toBeNull();
  });
});
