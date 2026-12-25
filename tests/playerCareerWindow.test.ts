// tests/playerCareerWindow.test.ts
// A janela de transferências do fim do ano: perto de 2 trocas por time, gente real nova no seu time, a sua vaga e as
// temporadas já jogadas intactas, e o overall que o Tier S e o Tier A pedem para chamar alguém.
import { afterEach, describe, expect, it } from 'vitest';
import { chooseStartingOrg, createPlayerCareer, finishSeason, startSeason, type PlayerCareerState } from '../src/lib/game/playerCareer/engine';
import { memberNick, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { overallNeeded } from '../src/lib/game/playerCareer/offers';
import { ensureSquad, matesOf, registerCareerWorld, squadChanges } from '../src/lib/game/playerCareer/squad';
import { isInvented, orgIn, registerTransferWindow, rosterIn, sceneWorld, worldRosterIn } from '../src/lib/game/playerCareer/world';

const seeds: string[] = [];
afterEach(() => { for (const seed of seeds.splice(0)) registerTransferWindow(seed, undefined); });

const newCareer = (seed: string): PlayerCareerState => {
  seeds.push(seed);
  const career = { ...createPlayerCareer({ nick: 'tester', country: 'Brazil', role: 'rifler', seed }), realYear: undefined };
  const next = chooseStartingOrg(career, career.pendingDraw!.find((option) => option.kind === 'real')!.orgId);
  registerCareerWorld(next);
  return next;
};
/** Fecha a temporada sem jogar os campeonatos (todos com o mesmo rating) e fica no time. */
const turn = (state: PlayerCareerState): PlayerCareerState => {
  registerCareerWorld(state);
  const started = startSeason(state);
  const calendar = started.calendar!.map((entry) => ({ ...entry, status: 'PLAYED' as const, result: { name: entry.name, placement: 'Quartas' as const, rating: 1.1, seriesWins: 1, seriesLosses: 1 } }));
  const closed = { ...finishSeason({ ...started, calendar } as PlayerCareerState), pendingOffers: null, released: false, sold: false };
  registerCareerWorld(closed);
  return closed;
};
const nicks = (seed: string, season: number, orgId: string) => worldRosterIn(seed, season, orgId).map((member) => memberNick(member).toLowerCase());

describe('janela de transferências', () => {
  it('cada time do Tier S ao Tier B troca perto de 2 titulares por ano, com 5 por time e ninguém em dois', () => {
    let changes = 0;
    let teams = 0;
    for (const seed of ['janela-a', 'janela-b']) {
      newCareer(seed);
      for (let season = 2; season <= 5; season += 1) {
        const world = sceneWorld(seed, season);
        const real = [...world.rosters.values()].flat().filter((member) => !isInvented(member)).map((member) => member.nick.toLowerCase());
        // A coleta já traz alguns nicks repetidos: a janela não pode criar mais nenhum.
        const start = [...sceneWorld(seed, 1).rosters.values()].flat().filter((member) => !isInvented(member)).map((member) => member.nick.toLowerCase());
        expect(real.length - new Set(real).size).toBeLessThanOrEqual(start.length - new Set(start).size);
        for (const org of sceneOrgs.filter((candidate) => candidate.level <= 3)) {
          const before = nicks(seed, season - 1, org.id);
          const now = nicks(seed, season, org.id);
          expect(now).toHaveLength(before.length);
          changes += now.filter((nick) => !before.includes(nick)).length;
          teams += 1;
        }
      }
    }
    expect(changes / teams).toBeGreaterThan(1.7);
    expect(changes / teams).toBeLessThan(2.4);
  });

  it('no seu time chega gente real todo ano, a sua vaga não é mexida e a tela sabe de onde cada um veio', () => {
    let arrivals = 0;
    let years = 0;
    for (const seed of ['meu-1', 'meu-2', 'meu-3']) {
      let state = newCareer(seed);
      for (let year = 0; year < 4; year += 1) {
        const mates = matesOf(state).map((mate) => mate.player.nickname!.toLowerCase());
        const orgId = state.orgId;
        state = turn(state);
        if (state.orgId !== orgId) break;
        const now = matesOf(state).map((mate) => mate.player.nickname!.toLowerCase());
        const fresh = now.filter((nick) => !mates.includes(nick));
        const moves = squadChanges(state)!;
        expect(moves.arrived.map((entry) => entry.nick.toLowerCase()).sort()).toEqual([...fresh].sort());
        expect(fresh.length).toBeGreaterThanOrEqual(1);
        expect(new Set(now).size).toBe(4);
        arrivals += fresh.length;
        years += 1;
      }
    }
    expect(years).toBeGreaterThan(8);
    expect(arrivals / years).toBeGreaterThan(1.5);
    expect(arrivals / years).toBeLessThan(2.8);
  });

  it('ninguém volta direto para o time de onde acabou de sair, e nunca trocam os quatro parceiros de uma vez', () => {
    for (const seed of ['volta-1', 'volta-2']) {
      let state = newCareer(seed);
      for (let year = 0; year < 5; year += 1) {
        const orgId = state.orgId;
        const last = sceneWorld(seed, state.seasonNumber).transfers;
        state = turn(state);
        const from = new Map(last.flatMap((move) => [[move.nick, move.fromId], [move.swappedNick, move.toId]] as Array<[string, string]>));
        const now = sceneWorld(seed, state.seasonNumber).transfers.slice(-150);
        for (const move of now) {
          expect(from.get(move.nick)).not.toBe(move.toId);
          expect(from.get(move.swappedNick)).not.toBe(move.fromId);
        }
        if (state.orgId === orgId) expect(now.filter((move) => move.fromId === orgId || move.toId === orgId).length).toBeLessThanOrEqual(3);
      }
    }
  });

  it('a virada nova não refaz as anteriores (o mundo guardado continua valendo)', () => {
    const state = turn(turn(newCareer('guarda')));
    const before = [2, 3].map((season) => sceneWorld('guarda', season));
    turn(state);
    expect([2, 3].map((season) => sceneWorld('guarda', season))).toEqual(before);
    expect(sceneWorld('guarda', 2)).toBe(before[0]);
  });

  it('save de antes: as temporadas jogadas não mudam; a janela liga na seguinte', () => {
    const { windowFrom: _drop, ...old } = { ...newCareer('velho'), seasonNumber: 4 };
    registerTransferWindow('velho', undefined);
    const played = [1, 2, 3, 4].map((season) => sceneOrgs.slice(0, 60).map((org) => nicks('velho', season, org.id).join()));
    const opened = ensureSquad(old as PlayerCareerState);
    expect(opened.windowFrom).toBe(5);
    registerCareerWorld(opened);
    expect([1, 2, 3, 4].map((season) => sceneOrgs.slice(0, 60).map((org) => nicks('velho', season, org.id).join()))).toEqual(played);
  });

  it('trocar de time depois não reescreve as viradas que já aconteceram', () => {
    let state = newCareer('fixo');
    state = turn(turn(state));
    const seen = [2, 3].map((season) => sceneOrgs.slice(0, 80).map((org) => sceneWorld('fixo', season).rosters.get(org.id)!.map((member) => member.nick).join()));
    const other = sceneOrgs.find((org) => org.level === 2 && org.id !== state.orgId)!;
    const moved = { ...state, orgId: other.id, seatsTaken: [...state.seatsTaken, { orgId: other.id, nick: memberNick(rosterIn('fixo', 3, other.id)[0]), viaRole: true, season: 3 }] } as PlayerCareerState;
    registerCareerWorld(moved);
    expect([2, 3].map((season) => sceneOrgs.slice(0, 80).map((org) => sceneWorld('fixo', season).rosters.get(org.id)!.map((member) => member.nick).join()))).toEqual(seen);
  });
});

describe('o overall que o clube pede', () => {
  it('Tier S pede perto do nível dos titulares, o jovem ganha desconto e do Tier B para baixo não há régua', () => {
    const vitality = orgIn('regua', 1, sceneOrgs.find((org) => org.name === 'Vitality')!.id)!;
    const adult = overallNeeded({ age: 25 }, vitality, 0)!;
    expect(adult).toBeGreaterThanOrEqual(84);
    expect(adult).toBeLessThanOrEqual(90);
    expect(overallNeeded({ age: 18 }, vitality, 0)).toBe(adult - 3);
    const small = sceneOrgs.find((org) => org.level === 3)!;
    expect(overallNeeded({ age: 25 }, small, 3)).toBeNull();
  });
});
