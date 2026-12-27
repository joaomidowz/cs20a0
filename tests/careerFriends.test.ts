// tests/careerFriends.test.ts
// Amigos, dupla numa proposta e rival que fica para trás.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, levelIn, offerFrom, startSeason, type PlayerCareerState, type TournamentResult } from '../src/lib/game/playerCareer/engine';
import { memberNick, sceneOrgs } from '../src/lib/game/playerCareer/data';
import { acceptWithDuo, askDuo, chooseDuo, duoOf, duoTogether, FRIEND_AT, friendOf, friendViews, meetContact, playTogether, trackFriends, type Friend } from '../src/lib/game/playerCareer/friends';
import { closeRivalries, oldRivals, rivalViews, type Rivalry } from '../src/lib/game/playerCareer/rivals';
import { matesOf, registerCareerWorld } from '../src/lib/game/playerCareer/squad';
import { orgIn, worldOrgOfNick, worldRosters } from '../src/lib/game/playerCareer/world';

function career(seed: string, org: string, more: Partial<PlayerCareerState> = {}): PlayerCareerState {
  const orgId = sceneOrgs.find((item) => item.name === org)!.id;
  const base = createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'support', seed });
  const state = startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 90, age: 24, ...more });
  registerCareerWorld(state);
  return state;
}
const friend = (nick: string, more: Partial<Friend> = {}): Friend => ({ nick, role: 'rifler', bond: 80, since: 2026, origin: 'mate', wins: 0, losses: 0, ...more });
const result = { name: 'x', placement: 'Quartas', rating: 1, seriesWins: 0, seriesLosses: 1, opponents: [] } as unknown as TournamentResult;

describe('amigos', () => {
  it('parceiro muito próximo vira amigo e a amizade fica depois da troca de time', () => {
    const state = career('amigos-1', 'FURIA');
    const mate = matesOf(state)[0];
    const close = { ...state, relationships: { ...state.relationships, [mate.player.id]: FRIEND_AT + 5 } };
    const after = trackFriends(close, result);
    expect(friendOf(after.state, mate.player.nickname!)).not.toBeNull();
    const moved = { ...after.state, orgId: sceneOrgs.find((org) => org.name === 'Vitality')!.id };
    expect(friendViews(moved, new Set()).map((view) => view.nick)).toContain(mate.player.nickname);
  });

  it('contato de fora às vezes vira amigo; jogar junto vale uma vez por semana', () => {
    const state = career('amigos-2', 'FURIA');
    const made = Array.from({ length: 200 }, (_, index) => meetContact(state, 'fulano', 'entry', `s-${index}`)).filter((item) => item.line).length;
    expect(made).toBeGreaterThan(50);
    expect(made).toBeLessThan(110);
    const together = playTogether({ ...state, friends: [friend('fulano')] }, 'fulano');
    expect(together.state.morale).toBe((state.morale ?? 60) + 2);
    expect(playTogether(together.state, 'fulano').state).toBe(together.state);
  });

  it('a dupla é uma só e pede amizade', () => {
    const state = { ...career('amigos-3', 'FURIA'), friends: [friend('a'), friend('b'), friend('c', { bond: 40 })] };
    expect(duoOf(chooseDuo(chooseDuo(state, 'a'), 'b'))?.nick).toBe('b');
    expect(chooseDuo(state, 'c')).toBe(state);
  });
});

describe('a dupla numa proposta', () => {
  const base = career('dupla-1', 'MIBR');
  const targets = sceneOrgs.filter((org) => org.id !== base.orgId && levelIn(base, org) <= 3);
  const asked = targets.map((org) => {
    registerCareerWorld(base);
    const duo = matesOf(base)[0].player.nickname!;
    const target = orgIn(base.seed, base.seasonNumber, org.id, 12)!;
    const state = { ...base, friends: [friend(duo, { duo: true, bond: 90 })], pendingOffers: [offerFrom(target, base)] };
    return { state: askDuo(state, org.id), orgId: org.id, duo };
  });

  it('uns times aceitam e outros recusam, com o motivo', () => {
    const answers = asked.map((item) => item.state.pendingOffers![0].duo!);
    expect(answers.every(Boolean)).toBe(true);
    expect(answers.some((answer) => answer.ok)).toBe(true);
    expect(answers.some((answer) => !answer.ok && answer.why)).toBe(true);
  });

  it('aceita: ele joga com você no time novo, e ninguém aparece em dois times', () => {
    const yes = asked.find((item) => item.state.pendingOffers![0].duo!.ok)!;
    const signed = acceptWithDuo(yes.state, yes.orgId);
    expect(signed.orgId).toBe(yes.orgId);
    expect(duoTogether(signed)).toBe(true);
    expect(worldOrgOfNick(signed.seed, signed.seasonNumber, yes.duo)).toBe(yes.orgId);
    const nicks = [...worldRosters(signed.seed, signed.seasonNumber).values()].flat().map((member) => memberNick(member).toLowerCase());
    expect(nicks.filter((nick) => nick === yes.duo.toLowerCase())).toHaveLength(1);
    const mate = matesOf(signed).find((item) => item.player.nickname === yes.duo)!;
    expect(mate.relationship).toBeGreaterThanOrEqual(90);
  });

  it('recusou: você assina sozinho', () => {
    const no = asked.find((item) => !item.state.pendingOffers![0].duo!.ok)!;
    const signed = acceptWithDuo(no.state, no.orgId);
    expect(signed.orgId).toBe(no.orgId);
    expect(signed.duoMoves).toBeUndefined();
  });
});

describe('rival que ficou para trás', () => {
  it('sai por cima, fica no histórico e volta quando os dois estão no mesmo nível', () => {
    const top = career('rival-1', 'Vitality');
    const low = sceneOrgs.find((org) => levelIn(top, org) - levelIn(top, sceneOrgs.find((item) => item.id === top.orgId)!) >= 2 && org.roster.length >= 5)!;
    const nick = memberNick(orgIn(top.seed, 1, low.id)!.roster[0]);
    const rivalry: Rivalry = { nick, role: 'entry', orgName: low.name, wins: 3, losses: 1, duelsWon: 2, duelsLost: 1, heat: 80, since: 2026, lastSeason: 1, last: 'won', lastEvent: 'x' };
    const closed = closeRivalries({ ...top, rivalries: [rivalry] });
    expect(closed.lines[0]).toContain('3 a 1');
    expect(rivalViews(closed.state, new Set())).toEqual([]);
    expect(oldRivals(closed.state)[0]).toMatchObject({ nick, by: 'me', score: [3, 1] });
    expect(closeRivalries(closed.state).lines).toEqual([]);
    const near = sceneOrgs.find((org) => org.id !== low.id && levelIn(top, org) === levelIn(top, low))!;
    const down = { ...closed.state, orgId: near.id };
    const back = closeRivalries(down);
    expect(back.lines).toHaveLength(1);
    expect(rivalViews(back.state, new Set())[0]).toMatchObject({ nick, score: [3, 1] });
  });
});
