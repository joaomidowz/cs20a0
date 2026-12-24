// A arma que aparece no feed: abre as 14 armas do motor nas que custam o mesmo no CS2, sem tocar em nada da partida.
import { describe, expect, it } from 'vitest';
import { createMapState, playMapToEnd } from '../src/lib/game/rounds';
import { WEAPON_LABELS } from '../src/lib/game/roundPresentation';
import { WEAPON_ICONS } from '../src/lib/game/sandbox/weaponIcons';
import { shownWeapon, type ShownWeapon } from '../src/lib/game/shownWeapon';
import { getTeamPlayers, teams } from '../src/lib/game/data';
import { createSeededRng } from '../src/lib/game/simulation';
import type { CombatTeam, RoundDetail, RoundKill } from '../src/lib/game/types';

const team = (id: string): CombatTeam => ({ id, name: id, power: 90, mental: 85, clutch: 85, experience: 85, consistency: 85, style: 'balanced' });
const squads = teams.filter((item) => getTeamPlayers(item).length >= 5).slice(-60);
const played: Array<{ round: RoundDetail; kill: RoundKill }> = [];
for (let index = 0; index < 300; index += 1) {
  const [home, away] = [squads[index % squads.length], squads[(index * 7 + 3) % squads.length]];
  const map = playMapToEnd(createMapState(team('a'), team('b'), {
    rng: createSeededRng(`armas-${index}`), rosterA: { players: getTeamPlayers(home) }, rosterB: { players: getTeamPlayers(away) }
  }));
  for (const round of map.details ?? []) for (const kill of round.kills) played.push({ round, kill });
}
const guns = played.map(({ round, kill }) => ({ round, kill, gun: shownWeapon(kill, round) }));
const share = (gun: ShownWeapon) => guns.filter((item) => item.gun === gun).length / guns.length * 100;

describe('a arma que aparece no feed', () => {
  it('é sempre a mesma para a mesma kill e não mexe nela', () => {
    expect(guns.length).toBeGreaterThan(30000);
    for (const { round, kill, gun } of guns.slice(0, 4000)) {
      const before = JSON.stringify(kill);
      expect(shownWeapon(kill, round)).toBe(gun);
      expect(JSON.stringify(kill)).toBe(before);
    }
  });

  it('toda arma tem desenho e nome, e todas aparecem em partidas de verdade', () => {
    const all = Object.keys(WEAPON_ICONS) as ShownWeapon[];
    if (process.env.PRINT) console.log(all.map((gun) => [gun, share(gun)] as const).sort((a, b) => b[1] - a[1]).map(([gun, value]) => `${WEAPON_LABELS[gun]} ${value.toFixed(2)}%`).join(' | '));
    expect(all).toHaveLength(35);
    expect(Object.keys(WEAPON_LABELS).sort()).toEqual([...all].sort());
    for (const gun of all) {
      expect(WEAPON_ICONS[gun], gun).toMatch(/^<svg aria-hidden="true"[^>]*viewBox="0 0 [\d. ]+">(<path fill="currentColor"[^>]*\/>)+<\/svg>$/);
      expect(share(gun), gun).toBeGreaterThan(0);
    }
  });

  it('AK, M4 e AWP continuam na frente; facada é rara', () => {
    const order = (Object.keys(WEAPON_ICONS) as ShownWeapon[]).sort((a, b) => share(b) - share(a));
    expect(order[0]).toBe('ak47');
    expect(order.slice(0, 4).sort()).toEqual(['ak47', 'awp', 'm4a1', 'm4a4']);
    expect(share('m4a4')).toBeGreaterThan(4);
    expect(share('knife')).toBeLessThan(0.2);
    for (const gun of ['ump45', 'ssg08', 'dualies', 'fiveseven'] as const) expect(share(gun), gun).toBeGreaterThan(1);
  });

  it('respeita o lado e o que faz sentido para a kill', () => {
    for (const { round, kill, gun } of guns) {
      const side = kill.killerSide === 'a' ? round.sideA : round.sideA === 'ct' ? 't' : 'ct';
      if (['m4a4', 'aug', 'p2000', 'fiveseven', 'mag7', 'incendiary', 'mp9'].includes(gun)) expect(side, gun).toBe('ct');
      if (['ak47', 'sg553', 'galil', 'tec9', 'mac10', 'bizon', 'sawedoff', 'molotov'].includes(gun) && gun !== 'bizon') expect(side, gun).toBe('t');
      if (['he', 'molotov', 'incendiary'].includes(gun)) { expect(kill.headshot).toBe(false); expect(kill.airborne ?? false).toBe(false); }
      if (kill.noscope) expect(gun).toBe('awp');
    }
  });

  it('cada jogador fica com uma arma só no round quando o motor deu uma só, e com o mesmo M4 a vida toda', () => {
    const inRound = new Map<string, Set<string>>();
    const m4 = new Map<string, Set<string>>();
    for (const { round, kill, gun } of guns) {
      if (kill.weapon !== 'knife') {
        const key = `${played.findIndex((item) => item.round === round)}:${kill.killerId}:${kill.weapon}`;
        if (inRound.size < 900 || inRound.has(key)) inRound.set(key, (inRound.get(key) ?? new Set()).add(gun));
      }
      if (gun === 'm4a1' || gun === 'm4a4') m4.set(kill.killerId, (m4.get(kill.killerId) ?? new Set()).add(gun));
    }
    expect([...inRound.values()].every((set) => set.size === 1)).toBe(true);
    expect([...m4.values()].every((set) => set.size === 1)).toBe(true);
  });
});
