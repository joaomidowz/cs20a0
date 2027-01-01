import { beforeAll, describe, expect, it } from 'vitest';
import { cachedWorldResults, clearWorldCache, ensureWorldResults, type WorldEventResult } from '../src/lib/game/playerCareer/circuit';
import { runCircuitJob } from '../src/lib/game/playerCareer/circuitJob';
import { coachTalk } from '../src/lib/game/playerCareer/agenda';
import { coachWorld } from '../src/lib/game/playerCareer/coaches';
import { memberNick, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { ABSENCES, diaryAt, entryAt, fieldOrg, livingAt, registerDiary, type DiaryEntry } from '../src/lib/game/playerCareer/diary';
import { createPlayerCareer, finishSeason, recordEventResult, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { advanceDiary, diaryReady, FIRED_CAP, worldReady, yourSlump } from '../src/lib/game/playerCareer/living';
import { simulateSceneEvent } from '../src/lib/game/playerCareer/live';
import { moveReasons, moveStory } from '../src/lib/game/playerCareer/moveStory';
import { careerNews, filterNews, newsOfYear } from '../src/lib/game/playerCareer/news';
import { playerRanking } from '../src/lib/game/playerCareer/playerRanking';
import { ensureSquad, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { isInvented, midYearWindow, npcContractIn, orgIn, rosterIn, worldHistory, worldRosters } from '../src/lib/game/playerCareer/world';
import { worldMovesView } from '../src/lib/game/playerCareer/worldView';

const SEED = 'mundo-vivo';
const born = (seed: string, extra: Partial<PlayerCareerState> = {}): PlayerCareerState => ({
  ...createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed }), realYear: undefined, overall: 86, truePotential: 92, orgId: sceneOrgs.find((org) => org.level === 1)!.id,
  pendingDraw: null, drawDone: true, seatsTaken: [], ...extra
});
const champions = (results: WorldEventResult[]) => [...results].sort((a, b) => a.key.localeCompare(b.key)).map((result) => `${result.key}=${result.champion}`).join('|');

interface Played { open: PlayerCareerState; closed: PlayerCareerState; world: string; steps: DiaryEntry[][] }
/** Uma temporada inteira, do jeito que a página joga: circuito, diário, campeonato. */
function season(state: PlayerCareerState): Played {
  let now = startSeason(state);
  const steps: DiaryEntry[][] = [];
  for (const entry of now.calendar!) {
    ensureWorldResults(now);
    now = advanceDiary(now);
    steps.push(now.diary?.log ?? []);
    now = recordEventResult(now, entry.index, simulateSceneEvent(now, entry.index).result);
  }
  ensureWorldResults(now);
  const open = advanceDiary(now);
  const world = champions(cachedWorldResults(state.seed).filter((result) => result.season === state.seasonNumber));
  return { open, closed: { ...finishSeason(open), pendingOffers: null, released: false, status: 'ACTIVE' }, world, steps };
}

describe('mundo vivo (living.ts)', () => {
  let first: Played;
  let second: Played;
  beforeAll(() => {
    clearWorldCache();
    first = season(born(SEED));
    second = season(first.closed);
  }, 60_000);

  it('anota todo mês do ano e só acrescenta: o passado nunca muda', () => {
    const log = second.closed.diary!.log;
    expect(second.closed.diary!.upTo).toBe(diaryAt(2, 12));
    for (const at of [1, 2]) for (let month = 1; month <= 12; month += 1) expect(log.some((entry) => entry.s === at && entry.m === month), `${at}/${month}`).toBe(true);
    const all = [...first.steps, ...second.steps, log];
    all.slice(1).forEach((step, index) => expect(step.slice(0, all[index].length)).toEqual(all[index]));
    expect([...log].sort((a, b) => entryAt(a) - entryAt(b))).toEqual(log);
  });

  it('a mesma carreira dá o mesmo mundo, também com o circuito jogado de uma vez ou no Worker', () => {
    clearWorldCache();
    registerDiary(SEED);
    // Sem o diário passo a passo: recordEventResult e ensureWorldResults põem ele em dia sozinhos.
    let now = startSeason(born(SEED));
    for (const entry of now.calendar!) {
      ensureWorldResults(now);
      now = recordEventResult(now, entry.index, simulateSceneEvent(now, entry.index).result);
    }
    ensureWorldResults(now);
    expect(advanceDiary(now).diary).toEqual(first.open.diary);
    expect(champions(cachedWorldResults(SEED).filter((result) => result.season === 1))).toBe(first.world);

    // Cache apagado no fim do ano: o circuito inteiro sai igual, com a carreira que já tem o diário ou com a que ainda não tem.
    const keys = cachedWorldResults(SEED).filter((result) => result.season === 1 && !result.userPlayed).map((result) => result.key);
    for (const state of [first.open, { ...first.open, diary: undefined }]) {
      clearWorldCache();
      const errors: string[] = [];
      runCircuitJob({ id: 1, state, known: [], keys }, (message) => { if (message.type === 'error') errors.push(message.message); });
      expect(errors).toEqual([]);
      expect(champions(cachedWorldResults(SEED).filter((result) => result.season === 1 && !result.userPlayed))).toBe(first.world.split('|').filter((line) => keys.includes(line.split('=')[0])).join('|'));
    }
  }, 60_000);

  it('save sem o mundo vivo joga o mundo de antes, e o save antigo liga na próxima temporada', () => {
    const old = born('mundo-antigo', { livingWorldFrom: undefined, diary: undefined });
    expect(diaryReady(old)).toBe(true);
    clearWorldCache();
    const played = season(old);
    expect(played.closed.diary).toBeUndefined();
    expect(ensureSquad({ ...played.closed, livingWorldFrom: undefined }).livingWorldFrom).toBe(played.closed.seasonNumber + 1);
    // Ligado na temporada 2: a 1 sai igual à de quem não tem.
    clearWorldCache();
    const later = season(born('mundo-antigo', { livingWorldFrom: 2 }));
    expect(later.world).toBe(played.world);
    expect(later.closed.diary).toBeUndefined();
  }, 60_000);

  it('quem está fora não joga, quem cobre joga, e tudo passa depois do prazo', () => {
    registerCareerWorld(second.closed);
    const log = second.closed.diary!.log;
    const away = log.filter((entry) => ABSENCES.has(entry.k));
    expect(away.length).toBeGreaterThan(4);
    for (const entry of away) {
      const nicksAt = (month: number) => fieldOrg(SEED, entry.s, month, orgIn(SEED, entry.s, entry.o!, month)!).roster.map(memberNick);
      expect(entry.u! <= diaryAt(entry.s, 12), entry.n).toBe(true);
      const later = log.filter((other) => other.n === entry.n && entryAt(other) > entryAt(entry) && entryAt(other) <= entryAt(entry) + 1);
      const moved = log.some((other) => (other.k === 'troca' || other.k === 'retorno') && other.s === entry.s && [other.n, other.w].includes(entry.n));
      if (later.length || moved || entry.m === 12) continue;
      expect(nicksAt(entry.m + 1), entry.n).toContain(entry.w);
      expect(nicksAt(entry.m + 1)).not.toContain(entry.n);
      expect(new Set(nicksAt(entry.m + 1)).size).toBe(5);
    }
    expect(livingAt(log, diaryAt(9, 1)).players.size).toBe(0);
  });

  it('julho troca titulares de lugar: cinco por time, ninguém em dois, e o ano seguinte parte daí', () => {
    registerCareerWorld(second.closed);
    const swaps = second.closed.diary!.log.filter((entry) => entry.k === 'troca' && entry.s === 1);
    expect(swaps.length).toBeGreaterThan(3);
    expect(swaps.length).toBeLessThanOrEqual(13);
    for (const month of [7, 8]) {
      const rosters = [...worldRosters(SEED, 1, month).values()];
      for (const roster of rosters) expect(roster).toHaveLength(5);
      const nicks = rosters.flat().map((member) => memberNick(member).toLowerCase());
      expect(nicks.length - new Set(nicks).size).toBe([...worldRosters(SEED, 1, 1).values()].flat().length - new Set([...worldRosters(SEED, 1, 1).values()].flat().map((member) => memberNick(member).toLowerCase())).size);
    }
    for (const swap of swaps) {
      expect(rosterIn(SEED, 1, swap.o!, 7).map(memberNick)).toContain(swap.n);
      expect(rosterIn(SEED, 1, swap.t!, 7).map(memberNick)).toContain(swap.w);
      expect(rosterIn(SEED, 1, swap.t!, 8).map(memberNick)).toContain(swap.n);
      expect(rosterIn(SEED, 1, swap.o!, 8).map(memberNick)).toContain(swap.w);
    }
  });

  it('quem está fora em agosto não é trocado em julho, e quem trocou não some no mesmo mês pelo time antigo', () => {
    registerCareerWorld({ ...first.open, diary: { upTo: 0, log: [] } });
    const plan = { orgs: sceneOrgs.filter((org) => org.level <= 1).map((org) => ({ orgId: org.id, chance: 1 })), wishes: [], limit: 13, mine: null };
    const free = midYearWindow(SEED, 1, plan);
    expect(free.length).toBeGreaterThan(3);
    const out = new Set(free.flatMap((move) => [move.nick, move.with]).map((nick) => nick.toLowerCase()));
    const held = midYearWindow(SEED, 1, { ...plan, out });
    expect(held.length).toBeGreaterThan(0);
    for (const move of held) expect([move.nick, move.with].some((nick) => out.has(nick.toLowerCase())), move.nick).toBe(false);
    registerCareerWorld(second.closed);
    for (const move of second.closed.diary!.log.filter((entry) => entry.k === 'troca' || entry.k === 'retorno')) {
      const july = diaryAt(move.s, 7);
      const away = second.closed.diary!.log.filter((entry) => ABSENCES.has(entry.k) && [move.n, move.w].includes(entry.n) && entryAt(entry) <= july && entry.u! > july);
      expect(away, move.n).toEqual([]);
    }
  });

  it('quem perde a vaga em julho para um veterano que volta não some do ranking do ano', () => {
    registerCareerWorld(second.open);
    const quiet = second.open.diary!.log.filter((entry) => !(entry.s === 2 && (entry.k === 'troca' || entry.k === 'retorno')));
    const veteran = worldHistory(SEED, 2).retirements[0].nick;
    const out = playerRanking(second.open).find((row) => !row.you && row.teamId !== second.open.orgId && !second.open.diary!.log.some((entry) => entry.s === 2 && [entry.n, entry.w].includes(row.nick)))!;
    const log: DiaryEntry[] = [...quiet, { s: 2, m: 7, k: 'retorno', n: veteran, t: out.teamId!, w: out.nick }];
    const state = { ...second.open, diary: { ...second.open.diary!, log } };
    registerCareerWorld(state);
    expect(rosterIn(SEED, 2, out.teamId!, 7).map(memberNick)).toContain(out.nick);
    expect(rosterIn(SEED, 2, out.teamId!, 8).map(memberNick)).toContain(veteran);
    expect(rosterIn(SEED, 2, out.teamId!, 8).map(memberNick)).not.toContain(out.nick);
    expect(playerRanking(state).some((row) => row.nick === out.nick)).toBe(true);
    registerCareerWorld(second.closed);
  });

  it('coach demitido sai do cargo, quem entrou fica no ano seguinte, e ninguém treina dois times', () => {
    registerCareerWorld(second.closed);
    const fired = second.closed.diary!.log.filter((entry) => entry.k === 'coach');
    expect(fired.length).toBeGreaterThan(0);
    for (const year of [1, 2]) {
      expect(fired.filter((entry) => entry.s === year).length).toBeLessThanOrEqual(FIRED_CAP);
      const names = [...coachWorld(SEED, year).coaches.values()].map((coach) => coach.name.toLowerCase());
      for (const entry of fired.filter((item) => item.s === year)) expect(names.filter((name) => name === entry.w!.toLowerCase())).toHaveLength(1);
    }
    for (const entry of fired.filter((item) => item.s === 1)) {
      if (!fired.some((other) => other.o === entry.o && other !== entry)) expect(coachWorld(SEED, 1).coaches.get(entry.o!)!.name).toBe(entry.w);
    }
  });

  it('jogador real só vira notícia por fato: sem acusação, sem aspas, e boato sempre marcado', () => {
    registerCareerWorld(second.closed);
    for (const entry of second.closed.diary!.log.filter((item) => ['briga', 'atraso', 'polemica', 'visto'].includes(item.k))) {
      const member = rosterIn(SEED, entry.s, entry.o!, entry.m).find((item) => memberNick(item) === entry.n)!;
      expect(isInvented(member), entry.n).toBe(true);
    }
    const items = [...newsOfYear(second.open, 1), ...careerNews(second.open)].filter((item) => item.kind === 'mundo');
    expect(items.length).toBeGreaterThan(20);
    for (const item of items) {
      const text = `${item.title} ${item.text}`;
      expect(text, text).not.toMatch(/["“”—]|undefined|null|NaN|cheat|hack|doping|aposta|crime|droga/i);
      if (item.key.includes(':boato:')) expect(item.tag).toEqual({ text: 'Boato', tone: 'risk' });
    }
    expect(new Set(items.map((item) => item.title)).size).toBeGreaterThan(20);
  });

  it('toda mudança da aba Trocas abre uma notícia, com motivo só quando há fato', () => {
    const third = startSeason(second.closed);
    for (const state of [second.open, third]) {
      registerCareerWorld(state);
      const lines = worldMovesView(state).flatMap((group) => group.lines);
      expect(lines.length).toBeGreaterThan(50);
      const all = new Map(careerNews(state, null, true).map((item) => [item.key, item]));
      const labels = new Map<string, number>();
      // A janela da virada sai dos 6 meses no fim do ano: a aba pede a notícia pela chave (aqui, uma em cada 25).
      for (const line of lines.filter((entry, index) => all.has(entry.newsKey) || index % 25 === 0)) {
        const item = all.get(line.newsKey) ?? careerNews(state, line.newsKey).find((entry) => entry.key === line.newsKey);
        expect(item, line.key).toBeTruthy();
        expect(item!.text.length, line.key).toBeGreaterThan(15);
        expect(`${item!.title} ${item!.text}`).not.toMatch(/undefined|null|NaN|—|["“”]/);
        const label = new Map(item!.numbers).get('Motivo');
        if (label) labels.set(label, (labels.get(label) ?? 0) + 1);
      }
      if (state === third) expect(labels.size).toBeGreaterThan(3);
      expect(filterNews([...all.values()], 'tudo').some((item) => item.minor)).toBe(false);
      expect(careerNews(state).some((item) => item.minor)).toBe(false);
    }
    // Quem está no fim do contrato, em fase ruim ou em time que caiu tem o fato na notícia; quem não tem, troca direta.
    for (const line of worldMovesView(third).find((group) => group.kind === 'troca')!.lines) {
      const move = { nick: line.nick, season: 3, ...line.move };
      const { reasons } = moveReasons(third, move, (id) => id);
      // Duas mudanças na mesma virada (assinou livre e já foi trocado): no ano anterior ele não estava no time de saída.
      const before = rosterIn(SEED, 2, line.move.fromId!, 12).find((member) => memberNick(member) === line.nick);
      if (!before) continue;
      const contract = npcContractIn(SEED, 2, before)?.until === 2;
      expect(reasons.some((reason) => reason.label === 'Contrato no fim'), line.nick).toBe(contract);
      if (!reasons.length) expect(moveStory(third, move, (id) => id).numbers[0]).toEqual(['Motivo', 'Troca direta']);
    }
    registerCareerWorld(second.closed);
  }, 20_000);

  it('o seu deslumbre custa rendimento e a conversa com o coach encerra', () => {
    const state: PlayerCareerState = { ...second.open, diary: { upTo: second.open.diary!.upTo, log: [...second.open.diary!.log, { s: 2, m: 12, k: 'deslumbre', o: second.open.orgId, n: 'tester', p: -4, u: diaryAt(3, 2) }] } };
    expect(yourSlump(state)).not.toBeNull();
    const talked = coachTalk({ ...state, coachTalk: undefined });
    expect(yourSlump(talked.state)).toBeNull();
    expect(talked.line).toContain('O título já passou');
    expect(coachTalk({ ...second.open, coachTalk: undefined }).line).not.toContain('O título já passou');
  });

  it('o save abre igual e o circuito só fica pronto com o diário em dia', () => {
    const back = JSON.parse(JSON.stringify(second.open)) as PlayerCareerState;
    expect(advanceDiary(back)).toBe(back);
    expect(worldReady({ ...second.open, diary: first.open.diary })).toBe(false);
    // Com a fase e o estudo de cada time (tides.ts) o diário leva uns 6 mil caracteres a mais por ano.
    expect(JSON.stringify(second.closed.diary).length).toBeLessThan(22_000);
  });
});
