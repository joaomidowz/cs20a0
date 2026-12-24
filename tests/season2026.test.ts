// tests/season2026.test.ts
// A temporada 2026 como o dono decidiu em 2026-12-24 (scripts/apply-season-2026.mjs): elencos finais, mérito pelo ano
// inteiro e o destino das cartas de quem perdeu a vaga.
import { describe, expect, it } from 'vitest';
import { getCatalog } from '../src/lib/game/catalog';
import { coachByTeamId, playerById, players, teamById, teams } from '../src/lib/game/data';
import { cardAffiliation } from '../src/lib/game/online/card-affiliation';
import { collectionOrganizations, collectionPlayerById, obtainableCoaches, obtainablePlayers } from '../src/lib/game/online/collection-pool';
import { getEligibleDraftTeams } from '../src/lib/game/online/draft-pool';
import { getEligibleSlotRoles } from '../src/lib/game/roleRules';
import { rollSnakePool } from '../server/snake-pool';
import { validateLineup } from '../src/lib/game/online/collection-lineup';
import { labBot, winRate } from './helpers/balanceLab';

const rosterOf = (id: string) => (teamById.get(id)?.players ?? []).map((playerId) => playerById.get(playerId)!);
const season = teams.filter((team) => team.year === 2026 && !team.retired);

describe('elencos e mérito', () => {
  it('os dois campeões de Major têm todos em 85 ou mais, e a FURIA é a mais forte', () => {
    for (const id of ['furia-2026', 'falcons-2026']) for (const player of rosterOf(id)) expect(player.overall, player.id).toBeGreaterThanOrEqual(85);
    const powers = [...season].sort((a, b) => (b.power ?? 0) - (a.power ?? 0)).map((team) => team.id);
    expect(powers.slice(0, 3)).toEqual(['furia-2026', 'vitality-2026', 'falcons-2026']);
  });

  it('todo time de 2026 tem capitão e AWPer', () => {
    const missing = season.flatMap((team) => ['igl', 'awper'].filter((role) => !rosterOf(team.id).some((player) => getEligibleSlotRoles(player).includes(role as never))).map((role) => `${team.id} sem ${role}`));
    expect(missing).toEqual([]);
  });

  it('EVP de Major não fica abaixo de 90', () => {
    const low = players.filter((player) => player.year === 2026 && player.badges?.some((badge) => badge.startsWith('major-evp')) && (player.overall ?? 0) < 90);
    expect(low.map((player) => player.id)).toEqual([]);
  });

  it('no motor do online: FURIA > Vitality > Falcons, sem atropelo', { timeout: 60_000 }, () => {
    for (const [strong, weak] of [['furia-2026', 'vitality-2026'], ['vitality-2026', 'falcons-2026'], ['furia-2026', 'falcons-2026']]) {
      const rate = winRate(labBot(strong), labBot(weak), 'court', 300);
      expect(rate, `${strong} x ${weak}`).toBeGreaterThan(50);
      expect(rate, `${strong} x ${weak}`).toBeLessThan(72);
    }
  });
});

describe('cartas de quem perdeu a vaga', () => {
  it('nenhum time ativo repete jogador, e quem mudou aponta para o time novo', () => {
    const seats = season.flatMap((team) => team.players ?? []);
    expect(new Set(seats).size).toBe(seats.length);
    expect(playerById.get('xfl0ud-2026')?.teamId).toBe('fut-2026');
    expect(playerById.get('saadzin-2026')?.teamId).toBe('imperial-2026');
  });

  it('a carta aposentada continua existindo para o dono, mas não sai em sorteio nenhum', () => {
    expect(collectionPlayerById.get('maj3r-2026')?.retired).toBe(true);
    expect(obtainablePlayers.some((player) => player.retired)).toBe(false);
    expect(obtainableCoaches.some((coach) => coach.retired)).toBe(false);
    for (let seed = 0; seed < 40; seed += 1) expect(rollSnakePool(`aposentados-${seed}`, 4).some((player) => player.retired)).toBe(false);
  });

  it('escalação salva com carta aposentada, free agent e carta que mudou de time continua válida', () => {
    const cards = ['maj3r-2026', 'jabbi-2026', 'xfl0ud-2026', 'sunpayus-2026', 'afro-2026'].map((id) => collectionPlayerById.get(id)!);
    const roles = ['igl', 'rifler', 'support', 'awper', 'awper'] as never;
    expect(validateLineup({ players: cards, roles, starPlayerId: null }, (id) => collectionPlayerById.get(id))).toMatchObject({ ok: true });
  });

  it('o free agent continua saindo em pacote, e a carta diz a situação dele', () => {
    const jabbi = obtainablePlayers.find((player) => player.id === 'jabbi-2026')!;
    expect(cardAffiliation(jabbi, 'Astralis', 'pt-BR')).toBe('Sem time');
    expect(cardAffiliation(playerById.get('nota-2026')!, 'PARIVISION', 'pt-BR')).toBe('Rune Eaters');
    expect(cardAffiliation(playerById.get('fallen-2026')!, 'FURIA', 'pt-BR')).toBe('FURIA');
  });

  it('todo pacote de organização ainda tem carta para dar', () => {
    const active = new Set(obtainablePlayers.map((player) => player.teamId));
    expect(collectionOrganizations.filter((org) => !org.teamIds.some((id) => active.has(id))).map((org) => org.name)).toEqual([]);
  });

  it('time desfeito não entra no draft do online nem no do solo', () => {
    const draft = new Set([...getEligibleDraftTeams('classic' as never, teams, players), ...getCatalog('core').draftTeams, ...getCatalog('core').botTeams].map((team) => team.id));
    for (const id of ['sharks-2026', 'monte-2026', 'passion-ua-2026', 'thunder-downunder-2026']) expect(draft.has(id), id).toBe(false);
  });

  it('o coach do time é o atual, e a carta do antigo segue a pessoa', () => {
    expect(coachByTeamId.get('aurora-2026')?.name).toBe('ash');
    expect(coachByTeamId.get('eternal-fire-2026')?.id).toBe('coach-aurora-2026');
  });
});
