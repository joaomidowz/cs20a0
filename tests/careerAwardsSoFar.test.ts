// tests/careerAwardsSoFar.test.ts
// "Os melhores até agora" conta só o que a chave já mostra: com a sua série em andamento, os outros jogos da rodada ainda
// estão "A disputar" e não podem aparecer nos números.
import { describe, expect, it } from 'vitest';
import { createPlayerCareer, startSeason, type CalendarEntry } from '../src/lib/game/playerCareer/engine';
import { sceneOrgs } from '../src/lib/game/playerCareer/data';
import { awardsSoFar, serializeSceneEvent, startSceneEvent, stepSceneEvent } from '../src/lib/game/playerCareer/live';

describe('os melhores até agora', () => {
  it('na sua quartas de final só entram os dois times que estão jogando', () => {
    const orgId = sceneOrgs.find((org) => org.name === 'Vitality')!.id;
    const base = createPlayerCareer({ nick: 'agora', country: 'Brazil', role: 'rifler', seed: 'awards-so-far' });
    const season = startSeason({ ...base, orgId, pendingDraw: null, drawDone: true, seatsTaken: [], overall: 90, truePotential: 90, age: 24 });
    const calendar: CalendarEntry[] = [{ index: 0, name: 'Etapa 1', status: 'UPCOMING', month: 3, tier: 'S', format: 'bracket8', finalBestOf: 3 }];
    let { campaign } = startSceneEvent({ ...season, calendar }, 0);
    const teamsSeen = new Set<string>();
    for (let step = 0; step < 6000 && Object.keys(serializeSceneEvent(campaign)).length < 1; step += 1) {
      if (step % 10 === 0) for (const team of awardsSoFar(campaign)?.teams ?? []) teamsSeen.add(team.teamId);
      campaign = stepSceneEvent(campaign).campaign;
    }
    expect(teamsSeen.size).toBe(2);
    // A rodada acabou: agora entram os oito.
    for (let step = 0; step < 6000 && campaign.engine.rounds.length < 2 && !campaign.engine.championId; step += 1) campaign = stepSceneEvent(campaign).campaign;
    expect(awardsSoFar(campaign)!.teams.length).toBe(8);
  });
});
