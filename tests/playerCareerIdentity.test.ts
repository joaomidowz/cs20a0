// tests/playerCareerIdentity.test.ts
// Identidade dos times (D3): FURIA e paiN continuam brasileiras e time da América do Sul continua sul-americano em
// todos os caminhos de entrada no mundo da carreira.
import { describe, expect, it } from 'vitest';
import { coreCountryOf, identityCounts, keepsIdentity, memberCountryIn, nationFits, orgIdentity, orgNation, sceneOrgById, sceneOrgs, type SceneRosterMember } from '../src/lib/game/playerCareer/data';
import { registerSeats, rosterIn, sceneWorld, seatMovesOf } from '../src/lib/game/playerCareer/world';
import { seatToTake } from '../src/lib/game/playerCareer/engine';

const member = (nick: string, country: string | null): SceneRosterMember => ({ nick, country, birthDate: null, roles: [], catalogBaseId: null, prospect: null });
const swap = (roster: SceneRosterMember[], out: string, incoming: SceneRosterMember) => roster.map((other) => (other.nick === out ? incoming : other));
const furiaLike = [member('a', 'Brazil'), member('b', 'Brazil'), member('c', 'Brazil'), member('d', 'Latvia'), member('e', 'Kazakhstan')];

describe('dados de identidade', () => {
  it('FURIA é brasileira (região SA) e yuurih, KSCERATO e FalleN têm país', () => {
    const furia = sceneOrgById.get('furia-2026')!;
    expect(furia.country).toBe('Brazil');
    expect(furia.region).toBe('sa');
    const countryOf = (nick: string) => furia.roster.find((other) => other.nick.toLowerCase() === nick)?.country;
    expect(['yuurih', 'kscerato', 'fallen'].map(countryOf)).toEqual(['Brazil', 'Brazil', 'Brazil']);
    expect(orgNation(furia.roster)).toBe('Brazil');
  });

  it('o país do time não vira país de jogador no mundo: BORRACHEIROS segue sem país (só a carta usa o do time)', () => {
    const borracheiros = sceneOrgs.find((org) => org.name === 'BORRACHEIROS')!;
    expect(borracheiros.roster.every((other) => other.country === null)).toBe(true);
    expect(memberCountryIn(borracheiros.roster[0], { country: 'Brazil' })).toBe('Brazil');
  });
});

describe('regra de identidade', () => {
  it('a identidade sai do elenco de partida: FURIA e paiN brasileiras, 9z sul-americana sem país único', () => {
    expect(orgIdentity('furia-2026')).toEqual({ nation: 'Brazil', southAmerican: true });
    expect(orgIdentity('pain-2026')).toEqual({ nation: 'Brazil', southAmerican: true });
    expect(orgIdentity('9z-2026')).toEqual({ nation: null, southAmerican: true });
  });

  it('conta o elenco DEPOIS da troca: com 3 brasileiros, sai brasileiro e entra estrangeiro não passa', () => {
    expect(keepsIdentity('furia-2026', furiaLike, swap(furiaLike, 'a', member('x', 'Denmark')))).toBe(false);
    expect(keepsIdentity('furia-2026', furiaLike, swap(furiaLike, 'd', member('x', 'Denmark')))).toBe(true);
    expect(keepsIdentity('furia-2026', furiaLike, swap(furiaLike, 'a', member('x', 'Brazil')))).toBe(true);
  });

  it('jogador sem país conhecido não passa automaticamente', () => {
    expect(keepsIdentity('furia-2026', furiaLike, swap(furiaLike, 'a', member('x', null)))).toBe(false);
    expect(nationFits(furiaLike, null)).toBe(false);
    expect(nationFits(furiaLike, 'Brazil')).toBe(true);
  });

  it('time da região SA aceita qualquer sul-americano, mas não fica com menos de 3', () => {
    const nineZ = [member('a', 'Uruguay'), member('b', 'Uruguay'), member('c', 'Argentina'), member('d', 'Argentina'), member('e', 'Chile')];
    expect(keepsIdentity('9z-2026', nineZ, swap(nineZ, 'a', member('x', 'Brazil')))).toBe(true);
    const three = swap(swap(nineZ, 'a', member('y', 'Denmark')), 'b', member('z', 'France'));
    expect(keepsIdentity('9z-2026', nineZ, three)).toBe(true);
    expect(keepsIdentity('9z-2026', three, swap(three, 'c', member('w', 'Poland')))).toBe(false);
  });

  it('time que começou abaixo de 3 não perde mais ninguém da identidade', () => {
    const academy = [member('a', 'Brazil'), member('b', null), member('c', null), member('d', null), member('e', null)];
    expect(keepsIdentity('pain-gaming-academy-2026', academy, swap(academy, 'a', member('x', null)))).toBe(false);
    expect(keepsIdentity('pain-gaming-academy-2026', academy, swap(academy, 'b', member('x', 'Denmark')))).toBe(true);
    // Quem não tem país na coleta conta pelo estimado (o do núcleo do time), que fica marcado à parte.
    const paiN = sceneOrgById.get('pain-gaming-academy-2026')!.roster;
    expect(paiN.filter((other) => other.country === null).every((other) => other.countryGuess === 'Brazil')).toBe(true);
    expect(identityCounts(orgIdentity('pain-gaming-academy-2026'), paiN).nation).toBe(5);
  });

  it('quem sobe da base vem do país do núcleo; time sul-americano sem núcleo sobe um sul-americano', () => {
    expect(coreCountryOf('furia-2026', furiaLike, 'Latvia')).toBe('Brazil');
    expect(coreCountryOf('9z-2026', sceneOrgById.get('9z-2026')!.roster, 'Denmark')).toBe('Argentina');
    expect(coreCountryOf('9z-2026', sceneOrgById.get('9z-2026')!.roster, 'Chile')).toBe('Chile');
    expect(coreCountryOf('vitality-2026', [], 'Denmark')).toBe('Denmark');
  });
});

describe('o mundo mantém a identidade dos times', () => {
  // Do Tier B para cima só joga gente real: quando não sobra ninguém do país para a vaga, a identidade cede antes da
  // regra (escolha do dono). Medido em 8 carreiras: ninguém perde o núcleo até a temporada 6; na 12ª, uns
  // 11 a 15 dos 101 times do Tier A e B que têm núcleo já o perderam (por carreira).
  it('8 carreiras: até a temporada 6 todo time mantém o núcleo (3+ do país, 3+ sul-americanos na região SA)', () => {
    const failures: string[] = [];
    for (let index = 0; index < 8; index += 1) {
      for (let season = 2; season <= 6; season += 1) {
        const rosters = sceneWorld(`identity-${index}`, season).rosters;
        for (const org of sceneOrgs) {
          const identity = orgIdentity(org.id);
          const counts = identityCounts(identity, rosters.get(org.id) ?? []);
          if (identity.nation && counts.nation < 3) failures.push(`${org.name} ${index}/${season}: menos de 3 de ${identity.nation}`);
          if (identity.southAmerican && counts.southAmerican < Math.min(3, identityCounts(identity, org.roster).southAmerican)) failures.push(`${org.name} ${index}/${season}: perdeu sul-americanos`);
        }
      }
    }
    expect(failures).toEqual([]);
  }, 60000);

  it('times brasileiros e sul-americanos do Tier S e do Tier A mantêm o núcleo até a temporada 12', () => {
    const failures: string[] = [];
    const teams = sceneOrgs.filter((org) => org.level <= 2 && orgIdentity(org.id).southAmerican);
    expect(teams.map((org) => org.id)).toEqual(expect.arrayContaining(['furia-2026', 'legacy-2026', 'mibr-2026']));
    for (let index = 0; index < 8; index += 1) {
      const rosters = sceneWorld(`identity-${index}`, 12).rosters;
      for (const org of teams) {
        const identity = orgIdentity(org.id);
        const counts = identityCounts(identity, rosters.get(org.id) ?? []);
        if (counts.southAmerican < 3 || (identity.nation && counts.nation < 3)) failures.push(`${org.name} ${index}: ${JSON.stringify(counts)}`);
      }
    }
    expect(failures).toEqual([]);
  }, 60000);

  it('pc-sim1: a paiN e a FURIA chegam à temporada 12 com 3+ brasileiros', () => {
    for (let season = 1; season <= 12; season += 1) {
      const rosters = sceneWorld('pc-sim1', season).rosters;
      for (const id of ['pain-2026', 'furia-2026']) expect(identityCounts(orgIdentity(id), rosters.get(id)!).nation, `${id} ${season}`).toBeGreaterThanOrEqual(3);
    }
  }, 60000);

  it('jovem gerado na base nunca repete o nick de alguém do mundo na mesma temporada', () => {
    for (let season = 2; season <= 10; season += 1) {
      const nicks = [...sceneWorld('identity-0', season).rosters.values()].flat().filter((other) => other.prospect && !other.catalogBaseId && !other.hltv).map((other) => other.nick.toLowerCase());
      expect(new Set(nicks).size, `temporada ${season}`).toBe(nicks.length);
    }
  });
});

describe('a vaga que você toma respeita a identidade', () => {
  /** O time mantém 3+ (ou, se começou abaixo, o que tinha) do país do núcleo e de sul-americanos. */
  const identityHolds = (seed: string, season: number, orgId: string) => {
    const identity = orgIdentity(orgId);
    const start = sceneOrgById.get(orgId)!.roster;
    const roster = rosterIn(seed, season, orgId);
    const had = identityCounts(identity, start);
    const has = identityCounts(identity, roster);
    return (!identity.nation || has.nation >= Math.min(3, had.nation)) && (!identity.southAmerican || has.southAmerican >= Math.min(3, had.southAmerican));
  };

  it('quem cede a vaga na FURIA e quem vem no lugar dele não tiram a identidade de nenhum dos dois times', () => {
    const furia = sceneOrgById.get('furia-2026')!;
    const failures: string[] = [];
    for (const role of ['awper', 'igl', 'entry', 'lurker', 'support', 'rifler'] as const) {
      for (let index = 0; index < 3; index += 1) {
        const seed = `identity-seat-${role}-${index}`;
        registerSeats(seed, [{ ...seatToTake(furia, role), season: 1 }]);
        const touched = new Set([furia.id, ...seatMovesOf(seed).map((move) => move.toId)]);
        for (const season of [1, 5]) for (const orgId of touched) if (!identityHolds(seed, season, orgId)) failures.push(`${seed} ${season} ${orgId}`);
      }
    }
    expect(failures).toEqual([]);
  }, 60000);
});
