// 2026 como foi (real2026.ts): os elencos mudam mês a mês até a cena de dezembro, e as trocas viram notícia no mês delas.
import { describe, expect, it } from 'vitest';
import { memberNick, sceneOrgById, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { diaryAt } from '../src/lib/game/playerCareer/diary';
import { createPlayerCareer, seatToTake, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { realNews } from '../src/lib/game/playerCareer/livingNews';
import { closeDiaryYear } from '../src/lib/game/playerCareer/living';
import { FILLED, LEAVES_2026, REAL_NEWS } from '../src/lib/game/playerCareer/real2026';
import { registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { worldMovesView } from '../src/lib/game/playerCareer/worldView';
import { benchIn, freeAgentsIn, rosterIn, worldOrgOfNick, worldRosters } from '../src/lib/game/playerCareer/world';

const career = (seed: string, orgId = 'red-canids-academy-2026'): PlayerCareerState => {
  const state = startSeason({ ...createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed: `real-${seed}` }), orgId, pendingDraw: null, drawDone: true });
  registerCareerWorld(state);
  return state;
};
const nicks = (state: PlayerCareerState, orgId: string, month: number) => rosterIn(state.seed, 1, orgId, month).map(memberNick);

describe('2026 como foi', () => {
  it('em todo mês cada time tem 5, ninguém está em dois times, e do Tier B para cima só gente real', () => {
    const state = career('meses');
    for (let month = 1; month <= 12; month += 1) {
      const all = [...worldRosters(state.seed, 1, month)].flatMap(([orgId, roster]) => {
        expect(roster, `${orgId} ${month}`).toHaveLength(sceneOrgById.get(orgId)!.roster.length);
        if (sceneOrgById.get(orgId)!.level <= 2 && !FILLED.has(orgId)) expect(roster.filter((member) => member.generated).map(memberNick), `${orgId} ${month}`).toEqual(sceneOrgById.get(orgId)!.roster.filter((member) => member.generated).map(memberNick));
        return roster.map((member) => memberNick(member).toLowerCase());
      });
      const base = sceneOrgs.flatMap((org) => org.roster.map((member) => memberNick(member).toLowerCase()));
      expect(all.length - new Set(all).size, `mês ${month}`).toBeLessThanOrEqual(base.length - new Set(base).size);
    }
  });

  it('karrigan, kyxsan e broky estão no time certo em cada mês', () => {
    const state = career('karrigan');
    expect(nicks(state, 'faze-clan-2026', 1)).toEqual(expect.arrayContaining(['karrigan', 'broky', 'frozen', 'Twistzz', 'jcobbb']));
    expect(nicks(state, 'falcons-2026', 3)).toContain('kyxsan');
    expect(nicks(state, 'falcons-2026', 4)).toContain('karrigan');
    expect(nicks(state, 'faze-clan-2026', 4)).not.toContain('karrigan');
    expect(nicks(state, 'aurora-2026', 7)).toEqual(expect.arrayContaining(['kyxsan', 'Jimpphat']));
    expect(nicks(state, 'mouz-2026', 2)).toEqual(expect.arrayContaining(['Brollan', 'Jimpphat']));
    expect(benchIn(state.seed, 1, 'faze-clan-2026').map((entry) => entry.member.nick)).not.toContain('broky');
    for (const nick of ['Snappi', 'kl1m', 'electroNic']) expect(freeAgentsIn(state.seed, 1).map((entry) => entry.member.nick), nick).not.toContain(nick);
  });

  it('toda notícia do ano bate com os elencos, em ordem e sem aparecer antes da hora', () => {
    const state = career('noticias');
    expect(realNews(state, [1], { season: 1, month: 12 }).map((item) => item.key)).toEqual(REAL_NEWS.map((item) => `2026:${item.id}`));
    expect(realNews(state, [1], { season: 1, month: 4 }).every((item) => item.at.month <= 4)).toBe(true);
    const about = (nick: string, month: number) => realNews(state, [1], { season: 1, month }).filter((item) => item.title.includes(nick)).length;
    expect([about('FalleN', 3), about('FalleN', 4), about('FalleN', 11)]).toEqual([0, 1, 2]);
    for (const item of REAL_NEWS) expect(item.title + item.text).not.toMatch(/[—–"“”]|cheat|doping|aposta(?!d)/i);
  });

  it('o seu time fica no elenco da sua vaga, e a notícia que não bate não sai', () => {
    const seat = { orgId: 'mibr-2026', nick: 'insani' };
    const state = { ...career('vaga', 'mibr-2026'), seatsTaken: [seat] } as PlayerCareerState;
    registerCareerWorld(state);
    expect(nicks(state, 'mibr-2026', 2)).toEqual(expect.arrayContaining(['nqz', 'tomaszin']));
    expect(nicks(state, 'pain-2026', 2)).not.toContain('nqz');
    expect(realNews(state, [1], { season: 1, month: 12 }).map((item) => item.title)).not.toContain('nqz é do MIBR');
  });

  it('a aba Trocas mostra as de 2026 até agora, com a notícia de cada uma', () => {
    const open = career('trocas');
    const state = { ...open, calendar: open.calendar!.map((entry) => ((entry.month ?? 12) <= 4 ? { ...entry, status: 'SKIPPED' as const } : entry)) } as PlayerCareerState;
    registerCareerWorld(state);
    const lines = worldMovesView(state).find((group) => group.kind === 'ano')!.lines;
    expect(lines.find((line) => line.nick === 'karrigan')).toMatchObject({ detail: 'FaZe Clan → Falcons', newsKey: '2026:04-20-karrigan' });
    const keys = new Set(realNews(state, [1], { season: 1, month: 4 }).map((item) => item.key));
    for (const line of lines) expect(keys.has(line.newsKey), line.nick).toBe(true);
  });

  it('com a sua vaga em qualquer time, em todo mês cada time tem 5 e ninguém aparece em dois', () => {
    for (const org of sceneOrgs.filter((entry) => entry.level <= 2)) for (const role of ['awper', 'igl', 'rifler'] as const) {
      const state = { ...career(`vaga-${org.id}`, org.id), role, seatsTaken: [{ ...seatToTake(org, role), season: 1 }] } as PlayerCareerState;
      registerCareerWorld(state);
      const base = worldRosters(state.seed, 1, 12);
      const twice = (rosters: typeof base) => { const all = [...rosters.values()].flat().map((member) => memberNick(member).toLowerCase()); return all.length - new Set(all).size; };
      for (const month of [1, 3, 5, 7, 9, 11]) {
        const now = worldRosters(state.seed, 1, month);
        expect([...now.values()].every((roster, index) => roster.length === [...base.values()][index].length), `${org.id} ${month}`).toBe(true);
        expect(twice(now), `${org.id} ${role} ${month}`).toBeLessThanOrEqual(twice(base));
      }
    }
  }, 60_000);

  it('save de antes continua no elenco que já via, sem as notícias', () => {
    const { realYear: _, ...old } = career('antigo');
    registerCareerWorld(old);
    expect(nicks(old, 'faze-clan-2026', 1)).toEqual(sceneOrgById.get('faze-clan-2026')!.roster.map(memberNick));
    expect(realNews(old, [1], { season: 1, month: 12 })).toEqual([]);
  });

  it('na virada para 2027, HUASOPEEK está na Legacy e quase todo mundo que foi para o banco mudou de time', () => {
    let moved = 0;
    const seeds = ['v1', 'v2', 'v3', 'v4'];
    for (const seed of seeds) {
      const open = career(seed);
      const closed = closeDiaryYear({ ...open, calendar: open.calendar!.map((entry) => ({ ...entry, status: 'PLAYED' as const })), diary: { upTo: diaryAt(1, 12), log: [] } });
      expect(closed.diary!.log.length).toBeGreaterThanOrEqual(4);
      registerCareerWorld({ ...closed, seasonNumber: 2 });
      expect(worldOrgOfNick(closed.seed, 2, 'HUASOPEEK')).toBe('legacy-2026');
      moved += LEAVES_2026.filter(({ nick, orgId }) => worldOrgOfNick(closed.seed, 2, nick) !== orgId).length;
    }
    expect(moved / (seeds.length * LEAVES_2026.length)).toBeGreaterThanOrEqual(0.7);
  });
});
