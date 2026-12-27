// tests/careerAwardsSoFar.test.ts
// O campeonato em dias: os outros jogos têm horário e só aparecem até o minuto em que a sua partida está na tela. "Os
// melhores até agora" conta só isso.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type CalendarEntry } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { awardsSoFar, withKillFeed, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';
import { cutSeries, eventDayOf, seriesAt, seriesMinutes } from '../src/lib/game/playerCareer/eventDay';
import { packMatch, sheetOf, unpackMatch } from '../src/lib/game/playerCareer/matchSheet';

function quarter() {
  const orgId = sceneOrgs.find((org) => org.name === 'Vitality')!.id;
  const base = createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed: 'awards-so-far' });
  const season = startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 90, age: 24 });
  const calendar: CalendarEntry[] = [{ index: 0, name: 'Etapa 1', status: 'UPCOMING', month: 3, tier: 'S', format: 'bracket8', finalBestOf: 3 }];
  let { campaign } = startSceneEvent({ ...season, calendar }, 0);
  for (let step = 0; step < 6000; step += 1) {
    const mine = campaign.engine.rounds[0].series.find((series) => [series.config.teamA.id, series.config.teamB.id].includes(campaign.userTeamId))!;
    if (mine.phase === 'finished') return { campaign, id: mine.config.id };
    campaign = stepSceneEvent(campaign).campaign;
  }
  throw new Error('a série não acabou');
}

describe('o dia do campeonato', () => {
  const { campaign, id } = quarter();
  const tournament = campaign.run.tournament!;
  const mine = tournament.rounds[0].series.find((series) => series.id === id)!;

  it('antes do seu jogo só aparece o que começou mais cedo', () => {
    const day = eventDayOf(tournament, id, 'dia')!;
    const me = day.games.find((game) => game.mine)!;
    expect(me.status).toBe('next');
    expect(me.series.maps).toEqual([]);
    for (const game of day.games) expect(game.status === 'next').toBe(game.start >= me.start);
    expect(eventDayOf(tournament, id, 'dia')).toEqual(day);
  });

  it('cada round seu mostra no máximo o que já passou, e nunca um vencedor antes da hora', () => {
    for (let round = 0; round < mine.maps[0].rounds.length; round += 1) {
      const day = eventDayOf(tournament, id, 'dia', { seen: { seriesId: id, map: 0, rounds: round } })!;
      const me = day.games.find((game) => game.mine)!;
      expect(me.series.maps[0]?.rounds.length ?? 0).toBe(round);
      expect(me.series.winnerId).toBe('');
      expect(me.series.scoreA + me.series.scoreB).toBe(0);
      const awards = awardsSoFar(day.tournament);
      const line = [...(awards?.topPlayers ?? [])].find((award) => award.teamId === campaign.userTeamId);
      if (line) expect(line.rounds).toBeLessThanOrEqual(round);
      for (const game of day.games) if (game.status === 'live') expect(seriesMinutes(game.series)).toBeLessThan(seriesMinutes(tournament.rounds[0].series.find((series) => series.id === game.id)!));
      expect(day.tournament.championId).toBeNull();
      expect(day.tournament.rounds).toHaveLength(1);
    }
  });

  it('os mapas dos outros contam inteiros, e o jogo ao vivo só até o round da tela', () => {
    const day = eventDayOf(tournament, id, 'dia', { done: true })!;
    const full = withKillFeed(campaign, day.tournament);
    for (const [index, series] of full.rounds[0].series.entries()) {
      expect(series.maps.length).toBe(day.tournament.rounds[0].series[index].maps.length);
      for (const map of series.maps) expect(map.details).toHaveLength(map.rounds.length);
    }
    const teams = awardsSoFar(full)!.teams;
    const finished = day.games.filter((game) => game.status === 'done');
    expect(finished.length).toBeGreaterThan(1);
    for (const { series } of finished) for (const [team, won, lost] of [[series.teamA, series.scoreA, series.scoreB], [series.teamB, series.scoreB, series.scoreA]] as const) {
      expect(teams.find((entry) => entry.teamId === team.id)).toMatchObject({ mapsWon: won, mapsLost: lost });
    }
  });

  it('a série inteira volta igual depois do último minuto', () => {
    expect(seriesAt(mine, seriesMinutes(mine))).toEqual(mine);
    expect(cutSeries(mine, mine.maps.length - 1, mine.maps.at(-1)!.rounds.length).winnerId).toBe(mine.winnerId);
  });

  it('a ficha guardada no save volta com os mesmos números, o seu lado primeiro', () => {
    const side = mine.teamA.id === campaign.userTeamId ? 'a' as const : 'b' as const;
    const sheet = sheetOf(mine, { me: 'awards-so-far:me', nick: 'agora' });
    const back = unpackMatch(JSON.parse(JSON.stringify(packMatch(mine, side, 'awards-so-far:me', 'agora'))), { id: 'nos', name: 'Nós' }, { id: 'eles', name: 'Eles' });
    expect(back.a.lines).toHaveLength(5);
    expect(back.b.lines).toHaveLength(5);
    expect(back.a.lines.filter((line) => line.me)).toHaveLength(1);
    expect(back.a.score).toBe(side === 'a' ? sheet.a.score : sheet.b.score);
    expect(back.b.score).toBe(side === 'a' ? sheet.b.score : sheet.a.score);
    expect(JSON.stringify(packMatch(mine, side, 'awards-so-far:me', 'agora')).length).toBeLessThan(700);
  });
});
