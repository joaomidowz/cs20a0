// tests/playerCareerMidround.test.ts
// A escolha no meio do round, do motor para fora: o round para num momento que aconteceu, continua com quem está vivo e
// nunca faz o impossível; quem não é o IGL não passa call de time; dinheiro e arma são de cada jogador; o embalo vale
// para os dois lados; e as 330 situações conseguem aparecer.
import { describe, expect, it, vi } from 'vitest';
import { autoDecide, createMapState, pendingDecision, playNextRound, type MapState } from '../src/lib/game/rounds';
import { calculateHistoricalTeamPower, createSeededRng } from '../src/lib/game/simulation';
import type { HistoricalTeam, MapId, Roster, RoundDetail, RoundKill, RoundScore, TeamSide } from '../src/lib/game/types';
import { DECISION_MATRIX, SHARED_SITUATIONS, situationsFor, type ClutchSituation } from '../src/lib/game/playerCareer/decisions';
import type { PlayerRole } from '../src/lib/game/playerCareer/engine';
import { enginePlayer, SLOTS } from '../src/lib/game/playerCareer/live';
import { chanceNow } from '../src/lib/game/playerCareer/midround/chance';
import { clockAt, clockText, feedEvents } from '../src/lib/game/playerCareer/midround/clock';
import { CareerDesk, type DeskMoment } from '../src/lib/game/playerCareer/midround/desk';
import type { MomentFacts } from '../src/lib/game/playerCareer/midround/facts';
import { decisiveFor, replyChance, runAfter, runEdge } from '../src/lib/game/playerCareer/midround/momentum';
import { judgeCall, levelImpact, plainProfile, onTime, roleImpact, weighOptions, type CallProfile, type OptionView, type PlayType } from '../src/lib/game/playerCareer/midround/odds';
import { pauseAfterFor, pauseHabitOf, pauseThisHalf } from '../src/lib/game/playerCareer/midround/pause';
import { effectOf, forRole, playFits, playRule, playRuleIds, playsFor, playWhen } from '../src/lib/game/playerCareer/midround/plays';
import { coachReads, coachReadsLabel, coachTipFor } from '../src/lib/game/playerCareer/midround/coachTalk';
import { knownFacts } from '../src/lib/game/playerCareer/midround/known';
import { verdictLine } from '../src/lib/game/playerCareer/midround/story';
import { timingChance } from '../src/lib/game/playerCareer/midround/timing';
import { aliveSteps } from '../src/lib/game/playerCareer/midround/timeline';
import { buyRound, freshKit, isRifle, LOSS_BONUS, MAX_MONEY, settleRound, START_MONEY, type BuyContext, type Kit } from '../src/lib/game/playerCareer/midround/wallet';
import { MAX_ROUND_PUSH, MOMENTS_PER_MAP, RUN_EDGE } from '../src/lib/game/playerCareer/tuning';
import { dice, playMap, ranked, table, type Pick3, type Table } from './helpers/careerMap';

const ROLES: PlayerRole[] = ['awper', 'rifler', 'entry', 'support', 'lurker', 'igl'];
const ALL = [...Object.values(DECISION_MATRIX).flat(), ...SHARED_SITUATIONS];

/** O que não pode acontecer num round, nunca. */
function broken(detail: RoundDetail, ids: Table['ids']): string[] {
  const out: string[] = [];
  const t: TeamSide = detail.sideA === 't' ? 'a' : 'b';
  const ct: TeamSide = t === 'a' ? 'b' : 'a';
  const alive = { a: new Set(ids.a), b: new Set(ids.b) };
  const plant = detail.bomb?.plantSecond;
  let last = 0;
  for (const kill of detail.kills) {
    const victims = kill.killerSide === 'a' ? 'b' : 'a';
    if (!alive[kill.killerSide].has(kill.killerId)) out.push('morto matou');
    if (!alive[victims].has(kill.victimId)) out.push('morreu duas vezes');
    if (kill.second < last) out.push('kill fora de ordem');
    if (kill.second > (plant === undefined ? 115 : plant + 40)) out.push('kill depois do fim');
    if (plant !== undefined && kill.second < plant && kill.victimId === detail.bomb!.plantedById) out.push('morto plantou');
    last = kill.second;
    alive[victims].delete(kill.victimId);
  }
  if (detail.ending === 'bomb' && (plant === undefined || !alive[ct].size || detail.winner !== t)) out.push('C4 explodiu errado');
  if (detail.ending === 'defuse' && (plant === undefined || !alive[ct].has(detail.bomb?.defusedById ?? '') || detail.bomb!.defuseSecond! > plant + 40)) out.push('defuse impossível');
  if (detail.ending === 'elimination' && alive[detail.winner === 'a' ? 'b' : 'a'].size) out.push('eliminação com gente viva');
  if (detail.ending === 'time' && (plant !== undefined || !alive[t].size || detail.winner !== ct)) out.push('tempo errado');
  return out;
}

describe('o round para, você escolhe e ele continua', () => {
  it.each([['rifler', 0], ['igl', 1000], ['awper', 2000]] as Array<[PlayerRole, number]>)('nada impossível em 500 mapas de %s, com qualquer escolha', (role, from) => {
    const wrong = new Set<string>();
    let stops = 0;
    for (let index = from; index < from + 500; index += 1) {
      const game = table(`mapa-${index}`, role);
      playMap(game, role, dice, {
        moment: ({ facts, cut, kills, options, situation }) => {
          stops += 1;
          expect(options).toHaveLength(situation.id.startsWith('g:gap:') ? 2 : 3);
          if (!cut) return;
          // O que a tela diz é o que aconteceu: vivos, C4 e relógio.
          const step = aliveSteps(kills)[kills.length];
          expect([facts.us, facts.them, facts.planted]).toEqual([step.a, step.b, cut.planted]);
          expect(facts.left).toBeGreaterThan(0);
          expect(facts.left).toBeLessThanOrEqual(cut.planted ? 40 : 115);
        },
        round: (detail, moment) => {
          for (const problem of broken(detail, game.ids)) wrong.add(problem);
          // O que já tinha acontecido antes da escolha não muda.
          if (moment?.cut) expect(detail.kills.slice(0, moment.kills.length).map((kill) => [kill.killerId, kill.victimId, kill.second])).toEqual(moment.kills.map((kill) => [kill.killerId, kill.victimId, kill.second]));
          for (const kit of [...game.desk.kits.a, ...game.desk.kits.b]) if (kit.money < 0 || kit.money > MAX_MONEY) wrong.add(`dinheiro ${kit.money}`);
        }
      });
    }
    expect([...wrong]).toEqual([]);
    expect(stops).toBeGreaterThan(1000);
  }, 30_000);

  it('fim de round de jogo de verdade: sem ninja com TR em vantagem, e ninguém guarda no round que decide', () => {
    const seen = { defuse: 0, ninja: 0, ninjaBehind: 0, bomb: 0, gaveUp: 0, time: 0, early: 0, last: 0, lastSaved: 0, saved: 0, short: 0, shortWrong: 0 };
    for (let index = 0; index < 700; index += 1) {
      const game = table(`fim-${index}`, 'rifler');
      let before = { a: 0, b: 0 };
      playMap(game, 'rifler', dice, {
        round: (detail, moment) => {
          const t: TeamSide = detail.sideA === 't' ? 'a' : 'b';
          const ct: TeamSide = t === 'a' ? 'b' : 'a';
          const loser: TeamSide = detail.winner === 'a' ? 'b' : 'a';
          const end = aliveSteps(detail.kills).at(-1)!;
          const chose = moment?.situation.alternatives.some((option) => option.intent === 'save');
          if (detail.ending === 'defuse') { seen.defuse += 1; if (end[t] > 0 && !chose) { seen.ninja += 1; if (end[t] >= end[ct] && end[t] > 1) seen.ninjaBehind += 1; } }
          if (detail.ending === 'bomb') { seen.bomb += 1; seen.saved += end[ct]; const short = detail.bomb?.short;
            // Limparam os TRs e não deu tempo: 5 s com kit, 10 sem.
            if (short) { seen.short += 1; if (end[t] > 0 || end[ct] === 0 || short.left < 1 || short.left >= (short.kit ? 5 : 10)) seen.shortWrong += 1; }
            else if (end[ct] >= end[t] && !chose) seen.gaveUp += 1; }
          if (detail.ending === 'time' && !chose) { seen.time += 1; if (end[t] > end[ct] && (detail.kills.at(-1)?.second ?? 0) < 95) seen.early += 1; }
          const number = detail.number;
          const point = before[detail.winner] === 12 && before[loser] < 12;
          if (point || number === 12) { seen.last += 1; if (end[loser] > 1 && !detail.bomb?.short) seen.lastSaved += 1; }
          before = { ...before, [detail.winner]: before[detail.winner] + 1 };
        }
      });
    }
    expect(seen.ninjaBehind).toBe(0);
    expect(seen.ninja / seen.defuse).toBeLessThan(0.12);
    // A C4 só explode com os CTs em número igual ou maior quando limparam tarde demais para o defuse.
    expect(seen.short).toBeGreaterThan(0);
    expect(seen.shortWrong).toBe(0);
    expect(seen.gaveUp).toBe(0);
    // CT em desvantagem guarda de verdade: em média mais de um sai vivo quando a C4 explode.
    expect(seen.saved / seen.bomb).toBeGreaterThan(1.5);
    expect(seen.early).toBe(0);
    expect(seen.last).toBeGreaterThan(1000);
    expect(seen.lastSaved).toBe(0);
  }, 60_000);

  it('foi no defuse e perdeu: ou você cai lá, ou faltou tempo, nunca vivo olhando a C4 explodir', () => {
    let clicked = 0;
    const wrong: string[] = [];
    for (let index = 0; index < 500; index += 1) {
      const game = table(`clique-${index}`, 'rifler');
      let intent = '';
      playMap(game, 'rifler', (moment) => {
        const at = moment.situation.alternatives.findIndex((option) => option.intent === 'defuse');
        const choice = (at >= 0 ? at : dice(moment)) as 0 | 1 | 2;
        intent = moment.situation.alternatives[choice].intent ?? '';
        return choice;
      }, {
        round: (detail, moment) => {
          if (!moment?.cut?.planted || !moment.facts.alive || intent !== 'defuse' || detail.sideA !== 'ct' || detail.winner === 'a') return;
          clicked += 1;
          if (detail.ending === 'bomb' && !detail.bomb?.short && !detail.kills.some((kill) => kill.victimId === 'A:me')) wrong.push(`${index}:${detail.number}`);
        }
      });
    }
    expect(clicked).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  }, 60_000);

  it('de CT ninguém faz exec nem rush: o lado CT defende, avança ou faz o retake', () => {
    // O que eles fazem pode ser citado ("para o rush", "a exec deles"); o que VOCÊ escolhe de CT, não.
    const attack = /\bexec|\bexecut|\brush(ar|ear)?\b|call the rush|hit [AB]\b|\bplantar\b/i;
    const theirs = /(segurar|parar|frenar|atrasar|cuidar d|stop|against|contra|slow|hold|delay|watch).{0,30}(o |a |the |el |la )?(rush|exec)/i;
    const wrong = new Set<string>();
    for (const situation of [...Object.values(DECISION_MATRIX).flat(), ...SHARED_SITUATIONS]) {
      if (playRule(situation.id).side === 't') continue;
      for (const { text } of situation.alternatives) if (attack.test(text) && !theirs.test(text) && !/plante|no plant/i.test(text)) wrong.add(`${situation.id}: ${text}`);
    }
    let seen = 0;
    for (const role of ['rifler', 'igl', 'awper', 'entry'] as PlayerRole[]) for (let index = 0; index < 250; index += 1) {
      playMap(table(`ct-${role}-${index}`, role), role, dice, { moment: ({ facts, situation }) => {
        if (facts.side !== 'ct') return;
        seen += 1;
        for (const { text } of situation.alternatives) if (attack.test(text) && !theirs.test(text)) wrong.add(`${situation.id}: ${text}`);
      } });
    }
    expect([...wrong]).toEqual([]);
    expect(seen).toBeGreaterThan(800);
  }, 60_000);

  it('pular a escolha deixa o round terminar como já ia terminar', () => {
    for (let index = 0; index < 60; index += 1) {
      const plain = playMap(table(`pular-${index}`, 'rifler'), 'rifler', null);
      const game = table(`pular-${index}`, 'rifler');
      while (!game.state.finished) {
        if (pendingDecision(game.state)) { autoDecide(game.state); continue; }
        game.desk.advance(game.state, { context: { role: 'rifler', usedSituationIds: [] }, comeback: 0, autoPause: true });
        game.desk.skip(game.state);
        if (!game.state.draft) continue;
        playNextRound(game.state);
      }
      expect(game.state.rounds).toEqual(plain.rounds);
      expect(game.state.details.map((detail) => detail.kills)).toEqual(plain.details.map((detail) => detail.kills));
    }
  });

  it('até 3 momentos por mapa, o terceiro só num round decisivo; a pergunta de dinheiro do IGL é no máximo 1 por half', () => {
    let third = 0;
    for (let index = 0; index < 300; index += 1) {
      const game = table(`limite-${index}`, 'igl');
      let spent = 0;
      const money = { first: 0, second: 0 };
      playMap(game, 'igl', dice, {
        moment: ({ roundNumber, free, facts }) => {
          if (roundNumber > 24) return;
          if (free) { money[roundNumber <= 12 ? 'first' : 'second'] += 1; return; }
          spent += 1;
          if (spent === MOMENTS_PER_MAP) { third += 1; expect(facts.decisive).toBe(true); }
        }
      });
      expect(spent).toBeLessThanOrEqual(MOMENTS_PER_MAP);
      expect(Math.max(money.first, money.second)).toBeLessThanOrEqual(1);
    }
    expect(third).toBeGreaterThan(50);
  }, 30_000);

  it('guardar: você sai vivo e a arma fica com você; com o round ganhável, custa caro', () => {
    let saves = 0;
    let winnable = 0;
    let won = 0;
    for (let index = 0; index < 700; index += 1) {
      const game = table(`guardar-${index}`, 'rifler');
      let gun: string | null = null;
      const saveOf = (moment: DeskMoment) => moment.options.findIndex((option) => option.type === 'save');
      playMap(game, 'rifler', (moment) => (moment.cut && saveOf(moment) >= 0 ? saveOf(moment) as 0 | 1 | 2 : ranked(moment)[0]), {
        moment: (moment) => { gun = game.desk.myKit(moment.kills)?.gun ?? null; },
        round: (detail, moment) => {
          if (!moment?.cut || saveOf(moment) < 0) return;
          saves += 1;
          expect(detail.kills.some((kill) => kill.victimId === 'A:me')).toBe(false);
          if (gun && detail.number !== 12 && detail.number < 24 && !game.state.finished) expect(game.desk.myKit()?.gun).toBeTruthy();
          if (moment.facts.chance > 0.3) { winnable += 1; if (detail.winner === 'a') won += 1; }
        }
      });
    }
    expect(saves).toBeGreaterThan(30);
    expect(won / winnable).toBeLessThan(0.3);
  }, 30_000);
});

describe('as 330 situações', () => {
  /** Tudo o que apareceu na mesa: os fatos de cada instante em que o round podia parar. */
  function factsSeen(role: PlayerRole, maps: number, seen: (facts: MomentFacts) => void, done: () => boolean) {
    for (let index = 0; index < maps && !done(); index += 1) {
      const game = table(`fatos-${role}-${index}`, role, 80, [0, -6, 6][index % 3]);
      const spy = vi.spyOn(game.desk, 'factsAt');
      const used: string[] = [];
      while (!game.state.finished) {
        if (pendingDecision(game.state)) { autoDecide(game.state); continue; }
        game.desk.used = 0; // sem limite: o teste quer ver todos os rounds
        const moment = game.desk.advance(game.state, { context: { role, usedSituationIds: used }, comeback: 0, autoPause: role !== 'igl' || index % 2 === 0 });
        if (moment) game.desk.play(game.state, dice(moment), () => { playNextRound(game.state); });
        else playNextRound(game.state);
      }
      for (const result of spy.mock.results) if (result.type === 'return') seen(result.value);
      spy.mockRestore();
    }
  }

  it('todas têm regra, texto de quando aparecem, e conseguem aparecer num momento de verdade', () => {
    expect(ALL).toHaveLength(330);
    expect([...playRuleIds()].sort()).toEqual(ALL.map((situation) => situation.id).sort());
    for (const situation of ALL) expect(playWhen(situation).moment.length).toBeGreaterThan(3);
    const missing = new Set(ALL.map((situation) => situation.id));
    for (const role of ROLES) {
      const mine = situationsFor(role).filter((situation) => missing.has(situation.id));
      const left = () => mine.filter((situation) => missing.has(situation.id));
      factsSeen(role, 500, (facts) => { for (const situation of left()) if (facts.us && facts.them && playFits(situation, facts, role)) missing.delete(situation.id); }, () => !left().some((situation) => situation.role !== 'any' || role === 'igl'));
    }
    expect([...missing]).toEqual([]);
  }, 60_000);

  it('eco, forçar, timeout e "guarda todo mundo" são só do IGL; morto, só ele fala; sem round seguinte, ninguém guarda', () => {
    const count = { dead: 0, last: 0 };
    for (const role of ROLES) {
      factsSeen(role, 40, (facts) => {
        const plays = playsFor(role, facts).map((play) => forRole(play, role));
        if (!facts.us || !facts.them) return;
        const effects = (play: ClutchSituation) => ([0, 1, 2] as const).map((choice) => effectOf(play.id, choice, role)?.kind ?? null);
        if (role !== 'igl') for (const play of plays) for (const kind of effects(play)) expect(kind === null || kind === 'own', `${role} ${play.id} ${kind}`).toBe(true);
        if (facts.kind !== 'buy' && !facts.alive) { count.dead += 1; if (role !== 'igl') expect(plays).toEqual([]); }
        if (facts.kind !== 'buy' && facts.noTomorrow) {
          count.last += 1;
          for (const play of plays) {
            expect(play.alternatives.some((alternative) => alternative.intent === 'save'), play.id).toBe(false);
            expect(effects(play).some((kind) => kind === 'save-all' || kind === 'save-guns'), play.id).toBe(false);
          }
        }
      }, () => false);
    }
    expect(count.dead).toBeGreaterThan(100);
    expect(count.last).toBeGreaterThan(100);
  }, 30_000);
});

describe('o que faz a escolha dar certo', () => {
  const facts: MomentFacts = {
    kind: 'mid', side: 'ct', planted: false, second: 50, left: 65, us: 3, them: 3, alive: true, myKills: 0, first: 'us', last: 'them', entryDown: false,
    gun: 'm4a1', gunModel: 'm4a4', gunPrice: 3000, teamGuns: 3000, armor: true, defuser: true, money: 2000, soloRifle: false, dropped: false, picked: false, poorMate: false,
    awp: false, mateAwp: false, theirAwp: false, awpDown: false, theirAwpDown: false, ourBuy: 'full', theirBuy: 'full',
    score: { round: 9, us: 4, them: 4, winStreak: 1, lossStreak: 0, lastWon: true, money: 4000, theirMoney: 4000 },
    noTomorrow: false, decisive: false, timeoutLeft: true, afterTimeout: false, diedFirst: false, myPace: 0.7, theirAwpPace: 0.7, entryPace: 0.7, badCall: false, doubt: false, chance: 0.5
  };
  const typed = (type: PlayType): ClutchSituation => {
    const [profile, intent] = ({ team: ['team', 'support'], read: ['read', 'hold'], duel: ['gamble', 'kill'], safe: ['solid', 'hold'], save: ['solid', 'save'] } as const)[type];
    const alternative = { text: 'x', profile, intent };
    return { id: 'x-1', role: 'any', side: 'any', text: 'x', alternatives: [alternative, alternative, alternative] };
  };
  const fit = (type: PlayType, me: Partial<CallProfile>, on: Partial<MomentFacts> = {}) => weighOptions(typed(type), { ...plainProfile(80, 80, 60), ...me }, { ...facts, ...on }, 80)[0].fit;

  it('entrosamento e fase sobem a jogada em time; Mira, Mental, Clutch, forma e constância sobem a solo e a segura', () => {
    expect(fit('team', { bond: 90 })).toBeGreaterThan(fit('team', { bond: 40 }) + 0.3);
    expect(fit('team', { phase: 1 })).toBeGreaterThan(fit('team', { phase: -1 }) + 0.2);
    expect(fit('team', { speaks: false })).toBeLessThan(fit('team', {}));
    expect(fit('duel', { aim: 95 })).toBeGreaterThan(fit('duel', { aim: 70 }) + 0.3);
    expect(fit('duel', { form: 3 })).toBeGreaterThan(fit('duel', { form: -3 }));
    expect(fit('duel', { fatigue: 90 })).toBeLessThan(fit('duel', {}));
    expect(fit('duel', { awp: 95 }, { awp: true })).toBeGreaterThan(fit('duel', { awp: 70 }, { awp: true }));
    expect(fit('read', { mental: 95 })).toBeGreaterThan(fit('read', { mental: 65 }) + 0.3);
    expect(fit('read', { clutch: 95 }, { us: 1 })).toBeGreaterThan(fit('read', { clutch: 65 }, { us: 1 }) + 0.3);
    expect(fit('safe', { consistency: 95 })).toBeGreaterThan(fit('safe', { consistency: 65 }));
    expect(fit('safe', {}, { us: 5 })).toBeGreaterThan(fit('safe', {}, { us: 1 }));
    // Mira não muda a jogada em time, entrosamento não muda o duelo.
    expect(fit('team', { aim: 95 })).toBe(fit('team', { aim: 70 }));
    expect(fit('duel', { bond: 90 })).toBe(fit('duel', { bond: 40 }));
  });

  it('guardar só é boa ideia com o round quase perdido e uma arma cara', () => {
    expect(fit('save', {}, { chance: 0.05 })).toBeGreaterThan(fit('save', {}, { chance: 0.4 }) + 0.8);
    expect(fit('save', {}, { chance: 0.05 })).toBeGreaterThan(fit('save', {}, { chance: 0.05, gunPrice: 500 }));
  });

  const view = (type: PlayType, value: number): OptionView => ({ type, fit: value, reasons: [] });
  const judge = (level: number, choice: 0 | 1 | 2, chance = 0.5, seed = 'sem-resposta', rival = -40) => judgeCall({
    options: [view('duel', 0.5), view('safe', 0.2), view('read', -0.4)], choice, me: plainProfile(level, level, 60), facts: { ...facts, chance }, rival, seed, money: false, givesUp: false
  });

  it('nível maior amplia o acerto e não amplia o erro; nada chega a 100% nem a 0%', () => {
    const seed = Array.from({ length: 50 }, (_, index) => `s${index}`).find((candidate) => !judge(80, 0, 0.5, candidate).answered)!;
    const gain = (level: number) => { const { before, after } = judge(level, 0, 0.5, seed); return after - before; };
    expect(gain(65)).toBeGreaterThan(0);
    expect(gain(80)).toBeGreaterThan(gain(65));
    expect(gain(95)).toBeGreaterThan(gain(80) * 1.5);
    const loss = (level: number) => { const { before, after } = judge(level, 2, 0.5, seed); return before - after; };
    expect(loss(80)).toBeGreaterThan(0);
    expect(loss(95)).toBeCloseTo(loss(65), 8);
    for (const chance of [0.02, 0.1, 0.5, 0.9, 0.98]) for (const choice of [0, 1, 2] as const) {
      const { after } = judge(99, choice, chance, seed);
      expect(after).toBeGreaterThanOrEqual(0.02);
      expect(after).toBeLessThanOrEqual(0.98);
    }
    expect(levelImpact(80)).toBe(1);
  });

  it('o rival também responde: corta parte do ganho, e o mais forte responde mais', () => {
    const seeds = Array.from({ length: 300 }, (_, index) => `r${index}`);
    const answered = (rival: number) => seeds.filter((seed) => judge(80, 0, 0.5, seed, rival).answered);
    expect(answered(8).length).toBeGreaterThan(answered(-6).length);
    const hit = judge(80, 0, 0.5, answered(0)[0], 0);
    const free = judge(80, 0, 0.5, seeds.find((seed) => !answered(0).includes(seed))!, 0);
    expect(hit.after).toBeLessThan(free.after);
    expect(hit.after).toBeGreaterThan(hit.before);
    expect([replyChance(-50), replyChance(0), replyChance(50)]).toEqual([0.15, 0.33, 0.55]);
  });

  it('cada função tem o seu peso: o AWPer com a AWP é quem mais muda o round, e o suporte que estudou rende mais em time', () => {
    const of = (role: PlayerRole, type: PlayType, on: Partial<MomentFacts> = {}, studied = false) => roleImpact(type, { role, studied }, { ...facts, ...on });
    const top = (role: PlayerRole, on: Partial<MomentFacts> = {}) => Math.max(...(['duel', 'read', 'team', 'safe'] as const).map((type) => of(role, type, on)));
    for (const role of ROLES) if (role !== 'awper') expect(top('awper', { awp: true })).toBeGreaterThan(top(role));
    expect(of('awper', 'duel', { awp: true })).toBeGreaterThan(of('awper', 'duel'));
    // Cada um brilha no que é dele.
    expect(of('entry', 'duel')).toBeGreaterThan(of('entry', 'read'));
    expect(of('lurker', 'read')).toBeGreaterThan(of('lurker', 'team'));
    expect(of('support', 'team')).toBeGreaterThan(of('support', 'duel'));
    expect(of('igl', 'team')).toBeGreaterThan(of('igl', 'duel'));
    expect(of('support', 'team', {}, true)).toBeGreaterThan(of('support', 'team'));
    expect(of('support', 'team', {}, true) / of('support', 'team')).toBeGreaterThan(of('rifler', 'team', {}, true) / of('rifler', 'team'));
    // A tela diz o motivo: função e estudo entram no encaixe.
    expect(fit('duel', { role: 'entry' }, { kind: 'open' })).toBeGreaterThan(fit('duel', {}, { kind: 'open' }));
    expect(fit('team', { role: 'support', support: 95 })).toBeGreaterThan(fit('team', { role: 'support', support: 70 }) + 0.2);
    expect(fit('read', { studied: true })).toBeGreaterThan(fit('read', {}));
    // Nem o AWPer de 99 com tudo a favor chega perto de garantir o round.
    const seed = Array.from({ length: 50 }, (_, index) => `s${index}`).find((candidate) => !judge(80, 0, 0.5, candidate).answered)!;
    const { after } = judgeCall({ options: [view('duel', 0.5), view('safe', 0.2), view('read', -0.4)], choice: 0, me: { ...plainProfile(99, 80, 90), role: 'awper', studied: true }, facts: { ...facts, awp: true }, rival: -40, seed, money: false, givesUp: false });
    expect(after).toBeLessThan(0.78);
  });

  it('o ensaio da semana pesa só no momento da função, e nem com tudo somado o round fica garantido', () => {
    const moments: Array<[PlayerRole, PlayType, Partial<MomentFacts>, PlayType]> = [
      ['entry', 'duel', { kind: 'open' }, 'safe'], ['awper', 'duel', { awp: true }, 'team'], ['support', 'team', { us: 3 }, 'duel'],
      ['lurker', 'read', { kind: 'mid' }, 'team'], ['rifler', 'safe', { gunPrice: 2900 }, 'read']
    ];
    for (const [role, type, on, other] of moments) {
      const at = { ...facts, alive: true, ...on };
      const gain = (one: PlayType) => roleImpact(one, { role, drilled: true }, at) / roleImpact(one, { role }, at);
      expect(gain(type)).toBeCloseTo(role === 'awper' ? 1 : 1.12, 5);
      expect(gain(other)).toBe(1);
      expect(fit(type, { role, drilled: true }, { alive: true, ...on })).toBeCloseTo(fit(type, { role }, { alive: true, ...on }) + 0.08, 5);
    }
    // O AWPer bom já está no teto do acerto: o ensaio dele corta três de cada quatro atrasos, só com a AWP na mão.
    const late = (on: Partial<MomentFacts>, drilled: boolean, awp = 90) => 1 - onTime('duel', { ...plainProfile(90, 80, 60), awp, role: 'awper', drilled }, { ...facts, alive: true, ...on });
    expect(late({ awp: true }, true)).toBeCloseTo(late({ awp: true }, false) / 4, 5);
    expect(late({ awp: true }, true, 99)).toBeGreaterThan(0);
    expect(late({ awp: false }, true)).toBe(late({ awp: false }, false));
    const seed = Array.from({ length: 50 }, (_, index) => `s${index}`).find((candidate) => !judge(80, 0, 0.5, candidate).answered)!;
    const { after } = judgeCall({ options: [view('duel', 0.5), view('safe', 0.2), view('read', -0.4)], choice: 0, me: { ...plainProfile(99, 80, 90), role: 'awper', studied: true, drilled: true }, facts: { ...facts, awp: true }, rival: -40, seed, money: false, givesUp: false });
    expect(after).toBeLessThan(0.78);
  });

  it('quase empate não é erro, e "escolha ruim" só quando fica longe da melhor', () => {
    const quality = (fits: [number, number, number], choice: 0 | 1 | 2) => judgeCall({
      options: [view('duel', fits[0]), view('safe', fits[1]), view('read', fits[2])], choice, me: plainProfile(80, 80, 60), facts, rival: 0, seed: 'q', money: false, givesUp: false
    }).quality;
    expect(quality([0.5, 0.46, 0.1], 1)).toBe('good');
    expect(quality([0.5, 0.42, 0.38], 2)).toBe('ok');
    expect(quality([0.5, 0.42, 0.1], 2)).toBe('bad');
    expect(verdictLine('good', { type: 'duel', fit: 1, reasons: [{ text: 'Sua Mira é melhor que a deles', good: true, strong: true }] }, { text: 'X', view: view('duel', 1) })).toBe('Sua Mira é melhor que a deles.');
  });

  it('timing: em time depende do entrosamento e da fase; no solo, só de você', () => {
    const chance = (type: PlayType, me: Partial<CallProfile> = {}, on: Partial<MomentFacts> = {}) => timingChance(type, { ...plainProfile(80, 80, 60), ...me }, { ...facts, ...on });
    expect(chance('team', { bond: 90 })).toBeGreaterThan(chance('team', { bond: 30 }) + 0.25);
    expect(chance('team', { phase: 1 })).toBeGreaterThan(chance('team', { phase: -1 }));
    expect(chance('team', { speaks: false })).toBeLessThan(chance('team') - 0.1);
    expect(chance('team', { aim: 99, mental: 99 })).toBe(chance('team', { aim: 60, mental: 60 }));
    for (const type of ['duel', 'read'] as const) expect(chance(type, { bond: 99, phase: 1 })).toBe(chance(type, { bond: 20, phase: -1 }));
    expect(chance('duel', { aim: 95 })).toBeGreaterThan(chance('duel', { aim: 65 }) + 0.1);
    expect(chance('read', { mental: 95 })).toBeGreaterThan(chance('read', { mental: 65 }) + 0.1);
    // Time que não se entende: a jogada solo de quem tem mão sai mais na hora que a do time. Time entrosado: o contrário.
    expect(chance('duel', { aim: 92, bond: 30 })).toBeGreaterThan(chance('team', { aim: 92, bond: 30 }) + 0.2);
    expect(chance('team', { bond: 92, phase: 1 })).toBeGreaterThan(chance('duel', { bond: 92 }) + 0.05);
    expect(chance('save')).toBe(1);
    for (const type of ['team', 'read', 'duel', 'safe'] as const) { expect(chance(type, { bond: 100, phase: 1, aim: 99, mental: 99, consistency: 99, form: 3 })).toBeLessThan(1); expect(chance(type, { bond: 0, phase: -1, speaks: false, fatigue: 100 })).toBeGreaterThan(0.3); }
  });

  it('fora da hora, a escolha certa continua certa mas custa o round; compra e timeout não têm hora', () => {
    const call = (seed: string, timed: boolean, choice: 0 | 1 | 2 = 0) => judgeCall({
      options: [view('team', 0.5), view('safe', 0.2), view('read', -0.4)], choice, me: plainProfile(80, 80, 40), facts, rival: -40, seed, money: false, givesUp: false, timed
    });
    const seeds = Array.from({ length: 200 }, (_, index) => `t${index}`);
    const late = seeds.find((seed) => call(seed, true).timing === 'off')!;
    const sharp = seeds.find((seed) => call(seed, true).timing === 'on' && !call(seed, true).answered)!;
    expect(call(late, true).quality).toBe('good');
    expect(call(late, true).after).toBeLessThan(call(late, true).before);
    expect(call(sharp, true).after).toBeGreaterThan(call(sharp, true).before);
    expect(call(late, false).timing).toBeNull();
    expect(call(late, false).after).toBeGreaterThan(call(late, false).before);
    const good: OptionView = { type: 'team', fit: 1, reasons: [{ text: 'O time está entrosado', good: true }] };
    expect(verdictLine('good', good, { text: 'X', view: good }, 'off')).toBe('O time está entrosado, mas o time não entrou junto.');
  });

  it('todo coach fala, o de mais tática acerta mais, e nenhum acerta sempre', () => {
    const options = [view('duel', 0.1), view('safe', 0.6), view('read', -0.4)];
    const hits = (tactics: number) => { const rng = createSeededRng(`coach-${tactics}`); return Array.from({ length: 2000 }, () => coachTipFor(options, tactics, rng)).filter((tip) => { expect(tip.right).toBe(tip.choice === 1); return tip.right; }).length / 2000; };
    const [weak, middle, elite] = [hits(70), hits(82), hits(92)];
    expect(weak).toBeGreaterThan(0.44);
    expect(weak).toBeLessThan(0.56);
    expect(middle).toBeGreaterThan(weak + 0.1);
    expect(elite).toBeGreaterThan(middle + 0.1);
    expect(coachReads(99)).toBeLessThan(1);
    expect([92, 82, 72, 60].map(coachReadsLabel)).toEqual(['acerta quase sempre', 'acerta mais do que erra', 'acerta metade das vezes', 'erra mais do que acerta']);
  });

  it('o coach só fala quando houve pausa há pouco, de qualquer lado; sem coach, ninguém fala', () => {
    const half = (round: number) => (round <= 24 ? Math.ceil(round / 12) : 2 + Math.ceil((round - 24) / 3));
    let spoke = 0;
    let quiet = 0;
    for (let index = 0; index < 60; index += 1) {
      const pauses: number[] = [];
      playMap(table(`coach-${index}`, 'rifler'), 'rifler', dice, {
        coach: 90,
        round: (detail, moment) => {
          if (detail.timeout) pauses.push(detail.number);
          if (!moment) return;
          const recent = pauses.some((round) => detail.number - round < 3 && half(round) === half(detail.number));
          expect(Boolean(moment.coach), `coach-${index} R${detail.number}`).toBe(recent);
          if (moment.coach) spoke += 1; else quiet += 1;
        }
      });
      playMap(table(`coach-${index}`, 'rifler'), 'rifler', dice, { moment: (moment) => expect(moment.coach).toBeNull() });
    }
    expect(spoke).toBeGreaterThan(20);
    expect(quiet).toBeGreaterThan(20);
  }, 30_000);

  it('a tela mostra só fatos: você, o time e eles; na pergunta de dinheiro, só carteira', () => {
    const me = { ...plainProfile(80, 80, 60), aim: 88, mental: 81, awp: 93 };
    const labels = (known: ReturnType<typeof knownFacts>) => known.map((fact) => fact.label);
    expect(knownFacts(me, facts, 83.4, null, false).slice(0, 2)).toEqual([{ label: 'Sua Mira', value: '88' }, { label: 'Seu Mental', value: '81' }]);
    expect(knownFacts(me, facts, 83.4, null, false)).toContainEqual({ label: 'Nível deles', value: '83' });
    expect(labels(knownFacts(me, { ...facts, awp: true }, 83, null, false))[0]).toBe('Sua AWP');
    expect(labels(knownFacts(me, { ...facts, us: 1 }, 83, null, false))).toEqual(['Sua Mira', 'Seu Mental', 'Seu Clutch', 'Nível deles']);
    expect(labels(knownFacts(me, { ...facts, us: 3, alive: false }, 83, null, false))).toEqual(['Seu comando', 'Entrosamento', 'Nível deles']);
    expect(labels(knownFacts(me, facts, 83, { ours: 2100, theirs: 4300, next: 4500 }, false))).toEqual(['Seu time', 'Time deles', 'Se perder este', 'Perdidos seguidos']);
    expect(knownFacts({ ...me, form: -3, fatigue: 80, phase: -1, speaks: false }, { ...facts, us: 2 }, 83, null, true).length).toBe(5);
    // Um de cada lado do normal: o que atrapalha vem antes do que ajuda.
    expect(knownFacts({ ...me, fatigue: 80, phase: 1 }, facts, 83, null, false).at(-1)).toEqual({ label: 'Cansaço', value: 'alto' });
  });
});

describe('a pausa de cada coach', () => {
  const coach = (id: string, discipline = 75, aggression = 80) => ({ id: `coach:${id}`, discipline, aggression });

  it('uns param no primeiro round perdido, a maioria espera 2 ou 3, outros deixam 5 ou 6; o mesmo coach mantém o costume', () => {
    const count = [0, 0, 0, 0, 0, 0, 0];
    for (let index = 0; index < 3000; index += 1) {
      const habit = pauseHabitOf('carreira', coach(`c${index}`));
      expect(habit).toBe(pauseHabitOf('carreira', { ...coach(`c${index}`), id: `coach:outro-time:c${index}` }));
      count[habit] += 1;
    }
    expect(count[0]).toBe(0);
    for (const after of [1, 2, 3, 4, 5, 6]) expect(count[after], `${after}`).toBeGreaterThan(120);
    expect(count[2] + count[3]).toBeGreaterThan(count[5] + count[6]);
    // Coach agressivo deixa jogar mais que o disciplinado.
    const mean = (discipline: number, aggression: number) => Array.from({ length: 800 }, (_, index) => pauseHabitOf('x', coach(`m${index}`, discipline, aggression))).reduce((sum, value) => sum + value, 0) / 800;
    expect(mean(70, 90)).toBeGreaterThan(mean(90, 70) + 0.4);
  });

  it('a fase do time mexe na conta, e o half varia um round para cada lado, sempre entre 1 e 6', () => {
    expect([pauseAfterFor(3, -1), pauseAfterFor(3, 0), pauseAfterFor(3, 1)]).toEqual([2, 3, 4]);
    expect([pauseAfterFor(1, -1), pauseAfterFor(6, 1)]).toEqual([1, 6]);
    expect([pauseThisHalf(3, 0.05), pauseThisHalf(3, 0.5), pauseThisHalf(3, 0.95)]).toEqual([2, 3, 4]);
  });

  it('no mapa, os dois lados pedem na conta do próprio coach; nunca na virada de lado, e no match point ninguém guarda a pausa', () => {
    const seen = { early: 0, late: 0, mine: 0, theirs: 0 };
    for (let index = 0; index < 160; index += 1) {
      const game = table(`pausa-${index}`, 'rifler');
      const after = { a: 1 + (index % 6), b: 1 + ((index + 3) % 6) };
      for (const side of ['a', 'b'] as const) game.state.teams[side].team = { ...game.state.teams[side].team, timeoutAfter: after[side] };
      const { details, rounds } = playMap(game, 'rifler', dice);
      for (const detail of details) {
        if (!detail.timeout) continue;
        const side = detail.timeout;
        const before = details.slice(0, detail.number - 1);
        let lost = 0;
        for (let at = before.length - 1; at >= 0 && before[at].winner !== side; at -= 1) lost += 1;
        expect([1, 13]).not.toContain(detail.number);
        const foe = rounds[detail.number - 2][side === 'a' ? 'b' : 'a'];
        if (foe !== 12 && detail.number < 24) expect(lost, `round ${detail.number}`).toBeGreaterThanOrEqual(Math.max(1, after[side] - 1));
        seen[side === 'a' ? 'mine' : 'theirs'] += 1;
        if (lost <= 1) seen.early += 1;
        if (lost >= 5) seen.late += 1;
      }
    }
    for (const value of Object.values(seen)) expect(value).toBeGreaterThan(10);
  }, 30_000);
});

describe('embalo e viradas', () => {
  const score = (text: string): RoundScore[] => { let a = 0; let b = 0; return [...text].map((letter) => (letter === 'a' ? { a: ++a, b, overtime: false } : { a, b: ++b, overtime: false })); };

  it('round decisivo: match point, três derrotas seguidas ou cinco atrás', () => {
    expect(decisiveFor(score('ababab'), 'a')).toBeNull();
    expect(decisiveFor(score('aabbb'), 'a')).toBe('streak');
    expect(decisiveFor(score('bbbbabbab'), 'a')).toBe('behind');
    expect(decisiveFor(score('aaaaaaaaaaaab'), 'b')).toBe('match-point');
  });

  it('o embalo nasce de round decisivo ganho, encolhe em três rounds, acaba na derrota e nunca nasce se o rival responde', () => {
    const before = score('aabbb');
    const born = runAfter(null, before, 'a', 0, 0.99);
    expect(born).toEqual({ side: 'a', left: 3 });
    expect(runAfter(null, before, 'a', 0, 0.01)).toBeNull();
    const pushes = [3, 2, 1].map((left) => runEdge({ side: 'a', left }, 'a'));
    expect(pushes[0]).toBe(RUN_EDGE);
    expect(pushes[0]).toBeGreaterThan(pushes[1]);
    expect(pushes[1]).toBeGreaterThan(pushes[2]);
    expect(runEdge(born, 'b')).toBe(-RUN_EDGE);
    expect(runAfter(born, score('aabbba'), 'b', 0, 0.99)).toBeNull();
    expect(RUN_EDGE).toBeLessThan(MAX_ROUND_PUSH);
  });

  it('viradas de 5-12 e 2-10 acontecem para os dois lados, e quem está na frente continua ganhando quase sempre', () => {
    const seen: Record<string, [number, number]> = { '5-12': [0, 0], '2-10': [0, 0], '3-9': [0, 0] };
    const sides = new Set<TeamSide>();
    for (let index = 0; index < 2500; index += 1) {
      const { rounds, winner } = playMap(table(`virada-${index}`, 'rifler'), 'rifler', null);
      for (const { a, b } of rounds) for (const [side, key] of [['a', `${a}-${b}`], ['b', `${b}-${a}`]] as Array<[TeamSide, string]>) {
        if (!seen[key]) continue;
        seen[key][1] += 1;
        if (winner === side) { seen[key][0] += 1; sides.add(side); }
      }
    }
    const rate = (key: string) => seen[key][0] / seen[key][1];
    expect([...sides].sort()).toEqual(['a', 'b']);
    expect(rate('5-12')).toBeGreaterThan(0.005);
    expect(rate('5-12')).toBeLessThan(0.05);
    expect(rate('2-10')).toBeGreaterThan(0.02);
    expect(rate('2-10')).toBeLessThan(0.12);
    expect(rate('3-9')).toBeLessThan(0.18);
  }, 30_000);
});

describe('dinheiro e arma de cada jogador', () => {
  const context = (over: Partial<BuyContext> = {}): BuyContext => ({ side: 't', pistolRound: false, allIn: false, plan: null, savedForBuy: false, awpers: [], seed: 'w', rng: createSeededRng('w'), ...over });
  const five = (side: 'a' | 'b', money: number, map: 'ct' | 't' = 't'): Kit[] => Array.from({ length: 5 }, (_, index) => freshKit(`${side}${index}`, map, money));
  const kill = (killer: string, victim: string, second = 20): RoundKill => ({ killerId: killer, killerName: killer, killerSide: killer[0] as TeamSide, victimId: victim, victimName: victim, weapon: 'ak47', headshot: false, second }) as RoundKill;
  const luck = () => 1;

  it('eco é eco: ninguém compra rifle; com dinheiro sai compra cheia; forçar gasta o que tem', () => {
    const eco = five('a', 2400);
    expect(buyRound(eco, context({ plan: 'eco' })).economy.buy).toBe('eco');
    expect(eco.some((kit) => isRifle(kit.gun))).toBe(false);
    const full = five('a', 5200);
    expect(buyRound(full, context()).economy.buy).toBe('full');
    expect(full.filter((kit) => isRifle(kit.gun)).length).toBeGreaterThanOrEqual(4);
    const force = five('a', 2400);
    buyRound(force, context({ plan: 'force' }));
    expect(force.reduce((sum, kit) => sum + kit.money, 0)).toBeLessThan(eco.reduce((sum, kit) => sum + kit.money, 0));
    for (const kit of [...eco, ...full, ...force]) expect(kit.money).toBeGreaterThanOrEqual(0);
  });

  it('o AWPer com dinheiro compra a AWP: com rifle na mão ele passa o rifle, e nunca saem duas', () => {
    let bought = 0;
    for (let index = 0; index < 200; index += 1) {
      const kits = five('a', 6000);
      kits[0].gun = 'ak47';
      buyRound(kits, context({ awpers: ['a0'], rng: createSeededRng(`awp:${index}`) }));
      if (kits.some((kit) => kit.id === 'a0' && kit.gun === 'awp')) bought += 1;
      expect(kits.filter((kit) => kit.gun === 'awp').length).toBeLessThanOrEqual(1);
      expect(kits.every((kit) => isRifle(kit.gun) && kit.money >= 0)).toBe(true);
    }
    expect(bought).toBeGreaterThan(150);
    const poor = five('a', 4700);
    buyRound(poor, context({ awpers: ['a0'] }));
    expect(poor[0].gun).not.toBe('awp');
  });

  it('quem sobrevive fica com a arma; quem morre perde; derrota seguida paga mais; TR vivo no fim do tempo não recebe', () => {
    const kits = { a: five('a', 4500), b: five('b', 4500, 'ct') };
    for (const side of ['a', 'b'] as const) buyRound(kits[side], context({ side: side === 'a' ? 't' : 'ct' }));
    const money = kits.a.map((kit) => kit.money);
    const steps = settleRound(kits, { a: 1, b: 1 }, { winner: 'b', ending: 'time', sides: { a: 't', b: 'ct' }, kills: [kill('b0', 'a0')] }, luck);
    expect(kits.a[0].gun).toBeNull();
    expect(kits.a[1].gun).not.toBeNull();
    expect(kits.a[0].money).toBe(money[0] + LOSS_BONUS[1]);
    expect(kits.a[1].money).toBe(money[1]);
    expect(steps).toEqual({ a: 2, b: 0 });
  });

  it('cada half começa com $800 por jogador', () => {
    const game = table('half', 'rifler');
    game.desk.startHalf(game.state, false);
    for (const kit of [...game.desk.kits.a, ...game.desk.kits.b]) expect([kit.money, kit.gun]).toEqual([START_MONEY, null]);
  });
});

describe('o relógio e o feed', () => {
  it('a C4 conta 40 segundos do plant de verdade', () => {
    expect(clockAt(30)).toEqual({ planted: false, left: 85 });
    expect(clockAt(80, 70)).toEqual({ planted: true, left: 30 });
    expect(clockText(72)).toBe('1:12');
    expect(clockText(9)).toBe('0:09');
  });

  it('o feed põe o plant e o fim do round na hora certa, só na carreira', () => {
    const kills = [{ second: 20 }, { second: 90 }] as RoundKill[];
    const round = { kills, ending: 'bomb' as const, bomb: { plantSecond: 70 } };
    expect(feedEvents(round, true).map((event) => event.mark ?? 'kill')).toEqual(['kill', 'plant', 'kill', 'bomb']);
    expect(feedEvents(round, false).map((event) => event.mark ?? 'kill')).toEqual(['kill', 'kill']);
  });

  it('a chance na tela segue vivos, C4 e lado', () => {
    expect(chanceNow(0.5, 'ct', false, 60, 5, 3)).toBeGreaterThan(chanceNow(0.5, 'ct', false, 60, 3, 5));
    expect(chanceNow(0.5, 'ct', true, 30, 3, 3)).toBeLessThan(chanceNow(0.5, 'ct', false, 60, 3, 3));
    expect(chanceNow(0.5, 't', true, 30, 1, 3) + chanceNow(0.5, 'ct', true, 30, 3, 1)).toBeCloseTo(1, 5);
  });
});
