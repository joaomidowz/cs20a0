// tests/playerCareerOrgLife.test.ts
// Organizações vivas (parte 4): o time que briga por título repõe quem para com alguém do nível dele.
import { describe, expect, it } from 'vitest';
import { memberCatalogOverall, memberNick, memberRoles, type SceneOrg, type SceneRosterMember } from '../src/lib/game/playerCareer/data';
import { createPlayerCareer, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { ensureSquad, registerWorldGates } from '../src/lib/game/playerCareer/squad';
import { sceneFor } from '../src/lib/game/playerCareer/startScene';
import { CONTENDERS, sceneWorld } from '../src/lib/game/playerCareer/world';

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
