// tests/playerCareerRealPlayers.test.ts
// "Reais + inventado só no Tier C" (escolha do dono, 2026-12): do Tier B para cima (níveis 0 a 3) só joga gente real, em
// toda temporada até a 12. Inventado nasce no Tier C e até lá não sobe, não é trocado nem contratado para cima; da 13 em
// diante pode subir (dono, 2026-12-24). Idade e país que não se
// conhecem ficam marcados como estimativa. Save antigo termina a temporada dele no mundo em que começou.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  isAgeEstimated, memberBirthYear, memberBornFor, memberCatalogOverall, memberCountryIn, memberNick, REAL_ONLY_LEVEL, sceneOrgById, sceneOrgs, type SceneRosterMember
} from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, seatToTake, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import {
  benchIn, freeAgentsIn, headlineRetirements, isInvented, registerBenchStart, registerContractStart, registerPromotedOrgs, registerRealScene, registerWorldRules,
  INVENTED_RISE_SEASON, risingProspects, yearOfSeason, sceneWorld, seatMovesOf
} from '../src/lib/game/playerCareer/world';
import { legacyScene, sceneFor } from '../src/lib/game/playerCareer/startScene';
import { addReserve, ensureSquad, isWorldFreeAgent, kickMate, matesOf, realArrival, recruitFreeAgent, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { runCircuitJob } from '../src/lib/game/playerCareer/circuitJob';
import { cardInfoFor, scoutPlayers } from '../src/lib/game/playerCareer/scout';

const SEEDS = ['reais-1', 'reais-2', 'reais-3', 'reais-4', 'reais-5', 'reais-6'];
const SEASONS = 12;
/** As travas de uma carreira nova (createPlayerCareer): banco, contratos e regras desde a 2ª temporada, cena nova desde a 1ª. */
const newCareer = (seed: string) => {
  registerBenchStart(seed, 2);
  registerContractStart(seed, 2);
  registerWorldRules(seed, 2);
  registerRealScene(seed, 1);
};
const line = (member: SceneRosterMember) => `${memberNick(member)}@${member.overall ?? memberCatalogOverall(member) ?? '-'}`;
/** Impressão digital do mundo de uma temporada: elencos, banco, sem time, trocas, aposentadorias e contratos. */
function digest(seed: string, season: number): string {
  const world = sceneWorld(seed, season);
  const parts: string[] = [];
  for (const [id, roster] of world.rosters) parts.push(`${id}=${roster.map(line).join(',')}`);
  for (const [id, entries] of world.benches) if (entries.length) parts.push(`b:${id}=${entries.map((entry) => `${line(entry.member)}/${entry.since}`).join(',')}`);
  parts.push(`fa=${world.freeAgents.map((entry) => `${line(entry.member)}/${entry.since}/${entry.level}`).join(',')}`);
  parts.push(`tr=${world.transfers.map((move) => `${move.nick}>${move.toId}<${move.swappedNick}`).join(',')}`);
  parts.push(`rt=${world.retirements.map((move) => `${move.nick}:${move.age}:${move.replacement}`).join(',')}`);
  parts.push(`mv=${world.benchMoves.map((move) => `${move.kind}:${move.nick}`).join(',')}`);
  parts.push(`ct=${[...world.contracts].map(([key, contract]) => `${key}:${contract.until}`).join(',')}`);
  return createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
}

describe('só gente real do Tier B para cima', () => {
  it('6 carreiras × 12 temporadas: 0 inventado nos níveis 0 a 3, 5 por time e ninguém em dois elencos', () => {
    const failures: string[] = [];
    let invented = 0;
    for (const seed of SEEDS) {
      newCareer(seed);
      for (let season = 1; season <= SEASONS; season += 1) {
        const { rosters } = sceneWorld(seed, season);
        expect(rosters.size).toBe(sceneOrgs.length);
        const seen = new Set<string>();
        for (const org of sceneOrgs) {
          const roster = rosters.get(org.id)!;
          if (roster.length !== 5) failures.push(`${seed}/${season} ${org.name}: ${roster.length} jogadores`);
          for (const member of roster) {
            const nick = member.nick.toLowerCase();
            if (seen.has(nick)) failures.push(`${seed}/${season} ${member.nick} em dois times`);
            seen.add(nick);
            if (!isInvented(member)) continue;
            invented += 1;
            if (org.level <= REAL_ONLY_LEVEL) failures.push(`${seed}/${season} ${org.name} (nível ${org.level}): ${member.nick} é inventado`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
    expect(invented).toBeGreaterThan(0); // o Tier C segue completando com inventado
  }, 60_000);

  it('inventado não sobe, não é trocado nem contratado para cima, e não aparece entre as promessas', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      newCareer(seed);
      for (let season = 2; season <= SEASONS; season += 1) {
        const world = sceneWorld(seed, season);
        const made = new Set([...world.rosters.values()].flat().filter(isInvented).map((member) => memberNick(member)));
        const above = (orgId: string | null) => orgId !== null && sceneOrgById.get(orgId)!.level <= REAL_ONLY_LEVEL;
        for (const move of world.transfers) if (above(move.toId)) expect(made.has(move.nick), `${seed}/${season} ${move.nick}`).toBe(false);
        for (const move of world.benchMoves) if (above(move.orgId)) expect(made.has(move.nick), `${seed}/${season} ${move.nick}`).toBe(false);
        for (const org of sceneOrgs.filter((entry) => entry.level <= REAL_ONLY_LEVEL)) expect(benchIn(seed, season, org.id).some((entry) => isInvented(entry.member))).toBe(false);
        for (const kid of risingProspects(seed, season, 40)) expect(made.has(kid.nick), kid.nick).toBe(false);
      }
    }
  }, 60_000);

  it('da temporada 13 em diante o inventado do Tier C sobe aos poucos, e o topo não envelhece nem despenca', () => {
    expect(INVENTED_RISE_SEASON).toBe(SEASONS + 1);
    const top = sceneOrgs.filter((org) => org.level === 0);
    const share = new Map<number, number[]>();
    for (const seed of SEEDS.slice(0, 4)) {
      newCareer(seed);
      const bornAbove = new Set<string>();
      for (let season = SEASONS; season <= 24; season += 1) {
        const { rosters } = sceneWorld(seed, season);
        const before = new Set([...sceneWorld(seed, season - 1).rosters.values()].flat().map((member) => member.nick));
        const known = new Set([...before, ...freeAgentsIn(seed, season - 1).map((entry) => entry.member.nick), ...sceneOrgs.flatMap((org) => benchIn(seed, season - 1, org.id).map((entry) => entry.member.nick))]);
        for (const org of sceneOrgs) {
          expect(rosters.get(org.id), `${org.name} ${season}`).toHaveLength(5);
          if (org.level <= 1) for (const member of rosters.get(org.id)!) if (isInvented(member) && !known.has(member.nick)) bornAbove.add(member.nick);
        }
        const nicks = [...rosters.values()].flat().map((member) => member.nick.toLowerCase());
        expect(new Set(nicks).size, `${seed} ${season}`).toBe(nicks.length);
        const elite = top.flatMap((org) => rosters.get(org.id)!);
        share.set(season, [...(share.get(season) ?? []), elite.filter(isInvented).length / elite.length]);
        expect(elite.reduce((sum, member) => sum + (yearOfSeason(season) - memberBornFor(member)!), 0) / elite.length, `idade ${seed} ${season}`).toBeLessThan(36);
        expect(elite.reduce((sum, member) => sum + member.overall!, 0) / elite.length, `força ${seed} ${season}`).toBeGreaterThan(77);
      }
      // Nasce no Tier C e sobe: ninguém inventado estreia no Tier S ou A (a corrente de uma virada passa por baixo).
      expect(bornAbove.size, `${seed}: ${[...bornAbove].join(', ')}`).toBe(0);
    }
    const mean = (season: number) => share.get(season)!.reduce((sum, value) => sum + value, 0) / share.get(season)!.length;
    expect(mean(12)).toBe(0);
    expect(mean(14)).toBeLessThan(0.25);
    expect(mean(20)).toBeGreaterThan(0.25);
  }, 60_000);

  it('a vaga que você toma não empurra inventado para cima', () => {
    for (const [index, id] of ['furia-2026', 'falcons-2026', 'fnatic-2026', 'imperial-esports-2026'].entries()) {
      const seed = `reais-vaga-${index}`;
      const base = createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'awper', seed });
      const state: PlayerCareerState = { ...base, orgId: id, pendingDraw: null, drawDone: true, seatsTaken: [{ ...seatToTake(sceneOrgById.get(id)!, 'awper'), season: 1 }] };
      registerCareerWorld(state);
      for (const move of seatMovesOf(seed)) expect(sceneOrgById.get(move.toId)!.level).toBeLessThanOrEqual(4);
      for (const mate of matesOf(state)) expect(sceneWorld(seed, 1).rosters.get(id)!.some((member) => isInvented(member) && member.nick === mate.player.nickname)).toBe(false);
    }
  });

  it('a mesma seed dá o mesmo mundo, e o time que você subiu do Tier C só joga com gente real dali em diante', () => {
    const seed = 'reais-det';
    newCareer(seed);
    const first = [2, 6, 12].map((season) => digest(seed, season));
    registerBenchStart(seed, 9); // esquece os mundos guardados e recomeça do zero
    newCareer(seed);
    expect([2, 6, 12].map((season) => digest(seed, season))).toEqual(first);
    const team = sceneOrgs.find((org) => org.level === 4 && sceneWorld(seed, 3).rosters.get(org.id)!.some(isInvented) && sceneWorld(seed, 4).rosters.get(org.id)!.some(isInvented))!;
    const before = [1, 2, 3].map((season) => digest(seed, season));
    registerPromotedOrgs(seed, { [team.id]: 4 });
    expect([1, 2, 3].map((season) => digest(seed, season))).toEqual(before);
    for (let season = 4; season <= 8; season += 1) expect(sceneWorld(seed, season).rosters.get(team.id)!.filter(isInvented), `temporada ${season}`).toEqual([]);
    registerPromotedOrgs(seed, {});
  });
});

describe('o seu elenco também busca gente real', () => {
  const at = (id: string, seed: string): PlayerCareerState => {
    const base = createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed });
    const state = startSeason({ ...base, orgId: id, pendingDraw: null, drawDone: true, seatsTaken: [{ ...seatToTake(sceneOrgById.get(id)!, 'rifler'), season: 1 }] });
    registerCareerWorld(state);
    return state;
  };
  it('o reserva que chega é um real sem time quando há um da função e do nível; ele sai do mercado do mundo', () => {
    let real = 0;
    for (let index = 0; index < 12; index += 1) {
      const state = at('imperial-esports-2026', `reais-reserva-${index}`);
      const { state: next } = addReserve(state, 'stand-in');
      const reserve = next.squadPlan!.reserve!;
      if (reserve.fromWorld === undefined) continue;
      real += 1;
      expect(freeAgentsIn(state.seed, 1).some((entry) => memberNick(entry.member) === reserve.nick)).toBe(true);
      registerCareerWorld(next);
      for (const roster of sceneWorld(next.seed, 2).rosters.values()) expect(roster.some((member) => memberNick(member) === reserve.nick)).toBe(false);
    }
    expect(real).toBeGreaterThan(0);
  });

  it('quem chega no lugar de quem saiu a seu pedido é real quando há um; a busca respeita função e nível', () => {
    const state = at('fnatic-2026', 'reais-troca');
    const arrival = realArrival(state, 'rifler', 70);
    if (arrival) {
      expect(arrival.role).toBe('rifler');
      expect(Math.abs(arrival.overall - 70)).toBeLessThanOrEqual(4);
    }
    let kicked = 0;
    for (let index = 0; index < 20 && !kicked; index += 1) {
      const career = { ...at('fnatic-2026', `reais-kick-${index}`), reputation: 95, fame: 60000 };
      const result = kickMate(career, matesOf(career)[0].player.id);
      kicked = result.state.careerMembers?.length ?? 0;
      if (kicked && result.state.careerMembers![0].fromWorld !== undefined) expect(freeAgentsIn(career.seed, 1).some((entry) => memberNick(entry.member) === result.state.careerMembers![0].nick)).toBe(true);
    }
    expect(kicked).toBeGreaterThan(0);
  });

  it('time do Tier B para cima não chama inventado sem time; time do Tier C pode', () => {
    const seed = 'reais-chama';
    newCareer(seed);
    let season = 2;
    let made: string | undefined;
    for (; season <= 12 && !made; season += 1) made = freeAgentsIn(seed, season).map((entry) => entry.member).filter(isInvented).map(memberNick)[0];
    if (!made) return; // nesta seed nenhum inventado ficou sem time
    season -= 1;
    const base = { ...createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed }), pendingDraw: null, drawDone: true, seatsTaken: [], seasonNumber: season, year: 2025 + season };
    const tierC = sceneOrgs.find((org) => org.level === 4)!.id;
    expect(isWorldFreeAgent({ ...base, orgId: 'imperial-esports-2026' }, made)).toBe(false);
    expect(recruitFreeAgent({ ...base, orgId: 'imperial-esports-2026' }, made)).toMatchObject({ accepted: false, line: '' });
    expect(isWorldFreeAgent({ ...base, orgId: tierC }, made)).toBe(true);
  });
});

describe('estimativa nunca vira fato', () => {
  const members = sceneOrgs.flatMap((org) => org.roster.map((member) => ({ org, member })));

  it('idade e país estimados ficam em campos próprios; nascimento e país reais nunca são os estimados', () => {
    const aged = members.filter(({ member }) => member.birthGuess !== undefined);
    expect(aged.length).toBeGreaterThan(500);
    for (const { member } of aged) {
      expect(member.birthDate, member.nick).toBeNull();
      expect(memberBirthYear(member) === member.birthGuess && !isAgeEstimated(member), member.nick).toBe(false);
      expect(isAgeEstimated(member), member.nick).toBe(true);
      expect(memberBornFor(member)).not.toBeNull();
    }
    for (const { member } of members.filter((entry) => entry.member.countryGuess !== undefined)) expect(member.country, member.nick).toBeNull();
    // Todo real tem uma idade para a conta (senão nunca envelhece nem se aposenta).
    expect(members.filter(({ member }) => !isInvented(member) && memberBornFor(member) === null).map(({ member }) => member.nick)).toEqual([]);
  });

  it('a carta e o olheiro dizem "estimativa" e não dão a idade como certa', () => {
    const unknown = (member: SceneRosterMember) => isAgeEstimated(member) && member.countryGuess !== undefined && !member.coverOf;
    const org = sceneOrgs.find((entry) => entry.level === 3 && entry.roster.filter(unknown).length >= 3)!;
    const member = org.roster.find(unknown)!;
    const state = { ...createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed: 'reais-carta' }), pendingDraw: null, drawDone: true, seatsTaken: [], orgId: 'furia-2026' };
    registerCareerWorld(state);
    const hit = scoutPlayers(state, memberNick(member)).find((entry) => entry.nick === memberNick(member))!;
    expect(hit.orgName).toBe(org.name);
    expect(hit.age).toBeNull();
    expect(hit.note).toContain('Idade estimada');
    expect(memberCountryIn(member, org)).toBe(member.countryGuess);
    // Na carta de um parceiro: a idade vai para `ageEstimate`, com "cerca de" na frase, e o país sai como provável.
    const mine: PlayerCareerState = { ...state, orgId: org.id };
    const guessed = new Set(org.roster.filter(unknown).map(memberNick));
    const mate = matesOf(mine).find((entry) => guessed.has(entry.player.nickname ?? ''))!;
    const card = cardInfoFor(mine, org.id)(mate.player);
    expect(card).toMatchObject({ age: null, countryEstimated: true });
    expect(card.ageEstimate).toBeGreaterThan(14);
    expect(card.detail).toContain('(estimativa)');
    expect(card.detail).toContain('(país provável)');
  });

  it('aposentadoria com idade estimada não vira manchete', () => {
    for (const seed of SEEDS.slice(0, 2)) for (let season = 2; season <= 6; season += 1) expect(headlineRetirements(seed, season, 40).some((move) => move.ageEstimated)).toBe(false);
  });

  it('Falcons: karrigan e kyousuke cobrem a vaga (à venda), nunca como contratação, e NiKo é o IGL', () => {
    const falcons = sceneOrgById.get('falcons-2026')!;
    expect(falcons.roster.map((member) => member.nick)).toEqual(['NiKo', 'TeSeS', 'm0NESY', 'kyousuke', 'karrigan']);
    expect(falcons.roster[0].roles[0]).toBe('igl');
    const state = { ...createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed: 'reais-falcons' }), pendingDraw: null, drawDone: true, seatsTaken: [], orgId: 'furia-2026' };
    registerCareerWorld(state);
    expect(scoutPlayers(state, 'karrigan').find((hit) => hit.nick === 'karrigan')!.note).toContain('lista de transferências');
    // Quem está à venda é o primeiro a sair: na virada para 2027 os dois não seguem titulares lá na maioria das carreiras.
    let stayed = 0;
    for (const seed of SEEDS) {
      newCareer(seed);
      stayed += sceneWorld(seed, 2).rosters.get('falcons-2026')!.filter((member) => ['karrigan', 'kyousuke'].includes(member.nick)).length;
    }
    expect(stayed).toBeLessThanOrEqual(SEEDS.length / 2);
  });
});

describe('save antigo', () => {
  /** Mundo de novembro medido no código de antes desta mudança: as temporadas já jogadas têm de sair idênticas. */
  const GOLDEN: Record<string, { gates: [bench: number, contracts: number, rules: number]; worlds: string[] }> = {
    'save-antigo-1': { gates: [2, 2, 2], worlds: ['ee33f0f5692aefbd', '13d81f326f23c69c', '476e0e71532bbce8', '31fac7b43b98c341', 'bedd4b73dfe0e7f1', '218a3153295bdcfa', '1af2affeaa1e0dd7', '250e01bc4682dbeb'] },
    'save-antigo-4': { gates: [4, 5, 6], worlds: ['439b9c6613e36f39', 'c904d3a6d5ffe593', '487dabe84faf9479', '9e0723cc43d92084', '7e88a06496ffc80d', '7e433809a01feac9', '3225f40218f31af2', 'c14667268b54d756'] }
  };

  it('até a virada para a cena nova o mundo é idêntico ao de antes; dali em diante, só gente real', () => {
    for (const [seed, { gates, worlds }] of Object.entries(GOLDEN)) {
      registerBenchStart(seed, gates[0]);
      registerContractStart(seed, gates[1]);
      registerWorldRules(seed, gates[2]);
      registerRealScene(seed, 99);
      expect(worlds.map((_, index) => digest(seed, index + 1)), seed).toEqual(worlds);
      registerRealScene(seed, 5);
      expect([1, 2, 3, 4].map((season) => digest(seed, season)), seed).toEqual(worlds.slice(0, 4));
      for (let season = 5; season <= 9; season += 1) {
        const { rosters } = sceneWorld(seed, season);
        for (const org of sceneOrgs) {
          expect(rosters.get(org.id), `${org.name} ${season}`).toHaveLength(5);
          if (org.level <= REAL_ONLY_LEVEL) expect(rosters.get(org.id)!.filter(isInvented), `${org.name} ${season}`).toEqual([]);
        }
        const nicks = [...rosters.values()].flat().map((member) => member.nick.toLowerCase());
        expect(new Set(nicks).size, `${seed} ${season}`).toBe(nicks.length);
      }
    }
  }, 60_000);

  it('abrir um save de antes liga a cena nova na temporada seguinte, sem mexer no time, no nível nem nos parceiros', () => {
    for (const id of ['furia-2026', 'virtus-pro-2026', 'red-canids-academy-2026']) {
      const seed = `reais-velho-${id}`;
      const { realSceneFrom: _new, ...base } = createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed });
      const old: PlayerCareerState = { ...base, orgId: id, seasonNumber: 3, year: 2028, pendingDraw: null, drawDone: true, seatsTaken: [] };
      const opened = ensureSquad(JSON.parse(JSON.stringify(old)) as PlayerCareerState);
      registerCareerWorld(opened);
      expect(opened.realSceneFrom).toBe(4);
      expect(opened.orgId).toBe(id);
      expect(sceneFor(seed, 3).orgs).toBe(legacyScene().orgs);
      const before = legacyScene().get(id)!.level;
      expect(opened.orgLevels?.[id] ?? before).toBe(before);
      expect(matesOf(opened)).toHaveLength(4);
      // Recarregar de novo não muda nada.
      expect(ensureSquad(JSON.parse(JSON.stringify(opened)) as PlayerCareerState)).toEqual(opened);
    }
  });

  it('carreira nova já nasce na cena nova', () => {
    expect(createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed: 'reais-nova' }).realSceneFrom).toBe(1);
  });

  it('o Worker do circuito registra as travas do save (o mundo dele é o da página)', () => {
    const seed = 'reais-worker';
    const { realSceneFrom: _new, ...base } = createPlayerCareer({ nick: 'eu', country: 'Brazil', role: 'rifler', seed });
    const state: PlayerCareerState = { ...base, orgId: 'furia-2026', seasonNumber: 3, year: 2028, pendingDraw: null, drawDone: true, seatsTaken: [], realSceneFrom: 4 };
    registerCareerWorld(state);
    const page = digest(seed, 3);
    registerRealScene(seed, undefined);
    registerBenchStart(seed, undefined);
    expect(digest(seed, 3)).not.toBe(page);
    runCircuitJob({ id: 1, state, known: [], keys: [] }, () => {});
    expect(digest(seed, 3)).toBe(page);
  });
});
