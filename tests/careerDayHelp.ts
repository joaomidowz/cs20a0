// tests/careerDayHelp.ts
import type { CampaignMajorState } from '../src/lib/game/campaign-major';
import { waitingSeries } from '../src/lib/game/playerCareer/dayEvents';
import { stepSceneEvent } from '../src/lib/game/playerCareer/live';

/** Anda até a sua série começar o primeiro mapa. */
export function advanceSceneRound(campaign: CampaignMajorState): boolean {
  let current = campaign;
  for (let step = 0; step < 50; step += 1) {
    if (!waitingSeries(current)) return true;
    current = stepSceneEvent(current).campaign;
  }
  return false;
}
