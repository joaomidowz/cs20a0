// tests/roundsFrozen.test.ts
// O motor de rounds é dividido por todos os modos. A carreira liga as decisões no meio do round por cima dele; os outros
// modos não podem mudar nem um round. Este teste joga mapas e séries com sementes fixas, sem nada da carreira ligado, e
// compara o resultado inteiro (placar, kills, armas, segundos, dinheiro) com a impressão digital gravada antes da mudança.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createLiveSeries, runSeriesToEnd } from '../src/lib/game/online/live-series';
import { createMapState, playMapToEnd } from '../src/lib/game/rounds';
import { createSeededRng } from '../src/lib/game/simulation';
import type { CombatTeam, LineupSlotRole, MapId, OrgStyle, Player } from '../src/lib/game/types';

// Times inventados com números fixos: atualizar o catálogo de jogadores não mexe nesta impressão digital.
const ROLES: LineupSlotRole[] = ['igl', 'awper', 'entry', 'lurker', 'support'];
const pool = Array.from({ length: 48 }, (_, index) => {
  const rng = createSeededRng(`frozen:team:${index}`);
  const base = 66 + Math.floor(rng() * 28);
  const attribute = () => Math.max(45, Math.min(99, Math.round(base + (rng() - 0.5) * 18)));
  const roster = ROLES.map((role) => ({
    id: `t${index}:${role}`, nickname: `${role}${index}`, role, eligibleSlotRoles: [role], overall: attribute(), firepower: attribute(), clutch: attribute(),
    entry: attribute(), awp: role === 'awper' ? Math.min(99, base + 10) : attribute() - 15, support: attribute(), igl: attribute(), experience: attribute(), consistency: attribute(), mental: attribute()
  }) as Player);
  const team = { id: `t${index}`, name: `Time ${index}`, power: base + rng() * 6, mental: attribute(), clutch: attribute(), experience: attribute(), consistency: attribute() } as CombatTeam;
  return { team, roster };
});
const MAPS: MapId[] = ['mirage', 'inferno', 'nuke', 'dust2', 'ancient', 'anubis', 'train'];
const STYLES: Array<OrgStyle | undefined> = [undefined, 'aggressive', 'balanced', 'tactical', 'tempo', 'reativo', 'resiliente'];

describe('o motor dos outros modos não muda', () => {
  it('mapas soltos: mesma semente, mesmo mapa inteiro', () => {
    const hash = createHash('sha1');
    const draw = createSeededRng('frozen:pairs');
    for (let index = 0; index < 220; index += 1) {
      const left = pool[Math.floor(draw() * pool.length)];
      const right = pool[Math.floor(draw() * pool.length)];
      const style = (offset: number) => STYLES[(index + offset) % STYLES.length];
      const state = createMapState({ ...left.team, style: style(0) }, { ...right.team, id: `${right.team.id}:b`, style: style(3) }, {
        rng: createSeededRng(`frozen:${index}`), mapId: MAPS[index % MAPS.length], mapNumber: (index % 3) + 1,
        rosterA: { players: left.roster }, rosterB: { players: right.roster },
        mode: index % 2 ? 'premier' : 'pro', varianceScale: index % 5 === 0 ? 0.5 : 1,
        ...(index % 4 === 0 ? { sidePickerTeamId: left.team.id } : {})
      });
      hash.update(JSON.stringify(playMapToEnd(state)));
    }
    expect(hash.digest('hex')).toBe('4051a657eaafbbde87b895c0e25edaa5cf27c8b9');
  });

  it('séries inteiras: mesma semente, mesma série', () => {
    const hash = createHash('sha1');
    const draw = createSeededRng('frozen:series');
    for (let index = 0; index < 40; index += 1) {
      const left = pool[Math.floor(draw() * pool.length)];
      const right = pool[Math.floor(draw() * pool.length)];
      const series = createLiveSeries({
        id: `s${index}`, phase: index % 6 === 0 ? 'final' : 'quarterfinal', bestOf: index % 2 ? 3 : 5,
        teamA: left.team, teamB: { ...right.team, id: `${right.team.id}:b` }, seed: `frozen:series:${index}`, mode: 'premier',
        strategies: null, rosters: { a: { players: left.roster }, b: { players: right.roster } },
        controllers: { a: 'bot', b: 'bot' }, interactiveVeto: false
      });
      runSeriesToEnd(series);
      hash.update(JSON.stringify([series.maps, series.scoreA, series.scoreB, series.winnerId]));
    }
    expect(hash.digest('hex')).toBe('27c479c774832a3053d21493ea1d0ea5c7261631');
  });
});
